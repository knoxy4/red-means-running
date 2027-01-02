import * as THREE from 'three';
import { banks } from './indicators.js';
import { ALARMS } from './sim.js';
import { UP } from './layout.js';

const colors = { red: '#ff4225', amber: '#ffb629', green: '#5dea83', white: '#ffefbf' };
function label(text) {
  const c = document.createElement('canvas');
  c.width = 240; c.height = 84;
  const x = c.getContext('2d'), light = x.createRadialGradient(120,40,4,120,40,140);
  light.addColorStop(0,'#fff'); light.addColorStop(.65,'#eee'); light.addColorStop(1,'#96948d');
  x.fillStyle = light; x.fillRect(0,0,240,84);
  x.fillStyle = '#251e18'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 52px "Barlow Condensed",sans-serif'; x.fillText(text,120,44,217);
  return c;
}

export function pilots(kit, lamp, setLamp, glowTex) {
  const { mesh, tex, M } = kit, windows = [], feeds = [], beacons = [];
  const dark = new THREE.Color('#503f34');
  let tie;
  function install(g, section) {
    if (section === 'E') {
      // Moving knife on the painted bus diagram, below the word TIE.
      tie = new THREE.Group(); tie.position.set(-.05,.32-UP/2,.009); g.add(tie);
      tie.add(mesh(new THREE.BoxGeometry(.1,.013,.01),M.chrome,.05,0,0,false));
      for (const side of [-1,1]) {
        g.add(mesh(new THREE.CylinderGeometry(.012,.012,.022,12).rotateX(Math.PI/2),M.chrome,side*.05,.32-UP/2,.011,false));
        const bus = side < 0 ? 'A' : 'B';
        for (const [x,y,key] of [[.44,.382,'brk'],[.74,.32,'bus'],[.16,.32,'bus']]) {
          feeds.push([lamp(g,side*x,y-UP/2,'r'),s => (key === 'brk' ? s.c : s)[key+bus]]);
        }
      }
      return;
    }
    for (const [x,v,rows] of banks[section]) {
      const y = v - UP/2;
      g.add(mesh(new THREE.BoxGeometry(.152,.224,.024), M.bezel,x,y,.012,false));
      rows.forEach(([title,col,test],i) => {
        const material = new THREE.MeshBasicMaterial({ map: tex(label(title)), toneMapped:false });
        const pos = y + (.5*(rows.length-1)-i)*.053;
        const tile = mesh(new THREE.PlaneGeometry(.137,.047),material,x,pos,.0245,false);
        const glow = mesh(new THREE.PlaneGeometry(.248,.122),new THREE.MeshBasicMaterial({
          map:glowTex, color:colors[col], transparent:true, opacity:.28, depthWrite:false,
          blending:THREE.AdditiveBlending, toneMapped:false
        }),x,pos,.026,false);
        g.add(tile,glow);
        windows.push({ title, test, material, glow, color:new THREE.Color(colors[col]) });
      });
    }
  }
  // Beacon motors run on the annunciator circuit. No additional shadow maps.
  function beacon(parent, x, red) {
    const color = red ? colors.red : colors.amber;
    const socket = new THREE.Group();
    socket.position.set(x,2.29,.123); parent.add(socket);
    const base = mesh(new THREE.CylinderGeometry(.088,.094,.05,32), M.bezel,0,.025,0,false);
    const lens = new THREE.MeshStandardMaterial({ color, roughness:.23, metalness:.12, emissive:color });
    socket.add(base, mesh(new THREE.CylinderGeometry(.079,.079,.01,32), M.chrome,0,.054,0,false),
      mesh(new THREE.CylinderGeometry(.066,.071,.109,32), lens,0,.112,0,false),
      mesh(new THREE.SphereGeometry(.066,32,8,0,Math.PI*2,0,Math.PI/2),lens,0,.166,0,false));
    for (let n=0; n<5; n++) socket.add(mesh(new THREE.TorusGeometry(.071-n*.001,.002,6,32).rotateX(Math.PI/2),lens,0,.07+n*.021,0,false));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex,color,
      blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, toneMapped:false }));
    glow.scale.setScalar(.82); glow.position.set(0,.135,.084); socket.add(glow);
    const spill = new THREE.PointLight(color,0,2.3,1.6);
    spill.position.set(0,.11,.36); socket.add(spill);
    beacons.push({ red, lens, glow, spill });
  }
  function update(s, test, now, calm) {
    tie.rotation.z = s.c.tie ? 0 : -.65;
    for (const [l,signal] of feeds) setLamp(l,test || signal(s));
    for (const w of windows) {
      w.glow.visible = test || w.test(s);
      w.material.color.copy(w.glow.visible ? w.color : dark);
    }
    for (const b of beacons) {
      const active = test || Object.keys(s.al).some(id => s.al[id].st === 1 && !!ALARMS[id][1] === b.red);
      const strength = !active ? 0 : test || calm ? .72 : .24 + .76 * Math.pow(.5 + .5*Math.cos(now*7+(b.red?0:2)),3);
      b.lens.emissiveIntensity = strength * 2;
      b.glow.material.opacity = strength;
      b.spill.intensity = strength * .85;
    }
  }
  return { install, beacon, update, windows, beacons };
}
