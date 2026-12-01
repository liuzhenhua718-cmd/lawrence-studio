import {
  Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget
} from 'three';
import { screenVertex } from '../utils/glslNoise.js';

const FADE_SECONDS = 0.85;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

const urlParams = new URLSearchParams(globalThis.location?.search);
function numberParam(key) {
  const value = urlParams.get(key);
  const number = Number(value);
  return value?.trim() && Number.isFinite(number) ? number : undefined;
}
const urlElev = numberParam('elev');
const urlAzim = numberParam('azim');
const frozen = urlParams.get('freeze') === '1';
const frozenScroll = frozen ? numberParam('scroll') : undefined;

function tiltCamera(camera, world) {
  if (world?.cameraConfig || urlElev !== undefined) {
    const cfg = world?.cameraConfig ?? {};
    const elev = (urlElev ?? cfg.elevationDeg ?? 60) * Math.PI / 180;
    const azim = (urlAzim ?? cfg.azimuthDeg ?? 24) * Math.PI / 180;
    const radius = cfg.radius ?? 2.8;
    const horiz = radius * Math.cos(elev);
    camera.up.set(0, 1, 0);
    camera.position.set(-horiz * Math.sin(azim), radius * Math.sin(elev), horiz * Math.cos(azim));
  } else {
    const amount = world?.cameraTilt ?? 0;
    camera.up.set(0, 0, -1);
    camera.position.set(-0.18 * amount, 2.6, 0.64 * amount);
  }
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
}

export class SceneManager {
  constructor(renderer, quality, onChange) {
    this.renderer = renderer;
    this.quality = quality;
    this.onChange = onChange;
    this.registry = new Map();
    this.instances = new Map();
    this.warmTimers = [];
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
        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        void main() {
          vec2 uv = vec2(vScreen.x, 1.0 - vScreen.y);
          vec3 nextCol = texture2D(uNew, uv).rgb;
          vec3 color = nextCol;
          if (uMix < 1.0) {
            vec3 prevCol = texture2D(uOld, uv).rgb;
            // Organic Xuan-paper ink-wash dissolve: gentle diagonal scroll drift + paper grain bloom
            float grain = vnoise(uv * 5.5) * 0.65 + vnoise(uv * 13.0) * 0.35;
            float sweep = uv.y * 0.24 + uv.x * 0.10 + grain * 0.34;
            float spread = 0.42;
            float threshold = mix(-spread, 1.0 + spread, uMix);
            float mask = smoothstep(sweep - spread, sweep + spread, threshold);
            vec3 blended = mix(prevCol, nextCol, mask);
            // Soft warm Xuan-paper mist veil at mid-dissolve for poetic cross-world continuity
            float veil = sin(uMix * 3.14159265);
            vec3 paperMist = vec3(0.905, 0.878, 0.815);
            color = mix(blended, paperMist, veil * veil * 0.16);
          }
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }
      `
    }));
    this.quad.frustumCulled = false;
    this.composite.add(this.quad);
  }

  register(id, makeWorld) { this.registry.set(id, makeWorld); }
  get id() { return this.current?.id ?? null; }

  getOrCreate(id) {
    let world = this.instances.get(id);
    if (!world) {
      world = this.registry.get(id)();
      if (frozenScroll !== undefined) world.scroll = frozenScroll;
      this.instances.set(id, world);
    }
    return world;
  }

  prewarm(camera) {
    if (frozen) return;
    this.cancelPrewarm();
    let delay = 320;
    for (const id of this.registry.keys()) {
      if (this.instances.has(id)) continue;
      const timer = setTimeout(() => {
        if (this.instances.has(id) || !this.registry.has(id)) return;
        const world = this.getOrCreate(id);
        tiltCamera(camera, world);
        world.update(0, camera, 0);
        this.renderer.compile(world.scene, camera);
        tiltCamera(camera, this.current);
      }, delay);
      this.warmTimers.push(timer);
      delay += 260;
    }
  }

  cancelPrewarm() {
    for (const timer of this.warmTimers) clearTimeout(timer);
    this.warmTimers.length = 0;
  }

  switchTo(id, immediate = false) {
    if (!this.registry.has(id)) return false;
    if (id === this.id) {
      this.queued = null;
      return true;
    }

    const next = this.getOrCreate(id);
    const animate = !immediate && !this.quality.motion.matches && this.current;
    if (animate) {
      this.previous = this.current;
      this.progress = 0;
      this.queued = null;
      this.resetFade();
    } else {
      this.invalidateTargets();
      this.previous = null;
      this.queued = null;
      this.progress = 1;
    }
    this.current = next;
    this.changePending = false;
    // Update nav state & start caption transition immediately for crisp button response.
    this.onChange(next, Boolean(animate));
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
    // Clamp transition delta so synchronous world construction never jumps past half the fade on frame 1.
    let fadeDt = Math.min(dt, 0.035);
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
        this.previous = null;
        const queued = this.queued;
        this.queued = null;
        if (queued) this.switchTo(queued);
      }
    }
    tiltCamera(camera, this.current);
    // A snapshot transition holds its painted frames until the dissolve finishes.
    const motionDt = frozen || (this.previous && this.quality.snapshotTransitions) ? 0 : Math.min(dt, .05);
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
        tiltCamera(camera, world);
        renderer.setRenderTarget(this.targets[i]);
        renderer.render(world.scene, camera);
      }
      tiltCamera(camera, this.current);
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
    this.cancelPrewarm();
    this.invalidateTargets();
    for (const world of this.instances.values()) world.dispose();
    this.instances.clear();
    this.current = null;
    this.previous = null;
    this.queued = null;
    for (const target of this.targets) target.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
