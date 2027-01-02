// Dot reads the same live plant the player operates. Re-evaluate after every
// step so a missed instruction, early action or second fault can change the plan.
import { ALL } from './layout.js';

const names = Object.fromEntries(ALL.map(c => [c.id, c.label.toLowerCase()]));
const point = (id, text, call = id) => ({ id, text, call });
const wait = (text, call) => point(null, text, call);
function set(s, id, value, order) {
  const target = Math.round(value * 100);
  const direction = s.c[id] > value ? 'down' : 'up';
  // Excitation varies continuously. The recording names the voltage, the panel shows the knob setting.
  const call = id === 'excite' ? id : id + target;
  return { id, target, call, text: (order ? order + ' · ' : '') + 'Drag ' + names[id] + ' ' + direction + ' to ' + target + '%' };
}

export function instruction(s, tested = true) {
  const { c, m, tmr } = s;
  const near = (id, value) => Math.abs(c[id] - value) <= .019;
  const fans = Number(m.fanA.on) + Number(m.fanB.on);
  const pumps = Number(m.fpA.on) + Number(m.fpB.on) + Number(m.fpC.on);

  if (!m.lubeM.on && !c.lubeX) return point('lubeX', 'Aux oil pump → RUN');
  if (!s.flame && (s.pool > .18 || c.fuel > .17 || !fans) && c.fuel > 0)
    return set(s, 'fuel', 0);
  if (s.flame && fans < 2 && c.fuel > .51) return set(s, 'fuel', .50);
  if (s.flame && fans === 1 && c.air < .98) return set(s, 'air', 1);
  if (s.f.stuck && c.lvlSel === 1) return point('lvlSel', 'Level channel → CH 2');
  if (!c.feedAuto) return point('feedAuto', 'Feed control → AUTO');
  if (s.f.relief && c.block) return point('block', 'Relief block → SHUT');
  if (c.relief) return point('relief', 'Relief valve → AUTO');
  if (!s.f.relief && !c.block) return point('block', 'Relief block → OPEN', 'blockOpen');

  for (const side of ['A','B']) {
    if (!s['bus' + side]) {
      if (tmr['lock' + side] > 0) return wait('Bus ' + side + ' tripped. Wait for the breaker to unlock.', 'lock' + side);
      if (side === 'A' && !s.xfmrA) {
        if (!c.dg) return point('dg', 'Diesel → RUN');
        if (s.dgRpm < 850) return wait('Wait for 850 rpm.', 'spin');
        return point('dgBrk', 'Diesel to bus A → CLOSE');
      }
      return point('brk' + side, 'Bus ' + side + ' feed → CLOSE');
    }
  }
  if (s.xfmrA && !c.brkA) return point('brkA', 'Bus A feed → CLOSE');
  if (c.dg && c.brkA) return point('dg', 'Diesel → STOP', 'dgOff');
  // A and C share one feed. Keep the buses tied until C has stopped,
  // or the sustained load will trip A even with extra start-up grace.
  const share = m.fpA.on && ((!m.fpB.on && m.fpB.lock > 0) || m.fpC.on);
  if (share && !c.tie) return point('tie', 'Bus tie → CLOSE');
  if (c.tie && !share && c.brkA && c.brkB) return point('tie', 'Bus tie → OPEN', 'tieOff');
  if (!m.lubeM.on && !m.lubeM.lock) return point('lubeM', 'Main oil pump → RUN');
  if (m.lubeM.on && c.lubeX) return point('lubeX', 'Aux oil pump → STOP', 'lubeXOff');
  if (!m.eject.on) return point('eject', 'Air ejector → RUN');
  for (const side of ['A','B']) {
    const id = 'fan' + side;
    if (!m[id].on && !m[id].lock) return point(id, 'Fan ' + side + ' → RUN');
  }
  if (s.flame && !fans) return set(s, 'fuel', 0);
  if (!s.flame) {
    if (s.pool > .18) {
      if (!near('air', 1)) return set(s, 'air', 1);
      return wait('Wait for B8 to clear before relighting.', 'purge');
    }
    if (!near('air', .5)) return set(s, 'air', .5);
    if (!near('fuel', .15)) return set(s, 'fuel', .15);
    return point('ign', 'Press IGNITER');
  }

  if (!s.latched || !c.genBk) {
    if (!near('throttle', s.latched ? .15 : 0)) return set(s, 'throttle', s.latched ? .15 : 0);
    if (!near('fuel', .15)) return set(s, 'fuel', .15);
    if (!near('air', .25)) return set(s, 'air', .25);
    if (!s.latched && s.vac >= .6 && s.oilP >= .5) return point('latch', 'Press TURBINE LATCH');
    if (s.latched) {
      if (Math.abs(s.rpm - 3600) > 38 || s.genLock > 0) return wait('Wait for 3,600 rpm and the breaker lockout to clear.', 'rpm');
      if (Math.abs(s.kv - 22) > 1.25) return set(s, 'excite', .5 - s.drift / 16);
      const angle = Math.abs(Math.atan2(Math.sin(s.phase), Math.cos(s.phase)));
      if (angle < .46) return point('genBk', 'Generator breaker → CLOSE');
      return wait('Grid · Watch for twelve on the synchroscope.', 'sync');
    }
  }

  if (m.fpC.on && !m.fpA.lock && !m.fpB.lock)
    return point('fpC', 'Feed pump C → STOP', 'fpCStop');
  for (const side of ['A','B']) {
    if (c['flush' + side] && s['foul' + side] > 0 && !m['cw' + side].on)
      return point('flush' + side, 'Hold FLUSH ' + side + ' for 4 seconds');
  }
  if (s.horn || Object.values(s.al).some(a => a.st === 1))
    return point('ack', 'Acknowledge all · Space or ACKNOWLEDGE');

  // Starting the spare is safe during Rookie's extra motor-start grace period.
  for (const side of ['A','B']) {
    const id = 'fp' + side;
    if (!m[id].on && !m[id].lock) return point(id, 'Feed pump ' + side + ' → RUN');
  }
  if (pumps < 2 && !m.fpC.on) return point('fpC', 'Feed pump C → RUN');
  for (const side of ['A','B']) {
    const pump = 'cw' + side, flush = 'flush' + side, other = side === 'A' ? 'cwB' : 'cwA';
    if (s['foul' + side] > 0) {
      if (!m[other].on) return point(other, 'Circ pump ' + other.slice(-1) + ' → RUN');
      if (m[pump].on) return point(pump, 'Circ pump ' + side + ' → STOP', pump + 'Stop');
      return point(flush, 'Hold FLUSH ' + side + ' for 4 seconds');
    }
    if (!m[pump].on && !(side === 'A' && c.dgBrk)) return point(pump, 'Circ pump ' + side + ' → RUN');
  }
  if (!s.latched) return wait('Check vacuum and oil pressure.', 'recover');
  const cooler = s.f.cool ? .91 : .5;
  if (Math.abs(c.cooler - cooler) > .05) return set(s, 'cooler', cooler);
  if (Math.abs(s.kv - 22) > 1.15) return set(s, 'excite', .5 - s.drift / 16);
  if (fans < 2) {
    if (!near('throttle', .5)) return set(s, 'throttle', .5);
    return wait('Hold here until the fan unlocks.', 'reduced');
  }

  const goal = s.orderTo / 400;
  const order = s.orderTo + ' MW';
  const sequence = c.fuel > goal ? ['fuel','air','throttle'] : ['air','fuel','throttle'];
  for (const id of sequence) if (!near(id, goal)) return set(s, id, goal, order);
  if (!tested && s.t < 12) return point('test', 'Press LAMP TEST above the gauges');
  if (s.t < 12) return wait('Lamp test complete · Try the panel keys 1–5.', 'tested');
  return wait('Watch the black needle against the red load order.', 'clear');
}
