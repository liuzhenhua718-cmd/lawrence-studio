// Hand-Blown Edo Glass Furin Wind Chime & Kozo Washi Tanzaku System (江戸硝子風鈴・和紙短冊)
// Anchored physically under the upper-right nageshi lintel in the open plaster bay between the round window & right pillar.
// Features coupled double-pendulum breeze physics, seasonal blown-glass tints, rough-cut Edo acoustic rim,
// deckle-edged kozo paper tanzaku with gold-dust flecks & calligraphy, and directional wall cast shadow.

const FURIN_THEMES = {
  kyoto: {
    cord: '#6e2824',
    glassTop: 'rgba(214, 232, 246, 0.50)',
    glassMid: 'rgba(176, 204, 226, 0.30)',
    glassRim: 'rgba(242, 248, 255, 0.72)',
    specWarm: 'rgba(255, 236, 198, 0.76)',
    motifCol: 'rgba(208, 66, 74, 0.52)',
    kanji: '雪',
  },
  sakura: {
    cord: '#8c3c48',
    glassTop: 'rgba(248, 222, 228, 0.50)',
    glassMid: 'rgba(232, 192, 204, 0.28)',
    glassRim: 'rgba(255, 246, 248, 0.76)',
    specWarm: 'rgba(255, 244, 222, 0.82)',
    motifCol: 'rgba(224, 138, 158, 0.55)',
    kanji: '桜',
  },
  autumn: {
    cord: '#7a2622',
    glassTop: 'rgba(168, 132, 118, 0.48)',
    glassMid: 'rgba(116, 86, 98, 0.30)',
    glassRim: 'rgba(218, 226, 246, 0.66)',
    specWarm: 'rgba(206, 222, 252, 0.74)',
    motifCol: 'rgba(198, 56, 44, 0.56)',
    kanji: '月',
  },
  wave: {
    cord: '#2b4a62',
    glassTop: 'rgba(174, 214, 232, 0.50)',
    glassMid: 'rgba(112, 166, 196, 0.30)',
    glassRim: 'rgba(236, 248, 252, 0.75)',
    specWarm: 'rgba(255, 242, 214, 0.78)',
    motifCol: 'rgba(42, 98, 138, 0.54)',
    kanji: '潮',
  },
};

export class FurinChimeSystem {
  constructor(canvas, initialWorld = 'kyoto') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.worldId = FURIN_THEMES[initialWorld] ? initialWorld : 'kyoto';
    this.cssW = 160;
    this.cssH = 260;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.hookX = 84;
    this.hookY = 8;
    this.visible = true;
    // Interactive spring pendulum impulse (triggered when user clicks/brushes the glass furin)
    this.bellOffset = 0;
    this.bellVel = 0;
    this.stripOffset = 0;
    this.stripVel = 0;
    this.resize();
  }

  nudge(strength = 1.0) {
    const dir = this.bellVel >= 0 ? 1 : -1;
    this.bellVel += dir * (1.35 * strength);
    this.stripVel += dir * (2.60 * strength);
  }

  hitTest(clientX, clientY) {
    if (!this.visible || !this.canvas) return false;
    const rect = this.canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    // Focused hit box around glass dome + washi tanzaku strip (never blocking nearby window/nav)
    return lx >= this.hookX - 30 && lx <= this.hookX + 30 && ly >= this.hookY + 14 && ly <= this.hookY + 172;
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(this.cssW * this.dpr);
    const ph = Math.round(this.cssH * this.dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  }

  setPositionFromWindow(rect) {
    if (!this.canvas || !rect) return;
    const vw = window.innerWidth;
    if (vw < 980) {
      this.visible = false;
      this.canvas.style.display = 'none';
      return;
    }
    const r = rect.radius;
    // Exact open plaster bay under the upper-right nageshi lintel (between round window & right pillar)
    const anchorX = rect.cx + r * 1.125;
    const anchorY = rect.cy - r * 0.764;
    // Hide gracefully on narrow viewports if right pillar approaches viewport edge
    if (anchorX + 46 > vw - 110) {
      this.visible = false;
      this.canvas.style.display = 'none';
      return;
    }
    this.visible = true;
    this.canvas.style.display = 'block';
    this.canvas.style.left = `${Math.round(anchorX - this.hookX)}px`;
    this.canvas.style.top = `${Math.round(anchorY - this.hookY)}px`;
  }

  setWorld(worldId) {
    if (FURIN_THEMES[worldId]) this.worldId = worldId;
  }

  _drawGeometry(ctx, bellAng, stripAng, theme, isShadow) {
    ctx.save();
    ctx.translate(this.hookX, this.hookY);

    // 1) Oxidized-bronze diamond kugikakushi rosette mount + forged iron hook under the nageshi lintel
    if (!isShadow) {
      ctx.fillStyle = '#251d17';
      ctx.beginPath();
      ctx.moveTo(0, -8.5); ctx.lineTo(6.2, -3.5); ctx.lineTo(0, 1.5); ctx.lineTo(-6.2, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 146, 92, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.fillStyle = '#5c4632';
      ctx.beginPath();
      ctx.arc(0, -3.5, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = isShadow ? '#090604' : '#231c18';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 3.5);
    ctx.arc(0, 6.0, 2.5, -Math.PI * 0.5, Math.PI * 0.65);
    ctx.stroke();

    // Rotate upper pendulum (silk cord + blown glass bell)
    ctx.rotate(bellAng);

    // 2) Braided silk kumihimo suspension cord + vermilion agemaki bow knot (総角結び)
    ctx.strokeStyle = isShadow ? '#090604' : theme.cord;
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.moveTo(0, 7.5);
    ctx.lineTo(0, 30);
    ctx.stroke();

    ctx.strokeStyle = isShadow ? '#090604' : theme.cord;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.ellipse(-4.2, 23.5, 3.8, 1.9, -0.25, 0, Math.PI * 2);
    ctx.ellipse(4.2, 23.5, 3.8, 1.9, 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = isShadow ? '#090604' : theme.cord;
    ctx.beginPath();
    ctx.ellipse(0, 24.5, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3) Inner clapper cord + oxidized bronze/wood clapper bead (舌) visible through glass
    const bellTopY = 30;
    const bellR = 19.5;
    const bellCy = bellTopY + bellR * 0.96;

    ctx.save();
    ctx.translate(0, bellTopY + 5);
    ctx.rotate((stripAng - bellAng) * 0.45);
    ctx.strokeStyle = isShadow ? '#090604' : 'rgba(72, 48, 38, 0.72)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 56);
    ctx.stroke();

    // Clapper bead inside bell mouth
    ctx.fillStyle = isShadow ? '#090604' : '#3d2d24';
    ctx.beginPath();
    ctx.ellipse(0, 24, 3.4, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4) Lower pendulum: handmade deckle-edged Kozo Washi Tanzaku (短冊)
    ctx.translate(0, 56);
    ctx.rotate((stripAng - bellAng) * 0.65);

    const tw = 19;
    const th = 78;
    ctx.beginPath();
    ctx.moveTo(-tw * 0.46, 0);
    ctx.lineTo(tw * 0.46, 0.6);
    ctx.bezierCurveTo(tw * 0.52, th * 0.34, tw * 0.45, th * 0.68, tw * 0.50, th);
    ctx.lineTo(-tw * 0.48, th - 1.2);
    ctx.bezierCurveTo(-tw * 0.52, th * 0.64, -tw * 0.44, th * 0.32, -tw * 0.46, 0);
    ctx.closePath();

    if (isShadow) {
      ctx.fillStyle = '#090604';
      ctx.fill();
    } else {
      const pg = ctx.createLinearGradient(-tw * 0.5, 0, tw * 0.5, th);
      pg.addColorStop(0.0, '#f6efe2');
      pg.addColorStop(0.55, '#ede2ce');
      pg.addColorStop(1.0, '#dfd0b6');
      ctx.fillStyle = pg;
      ctx.fill();

      ctx.strokeStyle = 'rgba(122, 98, 72, 0.36)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Gold-dust flecks (金砂子) near top & bottom of washi strip
      ctx.fillStyle = 'rgba(188, 152, 82, 0.52)';
      for (const [gx, gy, gr] of [[-5, 7, 1.1], [4, 11, 0.9], [-2, 15, 0.8], [5, th - 12, 1.1], [-4, th - 8, 0.9], [2, th - 17, 0.8]]) {
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle kozo fiber threads on strip
      ctx.strokeStyle = 'rgba(255, 252, 245, 0.62)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-6, 22); ctx.quadraticCurveTo(2, 28, -3, 36);
      ctx.moveTo(5, 44);  ctx.quadraticCurveTo(-3, 52, 4, 60);
      ctx.stroke();

      // Seasonal poetic single kanji + miniature vermilion artist seal
      ctx.fillStyle = 'rgba(56, 44, 36, 0.76)';
      ctx.font = '500 12.5px "Kaiti SC", "STKaiti", "Songti SC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(theme.kanji, 0, th * 0.44);

      ctx.fillStyle = 'rgba(168, 48, 36, 0.82)';
      ctx.fillRect(1.5, th * 0.63, 4.5, 4.5);
    }
    ctx.restore();

    // 5) Hand-blown Edo glass bell dome (drawn over clapper for authentic glass translucency!)
    ctx.beginPath();
    ctx.arc(0, bellCy, bellR, Math.PI * 1.04, -Math.PI * 0.04, false);
    // Slightly flared acoustic skirt + rough-cut undulating Edo lip
    ctx.quadraticCurveTo(bellR * 1.03, bellCy + bellR * 0.52, bellR * 0.92, bellCy + bellR * 0.68);
    ctx.bezierCurveTo(bellR * 0.35, bellCy + bellR * 0.76, -bellR * 0.35, bellCy + bellR * 0.64, -bellR * 0.92, bellCy + bellR * 0.68);
    ctx.quadraticCurveTo(-bellR * 1.03, bellCy + bellR * 0.52, -bellR * 0.99, bellCy - bellR * 0.12);
    ctx.closePath();

    if (isShadow) {
      ctx.fillStyle = 'rgba(9, 6, 4, 0.58)';
      ctx.fill();
    } else {
      const gg = ctx.createRadialGradient(bellR * 0.28, bellCy - bellR * 0.35, 2, 0, bellCy, bellR * 1.18);
      gg.addColorStop(0.0, theme.glassTop);
      gg.addColorStop(0.68, theme.glassMid);
      gg.addColorStop(1.0, theme.glassRim);
      ctx.fillStyle = gg;
      ctx.fill();

      // Delicate seasonal hand-painted inner glass Edo-Furin motif (内絵)
      ctx.save();
      if (this.worldId === 'kyoto') {
        // Crimson 5-petal plum blossom + delicate white snow mist arc
        ctx.fillStyle = theme.motifCol;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 - 0.3;
          ctx.beginPath();
          ctx.arc(-4.5 + Math.cos(a) * 3.0, bellCy + 4.5 + Math.sin(a) * 3.0, 1.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 236, 178, 0.78)';
        ctx.beginPath(); ctx.arc(-4.5, bellCy + 4.5, 1.1, 0, Math.PI * 2); ctx.fill();
      } else if (this.worldId === 'sakura') {
        // Drifting shell-pink sakura petals painted inside the glass dome
        ctx.fillStyle = theme.motifCol;
        for (const [px, py, rot] of [[-5, bellCy + 3, -0.4], [5.5, bellCy + 7, 0.6], [-1, bellCy + 9.5, 0.2]]) {
          ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
          ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.0, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      } else if (this.worldId === 'autumn') {
        // Miniature 5-lobe crimson maple leaf inside smoked amber glass
        ctx.strokeStyle = theme.motifCol;
        ctx.lineWidth = 1.6;
        for (const ang of [-1.4, -0.7, 0, 0.7, 1.4]) {
          ctx.beginPath();
          ctx.moveTo(-4, bellCy + 8);
          ctx.lineTo(-4 + Math.sin(ang) * 6.5, bellCy + 8 - Math.cos(ang) * 6.5);
          ctx.stroke();
        }
      } else {
        // Classic indigo Seigaiha (青海波) concentric wave arcs inside sea-glass dome
        ctx.strokeStyle = theme.motifCol;
        ctx.lineWidth = 1.15;
        for (const [wx, wy] of [[-5, bellCy + 8], [4, bellCy + 8], [-0.5, bellCy + 4.5]]) {
          for (const rad of [3.2, 5.4]) {
            ctx.beginPath(); ctx.arc(wx, wy, rad, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
          }
        }
      }
      ctx.restore();

      // Crisp Edo-cut glass rim highlight + dual sunlit specular refraction arcs
      ctx.strokeStyle = theme.glassRim;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.strokeStyle = theme.specWarm;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, bellCy, bellR * 0.80, -Math.PI * 0.44, -Math.PI * 0.08);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 250, 242, 0.42)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, bellCy, bellR * 0.84, Math.PI * 0.68, Math.PI * 0.88);
      ctx.stroke();

      // Top glass suspension boss
      ctx.fillStyle = theme.glassRim;
      ctx.beginPath();
      ctx.ellipse(0, bellTopY + 1.5, 3.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  render(timeSec, env, dt = 0.016) {
    if (!this.ctx || !this.visible) return;
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const step = Math.min(Math.max(dt || 0.016, 0), 0.05);
    // Damped harmonic spring integration for tactile interactive swing
    this.bellVel += (-26.0 * this.bellOffset - 2.3 * this.bellVel) * step;
    this.bellOffset = Math.max(-0.42, Math.min(0.42, this.bellOffset + this.bellVel * step));
    this.stripVel += (-18.0 * (this.stripOffset - this.bellOffset * 1.1) - 1.9 * this.stripVel) * step;
    this.stripOffset = Math.max(-0.68, Math.min(0.68, this.stripOffset + this.stripVel * step));

    const wind = env?.windStrength ?? 0.4;
    // Coupled double-pendulum breeze motion + interactive spring impulse
    const bellAng = (Math.sin(timeSec * 1.32) * 0.042 + Math.cos(timeSec * 0.68 + 0.5) * 0.022) * (0.45 + wind * 0.85) + this.bellOffset;
    const stripAng = (Math.sin(timeSec * 1.32 - 0.55) * 0.095 + Math.sin(timeSec * 2.35 + 1.1) * 0.032) * (0.45 + wind * 0.95) + this.stripOffset;
    const theme = FURIN_THEMES[this.worldId] ?? FURIN_THEMES.kyoto;

    // 1) Soft directional cast shadow onto jurakukabe clay plaster (-11px left, +13px down matching 38-deg room sunlight)
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(-11.5, 13.0);
    ctx.filter = `blur(${(3.8 * dpr).toFixed(1)}px)`;
    ctx.globalAlpha = this.worldId === 'autumn' ? 0.24 : 0.34;
    this._drawGeometry(ctx, bellAng * 1.04, stripAng * 1.06, theme, true);
    ctx.restore();

    // 2) Crisp HiDPI hand-blown Edo glass chime & kozo tanzaku
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.filter = 'none';
    ctx.globalAlpha = 0.96;
    this._drawGeometry(ctx, bellAng, stripAng, theme, false);
    ctx.restore();
  }
}
