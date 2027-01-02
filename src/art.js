// Static finishes and screen printing. The atlas has three panoramas, two feeders per strip.
import { W, UP, BENCH } from './layout.js';
import { ALARMS, rng } from './sim.js';
export const F = "'Barlow Condensed','Arial Narrow',sans-serif";
const TAU = Math.PI * 2;
export const SWEEP = 135 * Math.PI / 180;            // dials run -135 to +135 degrees
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const PIPE = { steam: '#cc3520', water: '#255886', air: '#efaf14', oil: '#80552a', cool: '#24705a', power: '#23292b' };

export async function loadFinishes() {
  const load = async name => {
    const image = new Image();
    image.src = new URL('../assets/' + name + '.jpg', import.meta.url);
    try { await image.decode(); return image; }
    catch { console.warn('Using plain finish for ' + name); return null; }
  };
  const [paint, city, desk, wall] = await Promise.all(['enamel', 'skyline', 'desk', 'service-wall'].map(load));
  const swatch = (i, j, color) => {
    const c = canvas(608, 608), x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 608, 608);
    if (desk) {
      const size = desk.width / 2;
      x.drawImage(desk, i * size + 6, j * size + 6, size - 12, size - 12, 0, 0, 608, 608);
    }
    return c;
  };
  return { paint, city, wall, wood: swatch(0,0,'#703f21'), vinyl: swatch(1,0,'#862b1a'),
    paper: swatch(0,1,'#efe8d4'), iron: swatch(1,1,'#2a2d2b') };
}

// Keep the chipped edges around the perimeter of each cut. Flip and vary
// the stock so the same flaw doesn't repeat across the adjacent panels.
export function finish(paint, w, h, seed) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#8ca999'; x.fillRect(0, 0, w, h);
  if (paint) {
    if (seed % 2) { x.translate(w, 0); x.scale(-1, 1); }
    if (seed % 4 < 2) { x.translate(0, h); x.scale(1, -1); }
    x.drawImage(paint, 0, 0, w, h);
  }
  const random = rng(seed * 13);
  // Broken paint at the hinges, screw holes and elbow rest.
  for (let i = 0; i < 130; i++) {
    const u = random() * w, v = i < 100 ? h * (1 - .14 * random() ** 2) : random() * h;
    const scale = (.0004 + .0025 * random() ** 3) * w;
    for (let j = 0; j < 9; j++) {
      const a = u + (random() - .5) * scale * 5, b = v + (random() - .5) * scale * 3;
      const size = scale * (.35 + random());
      x.fillStyle = '#d5bd92'; x.fillRect(a, b + .6, size, size);
      x.fillStyle = j % 3 ? '#30291f' : '#734633'; x.fillRect(a, b, size, size);
    }
  }
  return c;
}

function enamel(x, w, h, K, seed, stock) {
  const r = rng(seed);
  x.drawImage(stock, 0, 0, w, h);
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = '#e8ede9'; x.fillRect(0, 0, w, h);
  x.restore();
  // Bounce under the hood, occlusion in the corners and the folded return.
  const g = x.createLinearGradient(0, 0, 0, h);
  for (const [t, opacity] of [[0,.52], [.07,.12], [.23,0], [.62,.04], [.94,.075], [1,.34]]) {
    g.addColorStop(t, 'rgba(7,21,23,' + opacity + ')');
  }
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const shade = x.createLinearGradient(0, 0, w, 0);
  for (const [t, o] of [[0,.7],[.025,.16],[.22,.01],[.39,0],[.7,.04],[.965,.21],[1,.73]]) {
    shade.addColorStop(t, 'rgba(5,19,21,' + o + ')');
  }
  x.fillStyle = shade; x.fillRect(0, 0, w, h);
  // Abrasion is concentrated at the edges, especially along the hand rest.
  for (let i = 0; i < 560; i++) {
    const a = r() * w, b = i < 390 ? h - Math.pow(r(), 3) * .07 * K : r() * h;
    x.fillStyle = r() < .4 ? 'rgba(254,237,202,.32)' : 'rgba(40,23,12,.48)';
    x.fillRect(a, b, 1 + Math.pow(r(), 4) * 15, .5 + r() * 2);
  }
  for (let i = 0; i < 70; i++) {
    const a = r() * w, b = r() * h;
    x.strokeStyle = i % 3 ? 'rgba(255,247,215,.26)' : 'rgba(37,31,15,.25)';
    x.lineWidth = r() + .35;
    x.beginPath(); x.moveTo(a, b); x.lineTo(a + r() * 63, b + (r() - .5) * 47); x.stroke();
  }
}

function screw(x, a, b, r, rot) {
  x.save(); x.translate(a, b);
  const g = x.createLinearGradient(0, -r, r * .3, r);
  for (const [t, c] of [[0,'#302e26'], [.17,'#faf9e9'], [.43,'#a5a999'], [.68,'#555347'], [1,'#bbb5a1']]) g.addColorStop(t,c);
  x.fillStyle = g; x.strokeStyle = '#1c1c17'; x.lineWidth = r * .36;
  x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); x.fill();
  x.rotate(rot); x.fillStyle = '#1a1b18'; x.fillRect(-r * .84, -r * .16, r * 1.68, r * .32);
  x.restore();
}

export function plate(x, a, b, txt, size, bg = '#1d2224', fg = '#f1efe6') {
  x.font = `600 ${size}px ${F}`; x.letterSpacing = `${size * .04}px`; const tw = x.measureText(txt).width, w = tw + size * 1.17, h = size * 1.42;
  x.save();
  x.shadowColor = '#0a120f'; x.shadowOffsetY = size * .12; x.shadowBlur = size * .12;
  x.fillStyle = bg; x.beginPath(); x.roundRect(a - w / 2, b - h / 2, w, h, size * .10); x.fill();
  x.restore();
  x.fillStyle = 'rgba(240,231,211,.54)'; x.fillRect(a - w / 2, b - h / 2, w, size * .045);
  screw(x, a - w / 2 + size * .26, b, size * .086, -.65);
  screw(x, a + w / 2 - size * .26, b, size * .086, .37);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, a, b + size * .06); x.letterSpacing = '0px';
}
const ink = (x, a, b, t, size, col = '#1f2a25', w = 600, al = 'center') => { x.font = `${w} ${size}px ${F}`; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, a, b); };
function pipe(x, col, pts, w) { for (const [c, k] of [['rgba(18,36,28,.45)', w + 5], [col, w]]) { x.strokeStyle = c; x.lineWidth = k; x.lineJoin = 'round'; x.lineCap = 'butt'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); } }
function soft(x, a, b, r, al = .5) { const g = x.createRadialGradient(a, b, r * .4, a, b, r); g.addColorStop(0, `rgba(14,28,22,${al})`); g.addColorStop(1, 'rgba(14,28,22,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }

export const angle = (g, v) => -SWEEP + (Math.max(g.min - (g.max - g.min) * .02, Math.min(g.max * 1.0 + (g.max - g.min) * .03, v)) - g.min) / (g.max - g.min) * 2 * SWEEP;
export function dial(g, compact) {
  const R = (g.r > .15 ? 384 : 224) * (compact ? .625 : 1), a = R, b = R;
  const c = canvas(2 * R, 2 * R), x = c.getContext('2d');
  const f = x.createRadialGradient(a, b + R * .2, R * .13, a, b, R);
  for (const [p, col] of [[0,'#f6dfbd'], [.60,'#ffe5bf'], [.84,'#ffe3ae'], [.95,'#d69f62'], [1,'#64411f']]) f.addColorStop(p, col);
  x.fillStyle = f; x.fillRect(0, 0, R * 2, R * 2);
  const r = rng(g.id.charCodeAt(1));
  for (let i = 0; i < 5400; i++) {
    x.fillStyle = i % 2 ? 'rgba(105,60,10,.14)' : 'rgba(255,255,245,.3)';
    x.fillRect(r() * 2 * R, r() * 2 * R, r() * 2, r() * 3);
  }
  for (const side of [-1, 1]) screw(x, a + R * .32 * side, b + R * .71, R * .029, r() * 3);
  const at = (v, r) => { const t = angle(g, v); return [a + Math.sin(t) * r, b - Math.cos(t) * r]; };
  if (g.type === 'sync') {
    ink(x, a - R * .5, b - R * .3, 'SLOW', R * .17); ink(x, a + R * .5, b - R * .3, 'FAST', R * .17);
    x.strokeStyle = '#5f8f5a'; x.lineWidth = R * .1; x.beginPath(); x.arc(a, b, R * .86, -Math.PI / 2 - .45, -Math.PI / 2 + .45); x.stroke();
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, q = i % 6 ? .8 : .72; x.strokeStyle = '#23292b'; x.lineWidth = i % 6 ? 2 : 4; x.beginPath(); x.moveTo(a + Math.sin(t) * R * .9, b - Math.cos(t) * R * .9); x.lineTo(a + Math.sin(t) * R * q, b - Math.cos(t) * R * q); x.stroke(); }
    ink(x, a, b - R * .55, 'CLOSE', R * .14, '#3f6d3b'); ink(x, a, b + R * .5, 'INCOMING', R * .12, '#6a6252'); return c;
  }
  for (const [p, q, c] of g.bands) { x.strokeStyle = c; x.lineWidth = R * .046; x.beginPath(); x.arc(a, b, R * .919, angle(g, p) - Math.PI / 2, angle(g, q) - Math.PI / 2); x.stroke(); }
  for (let v = g.min; v <= g.max + 1e-6; v += g.small) { const M = Math.abs((v - g.min) / g.big - Math.round((v - g.min) / g.big)) < 1e-3;
    x.strokeStyle = '#23292b'; x.lineWidth = M ? R * .028 : R * .013; x.beginPath(); x.moveTo(...at(v, R * .93)); x.lineTo(...at(v, R * (M ? .76 : .82))); x.stroke();
    if (M) { const [p, q] = at(v, R * .59); ink(x, p, q, String(Math.round(v * 10) / 10), R * (g.max >= 1000 ? (g.r > .15 ? .144 : .16) : .175), '#1b2022', 600); } }
  ink(x, a, b + R * .36, g.unit, R * .13, '#443725'); if (g.two) ink(x, a, b + R * .56, 'RED: LOAD ORDER', R * .1, '#b8321f');
  ink(x, a, b + R * .78, 'T.P.   •   ' + g.id.toUpperCase(), R * .066, '#564b38');
  return c;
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

export function upright(sec, K, idx, stock) {
  const c = canvas(W * K, UP * K), x = c.getContext('2d'), w = c.width, h = c.height; enamel(x, w, h, K, 11 + idx, stock);
  const X = u => (u + W / 2) * K, Y = v => h - v * K, P = (...p) => p.map(([u, v]) => [X(u), Y(v)]), t = .017 * K;
  x.fillStyle = 'rgba(40,70,56,.16)';                 // zone shading
  if (idx === 0) { x.fillRect(X(-.82), Y(.42), 1.64 * K, .34 * K);
    pipe(x, PIPE.power, P([-.78, .32], [-.1, .32]), t * 1.6); pipe(x, PIPE.power, P([.1, .32], [.78, .32]), t * 1.6); pipe(x, PIPE.power, P([-.1, .32], [-.05, .32]), t); pipe(x, PIPE.power, P([.05, .32], [.1, .32]), t);
    ink(x, X(0), Y(.35), 'TIE', .026 * K); pipe(x, PIPE.power, P([-.44, .32], [-.44, .4]), t); pipe(x, PIPE.power, P([.44, .32], [.44, .4]), t);
    ink(x, X(-.36), Y(.385), 'XFMR A', .024 * K, '#1f2a25', 600, 'left'); ink(x, X(.52), Y(.385), 'XFMR B', .024 * K, '#1f2a25', 600, 'left');
    const card = (u, title, rows) => { const a = X(u), b = Y(.275); x.fillStyle = 'rgba(20,38,30,.4)'; x.fillRect(a + 3, b + 4, .64 * K, .175 * K); x.fillStyle = '#efe8d4'; x.fillRect(a, b, .64 * K, .175 * K); ink(x, a + 14, b + .028 * K, title, .031 * K, '#1b2022', 700, 'left');
      rows.forEach((q, i) => { ink(x, a + 14 + (i % 2) * .32 * K, b + (.072 + Math.floor(i / 2) * .037) * K, q, .028 * K, '#2b3235', 500, 'left'); }); };
    card(-.8, 'ON BUS A, RATED 100', ['Feed pump A 30', 'Circ pump A 25', 'Fan A 20', 'Main oil 5', 'Feed pump C 30']); card(.16, 'ON BUS B, RATED 100', ['Feed pump B 30', 'Circ pump B 25', 'Fan B 20', 'Air ejector 5', 'Room lighting']);
    x.font = `400 ${.05 * K}px 'Caveat',cursive`; x.fillStyle = '#23407c'; x.save(); x.translate(X(-.48), Y(.112)); x.rotate(-.05); x.textAlign = 'left'; x.fillStyle = '#ece4b6'; x.fillRect(-.013*K, -.026*K, .444*K, .057*K); x.fillStyle = '#23407c'; x.fillText('starting pulls DOUBLE', 0, 0, .42*K); x.restore();
  }
  if (idx === 1) {
    pipe(x, PIPE.steam, P([-1.04, .46], [-.55, .46], [-.55, .4]), t);
    pipe(x, PIPE.steam, P([-1.04, .3], [-.28, .3]), t);
    pipe(x, PIPE.water, P([.46, .3], [.74, .3], [.74, .5]), t);
    pipe(x, PIPE.water, P([.74, .3], [.74, 0]), t);
    ink(x, X(-.62), Y(.335), 'STEAM TO TURBINE', .024 * K); ink(x, X(.61), Y(.335), 'FEED TO DRUM', .024 * K);
  }
  if (idx === 2) { pipe(x, PIPE.steam, P([-1.04, .06], [1.04, .06]), t); pipe(x, PIPE.steam, P([0, .06], [0, .3]), t); pipe(x, PIPE.steam, P([.2, .5], [.42, .5], [.42, .68], [.5, .68]), t); pipe(x, PIPE.air, P([-1.04, .47], [-.6, .47], [-.6, .4]), t); ink(x, X(.32), Y(.535), 'RELIEF', .024 * K); }
  if (idx === 3) { pipe(x, PIPE.steam, P([-1.04, .06], [0, .06], [0, .3]), t); pipe(x, PIPE.power, P([.2, .5], [.46, .5], [.46, .06], [1.04, .06]), t); pipe(x, PIPE.oil, P([-.6, .15], [-.45, .15], [-.45, .47], [-.6, .47]), t); ink(x, X(-.2), Y(.085), 'MAIN STEAM', .024 * K); }
  if (idx === 4) { pipe(x, PIPE.power, P([-1.04, .06], [0, .06], [0, .3]), t); pipe(x, PIPE.power, P([0, .06], [1.04, .06]), t); pipe(x, PIPE.cool, P([-1.04, .475], [-.6, .475]), t); ink(x, X(.42), Y(.085), 'TO CITY', .024 * K); }
  for (const g of sec.gauges) { g.type === 'vert' ? vert(x, X(g.u), Y(g.v), g, K) : soft(x, X(g.u + .008), Y(g.v - .025), g.r * K * 1.49, .96); plate(x, X(g.u), Y(g.v - (g.type === 'vert' ? .375 : g.r + .047)), g.label, (g.r > .15 ? .037 : .032) * K); }
  for (const e of sec.extras || []) { if (e.kind === 'sight') { soft(x, X(e.u), Y(e.v), .16 * K, .6); plate(x, X(e.u), Y(e.v - .169), e.label, .029 * K); }
    else { plate(x, X(e.u), Y(e.v + .1), e.label, .026 * K); ['HOSPITAL', 'EAST', 'MILL', 'DOCKS', 'NORTH', 'HEIGHTS'].forEach((n, i) => ink(x, X(e.u - .24 + (i % 3) * .24), Y(e.v + .0 - Math.floor(i / 3) * .11), n, .024 * K)); } }
  // Silk-screened receiver strip with the panel number at the left end.
  x.fillStyle = '#151719'; x.fillRect(0, Y(.95), w, .04 * K);
  for (const u of [-.62, -.2, .2, .56]) {
    x.fillStyle = '#191a16'; x.fillRect(X(u - .033), Y(.904), .288 * K, .058 * K);
    x.fillStyle = '#7d735c'; x.fillRect(X(u - .033), Y(.904), .288 * K, .003 * K);
  }
  x.fillStyle = '#211f1a'; x.fillRect(X(-.979), Y(.916), .295 * K, .065 * K);
  x.fillStyle = '#acac99'; x.fillRect(0, Y(.837), w, .002 * K);
  x.fillStyle = '#d1c9ae'; x.fillRect(X(-.973), Y(.916), .061 * K, .065 * K);
  ink(x, X(-.943), Y(.881), '0' + (idx + 1), .041 * K, '#1b201d', 700);
  ink(x, X(-.892), Y(.881), ['ELECTRICAL', 'FEEDWATER', 'BOILER', 'TURBINE', 'GENERATOR'][idx], .034 * K, '#f7ebcc', 700, 'left');
  [-.62, -.2, .2, .56].forEach((u, i) => ink(x, X(u + .035), Y(.876), ['ACKNOWLEDGE', 'SILENCE', 'RESET', 'LAMP TEST'][i], .035 * K, '#f7ebcc', 600, 'left'));
  // A small inspection seal on the larger instruments.
  if (idx >= 2) {
    x.save(); x.translate(X(-.298), Y(.666)); x.rotate(-.08);
    x.fillStyle = '#cdc499'; x.fillRect(-.045 * K, -.029 * K, .09 * K, .058 * K);
    x.fillStyle = '#354338'; x.fillRect(-.042 * K, -.026 * K, .084 * K, .02 * K);
    ink(x, 0, -.015 * K, 'CALIBRATED', .016 * K, '#ece7d5');
    ink(x, 0, .011 * K, '9 / 76', .024 * K, '#203347');
    x.restore();
  }
  return c;
}

export function bench(sec, K, idx, stock) {
  const c = canvas(W * K, BENCH * K), x = c.getContext('2d'), w = c.width, h = c.height; enamel(x, w, h, K, 41 + idx, stock);
  const X = u => (u + W / 2) * K, Y = v => h - v * K, P = (...p) => p.map(([u, v]) => [X(u), Y(v)]), t = .014 * K;
  const run = (col, a, b, v = .49) => pipe(x, PIPE[col], P([a, v], [b, v]), t), drop = (col, u) => pipe(x, PIPE[col], P([u, .49], [u, .43]), t);
  if (idx === 0) { run('power', -.7, .1); run('power', .24, .64); [-.7, -.38, -.04, .3, .64].forEach(u => drop('power', u)); run('power', .1, .24); }
  if (idx === 1) { run('water', -.7, .14); [-.7, -.44, -.18, .14].forEach(u => drop('water', u)); }
  if (idx === 2) { run('air', -.52, -.07); [-.52, -.29, -.07].forEach(u => drop('air', u)); run('steam', .33, .54); [.33, .54].forEach(u => drop('steam', u)); }
  if (idx === 3) { run('oil', -.42, .15); [-.42, -.14, .15].forEach(u => drop('oil', u)); }
  if (idx === 4) { run('cool', -.72, -.08); [-.72, -.51, -.29, -.08].forEach(u => drop('cool', u)); run('power', .41, .7); [.41, .7].forEach(u => drop('power', u)); }
  for (const q of sec.controls) { const a = X(q.u), b = Y(q.v);
    if (q.type === 'lever') { soft(x, a, b, .166 * K, .28); x.fillStyle = '#080706'; x.beginPath(); x.roundRect(a - .017 * K, b - .135 * K, .034 * K, .27 * K, .017 * K); x.fill();
      for (let i = 0; i <= 10; i++) { const y = b + (.115 - i * .023) * K; x.fillStyle = '#13140f'; x.fillRect(a + .028 * K, y - 1.5, (i % 5 ? .012 : .022) * K, 3); if (i % 5 === 0) ink(x, a + .075 * K, y, String(i * 10), .024 * K); } }
    if (q.type === 'sw') { soft(x, a, b + 6, .078 * K, .8); ink(x, a - .078 * K, b - .012 * K, q.off, .023 * K); ink(x, a + .08 * K, b - .012 * K, q.on, .023 * K); }
    if (q.type === 'tog') { soft(x, a, b + 6, .048 * K, .72); ink(x, a, b - .062 * K, q.on, .023 * K); ink(x, a, b + .064 * K, q.off, .023 * K); }
    if (q.type === 'knob') { soft(x, a, b + 8, .087 * K, .75); for (let i = 0; i <= 10; i++) { const z = -SWEEP + i / 10 * 2 * SWEEP; x.strokeStyle = '#1f2a25'; x.lineWidth = i % 5 ? 2.5 : 5; x.beginPath(); x.moveTo(a + Math.sin(z) * .062 * K, b - Math.cos(z) * .062 * K); x.lineTo(a + Math.sin(z) * .078 * K, b - Math.cos(z) * .078 * K); x.stroke(); }
      ink(x, a - .08 * K, b + .077 * K, q.marks[0], .02 * K); ink(x, a + .08 * K, b + .077 * K, q.marks[1], .02 * K); }
    if (q.type === 'btn' || q.type === 'hold') { soft(x, a, b + 6, .057 * K, .77); if (q.type === 'hold') ink(x, a, b - .058 * K, 'HOLD 4 SEC', .023 * K); if (q.lampText) ink(x, a, b - .118 * K, q.lampText, .023 * K); }
    if (q.type === 'guard') { x.save(); x.beginPath(); x.rect(a - .075 * K, b - .075 * K, .15 * K, .15 * K); x.clip(); x.fillStyle = '#e0b02c'; x.fillRect(a - .1 * K, b - .1 * K, .2 * K, .2 * K); x.strokeStyle = '#1b1f20'; x.lineWidth = .017 * K; for (let i = -6; i < 7; i++) { x.beginPath(); x.moveTo(a + i * .038 * K - .1 * K, b + .1 * K); x.lineTo(a + i * .038 * K + .1 * K, b - .1 * K); x.stroke(); } x.restore(); }
    plate(x, a, Y(q.type === 'lever' ? .096 : .12), q.label, (q.label.length > 15 ? .024 : q.label.length >= 12 ? .027 : .031) * K, q.type === 'guard' ? '#a62a18' : undefined);
  }
  return c;
}

export function windowTile(id) {
  const c = canvas(460, 152), x = c.getContext('2d'), r = rng(id.charCodeAt(1));
  x.fillStyle = '#fffefa'; x.fillRect(0, 0, 460, 152);
  for (let i = 0; i < 12500; i++) {
    x.fillStyle = 'rgba(50,32,20,.074)'; x.fillRect(r() * 460, r() * 152, 1 + r() * 2, 1 + r() * 2);
  }
  const shade = x.createLinearGradient(0, 0, 0, 152);
  for (const [p,o] of [[0,.8],[.025,.45],[.048,.1],[.12,.24],[.47,.02],[.88,.05],[.96,.24],[1,.7]]) shade.addColorStop(p, 'rgba(21,16,6,' + o + ')');
  x.fillStyle = shade; x.fillRect(0, 0, 460, 152);
  const g = x.createRadialGradient(230, 76, 20, 230, 76, 270); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,30,0,.35)'); x.fillStyle = g; x.fillRect(0, 0, 460, 152);
  const diffusion = x.createRadialGradient(229,82,32,227,84,247);
  diffusion.addColorStop(0,'#200e0000'); diffusion.addColorStop(.70,'#32170009');
  diffusion.addColorStop(1,'#1b0c0068');
  x.fillStyle = diffusion; x.fillRect(0,0,460,152);
  const words = ALARMS[id][0].split(' '), lines = []; words.forEach(q => { const l = lines[lines.length - 1]; if (l && (l + ' ' + q).length <= 13) lines[lines.length - 1] = l + ' ' + q; else lines.push(q); });
  for (const a of [11,449]) for (const b of [12,140]) screw(x, a, b, 7.4, r()*3);
  const sz = lines.length > 2 ? 39 : 59; lines.forEach((l, i) => ink(x, 238, 78 + (i - (lines.length - 1) / 2) * sz * .98, l, sz, '#15100a', 700)); ink(x, 40, 24, id, 25, '#3b3020', 600); return c;
}

export function skyline(image) {
  // Split at the mullions. Keep a dim, unlit skyline underneath each district.
  const order = [4, 2, 0, 1, 3, 5];
  const beacons = [[[282,102]], [[580,156]], [[522,112]], [[239,119],[284,111],[408,161]], [[237,175]], [[396,152]]];
  return order.map((feeder, i) => {
    const c = canvas(768, 332), x = c.getContext('2d');
    if (image) {
      const h = image.height / 3, w = image.width / 2;
      x.filter = 'blur(1px)';
      x.drawImage(image, i % 2 * w, Math.floor(i / 2) * h + 4, w, h - 8, 0, 0, 768, 332);
      x.filter = 'none';
    } else {
      x.fillStyle = '#162739'; x.fillRect(0, 0, 768, 332);
      const r = rng(51 + i);
      for (let a = 0; a < 768; a += 12) {
        const y = 135 + r() * 90;
        x.fillStyle = '#080c14'; x.fillRect(a, y, 12, 230);
        x.fillStyle = '#ffc878';
        for (let j = y + 4; j < 332; j += 6) if (r() > .5) x.fillRect(a + 3, j, 3, 2);
      }
    }
    if (i === 3) {
      // Boiler stacks beyond the east switchyard. Backlit steam diffuses
      // into the night sky. Both silhouettes remain visible on a dark grid.
      const r = rng(92);
      for (const [a, y] of [[239,119], [284,111]]) {
        for (let k = 0; k < 112; k++) {
          const h = k * 1.02, u = a + h*.42 + (r()-.55)*(.47*h+8), v = y-h;
          const g = x.createRadialGradient(u,v,0,u,v,6+h*.32);
          g.addColorStop(0,'rgba(194,201,210,'+(.083*(1-k/112))+')');
          g.addColorStop(1,'#c3c9d200');
          x.fillStyle = g; x.fillRect(u-44,v-44,88,88);
        }
        const g = x.createLinearGradient(a-8,0,a+8,0);
        for (const [f,col] of [[0,'#49392c'],[.25,'#887362'],[.5,'#4a3d39'],[.8,'#15171a'],[1,'#13141b']]) g.addColorStop(f,col);
        x.fillStyle = g;
        x.beginPath(); x.moveTo(a-6,y); x.lineTo(a+6,y); x.lineTo(a+10,252); x.lineTo(a-10,252); x.fill();
        x.fillStyle = '#bf462cbb'; x.fillRect(a-6,y+20,12,8);
        x.fillStyle = '#1b1716'; x.fillRect(a-8,y,16,4);
      }
    }
    for (const [a,b] of beacons[i]) {
      const g = x.createRadialGradient(a,b,0,a,b,16);
      g.addColorStop(0,'#ff2300'); g.addColorStop(.14,'#ff1515'); g.addColorStop(.3,'#ec13115c'); g.addColorStop(1,'#e5060000');
      x.fillStyle = g; x.fillRect(a-16,b-16,32,32);
      x.fillStyle = '#ffefc8'; x.fillRect(a-1.3,b-1.3,2.6,2.6);
    }
    // Hospital beacon on the west tower.
    if (feeder === 0) {
      x.shadowColor = '#ff1700'; x.shadowBlur = 11; x.fillStyle = '#ff4230';
      x.fillRect(456, 131, 6, 21); x.fillRect(449, 138, 20, 6);
    }
    const dark = canvas(768, 332), d = dark.getContext('2d');
    d.drawImage(c, 0, 0);
    const pixels = d.getImageData(0, 0, 768, 332), data = pixels.data;
    for (let j = 0; j < data.length; j += 4) {
      const level = Math.min(45, data[j + 2]) * (data[j] > data[j + 2] ? .48 : 1);
      data[j] = level * .39; data[j + 1] = level * .69; data[j + 2] = level;
    }
    d.putImageData(pixels, 0, 0);
    return { feeder, lit: c, dark };
  });
}

// The rounded leading edge takes the most wear from hands and tools.
export function rail() {
  const c = canvas(1536, 80), x = c.getContext('2d'), r = rng(518);
  const band = x.createLinearGradient(0,0,0,80);
  for (const [u,color] of [[0,'#786a52'],[.15,'#473528'],[.42,'#695645'],[.53,'#c7b69e'],[.65,'#745641'],[1,'#433527']]) {
    band.addColorStop(u,color);
  }
  x.fillStyle=band; x.fillRect(0,0,1536,80);
  for (let i=0; i<2200; i++) {
    const u = r()*1536, v = r()*80;
    x.fillStyle = r() > .42 ? '#fce7c585' : '#24191294';
    x.fillRect(u,v,r()**3*18, r()*4);
  }
  return c;
}

export function glow() { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
export function cover({ vinyl, paper }) {
  const c = canvas(720, 540), x = c.getContext('2d');
  x.drawImage(vinyl, 0, 0, 720, 540);
  x.fillStyle = '#29050088'; x.fillRect(52, 0, 8, 540);
  x.fillStyle = '#ffcfa255'; x.fillRect(60, 0, 3, 540);
  for (const y of [65, 475]) screw(x, 28, y, 9, 1.4);
  x.drawImage(paper, 158, 70, 441, 283);
  x.strokeStyle = '#291917'; x.lineWidth = 3; x.strokeRect(170, 81, 416, 261);
  for (const [i, line] of ['UNIT 3', 'OPERATING', 'MANUAL'].entries()) {
    ink(x, 378, 136 + i*74, line, 70, '#221e1b', 700);
  }
  const r = rng(89);
  for (let i = 0; i < 2600; i++) {
    const u = r()*720, v = r()*540;
    if (u > 68 && u < 700 && v > 15 && v < 512 && r() < .67) continue;
    x.fillStyle = r() < .27 ? '#3b190fb0' : '#ffe5aca6';
    x.fillRect(u,v,r()**3*6,r()*3);
  }
  return c;
}

export function tile(finish, ceiling) {
  const c = canvas(512, 512), x = c.getContext('2d'), r = rng(82);
  const n = ceiling ? 2 : 4, edge = 512 / n;
  x.fillStyle = ceiling ? '#1b2323' : '#403d34'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.save(); x.translate(i * edge, j * edge);
    x.fillStyle = ceiling ? '#ada994' : (i + j) % 2 ? '#6d6759' : '#817e6b';
    x.fillRect(0, 0, edge - 2, edge - 2);
    x.globalAlpha = .57; x.globalCompositeOperation = 'multiply';
    x.drawImage(finish, r()*150, r()*150, 440, 440, 0, 0, edge - 2, edge - 2);
    x.restore();
  }
  return c;
}
export function clockFace() {
  const c = canvas(256,256), x = c.getContext('2d');
  const dial = x.createRadialGradient(128,138,72,128,130,128);
  dial.addColorStop(0,'#f4f0e4'); dial.addColorStop(.8,'#efe5cf'); dial.addColorStop(1,'#998067');
  x.fillStyle = dial; x.fillRect(0,0,256,256);
  ink(x,128,174,'TALLOW POINT',10,'#534128');
  for (let i = 0; i < 60; i++) { const t = i / 60 * TAU; x.strokeStyle = '#1b2022'; x.lineWidth = i % 5 ? 2 : 6; x.beginPath(); x.moveTo(128 + Math.sin(t) * 118, 128 - Math.cos(t) * 118); x.lineTo(128 + Math.sin(t) * (i % 5 ? 110 : 102), 128 - Math.cos(t) * (i % 5 ? 110 : 102)); x.stroke(); if (i % 5 === 0) ink(x, 128 + Math.sin(t) * 84, 128 - Math.cos(t) * 84, String(i / 5 || 12), 32); }
  return c;
}
