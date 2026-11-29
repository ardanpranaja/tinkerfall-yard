// audio.js — tiny WebAudio synth for impact thuds, snaps, pops and wins.
// No audio files: every sound is generated, so the game stays offline.

export function createAudio() {
  let ctx = null;
  let enabled = true;
  let lastThud = 0;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.15, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 800;
    const g = ac.createGain();
    g.gain.value = gain || 0.2;
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    get enabled() {
      return enabled;
    },
    thud(strength) {
      const now = performance.now();
      if (now - lastThud < 70) return;
      lastThud = now;
      const s = Math.min(1, strength / 1200);
      tone(90 + s * 40, 0.12, 'sine', 0.1 + s * 0.25, 45);
      noise(0.08, 0.05 + s * 0.12, 500);
    },
    snap() {
      tone(520, 0.07, 'square', 0.08, 180);
      noise(0.05, 0.1, 2400);
    },
    pop() {
      tone(300, 0.18, 'sine', 0.2, 60);
      noise(0.25, 0.25, 600);
    },
    place() {
      tone(440, 0.06, 'triangle', 0.12, 330);
    },
    win() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 'triangle', 0.16), i * 110);
      });
    },
    crack() {
      noise(0.15, 0.2, 1800);
      tone(180, 0.2, 'sawtooth', 0.08, 70);
    },
    whoosh() {
      noise(0.3, 0.12, 1200);
    },
  };
}
