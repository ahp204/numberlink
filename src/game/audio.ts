/**
 * Procedural Web Audio synthesizer for Connection:
 * - Zero external audio assets needed (works offline & hermetically)
 * - Gentle background music loop for Menu and Gameplay
 * - Crisp tactile SFX: over, click/step, unlock (pair connected), kick (star pop), tada (level complete), swosh
 */
class ConnectionAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = false;
  private unlocked = false;
  private loopTimer: number | null = null;
  private currentLoop: 'menu' | 'game' | null = null;
  private loopStep = 0;
  private listeners = new Set<() => void>();

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isMusicEnabled(): boolean {
    return this.enabled && this.musicEnabled;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  unlock(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (this.enabled && this.musicEnabled && this.currentLoop && this.loopTimer === null) {
      this.startLoopScheduler();
    }
    this.notify();
    return true;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on) {
      this.musicEnabled = true;
    }
    if (!on) {
      this.stopLoopScheduler();
    } else if (this.currentLoop && this.unlocked && this.musicEnabled) {
      this.startLoopScheduler();
    }
    this.notify();
  }

  setMusicEnabled(on: boolean): void {
    this.musicEnabled = on;
    if (on && !this.enabled) {
      this.enabled = true;
    }
    if (!on) {
      this.stopLoopScheduler();
    } else if (this.currentLoop && this.unlocked && this.enabled) {
      this.startLoopScheduler();
    }
    this.notify();
  }

  toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  toggleMusic(): boolean {
    this.setMusicEnabled(!this.isMusicEnabled());
    return this.isMusicEnabled();
  }

  setMusicMode(mode: 'menu' | 'game' | null): void {
    if (this.currentLoop === mode) return;
    this.currentLoop = mode;
    this.loopStep = 0;
    this.stopLoopScheduler();
    if (mode && this.enabled && this.musicEnabled && this.unlocked) {
      this.startLoopScheduler();
    }
  }

  private stopLoopScheduler(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private startLoopScheduler(): void {
    this.stopLoopScheduler();
    if (!this.currentLoop || !this.enabled || !this.musicEnabled) return;

    // Gentle marimba/pluck loop inspired by casual puzzle acoustics
    const menuNotes = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99];
    const gameNotes = [392.0, 493.88, 587.33, 523.25, 440.0, 523.25, 659.25, 587.33];

    this.loopTimer = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled || !this.unlocked || !this.currentLoop) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const seq = this.currentLoop === 'menu' ? menuNotes : gameNotes;
      const freq = seq[this.loopStep % seq.length];
      this.loopStep++;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.currentLoop === 'menu' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.025, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    }, 460);
  }

  playStep(): void {
    if (!this.enabled || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 360 + Math.random() * 50;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.045);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playUnlock(): void {
    if (!this.enabled || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playKick(): void {
    if (!this.enabled || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playTada(): void {
    if (!this.enabled || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  playSwosh(): void {
    if (!this.enabled || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.12);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  destroy(): void {
    this.stopLoopScheduler();
    this.currentLoop = null;
  }
}

export const soundEngine = new ConnectionAudioEngine();
