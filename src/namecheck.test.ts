// A repo-reading guard test, the one place node's fs and path are wanted.
/* eslint-disable no-restricted-imports */
import fs from 'fs';
import path from 'path';
/* eslint-enable no-restricted-imports */

// The name guard (SEP-1), the same kind of check as the Clearance core's internal/tools/namecheck: a product other teams
// install must not grow its first install's platform names. Every file under src/ but tests and test fixtures is
// scanned for lines naming Hangar (hangar.io, hangarplatform, "Hangar " as a word). Each file may hold at most the
// number of lines namecheck.allow.txt gives it, and the list only ever shrinks: a count above the file's real count
// fails too (a stale allowance would hide a later regression), and so does an entry for a file that is gone. A
// pull request that removes a name lowers the count in the same change; a new name is reworded, not added.
// The family look (colours, type, the dial) is intended and stays; this counts the words.

const SRC = __dirname;
const ALLOW = 'namecheck.allow.txt';
const HANGAR = /hangar\.io|hangarplatform|\bHangar /;

// Tests and their fixtures may name the platform the product came from, as sample data.
function isFixture(rel: string): boolean {
  const parts = rel.split('/');
  const base = parts.pop()!;
  if (parts.some(d => /fixture|^__mocks__$|^testdata$|^__tests__$/i.test(d))) return true;
  return /\.test\.tsx?$/.test(base) || /fixture/i.test(base) || /^fake[A-Z]/.test(base) || base === 'setupTests.ts' || base === ALLOW;
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [path.relative(SRC, p).split(path.sep).join('/')];
  });
}

function countLines(text: string): number {
  return text.split('\n').filter(line => HANGAR.test(line)).length;
}

function parseAllow(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const f = line.split(/\s+/);
    const n = Number(f[1]);
    if (f.length !== 2 || !Number.isInteger(n) || n < 1) throw new Error(`${ALLOW}: "${line}" is not <path> <lines>`);
    if (f[0] in out) throw new Error(`${ALLOW}: ${f[0]} is listed twice`);
    out[f[0]] = n;
  }
  return out;
}

/** Every problem with the allowlist against the measured counts; files is every file under src/. */
function compare(got: Record<string, number>, allow: Record<string, number>, files: Set<string>): string[] {
  const errs: string[] = [];
  for (const [p, n] of Object.entries(got)) {
    if (n > (allow[p] ?? 0)) errs.push(`src/${p}: ${n} line(s) name Hangar, ${allow[p] ?? 0} allowed: a new Hangar name (reword it)`);
  }
  for (const [p, n] of Object.entries(allow)) {
    if (!files.has(p)) errs.push(`${ALLOW} lists src/${p}, which no longer exists: remove the line`);
    else if (isFixture(p)) errs.push(`${ALLOW} lists src/${p}, a test or fixture it does not cover: remove the line`);
    else if ((got[p] ?? 0) < n) errs.push(`src/${p}: ${ALLOW} allows ${n} line(s), ${got[p] ?? 0} remain: lower the count`);
  }
  return errs.sort();
}

it('names Hangar in src/ no more than namecheck.allow.txt allows, and the allowances are not stale', () => {
  const files = walk(SRC);
  const scanned = files.filter(f => !isFixture(f));
  expect(scanned.length).toBeGreaterThan(20);
  const got: Record<string, number> = {};
  for (const f of scanned) {
    const n = countLines(fs.readFileSync(path.join(SRC, f), 'utf8'));
    if (n > 0) got[f] = n;
  }
  const allow = parseAllow(fs.readFileSync(path.join(SRC, ALLOW), 'utf8'));
  const total = Object.values(got).reduce((a, b) => a + b, 0);
  // The weekly meter reads this line from CI's test output.
  // eslint-disable-next-line no-console
  console.log(`namecheck: total src=${total} lines in ${Object.keys(got).length} files (${scanned.length} scanned)`);
  expect(compare(got, allow, new Set(files))).toEqual([]);
});

it('matches what it is meant to and catches each kind of drift', () => {
  for (const s of ['const g = "clearance.hangar.io"', '"https://hangarplatform.dev/x"', '"name": "Hangar Clearance"']) expect(HANGAR.test(s)).toBe(true);
  for (const s of ['hangar-prod', 'a hangar', 'Hangar-']) expect(HANGAR.test(s)).toBe(false);
  expect(isFixture('kit/x.test.tsx') && isFixture('views/a/bundleFixture.ts') && isFixture('kit/fakeTransport.ts')).toBe(true);
  expect(isFixture('views/a/__fixtures__/bundle.json') && isFixture('views/a/fixtures/x.ts') && isFixture('kit/__mocks__/x.ts')).toBe(true);
  expect(isFixture('kit/ProductMark.tsx') || isFixture('kit/format.ts')).toBe(false);
  const files = new Set(['a.ts', 'b.ts', 'c.ts', 'x.test.ts']);
  const allow = parseAllow('# header\na.ts 2\nb.ts 3\ngone.ts 1\nx.test.ts 1\n');
  expect(compare({ 'a.ts': 3, 'b.ts': 1, 'c.ts': 1 }, allow, files)).toEqual([
    'namecheck.allow.txt lists src/gone.ts, which no longer exists: remove the line',
    'namecheck.allow.txt lists src/x.test.ts, a test or fixture it does not cover: remove the line',
    'src/a.ts: 3 line(s) name Hangar, 2 allowed: a new Hangar name (reword it)',
    'src/b.ts: namecheck.allow.txt allows 3 line(s), 1 remain: lower the count',
    'src/c.ts: 1 line(s) name Hangar, 0 allowed: a new Hangar name (reword it)',
  ]);
  expect(compare({ 'a.ts': 2 }, { 'a.ts': 2 }, files)).toEqual([]);
});
