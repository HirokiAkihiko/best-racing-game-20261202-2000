// Sound — everything synthesized with WebAudio, no audio files. A
// sawtooth engine whose pitch follows speed, filtered noise for skids
// and wind, beeps for the countdown and a short jingle at the finish.
// Silent until the player first interacts, as browsers require.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();

      const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1200;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, duration, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
    },
    isMuted() { return muted; },
    // Called every frame while racing: engine pitch and volume follow
    // speed, skid noise follows the drift amount.
    update(speedRatio, drifting, racing) {
      if (!ctx || muted || !started) return;
      const now = ctx.currentTime;
      const target = racing ? 0.045 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, now, 0.08);
      engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165, now, 0.08);
      noiseGain.gain.setTargetAtTime(drifting ? 0.05 : 0, now, 0.05);
    },
    countdown(final) {
      ensure();
      beep(final ? 880 : 440, final ? 0.5 : 0.18);
    },
    lap() {
      ensure();
      beep(660, 0.12, 0);
      beep(880, 0.16, 0.12);
    },
    finish() {
      ensure();
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, i * 0.14));
    },
    bump() {
      ensure();
      beep(140, 0.1, 0);
    },
  };
}
