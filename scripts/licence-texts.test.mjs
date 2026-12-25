// Run with `node --test scripts/*.test.mjs` (CI does): the plugin's file handling, on a made-up node_modules.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import licenceTexts, { render } from './licence-texts.mjs';

function project(files) {
  const root = mkdtempSync(join(tmpdir(), 'licence-texts-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return name => join(root, name);
}

const files = {
  'app/src/main.tsx': '',
  'node_modules/plain/package.json': '{"name":"plain","version":"1.0.0","license":"MIT"}',
  'node_modules/plain/LICENSE': 'plain text',
  'node_modules/plain/index.js': '',
  'node_modules/@scope/pkg/package.json': '{"name":"@scope/pkg","version":"2.0.0","license":"Apache-2.0"}',
  'node_modules/@scope/pkg/LICENSE.md': 'scoped text',
  'node_modules/@scope/pkg/NOTICE': 'scoped notice',
  'node_modules/@scope/pkg/vendor/copied/LICENSE': 'copied text',
  'node_modules/@scope/pkg/vendor/copied/x.js': '',
  'node_modules/@scope/pkg/other/LICENSE': 'not in the bundle',
  'node_modules/@scope/pkg/node_modules/plain/package.json': '{"name":"plain","version":"0.9.0","license":"MIT"}',
  'node_modules/@scope/pkg/node_modules/plain/LICENSE': 'older text',
  'node_modules/@scope/pkg/node_modules/plain/index.js': '',
  'node_modules/bare/package.json': '{"name":"bare","version":"3.0.0","license":"MIT"}',
  'node_modules/bare/license.js': '',
  'node_modules/bare/index.js': '',
};

test('writes the texts of the packages in the bundle, and of no other', () => {
  const at = project(files);
  const out = render([
    at('app/src/main.tsx'),
    `\0${at('node_modules/plain/index.js')}?commonjs-module`,
    at('node_modules/@scope/pkg/vendor/copied/x.js'),
    at('node_modules/@scope/pkg/node_modules/plain/index.js'),
    '\0commonjsHelpers.js',
  ]);
  for (const want of ['these 3 npm packages', 'plain@1.0.0 (MIT)', 'plain text', '@scope/pkg@2.0.0 (Apache-2.0)', 'scoped text', 'scoped notice', 'copied text', 'plain@0.9.0', 'older text']) {
    assert.ok(out.includes(want), `missing: ${want}`);
  }
  assert.ok(!out.includes('not in the bundle'));
  assert.ok(!out.includes('bare@'));
});

test('a package without a licence file fails the build and is named', () => {
  const at = project(files);
  const ids = [at('node_modules/plain/index.js'), at('node_modules/bare/index.js')];
  assert.throws(() => render(ids), /bare@3\.0\.0/);
  assert.throws(() => render(ids, { 'bare@2.0.0': at('node_modules/plain/LICENSE') }), /bare@3\.0\.0/);
  assert.ok(render(ids, { 'bare@3.0.0': at('node_modules/plain/LICENSE') }).includes('bare@3.0.0 (MIT)'));
});

test('a build with no third-party module is refused: the plugin did not see it', () => {
  assert.throws(() => render([project(files)('app/src/main.tsx')]), /did not see the build/);
});

test('a stylesheet, font or image in the bundle fails the build and is named', () => {
  const at = project(files);
  const run = extra => {
    const emitted = [];
    const bundle = {
      'index.html': { type: 'asset', fileName: 'index.html' },
      'assets/index-abcdefgh.js': { type: 'chunk', fileName: 'assets/index-abcdefgh.js', modules: { [at('node_modules/plain/index.js')]: { renderedLength: 1 } } },
      ...extra,
    };
    licenceTexts().generateBundle.call({ emitFile: f => emitted.push(f.fileName) }, {}, bundle);
    return emitted;
  };
  assert.deepEqual(run({}), ['THIRD-PARTY-LICENSES.txt']);
  assert.throws(() => run({ 'assets/x.woff2': { type: 'asset', fileName: 'assets/x.woff2' } }), /assets\/x\.woff2/);
});
