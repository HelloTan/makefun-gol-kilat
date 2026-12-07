// Synthesised sound with WebAudio: no audio files, nothing over the network. The context
// is created on the first user gesture (browsers block audio before one) and every call is
// guarded, so a headless screenshot run stays silent and never throws.

export function createSound() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function resume() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** A short thump for a kick: a sine falling from 160 Hz to 50 Hz. */
  function kick() {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch { /* sound is decoration, never fatal */ }
  }

  /** The referee's whistle: two short blasts of a bright square wave. */
  function whistle() {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      for (let blast = 0; blast < 2; blast += 1) {
        const start = ctx.currentTime + blast * 0.45;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, start);
        osc.frequency.linearRampToValueAtTime(2150, start + 0.35);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.12, start + 0.03);
        gain.gain.setValueAtTime(0.12, start + 0.28);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
      }
    } catch { /* sound is decoration, never fatal */ }
  }

  /** The crowd roaring after a goal: filtered noise swelling for a second and a half. */
  function cheer() {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const length = Math.floor(ctx.sampleRate * 1.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        data[index] = (Math.random() * 2 - 1) * (1 - index / length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.6);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch { /* sound is decoration, never fatal */ }
  }

  return { resume, kick, whistle, cheer };
}
