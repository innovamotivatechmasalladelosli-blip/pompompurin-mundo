export function createSoundKit({ onChange = () => {} } = {}) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context = null;
  let master = null;
  let enabled = true;
  let suspended = false;
  let ambientNodes = [];
  let ambientTimer = 0;
  let stepFlip = false;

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
    ensureContext();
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
      default: break;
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
