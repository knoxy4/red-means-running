// The room. Builds every mesh, then update(sim) moves needles, lamps, handles and windows.
import * as THREE from 'three';
import { SECTIONS, DESK, W, UP, BENCH } from './layout.js';
import * as art from './art.js';
import { ALARMS, SHIFT } from './sim.js';

const RAD = 3.0;
export const STEP = Math.PI * 2 / 9;                // five panels, 40 degrees apart, mitred where they meet
export const yawOf = i => (i - 2) * STEP;

export function buildBoard(renderer, K) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0f10');
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const std = (color, rough = .5, metal = 0, more) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };

  { // soft studio reflection for the metal
    const e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), new THREE.MeshBasicMaterial({ color: '#3d4b45', side: THREE.BackSide })));
    for (const x of [-1.6, 0, 1.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.7, .05, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7.4, 7) })); p.position.set(x, 1.9, 0); e.add(p); }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .55; }

  const M = { black: std('#17191a', .42, .1), chrome: std('#cfd4d2', .22, .95), bezel: std('#1c1f20', .3, .5), steel: std('#8aa595', .55, .1), dark: std('#33413b', .7), red: std('#b5281a', .35), needle: std('#15181a', .5), order: std('#c8301d', .5), white: std('#efe9d9', .45), rubber: std('#0e1011', .8) };
  const LAMP = {}; for (const [k, off, on] of [['r', '#4a100a', '#ff3a20'], ['g', '#0c3016', '#3dff72'], ['a', '#46300a', '#ffb52e']]) LAMP[k] = { off: std(off, .25, 0), on: new THREE.MeshBasicMaterial({ color: on, toneMapped: false }), glow: new THREE.Color(on) };
  const glowTex = tex(art.glow()), glareTex = tex(art.glare()), glareMat = new THREE.MeshBasicMaterial({ map: glareTex, transparent: true, opacity: .2, depthWrite: false });
  const geo = { dome: new THREE.SphereGeometry(.011, 14, 10), ring: new THREE.CylinderGeometry(.0145, .016, .01, 18), grip: new THREE.BoxGeometry(.017, .078, .032), esc: new THREE.CylinderGeometry(.036, .039, .012, 28), hub: new THREE.CylinderGeometry(.012, .014, .012, 18), btn: new THREE.CylinderGeometry(.021, .021, .022, 26), col: new THREE.CylinderGeometry(.029, .031, .012, 26), bat: new THREE.CylinderGeometry(.009, .0045, .05, 14), knob: new THREE.CylinderGeometry(.04, .046, .036, 12) };

  const hits = [], gauges = [], parts = {}, tiles = {}, lampSets = [], glows = [];
  const lamp = (g, x, y, col, z = .008) => { const r = mesh(geo.ring, M.chrome, x, y, z - .003); r.rotation.x = Math.PI / 2; const d = mesh(geo.dome, LAMP[col].off, x, y, z + .003, false); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: LAMP[col].glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .75, toneMapped: false })); s.scale.setScalar(.085); s.position.set(x, y, z + .022); s.visible = false; g.add(r, d, s); return { d, s, col, on: null }; };
  const setLamp = (l, on) => { if (l.on === on) return; l.on = on; l.d.material = on ? LAMP[l.col].on : LAMP[l.col].off; l.s.visible = on; };
  const hit = (g, id, w, h, d, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, d / 2); m.userData.id = id; g.add(m); hits.push(m); };

  SECTIONS.forEach((sec, i) => {
    const th = yawOf(i), root = new THREE.Group(); root.position.set(Math.sin(th) * RAD, 0, -Math.cos(th) * RAD); root.rotation.y = -th; scene.add(root);
    // carcass
    root.add(mesh(new THREE.BoxGeometry(W, .74, .5), M.steel, 0, .39, .42)); root.add(mesh(new THREE.BoxGeometry(W, .1, .44), M.rubber, 0, .05, .4)); root.add(mesh(new THREE.BoxGeometry(W + .1, 2.3, .1), M.dark, 0, 1.15, -.02));
    const lip = mesh(new THREE.CylinderGeometry(.016, .016, W, 14), M.chrome, 0, .775, .775); lip.rotation.z = Math.PI / 2; root.add(lip);

    const bg = new THREE.Group(); bg.position.set(0, .875, .51); bg.rotation.x = -(Math.PI / 2 - .36); root.add(bg);
    bg.add(mesh(new THREE.PlaneGeometry(W, BENCH), std('#fff', .5, .05, { map: tex(art.bench(sec, K, i)) }), 0, 0, 0, false));
    const ug = new THREE.Group(); ug.position.set(0, .985 + UP / 2, .17); ug.rotation.x = -.12; root.add(ug);
    ug.add(mesh(new THREE.PlaneGeometry(W, UP), std('#fff', .5, .05, { map: tex(art.upright(sec, K, i)) }), 0, 0, 0, false));

    for (const g of sec.gauges) { const y = g.v - UP / 2, r = g.r;
      if (g.type === 'vert') { const n = new THREE.Group(); const body = mesh(new THREE.BoxGeometry(.085, .007, .012), M.order), tip = mesh(new THREE.ConeGeometry(.014, .03, 3), M.order); tip.rotation.z = Math.PI / 2; tip.position.x = -.054; n.add(body, tip); n.position.set(g.u + .04, y, .014); ug.add(n);
        for (const [a, b, c, d] of [[0, r + .032, .235, .02], [0, -r - .032, .235, .02], [-.112, 0, .02, r * 2 + .08], [.112, 0, .02, r * 2 + .08]]) ug.add(mesh(new THREE.BoxGeometry(c, d, .034), M.bezel, g.u + a, y + b, .012)); gauges.push({ g, n, v: 0, y, vert: 1 }); continue; }
      const bz = mesh(new THREE.TorusGeometry(r * 1.03, r * .075 + .003, 12, 56), M.bezel, g.u, y, .008); ug.add(bz); const rim = mesh(new THREE.TorusGeometry(r * .975, .0035, 8, 56), M.chrome, g.u, y, .017, false); ug.add(rim);
      const mk = (mat, len, wd, z) => { const n = new THREE.Group(); const b = mesh(new THREE.BoxGeometry(wd, len, .004), mat, 0, len / 2 - r * .16, 0); n.add(b); n.position.set(g.u, y, z); ug.add(n); return n; };
      const n2 = g.two ? mk(M.order, r * 1.0, r * .04, .011) : null, n = mk(M.needle, r * .98, g.type === 'sync' ? r * .06 : r * .045, .017); const hb = mesh(geo.hub, M.needle, g.u, y, .02); hb.rotation.x = Math.PI / 2; hb.scale.setScalar(r / .125); ug.add(hb);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), glareMat); gl.position.set(g.u, y, .027); ug.add(gl);
      gauges.push({ g, n, n2, v: g.type === 'sync' ? 0 : 0, y }); }

    for (const e of sec.extras || []) { const y = e.v - UP / 2;
      if (e.kind === 'sight') { const c = document.createElement('canvas'); c.width = c.height = 96; const t = tex(c); const d = new THREE.Mesh(new THREE.CircleGeometry(e.r, 40), new THREE.MeshBasicMaterial({ map: t })); d.position.set(e.u, y, .003); ug.add(d, mesh(new THREE.TorusGeometry(e.r * 1.05, .014, 12, 44), M.chrome, e.u, y, .01)); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, b = mesh(new THREE.CylinderGeometry(.007, .007, .014, 6), M.bezel, e.u + Math.cos(a) * e.r * 1.24, y + Math.sin(a) * e.r * 1.24, .006); b.rotation.x = Math.PI / 2; ug.add(b); } parts.sight = { x: c.getContext('2d'), t }; }
      else parts.feeders = [0, 1, 2, 3, 4, 5].map(k => lamp(ug, e.u - .24 + (k % 3) * .24, y + .036 - Math.floor(k / 3) * .11, 'r')); }

    DESK.forEach(([id], k) => { const x = [-.62, -.2, .2, .56][k] - .005, y = .905 - UP / 2, col = mesh(geo.col, M.bezel, x, y, .004), b = mesh(geo.btn, [M.white, M.black, M.black, M.black][k], x, y, .014); col.rotation.x = b.rotation.x = Math.PI / 2; col.scale.set(.7, 1, .7); b.scale.set(.75, 1, .75); ug.add(col, b); hit(ug, id, .3, .08, .05, x + .11, y); (parts[id] ||= { type: 'btn', b: [], z: .014, press: 0 }).b.push(b); });

    for (const c of sec.controls) { const x = c.u, y = c.v - BENCH / 2, p = parts[c.id] = { type: c.type, press: 0, c };
      if (c.type === 'sw') { const e = mesh(geo.esc, M.bezel, x, y - .012, .006); e.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.position.set(x, y - .012, .028); const gr = mesh(geo.grip, M.black, 0, 0, 0), ln = mesh(new THREE.BoxGeometry(.004, .03, .002), M.white, 0, .02, .017, false); g.add(gr, ln); bg.add(e, g); p.h = g; p.rot = null; p.v = 0;
        p.l = { g: lamp(bg, x - .034, y + .066, 'g'), a: lamp(bg, x, y + .066, 'a'), r: lamp(bg, x + .034, y + .066, 'r') }; hit(bg, c.id, .17, .2, .08, x, y + .005); }
      if (c.type === 'lever') { const pv = new THREE.Group(); pv.position.set(x, y, -.1); const arm = mesh(new THREE.BoxGeometry(.014, .19, .012), M.chrome, 0, .095, 0), kn = mesh(new THREE.CapsuleGeometry(.021, .052, 6, 16), std(c.color, .3, .05), 0, .205, 0); kn.rotation.z = Math.PI / 2; const grp = new THREE.Group(); grp.rotation.x = Math.PI / 2; grp.add(arm, kn); pv.add(grp); bg.add(pv); p.h = pv; p.v = 0; hit(bg, c.id, .14, .34, .16, x, y); }
      if (c.type === 'knob') { const g = new THREE.Group(); g.position.set(x, y, .02); const k = mesh(geo.knob, M.black); k.rotation.x = Math.PI / 2; const l = mesh(new THREE.BoxGeometry(.006, .032, .003), M.white, 0, .02, .019, false); const cap = mesh(new THREE.CylinderGeometry(.026, .028, .006, 24), M.chrome, 0, 0, .02); cap.rotation.x = Math.PI / 2; cap.scale.setScalar(.6); g.add(k, l, cap); bg.add(g); p.h = g; p.v = 0; hit(bg, c.id, .17, .17, .08, x, y); }
      if (c.type === 'tog') { const e = mesh(new THREE.CylinderGeometry(.018, .02, .012, 6), M.chrome, x, y, .006); e.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.position.set(x, y, .01); const b = mesh(geo.bat, M.chrome, 0, 0, .025); b.rotation.x = Math.PI / 2; g.add(b); bg.add(e, g); p.h = g; p.v = 0; if (c.lamps) p.l = { g: lamp(bg, x - .022, y + .098, 'g'), r: lamp(bg, x + .022, y + .098, 'r') }; hit(bg, c.id, .13, .19, .08, x, y); }
      if (c.type === 'btn' || c.type === 'hold') { const e = mesh(geo.col, M.bezel, x, y, .006), b = mesh(geo.btn, std(c.color, .35), x, y, .017); e.rotation.x = b.rotation.x = Math.PI / 2; bg.add(e, b); p.b = [b]; p.z = .017; if (c.lamps) p.l = c.id === 'latch' ? { g: lamp(bg, x - .022, y + .08, 'g'), r: lamp(bg, x + .022, y + .08, 'r') } : { r: lamp(bg, x, y + .08, 'r') }; hit(bg, c.id, .13, .17, .07, x, y); }
      if (c.type === 'guard') { const e = mesh(new THREE.CylinderGeometry(.04, .043, .012, 28), M.bezel, x, y, .006), b = mesh(new THREE.CylinderGeometry(.034, .024, .024, 28), M.red, x, y, .024); e.rotation.x = b.rotation.x = Math.PI / 2; const cov = new THREE.Group(); cov.position.set(x, y + .055, .008); const lid = new THREE.Mesh(new THREE.BoxGeometry(.105, .11, .058), new THREE.MeshPhysicalMaterial({ color: '#ff5a3c', transparent: true, opacity: .36, roughness: .1, side: THREE.DoubleSide, depthWrite: false })); lid.position.set(0, -.055, .029); cov.add(lid); const hg = mesh(new THREE.CylinderGeometry(.005, .005, .11, 8), M.chrome); hg.rotation.z = Math.PI / 2; cov.add(hg); bg.add(e, b, cov); p.b = [b]; p.z = .024; p.cov = cov; p.open = 0; p.v = 0; hit(bg, c.id, .15, .16, .1, x, y); } }

    // annunciator
    const ag = new THREE.Group(); ag.position.set(0, 2.1, .16); ag.rotation.x = .1; root.add(ag); ag.add(mesh(new THREE.BoxGeometry(W, .36, .12), M.black, 0, 0, -.06));
    for (let n = 0; n < 8; n++) { const id = sec.id + (n + 1), mt = new THREE.MeshBasicMaterial({ map: tex(art.windowTile(id)), color: '#4c4a3e', toneMapped: false }), t = new THREE.Mesh(new THREE.BoxGeometry(.198, .152, .012), mt); t.position.set(0, .083 - Math.floor(n / 4) * .166, .008);
      t.position.x = -.78 + (n % 4) * .52; t.scale.x = 2.5; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .35, color: ALARMS[id][1] ? '#ff3a20' : '#ffc25a' })); s.scale.set(.85, .36, 1); s.position.copy(t.position); s.position.z = .05; s.visible = false; ag.add(t, s); tiles[id] = { mt, s, red: ALARMS[id][1], sec: i }; }
  });

  // ---------- room ----------
  const wall = (r, h, y, mat, a = 4.1) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, Math.PI - a / 2, a), mat); m.position.y = y; return m; };
  const plaster = std('#7f9184', .9, 0, { side: THREE.BackSide }); scene.add(wall(3.72, 2.5, 1.25, plaster, 6.28)); const upperW = std('#cfcab5', .9, 0, { side: THREE.BackSide }); scene.add(wall(3.72, .3, 3.42, upperW, 6.28));
  { const back = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, .85, 48, 1, true, 3.2 / 2, 6.283 - 3.2), upperW); back.rotation.y = Math.PI; back.position.y = 2.88; scene.add(back); }
  const sky = art.skyline(), span = 3.2, city = [], cyl = (r, a0, a, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .82, 40, 1, true, Math.PI - a0 - a, a), mat); m.position.y = 2.87; return m; };
  const flip = t => { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; return t; };
  const skyMat = new THREE.MeshBasicMaterial({ map: flip(tex(sky.base)), side: THREE.BackSide }); scene.add(cyl(3.72, -span / 2, span, skyMat));
  sky.D.forEach((d, k) => { const mt = new THREE.MeshBasicMaterial({ map: flip(tex(d.canvas)), transparent: true, side: THREE.BackSide, depthWrite: false }); scene.add(cyl(3.7, -span / 2 + k * span / 6, span / 6, mt)); city[d.feeder] = { mt, v: 1 }; });
  for (let k = 0; k <= 10; k++) { const a = -span / 2 + k * span / 10, m = mesh(new THREE.BoxGeometry(.045, .84, .06), M.dark, Math.sin(a) * 3.66, 2.87, -Math.cos(a) * 3.66); m.rotation.y = -a; scene.add(m); }
  const ft = tex(art.floorTile()); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(5, 5); const fl = mesh(new THREE.CircleGeometry(3.8, 48), std('#fff', .45, 0, { map: ft }), 0, 0, 0, false); fl.rotation.x = -Math.PI / 2; scene.add(fl);
  const cl = mesh(new THREE.CircleGeometry(3.8, 48), std('#b9b7a6', .95), 0, 3.56, 0, false); cl.rotation.x = Math.PI / 2; scene.add(cl);
  const tubes = new THREE.MeshBasicMaterial({ color: '#f3f7ea' }); for (const [x, z, r] of [[-1.35, -1.5, .5], [0, -1.85, 0], [1.35, -1.5, -.5], [0, -.3, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, .04, .24), tubes); m.position.set(x, 3.53, z); m.rotation.y = r; scene.add(m); const f = mesh(new THREE.BoxGeometry(1.28, .05, .32), M.white, x, 3.545, z, false); f.rotation.y = r; scene.add(f); }
  // clock on the centre mullion
  const ck = new THREE.Group(); ck.position.set(0, 2.5, -2.76); ck.rotation.x = .12; const face = new THREE.Mesh(new THREE.CircleGeometry(.155, 40), std('#fff', .6, 0, { map: tex(art.clockFace()) })); const cr = mesh(new THREE.TorusGeometry(.16, .014, 10, 44), M.bezel); const hh = new THREE.Group(), mh = new THREE.Group(); hh.add(mesh(new THREE.BoxGeometry(.012, .09, .004), M.needle, 0, .035, .008)); mh.add(mesh(new THREE.BoxGeometry(.008, .135, .004), M.needle, 0, .055, .013)); ck.add(face, cr, hh, mh); scene.add(ck);
  // lectern: binder, phone, mug
  const lec = new THREE.Group(); lec.position.set(0, .8, -1.32); lec.rotation.x = .3; scene.add(lec); lec.add(mesh(new THREE.BoxGeometry(.74, .025, .36), std('#6a4a30', .5)));
  { const post = mesh(new THREE.CylinderGeometry(.03, .04, .8, 16), M.dark, 0, .4, -1.32); scene.add(post, mesh(new THREE.CylinderGeometry(.2, .22, .03, 24), M.dark, 0, .015, -1.32));
    lec.add(mesh(new THREE.BoxGeometry(.36, .045, .27), std('#8e2b20', .55), -.12, .035, .01), mesh(new THREE.BoxGeometry(.33, .035, .275), std('#e9e2cd', .9), -.115, .035, .013)); const l = document.createElement('canvas'); l.width = 360; l.height = 270; const lx = l.getContext('2d'); lx.fillStyle = '#8e2b20'; lx.fillRect(0, 0, 360, 270); lx.fillStyle = '#efe8d4'; lx.fillRect(50, 55, 260, 120); lx.fillStyle = '#1b2022'; lx.textAlign = 'center'; lx.font = `700 44px ${art.F}`; lx.fillText('UNIT 3', 180, 108); lx.font = `600 27px ${art.F}`; lx.fillText('OPERATING MANUAL', 180, 148);
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(.36, .27), std('#fff', .55, 0, { map: tex(l) })); cv.rotation.x = -Math.PI / 2; cv.position.set(-.12, .0585, .01); cv.receiveShadow = true; lec.add(cv);
    const h = new THREE.Mesh(new THREE.BoxGeometry(.4, .1, .3), new THREE.MeshBasicMaterial({ visible: false })); h.position.set(-.12, .05, 0); h.userData.id = 'manual'; lec.add(h); hits.push(h);
    const mug = mesh(new THREE.CylinderGeometry(.036, .033, .08, 24), M.white, .24, .053, .02), cof = mesh(new THREE.CircleGeometry(.031, 24), std('#22140b', .2), .24, .0935, .02, false); cof.rotation.x = -Math.PI / 2; const hd = mesh(new THREE.TorusGeometry(.022, .006, 8, 18), M.white, .28, .053, .02); lec.add(mug, cof, hd); }

  // ---------- light ----------
  const hemi = new THREE.HemisphereLight('#eaf2e4', '#5a5244', .5), key = new THREE.PointLight('#f4f7e8', 7.5, 0, 1.6), fillL = new THREE.PointLight('#dfead9', 1.6, 0, 1.7), emer = new THREE.PointLight('#ff9a3c', 0, 0, 1.6), bolt = new THREE.PointLight('#cfe0ff', 0, 0, 1.2);
  key.position.set(0, 3.25, -.75); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.002; key.shadow.radius = 5; key.shadow.camera.near = .2; key.shadow.camera.far = 6; fillL.position.set(0, 1.9, .6); emer.position.set(.9, 3.0, .3); bolt.position.set(0, 3, -3.3); scene.add(hemi, key, fillL, emer, bolt);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;

  // ---------- per frame ----------
  const st = { light: 1, flash: 0, test: 0, warm: 0 }; const off = { red: new THREE.Color('#5a4a42'), amb: new THREE.Color('#57533f') }, onc = { red: new THREE.Color('#ff5a3a'), amb: new THREE.Color('#ffe2a0') };
  const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  function update(s, dt, now) {
    const c = s.c; st.test = Math.max(0, st.test - dt);
    for (const q of gauges) { const g = q.g;
      if (g.type === 'sync') { const live = !c.genBk && s.rpm > 2400, to = live ? s.phase : 0; q.v = live ? to : ease(q.v % 6.2832, 0, 4, dt); q.n.rotation.z = -q.v; continue; }
      const lo = g.min, hi = g.max, to = Math.max(lo, Math.min(hi, g.get(s))); q.v = ease(q.v, to, 7, dt); const frozen = g.id === 'gl' && s.f.stuck && c.lvlSel === 1;
      const jit = frozen ? 0 : (Math.sin(now * 23 + g.u * 9) * .5 + Math.sin(now * 37 + g.v * 7) * .5) * (hi - lo) * .0016;
      if (q.vert) { const y = q.y + ((q.v + jit - lo) / (hi - lo) - .5) * g.r * 2; q.n.position.y = y; } else { q.n.rotation.z = -art.angle(g, q.v + jit); if (q.n2) q.n2.rotation.z = -art.angle(g, g.two(s)); } }
    let moved = false;
    for (const id in parts) { const p = parts[id]; if (!p.type) continue; const k = p.c;
      if (p.l) { const l = k.lamps(s); for (const z in p.l) setLamp(p.l[z], st.test > 0 || !!l[z]); }
      if (p.type === 'sw') { const on = k.id in s.m ? s.m[k.id].on : c[k.id]; const to = (on ? -.7 : .7) + (p.kick || 0); p.kick = ease(p.kick || 0, 0, 12, dt); if (Math.abs(p.v - to) > .004) { p.v = ease(p.v, to, 18, dt); p.h.rotation.z = p.v; moved = true; } }
      if (p.type === 'lever') { const to = c[k.id]; if (Math.abs(p.v - to) > .0004 || p.first !== 1) { p.first = 1; p.v = ease(p.v, to, 22, dt); p.h.rotation.x = .56 - p.v * 1.12; if (Math.abs(p.v - (p.sh ?? 9)) > .02) { p.sh = p.v; moved = true; } } }
      if (p.type === 'knob') { const to = c[k.id]; if (Math.abs(p.v - to) > .0004 || p.first !== 1) { p.first = 1; p.v = ease(p.v, to, 22, dt); p.h.rotation.z = -(-art.SWEEP + p.v * 2 * art.SWEEP); } }
      if (p.type === 'tog') { const to = k.get(s) ? -.42 : .42; p.v = ease(p.v, to, 24, dt); p.h.rotation.x = p.v; }
      if (p.b) { p.press = Math.max(0, p.press - dt * 5); const z = p.z - Math.min(1, p.down ? 1 : p.press) * .01; for (const b of p.b) b.position.z = z; }
      if (p.cov) { p.open = Math.max(0, p.open - dt); p.v = ease(p.v, p.open > 0 ? -1.9 : 0, 14, dt); p.cov.rotation.x = p.v; } }
    if (moved) st.dirty = 1; if (st.dirty && now - (st.shAt || 0) > .1) { st.dirty = 0; st.shAt = now; renderer.shadowMap.needsUpdate = true; }
    if (parts.feeders) parts.feeders.forEach((l, k) => setLamp(l, st.test > 0 || k < s.lit));
    const fast = Math.sin(now * 19) > 0, slow = Math.sin(now * 8) > 0;
    for (const id in tiles) { const q = tiles[id], a = s.al[id], first = s.firstOut === id; const on = st.test > 0 || (a.st === 1 ? (first ? fast : slow) : a.st === 2 ? (first ? slow || a.on : true) : false); if (q.on !== on) { q.on = on; q.s.visible = on; } q.mt.color.copy(q.red ? (on ? onc.red : off.red) : (on ? onc.amb : off.amb)); if (!on) q.mt.color.multiplyScalar(.16 + .84 * st.light); }
    for (let k = 0; k < 6; k++) { const q = city[k], to = k < s.lit ? 1 : 0; q.v = ease(q.v, to, to ? 1.5 : 7, dt); q.mt.opacity = q.v * (q.v > .05 && q.v < .9 && Math.random() < .35 ? .25 : 1); }
    if (parts.sight) { const x = parts.sight.x, f = s.flame ? s.Q / .8 : 0, smoke = s.flame ? Math.max(0, Math.min(1, (1.12 - s.lambda) * 3)) : 0; x.fillStyle = '#0c0706'; x.fillRect(0, 0, 96, 96); if (f > .02) { const g = x.createRadialGradient(48, 62, 4, 48, 50, 52); const p = .82 + Math.sin(now * 31) * .06 + Math.random() * .12; g.addColorStop(0, `rgba(255,${240 - smoke * 120},${190 - smoke * 150},${p * Math.min(1, .4 + f)})`); g.addColorStop(.5, `rgba(255,${150 - smoke * 80},40,${p * Math.min(1, f)})`); g.addColorStop(1, 'rgba(120,20,5,.6)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); if (smoke > 0) for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(20,14,10,${smoke * .5})`; x.beginPath(); x.arc(Math.random() * 96, 96 - ((now * 60 + i * 23) % 110), 14, 0, 7); x.fill(); } } parts.sight.t.needsUpdate = true; }
    const pct = 22 / 12 + s.t / SHIFT * 8 / 12; hh.rotation.z = -pct * 6.2832; mh.rotation.z = -pct * 12 * 6.2832;
    // room light runs on bus B, half the troffers flicker when A drops
    const want = s.busB ? (s.busA ? 1 : .62) : 0, fl2 = want && Math.abs(st.light - want) > .05 ? (Math.random() < .5 ? .4 : 1) : 1; st.light = ease(st.light, want, want ? 3.5 : 14, dt); const L = st.light * fl2; st.flash = Math.max(0, st.flash - dt * 2.4);
    hemi.intensity = .06 + .42 * L; key.intensity = 7.5 * L; fillL.intensity = 1.6 * L + .12; scene.environmentIntensity = .07 + .33 * L; tubes.color.setScalar(.08 + .95 * L); emer.intensity = (1 - L) * 3.4; bolt.intensity = st.flash * 40; skyMat.color.setScalar(1 + st.flash * 5);
  }
  return { scene, hits, parts, tiles, update, st };
}
