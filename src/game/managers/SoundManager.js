// All audio in this game is synthesized at runtime with the Web Audio API.
// This avoids shipping/loading external binary asset files while still
// providing full SFX + looping background music support.
import { MOOD_MUSIC } from '../utils/Constants.js';

export default class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicTimer = null;
    this.muted = false;
    this._unlocked = false;
    this.currentMood = 'neutral';
  }

  // Must be called after a user gesture (browser autoplay policy).
  unlock() {
    if (this._unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.25;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.55;
    this.sfxGain.connect(this.masterGain);

    this._unlocked = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : 0.8;
    }
  }

  _tone(freq, duration, { type = 'sine', gain = 0.3, destination, sweepTo, delay = 0 } = {}) {
    if (!this.ctx) return;
    const dest = destination || this.sfxGain;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (sweepTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, sweepTo), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  _noiseBurst(duration, { gain = 0.2, delay = 0 } = {}) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playJump() {
    this._tone(420, 0.18, { type: 'square', gain: 0.22, sweepTo: 760 });
  }

  playDoubleJump() {
    this._tone(520, 0.16, { type: 'square', gain: 0.2, sweepTo: 900 });
  }

  playCoin() {
    this._tone(880, 0.09, { type: 'triangle', gain: 0.25, sweepTo: 1400 });
    this._tone(1320, 0.12, { type: 'triangle', gain: 0.18, delay: 0.05 });
  }

  playAttack() {
    this._tone(220, 0.08, { type: 'sawtooth', gain: 0.2, sweepTo: 120 });
    this._noiseBurst(0.08, { gain: 0.12 });
  }

  playHit() {
    this._tone(160, 0.22, { type: 'sawtooth', gain: 0.28, sweepTo: 60 });
    this._noiseBurst(0.15, { gain: 0.18 });
  }

  playEnemyDeath() {
    this._tone(300, 0.2, { type: 'square', gain: 0.22, sweepTo: 80 });
  }

  playShieldGain() {
    this._tone(660, 0.14, { type: 'sine', gain: 0.24, sweepTo: 1100 });
    this._tone(990, 0.18, { type: 'sine', gain: 0.16, delay: 0.06 });
  }

  playShieldBreak() {
    this._tone(500, 0.12, { type: 'triangle', gain: 0.22, sweepTo: 220 });
    this._noiseBurst(0.1, { gain: 0.1 });
  }

  playMoodChange() {
    this._tone(700, 0.1, { type: 'sine', gain: 0.15, sweepTo: 900 });
  }

  playPowerUp() {
    this._tone(500, 0.1, { type: 'triangle', gain: 0.22, sweepTo: 1000 });
    this._tone(750, 0.14, { type: 'triangle', gain: 0.18, delay: 0.08, sweepTo: 1300 });
  }

  playBossAlert() {
    [220, 220, 330].forEach((f, i) => {
      this._tone(f, 0.3, { type: 'sawtooth', gain: 0.24, delay: i * 0.22 });
    });
  }

  playGameOver() {
    if (!this.ctx) return;
    [440, 370, 300, 220].forEach((f, i) => {
      this._tone(f, 0.35, { type: 'sawtooth', gain: 0.22, delay: i * 0.18 });
    });
  }

  // Ascending triumphant fanfare played once when the player reaches the
  // goal flag (LEVEL COMPLETE), distinct from the descending playGameOver().
  playLevelComplete() {
    if (!this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.28, { type: 'triangle', gain: 0.26, delay: i * 0.12 });
    });
    this._tone(1046.5, 0.5, { type: 'sine', gain: 0.18, delay: 0.5 });
  }

  playStart() {
    [440, 660, 880].forEach((f, i) => {
      this._tone(f, 0.15, { type: 'triangle', gain: 0.2, delay: i * 0.09 });
    });
  }

  // Simple looping melody built from a small note pattern, scheduled
  // continually via setInterval while music is enabled. The pattern,
  // tempo, and waveform all come from MOOD_MUSIC[this.currentMood], so
  // switching moods changes the music's character live (see setMood()).
  // No separate audio files exist in this project - see Constants.js
  // MOOD_MUSIC for where to plug in real per-mood tracks later; only
  // _musicStep()/setMood() would need to change to use HTMLAudio/decoded
  // buffers instead of oscillators.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this._scheduleMusicLoop();
  }

  _scheduleMusicLoop() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    const cfg = MOOD_MUSIC[this.currentMood] || MOOD_MUSIC.neutral;
    let step = this._musicStep || 0;
    const playStep = () => {
      if (!this.ctx) return;
      const freq = cfg.pattern[step % cfg.pattern.length];
      this._tone(freq, cfg.bpmMs / 1000 * 0.9, { type: cfg.waveform, gain: 0.12, destination: this.musicGain });
      this._tone(freq / 2, cfg.bpmMs / 1000 * 1.1, { type: cfg.waveform, gain: 0.06, destination: this.musicGain });
      step++;
      this._musicStep = step;
    };
    playStep();
    this.musicTimer = setInterval(playStep, cfg.bpmMs);
  }

  // Called by GameScene whenever the live detected mood changes. Swaps
  // which note pattern/tempo/waveform the ALREADY-RUNNING music loop
  // reads on its next step - this never stops the AudioContext, never
  // restarts the game, and never reloads the Phaser scene, it just
  // reschedules the same setInterval loop with new timing/notes so the
  // transition is audible within roughly one bar.
  setMood(mood) {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    if (this.musicTimer) this._scheduleMusicLoop();
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  destroy() {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}
