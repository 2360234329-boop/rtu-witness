// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFileSync, lstatSync } from 'node:fs';
import { queries } from './trace.mjs';

// One short Markdown file = one Box chunk. Use a finite list, never a user's
// skills directory. The UI and terminal quote the same text as the image.
export function readCard(id) {
  assert(Object.hasOwn(queries, id), 'Unknown evidence card');
  const file = new URL('../cards/' + id + '.md', import.meta.url);
  assert(lstatSync(file).isFile(), 'Cards must be regular files');
  const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const lines = raw.trim().split('\n\n');
  assert.equal(lines.length, 5, id + ' should have a title and four fields');
  assert(lines[0].startsWith('# '));
  const card = { raw, title: lines[0].slice(2), query: queries[id] };
  for (const [i, name] of ['Evidence', 'Limit', 'Next', 'Reference'].entries()) {
    const prefix = '**' + name + ':** ';
    assert(lines[i + 1].startsWith(prefix), id + ' is missing ' + name);
    card[name.toLowerCase()] = lines[i + 1].slice(prefix.length);
  }
  return card;
}
