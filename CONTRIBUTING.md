# Contributing to Clearance UI

Thank you for your interest in contributing. This repository holds the `@jfillman/clearance-ui` package (design
kit, transport seam and views) and the standalone shell in `app/` that `clearance web` embeds. The server lives in
[jfillman/clearance](https://github.com/jfillman/clearance).

## License

Clearance UI is licensed under the [Apache License, Version 2.0](LICENSE). By submitting a contribution you agree
that it is licensed under that same license, as described in Section 5 of the Apache License. No separate
contributor license agreement is required. Do not copy in code whose license is not compatible with Apache 2.0.

## Building and checking

Node 20 with corepack; Yarn is pinned in `.yarn/releases`.

```
corepack enable
yarn install --immutable
yarn lint && yarn tsc && CI=true yarn test --ci
yarn build && yarn check-dist
yarn app:build && yarn app:bundle
```

`dist/` is committed: run `yarn build` and commit `dist/` with any change under `src/`, or `yarn check-dist` fails.

## Rules the checks enforce

- **Host-agnostic.** No Backstage or other host imports in `src/` or `app/src/` (`src/boundary.test.ts`).
- **Tokens only.** Colours come from the design tokens (`src/kit/styleRatchet.test.ts`).

## Proposing changes

1. Open an issue describing the change, unless it is trivial.
2. Fork the repository and branch from `main`.
3. Open a pull request saying what changed and why, and how you tested it.

## Using AI tools

Help from AI tools is welcome here; the maintainers use them too. The same rules hold for every contributor:

- **Say so.** Name the tool in the pull request description or in a commit trailer such as `Co-Authored-By`.
- **Understand it.** The person who opens the pull request understands the change, can explain it, and is responsible
  for it, the answers to the review included.
- **Sign off yourself.** Where a commit has a `Signed-off-by` line, it is a person's statement and carries your name, not a
  tool's.
- **Run the checks** your change touches, and say in the pull request which ones ran, which you skipped and which fail.
- **Keep it targeted.** One pull request solves one real problem. Bulk or untargeted pull requests are closed.
- **Report a suspected vulnerability privately,** as [SECURITY.md](SECURITY.md) says, never in a public issue. Confirm
  a tool's finding yourself first.

## Releases, security and conduct

Releases follow [RELEASING.md](RELEASING.md). Security problems go to private reporting, never a public issue: see
[SECURITY.md](SECURITY.md). Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).
