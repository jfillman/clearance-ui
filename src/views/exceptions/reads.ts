import { useEffect, useMemo } from 'react';
import { isTransient, ReadError, usePoll, type ClearanceRead, type ObservationRecord, type Page, type Polled } from '../../kit';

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
/** The waits before a request that failed in passing is tried again. */
export const RESOLUTION_RETRY_MS = [1_000, 2_000];
/** A server that asks for a longer wait than this is left to the next poll. */
const RESOLUTION_RETRY_AFTER_MAX_MS = 5_000;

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

/** One request in a slot; a passing fault is tried again after a wait that holds no slot. */
async function inSlotWithRetry<T>(api: ClearanceRead, run: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries += 1) {
    try {
      return await inSlot(api, run);
    } catch (e) {
      const hinted = e instanceof ReadError ? e.retryAfterMs ?? 0 : 0;
      if (!isTransient(e) || tries >= RESOLUTION_RETRY_MS.length || hinted > RESOLUTION_RETRY_AFTER_MAX_MS) throw e;
      await new Promise<void>(resolve => { setTimeout(resolve, Math.max(hinted, RESOLUTION_RETRY_MS[tries])); });
    }
  }
}

export interface ScopeResolutions {
  /** What was read, newest first, also when a later page failed or the list was cut. */
  items: ObservationRecord[];
  /** The start of the window that was read. */
  since: string;
  failed: boolean;
  cut: boolean;
}

export type ResolutionReads = Record<string, ScopeResolutions>;

const scopesInFlight = new WeakMap<ClearanceRead, Map<string, Promise<ScopeResolutions>>>();

/** Callers that ask for the same scope and window while the read is out share it, as they do for the exceptions. */
function readScope(api: ClearanceRead, scope: string, since: string): Promise<ScopeResolutions> {
  const reads = scopesInFlight.get(api) ?? new Map<string, Promise<ScopeResolutions>>();
  scopesInFlight.set(api, reads);
  const key = `${since} ${scope}`;
  let out = reads.get(key);
  if (!out) {
    out = readPages(api, scope, since).finally(() => reads.delete(key));
    reads.set(key, out);
  }
  return out;
}

async function readPages(api: ClearanceRead, scope: string, since: string): Promise<ScopeResolutions> {
  const items: ObservationRecord[] = [];
  let after: Page<ObservationRecord>['next'] | undefined;
  const page = (limit: number) => {
    const query = { scope, kind: 'resolution', since, limit, ...(after !== undefined && after !== null ? { after } : {}) };
    return inSlotWithRetry(api, () => api.get<Page<ObservationRecord>>('/v1/observations', query));
  };
  try {
    for (let i = 0; i < RESOLUTION_PAGES_PER_SCOPE; i += 1) {
      const got = await page(RESOLUTION_PAGE_LIMIT);
      items.push(...got.items);
      after = got.next;
      if (after === null || after === undefined || got.items.length === 0) return { items, since, failed: false, cut: false };
    }
    // The core names a next page after every full one, so ask for one record to know whether the list goes on.
    return { items, since, failed: false, cut: (await page(1)).items.length > 0 };
  } catch {
    return { items, since, failed: true, cut: false };
  }
}

/**
 * The resolutions of each scope written since `since`. A resolution is newer than the record it is about, so none is
 * missed for a record of the same window. A scope that cannot be read says so, and does not fail the others.
 */
export async function readResolutions(api: ClearanceRead, scopes: string[], since: string): Promise<ResolutionReads> {
  return Object.fromEntries(await Promise.all(scopes.map(async scope => [scope, await readScope(api, scope, since)] as const)));
}

const onWritten = new WeakMap<ClearanceRead, Set<() => void>>();

/** Call after a resolution was written: everything that shows resolutions reads again, and joins no read from before. */
export function resolutionWritten(api: ClearanceRead): void {
  scopesInFlight.delete(api);
  onWritten.get(api)?.forEach(refresh => refresh());
}

/** The resolutions of these scopes since `since`, read again each minute and after every resolution written here. */
export function useResolutions(api: ClearanceRead, scopes: string[], since: string): Polled<ResolutionReads> {
  const polled = usePoll<ResolutionReads>(`res:${since}:${scopes.join('\n')}`, () => readResolutions(api, scopes, since), 60_000);
  const { refresh } = polled;
  // The poll keeps its last data while a new key is read. A read of a shorter window would call a resolved record open.
  const data = useMemo(() => polled.data && Object.fromEntries(Object.entries(polled.data).filter(([, r]) => r.since <= since)), [polled.data, since]);
  useEffect(() => {
    const all = onWritten.get(api) ?? new Set<() => void>();
    onWritten.set(api, all.add(refresh));
    return () => { all.delete(refresh); };
  }, [api, refresh]);
  return { ...polled, data };
}
