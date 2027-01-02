// Glue: camera, controls, manual, sound cues, start and end sheets. The plant itself lives in sim.js.
import * as THREE from 'three';
import { createSim, DT, SHIFT, ENDS, ALARMS, MOTORS, grade, clock } from './sim.js';
import { SECTIONS, ALL } from './layout.js';
import { loadFinishes } from './art.js';
import { buildBoard, yawOf, STEP } from './board.js';
import { makeAudio } from './audio.js';
import { makeRadio } from './radio.js';
import { reading } from './indicators.js';
import { PAGES, TABS } from './manual.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NAME = Object.fromEntries(ALL.map(c => [c.id, c]));
const best = { get() { try { return +localStorage.getItem('rmr.best') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('rmr.best', v); } catch {} } };

let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('v'), antialias: true, powerPreference: 'high-performance' }); } catch { $('load').textContent = 'This browser has 3D graphics turned off, so the board cannot be drawn.'; throw new Error('no webgl'); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
const finishes = loadFinishes();
try { await Promise.race([Promise.all(['600 30px "Barlow Condensed"', '700 30px "Barlow Condensed"', '500 30px "Barlow Condensed"', '700 30px Caveat'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 3500))]); } catch {}
const B = buildBoard(renderer, touch ? 680 : 1120, await finishes), cam = new THREE.PerspectiveCamera(55, 1, .05, 20), audio = makeAudio(caption);

let sim = createSim(1, 'quiet'), hist = [], playing = false, paused = false, acc = 0, now = 0, last = 0, seed = 0, callN = 0, logN = 0, hints = [], endAt = 0;
const view = { yaw: 0, pitch: -.067, lean: 0, tyaw: 0, tpitch: -.067, tlean: 0, shake: 0 }, key = {};
const YMAX = yawOf(4) + .12;

// ---------- controls ----------
const readingPause = () => sim.mode === 'rookie' && book.on;
const stepN = () => Math.round(sim.t / DT);
function act(id, v) { if (!playing || paused || readingPause() || sim.over) return false; if (id === 'test') { if (sim.mode === 'rookie') radio.lampTest(); B.st.test = 2.2; audio.play('click'); press(id); return true; } hist.push([stepN(), id, v]); const ok = sim.act(id, v); if (!ok) { const p = B.parts[id]; if (p) p.kick = -.45; } press(id); return ok; }
const press = id => { const p = B.parts[id]; if (p && p.b) p.press = 1; };
const val = id => sim.c[id];
function use(id) {                                    // a plain click
  if (ALARMS[id]) { selectPoint(point === id ? null : id); return; }
  if (id === 'manual') return openBook(true);
  const p = B.parts[id]; if (p?.type === 'guard') { if (p.open <= 0 || p.v > -.9) { p.open = 5; audio.play('click'); return tipAt(id, 'Cover up. Press again to trip.'); } p.open = 1; act(id); return; }
  const ok = act(id); tipAt(id, ok ? null : why(id), !ok);
}
function why(id) {
  const m = MOTORS[id];
  if (m) return sim.m[id].lock > 0 ? 'Motor locked out' : 'No power on bus ' + m.bus;
  if (id === 'dgBrk') return sim.busA ? 'Bus A is already live' : 'Diesel below 850 rpm';
  if (id === 'brkA' && !sim.xfmrA) return 'Transformer A is out';
  if (id === 'latch') return sim.latched ? 'Already latched' : sim.c.throttle > .05 ? 'Close the throttle first' : 'Check vacuum and oil pressure';
  if (id === 'genBk' && sim.rpm < 3000) return 'Generator below speed';
  return 'Breaker locked out';
}
function state(id) { if (ALARMS[id]) return id + ' · Click for live readings'; const c = NAME[id]; if (!c) return { ack: 'Acknowledge', silence: 'Silence horn', reset: 'Reset first-in', test: 'Lamp test', manual: 'Operating manual' }[id] || ''; const n = c.label[0] + c.label.slice(1).toLowerCase().replace(/\b([abc])$/, x => x.toUpperCase()).replace('bus a', 'bus A').replace('bus b', 'bus B');
  if (c.type === 'lever' || c.type === 'knob') return `${n}  ${Math.round(val(id) * 100)}`; if (c.type === 'sw') return `${n}  ${(id in sim.m ? sim.m[id].on : sim.c[id]) ? (c.on === 'RUN' ? 'running' : 'closed') : (c.on === 'RUN' ? 'stopped' : 'open')}`; if (c.type === 'tog') return `${n}  ${(c.get(sim) ? c.on : c.off).toLowerCase()}`; return n; }

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let hover = null, drag = null, px = 0, py = 0, tipHold = 0; const pts = new Map();
const pickAt = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(B.hits, false)[0]; return h ? h.object.userData.id : null; };
function tipAt(id, txt, bad) { const t = $('tip'); t.textContent = txt || state(id); t.className = bad ? 'no' : ''; t.style.opacity = 1; const w = t.offsetWidth; t.style.transform = `translate(${clamp(px + 16, 6, innerWidth - w - 6)}px,${clamp(py - 40, 6, innerHeight - 40)}px)`; tipHold = txt ? now + 1.4 : 0; }
const cv = $('v');
// Leave an unobstructed view when the mouse is still. Keep touch controls,
// keyboard focus and manual navigation available at all times.
let fadeHUD;
function wakeHUD() {
  if (touch) return;
  document.body.classList.remove('immersive');
  clearTimeout(fadeHUD);
  fadeHUD = setTimeout(() => document.body.classList.add('immersive'), 3800);
}
for (const event of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(event, wakeHUD, { passive: true });
cv.addEventListener('pointerdown', e => { if (!playing || paused || readingPause()) return; cv.setPointerCapture(e.pointerId); px = e.clientX; py = e.clientY; pts.set(e.pointerId, [px, py]); if (pts.size > 1) { drag = null; return; }
  const id = e.button === 0 ? pickAt(px, py) : null, c = NAME[id]; drag = { id, x: px, y: py, sx: px, sy: py, kind: !id ? 'look' : c?.type === 'lever' || c?.type === 'knob' ? 'move' : c?.type === 'hold' ? 'hold' : 'tap', from: id && val(id) };
  if (drag.kind === 'hold') { act(id, true); B.parts[id].down = true; audio.play('click'); } });
cv.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; const o = pts.get(e.pointerId);
  if (pts.size > 1 && o) { const other = [...pts].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(o[0] - other[0], o[1] - other[1]), d1 = Math.hypot(px - other[0], py - other[1]); view.tlean = clamp(view.tlean + (d1 - d0) * .004, 0, 1); pts.set(e.pointerId, [px, py]); return; }
  if (o) pts.set(e.pointerId, [px, py]); if (!drag) return; const dx = px - drag.x, dy = py - drag.y; drag.x = px; drag.y = py;
  if (drag.kind === 'tap' && Math.hypot(px - drag.sx, py - drag.sy) > 12) drag.kind = 'look';
  if (drag.kind === 'look') { const k = cam.fov * Math.PI / 180 / innerHeight * (1 - view.lean * .35); view.tyaw = clamp(view.tyaw - dx * k * 1.15, -YMAX, YMAX); view.tpitch = clamp(view.tpitch + dy * k * 1.1, -.85, .42); view.yaw = view.tyaw; view.pitch = view.tpitch; }
  if (drag.kind === 'move') { act(drag.id, val(drag.id) + (NAME[drag.id].type === 'knob' ? dx * .6 - dy : -dy) / 230); tipAt(drag.id); } });
const up = e => { pts.delete(e.pointerId); if (!drag) return; const d = drag; drag = null; if (d.kind === 'hold') { act(d.id, false); B.parts[d.id].down = false; } if (d.kind === 'tap' && e.type === 'pointerup' && d.id) use(d.id); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); if (!playing || paused || readingPause()) return; const c = NAME[hover]; const d = clamp(e.deltaY, -120, 120); if (c && (c.type === 'lever' || c.type === 'knob')) { act(hover, val(hover) - d * .0000834); tipAt(hover); } else view.tlean = clamp(view.tlean - d * .0022, 0, 1); }, { passive: false });

const goto = i => { view.tyaw = yawOf(i); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (!playing) return; if (e.target.closest?.('button') && (k === ' ' || k === 'enter')) { if (k === ' ') e.target.blur(); else return; }
  if (readingPause() && ['m', 'tab', 'escape'].includes(k)) { e.preventDefault(); return openBook(false); }
  if (k === 'p') return pause(!paused);
  if (paused) return;
  if (k === 'm' || k === 'tab') { e.preventDefault(); return openBook(!book.on); }
  if (k === 'escape') { if (book.on) return openBook(false); return selectPoint(null); }
  if (readingPause() && !['arrowleft','arrowright'].includes(k)) return;
  if (k === ' ') { e.preventDefault(); act('ack'); return; } if (book.on && (k === 'arrowleft' || k === 'arrowright')) { e.preventDefault(); return turn(k === 'arrowleft' ? -1 : 1); }
  if ('12345'.includes(k)) return goto(+k - 1); key[k] = 1; if (k.startsWith('arrow')) e.preventDefault(); });
addEventListener('keyup', e => { key[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });

// ---------- manual ----------
const book = { on: false, p: 0 }, wide = () => innerWidth > 860;
function show(p) { const n = wide() ? 2 : 1; book.p = clamp(n === 2 ? p - p % 2 : p, 0, PAGES.length - 1); for (let i = 0; i < 2; i++) { const q = book.p + i, el = $('p' + i); el.innerHTML = PAGES[q] ? PAGES[q] + `<span class="no">${q ? 'Page ' + q : ''}</span>` : ''; el.scrollTop = 0; } [...$('tabs').children].forEach((b, i) => b.classList.toggle('on', book.p + n - 1 >= TABS[i][1] && book.p + n - 1 < (TABS[i + 1]?.[1] ?? 99))); }
const turn = d => { show(book.p + d * (wide() ? 2 : 1)); audio.play('page'); };
function openBook(v) {
  if (book.on === v || !playing) return;
  if (v && sim.mode === 'rookie') {
    releaseControls();
    radio.reset();
  }
  book.on = v;
  $('shut').textContent = readingPause() && !paused ? 'Resume shift' : 'Close';
  $('book').classList.toggle('on', v);
  document.body.classList.toggle('reading', v);
  $('man').textContent = v ? 'Close manual' : 'Manual';
  audio.play('page');
  if (v) show(book.p);
}
$('tabs').innerHTML = TABS.map(t => `<button data-p="${t[1]}">${t[0]}</button>`).join(''); $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { show(+b.dataset.p); audio.play('page'); } };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1); $('shut').onclick = () => openBook(false); $('man').onclick = () => openBook(!book.on);

// ---------- hud ----------
$('st').innerHTML = SECTIONS.map((q, i) => `<button data-i="${i}" title="${q.name}">${['Elec', 'Feed', 'Boiler', 'Turb', 'Grid'][i]}</button>`).join(''); $('st').onclick = e => { const b = e.target.closest('button'); if (b) goto(+b.dataset.i); };
let point;
function selectPoint(id) {
  point = id;
  $('point').hidden = !id;
  if (!id) return;
  $('pointTitle').textContent = id + '  ·  ' + ALARMS[id][0];
  $('single').textContent = 'Ack ' + id;
  showPoint();
}
function showPoint() {
  const a = sim.al[point];
  const state = a.on ? a.st === 2 ? 'Active · Acknowledged' : 'Active' : a.st ? 'Cleared · Awaiting ack' : 'Normal';
  const since = a.since == null ? '' : ' · In ' + clock(a.since) + (a.cleared == null ? '' : ' · Out ' + clock(a.cleared));
  $('pointStatus').textContent = (point === sim.firstOut ? 'First out · ' : '') + state + since;
  $('pointRead').textContent = reading(sim,point);
  $('single').disabled = paused || a.st !== 1;
}
$('single').onclick = () => { if (point) { act('ack',point); showPoint(); } };
$('dismiss').onclick = () => selectPoint(null);
const radio = makeRadio(B, cam, view, audio);
function releaseControls() {
  if (drag?.kind === 'hold') {
    act(drag.id, false);
    B.parts[drag.id].down = false;
  }
  drag = null;
  pts.clear();
  for (const k in key) key[k] = 0;
}
$('lean').onclick = () => { view.tlean = view.tlean > .5 ? 0 : 1; }; let mute = false; $('snd').onclick = () => { mute = !mute; audio.mute(mute); $('snd').textContent = mute ? 'Sound off' : 'Sound on'; }; $('pau').onclick = () => pause(!paused);
function pause(v) {
  if (v) {
    releaseControls();
    if (sim.mode === 'rookie') radio.reset();
  }
  paused = v;
  if (readingPause()) $('shut').textContent = v ? 'Close' : 'Resume shift';
  $('pau').textContent = v ? 'Resume' : 'Pause';
  if (v) { audio.stopVoice(); audio.hush(); caption('Shift paused', 'Press P or Resume to continue.', 1e9); }
  else { capT = 0; $('cap').classList.remove('on'); }
}
let capT = 0; function caption(who, msg, sec = 7) { const c = $('cap'); if (!who) { capT = 0; c.classList.remove('on'); return; } c.replaceChildren(Object.assign(document.createElement('b'), { textContent: who + '  ' }), msg); c.classList.add('on'); capT = now + sec; }
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !sim.over) pause(true); });

// ---------- shift ----------
const HINT = {
  strainer: 7, cooler: 6, fan: 3, 'feed pump': 2, level: 10, transformer: 1
};
const modeName = { night: 'Veteran', practice: 'Practice', rookie: 'Rookie' };
function begin(mode, sd, replay) {
  releaseControls();
  radio.begin();
  selectPoint(null);
  openBookOff();
  book.p = 0;
  document.body.classList.toggle('training', mode === 'rookie');
  $('cap').classList.remove('on'); capT = 0;
  B.st.test = 0;
  seed = sd || Math.floor(1000 + Math.random() * 9000); sim = createSim(seed, mode); hist = []; callN = logN = 0; hints = []; endAt = 0; playing = true; paused = false; $('pau').textContent = 'Pause'; acc = 0; Object.assign(view, { tyaw: 0, tpitch: -.067, tlean: 0 }); wakeHUD(); document.body.classList.remove('idle'); $('start').classList.remove('on'); $('end').classList.remove('on');
  if (replay) { for (const [n, id, v] of replay.h) { while (stepN() < n && !sim.over) sim.step(DT); hist.push([n, id, v]); sim.act(id, v); } while (stepN() < replay.n && !sim.over) sim.step(DT); sim.ev.length = 0; callN = sim.calls.length; logN = sim.log.length; pause(true); }
  else if (mode !== 'rookie') {
    audio.say('handover');
  }
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { audio.start(); begin(b.dataset.go); });
$('again').onclick = () => begin(sim.mode, seed); $('fresh').onclick = () => begin(sim.mode);
$('choose').onclick = () => {
  $('end').classList.remove('on');
  $('start').classList.add('on');
  document.body.classList.remove('training');
  sim = createSim(1, 'quiet');
};
function finish() { radio.reset(); playing = false; openBookOff(); const g = grade(sim), [t, d, ok] = ENDS[sim.over], kept = Math.round(g.kept * 100); document.body.classList.add('idle'); $('et').textContent = t; $('es').textContent = modeName[sim.mode] + ' · ' + (sim.over === 'relief' ? `You handed over at ${Math.round(sim.mw)} MW with ${sim.lit} of 6 feeders on.` : d); if (sim.mode === 'night' && kept > best.get()) best.set(kept);
  const cell = (a, b) => `<div><b>${a}</b>${b}</div>`; $('en').innerHTML = cell(kept + '%', 'city kept lit') + cell(Math.round(g.order * 100) + '%', 'on load order') + cell(clock(sim.t), ok && sim.over === 'relief' ? 'handed over' : 'ended') + cell(sim.log.filter(l => l.k === 'alarm').length, 'alarms') + (sim.mode === 'night' && best.get() ? cell(best.get() + '%', 'best veteran') : '');
  $('logs').replaceChildren(...sim.log.map(l => { const r = document.createElement('div'); r.className = l.k; const a = document.createElement('span'), b = document.createElement('span'); a.textContent = clock(l.t); b.textContent = (l.k === 'act' ? 'Board · ' : '') + l.msg; r.append(a, b); return r; })); $('end').classList.add('on'); $('logs').scrollTop = 0; $('end').scrollTop = 0; }
function openBookOff() { book.on = false; $('book').classList.remove('on'); document.body.classList.remove('reading'); $('man').textContent = 'Manual'; }

// ---------- frame ----------
function size() {
  const w = innerWidth, h = innerHeight;
  // Supersample fine marks on standard desktop displays. Limit the extra
  // work at large resolutions and leave touch devices at their native scale.
  const extra = Math.min(1.5, Math.sqrt(3200000 / (w*h)));
  const ratio = touch ? Math.min(devicePixelRatio,1.5) : Math.min(2,Math.max(devicePixelRatio,extra));
  renderer.setDrawingBufferSize(w,h,ratio);
  cam.aspect = w / h; cam.fov = w < h ? 68 : 55; cam.updateProjectionMatrix();
  if (book.on) show(book.p);
}
addEventListener('resize', size); size();
const SH = { bang: 1, trip: .5, breaker: .4, boom: 2.4, district: .15, whoof: .5 };
function pump() { for (const e of sim.ev) { audio.play(e); if (SH[e]) view.shake = Math.max(view.shake, SH[e]); if (e === 'bang') B.st.flash = 1; } sim.ev.length = 0;
  while (callN < sim.calls.length) {
    const c = sim.calls[callN++];
    audio.receive(c.voice, c.who);
  }
  while (logN < sim.log.length) {
    const l = sim.log[logN++];
    if (sim.mode !== 'practice' || l.k !== 'fault') continue;
    const h = Object.keys(HINT).find(k => l.msg.toLowerCase().includes(k));
    if (h) hints.push({ t: sim.t + 9, call: 'ep' + HINT[h] });
  }
  while (hints.length && sim.t >= hints[0].t) {
    const hint = hints.shift();
    audio.say(hint.call);
  }
}
export function frame(dt) { now += dt;
  if (playing && !paused && !readingPause() && !sim.over) { acc = Math.min(acc + dt * sim.pace, .5); while (acc >= DT) { acc -= DT; sim.step(DT); } pump(); }
  else if (!playing && !sim.over) { sim.step(dt); sim.ev.length = 0; if (sim.t > SHIFT - 5) sim = createSim(1, 'quiet'); }
  // A guarded trip or bad relight can end the shift between simulation steps.
  if (playing && sim.over && !endAt) {
    pump();
    audio.stopVoice();
    endAt = now + (sim.over === 'relief' ? 1.2 : 3.2);
  }
  if (playing && sim.over && endAt && now > endAt) { endAt = 0; finish(); }
  const k = dt * (1.5 - view.lean * .5); if (!book.on) { if (key.a || key.arrowleft) view.tyaw -= k; if (key.d || key.arrowright) view.tyaw += k; if (key.arrowup) view.tpitch += k * .6; if (key.arrowdown) view.tpitch -= k * .6; if (key.w) view.tlean += dt * 2.2; if (key.s) view.tlean -= dt * 2.2; }
  view.tyaw = clamp(view.tyaw, -YMAX, YMAX); view.tpitch = clamp(view.tpitch, -.85, .42); view.tlean = clamp(view.tlean, 0, 1); if (!playing && !sim.over) { view.tyaw = (calm ? 0 : Math.sin(now * .07) * .12) - .34; view.tlean = .15; view.tpitch = .023; }
  const m = 1 - Math.exp(-dt * 9); view.yaw += (view.tyaw - view.yaw) * m; view.pitch += (view.tpitch - view.pitch) * m; view.lean += (view.tlean - view.lean) * m; view.shake *= Math.exp(-dt * 2.6);
  const q = calm ? 0 : view.shake * .02 + Math.max(0, sim.vib - 4) * .0006, sx = (Math.random() - .5) * q, sy = (Math.random() - .5) * q, l = view.lean * 1.52;
  cam.position.set(Math.sin(view.yaw) * l + sx, 1.613 - view.lean * .112 + sy, -Math.cos(view.yaw) * l); cam.rotation.set(view.pitch - view.lean * .25 + sy, -view.yaw + sx, 0, 'YXZ');
  B.update(sim, dt, now, calm); if (paused || readingPause() || !playing) audio.hush();
  else audio.frame(sim, now, book.on);
  if (point && playing) showPoint();
  // hover label and side glow
  if (playing && !drag && !touch && !book.on) { const id = cv.matches(':hover') ? pickAt(px, py) : null; if (id !== hover) { hover = id; cv.style.cursor = id ? 'pointer' : 'grab'; tipHold = 0; } if (id && now > tipHold) tipAt(id); } if ((!hover && !drag && now > tipHold) || (touch && !drag && now > tipHold) || book.on) $('tip').style.opacity = 0;
  if (playing) { const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); const levels = [0,0,0,0,0]; let L = 0, R = 0; for (const id in B.tiles) if (sim.al[id].st === 1) { const d = yawOf(B.tiles[id].sec) - view.yaw, lv = B.tiles[id].red ? 2 : 1; const section = B.tiles[id].sec; levels[section] = Math.max(levels[section],lv); if (d < -half * .92) L = Math.max(L, lv); if (d > half * .92) R = Math.max(R, lv); } const pulse = calm ? .6 : .45 + .4 * Math.sin(now * 8); for (const [e, v] of [['eL', L], ['eR', R]]) { $(e).style.opacity = v ? pulse : 0; $(e).classList.toggle('red', v === 2); }
    const near = Math.round(view.yaw / STEP) + 2; [...$('st').children].forEach((b, i) => {
      b.classList.toggle('on', i === near);
      const alert = ['','amber','red'][levels[i]];
      if (alert !== (b.dataset.alert || '')) {
        if (alert) b.dataset.alert = alert;
        else delete b.dataset.alert;
      }
    }); }
  if (capT && now > capT || (!paused && capT > 1e8)) { $('cap').classList.remove('on'); capT = 0; }
  renderer.render(B.scene, cam);
  if (playing && sim.mode === 'rookie' && !paused && !book.on) {
    if (sim.over) radio.reset();
    else radio.update(sim, mute, drag?.kind === 'move' ? drag.id : null);
  }
}
if (touch) $('keys').innerHTML = [['Look', 'Drag the board, or tap a panel name'], ['Lean in', 'Pinch, or the Lean in button'], ['Switches', 'Tap. Tap an alarm window to see its readings.'], ['Levers, knobs', 'Drag up or down'], ['Flush', 'Press and hold'], ['Manual', 'Rookie pauses while you read']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
let auto = !new URLSearchParams(location.search).has('hold');
function loop(t) { const dt = Math.min(.1, (t - last) / 1000 || .016); last = t; if (auto) frame(dt); requestAnimationFrame(loop); }
document.body.classList.add('idle'); $('load').remove(); frame(.016); requestAnimationFrame(loop);
window.RMR = { get sim() { return sim; }, view, frame, act, use, show, openBook, begin, book, B, goto, renderer, cam, size };

// a new version reloads the page: replay the shift from its inputs instead of losing it
const hot = window.claude?.hot; hot?.snapshot?.(() => playing && !sim.over ? { mode: sim.mode, seed, n: stepN(), h: hist } : {}); hot?.ready?.(d => { if (d?.h) begin(d.mode, d.seed, d); });
