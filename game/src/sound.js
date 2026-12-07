// Gol Kilat — synthesised WebAudio sounds, no audio files.
// Everything is lazy: the AudioContext is only created after the
// first user gesture, and every call is guarded, so the game plays
// silently (but without errors) in headless Chrome.

export function createSound() {
  const fx = {
    ctx: null,
    master: null,
    enabled: true,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
        return true;
      }
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        if (!AudioContext) return false;
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        return true;
      } catch {
        return false;
      }
    },
    tone(freq, dur, type = 'sine', vol = 0.4, slideTo = null) {
      if (!this.ensure()) return;
      try {
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch {
        // Silence is always acceptable; a crash is not.
      }
    },
    noise(dur, vol = 0.35, filterFreq = 1200) {
      if (!this.ensure()) return;
      try {
        const t0 = this.ctx.currentTime;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = filterFreq;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        src.start(t0);
      } catch {
        // Silence is always acceptable; a crash is not.
      }
    },
    kick() {
      this.tone(150, 0.12, 'sine', 0.55, 55);
    },
    whistle(long = false) {
      this.tone(2350, long ? 0.7 : 0.28, 'square', 0.12);
      if (long) {
        setTimeout(() => this.tone(2350, 0.5, 'square', 0.12), 220);
      }
    },
    cheer() {
      this.noise(1.6, 0.4, 900);
      this.tone(660, 0.5, 'sine', 0.08, 880);
    },
    click() {
      this.tone(880, 0.06, 'sine', 0.18);
    },
  };
  return fx;
}
