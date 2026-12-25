// The licence texts of the third-party code that is really in the shell's bundle: a Vite plugin for app/vite.config.mts.
// It looks at the modules Rollup put into the chunks (not at package.json: most of what is installed is not shipped),
// finds the npm package each came from, and writes THIRD-PARTY-LICENSES.txt at the root of the build. A package without
// a licence file fails the build and is named: its text must travel with the bundle.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';

export const FILE = 'THIRD-PARTY-LICENSES.txt';

const LICENCE = /^(licen[cs]es?|copying|unlicense)([-_.].*)?$/i;
const NOTICE = /^(notice|copyright|authors|patents)([-_.].*)?$/i;
const CODE = /\.([cm]?[jt]sx?|json)$/i;

// Packages whose npm release holds no licence file: name@version, and the text its source repository has, copied to
// scripts/licence-texts/. A new version is looked at again.
export const EXCEPTIONS = {
  // MIT; github.com/tuxsudo/is-in-browser, LICENSE on main (read 2026-12-25)
  'is-in-browser@1.1.3': new URL('./licence-texts/is-in-browser.txt', import.meta.url),
  // MIT; github.com/floating-ui/floating-ui, LICENSE.md at v1.16.1-lts
  'popper.js@1.16.1-lts': new URL('./licence-texts/popper.js.txt', import.meta.url),
};

// packageDir is the directory of the npm package a module's file belongs to, or undefined for our own code.
export function packageDir(file) {
  const mark = `${sep}node_modules${sep}`;
  const at = file.lastIndexOf(mark);
  if (at < 0) return undefined;
  const parts = file.slice(at + mark.length).split(sep);
  const name = parts[0].startsWith('@') ? parts.slice(0, 2) : parts.slice(0, 1);
  return join(file.slice(0, at + mark.length), ...name);
}

// modulePath is the file of a Rollup module id: plugins put \0 before it and ?query after it, and Vite
// writes it with / on every system. A helper that a build tool makes up has no file.
export function modulePath(id) {
  const file = normalize(id.replace(/^\0+/, '').replace(/\?.*$/, ''));
  return existsSync(file) ? file : undefined;
}

// textsOf is the package's licence files, and any its copied code has between the module's own directory and the top.
function textsOf(dir, files) {
  const dirs = new Set([dir]);
  for (const f of files) for (let d = dirname(f); d.length > dir.length; d = dirname(d)) dirs.add(d);
  const out = [];
  for (const d of [...dirs].sort()) {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.isFile() && !CODE.test(e.name) && (LICENCE.test(e.name) || NOTICE.test(e.name))) {
        out.push({ name: join(d, e.name).slice(dir.length + 1).split(sep).join('/'), licence: d === dir && LICENCE.test(e.name), text: readFileSync(join(d, e.name), 'utf8').trim() });
      }
    }
  }
  return out;
}

// render is the whole file for these module ids, and unknown the ids nothing could be said about.
export function render(ids, exceptions = EXCEPTIONS) {
  const packages = new Map();
  for (const id of ids) {
    const file = modulePath(id);
    const dir = file && packageDir(file);
    if (dir) packages.set(dir, [...(packages.get(dir) ?? []), file]);
  }
  const entries = new Map();
  const missing = [];
  for (const [dir, files] of packages) {
    const { name, version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    let texts = textsOf(dir, files);
    if (!texts.some(t => t.licence && t.text)) {
      const from = exceptions[`${name}@${version}`];
      if (!from) {
        missing.push(`${name}@${version}`);
        continue;
      }
      texts = [{ name: 'LICENSE (from the source repository)', text: readFileSync(from, 'utf8').trim() }, ...texts];
    }
    entries.set(`${name}@${version}`, { license: typeof license === 'string' ? license : 'see the text', texts });
  }
  if (missing.length) {
    throw new Error(`no licence file in: ${missing.sort().join(', ')}. The bundle must carry its text: see EXCEPTIONS in scripts/licence-texts.mjs`);
  }
  if (!entries.size) throw new Error('no third-party module found in the bundle: the plugin did not see the build');
  const rule = '='.repeat(80);
  const keys = [...entries.keys()].sort();
  const body = keys.map(k => {
    const { license, texts } = entries.get(k);
    return `${rule}\n${k} (${license})\n${rule}\n\n${texts.map(t => `--- ${t.name}\n\n${t.text}\n`).join('\n')}`;
  });
  return `The Clearance web UI contains code of these ${keys.length} npm packages. Their licence texts follow.\n\n${keys.join('\n')}\n\n${body.join('\n')}`;
}

// unknownAssets are the files of the build whose origin the plugin cannot name: it sees the code in the chunks, so a
// library's stylesheet, font or image would ship without a text.
export function unknownAssets(bundle) {
  return Object.values(bundle).filter(f => f.type !== 'chunk' && f.fileName !== 'index.html' && f.fileName !== FILE).map(f => f.fileName).sort();
}

export default function licenceTexts() {
  return {
    name: 'clearance-licence-texts',
    apply: 'build',
    // After every other plugin, so that what they add is seen too.
    enforce: 'post',
    generateBundle(_, bundle) {
      const ids = new Set();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const [id, m] of Object.entries(chunk.modules)) if (m.renderedLength > 0) ids.add(id);
      }
      const unknown = unknownAssets(bundle);
      if (unknown.length) {
        throw new Error(`the bundle holds files whose licence is not looked up: ${unknown.join(', ')}. Teach scripts/licence-texts.mjs where they come from`);
      }
      this.emitFile({ type: 'asset', fileName: FILE, source: render(ids) });
    },
  };
}
