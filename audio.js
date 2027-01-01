export function createSoundKit({ onChange = () => {} } = {}) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context = null;
  let master = null;
  let enabled = true;
  let suspended = false;
  let ambientNodes = [];
  let ambientTimer = 0;
  let stepFlip = false;
  let lastPlayedAt = new Map();
  let lastStepAt = 0;
  const HAPTIC_PATTERNS = {
    ui: 8, step: 6, 'run-step': 8, jump: 14, 'water-step': 10,
    splash: [18, 30, 12], dive: 16, surface: 12,
    dig: 18, pick: 22, hit: 28, hurt: [35, 40, 45], 'wolf-alert': [12, 45, 12],
    key: [14, 35, 20], discover: [16, 40, 24], 'chest-ready': [18, 45, 28],
    'chest-open': [25, 50, 35], win: [20, 60, 20, 60, 30],
    buy: [12, 30, 16], success: [12, 30, 18], error: 22,
    eat: [10, 25, 10], drink: [10, 25, 14], 'water-fill': 16,
    'attack-swing': 10, death: [30, 60, 45], cave: 16, reset: [14, 35, 14], orient: 12,
    'rain-start': 10, 'wind-start': [18, 50, 18]
  };

  function ensureContext() {
    if (!enabled || suspended || !AudioContextClass) return null;
    try {
      if (!context) {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = 0.72;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      startAmbience();
      return context;
    } catch (_) {
      return null;
    }
  }

  function makeNoiseBuffer(seconds = 2) {
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.025 * white) / 1.025;
      data[i] = brown * 3.5;
    }
    return buffer;
  }

  function startAmbience() {
    if (!context || !enabled || suspended || ambientNodes.length) return;
    const now = context.currentTime;
    const bed = context.createBufferSource();
    bed.buffer = makeNoiseBuffer(2.4);
    bed.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass'; lowpass.frequency.value = 760; lowpass.Q.value = 0.45;
    const bedGain = context.createGain(); bedGain.gain.value = 0.12;
    bed.connect(lowpass).connect(bedGain).connect(master);
    bed.start(now);
    ambientNodes.push(bed);

    const water = context.createBufferSource();
    water.buffer = bed.buffer; water.loop = true;
    const waterFilter = context.createBiquadFilter();
    waterFilter.type = 'bandpass'; waterFilter.frequency.value = 1450; waterFilter.Q.value = 0.7;
    const waterGain = context.createGain(); waterGain.gain.value = 0.075;
    water.connect(waterFilter).connect(waterGain).connect(master);
    water.start(now);
    ambientNodes.push(water);

    const drone = context.createOscillator(); drone.type = 'sine'; drone.frequency.value = 110;
    const droneGain = context.createGain(); droneGain.gain.value = 0.018;
    drone.connect(droneGain).connect(master); drone.start(now);
    ambientNodes.push(drone);

    startAmbientTimer();
  }

  function startAmbientTimer() {
    if (ambientTimer || !context || !enabled || suspended) return;
    ambientTimer = window.setInterval(() => {
      if (!enabled || !context) return;
      const note = [659.25, 783.99, 987.77, 1174.66][Math.floor(Math.random() * 4)];
      playTone(note, 0.8, 0.022, 'sine', 0.04);
    }, 6200);
  }

  function stopAmbience() {
    window.clearInterval(ambientTimer); ambientTimer = 0;
    ambientNodes.forEach(node => { try { node.stop(); } catch (_) {} });
    ambientNodes = [];
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (enabled) {
      if (context) {
        master.gain.setTargetAtTime(0.72, context.currentTime, 0.08);
        startAmbience();
      }
    } else {
      stopAmbience();
      if (context && master) master.gain.setTargetAtTime(0, context.currentTime, 0.05);
    }
    onChange(enabled);
  }

  function setSuspended(value) {
    const next = Boolean(value);
    if (suspended === next) return;
    suspended = next;
    if (suspended) {
      window.clearInterval(ambientTimer); ambientTimer = 0;
      if (context?.state === 'running') context.suspend().catch(() => {});
      return;
    }
    if (!enabled || !context) return;
    context.resume().then(() => {
      if (!suspended && enabled) {
        startAmbience();
        startAmbientTimer();
      }
    }).catch(() => {});
  }

  function vibrateFor(name) {
    try {
      const pattern = HAPTIC_PATTERNS[name];
      if (!pattern || !navigator.vibrate) return;
      navigator.vibrate(pattern);
    } catch (_) { /* háptica no disponible */ }
  }

  function playTone(frequency, duration = 0.16, volume = 0.08, type = 'sine', delay = 0, bend = 0) {
    if (!enabled) return;
    const ctx = ensureContext(); if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator(); oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(40, frequency), start);
    if (bend) oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency + bend), start + duration);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.22);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start); oscillator.stop(start + duration + 0.24);
  }

  function playNoise(duration, volume, filterFrequency, delay = 0, filterType = 'lowpass') {
    if (!enabled) return;
    const ctx = ensureContext(); if (!ctx) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource(); source.buffer = makeNoiseBuffer(Math.max(0.08, duration));
    const filter = ctx.createBiquadFilter(); filter.type = filterType; filter.frequency.value = filterFrequency;
    const envelope = ctx.createGain(); envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(envelope).connect(master);
    source.start(start); source.stop(start + duration + 0.015);
  }

  function play(name) {
    if (!enabled) return;
    const nowMs = performance.now();
    const throttle = name === 'step' || name === 'run-step' || name === 'water-step' ? 85 : 45;
    if (nowMs - (lastPlayedAt.get(name) || 0) < throttle) return;
    lastPlayedAt.set(name, nowMs);
    if (name === 'step' || name === 'run-step' || name === 'water-step') {
      if (nowMs - lastStepAt < 140) return;
      lastStepAt = nowMs;
    }
    ensureContext();
    vibrateFor(name);
    switch (name) {
      case 'ui': playTone(470, 0.045, 0.028, 'triangle', 0); break;
      case 'step':
        stepFlip = !stepFlip;
        playNoise(0.075, 0.035, stepFlip ? 230 : 330, 0, 'lowpass');
        playTone(stepFlip ? 105 : 118, 0.06, 0.024, 'sine');
        break;
      case 'run-step':
        stepFlip = !stepFlip;
        playNoise(0.065, 0.029, stepFlip ? 250 : 360, 0, 'lowpass');
        playTone(stepFlip ? 118 : 132, 0.052, 0.019, 'sine');
        break;
      case 'jump':
        playNoise(0.18, 0.035, 1050, 0, 'highpass');
        playTone(392, 0.17, 0.045, 'triangle', 0, 220);
        playTone(783.99, 0.15, 0.022, 'sine', 0.055, -200);
        break;
      case 'water-step':
        playNoise(0.16, 0.065, 1180, 0, 'bandpass');
        playTone(265, 0.13, 0.028, 'sine', 0, -90);
        break;
      case 'dig':
        playNoise(0.22, 0.13, 430, 0, 'lowpass');
        playTone(92, 0.16, 0.09, 'triangle', 0, -35);
        break;
      case 'key':
        [659.25, 783.99, 987.77, 1318.51].forEach((hz, i) => playTone(hz, 0.25, 0.07, 'sine', i * 0.075));
        playNoise(0.16, 0.035, 1800, 0.09, 'highpass');
        break;
      case 'chest-ready':
        [392, 493.88, 587.33].forEach((hz, i) => playTone(hz, 0.3, 0.055, 'triangle', i * 0.12));
        break;
      case 'chest-open':
        playNoise(0.38, 0.12, 650, 0, 'lowpass');
        [293.66, 392, 493.88, 587.33, 783.99].forEach((hz, i) => playTone(hz, 0.42, 0.065, 'sine', 0.08 + i * 0.12));
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((hz, i) => playTone(hz, 0.5, 0.08, 'triangle', i * 0.14));
        break;
      case 'reset':
        [783.99, 659.25, 523.25].forEach((hz, i) => playTone(hz, 0.22, 0.045, 'sine', i * 0.09));
        break;
      case 'orient':
        playTone(523.25, 0.12, 0.035, 'triangle');
        playTone(783.99, 0.18, 0.04, 'triangle', 0.09);
        break;
      case 'rain-start':
        playNoise(1.35, 0.048, 920, 0, 'lowpass');
        playNoise(0.82, 0.022, 2600, 0.08, 'highpass');
        break;
      case 'wind-start':
        playNoise(1.6, 0.075, 460, 0, 'lowpass');
        playTone(245, 1.25, 0.032, 'sine', 0, -165);
        break;
      case 'splash':
        playNoise(0.28, 0.09, 980, 0, 'bandpass');
        playTone(320, 0.24, 0.035, 'sine', 0, -110);
        break;
      case 'dive':
        playNoise(0.3, 0.07, 560, 0, 'lowpass');
        playTone(440, 0.3, 0.035, 'triangle', 0, -220);
        break;
      case 'surface':
        playNoise(0.22, 0.08, 1150, 0, 'highpass');
        playTone(523.25, 0.2, 0.035, 'sine');
        break;
      case 'attack-swing':
        playNoise(0.14, 0.07, 1500, 0, 'bandpass');
        playTone(520, 0.12, 0.03, 'triangle', 0, -260);
        break;
      case 'hit':
        playNoise(0.13, 0.11, 700, 0, 'lowpass');
        playTone(165, 0.14, 0.1, 'triangle', 0, -70);
        break;
      case 'pick':
        playNoise(0.16, 0.1, 620, 0, 'lowpass');
        playTone(138, 0.14, 0.085, 'triangle', 0, -45);
        break;
      case 'hurt':
        playTone(220, 0.22, 0.09, 'sawtooth', 0, -110);
        playNoise(0.16, 0.07, 420, 0, 'lowpass');
        break;
      case 'wolf-alert':
        playTone(146.83, 0.24, 0.07, 'sawtooth', 0, 36);
        playTone(155.56, 0.2, 0.045, 'square', 0.05, 20);
        break;
      case 'buy':
        playTone(987.77, 0.1, 0.055, 'triangle');
        playTone(1318.51, 0.16, 0.06, 'triangle', 0.07);
        playNoise(0.08, 0.03, 2400, 0.03, 'highpass');
        break;
      case 'success':
        [523.25, 659.25, 783.99].forEach((hz, i) => playTone(hz, 0.22, 0.055, 'triangle', i * 0.08));
        break;
      case 'error':
        playTone(196, 0.16, 0.06, 'square');
        playTone(164.81, 0.2, 0.055, 'square', 0.09);
        break;
      case 'eat':
        playNoise(0.1, 0.055, 900, 0, 'bandpass');
        playNoise(0.1, 0.05, 750, 0.11, 'bandpass');
        playTone(392, 0.12, 0.035, 'triangle', 0.16);
        break;
      case 'drink':
        playNoise(0.2, 0.06, 1100, 0, 'bandpass');
        playTone(523.25, 0.18, 0.04, 'sine', 0.05, 140);
        playTone(659.25, 0.14, 0.032, 'sine', 0.16, 80);
        break;
      case 'water-fill':
        playNoise(0.32, 0.07, 1050, 0, 'bandpass');
        playTone(440, 0.22, 0.045, 'sine', 0.04, 180);
        break;
      case 'discover':
        [659.25, 987.77, 1318.51].forEach((hz, i) => playTone(hz, 0.26, 0.06, 'sine', i * 0.09));
        break;
      case 'death':
        [392, 329.63, 261.63, 196].forEach((hz, i) => playTone(hz, 0.34, 0.06, 'triangle', i * 0.15, -30));
        break;
      case 'default': break;
    }
  }

  return {
    unlock: () => { ensureContext(); },
    play,
    setEnabled,
    setSuspended,
    isEnabled: () => enabled
  };
}
