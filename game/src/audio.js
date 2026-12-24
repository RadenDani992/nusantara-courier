// Synthesized sound: a soft gamelan-flavoured pentatonic loop, waves,
// footsteps, splashes and delivery chimes. No audio files at all.
let ctx = null;
let master = null;
let muted = false;
let musicTimer = 0;
let noteIndex = 0;

// Pelog-ish scale around A, warm and unhurried.
const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
const MELODY = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startWaves();
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst(dur, vol, filterFreq, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

function startWaves() {
  // Looped filtered noise, breathing slowly like surf on the beach.
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

// Called every frame; plays the next metallophone note when due.
export function updateMusic(dt, sailing) {
  if (!ctx || muted) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = sailing ? 0.42 : 0.56;
  const note = SCALE[MELODY[noteIndex % MELODY.length]];
  noteIndex++;
  tone(note, 1.1, 'triangle', 0.055);
  tone(note * 2, 0.5, 'sine', 0.018);
  if (noteIndex % 8 === 0) tone(110, 2.2, 'sine', 0.07); // deep gong breath
}

export const sfx = {
  step: () => noiseBurst(0.07, 0.05, 700),
  splash: () => noiseBurst(0.28, 0.12, 1100),
  board: () => { tone(392, 0.18, 'triangle', 0.12); tone(587, 0.24, 'triangle', 0.1, 0.09); },
  pickup: () => { tone(659, 0.16, 'triangle', 0.14); tone(880, 0.22, 'triangle', 0.12, 0.08); },
  shell: () => { tone(1175, 0.2, 'sine', 0.13); tone(1568, 0.3, 'sine', 0.1, 0.07); },
  deliver: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, i * 0.09)),
  discover: () => [440, 554, 659].forEach((f, i) => tone(f, 0.4, 'sine', 0.11, i * 0.11)),
  bump: () => { tone(140, 0.16, 'sine', 0.16, 0, 80); noiseBurst(0.12, 0.08, 500); },
  fanfare: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.55, 'triangle', 0.15, i * 0.13)),
  click: () => tone(740, 0.08, 'triangle', 0.08),
};
