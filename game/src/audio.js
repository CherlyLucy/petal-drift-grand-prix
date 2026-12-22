// Tiny WebAudio synth: engine hum, pickup chime, boost whoosh,
// spin wobble and a finish fanfare. No audio files needed.
export function makeAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = "sawtooth";
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { if (ensure() && ctx.state === "suspended") ctx.resume(); },
    engine(speedRatio, boosting) {
      if (!ctx || !engine) return;
      engine.frequency.value = 70 + speedRatio * 190 + (boosting ? 60 : 0);
      engineGain.gain.value = 0.018 + speedRatio * 0.03;
    },
    pickup() { tone(880, 0.14, "sine", 0.14); tone(1318, 0.2, "sine", 0.12, null, 0.08); },
    boost() { tone(320, 0.45, "sawtooth", 0.1, 980); },
    spin() { tone(620, 0.5, "triangle", 0.14, 180); },
    shield() { tone(520, 0.3, "sine", 0.12, 780); },
    plane() { tone(1200, 0.35, "sine", 0.08, 700); },
    count(final) { tone(final ? 1046 : 587, final ? 0.5 : 0.22, "square", 0.1); },
    lap() { tone(784, 0.16, "sine", 0.13); tone(1046, 0.24, "sine", 0.13, null, 0.12); },
    fanfare() {
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.15, null, i * 0.15));
    },
  };
}
