import { state } from './config.js';

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

export async function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch (_) {
      return false;
    }
  }
  return ctx.state === 'running';
}

export async function playBeep(freq = 1000, durationSec = 0.3, force = false) {
  if (!force) {
    const mode = state.soundMode;
    if (mode === 'none') return;
    if (state.deviceRole === 'tv' && mode === 'remote') return;
    if (state.deviceRole === 'remote' && mode === 'tv') return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch (_) {
      return;
    }
  }

  const dur = durationSec > 10 ? durationSec / 1000 : durationSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);

  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}
