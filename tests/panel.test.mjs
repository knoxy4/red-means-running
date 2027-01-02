import test from 'node:test';
import assert from 'node:assert/strict';
import { ALARMS, createSim, inStep } from '../src/sim.js';
import { banks, reading } from '../src/indicators.js';
import { calls } from '../src/calls.js';
import { crewCalls } from '../src/crew.js';
import { PAGES } from '../src/manual.js';

const lamp = (s, panel, name) => banks[panel].flatMap(([, , rows]) => rows).find(([title]) => title === name)[2](s);

test('every page, alarm test point, and radio transcript is present', () => {
  const s = createSim(1,'quiet');
  assert.equal(PAGES.length,18);
  assert.equal(PAGES.join('').match(/<s>/g).length,3);
  for (const id of Object.keys(ALARMS)) assert.doesNotMatch(reading(s,id),/undefined|NaN/);
  for (const bank of [calls, crewCalls]) {
    for (const [id,[, , text]] of Object.entries(bank)) assert.ok(text?.trim(),id);
  }
  assert.match(calls.fpB[2],/Start feed pump B/);
  assert.match(crewCalls.fpB[2],/Maintenance to three/);
  assert.match(crewCalls.mw260[2],/Dispatch here. Two hundred sixty megawatts/);
});

test('bus A dropout, selective ack, re-ring, and first-out reset are independent', () => {
  const s = createSim(3,'quiet');
  s.act('brkA'); s.step();
  assert.equal(s.firstOut,'E1');
  assert.equal(reading(s,'E1'),'Bus A dead · No supply');
  assert.ok(s.horn && s.hornRed && !s.busA && s.busB);
  for (const [section,name] of [['F','PUMP A'],['B','FAN A'],['T','MAIN OIL']]) assert.ok(!lamp(s,section,name));
  assert.ok(lamp(s,'F','PUMP B'));
  assert.equal(s.al.F3.st,1);
  s.act('ack','E1');
  assert.ok(s.horn && !s.hornRed);
  assert.equal(s.al.E1.st,2);
  assert.equal(s.al.F3.st,1);
  s.act('silence');
  assert.ok(!s.horn && s.al.F3.st === 1);
  for (let i=0;i<13;i++) s.step();
  assert.ok(s.hornRed && s.horn && s.al.T4.on);
  s.act('ack'); s.act('brkA'); s.step();
  assert.ok(!s.horn && !s.al.E1.st && s.busA && !s.m.fpA.on);
  assert.equal(s.firstOut,'E1');
  s.act('reset');
  assert.equal(s.firstOut,null);
  assert.ok(s.act('fpA')); s.step();
  assert.ok(lamp(s,'F','PUMP A') && s.m.fpA.rush>0);
});

test('an alarm clearing before acknowledgment keeps its indication and time', () => {
  const s = createSim(1,'quiet');
  s.act('tie'); s.step();
  s.act('tie'); s.step();
  assert.ok(s.al.E5.cleared > s.al.E5.since);
  assert.ok(!s.al.E5.on && s.al.E5.st === 1);
  s.act('ack','E5');
  assert.equal(s.al.E5.st,0);
  assert.ok(!s.horn);
});

test('the relief command and a hot tailpipe are distinct signals', () => {
  const s = createSim(1,'quiet');
  s.f.relief = 1;
  for (let n=0;n<30;n++) s.step();
  assert.ok(lamp(s,'B','HOT PIPE') && !lamp(s,'B','LIFT CMD'));
  assert.match(reading(s,'B7'),/Shut command/);
});

test('sync lamp shares the breaker phase, voltage and speed limits', () => {
  for (const values of [{},{phase:.6},{kv:24},{rpm:3550},{genLock:1}]) {
    const s = createSim(1,'quiet');
    s.act('genBk'); Object.assign(s,values);
    const ready = lamp(s,'G','IN STEP');
    assert.equal(ready,inStep(s) && !s.genLock);
    assert.equal(s.act('genBk'),ready);
  }
});

test('Maintenance releases the correct motor before the repair call', () => {
  const s = createSim(7,'quiet');
  s.plan.push({t:0,f:'fpTrip'}); s.step();
  s.act('fuel',.6); s.act('air',.6); s.act('throttle',.6);
  while (s.t<172 && !s.over && !s.calls.length) s.step();
  assert.ok(s.t >= 170 && s.calls.length === 1);
  assert.equal(s.calls[0].voice,'fpA');
  assert.ok(s.act('fpA'));
});
