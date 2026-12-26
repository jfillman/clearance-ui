# clearance-ui: working notes for agents and new contributors

One source tree, two outputs: the package `@jfillman/clearance-ui` (design kit, the `ClearanceTransport` seam,
host-agnostic views) and the standalone shell in `app/` that `clearance web` embeds. Hosts, such as a Backstage
plugin, build on the package. Clearance is part of the Hangar platform family and keeps that family's look.

Read `README.md` and `RELEASING.md` first.

## Layout

- `src/`: the package (kit, transport, views). `app/`: the Vite shell. `dist/`: the committed package build.
- `scripts/`: `check-dist.mjs`, `bundle-app.mjs`. `docs/`: the web-UI bundle notes.

## Checks (CI job `build`, the required check)

Node 20 with corepack; Yarn 4 is pinned in `.yarn/releases`.

```
corepack enable
yarn install --immutable
yarn lint && yarn tsc && CI=true yarn test --ci
node --test scripts/*.test.mjs
yarn build && yarn check-dist
yarn app:build && yarn app:bundle
```

A second CI job, `layout`, renders every page at 390 and 1280 px on the fake transport and fails on page-level horizontal
overflow (`yarn test:layout`; first time `yarn playwright install chromium`; `LAYOUT_SHOTS=dir` saves screenshots). The
fixtures are in `e2e/`. A new page or tab adds a line to `PAGES` in `e2e/layout.spec.ts`.

## Generated files

- `dist/` is committed. Run `yarn build` and commit `dist/` with any change under `src/`; `yarn check-dist` fails
  when it is stale.

## Rules

- Branch from `main`; one change per pull request; never push to `main`; do not merge your own PR. Merge commits.
- **Host-agnostic.** No `@backstage/*`, Tower or other host imports in `src/` or `app/src/` (`src/boundary.test.ts`
  enforces it). Kit changes are made here, not in a host.
- **Tokens only.** Colours come from the tokens; `src/kit/styleRatchet.test.ts` refuses hex colours elsewhere.
- **Stand alone.** Nothing here may need a Hangar repository, service or name to build or run. The family look is
  intended; a code dependency on a Hangar repository is not. `src/namecheck.test.ts` counts the lines naming Hangar in `src/` against
  `src/namecheck.allow.txt`: reword a new one; when you remove one, lower the count in the same PR.
- **Public repository.** No customer names, pricing, business reasoning or hosted-service internals in code, docs,
  commits, PRs or issues.
- **Releases** follow `RELEASING.md`: bump `package.json`, rebuild and commit `dist/` in a `release: vX.Y.Z (...)` PR;
  a maintainer tags the merge commit.
- **Report honestly.** Say which checks you ran, which you skipped, and which fail.
- **AI tools.** What every contributor who uses one owes the reader is in [CONTRIBUTING.md](CONTRIBUTING.md#using-ai-tools).

## Asking

Open an issue labelled `needs-architect` with the question, what you checked, and what you would do if you had to
choose.
