// Headless bots. Usage: node bots.mjs [nights]
import { createSim, DT, SHIFT, MOTORS, grade } from '../src/sim.js';
const N = +process.argv[2] || 300;

// Reads only what the board shows (channel selection excepted, noted below) and does ONE thing per `gap` seconds.
export function operator(gap, wise = true) {
  let next = 0, hold = null, job = [];
  return s => {
    const c = s.c, m = s.m;
    if (hold) { if (s.t > hold.t) { s.act(hold.id, false); hold = null; } else return; }
    if (s.t < next) return; next = s.t + gap;
    const lever = (id, to, step = .25) => s.act(id, c[id] + Math.max(-step, Math.min(step, to - c[id])));
    if (job.length) { const j = job.shift(); return j(s); }
    // life safety first
    if (s.oilP < .6 && !c.lubeX && !m.lubeM.on) return s.act('lubeX');
    if (!s.flame && c.fuel > 0) return s.act('fuel', 0);
    const fans = m.fanA.on + m.fanB.on, maxFuel = .6 * fans / 1.2;
    if (s.lambda < 1.08 && c.fuel > .05) { if (c.air > .97 || fans < 2) return s.act('fuel', Math.min(c.fuel, c.air * .6 * fans / 1.2)); return lever('air', 1); }
    if (s.L < -8 && s.feed < s.flow && c.throttle > .2) { s.act('throttle', c.throttle - .2); return s.act('fuel', Math.max(.1, c.fuel - .2)); }
    if (s.P > 1.1) return s.act('fuel', Math.max(.08, c.fuel - .15));
    // power
    if (!s.busA) { if (s.xfmrA) return s.act('brkA'); if (!c.dg) return s.act('dg'); if (s.dgRpm > 860) return s.act('dgBrk'); }
    if (!s.busB && !(s.tmr.lockB > 0)) return s.act('brkB');
    if (c.dgBrk && s.xfmrA) return s.act('brkA');
    if (c.dg && c.brkA && !c.dgBrk) return s.act('dg');
    if (c.lubeX && m.lubeM.on) return s.act('lubeX');
    // instrument lies: a live needle shivers, a dead one does not
    if (wise && s.f.stuck && c.lvlSel === 1 && Math.abs(s.ch1 - s.ch2) > 1.5) return s.act('lvlSel');
    if (wise && !s.f.stuck && c.lvlSel === 2) return s.act('lvlSel');
    if (wise && s.tail > 420 && !s.reliefCmd && c.block) return s.act('block');
    if (!c.block && s.tail < 230) return s.act('block');
    // motors
    const cap = c.dgBrk ? 70 : 100;
    const room = k => { const d = MOTORS[k], l = d.bus === 'A' ? s.loadA : s.loadB; return l + d.amps * d.rush <= (d.bus === 'A' ? cap : 100); };
    for (const k of ['lubeM', 'fpA', 'fpB', 'fanA', 'fanB', 'eject', 'cwA', 'cwB'])
      if (!m[k].on && m[k].lock <= 0 && s['bus' + MOTORS[k].bus] && room(k) && !(k === 'cwA' && s.foulA > .3) && !(k === 'cwB' && s.foulB > .3)) return s.act(k);
    if ((!m.fpA.on || !m.fpB.on) && !m.fpC.on && s.busA && !c.dgBrk && m.fpC.lock <= 0) {
      if (room('fpC')) return s.act('fpC');
      if (!m.fpA.on && m.cwA.on) { s.act('cwA'); job = [x => x.act('fpC')]; return; }
      if (m.fpA.on && s.busB && !c.tie) { s.act('tie'); job = [x => x.act('fpC')]; return; } }
    if (c.tie && m.fpC.on && m.fpB.lock <= 0) return s.act('fpC');
    if (c.tie && !m.fpC.on && m.fpB.on) return s.act('tie');
    if (m.fpC.on && m.fpA.on && m.fpB.on) return s.act('fpC');
    for (const p of ['A', 'B']) if (s['foul' + p] > .3 && m[p === 'A' ? 'cwB' : 'cwA'].on) {
      if (m['cw' + p].on) return s.act('cw' + p); s.act('flush' + p, true); hold = { id: 'flush' + p, t: s.t + 4 }; return; }
    // fire back up: purge, light
    if (!s.flame) { if (s.pool > .2) return lever('air', 1, 1); if (fans) { s.act('air', .5); s.act('fuel', .12); return s.act('ign'); } return; }
    // turbine back up
    if (!s.latched) { if (c.throttle > 0) return s.act('throttle', 0); return s.act('latch'); }
    if (!c.genBk) {
      if (Math.abs(c.throttle - .153) > .012) return s.act('throttle', .153);
      if (Math.abs(s.kv - 22) > 1) return s.act('excite', c.excite + (22 - s.kv) / 16);
      if (Math.abs(s.rpm - 3600) < 30 && s.genLock <= 0) { next = s.t + DT; const d = Math.abs(Math.atan2(Math.sin(s.phase), Math.cos(s.phase))); if (d < .25) { next = s.t + gap; return s.act('genBk'); } }
      return;
    }
    if (s.tb > 195 && c.cooler < 1) return lever('cooler', 1);
    if (s.tb < 155 && c.cooler > .2) return lever('cooler', c.cooler - .15);
    if (Math.abs(s.kv - 22) > 1) return s.act('excite', c.excite + (22 - s.kv) / 16);
    // chase the order
    const pumps = m.fpA.on + m.fpB.on + m.fpC.on, lim = Math.min(maxFuel, pumps * .57);
    const want = Math.min(lim, s.order / 400 / (.6 + .4 * s.vac));
    if (Math.abs(c.fuel - want) > .02) { if (want > c.fuel) { s.act('air', Math.min(1, want * 2 / Math.max(1, fans) * 1.02)); s.act('fuel', want); } else { s.act('fuel', want); s.act('air', Math.min(1, want * 2 / Math.max(1, fans) * 1.02)); } return; }
    const th = want + (s.P - 1) * 1.2; if (Math.abs(c.throttle - th) > .015) return s.act('throttle', th);
    if (Object.values(s.al).some(a => a.st === 1)) return s.act('ack');
  };
}
export function run(seed, bot, mode = 'night') { const s = createSim(seed, mode); while (!s.over) { bot && bot(s); s.step(DT); s.ev.length = 0; } return s; }

if (process.argv[1].endsWith('bots.mjs')) {
  const show = (name, mk, mode) => {
    const ends = {}, T = [], kept = []; let alarms = 0;
    for (let i = 1; i <= N; i++) { const s = run(i, mk && mk(), mode), g = grade(s); ends[s.over] = (ends[s.over] || 0) + 1; T.push(s.t); kept.push(g.kept); alarms += s.log.filter(l => l.k === 'alarm').length; }
    T.sort((a, b) => a - b); kept.sort((a, b) => a - b); const q = (a, p) => a[Math.floor(p * (a.length - 1))];
    console.log(name.padEnd(26), 'live', ((ends.relief || 0) / N * 100).toFixed(0).padStart(3) + '%', ' t10/50/90', [.1, .5, .9].map(p => q(T, p).toFixed(0)).join('/').padEnd(12), 'city50', (q(kept, .5) * 100).toFixed(0) + '%', ' alarms/night', (alarms / N).toFixed(0), JSON.stringify(ends));
  };
  show('quiet, nobody home', null, 'quiet'); show('night, nobody home', null);
  for (const g of [1, 2, 3.5, 5, 7]) show(`night, sharp, 1 act/${g}s`, () => operator(g));
  show('night, trusts gauges, 3.5s', () => operator(3.5, false));
  show('practice, 7s', () => operator(7), 'practice'); show('practice, nobody home', null, 'practice');
}
