// Turned fittings are specified as [radius, height] sections, in panel coordinates (+Z out).
import * as THREE from 'three';
import * as art from './art.js';

export function turned(profile, segments = 40) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments).rotateX(Math.PI / 2);
}

export function fittings({ mesh, std, tex, M, compact }) {
  const gasket = turned([[1.12, 0], [1.12, .035], [1.105, .06], [1, .06]], 72);
  const caseGeo = turned([[1.092, .03], [1.092, .18], [1.085, .21], [1.06, .23],
    [1.01, .23], [.99, .219], [.976, .19], [.976, .14], [.95, .04]], 72);
  const lip = turned([[1.078, .212], [1.073, .225], [1.058, .234], [1.043, .232], [1.039, .226]], 72);
  const liner = turned([[.988, .185], [.971, .179], [.958, .15], [.956, .08]], 72);
  const lensGeo = turned([[.98, .18], [.82, .204], [.5, .236], [.25, .247], [0, .25]], 72);
  const pivot = turned([[.073, 0], [.078, .019], [.073, .046], [.06, .055], [0, .056]]);
  const pin = turned([[.028, 0], [.028, .009], [.023, .016], [0, .018]], 20);
  const faceGeo = new THREE.CircleGeometry(1, 72);
  const brass = std('#d2ad72', .29, .82);
  const gunmetal = std('#ddd1bc', .28, .68);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x000000, roughness: .07, transparent: true, opacity: .235,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const shade = new THREE.MeshBasicMaterial({ color: '#301800', transparent: true, depthWrite: false, opacity: .38 });
  const illuminated = [];
  function instrument(parent, g, y) {
    const body = new THREE.Group();
    body.position.set(g.u, y, 0); body.scale.setScalar(g.r); parent.add(body);
    const map = tex(art.dial(g, compact));
    const face = std('#f2e5d6', .85, 0, { map, emissive: '#ffc58a', emissiveMap: map });
    illuminated.push(face);
    body.add(mesh(gasket, M.rubber), mesh(caseGeo, M.bezel), mesh(lip, gunmetal, 0, 0, 0, false),
      mesh(liner, brass, 0, 0, 0, false), mesh(faceGeo, face, 0, 0, .042, false),
      mesh(lensGeo, glass, 0, 0, 0, false), mesh(pivot, M.black, 0, 0, .113, false),
      mesh(pin, brass, 0, 0, .166, false));
    const hand = (material, width, z) => {
      const n = new THREE.Group();
      const pointer = new THREE.CylinderGeometry(.005, width, 1.105, 8).translate(0, .345, 0);
      const shadow = mesh(pointer, shade, .011, -.026, .046, false);
      shadow.scale.x = 1.25;
      n.add(shadow, mesh(pointer, material, 0, 0, z, false));
      body.add(n);
      return n;
    };
    const n = hand(M.needle, g.type === 'sync' ? .052 : .032, .113);
    const n2 = g.two ? hand(M.order, .034, .078) : null;
    return { g, n, n2, y, v: 0 };
  }

  const screwGeo = turned([[.008, 0], [.008, .003], [.006, .005], [0, .0054]], 14);
  const slot = new THREE.BoxGeometry(.012, .0019, .0006);
  function screw(parent, x, y, z = 0) {
    const groove = mesh(slot, M.rubber, x, y, z + .0054, false);
    groove.rotation.z = Math.sin(41 * x + 23 * y) * 2;
    parent.add(mesh(screwGeo, M.chrome, x, y, z, false), groove);
  }

  // A boiler seen through a soot-blackened inspection port. Advect several scales
  // of noise upward, with heat and smoke driven directly by the simulation.
  function firebox(parent, e, y, glowTex) {
    const port = new THREE.Group();
    port.position.set(e.u, y, 0); port.scale.setScalar(1.085); parent.add(port);
    const uniforms = { time: { value: 0 }, heat: { value: 0 }, smoke: { value: 0 } };
    const flame = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 p;
        void main() {
          p = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 p;
        uniform float time, heat, smoke;
        float hash(vec2 p) {
          vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float noise(vec2 p) {
          vec2 f = fract(p), i = floor(p);
          f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                     mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y);
        }
        void main() {
          vec2 v = vec2(p.x * 5.2, p.y * 1.57 - time * 1.65);
          v.x += noise(v*1.3+time*.22)*1.6;
          float f = noise(v)*.55 + noise(v*2.2)*.3 + noise(v*5.8)*.15;
          float h = clamp(heat, 0., 1.12) * (.235 + f*2.02 - p.y*.62 - length(p)*.72);
          h *= .82 + .45*noise(v*vec2(11.,3.));
          h *= 1.0 - smoke * smoothstep(.25,.75, noise(v*.76)) * .9;
          vec3 light = vec3(h*1.63, h*h*.44, pow(max(0.,h),4.)*.045);
          float rim = 1.0 - smoothstep(.62, .965, length(p) + (noise(p*38.)-.5)*.09);
          gl_FragColor = vec4(vec3(.009,.004,.002) + max(light,0.)*rim, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const light = mesh(new THREE.PlaneGeometry(.51,.51), new THREE.MeshBasicMaterial({
      map: glowTex, color: '#ff641b', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
    }), 0, 0, .054, false);
    const flange = turned([[.134,0],[.134,.009],[.13,.013],[.104,.013],[.104,.041],[.097,.046],[.09,.04],[.089,.003]], 64);
    const ring = new THREE.TorusGeometry(.098, .005, 10, 64);
    const lens = mesh(lensGeo, glass, 0, 0, .015, false); lens.scale.setScalar(e.r);
    port.add(mesh(flange, std('#ecd6bb', .51, .33, {map:M.bezel.map, bumpMap:M.bezel.bumpMap, bumpScale:.0002})), mesh(ring, M.chrome, 0, 0, .044),
      mesh(new THREE.CircleGeometry(e.r, 64), flame, 0, 0, .005, false), lens, light);
    for (let k = 0; k < 8; k++) screw(port, .119 * Math.cos(k * Math.PI / 4), .119 * Math.sin(k * Math.PI / 4), .013);
    return (s, now) => {
      uniforms.time.value = now;
      uniforms.heat.value = s.flame ? s.Q / .77 : 0;
      uniforms.smoke.value = THREE.MathUtils.clamp((1.12 - s.lambda) * 3, 0, 1);
      light.material.opacity = uniforms.heat.value * (.36 + .05 * Math.sin(now * 15)) * (1 - .72 * uniforms.smoke.value);
    };
  }
  return { instrument, screw, glass, illuminated, firebox };
}

// A two-pen chart. New paper emerges at the top, with one sample per
// half-second of simulation time. Red is steam flow, blue is feedwater.
export function recorder(parent, kit, glass, screw) {
  const { mesh, tex, std, M } = kit;
  const box = new THREE.Group();
  box.position.set(-.054, -.027, 0); parent.add(box);
  box.add(mesh(new THREE.BoxGeometry(.386,.725,.052), M.bezel, 0,0,.022),
    mesh(new THREE.BoxGeometry(.348,.682,.036), M.rubber, 0,0,.041));
  for (const side of [-1,1]) {
    box.add(mesh(new THREE.BoxGeometry(.009,.669,.012), M.chrome, side*.167,0,.06));
    const spool = mesh(new THREE.CylinderGeometry(.031,.031,.296,28), M.bezel, 0,side*.275,.071);
    spool.rotation.z = Math.PI/2;
    box.add(spool);
    for (const a of [-1,1]) {
      screw(box, a*.176,side*.346,.05);
      box.add(mesh(new THREE.BoxGeometry(.023,.088,.038), M.chrome, a*.145,side*.275,.065));
    }
  }
  const chart = document.createElement('canvas');
  chart.width = 240; chart.height = 540;
  const x = chart.getContext('2d'), map = tex(chart);
  map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; map.anisotropy = 1;
  const paper = std('#fff6df', .94, 0, { map });
  box.add(mesh(new THREE.PlaneGeometry(.26,.546), paper, 0,0,.072,false),
    mesh(new THREE.PlaneGeometry(.35,.69), glass, 0,0,.108,false));
  const pens = [M.order, std('#182d54')].map((mat, i) => {
    const p = mesh(new THREE.BoxGeometry(.111,.006,.005), mat, 0,.235 - i*.01,.084);
    box.add(p); return p;
  });
  const history = [];
  let unit, last;
  return s => {
    const sample = Math.floor(2 * s.t);
    if (unit === s && sample === last) return;
    if (unit !== s || sample < last) history.length = 0;
    unit = s; last = sample;
    history.unshift([s.flow, s.feed]);
    if (history.length > 130) history.pop();
    x.fillStyle = '#eee5cd'; x.fillRect(0,0,240,540);
    x.fillStyle = '#4f3a2c';
    for (let i = 0; i < 540; i += 16) {
      const y = (i + sample * 4) % 544;
      x.fillRect(4,y,6,8); x.fillRect(230,y,6,8);
    }
    for (let i = 0; i <= 54; i++) {
      x.fillStyle = i % 5 ? '#bd766852' : '#8c4233a0';
      x.fillRect(14,(i*10 + sample*4)%550,212,1.7); x.fillRect(20+i*10,0,1.3,540);
    }
    for (let j = 0; j < 2; j++) {
      x.lineWidth = j ? 2.8 : 4.5; x.strokeStyle = j ? '#263a61' : '#ad2b18'; x.beginPath();
      for (let i = 0; i < 130; i++) {
        const v = (history[i] || history.at(-1))[j];
        const flutter = Math.sin((sample-i)*2.19 + j*4) * .66;
        const u = THREE.MathUtils.clamp(20 + 164 * v + flutter, 21, 219);
        if (!i) pens[j].position.x = (u/240 - .5) * .26 + (j ? .055 : -.055);
        x.lineTo(u, 30 + 4*i + 10*j);
      }
      x.stroke();
    }
    map.needsUpdate = true;
  };
}
