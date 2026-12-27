/**
 * Procedural Web Audio synthesizer for Planet Bloom.
 * Zero external MP3 files required. Music is strictly OFF by default.
 */

class BloomAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicOn = false;
  private musicTimer: number | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private masterMusicGain: GainNode | null = null;
  private chordIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted() {
    return this.muted;
  }

  public playClick() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playBloom() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playDrop() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playPop() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public toggleLoFi(): boolean {
    if (this.musicOn) {
      this.stopLoFi();
      return false;
    }
    this.startLoFi();
    return true;
  }

  public startLoFi() {
    if (this.musicOn) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicOn = true;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.06, ctx.currentTime);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, ctx.currentTime);
    master.connect(filter);
    filter.connect(ctx.destination);
    this.masterMusicGain = master;

    // Gentle vinyl crackle buffer
    const bufSize = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const r = Math.random();
      data[i] = r > 0.9985 ? (Math.random() * 2 - 1) * 0.25 : (Math.random() * 2 - 1) * 0.015;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, ctx.currentTime);
    noise.connect(nGain);
    nGain.connect(master);
    noise.start();
    this.noiseNode = noise;

    // Warm botanical Rhodes chord loop (Fmaj7 - Em7 - Dm7 - Cmaj7)
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];

    const playChord = () => {
      if (!this.musicOn || !this.ctx || !this.masterMusicGain) return;
      const now = this.ctx.currentTime;
      const chord = chords[this.chordIndex % chords.length];
      this.chordIndex++;
      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.masterMusicGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        g.gain.setValueAtTime(0.001, now + idx * 0.08);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.45 : 0.22, now + idx * 0.08 + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
        osc.connect(g);
        g.connect(this.masterMusicGain);
        osc.start(now + idx * 0.08);
        osc.stop(now + 2.4);
      });
    };

    playChord();
    this.musicTimer = window.setInterval(playChord, 2500);
  }

  public stopLoFi() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.noiseNode) {
      try {
        this.noiseNode.stop();
        this.noiseNode.disconnect();
      } catch {
        // Ignore already stopped audio node
      }
      this.noiseNode = null;
    }
    if (this.masterMusicGain) {
      this.masterMusicGain.disconnect();
      this.masterMusicGain = null;
    }
  }
}

export const audioEngine = new BloomAudioEngine();
