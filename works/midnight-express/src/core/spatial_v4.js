import * as THREE from '../../vendor/three.module.js';

/**
 * THE MIDNIGHT EXPRESS V4 — PlayBanana3 Spatial Reconstruction & Relighting Engine
 * Directly inherits & extends MIDNIGHT ENIGMA's verified PlayBanana3 pipeline:
 *  - Lossless Float32 metric depth decoding (DA3METRIC-LARGE)
 *  - PlayBanana3 camera-space normal gradients (NORMAL_X = -1)
 *  - Depth shift calibration (estimateShift) + Screened Poisson normal refinement (refineWithNormals)
 *  - Depth-discontinuity triangle splitting (findBreaks) — zero rubber stretching
 *  - Background completion & hole filling (fitBackground + meshCBgFill) — zero gaps on parallax/dolly
 *  - 4-light coordinated relighting: Midnight Blue Ambient + Warm Amber Sconces +
 *    Window-Projected Sweeping Railway Light + 32-Step Depth-Raymarched 3D Flashlight
 *  - Chapter I Forked Lightning sky/surface bounce + Grazing-Angle Hidden Oxblood Clues
 */

export const NORMAL_X = -1; // PlayBanana3 / NB3 convention: R = (1 - nx) / 2

export function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

const _scratch = document.createElement('canvas');
const _sctx = _scratch.getContext('2d', { willReadFrequently: true });

export function rasterizeNearest(img, w, h, smooth = false) {
  _scratch.width = w;
  _scratch.height = h;
  _sctx.imageSmoothingEnabled = smooth;
  _sctx.imageSmoothingQuality = 'high';
  _sctx.clearRect(0, 0, w, h);
  _sctx.drawImage(img, 0, 0, w, h);
  return _sctx.getImageData(0, 0, w, h).data;
}

export function resampleFloat32Nearest(src, srcW, srcH, dstW, dstH) {
  const dst = new Float32Array(dstW * dstH);
  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(srcH - 1, Math.floor(((y + 0.5) * srcH) / dstH));
    const rowOff = sy * srcW;
    const dstOff = y * dstW;
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(srcW - 1, Math.floor(((x + 0.5) * srcW) / dstW));
      dst[dstOff + x] = src[rowOff + sx];
    }
  }
  return dst;
}

export function smoothLogDepth(L, w, h, passes = 2) {
  let a = Float32Array.from(L);
  let b = new Float32Array(L.length);
  const sigma = 0.025;
  for (let k = 0; k < passes; k++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const c = a[p];
        if (!Number.isFinite(c)) {
          b[p] = c;
          continue;
        }
        let sum = 0;
        let wsum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            const q = a[yy * w + xx];
            if (!Number.isFinite(q)) continue;
            const d = (q - c) / sigma;
            const wt = Math.exp(-d * d);
            sum += q * wt;
            wsum += wt;
          }
        }
        b[p] = wsum > 0 ? sum / wsum : c;
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

export function normalGradients(norRgba, w, h, fx, fy) {
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  const dMin = 0.04 * fx;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      let nx = NORMAL_X * (norRgba[i] / 127.5 - 1);
      let ny = norRgba[i + 1] / 127.5 - 1;
      let nz = norRgba[i + 2] / 127.5 - 1;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      const D = Math.max(dMin, nz * fx - nx * (x + 0.5 - w / 2) + ny * (y + 0.5 - h / 2));
      gx[p] = nx / D;
      gy[p] = -(ny * (fx / fy)) / D;
    }
  }
  return { gx, gy };
}

export function estimateShift(L, g, w, h) {
  const B = 12;
  const cs = [];
  for (let y = 2; y < h - B - 1; y += 3) {
    for (let x = 2; x < w - B - 1; x += 3) {
      const p = y * w + x;
      for (let k = 0; k < 2; k++) {
        const st = k ? w : 1;
        let e = 0;
        let ok = true;
        for (let j = 0; j < B; j++) {
          const i0 = p + j * st;
          const i1 = i0 + st;
          if (!(Math.abs(L[i1] - L[i0]) < 0.06)) {
            ok = false;
            break;
          }
          e += (k ? g.gy[i0] + g.gy[i1] : g.gx[i0] + g.gx[i1]) * 0.5;
        }
        if (!ok || Math.abs(e) < 0.05) continue;
        const z0 = Math.exp(L[p]);
        const z1 = Math.exp(L[p + B * st]);
        if (z0 > 35 || z1 > 35) continue;
        const r = Math.exp(e);
        const c = (z1 - r * z0) / (r - 1);
        if (Number.isFinite(c)) cs.push(c);
      }
    }
  }
  if (cs.length < 120) return null;
  cs.sort((a, b) => a - b);
  return { shift: cs[Math.floor(cs.length * 0.5)], used: cs.length };
}

export function findBreaks(L, w, h, g, T = 0.085) {
  const bR = new Uint8Array(w * h);
  const bD = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const a = L[p];
      if (x < w - 1) {
        const d = L[p + 1] - a;
        const e = g ? (g.gx[p] + g.gx[p + 1]) * 0.5 : 0;
        bR[p] = !(Math.abs(d - e) <= T && Math.abs(d) < 0.85) ? 1 : 0;
      } else {
        bR[p] = 1;
      }
      if (y < h - 1) {
        const d = L[p + w] - a;
        const e = g ? (g.gy[p] + g.gy[p + w]) * 0.5 : 0;
        bD[p] = !(Math.abs(d - e) <= T && Math.abs(d) < 0.85) ? 1 : 0;
      } else {
        bD[p] = 1;
      }
    }
  }
  return { bR, bD };
}

export function refineWithNormals(L0, w, h, g, strength = 0.52, T = 0.085, iters = 55) {
  const { bR, bD } = findBreaks(L0, w, h, g, T);
  const L = Float32Array.from(L0);
  const lambda = 0.5 * Math.pow(1 - strength, 3) + 0.012;
  const omega = 1.65;
  for (let k = 0; k < iters; k++) {
    const fwd = (k & 1) === 0;
    for (let yy = 0; yy < h; yy++) {
      const y = fwd ? yy : h - 1 - yy;
      for (let xx = 0; xx < w; xx++) {
        const x = fwd ? xx : w - 1 - xx;
        const p = y * w + x;
        const c = L0[p];
        if (!Number.isFinite(c)) continue;
        let sum = lambda * c;
        let ws = lambda;
        if (!bR[p]) { sum += L[p + 1] - (g.gx[p] + g.gx[p + 1]) * 0.5; ws++; }
        if (x > 0 && !bR[p - 1]) { sum += L[p - 1] + (g.gx[p - 1] + g.gx[p]) * 0.5; ws++; }
        if (!bD[p]) { sum += L[p + w] - (g.gy[p] + g.gy[p + w]) * 0.5; ws++; }
        if (y > 0 && !bD[p - w]) { sum += L[p - w] + (g.gy[p - w] + g.gy[p]) * 0.5; ws++; }
        L[p] += omega * (sum / ws - L[p]);
      }
    }
  }
  return L;
}

export function fitBackground(L, Lb, col, colB, w, h) {
  const n = w * h;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const a = Lb[p], b = L[p];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (
      col && colB &&
      Math.abs(col[i] - colB[i]) + Math.abs(col[i + 1] - colB[i + 1]) + Math.abs(col[i + 2] - colB[i + 2]) > 42
    ) {
      continue;
    }
    sx += a; sy += b; sxx += a * a; sxy += a * b; m++;
  }
  let s = 1, o = 0;
  const den = m * sxx - sx * sx;
  if (m > 50 && Math.abs(den) > 1e-6) {
    s = (m * sxy - sx * sy) / den;
    o = (sy - s * sx) / m;
  }
  if (!(s > 0.35 && s < 2.8)) {
    s = 1;
    o = m ? (sy - sx) / m : 0;
  }

  const raw = new Uint8Array(n);
  const Lbg = new Float32Array(n);
  const delta = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const b = s * Lb[p] + o;
    Lbg[p] = b;
    const colorDiff =
      col && colB
        ? (Math.abs(col[i] - colB[i]) + Math.abs(col[i + 1] - colB[i + 1]) + Math.abs(col[i + 2] - colB[i + 2])) / 3
        : 0;
    raw[p] = Number.isFinite(b) && (!Number.isFinite(L[p]) || b - L[p] > 0.06 || colorDiff > 18) ? 1 : 0;
  }

  let mask = raw;
  for (let k = 0; k < 2; k++) {
    const next = Uint8Array.from(mask);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (mask[p] || !Number.isFinite(Lbg[p])) continue;
        if (
          (x > 0 && mask[p - 1]) ||
          (x < w - 1 && mask[p + 1]) ||
          (y > 0 && mask[p - w]) ||
          (y < h - 1 && mask[p + w])
        ) {
          next[p] = 1;
        }
      }
    }
    mask = next;
  }

  const inside = [];
  for (let p = 0; p < n; p++) {
    if (mask[p]) inside.push(p);
    else delta[p] = Number.isFinite(L[p]) && Number.isFinite(Lbg[p]) ? L[p] - Lbg[p] : NaN;
  }
  for (let k = 0; k < 120; k++) {
    for (let j = 0; j < inside.length; j++) {
      const p = k & 1 ? inside[inside.length - 1 - j] : inside[j];
      const x = p % w;
      let sum = 0, c = 0, q;
      if (x > 0 && Number.isFinite((q = delta[p - 1]))) { sum += q; c++; }
      if (x < w - 1 && Number.isFinite((q = delta[p + 1]))) { sum += q; c++; }
      if (p >= w && Number.isFinite((q = delta[p - w]))) { sum += q; c++; }
      if (p < n - w && Number.isFinite((q = delta[p + w]))) { sum += q; c++; }
      if (c) delta[p] = sum / c;
    }
  }

  for (let p = 0; p < n; p++) {
    if (!mask[p]) {
      Lbg[p] = L[p];
      continue;
    }
    let v = Lbg[p] + (Number.isFinite(delta[p]) ? delta[p] : 0);
    if (raw[p] && Number.isFinite(L[p]) && v < L[p] + 0.035) v = L[p] + 0.035;
    Lbg[p] = v;
  }
  return { Lbg, raw, mask, covered: inside.length / n };
}

export function buildSpatialGeometry({
  W,
  H,
  L,
  fx,
  fy,
  cx,
  cy,
  breaks,
  cutoutMask = null,
  eyeOffsetY = 0,
}) {
  const N = W * H;
  const { bR, bD } = breaks;
  const index = new Int32Array(N).fill(-1);
  let count = 0;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (!Number.isFinite(L[p])) continue;
      if (cutoutMask && cutoutMask[p]) continue;
      const cutX = bR[p] && (x === 0 || bR[p - 1]);
      const cutY = bD[p] && (y === 0 || bD[p - W]);
      if ((cutX && x > 0 && x < W - 1) || (cutY && y > 0 && y < H - 1)) continue;
      index[p] = count++;
    }
  }

  const pos = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const depthAttr = new Float32Array(count);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const i = index[p];
      if (i < 0) continue;
      const d = Math.exp(L[p]);
      const i3 = i * 3;
      const i2 = i * 2;
      pos[i3] = ((x + 0.5 - cx) / fx) * d;
      pos[i3 + 1] = -((y + 0.5 - cy) / fy) * d + eyeOffsetY;
      pos[i3 + 2] = -d;
      uv[i2] = (x + 0.5) / W;
      uv[i2 + 1] = 1.0 - (y + 0.5) / H;
      depthAttr[i] = d;
    }
  }

  const idx = new Uint32Array((W - 1) * (H - 1) * 6);
  let t = 0;
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const a = y * W + x;
      const b = a + 1;
      const c = a + W;
      const d = c + 1;
      const ia = index[a];
      const ib = index[b];
      const ic = index[c];
      const id = index[d];
      if (ia >= 0 && ib >= 0 && ic >= 0 && !bR[a] && !bD[a]) {
        idx[t++] = ia;
        idx[t++] = ic;
        idx[t++] = ib;
      }
      if (ib >= 0 && ic >= 0 && id >= 0 && !bR[c] && !bD[b]) {
        idx[t++] = ib;
        idx[t++] = ic;
        idx[t++] = id;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aDepth', new THREE.BufferAttribute(depthAttr, 1));
  geo.setIndex(new THREE.BufferAttribute(idx.subarray(0, t), 1));
  geo.computeVertexNormals();
  return { geometry: geo, vertices: count, triangles: Math.floor(t / 3) };
}

/**
 * V4 Dark Deco PlayBanana3 Relighting Material
 * sceneMode:
 *  - 0: ACT I Station (wet stone platform reflections, coach light cascade, lightning flash, detective contact shadow)
 *  - 1: ACT II / IV Corridor (obsidian-walnut noir grade, sweeping window light beams, sequential blackout,
 *       32-step depth-raymarched 3D flashlight, grazing-angle oxblood secret markings, window cutout portal)
 *  - 2: ACT III Compartment Interior (warm gilded Art Deco lantern glow, window cutout portal, exterior sweep spill)
 *  - 3: ACT III / Exterior Manhattan City (aerial perspective, subtle window twinkle, lightning sky sheet-flash, frozen-12 easter egg)
 */
export function createSpatialRelightMaterial({
  colorTex,
  normalTex,
  segTex,
  materialMaskTex,
  depthFloatTex,
  depthSize,
  fx,
  fy,
  eyeOffsetY,
  sceneMode = 0,
  isBackgroundFill = false,
  useNormals = true,
  cutoutPortal = false,
  ambientDarken = 0.0,
  fogColor = new THREE.Color('#080C14'),
  clue1Tex = null,
  clue2Tex = null,
  clue3Tex = null,
}) {
  const emptyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  emptyTex.needsUpdate = true;

  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    uniforms: {
      uColorMap: { value: colorTex },
      uNormalMap: { value: normalTex },
      uSegMap: { value: segTex },
      uMatMask: { value: materialMaskTex },
      uDepthMap: { value: depthFloatTex },
      uDepthSize: { value: new THREE.Vector2(depthSize[0], depthSize[1]) },
      uF: { value: new THREE.Vector2(fx, fy) },
      uEyeOffsetY: { value: eyeOffsetY },
      uSceneMode: { value: sceneMode },
      uIsBgFill: { value: isBackgroundFill ? 1.0 : 0.0 },
      uUseNormals: { value: useNormals ? 1.0 : 0.0 },
      uCutoutPortal: { value: cutoutPortal ? 1.0 : 0.0 },
      uDebugMode: { value: 0 }, // Final, RGB, Depth, Normal, Segments, Relight, Wireframe
      uTime: { value: 0.0 },
      uWorldTime: { value: 0.0 },
      uAmbientDarken: { value: ambientDarken },
      uFogColor: { value: fogColor.clone() },
      // Station coach light cascade & lantern warm boost
      uCoachLights: { value: 0.25 },
      uLampPos: { value: new THREE.Vector3() },
      uWindowPos: { value: new THREE.Vector3() },
      uLampOn: { value: 1.0 },
      // Corridor ceiling lights & ACT IV sequential blackout Z cutoff
      uCeilingLights: { value: 1.0 },
      uBlackoutZ: { value: 2.0 }, // lights with z > uBlackoutZ extinguish in ACT IV
      uRedBeacon: { value: 0.0 },
      uRedBeaconPos: { value: new THREE.Vector3(0.0, 1.45, -18.5) },
      // Exterior moving window light sweep (world Z of passing viaduct lamp)
      uSweepZ: { value: -8.0 },
      uSweepStrength: { value: 0.65 },
      // Lightning VFX (shared with Chapter I forked lightning bolt!)
      uLightning: { value: 0.0 },
      // Frozen 00:00 city easter egg glow
      uFrozenGlow: { value: 0.0 },
      // Detective contact shadow in world space
      uDetectivePos: { value: new THREE.Vector3(0.0, 0.0, -5.0) },
      uDetectiveVisible: { value: 1.0 },
      // Real 3D Depth-Raymarched Flashlight (ACT II / IV)
      uFlashOn: { value: 0.0 },
      uRedLens: { value: 0.0 },
      uFlashPos: { value: new THREE.Vector3(0.18, 1.42, -1.2) },
      uFlashDir: { value: new THREE.Vector3(0.0, -0.04, -1.0) },
      uFlashCos: { value: Math.cos(0.32) },
      uFlashReach: { value: 14.5 },
      uShadowStrength: { value: 0.85 },
      // 3 Hidden Oxblood Corridor Door Clues (left wall)
      uClue1: { value: clue1Tex || emptyTex },
      uClue2: { value: clue2Tex || emptyTex },
      uClue3: { value: clue3Tex || emptyTex },
      // Far crimson door cutout UV rect (when real 3D hinged door swings open in ACT IV)
      uDoorUvRect: { value: new THREE.Vector4(0.483, 0.475, 0.517, 0.608) },
      uDoorCutout: { value: 0.0 },
      uSideDoorCutout: { value: 0.0 },
      uSideDoorBounds: { value: new THREE.Vector4() },
      // Warm tungsten light spill when compartment door swings open (Chapter I doorSpill signature!)
      uSideDoorOpen: { value: 0.0 },
      uSideDoorPos: { value: new THREE.Vector3(-1.3, 0.2, -8.5) },
      uRewind: { value: 0.0 },
      // Interactive wet-stone pointer ripple (ported from Chapter I ACT II!)
      uRipplePos: { value: new THREE.Vector3(0.0, 0.0, -7.5) },
      uRippleStrength: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aDepth;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vGeomNormal;
      varying float vDepth;
      void main() {
        vUv = uv;
        vDepth = aDepth;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vGeomNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uColorMap;
      uniform sampler2D uNormalMap;
      uniform sampler2D uSegMap;
      uniform sampler2D uMatMask;
      uniform sampler2D uDepthMap;
      uniform vec2 uDepthSize;
      uniform vec2 uF;
      uniform float uEyeOffsetY;
      uniform int uSceneMode;
      uniform float uIsBgFill;
      uniform float uUseNormals;
      uniform float uCutoutPortal;
      uniform int uDebugMode;
      uniform float uTime;
      uniform float uWorldTime;
      uniform float uAmbientDarken;
      uniform vec3 uFogColor;
      uniform float uCoachLights;
      uniform vec3 uLampPos, uWindowPos;
      uniform float uLampOn;
      uniform float uCeilingLights;
      uniform float uBlackoutZ;
      uniform float uRedBeacon;
      uniform vec3 uRedBeaconPos;
      uniform float uSweepZ;
      uniform float uSweepStrength;
      uniform float uLightning;
      uniform float uFrozenGlow;
      uniform vec3 uDetectivePos;
      uniform float uDetectiveVisible;
      uniform float uFlashOn;
      uniform float uRedLens;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform float uFlashCos;
      uniform float uFlashReach;
      uniform float uShadowStrength;
      uniform sampler2D uClue1;
      uniform sampler2D uClue2;
      uniform sampler2D uClue3;
      uniform vec4 uDoorUvRect;
      uniform float uDoorCutout;
      uniform float uSideDoorCutout;
      uniform vec4 uSideDoorBounds;
      uniform float uSideDoorOpen;
      uniform vec3 uSideDoorPos;
      uniform float uRewind;
      uniform vec3 uRipplePos;
      uniform float uRippleStrength;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vGeomNormal;
      varying float vDepth;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      vec3 depthRainbow(float z) {
        float w = clamp(1.0 - pow(1.0 + max(z, 0.0) / 10.0, -2.0), 0.0, 1.0);
        float h = w * 0.83;
        vec3 c = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        return mix(c, vec3(1.0), smoothstep(0.88, 1.0, w));
      }

      float wrapDiffuse(vec3 n, vec3 lightDir) {
        return max((dot(n, lightDir) + 0.20) / 1.20, 0.0);
      }
      float surfaceSpec(vec3 n, vec3 l, vec3 v, float polish) {
        float nh = max(dot(n, normalize(l + v)), 0.0);
        return pow(nh, mix(18.0, 86.0, polish)) * mix(0.012, 0.52, polish)
             * smoothstep(-0.02, 0.18, dot(n, l));
      }

      // PlayBanana3 32-step Depth-Raymarched Occlusion Shadow
      float raymarchDepthShadow(vec3 P0, vec3 n, vec3 toLight, float jitter) {
        if (uShadowStrength <= 0.01) return 1.0;
        float occ = 0.0;
        vec3 P = vec3(P0.x, P0.y - uEyeOffsetY, P0.z) + n * (clamp(0.008 * -P0.z, 0.018, 0.085));
        float prevBehind = 0.0;
        float prevD = -1.0;
        for (int i = 0; i < 32; i++) {
          float t = (float(i) + 0.65 + 0.5 * jitter) / 32.0;
          vec3 S = P + toLight * t;
          float zs = -S.z;
          if (zs < 0.05) { prevD = -1.0; continue; }
          vec2 px = vec2(S.x / zs * uF.x, -S.y / zs * uF.y) + uDepthSize * 0.5;
          vec2 uv = vec2(px.x / uDepthSize.x, 1.0 - px.y / uDepthSize.y);
          if (uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998) { prevD = -1.0; continue; }
          float d = texture2D(uDepthMap, uv).r;
          if (d <= 0.05) { prevD = -1.0; continue; }
          float behind = zs - d;
          float lo = 0.018 * d;
          float hi = 0.18 * d + 0.40;
          bool crossed = prevD > 0.0 && prevBehind <= lo && behind > lo && abs(d - prevD) < 0.35 * d;
          if (crossed) occ = 1.0;
          else if (behind > lo && behind < hi) occ = max(occ, smoothstep(lo, lo * 2.8, behind));
          prevBehind = behind;
          prevD = d;
        }
        return 1.0 - uShadowStrength * occ;
      }

      void main() {
        vec4 matMask = texture2D(uMatMask, vUv);
        // Smooth high-res fragment cutout (keeps thin brass grab rail & window mullions razor-sharp!)
        if (uCutoutPortal > 0.5 && matMask.b > 0.58) discard;
        if (uSceneMode == 1 && uDoorCutout > 0.5) {
          float vTop = 1.0 - vUv.y;
          // uDoorCutout > 1.5 = ACT IV Terminus dedicated portal rect (cuts cleanly behind swinging vault door)
          // uDoorCutout ~ 1.0 = ACT II/IV corridor deep recess (vDepth > 17.5m keeps carpet & jambs intact)
          bool depthOk = (uDoorCutout > 1.5) || (vDepth > 17.5);
          if (depthOk && vUv.x >= uDoorUvRect.x && vUv.x <= uDoorUvRect.z && vTop >= uDoorUvRect.y && vTop <= uDoorUvRect.w) {
            discard;
          }
        }

        if (uSideDoorCutout > 0.5 && vWorldPos.x < -0.35 &&
            vWorldPos.y >= uSideDoorBounds.x && vWorldPos.y <= uSideDoorBounds.y &&
            vWorldPos.z >= uSideDoorBounds.z && vWorldPos.z <= uSideDoorBounds.w) discard;

        vec3 base = texture2D(uColorMap, clamp(vUv, vec2(0.001), vec2(0.999))).rgb;
        if (uSceneMode == 2 && base.g > 0.48 && base.g > max(base.r, base.b) * 4.0) discard;
        vec3 segCol = texture2D(uSegMap, vUv).rgb;
        vec3 nMap = texture2D(uNormalMap, vUv).rgb;
        vec3 nDecoded = normalize(vec3(-(nMap.r * 2.0 - 1.0), nMap.g * 2.0 - 1.0, nMap.b * 2.0 - 1.0));
        vec3 N = normalize(mix(vGeomNormal, nDecoded, uUseNormals));

        if (uDebugMode == 1) { gl_FragColor = vec4(base, 1.0); return; }
        if (uDebugMode == 2) { gl_FragColor = vec4(depthRainbow(vDepth), 1.0); return; }
        if (uDebugMode == 3) { gl_FragColor = vec4(N * 0.5 + 0.5, 1.0); return; }
        if (uDebugMode == 4) { gl_FragColor = vec4(mix(base * 0.28, segCol, 0.78), 1.0); return; }

        if (uDebugMode == 6) { gl_FragColor = vec4(vec3(0.20, 0.37, 0.53), 1.0); return; }

        float wetMask = matMask.r;
        float archMask = matMask.g;
        float nonSky = matMask.a;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float grain = hash12(gl_FragCoord.xy + floor(uTime * 12.0) * 17.0);
        float luma = dot(base, vec3(0.299, 0.587, 0.114));

        vec2 slope = vec2(dFdx(luma), dFdy(luma));
        slope *= 1.35 / (1.0 + 12.0 * length(slope));
        vec3 relief = slope.x * vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x)
               + slope.y * vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
        vec3 bumpN = normalize(N - (relief - N * dot(N, relief)) * nonSky);
        float warmPx = smoothstep(0.015, 0.28, base.r - base.b);
        float brass = warmPx * smoothstep(0.06, 0.40, base.g);
        float polish = clamp(0.30 * warmPx + wetMask * 0.64 + brass * 0.60, 0.0, 1.0);
        float carpet = smoothstep(0.3, 0.8, N.y) * smoothstep(base.g * 1.65, base.g * 2.6 + 0.01, base.r);
        polish *= 1.0 - 0.92 * carpet;

        // Base ambient shading with subtle bg-fill crevice AO
        float dim = mix(1.0, 1.0 - uAmbientDarken, nonSky);
        dim *= mix(1.0, uSceneMode == 2 ? 0.94 : 0.76, uIsBgFill * nonSky);
        vec3 col = base * dim;
        vec3 relightAccum = vec3(0.0);

        // === MODE 0: ACT I — THE LAST PLATFORM ===
        if (uSceneMode == 0) {
          // Chapter I ACT II signature luxury noir: deep velvety obsidian-indigo shadows + liquid molten-amber reflections
          float warmPx = clamp((base.r - base.b) * 2.5, 0.0, 1.0);
          col = pow(max(col, vec3(0.0)), vec3(1.28)) * 0.68;
          col = mix(col, col * vec3(0.68, 0.82, 1.18), (1.0 - warmPx) * 0.44 * nonSky);
          col += base * vec3(1.18, 0.84, 0.42) * warmPx * smoothstep(0.18, 0.78, luma) * 0.24;
          // Cool skylight through the iron ribs, reconstructed in station coordinates.
          float bar = vWorldPos.x + .53*vWorldPos.y - .185*vWorldPos.z;
          float mouth = exp(-.12*pow(abs(bar-1.65),2.));
          float rib = smoothstep(.036,.125,abs(fract(bar*.83)-.5));
          float shaft = mouth*(.28+.72*rib)*smoothstep(3.,10.,vDepth)*(1.-smoothstep(16.,39.,vDepth));
          col += vec3(.010,.023,.046)*shaft*(.72+.28*N.y);
          col *= mix(vec3(.69,.81,1.04),vec3(1.),smoothstep(.02,.35,luma));
          // Train coach windows & headlight cascade lift when ticket is punched
          float rightSide = smoothstep(0.42, 0.75, vUv.x);
          float coachProgress = smoothstep(0.40, 1.0, uCoachLights / 2.0);
          float coachCascade = step(0.0, coachProgress - smoothstep(0.50, 0.90, vUv.x));
          float coachPower = min(uCoachLights, 0.34) + coachCascade * max(0.0, uCoachLights - 0.34);
          vec3 coachLift = base * vec3(1.28, 0.94, 0.50) * warmPx * rightSide * coachPower * 0.72;
          relightAccum += coachLift;
        // Subtle wet-stone reflection shimmer, multi-scale raindrop micro-ripples & pointer water wave
        if (wetMask > 0.20) {
          float shim = smoothstep(0.48, 0.94, sin(vWorldPos.z * 3.1 + uTime * 1.15) * cos(vWorldPos.x * 2.6 - uTime * 0.85));
          // Procedural raindrop impact micro-rings across wet slate (restrained, catches lamp gold & lightning)
          vec2 rCell = floor(vWorldPos.xz * 2.45);
          vec2 rFrac = fract(vWorldPos.xz * 2.45) - 0.5;
          float rSeed = hash12(rCell);
          float rPhase = fract(uTime * (0.85 + rSeed * 0.65) + rSeed * 13.7);
          float rDist = length(rFrac - (vec2(hash12(rCell + 3.1), hash12(rCell + 7.7)) - 0.5) * 0.36);
          float rRing = exp(-pow((rDist - rPhase * 0.44) * 28.0, 2.0)) * (1.0 - smoothstep(0.55, 1.0, rPhase)) * step(0.32, rSeed);
          float dRip = length(vWorldPos.xz - uRipplePos.xz);
          float ptrWave = max(0.0, sin(dRip * 10.5 - uTime * 6.4)) * exp(-dRip * 1.15) * uRippleStrength;
          float goldBand = smoothstep(0.10, 0.55, luma) * (0.45 + 0.55 * warmPx);
          vec3 ringTint = mix(vec3(0.56, 0.72, 0.94), vec3(0.96, 0.78, 0.48), goldBand);
          relightAccum += vec3(0.92, 0.76, 0.48) * wetMask * (shim * 0.045 * goldBand + ptrWave * 0.28);
          relightAccum += ringTint * wetMask * rRing * (0.085 + 0.14 * goldBand + uLightning * 0.26);
        }
          // Detective grounded elliptical contact shadow
          if (uDetectiveVisible > 0.5 && N.y > 0.35) {
            vec2 dFoot = vWorldPos.xz - uDetectivePos.xz;
            float footSh = exp(-((dFoot.x * dFoot.x) / 0.34 + (dFoot.y * dFoot.y) / 0.20));
            col *= (1.0 - footSh * 0.86);
          }
        }

        // === MODE 1: ACT II & ACT IV — THE DARK CORRIDOR (Chapter I Chiaroscuro Gouache Lighting) ===
        if (uSceneMode == 1) {
          // Preserve Chapter I royal midnight-navy shadows & luminous amber practical light pools (no muddy brown crush!)
          float warmPx = clamp((base.r - base.b) * 2.4, 0.0, 1.0);
          col = pow(max(col, vec3(0.0)), vec3(1.08)) * 0.90;
          col = mix(col, col * vec3(0.76, 0.88, 1.16), (1.0 - warmPx) * 0.34);
          col += base * vec3(1.18, 0.84, 0.40) * warmPx * smoothstep(0.24, 0.82, luma) * 0.24;

          // Sequential ceiling blackout in ACT IV + dramatic obsidian blackout in ACT II
          float lightBayZ = floor((vWorldPos.z + 1.05) / 2.1) * 2.1;
          float seqLit = smoothstep(uBlackoutZ - 0.5, uBlackoutZ + 0.4, lightBayZ);
          float litMult = mix(0.062, 1.0, uCeilingLights * (1.0 - seqLit));
          float pool = 0.5 + 0.5*cos(vWorldPos.z*1.72+0.65);
          float hush = (1.0-smoothstep(0.22,0.74,luma))*(0.65+0.34*smoothstep(3.0,13.0,vDepth));
          col *= mix(vec3(1.0), vec3(0.30,0.49,0.82) + pool*vec3(0.26,0.16,0.06),hush)*litMult;
          col += vec3(0.001,0.003,0.007)*hush;

          // Lone crimson end-door beacon glow + periodic sweeping alarm highlight across wet metal & fluted columns
          if (uRedBeacon > 0.01) {
            float dEnd = length(vWorldPos - uRedBeaconPos);
            float beacon = exp(-dEnd * 0.44) * uRedBeacon;
            vec3 toBeacon = normalize(uRedBeaconPos - vWorldPos);
            float nFace = wrapDiffuse(bumpN, toBeacon);
            // Periodic rotating crimson alarm sweep across left/right pilasters and damp door panels
            float sweepAngle = uTime * 2.15;
            vec2 sweepDir = vec2(sin(sweepAngle), cos(sweepAngle));
            vec2 horizRel = normalize(vec2(vWorldPos.x - uRedBeaconPos.x, max(0.25, vWorldPos.z - uRedBeaconPos.z)));
            float sweepFan = pow(max(0.0, dot(horizRel, sweepDir)), 3.2);
            float wetMetalSpec = surfaceSpec(bumpN, toBeacon, V, clamp(polish + 0.32, 0.0, 1.0));
            vec3 redGlow = (base * 0.68 + vec3(0.032, 0.006, 0.008)) * vec3(1.14, 0.23, 0.19) * beacon * (0.42 + 0.58 * nFace) * (0.72 + 0.42 * sweepFan);
            relightAccum += redGlow + vec3(1.0, 0.28, 0.24) * wetMetalSpec * beacon * (0.55 + 0.95 * sweepFan);
            // Restrict crimson carpet reflection strictly to smooth upward-facing floor below 0.72m (never noisy wall stripes!)
            float floorMask = smoothstep(0.42, 0.82, vGeomNormal.y) * (1.0 - smoothstep(0.32, 0.72, vWorldPos.y));
            if (floorMask > 0.01) {
              float alongC = max(0.0, vWorldPos.z - uRedBeaconPos.z);
              float carpetPool = exp(-alongC * 0.34 - (vWorldPos.x * vWorldPos.x) * 1.10) * uRedBeacon * floorMask;
              float sheen = 0.78 + 0.22 * sin(vWorldPos.z * 7.5 + sin(vWorldPos.x * 4.5));
              relightAccum += vec3(0.88, 0.24, 0.22) * carpetPool * sheen * (0.32 + 0.18 * sweepFan);
            }
          }

          // Chapter I-style Warm Tungsten Doorway Floor Spill when left compartment door swings open!
          if (uSideDoorOpen > 0.01 && N.y > 0.28) {
            vec2 toDoor = vWorldPos.xz - uSideDoorPos.xz;
            float across = max(toDoor.x, 0.0);
            float spread = 0.55 + across * 0.62;
            float along = toDoor.y / max(spread, 0.01);
            float pool = exp(-along * along * 1.45 - across * 0.55) * smoothstep(-0.25, 0.15, toDoor.x) * uSideDoorOpen;
            float dash = smoothstep(0.25, 0.85, sin(vWorldPos.z * 16.0 + sin(vWorldPos.x * 7.0) * 1.6) * 0.5 + 0.5);
            vec3 warmSpill = (base * 0.72 + vec3(0.22, 0.15, 0.08)) * vec3(1.0, 0.78, 0.42);
            relightAccum += (warmSpill + vec3(1.0, 0.84, 0.52) * dash * 0.24) * pool * 1.25;
          }

          vec2 depthStep = 1.0 / uDepthSize;
          float depthL = texture2D(uDepthMap, vUv - vec2(depthStep.x, 0.0)).r;
          float depthR = texture2D(uDepthMap, vUv + vec2(depthStep.x, 0.0)).r;
          float recess = max(0.0, min(vDepth - depthL, vDepth - depthR)) / max(vDepth, 0.1);
          col *= 1.0 - 0.12 * smoothstep(0.005, 0.04, recess) * step(0.1, min(depthL, depthR));
          vec3 lantern = vec3(0.0, 2.75, lightBayZ) - vWorldPos;
          vec3 lanternDir = normalize(lantern);
          relightAccum += vec3(1.0, 0.63, 0.30) * (base * wrapDiffuse(bumpN, lanternDir)
            + surfaceSpec(bumpN, lanternDir, V, polish)) * litMult / (1.0 + dot(lantern, lantern));

          float dz = mod(vWorldPos.z - uSweepZ + 6.5, 13.0) - 6.5;
          float slant = dz + vWorldPos.x * 0.31 - vWorldPos.y * 0.42;
          float band = exp(-slant * slant * 0.62);
          // Crisp dark steel viaduct pillar shadow bar slicing right behind each passing track lamp
          float pillarShadow = 1.0 - 0.62 * exp(-pow((slant - 1.15) * 2.4, 2.0));
          if (band * uSweepStrength > 0.010) {
            float pane = abs(fract(slant * 0.83 + 0.5) - 0.5);
            float transmission = mix(0.10, 1.0, smoothstep(0.034, 0.105, pane)) * pillarShadow;
            vec3 light = vec3(4.2 - vWorldPos.x, 2.1 - vWorldPos.y, -dz);
            vec3 L = normalize(light);
            float sh = raymarchDepthShadow(vWorldPos, N, light, jit);
            // Alternating cool viaduct arc lamp & warm signal amber cadence along the corridor carpet & paneling
            float warmCadence = smoothstep(0.35, 0.75, sin((vWorldPos.z - uSweepZ) * 0.48) * 0.5 + 0.5);
            vec3 sweepCol = mix(vec3(0.48, 0.72, 1.18), vec3(1.02, 0.76, 0.42), warmCadence * 0.46);
            relightAccum += sweepCol * band * transmission * uSweepStrength * sh
              * (base * 1.68 * wrapDiffuse(bumpN, L) + surfaceSpec(bumpN, L, V, polish) * 1.25);
          }

          // Detective contact shadow on oxblood carpet
          if (uDetectiveVisible > 0.5 && N.y > 0.35) {
            vec2 dFoot = vWorldPos.xz - uDetectivePos.xz;
            float footSh = exp(-((dFoot.x * dFoot.x) / 0.22 + (dFoot.y * dFoot.y) / 0.14));
            col *= (1.0 - footSh * 0.76);
          }

          // Real 3D Depth-Raymarched Flashlight (Mercer Alley signature!)
          float flashForClue = 0.0;
          if (uFlashOn > 0.01) {
            vec3 d = uFlashPos - vWorldPos;
            float dist = length(d);
            vec3 L = d / max(dist, 0.0001);
            float ca = dot(-L, normalize(uFlashDir));
            float outerCone = smoothstep(uFlashCos - 0.02, uFlashCos + 0.045, ca);
            float hotCore = smoothstep(mix(uFlashCos, 1.0, 0.52), mix(uFlashCos, 1.0, 0.72), ca);
            if (outerCone > 0.001) {
              float r = dist / uFlashReach;
              float att = 1.0 / (1.0 + 0.38 * r + 0.85 * r * r);
              float ndRaw = max(dot(bumpN, L), 0.0);
              float diffuse = wrapDiffuse(bumpN, L);
              float sh = (ndRaw > 0.02 && uUseNormals > 0.5) ? raymarchDepthShadow(vWorldPos, N, d, jit) : 1.0;
              vec3 flashCol = mix(vec3(1.0, 0.86, 0.60), vec3(1.0, 0.22, 0.26), uRedLens);
              float beam = (outerCone * 0.60 + hotCore * 0.55) * att * sh * uFlashOn;
              flashForClue = beam * (0.35 + 0.65 * ndRaw);
              vec3 diffLit = (base * 1.95 + vec3(0.06, 0.05, 0.035)) * flashCol * diffuse * beam;
              relightAccum += diffLit + flashCol * surfaceSpec(bumpN, L, V, polish) * beam;
            }
          }

          // 3 Hidden Grazing-Angle Oxblood Secret Markings on Left Compartment Doors (revealed ONLY by flashlight!)
          if (flashForClue > 0.03 && N.x > 0.32 && vWorldPos.x < -0.25) {
            float grazing = mix(0.60, 1.45, 1.0 - abs(dot(N, V)));
            vec3 clueInk = vec3(0.0);
            float clueAlpha = 0.0;
            // Clue 1: z in [-7.8, -6.4], y in [0.95, 1.85]
            if (vWorldPos.z >= -7.8 && vWorldPos.z <= -6.4 && vWorldPos.y >= 0.95 && vWorldPos.y <= 1.85) {
              vec2 cUv = vec2((vWorldPos.z + 7.8) / 1.4, (vWorldPos.y - 0.95) / 0.90);
              vec4 s = texture2D(uClue1, cUv);
              clueInk = s.rgb; clueAlpha = s.a;
            }
            // Clue 2: z in [-9.6, -8.2], y in [0.95, 1.85]
            if (vWorldPos.z >= -9.6 && vWorldPos.z <= -8.2 && vWorldPos.y >= 0.95 && vWorldPos.y <= 1.85) {
              vec2 cUv = vec2((vWorldPos.z + 9.6) / 1.4, (vWorldPos.y - 0.95) / 0.90);
              vec4 s = texture2D(uClue2, cUv);
              clueInk = s.rgb; clueAlpha = s.a;
            }
            // Clue 3: z in [-13.6, -12.0], y in [0.95, 1.85]
            if (vWorldPos.z >= -13.6 && vWorldPos.z <= -12.0 && vWorldPos.y >= 0.95 && vWorldPos.y <= 1.85) {
              vec2 cUv = vec2((vWorldPos.z + 13.6) / 1.6, (vWorldPos.y - 0.95) / 0.90);
              vec4 s = texture2D(uClue3, cUv);
              clueInk = s.rgb; clueAlpha = s.a;
            }
            if (clueAlpha > 0.02) {
              float rev = smoothstep(0.04, 0.22, flashForClue * grazing * (1.0 + uRedLens * 0.85)) * clueAlpha;
              vec3 ox = mix(clueInk, vec3(0.47, 0.075, 0.10), 0.32 + uRedLens * 0.43) * (1.05 + 0.5 * grazing);
              col = mix(col, ox, clamp(rev * 0.96, 0.0, 0.96));
            }
          }
        }

        // === MODE 2: ACT III — PRIVATE LOUNGE COMPARTMENT (Chapter I Dark Deco Chiaroscuro) ===
        if (uSceneMode == 2) {
          // Chapter I P0-1 Jacobian stretch guard on foreground glassware/desk silhouettes during lateral slide
          vec2 uvDx = dFdx(vUv);
          vec2 uvDy = dFdy(vUv);
          float stretch = max(length(uvDx), length(uvDy)) / max(min(length(uvDx), length(uvDy)), 1e-5);
          float stretchFade = smoothstep(4.2, 9.5, stretch) * smoothstep(0.55, 0.82, vUv.x) * (1.0 - smoothstep(0.15, 0.38, vUv.y));

          float lampDist = length((vUv - vec2(0.11, 0.16)) * vec2(1.0, 0.68));
          float lampPool = exp(-lampDist * lampDist * 5.2);
          float pulse = 1.0 + 0.03 * sin(uTime * 3.1);
          float lampGlass = (1.0 - smoothstep(0.035, 0.13, lampDist)) * smoothstep(0.04, 0.44, luma);
          // Dramatic Dark Deco chiaroscuro contrast: deeply shadowed suspenseful Pullman cabin vs crisp luminous Manhattan outside!
          float edgeShadow = 1.0 - 0.56 * smoothstep(0.18, 0.64, length((vUv - vec2(0.46, 0.42)) * vec2(1.15, 1.0)));
          col = pow(max(col, vec3(0.0)), vec3(1.42)) * mix(0.065 - lampGlass * 0.045, 0.34, uLampOn) * edgeShadow;
          col = mix(col, col * vec3(0.58, 0.74, 1.18), (1.0 - warmPx) * 0.48);
          col = mix(col, col * 0.35, stretchFade * 0.75);
          vec3 toLamp = uLampPos - vWorldPos;
          vec3 L = normalize(toLamp);
          float lampAtt = uLampOn * pulse / (1.0 + 1.55 * dot(toLamp, toLamp));
          relightAccum += vec3(1.0, 0.60, 0.24) * lampAtt
            * (base * (0.18 * lampPool + 1.18 * wrapDiffuse(bumpN, L)) + surfaceSpec(bumpN, L, V, polish) * 1.45);
          vec3 toWindow = uWindowPos - vWorldPos;
          float bounce = wrapDiffuse(bumpN, normalize(toWindow)) / (1.0 + dot(toWindow, toWindow));
          float fresnel = pow(1.0 - clamp(dot(bumpN, V), 0.0, 1.0), 5.0);
          relightAccum += vec3(0.28, 0.48, 0.88) * bounce * (base * 0.55 + brass * fresnel * 0.045);
          float beam = pow(max(0.0, sin(uWorldTime * 1.65 - vUv.x * 2.8)), 4.0);
          relightAccum += vec3(0.98, 0.78, 0.44) * (base + polish * 0.15) * beam * uSweepStrength * bounce;
          // Subtle cool-silver brass rim shimmer during time reversal (ZERO milky grey concentric rings!)
          if (uRewind > 0.01) {
            relightAccum += vec3(0.42, 0.68, 1.0) * (brass * 0.16 + fresnel * 0.09) * uRewind;
          }
        }

        // === MODE 3: MACROSCOPIC 1936 MANHATTAN CANYON (High-Contrast Luminous Noir Skyline vs Dark Cabin) ===
        if (uSceneMode == 3) {
          // Deepen midnight sky shadows while boosting pinpoint Art Deco tower lights & Brooklyn Bridge against dark interior!
          col = pow(max(col, vec3(0.0)), vec3(1.15)) * 1.46;
          col = mix(col, col * vec3(0.68, 0.84, 1.24), (1.0 - warmPx) * 0.34);
          float haze = smoothstep(22.0, 60.0, vDepth) * nonSky;
          col = mix(col, vec3(0.024, 0.048, 0.092), haze * 0.15);
          float lit = warmPx * smoothstep(0.07, 0.45, luma);
          float flicker = 1.0 + 0.04 * sin(uWorldTime * 2.2 + vUv.x * 79.0 + vUv.y * 51.0);
          relightAccum += base * vec3(0.95, 0.68, 0.28) * lit * flicker;
          float river = (1.0 - smoothstep(0.08, 0.30, vUv.y)) * smoothstep(0.035, 0.35, luma);
          relightAccum += base * river * (0.26 + 0.10 * sin(vUv.y * 240.0 + uWorldTime * 2.5));
          relightAccum += base * nonSky * wrapDiffuse(bumpN, normalize(vec3(-0.8, 0.35, 0.2))) * 0.12;
          if (uFrozenGlow > 0.01) {
            float crownBand = smoothstep(0.48, 0.78, vUv.y) * smoothstep(0.28, 0.72, vUv.x) * (1.0 - smoothstep(0.72, 0.88, vUv.x));
            relightAccum += vec3(0.96, 0.84, 0.58) * crownBand * smoothstep(0.40, 0.84, luma) * uFrozenGlow * 0.56;
          }
        }

        // === SHARED CHAPTER I LIGHTNING FLASH BOUNCE ===
        if (uLightning > 0.005) {
          float skyBurst = (1.0 - nonSky) * smoothstep(0.20, 0.88, vUv.y);
          float upFacing = smoothstep(-0.15, 0.85, N.y);
          float wetFlash = wetMask * (0.30 + 0.70 * pow(max(0.0, N.y), 2.0));
          float winSide = uSceneMode == 1 ? smoothstep(0.38, 0.85, vUv.x) * 0.65 + max(0.0, N.x) * 0.45 : 1.0;
          vec3 boltTint = vec3(0.62, 0.82, 1.0);
          // Multi-material grazing cold-blue specular flash on ACT III window metal, walnut desk edge & brass trim
          float cabinSpec = 0.0;
          if (uSceneMode == 2) {
            vec3 lWin = normalize(uWindowPos - vWorldPos);
            float graz = pow(1.0 - clamp(dot(bumpN, V), 0.0, 1.0), 3.6);
            cabinSpec = surfaceSpec(bumpN, lWin, V, clamp(polish + 0.25, 0.0, 1.0)) * 0.85 + graz * (0.14 + brass * 0.28);
          }
          relightAccum += boltTint * uLightning * (
            skyBurst * 0.36 + nonSky * winSide * (base * (0.38 + upFacing * 0.65 + archMask * 0.25) + wetFlash * 0.22 + cabinSpec)
          );
        }

        if (uDebugMode == 5) {
          gl_FragColor = vec4(relightAccum, 1.0);
          return;
        }

        col += relightAccum;

        // Atmospheric aerial depth band
        float camDist = length(cameraPosition - vWorldPos);
        float fogStart = uSceneMode == 0 ? 14.0 : (uSceneMode == 1 ? 10.5 : 28.0);
        float fogEnd = uSceneMode == 0 ? 44.0 : (uSceneMode == 1 ? 26.0 : 72.0);
        float fogStr = uSceneMode == 2 ? 0.0 : (uSceneMode == 3 ? 0.14 : 0.24);
        col = mix(col, uFogColor, smoothstep(fogStart, fogEnd, camDist) * fogStr * nonSky);

        // Subtle print grain unifying 2D gouache & 3D relit planes
        col += (grain - 0.5) * (0.002 + 0.005 * smoothstep(0.03, 0.28, luma));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// Repair holes left by bright city details in the 2720px corridor plate's
// chroma segmentation. Each span stays inside one glazing bay, preserving
// the window mullions and the original brass handrail.
function repairCorridorGlazing(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const { width: w, height: h } = canvas;
  const pixels = ctx.getImageData(0, 0, w, h);
  const bays = [[0.606, 0.628], [0.643, 0.675], [0.702, 0.762], [0.825, 0.948]];
  for (const [left, right] of bays) {
    const start = Math.floor(left * w);
    const end = Math.ceil(right * w);
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      let first = end;
      let last = start;
      for (let x = start; x < end; x++) {
        if (pixels.data[row + x * 4 + 2] > 128) {
          first = Math.min(first, x);
          last = x;
        }
      }
      for (let x = first + 1; x < last; x++) {
        if (Math.abs(y / h - (0.294 + 0.431 * x / w)) > 0.014) pixels.data[row + x * 4 + 2] = 255;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

/**
 * Load a PlayBanana3 spatial asset pack (color + hole-filled background + Float32 metric depth +
 * linear normals + segments + material mask + camera intrinsics) and build BOTH:
 *  - `meshCFront`: normal-refined Screened Poisson depth mesh with sharp silhouette splits
 *  - `meshCBgFill`: hole-filled continuous background occlusion mesh (zero holes, zero rubber stretch!)
 */
const ASSET_VER = '49';
export async function loadSpatialActPack(baseUrl, renderer, { meshMaxDim = 320, cutoutPortal = false } = {}) {
  const camMeta = await fetch(`${baseUrl}/camera.json?v=${ASSET_VER}`).then((r) => {
    if (!r.ok) throw new Error(`Missing ${baseUrl}/camera.json`);
    return r.json();
  });

  const [depthBuf, bgDepthBuf, colorImg, bgImg, normalImg, segImg, maskImg] = await Promise.all([
    fetch(`${baseUrl}/${camMeta.depth_encoding.float32_file}?v=${ASSET_VER}`).then((r) => r.arrayBuffer()),
    fetch(`${baseUrl}/${camMeta.background.depth_file}?v=${ASSET_VER}`).then((r) => r.arrayBuffer()),
    loadImageElement(`${baseUrl}/${camMeta.master.file}?v=${ASSET_VER}`),
    loadImageElement(`${baseUrl}/${camMeta.background.file}?v=${ASSET_VER}`),
    loadImageElement(`${baseUrl}/${camMeta.normals_encoding.file}?v=${ASSET_VER}`),
    loadImageElement(`${baseUrl}/${camMeta.segmentation.file}?v=${ASSET_VER}`),
    loadImageElement(`${baseUrl}/material_mask.png?v=${ASSET_VER}`),
  ]);

  const srcW = camMeta.master.width;
  const srcH = camMeta.master.height;
  const depthFull = new Float32Array(depthBuf);
  const bgDepthFull = new Float32Array(bgDepthBuf);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const makeColorTex = (img) => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };
  const makeLinearTex = (img, nearest = false) => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
    tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  };

  const colorTex = makeColorTex(colorImg);
  const bgColorTex = makeColorTex(bgImg);
  const normalTex = makeLinearTex(normalImg, false);
  const segTex = makeLinearTex(segImg, true);
  const maskSource = maskImg;
  const materialMaskTex = makeLinearTex(maskSource, false);

  const scale = meshMaxDim / Math.max(srcW, srcH);
  const W = Math.max(64, Math.round(srcW * scale));
  const H = Math.max(36, Math.round(srcH * scale));
  const N = W * H;

  const fx = camMeta.camera.fx * (W / srcW);
  const fy = camMeta.camera.fy * (H / srcH);
  const cx = camMeta.camera.cx * (W / srcW);
  const cy = camMeta.camera.cy * (H / srcH);
  const eyeOffsetY = camMeta.camera.eye_height_m;

  const dGrid = resampleFloat32Nearest(depthFull, srcW, srcH, W, H);
  const bgDGrid = resampleFloat32Nearest(bgDepthFull, srcW, srcH, W, H);
  const norGrid = rasterizeNearest(normalImg, W, H, false);
  const colGrid = rasterizeNearest(colorImg, W, H, true);
  const bgColGrid = rasterizeNearest(bgImg, W, H, true);
  const maskGrid = rasterizeNearest(maskSource, W, H, false);

  const portalCutout = new Uint8Array(N);
  if (cutoutPortal) {
    for (let p = 0; p < N; p++) {
      portalCutout[p] = maskGrid[p * 4 + 2] > 128 ? 1 : 0;
    }
  }

  const Lraw = new Float32Array(N);
  const LbgRaw = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    Lraw[p] = Math.log(Math.max(0.25, dGrid[p]));
    LbgRaw[p] = Math.log(Math.max(0.25, bgDGrid[p]));
  }
  const Lsmooth = smoothLogDepth(Lraw, W, H, camMeta.mode === 'terminus' ? 3 : 1);

  const g = normalGradients(norGrid, W, H, fx, fy);
  const shiftRes = estimateShift(Lsmooth, g, W, H);
  let Lshifted = Lsmooth;
  if (camMeta.mode !== 'terminus' && shiftRes && Math.abs(shiftRes.shift) < 2.5) {
    const appliedShift = Math.max(-0.5, Math.min(0.7, shiftRes.shift * 0.30));
    Lshifted = new Float32Array(N);
    for (let p = 0; p < N; p++) {
      Lshifted[p] = Math.log(Math.max(0.3, Math.exp(Lsmooth[p]) + appliedShift));
    }
  }

  const Lrefined = camMeta.mode === 'terminus'
    ? Lshifted
    : refineWithNormals(Lshifted, W, H, g, 0.50, 0.11, 50);

  // The plate converges at its optical centre. A shared ray/box intersection
  // keeps mouldings, floor seams and window cutouts continuous at grazing angles.
  // Derive aisle width from the near vertical panels, ignoring lamp relief.
  let aisleHalfWidth;
  if (camMeta.mode === 'corridor') {
    const widths = [];
    for (let y = Math.floor(H*.4); y < H*.6; y++) {
      for (let x = Math.floor(W*.08); x < W*.34; x++) {
        widths.push(dGrid[y*W+x] * (cx-x-.5)/fx);
      }
    }
    widths.sort((a,b)=>a-b);
    aisleHalfWidth = widths[Math.floor(widths.length/2)];
    const gp = camMeta.camera.ground_plane_world;
    for (let y=0; y<H; y++) for (let x=0; x<W; x++) {
      const rx = (x+.5-cx)/fx, ry = (cy-y-.5)/fy;
      const floor = (eyeOffsetY-gp.c_offset)/Math.max(.001, gp.a_x*rx-ry-gp.b_z);
      const roof = 1.16/Math.max(.001,ry);
      const wall = aisleHalfWidth/Math.max(.001,Math.abs(rx));
      const back = -camMeta.doorway_3d.z_m;
      Lrefined[y*W+x] = Math.log(Math.min(wall, floor, roof, back));
    }
  }
  const breakTol = camMeta.mode === 'terminus' ? 0.28 : 0.11;
  const breaksC = findBreaks(Lrefined, W, H, g, breakTol);

  // PlayBanana3 hole filling: fit inpainted background + depth behind foreground discontinuities
  const bgFit = fitBackground(Lrefined, LbgRaw, colGrid, bgColGrid, W, H);
  const LbgSafe = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    LbgSafe[p] = aisleHalfWidth ? Lrefined[p]+0.025 : bgFit.mask[p] ? bgFit.Lbg[p] : Math.max(Lrefined[p] + 0.022, LbgRaw[p]);
  }
  const breaksBg = { bR: new Uint8Array(N), bD: new Uint8Array(N) };

  // Upload Float32 depth map for 32-step GPU shadow raymarching
  const dShadowData = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    const srcRow = y * W;
    const dstRow = (H - 1 - y) * W;
    for (let x = 0; x < W; x++) {
      const p = srcRow + x;
      dShadowData[dstRow + x] = portalCutout[p] ? 0 : Math.exp(Lrefined[p]);
    }
  }
  const depthFloatTex = new THREE.DataTexture(dShadowData, W, H, THREE.RedFormat, THREE.FloatType);
  depthFloatTex.minFilter = THREE.NearestFilter;
  depthFloatTex.magFilter = THREE.NearestFilter;
  depthFloatTex.needsUpdate = true;

  // Keep geometry continuous over portal areas; fragment shader performs high-res 2K pixel cutout
  // so thin foreground rails & window mullions never suffer coarse vertex-grid jaggedness!
  const meshCFront = buildSpatialGeometry({
    W, H, L: Lrefined, fx, fy, cx, cy, breaks: breaksC,
    cutoutMask: null,
    eyeOffsetY,
  });

  const meshCBgFill = buildSpatialGeometry({
    W, H, L: LbgSafe, fx, fy, cx, cy, breaks: breaksBg,
    cutoutMask: null,
    eyeOffsetY,
  });

  return {
    camMeta,
    doorway: camMeta.doorway_3d || null,
    aisleHalfWidth, gridSize: [W, H],
    fGrid: [fx, fy],
    eyeOffsetY,
    bgCoveredPct: Math.round(bgFit.covered * 100),
    textures: {
      colorTex,
      bgColorTex,
      normalTex,
      segTex,
      materialMaskTex,
      depthFloatTex,
    },
    meshCFront,
    meshCBgFill,
  };
}
