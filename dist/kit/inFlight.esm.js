class InFlight {
  reads = /* @__PURE__ */ new WeakMap();
  read(api, key, start) {
    const mine = this.reads.get(api) ?? /* @__PURE__ */ new Map();
    this.reads.set(api, mine);
    let out = mine.get(key);
    if (!out) {
      out = start().finally(() => mine.delete(key));
      mine.set(key, out);
    }
    return out;
  }
  /** The next caller starts a new read: one that is out may be from before a change. */
  forget(api) {
    this.reads.delete(api);
  }
}

export { InFlight };
//# sourceMappingURL=inFlight.esm.js.map
