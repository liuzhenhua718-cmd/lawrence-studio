import * as THREE from '../../vendor/three.module.js';

/**
 * THE MIDNIGHT EXPRESS V4 — 35mm Cinema Post-Process + Hardware-Depth Optical DOF (景深)
 * Directly inherits MIDNIGHT ENIGMA's acclaimed filmic shoulder, tungsten halation,
 * wet-lens raindrops, lightning flash, and adds TRUE physical Depth-of-Field (CoC bokeh gather)
 * driven by the WebGL2 RenderTarget DepthTexture!
 */
export class CinemaPostV4 {
  constructor(renderer, { isReducedMotion = false } = {}) {
    this.renderer = renderer;
    this.isReducedMotion = isReducedMotion;
    const pr = renderer.getPixelRatio();
    const rw = Math.max(2, Math.round(window.innerWidth * pr));
    const rh = Math.max(2, Math.round(window.innerHeight * pr));
    const isWebGL2 = renderer.capabilities.isWebGL2;

    this.depthTex = new THREE.DepthTexture(rw, rh);
    this.depthTex.format = THREE.DepthStencilFormat;
    this.depthTex.type = THREE.UnsignedInt248Type;
    this.depthTex.minFilter = THREE.NearestFilter;
    this.depthTex.magFilter = THREE.NearestFilter;

    this.rt = new THREE.WebGLRenderTarget(rw, rh, {
      type: isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: true,
      depthTexture: this.depthTex,
    });

    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.mat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        tDepth: { value: this.depthTex },
        uResolution: { value: new THREE.Vector2(rw, rh) },
        uNearFar: { value: new THREE.Vector2(0.1, 140.0) },
        uTime: { value: 0.0 },
        // Physical Optical Depth-of-Field (景深) controls
        uFocusDist: { value: 6.5 },     // focal plane in meters
        uFocusRange: { value: 4.5 },    // sharp depth band in meters
        uDofStrength: { value: 0.55 },  // bokeh blur radius multiplier (0 = off)
        uBokehRadius: { value: 6.5 },
        uOpticBlur: { value: 0.0 },     // transition optical rack blur
        // Film & atmosphere
        uRainLens: { value: 0.0 },
        uLensDrops: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0.5, 0.5, 0.02, 0.0)) },
        uHalationBoost: { value: 1.12 },
        uLightning: { value: 0.0 },
        uVignette: { value: 0.16 },
        uBypassGrade: { value: 0.0 },   // 1.0 in debug RGB/Depth/Normal/Seg modes
        uReducedMotion: { value: isReducedMotion ? 1.0 : 0.0 },
        // Threshold color-temperature & iris exposure adaptation (Act II cold corridor -> Act III warm cabin)
        uTempAdapt: { value: 0.0 },
        uExposureAdapt: { value: 0.0 },
        // Cinematic 3D Portal Traversal (穿梭) & Time-Reversal (倒流) VFX
        uPortalWarp: { value: 0.0 },
        uPortalMode: { value: 0 },      // 1 = station->train surge, 2 = compartment gold door flood, 3 = crimson door seal, 4 = tunnel dip
        uPortalCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uRewind: { value: 0.0 },
        uFrozenGlow: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uResolution;
        uniform vec2 uNearFar;
        uniform float uTime;
        uniform float uFocusDist;
        uniform float uFocusRange;
        uniform float uDofStrength;
        uniform float uBokehRadius;
        uniform float uOpticBlur;
        uniform float uRainLens;
        uniform vec4 uLensDrops[6];
        uniform float uHalationBoost;
        uniform float uLightning;
        uniform float uVignette;
        uniform float uBypassGrade;
        uniform float uReducedMotion;
        uniform float uTempAdapt;
        uniform float uExposureAdapt;
        uniform float uPortalWarp;
        uniform int uPortalMode;
        uniform vec2 uPortalCenter;
        uniform float uRewind;
        uniform float uFrozenGlow;
        varying vec2 vUv;

        const vec3 LUMA_W = vec3(0.2126, 0.7152, 0.0722);

        float calcLuma(vec3 rgb) {
          return dot(rgb, LUMA_W);
        }

        float linearizeDepth(float d) {
          float n = uNearFar.x;
          float f = uNearFar.y;
          float z = d * 2.0 - 1.0;
          return (2.0 * n * f) / max(f + n - z * (f - n), 0.0001);
        }

        float computeCoC(float zMeters) {
          float f = max(uFocusDist, 0.22);
          float z = max(zMeters, 0.22);
          // True 35mm thin-lens optical Circle of Confusion: proportional to |1/z - 1/f|
          float optical = abs(1.0 / z - 1.0 / f) * (f * f / max(uFocusRange, 0.12));
          float scale = z < f ? 1.18 : 0.86;
          float c = smoothstep(0.24, 1.85, optical * scale);
          return clamp(c * uDofStrength, 0.0, 1.0);
        }

        vec3 sceneSample(vec2 uv) {
          return max(texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb, vec3(0.0));
        }

        vec3 highlightExtract(vec3 rgb) {
          float l = calcLuma(rgb);
          const float threshold = 0.42;
          const float knee = 0.16;
          float soft = clamp(l - threshold + knee, 0.0, 2.0 * knee);
          float excess = max(l - threshold, soft * soft / (4.0 * knee));
          return rgb * (excess / max(l, 0.0001)) / (1.0 + excess * 0.55);
        }

        float acesFit(float x) {
          return x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
        }

        vec3 filmShoulder(vec3 rgb) {
          float peak = max(rgb.r, max(rgb.g, rgb.b));
          const float start = 0.56;
          float shoulder = (acesFit(start + max(peak - start, 0.0) * 1.50) - acesFit(start))
            / (2.51 / 2.43 - acesFit(start));
          float rolled = min(peak, start) + (1.0 - start) * shoulder;
          return rgb * (rolled / max(peak, 0.0001));
        }

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void sampleRainLens(vec2 uv, out vec2 offset, out float blurAmt, out float glint) {
          offset = vec2(0.0);
          blurAmt = 0.0;
          glint = 0.0;
          if (uRainLens <= 0.005) return;
          float aspect = uResolution.x / max(uResolution.y, 1.0);
          // 1. Large sliding refractive raindrop beads + wet vertical streak trails right above each sliding bead
          for (int i = 0; i < 6; i++) {
            vec4 d = uLensDrops[i];
            if (d.w <= 0.005) continue;
            vec2 dv = (uv - d.xy) * vec2(aspect, 1.0);
            dv.y *= 0.78;
            float r = length(dv) / max(d.z, 0.004);
            if (r < 1.35) {
              float dome = (1.0 - smoothstep(0.08, 1.0, r));
              offset += -dv * dome * 0.24 * d.w;
              blurAmt = max(blurAmt, (1.0 - smoothstep(0.22, 1.25, r)) * d.w);
              float rim = smoothstep(0.64, 0.92, r) * (1.0 - smoothstep(0.92, 1.08, r));
              glint += rim * (0.35 + max(0.0, -dv.y / max(d.z, 0.004)) * 0.95) * d.w * 0.42;
            }
            // Glistening narrow water-streak trail left behind above the sliding raindrop bead!
            float trailY = uv.y - d.xy.y;
            if (trailY > 0.0 && trailY < 0.26) {
              float wiggle = sin(uv.y * 55.0 + float(i) * 2.1) * 0.0022;
              float tx = abs((uv.x - d.xy.x + wiggle) * aspect) / max(d.z * 0.42, 0.002);
              float tMask = (1.0 - smoothstep(0.0, 1.0, tx)) * (1.0 - smoothstep(0.0, 0.26, trailY)) * d.w;
              offset += vec2((uv.x - d.xy.x) * -0.18, -0.003) * tMask;
              glint += tMask * 0.16;
            }
          }
          // 2. Sparse crystal-clear refractive 35mm lens-glass water droplets & subtle trails (ZERO opaque white dots!)
          vec2 grid = vec2(9.5, 3.8);
          vec2 guv = uv * grid;
          vec2 id = floor(guv);
          float h = hash21(id + 7.13);
          if (h > 0.58) {
            float speed = 0.065 + fract(h * 13.7) * 0.075;
            float slide = fract(uTime * speed + h * 9.3);
            vec2 cell = fract(guv) - vec2(0.5 + (fract(h * 31.1) - 0.5) * 0.48, 1.0 - slide);
            cell.x *= aspect * (grid.y / grid.x);
            float beadR = 0.038 + fract(h * 19.3) * 0.032;
            float dBead = length(cell * vec2(1.0, 0.72));
            float rn = dBead / max(beadR, 0.004);
            float beadDome = 1.0 - smoothstep(0.10, 1.0, rn);
            float beadRim = smoothstep(0.66, 0.92, rn) * (1.0 - smoothstep(0.92, 1.06, rn)) * max(0.0, -cell.y / max(beadR, 0.004));
            float trail = (1.0 - smoothstep(0.0, beadR * 0.30, abs(cell.x)))
              * smoothstep(0.0, 0.04, cell.y) * (1.0 - smoothstep(0.04, 0.42, cell.y));
            float edgeWeight = 0.35 + 0.65 * smoothstep(0.20, 0.76, length((uv - 0.5) * vec2(1.3, 1.0)));
            float life = smoothstep(0.0, 0.14, slide) * (1.0 - smoothstep(0.84, 1.0, slide));
            offset += -cell * (beadDome * 0.055 + trail * 0.012) * edgeWeight * life;
            glint += (beadRim * 0.24 + trail * 0.045) * edgeWeight * life;
          }
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          if (uBypassGrade > 0.5) {
            gl_FragColor = vec4(pow(sceneSample(vUv), vec3(1.0 / 2.2)), 1.0);
            return;
          }

          vec2 lensOffset;
          float lensBlur, lensGlint;
          sampleRainLens(vUv, lensOffset, lensBlur, lensGlint);
          vec2 uv = vUv + lensOffset * uRainLens;

          // 1. Hardware-Depth Physical Optical Depth-of-Field (16-tap Golden-Angle Bokeh Disc)
          float centerZ = linearizeDepth(texture2D(tDepth, clamp(uv, 0.001, 0.999)).r);
          float centerCoC = uReducedMotion > 0.5 ? 0.0 : max(computeCoC(centerZ), uOpticBlur * 0.65);

          vec3 col = sceneSample(uv);
          if (centerCoC > 0.025) {
            float maxRadPx = (uBokehRadius + uOpticBlur * 9.0) * clamp(uResolution.y / 900.0, 0.7, 1.85) * centerCoC;
            vec3 acc = col * 1.15;
            float wSum = 1.15;
            const float GOLDEN = 2.39996323;
            for (int i = 1; i <= 16; i++) {
              float fi = float(i);
              float r = sqrt(fi / 16.0) * maxRadPx;
              float a = fi * GOLDEN;
              vec2 tapUv = clamp(uv + vec2(cos(a), sin(a)) * r * texel, 0.001, 0.999);
              float tapZ = linearizeDepth(texture2D(tDepth, tapUv).r);
              float tapCoC = max(computeCoC(tapZ), uOpticBlur * 0.65);
              // Prevent sharp midground subject from bleeding into out-of-focus background,
              // while allowing foreground bokeh elements to halo softly over distant planes!
              float bgGuard = (tapZ < centerZ - 0.30) ? max(tapCoC, centerCoC * 0.65) : 1.0;
              float w = max(0.06, bgGuard * (0.30 + 0.70 * tapCoC));
              vec3 tapCol = sceneSample(tapUv);
              // Creamy anamorphic bokeh disc highlight lift on warm tungsten & city lights
              float bokehBoost = 1.0 + smoothstep(0.48, 0.92, calcLuma(tapCol)) * centerCoC * 0.58;
              acc += tapCol * w * bokehBoost;
              wSum += w;
            }
            col = acc / wSum;
          }

          if (centerCoC < 0.14) {
            float y = calcLuma(col);
            float localMean = 0.0;
            for (int j = -1; j <= 1; j++) {
              for (int i = -1; i <= 1; i++) {
                float weight = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0);
                localMean += weight * calcLuma(sceneSample(uv + vec2(float(i), float(j)) * texel));
              }
            }
            float detail = y - localMean / 16.0;
            float knee = smoothstep(0.025, 0.14, y) * (1.0 - smoothstep(0.65, 1.1, y));
            float strength = knee * (1.0 - smoothstep(0.03, 0.14, centerCoC));
            col *= 1.0 + strength * 0.16 * detail / (0.035 + y + 3.0 * abs(detail));
          }

          float portalClosure = (uPortalWarp > 0.0 && uPortalMode > 0)
            ? smoothstep(0.0, 1.0, 1.0 - abs(2.0 * uPortalWarp - 1.0)) : 0.0;
          float effRewind = uRewind * (1.0 - portalClosure);
          float effLightning = uLightning * (1.0 - portalClosure);

          // 2. Clean optical corner micro-CA (zero purple/green fringe around central subjects & detective!)
          vec2 centered = uv - 0.5;
          float dist2 = dot(centered, centered);
          float cornerMask = smoothstep(0.18, 0.52, dist2);
          vec2 caOff = centered * (0.0007 * cornerMask) + vec2(0.0032 * effRewind * (0.5 + 0.5 * sin(uTime * 24.0 + uv.y * 18.0)), 0.0);
          col.r = mix(col.r, sceneSample(uv + caOff).r, 0.25 * cornerMask + effRewind * 0.42);
          col.b = mix(col.b, sceneSample(uv - caOff).b, 0.25 * cornerMask + effRewind * 0.42);

          // 2b. Time-Reversal (倒流) crisp optical prism chroma + subtle cold-indigo vignette (ZERO milky grey rings!)
          if (effRewind > 0.008 && uReducedMotion < 0.5) {
            float edgeRing = smoothstep(0.24, 0.78, dist2 * 1.45);
            col = mix(col, col * vec3(0.76, 0.90, 1.22), edgeRing * effRewind * 0.48);
            col += vec3(0.014, 0.024, 0.048) * edgeRing * effRewind;
          }

          // 2c. 00:00 Frozen-Time subtle antique-gold crystalline rim glow
          if (uFrozenGlow > 0.01) {
            float rim = smoothstep(0.24, 0.78, dist2 * 1.55);
            float still = uFrozenGlow*(1.-portalClosure);
            col *= mix(vec3(1.),vec3(.62,.82,1.06)*(1.-.48*rim),still*(1.-smoothstep(.12,.50,calcLuma(col))));
            col += vec3(.005,.010,.020)*rim*still;
          }

          // 3. 8-tap Warm Tungsten Bloom, Restrained 35mm Film Halation & Cool Lightning Halo
          vec3 innerGlow = vec3(0.0);
          vec3 outerGlow = vec3(0.0);
          float scale = clamp(uResolution.y / 900.0, 0.65, 2.0);
          float r1 = 3.6 * scale;
          float r2 = 10.8 * scale;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.78539816 + 0.3927;
            vec2 dir = vec2(cos(a), sin(a));
            innerGlow += highlightExtract(sceneSample(uv + dir * r1 * texel));
            outerGlow += highlightExtract(sceneSample(uv + dir * r2 * texel));
          }
          vec3 glowMix = (innerGlow * 0.050 + outerGlow * 0.019) * uHalationBoost;
          float warmBias = smoothstep(-0.04, 0.14, (outerGlow.r - outerGlow.b) / max(calcLuma(outerGlow), 0.001));
          vec3 haloTint = mix(vec3(0.84, 0.92, 1.06), vec3(1.08, 0.90, 0.64), 0.72 + 0.28 * warmBias);
          col += glowMix * haloTint;
          // Restrained 35mm red-orange emulsion halation strictly on warm tungsten peaks (zero muddy lift in blacks)
          col += calcLuma(outerGlow) * vec3(1.0, 0.27, 0.088) * (0.016 * uHalationBoost * (0.35 + 0.65 * warmBias));
          // Crisp restrained cold-blue optical halation on lightning peaks
          if (effLightning > 0.01) {
            col += calcLuma(outerGlow) * vec3(0.46, 0.72, 1.0) * (0.018 * effLightning);
          }

          // Wet lens drop specular glint (only catches existing scene highlights, never floats over pure black)
          col += vec3(0.82, 0.88, 0.98) * lensGlint * uRainLens * smoothstep(0.04, 0.24, calcLuma(col));

          // Lightning crisp blue-white highlight flash (multiplicative so obsidian blacks stay velvety!)
          if (effLightning > 0.005) {
            float l = calcLuma(col);
            col *= 1.0 + vec3(0.22, 0.34, 0.52) * effLightning * (0.28 + 0.72 * smoothstep(0.06, 0.48, l));
          }

          // Subtle threshold iris exposure & color-temperature adaptation (cold corridor -> warm Pullman wood)
          if (abs(uTempAdapt) > 0.002 || abs(uExposureAdapt) > 0.002) {
            float adaptLuma = smoothstep(0.015, 0.26, calcLuma(col));
            vec3 warmBalance = mix(vec3(1.0), vec3(1.055, 1.008, 0.935), clamp(uTempAdapt, 0.0, 1.0) * adaptLuma);
            col *= warmBalance * (1.0 + uExposureAdapt * adaptLuma);
          }

          // Optical movement peaks while the physical jamb, warm doorway, or obsidian tunnel hides the cut.
          // STRICTLY neutral warm-charcoal obsidian (ZERO blue glow or blue-screen cast!).
          if (uPortalWarp > 0.0 && uPortalMode > 0) {
            float t = uPortalWarp;
            float closure = portalClosure;
            vec2 delta = uv - (uPortalMode == 1 ? vec2(0.5) : uPortalCenter);
            if (uReducedMotion < 0.5) {
              vec3 rush = vec3(0.0);
              for (int k = 1; k <= 4; k++) {
                rush += sceneSample(uv - delta * float(k) * 0.014 * closure);
              }
              col = mix(col, rush * 0.25, closure * 0.42);
            }
            vec3 obsidian = vec3(0.00024, 0.00022, 0.00020);
            if (uPortalMode == 1) {
              float jamb = t <= 0.5 ? uv.x - uPortalCenter.x
                                    : mix(-0.04, 1.04, closure) - uv.x;
              col = mix(col, obsidian, smoothstep(-0.022, 0.022, jamb) * smoothstep(0.0, 0.16, closure));
              col += vec3(0.28, 0.15, 0.048) * exp(-abs(jamb) * 240.0) * closure;
            } else if (uPortalMode == 2) {
              vec2 opening = delta * vec2(uResolution.x / uResolution.y, 0.52);
              float beam = exp(-dot(opening, opening) / mix(0.008, 0.105, closure));
              vec3 light = mix(vec3(0.807, 0.491, 0.147), vec3(1.0, 0.888, 0.672), beam);
              col = mix(col, obsidian + light * beam, closure);
            } else if (uPortalMode == 3) {
              float slit = exp(-abs(delta.x) * uResolution.x * 0.65);
              col = mix(col, obsidian, smoothstep(.59-closure*.68,.67-closure*.68,abs(delta.x)));
              col += vec3(0.58, 0.18, 0.055) * slit * exp(-delta.y * delta.y * 14.0)
                     * closure * (1.0 - smoothstep(0.92, 1.0, closure));
            } else {
              // Diagonal travelling shutters carry the cabin into the vault.
              float blade = abs(delta.x+.30*delta.y);
              float edge = .83-closure*.92;
              float shutter = smoothstep(edge-.06,edge+.06,blade);
              float rimLight = exp(-abs(blade-edge)*98.);
              col = mix(col,obsidian,shutter) + vec3(.19,.064,.018)*rimLight;
            }
          }

          // 4. Deepened Film-Noir Dark Deco Shoulder (deeper velvety shadows while keeping warm lamps & city lights luminous!)
          if (uRainLens > 0.005) {
            col += mix(vec3(0.56, 0.72, 0.96), vec3(0.96, 0.82, 0.58), 0.32) * lensGlint * uRainLens * 0.42;
          }
          // Deepened 1936 Obsidian-Noir Chiaroscuro: velvety dark shadows while keeping lamps, headlights & Manhattan skyline luminous!
          float preLuma = calcLuma(col);
          float noirWeight = mix(0.46, 1.04, smoothstep(0.08, 0.58, preLuma));
          col = filmShoulder(col * noirWeight * 0.86);
          float cornerR = length(centered * vec2(1.18, 1.0));
          float vig = 1.0 - (uVignette + 0.24) * smoothstep(0.24, 0.88, cornerR);
          col *= vig;

          // Fine 24fps organic 35mm silver-halide print grain (zero muddy lifting in deep obsidian blacks)
          float filmTick = floor(uTime * 24.0);
          float g1 = hash21(gl_FragCoord.xy + filmTick * 19.3) - 0.5;
          float g2 = hash21(gl_FragCoord.xy * 0.5 + filmTick * 31.7) - 0.5;
          float g = g1 * 0.68 + g2 * 0.32;
          // Single linear-to-sRGB gamma conversion (renderer uses LinearSRGBColorSpace!)
          col = max(col, vec3(0.0));
          vec3 printColor = pow(col, vec3(1.0 / 2.2));
          float inkToe = uPortalMode > 0 ? smoothstep(0.0, 1.0, 1.0 - abs(2.0 * uPortalWarp - 1.0)) : 0.0;
          col = mix(printColor, col * 12.92, inkToe * (1.0 - smoothstep(vec3(0.001), vec3(0.004), col)));
          float printLuma = calcLuma(col);
          float shadow = 1.0 - smoothstep(0.09, 0.48, printLuma);
          col *= mix(vec3(1.0), vec3(0.76, 0.88, 1.08), shadow);
          float grainMask = smoothstep(0.045, 0.24, printLuma) * (1.0 - smoothstep(0.76, 1.0, printLuma) * 0.45);
          col += g * 0.017 * grainMask;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.scene.add(this.quad);
  }

  resize(width, height) {
    const pr = this.renderer.getPixelRatio();
    const rw = Math.max(2, Math.round(width * pr));
    const rh = Math.max(2, Math.round(height * pr));
    this.rt.setSize(rw, rh);
    this.mat.uniforms.uResolution.value.set(rw, rh);
  }

  setDOF({ focusDist, focusRange = 4.2, strength = 0.52, opticBlur = 0.0, bokehRadius = 6.5 }) {
    const u = this.mat.uniforms;
    u.uFocusDist.value = focusDist;
    u.uFocusRange.value = focusRange;
    u.uDofStrength.value = strength;
    u.uBokehRadius.value = bokehRadius;
    u.uOpticBlur.value = opticBlur;
  }

  render(scene, camera, {
    time = 0, lightning = 0, rainLens = 0, bypassGrade = false, halation = 1.12,
    portalWarp = 0, portalMode = 0, portalCenter = [0.5, 0.5], rewind = 0, frozenGlow = 0,
    tempAdapt = 0, exposureAdapt = 0,
  } = {}, output = null) {
    const u = this.mat.uniforms;
    u.uTime.value = time;
    u.uLightning.value = lightning;
    u.uRainLens.value = rainLens;
    u.uBypassGrade.value = bypassGrade ? 1.0 : 0.0;
    u.uHalationBoost.value = halation;
    u.uPortalWarp.value = portalWarp;
    u.uPortalMode.value = portalMode;
    u.uPortalCenter.value.set(portalCenter[0], portalCenter[1]);
    u.uRewind.value = rewind;
    u.uFrozenGlow.value = frozenGlow;
    u.uTempAdapt.value = tempAdapt;
    u.uExposureAdapt.value = exposureAdapt;
    u.uNearFar.value.set(camera.near, camera.far);

    this.renderer.setRenderTarget(this.rt);
    this.renderer.clear();
    this.renderer.render(scene, camera);

    this.renderer.setRenderTarget(output);
    this.renderer.clear();
    this.renderer.render(this.scene, this.cam);
  }
}
