import { useEffect, useMemo } from 'react';
import { isTransient, ReadError, usePoll, type ClearanceRead, type ObservationRecord, type Page, type Polled } from '../../kit';
import { InFlight } from '../../kit/inFlight';

// The reads that the exceptions list and the open-exception count both make.

/** A window starts on a whole step, so that components that mount some milliseconds apart ask for the same window. */
export const FROM_STEP_MS = 3_600_000;

/** The start of the window of the last `ms`, rounded down: never shorter than asked, at most one step longer. */
export const windowFrom = (now: number, ms: number): string => new Date(Math.floor((now - ms) / FROM_STEP_MS) * FROM_STEP_MS).toISOString();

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

/** Requests of these reads that run at once, for everything that reads through one transport. */
export const READ_CONCURRENCY = 6;
/** The gate's exceptions in one page. */
export const GATE_PAGE_LIMIT = 100;
/** Pages of the gate's exceptions read for one window, newest first; a list that goes on past them is cut. */
export const GATE_PAGES = 10;
/** Resolutions in one page. */
export const RESOLUTION_PAGE_LIMIT = 200;
/** Pages of resolutions read for one scope, newest first; a list that goes on past them is cut. */
export const RESOLUTION_PAGES_PER_SCOPE = 10;
/** The waits before a request that failed in passing is tried again. */
export const READ_RETRY_MS = [1_000, 2_000];
/** A server that asks for a longer wait than this is left to the next poll. */
const READ_RETRY_AFTER_MAX_MS = 5_000;

interface Slots {
  running: number;
  waiting: Array<() => void>;
}
const slotsOf = new WeakMap<ClearanceRead, Slots>();

async function inSlot<T>(api: ClearanceRead, run: () => Promise<T>): Promise<T> {
  const slots = slotsOf.get(api) ?? { running: 0, waiting: [] };
  slotsOf.set(api, slots);
  // A waiter is handed the slot of the request that ended, so `running` does not change.
  if (slots.running >= READ_CONCURRENCY) await new Promise<void>(resolve => slots.waiting.push(resolve));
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
      if (!isTransient(e) || tries >= READ_RETRY_MS.length || hinted > READ_RETRY_AFTER_MAX_MS) throw e;
      await new Promise<void>(resolve => { setTimeout(resolve, Math.max(hinted, READ_RETRY_MS[tries])); });
    }
  }
}

interface NewestFirst {
  /** What was read, newest first, also when a later page failed or the list was cut. */
  items: ObservationRecord[];
  failed: boolean;
  /** The list goes on past the last page that is read. */
  cut: boolean;
}

/** Follows `next` for at most `pages` pages. `error` is why a page could not be read. */
async function readPages(api: ClearanceRead, path: string, params: Record<string, string>, limit: number, pages: number): Promise<NewestFirst & { error?: unknown }> {
  const items: ObservationRecord[] = [];
  let after: Page<ObservationRecord>['next'] | undefined;
  const page = (size: number) => {
    const query = { ...params, limit: size, ...(after !== undefined && after !== null ? { after } : {}) };
    return inSlotWithRetry(api, () => api.get<Page<ObservationRecord>>(path, query));
  };
  try {
    for (let i = 0; i < pages; i += 1) {
      const got = await page(limit);
      items.push(...got.items);
      after = got.next;
      if (after === null || after === undefined || got.items.length === 0) return { items, failed: false, cut: false };
    }
    // The core names a next page after every full one, so ask for one record to know whether the list goes on.
    return { items, failed: false, cut: (await page(1)).items.length > 0 };
  } catch (error) {
    return { items, failed: true, cut: false, error };
  }
}

export type GateExceptions = NewestFirst;

const gateInFlight = new InFlight<GateExceptions>();

/** GET /v1/exceptions since `since`. It fails only when nothing could be read; a later page that fails is `failed`. */
export function readGateExceptions(api: ClearanceRead, since: string): Promise<GateExceptions> {
  return gateInFlight.read(api, since, async () => {
    const { error, ...got } = await readPages(api, '/v1/exceptions', { since }, GATE_PAGE_LIMIT, GATE_PAGES);
    if (got.failed && got.items.length === 0) throw error;
    return got;
  });
}

export interface ScopeResolutions extends NewestFirst {
  /** The start of the window that was read. */
  since: string;
}

export type ResolutionReads = Record<string, ScopeResolutions>;

const scopesInFlight = new InFlight<ScopeResolutions>();

const readScope = (api: ClearanceRead, scope: string, since: string): Promise<ScopeResolutions> =>
  scopesInFlight.read(api, `${since} ${scope}`, async () => {
    const { items, failed, cut } = await readPages(api, '/v1/observations', { scope, kind: 'resolution', since }, RESOLUTION_PAGE_LIMIT, RESOLUTION_PAGES_PER_SCOPE);
    return { items, failed, cut, since };
  });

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
  scopesInFlight.forget(api);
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
