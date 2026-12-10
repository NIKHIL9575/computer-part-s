// Lightweight synthesized Web Audio API feedback (zero external audio dependencies)

const STORAGE_KEY = 'siliconiq_sound_enabled';

class SoundFX {
  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY);
    this.enabled = saved === null ? true : saved === 'true';
    this.ctx = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(STORAGE_KEY, String(this.enabled));
    if (this.enabled) this.playClick();
    return this.enabled;
  }

  playTone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(540, 0.06, 'triangle', 0.05);
  }

  playCorrect() {
    this.playTone(523.25, 0.14, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.09, 0.08);
    this.playTone(783.99, 0.24, 'sine', 0.10, 0.16);
  }

  playWrong() {
    this.playTone(230, 0.16, 'sawtooth', 0.05, 0);
    this.playTone(175, 0.24, 'sawtooth', 0.05, 0.12);
  }

  playTick() {
    this.playTone(880, 0.045, 'sine', 0.035);
  }

  playComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.26, 'triangle', 0.08, idx * 0.09);
    });
  }
}

export const soundFX = new SoundFX();
