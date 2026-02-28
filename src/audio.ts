let ctx: AudioContext | null = null;

function ac(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(
  type: OscillatorType,
  freq: number,
  endFreq: number,
  duration: number,
  vol: number,
  delay = 0,
) {
  const c = ac();
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), t + duration);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}

// Detuned pair — two oscillators slightly off-pitch for a fatter/warmer sound
function fatTone(
  type: OscillatorType,
  freq: number,
  endFreq: number,
  duration: number,
  vol: number,
  detuneCents: number,
  delay = 0,
) {
  const c = ac();
  const t = c.currentTime + delay;
  for (const d of [-detuneCents, detuneCents]) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), t + duration);
    osc.detune.setValueAtTime(d, t);
    gain.gain.setValueAtTime(vol * 0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
}

// Cached noise buffer — reused across all noiseBurst calls
let cachedNoiseBuf: AudioBuffer | null = null;

function getNoiseBuffer(): AudioBuffer {
  const c = ac();
  if (!cachedNoiseBuf || cachedNoiseBuf.sampleRate !== c.sampleRate) {
    // 1 second of noise — we'll only play a portion via stop()
    const bufSize = c.sampleRate;
    cachedNoiseBuf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = cachedNoiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
  }
  return cachedNoiseBuf;
}

// Noise burst — short burst of filtered noise for percussive texture
function noiseBurst(duration: number, vol: number, delay = 0) {
  const c = ac();
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer();
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2000, t);
  filter.frequency.exponentialRampToValueAtTime(200, t + duration);
  filter.Q.value = 1;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
  src.stop(t + duration + 0.01);
}

// Throttle to avoid overlapping identical sounds
let lastKillTime = 0;
let lastHitTime = 0;
let lastChainTime = 0;
let lastExplosionTime = 0;

export function playKill() {
  const c = ac();
  if (c.currentTime - lastKillTime < 0.05) return;
  lastKillTime = c.currentTime;
  // Snappy pop + tonal chirp
  tone("square", 400, 900, 0.06, 0.04);
  tone("triangle", 600, 250, 0.08, 0.025, 0.015);
  noiseBurst(0.04, 0.03);
}

export function playPlayerHit() {
  const c = ac();
  if (c.currentTime - lastHitTime < 0.1) return;
  lastHitTime = c.currentTime;
  // Deep thud + metallic ring
  fatTone("sawtooth", 100, 35, 0.18, 0.07, 8);
  tone("square", 65, 25, 0.22, 0.04);
  noiseBurst(0.08, 0.06, 0.01);
  tone("triangle", 450, 120, 0.06, 0.02, 0.02); // metallic ping
}

export function playDash() {
  // Whoosh: rising sweep with noise texture
  fatTone("triangle", 250, 1400, 0.09, 0.035, 15);
  tone("sawtooth", 180, 900, 0.07, 0.025, 0.015);
  noiseBurst(0.06, 0.04, 0.01);
}

export function playLevelUp() {
  // Ascending arpeggio with harmonics
  const notes = [523, 659, 784, 1047];
  for (let i = 0; i < notes.length; i++) {
    fatTone("square", notes[i], notes[i] * 0.96, 0.14, 0.04, 6, i * 0.065);
    tone("triangle", notes[i] * 1.5, notes[i] * 1.45, 0.1, 0.015, i * 0.065); // harmonic shimmer
  }
  tone("sine", 1047, 1047 * 0.98, 0.3, 0.02, 0.26); // sustain tail
}

export function playExplosion() {
  const c = ac();
  if (c.currentTime - lastExplosionTime < 0.1) return;
  lastExplosionTime = c.currentTime;
  // Layered crunch: low rumble + mid distortion + noise
  fatTone("sawtooth", 70, 18, 0.35, 0.08, 10);
  tone("square", 50, 18, 0.28, 0.05, 0.02);
  noiseBurst(0.15, 0.08, 0.01);
  tone("triangle", 110, 28, 0.2, 0.03, 0.05);
  noiseBurst(0.1, 0.04, 0.08); // secondary crackle
}

export function playCrit() {
  // Bright zing with harmonic
  tone("square", 900, 1800, 0.06, 0.05);
  tone("triangle", 1400, 700, 0.08, 0.03, 0.02);
  tone("sine", 1800, 2400, 0.04, 0.02, 0.01); // sparkle overtone
}

export function playBomb() {
  // Massive blast: deep sub + mid growl + noise wash
  fatTone("sawtooth", 180, 18, 0.55, 0.1, 12);
  fatTone("square", 90, 14, 0.6, 0.06, 8, 0.04);
  noiseBurst(0.25, 0.1, 0.02);
  tone("triangle", 250, 35, 0.4, 0.04, 0.08);
  noiseBurst(0.15, 0.06, 0.15); // trailing debris
  tone("sawtooth", 50, 18, 0.7, 0.04, 0.12);
}

export function playComboMilestone(combo: number) {
  const pitch = Math.min(400 + combo * 30, 1200);
  fatTone("square", pitch, pitch * 1.5, 0.07, 0.035, 5);
  tone("triangle", pitch * 0.5, pitch * 0.85, 0.09, 0.025, 0.015);
  tone("sine", pitch * 2, pitch * 1.8, 0.04, 0.015, 0.02); // sparkle
}

export function playBossSpawn() {
  // Ominous: deep brass + grinding noise
  fatTone("square", 70, 50, 0.55, 0.06, 10);
  fatTone("sawtooth", 105, 70, 0.45, 0.04, 8, 0.08);
  noiseBurst(0.2, 0.05, 0.05);
  tone("triangle", 180, 90, 0.35, 0.03, 0.15);
  tone("sine", 55, 40, 0.5, 0.03, 0.1); // sub presence
}

export function playChainArc() {
  // Electric zap — throttled to avoid wall of sound
  const c = ac();
  if (c.currentTime - lastChainTime < 0.06) return;
  lastChainTime = c.currentTime;
  tone("square", 1400, 500, 0.04, 0.035);
  tone("triangle", 900, 2000, 0.035, 0.025, 0.008);
  noiseBurst(0.025, 0.02, 0.005);
}

export function playEvolution() {
  // Triumphant fanfare: ascending with rich harmonics + shimmer tail
  const notes = [440, 554, 659, 880, 1047, 1319];
  for (let i = 0; i < notes.length; i++) {
    fatTone("square", notes[i], notes[i] * 1.01, 0.16, 0.05, 6, i * 0.075);
    tone("triangle", notes[i] * 0.5, notes[i] * 0.52, 0.18, 0.025, i * 0.075);
    tone("sine", notes[i] * 2, notes[i] * 1.95, 0.1, 0.01, i * 0.075); // overtone shimmer
  }
  fatTone("sawtooth", 180, 90, 0.45, 0.03, 10, 0.45); // bass sustain
  tone("sine", 1319, 1319 * 0.99, 0.4, 0.02, 0.5); // ringing tail
}

export function playVictory() {
  const notes = [523, 659, 784, 1047, 1319, 1568];
  for (let i = 0; i < notes.length; i++) {
    fatTone("square", notes[i], notes[i] * 0.98, 0.22, 0.05, 6, i * 0.1);
    tone("triangle", notes[i] * 0.5, notes[i] * 0.48, 0.25, 0.025, i * 0.1);
    tone("sine", notes[i] * 2, notes[i] * 1.95, 0.12, 0.012, i * 0.1); // shimmer
  }
  fatTone("sawtooth", 90, 45, 0.7, 0.035, 12, 0.6); // bass bed
  tone("sine", 1568, 1568 * 0.99, 0.5, 0.02, 0.7); // ringing sustain
}

export function playAchievement() {
  // Bright ascending two-note chime
  tone("sine", 880, 880, 0.15, 0.06);
  tone("triangle", 880, 880, 0.12, 0.03);
  tone("sine", 1320, 1320, 0.2, 0.06, 0.12);
  tone("triangle", 1320, 1320, 0.18, 0.03, 0.12);
  tone("sine", 1760, 1760, 0.08, 0.02, 0.2); // sparkle overtone
}

// Weapon-specific fire sounds — called from game.ts on weapon fire
export function playFireBlaster() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.08) return;
  lastFireTime = c.currentTime;
  tone("square", 500, 300, 0.05, 0.025);
  tone("triangle", 700, 400, 0.04, 0.015, 0.01);
}

export function playFireLaser() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.04) return;
  lastFireTime = c.currentTime;
  tone("sine", 1200, 800, 0.03, 0.015);
  tone("triangle", 1800, 1200, 0.025, 0.01, 0.005);
}

export function playFireShotgun() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.15) return;
  lastFireTime = c.currentTime;
  noiseBurst(0.06, 0.05);
  tone("square", 200, 80, 0.08, 0.03, 0.01);
}

export function playFireRailgun() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.3) return;
  lastFireTime = c.currentTime;
  fatTone("sawtooth", 300, 1200, 0.1, 0.04, 15);
  noiseBurst(0.05, 0.04, 0.02);
  tone("sine", 1600, 600, 0.08, 0.02, 0.03);
}

export function playFireFlak() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.2) return;
  lastFireTime = c.currentTime;
  noiseBurst(0.08, 0.04);
  tone("square", 350, 150, 0.06, 0.025, 0.01);
  tone("triangle", 500, 250, 0.04, 0.015, 0.02);
}

export function playFireMissile() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.15) return;
  lastFireTime = c.currentTime;
  tone("sawtooth", 150, 400, 0.12, 0.03);
  noiseBurst(0.06, 0.03, 0.02);
}

export function playFireTesla() {
  const c = ac();
  if (c.currentTime - lastFireTime < 0.1) return;
  lastFireTime = c.currentTime;
  tone("square", 800, 2000, 0.04, 0.03);
  tone("triangle", 1500, 500, 0.05, 0.02, 0.01);
}

let lastFireTime = 0;
