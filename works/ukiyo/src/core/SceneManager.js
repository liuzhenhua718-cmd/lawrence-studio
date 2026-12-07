import {
  Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget,
} from 'three';
import { glslNoise, screenVertex } from '../utils/glslNoise.js';

const FADE_SECONDS = 0.85;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

const urlParams = new URLSearchParams(globalThis.location?.search);
function numberParam(key) {
  const value = urlParams.get(key);
  const num = Number(value);
  return value?.trim() && Number.isFinite(num) ? num : undefined;
}
const urlElev = numberParam('elev');
const urlAzim = numberParam('azim');
const urlZoom = numberParam('zoom');
const urlTx = numberParam('tx') ?? 0;
const urlTy = numberParam('ty') ?? 0.02;
const urlTz = numberParam('tz') ?? 0;
const frozen = urlParams.get('freeze') === '1';
const frozenScroll = numberParam('scroll');

export function tiltCamera(camera, world, rig = null) {
  const cfg = world?.cameraConfig ?? {};
  const hasUrlElev = urlElev !== undefined;
  const hasUrlAzim = urlAzim !== undefined;
  const hasUrlZoom = urlZoom !== undefined;
  const elevDeg = (hasUrlElev ? urlElev : (cfg.elevationDeg ?? 36) + (rig?.elev ?? 0));
  const azimDeg = (hasUrlAzim ? urlAzim : (cfg.azimuthDeg ?? 26) + (rig?.azim ?? 0));
  const elev = (Math.max(22, Math.min(68, elevDeg)) * Math.PI) / 180;
  const azim = (azimDeg * Math.PI) / 180;
  const radius = cfg.radius ?? 2.8;
  const horiz = radius * Math.cos(elev);
  const baseHalf = camera.userData.baseHalf ?? 0.62;
  const zoomMul = hasUrlZoom ? urlZoom : (cfg.zoom ?? 1.0) * (rig?.zoom ?? 1.0);
  const half = baseHalf / Math.max(0.4, zoomMul);
  if (Math.abs(camera.right - half) > 1e-5) {
    camera.left = -half;
    camera.right = half;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
  }
  const tx = urlTx + (rig?.panX ?? 0);
  const ty = urlTy;
  const tz = urlTz + (rig?.panZ ?? 0);
  camera.up.set(0, 1, 0);
  camera.position.set(tx - horiz * Math.sin(azim), ty - 0.02 + radius * Math.sin(elev), tz + horiz * Math.cos(azim));
  camera.lookAt(tx, ty, tz);
  camera.updateMatrixWorld();
}

const KASUMI_THEMES = {
  kyoto:  { mist: [0.62, 0.76, 0.88], rim: [0.94, 0.86, 0.64], strength: 0.48 },
  sakura: { mist: [0.99, 0.94, 0.89], rim: [0.96, 0.80, 0.44], strength: 0.52 },
  autumn: { mist: [0.24, 0.34, 0.54], rim: [0.80, 0.89, 1.00], strength: 0.50 },
  wave:   { mist: [0.96, 0.93, 0.85], rim: [0.94, 0.82, 0.52], strength: 0.48 },
};

export class SceneManager {
  constructor(renderer, quality, onChange) {
    this.renderer = renderer;
    this.quality = quality;
    this.onChange = onChange;
    this.registry = new Map();
    this.instances = new Map();
    this.current = null;
    this.previous = null;
    this.progress = 1;
    this.immersion = 0;
    this.elapsed = 0;
    this.pointerTarget = new Vector2(-2, -2);
    this.pointerSmooth = new Vector2(-2, -2);
    this.pointerEnergy = 0;
    this.pointerActive = false;
    this.scrollPaused = false;
    this.rig = {
      zoom: 1, targetZoom: 1,
      panX: 0, targetPanX: 0,
      panZ: 0, targetPanZ: 0,
      elev: 0, targetElev: 0,
      azim: 0, targetAzim: 0,
    };

    const samples = Math.min(quality.tier === 'high' ? 4 : 2, renderer.capabilities.maxSamples);
    this.targets = [
      new WebGLRenderTarget(1, 1, { samples }),
      new WebGLRenderTarget(1, 1, { samples }),
    ];
    this.composite = new Scene();
    this.compositeCamera = new OrthographicCamera();

    // Clean Shin-Hanga Washi Paper Fiber + Soft Kawase Hasui Twilight Bokashi Composite Pass
    // (ZERO screen-space Sobel filter hacks — all linework & detail lives authentically in geometry & local textures!)
    this.quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: {
        uOld: { value: this.targets[1].texture },
        uNew: { value: this.targets[0].texture },
        uMix: { value: 1 },
        uTexel: { value: new Vector2(1 / 1024, 1 / 1024) },
        uTime: { value: 0.0 },
        uBokashiTint: { value: new Vector3(0.012, 0.032, 0.048) },
        uBokashiStrength: { value: 0.26 },
        uImmersion: { value: 0.0 },
        uKasumiTint: { value: new Vector3(0.96, 0.93, 0.89) },
        uKasumiRim: { value: new Vector3(0.94, 0.80, 0.48) },
        uKasumiStrength: { value: 0.30 },
        uPointer: { value: new Vector2(-2.0, -2.0) },
        uPointerEnergy: { value: 0.0 },
      },
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
      vertexShader: screenVertex,
      fragmentShader: /* glsl */`
        varying vec2 vScreen;
        uniform sampler2D uOld, uNew;
        uniform float uMix, uTime;
        uniform vec2 uTexel, uPointer;
        uniform vec3 uBokashiTint, uKasumiTint, uKasumiRim;
        uniform float uBokashiStrength, uImmersion, uKasumiStrength, uPointerEnergy;
        ${glslNoise}

        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        float quintic(float t) {
          t = clamp(t, 0.0, 1.0);
          return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
        }

        // Silky Yamato-e / Rimpa Suyari-Gasumi (すやり霞) sculpted elongated cloud-mist tongue
        // Features authentic pinched waist + rounded cloud lobes + silky feathered edges + Rimpa metallic contour!
        vec2 suyarigasumiFinger(vec2 uv, float yCenter, float halfH, float xStart, float xEnd, float drift, float phase) {
          float xT = clamp((uv.x - xStart) / max(xEnd - xStart, 0.001), 0.0, 1.0);
          // Graceful tapered silk-scroll tips on both ends (0 at endpoints, full across body)
          float lenEnv = quintic(min(xT / 0.22, 1.0)) * quintic(min((1.0 - xT) / 0.24, 1.0));
          // Silky undulating horizontal ribbon centerline
          float waveY = sin(uv.x * 6.8 + drift + phase) * 0.010
                      + sin(uv.x * 13.0 - drift * 0.65 + phase * 1.6) * 0.004;
          // Authentic Yamato-e pinched waist & rounded cloud-tongue swells
          float waist = 0.56 + 0.44 * pow(0.5 + 0.5 * sin(xT * 3.14159 * 2.4 - 0.55 + phase), 1.3);
          float lobeW = halfH * waist * (0.28 + 0.72 * lenEnv);
          float dy = (uv.y - (yCenter + waveY)) / max(lobeW, 0.002);
          // Sculpted silky core (unmistakable cloud silhouette with feather-soft edges, zero blocky steps)
          float body = quintic(clamp((1.05 - abs(dy)) / 0.62, 0.0, 1.0)) * lenEnv;
          // Delicate hand-brushed Rimpa metallic edge hugging lower contour + whispered upper rim
          float lowerRim = exp(-pow((dy + 0.82) / 0.16, 2.0)) * lenEnv;
          float upperRim = exp(-pow((dy - 0.84) / 0.14, 2.0)) * lenEnv * 0.42;
          return vec2(body, clamp(lowerRim + upperRim, 0.0, 1.0));
        }

        vec3 sampleScene(vec2 uv) {
          vec3 c = texture2D(uNew, uv).rgb;
          if (uMix < 1.0) c = mix(texture2D(uOld, uv).rgb, c, uMix);
          return c;
        }

        void main() {
          vec2 uv = vec2(vScreen.x, 1.0 - vScreen.y);
          vec3 col = sampleScene(uv);

          // 1) Crisp Contrast-Adaptive Micro-Sharpening (CAS) — restores razor-sharp woodblock ink, eaves & foliage
          vec3 nN = sampleScene(uv + vec2(0.0, uTexel.y));
          vec3 nS = sampleScene(uv - vec2(0.0, uTexel.y));
          vec3 nE = sampleScene(uv + vec2(uTexel.x, 0.0));
          vec3 nW = sampleScene(uv - vec2(uTexel.x, 0.0));
          vec3 minC = min(col, min(min(nN, nS), min(nE, nW)));
          vec3 maxC = max(col, max(max(nN, nS), max(nE, nW)));
          vec3 avg4 = (nN + nS + nE + nW) * 0.25;
          float contrastMask = clamp(1.0 - luma(maxC - minC) * 1.4, 0.25, 1.0);
          col = clamp(col + (col - avg4) * (0.34 * contrastMask), minC * 0.92, maxC * 1.06);

          // 2) Delicate Airy Highlight Bloom (透亮辉光) — luminous sunlit/moonlit radiance without washing blacks
          vec2 bOff = uTexel * 3.2;
          vec3 b0 = sampleScene(uv + vec2( bOff.x,  bOff.y));
          vec3 b1 = sampleScene(uv + vec2(-bOff.x,  bOff.y));
          vec3 b2 = sampleScene(uv + vec2( bOff.x, -bOff.y));
          vec3 b3 = sampleScene(uv + vec2(-bOff.x, -bOff.y));
          vec3 bloomSrc = (
            b0 * smoothstep(0.58, 1.02, luma(b0)) +
            b1 * smoothstep(0.58, 1.02, luma(b1)) +
            b2 * smoothstep(0.58, 1.02, luma(b2)) +
            b3 * smoothstep(0.58, 1.02, luma(b3))
          ) * 0.25;

          // 3) Subtle handmade Echizen washi paper tooth (ultra-fine, never noisy or muddy)
          float fiberH = valueNoise(uv * vec2(260.0, 38.0)) - 0.5;
          float fiberV = valueNoise(uv * vec2(40.0, 270.0)) - 0.5;
          float finePulp = (valueNoise(uv * 560.0) - 0.5) * 0.45 + (fbm2(uv * 30.0, 2) - 0.2) * 0.55;
          float washi = fiberH * 0.0065 + fiberV * 0.0055 + finePulp * 0.0060;
          col += vec3(washi * 1.00, washi * 0.96, washi * 0.88) * (0.28 + 0.72 * luma(col));

          // 4) Luminous Crystal-Clear Shin-Hanga Grading: bright sunlit whites, clean translucent shadows & vibrance
          float lum = luma(col);
          vec3 crystalHi = vec3(1.06, 1.055, 1.045);
          vec3 cleanShadow = vec3(0.95, 0.99, 1.05);
          col *= mix(cleanShadow, crystalHi, smoothstep(0.12, 0.78, lum));
          // Gentle luminous midtone lift + clean color vibrance (banishes grey/chalky veil)
          col = pow(max(col, 0.0), vec3(0.965));
          float satL = luma(col);
          float satAmt = 1.0 + 0.13 * (1.0 - smoothstep(0.55, 0.95, satL));
          col = mix(vec3(satL), col, satAmt);
          // Screen-blend airy highlight bloom so bright snow, sakura, moon & lanterns truly glow
          col = col + bloomSrc * (1.0 - col * 0.65) * 0.20;
          // Soft knee only above 0.92 so highlights stay bright & radiant instead of crushed at 0.90
          vec3 knee = 0.92 + (1.0 - exp(-(max(col - 0.92, 0.0)) * 5.0)) * 0.08;
          col = mix(col, knee, step(vec3(0.92), col));

          // 5) Silky Interactive Rimpa Suyari-Gasumi (すやり霞) Emaki Cloud-Mist Ribbons
          // Sculpted horizontal cloud tongues with metallic Rimpa gold/silver contour & cursor mist-parting!
          float immQ = quintic(uImmersion);
          float mistGain = (0.30 + 0.70 * immQ) * uKasumiStrength;
          if (mistGain > 0.005) {
            // Interactive "hand parting the clouds" (拨云见景) around live cursor
            float pDist = length((uv - uPointer) * vec2(1.0, 1.35));
            float partMask = 1.0 - (1.0 - quintic((pDist - 0.04) / 0.20)) * uPointerEnergy * 0.85;
            float partRim  = exp(-pow((pDist - 0.13) / 0.055, 2.0)) * uPointerEnergy;

            // Keep center focal subjects (shrine roof, pagoda spire, wave crests, machiya) completely unobstructed
            float centerClear = 1.0 - 0.55 * exp(-dot((uv - vec2(0.50, 0.52)) * vec2(2.1, 2.6), (uv - vec2(0.50, 0.52)) * vec2(2.1, 2.6)));

            // Interleaved sculpted emaki cloud tongues (upper-left, upper-right, high-margin, lower-left & lower-right wisps)
            float tSlow = uTime * 0.16;
            vec2 f1 = suyarigasumiFinger(uv, 0.892, 0.044, -0.06, 0.54,  tSlow,        0.3);
            vec2 f2 = suyarigasumiFinger(uv, 0.848, 0.036,  0.46, 1.06, -tSlow * 0.82, 2.2);
            vec2 f3 = suyarigasumiFinger(uv, 0.946, 0.038,  0.16, 0.88,  tSlow * 0.52, 4.1);
            vec2 f4 = suyarigasumiFinger(uv, 0.128, 0.032, -0.05, 0.42,  tSlow * 0.68, 1.1) * immQ;
            vec2 f5 = suyarigasumiFinger(uv, 0.088, 0.028,  0.60, 1.06, -tSlow * 0.60, 3.0) * immQ;

            // Silky layered cloud body (soft vertical satin sheen, zero gritty noise)
            float silkSheen = 0.88 + 0.12 * sin(uv.x * 8.5 + uv.y * 18.0 - uTime * 0.30);
            float rawCore = max(max(f1.x * 0.90, f2.x * 0.84), max(f3.x * 0.82, max(f4.x * 0.72, f5.x * 0.66)));
            float mistBody = clamp(rawCore * silkSheen * centerClear * partMask, 0.0, 1.0);
            float mistRim  = clamp(max(max(f1.y, f2.y * 0.92), max(f3.y * 0.75, max(f4.y * 0.85, f5.y * 0.80))) * centerClear * partMask, 0.0, 1.0);

            // Delicate rotated Rimpa gold/silver foil flecks (切箔 / 金砂子) STRICTLY inside the visible mist core!
            float fleckMask = smoothstep(0.36, 0.76, mistBody);
            float gSpark = 0.0;
            if (fleckMask > 0.01) {
              vec2 gGrid = uv * vec2(96.0, 96.0);
              vec2 gId = floor(gGrid);
              vec2 gUv = fract(gGrid) - 0.5;
              float gh = fract(sin(dot(gId, vec2(127.1, 311.7))) * 43758.5453);
              if (gh > 0.89) {
                vec2 gOff = vec2(fract(gh * 31.7), fract(gh * 73.3)) - 0.5;
                float ang = gh * 6.2831;
                vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (gUv - gOff * 0.42);
                float sz = 0.09 + 0.12 * fract(gh * 19.1);
                // Tilted soft-glowing foil diamond + subtle halo (zero square pixels!)
                float foil = smoothstep(sz * 1.45, sz * 0.35, abs(q.x) * 1.25 + abs(q.y) * 0.95);
                float halo = exp(-dot(q, q) / (sz * sz * 3.8)) * 0.42;
                float twink = 0.65 + 0.35 * sin(uTime * 1.7 + gh * 48.0);
                gSpark = (foil + halo) * twink * fleckMask;
              }
            }

            // Luminous silky veil + unmistakable hand-brushed Rimpa gold/silver contour
            vec3 silkMist = mix(uKasumiTint, max(col, uKasumiTint), 0.32);
            col = mix(col, silkMist, mistBody * mistGain);
            float rimAlpha = clamp((mistRim * 0.44 + partRim * mistBody * 0.48) * (0.45 + 0.55 * immQ), 0.0, 0.46);
            col = mix(col, uKasumiRim, rimAlpha);
            col += uKasumiRim * gSpark * (0.34 + 0.30 * immQ);
          }

          // 6) Threshold Cloud-Parting Breath (穿窗破霞): as viewer steps through the moon window (0 < uImmersion < 1),
          // a luminous silk-gold veil sweeps gracefully outward from center so the transition feels like parting clouds!
          float transPulse = sin(clamp(uImmersion, 0.0, 1.0) * 3.14159265);
          if (transPulse > 0.01) {
            float rad = length((uv - 0.5) * 2.0);
            float waveEdge = 0.25 + uImmersion * 1.15;
            float ringBreath = exp(-pow((rad - waveEdge) / 0.36, 2.0)) * transPulse;
            float softVeil = quintic((rad - 0.22) / 0.92) * transPulse * 0.34;
            col = mix(col, max(col, uKasumiTint), clamp(softVeil + ringBreath * 0.28, 0.0, 0.45));
            col += uKasumiRim * ringBreath * 0.14;
          }

          // Silky quintic Shin-Hanga edge framing (smooth, barely-there breath around outer perimeter)
          vec2 cp = uv * 2.0 - 1.0;
          float bokashi = quintic((length(cp) - 0.74) / 0.62);
          col = mix(col, mix(col * 0.94, uBokashiTint, 0.16), bokashi * uBokashiStrength * 0.62);

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.quad.frustumCulled = false;
    this.composite.add(this.quad);
  }

  register(id, makeWorld) {
    this.registry.set(id, makeWorld);
  }

  get id() {
    return this.current?.id ?? null;
  }

  getOrCreate(id) {
    let world = this.instances.get(id);
    if (!world) {
      world = this.registry.get(id)();
      // Upgrade all scene textures with high anisotropic filtering for razor-sharp clarity at grazing camera angles
      const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 1);
      if (maxAniso > 1) {
        const upgradeTex = (tex) => {
          if (tex && tex.isTexture && tex.anisotropy < maxAniso) {
            tex.anisotropy = maxAniso;
            tex.needsUpdate = true;
          }
        };
        if (world.textures) for (const tex of world.textures) upgradeTex(tex);
        world.scene?.traverse((o) => {
          const mats = o.material ? [o.material].flat() : [];
          for (const m of mats) {
            upgradeTex(m.map);
            if (m.uniforms) {
              for (const u of Object.values(m.uniforms)) upgradeTex(u?.value);
            }
          }
        });
      }
      if (frozen) world.scrollEnabled = false;
      if (frozenScroll !== undefined) world.scroll = frozenScroll;
      world.setImmersion?.(this.immersion);
      this.instances.set(id, world);
    }
    return world;
  }

  setImmersion(v) {
    this.immersion = v;
    this.current?.setImmersion?.(v);
    this.previous?.setImmersion?.(v);
    if (v < 0.35) this.resetCamera();
  }

  setPointerUv(u, v, active = true) {
    this.pointerActive = active;
    if (active) this.pointerTarget.set(u, v);
  }

  adjustZoom(delta) {
    this.rig.targetZoom = Math.max(0.85, Math.min(2.15, this.rig.targetZoom * Math.exp(-delta * 0.0014)));
  }

  adjustOrbitPan(dxPx, dyPx, isOrbit = false) {
    if (isOrbit) {
      this.rig.targetAzim = Math.max(-18, Math.min(18, this.rig.targetAzim + dxPx * 0.09));
      this.rig.targetElev = Math.max(-12, Math.min(12, this.rig.targetElev + dyPx * 0.07));
    } else {
      const scale = 0.0011 / Math.max(0.8, this.rig.zoom);
      this.rig.targetPanX = Math.max(-0.26, Math.min(0.26, this.rig.targetPanX - dxPx * scale));
      this.rig.targetPanZ = Math.max(-0.26, Math.min(0.26, this.rig.targetPanZ - dyPx * scale));
    }
  }

  focusPoint(x, z, zoom = 1.65) {
    this.rig.targetPanX = Math.max(-0.26, Math.min(0.26, x));
    this.rig.targetPanZ = Math.max(-0.26, Math.min(0.26, z));
    this.rig.targetZoom = Math.max(0.85, Math.min(2.15, zoom));
  }

  resetCamera() {
    this.rig.targetZoom = 1;
    this.rig.targetPanX = 0;
    this.rig.targetPanZ = 0;
    this.rig.targetElev = 0;
    this.rig.targetAzim = 0;
  }

  isCameraMoved() {
    return (
      Math.abs(this.rig.targetZoom - 1) > 0.04 ||
      Math.abs(this.rig.targetPanX) > 0.015 ||
      Math.abs(this.rig.targetPanZ) > 0.015 ||
      Math.abs(this.rig.targetElev) > 0.5 ||
      Math.abs(this.rig.targetAzim) > 0.5
    );
  }

  setScrollPaused(paused) {
    this.scrollPaused = Boolean(paused);
    const allowScroll = !frozen && !this.scrollPaused;
    for (const w of this.instances.values()) {
      w.scrollEnabled = allowScroll;
      w.setScrollPaused?.(this.scrollPaused);
    }
  }

  toggleScrollPaused() {
    this.setScrollPaused(!this.scrollPaused);
    return this.scrollPaused;
  }

  triggerWindGust(strength = 1.0) {
    this.current?.triggerWindGust?.(strength);
  }

  switchTo(id, immediate = false) {
    if (!this.registry.has(id)) return false;
    if (id === this.id) return true;
    const next = this.getOrCreate(id);
    next.scrollEnabled = !frozen && !this.scrollPaused;
    next.setScrollPaused?.(this.scrollPaused);
    this.resetCamera();
    const animate = !immediate && !this.quality.motion.matches && this.current;
    if (animate) {
      this.previous = this.current;
      this.progress = 0;
    } else {
      this.previous = null;
      this.progress = 1;
    }
    this.current = next;
    this.onChange?.(next, Boolean(animate));
    return true;
  }

  resize(width, height) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    for (const t of this.targets) t.setSize(w, h);
    this.quad.material.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  invalidateTargets() {
    this.previous = null;
    this.progress = 1;
  }

  update(dt, camera) {
    if (!this.current) return;
    const step = frozen ? 0 : dt;
    this.elapsed += step;
    // Smoothly damp interactive diorama camera rig & cursor mist-parting coordinate
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 7.5);
    const immEase = this.immersion * this.immersion * (3 - 2 * this.immersion);
    const desiredZoom = this.rig.targetZoom * (1 + 0.05 * immEase);
    const desiredElev = this.rig.targetElev - 3.2 * immEase;
    this.rig.zoom += (desiredZoom - this.rig.zoom) * k;
    this.rig.panX += (this.rig.targetPanX - this.rig.panX) * k;
    this.rig.panZ += (this.rig.targetPanZ - this.rig.panZ) * k;
    this.rig.elev += (desiredElev - this.rig.elev) * k;
    this.rig.azim += (this.rig.targetAzim - this.rig.azim) * k;

    const pk = 1 - Math.exp(-Math.min(dt, 0.05) * 6.5);
    if (this.pointerActive) {
      this.pointerSmooth.lerp(this.pointerTarget, pk);
    }
    this.pointerEnergy += ((this.pointerActive ? 1 : 0) - this.pointerEnergy) * (1 - Math.exp(-Math.min(dt, 0.05) * 4.5));

    this.current.update(step, camera);
    if (this.previous) {
      this.previous.update(step, camera);
      this.progress = Math.min(1, this.progress + dt / FADE_SECONDS);
      if (this.progress >= 1) this.previous = null;
    }
  }

  render(camera) {
    if (!this.current) return;
    if (this.previous) {
      tiltCamera(camera, this.previous, this.rig);
      this.renderer.setRenderTarget(this.targets[1]);
      this.renderer.render(this.previous.scene, camera);
      this.quad.material.uniforms.uMix.value = ease(this.progress);
    } else {
      this.quad.material.uniforms.uMix.value = 1.0;
    }

    const curCfg = this.current.compositeConfig;
    const prevCfg = this.previous?.compositeConfig;
    const mixVal = this.quad.material.uniforms.uMix.value;
    const t0 = prevCfg?.bokashiTint ?? [0.012, 0.032, 0.048];
    const t1 = curCfg?.bokashiTint ?? [0.012, 0.032, 0.048];
    const s0 = prevCfg?.bokashiStrength ?? 0.26;
    const s1 = curCfg?.bokashiStrength ?? 0.26;
    this.quad.material.uniforms.uBokashiTint.value.set(
      t0[0] + (t1[0] - t0[0]) * mixVal,
      t0[1] + (t1[1] - t0[1]) * mixVal,
      t0[2] + (t1[2] - t0[2]) * mixVal
    );
    this.quad.material.uniforms.uBokashiStrength.value = s0 + (s1 - s0) * mixVal;
    this.quad.material.uniforms.uImmersion.value = this.immersion;
    this.quad.material.uniforms.uTime.value = this.elapsed;
    this.quad.material.uniforms.uPointer.value.copy(this.pointerSmooth);
    this.quad.material.uniforms.uPointerEnergy.value = this.pointerEnergy;
    const k0 = KASUMI_THEMES[this.previous?.id] ?? KASUMI_THEMES[this.current.id] ?? KASUMI_THEMES.sakura;
    const k1 = KASUMI_THEMES[this.current.id] ?? KASUMI_THEMES.sakura;
    this.quad.material.uniforms.uKasumiTint.value.set(
      k0.mist[0] + (k1.mist[0] - k0.mist[0]) * mixVal,
      k0.mist[1] + (k1.mist[1] - k0.mist[1]) * mixVal,
      k0.mist[2] + (k1.mist[2] - k0.mist[2]) * mixVal
    );
    this.quad.material.uniforms.uKasumiRim.value.set(
      k0.rim[0] + (k1.rim[0] - k0.rim[0]) * mixVal,
      k0.rim[1] + (k1.rim[1] - k0.rim[1]) * mixVal,
      k0.rim[2] + (k1.rim[2] - k0.rim[2]) * mixVal
    );
    this.quad.material.uniforms.uKasumiStrength.value = k0.strength + (k1.strength - k0.strength) * mixVal;

    tiltCamera(camera, this.current, this.rig);
    this.renderer.setRenderTarget(this.targets[0]);
    this.renderer.render(this.current.scene, camera);

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.composite, this.compositeCamera);
  }

  dispose() {
    for (const w of this.instances.values()) w.dispose();
    this.instances.clear();
    for (const t of this.targets) t.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
