// SPDX-License-Identifier: Apache-2.0
// A pair of already delimited RTU frames. No transport, writes or device access.
// The names on the right are natural-language queries, not paths or device data.
export const queries = Object.freeze({
  scope: 'request envelope',
  checksum: 'checksum mismatch',
  silence: 'capture silence',
  echo: 'echo signature',
  timing: 'quiet interval',
  mismatch: 'pair identity',
  exception: 'exception response',
  length: 'payload length',
  words: 'raw registers',
  repeat: 'repeated sample',
});

export const hex = (n, width = 2) => n.toString(16).toUpperCase().padStart(width, '0');
export const format = (bytes) => Array.from(bytes, (n) => hex(n)).join(' ');

export function parseHex(input) {
  if (typeof input !== 'string' || input.length > 2048) {
    throw new TypeError('Expected a hex string no longer than 2048 characters.');
  }
  const tokens = input.trim().split(/\s+/);
  if (tokens.some((t) => !/^(?:[a-fA-F0-9]{2})+$/.test(t))) {
    throw new TypeError('Use complete hex bytes, e.g. 01 03 00 00. No 0x, labels or commas.');
  }
  const joined = tokens.join('');
  if (joined.length > 512) throw new RangeError('An RTU frame cannot exceed 256 bytes.');
  return joined.match(/../g).map((b) => Number.parseInt(b, 16));
}

// CRC-16/MODBUS; the last two octets on the wire are low then high.
export function crc16(bytes) {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xa001 : 0);
    }
  }
  return crc;
}

function frame(raw) {
  const bytes = parseHex(raw);
  const out = { hex: format(bytes), length: bytes.length, crc: null };
  if (bytes.length >= 4) {
    const crc = crc16(bytes.slice(0, -2));
    const expected = format([crc & 255, crc >>> 8]);
    const seen = format(bytes.slice(-2));
    out.crc = { expected, seen, ok: seen === expected };
  }
  return { bytes, out };
}

function integer(value, label, min) {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new RangeError(label + ' must be an integer >= ' + min + '.');
  }
  return value;
}

// One end-of-stop-bit to next start-bit gap. We do not infer timing from host IO.
// At high baud rates use the guide's recommendation, not a device compliance test.
export function minGapUs(baud) {
  integer(baud, 'baud', 1);
  return baud > 19200 ? 1750 : Math.ceil(3.5 * 11 * 1e6 / baud);
}

const labels = new Map([
  [1, 'Illegal function'], [2, 'Illegal data address'], [3, 'Illegal data value'],
  [4, 'Server device failure'], [5, 'Acknowledge'], [6, 'Server device busy'],
  [8, 'Memory parity error'], [10, 'Gateway path unavailable'],
  [11, 'Gateway target device failed to respond'],
]);
const u16 = (a, i) => 256 * a[i] + a[i + 1];

function checkInput(pair) {
  if (!pair || typeof pair !== 'object' || Array.isArray(pair)) {
    throw new TypeError('Pass an object with tx and rx. Use rx: null for silence.');
  }
  for (const key of Object.keys(pair)) {
    if (!['tx', 'rx', 'windowMs', 'baud', 'gapUs'].includes(key)) {
      throw new TypeError('Unknown observation field: ' + key);
    }
  }
  if (typeof pair.tx !== 'string' || (pair.rx !== null && typeof pair.rx !== 'string')) {
    throw new TypeError('Both tx and rx are required. Use rx: null for silence.');
  }
  if (pair.rx === null) {
    integer(pair.windowMs, 'windowMs', 1);
    if ('baud' in pair || 'gapUs' in pair) {
      throw new TypeError('A gap needs two frames.');
    }
  } else {
    if ('windowMs' in pair) throw new TypeError('windowMs applies only to silence.');
    if ('gapUs' in pair || 'baud' in pair) {
      integer(pair.gapUs, 'gapUs', 0);
      integer(pair.baud, 'baud', 1);
    }
  }
}

function one(pair) {
  checkInput(pair);
  const { bytes: tx, out: request } = frame(pair.tx);
  const response = pair.rx === null ? null : frame(pair.rx);
  const rx = response?.bytes;
  const observed = { tx: request, rx: response?.out ?? null };
  const finish = (card, fact, extra) => ({
    card, query: queries[card], fact, observed, ...extra,
  });
  const crcBad = (side, crc) => finish('checksum',
    side + ' CRC: saw ' + crc.seen + ', computed ' + crc.expected + ' (wire order).');

  if (tx.length !== 8) return finish('scope', 'Expected an 8-byte read request; saw ' + tx.length + '.');
  if (!request.crc.ok) return crcBad('Request', request.crc);
  const [unit, fn] = tx;
  const start = u16(tx, 2);
  const count = u16(tx, 4);
  if (unit < 1 || unit > 247) return finish('scope', 'Unit ' + unit + ' is outside unicast range 1–247.');
  if (fn !== 3 && fn !== 4) return finish('scope', 'Function 0x' + hex(fn) + ' is outside FC03/FC04.');
  if (count < 1 || count > 125) return finish('scope', 'Read quantity ' + count + ' is outside 1–125.');
  if (start + count > 65536) return finish('scope', 'Requested span exceeds the 16-bit address space.');

  observed.request = { unit, fn, start, count };
  if (!rx) {
    observed.windowMs = pair.windowMs;
    return finish('silence', 'No reply captured in a ' + pair.windowMs + ' ms observation window.');
  }
  if (rx.length < 5) return finish('length', 'Only ' + rx.length + ' reply bytes; need at least five.');
  if (!observed.rx.crc.ok) return crcBad('Reply', observed.rx.crc);
  if (request.hex === observed.rx.hex) return finish('echo', 'The reply is an exact copy of the 8-byte request.');
  if (pair.gapUs !== undefined) {
    const minUs = minGapUs(pair.baud);
    observed.gap = { us: pair.gapUs, baud: pair.baud, minUs };
    if (pair.gapUs < minUs) {
      return finish('timing', 'Observed gap ' + pair.gapUs + ' µs; this profile expects ≥ ' + minUs + ' µs at ' + pair.baud + ' bit/s.');
    }
  }
  if (unit !== rx[0] || (rx[1] & 0x7f) !== fn) {
    return finish('mismatch', 'TX unit ' + unit + ' / FC ' + hex(fn) +
      '; RX unit ' + rx[0] + ' / FC ' + hex(rx[1]) + '.');
  }
  if ((rx[1] & 0x80) !== 0) {
    if (rx.length !== 5) return finish('length', 'An exception should be 5 bytes; saw ' + rx.length + '.');
    const code = rx[2];
    const meaning = labels.get(code) ?? 'Unrecognized code';
    return finish('exception', 'Exception 0x' + hex(code) + ' · ' + meaning +
      ' for offsets ' + start + '–' + (start + count - 1) + '.', { exception: code });
  }
  const dataBytes = rx.length - 5;
  if (rx[2] !== dataBytes || rx[2] !== 2 * count) {
    return finish('length', 'Data bytes: requested ' + (2 * count) +
      ', declared ' + rx[2] + ', captured ' + dataBytes + '.');
  }
  const words = Array.from({ length: count }, (_, i) => u16(rx, 3 + i * 2));
  return finish('words', 'FC' + hex(fn) + ' · ' + count +
    (count === 1 ? ' word' : ' words') + ' at PDU offset ' + start + '.',
    { words });
}

export function analyze(pair, previous) {
  const current = one(pair);
  if (previous === undefined) return current;
  const prior = one(previous);
  if (current.card !== 'words' || prior.card !== 'words' ||
      current.observed.tx.hex !== prior.observed.tx.hex) {
    throw new TypeError('Comparison needs two compatible normal responses to the same read.');
  }
  if (current.observed.rx.hex !== prior.observed.rx.hex) return current;
  return { ...current, card: 'repeat', query: queries.repeat,
    fact: 'Two matching reads returned identical bytes. No sample timestamp is present.' };
}
