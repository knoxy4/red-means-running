// Rain lives on the six panes. Only the pixels through the windows pay for
// refraction. The printed legends and the HUD never pass through this shader.
import * as THREE from 'three';
import { rng } from './sim.js';

function condensation() {
  const w = 1024, h = 384, r = rng(603);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0,0,w,h);
  for (let i = 0; i < 6600; i++) {
    const a = r()*w, b = r()*h, s = .5 + r()**6 * 1.55;
    const wet = r();
    if (wet > .892) {
      x.strokeStyle = 'rgba(255,255,255,.49)';
      x.lineWidth = Math.max(.6,s*.78);
      x.beginPath(); x.moveTo(a,b);
      x.bezierCurveTo(a+1,b-29, a-1,b-40, a+r()*3,b-r()*232);
      x.stroke();
    }
    x.fillStyle = 'rgba(255,255,255,' + (.28 + wet*.65) + ')';
    x.beginPath(); x.ellipse(a,b,s,s*(1.05+wet*.92),0,0,Math.PI*2); x.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

export function glazing(scene, sky, tex, span) {
  const water = { value: condensation() }, time = { value: 0 };
  const lamps = { value: 1 }, flash = { value: 0 };
  const city = sky.map(({ feeder, lit, dark }, k) => {
    const power = { value: 1 };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        onMap: { value: tex(lit) }, offMap: { value: tex(dark) }, water,
        pane: { value: k }, time, lamps, flash, power
      },
      vertexShader: `
        varying vec2 v;
        varying vec3 ray;
        void main(){
          v = vec2(1.0-uv.x,uv.y);
          ray = (modelMatrix*vec4(position,1.)).xyz - cameraPosition;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 v;
        varying vec3 ray;
        uniform sampler2D onMap, offMap, water;
        uniform float time, lamps, flash, power, pane;
        float streaks(vec2 p) {
          float band = floor(p.x);
          float k = fract(sin(band * 117.34) * 4375.65);
          float y = fract(p.y + k * 13. + time * (.047 + k*k*.24));
          float x = fract(p.x)-.5 + .056*sin(p.y*38.+k*24.) + .09*sin(p.y*14.);
          float line = exp(-x*x*460.) * smoothstep(.18,.23,y) * (1.-smoothstep(.22,.57,y));
          float drop = exp(-x*x*81.-(y-.20)*(y-.20)*5900.);
          return (drop+.65*line)*smoothstep(.42,.9,k);
        }
        float tube(vec2 p){
          p.y = abs(p.y)-.0045;
          vec2 d = max(abs(p) - vec2(.045,.0016),0.);
          return exp(-dot(d,d)*212000.)*.84 + exp(-dot(d,d)*1600.)*.052;
        }
        void main(){
          vec2 p = v + pane*vec2(.374,.718);
          float beads = texture2D(water,p).r;
          float flow = streaks(p*vec2(56.,1.4)) + .6*streaks(p*vec2(112.,1.7));
          vec2 n = vec2(dFdx(beads+flow), dFdy(beads+flow));
          float wet = clamp(beads+flow,0.,1.);
          vec2 q = clamp(v + n*vec2(.012,.034),.002,.998);
          vec3 city = mix(texture2D(offMap,q).rgb, texture2D(onMap,q).rgb, power);
          city = city*vec3(.62,.62,.54) + vec3(.001,.003,.007);
          vec3 dir = normalize(ray);
          vec2 f = vec2(atan(dir.x,-dir.z), dir.y);
          f.x = abs(f.x)-.445;
          f.y += f.x*.32 - .349;
          float reflection = tube(f+n*.021);
          float edge = max(length(n)*.57,wet*.21);
          vec3 light = vec3(.63,.79,1.);
          city = smoothstep(.0, .7, city)*.73 + city*.60;
          city *= 1.-wet*.44;
          city += light * (reflection*lamps + edge*(.043+.158*lamps) + max(.0,n.y)*.18);
          city += flash*light*(.16+city*.85);
          gl_FragColor = vec4(city,1.);
          #include <colorspace_fragment>
        }`
    });
    const arc = span / sky.length;
    const geo = new THREE.CylinderGeometry(3.72,3.72,.84,20,1,true,Math.PI+span/2-(k+1)*arc,arc);
    const window = new THREE.Mesh(geo,mat); window.position.y = 2.88; scene.add(window);
    return { feeder, power, v: 1 };
  });
  return (s, L, strike, dt, calm) => {
    if (!calm) time.value += dt;
    lamps.value = L; flash.value = strike;
    for (const q of city) {
      const to = q.feeder < s.lit ? 1 : 0;
      q.v += (to - q.v) * (1 - Math.exp(-(to ? 1.5 : 7) * dt));
      q.power.value = q.v * (!calm && q.v > .05 && q.v < .9 && Math.random() < .35 ? .25 : 1);
    }
  };
}
