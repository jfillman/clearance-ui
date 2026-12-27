const FROM_STEP_MS = 36e5;
const windowFrom = (now, ms) => new Date(Math.floor((now - ms) / FROM_STEP_MS) * FROM_STEP_MS).toISOString();
const gateInFlight = /* @__PURE__ */ new WeakMap();
function readGateExceptions(api, since) {
  let reads = gateInFlight.get(api);
  if (!reads) {
    reads = /* @__PURE__ */ new Map();
    gateInFlight.set(api, reads);
  }
  let out = reads.get(since);
  if (!out) {
    const mine = reads;
    out = api.get("/v1/exceptions", { since, limit: 100 }).finally(() => mine.delete(since));
    mine.set(since, out);
  }
  return out;
}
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
const RESOLUTION_CONCURRENCY = 6;
const RESOLUTION_PAGE_LIMIT = 200;
const RESOLUTION_PAGES_PER_SCOPE = 10;
const slotsOf = /* @__PURE__ */ new WeakMap();
async function inSlot(api, run) {
  const slots = slotsOf.get(api) ?? { running: 0, waiting: [] };
  slotsOf.set(api, slots);
  if (slots.running >= RESOLUTION_CONCURRENCY) await new Promise((resolve) => slots.waiting.push(resolve));
  else slots.running += 1;
  try {
    return await run();
  } finally {
    const next = slots.waiting.shift();
    if (next) next();
    else slots.running -= 1;
  }
}
const scopesInFlight = /* @__PURE__ */ new WeakMap();
function readScope(api, scope) {
  const reads = scopesInFlight.get(api) ?? /* @__PURE__ */ new Map();
  scopesInFlight.set(api, reads);
  let out = reads.get(scope);
  if (!out) {
    out = readPages(api, scope).finally(() => reads.delete(scope));
    reads.set(scope, out);
  }
  return out;
}
async function readPages(api, scope) {
  const items = [];
  let after;
  const page = (limit) => {
    const query = { scope, kind: "resolution", limit, ...after !== void 0 && after !== null ? { after } : {} };
    return inSlot(api, () => api.get("/v1/observations", query));
  };
  try {
    for (let i = 0; i < RESOLUTION_PAGES_PER_SCOPE; i += 1) {
      const got = await page(RESOLUTION_PAGE_LIMIT);
      items.push(...got.items);
      after = got.next;
      if (after === null || after === void 0 || got.items.length === 0) return { items, failed: false, cut: false };
    }
    return { items, failed: false, cut: (await page(1)).items.length > 0 };
  } catch {
    return { items, failed: true, cut: false };
  }
}
async function readResolutions(api, scopes) {
  return Object.fromEntries(await Promise.all(scopes.map(async (scope) => [scope, await readScope(api, scope)])));
}

export { FROM_STEP_MS, RESOLUTION_CONCURRENCY, RESOLUTION_PAGES_PER_SCOPE, RESOLUTION_PAGE_LIMIT, exceptionScope, readGateExceptions, readResolutions, windowFrom };
//# sourceMappingURL=reads.esm.js.map
