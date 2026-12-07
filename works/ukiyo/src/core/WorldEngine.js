import { OrthographicCamera, SRGBColorSpace, Vector2, WebGLRenderer } from 'three';
import { InteractionSystem } from './InteractionSystem.js';
import { QualityManager } from './QualityManager.js';
import { SceneManager } from './SceneManager.js';

export class WorldEngine {
  constructor(stage, onChange, onContext, onFrame, { canvas, context, onInteract } = {}) {
    this.stage = stage;
    this.onFrame = onFrame;
    this.renderer = new WebGLRenderer({ canvas, context, alpha: false, antialias: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.domElement.setAttribute('aria-label', '一窗浮世 · 2.5D 程序化浮世绘世界');
    stage.prepend(this.renderer.domElement);

    // Graceful Kyoto scroll miniature framing (zoomed out to 0.62 for richer village vista & composition!)
    const viewHalf = 0.62;
    this.camera = new OrthographicCamera(-viewHalf, viewHalf, viewHalf, -viewHalf, 0.1, 10);
    this.camera.userData.baseHalf = viewHalf;
    this.drawSize = new Vector2();

    this.quality = new QualityManager(this.renderer, () => this.resize(), () => {
      if (this.quality.contextLost) this.scenes.invalidateTargets();
      onContext?.(this.quality.contextLost);
      this.sync();
    });

    this.scenes = new SceneManager(this.renderer, this.quality, onChange);
    this.interaction = new InteractionSystem(this.renderer.domElement, this.camera, this.scenes, onInteract);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(stage);
    this.frame = null;
    this.last = null;
    this.running = false;

    this.tick = (now) => {
      this.frame = null;
      if (!this.running || this.quality.paused) return;
      const dt = this.last === null ? 0 : Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      if (dt > 0 && !this.scenes.previous) this.quality.sample(dt);
      this.scenes.update(dt, this.camera);
      this.scenes.render(this.camera);
      this.onFrame?.(now / 1000, dt);
      this.frame = requestAnimationFrame(this.tick);
    };
  }

  resize() {
    const rect = this.stage.getBoundingClientRect();
    const side = Math.max(rect.width, rect.height);
    if (side <= 0 || this.quality.contextLost) return;
    const dpr = this.quality.pixelRatio;
    const targetPx = Math.floor(side * dpr);
    if (this.renderer.getPixelRatio() === dpr && this.drawSize.x === targetPx) return;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(side, side, false);
    this.renderer.getDrawingBufferSize(this.drawSize);
    this.scenes.resize(this.drawSize.x, this.drawSize.y);
  }

  start() {
    this.running = true;
    this.resize();
    this.sync();
  }

  sync() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.last = null;
    if (this.running && !this.quality.paused) this.frame = requestAnimationFrame(this.tick);
  }

  dispose() {
    this.running = false;
    this.sync();
    this.observer.disconnect();
    this.interaction.dispose();
    this.quality.dispose();
    this.scenes.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
