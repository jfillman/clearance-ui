import type { ClearanceRead } from './read';

/** Reads that are out, shared by callers that ask for the same thing through the same transport until the answer comes. */
export class InFlight<T> {
  private readonly reads = new WeakMap<ClearanceRead, Map<string, Promise<T>>>();

  read(api: ClearanceRead, key: string, start: () => Promise<T>): Promise<T> {
    const mine = this.reads.get(api) ?? new Map<string, Promise<T>>();
    this.reads.set(api, mine);
    let out = mine.get(key);
    if (!out) {
      out = start().finally(() => mine.delete(key));
      mine.set(key, out);
    }
    return out;
  }

  /** The next caller starts a new read: one that is out may be from before a change. */
  forget(api: ClearanceRead): void {
    this.reads.delete(api);
  }
}
