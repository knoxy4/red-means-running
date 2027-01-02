import { calls } from './calls.js';
import { crewCalls } from './crew.js';

// Fetch behind the start screen. Decode once on first use, after a user gesture.
function recording(path, clips) {
  const file = new URL(path, import.meta.url);
  const bytes = fetch(file).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  let bank;
  return { clips, decode(context) {
    return bank ??= bytes.then(data => data && context.decodeAudioData(data)).catch(() => null);
  } };
}

// One channel. Plant calls have priority. While Dispatch is on the line, keep
// replacing Dot's pending instruction as the player moves between controls.
export function makeChannel(caption) {
  const dot = recording('../assets/dot.mp3', calls);
  const crew = recording('../assets/crew.mp3', crewCalls);
  const incoming = [];
  let current, guide, pending;

  function cancel() {
    clearTimeout(pending);
    const source = current?.source;
    if (source) {
      const now = source.context.currentTime;
      current.volume.gain.setTargetAtTime(0, now, .008);
      source.stop(now + .04);
    }
    if (current?.shown) caption(null);
    current = null;
  }

  function next() {
    if (current) return;
    const item = incoming.shift() ?? guide;
    if (!item) return;
    if (item === guide) guide = null;
    current = item;
    const { bank, id, output, fallback } = item;
    const [start, duration, words] = bank.clips[id];
    const context = output?.context;
    const ready = context && bank.decode(context);
    const finish = () => {
      if (current !== item) return;
      current = null;
      next();
    };
    pending = setTimeout(async () => {
      const buffer = await ready;
      if (current !== item) return;
      item.shown = true;
      caption(item.who, words, duration + .7);
      if (!buffer) {
        if (context) fallback();
        pending = setTimeout(finish, duration * 1000);
        return;
      }
      const source = context.createBufferSource(), volume = context.createGain();
      source.buffer = buffer;
      volume.gain.value = .93;
      source.connect(volume);
      volume.connect(output);
      item.source = source;
      item.volume = volume;
      source.onended = () => { volume.disconnect(); finish(); };
      source.start(0, start, duration);
    }, id === 'clear' ? 850 : 95);
  }

  function clearGuide() {
    guide = null;
    if (current?.bank === dot) cancel();
  }

  return {
    clearGuide,
    say(id, output, fallback) {
      clearGuide();
      if (calls[id]) guide = { who: 'Dot', bank: dot, id, output, fallback };
      next();
    },
    receive(id, output, fallback, who) {
      if (!crewCalls[id]) return;
      if (current?.bank === dot) {
        guide = { bank: dot, id: current.id, output, fallback, who: 'Dot' };
        cancel();
      }
      incoming.push({ bank: crew, id, output, fallback, who });
      next();
    },
    stop() { incoming.length = 0; guide = null; cancel(); },
    get speaking() { return !!current?.source; },
    get guiding() { return current?.bank === dot && !!current.source; }
  };
}
