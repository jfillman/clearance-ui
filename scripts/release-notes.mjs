#!/usr/bin/env node
// Prints a version's section of CHANGELOG.md as the notes of its GitHub release (.github/workflows/release.yml):
//   node scripts/release-notes.mjs 0.5.0 > notes.md
// A release page shows every line break and does not resolve relative links, so wrapped lines are joined and links to
// files of the repository point at the tag. It fails when the version has no section, or an empty one.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const REPO = 'https://github.com/jfillman/clearance-ui';

export function releaseNotes(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex(l => l.startsWith(`## [${version}]`));
  if (start < 0) throw new Error(`CHANGELOG.md has no section "## [${version}]"`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(l => l.startsWith('## '));
  const out = [];
  let fence = false;
  for (const line of end < 0 ? rest : rest.slice(0, end)) {
    const edge = /^\s*```/.test(line);
    const last = out.at(-1);
    const wrapped = !fence && !edge && line.trim() && last?.trim() && !/^\s*([-*+] |\d+\. |#|\||>)/.test(line) && !/^\s*(#|```|\|)/.test(last);
    if (wrapped) out[out.length - 1] = `${last} ${line.trim()}`;
    else out.push(line);
    if (edge) fence = !fence;
  }
  const notes = out.join('\n').trim();
  if (!notes) throw new Error(`the section "## [${version}]" of CHANGELOG.md is empty`);
  return `${notes.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, `](${REPO}/blob/v${version}/$1)`)}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.stdout.write(releaseNotes(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), process.argv[2]));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
