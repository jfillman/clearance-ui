import type { ClearanceTransport } from '../../src/kit';

// The two paths of the view contract that clearance-api does not have (docs/contract.md, "The API routes the views
// call"): the host answers them. The standalone web app has no server of its own to ask, so it reads two routes of
// clearance-api and gives the views the answer in the contract's form. A refusal passes through as it came.

const HOUR = 3_600_000;
/** The longest window a view offers (30 days), so the list has every scope a view can show something of. */
const SCOPE_WINDOW = 30 * 24 * HOUR;

/**
 * The start of the scopes' window. Without `from` the API looks at the last 24 hours only, and leaves out a scope whose
 * last observation is older. Whole hours, because `from` is part of the key of the API's cache.
 */
export const scopesFrom = (now: number) => new Date(Math.floor((now - SCOPE_WINDOW) / HOUR) * HOUR).toISOString();

export function withHostAnswers(transport: ClearanceTransport, now: () => number = Date.now): ClearanceTransport {
  return {
    ...transport,
    async get<T>(...[path, query, opts]: Parameters<ClearanceTransport['get']>): Promise<T> {
      if (path === '/scopes') {
        const answer = await transport.get<{ scopes?: unknown; truncated?: unknown } | undefined>('/v1/coverage', { names: 'only', from: scopesFrom(now()) }, opts);
        const scopes = Array.isArray(answer?.scopes) ? answer.scopes.map(s => s?.scope) : undefined;
        // "No scopes" and "the scopes could not be read" must not look the same.
        if (!scopes?.every(s => typeof s === 'string' && s !== '')) throw new Error('The answer of clearance-api has no list of scopes.');
        return { scopes, source: 'coverage', ...(typeof answer?.truncated === 'boolean' ? { truncated: answer.truncated } : {}) } as T;
      }
      if (path === '/me') {
        const who = await transport.get<{ admin?: unknown } | undefined>('/v1/whoami', undefined, opts);
        return { admin: who?.admin === true } as T;
      }
      return transport.get<T>(path, query, opts);
    },
  };
}
