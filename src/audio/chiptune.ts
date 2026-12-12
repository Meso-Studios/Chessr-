/**
 * Authentic 8-Bit Game Boy Web Audio Synthesizer (Pulse/Square + Triangle + Noise).
 */

class GameBoyAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) this.playCursor();
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainLevel = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playCursor() {
    this.playTone(660, 0.045, 'square', 0.06);
  }

  public playSelect() {
    this.playTone(523.25, 0.05, 'square', 0.07, 0);
    this.playTone(783.99, 0.06, 'square', 0.07, 0.045);
  }

  public playMove() {
    this.playTone(330, 0.055, 'square', 0.07, 0, 440);
  }

  public playCapture() {
    this.playTone(220, 0.06, 'square', 0.09, 0, 110);
    this.playTone(440, 0.08, 'triangle', 0.09, 0.05, 180);
  }

  public playShogunSlash() {
    this.playTone(880, 0.04, 'square', 0.08, 0, 220);
    this.playTone(587.33, 0.07, 'square', 0.08, 0.04, 146.83);
  }

  public playDoublePawn() {
    this.playTone(523.25, 0.05, 'square', 0.07, 0);
    this.playTone(659.25, 0.05, 'square', 0.07, 0.055);
    this.playTone(783.99, 0.07, 'square', 0.07, 0.11);
  }

  public playLifeline() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone(n, 0.07, 'square', 0.08, i * 0.055);
    });
  }

  public playTrade() {
    this.playTone(392, 0.06, 'square', 0.07, 0);
    this.playTone(523.25, 0.06, 'square', 0.07, 0.07);
    this.playTone(392, 0.06, 'square', 0.07, 0.14);
    this.playTone(659.25, 0.11, 'square', 0.08, 0.21);
  }

  public playPromotion() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.09, 'square', 0.09, i * 0.075);
    });
  }

  public playCheck() {
    this.playTone(740, 0.08, 'square', 0.09, 0);
    this.playTone(554.37, 0.1, 'square', 0.09, 0.09);
  }

  public playVictory() {
    const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.09, 0.18, 0.27, 0.42, 0.52];
    melody.forEach((n, i) => {
      this.playTone(n, i === melody.length - 1 ? 0.25 : 0.085, 'square', 0.09, times[i]);
    });
  }

  public playDefeat() {
    const melody = [392, 349.23, 311.13, 261.63];
    melody.forEach((n, i) => {
      this.playTone(n, i === melody.length - 1 ? 0.26 : 0.11, 'triangle', 0.1, i * 0.12);
    });
  }

  public playError() {
    this.playTone(170, 0.09, 'square', 0.08, 0, 120);
  }
}

export const gbAudio = new GameBoyAudio();
