import { calls } from './calls.js';

// One mono recording, sliced into independent transmissions. Start downloading
// behind the start screen. Only decode and play after a user gesture.
export function makeDot() {
  const file = new URL('../assets/dot.mp3', import.meta.url);
  const recording = fetch(file).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  let bank, active, pending, revision = 0;

  function stop() {
    revision++;
    clearTimeout(pending);
    if (!active) return;
    const { source, volume } = active;
    const now = source.context.currentTime;
    volume.gain.setTargetAtTime(0, now, .008);
    source.stop(now + .04);
    active = null;
  }

  function say(id, output, fallback) {
    stop();
    if (!calls[id]) return;
    const request = revision;
    const context = output.context;
    bank ??= recording.then(bytes => bytes && context.decodeAudioData(bytes)).catch(() => null);
    // Ignore transient steps as the plant changes. A new call always wins,
    // even when the first one is still downloading.
    pending = setTimeout(async () => {
      const buffer = await bank;
      if (request !== revision) return;
      if (!buffer) return fallback();
      const source = context.createBufferSource(), volume = context.createGain();
      source.buffer = buffer;
      volume.gain.value = .93;
      source.connect(volume);
      volume.connect(output);
      active = { source, volume };
      source.onended = () => {
        if (active?.source === source) active = null;
        volume.disconnect();
      };
      source.start(0, ...calls[id]);
    }, id === 'clear' ? 850 : 95);
  }

  return { say, stop, get speaking() { return !!active; } };
}
