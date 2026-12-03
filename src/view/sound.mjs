/** Frame offsets in the lossless 48 kHz audio sprite, with a 4 ms guard between clips. */
const SAMPLE_RATE = 48000;
const CLIPS = {
  move:    [0, 23257, 0.35],
  pickup1: [23449, 8932, 1],
  pickup2: [32573, 5454, 1],
  pickup3: [38219, 15117, 1],
  deliver: [53528, 8983, 1],
  crate:   [62703, 24000, 0.486],
  blocked: [86895, 6502, 1],
  hit:     [93589, 4438, 1],
  loop:    [98219, 14948, 1],
  win:     [113359, 90001, 1],
  click:   [203552, 5435, 1],
  coin:    [209179, 34560, 1],
  combo:   [243931, 120000, 1],
  wall:    [364123, 24000, 1],
  spawn:   [388315, 33708, 0.841],
  star:    [422215, 101565, 0.8]
};
const AUDIO_URL = new URL('../../assets/audio/snack-cues.flac', import.meta.url);
const HAPTICS = { eat: 8, deliver: 10, crate: 22, blocked: 15, hit: 45, loop: 45, win: 35, wall: 28 };

// Used for cues without an original mapping and while the sample bank is unavailable.
const FALLBACK = {
  ready: [580, 830, 0.13], move: [190, 260, 0.07], eat: [420, 590, 0.10],
  deliver: [340, 500, 0.13], crate: [540, 980, 0.21], wave: [392, 587, 0.15],
  spawn: [420, 520, 0.11], wall: [140, 70, 0.22], blocked: [180, 125, 0.11],
  hit: [220, 82, 0.23], loop: [165, 68, 0.26], win: [523, 1046, 0.42],
  click: [620, 740, 0.045], coin: [988, 1318, 0.15], combo: [540, 960, 0.15],
  star: [695, 1480, 0.23]
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.output = null;
    this.bank = null;
    this.loading = false;
    this.retryAfter = 0;
    this.nextPickup = 0;
    this.nextDelivery = 0;
    this.musicOn = true;
    this.on = true;
    this.haptics = true;
  }

  setMusicOn(value) {
    this.musicOn = !!value;
  }

  unlock() {
    if (!this.on) return;
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio || navigator.userActivation?.hasBeenActive === false) return;
      try { this.ctx = new Audio(); } catch { return; }
    }
    if (!this.output) {
      this.output = this.ctx.createGain();
      this.output.gain.value = 0.7;
      this.output.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.bank && !this.loading && performance.now() >= this.retryAfter) this.loadBank();
  }

  async loadBank() {
    this.loading = true;
    try {
      const response = await fetch(AUDIO_URL);
      if (!response.ok) throw new Error('Audio bank unavailable');
      this.bank = await this.ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      this.retryAfter = performance.now() + 60000;
    } finally {
      this.loading = false;
    }
  }

  setOn(value) {
    this.on = !!value;
    if (!this.on && this.output) {
      // Voices already playing finish silently, even if the user immediately enables audio again.
      this.output.disconnect();
      this.output = null;
      this.nextPickup = this.nextDelivery = 0;
    }
  }

  vibrate(ms = 12) {
    if (this.haptics && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch {}
    }
  }

  cue(name, count = 0) {
    if (HAPTICS[name]) this.vibrate(HAPTICS[name]);
    if (!this.on) return;
    this.unlock();
    if (this.ctx?.state !== 'running') return;

    const now = this.ctx.currentTime;
    let sample = name;
    let rate = 1;
    if (name === 'eat') {
      if (now < this.nextPickup) return;
      this.nextPickup = now + 0.060;
      const choice = Math.random();
      sample = choice > 0.6 ? 'pickup1' : choice > 0.3 ? 'pickup2' : 'pickup3';
    } else if (name === 'deliver') {
      if (now < this.nextDelivery) return;
      this.nextDelivery = now + 0.048;
      rate = Math.min(2.5, 0.8 + 0.05 * count);
    } else if (name === 'combo') {
      rate = Math.min(2.5, 0.8 + 0.10 * count);
    } else if (name === 'spawn') {
      rate = 0.9;
    }
    const clip = CLIPS[sample];
    if (!clip || !this.bank) {
      this.playTone(name, rate);
      return;
    }
    const [offset, frames, level] = clip;
    const voice = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    voice.buffer = this.bank;
    voice.playbackRate.value = rate;
    gain.gain.value = level;
    voice.connect(gain);
    gain.connect(this.output);
    voice.onended = () => { voice.disconnect(); gain.disconnect(); };
    voice.start(now, offset / SAMPLE_RATE, frames / SAMPLE_RATE);
  }

  playTone(name, rate) {
    const tone = FALLBACK[name];
    if (!tone) return;
    const [start, end, seconds] = tone;
    const now = this.ctx.currentTime;
    const voice = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    voice.type = name === 'hit' || name === 'loop' ? 'triangle' : 'sine';
    voice.frequency.setValueAtTime(start * rate, now);
    voice.frequency.exponentialRampToValueAtTime(end * rate, now + seconds);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    voice.connect(gain);
    gain.connect(this.output);
    voice.onended = () => { voice.disconnect(); gain.disconnect(); };
    voice.start(now);
    voice.stop(now + seconds);
  }
}
