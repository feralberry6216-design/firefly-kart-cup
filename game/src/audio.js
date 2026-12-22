// Synthesized WebAudio: engine hum, countdown beeps, item jingles and a
// looping marimba-ish race tune. No audio files, everything is oscillators.
let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let musicTimer = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 620;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

// Engine pitch follows speed and boost; call every frame with 0..1.3 load.
export function engineSound(load, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(62 + load * 168, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + load * 0.05 : 0, t, 0.09);
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function beep(final) {
  tone(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.12);
}
export function itemPickupSound() {
  [660, 880, 1174].forEach((f, i) => tone(f, 0.14, 'triangle', 0.15, i * 0.07));
}
export function boostSound() { tone(300, 0.5, 'sawtooth', 0.1, 0, 980); }
export function spinSound() { tone(720, 0.65, 'triangle', 0.16, 0, 140); }
export function bumpSound() { tone(120, 0.16, 'square', 0.14, 0, 60); }
export function lapSound() { [784, 988, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.15, i * 0.09)); }
export function finishSound() {
  [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.17, i * 0.16));
}
export function shieldSound() { tone(520, 0.4, 'sine', 0.14, 0, 1040); }
export function fireflySound() { tone(1400, 0.45, 'sine', 0.1, 0, 700); }

// A cheerful pentatonic loop, scheduled a bar at a time while racing.
const MELODY = [523, 587, 659, 784, 659, 587, 523, 587, 440, 523, 587, 659, 587, 523, 440, 392];
const BASS = [131, 196, 147, 196, 110, 165, 147, 196];
export function startMusic() {
  if (!ctx || musicTimer) return;
  let step = 0;
  const playBar = () => {
    for (let i = 0; i < 8; i++) {
      tone(MELODY[(step + i) % MELODY.length], 0.24, 'triangle', 0.055, i * 0.21);
      if (i % 2 === 0) tone(BASS[((step + i) / 2) % BASS.length], 0.4, 'sine', 0.07, i * 0.21);
    }
    step = (step + 8) % MELODY.length;
  };
  playBar();
  musicTimer = setInterval(playBar, 1680);
}
export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
