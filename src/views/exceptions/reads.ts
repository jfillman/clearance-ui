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

// A scope is 1 to 256 of the bytes 0x21 to 0x7e. All of them are one byte, so the length counts bytes.
const SCOPE = /^[\x21-\x7e]{1,256}$/;

/**
 * The scope a resolution about a gate exception is written in: an exception has none of its own, so it is its
 * destination's (jfillman/clearance docs/gate/exceptions.md, "A gate exception is resolved the same way"). The cluster,
 * else the Terraform workspace as `backend/key#name`; undefined when the record names neither, or the name is not a
 * valid scope. The same rule as the core's ExceptionScope; its cases are in exceptionScope.cases.json.
 */
export function exceptionScope(record: unknown): string | undefined {
  const d = (record as { destination?: { cluster?: unknown; workspace?: unknown } | null } | null | undefined)?.destination;
  const text = (v: unknown): string => (typeof v === 'string' ? v : '');
  let scope = text(d?.cluster);
  if (!scope) {
    const w = d?.workspace as { backend?: unknown; key?: unknown; name?: unknown } | null | undefined;
    const [backend, key, name] = [text(w?.backend), text(w?.key), text(w?.name)];
    if (backend && key && name) scope = `${backend}/${key}#${name}`;
  }
  return SCOPE.test(scope) ? scope : undefined;
}

/** Requests for resolutions that run at once, for everything that reads through one transport. */
export const RESOLUTION_CONCURRENCY = 6;
/** Resolutions in one page. */
export const RESOLUTION_PAGE_LIMIT = 200;
/** Pages of resolutions read for one scope, newest first; a list that goes on past them is cut. */
export const RESOLUTION_PAGES_PER_SCOPE = 10;

interface Slots {
  running: number;
  waiting: Array<() => void>;
}
const slotsOf = new WeakMap<ClearanceRead, Slots>();

async function inSlot<T>(api: ClearanceRead, run: () => Promise<T>): Promise<T> {
  const slots = slotsOf.get(api) ?? { running: 0, waiting: [] };
  slotsOf.set(api, slots);
  // A waiter is handed the slot of the request that ended, so `running` does not change.
  if (slots.running >= RESOLUTION_CONCURRENCY) await new Promise<void>(resolve => slots.waiting.push(resolve));
  else slots.running += 1;
  try {
    return await run();
  } finally {
    const next = slots.waiting.shift();
    if (next) next();
    else slots.running -= 1;
  }
}

export interface ScopeResolutions {
  /** What was read, also when a later page failed or the list was cut. */
  items: ObservationRecord[];
  failed: boolean;
  cut: boolean;
}

export type ResolutionReads = Record<string, ScopeResolutions>;

const scopesInFlight = new WeakMap<ClearanceRead, Map<string, Promise<ScopeResolutions>>>();

/** Callers that ask for a scope while its read is out share it, as the exceptions do. */
function readScope(api: ClearanceRead, scope: string): Promise<ScopeResolutions> {
  const reads = scopesInFlight.get(api) ?? new Map<string, Promise<ScopeResolutions>>();
  scopesInFlight.set(api, reads);
  let out = reads.get(scope);
  if (!out) {
    out = readPages(api, scope).finally(() => reads.delete(scope));
    reads.set(scope, out);
  }
  return out;
}

async function readPages(api: ClearanceRead, scope: string): Promise<ScopeResolutions> {
  const items: ObservationRecord[] = [];
  let after: Page<ObservationRecord>['next'] | undefined;
  const page = (limit: number) => {
    const query = { scope, kind: 'resolution', limit, ...(after !== undefined && after !== null ? { after } : {}) };
    return inSlot(api, () => api.get<Page<ObservationRecord>>('/v1/observations', query));
  };
  try {
    for (let i = 0; i < RESOLUTION_PAGES_PER_SCOPE; i += 1) {
      const got = await page(RESOLUTION_PAGE_LIMIT);
      items.push(...got.items);
      after = got.next;
      if (after === null || after === undefined || got.items.length === 0) return { items, failed: false, cut: false };
    }
    // The core names a next page after every full one, so ask for one record to know whether the list goes on.
    return { items, failed: false, cut: (await page(1)).items.length > 0 };
  } catch {
    return { items, failed: true, cut: false };
  }
}

/** The resolutions of each scope. A scope that cannot be read says so, and does not fail the others. */
export async function readResolutions(api: ClearanceRead, scopes: string[]): Promise<ResolutionReads> {
  return Object.fromEntries(await Promise.all(scopes.map(async scope => [scope, await readScope(api, scope)] as const)));
}
