import { createFetchTransport, TransportError, type ClearanceTransport, type FetchLike } from '../../src/kit';
import { withHostAnswers } from './hostAnswers';
import { currentReturn, loginUrl, SessionError, type Navigator, type WebSession } from './session';

// The shell's ClearanceTransport: same-origin fetch to `clearance web` (clearance docs/web.md). Reads go to
// /api/read/<clearance-api path>, writes to /api/write/<core path>; the browser's session cookie is the credential, so
// the page never holds a token. The three rules of the server's contract:
//   1. every non-GET carries X-CSRF-Token, the session's synchronizer token from GET /auth/session;
//   2. a 401 means no session (or an expired one): go to /auth/login?return=<this page>;
//   3. a 401 carrying X-Clearance-Reauth is the core refusing a write for a stale sign-in: tell the person why (the
//      shell shows a notice from `reauth`), and go where the header says (a fresh login that returns here) only when
//      they press Continue. The write is not replayed; the person repeats it.

export interface ShellDeps {
  fetch?: typeof fetch;
  navigator?: Navigator;
  /** The page to come back to, as path and query. */
  returnTo?: () => string;
}

export interface ShellTransport {
  transport: ClearanceTransport;
  /** The session as the server reports it; null when signed out (the person is sent to sign in). Cached until `refresh`. */
  session(): Promise<WebSession | null>;
  refresh(): void;
  /** The step-up sign-in a refused write is waiting on: null when none. The shell shows a notice while it is set. */
  reauth: ReauthState;
}

/** Where a stale-sign-in refusal waits for the person: `pending` is the sign-in URL until `proceed` follows it. */
export interface ReauthState {
  pending(): string | null;
  subscribe(listener: () => void): () => void;
  /** Follow the sign-in URL (the person pressed Continue). Does nothing when none is pending. */
  proceed(): void;
}

const isSafe = (method: string | undefined) => !method || method === 'GET' || method === 'HEAD' || method === 'OPTIONS';

export function createShellTransport(deps: ShellDeps = {}): ShellTransport {
  const doFetch = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const nav: Navigator = deps.navigator ?? { assign: u => window.location.assign(u) };
  const returnTo = deps.returnTo ?? (() => currentReturn());
  let cached: Promise<WebSession | null> | undefined;
  let pendingReauth: string | null = null;
  const listeners = new Set<() => void>();
  const reauth: ReauthState = {
    pending: () => pendingReauth,
    subscribe: l => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    proceed: () => {
      const url = pendingReauth;
      if (!url) return;
      pendingReauth = null;
      listeners.forEach(l => l());
      nav.assign(url);
    },
  };

  async function loadSession(): Promise<WebSession | null> {
    const res = await doFetch('/auth/session', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (res.status === 401) {
      nav.assign(loginUrl(returnTo()));
      return null;
    }
    if (!res.ok) throw new SessionError(res.status);
    return (await res.json()) as WebSession;
  }
  const session = () => (cached ??= loadSession().catch(e => {
    cached = undefined;
    throw e;
  }));

  const shellFetch: FetchLike = async (url, init) => {
    const headers: Record<string, string> = { Accept: 'application/json', ...init?.headers };
    if (!isSafe(init?.method)) {
      const s = await session();
      // Already on its way to sign in (loadSession navigated): the write is not sent without a token.
      if (!s) throw new TransportError(url, 401, { error: 'signed out' });
      headers['X-CSRF-Token'] = s.csrf;
    }
    const res = await doFetch(url, { ...init, headers, credentials: 'same-origin' } as RequestInit);
    if (res.status === 401) {
      const reauthUrl = res.headers.get('X-Clearance-Reauth');
      cached = undefined;
      // The server only ever sends a path on its own origin; refuse anything else rather than navigate off-site.
      // A step-up does not navigate at once: the notice says why, and Continue (`reauth.proceed`) follows the URL.
      if (reauthUrl && reauthUrl.startsWith('/auth/')) {
        pendingReauth = reauthUrl;
        listeners.forEach(l => l());
      }
      else nav.assign(loginUrl(returnTo()));
    }
    return res;
  };

  return {
    transport: withHostAnswers(createFetchTransport({ fetch: shellFetch, url: (path, kind) => `/api/${kind}${path}` })),
    session,
    refresh: () => {
      cached = undefined;
    },
    reauth,
  };
}
