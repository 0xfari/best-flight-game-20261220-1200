// Procedural WebAudio: engine hum, wind rush, ring chime, warning beep.
// No audio files, nothing loads over the network.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

  function start() {
    if (ctx) { ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = "sawtooth";
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 900;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter).connect(windGain).connect(ctx.destination);
      wind.start();
    } catch { ctx = null; }
  }

  function update(throttle, speedKnots) {
    if (!ctx || muted) return;
    engine.frequency.value = 55 + throttle * 85;
    engineGain.gain.value = 0.018 + throttle * 0.035;
    windGain.gain.value = Math.min(0.05, speedKnots / 5200);
  }

  function tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    start,
    update,
    ring: () => { tone(880, 0.35); tone(1318, 0.5, "sine", 0.07, 0.09); },
    pod: () => tone(1174, 0.25, "triangle", 0.07),
    warn: () => tone(220, 0.18, "square", 0.035),
    thud: () => tone(64, 0.5, "sine", 0.16),
    fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, "triangle", 0.08, i * 0.13)),
    toggleMute: () => { muted = !muted; if (muted && engineGain) engineGain.gain.value = 0; return muted; },
  };
}
