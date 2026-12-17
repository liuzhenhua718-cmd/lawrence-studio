import * as THREE from '../../vendor/three.module.js';

/**
 * THE MIDNIGHT EXPRESS V4 — Signature Atmospheric & Lightning Shaders
 * Directly ported from MIDNIGHT ENIGMA (Chapter I):
 *  - Forked Lightning Bolt + Cumulonimbus Sheet Burst (`createLightningBoltMaterial`)
 *  - World-space Detective Silhouette with Rim & Lightning Flash (`createDetectiveMaterial`)
 *  - Wet Platform Reflection (`createWetReflectionMaterial`)
 *  - Volumetric Searchlight Beams, Rising Locomotive Steam, Lamp Glows, Falling Rain, Noir Props
 */

export function createLightningBoltMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uFlash: { value: 0.0 },
      uSeed: { value: 1.7 },
      uProgress: { value: 1.0 },
      uIntensity: { value: 1.38 },
      uThickness: { value: 0.94 },
      uAspect: { value: 1.6 },
      uAfterglow: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFlash;
      uniform float uSeed;
      uniform float uProgress;
      uniform float uIntensity;
      uniform float uThickness;
      uniform float uAspect;
      uniform float uAfterglow;
      varying vec2 vUv;

      float hash1(float n) {
        return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453123);
      }
      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 19.3) * 43758.5453123);
      }
      float valueNoise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float cloudFbm(vec2 p) {
        float v = 0.0, a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * valueNoise2(p);
          p = rot * p * 2.15 + vec2(3.7, 1.9);
          a *= 0.5;
        }
        return v;
      }
      float jag(float y, float freq, float offset) {
        float fy = y * freq + offset;
        float i = floor(fy), f = fract(fy);
        return mix(hash1(i), hash1(i + 1.0), f) * 2.0 - 1.0;
      }
      float mainPath(float y, float drift) {
        return 0.50
          + drift * (1.0 - y)
          + jag(y, 4.2, 1.3) * 0.095
          + jag(y, 10.5, 7.1) * 0.044
          + jag(y, 23.0, 19.4) * 0.019
          + jag(y, 49.0, 37.9) * 0.0085
          + jag(y, 102.0, 61.3) * 0.0034;
      }
      float branchPath(float y, float x0, float y0, float dir, float spread, float seedOff, float amp) {
        float dy = max(0.0, y0 - y);
        float bend = dir * spread * pow(dy, 0.86);
        float j = (jag(y, 11.0, seedOff) - jag(y0, 11.0, seedOff)) * 0.036 * amp
                + (jag(y, 26.0, seedOff + 13.7) - jag(y0, 26.0, seedOff + 13.7)) * 0.016 * amp
                + (jag(y, 58.0, seedOff + 29.3) - jag(y0, 58.0, seedOff + 29.3)) * 0.0070 * amp;
        return x0 + bend + j * smoothstep(0.0, 0.06, dy);
      }
      float perpDist(float uvX, float xC, float xU, float xD, float eps) {
        float dxdy = (xU - xD) / (2.0 * eps);
        return abs(uvX - xC) * uAspect / sqrt(1.0 + (dxdy * uAspect) * (dxdy * uAspect));
      }
      void addChannel(float d, float width, float weight, float mask, inout float coreSum, inout float innerSum, inout float outerSum) {
        if (mask <= 0.001) return;
        float w = max(width, 0.0005);
        float dn = d / w;
        float c = (exp(-dn * 2.55) * 0.72 + 0.28 / (1.0 + dn * dn * 5.2)) * weight * mask;
        float inn = (1.0 / (1.0 + pow(d / (w * 3.8), 1.65))) * weight * mask;
        float outG = exp(-d / (w * 15.5)) * weight * mask;
        coreSum = max(coreSum, c);
        innerSum += inn * 0.85;
        outerSum += outG * 0.55;
      }

      void main() {
        if (uFlash <= 0.004) discard;
        vec2 uv = vUv;
        float th = clamp(uThickness, 0.55, 1.55);
        float eps = 0.0045;
        float drift = (hash1(3.7) - 0.5) * 0.22;
        float xM = mainPath(uv.y, drift);
        float xMU = mainPath(uv.y + eps, drift);
        float xMD = mainPath(uv.y - eps, drift);
        float dMain = perpDist(uv.x, xM, xMU, xMD, eps);

        float revealY = 1.0 - clamp(uProgress, 0.02, 1.0) * 0.98;
        float mainMask = smoothstep(revealY - 0.03, revealY + 0.03, uv.y) * smoothstep(0.02, 0.16, uv.y);
        float coreSum = 0.0, innerSum = 0.0, outerSum = 0.0;
        addChannel(dMain, 0.0042 * th, 1.0, mainMask, coreSum, innerSum, outerSum);

        // 3 organic jagged forks branching off main trunk
        for (int b = 0; b < 3; b++) {
          float fb = float(b);
          float y0 = 0.78 - fb * 0.20 + (hash1(11.3 + fb * 7.1) - 0.5) * 0.06;
          float x0 = mainPath(y0, drift);
          float dir = (b == 1) ? -1.0 : 1.0;
          float spread = 0.22 + hash1(23.1 + fb * 5.3) * 0.16;
          float len = 0.28 + hash1(41.7 + fb * 9.7) * 0.18;
          if (uv.y <= y0 && uv.y >= y0 - len) {
            float sOff = 17.0 + fb * 31.3;
            float xb = branchPath(uv.y, x0, y0, dir, spread, sOff, 1.0);
            float xbU = branchPath(uv.y + eps, x0, y0, dir, spread, sOff, 1.0);
            float xbD = branchPath(uv.y - eps, x0, y0, dir, spread, sOff, 1.0);
            float db = perpDist(uv.x, xb, xbU, xbD, eps);
            float taper = smoothstep(y0 - len, y0 - len * 0.25, uv.y) * smoothstep(revealY - 0.02, revealY + 0.04, uv.y);
            addChannel(db, 0.0024 * th * (0.55 + 0.45 * taper), 0.72, taper, coreSum, innerSum, outerSum);
          }
        }

        // Cumulonimbus internal sheet-lightning glow near top origin
        float cloud = cloudFbm(uv * vec2(4.2, 3.0) + vec2(uSeed * 0.7, 0.0));
        float originDist = length((uv - vec2(mainPath(0.92, drift), 0.92)) * vec2(uAspect, 1.0));
        float cloudGlow = exp(-originDist * 2.1) * (0.45 + 0.75 * cloud) * smoothstep(0.32, 0.92, uv.y);

        vec3 coreCol = vec3(0.96, 0.98, 1.0) * coreSum * 1.55;
        vec3 innerCol = vec3(0.58, 0.78, 1.0) * innerSum * 0.82;
        vec3 outerCol = vec3(0.28, 0.48, 0.88) * (outerSum * 0.46 + cloudGlow * 0.58);
        vec3 col = (coreCol + innerCol + outerCol) * uFlash * uIntensity * (1.0 - uAfterglow * 0.35);

        // Edge feather so plane border is never visible
        float edge = smoothstep(0.0, 0.12, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x)) * smoothstep(0.0, 0.10, uv.y);
        gl_FragColor = vec4(col * edge, 1.0);
      }
    `,
  });
}

export function createDetectiveMaterial(tex, {
  fogColor = new THREE.Color('#080C14'),
  fogDensity = 0.012,
  rimColor = '#C8A464',
  rimStrength = 0.46,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimStrength: { value: rimStrength },
      uLightLevel: { value: 0.92 },
      uLightning: { value: 0.0 },
      uSweepGlow: { value: 0.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uLightLevel;
      uniform float uLightning;
      uniform float uSweepGlow;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.14) discard;
        // Soft anti-aliased edge integration + grounded film-noir shading matching station & mahogany corridor
        float edgeAlpha = smoothstep(0.14, 0.62, tex.a);
        vec3 col = pow(max(tex.rgb, vec3(0.0)), vec3(1.12)) * uLightLevel;
        // Grounded boot AO + subtle environmental shadow drape
        float bootAo = smoothstep(0.0, 0.22, vUv.y);
        col *= mix(0.32, 1.0, bootAo);
        // Subtle directional rim lights matching warm right-hand tungsten / locomotive & cool left-side sky
        float rightRim = pow(clamp((vUv.x - 0.54) / 0.46, 0.0, 1.0), 2.6) * smoothstep(0.16, 0.90, vUv.y);
        float leftRim = pow(clamp((0.38 - vUv.x) / 0.38, 0.0, 1.0), 2.8) * smoothstep(0.20, 0.92, vUv.y);
        vec2 pixel = 1.0 / vec2(textureSize(uMap, 0));
        float outR = texture2D(uMap, vUv + vec2(3.0, 1.5) * pixel).a;
        float outL = texture2D(uMap, vUv + vec2(-3.0, 1.5) * pixel).a;
        float rimEdgeR = max(tex.a - outR, 0.0);
        float rimEdgeL = max(tex.a - outL, 0.0);
        col += uRimColor * rimEdgeR * (uRimStrength * 0.42 + uSweepGlow * 0.85);
        col += vec3(0.34, 0.54, 0.86) * rimEdgeL * (0.24 + uLightning * 0.65);
        col += uRimColor * rightRim * (uRimStrength * 0.28 + uSweepGlow * 0.38);
        col += vec3(0.30, 0.48, 0.82) * leftRim * (0.10 + uLightning * 0.52);
        col += vec3(0.54, 0.76, 1.0) * rightRim * uLightning * 0.42;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(max(dist - 2.6, 0.0) * uFogDensity, 1.25));
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.52));
        gl_FragColor = vec4(col, edgeAlpha * uOpacity);
      }
    `,
  });
}

export function createWetReflectionMaterial(tex, opacity = 0.32) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uLightning: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uLightning;
      varying vec2 vUv;
      void main() {
        vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
        uv.x += sin(uv.y * 28.0 - uTime * 2.1) * 0.006 * (1.0 - uv.y);
        vec4 t = texture2D(uMap, clamp(uv, 0.002, 0.998));
        float fade = smoothstep(0.0, 0.22, uv.y) * (1.0 - smoothstep(0.12, 1.0, uv.y));
        vec3 col = t.rgb * (0.48 + uLightning * 0.55);
        gl_FragColor = vec4(col, t.a * fade * uOpacity);
      }
    `,
  });
}

export function createSearchlightMaterial(opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#CFD9EA') },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float halfW = mix(0.06, 0.46, vUv.y);
        float core = 1.0 - smoothstep(0.0, halfW, abs(vUv.x - 0.5));
        float vertical = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        gl_FragColor = vec4(uColor * core * vertical * uOpacity, 1.0);
      }
    `,
  });
}

export function createSteamMaterial(colorHex = '#C6C2BA', opacity = 0.14) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uLightning: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uLightning;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv * vec2(2.8, 2.2) + vec2(uTime * 0.12, -uTime * 0.18);
        float n = noise(p) * 0.58 + noise(p * 2.2 + 4.1) * 0.28 + noise(p * 4.5 + 9.2) * 0.14;
        float rad = length((vUv - vec2(0.5, 0.44)) * vec2(2.1, 1.9));
        float mask = (1.0 - smoothstep(0.18, 0.96, rad)) * smoothstep(0.0, 0.26, vUv.y);
        float a = smoothstep(0.36, 0.92, n) * mask * uOpacity;
        vec3 c = mix(uColor, vec3(0.95, 0.85, 0.68), 0.35) + vec3(0.36, 0.52, 0.78) * uLightning * 0.32;
        gl_FragColor = vec4(c * a, a);
      }
    `,
  });
}

export function createLampGlowMaterial(colorHex = '#E8BE72', opacity = 0.35) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float g = exp(-d * d * 3.2) * (1.0 - smoothstep(0.68, 1.0, d)) * (0.94 + 0.06 * sin(uTime * 2.8));
        gl_FragColor = vec4(uColor * g * uOpacity, 1.0);
      }
    `,
  });
}

export function createNoirPropMaterial(tex, {
  tint = '#F2EADE',
  fogColor = new THREE.Color('#080C14'),
  fogDensity = 0.008,
  rimColor = '#D9B16C',
  rimStrength = 0.28,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTint: { value: new THREE.Color(tint) },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimStrength: { value: rimStrength },
      uLightLevel: { value: 1.0 },
      uLightning: { value: 0.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uLightLevel;
      uniform float uLightning;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a < 0.08) discard;
        vec3 col = t.rgb * uTint * uLightLevel;
        col += col * vec3(0.45, 0.65, 0.96) * uLightning * 0.42;
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(max(dist - 4.0, 0.0) * uFogDensity, 1.25));
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.55));
        gl_FragColor = vec4(col, t.a * uOpacity);
      }
    `,
  });
}

export function createRainField({ count = 900, width = 16, depthStart = 1.5, depthEnd = -26, heightSpan = 14, seed = null, widthScale = 1.0, lenScale = 1.0 } = {}) {
  const positions = new Float32Array(count * 4 * 3);
  const quadUvs = new Float32Array(count * 4 * 2);
  const phases = new Float32Array(count * 4);
  const lens = new Float32Array(count * 4);
  const widths = new Float32Array(count * 4);
  const speeds = new Float32Array(count * 4);
  const indices = new Uint32Array(count * 6);
  const corners = [[0, 0], [1, 0], [0, 1], [1, 1]];

  const random = seed === null ? Math.random : () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const x = (random() - 0.5) * width;
    const z = depthStart + (depthEnd - depthStart) * random();
    const phase = random();
    const len = (0.38 + random() * 0.56) * lenScale;
    const w = (0.0032 + random() * 0.0036) * widthScale;
    const sp = 0.95 + random() * 0.55;
    for (let k = 0; k < 4; k++) {
      const vi = i * 4 + k;
      positions[vi * 3] = x;
      positions[vi * 3 + 1] = 0;
      positions[vi * 3 + 2] = z;
      quadUvs[vi * 2] = corners[k][0];
      quadUvs[vi * 2 + 1] = corners[k][1];
      phases[vi] = phase;
      lens[vi] = len;
      widths[vi] = w;
      speeds[vi] = sp;
    }
    const b = i * 4;
    indices[i * 6] = b; indices[i * 6 + 1] = b + 2; indices[i * 6 + 2] = b + 1;
    indices[i * 6 + 3] = b + 1; indices[i * 6 + 4] = b + 2; indices[i * 6 + 5] = b + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aQuadUv', new THREE.BufferAttribute(quadUvs, 2));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aLen', new THREE.BufferAttribute(lens, 1));
  geo.setAttribute('aWidth', new THREE.BufferAttribute(widths, 1));
  geo.setAttribute('aSpeedScale', new THREE.BufferAttribute(speeds, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uHeightSpan: { value: heightSpan },
      uOpacity: { value: 0.24 },
      uLightning: { value: 0.0 },
      uRewind: { value: 0.0 },
      uFrozen: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aQuadUv;
      attribute float aPhase;
      attribute float aLen;
      attribute float aWidth;
      attribute float aSpeedScale;
      uniform float uTime;
      uniform float uHeightSpan;
      uniform float uFrozen;
      varying vec2 vQuadUv;
      varying float vDepthFade;
      void main() {
        vQuadUv = aQuadUv;
        float t = fract(aPhase + uTime * 1.45 * aSpeedScale);
        float y = (1.0 - t) * uHeightSpan - 1.5;
        vec3 pos = vec3(position.x + t * 1.15, y, position.z);
        float dropLen = mix(aLen, aLen * 0.16, uFrozen);
        float dropWid = mix(aWidth, aWidth * 1.85, uFrozen);
        pos.x += (aQuadUv.x - 0.5) * dropWid - (aQuadUv.y - 0.5) * dropLen * 0.14;
        pos.y += (aQuadUv.y - 0.5) * dropLen;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vDepthFade = smoothstep(2.2, 5.2, -mv.z) * (1.0 - smoothstep(18.0, 28.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uLightning;
      uniform float uRewind;
      uniform float uFrozen;
      varying vec2 vQuadUv;
      varying float vDepthFade;
      void main() {
        float xFade = pow(max(0.0, 1.0 - abs(vQuadUv.x - 0.5) * 2.0), 2.4);
        float yFade = smoothstep(0.0, 0.18, vQuadUv.y) * pow(1.0 - vQuadUv.y, 0.75);
        float d = length((vQuadUv - vec2(0.5, 0.42)) * vec2(2.0, 2.0));
        float bead = smoothstep(1.0, 0.12, d);
        float mask = mix(xFade * yFade, bead * bead, uFrozen);
        float a = mask * vDepthFade * (uOpacity + uLightning * 0.28 + uRewind * 0.16 + uFrozen * 0.18);
        vec3 baseCol = mix(vec3(0.62, 0.72, 0.88), vec3(0.96, 0.84, 0.58), uRewind * 0.65);
        vec3 rainCol = mix(baseCol, vec3(0.98, 0.90, 0.74), uFrozen * 0.72);
        gl_FragColor = vec4(rainCol * a, a);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, material: mat };
}

/**
 * Swirling Golden-Amber Temporal Dust Motes (倒流 & 00:00 凝滞视觉锚点):
 * Drifts forward softly in normal time, suspends motionless at 00:00, and spirals
 * backward in luminous amber-silver trails when time reverses!
 */
export function createTimeMotesField({ count = 180, width = 8.5, height = 4.6, depthStart = -1.6, depthEnd = -14.0, seed = 1936 } = {}) {
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * width;
    pos[i * 3 + 1] = (rand() - 0.32) * height;
    pos[i * 3 + 2] = depthStart + (depthEnd - depthStart) * rand();
    seeds[i] = rand();
    sizes[i] = 2.4 + rand() * 5.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uWorldTime: { value: 0 },
      uOpacity: { value: 0.26 },
      uRewind: { value: 0.0 },
      uFrozen: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uWorldTime;
      uniform float uRewind;
      uniform float uFrozen;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        float t = uWorldTime * (0.45 + aSeed * 0.4);
        vec3 p = position;
        p.x += sin(t + aSeed * 19.3) * (0.35 + uRewind * 0.65) - fract(aSeed + uWorldTime * 0.06) * 2.2 + 1.1;
        p.y += cos(t * 0.8 + aSeed * 11.7) * 0.25 + sin(t * 1.4) * uRewind * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * (1.0 + uRewind * 0.55 + uFrozen * 0.35) * (9.0 / max(-mv.z, 1.2));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uRewind;
      uniform float uFrozen;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 4.5);
        vec3 gold = vec3(0.96, 0.78, 0.44);
        vec3 silver = vec3(0.72, 0.88, 1.0);
        vec3 col = mix(gold, silver, uRewind * (0.35 + 0.45 * vSeed));
        float a = core * (uOpacity + uRewind * 0.42 + uFrozen * 0.24);
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return { mesh, material: mat };
}

/**
 * Live 3D Train Window Glass Raindrop Trails (ACT III panoramic pane):
 * Tiny specular rain beads slide downward across the cold glass in normal time,
 * freeze sparkling mid-trail at 00:00 Bullet-Time, and climb UPWARD in Retrograde (-1.5x)!
 */
export function createFlashlightConeMaterial(color = '#E8CFA0', baseAlpha = 0.13) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uStrength: { value: 0.0 },
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color(color) },
      uBaseAlpha: { value: baseAlpha },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uBaseAlpha;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(vNormalView, vViewDir)), 1.55);
        float lengthFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.35);
        float dust = 0.85 + 0.15 * sin(vUv.y * 22.0 - uTime * 2.1 + vUv.x * 16.0);
        float a = fresnel * lengthFade * dust * uStrength * uBaseAlpha;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
}

export function createRainSplashField({
  count = 320,
  width = 11.0,
  depthStart = -2.2,
  depthEnd = -20.0,
  groundY = () => 0.0,
  seed = 1936,
} = {}) {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const bursts = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * width;
    const z = depthStart + (depthEnd - depthStart) * rand();
    pos[i * 3] = x;
    pos[i * 3 + 1] = groundY(x, z) + 0.025;
    pos[i * 3 + 2] = z;
    seeds[i] = rand();
    bursts[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aBurst', new THREE.BufferAttribute(bursts, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.28 },
      uLightning: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aBurst;
      uniform float uTime;
      varying float vLife;
      varying float vWarm;
      varying float vFade;
      void main() {
        float life = fract(uTime * (1.8 + aSeed * 1.9) + aBurst * 17.3);
        vLife = life;
        vec3 p = position;
        float ang = aBurst * 6.28318;
        p.x += cos(ang) * life * 0.08;
        p.z += sin(ang) * life * 0.08;
        p.y += (life * (1.0 - life)) * (0.26 + aSeed * 0.22);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
        float camD = max(-mv.z, 0.5);
        vFade = smoothstep(0.6, 2.2, camD) * (1.0 - smoothstep(13.0, 24.0, camD));
        vWarm = clamp(0.32 + 0.35 * sin(p.x * 1.4 + p.z * 0.8), 0.0, 1.0);
        gl_PointSize = clamp((8.0 + aSeed * 4.5) / camD * (0.65 + life * 0.55), 1.1, 3.2);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uLightning;
      varying float vLife;
      varying float vWarm;
      varying float vFade;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float ring = smoothstep(1.0, 0.45, r) * (0.55 + 0.45 * smoothstep(0.15, 0.65, r));
        float env = smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.35, vLife);
        vec3 col = mix(vec3(0.66, 0.78, 0.96), vec3(0.98, 0.80, 0.50), vWarm) + vec3(0.45, 0.68, 0.98) * uLightning * 0.6;
        float a = ring * env * vFade * uOpacity * (1.0 + uLightning * 0.65);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, material: mat };
}

export function createWindowRainGlassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uWorldTime: { value: 0 },
      uOpacity: { value: 0.22 },
      uLightning: { value: 0.0 },
      uFrozen: { value: 0.0 },
      uRewind: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWorldTime;
      uniform float uOpacity;
      uniform float uLightning;
      uniform float uFrozen;
      uniform float uRewind;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.34, 311.71));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      // Returns vec2(refractiveBeadSpec, microWaterTrail)
      vec2 rainLayer(vec2 uv, float scaleX, float scaleY, float speed, float t, float revFlip) {
        vec2 g = uv * vec2(scaleX, scaleY);
        float colId = floor(g.x);
        float shift = hash21(vec2(colId, scaleX));
        g.y += t * speed * (0.72 + shift * 0.58) + shift * 17.0;
        vec2 cell = floor(g);
        vec2 f = fract(g);
        float rnd = hash21(cell + scaleX * 3.1);
        if (rnd < 0.56) return vec2(0.0);
        // Organic glass surface-tension meander
        float wobble = sin(g.y * 2.6 + rnd * 12.0) * 0.095 + sin(g.y * 6.2 + shift * 9.0) * 0.032;
        float fy = mix(f.y, 1.0 - f.y, revFlip);
        float dx = (f.x - (0.5 + wobble)) * 4.5;
        float dy = (fy - 0.19) * 6.2;
        float r2 = dx * dx + dy * dy;
        // Refracted droplet head: bright upper meniscus + tiny lower caustic glint
        float head = exp(-r2 * 4.2);
        float caustic = exp(-((dx - 0.16) * (dx - 0.16) + (dy + 0.18) * (dy + 0.18)) * 11.5) * 0.72;
        // Elongated micro-water-streak wake trailing behind direction of motion
        float trailMask = smoothstep(0.17, 0.25, fy) * (1.0 - smoothstep(0.32, 0.96, fy));
        float microBeads = 0.62 + 0.38 * sin(fy * 28.0 + rnd * 19.0);
        float trail = exp(-dx * dx * 20.0) * trailMask * microBeads * 0.48;
        float weight = 0.42 + 0.58 * rnd;
        return vec2((head + caustic) * weight, trail * weight);
      }

      void main() {
        float t = uWorldTime * 0.44;
        float revFlip = smoothstep(0.15, 0.75, uRewind);
        vec2 l1 = rainLayer(vUv, 44.0, 8.5, 0.62, t, revFlip);
        vec2 l2 = rainLayer(vUv + vec2(0.37, 0.19), 76.0, 14.0, 0.36, t, revFlip);
        // Fine stationary condensation micro-beads clinging to cold glass
        vec2 mGrid = fract(vUv * vec2(128.0, 74.0)) - 0.5;
        float mRnd = hash21(floor(vUv * vec2(128.0, 74.0)));
        float mistBead = mRnd > 0.78 ? exp(-dot(mGrid, mGrid) * 26.0) * 0.28 : 0.0;

        float dropSpec = l1.x * 0.72 + l2.x * 0.46 + mistBead;
        float waterTrack = l1.y * 0.64 + l2.y * 0.42;
        // Frozen 00:00 crystalline sparkle on suspended drops
        float frozenSpark = uFrozen * (l1.x * 0.52 + l2.x * 0.36) * (0.75 + 0.25 * sin(vUv.x * 90.0 + vUv.y * 64.0));
        float edgeSpec = smoothstep(0.41, 0.52, abs(vUv.x - 0.5)) * 0.036;

        vec3 dropCol = mix(vec3(0.74, 0.84, 0.98), vec3(1.0, 0.86, 0.60), 0.30 + uFrozen * 0.44);
        vec3 trackCol = mix(vec3(0.54, 0.68, 0.86), vec3(0.88, 0.76, 0.54), 0.24 + uRewind * 0.35);
        vec3 col = dropCol * (dropSpec + frozenSpark) + trackCol * waterTrack;
        col += vec3(0.62, 0.84, 1.0) * (dropSpec * 0.85 + waterTrack * 0.55 + edgeSpec * 1.4) * uLightning * 0.88;
        col += vec3(0.78, 0.90, 1.0) * (dropSpec * 0.35 + waterTrack * 0.45) * uRewind * 0.32;
        float a = ((dropSpec + waterTrack * 0.72 + frozenSpark * 0.65) * uOpacity + edgeSpec)
          * (1.0 + uFrozen * 0.34 + uLightning * 0.68 + uRewind * 0.22);
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
}

/**
 * Procedural Deep Dark-Walnut Wood Grain + Bump/Roughness Canvas Textures
 * Eliminates flat plastic/solid-color boxes on 3D door edges, jambs, lintels & moldings.
 */
export function createWalnutGrainTextures() {
  const w = 256;
  const h = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d');

  const dImg = dctx.createImageData(w, h);
  const bImg = bctx.createImageData(w, h);
  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const vnoise = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warp = vnoise(u * 4.5, v * 3.2) * 0.18 + vnoise(u * 12.0, v * 7.5) * 0.045;
      const ring = Math.sin((u * 19.0 + warp * 9.5) * Math.PI * 2.0) * 0.5 + 0.5;
      const fiber = vnoise(u * 68.0 + warp * 8.0, v * 10.5);
      const pore = vnoise(u * 110.0, v * 26.0);
      // Subtle recessed architectural bevel grooves near edges (u ~ 0.12 & u ~ 0.88)
      const groove = Math.exp(-Math.pow((u - 0.11) / 0.024, 2)) + Math.exp(-Math.pow((u - 0.89) / 0.024, 2));
      const grain = Math.max(0, Math.min(1, ring * 0.52 + fiber * 0.36 + pore * 0.12 - groove * 0.42));
      const idx = (y * w + x) * 4;
      // Rich dark espresso walnut palette (#110A07 -> #351E13)
      dImg.data[idx] = Math.round(16 + grain * 42);
      dImg.data[idx + 1] = Math.round(10 + grain * 24);
      dImg.data[idx + 2] = Math.round(7 + grain * 15);
      dImg.data[idx + 3] = 255;

      const bumpVal = Math.round(Math.max(0, Math.min(255, (0.35 + grain * 0.65 - groove * 0.35) * 255)));
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;
    }
  }
  dctx.putImageData(dImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/**
 * 3D Corridor Suspended Dust Motes illuminated STRICTLY inside the 3D Flashlight Cone:
 * Completely invisible when flashlight is off or outside the beam cone; shifts to deep crimson in Red Lens mode!
 */
export function createFlashlightDustField({
  count = 420,
  width = 2.6,
  height = 2.6,
  yMin = 0.25,
  depthStart = -1.2,
  depthEnd = -15.2,
  seed = 2028,
} = {}) {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * width;
    pos[i * 3 + 1] = yMin + rand() * height;
    pos[i * 3 + 2] = depthStart + (depthEnd - depthStart) * rand();
    seeds[i] = rand();
    sizes[i] = 1.6 + rand() * 3.4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFlashOn: { value: 0 },
      uRedLens: { value: 0 },
      uFlashPos: { value: new THREE.Vector3() },
      uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
      uFlashCos: { value: Math.cos(0.32) },
      uOpacity: { value: 0.56 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uFlashOn;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform float uFlashCos;
      varying float vLit;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        float t = uTime * (0.28 + aSeed * 0.34);
        vec3 p = position;
        p.x += sin(t + aSeed * 19.7) * 0.085;
        p.y += cos(t * 0.78 + aSeed * 11.3) * 0.075;
        p.z += sin(t * 0.54 + aSeed * 7.1) * 0.08;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vec3 toP = wp.xyz - uFlashPos;
        float dist = length(toP);
        vec3 dir = toP / max(dist, 0.0001);
        float ca = dot(dir, normalize(uFlashDir));
        float cone = smoothstep(uFlashCos - 0.015, uFlashCos + 0.055, ca);
        float core = smoothstep(mix(uFlashCos, 1.0, 0.48), mix(uFlashCos, 1.0, 0.78), ca);
        float att = smoothstep(0.35, 1.25, dist) / (1.0 + dist * dist * 0.14);
        float twinkle = 0.68 + 0.32 * sin(uTime * (1.8 + aSeed * 2.2) + aSeed * 31.0);
        vLit = uFlashOn * (cone * 0.62 + core * 0.58) * att * twinkle;
        vec4 mv = viewMatrix * wp;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vLit > 0.008 ? clamp(aSize * (5.2 / max(-mv.z, 0.6)), 1.0, 4.6) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRedLens;
      uniform float uOpacity;
      varying float vLit;
      varying float vSeed;
      void main() {
        if (vLit <= 0.008) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = exp(-d * d * 4.2);
        vec3 warm = mix(vec3(0.96, 0.84, 0.60), vec3(1.0, 0.92, 0.76), vSeed);
        vec3 crimson = mix(vec3(0.95, 0.18, 0.22), vec3(1.0, 0.34, 0.32), vSeed);
        vec3 col = mix(warm, crimson, uRedLens);
        float a = soft * vLit * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });

  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, material: mat };
}

/**
 * Restrained Golden Doorway Dust Motes (ACT II -> ACT III Beat 2):
 * Strictly confined inside the warm tungsten light shaft spilling through Compartment No. 0 doorway.
 * Zero milky haze — crisp microscopic motes drifting lazily in warm air.
 */
export function createDoorwayDustField({
  origin = new THREE.Vector3(-1.3, 0.1, -8.5),
  widthZ = 0.96,
  heightY = 2.05,
  spillX = 1.65,
  count = 110,
  seed = 19360,
} = {}) {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const rx = Math.pow(rand(), 1.35);
    pos[i * 3] = origin.x - 0.22 + rx * spillX;
    pos[i * 3 + 1] = origin.y + 0.18 + rand() * (heightY - 0.28);
    pos[i * 3 + 2] = origin.z + (rand() - 0.5) * widthZ * (0.82 + rx * 0.45);
    seeds[i] = rand();
    sizes[i] = 1.5 + rand() * 2.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpenAmount: { value: 0 },
      uOriginX: { value: origin.x },
      uSpillX: { value: spillX },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uOpenAmount;
      uniform float uOriginX;
      uniform float uSpillX;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        float t = uTime * (0.42 + aSeed * 0.35);
        vec3 p = position;
        p.x += sin(t * 0.7 + aSeed * 13.0) * 0.045 + uOpenAmount * 0.08 * aSeed;
        p.y += sin(t + aSeed * 21.0) * 0.055 + uTime * 0.014 * (0.4 + aSeed * 0.6);
        p.z += cos(t * 0.85 + aSeed * 9.3) * 0.045;
        float along = clamp((p.x - (uOriginX - 0.22)) / max(uSpillX, 0.1), 0.0, 1.0);
        float beamFalloff = smoothstep(0.0, 0.18, along) * (1.0 - smoothstep(0.55, 1.0, along));
        float sparkle = 0.62 + 0.38 * sin(uTime * (2.4 + aSeed * 2.6) + aSeed * 43.0);
        vAlpha = uOpenAmount * beamFalloff * sparkle;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vAlpha > 0.01 ? clamp(aSize * (4.4 / max(-mv.z, 0.5)), 1.0, 3.8) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        if (vAlpha <= 0.01) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 5.0);
        vec3 col = mix(vec3(1.0, 0.80, 0.44), vec3(1.0, 0.92, 0.72), vSeed);
        float a = core * vAlpha * 0.52;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });

  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, material: mat };
}

/**
 * Localized Banker's Lamp Warm Shade Floating Dust Motes (ACT III):
 * Subtle warm golden specks lazily swirling strictly beneath the green-glass banker's lamp cone.
 */
export function createLampDustField({
  center = new THREE.Vector3(-0.6, 1.1, -1.2),
  radius = 0.28,
  height = 0.34,
  count = 48,
  seed = 19363,
} = {}) {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * radius;
    const h = rand() * height;
    pos[i * 3] = center.x + Math.cos(a) * r * (0.45 + 0.55 * (1 - h / height));
    pos[i * 3 + 1] = center.y - h;
    pos[i * 3 + 2] = center.z + Math.sin(a) * r * (0.45 + 0.55 * (1 - h / height));
    seeds[i] = rand();
    sizes[i] = 1.3 + rand() * 2.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uWorldTime: { value: 0 },
      uStrength: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uWorldTime;
      uniform float uStrength;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        float t = uWorldTime * (0.36 + aSeed * 0.28);
        vec3 p = position;
        p.x += sin(t + aSeed * 17.0) * 0.024;
        p.y += cos(t * 0.8 + aSeed * 11.0) * 0.022;
        p.z += sin(t * 0.65 + aSeed * 23.0) * 0.024;
        float twinkle = 0.60 + 0.40 * sin(uWorldTime * 1.9 + aSeed * 29.0);
        vAlpha = uStrength * twinkle;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vAlpha > 0.01 ? clamp(aSize * (2.2 / max(-mv.z, 0.35)), 1.0, 3.2) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vSeed;
      void main() {
        if (vAlpha <= 0.01) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 5.2);
        vec3 col = mix(vec3(1.0, 0.82, 0.46), vec3(1.0, 0.93, 0.74), vSeed);
        float a = core * vAlpha * 0.38;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });

  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, material: mat };
}

/**
 * Metallic Friction Sparks + Short Pressurized Steam Burst (ACT IV Terminus Vault):
 * Emits hot amber-white sparks with ballistic gravity arc whenever a brass deadbolt unlocks.
 */
export function createSparkBurstField({ count = 64, seed = 19364 } = {}) {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const speed = 0.45 + rand() * 1.45;
    pos[i * 3] = 0;
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = 0;
    vel[i * 3] = Math.cos(theta) * speed;
    vel[i * 3 + 1] = Math.sin(theta) * speed * 0.72 + 0.35 + rand() * 0.45;
    vel[i * 3 + 2] = 0.35 + rand() * 0.85;
    seeds[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uAge: { value: 99.0 },
      uOrigin: { value: new THREE.Vector3() },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aVel;
      attribute float aSeed;
      uniform float uAge;
      uniform vec3 uOrigin;
      varying float vLife;
      varying float vSeed;
      void main() {
        vSeed = aSeed;
        float lifeDur = 0.42 + aSeed * 0.34;
        float t = clamp(uAge / lifeDur, 0.0, 1.0);
        vLife = uAge < lifeDur ? (1.0 - t) : 0.0;
        vec3 p = uOrigin + aVel * uAge + vec3(0.0, -2.65 * uAge * uAge, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vLife > 0.01 ? clamp((2.6 + aSeed * 2.8) * vLife * (6.0 / max(-mv.z, 0.5)), 1.0, 6.0) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      varying float vSeed;
      void main() {
        if (vLife <= 0.01) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float hot = exp(-d * d * 4.5);
        vec3 col = mix(vec3(1.0, 0.44, 0.12), vec3(1.0, 0.92, 0.68), clamp(vLife * 1.15, 0.0, 1.0));
        float a = hot * vLife * vLife;
        gl_FragColor = vec4(col * a * 1.45, a);
      }
    `,
  });

  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return { mesh, material: mat };
}
