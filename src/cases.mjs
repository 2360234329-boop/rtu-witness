// SPDX-License-Identifier: Apache-2.0
// Each story pair is deliberately OUTSIDE the trace: no scenario text reaches analyze().
const tx = '01 03 00 00 00 02 C4 0B';
const rx = '01 03 04 00 FA FF F6 1B B4';
const read = { tx, rx };
export const cases = [
  {
    id: 'scale', title: 'One word, two scales', card: 'words', input: read,
    question: 'Does 00 FA mean 25 °C?',
    worlds: ['A temperature map uses 0.1 °C per count: 25.0 °C.',
      'A pulse counter uses whole counts: 250 pulses.'],
    missing: 'A revision-matched register table with type, units and scale.',
  },
  {
    id: 'stale', title: 'Unchanged or cached?', card: 'repeat', input: read, previous: read,
    question: 'Did the sensor stay still between reads?',
    worlds: ['Two fresh samples rounded to the same values.',
      'A gateway served one cached sample twice.'],
    missing: 'A device-side sample counter, status bit or timestamp.',
  },
  {
    id: 'silent', title: 'No answer in 120 ms', card: 'silence', input: { tx, rx: null, windowMs: 120 },
    question: 'Is the serial speed definitely wrong?',
    worlds: ['The selected unit is absent from this segment.',
      'The unit replied at 145 ms, after the capture ended.'],
    missing: 'A longer passive trace with a documented observation point and line settings.',
  },
  {
    id: 'span', title: 'Where does the map end?', card: 'exception',
    input: { tx: '01 03 00 63 00 02 34 15', rx: '01 83 02 C0 F1' },
    question: 'Does exception 02 prove offset 99 is wrong?',
    worlds: ['Offset 99 exists. Offset 100 falls beyond the map.',
      'Neither offset belongs to this model’s holding table.'],
    missing: 'The whole requested span in the correct function’s register map.',
  },
  {
    id: 'gap', title: 'Two clean checksums', card: 'timing', input: { ...read, baud: 9600, gapUs: 3000 },
    question: 'Is a 3 ms gap enough at 9600 bit/s?',
    worlds: ['A wire-timed capture recorded a short turnaround.',
      'A host timestamp compressed the apparent gap while buffering bytes.'],
    missing: 'The timestamp source and a gap measured at character boundaries.',
  },
  {
    id: 'echo', title: 'A perfect copy', card: 'echo', input: { tx, rx: tx },
    question: 'Is the identical packet an acknowledgment?',
    worlds: ['An adapter reflected the transmitted bytes.',
      'The capture logger duplicated the TX record as RX.'],
    missing: 'Direction labels from a second observation point.',
  },
  {
    id: 'crc', title: 'A flipped data bit', card: 'checksum',
    input: { tx, rx: '01 03 04 00 FB FF F6 1B B4' },
    question: 'Does the checksum identify the faulty cable?',
    worlds: ['A byte changed on the path to the listener.',
      'A capture was copied incorrectly after reception.'],
    missing: 'A second raw capture that preserves the original frame boundaries.',
  },
  {
    id: 'pair', title: 'Not our unit', card: 'mismatch',
    input: { tx, rx: '02 03 04 00 FA FF F6 28 B4' },
    question: 'Can the words be assigned to unit 1?',
    worlds: ['A nearby exchange was paired with the wrong TX.',
      'A delayed unit 2 response appeared in the next observation window.'],
    missing: 'A complete, time-ordered trace on the same bus segment.',
  },
  {
    id: 'short', title: 'One word missing', card: 'length',
    input: { tx, rx: '01 03 02 00 FA 38 07' },
    question: 'Can I keep the first word and fill in a zero?',
    worlds: ['This is an older reply to a one-register request.',
      'A nonconforming responder supplied only half of this read.'],
    missing: 'Both surrounding transactions; a matching byte count is necessary.',
  },
  {
    id: 'range', title: 'Past the last address', card: 'scope',
    input: { tx: '01 03 FF FF 00 02 C4 2F', rx: null, windowMs: 120 },
    question: 'Should the second register wrap to zero?',
    worlds: ['An exporter confused one-based numbering and offsets.',
      'A capture contains a request formed with a wrong quantity.'],
    missing: 'The original address convention and requested quantity.',
  },
];
