// UNIT 3 plant core. Pure and seeded: no DOM, no clock, no Math.random.
// Same seed + same inputs = same night. The 3D board only reads this and calls act().

export const SHIFT = 600;          // seconds of play for one 8-hour shift
export const DT = 0.1;             // fixed step
export const PSI = 2400, MWMAX = 400, INHG = 28.5;

export const ALARMS = {
  E1: ['BUS A DEAD', 1], E2: ['BUS B DEAD', 1], E3: ['BUS A OVERLOAD', 0], E4: ['BUS B OVERLOAD', 0],
  E5: ['BUS TIE CLOSED', 0], E6: ['DIESEL OVERLOAD', 0], E7: ['BATTERY LOW', 1], E8: ['XFMR A FAULT', 0],
  F1: ['DRUM LEVEL LOW', 0], F2: ['DRUM LEVEL HIGH', 0], F3: ['FEED PUMP A TRIP', 0], F4: ['FEED PUMP B TRIP', 0],
  F5: ['FEED PUMP C TRIP', 0], F6: ['FEED STEAM MISMATCH', 0], F7: ['DRUM LEVEL LOW LOW', 1], F8: ['DRUM LEVEL HIGH HIGH', 1],
  B1: ['STEAM PRESS HIGH', 0], B2: ['STEAM PRESS LOW', 0], B3: ['FURNACE O2 LOW', 0], B4: ['FLAME OUT', 1],
  B5: ['FAN A TRIP', 0], B6: ['FAN B TRIP', 0], B7: ['RELIEF VALVE OPEN', 0], B8: ['UNBURNED FUEL', 1],
  T1: ['TURBINE OVERSPEED', 1], T2: ['TURBINE TRIPPED', 1], T3: ['BEARING TEMP HIGH', 0], T4: ['LUBE OIL PRESS LOW', 1],
  T5: ['VIBRATION HIGH', 0], T6: ['BEARING TEMP HIGH HIGH', 1], T7: ['OFF LOAD ORDER', 0], T8: ['AUX OIL ON BATTERY', 0],
  G1: ['VACUUM LOW', 0], G2: ['VACUUM LOW LOW', 1], G3: ['CIRC PUMP A TRIP', 0], G4: ['CIRC PUMP B TRIP', 0],
  G5: ['STRAINER FOULED', 0], G6: ['GEN BREAKER OPEN', 1], G7: ['GEN VOLTAGE OFF', 0], G8: ['EJECTOR OFF', 0],
};

// amps are percent of a 100% bus rating
export const MOTORS = {
  fpA: { bus: 'A', amps: 30, rush: 2, name: 'Feed pump A', trip: 'F3' },
  fpB: { bus: 'B', amps: 30, rush: 2, name: 'Feed pump B', trip: 'F4' },
  fpC: { bus: 'A', amps: 30, rush: 2, name: 'Feed pump C', trip: 'F5' },
  fanA: { bus: 'A', amps: 20, rush: 1.6, name: 'Draft fan A', trip: 'B5' },
  fanB: { bus: 'B', amps: 20, rush: 1.6, name: 'Draft fan B', trip: 'B6' },
  cwA: { bus: 'A', amps: 25, rush: 1.6, name: 'Circ pump A', trip: 'G3' },
  cwB: { bus: 'B', amps: 25, rush: 1.6, name: 'Circ pump B', trip: 'G4' },
  lubeM: { bus: 'A', amps: 5, rush: 1.2, name: 'Main oil pump' },
  eject: { bus: 'B', amps: 5, rush: 1.2, name: 'Air ejector' },
};

export const ENDS = {
  relief: ['0600 · Day shift', 'You made it to handover.', 1],
  safe: ['Unit tripped by operator', 'You pulled the boiler trip. All six feeders went dark.', 1],
  dry: ['Boiler tubes ruptured', 'The drum ran dry with the fire still lit.', 0],
  burst: ['Steam drum ruptured', 'Steam pressure kept climbing until the drum split.', 0],
  boom: ['Furnace explosion', 'The fuel that collected in the firebox caught all at once.', 0],
  bearing: ['Turbine bearings wiped', 'The bearings overheated. The crew found metal in the oil.', 0],
  water: ['Water into the turbine', 'The drum flooded. Water hit the blades at speed.', 0],
  speed: ['Turbine came apart', 'The shaft went through 4,300 rpm.', 0],
};

export const FEEDERS = ['Hospital', 'East', 'Mill', 'Docks', 'North', 'Heights'];   // shed from the end, hospital last
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lag = (x, to, tau, dt) => x + (to - x) * (1 - Math.exp(-dt / tau));

const phaseError = s => Math.abs(Math.atan2(Math.sin(s.phase), Math.cos(s.phase))) * 57.3;
export const inStep = s => phaseError(s) < 28 && Math.abs(s.rpm - 3600) < 40 && Math.abs(s.kv - 22) < 1.6;

export function createSim(seed = 1, mode = 'night') {
  const R = rng(seed);
  const rookie = mode === 'rookie';
  const s = {
    seed, mode, pace: rookie ? .5 : 1, t: 0, over: null, log: [], ev: [], calls: [],
    c: { fuel: .75, air: .75, throttle: .75, feedV: .625, cooler: .5, excite: .5,
      feedAuto: true, lvlSel: 1, relief: false, block: true, dg: false,
      brkA: true, brkB: true, tie: false, dgBrk: false, genBk: true, lubeX: false, flushA: false, flushB: false },
    m: {}, busA: true, busB: true, loadA: 80, loadB: 80, loadDG: 0, dgRpm: 0, batt: 100, xfmrA: true,
    air: .9, lvl: 0, cwfA: 1, cwfB: 1, flame: true, Q: .75, P: 1, dP: 0, lambda: 1.2, o2: 3.5, pool: 0, furnace: 2350, tail: 180,
    reliefCmd: false, reliefReal: false, L: 0, swell: 0, ch1: 0, ch2: 0, feed: .75, flow: .75,
    latched: true, thr: .75, rpm: 3600, mw: 300, kv: 22, drift: 0, driftTo: 0, phase: 0, vib: 1.5, shock: 0, genLock: 0,
    vac: 1, foulA: 0, foulB: 0, oilP: 1, tb: 175, coolEff: 1,
    order: 300, orderTo: 300, lit: 6, cityT: 0, onOrder: 0, mwh: 0,
    f: {}, tmr: {}, al: {}, firstOut: null, horn: false, hornRed: false,
  };
  for (const k in MOTORS) s.m[k] = { on: k !== 'fpC', rush: 0, lock: 0, dead: false };
  for (const k in ALARMS) s.al[k] = { on: false, st: 0, audible: false, since: null, cleared: null };   // st: 0 dark, 1 flashing, 2 steady

  const note = (k, msg) => s.log.push({ t: s.t, k, msg });
  const call = (who, msg, voice) => {
    s.calls.push({ t: s.t, who, msg, voice });
    note('radio', who + ' · ' + msg);
  };

  // ---------- the night's trouble ----------
  const FAULTS = {
    fpTrip() { const k = R() < .5 ? 'fpA' : 'fpB'; if (!s.m[k].on) return false;
      const repair = rookie ? 50 : 170;
      trip(k, repair); note('fault', `${MOTORS[k].name} seized and tripped`);
      after(repair, () => {
        s.m[k].lock = 0;
        call('Maintenance', `${MOTORS[k].name} released for service`, k);
      }); },
    cwFoul() { const k = R() < .5 ? 'foulA' : 'foulB'; if (s[k] > .1) return false;
      s.f[k] = 1; note('fault', `Weed on circ strainer ${k.slice(-1)}`); },
    coolFoul() { if (s.coolEff < 1) return false; s.f.cool = 1; note('fault', 'Oil cooler started to foul'); },
    lvlStuck() { if (s.f.stuck) return false; s.f.stuck = { v: s.ch1, to: (R() < .5 ? -1 : 1) * 2.6 };
      note('fault', 'Drum level channel 1 froze'); after(150, () => { s.f.stuck = null; }); },
    fanTrip() { const k = R() < .5 ? 'fanA' : 'fanB'; if (!s.m[k].on) return false;
      trip(k, 14); note('fault', `${MOTORS[k].name} tripped on thermal`); },
    reliefStuck() { if (!s.c.block || s.reliefReal) return false; s.f.relief = 1; note('fault', 'Relief valve lifted and stuck open');
      after(110, () => { s.f.relief = 0; }); },
    busA() { if (!s.xfmrA) return false; s.xfmrA = false; note('fault', 'Transformer A failed');
      after(80, () => { s.xfmrA = true; call('Yard', 'Transformer A back in service', 'yard'); }); },
    oilTrip() { if (!s.m.lubeM.on) return false; trip('lubeM', 25); note('fault', 'Main oil pump tripped'); },
    reject() { if (!s.c.genBk) return false; s.c.genBk = false; s.genLock = 6; s.ev.push('bang');
      note('fault', 'Lightning on the line, generator breaker opened'); call('Dispatch', 'Line strike. Unit off the grid', 'strike'); },
  };
  const later = [];
  const after = (sec, fn) => later.push({ t: s.t + sec, fn });
  const pick = a => a.splice(Math.floor(R() * a.length), 1)[0];
  const plan = [];
  if (rookie) {
    // Teach one system at a time, starting with an easy stop / flush / restart.
    for (const [t, f] of [[12,'cwFoul'], [95,'coolFoul'], [175,'fanTrip'], [249,'lvlStuck'],
      [324,'oilTrip'], [402,'fpTrip'], [494,'reliefStuck']]) plan.push({ t, f });
  } else if (mode === 'practice') {
    ['cwFoul', 'coolFoul', 'fanTrip', 'fpTrip', 'lvlStuck', 'busA'].forEach((f, i) => plan.push({ t: 45 + i * 92, f }));
  } else if (mode === 'night') {
    const soft = ['cwFoul', 'coolFoul', 'fpTrip'], mid = ['lvlStuck', 'fanTrip', 'reliefStuck', 'cwFoul', 'oilTrip'], hard = ['busA', 'reject', 'fpTrip', 'reliefStuck', 'fanTrip', 'lvlStuck', 'busA'];
    let t = 42 + R() * 10;
    for (let i = 0; i < 11 && t < SHIFT - 45; i++) {
      plan.push({ t, f: i < 2 ? pick(soft) : i < 5 ? pick(mid) : pick(hard) });
      t += (i < 3 ? 56 : 46) + R() * 12 - i * 1.4;
    }
  }
  s.plan = plan;
  let nextOrder = rookie ? 55 : mode === 'quiet' ? 1e9 : 70 + R() * 15;

  // ---------- helpers ----------
  function trip(k, lock) { const m = s.m[k]; if (m.on) s.ev.push('clunk'); m.on = false; m.rush = 0; m.lock = lock; m.dead = true; }
  const held = (k, cond, sec, dt) => { s.tmr[k] = cond ? (s.tmr[k] || 0) + dt : 0; return s.tmr[k] > sec; };
  function end(k) { if (s.over) return; s.over = k; note('end', ENDS[k][0]); s.ev.push(ENDS[k][2] ? 'quiet' : 'boom'); }
  function tripTurbine(why) { if (!s.latched) return; s.latched = false; s.ev.push('trip'); note('auto', `Turbine tripped: ${why}`); }

  // Silencing applies only to this set of windows. A later warning can ring
  // on its own even with a silenced trip still flashing.
  function sounder() {
    s.horn = s.hornRed = false;
    for (const k in s.al) if (s.al[k].audible) {
      s.horn = true;
      if (ALARMS[k][1]) s.hornRed = true;
    }
  }

  // ---------- operator input. returns false when the board refuses ----------
  s.act = (id, v) => {
    if (s.over) return false;
    const c = s.c, say = msg => note('act', msg);
    if (id in MOTORS) {
      const m = s.m[id], d = MOTORS[id];
      if (m.on) { m.on = false; m.rush = 0; m.dead = false; s.ev.push('clunk'); say(`${d.name} stopped`); return true; }
      if (!s['bus' + d.bus] || m.lock > 0) { s.ev.push('refuse'); say(`${d.name} would not start`); return false; }
      m.on = true; m.rush = 1.5; m.dead = false; s.ev.push('start'); say(`${d.name} started`); return true;
    }
    switch (id) {
      case 'fuel': case 'air': case 'throttle': case 'cooler': case 'excite': c[id] = clamp(v, 0, 1); return true;
      case 'feedV': c.feedV = clamp(v, 0, 1); if (c.feedAuto) { c.feedAuto = false; say('Feed valve taken in hand'); } return true;
      case 'feedAuto': c.feedAuto = !c.feedAuto; say(`Feed valve in ${c.feedAuto ? 'auto' : 'hand'}`); break;
      case 'lvlSel': c.lvlSel = 3 - c.lvlSel; say(`Level channel ${c.lvlSel} selected`); break;
      case 'relief': c.relief = !c.relief; say(`Relief switch to ${c.relief ? 'open' : 'auto'}`); break;
      case 'block': c.block = !c.block; say(`Relief block valve ${c.block ? 'opened' : 'shut'}`); break;
      case 'lubeX': c.lubeX = !c.lubeX; say(`Aux oil pump ${c.lubeX ? 'started' : 'stopped'}`); break;
      case 'dg': c.dg = !c.dg; if (c.dg) { s.batt -= 6; s.ev.push('diesel'); } say(`Diesel ${c.dg ? 'started' : 'stopped'}`); break;
      case 'dgBrk': if (!c.dgBrk && (s.dgRpm < 850 || s.busA)) { s.ev.push('refuse'); say('Diesel breaker refused'); return false; }
        c.dgBrk = !c.dgBrk; say(`Diesel breaker ${c.dgBrk ? 'closed' : 'opened'}`); break;
      case 'brkA': if (!c.brkA && (!s.xfmrA || s.tmr.lockA > 0)) { s.ev.push('refuse'); say('Bus A feed refused'); return false; }
        c.brkA = !c.brkA; if (c.brkA) c.dgBrk = false; say(`Bus A feed ${c.brkA ? 'closed' : 'opened'}`); break;
      case 'brkB': if (!c.brkB && s.tmr.lockB > 0) { s.ev.push('refuse'); say('Bus B feed refused'); return false; }
        c.brkB = !c.brkB; say(`Bus B feed ${c.brkB ? 'closed' : 'opened'}`); break;
      case 'tie': c.tie = !c.tie; say(`Bus tie ${c.tie ? 'closed' : 'opened'}`); break;
      case 'flushA': case 'flushB': c[id] = !!v; return true;
      case 'ign': s.ev.push('spark');
        if (c.fuel > .06 && s.air > .1) { if (s.pool > .25 && !s.flame) { end('boom'); return true; } if (!s.flame) { s.flame = true; say('Burners relit'); } } return true;
      case 'latch': if (s.latched || s.c.throttle > .05 || s.vac < .6 || s.oilP < .5) { s.ev.push('refuse'); if (!s.latched) say('Turbine would not latch'); return false; }
        s.latched = true; say('Turbine latched'); break;
      case 'ttrip': say('Turbine tripped by hand'); tripTurbine('operator'); break;
      case 'btrip': say('Boiler tripped by hand'); s.flame = false; s.c.fuel = 0; s.latched = false; s.c.genBk = false; s.mw = 0; s.lit = 0; end('safe'); return true;
      case 'genBk': if (c.genBk) { c.genBk = false; say('Generator breaker opened'); break; }
        if (s.genLock > 0 || s.rpm < 3000) { s.ev.push('refuse'); say('Generator breaker refused'); return false; }
        { const deg = phaseError(s);
          if (inStep(s)) { c.genBk = true; s.rpm = 3600; say(`Synchronised, ${Math.round(deg)} degrees off`); }
          else { s.shock = Math.min(12, 3 + deg / 20); s.genLock = 8; s.tb += deg > 90 ? 30 : 8; s.ev.push('bang'); say(`Closed ${Math.round(deg)} degrees out of step, breaker threw itself open`); return false; } } break;
      case 'ack': case 'silence': {
        if (id === 'ack' && v != null && !Object.hasOwn(s.al, v)) return false;
        let changed = false;
        for (const [k, a] of Object.entries(s.al)) {
          if (id === 'ack' && v != null && k !== v) continue;
          if (a.audible) changed = true;
          a.audible = false;
          if (id === 'ack' && a.st === 1) { a.st = a.on ? 2 : 0; changed = true; }
        }
        sounder();
        if (changed) say(id === 'silence' ? 'Horn silenced' : v ? v + ' acknowledged' : 'Board acknowledged');
        s.ev.push('click'); return true;
      }
      case 'reset':
        if (s.firstOut) say('First out reset · ' + s.firstOut);
        s.firstOut = null; s.ev.push('click'); return true;
      default: return false;
    }
    s.ev.push(['brkA','brkB','tie','dgBrk','genBk'].includes(id) ? 'disconnect' : 'clunk'); return true;
  };

  // ---------- one step ----------
  s.step = (dt = DT) => {
    if (s.over) return;
    const c = s.c, m = s.m; s.t += dt;
    if (s.t >= SHIFT) { end('relief'); return; }
    while (plan.length && s.t >= plan[0].t) { const p = plan.shift(); if (FAULTS[p.f]() === false) { const alt = R() < .5 ? 'coolFoul' : 'cwFoul'; FAULTS[alt](); } }
    for (let i = later.length - 1; i >= 0; i--) if (s.t >= later[i].t) later.splice(i, 1)[0].fn();
    if (s.t >= nextOrder && s.t < SHIFT - 40) {
      let to; do { to = rookie ? 260 + Math.floor(R() * 5) * 20 : Math.round((235 + R() * 120) / 5) * 5; } while (Math.abs(to - s.orderTo) < 20 || Math.abs(to - s.orderTo) > 65);
      s.orderTo = to; nextOrder = rookie ? s.t + 80 : s.t + 62 + R() * 24; call('Dispatch', `New order, ${to} megawatts`, `mw${to}`);
      s.driftTo = (R() - .5) * 3; }
    s.order += clamp(s.orderTo - s.order, -4 * dt, 4 * dt);
    s.drift = lag(s.drift, s.driftTo, 20, dt);

    // electrical
    s.dgRpm = clamp(s.dgRpm + (c.dg ? 110 : -90) * dt, 0, 900); if (s.dgRpm < 800) c.dgBrk = false;
    for (const k of ['lockA', 'lockB']) s.tmr[k] = Math.max(0, (s.tmr[k] || 0) - dt);
    if (!s.xfmrA && c.brkA) { c.brkA = false; s.ev.push('breaker'); }
    let a = 0, b = 0;
    for (const k in MOTORS) { const q = m[k], d = MOTORS[k]; q.lock = Math.max(0, q.lock - dt); q.rush = Math.max(0, q.rush - dt);
      if (q.on) { const w = d.amps * (q.rush > 0 ? d.rush : 1); d.bus === 'A' ? a += w : b += w; } }
    const srcA = c.brkA, srcB = c.brkB; let la = 0, lb = 0, ld = 0;
    if (c.tie) { const tot = a + b; if (srcA && srcB) la = lb = tot / 2; else if (srcA) la = tot; else if (srcB) lb = tot; else if (c.dgBrk) ld = tot; }
    else { srcA ? la = a : c.dgBrk ? ld = a : 0; lb = srcB ? b : 0; }
    s.loadA = lag(s.loadA, la || (ld ? a : 0), .15, dt); s.loadB = lag(s.loadB, lb, .15, dt); s.loadDG = ld;
    // In Rookie a motor can finish starting before an overload opens the feed.
    const overloadDelay = rookie ? 2.5 : 1;
    if (held('olA', la > 105, overloadDelay, dt)) { c.brkA = false; s.tmr.lockA = 6; s.tmr.olA = 0; s.ev.push('breaker'); note('auto', 'Bus A feed tripped on overload'); }
    if (held('olB', lb > 105, overloadDelay, dt)) { c.brkB = false; s.tmr.lockB = 6; s.tmr.olB = 0; s.ev.push('breaker'); note('auto', 'Bus B feed tripped on overload'); }
    if (held('olD', ld > 74, overloadDelay, dt)) { c.dgBrk = false; s.tmr.olD = 0; s.ev.push('breaker'); note('auto', 'Diesel breaker tripped on overload'); }
    const wasA = s.busA, wasB = s.busB;
    s.busA = c.brkA || c.dgBrk || (c.tie && c.brkB); s.busB = c.brkB || (c.tie && (c.brkA || c.dgBrk));
    if (wasA && !s.busA) { s.ev.push('dark'); note('auto', 'Bus A dead'); } if (wasB && !s.busB) { s.ev.push('dark'); note('auto', 'Bus B dead'); }
    for (const k in MOTORS) if (m[k].on && !s['bus' + MOTORS[k].bus]) {
      m[k].on = false; m[k].rush = 0; m[k].dead = true;
      note('auto', `${MOTORS[k].name} dropped out · bus ${MOTORS[k].bus}`);
    }
    s.batt = clamp(s.batt + (s.busB ? .5 : -.15) * dt - (c.lubeX ? .55 : 0) * dt, 0, 100);

    // slow faults
    for (const k of ['foulA', 'foulB']) { if (s.f[k]) s[k] = Math.min(.95, s[k] + .03 * dt);
      const p = k === 'foulA' ? 'A' : 'B'; if (held('fl' + p, c['flush' + p] && !m['cw' + p].on && s[k] > 0, 3.5 * s.pace, dt)) { s[k] = 0; s.f[k] = 0; note('act', `Strainer ${p} flushed clean`); s.ev.push('flush'); } }
    if (s.f.cool) s.coolEff = Math.max(.55, s.coolEff - .02 * dt);

    // fire
    s.air = c.air * .6 * (m.fanA.on + m.fanB.on);
    s.lambda = c.fuel > .02 ? s.air / c.fuel : 9;
    if (s.flame && (c.fuel < .05 || held('fo', s.lambda < .5, 2, dt))) { s.flame = false; note('auto', 'Flame lost'); s.ev.push('whoof'); }
    const burned = s.flame ? Math.min(c.fuel, s.air / 1.02) : 0;
    s.pool = Math.max(0, s.pool + (c.fuel - burned) * .15 * dt - (s.lambda > 1.1 ? .02 + s.air * .06 : 0) * dt);
    const poolLimit = rookie ? 1.6 : 1;
    if (s.pool >= poolLimit) { if (s.flame) return end('boom'); s.pool = poolLimit; }
    const eff = 1 - .3 * clamp(s.lambda - 1.45, 0, .5);
    s.Q = lag(s.Q, burned * eff, 6, dt);
    s.o2 = lag(s.o2, s.lambda > 1 ? clamp((1 - 1 / s.lambda) * 21, 0, 21) : 0, 1.5, dt);
    s.furnace = lag(s.furnace, 250 + 2800 * s.Q, 3, dt);

    // steam
    const auto = s.reliefCmd ? s.P > 1.05 : s.P > 1.12; s.reliefCmd = auto || c.relief;
    const real = (s.reliefCmd || !!s.f.relief) && c.block; if (real && !s.reliefReal) s.ev.push('relief'); s.reliefReal = real;
    const rf = real ? .5 * s.P : 0;
    s.thr = lag(s.thr, s.latched ? c.throttle : 0, .5, dt); s.flow = s.thr * s.P;
    const p0 = s.P; s.P = Math.max(.02, s.P + (s.Q - s.flow - rf) * .03 * dt); s.dP = (s.P - p0) / dt;
    if (s.P > (rookie ? 1.48 : 1.35)) return end('burst');
    s.tail = lag(s.tail, real ? 620 : 180, real ? 4 : 22, dt);

    // drum
    const cap = .6 * (m.fpA.on + m.fpB.on + m.fpC.on); s.feed = lag(s.feed, Math.min(1.25, cap) * c.feedV, .8, dt);
    s.L = clamp(s.L + (s.feed - s.flow - rf * .6) * .7 * dt, -16, 16);
    s.swell = lag(s.swell, clamp(-s.dP * 220, -3, 3), 2, dt);
    const jit = Math.sin(s.t * 7.3) * .09 + Math.sin(s.t * 3.1) * .12;
    s.ch2 = s.L + s.swell + jit + .25;
    if (s.f.stuck) { s.f.stuck.v += clamp(s.f.stuck.to - s.f.stuck.v, -1.2 * dt, 1.2 * dt); s.ch1 = s.f.stuck.v; } else s.ch1 = s.L + s.swell + jit;
    s.lvl = c.lvlSel === 1 ? s.ch1 : s.ch2;
    if (c.feedAuto) { const want = cap > 0 ? s.flow / Math.min(1.25, cap) - s.lvl * .05 : 1; c.feedV = clamp(c.feedV + clamp(want - c.feedV, -.15 * dt, .15 * dt), 0, 1); }
    if (held('dry', s.L < -14 && s.Q > .08, rookie ? 12 : 4, dt)) return end('dry');
    if (held('wet', s.L > 14 && s.flow > .05, rookie ? 12 : 5, dt)) return end('water');

    // condenser
    const cw = .5 * m.cwA.on * (1 - s.foulA) + .5 * m.cwB.on * (1 - s.foulB);
    s.cwfA = m.cwA.on * (1 - s.foulA); s.cwfB = m.cwB.on * (1 - s.foulB);
    s.vac = lag(s.vac, m.eject.on ? clamp(1 - 1.1 * Math.max(0, .95 * s.flow - cw), 0, 1) : .25, m.eject.on ? 16 : 45, dt);
    if (s.vac < .55) tripTurbine('vacuum lost');

    // turbine and generator
    const pw = s.flow * (.6 + .4 * s.vac); s.genLock = Math.max(0, s.genLock - dt);
    if (c.genBk) { s.rpm = 3600 + Math.sin(s.t * 2.2) * 1.5; s.phase = 0; s.mw = lag(s.mw, MWMAX * pw, .8, dt);
      if (held('rev', !s.latched, 2, dt)) { c.genBk = false; s.ev.push('breaker'); note('auto', 'Generator breaker opened on reverse power'); } }
    else { s.mw = lag(s.mw, 0, .15, dt); const want = s.thr > .02 && s.P > .15 ? 3400 + 1333 * s.thr : 0;
      s.rpm = Math.max(0, s.rpm + clamp((want - s.rpm) * .25, -22, 130) * dt); s.phase += (s.rpm - 3600) / 60 * 2 * Math.PI * dt * .55; }
    if (s.rpm > 3960) tripTurbine('overspeed'); if (s.rpm > 4300) return end('speed');
    s.kv = (14 + 16 * c.excite) * s.rpm / 3600 + s.drift - (c.genBk ? 1.6 * (s.mw / 400 - .75) : 0);
    if (held('kv', c.genBk && Math.abs(s.kv - 22) > 2.2, 45, dt)) { c.genBk = false; s.tmr.kv = 0; s.ev.push('breaker'); note('auto', 'Generator breaker opened on voltage'); }

    // oil and bearings
    const xOn = c.lubeX && s.batt > 1; s.oilP = lag(s.oilP, m.lubeM.on ? 1 : xOn ? .8 : 0, 1.5, dt);
    if (s.oilP > .35) s.tb = lag(s.tb, 110 + 130 * (1 - c.cooler * s.coolEff) * Math.min(1, s.rpm / 3600), 24, dt);
    else s.tb += 3.6 * dt * s.rpm / 3600;
    s.shock = Math.max(0, s.shock - 1.2 * dt);
    s.vib = lag(s.vib, 1.5 + s.shock + clamp((150 - s.tb) / 6, 0, 4) * (s.rpm > 600) + (s.L > 11 ? 4 : 0) + clamp((s.tb - 225) / 8, 0, 6), .6, dt);
    if (held('vib', s.vib > 9, 8, dt)) tripTurbine('vibration');
    if (s.tb > (rookie ? 302 : 268) && s.rpm > 300) return end('bearing');

    // city
    const ratio = s.mw / Math.max(1, s.order);
    if (held('shed', ratio < s.lit / 6 - .12, rookie ? 18 : 9, dt) && s.lit > 0) { s.lit--; s.tmr.shed = 0; s.ev.push('district'); note('city', `${FEEDERS[s.lit]} lost power`); }
    if (held('back', s.lit < 6 && ratio > (s.lit + 1) / 6 - .06, 11, dt)) { s.lit++; s.tmr.back = 0; note('city', `${FEEDERS[s.lit - 1]} back on`); }
    s.cityT += s.lit / 6 * dt; s.mwh += s.mw * dt; if (Math.abs(ratio - 1) < .06) s.onOrder += dt;

    // alarm windows
    const A = { E1: !s.busA, E2: !s.busB, E3: la > 100, E4: lb > 100, E5: c.tie, E6: ld > 70, E7: s.batt < 35, E8: !s.xfmrA,
      F1: s.lvl < -5, F2: s.lvl > 5, F3: m.fpA.dead, F4: m.fpB.dead, F5: m.fpC.dead, F6: held('mm', Math.abs(s.feed - s.flow) > .11, 6, dt), F7: s.L < -9.5, F8: s.L > 9.5,
      B1: s.P > 1.07, B2: s.P < .86, B3: s.o2 < 1.4 && c.fuel > .05, B4: !s.flame, B5: m.fanA.dead, B6: m.fanB.dead, B7: s.reliefCmd, B8: s.pool > .22,
      T1: s.rpm > 3780, T2: !s.latched, T3: s.tb > 200, T4: s.oilP < .5, T5: s.vib > 4.5, T6: s.tb > 232, T7: held('oo', Math.abs(ratio - 1) > .07, 8, dt), T8: xOn && !m.lubeM.on,
      G1: s.vac < .87, G2: s.vac < .7, G3: m.cwA.dead, G4: m.cwB.dead, G5: s.foulA > .35 || s.foulB > .35, G6: !c.genBk, G7: Math.abs(s.kv - 22) > 1.15, G8: !m.eject.on };
    let fresh = false;
    for (const [k, active] of Object.entries(A)) {
      const q = s.al[k];
      if (active && !q.on) {
        q.on = q.audible = true; q.st = 1; q.since = s.t; q.cleared = null;
        s.firstOut ??= k;
        fresh = true;
        note('alarm', `${k} ${ALARMS[k][0]}`);
      } else if (!active && q.on) {
        q.on = false; q.cleared = s.t;
        if (q.st === 2) q.st = 0;
        note('return', k + ' returned to normal');
      }
    }
    if (fresh) {
      sounder();
      s.ev.push(s.hornRed ? 'alarmRed' : 'alarm');
    }
  };
  return s;
}

export function grade(s) {
  const kept = s.cityT / SHIFT, order = s.t ? s.onOrder / s.t : 0;
  return { kept, order, mwh: Math.round(s.mwh * 8 / SHIFT), mins: Math.floor(s.t / SHIFT * 480) };
}
export const clock = t => { const n = 22 * 60 + Math.floor(t / SHIFT * 480), h = Math.floor(n / 60) % 24; return `${String(h).padStart(2, '0')}${String(n % 60).padStart(2, '0')}`; };
