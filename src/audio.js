import { makeChannel } from './dot.js';

// Radio calls and the synthesised plant share a master gain. Nothing plays until start().
export function makeAudio() {
  let ac, out, master, n = {}, muted = false; const A = {};
  const channel = makeChannel();
  const noise = (sec = 2) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + .03 * w) / 1.03; d[i] = w * .5 + l * 4; } return b; };
  const gain = (v, to = out) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const osc = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const filt = (type, f, q, to) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  const loop = to => { const s = ac.createBufferSource(); s.buffer = A.nz; s.loop = true; s.connect(to); s.start(); return s; };
  A.start = () => { if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); master = gain(.8, comp); out = gain(1, master); A.nz = noise();
    n.hum = gain(0); const hf = filt('lowpass', 420, .5, n.hum); osc('sawtooth', 120, hf); osc('square', 60, gain(.3, hf));
    n.tur = gain(0); n.t1 = osc('sine', 60, n.tur); n.t2 = osc('triangle', 180, gain(.35, n.tur)); n.t3 = osc('sine', 480, gain(.12, n.tur));
    n.fire = gain(0); loop(filt('lowpass', 150, .7, n.fire)); n.rel = gain(0); loop(filt('highpass', 1900, .6, n.rel)); n.air = gain(0); loop(filt('bandpass', 620, .8, n.air));
    n.horn = gain(0); const hx = filt('lowpass', 1900, 1, n.horn); n.h1 = osc('square', 392, hx); n.h2 = osc('square', 466, hx); };
  const burst = (type, f0, f1, dur, vol, q = 1) => { if (!ac) return; const t = ac.currentTime, g = gain(0), x = filt(type, f0, q, g), s = ac.createBufferSource(); s.buffer = A.nz; s.connect(x); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); x.frequency.setValueAtTime(f0, t); x.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); s.start(t, Math.random()); s.stop(t + dur + .05); };
  const tone = (type, f0, f1, dur, vol, at = 0) => { if (!ac) return; const t = ac.currentTime + at, g = gain(0), o = ac.createOscillator(); o.type = type; o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); o.start(t); o.stop(t + dur + .05); };
  const E = {
    radio: () => { burst('bandpass', 1850, 1100, .14, .12, 2); tone('sine', 920, 920, .065, .035, .045); },
    click: () => burst('bandpass', 2600, 1500, .05, .5, 2), clunk: () => { burst('bandpass', 900, 300, .1, .9, 1.5); tone('sine', 150, 60, .12, .35); },
    refuse: () => { burst('bandpass', 500, 200, .12, 1, 1); tone('square', 95, 70, .16, .16); }, start: () => { burst('bandpass', 900, 300, .1, .8); tone('sawtooth', 40, 118, 1.3, .1); },
    breaker: () => { burst('lowpass', 2600, 90, .4, 1.6); tone('sine', 95, 32, .4, .7); }, dark: () => tone('sawtooth', 118, 24, 1.6, .16),
    bang: () => { burst('lowpass', 5000, 60, 1.3, 2.2); tone('sine', 70, 22, 1.1, .9); }, trip: () => { burst('lowpass', 1600, 60, .7, 1.7); tone('sine', 80, 26, .7, .7); },
    spark: () => { for (let i = 0; i < 7; i++) tone('square', 2400, 900, .02, .07, i * .045); }, diesel: () => { for (let i = 0; i < 16; i++) tone('sine', 62, 40, .1, .35, .15 + i * (.17 - i * .006)); }, whoof: () => burst('lowpass', 500, 50, .9, 1.5),
    relief: () => burst('highpass', 3000, 1500, .5, 1),
    district: () => { tone('sine', 110, 30, 1.4, .4); burst('lowpass', 700, 60, .6, .7); }, boom: () => { burst('lowpass', 6000, 40, 3.4, 3); tone('sine', 60, 18, 3, 1); }, quiet: () => tone('sine', 220, 110, 2, .1),
    page: () => burst('bandpass', 3200, 1200, .16, .35, .7) };
  A.play = k => { if (ac && !muted && E[k]) E[k](); };
  A.say = id => { if (ac && !muted) channel.say(id, master, () => A.play('radio')); };
  A.receive = (id, caption) => {
    if (!ac || muted) return caption();
    channel.receive(id, master, () => A.play('radio'), caption);
  };
  A.stopVoice = channel.stop;
  A.clearGuide = channel.clearGuide;
  A.guiding = () => channel.guiding;
  A.frame = (s, now, dim) => { if (!ac) return; const t = ac.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, .08), k = dim ? .55 : 1;
    // Pull machinery and alarms back just enough to hear the numbers.
    set(master, muted ? 0 : .8); set(out, channel.speaking ? .45 : 1);
    set(n.hum, s.busB ? .016 : 0); const f = Math.max(8, s.rpm / 60); n.t1.frequency.setTargetAtTime(f, t, .1); n.t2.frequency.setTargetAtTime(f * 3, t, .1); n.t3.frequency.setTargetAtTime(f * 8, t, .1); set(n.tur, s.rpm > 60 ? (.05 + Math.max(0, s.vib - 3) * .012) * k : 0);
    set(n.fire, s.flame ? .22 * s.Q * k : 0); set(n.rel, s.reliefReal ? .2 * k : 0); set(n.air, s.air * .03 * k);
    const red = Object.keys(s.al).some(q => s.al[q].st === 1 && 'BTG'.includes(q[0]) && ['T4', 'T6', 'B4', 'B8', 'T1'].includes(q)) || s.al.F7.st === 1 || s.al.F8.st === 1; const pulse = red ? (now * 5) % 1 < .6 : (now * 2) % 1 < .45; n.h1.frequency.value = red ? 622 : 392; n.h2.frequency.value = red ? 740 : 494; set(n.horn, s.horn && !s.over && pulse ? (red ? .062 : .045) * k : 0); };
  A.mute = v => { muted = v; if (v) channel.stop(); };
  A.hush = () => { if (ac) for (const k of ['hum', 'tur', 'fire', 'rel', 'air', 'horn']) n[k].gain.setTargetAtTime(0, ac.currentTime, .3); };
  return A;
}
