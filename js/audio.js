import { G, clamp } from './util.js';
import { hourF } from './state.js';

const PENT_DAY = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const PENT_NIGHT = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

let ctx = null;
let musicGain = null;
let sfxGain = null;
let rainGain = null;
let padGain = null;
let nextNoteTime = 0;
let stepIdx = 0;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  musicGain = ctx.createGain();
  sfxGain = ctx.createGain();
  musicGain.connect(ctx.destination);
  sfxGain.connect(ctx.destination);

  // gentle warm pad
  const padOsc1 = ctx.createOscillator();
  const padOsc2 = ctx.createOscillator();
  const padFilt = ctx.createBiquadFilter();
  padGain = ctx.createGain();
  padOsc1.type = 'sine';
  padOsc2.type = 'triangle';
  padOsc1.frequency.value = 130.81;
  padOsc2.frequency.value = 196.0;
  padFilt.type = 'lowpass';
  padFilt.frequency.value = 340;
  padGain.gain.value = 0.04;
  padOsc1.connect(padFilt);
  padOsc2.connect(padFilt);
  padFilt.connect(padGain);
  padGain.connect(musicGain);
  padOsc1.start();
  padOsc2.start();

  // soft rain noise loop
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.05 * white) / 1.05;
    data[i] = last * 2.2;
  }
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = buf;
  noiseSrc.loop = true;
  const rainFilt = ctx.createBiquadFilter();
  rainFilt.type = 'bandpass';
  rainFilt.frequency.value = 950;
  rainFilt.Q.value = 0.6;
  rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  noiseSrc.connect(rainFilt);
  rainFilt.connect(rainGain);
  rainGain.connect(sfxGain);
  noiseSrc.start();

  applyVolumes();
  return ctx;
}

function applyVolumes() {
  if (!ctx || !G.state) return;
  const m = clamp(G.state.settings.music ?? 0.5, 0, 1);
  const s = clamp(G.state.settings.sfx ?? 0.8, 0, 1);
  const t = ctx.currentTime;
  musicGain.gain.setTargetAtTime(m * 0.28, t, 0.08);
  sfxGain.gain.setTargetAtTime(s * 0.45, t, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, target = 'sfx', slideTo = null) {
  if (!ctx || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  filt.type = 'lowpass';
  filt.frequency.value = target === 'music' ? 1100 : 2400;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.03, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(filt);
  filt.connect(g);
  g.connect(target === 'music' ? musicGain : sfxGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, freq, vol = 0.1) {
  if (!ctx || ctx.state !== 'running') return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(filt);
  filt.connect(g);
  g.connect(sfxGain);
  src.start();
}

export const audio = {
  unlock() {
    const c = ensureCtx();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    applyVolumes();
  },
  setVolumes() {
    applyVolumes();
  },
  sfx(name) {
    if (!ctx || ctx.state !== 'running') return;
    switch (name) {
      case 'click': tone(540, 0.06, 'sine', 0.09, 0, 'sfx', 680); break;
      case 'step': noiseBurst(0.045, 420, 0.035); break;
      case 'till': noiseBurst(0.09, 260, 0.12); tone(140, 0.08, 'triangle', 0.08, 0, 'sfx', 95); break;
      case 'plant': tone(392, 0.09, 'sine', 0.1, 0, 'sfx', 523); break;
      case 'water': noiseBurst(0.16, 1300, 0.09); tone(580, 0.12, 'sine', 0.05, 0.03, 'sfx', 740); break;
      case 'harvest': tone(523, 0.09, 'sine', 0.12, 0); tone(659, 0.12, 'sine', 0.12, 0.06); break;
      case 'pickup': tone(587, 0.08, 'triangle', 0.11, 0, 'sfx', 784); break;
      case 'shake': noiseBurst(0.18, 700, 0.08); tone(220, 0.12, 'triangle', 0.06, 0, 'sfx', 180); break;
      case 'rock': tone(320, 0.07, 'square', 0.06, 0, 'sfx', 160); noiseBurst(0.06, 1500, 0.08); break;
      case 'craft': tone(440, 0.09, 'triangle', 0.11, 0); tone(554, 0.09, 'triangle', 0.11, 0.08); tone(659, 0.16, 'sine', 0.12, 0.16); break;
      case 'cook': noiseBurst(0.14, 1100, 0.07); tone(493, 0.12, 'sine', 0.1, 0.04); tone(659, 0.18, 'sine', 0.11, 0.12); break;
      case 'coin': tone(987, 0.08, 'sine', 0.12, 0); tone(1318, 0.18, 'sine', 0.12, 0.06); break;
      case 'quack': tone(460, 0.07, 'sawtooth', 0.07, 0, 'sfx', 330); tone(430, 0.09, 'sawtooth', 0.07, 0.09, 'sfx', 310); break;
      case 'quest': tone(523, 0.12, 'sine', 0.12, 0); tone(659, 0.12, 'sine', 0.12, 0.1); tone(784, 0.14, 'sine', 0.13, 0.2); tone(1046, 0.28, 'sine', 0.14, 0.32); break;
      case 'heart': tone(659, 0.11, 'sine', 0.1, 0); tone(880, 0.18, 'sine', 0.11, 0.09); break;
      case 'door': tone(240, 0.12, 'triangle', 0.09, 0, 'sfx', 310); break;
      case 'splash': noiseBurst(0.2, 1150, 0.1); tone(420, 0.15, 'sine', 0.06, 0.02, 'sfx', 600); break;
      case 'error': tone(220, 0.12, 'triangle', 0.1, 0, 'sfx', 170); break;
    }
  },
  update() {
    if (!ctx || ctx.state !== 'running' || !G.state) return;
    const t = ctx.currentTime;
    const raining = G.world?.weather === 'rain' && !G.inside;
    if (rainGain) rainGain.gain.setTargetAtTime(raining ? 0.14 : 0, t, 0.4);
    const h = hourF();
    const isNight = h >= 20 || h < 6;
    if (padGain) padGain.gain.setTargetAtTime(G.inside ? 0.025 : 0.04, t, 0.5);
    if (t >= nextNoteTime) {
      const scale = isNight ? PENT_NIGHT : PENT_DAY;
      const idx = (stepIdx * 3 + Math.floor(Math.random() * 3)) % scale.length;
      const freq = scale[idx] * (isNight && Math.random() < 0.35 ? 0.5 : 1);
      tone(freq, isNight ? 1.5 : 1.15, 'sine', isNight ? 0.07 : 0.09, 0, 'music');
      if (stepIdx % 4 === 0) {
        tone(scale[0] * 0.5, 1.8, 'triangle', 0.045, 0.08, 'music');
      }
      stepIdx++;
      nextNoteTime = t + (isNight ? 0.95 : 0.72) + Math.random() * 0.65;
    }
  },
};

G.audio = audio;
