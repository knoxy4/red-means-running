// The room. Builds every mesh, then update(sim) moves needles, lamps, handles and windows.
import * as THREE from 'three';
import { SECTIONS, DESK, W, UP, BENCH } from './layout.js';
import { pilots } from './pilots.js';
import * as art from './art.js';
import { fittings, turned, recorder } from './hardware.js';
import { lightRoom, shell, windows, lectern } from './room.js';
import { ALARMS, SHIFT } from './sim.js';

const RAD = 3.0;
export const STEP = Math.PI * 2 / 9;                // five panels, 40 degrees apart, mitred where they meet
export const yawOf = i => (i - 2) * STEP;

export function buildBoard(renderer, K, finishes) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0f10');
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const std = (color, rough = .5, metal = 0, more) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };

  const compact = K < 1000;
  const light = lightRoom(renderer, scene, compact);

  const M = { black: std('#171515', .26, .1), chrome: std('#d7d5c9', .19, .88), bezel: std('#292c2a', .32, .48), steel: std('#354c44', .56, .22), dark: std('#33413b', .7), red: std('#b5281a', .35), needle: std('#15181a', .5), order: std('#c8301d', .5), white: std('#efe9d9', .45), rubber: std('#0e1011', .8) };
  M.bezel.map = tex(finishes.iron);
  M.bezel.color.set('#dbd4c6');
  M.bezel.bumpMap = tex(finishes.iron, false); M.bezel.bumpScale = .00015;
  const rail = art.rail(), trim = std('#fff8ef',.335,.42,{
    map:tex(rail), bumpMap:tex(rail,false), bumpScale:.00021
  });
  for (const map of [trim.map, trim.bumpMap]) {
    map.center.set(.5,.5); map.rotation = Math.PI/2;
  }
  const cabinet = std('#92958a', .68, .16, { map:tex(art.finish(finishes.paint,512,336,19)) });
  const kit = { mesh, tex, std, M, compact };
  const { instrument, glass, illuminated, screw, firebox } = fittings(kit);
  const LAMP = {};
  for (const [k, off, on] of [['r', '#460901', '#ff1006'], ['g', '#003417', '#22eb58'], ['a', '#492706', '#ffae11']]) {
    LAMP[k] = { off: std(off, .19), on: std(off, .18, 0, { emissive: on, emissiveIntensity: 1.45, toneMapped: false }), glow: new THREE.Color(on) };
  }
  const glowTex = tex(art.glow());
  const grip = new THREE.Shape();
  grip.moveTo(-.009, -.029);
  grip.lineTo(-.009, .029); grip.quadraticCurveTo(0, .044, .009, .029);
  grip.lineTo(.009, -.029); grip.quadraticCurveTo(0, -.044, -.009, -.029);
  const geo = {
    dome: new THREE.SphereGeometry(.011, 20, 10),
    ring: turned([[.016,0],[.016,.005],[.014,.008],[.012,.008],[.011,.006]], 24),
    grip: new THREE.ExtrudeGeometry(grip, { depth: .021, bevelSize: .003, bevelThickness: .004, bevelSegments: 3 }),
    esc: turned([[.043,0],[.043,.004],[.041,.009],[.038,.011],[.029,.011],[.027,.007],[0,.006]]),
    skirt: turned([[.033,0],[.032,.006],[.028,.013],[.025,.014],[0,.014]]),
    btn: turned([[.021,-.011],[.021,.006],[.02,.01],[.018,.012],[0,.013]]),
    col: turned([[.032,0],[.031,.006],[.029,.013],[.026,.015],[.023,.014],[.021,.011],[.021,.002]]),
    nut: new THREE.CylinderGeometry(.018,.019,.01,6).rotateX(Math.PI / 2),
    bat: turned([[.005,0],[.004,.015],[.008,.044],[.008,.048],[.006,.051],[0,.052]], 24),
    washer: turned([[.024,0],[.024,.002],[.022,.005],[.007,.005],[.006,0]], 28),
    knob: turned([[.046,0],[.046,.007],[.04,.009],[.039,.034],[.036,.038],[0,.038]], 64),
    cap: turned([[.023,0],[.022,.003],[.019,.005],[0,.005]]),
  };

  const hits = [], gauges = [], parts = {}, tiles = {};
  const lamp = (g, x, y, col) => {
    const r = mesh(geo.ring, M.chrome, x, y, 0);
    const d = mesh(geo.dome, LAMP[col].off, x, y, .007, false);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: LAMP[col].glow,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .84, toneMapped: false }));
    s.scale.setScalar(.119); s.position.set(x, y, .019); s.visible = false;
    g.add(r, d, s);
    return { d, s, col, on: null };
  };
  const setLamp = (l, on) => { if (l.on === on) return; l.on = on; l.d.material = on ? LAMP[l.col].on : LAMP[l.col].off; l.s.visible = on; };
  const hit = (g, id, w, h, d, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, d / 2); m.userData.id = id; g.add(m); hits.push(m); };

  // Cut the front corners to the true mitre. Trimming UVs as well as positions
  // keeps the printing in register with the levers and their raycast boxes.
  function panel(g, h, sec, idx, draw) {
    const width = compact ? 640 : 1024;
    const stock = art.finish(finishes.paint, width, Math.ceil(width * h / W), idx + (h === UP ? 1 : 6));
    const relief = tex(stock, false);
    const material = std('#ffffff', .63, .12, {
      map: tex(draw(sec, K, idx, stock)), roughnessMap: relief, bumpMap: relief, bumpScale: .0022
    });
    const plane = new THREE.PlaneGeometry(W, h);
    const { position, uv } = plane.attributes;
    for (let j = 0; j < 4; j++) {
      const depth = g.position.z + position.getY(j) * Math.sin(g.rotation.x);
      const x = Math.sign(position.getX(j)) * (RAD - depth) * Math.tan(STEP / 2);
      position.setX(j, x);
      uv.setX(j, .5 + x / W);
      if (j % 2 === 0) {
        for (const side of [-1, 1]) screw(g, side * (Math.abs(x) - .04), position.getY(j) * .9);
      }
    }
    g.add(mesh(plane, material, 0, 0, 0, false));
    for (const side of [-1, 1]) {
      const a = position.getX(1), b = position.getX(3);
      const seam = mesh(new THREE.BoxGeometry(.009, Math.hypot(h, a - b), .006), M.bezel, side * ((a + b) / 2 - .005));
      seam.rotation.z = -side * Math.atan2(a - b, h);
      g.add(seam);
    }
  }

  // Square ends poke through the next cabinet at the toes of the five bays.
  // Each depth has its own width, just like the sloping face above it.
  function railBox(height, depth, material, y, z) {
    const box = new THREE.BoxGeometry(W, height, depth);
    const pos = box.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const half = (RAD - z - pos.getZ(i)) * Math.tan(STEP / 2);
      pos.setX(i, Math.sign(pos.getX(i)) * half);
    }
    box.computeVertexNormals();
    return mesh(box, material, 0, y, z);
  }

  const signals = pilots(kit, lamp, setLamp, glowTex);
  SECTIONS.forEach((sec, i) => {
    const th = yawOf(i), root = new THREE.Group(); root.position.set(Math.sin(th) * RAD, 0, -Math.cos(th) * RAD); root.rotation.y = -th; scene.add(root);
    // carcass
    root.add(railBox(.665, .5, M.steel, .4325, .42),
      railBox(.1, .44, M.rubber, .05, .4),
      railBox(2.28, .1, M.dark, 1.14, -.02));
    const front = 2 * (RAD - .8) * Math.tan(STEP / 2);
    root.add(railBox(.073, .069, M.bezel, .742, .756),
      railBox(.009, .007, M.chrome, .723, .791),
      railBox(.022, .068, M.bezel, .977, .235));
    const lip = mesh(new THREE.CylinderGeometry(.019, .019, front, 24), trim, 0, .768, .781);
    lip.rotation.z = Math.PI / 2;
    root.add(lip, railBox(.005, .008, M.chrome, .782, .792));
    for (const side of [-1, 1]) {
      const x = side * .407;
      root.add(mesh(new THREE.BoxGeometry(.806, .552, .024), M.dark, x, .39, .68),
        mesh(new THREE.BoxGeometry(.775, .532, .022), cabinet, x, .39, .693));
      for (let j = 0; j < 5; j++) {
        root.add(mesh(new THREE.BoxGeometry(.49, .012, .009), M.rubber, x, .581 - .027 * j, .705, false));
      }
    }

    // Solid end cheeks follow the console profile at the two aisle edges.
    if (i === 0 || i === SECTIONS.length - 1) {
      const cheek = new THREE.Shape();
      cheek.moveTo(0, .02); cheek.lineTo(.74, .02); cheek.lineTo(.78, .784);
      cheek.lineTo(.24, .99); cheek.lineTo(.13, 1.93); cheek.lineTo(.19, 2.29);
      cheek.lineTo(-.09, 2.29); cheek.lineTo(-.09, .02);
      const side = i === 0 ? -1 : 1;
      const end = mesh(new THREE.ExtrudeGeometry(cheek, {
        depth: .045, bevelThickness: .004, bevelSize: .005, bevelSegments: 2
      }), M.bezel, side * 1.105);
      end.rotation.y = -side * (Math.PI / 2 + STEP / 2);
      end.scale.x = side; root.add(end);
    }

    const bg = new THREE.Group(); bg.position.set(0, .875, .51); bg.rotation.x = -(Math.PI / 2 - .36); root.add(bg);
    panel(bg, BENCH, sec, i, art.bench);
    for (const x of [-.51, -.26, .26, .51]) screw(bg, x, -.26);
    const ug = new THREE.Group(); ug.position.set(0, .985 + UP / 2, .17); ug.rotation.x = -.12; root.add(ug);
    panel(ug, UP, sec, i, art.upright);
    signals.install(ug, sec.id);
    if (sec.id === 'B') {
      signals.beacon(root, -.765, false);
      signals.beacon(root, .765, true);
    }
    for (const side of [-1,1]) {
      screw(ug, side*1.003, .14);
      screw(ug, side*.985, -.187);
    }

    if (sec.id === 'F') parts.chart = recorder(ug, kit, glass, screw);
    for (const g of sec.gauges) {
      const y = g.v - UP / 2, r = g.r;
      if (g.type !== 'vert') {
        gauges.push(instrument(ug, g, y));
        continue;
      }
      const n = new THREE.Group();
      const body = mesh(new THREE.BoxGeometry(.085, .007, .012), M.order);
      const tip = mesh(new THREE.ConeGeometry(.014, .03, 3), M.order);
      tip.rotation.z = Math.PI / 2; tip.position.x = -.054;
      n.add(body, tip); n.position.set(g.u + .04, y, .014); ug.add(n);
      for (const side of [-1, 1]) {
        ug.add(mesh(new THREE.BoxGeometry(.235, .022, .034), M.bezel, g.u, y + side * (r + .032), .012),
          mesh(new THREE.BoxGeometry(.022, r * 2 + .084, .034), M.bezel, g.u + side * .112, y, .012),
          mesh(new THREE.BoxGeometry(.003, r * 2 + .045, .005), M.chrome, g.u + side * .1, y, .026));
        for (const a of [-1, 1]) screw(ug, g.u + a * .108, y + side * (r + .032), .029);
      }
      ug.add(mesh(new THREE.PlaneGeometry(.2, r * 2 + .045), glass, g.u, y, .026, false));
      gauges.push({ g, n, v: 0, y, vert: 1 });
    }

    for (const e of sec.extras || []) {
      const y = e.v - UP / 2;
      if (e.kind === 'sight') parts.sight = firebox(ug, e, y, glowTex);
      else parts.feeders = [0, 1, 2, 3, 4, 5].map(k => lamp(ug, e.u - .24 + (k % 3) * .24, y + .036 - Math.floor(k / 3) * .11, 'r'));
    }

    DESK.forEach(([id], k) => {
      const x = [-.62, -.2, .2, .56][k] - .005, y = .876 - UP / 2;
      const col = mesh(geo.col, M.chrome, x, y), b = mesh(geo.btn, k ? M.black : M.white, x, y, .014);
      col.scale.setScalar(.77); b.scale.setScalar(.8); ug.add(col, b);
      hit(ug, id, .3, .08, .05, x + .11, y);
      (parts[id] ||= { type: 'btn', b: [], z: .014, press: 0 }).b.push(b);
    });

    for (const c of sec.controls) {
      const x = c.u, y = c.v - BENCH / 2;
      const p = parts[c.id] = { type: c.type, press: 0, c, v: 0 };
      if (c.type === 'sw') {
        const g = new THREE.Group(); g.position.set(x, y - .012, .01);
        g.add(mesh(geo.skirt, M.black), mesh(geo.grip, M.black, 0, 0, .012),
          mesh(new THREE.BoxGeometry(.004, .026, .001), M.white, 0, .016, .037, false));
        bg.add(mesh(geo.esc, M.chrome, x, y - .012), g);
        p.h = g;
        p.l = { g: lamp(bg, x - .034, y + .066, 'g'), a: lamp(bg, x, y + .066, 'a'), r: lamp(bg, x + .034, y + .066, 'r') };
        hit(bg, c.id, .17, .2, .08, x, y + .005);
      }
      if (c.type === 'lever') {
        const pv = new THREE.Group(); pv.position.set(x, y, -.1);
        const grp = new THREE.Group(); grp.rotation.x = Math.PI / 2;
        const arm = mesh(new THREE.CylinderGeometry(.007, .009, .19, 16), M.chrome, 0, .095, 0);
        const kn = mesh(new THREE.CapsuleGeometry(.023, .062, 6, 20), std(c.color, .22, .07), 0, .205, 0);
        kn.rotation.z = Math.PI / 2;
        grp.add(arm, kn, mesh(new THREE.CylinderGeometry(.014, .009, .026, 20), M.bezel, 0, .178));
        for (const side of [-1, 1]) {
          const ring = mesh(new THREE.TorusGeometry(.0229, .00155, 6, 24), M.chrome, side * .031, .205);
          ring.rotation.y = Math.PI / 2;
          grp.add(ring);
          bg.add(mesh(new THREE.BoxGeometry(.005, .258, .006), M.bezel, x + side * .018, y, .002));
          screw(bg, x, y + side * .146);
        }
        pv.add(grp); bg.add(pv); p.h = pv;
        hit(bg, c.id, .14, .34, .16, x, y);
      }
      if (c.type === 'knob') {
        const g = new THREE.Group(); g.position.set(x, y, .003);
        g.add(mesh(geo.knob, M.black), mesh(geo.cap, M.chrome, 0, 0, .038),
          mesh(new THREE.BoxGeometry(.005, .018, .002), M.white, 0, .029, .038, false));
        bg.add(g); p.h = g; hit(bg, c.id, .17, .17, .08, x, y);
      }
      if (c.type === 'tog') {
        const g = new THREE.Group(); g.position.set(x, y, .011);
        g.add(mesh(geo.bat, M.chrome));
        bg.add(mesh(geo.washer, M.bezel, x, y), mesh(geo.nut, M.chrome, x, y, .009), g);
        p.h = g;
        if (c.lamps) p.l = { g: lamp(bg, x - .022, y + .098, 'g'), r: lamp(bg, x + .022, y + .098, 'r') };
        hit(bg, c.id, .13, .19, .08, x, y);
      }
      if (c.type === 'btn' || c.type === 'hold') {
        const b = mesh(geo.btn, std(c.color, .25), x, y, .017);
        bg.add(mesh(geo.col, M.chrome, x, y), b);
        p.b = [b]; p.z = .017;
        if (c.lamps) p.l = c.id === 'latch' ? { g: lamp(bg, x - .022, y + .08, 'g'), r: lamp(bg, x + .022, y + .08, 'r') } : { r: lamp(bg, x, y + .08, 'r') };
        hit(bg, c.id, .13, .17, .07, x, y);
      }
      if (c.type === 'guard') {
        const b = mesh(turned([[.023,-.012],[.025,0],[.036,.005],[.036,.012],[.032,.016],[0,.016]]), M.red, x, y, .024);
        const cov = new THREE.Group(); cov.position.set(x, y + .055, .008);
        const acrylic = std('#e33a15', .16, 0, { transparent: true, opacity: .5, depthWrite: false });
        const lid = mesh(new THREE.BoxGeometry(.105, .11, .004), acrylic, 0, -.055, .056, false);
        for (const side of [-1, 1]) {
          cov.add(mesh(new THREE.BoxGeometry(.004, .11, .054), acrylic, side*.05, -.055, .027, false));
        }
        const hinge = mesh(new THREE.CylinderGeometry(.007, .007, .118, 16), M.chrome);
        hinge.rotation.z = Math.PI / 2;
        cov.add(lid, hinge, mesh(new THREE.BoxGeometry(.112, .009, .013), M.red, 0, -.11, .055));
        for (const a of [-1, 1]) cov.add(mesh(new THREE.BoxGeometry(.004, .11, .008), M.red, a * .051, -.055, .055));
        bg.add(mesh(geo.esc, M.chrome, x, y), b, cov);
        p.b = [b]; p.z = .024; p.cov = cov; p.open = 0;
        hit(bg, c.id, .15, .16, .1, x, y);
      }
    }

    // The lenses sit behind raised metal dividers. Spill reaches the panel below
    // without adding a point light (and shader cost) for every window.
    const ag = new THREE.Group(); ag.position.set(0, 2.1, .16); ag.rotation.x = .1;
    root.add(ag);
    ag.add(mesh(new THREE.BoxGeometry(W, .376, .12), M.black, 0, 0, -.06));
    for (let j = -2; j <= 2; j++) {
      ag.add(mesh(new THREE.BoxGeometry(.018, .35, .047), M.bezel, j * .516, 0, .011));
    }
    for (let j = -1; j <= 1; j++) {
      ag.add(mesh(new THREE.BoxGeometry(W, .016, .053), M.bezel, 0, j * .169, .01));
    }
    ag.add(mesh(new THREE.PlaneGeometry(2.06, .328), glass, 0, 0, .021, false));
    ag.add(mesh(new THREE.BoxGeometry(W, .013, .088), M.chrome, 0, .184, -.002));
    for (let n = 0; n < 8; n++) {
      const id = sec.id + (n + 1), red = ALARMS[id][1];
      const mt = new THREE.MeshBasicMaterial({ map: tex(art.windowTile(id)), toneMapped: false });
      const t = new THREE.Mesh(new THREE.PlaneGeometry(.498, .154), mt);
      t.position.set(-.774 + n % 4 * .516, .0845 - Math.floor(n / 4) * .169, .016);
      const color = red ? '#ff3514' : '#ffab35';
      const glow = new THREE.MeshBasicMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending,
        transparent: true, depthWrite: false, opacity: .58, toneMapped: false });
      const s = mesh(new THREE.PlaneGeometry(.86, .46), glow, t.position.x, t.position.y, .044, false);
      const spill = mesh(new THREE.PlaneGeometry(.92, .54), new THREE.MeshBasicMaterial({
        color, map: glowTex, blending: THREE.AdditiveBlending, transparent: true,
        depthWrite: false, opacity: n < 4 ? .26 : .61
      }), t.position.x, UP / 2, .002, false);
      s.visible = spill.visible = false;
      ag.add(t, s); ug.add(spill);
      hit(ag, id, .498, .154, .025, t.position.x, t.position.y);
      const mark = mesh(new THREE.PlaneGeometry(.126, .01),
        new THREE.MeshBasicMaterial({color:'#fff1ab',toneMapped:false}),t.position.x,t.position.y-.067,.025,false);
      ag.add(mark);
      tiles[id] = { mt, s, spill, red, sec: i, mark };
    }
  });

  // ---------- room ----------
  const tubes = shell(scene, kit, finishes);
  const city = windows(scene, kit, finishes.city);
  const ck = new THREE.Group(); ck.position.set(0, 2.508, -2.67); ck.rotation.x = .12; ck.scale.setScalar(1.06);
  const clockMap = tex(art.clockFace());
  const face = mesh(new THREE.CircleGeometry(.155, 64), std('#d6c7ae', .62, 0, {
    map: clockMap, emissive: '#ffd999', emissiveMap: clockMap, emissiveIntensity: .095
  }), 0, 0, 0, false);
  const hh = new THREE.Group(), mh = new THREE.Group();
  hh.add(mesh(new THREE.BoxGeometry(.012, .09, .004), M.needle, 0, .035, .008));
  mh.add(mesh(new THREE.BoxGeometry(.008, .135, .004), M.needle, 0, .055, .013));
  ck.add(face, hh, mh, mesh(turned([[.174,-.08],[.174,.02],[.165,.034],[.155,.034],[.151,-.003]],64), M.bezel),
    mesh(new THREE.TorusGeometry(.163,.003,8,64), M.chrome,0,0,.034),
    mesh(turned([[.155,.022],[.1,.035],[0,.04]],64), glass,0,0,0,false),
    mesh(new THREE.SphereGeometry(.011,16,12),M.red,0,0,.012));
  // Anchor the clock to the top of the annunciator bank.
  scene.add(ck, mesh(new THREE.BoxGeometry(.044,.16,.046), M.bezel, 0,2.37,-2.752),
    mesh(new THREE.BoxGeometry(.112,.014,.162), M.bezel, 0,2.297,-2.783));
  const desk = lectern(scene, kit, finishes, hits);

  // ---------- per frame ----------
  const st = { light: 1, flash: 0, test: 0 };
  const off = { red: new THREE.Color('#907e70'), amb: new THREE.Color('#908473') };
  const onc = { red: new THREE.Color('#ff4435'), amb: new THREE.Color('#ffbb63') };
  const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  function update(s, dt, now, calm) {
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
      if (p.type === 'tog') { const to = k.get(s) ? -.42 : .42; if (Math.abs(p.v - to) > .02) moved = true; p.v = ease(p.v, to, 24, dt); p.h.rotation.x = p.v; }
      if (p.b) { p.press = Math.max(0, p.press - dt * 5); const z = p.z - Math.min(1, p.down ? 1 : p.press) * .01; for (const b of p.b) b.position.z = z; }
      if (p.cov) { p.open = Math.max(0, p.open - dt); const to = p.open > 0 ? -1.9 : 0; if (Math.abs(to - p.v) > .02) moved = true; p.v = ease(p.v, to, 14, dt); p.cov.rotation.x = p.v; } }
    if (moved) st.dirty = 1; if (st.dirty && now - (st.shAt || 0) > .1) { st.dirty = 0; st.shAt = now; renderer.shadowMap.needsUpdate = true; }
    if (parts.feeders) parts.feeders.forEach((l, k) => setLamp(l, st.test > 0 || k < s.lit));
    signals.update(s, st.test > 0, now, calm);
    const fast = calm || Math.sin(now * 14) > 0, slow = calm || Math.sin(now * 7) > 0;
    for (const id in tiles) {
      const q = tiles[id], a = s.al[id], first = s.firstOut === id;
      q.mark.visible = first || st.test > 0;
      const on = st.test > 0 || (a.st === 1 ? (first ? fast : slow) : a.st === 2);
      q.on = q.s.visible = q.spill.visible = on;
      q.mt.color.copy((on ? onc : off)[q.red ? 'red' : 'amb']);
      if (!on) q.mt.color.multiplyScalar(.16 + .84 * st.light);
    }
    parts.sight(s, now);
    parts.chart(s);
    const pct = 22 / 12 + s.t / SHIFT * 8 / 12; hh.rotation.z = -pct * 6.2832; mh.rotation.z = -pct * 12 * 6.2832;
    // room light runs on bus B, half the troffers flicker when A drops
    const want = s.busB ? (s.busA ? 1 : .62) : 0, fl2 = !calm && want && Math.abs(st.light - want) > .05 ? (Math.random() < .5 ? .4 : 1) : 1; st.light = ease(st.light, want, want ? 3.5 : 14, dt); const L = st.light * fl2; st.flash = Math.max(0, st.flash - dt * 2.4);
    const heat = s.flame ? s.Q * (1.26 + .07*Math.sin(15*now) + .05*Math.sin(23*now)) : 0;
    light(L, st.flash, heat);
    city(s, L, st.flash, dt, calm);
    tubes(L, s.busA);
    desk(s,L);
    for (const face of illuminated) face.emissiveIntensity = .094 + .34 * L;
  }
  return { scene, hits, parts, tiles, signals, update, st };
}
