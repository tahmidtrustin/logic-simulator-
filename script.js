'use strict';

/* ---------- Gate behaviour ---------- */
const OPS = {
  AND: v => v.every(Boolean),
  OR: v => v.some(Boolean),
  NOT: v => !v[0],
  NAND: v => !v.every(Boolean),
  NOR: v => !v.some(Boolean),
  XOR: v => v.filter(Boolean).length % 2 === 1
};

/* ---------- Circuit definitions ----------
   inputs: [name, y]
   gates:  [id, type, x, y, [[sourceId, verticalLaneX], ...]]
   outputs:[label, sourceId]
   Gates must be listed after the gates that feed them. */
function singleGate(type) {
  const unary = type === 'NOT';
  const expr = { AND: 'A · B', OR: 'A + B', NOT: 'A′', NAND: '(A · B)′', NOR: '(A + B)′', XOR: 'A ⊕ B' };
  return {
    title: `${type} gate`, expression: `Y = ${expr[type]}`, width: 440, height: 200,
    inputs: unary ? [['A', 100]] : [['A', 50], ['B', 150]],
    gates: [['Y', type, 240, 100, unary ? [['A', 130]] : [['A', 140], ['B', 140]]]],
    outputs: [['Y', 'Y']]
  };
}

const CIRCUITS = {
  half: {
    name: 'Half Adder', title: 'Half adder', expression: 'Sum = A ⊕ B, Carry = A · B',
    width: 440, height: 180, inputs: [['A', 25], ['B', 95]],
    gates: [
      ['S', 'XOR', 220, 60, [['A', 90], ['B', 120]]],
      ['C', 'AND', 220, 140, [['A', 90], ['B', 120]]]
    ],
    outputs: [['Sum', 'S'], ['Carry', 'C']]
  },
  full: {
    name: 'Full Adder', title: 'Full adder', expression: 'Sum = A ⊕ B ⊕ Cin, Cout = (A ⊕ B) · Cin + A · B',
    width: 600, height: 270, inputs: [['A', 25], ['B', 105], ['Cin', 190]],
    gates: [
      ['x1', 'XOR', 180, 60, [['A', 80], ['B', 105]]],
      ['S', 'XOR', 330, 96, [['x1', 270], ['Cin', 130]]],
      ['a1', 'AND', 330, 160, [['x1', 270], ['Cin', 130]]],
      ['a2', 'AND', 180, 230, [['A', 80], ['B', 105]]],
      ['O', 'OR', 450, 195, [['a1', 420], ['a2', 420]]]
    ],
    outputs: [['Sum', 'S'], ['Cout', 'O']]
  },
  decoder: {
    name: '2-to-4 Decoder', title: '2-to-4 decoder (A is the high bit)',
    expression: 'Y0 = A′B′, Y1 = A′B, Y2 = AB′, Y3 = AB',
    width: 520, height: 290, inputs: [['A', 30], ['B', 150]],
    gates: [
      ['nA', 'NOT', 150, 70, [['A', 70]]],
      ['nB', 'NOT', 150, 215, [['B', 100]]],
      ['Y0', 'AND', 360, 40, [['nA', 250], ['nB', 290]]],
      ['Y1', 'AND', 360, 110, [['nA', 250], ['B', 100]]],
      ['Y2', 'AND', 360, 180, [['A', 70], ['nB', 290]]],
      ['Y3', 'AND', 360, 250, [['A', 70], ['B', 100]]]
    ],
    outputs: [['Y0', 'Y0'], ['Y1', 'Y1'], ['Y2', 'Y2'], ['Y3', 'Y3']]
  }
};
Object.keys(OPS).forEach(t => { CIRCUITS[t] = { name: t, ...singleGate(t) }; });

/* ---------- State ---------- */
const $ = id => document.getElementById(id);
const state = { circuit: 'AND', tab: 'logic', values: [0, 0, 0] };
const FIELDS = ['voc', 'isc', 'rl'];

/* Compute every node value for one set of input bits */
function evaluate(circuit, bits) {
  const values = {};
  circuit.inputs.forEach(([name], i) => { values[name] = bits[i]; });
  circuit.gates.forEach(([id, type, , , pins]) => {
    values[id] = Number(OPS[type](pins.map(([src]) => values[src])));
  });
  return values;
}

/* ---------- SVG diagram ---------- */
const onClass = v => (v ? ' on' : '');

function gateShape(type, x, y) {
  const paths = {
    AND: 'M0 -20H30A30 20 0 0 1 30 20H0Z',
    NAND: 'M0 -20H25A25 20 0 0 1 25 20H0Z',
    OR: 'M0 -20Q40 -20 60 0Q40 20 0 20Q14 0 0 -20Z',
    NOR: 'M0 -20Q34 -20 50 0Q34 20 0 20Q14 0 0 -20Z',
    XOR: 'M7 -20Q44 -20 60 0Q44 20 7 20Q21 0 7 -20Z',
    NOT: 'M0 -18L50 0L0 18Z'
  };
  let shape = `<path class="gate" d="${paths[type]}"/>`;
  if (['NOT', 'NAND', 'NOR'].includes(type)) shape += '<circle class="gate" cx="55" cy="0" r="5"/>';
  if (type === 'XOR') shape += '<path class="gate arc" d="M0 -20Q14 0 0 20"/>';
  return `<g transform="translate(${x} ${y})">${shape}<text class="small" x="8" y="-25">${type}</text></g>`;
}

function drawDiagram(circuit, values) {
  const source = {};   // id -> output coordinate
  const nets = {};     // "source|lane" -> y positions, used for junction dots
  let wires = '', gates = '', labels = '';

  circuit.inputs.forEach(([name, y]) => {
    source[name] = [42, y];
    labels += `<text x="4" y="${y + 5}">${name}=${values[name]}</text>`;
  });
  circuit.gates.forEach(([id, type, x, y]) => {
    source[id] = [x + 60, y];
    gates += gateShape(type, x, y);
  });

  circuit.gates.forEach(([, type, x, y, pins]) => {
    const offsets = pins.length === 1 ? [0] : [-12, 12];
    const inset = type === 'OR' || type === 'NOR' ? 6 : type === 'XOR' ? 5 : 0;
    pins.forEach(([src, lane], i) => {
      const [sx, sy] = source[src];
      const ty = y + offsets[i];
      wires += `<path class="wire${onClass(values[src])}" d="M${sx} ${sy}H${lane}V${ty}H${x + inset}"/>`;
      const key = `${src}|${lane}`;
      nets[key] = nets[key] || [sy];
      nets[key].push(ty);
    });
  });

  let dots = '';
  Object.entries(nets).forEach(([key, ys]) => {
    const [src, lane] = key.split('|');
    const min = Math.min(...ys), max = Math.max(...ys);
    new Set(ys).forEach(y => {
      if (y > min && y < max) dots += `<circle class="dot${onClass(values[src])}" cx="${lane}" cy="${y}" r="4"/>`;
    });
  });

  circuit.outputs.forEach(([label, id]) => {
    const [sx, sy] = source[id];
    const end = circuit.width - 75;
    wires += `<path class="wire${onClass(values[id])}" d="M${sx} ${sy}H${end}"/>`;
    labels += `<text x="${end + 6}" y="${sy + 5}">${label}=${values[id]}</text>`;
  });

  const svg = $('diagram');
  svg.setAttribute('viewBox', `0 0 ${circuit.width} ${circuit.height}`);
  svg.setAttribute('aria-label', `${circuit.title} circuit diagram`);
  svg.innerHTML = wires + dots + gates + labels;
}

/* ---------- Truth table ---------- */
function drawTable(circuit, bits) {
  const n = circuit.inputs.length;
  const head = circuit.inputs.map(([name]) => `<th scope="col">${name}</th>`).join('') +
    circuit.outputs.map(([label], i) => `<th scope="col"${i ? '' : ' class="output"'}>${label}</th>`).join('');
  let rows = '';
  for (let row = 0; row < 2 ** n; row++) {
    const combo = circuit.inputs.map((_, i) => (row >> (n - 1 - i)) & 1);
    const values = evaluate(circuit, combo);
    const active = combo.every((bit, i) => bit === bits[i]);
    rows += `<tr${active ? ' class="active" aria-current="true"' : ''}>` +
      combo.map(bit => `<td>${bit}</td>`).join('') +
      circuit.outputs.map(([, id], i) => `<td${i ? '' : ' class="output"'}>${values[id]}</td>`).join('') + '</tr>';
  }
  $('truth').innerHTML = `<thead><tr>${head}</tr></thead><tbody>${rows}</tbody>`;
}

/* ---------- Thevenin / Norton ---------- */
function solve() {
  const out = $('solution');
  const fail = msg => { out.innerHTML = `<p class="error">${msg}</p>`; };
  const fmt = n => String(Number(n.toPrecision(5)));
  const step = (title, lines) => `<h3>${title}</h3><p class="step">${lines.join('<br>')}</p>`;

  if (FIELDS.some(id => $(id).validity.badInput)) return fail('Enter valid numbers only.');
  const [vocText, iscText, rlText] = FIELDS.map(id => $(id).value.trim());
  if (!vocText || !iscText) return fail('Enter V<sub>oc</sub> and I<sub>sc</sub> to see the solution.');

  const voc = Number(vocText), isc = Number(iscText), rl = Number(rlText);
  if (![voc, isc, rl].every(Number.isFinite)) return fail('A value is too large to calculate.');
  if (isc === 0) return fail('I<sub>sc</sub> cannot be 0, because R<sub>th</sub> = V<sub>oc</sub> / I<sub>sc</sub> would divide by zero. Enter a nonzero current.');

  const rth = voc / isc;
  let html = step('1. Thevenin / Norton resistance', [
    'R<sub>th</sub> = V<sub>oc</sub> / I<sub>sc</sub>',
    `R<sub>th</sub> = ${fmt(voc)} V / ${fmt(isc)} A = <b>${fmt(rth)} Ω</b>`
  ]) + step('2. Equivalent circuits', [
    `Thevenin: V<sub>th</sub> = ${fmt(voc)} V in series with ${fmt(rth)} Ω`,
    `Norton: I<sub>N</sub> = ${fmt(isc)} A in parallel with ${fmt(rth)} Ω`
  ]);
  if (rth < 0) html += '<p class="error">R<sub>th</sub> is negative. This is only possible with active sources, so check the signs.</p>';

  if (!rlText) {
    html += '<p>Enter R<sub>L</sub> to calculate load current and voltage.</p>';
  } else if (rl < 0) {
    html += '<p class="error">R<sub>L</sub> must be 0 or greater.</p>';
  } else if (rth + rl === 0) {
    html += '<p class="error">R<sub>th</sub> + R<sub>L</sub> = 0, so the load current is undefined.</p>';
  } else {
    const il = voc / (rth + rl), vl = il * rl;
    html += step('3. Load current', [
      'I<sub>L</sub> = V<sub>oc</sub> / (R<sub>th</sub> + R<sub>L</sub>)',
      `I<sub>L</sub> = ${fmt(voc)} / (${fmt(rth)} + ${fmt(rl)}) = <b>${fmt(il)} A</b>`
    ]) + step('4. Load voltage', [
      'V<sub>L</sub> = I<sub>L</sub> × R<sub>L</sub>',
      `V<sub>L</sub> = ${fmt(il)} × ${fmt(rl)} = <b>${fmt(vl)} V</b>`
    ]);
  }
  out.innerHTML = html;
}

/* ---------- URL state ---------- */
function saveURL() {
  const params = new URLSearchParams({ tab: state.tab, c: state.circuit, in: state.values.join('') });
  FIELDS.forEach(id => { if ($(id).value !== '') params.set(id, $(id).value); });
  try { history.replaceState(null, '', `?${params}`); } catch (e) { /* blocked on some file:// pages */ }
}

function loadURL() {
  const params = new URLSearchParams(location.search);
  if (Object.prototype.hasOwnProperty.call(CIRCUITS, params.get('c'))) state.circuit = params.get('c');
  if (params.get('tab') === 'solver') state.tab = 'solver';
  if (/^[01]{3}$/.test(params.get('in'))) state.values = [...params.get('in')].map(Number);
  FIELDS.forEach(id => { $(id).value = params.get(id) || ''; });
}

/* ---------- Rendering ---------- */
function render() {
  const circuit = CIRCUITS[state.circuit];
  const bits = state.values.slice(0, circuit.inputs.length);
  const values = evaluate(circuit, bits);

  $('title').textContent = circuit.title;
  $('expression').textContent = circuit.expression;
  drawDiagram(circuit, values);
  drawTable(circuit, bits);
  $('status').textContent =
    'Inputs: ' + circuit.inputs.map(([n]) => `${n}=${values[n]}`).join(', ') +
    '. Outputs: ' + circuit.outputs.map(([l, id]) => `${l}=${values[id]}`).join(', ') + '.';

  // Switches are updated in place so keyboard focus is not lost
  [...$('switches').children].forEach((button, i) => {
    const used = i < circuit.inputs.length;
    const name = used ? circuit.inputs[i][0] : 'C';
    button.textContent = `${name}: ${used ? state.values[i] : '–'}`;
    button.disabled = !used;
    button.setAttribute('aria-checked', String(used && state.values[i] === 1));
  });
  document.querySelectorAll('[data-circuit]').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.circuit === state.circuit)));
  document.querySelectorAll('[data-tab]').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab)));
  $('logic').hidden = state.tab !== 'logic';
  $('solver').hidden = state.tab !== 'solver';
  saveURL();
}

function toggle(i) {
  if (i >= CIRCUITS[state.circuit].inputs.length) return;
  state.values[i] ^= 1;
  render();
}

/* ---------- Theme ---------- */
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('themeBtn').textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
  try { localStorage.setItem('theme', theme); } catch (e) { /* storage unavailable */ }
}

/* ---------- Setup ---------- */
function makeButton(parent, text, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', onClick);
  $(parent).appendChild(button);
  return button;
}

Object.entries(CIRCUITS).forEach(([key, circuit]) => {
  const parent = key in OPS ? 'gateButtons' : 'presetButtons';
  makeButton(parent, circuit.name, () => { state.circuit = key; render(); }).dataset.circuit = key;
});
[0, 1, 2].forEach(i => makeButton('switches', '', () => toggle(i)).setAttribute('role', 'switch'));

document.querySelectorAll('[data-tab]').forEach(button =>
  button.addEventListener('click', () => { state.tab = button.dataset.tab; render(); }));
FIELDS.forEach(id => $(id).addEventListener('input', () => { solve(); saveURL(); }));

document.addEventListener('keydown', event => {
  if (state.tab !== 'logic' || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target.matches('input, textarea')) return;
  if (['1', '2', '3'].includes(event.key)) toggle(Number(event.key) - 1);
  if (event.key.toLowerCase() === 'r') { state.values = [0, 0, 0]; render(); }
});

$('printBtn').addEventListener('click', () => window.print());
$('themeBtn').addEventListener('click', () =>
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('copyBtn').addEventListener('click', async () => {
  saveURL();
  try {
    await navigator.clipboard.writeText(location.href);
    $('copyBtn').textContent = 'Link copied';
    setTimeout(() => { $('copyBtn').textContent = 'Copy link'; }, 1500);
  } catch (e) {
    window.prompt('Copy this link:', location.href);
  }
});

let savedTheme = 'dark';
try { savedTheme = localStorage.getItem('theme') || 'dark'; } catch (e) { /* storage unavailable */ }
setTheme(savedTheme);
loadURL();
solve();
render();
