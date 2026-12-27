import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ClearanceTransportProvider, createFetchTransport } from '../../kit';
import { useOpenExceptionCount } from '../coverage/data';
import { ExceptionsView } from './ExceptionsView';
import { RESOLUTION_CONCURRENCY, RESOLUTION_PAGE_LIMIT, RESOLUTION_PAGES_PER_SCOPE } from './reads';

// Which resolutions the list and the open-exception count read, and what they say when they cannot (#50).

const NOW = Date.parse('2026-11-12T12:00:00Z');
const gate = (seq: number, app: string, destination?: unknown) => ({ seq, ts: '2026-11-12T08:00:00Z', tool: 'deploy.exception', app, destination, exception: { kind: 'drift', actor: 'user:x' } });
const resolution = (seq: number, about: number, state = 'ratified') => ({ seq, ts: '2026-11-12T11:00:00Z', about: { seq: about }, resolution: { state, by: 'user:erin' } });

let observed: string[];
let exceptions: unknown[];
let resolutions: Record<string, unknown[]>;
const calls: URL[] = [];
/** Scopes whose resolutions cannot be read: from the first page, or from the second. */
let refused: Record<string, 'first' | 'later'>;
/** When set, each read of resolutions waits here until the test lets it go. */
let held: Array<() => void> | undefined;
let running = 0;
let mostRunning = 0;
const fetchMock = async (url: string) => {
  const u = new URL(url, 'http://be');
  calls.push(u);
  const j = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
  if (u.pathname === '/scopes') return j(200, { scopes: observed, source: 'config' });
  if (u.pathname === '/me') return j(200, { person: 'user:dana', admin: true });
  if (u.pathname === '/v1/coverage') return j(200, { scope: u.searchParams.get('scope'), state: 'healthy', seen_not_cleared: { items: [] }, could_not_see: { segments: [], audit_gaps: [] }, health: { sources: [] }, source_integrity: { unverified: 0 }, cleared_and_verified: { count: 0 } });
  if (u.pathname === '/v1/exceptions') return j(200, { items: exceptions, next: null });
  if (u.pathname === '/v1/observations' && u.searchParams.get('kind') === 'resolution') {
    const scope = u.searchParams.get('scope')!;
    const all = (resolutions[scope] ?? []) as Array<{ seq: number }>;
    const after = u.searchParams.get('after');
    if (refused[scope] === 'first' || (refused[scope] === 'later' && after)) return j(403, { error: 'no' });
    if (held) {
      running += 1;
      mostRunning = Math.max(mostRunning, running);
      await new Promise<void>(resolve => held!.push(resolve));
      running -= 1;
    }
    // As the core pages: newest first, `after` is the last seq of the page before, and every full page names a next one.
    const rest = after ? all.filter(r => r.seq < Number(after)) : all;
    const limit = Number(u.searchParams.get('limit'));
    const items = rest.slice(0, limit);
    return j(200, { items, next: items.length === limit ? items[items.length - 1].seq : null });
  }
  return j(200, { items: [], next: null });
};

beforeEach(() => {
  observed = ['acct-1'];
  exceptions = [];
  resolutions = {};
  calls.length = 0;
  refused = {};
  held = undefined;
  running = 0;
  mostRunning = 0;
});

let count: ReturnType<typeof useOpenExceptionCount>;
function Count() {
  count = useOpenExceptionCount(NOW);
  return null;
}

const open = async () => {
  // A transport per test: reads are shared per transport.
  const transport = createFetchTransport({ fetch: fetchMock as any, url: p => p });
  await act(async () => {
    render(
      <ClearanceTransportProvider transport={transport}>
        <Count />
        <ExceptionsView now={NOW} />
      </ClearanceTransportProvider>,
    );
  });
  await act(async () => {});
};
const gateRow = (app: string) => within(screen.getByRole('region', { name: 'Gate exceptions' })).getByText(app).closest('tr')!;

it('reads the resolutions of a gate exception whose cluster or workspace is not an observed scope', async () => {
  exceptions = [gate(700, 'by-cluster', { cluster: 'workload', environment: 'prod' }), gate(701, 'by-workspace', { workspace: { backend: 's3', key: 'net/vpc', name: 'prod' } })];
  resolutions = { workload: [resolution(900, 700)], 's3/net/vpc#prod': [resolution(901, 701)] };
  await open();
  expect(gateRow('by-cluster').textContent).toContain('ratified');
  expect(gateRow('by-workspace').textContent).toContain('ratified');
  expect(count.count).toBe(0);
});

const readsOf = (scope: string) => calls.filter(u => u.searchParams.get('kind') === 'resolution' && u.searchParams.get('scope') === scope);
const inCluster = (seq: number, app: string, cluster: string) => gate(seq, app, { cluster, environment: 'prod' });
/** `n` resolutions of other exceptions, newest first, with seqs below `top`. */
const others = (n: number, top = 100_000) => Array.from({ length: n }, (_, i) => resolution(top - i, 1));

it('asks only for the active scope and the scopes of the gate exceptions, and for none when there is none to name', async () => {
  observed = ['acct-1', 'acct-2', 'acct-3'];
  exceptions = [inCluster(700, 'one', 'workload'), inCluster(701, 'two', 'workload'), gate(702, 'nowhere')];
  await open();
  const asked = calls.filter(u => u.searchParams.get('kind') === 'resolution').map(u => u.searchParams.get('scope'));
  expect([...new Set(asked)].sort()).toEqual(['acct-1', 'workload']);
  expect(readsOf('acct-1')).toHaveLength(1); // the list
  expect(readsOf('workload')).toHaveLength(1); // the list and the count share one
  expect(count.count).toBe(3);
});

const NO_SCOPE = 'This record names no cluster or workspace that a resolution can be written for, so it cannot be resolved. It leaves this list when it is older than the period shown.';

it('keeps an exception with no scope open and counted, but does not let it be picked to resolve', async () => {
  exceptions = [inCluster(700, 'somewhere', 'workload'), gate(701, 'nowhere'), { ...gate(702, 'tried'), exception: { kind: 'attempted-refused' } }];
  await open();
  const row = gateRow('nowhere');
  expect(row.textContent).toContain('none recorded');
  expect(row.textContent).not.toContain('resolution unknown');
  expect(within(row).queryByRole('checkbox')).toBeNull();
  expect(count).toEqual({ count: 2, loading: false });
  fireEvent.click(row);
  const detail = screen.getByRole('region', { name: 'Exception detail' });
  expect(detail.textContent).toContain(NO_SCOPE);
  expect(within(detail).queryByLabelText('Resolution state')).toBeNull();
  fireEvent.click(within(screen.getByRole('region', { name: 'Gate exceptions' })).getByLabelText('Select all resolvable on this page of Gate exceptions'));
  expect(within(screen.getByRole('region', { name: 'Resolve selected' })).getByText('1 selected')).toBeTruthy();
  expect(screen.queryByText(/Select all \d+ matching/)).toBeNull(); // the one picked is all there is to pick
  // The kind's reason comes first.
  fireEvent.click(gateRow('tried'));
  expect(screen.getByRole('region', { name: 'Exception detail' }).textContent).toContain('nothing to resolve');
  expect(screen.getByRole('region', { name: 'Exception detail' }).textContent).not.toContain('names no cluster');
});

it('gives the real start of the chosen window, a whole hour', async () => {
  await open();
  const start = () => screen.getByRole('group', { name: 'Window' }).parentElement!.parentElement!.querySelector('time')!.getAttribute('datetime');
  expect(start()).toBe('2026-11-11T12:00:00.000Z');
  await act(async () => {
    fireEvent.click(within(screen.getByRole('group', { name: 'Window' })).getByText('30 days'));
  });
  expect(start()).toBe('2026-10-13T12:00:00.000Z');
});

it('says "resolution unknown" for a scope that cannot be read, keeps the others, and gives no count', async () => {
  exceptions = [inCluster(700, 'refused', 'closed'), inCluster(701, 'resolved', 'workload'), inCluster(702, 'open', 'workload')];
  resolutions = { workload: [resolution(900, 701)] };
  refused = { closed: 'first' };
  await open();
  expect(gateRow('refused').textContent).toContain('resolution unknown');
  expect(gateRow('refused').textContent).not.toContain('none recorded');
  expect(gateRow('resolved').textContent).toContain('ratified');
  expect(gateRow('open').textContent).toContain('none recorded');
  expect(screen.getByRole('alert').textContent).toContain('Could not read all the resolutions of closed.');
  expect(count).toEqual({ loading: false, failed: true });
  fireEvent.click(screen.getByText('Unresolved only'));
  expect(gateRow('refused')).toBeTruthy();
  fireEvent.click(gateRow('refused'));
  expect(screen.getByRole('region', { name: 'Exception detail' }).textContent).toContain('It is not known whether this exception was resolved.');
  fireEvent.click(within(screen.getByRole('region', { name: 'Gate exceptions' })).getByLabelText('Select all resolvable on this page of Gate exceptions'));
  fireEvent.click(screen.getByText('Review 2 resolutions…'));
  expect(screen.getByRole('alertdialog', { name: 'Confirm bulk resolution' }).textContent).toContain('Resolution unknown for seq 700: it may already be resolved.');
});

it('gives a count when the only scope that cannot be read belongs to an exception a person cannot resolve', async () => {
  exceptions = [{ ...inCluster(700, 'tried', 'closed'), exception: { kind: 'attempted-refused' } }];
  refused = { closed: 'first' };
  await open();
  expect(count).toEqual({ count: 0, loading: false });
  expect(readsOf('closed')).toHaveLength(1); // the list only
});

it('follows next past one page', async () => {
  exceptions = [inCluster(700, 'old', 'workload'), inCluster(701, 'open', 'workload')];
  resolutions = { workload: [...others(RESOLUTION_PAGE_LIMIT + 50), resolution(10, 700)] };
  await open();
  expect(gateRow('old').textContent).toContain('ratified');
  expect(gateRow('open').textContent).toContain('none recorded');
  expect(readsOf('workload').map(u => u.searchParams.get('after')).filter(Boolean)).toEqual(['99801']);
  expect(count.count).toBe(1);
});

it('keeps what an earlier page held when a later page fails', async () => {
  exceptions = [inCluster(700, 'found', 'workload'), inCluster(701, 'not-found', 'workload')];
  resolutions = { workload: [resolution(200_000, 700), ...others(RESOLUTION_PAGE_LIMIT)] };
  refused = { workload: 'later' };
  await open();
  expect(gateRow('found').textContent).toContain('ratified');
  expect(gateRow('not-found').textContent).toContain('resolution unknown');
  expect(count.failed).toBe(true);
});

const BOUND = RESOLUTION_PAGE_LIMIT * RESOLUTION_PAGES_PER_SCOPE;

it('reads a list that ends at the bound as whole', async () => {
  exceptions = [inCluster(700, 'oldest', 'workload'), inCluster(701, 'open', 'workload')];
  resolutions = { workload: [...others(BOUND - 1), resolution(10, 700)] };
  await open();
  expect(gateRow('oldest').textContent).toContain('ratified');
  expect(gateRow('open').textContent).toContain('none recorded');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(readsOf('workload')).toHaveLength(RESOLUTION_PAGES_PER_SCOPE + 1);
  expect(count.count).toBe(1);
});

it('says that a list past the bound was cut, and calls an exception with none found in it unknown', async () => {
  exceptions = [inCluster(700, 'newest', 'workload'), inCluster(701, 'beyond', 'workload')];
  resolutions = { workload: [resolution(200_000, 700), ...others(BOUND - 1), resolution(10, 701)] };
  await open();
  expect(gateRow('newest').textContent).toContain('ratified');
  expect(gateRow('beyond').textContent).toContain('resolution unknown');
  expect(screen.getByRole('alert').textContent).toContain(`The list of resolutions of workload was cut at the newest ${BOUND}.`);
  expect(readsOf('workload')).toHaveLength(RESOLUTION_PAGES_PER_SCOPE + 1);
  expect(readsOf('workload').map(u => u.searchParams.get('limit')).filter(l => l === '1')).toHaveLength(1);
  expect(count).toEqual({ loading: false, failed: true });
});

it('counts a cut list as known when every exception has a resolution in what was read', async () => {
  exceptions = [inCluster(700, 'newest', 'workload')];
  resolutions = { workload: [resolution(200_000, 700), ...others(BOUND)] };
  await open();
  expect(count).toEqual({ count: 0, loading: false });
});

it('runs no more than the limit of resolution reads at once, for the list and the count together', async () => {
  exceptions = Array.from({ length: 20 }, (_, i) => inCluster(700 + i, `app-${i}`, `cluster-${i}`));
  held = [];
  await open();
  expect(count.loading).toBe(true);
  expect(gateRow('app-0').textContent).toContain('reading resolutions');
  while (held.length > 0) {
    await act(async () => {
      held!.splice(0).forEach(go => go());
    });
  }
  expect(mostRunning).toBe(RESOLUTION_CONCURRENCY);
  expect(calls.filter(u => u.searchParams.get('kind') === 'resolution')).toHaveLength(21); // 20 that the list and the count share, and the active scope
  expect(count.count).toBe(20);
});
