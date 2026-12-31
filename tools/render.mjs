// SPDX-License-Identifier: Apache-2.0
// Deterministic single-file preview. No bundler or package install required.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readCard } from '../src/cards.mjs';
import { queries } from '../src/trace.mjs';

const path = (file) => new URL('../' + file, import.meta.url);
const load = (file) => readFileSync(path(file), 'utf8').replace(/\r\n/g, '\n');
const reports = JSON.parse(load('proof/verification.json'));
const library = {};
const bundles = {};
for (const id of Object.keys(queries)) {
  const { raw, ...card } = readCard(id);
  library[id] = card;
  const text = load('proof/' + id + '.bundle.json');
  const digest = 'sha256-' + createHash('sha256').update(text).digest('hex');
  assert.equal(digest, reports[id].cite.bundleSha256);
  bundles[id] = text;
}
const source = (name) => load('src/' + name + '.mjs').replace(/^export /gm, '');
const literal = (obj) => JSON.stringify(obj).replaceAll('<', '\\u003c');
const script = [
  source('trace'), source('cases'), 'const library = ' + literal(library) + ';',
  'const reports = ' + literal(reports) + ';', 'const bundles = ' + literal(bundles) + ';',
  load('web/client.js'),
].join('\n');
assert(!/<\/script/i.test(script));
const html = load('web/shell.html').replace('/*__BUNDLE__*/', () => script);
if (process.argv.includes('--check')) {
  assert(html === load('index.html'), 'Run node tools/render.mjs to refresh index.html');
} else {
  writeFileSync(path('index.html'), html);
}
console.log('index.html · ' + Buffer.byteLength(html) + ' bytes, standalone');
