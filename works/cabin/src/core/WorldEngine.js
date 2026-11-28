import { OrthographicCamera, SRGBColorSpace, Vector2, WebGLRenderer } from 'three';
import { InteractionSystem } from './InteractionSystem.js';
import { QualityManager } from './QualityManager.js?v=7';
import { SceneManager } from './SceneManager.js';

export class WorldEngine {
  constructor(stage, onChange, onContext, renderProfile) {
    this.stage = stage;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.domElement.setAttribute('aria-label', '低空俯瞰的微观世界');
    stage.prepend(this.renderer.domElement);

    // Wider orthographic frustum (±0.76 vs ±0.50) scales landscapes down ~34% so the vertical oval
    // cabin window reveals expansive panoramic terrain, forests, skyline, and coastline without edge gaps.
    const viewHalf = 0.76;
    this.camera = new OrthographicCamera(-viewHalf, viewHalf, viewHalf, -viewHalf, 0.1, 8);
    this.camera.up.set(0, 0, -1);
    this.camera.position.set(0, 2.6, 0.13);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.drawSize = new Vector2();
    this.quality = new QualityManager(this.renderer, () => this.resize(), () => {
      if (this.quality.contextLost) this.scenes.invalidateTargets();
      onContext(this.quality.contextLost);
      this.sync();
    }, renderProfile);
    this.scenes = new SceneManager(this.renderer, this.quality, onChange);
    this.interaction = new InteractionSystem(this.renderer.domElement, this.camera, this.scenes);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(stage);
    this.frame = null;
    this.last = null;
    this.nextRender = null;
    this.renderTime = null;
    this.running = false;

    this.tick = (now) => {
      this.frame = null;
      if (!this.running || this.quality.paused) return;
      const interval = this.quality.frameInterval;
      if (interval > 0) {
        // Allow for RAF timestamp jitter while keeping a stable cadence on high-refresh displays.
        if (this.nextRender !== null && now + 0.5 < this.nextRender) {
          this.frame = requestAnimationFrame(this.tick);
          return;
        }
        this.nextRender = Math.max((this.nextRender ?? now) + interval, now + interval / 2);
      }
      const seconds = this.last === null ? 0 : Math.max(0, (now - this.last) / 1000);
      this.last = now;
      if (seconds > 0 && !this.scenes.previous) this.quality.sample(seconds);
      this.scenes.update(seconds, this.camera);
      const priming = this.scenes.previous && !this.scenes.fadePrimed;
      this.scenes.render(this.camera);
      this.renderTime = (this.renderTime ?? now) + seconds * 1000;
      this.renderOverlay?.(this.renderTime, interval ? 2 : 1);
      if (priming) this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    };
  }

  resize() {
    const side = this.stage.getBoundingClientRect().width;
    if (side <= 0 || this.quality.contextLost) return;
    const dpr = this.quality.pixelRatio;
    const dprChanged = this.renderer.getPixelRatio() !== dpr;
    if (!dprChanged && this.drawSize.x === Math.floor(side * dpr)) return;
    if (dprChanged) this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(side, side, false);
    this.renderer.getDrawingBufferSize(this.drawSize);
    this.scenes.resize(this.drawSize.x, this.drawSize.y);
  }

  start(renderOverlay) {
    this.renderOverlay = renderOverlay;
    this.running = true;
    this.resize();
    this.sync();
  }

  sync() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.last = null;
    this.nextRender = null;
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
