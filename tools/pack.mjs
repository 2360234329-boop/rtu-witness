// SPDX-License-Identifier: Apache-2.0
// build: create review artifacts. verify: replay the shipped receipts.
// replay: rebuild, mount, re-query and export in a fresh workspace, without
// replacing any checked-in file. explain: new, single-case MCP proof on stdout.
// Only the named cards can enter the image.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mountKnowledgeImageV5 } from '@knolo/core';
import { readCard } from '../src/cards.mjs';
import { analyze, queries } from '../src/trace.mjs';
import { cases } from '../src/cases.mjs';
import { withMcp } from './session.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const shipped = join(root, 'proof');
const ids = Object.keys(queries).sort();
const mode = process.argv[2];
assert(['build', 'verify', 'replay', 'explain'].includes(mode), 'Use build, verify, replay or explain.');
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const save = (f, value) => writeFileSync(f, JSON.stringify(value, null, 2) + '\n');
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const binary = (name) => join(root, 'node_modules', '@knolo', name, 'bin',
  name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs');

const temp = mkdtempSync(join(tmpdir(), 'rtu-witness-'));
const env = { HOME: temp, USERPROFILE: temp, TEMP: temp, TMP: temp, TMPDIR: temp, LANG: 'C' };
for (const key of ['SystemRoot', 'WINDIR', 'PATH']) {
  if (process.env[key]) env[key] = process.env[key];
}
const opts = { cwd: temp, env, windowsHide: true };
const command = (name, ...args) => execFileSync(process.execPath, [binary(name), ...args], {
  ...opts, encoding: 'utf8', timeout: 45000, stdio: ['ignore', 'pipe', 'inherit'],
});
const cli = (...args) => JSON.parse(command('cli', ...args));

function build(dir) {
  const staged = join(temp, 'source');
  const box = join(temp, 'box');
  const config = join(temp, 'box.json');
  const out = join(temp, 'export');
  mkdirSync(join(staged, 'cards'), { recursive: true });
  for (const id of ids) writeFileSync(join(staged, 'cards', id + '.md'), readCard(id).raw);
  save(config, {
    output: box, grokHome: staged, agentId: 'publisher',
    scopes: {
      files: { roots: [join(staged, 'cards')] },
      skills: { roots: [] }, memory: { roots: [] }, transcripts: { roots: [] },
    },
  });
  command('box', 'build', '--config', config);
  const report = JSON.parse(command('box', 'export', '--config', config, '--out', out,
    '--scope', 'files', '--license', 'Apache-2.0'));
  assert.equal(report.ok, true);
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.overrides, []);
  assert.equal(report.images.length, 1);
  const image = report.images[0];
  assert.equal(image.chunks, ids.length);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(out, 'files.v5'), join(dir, 'rtu.v5'));
  copyFileSync(join(box, 'policy.json'), join(dir, 'policy.json'));
  const pin = { sha256: image.sha256, stateRoot: image.stateRoot };
  save(join(dir, 'pin.json'), pin);
  return pin;
}

function verifyReceipt(dir, id, pin) {
  const file = join(dir, id + '.bundle.json');
  const image = join(dir, 'rtu.v5');
  const { receipt, policy } = read(file);
  assert.deepEqual(policy, read(join(dir, 'policy.json')));
  assert.equal(receipt.query, '"' + queries[id] + '"', 'Wrong card: ' + id);
  assert.equal(receipt.queryResult.hits.length, 1);
  assert.equal(receipt.returned.length, 1);
  assert(!('caller' in receipt));
  const verify = cli('receipt', 'verify', file, '--pack', image);
  assert.equal(verify.ok, true);
  assert.equal(verify.redactedCaller, true);
  assert.equal(verify.integrity, 'record-and-replay');
  assert.equal(verify.decision, 'allow');
  assert.equal(verify.byteSha256, pin.sha256);
  assert.equal(verify.stateRoot, pin.stateRoot);
  const cite = cli('receipt', 'cite', file, '--pack', image);
  assert.equal(cite.bundleSha256, 'sha256-' + sha(file));
  assert.equal(cite.version, 'knolo-verified-answer-v1');
  assert.equal(cite.pack.stateRoot, pin.stateRoot);
  assert.equal(cite.pack.byteSha256, pin.sha256);
  return { verify, cite };
}

function verifyShipped() {
  const pin = read(join(shipped, 'pin.json'));
  assert.equal(sha(join(shipped, 'rtu.v5')), pin.sha256);
  const image = mountKnowledgeImageV5(readFileSync(join(shipped, 'rtu.v5')));
  assert.equal(image.stateRoot, pin.stateRoot);
  const saved = read(join(shipped, 'verification.json'));
  for (const id of ids) {
    const { verify, cite } = verifyReceipt(shipped, id, pin);
    const hit = read(join(shipped, id + '.bundle.json')).receipt.returned[0];
    const chunk = image.objects.find((obj) => obj.id === hit.objectId);
    assert(chunk, 'Missing chunk for ' + id);
    const text = Buffer.from(chunk.bytes).toString('utf8');
    assert.equal(text.split('\n\n').slice(1).join('\n\n').trim(), readCard(id).raw.trim());
    assert.deepEqual(verify, saved[id].verify);
    assert.deepEqual(cite, saved[id].cite);
    console.log('  ✓ ' + id + ' · ' + verify.receiptId + ' · ' + verify.integrity);
  }
  return pin;
}

async function run(dir, pin, sample) {
  const config = join(temp, 'reader.json');
  const audit = join(temp, 'audit');
  mkdirSync(audit);
  const image = join(dir, 'rtu.v5');
  assert.equal(sha(image), pin.sha256);
  command('cli', 'verify', image);
  const mount = cli('mount', 'add', 'sha256:' + pin.sha256, '--path', image, '--policy',
    join(dir, 'policy.json'), '--config', config, '--id', 'rtu', '--agent', 'reader',
    '--audit-dir', audit);
  assert.equal(mount.stateRoot, pin.stateRoot);
  assert.equal(mount.principal, 'box:reader');
  const results = {};
  await withMcp(binary('mcp'), config, opts, async (call) => {
    const status = await call('knolo_status', {});
    assert.equal(status.mounts[0].stateRoot, pin.stateRoot);
    const checked = await call('knolo_verify', { imageId: 'rtu' });
    assert.equal(checked.results[0].valid, true);
    assert.equal(checked.results[0].stateRoot, pin.stateRoot);
    // Route the actual fixtures. A pure card-name loop would miss a bad decoder.
    for (const c of sample ? [sample] : cases) {
      const result = analyze(c.input, c.previous);
      const id = result.card;
      if (!sample) assert.equal(id, c.card);
      const query = '"' + result.query + '"';
      const search = await call('knolo_search', { query, imageIds: ['rtu'] });
      assert.equal(search.hits.length, 1, 'Expected one hit for ' + query);
      const { objectId, imageId, stateRoot } = search.hits[0];
      assert.equal(imageId, 'rtu');
      assert.equal(stateRoot, pin.stateRoot);
      const loaded = await call('knolo_get', { objectId, imageId, stateRoot });
      const body = loaded.content.split('\n\n').slice(1).join('\n\n').trim();
      assert.equal(body, readCard(id).raw.trim(), 'Fetched the wrong rule for ' + c.id);
      assert.equal(search.receipts.length, 1);
      const { receiptId } = search.receipts[0];
      assert.match(receiptId, /^qr_[a-f0-9]{24}$/);
      const file = join(dir, id + '.bundle.json');
      const written = cli('receipt', 'export', receiptId, '--config', config, '--redact', '--out', file);
      assert.equal(written.ok, true);
      const { verify, cite } = verifyReceipt(dir, id, pin);
      assert.equal(verify.receiptId, receiptId);
      const hit = read(file).receipt.queryResult.hits[0];
      assert.equal(hit.objectId, objectId);
      if (sample) {
        // Only a quoted card title fragment reaches MCP. The returned JSON stays
        // local and includes the user's observations; do not publish it by default.
        console.log(JSON.stringify({ result, rule: body, verify, cite, bundle: read(file) }, null, 2));
        return;
      }
      if (mode === 'replay') {
        const original = read(join(shipped, id + '.bundle.json')).receipt;
        assert.equal(hit.objectId, original.queryResult.hits[0].objectId);
      }
      results[id] = { verify, cite };
      console.log('  ✓ ' + c.id.padEnd(7) + ' → ' + query.padEnd(23) + ' get / export / verify / cite');
    }
  });
  if (sample) return;
  assert.deepEqual(Object.keys(results).sort(), ids);
  save(join(dir, 'verification.json'), results);
}

async function main() {
  if (mode === 'explain') {
    const id = process.argv[3];
    let sample = cases.find((c) => c.id === id);
    if (id === '-') {
      const { previous, ...input } = JSON.parse(readFileSync(0, 'utf8'));
      sample = { input, previous };
      analyze(input, previous);
    }
    assert(sample, 'Give a case ID, or - to read a JSON object on stdin.');
    for (const f of ['rtu.v5', 'policy.json']) copyFileSync(join(shipped, f), join(temp, f));
    return run(temp, read(join(shipped, 'pin.json')), sample);
  }
  const pinned = mode !== 'build' && verifyShipped();
  if (mode !== 'verify') {
    const dir = join(temp, 'candidate');
    const pin = build(dir);
    if (pinned) {
      assert.deepEqual(pin, pinned, 'Source rebuild differs from the published pin.');
      assert.deepEqual(readFileSync(join(dir, 'rtu.v5')), readFileSync(join(shipped, 'rtu.v5')));
      console.log('Rebuild: byte-identical to shipped image.');
    }
    await run(dir, pin);
    if (mode === 'build') {
      // Do not copy the publisher/reader configs, private audit trail or local paths.
      mkdirSync(shipped, { recursive: true });
      for (const name of ['rtu.v5', 'policy.json', 'pin.json', 'verification.json',
        ...ids.map((id) => id + '.bundle.json')]) {
        copyFileSync(join(dir, name), join(shipped, name));
      }
    }
    console.log('sha256    ' + pin.sha256 + '\nstateRoot ' + pin.stateRoot);
  }
  console.log('OK · ' + ids.length + ' rule receipts. Retrieval integrity only; not a device verdict.');
}

try {
  await main();
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
