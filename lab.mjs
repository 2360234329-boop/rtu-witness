// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { analyze, hex } from './src/trace.mjs';
import { cases } from './src/cases.mjs';
import { readCard } from './src/cards.mjs';

function printResult(result) {
  const card = readCard(result.card);
  console.log('\n' + card.title + '\n  ' + result.fact);
  if (result.words) console.log('  Words: ' + result.words.map((w) => '0x' + hex(w, 4)).join('  '));
  console.log('  Evidence: ' + card.evidence);
  console.log('  Limit:    ' + card.limit);
  console.log('  Next:     ' + card.next);
  console.log('  Rule:     ' + result.query + ' → proof/' + result.card + '.bundle.json');
  console.log('  The receipt covers rule retrieval, not your trace or its interpretation.\n');
}

function main([action, ...args]) {
  if (!action || action === 'demo') {
    console.log('RTU WITNESS  /  ten observations, twenty possible worlds\n');
    for (const c of cases) {
      const result = analyze(c.input, c.previous);
      console.log('  ' + c.id.padEnd(8) + '  ' + result.card.padEnd(10) + '  ' + result.fact);
    }
    console.log('\nTry: node lab.mjs case span');
  } else if (action === 'case' && args.length === 1) {
    const c = cases.find((entry) => entry.id === args[0]);
    if (!c) throw new Error('Unknown case. Run node lab.mjs demo to list IDs.');
    console.log(c.question + '\nA. ' + c.worlds[0] + '\nB. ' + c.worlds[1]);
    printResult(analyze(c.input, c.previous));
  } else if (action === 'read' && args.length === 2) {
    printResult(analyze({ tx: args[0], rx: args[1] }));
  } else if (action === 'json' && args.length === 0) {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    const { previous, ...pair } = input;
    const result = analyze(pair, previous);
    const { raw, ...card } = readCard(result.card);
    console.log(JSON.stringify({ result, rule: card, ruleReceipt: 'proof/' + result.card + '.bundle.json' }, null, 2));
  } else {
    throw new Error('Usage: node lab.mjs demo | case ID | read "TX" "RX" | json < pair.json');
  }
}
try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 2; }
