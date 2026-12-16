// Synthesised sound effects with WebAudio — no audio files, nothing to load.
// The context is created on the first user gesture (browser autoplay rules);
// every effect is a short oscillator envelope, pitched per event.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, duration, type = 'sine', gain = 0.16) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const t0 = ac.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(660, 0, 0.07, 'triangle', 0.1);
    },
    find(combo = 1) {
      const base = 523 * Math.pow(1.059, Math.min(combo - 1, 7));
      tone(base, 0, 0.14, 'sine', 0.18);
      tone(base * 1.335, 0.06, 0.16, 'sine', 0.16);
      tone(base * 2, 0.12, 0.2, 'triangle', 0.1);
    },
    miss() {
      tone(160, 0, 0.18, 'sawtooth', 0.08);
      tone(120, 0.05, 0.2, 'sawtooth', 0.06);
    },
    hint() {
      tone(880, 0, 0.1, 'sine', 0.12);
      tone(1175, 0.08, 0.14, 'sine', 0.1);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22, 'triangle', 0.15));
      tone(1319, 0.42, 0.34, 'sine', 0.12);
    },
    lose() {
      [392, 330, 262].forEach((f, i) => tone(f, i * 0.14, 0.24, 'triangle', 0.12));
    },
    tick() {
      tone(990, 0, 0.05, 'square', 0.05);
    },
  };
}
