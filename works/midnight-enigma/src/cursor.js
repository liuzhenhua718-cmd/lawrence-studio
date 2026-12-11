/**
 * Bespoke 1936 Art Deco Optical Reticle Cursor & Concentric Ripple Canvas
 * Inspired by luxury editorial reticle & concentric ripple micro-interactions:
 * - Thin brushed-brass diamond crosshair + smoothly lagged crimson/gold outer ring
 * - Morphs cleanly with contextual diegetic stamp (READ / OPEN / SILENCE / INSPECT) on interactive 3D targets
 * - Spawns crisp concentric brass & crimson ripples on click/clue reveal
 * - Automatically disabled on coarse/touch pointers and reduced-motion / screenshot QA mode
 */
export class DecoReticleCursor {
  constructor({ disabled = false } = {}) {
    this.disabled =
      disabled ||
      !window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.disabled) return;

    this.x = window.innerWidth * 0.5;
    this.y = window.innerHeight * 0.5;
    this.rx = this.x;
    this.ry = this.y;
    this.visible = false;
    this.overUI = false;
    this.mode = 'default'; // 'default' | 'action' | 'flashlight'
    this.label = '';
    this.ripples = [];

    this._createDOM();
    this._bind();
    this._tick();
  }

  _createDOM() {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'reticle-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this._resize();

    this.el = document.createElement('div');
    this.el.id = 'deco-reticle';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = `
      <span class="reticle-ring"></span>
      <span class="reticle-diamond"></span>
      <span class="reticle-tag"></span>
    `;
    document.body.appendChild(this.el);
    this.tagEl = this.el.querySelector('.reticle-tag');
    document.body.classList.add('has-custom-reticle');
  }

  _resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _bind() {
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('pointermove', (e) => {
      this.x = e.clientX;
      this.y = e.clientY;
      const target = e.target instanceof Element ? e.target : null;
      const overUI = Boolean(
        target?.closest('button, a, dialog, #hud-header, #act-rail, #case-folder, #finale-title.is-active')
      );
      if (overUI !== this.overUI) {
        this.overUI = overUI;
        this.el.classList.toggle('is-over-ui', overUI);
      }
      if (!this.visible) {
        this.rx = this.x;
        this.ry = this.y;
        this.visible = true;
        this.el.classList.add('is-visible');
      }
    });
    window.addEventListener('pointerleave', () => {
      this.visible = false;
      this.el.classList.remove('is-visible');
    });
    window.addEventListener('pointerdown', (e) => {
      const color = this.mode === 'action' ? 'crimson' : 'brass';
      this.spawnRipple(e.clientX, e.clientY, color);
    });
  }

  setState(mode, label = '') {
    if (this.disabled) return;
    if (this.mode === mode && this.label === label) return;
    this.mode = mode;
    this.label = label;
    this.el.classList.toggle('is-action', mode === 'action');
    this.el.classList.toggle('is-flashlight', mode === 'flashlight');
    if (this.tagEl) {
      this.tagEl.textContent = label;
      this.tagEl.classList.toggle('has-label', Boolean(label));
    }
  }

  spawnRipple(x = this.x, y = this.y, palette = 'crimson') {
    if (this.disabled) return;
    this.ripples.push({
      x,
      y,
      r: 8,
      maxR: palette === 'crimson' ? 76 : 48,
      alpha: 0.78,
      palette,
    });
  }

  _tick() {
    requestAnimationFrame(() => this._tick());
    if (!this.el) return;

    this.rx += (this.x - this.rx) * 0.18;
    this.ry += (this.y - this.ry) * 0.18;
    this.el.style.transform = `translate3d(${this.rx.toFixed(1)}px, ${this.ry.toFixed(1)}px, 0)`;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // Draw expanding concentric Art Deco brass/crimson ripple rings
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += (rp.maxR - rp.r) * 0.085 + 0.65;
      rp.alpha *= 0.92;
      if (rp.alpha < 0.015) {
        this.ripples.splice(i, 1);
        continue;
      }
      const stroke =
        rp.palette === 'crimson'
          ? `rgba(184, 46, 58, ${rp.alpha.toFixed(3)})`
          : `rgba(197, 163, 108, ${rp.alpha.toFixed(3)})`;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary inner concentric ring
      if (rp.r > 18) {
        ctx.strokeStyle =
          rp.palette === 'crimson'
            ? `rgba(218, 178, 114, ${(rp.alpha * 0.6).toFixed(3)})`
            : `rgba(239, 229, 206, ${(rp.alpha * 0.45).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
