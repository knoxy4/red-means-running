// Dot reads the same live plant the player operates. Re-evaluate after every
// step so a missed instruction, early action or second fault can change the plan.
import { ALL } from './layout.js';

const names = Object.fromEntries(ALL.map(c => [c.id, c.label.toLowerCase()]));
const point = (id, text, call = id) => ({ id, text, call });
const wait = (text, call) => point(null, text, call);
function set(s, id, value, why) {
  const target = Math.round(value * 100);
  const direction = s.c[id] > value ? 'down' : 'up';
  // Excitation varies continuously. The recording names the voltage, the panel shows the knob setting.
  const call = id === 'excite' ? id : id + target;
  return { id, target, call, text: why + ' Drag ' + names[id] + ' ' + direction + ' to ' + target + '.' };
}

export function instruction(s, tested = true) {
  const { c, m, tmr } = s;
  const near = (id, value) => Math.abs(c[id] - value) <= .019;
  const fans = Number(m.fanA.on) + Number(m.fanB.on);
  const pumps = Number(m.fpA.on) + Number(m.fpB.on) + Number(m.fpC.on);

  if (!m.lubeM.on && !c.lubeX) return point('lubeX', 'Oil pressure is falling. Start the battery oil pump now.');
  if (!s.flame && (s.pool > .18 || c.fuel > .17 || !fans) && c.fuel > 0)
    return set(s, 'fuel', 0, 'Flame out. Stop the fuel.');
  if (s.flame && fans < 2 && c.fuel > .51) return set(s, 'fuel', .50, 'Lost draft. Cut the fire first.');
  if (s.flame && fans === 1 && c.air < .98) return set(s, 'air', 1, 'One fan needs all the air it can get.');
  if (s.f.stuck && c.lvlSel === 1) return point('lvlSel', 'Level gauge is frozen. Switch to channel 2.');
  if (!c.feedAuto) return point('feedAuto', 'Let the drum regulate its water. Switch feed control to AUTO.');
  if (s.f.relief && c.block) return point('block', 'Relief is stuck open. Shut the relief block.');
  if (c.relief) return point('relief', 'The relief switch is open. Return it to AUTO.');
  if (!s.f.relief && !c.block) return point('block', 'The valve is free. Open the relief block again.', 'blockOpen');

  for (const side of ['A','B']) {
    if (!s['bus' + side]) {
      if (tmr['lock' + side] > 0) return wait('Bus ' + side + ' tripped. Wait for the breaker to unlock.', 'lock' + side);
      if (side === 'A' && !s.xfmrA) {
        if (!c.dg) return point('dg', 'Transformer A failed. Start the diesel.');
        if (s.dgRpm < 850) return wait('Give the diesel time to spin up.', 'spin');
        return point('dgBrk', 'Diesel is ready. Close Diesel to Bus A.');
      }
      return point('brk' + side, 'Bus ' + side + ' is dead. Close its feed breaker.');
    }
  }
  if (s.xfmrA && !c.brkA) return point('brkA', 'Normal power is back. Close Bus A feed.');
  if (c.dg && c.brkA) return point('dg', 'The feeder is carrying the load. Stop the diesel.', 'dgOff');
  // A and C share one feed. Keep the buses tied until C has stopped,
  // or the sustained load will trip A even with extra start-up grace.
  const share = m.fpA.on && ((!m.fpB.on && m.fpB.lock > 0) || m.fpC.on);
  if (share && !c.tie) return point('tie', 'Pump B is out. Close the bus tie to share the load.');
  if (c.tie && !share && c.brkA && c.brkB) return point('tie', 'Open the bus tie. The load is balanced again.', 'tieOff');
  if (!m.lubeM.on && !m.lubeM.lock) return point('lubeM', 'Main oil is available. Start the main oil pump.');
  if (m.lubeM.on && c.lubeX) return point('lubeX', 'Main oil is back. Stop the battery pump.', 'lubeXOff');
  if (!m.eject.on) return point('eject', 'Vacuum is falling. Start the air ejector.');
  for (const side of ['A','B']) {
    const id = 'fan' + side;
    if (!m[id].on && !m[id].lock) return point(id, 'Fan ' + side + ' is ready. Switch it to RUN.');
  }
  if (s.flame && !fans) return set(s, 'fuel', 0, 'Both fans are down.');
  if (!s.flame) {
    if (s.pool > .18) {
      if (!near('air', 1)) return set(s, 'air', 1, 'Clear the furnace.');
      return wait('Let the unburned fuel clear. Leave the igniter alone.', 'purge');
    }
    if (!near('air', .5)) return set(s, 'air', .5, 'Set up for relight.');
    if (!near('fuel', .15)) return set(s, 'fuel', .15, 'Give the burners a little fuel.');
    return point('ign', 'Furnace clear. Press the igniter.');
  }

  if (!s.latched || !c.genBk) {
    if (!near('throttle', s.latched ? .15 : 0)) return set(s, 'throttle', s.latched ? .15 : 0, 'Generator offline.');
    if (!near('fuel', .15)) return set(s, 'fuel', .15, 'Reduce steam production.');
    if (!near('air', .25)) return set(s, 'air', .25, 'Balance the fire.');
    if (!s.latched && s.vac >= .6 && s.oilP >= .5) return point('latch', 'Press turbine latch to restart the shaft.');
    if (s.latched) {
      if (Math.abs(s.rpm - 3600) > 38 || s.genLock > 0) return wait('Let speed settle near 3600 before reconnecting.', 'rpm');
      if (Math.abs(s.kv - 22) > 1.25) return set(s, 'excite', .5 - s.drift / 16, 'Match the grid voltage.');
      const angle = Math.abs(Math.atan2(Math.sin(s.phase), Math.cos(s.phase)));
      if (angle < .46) return point('genBk', 'In sync. Close the generator breaker now.');
      return wait('Watch the Grid panel. Wait for the needle to reach twelve.', 'sync');
    }
  }

  if (m.fpC.on && !m.fpA.lock && !m.fpB.lock)
    return point('fpC', 'The main pumps are available. Stop the spare before restarting them.', 'fpCStop');
  for (const side of ['A','B']) {
    if (c['flush' + side] && s['foul' + side] > 0 && !m['cw' + side].on)
      return point('flush' + side, 'Hold Flush ' + side + ' until the strainer clears. About four seconds.');
  }
  if (s.horn || Object.values(s.al).some(a => a.st === 1))
    return point('ack', 'Press Acknowledge or Space to steady the flashing alarms.');

  // Starting the spare is safe during Rookie's extra motor-start grace period.
  for (const side of ['A','B']) {
    const id = 'fp' + side;
    if (!m[id].on && !m[id].lock) return point(id, 'Feed pump ' + side + ' is ready. Start it.');
  }
  if (pumps < 2 && !m.fpC.on) return point('fpC', 'We lost a feed pump. Start spare pump C.');
  for (const side of ['A','B']) {
    const pump = 'cw' + side, flush = 'flush' + side, other = side === 'A' ? 'cwB' : 'cwA';
    if (s['foul' + side] > 0) {
      if (!m[other].on) return point(other, 'Start the other circ pump before cleaning this one.');
      if (m[pump].on) return point(pump, 'Strainer ' + side + ' is clogged. Stop circ pump ' + side + '.', pump + 'Stop');
      return point(flush, 'Hold Flush ' + side + ' until the strainer clears. About four seconds.');
    }
    if (!m[pump].on && !(side === 'A' && c.dgBrk)) return point(pump, 'Start circ pump ' + side + ' to restore cooling.');
  }
  if (!s.latched) return wait('Wait for vacuum and oil pressure to recover.', 'recover');
  const cooler = s.f.cool ? .91 : .5;
  if (Math.abs(c.cooler - cooler) > .05) return set(s, 'cooler', cooler, s.f.cool ? 'Oil cooler is fouling.' : 'Steady the oil temperature.');
  if (Math.abs(s.kv - 22) > 1.15) return set(s, 'excite', .5 - s.drift / 16, 'Bring voltage back to 22.');
  if (fans < 2) {
    if (!near('throttle', .5)) return set(s, 'throttle', .5, 'Match the reduced fire.');
    return wait('Keep the load low until the fan unlocks.', 'reduced');
  }

  const goal = s.orderTo / 400;
  const order = s.orderTo + ' MW ordered.';
  const sequence = c.fuel > goal ? ['fuel','air','throttle'] : ['air','fuel','throttle'];
  for (const id of sequence) if (!near(id, goal)) return set(s, id, goal, order);
  if (!tested && s.t < 12) return point('test', 'Unit 3, Dot here. Try Lamp Test. Red means running. Green means stopped.');
  if (s.t < 12) return wait('Lamps checked. I’ll call out the next control when trouble hits.', 'tested');
  return wait('Steady at the controls. Watch the board for the next call.', 'clear');
}
