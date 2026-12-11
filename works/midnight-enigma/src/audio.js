/**
 * Procedural 1936 Film Noir Web Audio Engine
 * - Starts strictly after user gesture (Sound toggle or interactive trigger)
 * - Rain ambiance modulated by scene (muffled indoors, rich outdoors)
 * - Smoky 1930s noir minor-9th jazz chord loop + walking upright bass + vinyl crackle (Act IV)
 * - Tactile foley: crimson door creak, clue discovery harmonic, gramophone needle scratch stop, letter rustle
 */
export class NoirAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.jazzGain = null;
    this.vinylGain = null;
    this.jazzPlaying = true;
    this.jazzTimer = null;
    this.jazzStep = 0;
    this.currentAct = 2;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    // 1. Rain & Distant Midnight City Rumble (Filtered Noise)
    const sampleRate = this.ctx.sampleRate;
    const rainLen = sampleRate * 4;
    const rainBuf = this.ctx.createBuffer(2, rainLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = rainBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < rainLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.045;
        b6 = w * 0.115926;
      }
    }

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1350;
    this.rainFilter.Q.value = 0.55;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.42;

    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Subtle deep nocturnal Manhattan rumble
    const cityOsc = this.ctx.createOscillator();
    cityOsc.type = 'sine';
    cityOsc.frequency.value = 54;
    const cityGain = this.ctx.createGain();
    cityGain.gain.value = 0.038;
    cityOsc.connect(cityGain);
    cityGain.connect(this.masterGain);
    cityOsc.start();

    // 2. Vintage 1936 Vinyl Crackle Loop (for Act IV Midnight Club)
    const vinylLen = sampleRate * 3;
    const vinylBuf = this.ctx.createBuffer(1, vinylLen, sampleRate);
    const vData = vinylBuf.getChannelData(0);
    for (let i = 0; i < vinylLen; i++) {
      const r = Math.random();
      vData[i] = r > 0.9986 ? (Math.random() * 0.45 - 0.22) : (Math.random() * 0.014 - 0.007);
    }
    const vinylSrc = this.ctx.createBufferSource();
    vinylSrc.buffer = vinylBuf;
    vinylSrc.loop = true;

    const vinylHP = this.ctx.createBiquadFilter();
    vinylHP.type = 'highpass';
    vinylHP.frequency.value = 1800;

    this.vinylGain = this.ctx.createGain();
    this.vinylGain.gain.value = 0.0001;
    vinylSrc.connect(vinylHP);
    vinylHP.connect(this.vinylGain);
    this.vinylGain.connect(this.masterGain);
    vinylSrc.start();

    // 3. Smoky 1936 Noir Jazz Quartet Bus (warm tone-shaped across all 4 acts!)
    this.jazzGain = this.ctx.createGain();
    this.jazzGain.gain.value = 0.0001;
    this.jazzLP = this.ctx.createBiquadFilter();
    this.jazzLP.type = 'lowpass';
    this.jazzLP.frequency.value = 1850;
    this.jazzGain.connect(this.jazzLP);
    this.jazzLP.connect(this.masterGain);

    // Pre-bake brushed snare / ride cymbal noise buffer for crisp jazz swing groove
    const brushLen = Math.floor(sampleRate * 0.35);
    this.brushBuf = this.ctx.createBuffer(1, brushLen, sampleRate);
    const bData = this.brushBuf.getChannelData(0);
    for (let i = 0; i < brushLen; i++) {
      bData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.08));
    }

    this._startJazzLoop();
  }

  _startJazzLoop() {
    // Rich 8-bar 1936 Midnight Manhattan Film Noir Jazz Quartet (Dm9 -> Gm9 -> C13 -> Fmaj9 -> Em7b5 -> A7b9 -> Dm9 -> A7#5)
    const chords = [
      [146.83, 174.61, 220.00, 261.63, 329.63], // Dm9
      [196.00, 233.08, 293.66, 349.23, 440.00], // Gm9
      [130.81, 196.00, 233.08, 293.66, 329.63], // C13
      [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
      [164.81, 196.00, 233.08, 293.66, 349.23], // Em7b5
      [110.00, 138.59, 196.00, 233.08, 277.18], // A7b9
      [146.83, 174.61, 220.00, 261.63, 329.63], // Dm9
      [110.00, 138.59, 174.61, 196.00, 261.63], // A7#5
    ];
    const bassWalk = [
      73.42, 87.31, 98.00, 103.83,
      98.00, 116.54, 110.00, 92.50,
      65.41, 82.41, 98.00, 92.50,
      87.31, 110.00, 98.00, 87.31,
      82.41, 98.00, 110.00, 116.54,
      110.00, 98.00, 87.31, 82.41,
      73.42, 87.31, 110.00, 103.83,
      110.00, 92.50, 87.31, 82.41,
    ];
    // Expressive D-minor blues noir muted trumpet / tenor sax melody (0 = smoky rest)
    const hornMelody = [
      440.00, 0, 523.25, 493.88,
      466.16, 440.00, 392.00, 0,
      349.23, 392.00, 440.00, 0,
      523.25, 0, 440.00, 392.00,
      349.23, 0, 415.30, 392.00,
      349.23, 329.63, 293.66, 0,
      349.23, 440.00, 587.33, 523.25,
      440.00, 392.00, 329.63, 0,
    ];

    this.jazzTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || !this.jazzPlaying) return;
      const now = this.ctx.currentTime;
      const beat = this.jazzStep % 32;
      const chordIdx = Math.floor(beat / 4);

      // 1. Warm Plucked Upright Double-Bass (fundamental + woody octave body)
      const bassFreq = bassWalk[beat];
      const bOsc = this.ctx.createOscillator();
      const bHarm = this.ctx.createOscillator();
      const bEnv = this.ctx.createGain();
      bOsc.type = 'triangle';
      bHarm.type = 'sine';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bHarm.frequency.setValueAtTime(bassFreq * 2, now);
      bEnv.gain.setValueAtTime(0.001, now);
      bEnv.gain.linearRampToValueAtTime(0.26, now + 0.022);
      bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.74);
      const bHarmG = this.ctx.createGain();
      bHarmG.gain.value = 0.22;
      bOsc.connect(bEnv);
      bHarm.connect(bHarmG);
      bHarmG.connect(bEnv);
      bEnv.connect(this.jazzGain);
      bOsc.start(now);
      bHarm.start(now);
      bOsc.stop(now + 0.78);
      bHarm.stop(now + 0.78);

      // 2. Brushed Jazz Snare (beats 2 & 4) + Swung Bronze Ride Cymbal shimmer!
      const playBrush = (time, freq, q, gainVal, dur) => {
        if (!this.brushBuf) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.brushBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = q;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(gainVal, time);
        g.gain.exponentialRampToValueAtTime(0.0004, time + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.jazzGain);
        src.start(time);
        src.stop(time + dur + 0.02);
      };
      // Classic jazz ride pattern: "ting - ting-a - ting - ting-a"
      playBrush(now, 5400, 2.2, 0.032, 0.16);
      if (beat % 2 === 1) {
        playBrush(now + 0.54, 5800, 2.6, 0.022, 0.11); // swung triplet skip beat
        playBrush(now, 1950, 0.9, 0.048, 0.19); // warm wire brush snare on 2 & 4
      }

      // 3. Smoky Felt Noir Jazz Piano Voicings (syncopated comping)
      if (beat % 4 === 0 || beat % 4 === 2 || (beat % 4 === 3 && chordIdx % 2 === 1)) {
        const notes = chords[chordIdx];
        const swingOff = beat % 4 === 2 ? 0.14 : 0.0;
        const dur = beat % 4 === 0 ? 1.65 : 0.92;
        notes.forEach((f, idx) => {
          const t0 = now + swingOff + idx * 0.022;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, t0);
          g.gain.setValueAtTime(0.0005, t0);
          g.gain.linearRampToValueAtTime(0.046, t0 + 0.045);
          g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
          osc.connect(g);
          g.connect(this.jazzGain);
          osc.start(t0);
          osc.stop(t0 + dur + 0.05);
        });
      }

      // 4. Muted Noir Tenor Sax / Trumpet Solo Phrase (breathy warm vibrato)
      const soloFreq = hornMelody[beat];
      if (soloFreq > 0) {
        const t0 = now + (beat % 2 === 1 ? 0.12 : 0.02);
        const dur = (hornMelody[(beat + 1) % 32] === 0 ? 1.45 : 0.72);
        const hOsc = this.ctx.createOscillator();
        const hVib = this.ctx.createOscillator();
        const hVibG = this.ctx.createGain();
        const hFlt = this.ctx.createBiquadFilter();
        const hGain = this.ctx.createGain();
        hOsc.type = 'sawtooth';
        hOsc.frequency.setValueAtTime(soloFreq * 0.992, t0);
        hOsc.frequency.exponentialRampToValueAtTime(soloFreq, t0 + 0.09);
        hVib.frequency.value = 5.1;
        hVibG.gain.value = 3.2;
        hVib.connect(hVibG);
        hVibG.connect(hOsc.frequency);
        hFlt.type = 'bandpass';
        hFlt.frequency.setValueAtTime(soloFreq * 1.9, t0);
        hFlt.Q.value = 1.6;
        hGain.gain.setValueAtTime(0.0004, t0);
        hGain.gain.linearRampToValueAtTime(0.052, t0 + 0.11);
        hGain.gain.exponentialRampToValueAtTime(0.0004, t0 + dur);
        hOsc.connect(hFlt);
        hFlt.connect(hGain);
        hGain.connect(this.jazzGain);
        hOsc.start(t0);
        hVib.start(t0);
        hOsc.stop(t0 + dur + 0.05);
        hVib.stop(t0 + dur + 0.05);
      }

      this.jazzStep++;
    }, 830);
  }

  ensureStarted() {
    if (this.enabled) return true;
    return this.toggle();
  }

  toggle() {
    if (!this.ctx) this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.68 : 0.0001, now, 0.18);
    this.updateSceneMix(this.currentAct, this.jazzPlaying);
    return this.enabled;
  }

  updateSceneMix(actIndex, jazzActive = this.jazzPlaying) {
    this.currentAct = actIndex;
    this.jazzPlaying = jazzActive;
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Rain balances gracefully beneath the 1936 jazz quartet across all 4 acts
    const rainTarget = actIndex === 2 ? 0.36 : actIndex === 3 ? 0.34 : actIndex === 1 ? 0.14 : 0.04;
    const rainFreq = actIndex === 2 ? 1500 : actIndex === 3 ? 1200 : 480;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.35);
    this.rainFilter.frequency.setTargetAtTime(rainFreq, now, 0.35);

    // Smoky 1936 Jazz Quartet plays across ALL 4 ACTS with atmospheric room EQ!
    const jazzTarget = !jazzActive ? 0.0001 : actIndex === 4 ? 0.74 : actIndex === 1 ? 0.50 : actIndex === 2 ? 0.46 : 0.38;
    const jazzCut = actIndex === 4 ? 2200 : actIndex === 1 ? 1550 : actIndex === 2 ? 1480 : 1180;
    const vinylTarget = !jazzActive ? 0.0001 : actIndex === 4 ? 0.22 : actIndex === 1 ? 0.11 : 0.03;
    this.jazzGain.gain.setTargetAtTime(jazzTarget, now, 0.35);
    if (this.jazzLP) this.jazzLP.frequency.setTargetAtTime(jazzCut, now, 0.35);
    this.vinylGain.gain.setTargetAtTime(vinylTarget, now, 0.35);
  }

  playClueChime() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [587.33, 698.46, 880.0].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      g.gain.setValueAtTime(0.0001, now + i * 0.09);
      g.gain.linearRampToValueAtTime(0.055, now + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 1.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 1.25);
    });
  }

  playDoorCreak() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.55);
    osc.frequency.exponentialRampToValueAtTime(142, now + 1.15);
    f.type = 'bandpass';
    f.frequency.value = 340;
    f.Q.value = 4.5;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.3);
  }

  playGramophoneStop() {
    if (!this.ctx || !this.enabled) return;
    this.jazzPlaying = false;
    const now = this.ctx.currentTime;
    // Quick vinyl needle-lift scratch chirp
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
    this.updateSceneMix(this.currentAct, false);
  }

  playLightSwitch(delaySec = 0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.06);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playTypewriterKey() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400 + Math.random() * 450, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playPhoneRing() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let burst = 0; burst < 2; burst++) {
      const start = now + burst * 0.55;
      [440, 480].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        lfo.frequency.setValueAtTime(20, start);
        lfoGain.gain.setValueAtTime(0.04, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.06, start + 0.03);
        g.gain.setValueAtTime(0.06, start + 0.36);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
        lfo.connect(lfoGain);
        lfoGain.connect(g.gain);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(start);
        lfo.start(start);
        osc.stop(start + 0.44);
        lfo.stop(start + 0.44);
      });
    }
  }

  playReverseWhisper() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [320, 260, 410, 230].forEach((f, i) => {
      const t0 = now + i * 0.24;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.72, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, t0 + 0.22);
      flt.type = 'bandpass';
      flt.frequency.value = 880;
      flt.Q.value = 5.0;
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.exponentialRampToValueAtTime(0.055, t0 + 0.19);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.23);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.25);
    });
  }

  playBrassClick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playRadioSweep(locked = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = locked ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(locked ? 880 : 320 + Math.random() * 900, now);
    if (locked) osc.frequency.exponentialRampToValueAtTime(1320, now + 0.18);
    g.gain.setValueAtTime(locked ? 0.07 : 0.03, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (locked ? 0.24 : 0.07));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (locked ? 0.26 : 0.08));
  }

  playHeartbeat() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.16);
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.19);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  }

  playThunder(intensity = 0.9, indoor = false) {
    if (!this.ctx || !this.enabled) return;
    const delay = indoor ? 0.45 + Math.random() * 0.35 : 0.24 + Math.random() * 0.36;
    const start = this.ctx.currentTime + delay;
    const dur = indoor ? 2.4 : 2.9;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * dur);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.sin(Math.min(1, t / 0.14) * Math.PI * 0.5) * Math.exp(-t * 1.15);
      const crack = t < 0.42 ? Math.exp(-Math.pow((t - 0.12) / 0.09, 2)) * 0.55 : 0;
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      data[i] = (last * 3.8 + w * 0.08 * crack) * (env + crack * 0.45);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(indoor ? 210 : 420, start);
    lp.frequency.exponentialRampToValueAtTime(indoor ? 62 : 95, start + dur * 0.85);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.42 * intensity * (indoor ? 0.65 : 1.0), start + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(start);
    src.stop(start + dur + 0.05);

    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(58, start);
    sub.frequency.exponentialRampToValueAtTime(27, start + 1.4);
    subG.gain.setValueAtTime(0.0001, start);
    subG.gain.linearRampToValueAtTime(0.14 * intensity * (indoor ? 0.6 : 1.0), start + 0.08);
    subG.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(start);
    sub.stop(start + 1.55);
  }

  playVenetianRattle() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t0 = now + i * 0.036;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680 + (i % 3) * 140, t0);
      osc.frequency.exponentialRampToValueAtTime(190, t0 + 0.035);
      g.gain.setValueAtTime(0.06, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.05);
    }
  }

  playTypewriterTick() {
    if (!this.enabled || this.ctx?.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.ceil(sampleRate * 0.042), sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / sampleRate;
      const strike = (Math.random() * 2 - 1) * Math.exp(-t * 250);
      const key = Math.sin(t * 2 * Math.PI * 710) * Math.exp(-t * 150);
      samples[i] = (strike * 0.11 + key * 0.075) * Math.min(1, t * 1800);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.masterGain);
    source.start(now);
  }

  playWaterDrop() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.085);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playCameraShutter() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.065].forEach((off, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 1850 : 1220, now + off);
      osc.frequency.exponentialRampToValueAtTime(220, now + off + 0.035);
      g.gain.setValueAtTime(0.09, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.042);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.05);
    });
  }

  playNoirPianoChord() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Live cascading 1936 Dm9/11 jazz grand piano arpeggio
    [146.83, 220.00, 261.63, 329.63, 349.23, 440.00, 587.33].forEach((freq, i) => {
      const t0 = now + i * 0.062;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(0.085, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 2.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 2.15);
    });
  }

  playMicFeedback() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Vintage 1936 tube ribbon mic tap + subtle ghostly feedback shimmer
    const tap = this.ctx.createOscillator();
    const tapG = this.ctx.createGain();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(160, now);
    tap.frequency.exponentialRampToValueAtTime(58, now + 0.08);
    tapG.gain.setValueAtTime(0.14, now);
    tapG.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    tap.connect(tapG);
    tapG.connect(this.masterGain);
    tap.start(now);
    tap.stop(now + 0.12);

    const ring = this.ctx.createOscillator();
    const ringG = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(1174.66, now + 0.06);
    ringG.gain.setValueAtTime(0.0002, now + 0.06);
    ringG.gain.linearRampToValueAtTime(0.032, now + 0.28);
    ringG.gain.exponentialRampToValueAtTime(0.0002, now + 1.35);
    ring.connect(ringG);
    ringG.connect(this.masterGain);
    ring.start(now + 0.06);
    ring.stop(now + 1.4);
  }
}
