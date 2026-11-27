// Tiny synthesized sound effects, no audio files: every sound is an
// oscillator envelope built with the Web Audio API, so the game stays
// fully offline. Created lazily on the first user gesture.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  unlock() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(this.context.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  jump() {
    this.tone(320, 0.14, 'square', 0.07, 640);
  }

  coin() {
    this.tone(880, 0.09, 'sine', 0.1);
    setTimeout(() => this.tone(1320, 0.12, 'sine', 0.1), 70);
  }

  feather() {
    this.tone(660, 0.1, 'triangle', 0.1, 990);
    setTimeout(() => this.tone(990, 0.1, 'triangle', 0.1, 1480), 80);
    setTimeout(() => this.tone(1480, 0.16, 'triangle', 0.09), 160);
  }

  thud() {
    this.tone(160, 0.18, 'sawtooth', 0.14, 70);
  }

  alarm() {
    this.tone(520, 0.12, 'square', 0.08, 780);
    setTimeout(() => this.tone(780, 0.12, 'square', 0.08, 520), 130);
  }

  caught() {
    this.tone(392, 0.22, 'sawtooth', 0.12, 196);
    setTimeout(() => this.tone(311, 0.24, 'sawtooth', 0.12, 155), 200);
    setTimeout(() => this.tone(233, 0.5, 'sawtooth', 0.12, 98), 420);
  }

  escaped() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.22, 'triangle', 0.11), i * 130);
    });
  }
}
