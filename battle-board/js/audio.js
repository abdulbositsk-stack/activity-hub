// Sound effects (synthesised, no files needed) and background music.
export const TRACKS = {
  arenaRush: { name: "Arena Rush", desc: "Driving, energetic", file: "audio/arenaRush.mp3" },
  lightningRound: { name: "Lightning Round", desc: "Fast and exciting", file: "audio/lightningRound.mp3" },
  focusDrive: { name: "Focus Drive", desc: "Calm focus", file: "audio/focusDrive.mp3" },
  victoryPulse: { name: "Victory Pulse", desc: "Short punchy loop", file: "audio/victoryPulse.mp3" },
  lobbyParty: { name: "Lobby Party", desc: "Happy, for students joining", file: "audio/lobbyParty.mp3" },
  thinkingTime: { name: "Thinking Time", desc: "Calm, lo-fi focus", file: "audio/thinkingTime.mp3" },
  speedRound: { name: "Speed Round", desc: "Fast game-show energy", file: "audio/speedRound.mp3" },
};

let ctx = null, fxGain = null, settings = { fx: true, fxVolume: 0.8, musicVolume: 0.5 };
let music = null, musicKey = null, ducked = false, preview = null;

export function configure(s) { settings = s; applyVolumes(); }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctx = new C(); fxGain = ctx.createGain(); fxGain.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  fxGain.gain.value = settings.fxVolume;
  return ctx;
}
document.addEventListener("pointerdown", () => ac(), { once: true });

function tone(freq, start, dur, { type = "sine", vol = 0.25, slide = 0, attack = 0.008 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(fxGain); o.start(t); o.stop(t + dur + 0.05);
}
function noise(start, dur, { vol = 0.15, freq = 3000, q = 0.8, type = "bandpass" } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start, len = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(fxGain); s.start(t);
}
const chord = (notes, start, dur, opts) => notes.forEach((n) => tone(n, start, dur, opts));

const FX = {
  click: () => tone(1250, 0, 0.05, { type: "triangle", vol: 0.08 }),
  open: () => { noise(0, 0.25, { vol: 0.08, freq: 1800, q: 0.6 }); tone(520, 0.05, 0.18, { type: "triangle", vol: 0.16 }); tone(780, 0.12, 0.25, { type: "triangle", vol: 0.14 }); },
  reveal: () => { [880, 1108, 1318, 1760].forEach((f, i) => tone(f, i * 0.05, 0.35, { vol: 0.08 })); },
  correct: () => { tone(659, 0, 0.14, { type: "triangle", vol: 0.22 }); tone(880, 0.1, 0.16, { type: "triangle", vol: 0.22 }); chord([1047, 1319], 0.2, 0.45, { type: "triangle", vol: 0.16 }); noise(0.2, 0.3, { vol: 0.05, freq: 6000 }); },
  wrong: () => { tone(311, 0, 0.22, { type: "square", vol: 0.07, slide: -60 }); tone(233, 0.2, 0.35, { type: "square", vol: 0.07, slide: -50 }); },
  tick: () => tone(1500, 0, 0.03, { type: "square", vol: 0.04 }),
  tickHi: () => { tone(1900, 0, 0.05, { type: "square", vol: 0.07 }); },
  timeUp: () => { chord([196, 247, 294], 0, 0.9, { type: "sawtooth", vol: 0.06 }); noise(0, 0.6, { vol: 0.1, freq: 400, q: 0.5, type: "lowpass" }); },
  steal: () => { noise(0, 0.35, { vol: 0.12, freq: 2500, q: 2 }); tone(400, 0, 0.35, { type: "sawtooth", vol: 0.06, slide: 900 }); },
  special: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.06, 0.3, { type: "triangle", vol: 0.12 })); },
  leader: () => { chord([523, 659, 784], 0, 0.18, { type: "triangle", vol: 0.12 }); chord([698, 880, 1047], 0.18, 0.4, { type: "triangle", vol: 0.12 }); },
  count: () => tone(660, 0, 0.18, { type: "triangle", vol: 0.2 }),
  go: () => { chord([523, 784, 1047], 0, 0.6, { type: "triangle", vol: 0.16 }); noise(0, 0.4, { vol: 0.06, freq: 5000 }); },
  wheelTick: () => { tone(2200, 0, 0.025, { type: "square", vol: 0.05 }); noise(0, 0.03, { vol: 0.05, freq: 4000, q: 4 }); },
  wheelStop: () => { tone(784, 0, 0.12, { type: "triangle", vol: 0.2 }); tone(1047, 0.1, 0.12, { type: "triangle", vol: 0.2 }); chord([1319, 1568, 2093], 0.2, 0.6, { type: "triangle", vol: 0.12 }); },
  bonus: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.25, { type: "triangle", vol: 0.16 })); [0, 0.12, 0.24, 0.36].forEach((s) => noise(0.3 + s, 0.15, { vol: 0.05, freq: 6000 + Math.random() * 2000, q: 5 })); },
  whoosh: () => noise(0, 0.45, { vol: 0.12, freq: 900, q: 0.7 }),
  drumroll: () => { for (let i = 0; i < 26; i++) noise(i * 0.055, 0.06, { vol: 0.05 + i * 0.004, freq: 180 + i * 6, q: 1.2, type: "lowpass" }); tone(98, 1.4, 0.5, { type: "sine", vol: 0.25 }); noise(1.4, 0.5, { vol: 0.12, freq: 5000, q: 0.6 }); },
  sent: () => { tone(880, 0, 0.07, { type: "triangle", vol: 0.14 }); tone(1320, 0.06, 0.1, { type: "triangle", vol: 0.12 }); },
  buzz: () => { tone(220, 0, 0.18, { type: "sawtooth", vol: 0.12 }); tone(330, 0, 0.18, { type: "square", vol: 0.06 }); },
  cardWin: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.06, 0.4, { type: "triangle", vol: 0.14 })); chord([2637, 3136], 0.26, 0.6, { vol: 0.05 }); for (let i = 0; i < 8; i++) noise(0.1 + i * 0.06, 0.1, { vol: 0.04, freq: 7000 + Math.random() * 3000, q: 6 }); },
  cash: () => { noise(0, 0.08, { vol: 0.14, freq: 2500, q: 1.5 }); tone(1568, 0.08, 0.5, { type: "square", vol: 0.05 }); tone(2093, 0.08, 0.6, { type: "triangle", vol: 0.12 }); tone(2637, 0.14, 0.7, { type: "sine", vol: 0.1 }); for (let i = 0; i < 6; i++) noise(0.18 + i * 0.05, 0.08, { vol: 0.05, freq: 5000 + i * 600, q: 8 }); },
  prizeShow: () => { [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.6, { type: "sine", vol: 0.1 })); chord([523, 784, 1047], 0.55, 1.4, { type: "triangle", vol: 0.08 }); noise(0.5, 1.2, { vol: 0.04, freq: 8000, q: 0.5 }); },
  streak: () => { noise(0, 0.5, { vol: 0.1, freq: 1200, q: 0.6 }); [440, 554, 659, 880].forEach((f, i) => tone(f, 0.1 + i * 0.05, 0.25, { type: "sawtooth", vol: 0.05 })); },
  join: () => { tone(988, 0, 0.1, { vol: 0.15 }); tone(1319, 0.08, 0.18, { vol: 0.15 }); },
  winner: () => {
    const seq = [[523, 0], [523, 0.15], [523, 0.3], [659, 0.45], [784, 0.75], [659, 0.95], [784, 1.1]];
    seq.forEach(([f, s]) => tone(f, s, 0.22, { type: "triangle", vol: 0.18 }));
    chord([523, 659, 784, 1047], 1.3, 1.4, { type: "triangle", vol: 0.12 });
    for (let i = 0; i < 14; i++) noise(1.3 + i * 0.08, 0.12, { vol: 0.05, freq: 2000 + Math.random() * 3000, q: 3 });
  },
};

export function sfx(name) {
  if (!settings.fx) return;
  try { FX[name]?.(); } catch (e) { console.warn(e); }
}

/* ---------- music ---------- */
function musicVol() { return Math.min(1, settings.musicVolume * (ducked ? 0.35 : 1)); }
export function applyVolumes() {
  if (music) music.volume = musicVol();
  if (fxGain) fxGain.gain.value = settings.fxVolume;
}
export function startMusic(key) {
  stopMusic();
  if (!TRACKS[key]) return;
  musicKey = key; music = new Audio(TRACKS[key].file); music.loop = true; music.volume = musicVol();
  music.play().catch(() => {});
}
export function stopMusic() { if (music) { music.pause(); music = null; } musicKey = null; }
export function toggleMusic(key) { if (music && !music.paused) { music.pause(); return false; } if (music) { music.play().catch(() => {}); return true; } startMusic(key); return !!music; }
export function isMusicOn() { return !!music && !music.paused; }
export function duck(on) { ducked = on; applyVolumes(); }
export function previewTrack(key) {
  stopPreview();
  if (!TRACKS[key]) return;
  const p = new Audio(TRACKS[key].file); preview = p; p.volume = Math.max(0.2, settings.musicVolume); p.play().catch(() => {});
  setTimeout(() => stopPreview(p), 12000);
}
export function stopPreview(p) { if (preview && (!p || p === preview)) { preview.pause(); preview = null; } }

// Victory theme on the winner screen (once, not looped). Respects the music volume.
let fanfare = null;
export function playFanfare() {
  try { fanfare?.pause(); fanfare = new Audio("audio/victoryFanfare.mp3"); fanfare.volume = Math.min(1, Math.max(0.15, settings.musicVolume)); fanfare.play().catch(() => {}); } catch {}
}
export function stopFanfare() { fanfare?.pause(); fanfare = null; }
