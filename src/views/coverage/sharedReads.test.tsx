import { act, render } from '@testing-library/react';
import { ClearanceTransportProvider, createFetchTransport } from '../../kit';
import { ExceptionsView } from '../exceptions/ExceptionsView';
import { FROM_STEP_MS } from '../exceptions/reads';
import { COVERAGE_WINDOW_MS, fromOf, useOpenExceptionCount } from './data';

// The navigation count, the page and the list mount some milliseconds apart (#50).

const NOW = Date.parse('2026-11-12T12:34:56.789Z');

const calls: string[] = [];
const fetchMock = async (url: string) => {
  calls.push(url);
  const j = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
  if (url === '/scopes') return j({ scopes: ['acct-1'], source: 'config' });
  if (url === '/me') return j({ person: 'user:dana', admin: false });
  if (url.startsWith('/v1/coverage')) return j({ scope: 'acct-1', state: 'healthy', seen_not_cleared: { items: [] }, could_not_see: { segments: [], audit_gaps: [] }, health: { sources: [] }, source_integrity: { unverified: 0 }, cleared_and_verified: { count: 0 } });
  if (url.startsWith('/v1/exceptions')) return j({ items: [{ seq: 7, ts: '2026-11-12T08:00:00Z', tool: 'deploy.exception', destination: { cluster: 'acct-1' }, exception: { kind: 'drift' } }], next: null });
  return j({ items: [], next: null });
};
const transport = createFetchTransport({ fetch: fetchMock as any, url: p => p });

function Count({ now }: { now: number }) {
  useOpenExceptionCount(now);
  return null;
}

it('starts a window on a whole step: never shorter than asked, and the same for callers inside one step', () => {
  for (const now of [NOW, Date.parse('2026-11-12T12:00:00Z'), Date.parse('2026-11-12T12:59:59.999Z')]) {
    const start = Date.parse(fromOf(now));
    expect(start % FROM_STEP_MS).toBe(0);
    expect(now - start).toBeGreaterThanOrEqual(COVERAGE_WINDOW_MS);
    expect(now - start).toBeLessThan(COVERAGE_WINDOW_MS + FROM_STEP_MS);
  }
  expect(fromOf(NOW + 12)).toBe(fromOf(NOW));
});

it('asks once for a scope\'s coverage statement, for the exceptions and for a scope\'s resolutions, however many callers', async () => {
  await act(async () => {
    render(
      <ClearanceTransportProvider transport={transport}>
        <Count now={NOW} />
        <Count now={NOW + 12} />
        <ExceptionsView now={NOW + 13} initialWindow="7d" />
      </ClearanceTransportProvider>,
    );
  });
  await act(async () => {});
  expect(calls.filter(c => c.startsWith('/v1/coverage?'))).toHaveLength(1);
  expect(calls.filter(c => c.startsWith('/v1/exceptions?'))).toHaveLength(1);
  expect(calls.filter(c => c.includes('kind=resolution'))).toHaveLength(1);
  expect(calls.filter(c => c === '/scopes')).toHaveLength(1);
});
