export class QualityManager {
  constructor(renderer, onResize, onActivity, { embedded, mobileViewport }) {
    const context = renderer.getContext();
    this.renderer = renderer;
    this.embedded = embedded;
    this.mobileViewport = mobileViewport;
    this.embedVisible = true;
    const smallGPU = navigator.hardwareConcurrency <= 4 || context.getParameter(context.MAX_TEXTURE_SIZE) < 8192;
    this.tier = smallGPU ? 'low' : matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
    const info = context.getExtension('WEBGL_debug_renderer_info');
    const driver = context.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER);
    this.snapshotTransitions = smallGPU || /swiftshader|llvmpipe|software/i.test(driver);
    this.cloudOctaves = this.tier === 'high' ? 3 : 2;
    this.cloudSteps = this.tier === 'high' ? 8 : this.tier === 'medium' ? 6 : 5;
    this.detail = this.tier === 'high' ? 1 : this.tier === 'medium' ? 0.78 : 0.60;
    this.scale = 1;
    this.fps = 0;
    this.frames = 0;
    this.windowSeconds = 0;
    this.slowWindows = 0;
    this.contextLost = false;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.onResize = onResize;
    this.onActivity = onActivity;

    this.visibility = () => {
      this.frames = 0;
      this.windowSeconds = 0;
      this.slowWindows = 0;
      if (this.paused) this.fps = 0;
      this.onActivity();
    };
    this.viewportChange = () => {
      this.onResize();
      this.visibility();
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
    this.mobileViewport.addEventListener('change', this.viewportChange);
    renderer.domElement.addEventListener('webglcontextlost', this.loss);
    renderer.domElement.addEventListener('webglcontextrestored', this.restore);
  }

  get mobile() { return this.mobileViewport.matches; }

  get paused() { return document.hidden || !this.embedVisible || this.contextLost; }

  get frameInterval() { return this.embedded && this.mobile ? 1000 / 30 : 0; }

  setEmbedVisible(visible) {
    if (this.embedVisible === visible) return;
    this.embedVisible = visible;
    this.visibility();
  }

  get pixelRatio() {
    const dprCap = this.mobile || this.embedded ? 1.25 : 2;
    return Math.max(0.85, Math.min(devicePixelRatio || 1, dprCap) * this.scale);
  }

  sample(seconds) {
    this.frames++;
    this.windowSeconds += seconds;
    if (this.windowSeconds < 1) return;
    this.fps = Math.round(this.frames / this.windowSeconds);
    this.frames = 0;
    this.windowSeconds = 0;
    const slowFps = this.frameInterval ? 24 : 34;
    this.slowWindows = this.fps < slowFps ? this.slowWindows + 1 : 0;
    if (this.slowWindows >= 3 && this.scale > 0.73) {
      this.scale = Math.max(0.72, this.scale - 0.14);
      this.slowWindows = 0;
      this.onResize();
    }
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.visibility);
    this.mobileViewport.removeEventListener('change', this.viewportChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.loss);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.restore);
  }
}
