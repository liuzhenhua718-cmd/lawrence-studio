// Procedural Web Audio API Soundscape for UKIYO — BEYOND THE WINDOW (Phase 01: Kyoto in Snow)
// Default muted; zero external audio files. Synthesizes quiet winter wind, soft wood shoji glide,
// warm window lantern chime, and gentle snow-shake brush.

export class SnowAudioSystem {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
    this.windGain = null;
    this.windFilter = null;
    this.waterFilter = null;
    this.noiseBuffer = null;
    this.lastSlideTime = 0;
    this.worldId = 'kyoto';
  }

  setWorld(id) {
    this.worldId = id;
    if (!this.ctx || !this.waterFilter) return;
    const now = this.ctx.currentTime;
    const freqMap = { kyoto: 260, sakura: 460, autumn: 340, wave: 680 };
    const gainMap = { kyoto: 0.16, sakura: 0.13, autumn: 0.15, wave: 0.24 };
    this.waterFilter.frequency.setTargetAtTime(freqMap[id] ?? 260, now, 0.35);
    if (this.windGain) this.windGain.gain.setTargetAtTime(gainMap[id] ?? 0.16, now, 0.35);
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(ctx.destination);

    // Reusable 3-second soft pink-tinted noise buffer
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.6;
    }
    this.noiseBuffer = buf;

    // Quiet Kyoto snowy night ambient wind + distant canal murmur
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 1.4;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.16;

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();

    // Soft canal water hush layer
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = buf;
    waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.value = this.worldId === 'sakura' ? 460 : 260;
    this.waterFilter = waterFilter;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.08;
    waterSrc.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(this.master);
    waterSrc.start();

    return ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    const ctx = this._ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0001, now, 0.25);
    return this.enabled;
  }

  update(time) {
    if (!this.enabled || !this.windFilter || !this.ctx) return;
    const baseMap = { kyoto: 300, sakura: 420, autumn: 340, wave: 520 };
    const base = baseMap[this.worldId] ?? 300;
    const swell = base + Math.sin(time * 0.35) * 85 + Math.cos(time * 0.19) * 45;
    this.windFilter.frequency.setTargetAtTime(swell, this.ctx.currentTime, 0.2);
  }

  // Gentle wooden sliding-track sound when moving shoji screens
  playShojiSlide(velocity = 0.5) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSlideTime < 0.09) return;
    this.lastSlideTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 620 + Math.min(400, velocity * 300);
    bp.Q.value = 3.2;

    const g = this.ctx.createGain();
    const peak = Math.min(0.14, 0.045 + velocity * 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 2.0, 0.25);
  }

  // Soft warm wooden latch / hearth chime when lighting a Kyoto machiya window
  playWindowLight(isLit) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = isLit ? 523.25 : 392.0; // C5 warm on, G4 soft off
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (isLit ? 1.006 : 0.992), now + 0.35);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0006, now + 0.48);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  // Soft crisp snow-brush when tapping a pine tree
  playSnowShake() {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 1.8, 0.36);
  }

  // Soft spring petal-breeze rustle + delicate Japanese glass furin wind-chime overtone
  playSakuraGust() {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.065, now + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.44);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    src.start(now, Math.random() * 1.6, 0.48);

    // Subtle pentatonic glass chime shimmer (D6 / E6 / A6)
    const freqs = [1174.66, 1318.51, 1567.98, 1760.0];
    const f = freqs[Math.floor(Math.random() * freqs.length)];
    const osc = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + 0.03);
    cg.gain.setValueAtTime(0.0005, now + 0.03);
    cg.gain.linearRampToValueAtTime(0.036, now + 0.05);
    cg.gain.exponentialRampToValueAtTime(0.0003, now + 0.85);
    osc.connect(cg);
    cg.connect(this.master);
    osc.start(now + 0.03);
    osc.stop(now + 0.88);
  }

  // Delicate Japanese water-drop / shishi-odoshi plink when tapping the canal
  playWaterRipple(pitch = 1.0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = 640 * pitch;
    osc.frequency.setValueAtTime(f * 0.86, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.28);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.34);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  // Soft wooden geta / crane call micro-chime
  playSoftBell(freq = 784) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 0.42);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  // Hand-blown Edo glass furin bell with crystalline inharmonic partials
  playFurinChime(worldId = this.worldId) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const baseMap = { kyoto: 1567.98, sakura: 1760.0, autumn: 1318.51, wave: 1479.98 };
    const f0 = (baseMap[worldId] ?? 1567.98) * (0.985 + Math.random() * 0.03);
    for (const [ratio, amp, dur] of [[1.0, 0.055, 1.35], [2.74, 0.022, 0.65], [4.95, 0.008, 0.28]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * ratio, now);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.00025, now + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    }
  }

  // Warm bronze pagoda wind-bell (風鐸) / shrine suzu shimmer
  playTempleBell(pitch = 1.0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const f0 = 660 * pitch;
    for (const [ratio, amp, dur] of [[1.0, 0.058, 1.45], [2.01, 0.024, 0.85], [3.14, 0.011, 0.42]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * ratio, now);
      g.gain.setValueAtTime(0.0006, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0003, now + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }

  // Deep coastal wave surge + crisp white-foam spray hiss
  playWaveSurge(strength = 1.0) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(240, now);
    lp.frequency.exponentialRampToValueAtTime(820, now + 0.22);
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.95);
    lp.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * Math.min(1.4, strength), now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0006, now + 1.05);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 1.4, 1.1);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
