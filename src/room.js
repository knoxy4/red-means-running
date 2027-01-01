import * as THREE from 'three';
import * as art from './art.js';
import { deskProps } from './desk.js';
import { glazing } from './rain.js';

// Bake the overhead tubes, window strips and warm task lights into the glossy
// reflections once. No per-frame reflection capture or screen-space pass.
export function lightRoom(renderer, scene, compact) {
  const room = new THREE.Scene();
  function source(w, h, d, x, y, z, color) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({
      color: new THREE.Color(...color), side: THREE.DoubleSide
    }));
    m.position.set(x, y, z); room.add(m);
  }
  source(8, 4, 8, 0, 0, 0, [.026, .037, .051]);
  for (const x of [-2.2, 0, 2.2]) {
    for (const z of [-1.5, 1.1]) {
      source(1.66, .035, .12, x, 1.92, z, [14, 18, 20]);
      source(1.66, .035, .12, x, 1.92, z + .21, [14, 18, 20]);
    }
  }
  for (const side of [-1, 1]) {
    source(.06, .94, 4.1, 3.7 * side, 1.3, -.5, [.56, 1.4, 3.2]);
    source(.26, 1.94, .08, 2.2 * side, .3, 3.6, [5, 3.8, 2.5]);
    source(2.2, .12, .18, 1.38 * side, .88, 3.7, [12, 10, 8]);
    source(2.2, .055, .18, 1.38 * side, .69, 3.7, [8, 7, 5]);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .01).texture;
  pm.dispose();
  room.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); });

  const hemi = new THREE.HemisphereLight('#bbd9ff', '#754835');
  const key = new THREE.PointLight('#f7f4e7', 0, 0, 1.8);
  const fill = new THREE.PointLight('#97cafa', 0, 0, 1.9);
  const emer = new THREE.PointLight('#ff7139', 0, 0, 1.6);
  const bolt = new THREE.PointLight('#cfe0ff', 0, 0, 1.2);
  key.position.set(-.78, 3.32, -1.34);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(compact ? 512 : 1024);
  key.shadow.bias = -.00045; key.shadow.normalBias = .002;
  key.shadow.camera.near = .2; key.shadow.camera.far = 6;
  fill.position.set(1.58, 2.64, -1.12);
  // Rain-blue edge along the raised instruments and across the far side of the desk.
  const windowLight = new THREE.DirectionalLight('#7fbaff', .42);
  windowLight.position.set(.28, .84, -1.6);
  scene.add(windowLight);
  // Local firelight is driven by the simulated flame, including during an outage.
  const furnace = new THREE.PointLight('#ff762e', 0, .94, 1.6);
  furnace.position.set(.6, 1.25, -2.57);
  scene.add(furnace);
  emer.position.set(.9, 3.0, .3); bolt.position.set(0, 3, -3.3);
  scene.add(hemi, key, fill, emer, bolt);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  return (L, flash, heat) => {
    hemi.intensity = .06 + .22 * L;
    key.intensity = 3.92 * L;
    fill.intensity = .36 + 1.64 * L;
    furnace.intensity = .093 * heat;
    windowLight.intensity = .16 + L * .18 + flash;
    scene.environmentIntensity = .072 + .35 * L;
    emer.intensity = (1 - L) * 4.35;
    bolt.intensity = flash * 40;
  };
}

const span = 3.6;
export function shell(scene, { tex, mesh, std, M }, finishes) {
  const backArc = Math.PI * 2 - span;
  function wall(radius, height, y, material, arc = Math.PI * 2, start = 0) {
    const geom = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true, start, arc);
    material.side = THREE.BackSide;
    scene.add(mesh(geom, material, 0, y, 0, false));
  }
  const fascia = std('#252c28', .52, .28);
  wall(3.73, 2.47, 1.235, fascia, span, Math.PI - span / 2);
  wall(3.73, .32, 3.43, fascia);
  wall(3.61, .074, 3.294, fascia);
  wall(3.59, .012, 3.268, std('#889693', .35, .68));
  wall(3.61, .072, 2.478, fascia, span, Math.PI - span / 2);
  wall(3.69, .67, 2.95, fascia, backArc, Math.PI + span / 2);
  const service = std('#39423f', .86);
  if (finishes.wall) {
    const map = tex(finishes.wall);
    map.wrapS = THREE.RepeatWrapping; map.repeat.x = -1; map.offset.x = .5;
    service.map = map; service.color.set('#cbcfd1');
    service.emissive.set('#83989e'); service.emissiveMap = map; service.emissiveIntensity = .13;
  }
  wall(3.66, 2.66, 1.33, service, backArc, Math.PI + span / 2);
  for (const ceiling of [true, false]) {
    const map = tex(art.tile(finishes.iron, ceiling));
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(6, 6);
    const surface = mesh(new THREE.CircleGeometry(3.8, 72), std('#deded6', ceiling ? .92 : .52, 0, { map }), 0, ceiling ? 3.56 : 0, 0, false);
    surface.rotation.x = ceiling ? Math.PI / 2 : -Math.PI / 2; scene.add(surface);
  }
  // Shade the floor beneath the recessed cabinet plinth, following the five bays.
  const floorShade = document.createElement('canvas');
  floorShade.width = 8; floorShade.height = 128;
  const ctx = floorShade.getContext('2d'), falloff = ctx.createLinearGradient(0,0,0,128);
  for (const [stop, opacity] of [[0,.95],[.31,.81],[.58,.25],[1,0]]) {
    falloff.addColorStop(stop, `rgba(0,4,6,${opacity})`);
  }
  ctx.fillStyle = falloff; ctx.fillRect(0,0,8,128);
  const apron = mesh(new THREE.RingGeometry(1.62,2.68,5,1, -Math.PI/18, 10*Math.PI/9),
    new THREE.MeshBasicMaterial({map:tex(floorShade), transparent:true, depthWrite:false}), 0,.002,0,false);
  const floorUV = apron.geometry.attributes.uv;
  for (let i=0; i<floorUV.count; i++) floorUV.setXY(i,.5,i<6?0:1);
  apron.rotation.x = -Math.PI/2;
  scene.add(apron);
  const banks = [0, 1].map(() => new THREE.MeshBasicMaterial());
  const bloom = tex(art.glow());
  const bounce = banks.map(() => new THREE.MeshBasicMaterial({
    map: bloom, color: '#d6f3ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  for (const [x, z, r, bank] of [[-1.35,-1.5,.5,0], [0,-1.85,0,1], [1.35,-1.5,-.5,0], [0,-.3,0,1]]) {
    const box = new THREE.Group();
    box.position.set(x, 3.51, z); box.rotation.y = r;
    box.add(mesh(new THREE.BoxGeometry(1.28, .065, .34), M.bezel, 0, 0, 0, false),
      mesh(new THREE.BoxGeometry(1.24,.021,.302), M.steel, 0,-.037,0,false));
    for (const side of [-1,1]) {
      const tube = mesh(new THREE.CylinderGeometry(.031, .031, 1.15, 16), banks[bank], 0, -.067, .074*side, false);
      tube.rotation.z = Math.PI / 2;
      box.add(tube, mesh(new THREE.BoxGeometry(.04,.052,.27), M.white, .58*side,-.069,0,false));
    }
    // Broad ceiling bounce and a tighter veil just below each pair of tubes.
    for (const [width, depth, y] of [[2.72,1.62,.043],[1.77,.68,-.102]]) {
      const pool = mesh(new THREE.PlaneGeometry(width,depth), bounce[bank], 0,y,0,false);
      pool.rotation.x = Math.PI/2;
      box.add(pool);
    }
    scene.add(box);
  }
  return (L, busA) => {
    for (let i=0; i<2; i++) {
      const power = i || busA ? L : 0;
      banks[i].color.setRGB(.013 + power*3.4, .015 + power*4.2, .015 + power*4);
      bounce[i].opacity = power * .48;
    }
  };
}

export function windows(scene, { tex, mesh, M }, image) {
  for (let k = 0; k <= 12; k++) {
    const a = -span / 2 + k * span / 12, m = new THREE.Group();
    m.position.set(Math.sin(a) * 3.63, 2.88, -Math.cos(a) * 3.63); m.rotation.y = -a;
    m.add(mesh(new THREE.BoxGeometry(.067, .87, .044), M.rubber),
      mesh(new THREE.BoxGeometry(.044, .87, .068), M.dark, 0, 0, .012),
      mesh(new THREE.BoxGeometry(.006, .86, .009), M.chrome, -.018, 0, .049, false));
    scene.add(m);
  }
  return glazing(scene, art.skyline(image), tex, span);
}

export function lectern(scene, kit, finishes, hits) {
  const { mesh, std, tex, M } = kit;
  const { wood, vinyl } = finishes;
  const stand = new THREE.Group(); stand.name = 'Desk'; stand.position.set(0, .859, -1.27);
  scene.add(stand);
  const frame = std('#9d9380', .41, .37, { map: tex(finishes.iron) });
  const shade = new THREE.MeshBasicMaterial({
    map: tex(art.glow()), transparent: true, color: 0x000000, opacity: .84, depthWrite:false
  });
  const penumbra = mesh(new THREE.PlaneGeometry(3.05,1.62), shade, -.2,-.857,.035,false);
  penumbra.rotation.x = -Math.PI/2;
  stand.add(penumbra);
  for (const side of [-1,1]) {
    const u = -.20 + side*.73;
    stand.add(mesh(new THREE.BoxGeometry(.069,.775,.093),frame,u,-.436,-.032),
      mesh(new THREE.BoxGeometry(.103,.046,.472),frame,u,-.836),
      mesh(new THREE.BoxGeometry(.105,.035,.457),frame,u,-.052));
    const shadow = mesh(new THREE.PlaneGeometry(.53,.94),shade,u,-.858,0,false);
    shadow.rotation.x = -Math.PI/2;
    stand.add(shadow);
  }
  stand.add(mesh(new THREE.BoxGeometry(1.46,.071,.05),frame,-.20,-.148,-.062));
  // Short-range occlusion for the objects resting on the wood. The cubemap
  // shadow alone cannot resolve the contact around the foot of the cup.
  const top = document.createElement('canvas'); top.width = 2048; top.height = 512;
  const x = top.getContext('2d');
  x.drawImage(wood, 0, 0, 2048, 512);
  const left = 1.125, right = .716, width = left + right;
  x.save(); x.translate(2048 * left / width, 256); x.scale(2048 / width, 512 / .545);
  const contact = (u, v, angle, w, h, blur) => {
    x.save(); x.translate(u, v); x.rotate(angle);
    x.shadowBlur = blur; x.shadowColor = '#0c0501'; x.fillStyle = '#200b0490';
    x.beginPath(); x.roundRect(-w/2, -h/2, w, h, Math.min(h,w) * .22); x.fill(); x.restore();
  };
  contact(-.245, -.065, .06, .444, .33, 34);
  contact(.093, -.12, .28, .109, .108, 18);
  const stain = x.createRadialGradient(.093,-.124,.043,.107,-.106,.124);
  stain.addColorStop(0,'#0f0702f0'); stain.addColorStop(.32,'#1207008c'); stain.addColorStop(1,'#20130400');
  x.fillStyle=stain; x.fillRect(-.05,-.218,.26,.284);
  contact(.119, .116, -.87, .014, .228, 7);
  contact(.446, -.012, -.09, .385,.442,27);
  contact(-.759,.073,-.19,.24,.223,32);
  contact(-1.019,-.041,0,.188,.188,32);
  for (const a of [.093, .17]) {
    x.beginPath(); x.arc(a,.15-a,.06,0,5.42);
    x.strokeStyle = '#d8be876b'; x.lineWidth=.002; x.stroke();
  }
  x.restore();
  const timber = std('#e2ceac', .49, 0, { map: tex(top), bumpMap: tex(wood, false), bumpScale: .001 });
  stand.add(mesh(new THREE.BoxGeometry(width, .036, .545), timber, (right-left)/2, -.018),
    mesh(new THREE.BoxGeometry(width, .021, .016), M.bezel, (right-left)/2, -.008, .27));

  const binder = new THREE.Group();
  binder.name = 'Manual';
  binder.position.set(-.247,0,-.07); binder.rotation.y = -.06; binder.scale.setScalar(1.21);
  const cloth = std('#ffffff', .57, 0, { map: tex(vinyl) });
  const cover = std('#efdfc8', .46, 0, { map: tex(art.cover(finishes)), bumpMap: tex(vinyl, false), bumpScale: .001 });
  const lid = mesh(new THREE.PlaneGeometry(.36, .27), cover, 0, .05, 0, false);
  lid.rotation.x = -Math.PI / 2;
  binder.add(mesh(new THREE.BoxGeometry(.36, .006, .27), cloth, 0, .003),
    mesh(new THREE.BoxGeometry(.353, .039, .263), M.white, .002, .025),
    mesh(new THREE.BoxGeometry(.026, .049, .27), cloth, -.167, .025),
    mesh(new THREE.BoxGeometry(.36, .006, .27), cloth, 0, .046), lid);
  for (const [i, color] of ['#c69b49','#c4c6a5','#729483','#be8d57'].entries()) {
    binder.add(mesh(new THREE.BoxGeometry(.017, .001, .04), std(color), .185, .039 - i * .008, i * .055 - .091));
  }
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.395, .085, .3), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = .04; hit.userData.id = 'manual'; hits.push(hit);
  binder.add(hit); stand.add(binder);

  // Thrown porcelain, rolled lip and recessed coffee. Keep the table level.
  const cup = new THREE.Group(); cup.name = 'Cup'; cup.position.set(.093,0,-.124); cup.rotation.y = -.26; cup.scale.setScalar(1.46);
  const profile = [[.033,0],[.036,.002],[.041,.018],[.043,.093],[.042,.097],[.04,.098],
    [.038,.097],[.037,.093],[.036,.021],[.03,.01],[0,.01]];
  const china = std('#efede4', .25, 0, {map:tex(finishes.paper)});
  // Terminate the handle on the outer wall, short of the inside of the cup.
  const handle = mesh(new THREE.TorusGeometry(.024,.006,12,36,4.06).rotateZ(-2.03), china, .052,.05);
  handle.scale.y = 1.27;
  cup.add(mesh(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 52), china), handle);
  for (const y of [.018, .084, .09]) {
    const band = mesh(new THREE.TorusGeometry(y < .04 ? .041 : .043, .0015, 6, 52), std('#182c29',.23), 0, y);
    band.rotation.x = Math.PI / 2; cup.add(band);
  }
  const liquid = mesh(new THREE.CircleGeometry(.037, 56), std('#281206', .13), 0, .078, 0, false);
  liquid.rotation.x = -Math.PI / 2; cup.add(liquid);
  const pencil = new THREE.Group(); pencil.name = 'Pencil';
  pencil.position.set(.119,.0061,.116); pencil.rotation.set(Math.PI/2,0,-.87); pencil.scale.setScalar(1.22);
  pencil.add(mesh(new THREE.CylinderGeometry(.005,.005,.15,6), std('#d28b1a'), 0, 0),
    mesh(new THREE.CylinderGeometry(.005,.005,.012,16), M.chrome, 0, .08),
    mesh(new THREE.CylinderGeometry(.0048,.0048,.008,16), std('#9d4842'), 0, .09),
    mesh(new THREE.CylinderGeometry(.005,.0008,.019,8), std('#dcb07d'), 0, -.0845),
    mesh(new THREE.ConeGeometry(.0012,.004,8).rotateZ(Math.PI), M.black, 0, -.095));
  stand.add(cup, pencil);
  return deskProps(stand, kit, finishes);
}
