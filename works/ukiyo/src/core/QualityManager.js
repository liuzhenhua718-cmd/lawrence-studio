export class QualityManager {
  constructor(renderer, onResize, onActivity) {
    const context = renderer.getContext();
    this.renderer = renderer;
    this.mobile = matchMedia('(pointer: coarse), (max-width: 760px)').matches;
    const smallGPU = navigator.hardwareConcurrency <= 4 || context.getParameter(context.MAX_TEXTURE_SIZE) < 8192;
    this.tier = smallGPU ? 'low' : this.mobile ? 'medium' : 'high';
    const info = context.getExtension('WEBGL_debug_renderer_info');
    const driver = context.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER);
    this.snapshotTransitions = smallGPU || /swiftshader|llvmpipe|software/i.test(driver);
    this.detail = this.tier === 'high' ? 1 : this.tier === 'medium' ? 0.78 : 0.60;
    this.cloudSteps = this.tier === 'high' ? 7 : this.tier === 'medium' ? 5 : 4;
    this.cloudOctaves = this.tier === 'high' ? 3 : 2;
    this.dprCap = this.mobile ? 1.75 : 2.5;
    this.scale = 1;
    this.fps = 0;
    this.frames = 0;
    this.windowSeconds = 0;
    this.slowWindows = 0;
    this.fastWindows = 0;
    this.contextLost = false;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.onResize = onResize;
    this.onActivity = onActivity;

    this.visibility = () => {
      this.frames = 0;
      this.windowSeconds = 0;
      this.onActivity();
    };
    this.loss = (event) => {
      event.preventDefault();
      this.contextLost = true;
      this.fps = 0;
      this.visibility();
    };
    this.restore = () => {
      this.contextLost = false;
      this.onResize();
      this.visibility();
    };

    document.addEventListener('visibilitychange', this.visibility);
    renderer.domElement.addEventListener('webglcontextlost', this.loss);
    renderer.domElement.addEventListener('webglcontextrestored', this.restore);
  }

  get paused() { return document.hidden || this.contextLost; }

  get pixelRatio() {
    return Math.max(0.85, Math.min(devicePixelRatio || 1, this.dprCap) * this.scale);
  }

  sample(seconds) {
    this.frames++;
    this.windowSeconds += seconds;
    if (this.windowSeconds < 1) return;
    this.fps = Math.round(this.frames / this.windowSeconds);
    this.frames = 0;
    this.windowSeconds = 0;
    this.slowWindows = this.fps < 28 ? this.slowWindows + 1 : 0;
    this.fastWindows = this.fps >= 48 ? this.fastWindows + 1 : 0;
    const minScale = this.mobile ? 0.80 : 0.94;
    if (this.slowWindows >= 4 && this.scale > minScale) {
      this.scale = Math.max(minScale, this.scale - 0.06);
      this.slowWindows = 0;
      this.onResize();
    } else if (this.fastWindows >= 3 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.06);
      this.fastWindows = 0;
      this.onResize();
    }
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.visibility);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.loss);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.restore);
  }
}
