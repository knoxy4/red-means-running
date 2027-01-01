import * as THREE from 'three';
import { clock } from './sim.js';
import * as art from './art.js';

function cord(points, radius, material, steps = 48) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(path, steps, radius, 8), material);
}

function telephone(stand, { mesh, tex, std, M }) {
  const phone = new THREE.Group();
  phone.name = 'Telephone';
  phone.position.set(-.759,0,.073);
  phone.rotation.y = .19;
  phone.scale.set(.91, .875, .91);
  stand.add(phone);
  const resin = std('#211d19', .215, .1);
  // Soft-cornered Bakelite base, angled towards the chair.
  function block(w,h,d,r) {
    const s = new THREE.Shape(), a = w/2, b = d/2;
    s.moveTo(-a+r,-b); s.lineTo(a-r,-b); s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r); s.quadraticCurveTo(a,b,a-r,b); s.lineTo(-a+r,b);
    s.quadraticCurveTo(-a,b,-a,b-r); s.lineTo(-a,-b+r); s.quadraticCurveTo(-a,-b,-a+r,-b);
    return new THREE.ExtrudeGeometry(s, {depth:h, bevelThickness:.01, bevelSize:.009, bevelSegments:4}).rotateX(-Math.PI/2);
  }
  phone.add(mesh(block(.245,.038,.23,.028), resin, 0,.011,0));
  const slope = mesh(block(.207,.056,.187,.028),resin,0,.051,-.013);
  slope.rotation.x = .32; phone.add(slope);
  const dial = new THREE.Group();
  dial.position.set(0,.11,.021); dial.rotation.x = .32; phone.add(dial);
  const plate = document.createElement('canvas'); plate.width = plate.height = 384;
  const x = plate.getContext('2d');
  x.fillStyle = '#2a2520'; x.fillRect(0,0,384,384);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 32px sans-serif';
  for (let j = 0; j < 10; j++) {
    const angle = j*.53 - .12, a = 192+142*Math.cos(angle), b = 192-142*Math.sin(angle);
    const rim = x.createRadialGradient(a,b+5,9,a,b,31);
    ['#e6d6b5','#c9b78d','#19130e','#af8864'].forEach((color,i) => rim.addColorStop([0,.46,.75,1][i], color));
    x.fillStyle=rim; x.beginPath(); x.arc(a,b,31,0,Math.PI*2); x.fill();
    x.fillStyle='#271f14'; x.fillText(String((j+1)%10),a,b);
  }
  x.fillStyle='#ddcdae'; x.beginPath(); x.arc(192,192,72,0,Math.PI*2); x.fill();
  x.fillStyle='#38291c'; x.font='bold 23px monospace'; x.fillText('UNIT 3',192,177); x.fillText('EXT 204',192,208);
  const numbers = mesh(new THREE.CircleGeometry(.083,48),std('#ffffff',.35,0,{map:tex(plate)}),0,.012);
  numbers.rotation.x = -Math.PI/2;
  dial.add(mesh(new THREE.CylinderGeometry(.085,.087,.021,48), M.bezel), numbers);
  for (const r of [.034,.084]) {
    const rim = mesh(new THREE.TorusGeometry(r,.0024,8,48), M.chrome,0,.013);
    rim.rotation.x = Math.PI/2; dial.add(rim);
  }
  const handle = cord([[-.129,.151,-.087],[-.1,.184,-.087],[0,.197,-.087],[.1,.184,-.087],[.129,.151,-.087]], .023, resin);
  handle.castShadow = true; phone.add(handle);
  for (const side of [-1,1]) {
    const ear = new THREE.Group(); ear.position.set(side*.133,.147,-.087); ear.rotation.z = -side*.33;
    ear.add(mesh(new THREE.CylinderGeometry(.031,.05,.057,32),resin),
      mesh(new THREE.CylinderGeometry(.05,.048,.015,32),M.black,0,-.034));
    phone.add(ear,mesh(block(.032,.047,.059,.009),resin,side*.076,.124,-.08));
  }
  // Send the cord down the free side of the set, then back to its rear jack.
  // Keep the helix pitch larger than the wire diameter, including the bends.
  const coil = [[.165,.13,-.087],[.191,.095,-.081],[.204,.036,-.074]];
  for (let i = 0; i <= 192; i++) {
    const t = i / 192, a = t * Math.PI * 32;
    coil.push([.21 + .009*Math.cos(a), .014 + .009*Math.sin(a), -.064 + .204*t]);
  }
  coil.push([.245,.008,.155],[.264,.008,.107],[.269,.008,-.081],
    [.223,.008,-.169],[.144,.008,-.181],[.082,.015,-.157],[.082,.03,-.121]);
  phone.add(cord(coil,.0036,M.black,448));
}

function workLamp(stand, { mesh, M, std, tex }, finish) {
  const mount = new THREE.Group();
  mount.name = 'Task lamp';
  mount.position.set(-1.019,0,-.041); stand.add(mount);
  const oxide = std('#a58b77',.33,.46,{map:tex(finish.iron)});
  const brass = std('#b68e55',.29,.72);
  mount.add(mesh(new THREE.CylinderGeometry(.083,.1,.025,40),oxide,0,.014),
    mesh(new THREE.CylinderGeometry(.022,.034,.068,26),brass,0,.051),
    cord([[0,.048,0],[-.021,.151,.012],[-.06,.213,.106],[-.064,.211,.177],[-.055,.202,.204]],.012,oxide));
  const head = new THREE.Group(); head.position.set(-.024,.178,.219); head.scale.setScalar(.79);
  head.rotation.z = 1.06; head.rotation.x = -.48; mount.add(head);
  const hood = [[.103,-.087],[.102,-.067],[.097,-.04],[.086,-.02],[.066,.002],[.035,.013],[0,.015]];
  const shade = mesh(new THREE.LatheGeometry(hood.map(p => new THREE.Vector2(...p)),48),oxide);
  const lining = new THREE.MeshBasicMaterial({side:THREE.BackSide});
  const lip = mesh(new THREE.TorusGeometry(.103,.004,10,56),brass,0,-.086);
  lip.rotation.x = Math.PI/2;
  head.add(shade, mesh(shade.geometry,lining,0,0,0,false),lip,
    mesh(new THREE.CylinderGeometry(.024,.026,.044,28),brass,0,.025));
  const bulb = new THREE.MeshBasicMaterial();
  head.add(mesh(new THREE.SphereGeometry(.036,28,18),bulb,0,-.064,0,false));
  // The hood directs a warm pool across the phone and the open side of the manual.
  const warm = new THREE.SpotLight('#ffba76', 0, 1.65, .99, .81, 1.8);
  warm.position.set(0,-.108,0);
  warm.target.position.set(.18,-.8,-.31);
  warm.castShadow = true;
  warm.shadow.mapSize.set(512,512);
  // Everything in the task light's pool is fixed.
  warm.shadow.autoUpdate = false;
  warm.shadow.needsUpdate = true;
  warm.shadow.camera.near = .04;
  warm.shadow.normalBias = .001;
  warm.shadow.bias = -.00018;
  head.add(warm.target);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map:tex(art.glow()),color:'#ff9139',blending:THREE.AdditiveBlending, depthWrite:false
  }));
  halo.position.y=-.096; halo.scale.setScalar(.49);
  head.add(warm,halo);
  const bounce = new THREE.PointLight('#ffa453',0,1.4,1.65);
  bounce.position.set(.328,.174,.074); mount.add(bounce);
  return L => {
    bounce.intensity = .105 * L;
    warm.intensity = .34 * L;
    bulb.color.setRGB(.2+5*L,.12+2.3*L,.07+.81*L);
    lining.color.setRGB(.04+2.1*L,.025+.84*L,.014+.088*L);
    halo.material.opacity = .83*L;
  };
}

function logbook(stand, { mesh, tex, std, M }, finish) {
  const log = new THREE.Group(); log.name = 'Shift log';
  log.position.set(.446, .008, -.012); log.rotation.y=.09; stand.add(log);
  log.add(mesh(new THREE.BoxGeometry(.369,.016,.43),std('#654129',.6)),
    mesh(new THREE.BoxGeometry(.345,.009,.411),std('#e4c891',.9),0,.012));
  const page = document.createElement('canvas'); page.width=720; page.height=870;
  const x = page.getContext('2d'), map = tex(page);
  const sheet = mesh(new THREE.PlaneGeometry(.345,.411),std('#ffffff',.89,0,{map}),0,.017,0,false);
  sheet.rotation.x = -Math.PI/2; log.add(sheet);
  const clip = mesh(new THREE.CylinderGeometry(.006,.006,.102,16),M.chrome,-.176,.021,0);
  clip.rotation.x=Math.PI/2; log.add(clip);
  let unit, count;
  return s => {
    if (unit === s && count === s.log.length) return;
    unit=s; count=s.log.length;
    x.drawImage(finish.paper,0,0,720,870);
    x.fillStyle='#363739'; x.font='bold 32px "Courier Prime",monospace'; x.fillText('SHIFT LOG    /    UNIT 3',42,54);
    x.fillStyle='#7f301d'; x.font='bold 27px "Courier Prime",monospace'; x.fillText('2200-0600',520,54);
    x.fillStyle='#85765a';
    for (let y=73; y<860; y+=53) x.fillRect(25,y,665,1.5);
    x.fillRect(148,73,2,742);
    x.font='bold 36px Caveat,cursive'; x.fillStyle='#253858';
    const entries = [[0,'All quiet.  300 MW.  — Dot'],...s.log.slice(-14).map(entry=>[entry.t,entry.msg])].slice(-14);
    entries.forEach(([t,note],i)=>{
      const stamp = clock(t);
      const hour = stamp.slice(0,2) + ':' + stamp.slice(2);
      x.fillText(hour,42,111+i*53); x.fillText(note,165,111+i*53,508);
    });
    map.needsUpdate=true;
  };
}

export function deskProps(stand,kit,finishes) {
  telephone(stand,kit);
  const lamp = workLamp(stand,kit,finishes), write = logbook(stand,kit,finishes);
  return (s,L) => { lamp(L); write(s); };
}
