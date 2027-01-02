import * as THREE from 'three';
import { SECTIONS } from './layout.js';
import { STEP } from './board.js';
import { instruction } from './rookie.js';

const panels = new Map(SECTIONS.flatMap((section, i) => section.controls.map(c => [c.id, i])));
const labels = ['Elec', 'Feed', 'Boiler', 'Turb', 'Grid'];

// Repeated buttons (acknowledge and test) work on all five panels. Point at
// the one nearest the current view. The outline never takes pointer input.
export function makeRadio(board, cam, view, audio) {
  const $ = id => document.getElementById(id);
  const bar = $('radio'), cue = $('cue'), find = $('find'), ring = $('target');
  const xyz = new THREE.Vector3();
  const buttons = [...$('st').children];
  let current, tested, hit, index;
  const repeat = $('repeat'), caption = $('cap');
  repeat.onclick = () => { if (current) audio.say(current.call); };
  function reset() {
    audio.stopVoice();
    bar.classList.remove('receiving');
    current = hit = index = null;
    bar.hidden = ring.hidden = true;
    for (const b of buttons) b.classList.remove('guided');
  }
  function locate(id) {
    const repeated = !panels.has(id);
    const panel = repeated ? Math.round(view.yaw / STEP) + 2 : panels.get(id);
    if (index === panel && hit?.userData.id === id) return;
    index = panel;
    hit = id ? board.hits.filter(m => m.userData.id === id)[repeated ? panel : 0] : null;
    buttons.forEach((b,i) => b.classList.toggle('guided', !!hit && i === index));
    find.hidden = !hit;
    if (hit) find.textContent = 'Find · ' + labels[index];
  }
  const offset = new THREE.Vector3();
  function anchor() {
    hit.getWorldPosition(xyz);
    if (['ack','test'].includes(hit.userData.id)) xyz.add(offset.set(-1,0,0).transformDirection(hit.matrixWorld).multiplyScalar(.108));
    return xyz;
  }
  find.onclick = () => {
    if (!hit) return;
    const p = anchor(), lean = .62;
    view.tyaw = Math.atan2(p.x,-p.z);
    view.tlean = lean;
    view.tpitch = Math.atan2(p.y - (1.613 - lean*.112), Math.hypot(p.x,p.z) - lean*1.52) + lean*.25;
  };
  function project() {
    if (!hit) { ring.hidden = true; return; }
    const p = anchor(), distance = p.distanceTo(cam.position);
    p.project(cam);
    const x = (.5 + p.x*.5)*innerWidth, y = (.5 - p.y*.5)*innerHeight;
    const size = THREE.MathUtils.clamp(.14 * innerHeight / (2*distance*Math.tan(cam.fov*Math.PI/360)), 39, 104);
    const blocked = el => {
      const rect = el.getBoundingClientRect();
      return x + size/2 > rect.left && x - size/2 < rect.right && y - size/2 < rect.bottom;
    };
    ring.hidden = p.z > 1 || p.z < -1 || x < 0 || x > innerWidth || y > innerHeight ||
      blocked(bar) || (caption.classList.contains('on') && blocked(caption));
    if (ring.hidden) return;
    ring.style.width = ring.style.height = Math.round(size) + 'px';
    ring.style.transform = 'translate(' + Math.round(x-size/2) + 'px,' + Math.round(y-size/2) + 'px)';
  }
  return {
    reset,
    begin() { reset(); tested = false; },
    lampTest() { tested = true; },
    update(s, muted, dragging) {
      // Let a lever land before moving the prompt to the next instrument.
      const next = dragging && current?.id === dragging ? current : instruction(s, tested);
      if (current?.call !== next.call) {
        // Keep the channel quiet when returning to an already steady board.
        if (next.call !== 'clear' || current?.id) audio.say(next.call);
        else audio.clearGuide();
      }
      if (bar.hidden) bar.hidden = false;
      bar.classList.toggle('receiving', audio.guiding());
      if (repeat.disabled !== muted) repeat.disabled = muted;
      current = next;
      let reading = next.target == null ? '' : '  ·  Now ' + Math.round(s.c[next.id]*100) + '%';
      if (next.id?.startsWith('flush') && s.c[next.id]) {
        const t = s.tmr['fl' + next.id.at(-1)] || 0;
        reading = '  ·  ' + Math.min(99, Math.floor(t / (3.5*s.pace)*100)) + '%';
      }
      if (next.call === 'clear') reading = '  ' + Math.round(s.mw) + ' / ' + s.orderTo + ' MW';
      const text = next.text + reading;
      if (cue.textContent !== text) cue.textContent = text;
      locate(next.id);
      project();
    }
  };
}
