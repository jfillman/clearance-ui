# Changelog

What each `@jfillman/clearance-ui` release changed. The format is [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
While the package is 0.x, a breaking change to a stable export (see [docs/contract.md](docs/contract.md)) needs a minor
version bump and an entry under a **Breaking** heading here. Releases before this file was started are in the git
history (`git log --oneline`, the `release:` commits).

## [Unreleased]

### Added

- **The host contract**, [docs/contract.md](docs/contract.md): every export of `src/index.ts` marked stable or beta, what a
  host supplies (transport, router, Material UI theme provider, the query parameters the views navigate by), the peer
  ranges, what counts as a breaking change, and the two identity models (the person's own token, and a delegate).
- `src/contract.test.ts` fails when an export is added or removed without a row in the contract's export table.
