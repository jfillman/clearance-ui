// A repo-reading guard test, the one place node's fs and path are wanted.
/* eslint-disable no-restricted-imports */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';
/* eslint-enable no-restricted-imports */

// docs/contract.md lists every export of src/index.ts, one table row each, between the contract:exports markers. This
// fails when an export has no row, or a row names an export that is gone, so the host contract cannot drift from the
// package. The exports are read with the TypeScript compiler, so `export { a, b } from`, `export * from` (followed to
// the names it re-exports), `export type`, `export const` and `export function` all count.
const root = path.resolve(__dirname, '..');
const doc = path.join(root, 'docs', 'contract.md');

function indexExports(): string[] {
  const parsed = ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: d => {
      throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
    },
  });
  if (!parsed) throw new Error('tsconfig.json did not parse');
  const entry = path.join(root, 'src', 'index.ts');
  const program = ts.createProgram([entry], { ...parsed.options, noEmit: true });
  const checker = program.getTypeChecker();
  const file = program.getSourceFile(entry);
  const mod = file && checker.getSymbolAtLocation(file);
  if (!mod) throw new Error('src/index.ts has no exports to check');
  return checker.getExportsOfModule(mod).map(s => s.name).sort();
}

function contractRows(): { names: string[]; stability: Record<string, string> } {
  const text = fs.readFileSync(doc, 'utf8');
  const m = /<!-- contract:exports -->([\s\S]*?)<!-- \/contract:exports -->/.exec(text);
  if (!m) throw new Error('docs/contract.md has no <!-- contract:exports --> ... <!-- /contract:exports --> table');
  const names: string[] = [];
  const stability: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const cells = line.split('|').map(c => c.trim());
    const mm = /^`([^`]+)`$/.exec(cells[1] ?? '');
    if (!mm) continue;
    names.push(mm[1]);
    stability[mm[1]] = cells[3] ?? '';
  }
  return { names, stability };
}

describe('docs/contract.md', () => {
  const exported = indexExports();
  const { names, stability } = contractRows();

  it('has a row for every export of src/index.ts, and no row for one that is gone', () => {
    const missing = exported.filter(n => !names.includes(n));
    const extra = names.filter(n => !exported.includes(n));
    const problems: string[] = [];
    if (missing.length > 0) {
      problems.push(
        `exports with no row in docs/contract.md: ${missing.join(', ')}. ` +
          'Add a row for each to the export table (its kind, and stable or beta; new exports start as beta).',
      );
    }
    if (extra.length > 0) {
      problems.push(
        `rows in docs/contract.md for names src/index.ts no longer exports: ${extra.join(', ')}. ` +
          'Remove the rows; removing or renaming a stable export is a breaking change (minor bump and a CHANGELOG "Breaking" entry).',
      );
    }
    expect(problems.join('\n')).toBe('');
  }, 60000);

  it('lists each export once, marked stable or beta', () => {
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    const bad = names.filter(n => !['stable', 'beta'].includes(stability[n]));
    expect(dupes).toEqual([]);
    expect(bad).toEqual([]);
    expect(names.length).toBeGreaterThan(0);
  });
});
