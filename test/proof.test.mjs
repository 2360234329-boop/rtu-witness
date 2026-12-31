// SPDX-License-Identifier: Apache-2.0
// No installation required for these structural checks. Run npm run replay
// for Knolo's actual record, policy and search replay against the V5 image.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { queries } from '../src/trace.mjs';

const raw = (path) => readFileSync(new URL('../proof/' + path, import.meta.url));
const json = (path) => JSON.parse(raw(path));
const digest = (path) => createHash('sha256').update(raw(path)).digest('hex');
const pin = json('pin.json');
const report = json('verification.json');
test('image bytes agree with pin and verification covers exactly the ten cards', () => {
  assert.equal(digest('rtu.v5'), pin.sha256);
  assert.deepEqual(Object.keys(report).sort(), Object.keys(queries).sort());
  assert.equal(new Set(Object.values(report).map((r) => r.verify.receiptId)).size, 10);
});

function link(id, bundle) {
  const { receipt } = bundle;
  assert.equal(receipt.query, '"' + queries[id] + '"', 'wrong rule');
  assert.deepEqual(receipt.queryResult.plan.textQuery.terms, [{ text: queries[id], phrase: true }]);
  assert.equal(receipt.queryResult.hits.length, 1);
  assert.equal(receipt.returned[0].objectId, receipt.queryResult.hits[0].objectId);
  assert.deepEqual(bundle.policy, json('policy.json'));
  assert.equal(bundle.pack.byteSha256, pin.sha256);
  assert.equal(bundle.pack.stateRoot, pin.stateRoot);
  assert.equal(report[id].verify.receiptId, receipt.receiptId);
  assert.equal(report[id].cite.bundleSha256, 'sha256-' + digest(id + '.bundle.json'));
}

test('reusing a perfectly valid receipt from a different diagnosis is rejected', () => {
  assert.throws(() => link('words', json('exception.bundle.json')), /wrong rule/);
});

test('only fixed search phrases, no caller or host paths, and complete citation links', () => {
  const objects = new Set();
  for (const id of Object.keys(queries)) {
    const b = json(id + '.bundle.json');
    link(id, b);
    assert.equal(b.redacted.caller, true);
    assert(!('caller' in b.receipt));
    assert(!('recordDigest' in b.receipt));
    assert.doesNotMatch(JSON.stringify(b), /[A-Za-z]:[\\/]|\/(?:Users|home|tmp)\//);
    objects.add(b.receipt.returned[0].objectId);
  }
  assert.equal(objects.size, Object.keys(queries).length);
});

test('JSON CLI keeps facts separate from the rule', () => {
  const input = JSON.stringify({ tx: '01 03 00 00 00 02 C4 0B', rx: null, windowMs: 98 });
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('../lab.mjs', import.meta.url)), 'json'],
    { input, encoding: 'utf8', windowsHide: true });
  const { result, rule, ruleReceipt } = JSON.parse(output);
  assert.match(result.fact, /98 ms/);
  assert(!rule.evidence.includes('98'));
  assert.equal(ruleReceipt, 'proof/silence.bundle.json');
});
