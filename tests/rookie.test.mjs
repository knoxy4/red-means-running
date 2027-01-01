import assert from 'node:assert/strict';
import test from 'node:test';
import { createSim, DT, SHIFT } from '../src/sim.js';
import { instruction } from '../src/rookie.js';
import { ALL, DESK } from '../src/layout.js';

function advance(s, seconds) {
  for (let n = 0; n < Math.round(seconds/DT); n++) s.step();
}

test('Rookie has a 20 minute shift and its own fault schedule', () => {
  const trainee = createSim(1, 'rookie');
  assert.equal(SHIFT / trainee.pace, 1200);
  assert.equal(trainee.plan[0].f, 'cwFoul');
  assert.equal(instruction(trainee, false).id, 'test');
  assert.equal(instruction(trainee, true).id, null);
  for (const mode of ['practice','night']) assert.equal(SHIFT / createSim(1, mode).pace, 600);
  assert.deepEqual(createSim(35, 'night').plan, createSim(35).plan);
  assert.equal(createSim(1, 'practice').plan[0].t, 45);
});

test('a Rookie flush takes about four real seconds, even at half speed', () => {
  const s = createSim(42, 'rookie');
  advance(s, 12.2);
  const pump = instruction(s).id;
  assert.match(pump, /^cw[AB]$/);
  s.act(pump);
  const flush = 'flush' + pump.at(-1);
  assert.equal(instruction(s).id, flush);
  s.act(flush, true);
  advance(s, 1.5);
  assert.equal(instruction(s).id, flush);
  advance(s, .5);
  s.act(flush, false);
  assert.equal(instruction(s).id, pump);
  s.act(pump);
  assert.equal(instruction(s).id, null);
});

test('Rookie has extra recovery time but ignoring major faults still ends the shift', () => {
  const failedBearing = mode => {
    const s = createSim(8, mode);
    s.plan.length = 0;
    s.act('lubeM');
    while (!s.over) s.step();
    assert.equal(s.over, 'bearing');
    return s.t;
  };
  assert.ok(failedBearing('rookie') > failedBearing('night') + 8);
});

test('following the radio covers both pump failures and finishes without losing a bus', () => {
  const controls = new Set([...ALL.map(c => c.id), ...DESK.map(([id]) => id)]);
  const lost = new Set();
  for (const seed of [1, 3, 4, 12]) {
    const s = createSim(seed, 'rookie');
    let previous, nextAction;
    while (!s.over) {
      const cue = instruction(s);
      if (cue.text !== previous) {
        previous = cue.text;
        nextAction = s.t + 2;  // four real seconds to read and react
      }
      for (const id of ['flushA','flushB']) {
        if (s.c[id] && cue.id !== id) s.act(id, false);
      }
      if (cue.id && s.t >= nextAction) {
        assert.ok(controls.has(cue.id), cue.text);
        const value = cue.id.startsWith('flush') ? true : cue.target == null ? undefined : cue.target / 100;
        assert.ok(s.act(cue.id, value), cue.text);
        nextAction = s.t + 2;
      }
      s.step();
      for (const id of ['fpA','fpB']) if (s.m[id].lock) lost.add(id);
      assert.ok(s.busA && s.busB, 'Unexpected outage at ' + s.t + ' on seed ' + seed);
    }
    assert.equal(s.over, 'relief');
    assert.equal(s.log.filter(l => l.k === 'fault').length, 7);
    assert.equal(s.c.tie, false);
    assert.equal(s.m.fpC.on, false);
  }
  assert.equal(lost.size, 2);
});
