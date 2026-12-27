import { useMemo, useEffect } from 'react';
import '@material-ui/core/styles';
import { usePoll, isTransient } from '../../kit/usePoll.esm.js';
import '../../kit/kit.esm.js';
import '../../kit/components.esm.js';
import '../../kit/FlightLog.esm.js';
import '../../kit/transport.esm.js';
import { ReadError } from '../../kit/read.esm.js';
import 'react/jsx-runtime';
import '../../kit/coverage.esm.js';
import '../../kit/Pager.esm.js';
import '@material-ui/core/Popper';
import '../../kit/kitStyles.esm.js';
import '../../kit/ExpandRow.esm.js';
import { InFlight } from '../../kit/inFlight.esm.js';

const FROM_STEP_MS = 36e5;
const windowFrom = (now, ms) => new Date(Math.floor((now - ms) / FROM_STEP_MS) * FROM_STEP_MS).toISOString();
const SCOPE = /^[\x21-\x7e]{1,256}$/;
function exceptionScope(record) {
  const d = record?.destination;
  const text = (v) => typeof v === "string" ? v : "";
  let scope = text(d?.cluster);
  if (!scope) {
    const w = d?.workspace;
    const [backend, key, name] = [text(w?.backend), text(w?.key), text(w?.name)];
    if (backend && key && name) scope = `${backend}/${key}#${name}`;
  }
  return SCOPE.test(scope) ? scope : void 0;
}
const READ_CONCURRENCY = 6;
const GATE_PAGE_LIMIT = 100;
const GATE_PAGES = 10;
const RESOLUTION_PAGE_LIMIT = 200;
const RESOLUTION_PAGES_PER_SCOPE = 10;
const READ_RETRY_MS = [1e3, 2e3];
const READ_RETRY_AFTER_MAX_MS = 5e3;
const slotsOf = /* @__PURE__ */ new WeakMap();
async function inSlot(api, run) {
  const slots = slotsOf.get(api) ?? { running: 0, waiting: [] };
  slotsOf.set(api, slots);
  if (slots.running >= READ_CONCURRENCY) await new Promise((resolve) => slots.waiting.push(resolve));
  else slots.running += 1;
  try {
    return await run();
  } finally {
    const next = slots.waiting.shift();
    if (next) next();
    else slots.running -= 1;
  }
}
async function inSlotWithRetry(api, run) {
  for (let tries = 0; ; tries += 1) {
    try {
      return await inSlot(api, run);
    } catch (e) {
      const hinted = e instanceof ReadError ? e.retryAfterMs ?? 0 : 0;
      if (!isTransient(e) || tries >= READ_RETRY_MS.length || hinted > READ_RETRY_AFTER_MAX_MS) throw e;
      await new Promise((resolve) => {
        setTimeout(resolve, Math.max(hinted, READ_RETRY_MS[tries]));
      });
    }
  }
}
async function readPages(api, path, params, limit, pages) {
  const items = [];
  let after;
  const page = (size) => {
    const query = { ...params, limit: size, ...after !== void 0 && after !== null ? { after } : {} };
    return inSlotWithRetry(api, () => api.get(path, query));
  };
  try {
    for (let i = 0; i < pages; i += 1) {
      const got = await page(limit);
      items.push(...got.items);
      after = got.next;
      if (after === null || after === void 0 || got.items.length === 0) return { items, failed: false, cut: false };
    }
    return { items, failed: false, cut: (await page(1)).items.length > 0 };
  } catch (error) {
    return { items, failed: true, cut: false, error };
  }
}
const gateInFlight = new InFlight();
function readGateExceptions(api, since) {
  return gateInFlight.read(api, since, async () => {
    const { error, ...got } = await readPages(api, "/v1/exceptions", { since }, GATE_PAGE_LIMIT, GATE_PAGES);
    if (got.failed && got.items.length === 0) throw error;
    return got;
  });
}
const scopesInFlight = new InFlight();
const readScope = (api, scope, since) => scopesInFlight.read(api, `${since} ${scope}`, async () => {
  const { items, failed, cut } = await readPages(api, "/v1/observations", { scope, kind: "resolution", since }, RESOLUTION_PAGE_LIMIT, RESOLUTION_PAGES_PER_SCOPE);
  return { items, failed, cut, since };
});
async function readResolutions(api, scopes, since) {
  return Object.fromEntries(await Promise.all(scopes.map(async (scope) => [scope, await readScope(api, scope, since)])));
}
const onWritten = /* @__PURE__ */ new WeakMap();
function resolutionWritten(api) {
  scopesInFlight.forget(api);
  onWritten.get(api)?.forEach((refresh) => refresh());
}
function useResolutions(api, scopes, since) {
  const polled = usePoll(`res:${since}:${scopes.join("\n")}`, () => readResolutions(api, scopes, since), 6e4);
  const { refresh } = polled;
  const data = useMemo(() => polled.data && Object.fromEntries(Object.entries(polled.data).filter(([, r]) => r.since <= since)), [polled.data, since]);
  useEffect(() => {
    const all = onWritten.get(api) ?? /* @__PURE__ */ new Set();
    onWritten.set(api, all.add(refresh));
    return () => {
      all.delete(refresh);
    };
  }, [api, refresh]);
  return { ...polled, data };
}

export { FROM_STEP_MS, GATE_PAGES, GATE_PAGE_LIMIT, READ_CONCURRENCY, READ_RETRY_MS, RESOLUTION_PAGES_PER_SCOPE, RESOLUTION_PAGE_LIMIT, exceptionScope, readGateExceptions, readResolutions, resolutionWritten, useResolutions, windowFrom };
//# sourceMappingURL=reads.esm.js.map
