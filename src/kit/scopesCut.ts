import type { ScopeList } from './types';

/** What to say when the host's list of scopes is not complete; undefined when it is, or when the host does not say. */
export const scopesCutText = (list: ScopeList | undefined): string | undefined =>
  list?.truncated === true
    ? `Clearance observes more scopes than the ${list.scopes.length} listed here. What happened in the others is not on this page.`
    : undefined;
