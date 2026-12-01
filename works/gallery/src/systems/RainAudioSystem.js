/**
 * Procedural Web Audio API soundscape for Misty Jiangnan (画中听雨).
 * Zero external audio assets: synthesizes gentle spring rain, wind swells,
 * soft canal water lap, periodic wooden oar sculling, and delicate micro-foley.
 * Off by default; starts only on explicit user gesture.
 */
export class RainAudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.windGain = null;
    this.windFilter = null;
    this.enabled = false;
    this.activeWorld = true;
    this.oarTimer = null;
    this.oarPhase = 0;
  }

  _init() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.master = master;

    // 4-second looping pink-ish noise buffer for rain, water, and wind
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }
    }

    // Layer 1: Gentle misty spring rain (soft high-mid patter)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 950;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 4600;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.24;
    rainSrc.connect(rainHp).connect(rainLp).connect(rainGain).connect(master);
    rainSrc.start();

    // Layer 2: Soft canal water flow (warm low-mid murmur)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = buffer;
    waterSrc.loop = true;
    waterSrc.playbackRate.value = 0.72;
    const waterBp = ctx.createBiquadFilter();
    waterBp.type = 'bandpass';
    waterBp.frequency.value = 340;
    waterBp.Q.value = 0.9;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.20;
    waterSrc.connect(waterBp).connect(waterGain).connect(master);
    waterSrc.start();

    // Layer 3: Willow breeze / wind swell (modulated on willow drag)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    windSrc.playbackRate.value = 0.54;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 2.4;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.06;
    windSrc.connect(windFilter).connect(windGain).connect(master);
    windSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;

    // Gentle periodic wooden oar dip + distant water drip every ~3.4s
    this.oarTimer = setInterval(() => {
      if (!this.enabled || !this.activeWorld || !this.ctx || this.ctx.state !== 'running') return;
      this._playOarStroke();
    }, 3400);

    return true;
  }

  _playOarStroke() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Soft wooden creak + water swirl
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.42);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  toggle() {
    if (!this.enabled) {
      if (!this._init()) return false;
      this.enabled = true;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this._syncGain();
    } else {
      this.enabled = false;
      this._syncGain();
    }
    return this.enabled;
  }

  setWorldActive(active) {
    this.activeWorld = active;
    this._syncGain();
  }

  _syncGain() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const target = this.enabled && this.activeWorld ? 0.65 : 0.0001;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(target, now + 0.55);
  }

  pulseWind(strength = 0.5) {
    if (!this.enabled || !this.activeWorld || !this.ctx || !this.windGain) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(0.24, 0.08 + Math.abs(strength) * 0.20);
    this.windGain.gain.cancelScheduledValues(now);
    this.windGain.gain.setValueAtTime(Math.max(0.04, this.windGain.gain.value), now);
    this.windGain.gain.linearRampToValueAtTime(boost, now + 0.25);
    this.windGain.gain.exponentialRampToValueAtTime(0.06, now + 1.8);
    this.windFilter.frequency.cancelScheduledValues(now);
    this.windFilter.frequency.linearRampToValueAtTime(640, now + 0.25);
    this.windFilter.frequency.exponentialRampToValueAtTime(420, now + 1.8);
  }

  playDrop(pitch = 1.0) {
    if (!this.enabled || !this.activeWorld || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 760 * pitch;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.075);
    const gain = ctxGain(this.ctx, now, 0.045, 0.14);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playLanternGlow() {
    if (!this.enabled || !this.activeWorld || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.exponentialRampToValueAtTime(518, now + 0.45);
    const gain = ctxGain(this.ctx, now, 0.028, 0.48);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  dispose() {
    if (this.oarTimer) clearInterval(this.oarTimer);
    this.oarTimer = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

function ctxGain(ctx, now, peak, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(peak, now + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  return g;
}
