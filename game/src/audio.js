// Procedural WebAudio synthesizer for "Mira and the Last Light".
// Zero external audio files; autoplay-safe unlock on first user gesture; gentle master gain.

export function createAudio() {
  let ctx = null;
  let master = null;
  let rainNode = null;
  let rainGain = null;
  let muted = false;
  let unlocked = false;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.35;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const ac = ensureContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    unlocked = true;
    startRainBed();
  }

  function startRainBed() {
    if (!ctx || !master || rainNode) return;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.4;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 0.65;

    rainGain = ctx.createGain();
    rainGain.gain.value = 0.08;

    src.connect(filter).connect(rainGain).connect(master);
    src.start();
    rainNode = src;
  }

  function setAmbienceLevel(sceneId, lampLit) {
    if (!ctx || !rainGain) return;
    let target = 0.06;
    if (sceneId === 'cliff') target = 0.16;
    else if (sceneId === 'lantern') target = lampLit ? 0.05 : 0.11;
    else if (sceneId === 'cottage') target = 0.06;
    rainGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.35, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function tone(freq, duration, { type = 'sine', volume = 0.25, slideTo = null, delay = 0 } = {}) {
    if (!unlocked || muted || !ctx || !master) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, { freq = 1200, q = 1.0, volume = 0.2, delay = 0 } = {}) {
    if (!unlocked || muted || !ctx || !master) return;
    const now = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter).connect(gain).connect(master);
    src.start(now);
  }

  function play(eventName) {
    if (!unlocked || muted) return;
    switch (eventName) {
      case 'step':
        noiseBurst(0.055, { freq: 340, q: 1.5, volume: 0.12 });
        break;
      case 'click':
        tone(520, 0.06, { type: 'triangle', volume: 0.14, slideTo: 620 });
        break;
      case 'select':
        tone(440, 0.08, { type: 'sine', volume: 0.16, slideTo: 587 });
        break;
      case 'pickup':
        tone(523.25, 0.12, { type: 'triangle', volume: 0.2 });
        tone(659.25, 0.14, { type: 'triangle', volume: 0.2, delay: 0.07 });
        tone(783.99, 0.22, { type: 'sine', volume: 0.22, delay: 0.14 });
        break;
      case 'cat':
        tone(340, 0.14, { type: 'sine', volume: 0.16, slideTo: 480 });
        tone(460, 0.18, { type: 'sine', volume: 0.14, slideTo: 290, delay: 0.11 });
        break;
      case 'unlock':
        noiseBurst(0.08, { freq: 900, q: 3.0, volume: 0.22 });
        tone(220, 0.14, { type: 'square', volume: 0.14, slideTo: 165, delay: 0.04 });
        tone(440, 0.18, { type: 'triangle', volume: 0.18, delay: 0.12 });
        break;
      case 'door':
        noiseBurst(0.14, { freq: 260, q: 1.2, volume: 0.22 });
        tone(140, 0.2, { type: 'sine', volume: 0.16, slideTo: 95 });
        break;
      case 'wipe':
        noiseBurst(0.18, { freq: 1800, q: 1.2, volume: 0.15 });
        noiseBurst(0.18, { freq: 2100, q: 1.2, volume: 0.14, delay: 0.16 });
        break;
      case 'oil':
        tone(260, 0.14, { type: 'sine', volume: 0.14, slideTo: 360 });
        tone(310, 0.14, { type: 'sine', volume: 0.14, slideTo: 410, delay: 0.12 });
        tone(360, 0.16, { type: 'sine', volume: 0.14, slideTo: 460, delay: 0.24 });
        break;
      case 'ignite':
        noiseBurst(0.12, { freq: 2400, q: 0.8, volume: 0.26 });
        tone(261.63, 0.65, { type: 'triangle', volume: 0.2, delay: 0.1 });
        tone(329.63, 0.65, { type: 'triangle', volume: 0.18, delay: 0.18 });
        tone(392.0, 0.85, { type: 'sine', volume: 0.22, delay: 0.26 });
        tone(523.25, 1.0, { type: 'sine', volume: 0.24, delay: 0.36 });
        break;
      case 'foghorn':
        tone(110, 1.1, { type: 'sawtooth', volume: 0.12, slideTo: 104 });
        tone(165, 1.0, { type: 'triangle', volume: 0.1, slideTo: 158, delay: 0.05 });
        break;
      case 'error':
        tone(210, 0.12, { type: 'triangle', volume: 0.15, slideTo: 170 });
        break;
      default:
        break;
    }
  }

  return {
    unlock,
    play,
    setAmbienceLevel,
    setMuted,
    toggleMute,
    isMuted: () => muted,
  };
}
