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

export { FROM_STEP_MS, readGateExceptions, windowFrom };
//# sourceMappingURL=reads.esm.js.map
