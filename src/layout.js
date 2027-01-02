// What sits where on the board. Positions are metres on each panel face:
// u = left/right from panel centre, v = up from the panel's bottom edge.
import { PSI, INHG } from './sim.js';

export const W = 2.08, UP = .95, BENCH = .57;
const G = '#5f8f5a', A = '#d9a127', R = '#b8321f';
const mot = k => s => ({ r: s.m[k].on, g: !s.m[k].on, a: s.m[k].lock > 0 || s.m[k].rush > 0 });
const brk = k => s => ({ r: s.c[k], g: !s.c[k], a: s.tmr['lock' + k.slice(-1)] > 0 });

export const SECTIONS = [
  { id: 'E', name: 'Electrical', gauges: [
    { id: 'ga', label: 'BUS A LOAD', unit: '% AMPS', u: -.62, v: .66, r: .125, min: 0, max: 150, big: 50, small: 10, bands: [[0, 85, G], [85, 105, A], [105, 150, R]], get: s => s.loadA },
    { id: 'gb', label: 'BUS B LOAD', unit: '% AMPS', u: -.22, v: .66, r: .125, min: 0, max: 150, big: 50, small: 10, bands: [[0, 85, G], [85, 105, A], [105, 150, R]], get: s => s.loadB },
    { id: 'gd', label: 'DIESEL SPEED', unit: 'RPM', u: .2, v: .66, r: .125, min: 0, max: 1200, big: 300, small: 100, bands: [[850, 950, G], [1050, 1200, R]], get: s => s.dgRpm },
    { id: 'gt', label: 'STATION BATTERY', unit: '% CHARGE', u: .62, v: .66, r: .125, min: 0, max: 100, big: 25, small: 5, bands: [[0, 35, R], [60, 100, G]], get: s => s.batt },
  ], controls: [
    { id: 'dg', type: 'sw', label: 'DIESEL', u: -.7, v: .31, off: 'STOP', on: 'RUN', lamps: s => ({ r: s.dgRpm >= 850, g: s.dgRpm < 5, a: s.dgRpm >= 5 && s.dgRpm < 850 }) },
    { id: 'dgBrk', type: 'sw', label: 'DIESEL TO BUS A', u: -.38, v: .31, off: 'OPEN', on: 'CLOSE', lamps: brk('dgBrk') },
    { id: 'brkA', type: 'sw', label: 'BUS A FEED', u: -.04, v: .31, off: 'OPEN', on: 'CLOSE', lamps: brk('brkA') },
    { id: 'tie', type: 'sw', label: 'BUS TIE', u: .3, v: .31, off: 'OPEN', on: 'CLOSE', lamps: brk('tie') },
    { id: 'brkB', type: 'sw', label: 'BUS B FEED', u: .64, v: .31, off: 'OPEN', on: 'CLOSE', lamps: brk('brkB') },
  ] },
  { id: 'F', name: 'Feedwater', gauges: [
    { id: 'gsf', label: 'STEAM FLOW', unit: '%', u: -.55, v: .66, r: .142, min: 0, max: 120, big: 20, small: 5, bands: [[55, 92, G], [105, 120, R]], get: s => s.flow * 100 },
    { id: 'gl', label: 'DRUM LEVEL', unit: 'INCHES', type: 'vert', u: .32, v: .46, r: .3, min: -15, max: 15, big: 5, small: 1, bands: [[-15, -9.5, R], [-9.5, -5, A], [-5, 5, G], [5, 9.5, A], [9.5, 15, R]], get: s => s.lvl },
    { id: 'gff', label: 'FEED FLOW', unit: '%', u: .74, v: .66, r: .142, min: 0, max: 120, big: 20, small: 5, bands: [[55, 92, G], [105, 120, R]], get: s => s.feed * 100 },
  ], controls: [
    { id: 'fpA', type: 'sw', label: 'FEED PUMP A', u: -.7, v: .31, off: 'STOP', on: 'RUN', lamps: mot('fpA') },
    { id: 'fpB', type: 'sw', label: 'FEED PUMP B', u: -.44, v: .31, off: 'STOP', on: 'RUN', lamps: mot('fpB') },
    { id: 'fpC', type: 'sw', label: 'FEED PUMP C', u: -.18, v: .31, off: 'STOP', on: 'RUN', lamps: mot('fpC') },
    { id: 'feedV', type: 'lever', label: 'FEED VALVE', u: .14, v: .3, color: '#2c6a99' },
    { id: 'feedAuto', type: 'tog', label: 'FEED CONTROL', u: .42, v: .31, off: 'HAND', on: 'AUTO', get: s => s.c.feedAuto },
    { id: 'lvlSel', type: 'tog', label: 'LEVEL CHANNEL', u: .7, v: .31, off: 'CH 2', on: 'CH 1', get: s => s.c.lvlSel === 1 },
  ] },
  { id: 'B', name: 'Boiler', gauges: [
    { id: 'gft', label: 'FURNACE', unit: 'DEG F', u: -.6, v: .68, r: .127, min: 0, max: 3500, big: 500, small: 100, bands: [[1800, 2800, G], [3000, 3500, R]], get: s => s.furnace },
    { id: 'go', label: 'FLUE OXYGEN', unit: '% O2', u: -.6, v: .27, r: .127, min: 0, max: 10, big: 2, small: .5, bands: [[0, 1.4, R], [1.4, 2.5, A], [2.5, 5, G]], get: s => Math.min(10, s.o2) },
    { id: 'gp', label: 'STEAM PRESSURE', unit: 'PSI', u: 0, v: .5, r: .258, min: 0, max: 3600, big: 400, small: 100, bands: [[2100, 2560, G], [2560, 2700, A], [2700, 3600, R]], get: s => s.P * PSI },
    { id: 'gtp', label: 'RELIEF TAILPIPE', unit: 'DEG F', u: .6, v: .68, r: .127, min: 0, max: 800, big: 200, small: 50, bands: [[120, 240, G], [350, 800, R]], get: s => s.tail },
  ], extras: [{ kind: 'sight', label: 'SIGHT GLASS', u: .6, v: .27, r: .1 }], controls: [
    { id: 'fuel', type: 'lever', label: 'FUEL VALVE', u: -.74, v: .3, color: '#b8321f' },
    { id: 'air', type: 'lever', label: 'AIR DAMPER', u: -.52, v: .3, color: '#d9a127' },
    { id: 'fanA', type: 'sw', label: 'FAN A', u: -.29, v: .31, off: 'STOP', on: 'RUN', lamps: mot('fanA') },
    { id: 'fanB', type: 'sw', label: 'FAN B', u: -.07, v: .31, off: 'STOP', on: 'RUN', lamps: mot('fanB') },
    { id: 'ign', type: 'btn', label: 'IGNITER', u: .13, v: .31, color: '#d9762b', lamps: s => ({ r: s.flame }), lampText: 'FLAME' },
    { id: 'relief', type: 'tog', label: 'RELIEF VALVE', u: .33, v: .31, off: 'AUTO', on: 'OPEN', get: s => s.c.relief, lamps: s => ({ r: s.reliefCmd, g: !s.reliefCmd }) },
    { id: 'block', type: 'tog', label: 'RELIEF BLOCK', u: .54, v: .31, off: 'SHUT', on: 'OPEN', get: s => s.c.block },
    { id: 'btrip', type: 'guard', label: 'BOILER TRIP', u: .75, v: .3 },
  ] },
  { id: 'T', name: 'Turbine', gauges: [
    { id: 'gr', label: 'TURBINE SPEED', unit: 'RPM', u: -.6, v: .68, r: .127, min: 0, max: 4500, big: 1000, small: 200, bands: [[3550, 3650, G], [3780, 4500, R]], get: s => s.rpm },
    { id: 'gop', label: 'LUBE OIL', unit: 'PSI', u: -.6, v: .27, r: .127, min: 0, max: 40, big: 10, small: 2, bands: [[0, 12.5, R], [19, 30, G]], get: s => s.oilP * 25 },
    { id: 'gm', label: 'GENERATOR OUTPUT', unit: 'MEGAWATTS', u: 0, v: .5, r: .258, min: 0, max: 450, big: 50, small: 10, bands: [], get: s => s.mw, two: s => s.order },
    { id: 'gbt', label: 'BEARING TEMP', unit: 'DEG F', u: .6, v: .68, r: .127, min: 100, max: 300, big: 50, small: 10, bands: [[155, 195, G], [200, 232, A], [232, 300, R]], get: s => s.tb },
    { id: 'gv', label: 'VIBRATION', unit: 'MILS', u: .6, v: .27, r: .127, min: 0, max: 15, big: 3, small: 1, bands: [[0, 3, G], [4.5, 9, A], [9, 15, R]], get: s => s.vib },
  ], controls: [
    { id: 'throttle', type: 'lever', label: 'THROTTLE', u: -.7, v: .3, color: '#e9e3d2' },
    { id: 'lubeM', type: 'sw', label: 'MAIN OIL PUMP', u: -.42, v: .31, off: 'STOP', on: 'RUN', lamps: mot('lubeM') },
    { id: 'lubeX', type: 'sw', label: 'AUX OIL (BATTERY)', u: -.14, v: .31, off: 'STOP', on: 'RUN', lamps: s => ({ r: s.c.lubeX && s.batt > 1, g: !s.c.lubeX }) },
    { id: 'cooler', type: 'knob', label: 'OIL COOLER', u: .15, v: .31, marks: ['SHUT', 'FULL'] },
    { id: 'latch', type: 'btn', label: 'TURBINE LATCH', u: .43, v: .31, color: '#2d3336', lamps: s => ({ r: s.latched, g: !s.latched }) },
    { id: 'ttrip', type: 'guard', label: 'TURBINE TRIP', u: .71, v: .3 },
  ] },
  { id: 'G', name: 'Condenser and generator', gauges: [
    { id: 'gvac', label: 'CONDENSER VACUUM', unit: 'IN. HG', u: -.6, v: .68, r: .127, min: 0, max: 30, big: 5, small: 1, bands: [[0, 16, R], [16, 24.8, A], [26, 30, G]], get: s => s.vac * INHG },
    { id: 'gca', label: 'CIRC A FLOW', unit: '%', u: -.74, v: .27, r: .085, min: 0, max: 100, big: 50, small: 10, bands: [[80, 100, G]], get: s => s.cwfA * 100 },
    { id: 'gcb', label: 'CIRC B FLOW', unit: '%', u: -.46, v: .27, r: .085, min: 0, max: 100, big: 50, small: 10, bands: [[80, 100, G]], get: s => s.cwfB * 100 },
    { id: 'gs', label: 'SYNCHROSCOPE', type: 'sync', u: 0, v: .5, r: .2 },
    { id: 'gk', label: 'GENERATOR VOLTS', unit: 'KILOVOLTS', u: .6, v: .68, r: .127, min: 10, max: 34, big: 4, small: 1, bands: [[20.9, 23.1, G], [27, 34, R]], get: s => s.kv },
  ], extras: [{ kind: 'city', label: 'CITY FEEDERS', u: .56, v: .29 }], controls: [
    { id: 'cwA', type: 'sw', label: 'CIRC PUMP A', u: -.72, v: .31, off: 'STOP', on: 'RUN', lamps: mot('cwA') },
    { id: 'flushA', type: 'hold', label: 'FLUSH A', u: -.51, v: .31, color: '#2c7a64' },
    { id: 'cwB', type: 'sw', label: 'CIRC PUMP B', u: -.29, v: .31, off: 'STOP', on: 'RUN', lamps: mot('cwB') },
    { id: 'flushB', type: 'hold', label: 'FLUSH B', u: -.08, v: .31, color: '#2c7a64' },
    { id: 'eject', type: 'sw', label: 'AIR EJECTOR', u: .14, v: .31, off: 'STOP', on: 'RUN', lamps: mot('eject') },
    { id: 'excite', type: 'knob', label: 'EXCITATION', u: .41, v: .31, marks: ['LOW', 'HIGH'] },
    { id: 'genBk', type: 'sw', label: 'GENERATOR BREAKER', u: .7, v: .31, off: 'OPEN', on: 'CLOSE', lamps: s => ({ r: s.c.genBk, g: !s.c.genBk, a: s.genLock > 0 }) },
  ] },
];
export const DESK = [['ack', 'ACKNOWLEDGE'], ['silence', 'SILENCE'], ['reset', 'RESET'], ['test', 'LAMP TEST']];
export const ALL = SECTIONS.flatMap(x => x.controls);
