// Everything painted flat: enamel, dial faces, engraved plates, mimic lines, alarm windows, the city.
import { W, UP, BENCH } from './layout.js';
import { ALARMS, rng } from './sim.js';
export const F = "'Barlow Condensed','Arial Narrow',sans-serif";
const TAU = Math.PI * 2;
export const SWEEP = 135 * Math.PI / 180;            // dials run -135 to +135 degrees
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const PIPE = { steam: '#c4492d', water: '#2c6a99', air: '#d9a127', oil: '#80552a', cool: '#24705a', power: '#23292b' };

function enamel(x, w, h, K, seed) {
  const r = rng(seed), g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#86a593'); g.addColorStop(1, '#759482'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { x.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(20,40,30,.05)'; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 26; i++) { const a = r() * w, b = r() * h, l = 12 + r() * 60; x.strokeStyle = `rgba(235,245,238,${.05 + r() * .1})`; x.lineWidth = 1; x.beginPath(); x.moveTo(a, b); x.lineTo(a + l * (r() - .3), b + (r() - .5) * 16); x.stroke(); }
  for (const [a, b, c, d] of [[0, 0, w, 0], [0, 0, 0, h], [w, 0, w, h], [0, h, w, h]]) { const e = .03 * K, gr = a === c ? x.createLinearGradient(a, 0, a ? a - e : e, 0) : x.createLinearGradient(0, b, 0, b ? b - e : e);
    gr.addColorStop(0, 'rgba(24,44,36,.5)'); gr.addColorStop(1, 'rgba(24,44,36,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }
  for (const a of [.03, .5, .97]) for (const b of [.045, .955]) screw(x, w * a, h * b, .008 * K, r() * 3);
}
function screw(x, a, b, r, rot) { x.fillStyle = 'rgba(20,35,28,.45)'; x.beginPath(); x.arc(a + 1, b + 2, r * 1.15, 0, TAU); x.fill(); x.fillStyle = '#c3cdc6'; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); x.strokeStyle = '#4c5a52'; x.lineWidth = r * .32; x.beginPath(); x.moveTo(a - Math.cos(rot) * r * .8, b - Math.sin(rot) * r * .8); x.lineTo(a + Math.cos(rot) * r * .8, b + Math.sin(rot) * r * .8); x.stroke(); }
export function plate(x, a, b, txt, size, bg = '#1d2224', fg = '#f1efe6') {
  x.font = `600 ${size}px ${F}`; x.letterSpacing = `${size * .04}px`; const tw = x.measureText(txt).width, w = tw + size * 1, h = size * 1.45;
  x.fillStyle = 'rgba(20,38,30,.4)'; x.fillRect(a - w / 2 + 2, b - h / 2 + 3, w, h); x.fillStyle = bg; x.beginPath(); x.roundRect(a - w / 2, b - h / 2, w, h, size * .14); x.fill();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, a, b + size * .06); x.letterSpacing = '0px';
}
const ink = (x, a, b, t, size, col = '#1f2a25', w = 600, al = 'center') => { x.font = `${w} ${size}px ${F}`; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, a, b); };
function pipe(x, col, pts, w) { for (const [c, k] of [['rgba(18,36,28,.45)', w + 5], [col, w]]) { x.strokeStyle = c; x.lineWidth = k; x.lineJoin = 'round'; x.lineCap = 'butt'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); } }
function soft(x, a, b, r, al = .5) { const g = x.createRadialGradient(a, b, r * .4, a, b, r); g.addColorStop(0, `rgba(14,28,22,${al})`); g.addColorStop(1, 'rgba(14,28,22,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }

export const angle = (g, v) => -SWEEP + (Math.max(g.min - (g.max - g.min) * .02, Math.min(g.max * 1.0 + (g.max - g.min) * .03, v)) - g.min) / (g.max - g.min) * 2 * SWEEP;
function dial(x, a, b, R, g) {
  soft(x, a + R * .05, b + R * .12, R * 1.45, .55);
  const f = x.createRadialGradient(a - R * .2, b - R * .3, R * .1, a, b, R); f.addColorStop(0, '#f6f1e1'); f.addColorStop(.8, '#ece4cd'); f.addColorStop(1, '#cfc4a5');
  x.fillStyle = f; x.beginPath(); x.arc(a, b, R, 0, TAU); x.fill();
  const at = (v, r) => { const t = angle(g, v); return [a + Math.sin(t) * r, b - Math.cos(t) * r]; };
  if (g.type === 'sync') {
    ink(x, a - R * .5, b - R * .3, 'SLOW', R * .17); ink(x, a + R * .5, b - R * .3, 'FAST', R * .17);
    x.strokeStyle = '#5f8f5a'; x.lineWidth = R * .1; x.beginPath(); x.arc(a, b, R * .86, -Math.PI / 2 - .45, -Math.PI / 2 + .45); x.stroke();
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, q = i % 6 ? .8 : .72; x.strokeStyle = '#23292b'; x.lineWidth = i % 6 ? 2 : 4; x.beginPath(); x.moveTo(a + Math.sin(t) * R * .9, b - Math.cos(t) * R * .9); x.lineTo(a + Math.sin(t) * R * q, b - Math.cos(t) * R * q); x.stroke(); }
    ink(x, a, b - R * .55, 'CLOSE', R * .14, '#3f6d3b'); ink(x, a, b + R * .5, 'INCOMING', R * .12, '#6a6252'); return;
  }
  for (const [p, q, c] of g.bands) { x.strokeStyle = c; x.lineWidth = R * .085; x.beginPath(); x.arc(a, b, R * .89, angle(g, p) - Math.PI / 2, angle(g, q) - Math.PI / 2); x.stroke(); }
  for (let v = g.min; v <= g.max + 1e-6; v += g.small) { const M = Math.abs((v - g.min) / g.big - Math.round((v - g.min) / g.big)) < 1e-3;
    x.strokeStyle = '#23292b'; x.lineWidth = M ? R * .028 : R * .013; x.beginPath(); x.moveTo(...at(v, R * .93)); x.lineTo(...at(v, R * (M ? .76 : .82))); x.stroke();
    if (M) { const [p, q] = at(v, R * .59); ink(x, p, q, String(Math.round(v * 10) / 10), R * (g.max >= 1000 ? .165 : .2), '#1b2022', 600); } }
  ink(x, a, b + R * .4, g.unit, R * .13, '#5d5647'); if (g.two) ink(x, a, b + R * .56, 'RED: LOAD ORDER', R * .1, '#b8321f');
}
function vert(x, a, b, g, K) {                         // edgewise level gauge
  const h = g.r * 2 * K, w = .19 * K; soft(x, a, b + 10, h * .72, .35);
  x.fillStyle = '#15191a'; x.beginPath(); x.roundRect(a - w / 2 - 14, b - h / 2 - 22, w + 28, h + 44, 14); x.fill();
  x.fillStyle = '#eee7d2'; x.fillRect(a - w / 2, b - h / 2 - 8, w, h + 16);
  const y = v => b + h / 2 - (v - g.min) / (g.max - g.min) * h;
  for (const [p, q, c] of g.bands) { x.fillStyle = c; x.fillRect(a - w / 2, y(q), w * .12, y(p) - y(q)); }
  for (let v = g.min; v <= g.max; v += g.small) { const M = v % g.big === 0; x.fillStyle = '#23292b'; x.fillRect(a - w / 2 + w * .14, y(v) - (M ? 2 : 1), M ? w * .24 : w * .14, M ? 4 : 2); if (M) ink(x, a + w * .06, y(v), (v > 0 ? '+' : '') + v, .036 * K, '#1b2022', 600, 'center'); }
  x.fillStyle = '#d8cfb4'; x.fillRect(a + w * .24, b - h / 2 - 8, w * .26, h + 16);
}

export function upright(sec, K, idx) {
  const c = canvas(W * K, UP * K), x = c.getContext('2d'), w = c.width, h = c.height; enamel(x, w, h, K, 11 + idx);
  const X = u => (u + W / 2) * K, Y = v => h - v * K, P = (...p) => p.map(([u, v]) => [X(u), Y(v)]), t = .014 * K;
  x.fillStyle = 'rgba(40,70,56,.16)';                 // zone shading
  if (idx === 0) { x.fillRect(X(-.82), Y(.42), 1.64 * K, .34 * K);
    pipe(x, PIPE.power, P([-.78, .32], [-.1, .32]), t * 1.6); pipe(x, PIPE.power, P([.1, .32], [.78, .32]), t * 1.6); pipe(x, PIPE.power, P([-.1, .32], [-.05, .32]), t); pipe(x, PIPE.power, P([.05, .32], [.1, .32]), t);
    ink(x, X(0), Y(.35), 'TIE', .026 * K); pipe(x, PIPE.power, P([-.44, .32], [-.44, .4]), t); pipe(x, PIPE.power, P([.44, .32], [.44, .4]), t);
    ink(x, X(-.36), Y(.385), 'XFMR A', .024 * K, '#1f2a25', 600, 'left'); ink(x, X(.52), Y(.385), 'XFMR B', .024 * K, '#1f2a25', 600, 'left');
    const card = (u, title, rows) => { const a = X(u), b = Y(.275); x.fillStyle = 'rgba(20,38,30,.4)'; x.fillRect(a + 3, b + 4, .64 * K, .175 * K); x.fillStyle = '#efe8d4'; x.fillRect(a, b, .64 * K, .175 * K); ink(x, a + 14, b + .028 * K, title, .031 * K, '#1b2022', 700, 'left');
      rows.forEach((q, i) => { ink(x, a + 14 + (i % 2) * .32 * K, b + (.072 + Math.floor(i / 2) * .037) * K, q, .028 * K, '#2b3235', 500, 'left'); }); };
    card(-.8, 'ON BUS A, RATED 100', ['Feed pump A 30', 'Circ pump A 25', 'Fan A 20', 'Main oil 5', 'Feed pump C 30']); card(.16, 'ON BUS B, RATED 100', ['Feed pump B 30', 'Circ pump B 25', 'Fan B 20', 'Air ejector 5', 'Room lighting']);
    x.font = `400 ${.05 * K}px 'Caveat',cursive`; x.fillStyle = '#23407c'; x.save(); x.translate(X(-.32), Y(.128)); x.rotate(-.05); x.textAlign = 'left'; x.fillText('starting pulls DOUBLE', 0, 0); x.restore();
  }
  if (idx === 1) { pipe(x, PIPE.steam, P([-1.04, .46], [-.55, .46], [-.55, .4]), t); pipe(x, PIPE.steam, P([-1.04, .3], [-.14, .3]), t); pipe(x, PIPE.water, P([.14, .3], [.55, .3], [.55, .5]), t); pipe(x, PIPE.water, P([.55, .3], [.55, 0]), t); ink(x, X(-.62), Y(.335), 'STEAM TO TURBINE', .024 * K); ink(x, X(.36), Y(.335), 'FEED TO DRUM', .024 * K); }
  if (idx === 2) { pipe(x, PIPE.steam, P([-1.04, .06], [1.04, .06]), t); pipe(x, PIPE.steam, P([0, .06], [0, .3]), t); pipe(x, PIPE.steam, P([.2, .5], [.42, .5], [.42, .68], [.5, .68]), t); pipe(x, PIPE.air, P([-1.04, .47], [-.6, .47], [-.6, .4]), t); ink(x, X(.32), Y(.535), 'RELIEF', .024 * K); }
  if (idx === 3) { pipe(x, PIPE.steam, P([-1.04, .06], [0, .06], [0, .3]), t); pipe(x, PIPE.power, P([.2, .5], [.44, .5], [.44, .06], [1.04, .06]), t); pipe(x, PIPE.oil, P([-.6, .15], [-.4, .15], [-.4, .47], [-.6, .47]), t); ink(x, X(-.2), Y(.085), 'MAIN STEAM', .024 * K); }
  if (idx === 4) { pipe(x, PIPE.power, P([-1.04, .06], [0, .06], [0, .3]), t); pipe(x, PIPE.power, P([0, .06], [1.04, .06]), t); pipe(x, PIPE.cool, P([-1.04, .475], [-.6, .475]), t); ink(x, X(.42), Y(.085), 'TO CITY', .024 * K); }
  for (const g of sec.gauges) { g.type === 'vert' ? vert(x, X(g.u), Y(g.v), g, K) : dial(x, X(g.u), Y(g.v), g.r * K, g); plate(x, X(g.u), Y(g.v - (g.type === 'vert' ? .36 : g.r + .034)), g.label, (g.r > .15 ? .032 : .026) * K); }
  for (const e of sec.extras || []) { if (e.kind === 'sight') { soft(x, X(e.u), Y(e.v), .16 * K, .6); plate(x, X(e.u), Y(e.v - .14), e.label, .026 * K); }
    else { plate(x, X(e.u), Y(e.v + .1), e.label, .026 * K); ['HOSPITAL', 'EAST', 'MILL', 'DOCKS', 'NORTH', 'HEIGHTS'].forEach((n, i) => ink(x, X(e.u - .24 + (i % 3) * .24), Y(e.v + .0 - Math.floor(i / 3) * .11), n, .024 * K)); } }
  [-.62, -.2, .2, .56].forEach((u, i) => ink(x, X(u + .03), Y(.905), ['ACKNOWLEDGE', 'SILENCE', 'RESET', 'LAMP TEST'][i], .034 * K, '#1f2a25', 600, 'left'));
  return c;
}

export function bench(sec, K, idx) {
  const c = canvas(W * K, BENCH * K), x = c.getContext('2d'), w = c.width, h = c.height; enamel(x, w, h, K, 41 + idx);
  const X = u => (u + W / 2) * K, Y = v => h - v * K, P = (...p) => p.map(([u, v]) => [X(u), Y(v)]), t = .012 * K;
  const run = (col, a, b, v = .49) => pipe(x, PIPE[col], P([a, v], [b, v]), t), drop = (col, u) => pipe(x, PIPE[col], P([u, .49], [u, .43]), t);
  if (idx === 0) { run('power', -.7, .1); run('power', .24, .64); [-.7, -.38, -.04, .3, .64].forEach(u => drop('power', u)); run('power', .1, .24); }
  if (idx === 1) { run('water', -.7, .14); [-.7, -.44, -.18, .14].forEach(u => drop('water', u)); }
  if (idx === 2) { run('air', -.52, -.07); [-.52, -.29, -.07].forEach(u => drop('air', u)); run('steam', .33, .54); [.33, .54].forEach(u => drop('steam', u)); }
  if (idx === 3) { run('oil', -.42, .15); [-.42, -.14, .15].forEach(u => drop('oil', u)); }
  if (idx === 4) { run('cool', -.72, -.08); [-.72, -.51, -.29, -.08].forEach(u => drop('cool', u)); run('power', .41, .7); [.41, .7].forEach(u => drop('power', u)); }
  for (const q of sec.controls) { const a = X(q.u), b = Y(q.v);
    if (q.type === 'lever') { soft(x, a, b, .2 * K, .4); x.fillStyle = '#14181a'; x.beginPath(); x.roundRect(a - .017 * K, b - .135 * K, .034 * K, .27 * K, .017 * K); x.fill();
      for (let i = 0; i <= 10; i++) { const y = b + (.115 - i * .023) * K; x.fillStyle = '#1f2a25'; x.fillRect(a + .028 * K, y - 1.5, (i % 5 ? .012 : .022) * K, 3); if (i % 5 === 0) ink(x, a + .075 * K, y, String(i * 10), .024 * K); } }
    if (q.type === 'sw') { soft(x, a, b + 6, .11 * K, .55); ink(x, a - .078 * K, b - .012 * K, q.off, .023 * K); ink(x, a + .08 * K, b - .012 * K, q.on, .023 * K); }
    if (q.type === 'tog') { soft(x, a, b + 6, .085 * K, .5); ink(x, a, b - .062 * K, q.on, .023 * K); ink(x, a, b + .064 * K, q.off, .023 * K); }
    if (q.type === 'knob') { soft(x, a, b + 8, .13 * K, .5); for (let i = 0; i <= 10; i++) { const z = -SWEEP + i / 10 * 2 * SWEEP; x.strokeStyle = '#1f2a25'; x.lineWidth = i % 5 ? 2.5 : 5; x.beginPath(); x.moveTo(a + Math.sin(z) * .062 * K, b - Math.cos(z) * .062 * K); x.lineTo(a + Math.sin(z) * .078 * K, b - Math.cos(z) * .078 * K); x.stroke(); }
      ink(x, a - .08 * K, b + .077 * K, q.marks[0], .02 * K); ink(x, a + .08 * K, b + .077 * K, q.marks[1], .02 * K); }
    if (q.type === 'btn' || q.type === 'hold') { soft(x, a, b + 6, .08 * K, .5); if (q.type === 'hold') ink(x, a, b - .058 * K, 'HOLD 4 SEC', .023 * K); if (q.lampText) ink(x, a, b - .118 * K, q.lampText, .023 * K); }
    if (q.type === 'guard') { x.save(); x.beginPath(); x.rect(a - .075 * K, b - .075 * K, .15 * K, .15 * K); x.clip(); x.fillStyle = '#e0b02c'; x.fillRect(a - .1 * K, b - .1 * K, .2 * K, .2 * K); x.strokeStyle = '#1b1f20'; x.lineWidth = .017 * K; for (let i = -6; i < 7; i++) { x.beginPath(); x.moveTo(a + i * .038 * K - .1 * K, b + .1 * K); x.lineTo(a + i * .038 * K + .1 * K, b - .1 * K); x.stroke(); } x.restore(); }
    plate(x, a, Y(q.type === 'lever' ? .115 : .165), q.label, (q.label.length > 15 ? .024 : q.label.length > 12 ? .027 : .031) * K, q.type === 'guard' ? '#a62a18' : undefined);
  }
  return c;
}

export function windowTile(id) {
  const c = canvas(460, 152), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 460, 152);
  const g = x.createRadialGradient(230, 76, 20, 230, 76, 270); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,30,0,.35)'); x.fillStyle = g; x.fillRect(0, 0, 460, 152);
  const words = ALARMS[id][0].split(' '), lines = []; words.forEach(q => { const l = lines[lines.length - 1]; if (l && (l + ' ' + q).length <= 13) lines[lines.length - 1] = l + ' ' + q; else lines.push(q); });
  const sz = lines.length > 2 ? 44 : 60; lines.forEach((l, i) => ink(x, 238, 78 + (i - (lines.length - 1) / 2) * sz * .98, l, sz, '#15100a', 700)); ink(x, 28, 26, id, 32, '#3b3020', 600); return c;
}

export function skyline() {                          // base plate plus six districts of lit windows
  const w = 4080, h = 300, r = rng(77), base = canvas(w, h), b = base.getContext('2d');
  const g = b.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0c1420'); g.addColorStop(.7, '#1b2a3b'); g.addColorStop(1, '#33424c'); b.fillStyle = g; b.fillRect(0, 0, w, h);
  const D = [], order = [4, 2, 0, 1, 3, 5];          // which feeder sits where, left to right
  for (let d = 0; d < 6; d++) { const lit = canvas(w / 6, h), q = lit.getContext('2d'), x0 = d * w / 6, kind = order[d];
    for (let layer = 0; layer < 2; layer++) for (let a = -10; a < w / 6;) { const bw = 26 + r() * 54, tall = kind === 5 ? .32 : kind === 1 || kind === 0 ? .72 : .5, bh = h * (.16 + r() * tall) * (layer ? .7 : 1);
      b.fillStyle = layer ? '#0a1016' : '#121c28'; b.fillRect(x0 + a, h - bh, bw, bh);
      if (!layer) q.clearRect(a, h - bh, bw, bh); else q.clearRect(a, h - bh, bw, bh);
      for (let yy = h - bh + 8; yy < h - 6; yy += 11) for (let xx = a + 6; xx < a + bw - 6; xx += 9) if (r() < (layer ? .5 : .34)) { q.fillStyle = ['#ffd58a', '#ffe9b8', '#ffc163', '#cfe0ff'][Math.floor(r() * 4)]; q.globalAlpha = .55 + r() * .45; q.fillRect(xx, yy, 4, 5); } q.globalAlpha = 1; a += bw + (layer ? r() * 26 : 2); }
    if (kind === 0) { q.fillStyle = '#ff4b38'; q.fillRect(w / 12 - 7, 62, 14, 42); q.fillRect(w / 12 - 21, 76, 42, 14); b.fillStyle = '#0d141c'; b.fillRect(x0 + w / 12 - 60, 56, 120, h); q.fillStyle = '#ffe9b8'; for (let yy = 122; yy < h; yy += 15) for (let xx = -50; xx < 50; xx += 14) if (r() < .7) q.fillRect(w / 12 + xx, yy, 8, 7); }
    D.push({ canvas: lit, feeder: kind }); }
  return { base, D };
}
export function glow() { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
export function glare() { const c = canvas(128, 128), x = c.getContext('2d'), g = x.createLinearGradient(20, 0, 80, 110); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.42, 'rgba(255,255,255,.08)'); g.addColorStop(.44, 'rgba(255,255,255,0)'); x.beginPath(); x.arc(64, 64, 62, 0, TAU); x.clip(); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }
export function floorTile() { const c = canvas(512, 512), x = c.getContext('2d'), r = rng(5); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#5b4a3c' : '#6d5b49'; x.fillRect(i * 128, j * 128, 128, 128); } for (let i = 0; i < 2600; i++) { x.fillStyle = r() < .5 ? 'rgba(255,240,210,.07)' : 'rgba(0,0,0,.09)'; x.fillRect(r() * 512, r() * 512, 2 + r() * 7, 1 + r() * 2); } return c; }
export function clockFace() { const c = canvas(256, 256), x = c.getContext('2d'); x.fillStyle = '#f4f0e4'; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill(); for (let i = 0; i < 60; i++) { const t = i / 60 * TAU; x.strokeStyle = '#1b2022'; x.lineWidth = i % 5 ? 2 : 6; x.beginPath(); x.moveTo(128 + Math.sin(t) * 118, 128 - Math.cos(t) * 118); x.lineTo(128 + Math.sin(t) * (i % 5 ? 110 : 102), 128 - Math.cos(t) * (i % 5 ? 110 : 102)); x.stroke(); if (i % 5 === 0) ink(x, 128 + Math.sin(t) * 84, 128 - Math.cos(t) * 84, String(i / 5 || 12), 32); } return c; }
