import * as THREE from '../vendor/three.module.js';

/**
 * MIDNIGHT ENIGMA V4 — Spatial Reconstruction & Toon-Ramped Cinematic Relighting
 * Ported & extended from PlayBanana3 (maps.js + main.js):
 *  - Float32 metric depth decoding (lossless, zero 8-bit banding)
 *  - Camera-space normal gradient computation (NORMAL_X = -1)
 *  - Depth shift calibration from normals (estimateShift)
 *  - Edge-preserving Screened Poisson refinement (refineWithNormals)
 *  - Depth discontinuity mesh splitting (findBreaks + triangle cutout)
 *  - Background occlusion layer fitting & hole filling (fitBackground)
 *  - Decoupled mesh grid density vs. full-resolution RGB/Normal/Material textures
 *  - 32-step Depth-Raymarched Occlusion Shadows + Toon-Ramped Cel Flashlight + Grazing-Angle Clues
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

function resolveDoorway(camMeta, depth) {
  const stored = camMeta.doorway_3d;
  if (!stored?.uv_rect) return stored;
  const { width, height } = camMeta.master;
  const { fx, fy, cx, cy, eye_height_m: eyeHeight } = camMeta.camera;
  const [u0, v0, u1, v1] = stored.uv_rect;
  const x0 = u0 * width;
  const x1 = u1 * width;
  const y0 = v0 * height;
  const y1 = v1 * height;

  // Sample the threshold just below the recess. Its depth can differ from the recess backing.
  const row = Math.min(height - 1, Math.floor(y1) + 1);
  const samples = [];
  for (let x = Math.ceil(x0); x <= Math.floor(x1); x++) {
    const d = depth[row * width + x];
    if (Number.isFinite(d) && d > 0) samples.push(d);
  }
  if (!samples.length) return stored;
  samples.sort((a, b) => a - b);
  const z = samples[Math.floor(samples.length / 2)];
  const project = (x, y) => [(x - cx) / fx * z, (cy - y) / fy * z + eyeHeight, -z];
  const topLeft = project(x0, y0);
  const topRight = project(x1, y0);
  const bottomLeft = project(x0, y1);
  const measured = {
    center_x_m: (topLeft[0] + topRight[0]) * 0.5,
    z_m: topLeft[2],
    width_m: topRight[0] - topLeft[0],
    height_m: topLeft[1] - bottomLeft[1],
    floor_y_m: bottomLeft[1],
  };
  const differs = Object.entries(measured).some(([key, value]) =>
    !Number.isFinite(stored[key]) || Math.abs(value - stored[key]) > 0.10
  );
  return differs ? { ...stored, ...measured } : stored;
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
  return {
    shift: cs[Math.floor(cs.length * 0.5)],
    used: cs.length,
  };
}

export function findBreaks(L, w, h, g, T = 0.075) {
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

// Edge-preserving Screened Poisson solve (PlayBanana3 Gauss-Seidel SOR)
export function refineWithNormals(L0, w, h, g, strength = 0.55, T = 0.075, iters = 55) {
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
        if (!bR[p]) {
          sum += L[p + 1] - (g.gx[p] + g.gx[p + 1]) * 0.5;
          ws++;
        }
        if (x > 0 && !bR[p - 1]) {
          sum += L[p - 1] + (g.gx[p - 1] + g.gx[p]) * 0.5;
          ws++;
        }
        if (!bD[p]) {
          sum += L[p + w] - (g.gy[p] + g.gy[p + w]) * 0.5;
          ws++;
        }
        if (y > 0 && !bD[p - w]) {
          sum += L[p - w] + (g.gy[p - w] + g.gy[p]) * 0.5;
          ws++;
        }
        L[p] += omega * (sum / ws - L[p]);
      }
    }
  }
  return L;
}

// PlayBanana3 background depth alignment & occluded-region stitching
export function fitBackground(L, Lb, col, colB, w, h) {
  const n = w * h;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const a = Lb[p], b = L[p];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (
      col &&
      colB &&
      Math.abs(col[i] - colB[i]) + Math.abs(col[i + 1] - colB[i + 1]) + Math.abs(col[i + 2] - colB[i + 2]) > 42
    ) {
      continue;
    }
    sx += a;
    sy += b;
    sxx += a * a;
    sxy += a * b;
    m++;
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
    raw[p] = Number.isFinite(b) && (!Number.isFinite(L[p]) || b - L[p] > 0.08 || colorDiff > 22) ? 1 : 0;
  }

  // Dilate mask by 2px so silhouette seams sit cleanly behind foreground pipes/fire escapes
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
  for (let k = 0; k < 160; k++) {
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
    if (raw[p] && Number.isFinite(L[p]) && v < L[p] + 0.04) v = L[p] + 0.04;
    Lbg[p] = v;
  }
  return { Lbg, raw, mask, covered: inside.length / n };
}

/**
 * Construct an indexed depth-discontinuity-split BufferGeometry whose UVs sample
 * the full-resolution master texture independently of mesh vertex count!
 */
export function buildSpatialGeometry({
  W,
  H,
  L,
  fx,
  fy,
  cx,
  cy,
  breaks,
  includeMask = null,
  cutoutMask = null, // e.g., doorway recess opening
  eyeOffsetY = 0, // shifts world Y so cobblestone floor sits at y = 0
}) {
  const N = W * H;
  const { bR, bD } = breaks;
  const index = new Int32Array(N).fill(-1);
  let count = 0;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (!Number.isFinite(L[p])) continue;
      if (includeMask && !includeMask[p]) continue;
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
 * V4 Dark Deco Toon-Ramped Spatial Relighting ShaderMaterial
 * - Samples full-res RGB artwork (color.png or background.png)
 * - Samples full-res linear camera-space normals (normals.png)
 * - Performs 32-step Depth-Raymarched Occlusion Shadows against the Float32 depth map
 * - Quantizes dynamic flashlight diffuse into 3 cel-shaded gouache bands (matching 3 references!)
 * - Adds broken horizontal gold dash specular strictly on masked wet cobblestones & metallic pipes
 * - Reveals hidden oxblood invisible-ink clues strictly when lit by unoccluded flashlight + grazing angle boost!
 * - Supports Developer Debug Modes (0=Final Relit, 1=RGB, 2=Depth, 3=Normals, 4=Segments, 5=Relight Only)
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
  doorPos = new THREE.Vector3(0, 0, -20),
  doorWidth = 1.5,
  doorUvBounds = new THREE.Vector4(0, 0, 1, 1),
  clueLeftTex = null,
  clueRightTex = null,
  leftClueBounds = new THREE.Vector4(0, 0, 1, 1),
  rightClueBounds = new THREE.Vector4(0, 0, 1, 1),
  useNormals = true,
  isBackgroundFill = false,
  fogColor = new THREE.Color('#081020'),
  sceneMode = 0, // 0=Act3 Flashlight, 1=Act1 Skyline, 2=Act2 Avenue, 3=Act4 Club
  ambientDarken = 0.30,
}) {
  const emptyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  emptyTex.needsUpdate = true;
  const maskImage = materialMaskTex?.image;

  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uColorMap: { value: colorTex },
      uNormalMap: { value: normalTex },
      uSegMap: { value: segTex },
      uMatMask: { value: materialMaskTex },
      uMaskTexel: { value: new THREE.Vector2(1 / (maskImage?.width || 1), 1 / (maskImage?.height || 1)) },
      uDepthMap: { value: depthFloatTex },
      uDepthSize: { value: new THREE.Vector2(depthSize[0], depthSize[1]) },
      uF: { value: new THREE.Vector2(fx, fy) },
      uEyeOffsetY: { value: eyeOffsetY },
      uUseNormals: { value: useNormals ? 1.0 : 0.0 },
      uIsBgFill: { value: isBackgroundFill ? 1.0 : 0.0 },
      uSceneMode: { value: sceneMode },
      uTime: { value: 0.0 },
      uLightning: { value: 0.0 },
      uDebugMode: { value: 0 }, // 0=Final, 1=RGB, 2=Depth, 3=Normal, 4=Seg, 5=RelightOnly
      uAmbientDarken: { value: ambientDarken }, // alley darkens gently on entry, never pitch black
      uShadowStrength: { value: 0.90 },
      uFogColor: { value: fogColor.clone() },
      // Interactive wet-asphalt water ripples & passing headlights (Act II)
      uRipplePos: { value: new THREE.Vector3(0, 0, -9.0) },
      uRippleStrength: { value: 0.0 },
      uWarmBoost: { value: 0.0 },
      uPassCarZ: { value: -24.0 },
      // 3-tier sequential blackout + overhead spotlight (Act IV)
      uTierFade: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
      uStageSpot: { value: 0.22 },
      uStageSpotPos: { value: new THREE.Vector3(0.0, 1.2, -9.8) },
      // Real 3D Flashlight
      uFlashOn: { value: sceneMode === 0 ? 1.0 : 0.0 },
      uRedLens: { value: 0.0 },
      uFlashPos: { value: new THREE.Vector3(0.35, 1.35, -1.2) },
      uFlashDir: { value: new THREE.Vector3(0, -0.04, -1) },
      uFlashCos: { value: Math.cos(0.32) },
      uFlashReach: { value: 14.0 },
      uFlashBattery: { value: 1.0 }, // 1.0 crisp tungsten -> 0.25 warm dying flicker
      // Detective contact shadow in world space
      uDetectivePos: { value: new THREE.Vector3(0.45, 0.0, -5.0) },
      uDetectiveVisible: { value: 1.0 },
      // Hinged Crimson Door warm club light spill
      uDoorPos: { value: doorPos.clone() },
      uDoorHalfWidth: { value: doorWidth * 0.5 },
      uDoorUvBounds: { value: doorUvBounds.clone() },
      uDoorOpen: { value: 0.0 },
      // Hidden Grazing-Angle Invisible-Ink Clues (Left & Right brick walls)
      uClueLeft: { value: clueLeftTex || emptyTex },
      uClueRight: { value: clueRightTex || emptyTex },
      uLeftClueBounds: { value: leftClueBounds.clone() }, // (zMin, yMin, zMax, yMax)
      uRightClueBounds: { value: rightClueBounds.clone() },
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
      uniform vec2 uMaskTexel;
      uniform sampler2D uDepthMap;
      uniform vec2 uDepthSize;
      uniform vec2 uF;
      uniform float uEyeOffsetY;
      uniform float uUseNormals;
      uniform float uIsBgFill;
      uniform int uSceneMode;
      uniform float uTime;
      uniform float uLightning;
      uniform int uDebugMode;
      uniform float uAmbientDarken;
      uniform float uShadowStrength;
      uniform vec3 uFogColor;

      uniform vec3 uRipplePos;
      uniform float uRippleStrength;
      uniform float uWarmBoost;
      uniform float uPassCarZ;

      uniform vec3 uTierFade;
      uniform float uStageSpot;
      uniform vec3 uStageSpotPos;

      uniform float uFlashOn;
      uniform float uRedLens;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform float uFlashCos;
      uniform float uFlashReach;
      uniform float uFlashBattery;

      uniform vec3 uDetectivePos;
      uniform float uDetectiveVisible;
      uniform vec3 uDoorPos;
      uniform float uDoorHalfWidth;
      uniform vec4 uDoorUvBounds;
      uniform float uDoorOpen;

      uniform sampler2D uClueLeft;
      uniform sampler2D uClueRight;
      uniform vec4 uLeftClueBounds;
      uniform vec4 uRightClueBounds;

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

      // PlayBanana3 32-step Depth-Raymarched Shadow:
      // Marches from surface point P0 toward the 3D flashlight position, projecting each sample
      // back into the original camera's Float32 depth map so drainpipes & fire escapes cast real shadows!
      float raymarchDepthShadow(vec3 P0, vec3 n, vec3 toLight, float jitter) {
        if (uShadowStrength <= 0.01) return 1.0;
        float occ = 0.0;
        // Convert world pos back to reference-camera frame (y_cam = y_world - uEyeOffsetY)
        vec3 P = vec3(P0.x, P0.y - uEyeOffsetY, P0.z) + n * (0.045 * max(-P0.z, 0.4));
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
          float lo = 0.016 * d;
          float hi = 0.20 * d + 0.45;
          bool crossed = prevD > 0.0 && prevBehind <= lo && behind > lo && abs(d - prevD) < 0.38 * d;
          if (crossed) {
            occ = 1.0;
          } else if (behind > lo && behind < hi) {
            occ = max(occ, smoothstep(lo, lo * 2.8, behind));
          }
          prevBehind = behind;
          prevD = d;
        }
        return 1.0 - uShadowStrength * occ;
      }

      // 3-band gouache / cel-shaded toon quantization with tiny dithered edge
      float toonRamp3(float x, float dither) {
        float xd = x + (dither - 0.5) * 0.045;
        float b1 = smoothstep(0.10, 0.17, xd) * 0.28;
        float b2 = smoothstep(0.38, 0.46, xd) * 0.38;
        float b3 = smoothstep(0.70, 0.78, xd) * 0.34;
        return b1 + b2 + b3;
      }

      float recessCoverage(vec2 uv, vec2 radius) {
        return 0.25 * (
          texture2D(uMatMask, uv + vec2(radius.x, 0.0)).b
          + texture2D(uMatMask, uv - vec2(radius.x, 0.0)).b
          + texture2D(uMatMask, uv + vec2(0.0, radius.y)).b
          + texture2D(uMatMask, uv - vec2(0.0, radius.y)).b
        );
      }

      void main() {
        vec4 matMask = texture2D(uMatMask, vUv);
        vec2 feather = uSceneMode == 0 ? max(uMaskTexel * 9.0, fwidth(vUv) * 2.0) : vec2(0.0);
        // Cut out empty doorway recess on primary scene mesh so real 3D hinged crimson door shows cleanly
        if (uIsBgFill < 0.5 && matMask.b > 0.5) discard;

        // Act II wet-asphalt interactive pointer water-ripple UV distortion
        vec2 sampleUv = vUv;
        float rippleRing = 0.0;
        if (uSceneMode == 2 && matMask.r > 0.25) {
          float dRip = length(vWorldPos.xz - uRipplePos.xz);
          float wave = sin(dRip * 7.5 - uTime * 5.2) * exp(-dRip * 0.42) * uRippleStrength;
          float rainMicro = sin(vWorldPos.x * 11.0 + uTime * 2.4) * cos(vWorldPos.z * 9.0 - uTime * 2.1) * 0.0007;
          sampleUv.x += (wave * 0.0045 + rainMicro) * matMask.r;
          sampleUv.y += (wave * 0.0022) * matMask.r;
          rippleRing = max(0.0, wave) * matMask.r;
        }

        vec3 base = texture2D(uColorMap, clamp(sampleUv, vec2(0.001), vec2(0.999))).rgb;
        vec3 segCol = texture2D(uSegMap, vUv).rgb;

        // Decode PlayBanana3 linear camera-space normal: R=(1-nx)/2, G=(1+ny)/2, B=(1+nz)/2
        vec3 nMap = texture2D(uNormalMap, vUv).rgb;
        vec3 nDecoded = normalize(vec3(-(nMap.r * 2.0 - 1.0), nMap.g * 2.0 - 1.0, nMap.b * 2.0 - 1.0));
        vec3 N = normalize(mix(vGeomNormal, nDecoded, uUseNormals));

        // Debug views (?debug=1 only)
        if (uDebugMode == 1) { gl_FragColor = vec4(base, 1.0); return; }
        if (uDebugMode == 2) { gl_FragColor = vec4(depthRainbow(vDepth), 1.0); return; }
        if (uDebugMode == 3) { gl_FragColor = vec4(N * 0.5 + 0.5, 1.0); return; }
        if (uDebugMode == 4) { gl_FragColor = vec4(mix(base * 0.28, segCol, 0.78), 1.0); return; }

        float recessShade = 0.0;
        if (uSceneMode == 0) {
          // Cover the cut mesh's coarse silhouette and the sub-texel edge of the painted frame.
          vec2 margin = feather * 2.4;
          if (all(greaterThanEqual(vUv, uDoorUvBounds.xy - margin))
              && all(lessThanEqual(vUv, uDoorUvBounds.zw + margin))) {
            float nearRecess = recessCoverage(vUv, feather);
            float wideRecess = recessCoverage(vUv, margin);
            recessShade = smoothstep(0.015, 0.22, nearRecess * 0.68 + wideRecess * 0.32 + matMask.b);
          }
        }

        float wetMask = matMask.r;     // puddles & wet pipes
        float brickMask = matMask.g;   // masonry walls
        float nonSky = matMask.a;      // 1.0 geometry, 0.0 sky

        vec3 V = normalize(cameraPosition - vWorldPos);
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float grain = hash12(gl_FragCoord.xy + floor(uTime * 12.0) * 17.0);

        // Restrained ambient darkening inside the rain alley (never pitch black!)
        // Keeps sky luminous midnight-navy while subtly dimming alley masonry for flashlight drama
        float dimFactor = mix(1.0, 1.0 - uAmbientDarken, nonSky);
        // Subtle crevice AO on background-fill occlusion bridges so wall-corner seams sit naturally in shadow
        dimFactor *= mix(1.0, 0.68, uIsBgFill * nonSky);
        vec3 col = base * dimFactor;
        // Slight cool midnight-blue shadow balance strictly on Act III alley
        col = mix(col, col * vec3(0.88, 0.95, 1.12), nonSky * (uSceneMode == 0 ? 0.22 : 0.0));

        // Act I Skyline: subtle aerial perspective depth separation between foreground spires & distant bridge/sky
        if (uSceneMode == 1) {
          float spireDepthFog = smoothstep(22.0, 48.0, vDepth) * 0.24 * nonSky;
          col = mix(col, uFogColor * vec3(1.15, 1.25, 1.55), spireDepthFog);
          float shimmer = smoothstep(0.68, 0.92, dot(base, vec3(0.3, 0.5, 0.2))) * (0.04 * sin(uTime * 2.2 + vUv.x * 48.0));
          col += vec3(0.95, 0.78, 0.45) * max(0.0, shimmer);
        }

        // Act II Rain-Soaked Manhattan Avenue: animated raindrop splash rings, passing headlight sweep, pointer ripple glint & marquee warmth
        if (uSceneMode == 2) {
          float wet = matMask.r;
          float organicShimmer = smoothstep(0.55, 0.95, sin(vWorldPos.z * 3.1 + uTime * 1.1) * cos(vWorldPos.x * 2.7 - uTime * 0.8));
          // Procedural falling raindrop impact rings across wet puddles!
          vec2 dropGrid = vWorldPos.xz * 1.65;
          vec2 cell = floor(dropGrid);
          vec2 f = fract(dropGrid) - 0.5;
          float rnd = hash12(cell);
          float phase = fract(uTime * (0.85 + rnd * 0.6) + rnd * 13.7);
          float rad = phase * 0.44;
          float ring = smoothstep(0.05, 0.0, abs(length(f) - rad)) * (1.0 - phase) * step(0.45, rnd);
          // Sweeping warm tungsten headlight pool from passing distant 1936 sedan
          vec2 dCar = (vWorldPos.xz - vec2(0.65, uPassCarZ + 3.2)) * vec2(0.52, 0.22);
          float carBeam = exp(-dot(dCar, dCar) * 1.25) * smoothstep(uPassCarZ - 1.0, uPassCarZ + 5.5, vWorldPos.z);
          col += vec3(0.95, 0.74, 0.40) * wet * (organicShimmer * 0.025 + ring * 0.16 + rippleRing * 0.44 + carBeam * 0.34);
          col += vec3(0.92, 0.68, 0.34) * uWarmBoost * smoothstep(0.0, 1.0, max(0.0, 1.0 - abs(vWorldPos.z + 9.0) * 0.14)) * 0.16;
        }

        // Act IV The Midnight Club: 3-tier sequential blackout + dramatic overhead stage spotlight!
        if (uSceneMode == 3) {
          float zAbs = max(0.0, -vWorldPos.z);
          float wBack = smoothstep(7.0, 9.0, zAbs);
          float wMid = (1.0 - wBack) * smoothstep(3.8, 5.6, zAbs);
          float wFront = 1.0 - clamp(wBack + wMid, 0.0, 1.0);
          float tierLit = wBack * uTierFade.x + wMid * uTierFade.y + wFront * uTierFade.z;
          // Dim room sequentially across the 3 tiers, preserving deep obsidian silhouette
          col *= mix(0.10, 1.0, tierLit);
          // Overhead theatrical spotlight centered on the jazz stage & dossier!
          vec2 dStage = vWorldPos.xz - uStageSpotPos.xz;
          float stageDist = length(dStage * vec2(0.95, 0.72));
          float spotBeam = exp(-stageDist * stageDist * 0.14) * smoothstep(-1.2, 3.8, vWorldPos.y + 1.2);
          float spotToon = toonRamp3(clamp(spotBeam, 0.0, 1.0), jit);
          col += (base * 1.40 + vec3(0.06, 0.045, 0.025)) * vec3(1.0, 0.85, 0.56) * spotToon * uStageSpot * 1.22;
        }

        // Grounded elliptical contact shadow beneath Detective's boots on cobblestones
        float contactShade = 1.0;
        if (uDetectiveVisible > 0.5) {
          vec2 dFoot = vWorldPos.xz - uDetectivePos.xz;
          float footShadow = exp(-((dFoot.x * dFoot.x) / 0.26 + (dFoot.y * dFoot.y) / 0.15));
          contactShade -= footShadow * smoothstep(0.40, 0.75, N.y) * 0.76;
          col *= contactShade;
        }

        // Warm amber jazz-club light spill across wet cobblestones when 3D crimson door opens
        vec3 doorSpillAdd = vec3(0.0);
        if (uDoorOpen > 0.0 && N.y > 0.32) {
          vec2 toDoor = vWorldPos.xz - uDoorPos.xz;
          float forward = max(toDoor.y, 0.0);
          float spread = uDoorHalfWidth * 0.82 + forward * 0.44;
          float across = (toDoor.x - uDoorHalfWidth * 0.22 * (1.0 - uDoorOpen)) / max(spread, 0.01);
          float pool = exp(-across * across * 1.38 - forward * 0.22)
            * smoothstep(-0.28, 0.12, toDoor.y) * smoothstep(0.32, 0.72, N.y) * uDoorOpen;
          float dash = smoothstep(0.25, 0.86, sin(vWorldPos.z * 17.0 + sin(vWorldPos.x * 8.0) * 1.7) * 0.5 + 0.5);
          vec3 toEmitter = normalize(vec3(-toDoor.x, 0.9, -toDoor.y));
          vec3 halfDir = toEmitter + V;
          float reflection = pow(max(dot(N, halfDir / max(length(halfDir), 0.001)), 0.0), 12.0);
          float wetGlint = wetMask * mix(0.28, 1.0, dash) * (0.10 + reflection * 0.48);
          vec3 bounced = (base * 0.62 + vec3(0.16, 0.12, 0.075)) * vec3(1.0, 0.73, 0.39);
          doorSpillAdd = (bounced + vec3(1.0, 0.81, 0.50) * wetGlint) * pool * contactShade;
        }

        // Real 3D Depth-Aware, Normal-Aware, Toon-Ramped Flashlight
        vec3 flashLightAdd = vec3(0.0);
        float flashBeamForClue = 0.0;
        if (uFlashOn > 0.01 && nonSky > 0.25) {
          vec3 d = uFlashPos - vWorldPos;
          float dist = length(d);
          vec3 L = d / max(dist, 0.0001);
          float ca = dot(-L, normalize(uFlashDir));

          // Crisp anime cookie-style spotlight cone (harder edge than blurry PBR)
          float outerCone = smoothstep(uFlashCos - 0.02, uFlashCos + 0.045, ca);
          float hotCore = smoothstep(mix(uFlashCos, 1.0, 0.52), mix(uFlashCos, 1.0, 0.72), ca);

          if (outerCone > 0.001) {
            float r = dist / uFlashReach;
            float att = 1.0 / (1.0 + 0.45 * r + 0.95 * r * r);
            float ndRaw = max(dot(N, L), 0.0);
            // Quantize diffuse into 3 hand-painted gouache cel bands!
            float ndToon = toonRamp3(ndRaw, jit);
            float sh = (ndRaw > 0.02 && uUseNormals > 0.5) ? raymarchDepthShadow(vWorldPos, N, d, jit) : 1.0;

            // Vintage tungsten color warms & subtly flickers as battery drains; Red Lens shifts to 1936 Darkroom Crimson!
            vec3 warmFull = vec3(1.0, 0.86, 0.60);
            vec3 warmLow = vec3(1.0, 0.64, 0.28);
            vec3 flashCol = mix(mix(warmLow, warmFull, clamp(uFlashBattery, 0.0, 1.0)), vec3(1.0, 0.22, 0.26), uRedLens);
            float flicker = uFlashBattery < 0.35
              ? (0.78 + 0.22 * step(0.25, fract(sin(floor(uTime * 18.0) * 91.7) * 43758.5)))
              : 1.0;

            float beamStrength = (outerCone * 0.58 + hotCore * 0.52) * att * sh * uFlashOn * (0.45 + 0.55 * uFlashBattery) * flicker;
            flashBeamForClue = beamStrength * (0.35 + 0.65 * ndRaw);

            // Restrained additive lift over pre-painted RGB (high-contrast chiaroscuro without overexposure!)
            vec3 diffLit = (base * 1.62 + vec3(0.06, 0.048, 0.034)) * flashCol * ndToon * beamStrength;

            // Broken horizontal gold-dash specular ONLY on masked wet cobblestones & metallic pipes (Ref 1 style!)
            vec3 H = normalize(L + V);
            float nh = max(dot(N, H), 0.0);
            float specHard = smoothstep(0.91, 0.96, nh);
            float hDash = smoothstep(0.22, 0.55, sin(vWorldPos.z * 18.0 + sin(vWorldPos.x * 7.0) * 2.0) * 0.5 + 0.5);
            float wetGlint = wetMask * specHard * (N.y > 0.5 ? hDash : 1.0) * sh * beamStrength * 0.78;

            flashLightAdd = diffLit + flashCol * wetGlint;
          }
        }

        // Debug mode 5: Relighting contribution only
        if (uDebugMode == 5) {
          gl_FragColor = vec4(flashLightAdd + doorSpillAdd, 1.0);
          return;
        }

        col += flashLightAdd + doorSpillAdd;

        // Midnight storm lightning: sky sheet-flash + cold electric top-down bounce & wet puddle flash
        if (uLightning > 0.005) {
          float skyBurst = (1.0 - nonSky) * smoothstep(0.20, 0.88, vUv.y);
          float upFacing = smoothstep(-0.15, 0.85, N.y);
          float wetFlash = wetMask * (0.30 + 0.70 * pow(max(0.0, N.y), 2.0));
          float alleyBoost = uSceneMode == 0 ? 1.85 : 1.0;
          vec3 boltTint = vec3(0.62, 0.82, 1.0);
          col += boltTint * uLightning * alleyBoost * (
            skyBurst * 0.50 + nonSky * (0.065 + upFacing * 0.14 + wetFlash * 0.42 + brickMask * (uSceneMode == 0 ? 0.11 : 0.0))
          );
        }

        // Hidden Grazing-Angle Invisible-Ink Oxblood Clues on Left & Right Brick Walls!
        // Only become visible when hit by unoccluded 3D flashlight AND enhanced at grazing viewing/lighting angles!
        if (flashBeamForClue > 0.03 && brickMask > 0.45) {
          float grazing = mix(0.55, 1.45, 1.0 - abs(dot(N, V)));
          // Left wall (faces +X)
          if (N.x > 0.45 && vWorldPos.x < -0.5) {
            vec2 cUv = vec2(
              (vWorldPos.z - uLeftClueBounds.x) / max(uLeftClueBounds.z - uLeftClueBounds.x, 0.001),
              (vWorldPos.y - uLeftClueBounds.y) / max(uLeftClueBounds.w - uLeftClueBounds.y, 0.001)
            );
            if (cUv.x >= 0.0 && cUv.x <= 1.0 && cUv.y >= 0.0 && cUv.y <= 1.0) {
              vec4 clue = texture2D(uClueLeft, vec2(1.0 - cUv.x, cUv.y));
              float reveal = smoothstep(0.05, 0.24, flashBeamForClue * grazing * (1.0 + uRedLens * 0.85)) * clue.a;
              vec3 oxbloodInk = mix(clue.rgb, vec3(0.92, 0.16, 0.22), 0.35 + uRedLens * 0.45) * (0.95 + 0.55 * grazing + uRedLens * 0.45);
              col = mix(col, oxbloodInk, clamp(reveal * 0.94, 0.0, 0.95));
            }
          }
          // Right wall (faces -X)
          if (N.x < -0.45 && vWorldPos.x > 0.5) {
            vec2 cUv = vec2(
              (vWorldPos.z - uRightClueBounds.x) / max(uRightClueBounds.z - uRightClueBounds.x, 0.001),
              (vWorldPos.y - uRightClueBounds.y) / max(uRightClueBounds.w - uRightClueBounds.y, 0.001)
            );
            if (cUv.x >= 0.0 && cUv.x <= 1.0 && cUv.y >= 0.0 && cUv.y <= 1.0) {
              vec4 clue = texture2D(uClueRight, cUv);
              float reveal = smoothstep(0.05, 0.24, flashBeamForClue * grazing) * clue.a;
              vec3 oxbloodInk = mix(clue.rgb, vec3(0.86, 0.68, 0.42), 0.22) * (0.95 + 0.45 * grazing);
              col = mix(col, oxbloodInk, clamp(reveal * 0.94, 0.0, 0.95));
            }
          }
        }

        // Layered flat midnight-navy atmospheric depth bands (never blurs near/mid architecture!)
        float camDist = length(cameraPosition - vWorldPos);
        float fogStart = uSceneMode == 2 ? 12.0 : (uSceneMode == 3 ? 9.0 : 11.0);
        float fogEnd = uSceneMode == 2 ? 36.0 : (uSceneMode == 3 ? 19.0 : 26.0);
        float fogStr = uSceneMode == 1 ? 0.0 : (uSceneMode == 2 ? 0.34 : (uSceneMode == 3 ? 0.20 : 0.24));
        float fogBand = smoothstep(fogStart, fogEnd, camDist) * fogStr * nonSky;
        col = mix(col, uFogColor, fogBand);
        col = mix(col, uFogColor * 0.38, recessShade * 0.84);

        // Unified subtle print grain so 2D art, 3D mesh, and relit regions share one physical paper surface
        col += (grain - 0.5) * 0.016;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Load the entire spatial/act3/ asset pack and reconstruct BOTH Version B (Depth-only mesh)
 * and Version C (Normal-refined Screened Poisson + Background hole fill + Independent 3D Door/Detective).
 */
export async function loadSpatialActPack(baseUrl, renderer, { meshMaxDim = 320 } = {}) {
  const camMeta = await fetch(`${baseUrl}/camera.json`).then((r) => {
    if (!r.ok) throw new Error(`Missing ${baseUrl}/camera.json`);
    return r.json();
  });

  const [depthBuf, bgDepthBuf, colorImg, bgImg, normalImg, segImg, maskImg] = await Promise.all([
    fetch(`${baseUrl}/${camMeta.depth_encoding.float32_file}`).then((r) => r.arrayBuffer()),
    fetch(`${baseUrl}/${camMeta.background.depth_file}`).then((r) => r.arrayBuffer()),
    loadImageElement(`${baseUrl}/${camMeta.master.file}`),
    loadImageElement(`${baseUrl}/${camMeta.background.file}`),
    loadImageElement(`${baseUrl}/${camMeta.normals_encoding.file}`),
    loadImageElement(`${baseUrl}/${camMeta.segmentation.file}`),
    loadImageElement(`${baseUrl}/material_mask.png`),
  ]);

  const srcW = camMeta.master.width;
  const srcH = camMeta.master.height;
  const depthFull = new Float32Array(depthBuf);
  const bgDepthFull = new Float32Array(bgDepthBuf);

  // Full-res textures with proper color spaces (sRGB for artwork, NoColorSpace for data maps!)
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
  const materialMaskTex = makeLinearTex(maskImg, false);

  // Compute grid mesh dimensions independent of full artwork texture resolution
  const scale = meshMaxDim / Math.max(srcW, srcH);
  const W = Math.max(64, Math.round(srcW * scale));
  const H = Math.max(36, Math.round(srcH * scale));
  const N = W * H;

  const fx = camMeta.camera.fx * (W / srcW);
  const fy = camMeta.camera.fy * (H / srcH);
  const cx = camMeta.camera.cx * (W / srcW);
  const cy = camMeta.camera.cy * (H / srcH);
  const eyeOffsetY = camMeta.camera.eye_height_m;

  // Resample depth & data maps to mesh grid
  const dGrid = resampleFloat32Nearest(depthFull, srcW, srcH, W, H);
  const bgDGrid = resampleFloat32Nearest(bgDepthFull, srcW, srcH, W, H);
  const norGrid = rasterizeNearest(normalImg, W, H, false);
  const colGrid = rasterizeNearest(colorImg, W, H, true);
  const bgColGrid = rasterizeNearest(bgImg, W, H, true);
  const maskGrid = rasterizeNearest(maskImg, W, H, false);

  // Doorway recess cutout mask (B channel > 128)
  const recessCutout = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    recessCutout[p] = maskGrid[p * 4 + 2] > 128 ? 1 : 0;
  }

  // Raw log-depth for Version B (pure depth mesh reconstruction, no normal refinement)
  const Lraw = new Float32Array(N);
  const LbgRaw = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    Lraw[p] = Math.log(Math.max(0.25, dGrid[p]));
    LbgRaw[p] = Math.log(Math.max(0.25, bgDGrid[p]));
  }
  const Lsmooth = smoothLogDepth(Lraw, W, H, 1);
  const breaksB = findBreaks(Lsmooth, W, H, null, 0.115);

  // Version C: PlayBanana3 Normal-Guided Screened Poisson + Discontinuity Split + Background Hole Fill
  const g = normalGradients(norGrid, W, H, fx, fy);
  const shiftRes = estimateShift(Lsmooth, g, W, H);
  let Lshifted = Lsmooth;
  let appliedShift = 0;
  if (shiftRes && Math.abs(shiftRes.shift) < 2.5) {
    // Gentle shift correction clamped so camera eye-height & doorway Z stay physically consistent
    appliedShift = Math.max(-0.6, Math.min(0.8, shiftRes.shift * 0.35));
    Lshifted = new Float32Array(N);
    for (let p = 0; p < N; p++) {
      Lshifted[p] = Math.log(Math.max(0.3, Math.exp(Lsmooth[p]) + appliedShift));
    }
  }
  const Lrefined = refineWithNormals(Lshifted, W, H, g, 0.52, 0.115, 55);
  const breaksC = findBreaks(Lrefined, W, H, g, 0.115);

  // Background completion fill:
  // - Act III (hasSeparateBg): continuous mesh using inpainted background.png behind pipes/corners (zero navy gaps!).
  // - Single-plate acts (Acts I, II, IV): morphologically dilate log-depth to background depth (max filter)
  //   so seams behind columns/awnings stay filled at background depth with ZERO navy holes AND ZERO foreground rubber stretch!
  const hasSeparateBg = camMeta.background.file !== camMeta.master.file;
  const useDilatedBg = Boolean(camMeta.background.use_dilated_bg_depth) || !hasSeparateBg;
  const bgFit = !useDilatedBg
    ? fitBackground(Lrefined, LbgRaw, colGrid, bgColGrid, W, H)
    : { Lbg: Lrefined, mask: new Uint8Array(N), covered: 0 };

  let LbgSafe = new Float32Array(N);
  if (!useDilatedBg) {
    for (let p = 0; p < N; p++) {
      LbgSafe[p] = bgFit.mask[p] ? bgFit.Lbg[p] : Lrefined[p] + 0.024;
    }
  } else {
    let cur = new Float32Array(Lrefined);
    let nxt = new Float32Array(N);
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < H; y++) {
        const y0 = Math.max(0, y - 1);
        const y1 = Math.min(H - 1, y + 1);
        for (let x = 0; x < W; x++) {
          const x0 = Math.max(0, x - 1);
          const x1 = Math.min(W - 1, x + 1);
          let mx = cur[y * W + x];
          for (let yy = y0; yy <= y1; yy++) {
            for (let xx = x0; xx <= x1; xx++) {
              const v = cur[yy * W + xx];
              if (v > mx) mx = v;
            }
          }
          nxt[y * W + x] = mx;
        }
      }
      const tmp = cur;
      cur = nxt;
      nxt = tmp;
    }
    for (let p = 0; p < N; p++) LbgSafe[p] = cur[p] + 0.028;
  }
  const breaksBg = { bR: new Uint8Array(N), bD: new Uint8Array(N) };

  // Upload Float32 depth map at mesh resolution for real-time 32-step GPU shadow raymarching
  const dShadowData = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    const srcRow = y * W;
    const dstRow = (H - 1 - y) * W; // WebGL texture Y=0 is bottom
    for (let x = 0; x < W; x++) {
      dShadowData[dstRow + x] = Math.exp(Lrefined[srcRow + x]);
    }
  }
  const depthFloatTex = new THREE.DataTexture(dShadowData, W, H, THREE.RedFormat, THREE.FloatType);
  depthFloatTex.minFilter = THREE.NearestFilter;
  depthFloatTex.magFilter = THREE.NearestFilter;
  depthFloatTex.needsUpdate = true;

  // Build Version B geometry (depth map mesh only, no background fill, no normal refinement)
  const meshB = buildSpatialGeometry({
    W,
    H,
    L: Lsmooth,
    fx,
    fy,
    cx,
    cy,
    breaks: breaksB,
    cutoutMask: recessCutout,
    eyeOffsetY,
  });

  // Build Version C primary geometry + occluded background completion geometry
  const meshCFront = buildSpatialGeometry({
    W,
    H,
    L: Lrefined,
    fx,
    fy,
    cx,
    cy,
    breaks: breaksC,
    cutoutMask: recessCutout,
    eyeOffsetY,
  });

  const meshCBgFill = buildSpatialGeometry({
    W,
    H,
    L: LbgSafe,
    fx,
    fy,
    cx,
    cy,
    breaks: breaksBg,
    includeMask: null,
    cutoutMask: recessCutout,
    eyeOffsetY,
  });

  return {
    camMeta,
    doorway: resolveDoorway(camMeta, depthFull),
    gridSize: [W, H],
    fGrid: [fx, fy],
    eyeOffsetY,
    appliedShift,
    bgCoveredPct: Math.round(bgFit.covered * 100),
    textures: {
      colorTex,
      bgColorTex,
      normalTex,
      segTex,
      materialMaskTex,
      depthFloatTex,
    },
    meshB,
    meshCFront,
    meshCBgFill,
  };
}
