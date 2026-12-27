(() => {
const NS = 'http://www.w3.org/2000/svg', $ = s => document.querySelector(s);
const add = (parent, tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; parent.append(e); return e; };

// 1. The board: follow the fault from the battery to the controller.
const STEPS = [
  { box: [192, 640, 78, 66], path: '', text: 'Some batteries came off the charger at 8.3 V. The robot was meant to run at 7.6 V.' },
  { box: [192, 712, 78, 72], path: 'M231 706V712', text: 'The motor driver holds the logic at a steady 5 V, but not the motors. At full speed they got 2.68 V instead of 2.36 V, so the wheels ran faster.' },
  { box: [366, 96, 366, 200], path: 'M270 748H320V196H366', text: 'The controller turned for a fixed 2.1 seconds. Faster wheels in the same time means a turn that goes too far. Three good parts, one bad handoff.' }];
const buttons = [...document.querySelectorAll('.lens button')], ring = $('.ring'), cut = $('.cut'), trace = $('.trace');
function step(n) {
  const s = STEPS[n];
  buttons.forEach((b, i) => { b.setAttribute('aria-pressed', i === n); b.classList.toggle('past', i < n); });
  for (const r of [ring, cut]) ['x', 'y', 'width', 'height'].forEach((k, i) => { r.setAttribute(k, s.box[i]); r.style[k] = s.box[i] + 'px'; });
  trace.setAttribute('d', s.path); trace.classList.remove('go'); void trace.getBoundingClientRect(); trace.classList.add('go');
  $('#found').textContent = s.text;
}
buttons.forEach((b, i) => b.addEventListener('click', () => step(i)));
step(0);

// 2. The converter run, one 10 ms scan at a time.
const { rows, trip } = DATA.converter, STATES = ['Off', 'Precharge', 'Ready', 'On', 'Ramp down', 'Fault'], svg = $('#trace');
const X = k => k / 1099 * 1000, Y = a => 300 - a * .62;
for (const a of [0, 200, 400]) { add(svg, 'line', { x1: 0, x2: 1000, y1: Y(a), y2: Y(a), stroke: 'var(--rule)' }); add(svg, 'text', { x: 0, y: Y(a) - 7, 'fill-opacity': .75 }, a + ' A'); }
const line = to => rows.slice(0, to + 1).map((r, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(r[0]).toFixed(1)).join('');
add(svg, 'path', { d: line(1099), fill: 'none', stroke: 'currentColor', 'stroke-width': 2, opacity: .35 });
const done = add(svg, 'path', { fill: 'none', stroke: 'var(--copper)', 'stroke-width': 4, 'stroke-linejoin': 'round' });
add(svg, 'line', { x1: X(trip[0]), x2: X(trip[0]), y1: 10, y2: 300, stroke: 'var(--signal)', 'stroke-width': 2 });
add(svg, 'text', { x: X(trip[0]) + 10, y: 24 }, 'Trips here');
const dot = add(svg, 'circle', { r: 8, fill: 'var(--copper)' }), scan = $('#scan');
function run() {
  const k = +scan.value, [amps, , state] = rows[k];
  done.setAttribute('d', line(k)); dot.setAttribute('cx', X(k)); dot.setAttribute('cy', Y(amps));
  $('#amps').textContent = Math.round(amps) + ' A'; $('#state').textContent = STATES[state]; $('#clock').textContent = (k / 100).toFixed(2) + ' s';
  scan.setAttribute('aria-valuetext', `${(k / 100).toFixed(2)} seconds, ${Math.round(amps)} amps, ${STATES[state]}`);
  $('#now').textContent = k < 120 ? 'Charging the supply before connecting it.' : k < 200 ? 'Ready. Waiting for the start button.' : k < 600 ? 'Ramping up steadily.' : k < 700 ? 'Holding 400 A.'
    : k < trip[0] ? `Sensor A reads 0 A. The controller adds voltage. Scan ${k - 699} of 6.` : k < 900 ? 'Tripped. The current falls away safely, and the first fault is remembered.' : 'Fault cleared and reset by hand. Off.';
}
scan.addEventListener('input', run); run();

// 3. Thirty timed translations.
const box = $('#turns'), top = 1850, mid = 921.24;
const bars = DATA.turns.map((t, i) => {
  const b = document.createElement('button'); b.type = 'button';
  b.setAttribute('aria-label', `Run ${i + 1}: ${t.en} ${Math.round(t.total)} milliseconds`);
  for (const v of [t.hear, t.think, t.total - t.hear - t.think]) { const p = document.createElement('i'); p.style.height = v / top * 100 + '%'; b.prepend(p); }
  b.addEventListener('click', () => pick(i)); box.append(b); return b;
});
const m = document.createElement('div'); m.className = 'median'; m.style.bottom = mid / top * 100 + '%'; m.innerHTML = '<span>Median 921 ms</span>'; box.append(m);
function pick(i) {
  const t = DATA.turns[i], out = $('#picked'), ko = document.createElement('span'), small = document.createElement('small');
  bars.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  ko.lang = 'ko'; ko.textContent = t.ko; small.textContent = `Run ${i + 1} of 30: ${Math.round(t.total).toLocaleString('en')} ms`;
  out.replaceChildren(ko, ` → ${t.en}`, small);
}
pick(2);

// 4. Ten thousand landings.
const c = $('#field'), g = c.getContext('2d'), css = getComputedStyle(document.documentElement);
const red = new Set(); let seed = 2024;
while (red.size < DATA.crashes.length) { seed = seed * 48271 % 2147483647; red.add(seed % 10000); }
for (let i = 0; i < 10000; i++) {
  const hit = red.has(i), x = i % 200 * 8, y = Math.floor(i / 200) * 8;
  g.fillStyle = css.getPropertyValue(hit ? '--signal' : '--ink'); g.globalAlpha = hit ? 1 : .2;
  hit ? g.fillRect(x - 3, y - 3, 13, 13) : g.fillRect(x + 1, y + 1, 5, 5);
}
const sp = $('#speeds'), SX = v => 30 + (v - 1.9) / .4 * 460;
add(sp, 'rect', { x: SX(1.9), y: 38, width: SX(2) - SX(1.9), height: 54, fill: 'var(--rule)', opacity: .6 });
add(sp, 'line', { x1: SX(2), x2: SX(2), y1: 28, y2: 104, stroke: 'currentColor', 'stroke-width': 2 });
add(sp, 'text', { x: SX(2) + 8, y: 26 }, 'Crash limit');
for (const v of DATA.crashes) add(sp, 'circle', { cx: SX(-v), cy: 65, r: 7, fill: 'var(--signal)', 'fill-opacity': .6 });
for (const v of [2, 2.1, 2.2]) add(sp, 'text', { x: SX(v), y: 130, 'text-anchor': 'middle' }, v.toFixed(1));
add(sp, 'text', { x: SX(2.3), y: 130, 'text-anchor': 'end' }, 'm/s');
})();
