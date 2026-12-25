import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { releaseNotes } from './release-notes.mjs';

const changelog = `# Changelog

## [Unreleased]

## [1.1.0] - 2027-01-02

### Added

- One entry that is
  wrapped, with [a page](docs/contract.md) and [a link](https://example.com/x).
- Another (#7).
  - A sub-entry
    of it.

A paragraph
in two lines.

\`\`\`shell
first
second
\`\`\`

## [1.0.0] - 2027-01-01

- The first.
`;

test('takes the section of the version, joins wrapped lines and points links at the tag', () => {
  assert.equal(releaseNotes(changelog, '1.1.0'), `### Added

- One entry that is wrapped, with [a page](https://github.com/jfillman/clearance-ui/blob/v1.1.0/docs/contract.md) and [a link](https://example.com/x).
- Another (#7).
  - A sub-entry of it.

A paragraph in two lines.

\`\`\`shell
first
second
\`\`\`
`);
  assert.equal(releaseNotes(changelog, '1.0.0'), '- The first.\n');
});

test('fails without a section or with an empty one', () => {
  assert.throws(() => releaseNotes(changelog, '1.2.0'), /has no section/);
  assert.throws(() => releaseNotes(changelog, '1.0'), /has no section/);
  assert.throws(() => releaseNotes(changelog, 'Unreleased'), /is empty/);
});

test("this version's section can be published", () => {
  const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  assert.ok(releaseNotes(read('CHANGELOG.md'), JSON.parse(read('package.json')).version));
});
