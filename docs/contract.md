# The host contract

What `@jfillman/clearance-ui` promises a host that embeds its views, and what it asks of that host. A host is any
application that renders the package: a portal, a standalone shell (`app/` in this repository is one), or a test
harness. Read this before pinning a release.

Status: written for 0.2.x. The export table below is checked by `src/contract.test.ts`: adding or removing an export
without a row here fails the test.

## 1. Exports

Everything exported from `src/index.ts` is listed, one row each. Two words:

- **stable**: a host may depend on it. It changes only as [section 4](#4-breaking-changes) says: a minor version bump
  while the package is 0.x, and a CHANGELOG entry under "Breaking".
- **beta**: usable and kept working in practice, but it may change in any minor release with a CHANGELOG entry and no
  warning. Depend on it knowing that.

Anything not exported from `src/index.ts` (files under `src/views/` and `src/kit/` that the index does not name, and
anything in `dist/` beyond it) is internal. Do not deep-import it.

<!-- contract:exports -->

### Views

| Export | Kind | Stability | Module |
|---|---|---|---|
| `ClearancePage` | function | stable | `views/ClearancePage.tsx` |
| `CLEARANCE_VIEWS` | const | stable | `views/ClearancePage.tsx` |
| `ClearanceView` | type | stable | `views/ClearancePage.tsx` |
| `ClearancesView` | function | stable | `views/clearances/ClearancesView.tsx` |
| `ClearanceDetail` | function | stable | `views/clearances/ClearancesView.tsx` |
| `stillNeeds` | function | beta | `views/clearances/ClearancesView.tsx` |
| `stateTone` | function | beta | `views/clearances/ClearancesView.tsx` |
| `ChangeProof` | function | beta | `views/clearances/ChangeProof.tsx` |
| `EvidenceView` | function | stable | `views/evidence/EvidenceView.tsx` |
| `CoverageView` | function | stable | `views/coverage/CoverageView.tsx` |
| `COVERAGE_TABS` | const | stable | `views/coverage/CoverageView.tsx` |
| `isCoverageTab` | const | stable | `views/coverage/CoverageView.tsx` |
| `CoverageTab` | type | stable | `views/coverage/CoverageView.tsx` |
| `OPEN_UNKNOWN_TITLE` | const | beta | `views/coverage/data.ts` |
| `useOpenExceptionCount` | function | beta | `views/coverage/data.ts` |
| `RESOLVE_CHOICES` | const | beta | `views/coverage/resolveMapping.ts` |
| `resolutionFor` | function | beta | `views/coverage/resolveMapping.ts` |
| `ResolveChoice` | type | beta | `views/coverage/resolveMapping.ts` |
| `ResolveChoiceId` | type | beta | `views/coverage/resolveMapping.ts` |
| `ExceptionsView` | function | beta | `views/exceptions/ExceptionsView.tsx` |
| `AttestationsView` | function | stable | `views/attestations/AttestationsView.tsx` |
| `MapTab` | function | beta | `views/map/index.tsx` |
| `PolicyView` | function | stable | `views/policy/PolicyView.tsx` |

### Transport and data access

| Export | Kind | Stability | Module |
|---|---|---|---|
| `parseRetryAfter` | function | beta | `kit/transport.tsx` |
| `ClearanceTransportProvider` | function | stable | `kit/transport.tsx` |
| `useClearanceTransport` | function | stable | `kit/transport.tsx` |
| `Query` | type | stable | `kit/transport.tsx` |
| `TransportError` | class | stable | `kit/transport.tsx` |
| `ReadOptions` | type | stable | `kit/transport.tsx` |
| `ClearanceTransport` | type | stable | `kit/transport.tsx` |
| `createFetchTransport` | function | stable | `kit/fetchTransport.ts` |
| `FetchLike` | type | stable | `kit/fetchTransport.ts` |
| `FetchTransportOptions` | type | stable | `kit/fetchTransport.ts` |
| `createFakeTransport` | function | stable | `kit/fakeTransport.ts` |
| `FakeCall` | type | stable | `kit/fakeTransport.ts` |
| `FakeAnswer` | type | stable | `kit/fakeTransport.ts` |
| `FakeTransport` | type | stable | `kit/fakeTransport.ts` |
| `useClearanceRead` | function | beta | `kit/read.ts` |
| `Params` | type | beta | `kit/read.ts` |
| `ReadError` | class | beta | `kit/read.ts` |
| `READ_TIMEOUT_MS` | const | beta | `kit/read.ts` |
| `ReadUnreachable` | class | beta | `kit/read.ts` |
| `ClearanceRead` | type | beta | `kit/read.ts` |
| `useClearanceWrite` | function | beta | `kit/write.ts` |
| `ControlRefusal` | type | beta | `kit/write.ts` |
| `ControlError` | class | beta | `kit/write.ts` |
| `ClearanceWrite` | type | beta | `kit/write.ts` |
| `BULK_RESOLUTION_LIMIT` | const | beta | `kit/write.ts` |
| `AgentRunStarted` | type | beta | `kit/write.ts` |
| `Hold` | type | beta | `kit/write.ts` |

### Wire types

A wire type is stable only when the core route that returns it is Stable on the core's consumer page: a route in one of the two contract documents. The session and agent-run types answer routes that are not in a contract document yet, so they are beta.

| Export | Kind | Stability | Module |
|---|---|---|---|
| `Tier` | type | stable | `kit/types.ts` |
| `SessionState` | type | beta | `kit/types.ts` |
| `Decision` | type | stable | `kit/types.ts` |
| `SessionLimits` | type | beta | `kit/types.ts` |
| `Session` | type | beta | `kit/types.ts` |
| `SessionOutcome` | type | beta | `kit/types.ts` |
| `RunResult` | type | beta | `kit/types.ts` |
| `EvidenceRecord` | type | stable | `kit/types.ts` |
| `AgentDefinitionView` | type | beta | `kit/types.ts` |
| `RunsIn` | type | beta | `kit/types.ts` |
| `AgentSource` | type | beta | `kit/types.ts` |
| `RejectedPin` | type | beta | `kit/types.ts` |
| `AgentsList` | type | beta | `kit/types.ts` |
| `Page` | type | stable | `kit/types.ts` |
| `TaskTree` | type | beta | `kit/types.ts` |
| `HumanRequest` | type | beta | `kit/types.ts` |
| `EventHistory` | type | beta | `kit/types.ts` |
| `ChangeState` | type | stable | `kit/types.ts` |
| `ChangeReason` | type | stable | `kit/types.ts` |
| `ChangeRequirement` | type | stable | `kit/types.ts` |
| `ChangeApproval` | type | stable | `kit/types.ts` |
| `ChangeObject` | type | stable | `kit/types.ts` |
| `Change` | type | stable | `kit/types.ts` |
| `RecordRef` | type | stable | `kit/types.ts` |
| `VerificationBrief` | type | beta | `kit/types.ts` |
| `ChangeOutcome` | type | stable | `kit/types.ts` |
| `ChangeAttestation` | type | beta | `kit/types.ts` |
| `ChangeRecordItem` | type | beta | `kit/types.ts` |
| `AttestationRow` | type | beta | `kit/types.ts` |
| `VerifyAnswer` | type | beta | `kit/types.ts` |
| `AttestationConfig` | type | beta | `kit/types.ts` |
| `RuntimeEntry` | type | beta | `kit/types.ts` |
| `RuntimeCatalog` | type | beta | `kit/types.ts` |
| `DefinitionDrift` | type | beta | `kit/types.ts` |
| `CoverageHealth` | type | beta | `kit/types.ts` |
| `ObserveItem` | type | beta | `kit/types.ts` |
| `ObservePart` | type | beta | `kit/types.ts` |
| `ObserveSourceHealth` | type | beta | `kit/types.ts` |
| `ObserveSegment` | type | beta | `kit/types.ts` |
| `CoverageStatement` | type | beta | `kit/types.ts` |
| `ObservationRecord` | type | beta | `kit/types.ts` |
| `RESOLUTION_STATES` | const | beta | `kit/types.ts` |
| `RESOLUTION_CAUSES` | const | beta | `kit/types.ts` |
| `ResolutionState` | type | beta | `kit/types.ts` |
| `ResolutionCause` | type | beta | `kit/types.ts` |
| `Resolution` | type | beta | `kit/types.ts` |
| `ResolutionRecorded` | type | beta | `kit/types.ts` |
| `BulkResolutionRecorded` | type | beta | `kit/types.ts` |
| `ScopeList` | type | beta | `kit/types.ts` |
| `GatePolicy` | type | beta | `kit/types.ts` |

### Tokens, formatting and polling

| Export | Kind | Stability | Module |
|---|---|---|---|
| `tokensForTheme` | function | stable | `kit/tokens.ts` |
| `useClearanceTokens` | function | stable | `kit/tokens.ts` |
| `ClearanceTokens` | type | stable | `kit/tokens.ts` |
| `fontDisplay` | const | beta | `kit/tokens.ts` |
| `fontBody` | const | beta | `kit/tokens.ts` |
| `fontMono` | const | beta | `kit/tokens.ts` |
| `fontScale` | const | beta | `kit/tokens.ts` |
| `relativeTime` | function | beta | `kit/format.ts` |
| `clock` | function | beta | `kit/format.ts` |
| `dateTime` | function | beta | `kit/format.ts` |
| `dateTimeShort` | function | beta | `kit/format.ts` |
| `utcDateTime` | function | beta | `kit/format.ts` |
| `whenTitle` | function | beta | `kit/format.ts` |
| `compact` | function | beta | `kit/format.ts` |
| `ratio` | function | beta | `kit/format.ts` |
| `runsInOf` | function | beta | `kit/format.ts` |
| `shortPrincipal` | const | beta | `kit/format.ts` |
| `isWorkload` | const | beta | `kit/format.ts` |
| `TimeOptions` | type | beta | `kit/format.ts` |
| `RUNS_IN_TEXT` | const | beta | `kit/format.ts` |
| `preventFocusScroll` | const | beta | `kit/format.ts` |
| `isTransient` | function | beta | `kit/usePoll.ts` |
| `usePoll` | function | beta | `kit/usePoll.ts` |
| `Polled` | type | beta | `kit/usePoll.ts` |
| `useMountedNow` | function | beta | `kit/now.ts` |

### Kit components

| Export | Kind | Stability | Module |
|---|---|---|---|
| `Tooltip` | function | beta | `kit/kit.tsx` |
| `ActionReason` | function | beta | `kit/kit.tsx` |
| `PageHeader` | function | beta | `kit/kit.tsx` |
| `SectionLabel` | function | beta | `kit/kit.tsx` |
| `ColumnLabel` | function | beta | `kit/kit.tsx` |
| `Button` | function | beta | `kit/kit.tsx` |
| `Checkbox` | function | beta | `kit/kit.tsx` |
| `IconButton` | function | beta | `kit/kit.tsx` |
| `Chip` | function | beta | `kit/kit.tsx` |
| `StatusChip` | function | beta | `kit/kit.tsx` |
| `FilterChips` | function | beta | `kit/kit.tsx` |
| `FilterChip` | function | beta | `kit/kit.tsx` |
| `FilterGroup` | function | beta | `kit/kit.tsx` |
| `FilterSelect` | function | beta | `kit/kit.tsx` |
| `FilterInput` | function | beta | `kit/kit.tsx` |
| `SearchField` | function | beta | `kit/kit.tsx` |
| `FilterBar` | function | beta | `kit/kit.tsx` |
| `useTextLinkClass` | function | beta | `kit/kit.tsx` |
| `TextLink` | function | beta | `kit/kit.tsx` |
| `Subtabs` | function | beta | `kit/kit.tsx` |
| `Field` | function | beta | `kit/kit.tsx` |
| `useInputClass` | function | beta | `kit/kit.tsx` |
| `Section` | function | beta | `kit/kit.tsx` |
| `SectionTitle` | function | beta | `kit/kit.tsx` |
| `EmptyNote` | function | beta | `kit/kit.tsx` |
| `Hint` | function | beta | `kit/kit.tsx` |
| `Count` | function | beta | `kit/kit.tsx` |
| `Fact` | function | beta | `kit/kit.tsx` |
| `FactGrid` | function | beta | `kit/kit.tsx` |
| `useTableKit` | function | beta | `kit/kit.tsx` |
| `Tile` | function | beta | `kit/kit.tsx` |
| `Callout` | function | beta | `kit/kit.tsx` |
| `Stat` | function | beta | `kit/kit.tsx` |
| `StatRow` | function | beta | `kit/kit.tsx` |
| `Skeleton` | function | beta | `kit/kit.tsx` |
| `PanelSkeleton` | function | beta | `kit/kit.tsx` |
| `TabSkeleton` | function | beta | `kit/kit.tsx` |
| `TabError` | function | beta | `kit/kit.tsx` |
| `CopyButton` | function | beta | `kit/kit.tsx` |
| `YamlBlock` | function | beta | `kit/kit.tsx` |
| `Panel` | const | beta | `kit/kit.tsx` |
| `ButtonVariant` | type | beta | `kit/kit.tsx` |
| `Tone` | type | beta | `kit/kit.tsx` |
| `StatusTone` | type | beta | `kit/kit.tsx` |
| `FilterOption` | type | beta | `kit/kit.tsx` |
| `Card` | const | beta | `kit/kit.tsx` |
| `CalloutTone` | type | beta | `kit/kit.tsx` |
| `TierChip` | function | beta | `kit/components.tsx` |
| `DecisionChip` | function | beta | `kit/components.tsx` |
| `KindChip` | function | beta | `kit/components.tsx` |
| `outcomeLabel` | function | beta | `kit/components.tsx` |
| `StateChip` | function | beta | `kit/components.tsx` |
| `BudgetBar` | function | beta | `kit/components.tsx` |
| `formatMinutes` | function | beta | `kit/components.tsx` |
| `BudgetBars` | function | beta | `kit/components.tsx` |
| `SessionBudgets` | function | beta | `kit/components.tsx` |
| `VerifiedClaimed` | function | beta | `kit/components.tsx` |
| `tierTone` | const | beta | `kit/components.tsx` |
| `summarize` | function | beta | `kit/FlightLog.tsx` |
| `FlightLog` | function | beta | `kit/FlightLog.tsx` |
| `FLIGHT_LOG_MAX_HEIGHT` | const | beta | `kit/FlightLog.tsx` |
| `ProductMark` | function | beta | `kit/ProductMark.tsx` |
| `Product` | type | beta | `kit/ProductMark.tsx` |
| `pageSlice` | function | beta | `kit/Pager.tsx` |
| `Pager` | function | beta | `kit/Pager.tsx` |
| `PAGE_SIZES` | const | beta | `kit/Pager.tsx` |
| `DEFAULT_PAGE_SIZE` | const | beta | `kit/Pager.tsx` |
| `tierDefs` | function | beta | `kit/tiers.tsx` |
| `useTierPolicy` | function | beta | `kit/tiers.tsx` |
| `tierWhy` | function | beta | `kit/tiers.tsx` |
| `TierBadge` | function | beta | `kit/tiers.tsx` |
| `tierCountsOf` | function | beta | `kit/tiers.tsx` |
| `TierMix` | function | beta | `kit/tiers.tsx` |
| `TierKey` | function | beta | `kit/tiers.tsx` |
| `TierFilter` | function | beta | `kit/tiers.tsx` |
| `BASELINE_POLICY` | const | beta | `kit/tiers.tsx` |
| `TierPolicy` | type | beta | `kit/tiers.tsx` |
| `TierDef` | type | beta | `kit/tiers.tsx` |
| `NOT_TIERED` | const | beta | `kit/tiers.tsx` |
| `TIER_FLOOR_NOTE` | const | beta | `kit/tiers.tsx` |
| `TierCounts` | type | beta | `kit/tiers.tsx` |
| `useOneOpen` | function | beta | `kit/ExpandRow.tsx` |
| `ExpandRow` | function | beta | `kit/ExpandRow.tsx` |
| `ExpandRowProps` | type | beta | `kit/ExpandRow.tsx` |
| `Time` | function | beta | `kit/Time.tsx` |

### Coverage kit

| Export | Kind | Stability | Module |
|---|---|---|---|
| `summarizeCoverage` | function | beta | `kit/coverage.tsx` |
| `readDeniedText` | function | beta | `kit/coverage.tsx` |
| `CoverageBanner` | function | beta | `kit/coverage.tsx` |
| `useScopes` | function | beta | `kit/coverage.tsx` |
| `useCoverage` | function | beta | `kit/coverage.tsx` |
| `CoverageStrip` | function | beta | `kit/coverage.tsx` |
| `healthTone` | const | beta | `kit/coverage.tsx` |
| `BannerSummary` | type | beta | `kit/coverage.tsx` |
| `statusOf` | const | beta | `kit/coverage.tsx` |
| `CoverageBannerProps` | type | beta | `kit/coverage.tsx` |
| `retryDelayMs` | function | beta | `kit/coveragePoll.ts` |
| `coveragePollerFor` | function | beta | `kit/coveragePoll.ts` |
| `useCoveragePoll` | function | beta | `kit/coveragePoll.ts` |
| `COVERAGE_POLL_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_REFOCUS_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_MAX_STALE_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_BACKOFF_BASE_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_BACKOFF_CAP_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_RETRY_AFTER_MAX_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_REQUEST_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_ABORT_GRACE_MS` | const | beta | `kit/coveragePoll.ts` |
| `COVERAGE_CONCURRENCY` | const | beta | `kit/coveragePoll.ts` |
| `isBusyStatus` | const | beta | `kit/coveragePoll.ts` |
| `CoverageSnapshot` | type | beta | `kit/coveragePoll.ts` |
| `CoveragePollerOptions` | type | beta | `kit/coveragePoll.ts` |
| `CoveragePoller` | class | beta | `kit/coveragePoll.ts` |
| `CoverageRead` | type | beta | `kit/coveragePoll.ts` |

<!-- /contract:exports -->

Adding an export: add a row above in the right group, with its kind and stability, in the same change. A new export
starts as beta unless it is part of the transport seam, a view a host mounts, or a wire type of an API route that is
already stable in the core's contract.

## 2. What a host supplies

The views reach everything through React context, so a host wraps them in four things.

1. **A transport.** `<ClearanceTransportProvider transport={...}>` takes a `ClearanceTransport`: `get`, `getText`, `post`
   and `delete` (and optionally `stream`), each taking a clearance-api path such as `/v1/clearances` relative to wherever
   the host reaches it. A request the server refuses throws `TransportError` with the HTTP status and the parsed body.
   `createFetchTransport` builds one on `fetch` for a same-origin or proxied API; `createFakeTransport` serves tests.
   Without a provider the hooks throw "No ClearanceTransport".
2. **A router.** `ClearancePage` reads and writes the URL's query string with react-router-dom's `useSearchParams`, so it
   must render inside a React Router v6 router (`BrowserRouter`, `MemoryRouter` or a data router). The package never
   creates a router.
3. **Material UI's theme provider.** The kit reads its light or dark tokens from the theme's `palette.type`
   (`useClearanceTokens`), so the views render inside a Material UI v4 `ThemeProvider`. Without a theme they render in
   light.
4. **The routes the views link to.** The views do not link to paths of their own. `ClearancePage` navigates by query
   string on whatever route the host mounted it at, so the host mounts `ClearancePage` at one route and keeps the query
   string intact. The parameters it reads and writes:

   | Query parameter | Values | Meaning |
   |---|---|---|
   | `view` | `clearances`, `evidence`, `coverage`, `attestations`, `map`, `policy` | The section shown (default `evidence`). `exceptions` is the old name for `coverage` with `tab=open` and still lands there. |
   | `change` | a change id | With `view=clearances` or `view=attestations`: opens that change. A link to a pull request's clearance (the gate's comment) uses `?view=clearances&change=<id>`. |
   | `app` | an app name | With `view=evidence`: starts filtered to that app. |
   | `tab` | `open`, `not-attributed`, `limits` | With `view=coverage`: the Coverage tab. |
   | `scope` | a scope name | With `view=coverage`: starts filtered to that scope. |
   | `target` | a target id | With `view=map`: one environment's detail. |

   A host that mounts the views one by one (`ClearancesView`, `EvidenceView`, `CoverageView`, `AttestationsView`,
   `PolicyView`, `MapTab`) wires the same navigation itself through their props (`initial`, `initialApp`, `tab`, `scope`,
   `target`, `onScope`, `onTab`, `onOpenTarget`, `onNavigate`, `onOpenChange`). Some links in the views leave the host:
   the proof panel links to the pull request, workflow run and commit that the records name, as plain `https` anchors.

The standalone shell's own routes (`/clearances`, `/evidence`, `/coverage`, `/attestations`, `/map`, `/policy`, and
`/exceptions` redirecting to `/coverage`) are the shell's choice, not part of this contract.

### The API routes the views call

All paths are clearance-api's, through the transport: `/v1/clearances` (list, `/{id}`, `/{id}/records`, `/counts`,
`/{id}/clear`, `/{id}/deny`, `/{id}/attestation`, `/{id}/attestation/verify`), `/v1/attestations`, `/v1/attestation-config`,
`/v1/evidence` (and `/counts`), `/v1/coverage`, `/v1/observations` (`/health`, `/resolutions`, `/{seq}/resolution`),
`/v1/exceptions`, `/v1/map`, `/v1/policy` (and `/explain`), `/v1/clearance-policy`, `/v1/agents` (`/{agent}/hold`,
`/{agent}/runs`) and `/v1/sessions/{id}` (`/freeze`, `/end`).

Two paths are not clearance-api's: the host's transport answers them itself.

- `/scopes` returns `{ scopes: string[], source: 'coverage' | 'config' | 'none', truncated?: boolean }` (`ScopeList`):
  the scopes Coverage lists and polls. Set `truncated: true` when there are more scopes than the list names
  (`GET /v1/coverage?names=only` says so with a field of the same name). The views then say that the list is not
  complete, and the open-exception count reads "?". A host that leaves the field out is taken to give the whole
  list. If the read fails, Coverage shows a notice in place of its scope list and health matrix: the read-denied notice
  for a 403, the unreachable notice for a 503, and the error's own message otherwise.
- `/me` returns `{ admin: boolean }`: whether the signed-in person may resolve exceptions. Without it, or with
  `admin: false`, the exceptions view is read only.

A package release needs a core release that serves them; a view that starts needing a route an older core lacks is a
breaking change ([section 4](#4-breaking-changes)).

## 3. Peers

Declared in `package.json` `peerDependencies`. The package has no `dependencies`: it brings nothing of its own.

| Peer | Range |
|---|---|
| `react` | `^17.0.0 \|\| ^18.0.0` |
| `react-dom` | `^17.0.0 \|\| ^18.0.0` |
| `react-router-dom` | `^6.3.0 \|\| ^7.0.0` |
| `@material-ui/core` (Material UI v4) | `^4.12.2` |

The host's versions must satisfy these ranges. Raising one to a new major is a breaking change.

## 4. Breaking changes

These are breaking, for a stable export or for the peers:

- removing or renaming an export;
- changing a transport method's signature (`get`, `getText`, `post`, `delete`, `stream`) or what `TransportError` carries;
- raising a peer dependency's major version (dropping React 17, say);
- a view needing an API route that the matching core release lacks.
- changing the shape of the host-answered `/scopes` or `/me` responses ([section 2](#2-what-a-host-supplies)).

Widening a union of values the core returns (a new proposer kind, state or reason) is additive, not breaking; the CHANGELOG entry names the new value.
Adding an optional field, whose absence means what it meant before, is additive.

Each needs a **minor** version bump while the package is 0.x (a major one from 1.0), and an entry under a **Breaking**
heading in `CHANGELOG.md`. Patch releases never break a stable export. A beta export may change in any minor release; the
CHANGELOG says so.

## 5. Identity models

The package signs nobody in and holds no credential: whoever supplies the transport decides which identity the core
sees. Two models are supported.

### Person's own token

The host signs the person in and forwards their ID token as the bearer on every call. The core's own `clearance web`
does this: it signs the person in at the people identity provider, keeps the session on the server and sends the
person's ID token upstream (see the core's [web.md](https://github.com/jfillman/clearance/blob/main/docs/web.md)). The
core verifies the token itself, so the person's allowlist, roles and who-may-clear rules apply as they do for the CLI.

Every operation is available, including those that need a **fresh sign-in**. The core refuses a write whose sign-in is
older than the deployment allows (`CLEARANCE_FRESH_AUTH_TIER2`, `CLEARANCE_FRESH_AUTH_TIER3_BREAKGLASS`) with HTTP 401 and
`rule: "DG-AUTH-NOT-FRESH"`; the host sends the person through a fresh sign-in and the person repeats the action. The shell
does this when `clearance web` adds the `X-Clearance-Reauth` header to the 401 and tells the page where to go: it first
shows a notice saying why, and follows the URL when the person presses Continue.

### Delegate

The host's workload identity calls the core, and each call carries a header naming the person it acts for: a portal that
calls with its own workload identity, for example.

- **The header** is `X-Clearance-On-Behalf-Of` by default; a deployment may rename it with
  `CLEARANCE_ON_BEHALF_OF_HEADER`. The value is the person's identity as the core knows it, in the form `user:<login>`.
- **Who may delegate.** The core accepts the header only from callers whose principal matches a glob in
  `CLEARANCE_DELEGATES`. From any other caller the call is refused (`403`, rule `DG-DELEGATE`).
- **What the core still checks.** For the person named, the core applies its own rules: the admin list
  (`CLEARANCE_ADMINS`) for resolutions, break-glass, packets and ledger-key rotation, and the approver rules for clearing
  a change. `CLEARANCE_DELEGATE_PERSON_ALLOWED` restricts which persons a delegate may name; unset, any `user:<name>`.
- **What it refuses.** A delegate cannot present the person's ID token, so it cannot prove when the person last signed
  in. The operations that need a fresh sign-in are clearing a tier 2 change, clearing a tier 3 change, and opening or
  closing break-glass. With `CLEARANCE_FRESH_AUTH_DELEGATES=require`, the core refuses these from a delegate unless the
  call carries `X-Clearance-Auth-Time` (the person's sign-in time, unix seconds) and it is recent enough, answering
  `401` `DG-AUTH-NOT-FRESH`. With the default, `exempt`, the core does not check a delegate-named write's freshness at
  all: set `require` where tier 2 or 3 clears or break-glass go through a delegate.
- **What this model trusts.** The host is trusted to name the right person. The core cannot check that the person
  signed in, or that they asked for this action; it checks only that the caller is listed in `CLEARANCE_DELEGATES`, and
  what the named person may do. A host that names the wrong person, or lets one user act as another, acts with that other
  person's authority, as far as the core can tell. Keep `CLEARANCE_DELEGATES` to the callers that must be there, and set
  `CLEARANCE_DELEGATE_PERSON_ALLOWED`. A forwarded sign-in time is likewise the host's word.

The evidence record of a delegated action names the delegate as the issuer (`delegate:<principal>`), so the chain shows
which model was used.
