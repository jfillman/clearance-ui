# Changelog

What each `@jfillman/clearance-ui` release changed. The format is [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
While the package is 0.x, a breaking change to a stable export (see [docs/contract.md](docs/contract.md)) needs a minor
version bump and an entry under a **Breaking** heading here. Releases before this file was started are in the git
history (`git log --oneline`, the `release:` commits).

## [Unreleased]

### Added

- A host can say that its list of scopes is not complete: the optional field `truncated` in the answer of `/scopes`
  (`ScopeList`). The Coverage page then says so, and the navigation count shows "?". The standalone web app passes on what
  the Clearance API says. A host that leaves the field out is taken to give the whole list, as before (#50).

### Changed

- The gate's exceptions are read up to the newest 1000 records of the period, not only the newest 100. When there are more,
  or when not all could be read, the page says so and the navigation count shows "?". Before, neither said that
  the list was cut, and a list that could not be read looked empty.
- The exceptions list asks for the resolutions of the active scope and of the scopes of its gate exceptions, and the
  navigation count for those of its gate exceptions, not of every observed scope; at most 6 requests at once (#50).
- When the resolutions of a scope cannot be read, a gate exception with none found there says "resolution unknown", the bulk
  review names it, and the navigation count shows "?". The other scopes are shown as usual.
- The resolutions of a scope are read for the period shown, and past the first 200, up to the newest 2000. When there are
  more, an exception older than all that were read says "resolution unknown", and the page says that the list was cut. For
  a newer one nothing was missed, so its state and the navigation count stay known.
- A request for resolutions that fails in passing is tried again, twice. After a resolution is recorded, the navigation count
  is read again at once, not up to a minute later.

### Fixed

- A resolved gate exception no longer shows as open when its cluster or workspace is not an observed scope: its resolutions
  were never read (#50).
- A gate exception that names no cluster or workspace can no longer be picked for resolving, alone or in bulk. It said it
  could be, and the core refused it. It stays open in the list and in the count, and says why.
- The exceptions list, "Seen, not attributed" and "Named limits" show when their period starts, since it starts on a whole
  hour and can be up to one hour longer than its name.
- Named limits no longer says "no health record inside its interval" for a feed that is healthy now. It says that the feed is
  healthy now, and that it was not seen (or was degraded) for part of the window (#52).
- A page asks once for the list of scopes, for each scope's coverage statement, for the exceptions and for each scope's
  resolutions. The navigation count, the page and the list each took their own start of the window, some milliseconds
  apart, so they asked three times (#50). A window now starts on a whole hour, so it can be up to one hour longer than its
  name says.

## [0.6.1] - 2026-12-26

### Fixed

- The standalone web app shows the coverage of the observed scopes, and the number of open exceptions beside Coverage. Both
  said "not found" or "?" before (#42). The scopes are those of the last 30 days.
- In the standalone web app, a Clearance admin now sees the controls to resolve exceptions, on the Coverage page. They were
  missing, so an admin could only read. Everybody else sees the page as read only, as before. The Clearance core still decides who
  may resolve one, and can ask for a new sign-in.
- A change's detail names the delegate that passed an approval on, for example "via chat/slack". It said "via Tower" for every
  delegate (#44).
- Known limit: the exceptions view makes one request for each observed scope each minute, so a deployment with very many scopes
  makes many (#50). It holds for every host, and now for the standalone web app too.

## [0.6.0] - 2026-12-26

### Added

- A change's detail says at an approval when Clearance could not compare the approver's name with the names behind the
  change (`own_change_check`, in Clearance 0.79.0 and later), in the words of `clearance changes show`. It says nothing for a
  compared approval or for one from an older release. `ChangeApproval` has the optional field.

## [0.5.0] - 2026-12-26

### Removed

- `ProductMark` no longer draws the Autopilot mark: `Product` is now `'clearance'` only. Both exports are beta, so a minor
  release may do this. A host that passed `product="autopilot"` must draw that mark itself; without a change it no longer
  type-checks, and code that is not type-checked shows the empty dial.

### Fixed

- The Clearances page no longer counts an approval that the core set aside, so Needs names who is still missing. The
  detail marks such an approval as not counting, with the reason (#41).

## [0.4.0] - 2026-12-25

### Security

- The web app is built with `react-router-dom` 7.18.7 (before: 6.30), which has the fix for GHSA-x8j4-g9rr-8j87 (fixed
  from 7.18.3).
- Vulnerable build and test tools updated: `vite` 5 to 6.4, `tar` 7 to 8 and `websocket-driver` 0.7 to 0.8 (narrow
  `resolutions`), plus `node-forge` and `terser` patch updates in `yarn.lock`. None of them is part of the plugin's
  published `dist/`, which does not change. The web app bundle attached to a release is now built with `vite` 6.

### Added

- The web app bundle carries `THIRD-PARTY-LICENSES.txt`, the licence texts of the npm packages whose code is in it. The
  build fails when a package has no licence file, or when the bundle holds a file whose origin is not known.

- The web app's step-up sign-in says why before it leaves the page. On a 401 with `X-Clearance-Reauth` the shell shows
  a notice ("Sign in again to confirm this action; you will come back here and need to repeat it") with a Continue
  button, and goes to the sign-in only when it is pressed; before, it navigated at once and the message could not be
  read. The refused write is still not replayed. `createShellTransport` returns a `reauth` handle for the shell; the
  package `src/` is unchanged, so `dist/` does not change.

- `src/namecheck.test.ts`, the name guard: fails when a file under `src/` (tests and fixtures aside) gains a line naming
  Hangar beyond its count in `src/namecheck.allow.txt`, when a count is higher than the file's real count, or when the
  list names a file that is gone. The list only shrinks. The test prints the total (`namecheck: total src=...`).

- The change's `proposer_kind` type accepts `'system'`: a change a Clearance component registered on its own. The
  views treat it like `person`. Type only; no runtime change. Hosts that switch exhaustively over `ProposerKind`, or key a `Record` by it, need a
  `system` case.

### Changed

- The `react-router-dom` peer range also accepts 7 (`^6.3.0 || ^7.0.0`). A host brings its own router: one on 6
  keeps working, but GHSA-x8j4-g9rr-8j87 is fixed only from 7.18.3, so plan the move.

- Comments that cited Tower's or the platform's source tree now describe the behaviour, and the Exceptions hint for a
  missing observed scope names the `clearance.observeScopes` setting without assuming the host. The two lines in
  `ProductMark.tsx` that named Hangar are reworded, so `src/namecheck.allow.txt` drops from 2 lines to none. No behaviour
  change; the `ProductMark` product list is untouched.

## [0.3.0] - 2026-12-06

### Added

- **The host contract**, [docs/contract.md](docs/contract.md): every export of `src/index.ts` marked stable or beta, what a
  host supplies (transport, router, Material UI theme provider, the query parameters the views navigate by), the peer
  ranges, what counts as a breaking change, and the two identity models (the person's own token, and a delegate).
- `src/contract.test.ts` fails when an export is added or removed without a row in the contract's export table.
- **Phone width.** Every page works at 390 px: wide tables scroll inside their own wrapper, the shell's navigation folds into a
  menu below 900 px, and a `layout` CI job renders each page at 390 and 1280 px and fails on page-level horizontal overflow.
