import {
  Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget
} from 'three';
import { screenVertex } from '../utils/glslNoise.js';

const FADE_SECONDS = 0.45;
const ZOOM_START = 0.92;  // Shrunk-scale wide vista right as aircraft enters from bottom
const ZOOM_END = 1.30;    // Smoothly magnifies (~1.41x) in lockstep with aircraft's entry glide
const ZOOM_DURATION = 5.0; // Matches aircraft entry (4.2s) + gentle settle tail
const ease = (progress) => progress ** 2 * (3 - 2 * progress);

function descentZoom(elapsed, reducedMotion) {
  if (reducedMotion) return 1.15;
  const t = Math.max(0, Math.min(1, elapsed / ZOOM_DURATION));
  // Smooth ease-out cubic synced with aircraft's enterEase so zoom moves in unison from t=0
  const synced = 1 - (1 - t) ** 3;
  return ZOOM_START + (ZOOM_END - ZOOM_START) * synced;
}

function tiltCamera(camera, amount, zoom) {
  camera.position.set(-.34 * amount, 2.6 - .58 * amount, .13 + 1.02 * amount);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  if (zoom !== undefined && Math.abs(camera.zoom - zoom) > 1e-4) {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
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
    this.entryHold = false;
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
    const targetZoom = descentZoom(this.current?.elapsed ?? 0, this.quality.motion.matches);
    tiltCamera(camera, this.tilt, targetZoom);
    if (this.previous && this.quality.snapshotTransitions) return;
    // Hold new-world flight entry & zoom-in at t=0 until the window shade opens!
    const holdEntry = this.entryHold && (this.current?.elapsed ?? 0) < 0.05;
    const worldDt = (this.quality.motion.matches || holdEntry) ? 0 : Math.min(dt, .15);
    this.current?.update(worldDt, camera);
    this.previous?.update(worldDt, camera);
  }

  get tilt() {
    const to = this.current?.cameraTilt ?? 0;
    if (!this.previous) return to;
    const from = this.previous.cameraTilt ?? 0;
    return from + (to - from) * ease(this.progress);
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
      const reduced = this.quality.motion.matches;
      for (const [i, world] of worlds.entries()) {
        const wZoom = descentZoom(world.elapsed ?? 0, reduced);
        if (capture) {
          tiltCamera(camera, world.cameraTilt ?? 0, wZoom);
          world.update(0, camera);
        } else if (worlds.length > 1) {
          tiltCamera(camera, this.tilt, wZoom);
        }
        renderer.setRenderTarget(this.targets[i]);
        renderer.render(world.scene, camera);
      }
      if (worlds.length > 1) {
        tiltCamera(camera, this.tilt, descentZoom(this.current.elapsed ?? 0, reduced));
      }
      this.cachedWorld = this.current;
    }
    renderer.setRenderTarget(null);
    this.quad.material.uniforms.uMix.value = ease(this.progress);
    renderer.render(this.composite, this.compositeCamera);
    if (capture) {
      // Software GPUs reuse the two painted frames during the fade. Start the
      // clock only after both frames have finished uploading and drawing.
      tiltCamera(camera, this.tilt);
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
