/**
 * THE MIDNIGHT EXPRESS — Time-Synchronized WebAudio Corridor Engine
 * Strictly unlocked on first user gesture.
 * Driven by WorldTimeSystem:
 * - Rhythmic 1936 rail-joint clacks & carriage bass hum scale with |timeScale|
 * - Negative timeScale applies subtle low-pass reverse-time timbre
 * - Frozen timeScale === 0 fades the train and storm ambience within 0.4s
 */
export class CorridorAudioEngine {
  constructor(timeSystem) {
    this.timeSystem = timeSystem;
    this.ctx = null;
    this.master = null;
    this.trainBus = null;
    this.trainFilter = null;
    this.noiseBuffer = null;
    this.enabled = false;
    this.muted = false;
    this.clackAccum = 0;
    this.clackStep = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.enabled = true;
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(this.ctx.destination);
    this.stormBus = this.ctx.createGain();
    this.stormBus.connect(this.master);

    // Filtered train ambience bus
    this.trainFilter = this.ctx.createBiquadFilter();
    this.trainFilter.type = 'lowpass';
    this.trainFilter.frequency.value = 520;

    this.trainBus = this.ctx.createGain();
    this.trainBus.gain.value = 0.0001;
    this.trainBus.connect(this.trainFilter);
    this.trainFilter.connect(this.master);

    // Build reusable 2s pink-ish noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      data[i] = (b0 + b1 + b2 + w * 0.015) * 1.4;
    }

    // Continuous carriage low rumble
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;
    const rumbleFilt = this.ctx.createBiquadFilter();
    rumbleFilt.type = 'bandpass';
    rumbleFilt.frequency.value = 64;
    rumbleFilt.Q.value = 0.9;
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.42;
    rumble.connect(rumbleFilt);
    rumbleFilt.connect(rumbleGain);
    rumbleGain.connect(this.trainBus);
    rumble.start();

    // High steel air-rush bed
    const air = this.ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;
    const airFilt = this.ctx.createBiquadFilter();
    airFilt.type = 'bandpass';
    airFilt.frequency.value = 340;
    airFilt.Q.value = 0.7;
    const airGain = this.ctx.createGain();
    airGain.gain.value = 0.14;
    air.connect(airFilt);
    airFilt.connect(airGain);
    airGain.connect(this.trainBus);
    air.start();

    // Restrained 1936 Midnight Noir atmospheric chord pad (Dm9 low warm velvet resonance)
    this.noirBus = this.ctx.createGain();
    this.noirBus.gain.value = 0.018;
    const noirFilt = this.ctx.createBiquadFilter();
    noirFilt.type = 'lowpass';
    noirFilt.frequency.value = 310;
    this.noirBus.connect(noirFilt);
    noirFilt.connect(this.master);
    [73.42, 110.0, 174.61, 220.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.34 : 0.14;
      osc.connect(g);
      g.connect(this.noirBus);
      osc.start();
    });

    this.enabled = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  update(dt) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const scale = this.timeSystem ? this.timeSystem.timeScale : 1;
    const speed = Math.abs(scale);
    const now = this.ctx.currentTime;

    // Fade train ambience to 0 within ~0.4s when frozen
    const targetGain = speed < 0.02 ? 0.0001 : Math.min(0.65, 0.18 + speed * 0.24);
    this.trainBus.gain.setTargetAtTime(targetGain, now, 0.11);

    // Reverse time drops lowpass cutoff for eerie backwards pull
    const targetCutoff = scale < -0.05 ? 240 : 420 + speed * 260;
    this.trainFilter.frequency.setTargetAtTime(targetCutoff, now, 0.12);

    // Rhythmic 1936 track-joint double-clack: da-dum ... da-dum
    if (speed > 0.04) {
      this.clackAccum += dt * (0.85 + speed * 1.15);
      const pattern = [0.22, 0.62, 0.22, 0.95];
      const nextGap = pattern[this.clackStep % pattern.length];
      if (this.clackAccum >= nextGap) {
        this.clackAccum -= nextGap;
        this.clackStep++;
        this._playRailClack(scale < 0, Math.min(1.4, 0.55 + speed * 0.45));
      }
    }

    this.stormBus.gain.setTargetAtTime(this.timeSystem.frozen ? 0 : 1, now, 0.065);
    if (this.noirBus) {
      this.noirBus.gain.setTargetAtTime(this.timeSystem.frozen ? 0.008 : 0.020, now, 0.22);
    }
  }

  playThunder(delay = 0.27) {
    if (!this.ctx || this.muted || this.timeSystem.frozen) return;
    const now = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.playbackRate.value = 0.64;
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(530, now);
    lowpass.frequency.exponentialRampToValueAtTime(70, now + 1.52);
    const envelope = this.ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.89, now + 0.09);
    envelope.gain.exponentialRampToValueAtTime(0.24, now + 0.26);
    envelope.gain.exponentialRampToValueAtTime(0.51, now + 0.36);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
    source.connect(lowpass);
    lowpass.connect(envelope);
    envelope.connect(this.stormBus);
    source.start(now);
    source.stop(now + 2.6);
  }

  _playRailClack(reversed = false, intensity = 0.8) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = reversed ? 110 : 185 + Math.random() * 45;
    filt.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11 * intensity, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.trainBus);
    src.start(now, Math.random() * 1.4, 0.12);
  }

  playTick(volume = 0.35) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2400 + Math.random() * 180, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.018);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.28, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  playSplitFlap() {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < 6; i++) {
      setTimeout(() => this.playTick(0.24), i * 48);
    }
  }

  playLampToggle(turningOn) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp brass rotary switch click
    this.playTick(0.55);
    // 1930s filament buzz bursts
    const bursts = turningOn ? [0.06, 0.18, 0.34] : [0.04, 0.14];
    for (const offset of bursts) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 120;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 260;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.045, now + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    }
  }

  playDoorHinge(opening = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Brass latch click
    this.playTick(0.6);
    // Heavy walnut wood + brass hinge slide
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 132 : 168, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(opening ? 94 : 112, now + 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now + 0.05);
    g.gain.linearRampToValueAtTime(0.09, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now + 0.05);
    osc.stop(now + 0.75);
  }

  playBrassClick(pitch = 1.0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.032);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playSignal(index, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t=this.ctx.currentTime+delay, osc=this.ctx.createOscillator(), gain=this.ctx.createGain();
    osc.frequency.value=[392,466.16,587.33][index];
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.115,t+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.42);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t+.44);
  }

  playClueChime() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + i * 0.075);
      g.gain.linearRampToValueAtTime(0.085, now + i * 0.075 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.42);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.45);
    });
  }

  playCameraShutter() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    [0, 0.068].forEach((off, idx) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = idx === 0 ? 2200 : 1450;
      bp.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.linearRampToValueAtTime(0.24, now + off + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.055);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now + off, Math.random() * 0.8, 0.065);
    });
  }

  playStampThud() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playWaterDrop() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(1380, now + 0.065);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playRadioSweep(locked = false) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = locked ? 920 : 1850 + Math.random() * 650;
    bp.Q.value = locked ? 6.0 : 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(locked ? 0.06 : 0.12, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 1.1, 0.12);
    if (locked) this.playClueChime();
  }

  playHeartbeat() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.24].forEach((off, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 64 : 52, now + off);
      osc.frequency.exponentialRampToValueAtTime(30, now + off + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.15, now + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.18);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + off);
      osc.stop(now + off + 0.2);
    });
  }

  playSteamWhistle() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Authentic 1936 New York Central 3-chime brass locomotive steam whistle (D4 + F4 + A4) + steam hiss!
    [293.66, 349.23, 440.0].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 1.55);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 980;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.095 : 0.055, now + 0.14);
      g.gain.setValueAtTime(i === 0 ? 0.085 : 0.048, now + 1.10);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.8);
    });
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now, 0.1, 1.5);
    }
  }

  playHeavyBolt(step = 1) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195 + step * 35, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.24);
    this.playBrassClick(1.1 + step * 0.12);
  }

  playVaultBreach() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep iron vault groan + rushing temporal steam blast
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(76, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.35);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.32, now + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 1.5);
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1900, now + 0.75);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.12);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      src.start(now, 0, 1.4);
    }
  }
}
