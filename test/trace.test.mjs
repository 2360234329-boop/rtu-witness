// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze, crc16, format, minGapUs, parseHex, queries } from '../src/trace.mjs';
import { cases } from '../src/cases.mjs';
import { readCard } from '../src/cards.mjs';

const read = { tx: '01 03 00 00 00 02 C4 0B', rx: '01 03 04 00 FA FF F6 1B B4' };
const silent = { tx: read.tx, rx: null, windowMs: 120 };
const result = (options) => analyze({ ...read, ...options });
function framed(data) {
  const crc = crc16(data);
  return format([...data, crc & 255, crc >>> 8]);
}

test('reference CRC vectors, including a nonzero high byte of the low-first trailer', () => {
  assert.equal(crc16(Buffer.from('123456789')), 0x4b37);
  assert.equal(crc16(parseHex('01 03 00 00 00 02')), 0x0bc4);
  assert.equal(crc16(parseHex('11 03 00 6B 00 03')), 0x8776);
  assert.equal(crc16(parseHex('11 03 06 AE 41 56 52 43 40')), 0xad49);
  assert.equal(crc16(parseHex(read.rx)), 0);
});

test('normal read: big-endian words, no assumed signed type or units', () => {
  const r = result({ tx: ' 0103\t0000\n0002  c40b ' });
  assert.equal(r.card, 'words');
  assert.deepEqual(r.words, [250, 65526]);
  assert.deepEqual(r.observed.request, { unit: 1, fn: 3, start: 0, count: 2 });
  assert.equal(r.observed.tx.hex, read.tx);
  assert.equal(r.observed.gap, undefined);
  assert(!('engineeringValue' in r));
});

test('strict syntax, finite frame size and complete octets', () => {
  for (const raw of [undefined, 3, '', ' ', '0x01', '0 1', '001', 'AA,BB', 'gg', '01:02',
    '00'.repeat(257), ' '.repeat(2049) + '01']) {
    assert.throws(() => parseHex(raw), /hex|256/i);
  }
  assert.equal(parseHex('01'.repeat(256)).length, 256);
});

test('accidental missing fields are never converted into silence', () => {
  for (const input of [null, [], { tx: read.tx }, { ...read, rx: '' }, { ...read, rx: null },
    { ...silent, windowMs: 0 }, { ...silent, gapUs: 2000 }, { ...read, windowMs: 10 },
    { ...read, gapUs: 0 }, { ...read, baud: 9600 }, { ...read, baud: 9600, gapUs: -1 },
    { ...read, baud: 9600.5, gapUs: 1 }, { ...read, guess: 'temperature' }]) {
    assert.throws(() => analyze(input));
  }
});

test('a valid read requires unicast, FC03/04, a legal quantity and a non-wrapping span', () => {
  for (const [u, f, start, count] of [
    [0, 3, 0, 1], [248, 4, 0, 1], [1, 1, 0, 1],
    [1, 3, 0, 0], [1, 4, 0, 126], [1, 3, 65535, 2],
  ]) {
    const tx = framed([u, f, start >>> 8, start & 255, count >>> 8, count & 255]);
    assert.equal(analyze({ ...silent, tx }).card, 'scope');
  }
  assert.equal(result({ tx: '01 03' }).card, 'scope');
  assert.equal(result({ tx: '01 03 00 00 00 02 0B C4' }).card, 'checksum');
});

test('all 250 supported function/quantity pairs can end exactly at offset 65535', () => {
  for (const f of [3, 4]) {
    for (let n = 1; n <= 125; n++) {
      const start = 65536 - n;
      const tx = framed([247, f, start >>> 8, start & 255, 0, n]);
      const bytes = Array.from({ length: n * 2 }, (_, i) => i);
      const rx = framed([247, f, bytes.length, ...bytes]);
      const r = analyze({ tx, rx });
      assert.equal(r.card, 'words');
      assert.equal(r.words.length, n);
      assert.equal(r.words[n - 1], (2 * n - 2) * 256 + 2 * n - 1);
    }
  }
});

test('a single-bit error anywhere in this response never produces a reading', () => {
  const b = parseHex(read.rx);
  for (let i = 0; i < b.length * 8; i++) {
    const copy = b.slice();
    copy[i >> 3] ^= 1 << (i & 7);
    const r = result({ rx: format(copy) });
    assert.equal(r.card, 'checksum');
    assert(!('words' in r));
  }
});

test('a different checksum-consistent sample changes the word, not the trust boundary', () => {
  const changed = result({ rx: '01 03 04 00 FB FF F6 4A 74' });
  assert.equal(changed.words[0], 251);
  assert.equal(changed.card, analyze(read).card);
  assert.equal(changed.observed.rx.crc.ok, true);
});

test('two offsets can produce precisely the same reply', () => {
  const shifted = result({ tx: '01 03 00 01 00 02 95 CB' });
  assert.deepEqual(shifted.words, analyze(read).words);
  assert.equal(shifted.observed.request.start, 1);
  assert.equal(shifted.card, 'words');
});

test('a repeated reading must be compared on a matching request', () => {
  assert.equal(analyze(read, read).card, 'repeat');
  assert.equal(analyze(read, { ...read, rx: '01 03 04 00 FB FF F6 4A 74' }).card, 'words');
  assert.throws(() => analyze(read, { ...read, tx: '01 03 00 01 00 02 95 CB' }), /same read/);
  assert.throws(() => analyze(read, silent), /normal responses/);
});

test('inter-frame threshold uses an inclusive integer ceiling and changes profile above 19200', () => {
  for (const [baud, min] of [[9600, 4011], [19200, 2006], [19201, 1750], [115200, 1750]]) {
    assert.equal(minGapUs(baud), min);
    assert.equal(result({ baud, gapUs: min }).card, 'words');
    assert.equal(result({ baud, gapUs: min - 1 }).card, 'timing');
  }
  for (const b of [NaN, Infinity, 0, -1, 1.2]) assert.throws(() => minGapUs(b));
});

test('valid CRC is not enough: wrong function, unit or exception function', () => {
  for (const rx of ['02 03 04 00 FA FF F6 28 B4', '01 04 04 00 FA FF F6 1A 03',
    framed([1, 0x84, 2])]) assert.equal(result({ rx }).card, 'mismatch');
  assert.equal(result({ rx: read.tx }).card, 'echo');
});

test('short, odd, inconsistent, and overlong frames never leak a partial result', () => {
  for (const rx of ['01', '01 03 01 00', '01 03 02 00 FA 38 07', '01 03 04 00 FA D8 06',
    framed([1, 3, 3, 0, 1, 0]), framed([1, 3, 2, 0, 1, 0, 2]), framed([1, 0x83, 2, 0])]) {
    const r = result({ rx });
    assert.equal(r.card, 'length');
    assert.equal(r.words, undefined);
  }
});

test('exception code is preserved even if its meaning is unknown', () => {
  const known = result({ rx: '01 83 02 C0 F1' });
  assert.equal(known.exception, 2);
  assert.equal(known.words, undefined);
  const other = result({ rx: framed([1, 0x83, 0xe1]) });
  assert.equal(other.exception, 0xe1);
  assert.match(other.fact, /Unrecognized/);
});

test('no response: a different unit does not select a different cause', () => {
  const alt = analyze({ ...silent, tx: framed([2, 3, 0, 0, 0, 2]) });
  assert.equal(alt.fact, analyze(silent).fact);
  assert.equal(alt.card, 'silence');
  assert.match(alt.fact, /120 ms/);
});

test('one demo per rule; labels and imagined worlds never enter the decoder', () => {
  assert.deepEqual(cases.map((c) => c.card).sort(), Object.keys(queries).sort());
  assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
  for (const c of cases) {
    const r = analyze(c.input, c.previous);
    assert.equal(r.card, c.card);
    assert.equal(c.worlds.length, 2);
    assert.notEqual(c.worlds[0], c.worlds[1]);
    assert.throws(() => analyze({ ...c.input, story: c.worlds[0] }), /Unknown/);
    assert.equal(!!r.words, ['words', 'repeat'].includes(r.card));
    const card = readCard(r.card);
    assert(card.title.toLowerCase().includes(r.query));
    for (const field of ['limit', 'next', 'evidence', 'reference']) assert(card[field].trim());
  }
});
