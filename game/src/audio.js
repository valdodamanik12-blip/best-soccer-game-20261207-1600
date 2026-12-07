// Siantar Street Cup — audio: every sound synthesised with WebAudio.
// One job: whistle, kicks, crowd ambience and the goal cheer. No audio files.

export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdNodes = [];
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    startCrowdBed();
    return ctx;
  }

  // A low looped crowd bed: filtered noise, quiet enough to sit under play.
  function startCrowdBed() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 420; filter.Q.value = 0.6;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.028;
    src.connect(filter); filter.connect(crowdGain); crowdGain.connect(ctx.destination);
    src.start();
    crowdNodes.push(src);
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(t0);
  }

  return {
    // Call from the first user gesture; browsers block audio before one.
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() {
      muted = !muted;
      if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.028;
      return muted;
    },
    isMuted() { return muted; },

    kick(power = 1) {
      ensure();
      tone(150 + power * 60, 0.09, 'sine', 0.35 * power, 0, 55);
      noiseBurst(0.06, 0.18 * power, 900);
    },
    pass() { ensure(); tone(210, 0.07, 'triangle', 0.18, 0, 140); },
    bounce() { ensure(); tone(120, 0.05, 'sine', 0.12, 0, 70); },
    post() {
      ensure();
      tone(620, 0.28, 'square', 0.10, 0, 380);
      tone(930, 0.22, 'square', 0.06, 0.02, 540);
    },
    whistle(blasts = 1) {
      ensure();
      for (let i = 0; i < blasts; i++) {
        tone(2350, 0.32, 'square', 0.055, i * 0.42);
        tone(2480, 0.32, 'square', 0.035, i * 0.42);
      }
    },
    // The crowd erupts: bed swells, then a wave of cheering noise.
    goalCheer() {
      ensure();
      if (!ctx || muted) return;
      const t0 = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t0);
      crowdGain.gain.setValueAtTime(0.028, t0);
      crowdGain.gain.linearRampToValueAtTime(0.16, t0 + 0.25);
      crowdGain.gain.exponentialRampToValueAtTime(0.028, t0 + 3.2);
      noiseBurst(1.6, 0.30, 700, 0.05);
      noiseBurst(1.2, 0.20, 1400, 0.35);
      tone(523, 0.5, 'triangle', 0.10, 0.1, 784); // a little goal horn, two notes
      tone(784, 0.7, 'triangle', 0.10, 0.45, 1046);
    },
    fullTime() {
      this.whistle(3);
      if (!ctx || muted) return;
      const t0 = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t0);
      crowdGain.gain.setValueAtTime(0.028, t0);
      crowdGain.gain.linearRampToValueAtTime(0.09, t0 + 0.3);
      crowdGain.gain.exponentialRampToValueAtTime(0.028, t0 + 2.5);
      noiseBurst(1.4, 0.16, 800, 0.2);
    },
    // A soft murmur swell when a shot flies just wide.
    ooh() { ensure(); noiseBurst(0.7, 0.12, 500); },
  };
}
