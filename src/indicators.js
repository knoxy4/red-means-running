// Pilot windows are hardwired indications. They keep following the equipment
// while an operator silences or acknowledges the annunciator above them.
import { INHG, PSI, MOTORS, inStep } from './sim.js';

export const banks = {
  F: [
    [-.66, .16, [
      ['PUMP A','red',s => s.m.fpA.on], ['PUMP B','red',s => s.m.fpB.on],
      ['SPARE C','red',s => s.m.fpC.on], ['NO FEED','amber',s => s.feed < .05]
    ]],
    [.58, .16, [
      ['AUTO','white',s => s.c.feedAuto], ['HAND','amber',s => !s.c.feedAuto],
      ['CH 1','white',s => s.c.lvlSel === 1], ['CH 2','white',s => s.c.lvlSel === 2]
    ]]
  ],
  B: [
    [-.362, .296, [
      ['FAN A','red',s => s.m.fanA.on], ['FAN B','red',s => s.m.fanB.on],
      ['FLAME','white',s => s.flame], ['LOW AIR','amber',s => s.lambda < 1.02 && s.c.fuel > .05]
    ]],
    [.362, .296, [
      ['AUTO','white',s => !s.c.relief], ['LIFT CMD','red',s => s.reliefCmd],
      ['HOT PIPE','amber',s => s.tail > 350], ['BLOCKED','amber',s => !s.c.block]
    ]]
  ],
  T: [
    [-.362, .296, [
      ['MAIN OIL','red',s => s.m.lubeM.on], ['AUX OIL','red',s => s.c.lubeX && s.batt > 1],
      ['OIL OK','white',s => s.oilP >= .5], ['OIL LOW','amber',s => s.oilP < .5]
    ]],
    [.362, .296, [
      ['LATCH','red',s => s.latched], ['ON LINE','white',s => s.c.genBk],
      ['RAISE','amber',s => s.c.genBk && s.mw < s.orderTo - 5],
      ['LOWER','amber',s => s.c.genBk && s.mw > s.orderTo + 5]
    ]]
  ],
  G: [
    [-.331, .599, [
      ['CIRC A','red',s => s.m.cwA.on], ['FLUSH A','amber',s => s.c.flushA && !s.m.cwA.on],
      ['CIRC B','red',s => s.m.cwB.on], ['FLUSH B','amber',s => s.c.flushB && !s.m.cwB.on]
    ]],
    [.331, .599, [
      ['ON LINE','red',s => s.c.genBk], ['OPEN','green',s => !s.c.genBk],
      ['LOCKOUT','amber',s => s.genLock > 0],
      ['IN STEP','white',s => !s.c.genBk && s.genLock <= 0 && inStep(s)]
    ]]
  ]
};

// Test points use the instruments available at the board. In particular,
// neither the faulty drum transmitter nor the relief command is omniscient.
const percent = n => Math.round(n * 100) + '%';
const bus = (s, i) => {
  if (!s['bus' + i]) return 'Bus ' + i + ' dead · No supply';
  const source = s.c['brk' + i] ? 'Feed ' + i : i === 'A' && s.c.dgBrk ? 'Diesel' : 'Tie';
  return 'Bus ' + i + ' live · ' + source + ' · ' + Math.round(s['load' + i]) + '% load';
};
const rpm = s => Math.round(s.rpm) + ' rpm';
const oil = s => (s.oilP * 25).toFixed(1) + ' psi · ' + (s.m.lubeM.on ? 'Main running' : s.c.lubeX && s.batt > 1 ? 'On battery' : 'No oil pump');
const temp = s => Math.round(s.tb) + ' °F · ' + oil(s);
const drum = s => 'Channel ' + s.c.lvlSel + ' · ' + s.lvl.toFixed(1) + ' in · Feed ' + percent(s.feed) + ' · Steam ' + percent(s.flow);
const steam = s => Math.round(s.P * PSI) + ' psi · Tailpipe ' + Math.round(s.tail) + ' °F';
const fire = s => 'Fuel ' + percent(s.c.fuel) + ' · Air ' + percent(s.air) + ' · O₂ ' + s.o2.toFixed(1) + '%';
const vacuum = s => (s.vac * INHG).toFixed(1) + ' in Hg · A ' + percent(s.cwfA) + ' · B ' + percent(s.cwfB);
const gen = s => rpm(s) + ' · ' + s.kv.toFixed(1) + ' kV · ' + (s.c.genBk ? 'On line' : 'Breaker open');
const readings = {
  E1: s => bus(s,'A'), E2: s => bus(s,'B'), E3: s => bus(s,'A'), E4: s => bus(s,'B'),
  E5: s => 'Tie ' + (s.c.tie ? 'closed' : 'open') + ' · A ' + (s.busA ? 'live' : 'dead') + ' · B ' + (s.busB ? 'live' : 'dead'),
  E6: s => Math.round(s.dgRpm) + ' rpm · Diesel load ' + Math.round(s.loadDG) + ' / 70',
  E7: s => Math.round(s.batt) + '% charge · Charger ' + (s.busB ? 'on' : 'off'),
  E8: s => 'Transformer A ' + (s.xfmrA ? 'available' : 'out') + ' · ' + bus(s,'A'),
  F1: drum, F2: drum, F6: drum, F7: drum, F8: drum,
  B1: steam, B2: steam, B3: fire, B4: fire, B7: s => (s.reliefCmd ? 'Open command' : 'Shut command') + ' · ' + steam(s), B8: fire,
  T1: rpm, T2: s => rpm(s) + ' · ' + (s.latched ? 'Latched' : 'Tripped'),
  T3: temp, T4: oil, T5: s => s.vib.toFixed(1) + ' mils · ' + Math.round(s.tb) + ' °F', T6: temp,
  T7: s => Math.round(s.mw) + ' MW · Dispatch wants ' + s.orderTo + ' MW', T8: oil,
  G1: vacuum, G2: vacuum, G5: vacuum, G6: gen, G7: gen, G8: vacuum
};
for (const [id, d] of Object.entries(MOTORS)) {
  if (d.trip) readings[d.trip] = s => {
    const m = s.m[id];
    const state = m.lock > 0 ? 'Locked out' : m.rush > 0 ? 'Starting' : m.on ? 'Running' : 'Stopped';
    return state + ' · ' + bus(s, d.bus);
  };
}
export const reading = (s, id) => readings[id](s);
