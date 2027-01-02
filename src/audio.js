import { makeChannel } from './dot.js';

// Radio calls and the plant share a master gain. Nothing plays until start().
export function makeAudio(caption) {
  let ac, out, master, n = {}, muted = false; const A = {};
  const channel = makeChannel(caption);
  const clips = {}, effects = new Set();
  let alarm, engine, nextRing = 0;
  // Fetch with the voice banks. Until decoding completes the old effects
  // still work, including a horn if the first alarm beats the network.
  const downloads = ['bell','horn','breaker','selector','starter','diesel'].map(name =>
    fetch(new URL('../assets/' + name + '.mp3', import.meta.url))
      .then(async r => r.ok ? [name, await r.arrayBuffer()] : null).catch(() => null));
  function sample(name, level, rate = 1, loop = false) {
    if (!clips[name]) return null;
    const source = ac.createBufferSource(), volume = gain(level);
    source.buffer = clips[name]; source.loop = loop;
    source.playbackRate.value = rate;
    source.connect(volume);
    const fx = { source, volume, stop() {
      volume.gain.setTargetAtTime(0, ac.currentTime, .009);
      source.stop(ac.currentTime + .045);
      effects.delete(fx);
    } };
    effects.add(fx);
    source.onended = () => { effects.delete(fx); volume.disconnect(); };
    source.start();
    return fx;
  }
  function cutRing() {
    alarm?.stop(); alarm = null; nextRing = 0;
    if (ac) n.horn.gain.setTargetAtTime(0, ac.currentTime, .01);
  }
  function quiet() {
    cutRing();
    for (const fx of effects) fx.stop();
    engine = null;
  }
  const noise = (sec = 2) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + .03 * w) / 1.03; d[i] = w * .5 + l * 4; } return b; };
  const gain = (v, to = out) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const osc = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const filt = (type, f, q, to) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  const loop = to => { const s = ac.createBufferSource(); s.buffer = A.nz; s.loop = true; s.connect(to); s.start(); return s; };
  A.start = () => { if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); master = gain(.8, comp); out = gain(1, master); A.nz = noise();
    for (const download of downloads) download.then(async pair => {
      if (pair) clips[pair[0]] = await ac.decodeAudioData(pair[1]);
    }).catch(() => {});
    n.hum = gain(0); const hf = filt('lowpass', 420, .5, n.hum); osc('sawtooth', 120, hf); osc('square', 60, gain(.3, hf));
    n.tur = gain(0); n.t1 = osc('sine', 60, n.tur); n.t2 = osc('triangle', 180, gain(.35, n.tur)); n.t3 = osc('sine', 480, gain(.12, n.tur));
    n.fire = gain(0); loop(filt('lowpass', 150, .7, n.fire)); n.rel = gain(0); loop(filt('highpass', 1900, .6, n.rel)); n.air = gain(0); loop(filt('bandpass', 620, .8, n.air));
    n.horn = gain(0); const hx = filt('lowpass', 1900, 1, n.horn); n.h1 = osc('square', 392, hx); n.h2 = osc('square', 466, hx); };
  const burst = (type, f0, f1, dur, vol, q = 1) => { if (!ac) return; const t = ac.currentTime, g = gain(0), x = filt(type, f0, q, g), s = ac.createBufferSource(); s.buffer = A.nz; s.connect(x); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); x.frequency.setValueAtTime(f0, t); x.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); s.start(t, Math.random()); s.stop(t + dur + .05); };
  const tone = (type, f0, f1, dur, vol, at = 0) => { if (!ac) return; const t = ac.currentTime + at, g = gain(0), o = ac.createOscillator(); o.type = type; o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); o.start(t); o.stop(t + dur + .05); };
  const E = {
    radio: () => { burst('bandpass', 1850, 1100, .14, .12, 2); tone('sine', 920, 920, .065, .035, .045); },
    click: () => sample('selector', .65, 1.35) || burst('bandpass', 2600, 1500, .05, .5, 2), clunk: () => { if (sample('selector', .91, .81)) return; burst('bandpass', 900, 300, .1, .9, 1.5); tone('sine', 150, 60, .12, .35); },
    refuse: () => { burst('bandpass', 500, 200, .12, 1, 1); tone('square', 95, 70, .16, .16); }, start: () => { if (sample('starter', .38, .94)) return; burst('bandpass', 900, 300, .1, .8); tone('sawtooth', 40, 118, 1.3, .1); },
    flush: () => burst('highpass', 2000, 480, 1.2, .5),
    disconnect: () => sample('breaker', .55, 1.08) || E.clunk(),
    breaker: () => { sample('breaker', .84, .8); burst('lowpass', 2600, 90, .4, 1.6); tone('sine', 95, 32, .4, .7); }, dark: () => tone('sawtooth', 118, 24, 1.6, .16),
    bang: () => { burst('lowpass', 5000, 60, 1.3, 2.2); tone('sine', 70, 22, 1.1, .9); }, trip: () => { sample('breaker', .98, .7); burst('lowpass', 1600, 60, .7, 1.7); tone('sine', 80, 26, .7, .7); },
    spark: () => { for (let i = 0; i < 7; i++) tone('square', 2400, 900, .02, .07, i * .045); }, diesel: () => { if (sample('selector', .8, .63)) return; for (let i = 0; i < 16; i++) tone('sine', 62, 40, .1, .35, .15 + i * (.17 - i * .006)); }, whoof: () => burst('lowpass', 500, 50, .9, 1.5),
    relief: () => burst('highpass', 3000, 1500, .5, 1),
    district: () => { tone('sine', 110, 30, 1.4, .4); burst('lowpass', 700, 60, .6, .7); }, boom: () => { burst('lowpass', 6000, 40, 3.4, 3); tone('sine', 60, 18, 3, 1); }, quiet: () => tone('sine', 220, 110, 2, .1),
    page: () => burst('bandpass', 3200, 1200, .16, .35, .7) };
  A.play = k => {
    if (!ac || muted) return;
    if (k === 'alarm' || k === 'alarmRed') cutRing();
    else E[k]?.();
  };
  A.say = id => channel.say(id, muted ? null : master, () => A.play('radio'));
  A.receive = (id, who) => channel.receive(id, muted ? null : master, () => A.play('radio'), who);
  A.stopVoice = channel.stop;
  A.clearGuide = channel.clearGuide;
  A.guiding = () => channel.guiding;
  A.frame = (s, now, dim) => {
    if (!ac || muted) return;
    const t = ac.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, .08), k = dim ? .55 : 1;
    // Pull machinery and alarms back just enough to hear the numbers.
    set(out, channel.speaking ? .29 : 1);
    set(n.hum, s.busB ? .016 : 0); const f = Math.max(8, s.rpm / 60); n.t1.frequency.setTargetAtTime(f, t, .1); n.t2.frequency.setTargetAtTime(f * 3, t, .1); n.t3.frequency.setTargetAtTime(f * 8, t, .1); set(n.tur, s.rpm > 60 ? (.05 + Math.max(0, s.vib - 3) * .012) * k : 0);
    set(n.fire, s.flame ? .22 * s.Q * k : 0); set(n.rel, s.reliefReal ? .2 * k : 0); set(n.air, s.air * .03 * k);
    if (s.dgRpm > 0 && !s.over) {
      const speed = s.dgRpm / 900;
      engine ??= sample('diesel', 0, .42, true);
      if (engine) {
        engine.source.playbackRate.setTargetAtTime(.42 + .58 * speed, t, .12);
        set(engine.volume, (.26 + s.loadDG / 330) * speed * k);
      }
    } else if (engine) { engine.stop(); engine = null; }

    const red = s.hornRed, name = red ? 'horn' : 'bell';
    if (!s.horn || s.over) {
      if (nextRing) cutRing();
      set(n.horn, 0);
      return;
    }
    if (alarm && alarm.name !== name) cutRing();
    if (clips[name] && t >= nextRing) {
      alarm?.stop();
      alarm = sample(name, (red ? .45 : .25) * k, red ? 1 : .83);
      alarm.name = name;
      nextRing = t + (red ? 1.47 : 2.7);
    }
    const pulse = (now * (red ? 3 : 1.6)) % 1 < .5;
    n.h1.frequency.value = red ? 622 : 392;
    n.h2.frequency.value = red ? 740 : 494;
    set(n.horn, !clips[name] && pulse ? .045 * k : 0);
  };
  A.mute = v => {
    muted = v;
    if (v) { channel.stop(); quiet(); }
    if (ac) master.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .015);
  };
  A.hush = () => {
    if (!ac) return;
    quiet();
    for (const k of ['hum','tur','fire','rel','air']) n[k].gain.setTargetAtTime(0, ac.currentTime, .06);
  };
  return A;
}
