import type { ClearanceRead, ObservationRecord, Page } from '../../kit';

// The reads that the exceptions list and the open-exception count both make.

/** A window starts on a whole step, so that components that mount some milliseconds apart ask for the same window. */
export const FROM_STEP_MS = 3_600_000;

/** The start of the window of the last `ms`, rounded down: never shorter than asked, at most one step longer. */
export const windowFrom = (now: number, ms: number): string => new Date(Math.floor((now - ms) / FROM_STEP_MS) * FROM_STEP_MS).toISOString();

const gateInFlight = new WeakMap<ClearanceRead, Map<string, Promise<Page<ObservationRecord>>>>();

/** GET /v1/exceptions since `since`. Callers that ask while the same read is out share it. */
export function readGateExceptions(api: ClearanceRead, since: string): Promise<Page<ObservationRecord>> {
  let reads = gateInFlight.get(api);
  if (!reads) {
    reads = new Map();
    gateInFlight.set(api, reads);
  }
  let out = reads.get(since);
  if (!out) {
    const mine = reads;
    out = api.get<Page<ObservationRecord>>('/v1/exceptions', { since, limit: 100 }).finally(() => mine.delete(since));
    mine.set(since, out);
  }
  return out;
}
