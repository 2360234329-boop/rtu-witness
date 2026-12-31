// SPDX-License-Identifier: Apache-2.0
// All data, even the proof download, is in this page. Nothing is sent.
const $ = (id) => document.getElementById(id);
const put = (id, value) => { $(id).textContent = value; };
const num = (n) => String(n + 1).padStart(2, '0');
let active = 0;
let selected;
let trace;
function drawBytes(side, f) {
  const row = $(side);
  row.replaceChildren();
  if (!f) {
    const text = document.createElement('span');
    text.className = 'empty';
    text.textContent = 'No captured bytes';
    row.append(text);
    return;
  }
  for (const [i, byte] of f.hex.split(' ').entries()) {
    const cell = document.createElement('b');
    cell.textContent = byte;
    if (i < 2) {
      cell.className = 'head';
      cell.title = i === 0 ? 'Unit address' : 'Function';
    } else if (f.crc && i >= f.length - 2) {
      cell.className = f.crc.ok ? 'crc' : 'crc bad';
      cell.title = 'CRC on wire · expected ' + f.crc.expected;
    } else {
      cell.title = 'Frame byte ' + (i + 1);
    }
    row.append(cell);
  }
}

function display(input, previous, example) {
  const r = analyze(input, previous);
  selected = r.card;
  trace = input;
  const card = library[selected];
  const { tx, rx } = r.observed;
  for (const [i, item] of [...$('menu').children].entries()) {
    if (i === active) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  }
  $('mobile').value = String(active);
  put('caseTag', example ? 'Case ' + num(active) + '   /   ' + example.title : 'Local capture   /   Custom');
  put('counter', example ? num(active) + ' / ' + cases.length : 'Custom');
  put('question', example ? example.question : card.title);
  drawBytes('tx', tx);
  drawBytes('rx', rx);
  put('capture', previous ? 'Same exchange × 2' : 'RTU · hex bytes');
  const checked = [tx, rx].filter(Boolean);
  const bad = checked.some((f) => f.crc && !f.crc.ok);
  const partial = checked.some((f) => !f.crc);
  put('check', bad ? 'CRC mismatch' : partial ? 'Short frame' : rx ? 'Both CRCs match' : 'TX CRC matches');
  $('check').classList.toggle('warn', bad || partial);
  put('fact', r.fact);
  $('values').hidden = !r.words;
  put('values', r.words ? r.words.map((w) => '0x' + hex(w, 4) + ' / ' + w).join('  ·  ') : '');
  put('heading', card.title);
  $('worlds').hidden = !example;
  $('manual').hidden = !!example;
  if (example) {
    put('a', example.worlds[0]);
    put('b', example.worlds[1]);
    put('missing', example.missing);
  } else {
    put('limit', card.limit);
    put('missing', card.next);
  }
}

function show(i) {
  active = (i + cases.length) % cases.length;
  const c = cases[active];
  display(c.input, c.previous, c);
}

for (const [i, c] of cases.entries()) {
  const b = document.createElement('button');
  const count = document.createElement('span');
  count.textContent = num(i);
  b.append(count, c.title);
  b.onclick = () => show(i);
  $('menu').append(b);
  $('mobile').add(new Option(num(i) + ' · ' + c.title, i));
}
const manual = new Option('Local capture', '-1');
manual.disabled = true;
manual.hidden = true;
$('mobile').add(manual);
$('prev').onclick = () => show(active === -1 ? cases.length - 1 : active - 1);
$('next').onclick = () => show(active + 1);
$('mobile').onchange = (e) => show(Number(e.target.value));
document.addEventListener('keydown', (e) => {
  if ($('card').open || $('edit').open || e.target === $('mobile') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft') $('prev').click();
  if (e.key === 'ArrowRight') $('next').click();
});
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

function optionsChanged() {
  const none = $('none').checked;
  $('windowWrap').hidden = !none;
  $('ms').disabled = !none;
  $('ms').required = none;
  $('rxWrap').hidden = none;
  $('rxIn').disabled = none;
  $('timingWrap').hidden = none;
  const time = !none && $('timing').checked;
  $('timingFields').hidden = !time;
  for (const id of ['baud', 'us']) {
    $(id).disabled = !time;
    $(id).required = time;
  }
}
$('none').onchange = optionsChanged;
$('timing').onchange = optionsChanged;
$('input').oninput = () => { $('error').hidden = true; };
$('paste').onclick = () => {
  $('txIn').value = trace.tx;
  $('none').checked = trace.rx === null;
  $('rxIn').value = trace.rx ?? '';
  $('ms').value = trace.windowMs ?? 120;
  $('timing').checked = trace.baud !== undefined;
  $('baud').value = trace.baud ?? 9600;
  $('us').value = trace.gapUs ?? 3000;
  $('error').hidden = true;
  optionsChanged();
  $('edit').showModal();
  $('txIn').focus();
};
$('input').onsubmit = (e) => {
  e.preventDefault();
  const pair = { tx: $('txIn').value, rx: $('none').checked ? null : $('rxIn').value };
  if (pair.rx === null) pair.windowMs = Number($('ms').value);
  else if ($('timing').checked) {
    pair.baud = Number($('baud').value);
    pair.gapUs = Number($('us').value);
  }
  try {
    analyze(pair);
    active = -1;
    display(pair);
    $('edit').close();
  } catch (err) {
    put('error', err.message);
    $('error').hidden = false;
  }
};

$('showRule').onclick = () => {
  const card = library[selected];
  const { verify, cite } = reports[selected];
  put('cardTitle', card.title);
  put('evidence', card.evidence);
  put('constraint', card.limit);
  put('nextCheck', card.next);
  put('ref', card.reference);
  $('proof').replaceChildren();
  for (const [name, val] of [
    ['SEARCH · ' + verify.integrity, '"' + card.query + '"'],
    ['RECEIPT', verify.receiptId],
    ['IMAGE SHA256', cite.pack.byteSha256],
    ['STATE ROOT', cite.pack.stateRoot],
    ['BUNDLE SHA256', cite.bundleSha256],
  ]) {
    const b = document.createElement('b');
    b.textContent = name;
    $('proof').append(b, val);
  }
  put('raw', JSON.stringify(reports[selected], null, 2));
  $('raw').hidden = true;
  put('saved', 'Show verify / cite');
  $('card').showModal();
  $('card').scrollTop = 0;
};
$('saved').onclick = () => {
  $('raw').hidden = !$('raw').hidden;
  put('saved', $('raw').hidden ? 'Show verify / cite' : 'Hide verify / cite');
  if (!$('raw').hidden) $('raw').scrollIntoView({ block: 'nearest' });
};
$('download').onclick = () => {
  const a = document.createElement('a');
  const link = URL.createObjectURL(new Blob([bundles[selected]], { type: 'application/json' }));
  a.href = link;
  a.download = selected + '.bundle.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(link), 3000);
};
show(0);
