import { useEffect, useState } from 'react';
import { coveragePollerFor, useClearanceRead, usePoll, useScopes, type ClearanceRead, type CoverageSnapshot, type ObservationRecord, type Page, type Polled } from '../../kit';
import { gateRows, gateScopes, observationRows } from '../exceptions/ExceptionsView';
import { readGateExceptions, useResolutions, windowFrom, type GateExceptions } from '../exceptions/reads';
import { windowStart, type MatrixRow } from './healthModel';

// Coverage's reads. Every one is a GET through the host's transport; the coverage statements ride the shared poller (one
// request per scope and window however many components show it), so the nav's count and the tabs agree and ask once.

export const DAY_MS = 86_400_000;
/** The window the Coverage page, its tabs and the nav count all read: the same `from`, so the shared poller asks once. */
export const COVERAGE_WINDOW_MS = 7 * DAY_MS;
export const fromOf = (now: number, ms: number = COVERAGE_WINDOW_MS): string => windowFrom(now, ms);

/** The coverage statements of several scopes, each from the shared poller. */
export function useCoverageMany(api: ClearanceRead, scopes: string[], from: string): Array<{ scope: string } & CoverageSnapshot> {
  const [, setVersion] = useState(0);
  const key = scopes.join('\n');
  useEffect(() => {
    const poller = coveragePollerFor(api);
    const offs = (key ? key.split('\n') : []).map(s => poller.subscribe(s, from, () => setVersion(v => v + 1)));
    return () => offs.forEach(off => off());
  }, [api, key, from]);
  const poller = coveragePollerFor(api);
  return scopes.map(scope => ({ scope, ...poller.snapshot(scope, from) }));
}

export const OPEN_UNKNOWN_TITLE = 'The open-exception count could not be read, so it is unknown. It is not zero.';

/**
 * The open-exceptions count for the nav: what Clearance saw and did not clear with no resolution yet (the coverage statements),
 * plus the gate's own exceptions of a kind a person can resolve with none, also one that names no scope to resolve it in. An operation on the monitoring itself is never
 * resolvable, so it is not counted as something to do (the list still shows it). `count` is undefined while it loads and
 * when ANY required read failed (`failed`): a partial read is never shown as a number. A successful empty read is 0.
 */
export function useOpenExceptionCount(now: number): { count?: number; loading: boolean; failed?: boolean } {
  const api = useClearanceRead();
  const scopes = useScopes();
  const from = fromOf(now);
  const list = scopes.data?.scopes ?? [];
  const covs = useCoverageMany(api, list, from);
  const gate = usePoll<GateExceptions>(`gate:${from}`, () => readGateExceptions(api, from), 60_000);
  const gateItems = gate.data?.items ?? [];
  const resScopes = gateScopes(gateItems, true);
  const res = useResolutions(api, resScopes, from);
  const reads = res.data ?? {};
  const gates = gateRows(gateItems, Object.values(reads).flatMap(r => r.items), reads).filter(r => r.kindResolvable && !r.resolution);
  if (scopes.failure) return { loading: false, failed: true };
  if (scopes.data === undefined) return { loading: true };
  // What happened in a scope that is not in the list cannot be counted.
  if (scopes.data.truncated === true) return { loading: false, failed: true };
  // Any read whose latest try failed makes the count unknown, even when older data is retained: that data may be stale.
  // So does a list of exceptions that was cut, or not read to its end.
  // So does an exception with no resolution found in a list that was cut before it reached the exception.
  if (covs.some(c => c.failure !== undefined) || gate.failure !== undefined || gate.data?.failed || gate.data?.cut || resScopes.some(s => reads[s]?.failed) || gates.some(r => r.gap === 'cut')) return { loading: false, failed: true };
  if (covs.some(c => c.data === undefined) || gate.data === undefined || gates.some(r => r.gap === 'reading')) return { loading: true };
  const obs = covs.flatMap(c => observationRows(c.scope, c.data, [], [])).filter(r => r.kindResolvable && !r.resolution).length;
  return { count: obs + gates.length, loading: false };
}

const PAGES_PER_SCOPE = 10;
const PAGE_LIMIT = 200;

export interface HealthData {
  byScope: Record<string, ObservationRecord[]>;
  meta: Record<string, Pick<MatrixRow, 'coveredFrom' | 'error'>>;
}

/** GET /v1/observations/health per scope (newest first), following `next` up to a budget; a scope that fails is named, not dropped. */
export function useHealthRecords(api: ClearanceRead, scopes: string[], now: number, days: number): Polled<HealthData> {
  const since = windowStart(now, days);
  return usePoll<HealthData>(
    `health:${scopes.join(',')}:${since}`,
    async () => {
      const byScope: HealthData['byScope'] = {};
      const meta: HealthData['meta'] = {};
      for (const scope of scopes) {
        const items: ObservationRecord[] = [];
        let after: string | number | null | undefined;
        try {
          for (let i = 0; i < PAGES_PER_SCOPE; i += 1) {
            const page: Page<ObservationRecord> = await api.get('/v1/observations/health', { scope, since, limit: PAGE_LIMIT, ...(after !== undefined && after !== null ? { after } : {}) });
            items.push(...page.items);
            after = page.next;
            if (after === null || after === undefined || page.items.length === 0) break;
          }
          // Still more to read: the oldest record read is how far back this scope is known.
          if (after !== null && after !== undefined && items.length) meta[scope] = { coveredFrom: items.reduce((a, r) => (r.ts < a ? r.ts : a), items[0].ts) };
        } catch (e) {
          meta[scope] = { error: e instanceof Error ? e.message : String(e) };
        }
        byScope[scope] = items;
      }
      return { byScope, meta };
    },
    5 * 60_000,
  );
}
