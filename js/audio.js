// Lightweight procedural Web Audio synthesizer for crisp arcade feedback

(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    playTone(freq, duration, type = "sine", volume = 0.12, slideTo = null, delay = 0) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    eat(combo = 1) {
      const pitchBoost = Math.min(combo - 1, 6) * 55;
      this.playTone(440 + pitchBoost, 0.11, "triangle", 0.14, 620 + pitchBoost);
      this.playTone(660 + pitchBoost, 0.09, "sine", 0.08, 880 + pitchBoost, 0.04);
    }

    bonus() {
      this.playTone(587.33, 0.1, "triangle", 0.14, null, 0);
      this.playTone(783.99, 0.1, "triangle", 0.14, null, 0.07);
      this.playTone(1046.5, 0.2, "sine", 0.15, 1174.66, 0.14);
    }

    levelClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.16, "triangle", 0.14, null, idx * 0.08);
      });
    }

    crash() {
      this.playTone(210, 0.24, "sawtooth", 0.12, 68);
      this.playTone(145, 0.28, "square", 0.07, 52, 0.05);
    }

    click() {
      this.playTone(520, 0.045, "sine", 0.06, 640);
    }
  }

  global.SnakeAudio = new SoundEngine();
})(window);
