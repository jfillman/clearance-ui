import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { scopesFrom } from './hostAnswers';
import { Shell } from './Shell';
import { createShellTransport } from './transport';
import type { WebSession } from './session';

// The views on the shell's own transport: only fetch is a fake, and it answers 404 for a path that clearance-api does not
// have, as the server does. A fake transport cannot show that a view asks for such a path.

const session: WebSession = { user: 'user:dana', csrf: 'x', expires: '2026-11-13T20:00:00Z', auth_time: '2026-11-13T19:00:00Z', gateway: false };
const NOW = Date.parse('2026-11-13T19:42:31.500Z');

type Answers = Record<string, { status: number; body?: unknown }>;
const API: Answers = {
  '/v1/whoami': { status: 200, body: { principal: 'user:dana', person: 'user:dana', admin: false } },
  '/v1/coverage': { status: 200, body: { scopes: [{ scope: 'acct-1' }, { scope: 'acct-2' }], truncated: false, names_only: true } },
  '/v1/clearances/counts': { status: 200, body: { items: [], total: 0 } },
};
const STATEMENT = {
  scope: 'acct-1', from: '', to: '', state: 'healthy', clean: true, truncated: false, text: '',
  cleared_and_verified: { count: 0, by_coverage: {}, items: [], truncated: false },
  seen_not_cleared: { count: 0, by_coverage: {}, items: [], truncated: false },
  could_not_see: { seconds: 0, segments: [], audit_gaps: [] },
  health: { sources: [] },
  source_integrity: { observations: 0, verified: 0, unverified: 0, verified_by_record: 0, verified_later: 0 },
};

function shell(over: Answers = {}) {
  const asked: string[] = [];
  const fetch = (async (target: string) => {
    asked.push(target);
    const url = new URL(target, 'https://web.example');
    const path = url.pathname.replace('/api/read', '');
    let a = { ...API, ...over }[path] ?? { status: 404, body: { error: 'not found' } };
    if (url.pathname === '/auth/session') a = { status: 200, body: session };
    else if (path === '/v1/coverage' && url.searchParams.has('scope')) a = { status: 200, body: STATEMENT };
    else if (path === '/v1/exceptions' || path.startsWith('/v1/observations')) a = { status: 200, body: { items: [], next: null } };
    return { ok: a.status < 300, status: a.status, headers: { get: () => null }, json: async () => a.body, text: async () => JSON.stringify(a.body) };
  }) as any;
  return { asked, ...createShellTransport({ fetch, navigator: { assign: () => undefined }, returnTo: () => '/' }) };
}

async function show(route: string, over?: Answers) {
  const s = shell(over);
  await act(async () => {
    render(<Shell transport={s.transport} session={s.session} router={body => <MemoryRouter initialEntries={[route]}>{body}</MemoryRouter>} />);
  });
  return s;
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }),
  });
});

describe('/scopes', () => {
  it('is the names of the last 30 days, asked from a whole hour so that the API can cache the answer', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(NOW);
    const s = shell();
    await expect(s.transport.get('/scopes')).resolves.toEqual({ scopes: ['acct-1', 'acct-2'], source: 'coverage', truncated: false });
    now.mockRestore();
    expect(s.asked).toEqual([`/api/read/v1/coverage?names=only&from=${encodeURIComponent('2026-10-14T19:00:00.000Z')}`]);
    expect(scopesFrom(NOW + 60_000)).toBe(scopesFrom(NOW));
    expect(scopesFrom(NOW + 3_600_000)).not.toBe(scopesFrom(NOW));
  });

  it.each([[{}, undefined], [{ truncated: false }, false], [{ truncated: true }, true]])('passes on whether the API cut the list: %j', async (said, want) => {
    const answer = await shell({ '/v1/coverage': { status: 200, body: { scopes: [{ scope: 'acct-1' }], ...said } } }).transport.get<{ truncated?: boolean }>('/scopes');
    expect(answer.truncated).toBe(want);
    expect('truncated' in answer).toBe(want !== undefined);
  });

  it('is an empty list only when the API says so', async () => {
    await expect(shell({ '/v1/coverage': { status: 200, body: { scopes: [] } } }).transport.get('/scopes')).resolves.toEqual({ scopes: [], source: 'coverage' });
    for (const body of [undefined, null, {}, { scopes: null }, { scopes: ['acct-1'] }, { scopes: [{ scope: '' }] }, { scopes: [null] }]) {
      await expect(shell({ '/v1/coverage': { status: 200, body } }).transport.get('/scopes')).rejects.toThrow('no list of scopes');
    }
  });

  it.each([403, 503])('passes a %s through, for the notice the views have for it', async status => {
    await expect(shell({ '/v1/coverage': { status, body: { error: 'no' } } }).transport.get('/scopes')).rejects.toMatchObject({ status });
  });
});

describe('/me', () => {
  it('is the admin of whoami, and nothing but true is an admin', async () => {
    for (const [admin, want] of [[true, true], [false, false], ['true', false], [undefined, false]]) {
      await expect(shell({ '/v1/whoami': { status: 200, body: { admin } } }).transport.get('/me')).resolves.toEqual({ admin: want });
    }
  });

  it('fails when whoami fails', async () => {
    await expect(shell({ '/v1/whoami': { status: 503 } }).transport.get('/me')).rejects.toMatchObject({ status: 503 });
  });
});

it('Coverage names the scopes, and no page asks clearance-api for a path it does not have', async () => {
  const s = await show('/coverage');
  await waitFor(() => expect(screen.getByText('2 scopes')).toBeTruthy());
  expect(screen.queryByText(/not found|failed with 404/i)).toBeNull();
  expect(s.asked.some(u => /\/api\/read\/(scopes|me)\b/.test(u))).toBe(false);
});

it('the exceptions are read only for everybody else', async () => {
  await show('/coverage');
  await waitFor(() => expect(screen.getByText(/^Read only: resolving is for Clearance admins/)).toBeTruthy());
});

it('an admin may resolve', async () => {
  await show('/coverage', { '/v1/whoami': { status: 200, body: { admin: true } } });
  await waitFor(() => expect(screen.getByText(/^You are a Clearance admin/)).toBeTruthy());
});
