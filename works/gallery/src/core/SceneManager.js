import {
  Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget
} from 'three';
import { screenVertex } from '../utils/glslNoise.js';

const FADE_SECONDS = 0.45;
const ease = (progress) => progress ** 2 * (3 - 2 * progress);

function tiltCamera(camera, amount) {
  camera.position.set(-.18 * amount, 2.6, .64 * amount);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
}

export class SceneManager {
  constructor(renderer, quality, onChange) {
    this.renderer = renderer;
    this.quality = quality;
    this.onChange = onChange;
    this.registry = new Map();
    this.current = null;
    this.previous = null;
    this.queued = null;
    this.progress = 1;
    this.fadePrimed = false;
    this.fadeFence = null;
    this.cachedWorld = null;
    this.changePending = false;
    const samples = Math.min(quality.tier === 'high' ? 4 : 2, renderer.capabilities.maxSamples);
    this.targets = [
      new WebGLRenderTarget(1, 1, { samples }),
      new WebGLRenderTarget(1, 1, { samples })
    ];
    this.composite = new Scene();
    this.compositeCamera = new OrthographicCamera();
    this.quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: {
        uOld: { value: this.targets[1].texture },
        uNew: { value: this.targets[0].texture },
        uMix: { value: 1 }
      },
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
      vertexShader: screenVertex,
      fragmentShader: /* glsl */`
        varying vec2 vScreen;
        uniform sampler2D uOld, uNew;
        uniform float uMix;
        void main() {
          vec2 uv = vec2(vScreen.x,1.0-vScreen.y);
          vec3 color = texture2D(uNew,uv).rgb;
          if (uMix < 1.0) color = mix(texture2D(uOld,uv).rgb,color,uMix);
          gl_FragColor = vec4(color,1.0);
          #include <colorspace_fragment>
        }
      `
    }));
    this.quad.frustumCulled = false;
    this.composite.add(this.quad);
  }

  register(id, makeWorld) { this.registry.set(id, makeWorld); }
  get id() { return this.current?.id ?? null; }

  switchTo(id, immediate = false) {
    if (!this.registry.has(id)) return false;
    if (this.previous && !immediate) {
      this.queued = id === this.id ? null : id;
      return true;
    }
    if (id === this.id) return true;

    const next = this.registry.get(id)();
    const animate = !immediate && !this.quality.motion.matches && this.current;
    if (animate) {
      this.previous = this.current;
      this.progress = 0;
      this.resetFade();
    } else {
      this.invalidateTargets();
      this.previous?.dispose();
      this.current?.dispose();
      this.previous = null;
      this.queued = null;
      this.progress = 1;
    }
    this.current = next;
    this.changePending = Boolean(animate);
    if (!animate) this.onChange(next, false);
    return true;
  }

  resize(width, height) {
    for (const target of this.targets) target.setSize(width, height);
    this.invalidateTargets();
  }

  invalidateTargets() {
    this.cachedWorld = null;
    this.resetFade();
  }

  releaseFadeFence() {
    if (!this.fadeFence) return;
    this.renderer.getContext().deleteSync(this.fadeFence);
    this.fadeFence = null;
  }

  resetFade() {
    this.releaseFadeFence();
    this.fadePrimed = false;
  }

  update(dt, camera) {
    let fadeDt = dt;
    if (this.fadeFence) {
      const gl = this.renderer.getContext();
      if (gl.clientWaitSync(this.fadeFence, 0, 0) !== gl.TIMEOUT_EXPIRED) this.releaseFadeFence();
      fadeDt = 0;
    }
    if (this.previous && this.fadePrimed) {
      if (!this.fadeFence && this.changePending) {
        this.changePending = false;
        this.onChange(this.current, !this.quality.motion.matches);
      }
      this.progress = this.quality.motion.matches ? 1 : Math.min(1, this.progress + fadeDt / FADE_SECONDS);
      if (this.progress === 1) {
        this.releaseFadeFence();
        this.previous.dispose();
        this.previous = null;
        const queued = this.queued;
        this.queued = null;
        if (queued) this.switchTo(queued);
      }
    }
    tiltCamera(camera, this.current?.cameraTilt ?? 0);
    // A snapshot transition holds its painted frames until the dissolve finishes.
    const motionDt = this.previous && this.quality.snapshotTransitions ? 0 : Math.min(dt, .1);
    const worldDt = this.quality.motion.matches ? 0 : motionDt;
    this.current?.update(worldDt, camera, motionDt);
    this.previous?.update(worldDt, camera, motionDt);
  }

  render(camera) {
    if (!this.current) return;
    const renderer = this.renderer;
    const snapshot = this.previous && this.quality.snapshotTransitions;
    const capture = snapshot && !this.fadePrimed;
    if (!snapshot || capture) {
      const reuse = capture && this.cachedWorld === this.previous;
      if (reuse) {
        // The target showing the last frame of the outgoing world is already resolved.
        [this.targets[0], this.targets[1]] = [this.targets[1], this.targets[0]];
        this.quad.material.uniforms.uOld.value = this.targets[1].texture;
        this.quad.material.uniforms.uNew.value = this.targets[0].texture;
      }
      const worlds = this.previous && !reuse ? [this.current, this.previous] : [this.current];
      for (const [i, world] of worlds.entries()) {
        tiltCamera(camera, world.cameraTilt);
        renderer.setRenderTarget(this.targets[i]);
        renderer.render(world.scene, camera);
      }
      tiltCamera(camera, this.current.cameraTilt);
      this.cachedWorld = this.current;
    }
    renderer.setRenderTarget(null);
    this.quad.material.uniforms.uMix.value = ease(this.progress);
    renderer.render(this.composite, this.compositeCamera);
    if (capture) {
      // Software GPUs reuse the two painted frames during the fade. Start the
      // clock only after both frames have finished uploading and drawing.
      const gl = renderer.getContext();
      this.fadeFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
    this.fadePrimed = Boolean(this.previous);
  }

  dispose() {
    this.invalidateTargets();
    this.current?.dispose();
    this.previous?.dispose();
    this.current = null;
    this.previous = null;
    this.queued = null;
    for (const target of this.targets) target.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
