import * as THREE from '../vendor/three.module.js';

/**
 * Custom GLSL Camera Projection Material:
 * - True 3D projective texture mapping from high-res Dark Deco plates (uRefViewProj)
 * - Balanced 1930s Dark Street Noir chiaroscuro grading (preserves brick/architectural detail!)
 * - Photorealistic wet-asphalt specular sheen, grounded detective contact shadow & door light spill
 * - Real-time 3D volumetric flashlight spotlight with crisp hidden brick-wall clue reveal
 * - Real-time aerial perspective exponential depth fog
 */
export function createCameraProjectionMaterial({
  map,
  refViewProj,
  surfaceType = 0, // 0 = wall/backdrop, 1 = wet ground, 2 = back wall with cutout
  clueMap = null,
  clueBounds = new THREE.Vector4(0, 0, 1, 1), // world (zMin, yMin, zMax, yMax)
  clueFlipX = false,
  noirContrast = 1.10,
  noirDarken = 0.96,
  fogColor = new THREE.Color('#091322'),
  fogDensity = 0.018,
  cutoutRect = new THREE.Vector4(0, 0, 0, 0),
  hasCutout = false,
  side = THREE.FrontSide,
}) {
  const emptyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  emptyTex.needsUpdate = true;

  return new THREE.ShaderMaterial({
    side,
    transparent: hasCutout,
    uniforms: {
      uMap: { value: map },
      uRefViewProj: { value: refViewProj.clone() },
      uSurfaceType: { value: surfaceType },
      uTime: { value: 0 },
      uNoirContrast: { value: noirContrast },
      uNoirDarken: { value: noirDarken },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uDetectivePos: { value: new THREE.Vector3(0, 0, -4.5) },
      uDetectiveVisible: { value: 1.0 },
      // Real-time 3D Flashlight (Act III)
      uFlashOrigin: { value: new THREE.Vector3(0.3, 1.1, -3.0) },
      uFlashDir: { value: new THREE.Vector3(0, -0.05, -1) },
      uFlashStrength: { value: 0.0 },
      // Hidden wall clues revealed strictly by flashlight
      uHasClue: { value: clueMap ? 1.0 : 0.0 },
      uClueMap: { value: clueMap || emptyTex },
      uClueBounds: { value: clueBounds.clone() },
      uClueFlipX: { value: clueFlipX ? 1.0 : 0.0 },
      // Doorway cutout & warm amber spill light (Act III -> IV)
      uHasCutout: { value: hasCutout ? 1.0 : 0.0 },
      uCutoutRect: { value: cutoutRect.clone() },
      uDoorOpen: { value: 0.0 },
      uDoorPos: { value: new THREE.Vector3(0, 1.1, -20.0) },
      // Subtle lamp pulse & marquee hover warmth
      uWarmBoost: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform mat4 uRefViewProj;
      uniform float uSurfaceType;
      uniform float uTime;
      uniform float uNoirContrast;
      uniform float uNoirDarken;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uDetectivePos;
      uniform float uDetectiveVisible;

      uniform vec3 uFlashOrigin;
      uniform vec3 uFlashDir;
      uniform float uFlashStrength;

      uniform float uHasClue;
      uniform sampler2D uClueMap;
      uniform vec4 uClueBounds;
      uniform float uClueFlipX;

      uniform float uHasCutout;
      uniform vec4 uCutoutRect;
      uniform float uDoorOpen;
      uniform vec3 uDoorPos;
      uniform float uWarmBoost;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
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
        // Real 3D architectural doorway cutout on back wall
        if (uHasCutout > 0.5) {
          if (
            vWorldPos.x > uCutoutRect.x && vWorldPos.x < uCutoutRect.z &&
            vWorldPos.y > uCutoutRect.y && vWorldPos.y < uCutoutRect.w
          ) {
            discard;
          }
        }

        // Project 3D world position through the Reference Painting Camera
        vec4 proj = uRefViewProj * vec4(vWorldPos, 1.0);
        vec2 projUv = (proj.xy / max(proj.w, 0.0001)) * 0.5 + 0.5;
        vec2 sampleUv = clamp(projUv, vec2(0.002), vec2(0.998));

        // Organic micro-shimmer on wet asphalt/cobblestones (no geometric rings!)
        float wetShimmer = 0.0;
        if (uSurfaceType > 0.5 && uSurfaceType < 1.5) {
          float n1 = vnoise(vec2(vWorldPos.x * 5.2, vWorldPos.z * 1.6 - uTime * 0.45));
          float n2 = vnoise(vec2(vWorldPos.x * 11.5 + uTime * 0.3, vWorldPos.z * 3.8));
          wetShimmer = (n1 * 0.65 + n2 * 0.35);
          sampleUv.x += (wetShimmer - 0.5) * 0.0024;
        }

        vec3 col = texture2D(uMap, sampleUv).rgb;

        // Balanced 1930s Dark Deco Chiaroscuro Grading:
        // Keeps brick & masonry structure crisp while deepening midnight shadows
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        float warmth = clamp((col.r - col.b) * 2.2, 0.0, 1.0);
        vec3 deepShadow = vec3(0.025, 0.048, 0.095);
        col = pow(max(col, vec3(0.0)), vec3(uNoirContrast)) * uNoirDarken;
        col = mix(deepShadow, col, smoothstep(0.01, 0.16, luma));
        // Subtle cool midnight-blue tint in dark midtones, warm tungsten lift in lights
        col = mix(col, col * vec3(0.86, 0.94, 1.12), (1.0 - warmth) * 0.28);
        col += vec3(0.09, 0.062, 0.024) * warmth * (0.28 + uWarmBoost * 0.65) * smoothstep(0.22, 0.82, luma);

        // Wet ground specular glints, grounded detective contact shadow & warm door spill
        if (uSurfaceType > 0.5 && uSurfaceType < 1.5) {
          float specStreak = smoothstep(0.55, 0.92, wetShimmer) * (0.14 + luma * 0.55);
          col += vec3(0.45, 0.55, 0.68) * specStreak * 0.16;

          // Grounded soft elliptical contact shadow right beneath Detective's boots
          if (uDetectiveVisible > 0.5) {
            vec2 dFoot = vWorldPos.xz - uDetectivePos.xz;
            float footShadow = exp(-((dFoot.x * dFoot.x) / 0.24 + (dFoot.y * dFoot.y) / 0.14));
            col *= (1.0 - footShadow * 0.78);
          }

          // Dramatic organic warm tungsten spill across wet cobblestones when Crimson Door opens
          if (uDoorOpen > 0.01) {
            vec2 toDoor = vWorldPos.xz - uDoorPos.xz;
            float distDoor = length(toDoor);
            float forwardCone = smoothstep(-0.15, 0.86, normalize(toDoor + vec2(0.0001)).y);
            float cobbleGrain = 0.65 + 0.55 * vnoise(vWorldPos.xz * 7.5);
            float spill = exp(-distDoor * 0.24) * forwardCone * uDoorOpen * cobbleGrain;
            col += vec3(0.95, 0.68, 0.34) * spill * 0.72;
          }
        }

        // Real-time 3D Volumetric Flashlight Spotlight (Act III)
        if (uFlashStrength > 0.005) {
          vec3 toFrag = vWorldPos - uFlashOrigin;
          float dist = length(toFrag);
          vec3 L = toFrag / max(dist, 0.001);
          vec3 N = normalize(vWorldNormal);
          float spotCos = dot(L, normalize(uFlashDir));
          // Crisp physical vintage tungsten flashlight cone (hot core + soft wide penumbra)
          float innerCone = smoothstep(0.925, 0.985, spotCos);
          float outerCone = smoothstep(0.81, 0.955, spotCos);
          float atten = 1.0 / (1.0 + 0.032 * dist + 0.0055 * dist * dist);
          float ndotl = max(dot(N, -L), 0.22);
          float beam = (outerCone * 0.65 + innerCone * 1.25) * atten * ndotl * uFlashStrength;

          vec3 tungstenBeam = vec3(1.0, 0.85, 0.58);
          col += (col * 2.8 + vec3(0.11, 0.09, 0.06)) * tungstenBeam * beam;

          // Hidden Wall Markings: physically revealed ONLY inside the 3D flashlight beam!
          if (uHasClue > 0.5) {
            vec2 cUv = vec2(
              (vWorldPos.z - uClueBounds.x) / max(uClueBounds.z - uClueBounds.x, 0.001),
              (vWorldPos.y - uClueBounds.y) / max(uClueBounds.w - uClueBounds.y, 0.001)
            );
            if (cUv.x >= 0.0 && cUv.x <= 1.0 && cUv.y >= 0.0 && cUv.y <= 1.0) {
              if (uClueFlipX > 0.5) cUv.x = 1.0 - cUv.x;
              vec4 clue = texture2D(uClueMap, cUv);
              float reveal = smoothstep(0.05, 0.34, beam) * clue.a;
              vec3 litClue = clue.rgb * (0.78 + innerCone * 0.85);
              col = mix(col, litClue, clamp(reveal * 0.95, 0.0, 0.96));
            }
          }
        }

        // Aerial Perspective / Atmospheric Depth Fog
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(max(camDist - 2.5, 0.0) * uFogDensity, 1.35));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.82));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Feathered Architectural Prop Material (eliminates hard rectangular cut-edges on wall-mounted props like fire escapes!)
 */
export function createFeatheredPropMaterial(map, {
  tint = '#78899C',
  featherBottom = 0.22,
  featherTop = 0.0,
  fogColor = new THREE.Color('#091322'),
  fogDensity = 0.018,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: map },
      uTint: { value: new THREE.Color(tint) },
      uFeatherBottom: { value: featherBottom },
      uFeatherTop: { value: featherTop },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uDim: { value: 1.0 },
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
      uniform float uFeatherBottom;
      uniform float uFeatherTop;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uDim;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float mask = 1.0;
        if (uFeatherBottom > 0.001) mask *= smoothstep(0.0, uFeatherBottom, vUv.y);
        if (uFeatherTop > 0.001) mask *= smoothstep(1.0, 1.0 - uFeatherTop, vUv.y);
        float a = tex.a * mask;
        if (a < 0.02) discard;

        vec3 col = tex.rgb * uTint * uDim;
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(max(camDist - 2.0, 0.0) * uFogDensity, 1.3));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.78));
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

/**
 * Grounded 3D Detective Silhouette Shader:
 * - Organic coat-hem wind ripple, breathing & subtle walking stride sway
 * - Real-time rim-lighting tint matching the current streetlamp / red door / club spotlight
 * - Atmospheric distance fog so he integrates naturally into 3D space
 */
export function createDetectiveMaterial(map, {
  fogColor = new THREE.Color('#080F20'),
  fogDensity = 0.016,
  rainSheen = 0,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uWindAmp: { value: 1.0 },
      uRainSheen: { value: rainSheen },
      uRimColor: { value: new THREE.Color('#C5A36C') },
      uRimStrength: { value: 0.32 },
      uCoolRimColor: { value: new THREE.Color('#7FA0BC') },
      uAmbientTint: { value: new THREE.Color('#C0CEDF') },
      uBrightness: { value: 0.96 },
      uLightning: { value: 0.0 },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uNavy: { value: new THREE.Color('#080F20') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindAmp;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Ultra-subtle rain-wind ripple strictly in the lower trench-coat hem (boots stay 100% locked to y = 0)
        float hemBand = smoothstep(0.11, 0.24, uv.y) * (1.0 - smoothstep(0.30, 0.50, uv.y));
        float edgeMask = abs(uv.x - 0.5) * 2.0;
        pos.x += sin(uTime * 1.65 + uv.y * 6.5) * 0.011 * hemBand * edgeMask * uWindAmp;
        pos.z += cos(uTime * 1.35 + uv.x * 4.5) * 0.009 * hemBand * edgeMask * uWindAmp;

        // Barely perceptible quiet breathing in upper coat shoulders
        float chestBand = smoothstep(0.56, 0.80, uv.y) * (1.0 - smoothstep(0.84, 0.94, uv.y));
        pos.y += sin(uTime * 1.1) * 0.003 * chestBand * uWindAmp;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uRainSheen;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform vec3 uCoolRimColor;
      uniform vec3 uAmbientTint;
      uniform float uBrightness;
      uniform float uLightning;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uNavy;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a <= 0.035) discard;

        float coverage = tex.a * smoothstep(0.035, 0.23, tex.a);
        float interior = smoothstep(0.32, 0.94, tex.a);
        float luma = dot(tex.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 col = tex.rgb * uAmbientTint * uBrightness;
        col += uNavy * (1.0 - smoothstep(0.015, 0.22, luma)) * 0.30;

        vec2 px = vec2(0.0058, 0.0026);
        float aL = texture2D(uMap, vUv - vec2(px.x, 0.0)).a;
        float aR = texture2D(uMap, vUv + vec2(px.x, 0.0)).a;
        float aU = texture2D(uMap, vUv + vec2(0.0, px.y)).a;
        float rightEdge = clamp(tex.a - aR, 0.0, 1.0);
        float leftEdge = clamp(tex.a - aL, 0.0, 1.0);
        float topEdge = clamp(tex.a - aU, 0.0, 1.0);

        float warmEdge = smoothstep(0.03, 0.85, rightEdge * 0.68 + topEdge * 0.42);
        float coolEdge = smoothstep(0.03, 0.85, leftEdge);
        col += (uRimColor * warmEdge + uCoolRimColor * coolEdge * 0.42)
          * uRimStrength * interior * (0.15 + 0.32 * sqrt(luma));
        if (uLightning > 0.005) {
          float boltRim = smoothstep(0.02, 0.78, topEdge * 0.72 + rightEdge * 0.38 + leftEdge * 0.38);
          col += vec3(0.68, 0.84, 1.0) * boltRim * uLightning * 0.72 * interior;
          col += vec3(0.45, 0.64, 0.92) * uLightning * (0.04 + 0.14 * sqrt(luma));
        }

        float bead = smoothstep(0.72, 0.96, sin(vUv.x * 43.0 + vUv.y * 6.5)
          * cos(vUv.y * 19.0 - uTime * 1.25));
        col += mix(uCoolRimColor, uRimColor, 0.38) * bead * uRainSheen * interior
          * smoothstep(0.035, 0.30, luma) * 0.10;

        col *= mix(0.65, 1.0, smoothstep(0.0, 0.13, vUv.y));

        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(max(camDist - 2.5, 0.0) * uFogDensity, 1.45));
        col = mix(col, mix(uNavy, uFogColor, 0.8), fogAmt * 0.72);

        gl_FragColor = vec4(col, coverage);
      }
    `,
  });
}

/**
 * Wet Pavement / Glossy Terrazzo Inverted Mirror Reflection for Grounded Detective
 */
export function createWetReflectionMaterial(map) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uOpacity: { value: 0.44 },
      uTint: { value: new THREE.Color('#2B4058') },
      uRippleAmp: { value: 1.0 },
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
      uniform vec3 uTint;
      uniform float uRippleAmp;
      varying vec2 vUv;

      void main() {
        float stretch = 1.0 - vUv.y;
        vec2 uv = vec2(vUv.x, stretch);
        uv.x += sin(uv.y * 36.0 + uTime * 3.2) * 0.012 * (0.25 + uv.y) * uRippleAmp;
        uv.x += cos(uv.y * 74.0 - uTime * 2.0) * 0.005 * uRippleAmp;

        vec4 tex = texture2D(uMap, uv);
        float fade = pow(1.0 - stretch, 1.45);
        float alpha = tex.a * fade * uOpacity;
        if (alpha < 0.01) discard;

        vec3 col = mix(vec3(0.02, 0.04, 0.08), tex.rgb * uTint, 0.58);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
/**
 * Cinema Volumetric Quad-Ribbon Rain Streaks Shader:
 * - Soft tapered teardrop profile (luminous falling head + fading motion-blur tail, never 1px wire!)
 * - Camera-facing variable width (soft bokeh streaks near lens, razor-fine mist threads in distance)
 * - Dynamic 3D lighting: catches warm streetlamps, 3D flashlight cone, Red Lens ruby shift,
 *   open crimson door glow & midnight lightning flashes!
 */
export function createRainMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.28 },
      uSpeed: { value: 21.0 },
      uHeightSpan: { value: 16.0 },
      uWind: { value: 0.085 },
      uLampPos1: { value: new THREE.Vector3(-3.05, 3.8, -4.65) },
      uLampPos2: { value: new THREE.Vector3(3.12, 3.8, -5.15) },
      uLampPos3: { value: new THREE.Vector3(-3.95, 3.6, -11.0) },
      uFlashOn: { value: 0.0 },
      uRedLens: { value: 0.0 },
      uFlashPos: { value: new THREE.Vector3(0, 1.5, 0) },
      uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
      uDoorPos: { value: new THREE.Vector3(0, 1.5, -20.0) },
      uDoorOpen: { value: 0.0 },
      uLightning: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aQuadUv;
      attribute float aPhase;
      attribute float aLen;
      attribute float aWidth;
      attribute float aSpeedScale;

      uniform float uTime;
      uniform float uSpeed;
      uniform float uHeightSpan;
      uniform float uWind;
      uniform vec3 uLampPos1;
      uniform vec3 uLampPos2;
      uniform vec3 uLampPos3;
      uniform float uFlashOn;
      uniform float uRedLens;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform vec3 uDoorPos;
      uniform float uDoorOpen;
      uniform float uLightning;

      varying vec2 vUv;
      varying float vWarmth;
      varying float vFlashLit;
      varying float vFade;
      varying float vNearBokeh;

      void main() {
        vUv = aQuadUv;
        float gust = uWind + sin(uTime * 0.72 + position.z * 0.22) * 0.032;
        float speed = uSpeed * aSpeedScale;
        float fall = mod(aPhase * uHeightSpan - uTime * speed, uHeightSpan);

        vec3 topPos = vec3(position.x, fall - 1.0, position.z);
        vec3 rainVec = vec3(-gust, -1.0, 0.0);
        vec3 centerPos = topPos + rainVec * (aQuadUv.y * aLen);

        vec4 wpCenter = modelMatrix * vec4(centerPos, 1.0);
        vec3 toCam = normalize(cameraPosition - wpCenter.xyz);
        vec3 sideAxis = normalize(cross(toCam, normalize(rainVec)));

        float camD = length(cameraPosition - wpCenter.xyz);
        // Keep near-lens rain fine & realistic (subtle softening only, never fat ribbons!)
        float nearBoost = 1.0 + smoothstep(3.2, 0.9, camD) * 0.42;
        vNearBokeh = smoothstep(3.0, 0.9, camD);
        vec3 finalWorld = wpCenter.xyz + sideAxis * ((aQuadUv.x - 0.5) * aWidth * nearBoost);

        // Streetlamp & open-doorway warm tungsten illumination
        float d1 = length(finalWorld - uLampPos1);
        float d2 = length(finalWorld - uLampPos2);
        float d3 = length(finalWorld - uLampPos3);
        float doorDist = length(finalWorld - uDoorPos);
        float doorLit = exp(-doorDist * 0.24) * uDoorOpen * 1.35;
        vWarmth = clamp(exp(-d1 * 0.26) + exp(-d2 * 0.26) + exp(-d3 * 0.26) + doorLit, 0.0, 1.4);

        // Real 3D Flashlight illumination on falling raindrops (Act III!)
        vFlashLit = 0.0;
        if (uFlashOn > 0.01) {
          vec3 fromFlash = finalWorld - uFlashPos;
          float fDist = length(fromFlash);
          float ca = dot(fromFlash / max(fDist, 0.001), normalize(uFlashDir));
          float cone = smoothstep(0.91, 0.985, ca);
          float att = 1.0 / (1.0 + 0.14 * fDist + 0.025 * fDist * fDist);
          vFlashLit = cone * att * uFlashOn * 2.2;
        }

        vFade = smoothstep(0.45, 1.85, camD) * (1.0 - smoothstep(14.5, 34.0, camD));
        gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uRedLens;
      uniform float uLightning;
      varying vec2 vUv;
      varying float vWarmth;
      varying float vFlashLit;
      varying float vFade;
      varying float vNearBokeh;

      void main() {
        // Crisp needle-fine Gaussian cross-section (real 35mm rain threads!)
        float dx = abs(vUv.x - 0.5) * 2.0;
        float core = exp(-dx * dx * mix(6.8, 3.8, vNearBokeh));
        // Velocity-blur teardrop profile: graceful fading tail at top (0), crisp bright head near bottom (0.86)
        float head = smoothstep(0.0, 0.82, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float glint = exp(-pow((vUv.y - 0.84) * 10.0, 2.0)) * 0.42;

        vec3 coolRain = vec3(0.54, 0.68, 0.86);
        vec3 warmRain = vec3(0.98, 0.82, 0.52);
        vec3 flashCol = mix(vec3(1.0, 0.88, 0.64), vec3(1.0, 0.28, 0.34), uRedLens);

        vec3 col = mix(coolRain, warmRain, clamp(vWarmth * 0.72, 0.0, 1.0));
        col += flashCol * vFlashLit * 1.05;
        col += vec3(0.65, 0.82, 1.0) * uLightning * 0.55;

        float alphaBoost = 1.0 + vWarmth * 0.65 + vFlashLit * 1.55 + uLightning * 0.40;
        float a = core * (head + glint) * vFade * uOpacity * alphaBoost * mix(1.0, 0.48, vNearBokeh);
        if (a < 0.008) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.78));
      }
    `,
  });
}

/**
 * Ground-Level Wet Asphalt & Cobblestone Rain Splash Sparks Shader
 * Pops crisp microscopic upward ricochet droplets & wet mist beads along groundY(x, z)!
 */
export function createRainSplashMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.24 },
      uFlashOn: { value: 0.0 },
      uRedLens: { value: 0.0 },
      uFlashPos: { value: new THREE.Vector3(0, 1.5, 0) },
      uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
      uDoorPos: { value: new THREE.Vector3(0, 1.5, -20.0) },
      uDoorOpen: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aBurst;
      uniform float uTime;
      uniform float uFlashOn;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform vec3 uDoorPos;
      uniform float uDoorOpen;

      varying float vLife;
      varying float vWarm;
      varying float vFlash;
      varying float vFade;

      void main() {
        float life = fract(uTime * (1.8 + aSeed * 1.9) + aBurst * 17.3);
        vLife = life;

        // Microscopic upward parabolic bounce off wet street/cobblestones
        vec3 pos = position;
        float ang = aBurst * 6.28318;
        float h = (life * (1.0 - life)) * (0.28 + aSeed * 0.22);
        pos.x += cos(ang) * life * 0.085;
        pos.z += sin(ang) * life * 0.085;
        pos.y += h;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vec4 mv = viewMatrix * wp;
        float camD = max(-mv.z, 0.5);
        vFade = smoothstep(0.6, 2.2, camD) * (1.0 - smoothstep(13.0, 26.0, camD));

        float doorLit = exp(-length(wp.xyz - uDoorPos) * 0.22) * uDoorOpen * 1.4;
        vWarm = clamp(0.28 + doorLit + 0.35 * sin(pos.x * 1.4 + pos.z * 0.8), 0.0, 1.0);

        vFlash = 0.0;
        if (uFlashOn > 0.01) {
          vec3 fromF = wp.xyz - uFlashPos;
          float fd = length(fromF);
          float ca = dot(fromF / max(fd, 0.001), normalize(uFlashDir));
          vFlash = smoothstep(0.90, 0.975, ca) * (1.0 / (1.0 + 0.12 * fd + 0.02 * fd * fd)) * uFlashOn * 2.0;
        }

        gl_PointSize = clamp((8.5 + aSeed * 5.0) / camD * (0.65 + life * 0.55), 1.1, 3.4);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uRedLens;
      varying float vLife;
      varying float vWarm;
      varying float vFlash;
      varying float vFade;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
        // Tiny hollow splash crown / sparkling droplet
        float ring = smoothstep(1.0, 0.45, r) * (0.55 + 0.45 * smoothstep(0.15, 0.65, r));
        float env = smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.35, vLife);

        vec3 baseCol = mix(vec3(0.62, 0.76, 0.94), vec3(0.96, 0.78, 0.48), vWarm);
        vec3 fCol = mix(vec3(1.0, 0.88, 0.62), vec3(1.0, 0.28, 0.34), uRedLens);
        vec3 col = baseCol + fCol * vFlash;
        float a = ring * env * vFade * uOpacity * (1.0 + vFlash * 1.4);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
      }
    `,
  });
}

/**
 * Volumetric Street Grate Steam & High-Altitude Cloud Mist Shader
 */
export function createSteamMaterial(color = '#5C748C', opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 p = vUv;
        float drift = uTime * 0.30;
        float n = fbm(vec2(p.x * 3.2 + sin(p.y * 3.0 - drift) * 0.35, p.y * 2.6 - drift));
        float horizMask = smoothstep(0.0, 0.45, p.x) * smoothstep(1.0, 0.55, p.x);
        float vertMask = smoothstep(0.0, 0.22, p.y) * smoothstep(1.0, 0.25, p.y);
        float a = smoothstep(0.28, 0.78, n) * horizMask * vertMask * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/**
 * Restrained Soft Tungsten / Crimson Halo Shader
 */
export function createLampGlowMaterial(color = '#C5A36C', opacity = 0.34) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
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
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 4.2) * smoothstep(1.0, 0.15, d);
        float flicker = 0.96 + 0.04 * sin(uTime * 6.5);
        gl_FragColor = vec4(uColor, glow * uOpacity * flicker);
      }
    `,
  });
}

/**
 * Volumetric 3D Flashlight / Stage Spotlight Dust Cone Shader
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
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/**
 * Sweeping 1936 Manhattan Midnight Searchlight Shaft (Act I Skyline Atmosphere)
 */
export function createSearchlightMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#8BA4BD') },
      uOpacity: { value: 0.14 },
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
        float widthMask = smoothstep(0.0, 0.48, vUv.x) * smoothstep(1.0, 0.52, vUv.x);
        float lenMask = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.4);
        gl_FragColor = vec4(uColor, widthMask * lenMask * uOpacity);
      }
    `,
  });
}

/**
 * Act IV Midnight Club Glossy Obsidian-and-Brass Art Deco Terrazzo Floor Shader
 * Features geometric brass chevron inlays, reflective sconce pools, and stage spotlight!
 */
export function createTerrazzoFloorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHallLight: { value: 1.0 },
      uStageSpot: { value: 0.18 },
      uDetectivePos: { value: new THREE.Vector3(-0.8, 0, -4.0) },
      uStagePos: { value: new THREE.Vector3(0, 0, -18.5) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHallLight;
      uniform float uStageSpot;
      uniform vec3 uDetectivePos;
      uniform vec3 uStagePos;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        // Obsidian midnight-navy terrazzo base
        vec3 base = vec3(0.032, 0.048, 0.082);

        // Large Art Deco diamond & brass inlay runner down the central nave
        vec2 tile = abs(fract(p * 0.42) - 0.5);
        float borderLine = smoothstep(0.018, 0.0, abs(max(tile.x, tile.y) - 0.46));
        // Central brass aisle stripes at x = +-2.45
        float aisleStripe = smoothstep(0.06, 0.0, abs(abs(p.x) - 2.45)) + smoothstep(0.03, 0.0, abs(abs(p.x) - 2.68)) * 0.7;
        // Subtle stepped Art Deco diamond motif along center
        float diag = abs(fract((p.x + p.y) * 0.28) - 0.5);
        float diag2 = abs(fract((p.x - p.y) * 0.28) - 0.5);
        float diamondLine = smoothstep(0.015, 0.0, abs(diag - 0.45)) + smoothstep(0.015, 0.0, abs(diag2 - 0.45));

        vec3 brass = vec3(0.56, 0.44, 0.25);
        vec3 col = base + brass * clamp(borderLine * 0.18 + aisleStripe * 0.55 + diamondLine * 0.14 * step(abs(p.x), 2.45), 0.0, 0.85);

        // Warm vertical reflections along the colonnade walls from brass wall sconces
        float wallRefl = exp(-abs(abs(p.x) - 4.4) * 0.72) * (0.45 + 0.55 * sin(p.y * 0.95));
        col += vec3(0.42, 0.30, 0.14) * max(wallRefl, 0.0) * uHallLight * 0.65;

        // Soft ambient crimson carpet/drape bounce near the stage
        float stageBounce = exp(-length(p - uStagePos.xz) * 0.14);
        col += vec3(0.32, 0.08, 0.10) * stageBounce * (0.35 + uHallLight * 0.45);

        // Dim hall lights cleanly during the Gramophone Finale
        col *= mix(0.15, 1.0, uHallLight);

        // Dramatic warm tungsten overhead spotlight pool on stage & central floor
        float dSpot = length(p - vec2(0.0, uStagePos.z + 1.2));
        float spotPool = exp(-dSpot * dSpot * 0.065) * uStageSpot;
        col += vec3(0.95, 0.76, 0.46) * spotPool * 0.85;

        // Grounded detective contact shadow
        vec2 dFoot = p - uDetectivePos.xz;
        float footShadow = exp(-((dFoot.x * dFoot.x) / 0.26 + (dFoot.y * dFoot.y) / 0.15));
        col *= (1.0 - footShadow * 0.75);

        // Deep midnight atmospheric falloff
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-pow(max(dist - 4.0, 0.0) * 0.024, 1.3));
        col = mix(col, vec3(0.028, 0.044, 0.078), clamp(fog, 0.0, 0.75));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Act IV Pleated Dark Crimson Velvet Stage Curtains Shader (#70262E)
 */
export function createVelvetCurtainMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uHallLight: { value: 1.0 },
      uStageSpot: { value: 0.22 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vFold;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float folds = sin(uv.x * 38.0) * 0.18 + sin(uv.x * 19.0 + 1.2) * 0.09;
        float sway = sin(uTime * 0.85 + uv.x * 6.0) * 0.045 * (1.0 - uv.y);
        pos.z += folds + sway;
        vFold = folds;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHallLight;
      uniform float uStageSpot;
      varying vec2 vUv;
      varying float vFold;
      void main() {
        float ridge = clamp(vFold * 3.2 + 0.52, 0.0, 1.0);
        vec3 deepCrimson = vec3(0.16, 0.042, 0.058);
        vec3 midCrimson = vec3(0.48, 0.165, 0.20); // #70262E
        vec3 litRim = vec3(0.72, 0.31, 0.26);
        vec3 col = mix(deepCrimson, midCrimson, smoothstep(0.1, 0.85, ridge));
        col += litRim * pow(ridge, 3.0) * 0.25;
        // Vertical vignette (darker near ceiling & hem)
        col *= smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.72, vUv.y) * 0.70 + 0.30;
        // Respond to hall sconces & stage spotlight
        float centerSpot = exp(-pow((vUv.x - 0.5) * 2.8, 2.0)) * uStageSpot;
        col *= mix(0.16, 1.0, uHallLight) + centerSpot * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Floating Golden Dust Motes in Act IV Spotlight & Act I Office
 */
export function createDustMotesMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.45 },
      uColor: { value: new THREE.Color('#E5C588') },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 0.35 + aSeed * 12.0) * 0.28;
        pos.x += cos(uTime * 0.28 + aSeed * 9.0) * 0.22;
        vTwinkle = 0.45 + 0.55 * sin(uTime * 1.4 + aSeed * 18.0);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(18.0 / max(-mv.z, 1.0), 1.5, 5.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.1, d) * vTwinkle * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/**
 * Unified Dynamic-Lit Noir Prop Shader (Eliminates "pasted sticker" look on ALL foreground props!)
 * - Alpha-silhouette rim lighting (catches warm streetlamps, stage spotlight, or silver lightning!)
 * - Bottom contact AO + warm wet-ground upward bounce (plants cars, lamps, columns & gramophone physically!)
 * - Animated rain-sheen / sweeping brass metallic glint
 * - Real 3D flashlight cone & Red Lens response (Act III Crimson Door!)
 * - Exact exponential atmospheric depth fog matching the DA3 spatial scene behind it
 */
export function createNoirPropMaterial(
  map,
  {
    tint = '#EAEFF7',
    fogColor = new THREE.Color('#080F20'),
    fogDensity = 0.014,
    rimColor = '#C5A36C',
    rimStrength = 0.48,
    groundBounce = 0.28,
    bottomAo = 0.42,
    rainSheen = 0.0,
    brassGlint = 0.0,
    side = THREE.DoubleSide,
  } = {}
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side,
    uniforms: {
      uMap: { value: map },
      uTint: { value: new THREE.Color(tint) },
      uTime: { value: 0 },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
      uRimColor: { value: new THREE.Color(rimColor) },
      uNavy: { value: new THREE.Color('#080F20') },
      uTungsten: { value: new THREE.Color('#C5A36C') },
      uOxblood: { value: new THREE.Color('#8E1F2A') },
      uRimStrength: { value: rimStrength },
      uGroundBounce: { value: groundBounce },
      uBottomAo: { value: bottomAo },
      uRainSheen: { value: rainSheen },
      uBrassGlint: { value: brassGlint },
      uLightLevel: { value: 1.0 },
      uLightning: { value: 0.0 },
      // Real 3D Flashlight response (Act III door / foreground props)
      uFlashOn: { value: 0.0 },
      uRedLens: { value: 0.0 },
      uFlashPos: { value: new THREE.Vector3(0, 1.5, 0) },
      uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vCamDist;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vCamDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uRimColor;
      uniform vec3 uNavy;
      uniform vec3 uTungsten;
      uniform vec3 uOxblood;
      uniform float uRimStrength;
      uniform float uGroundBounce;
      uniform float uBottomAo;
      uniform float uRainSheen;
      uniform float uBrassGlint;
      uniform float uLightLevel;
      uniform float uLightning;
      uniform float uFlashOn;
      uniform float uRedLens;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vCamDist;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a <= 0.035) discard;

        vec3 col = tex.rgb * uTint;
        float coverage = tex.a * smoothstep(0.035, 0.34, tex.a);
        float interior = smoothstep(0.36, 0.94, tex.a);
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float redPigment = smoothstep(0.06, 0.38, (col.r - max(col.g, col.b)) / max(col.r, 0.02))
          * smoothstep(0.01, 0.09, col.r) * (1.0 - smoothstep(0.28, 0.58, col.g / max(col.r, 0.02)));
        vec3 oxblood = uOxblood * (luma / max(dot(uOxblood, vec3(0.2126, 0.7152, 0.0722)), 0.001));
        col = mix(col, oxblood, redPigment * 0.24);
        col += uNavy * (1.0 - smoothstep(0.012, 0.22, luma)) * 0.32;

        // Rim light falls inside the silhouette and follows the material's existing highlights.
        vec2 eps = vec2(0.0055, 0.004);
        float aL = texture2D(uMap, clamp(vUv - vec2(eps.x, 0.0), 0.0, 1.0)).a;
        float aR = texture2D(uMap, clamp(vUv + vec2(eps.x, 0.0), 0.0, 1.0)).a;
        float aT = texture2D(uMap, clamp(vUv + vec2(0.0, eps.y), 0.0, 1.0)).a;
        float edgeRim = smoothstep(0.035, 0.92, max(tex.a - min(aL, aR), 0.0) * 0.60
          + max(tex.a - aT, 0.0) * 0.40) * interior * smoothstep(0.12, 0.45, vUv.y);

        // 2. Ground contact AO + warm wet-puddle upward light bounce (plants prop physically in world!)
        float ao = mix(1.0 - uBottomAo, 1.0, smoothstep(0.0, 0.16, vUv.y));
        float bounce = exp(-vUv.y * 6.0) * uGroundBounce * interior;
        col += uTungsten * bounce * (0.07 + 0.16 * smoothstep(0.02, 0.35, luma));

        // 3. Dynamic scene brightness & rim light (responds to Act IV 3-tier blackout, Act I desk lamp & lightning!)
        col *= mix(0.16, 1.0, uLightLevel);
        vec3 activeRim = mix(mix(uTungsten, uRimColor, 0.72), vec3(0.76, 0.88, 1.0), uLightning * 0.85);
        col += activeRim * edgeRim * (uRimStrength * mix(0.18, 0.48, uLightLevel) + uLightning * 0.36);
        col += vec3(0.55, 0.72, 0.95) * uLightning * (0.035 + sqrt(luma) * 0.12);

        // 4. Animated rain sheen on wet metal/lacquer (Act II sedans & streetlamps)
        if (uRainSheen > 0.01) {
          float streak = smoothstep(0.76, 0.98, sin(vUv.x * 24.0 + vUv.y * 8.0 + uTime * 2.2) * cos(vUv.y * 14.0 - uTime * 3.1));
          col += activeRim * streak * uRainSheen * 0.16 * interior
            * smoothstep(0.025, 0.30, luma) * smoothstep(0.10, 0.65, vUv.y);
        }

        // 5. Sweeping warm brass specular glint (Act IV gramophone horn & Art Deco columns)
        if (uBrassGlint > 0.01) {
          float diag = vUv.x * 0.7 + vUv.y * 0.9;
          float wave = fract(uTime * 0.16);
          float band = exp(-pow((diag - wave * 1.8) * 7.5, 2.0));
          float goldMask = smoothstep(0.30, 0.72, col.r - col.b * 0.45);
          col += mix(uTungsten, vec3(1.0, 0.90, 0.65), 0.42) * band * goldMask
            * uBrassGlint * interior * mix(0.08, 0.78, uLightLevel);
        }

        // 6. Real 3D Flashlight beam & Red Lens response (Act III Crimson Door!)
        if (uFlashOn > 0.01) {
          vec3 toP = vWorldPos - uFlashPos;
          float dist = length(toP);
          float ca = dot(toP / max(dist, 0.001), normalize(uFlashDir));
          float cone = smoothstep(0.90, 0.975, ca);
          float att = 1.0 / (1.0 + 0.08 * dist + 0.006 * dist * dist);
          vec3 fCol = mix(vec3(1.0, 0.88, 0.64), vec3(1.0, 0.24, 0.28), uRedLens);
          col += (tex.rgb * 0.95 + vec3(0.06, 0.04, 0.02)) * fCol * cone * att * uFlashOn * 1.15;
        }

        // 7. Exponential atmospheric depth fog matching the spatial scene
        float fogF = 1.0 - exp(-pow(max(vCamDist - 2.5, 0.0) * uFogDensity, 1.45));
        col = mix(col * ao, mix(uNavy, uFogColor, 0.8), fogF * 0.72);

        gl_FragColor = vec4(col, coverage);
      }
    `,
  });
}

/**
 * Expanding Golden / Crimson Acoustic Sonic Rings Radiating from Act IV Brass Gramophone Horn
 */
export function createSonicRingMaterial(color = '#E8C074') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0.48 },
      uReverse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uReverse;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float dir = mix(1.0, -1.0, uReverse);
        float w1 = fract(r * 2.4 - uTime * 0.55 * dir);
        float ring = smoothstep(0.14, 0.0, abs(w1 - 0.5)) * smoothstep(1.0, 0.18, r) * smoothstep(0.05, 0.22, r);
        // Subtle Art Deco radial notch texture
        float ang = atan(p.y, p.x);
        float deco = 0.72 + 0.28 * cos(ang * 12.0 + uTime * 1.2 * dir);
        float a = ring * deco * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/**
 * Procedural 1936 Dark Deco Forked Lightning Bolt + Cloud Sheet Burst
 * Depth-tested (`depthTest: true`, `depthWrite: false`, `AdditiveBlending`) so bolts naturally
 * strike behind DA3 3D skyscrapers & narrow brick alley rooflines!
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
      uSeed: { value: 1.0 },
      uProgress: { value: 1.0 },
      uIntensity: { value: 1.0 },
      uThickness: { value: 1.0 },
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

      // Turbulent 4-octave cumulonimbus cloud density for internal sheet-lightning illumination
      float cloudFbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * valueNoise2(p);
          p = rot * p * 2.15 + vec2(3.7, 1.9);
          a *= 0.5;
        }
        return v;
      }

      // Piecewise-linear jagged electrical displacement (sharp vertices, zero mushy sine waves)
      float jag(float y, float freq, float offset) {
        float fy = y * freq + offset;
        float i = floor(fy);
        float f = fract(fy);
        return mix(hash1(i), hash1(i + 1.0), f) * 2.0 - 1.0;
      }

      // 5-octave fractal lightning trunk X(y)
      float mainPath(float y, float drift) {
        return 0.50
          + drift * (1.0 - y)
          + jag(y, 4.2, 1.3) * 0.095
          + jag(y, 10.5, 7.1) * 0.044
          + jag(y, 23.0, 19.4) * 0.019
          + jag(y, 49.0, 37.9) * 0.0085
          + jag(y, 102.0, 61.3) * 0.0034;
      }

      // 4-octave fractal secondary/tertiary branch X(y) anchored cleanly to its parent at y0
      float branchPath(float y, float x0, float y0, float dir, float spread, float seedOff, float amp) {
        float dy = max(0.0, y0 - y);
        float bend = dir * spread * pow(dy, 0.86);
        float j = (jag(y, 11.0, seedOff) - jag(y0, 11.0, seedOff)) * 0.036 * amp
                + (jag(y, 26.0, seedOff + 13.7) - jag(y0, 26.0, seedOff + 13.7)) * 0.016 * amp
                + (jag(y, 58.0, seedOff + 29.3) - jag(y0, 58.0, seedOff + 29.3)) * 0.0070 * amp
                + (jag(y, 115.0, seedOff + 47.1) - jag(y0, 115.0, seedOff + 47.1)) * 0.0028 * amp;
        return x0 + bend + j * smoothstep(0.0, 0.06, dy);
      }

      // True aspect-corrected perpendicular distance to a piecewise curve x(y)
      float perpDist(float uvX, float xC, float xU, float xD, float eps) {
        float dxdy = (xU - xD) / (2.0 * eps);
        float perp = abs(uvX - xC) * uAspect / sqrt(1.0 + (dxdy * uAspect) * (dxdy * uAspect));
        return perp;
      }

      // Razor-sharp core + electric inner corona + soft outer scatter for one channel
      void addChannel(
        float d,
        float width,
        float weight,
        float mask,
        inout float coreSum,
        inout float innerSum,
        inout float outerSum
      ) {
        if (mask <= 0.001) return;
        float w = max(width, 0.0005);
        float dn = d / w;
        // Incandescent pinpoint core + crisp inverse-quadratic electrical falloff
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
        float xM  = mainPath(uv.y, drift);
        float xMU = mainPath(uv.y + eps, drift);
        float xMD = mainPath(uv.y - eps, drift);
        float dMain = perpDist(uv.x, xM, xMU, xMD, eps);

        // Subtle electrical beading & kink hotspots (brighter where the channel sharply bends)
        float kink = abs((xMU + xMD - 2.0 * xM) / (eps * eps)) * 0.0022;
        float bead = 0.88 + 0.22 * smoothstep(0.08, 0.55, kink)
                   + 0.10 * sin(uv.y * 85.0 + uSeed * 17.0);

        float leader = smoothstep(1.0 - uProgress - 0.07, 1.0 - uProgress + 0.02, uv.y);
        float edgeMask = smoothstep(0.0, 0.09, uv.x) * smoothstep(1.0, 0.91, uv.x)
                       * smoothstep(0.02, 0.16, uv.y) * smoothstep(1.0, 0.96, uv.y);
        float mainTaper = mix(0.56, 1.15, smoothstep(0.05, 0.95, uv.y));
        float twigFade = 1.0 - uAfterglow * 0.62;

        float coreSum = 0.0;
        float innerSum = 0.0;
        float outerSum = 0.0;

        // 1. Primary incandescent trunk
        addChannel(
          dMain,
          0.0042 * th * mainTaper,
          1.40 * bead,
          leader * edgeMask,
          coreSum, innerSum, outerSum
        );

        // 2. Three jagged secondary forks anchored directly onto the main trunk
        float side = hash1(9.2) > 0.5 ? 1.0 : -1.0;

        float y1 = 0.78 + (hash1(12.4) - 0.5) * 0.08;
        float x1_0 = mainPath(y1, drift);
        float len1 = 0.44 + hash1(13.1) * 0.14;
        float m1 = smoothstep(y1 + 0.008, y1 - 0.012, uv.y)
                 * smoothstep(y1 - len1, y1 - len1 + 0.16, uv.y) * leader * edgeMask;
        float t1 = clamp((uv.y - (y1 - len1)) / len1, 0.0, 1.0);
        float b1C = branchPath(uv.y, x1_0, y1, side, 0.48, 31.0, 1.0);
        float b1U = branchPath(uv.y + eps, x1_0, y1, side, 0.48, 31.0, 1.0);
        float b1D = branchPath(uv.y - eps, x1_0, y1, side, 0.48, 31.0, 1.0);
        addChannel(
          perpDist(uv.x, b1C, b1U, b1D, eps),
          0.0026 * th * mix(0.32, 1.0, t1),
          1.02 * twigFade,
          m1,
          coreSum, innerSum, outerSum
        );

        float y2 = 0.60 + (hash1(15.7) - 0.5) * 0.08;
        float x2_0 = mainPath(y2, drift);
        float len2 = 0.36 + hash1(16.9) * 0.12;
        float m2 = smoothstep(y2 + 0.008, y2 - 0.012, uv.y)
                 * smoothstep(y2 - len2, y2 - len2 + 0.14, uv.y) * leader * edgeMask;
        float t2 = clamp((uv.y - (y2 - len2)) / len2, 0.0, 1.0);
        float b2C = branchPath(uv.y, x2_0, y2, -side, 0.45, 57.0, 0.92);
        float b2U = branchPath(uv.y + eps, x2_0, y2, -side, 0.45, 57.0, 0.92);
        float b2D = branchPath(uv.y - eps, x2_0, y2, -side, 0.45, 57.0, 0.92);
        addChannel(
          perpDist(uv.x, b2C, b2U, b2D, eps),
          0.0023 * th * mix(0.30, 1.0, t2),
          0.90 * twigFade,
          m2,
          coreSum, innerSum, outerSum
        );

        float y3 = 0.43 + (hash1(21.3) - 0.5) * 0.07;
        float x3_0 = mainPath(y3, drift);
        float len3 = 0.28 + hash1(22.8) * 0.10;
        float m3 = smoothstep(y3 + 0.008, y3 - 0.012, uv.y)
                 * smoothstep(y3 - len3, y3 - len3 + 0.12, uv.y) * leader * edgeMask;
        float t3 = clamp((uv.y - (y3 - len3)) / len3, 0.0, 1.0);
        float b3C = branchPath(uv.y, x3_0, y3, side, 0.38, 83.0, 0.78);
        float b3U = branchPath(uv.y + eps, x3_0, y3, side, 0.38, 83.0, 0.78);
        float b3D = branchPath(uv.y - eps, x3_0, y3, side, 0.38, 83.0, 0.78);
        addChannel(
          perpDist(uv.x, b3C, b3U, b3D, eps),
          0.0019 * th * mix(0.28, 1.0, t3),
          0.76 * twigFade,
          m3,
          coreSum, innerSum, outerSum
        );

        // 3. Four hairline tertiary twigs branching off secondary forks & upper trunk!
        float y1a = y1 - 0.14;
        float x1a = branchPath(y1a, x1_0, y1, side, 0.48, 31.0, 1.0);
        float m1a = smoothstep(y1a + 0.006, y1a - 0.010, uv.y)
                  * smoothstep(y1a - 0.22, y1a - 0.10, uv.y) * leader * edgeMask;
        float t1a = clamp((uv.y - (y1a - 0.22)) / 0.22, 0.0, 1.0);
        float f1aC = branchPath(uv.y, x1a, y1a, -side * 0.65, 0.36, 109.0, 0.68);
        float f1aU = branchPath(uv.y + eps, x1a, y1a, -side * 0.65, 0.36, 109.0, 0.68);
        float f1aD = branchPath(uv.y - eps, x1a, y1a, -side * 0.65, 0.36, 109.0, 0.68);
        addChannel(
          perpDist(uv.x, f1aC, f1aU, f1aD, eps),
          0.0014 * th * mix(0.25, 0.95, t1a),
          0.68 * twigFade,
          m1a,
          coreSum, innerSum, outerSum
        );

        float y1b = y1 - 0.24;
        float x1b = branchPath(y1b, x1_0, y1, side, 0.48, 31.0, 1.0);
        float m1b = smoothstep(y1b + 0.006, y1b - 0.010, uv.y)
                  * smoothstep(y1b - 0.17, y1b - 0.07, uv.y) * leader * edgeMask;
        float t1b = clamp((uv.y - (y1b - 0.17)) / 0.17, 0.0, 1.0);
        float f1bC = branchPath(uv.y, x1b, y1b, side * 1.15, 0.42, 131.0, 0.62);
        float f1bU = branchPath(uv.y + eps, x1b, y1b, side * 1.15, 0.42, 131.0, 0.62);
        float f1bD = branchPath(uv.y - eps, x1b, y1b, side * 1.15, 0.42, 131.0, 0.62);
        addChannel(
          perpDist(uv.x, f1bC, f1bU, f1bD, eps),
          0.0013 * th * mix(0.22, 0.9, t1b),
          0.60 * twigFade,
          m1b,
          coreSum, innerSum, outerSum
        );

        float y2a = y2 - 0.13;
        float x2a = branchPath(y2a, x2_0, y2, -side, 0.45, 57.0, 0.92);
        float m2a = smoothstep(y2a + 0.006, y2a - 0.010, uv.y)
                  * smoothstep(y2a - 0.19, y2a - 0.08, uv.y) * leader * edgeMask;
        float t2a = clamp((uv.y - (y2a - 0.19)) / 0.19, 0.0, 1.0);
        float f2aC = branchPath(uv.y, x2a, y2a, side * 0.55, 0.34, 157.0, 0.60);
        float f2aU = branchPath(uv.y + eps, x2a, y2a, side * 0.55, 0.34, 157.0, 0.60);
        float f2aD = branchPath(uv.y - eps, x2a, y2a, side * 0.55, 0.34, 157.0, 0.60);
        addChannel(
          perpDist(uv.x, f2aC, f2aU, f2aD, eps),
          0.0013 * th * mix(0.24, 0.9, t2a),
          0.60 * twigFade,
          m2a,
          coreSum, innerSum, outerSum
        );

        float yTop = 0.87;
        float xTop = mainPath(yTop, drift);
        float mTop = smoothstep(yTop + 0.006, yTop - 0.010, uv.y)
                   * smoothstep(yTop - 0.21, yTop - 0.09, uv.y) * leader * edgeMask;
        float tTop = clamp((uv.y - (yTop - 0.21)) / 0.21, 0.0, 1.0);
        float fTopC = branchPath(uv.y, xTop, yTop, -side * 1.1, 0.55, 181.0, 0.72);
        float fTopU = branchPath(uv.y + eps, xTop, yTop, -side * 1.1, 0.55, 181.0, 0.72);
        float fTopD = branchPath(uv.y - eps, xTop, yTop, -side * 1.1, 0.55, 181.0, 0.72);
        addChannel(
          perpDist(uv.x, fTopC, fTopU, fTopD, eps),
          0.0014 * th * mix(0.22, 0.92, tTop),
          0.64 * twigFade,
          mTop,
          coreSum, innerSum, outerSum
        );

        // 4. Turbulent backlit storm-cloud sheet lightning around upper discharge node
        float originX = mainPath(0.94, drift);
        vec2 cDelta = (uv - vec2(originX, 0.93)) * vec2(1.15 * uAspect, 2.35);
        float cloudNoise = cloudFbm(vec2(uv.x * uAspect * 3.4 + uSeed * 0.7, uv.y * 4.2));
        float cloudBillow = smoothstep(0.24, 0.86, cloudNoise);
        float cloudRim = smoothstep(0.42, 0.68, cloudNoise) * (1.0 - smoothstep(0.68, 0.90, cloudNoise));
        float cloudEnv = exp(-dot(cDelta, cDelta) * 1.65) * smoothstep(0.0, 0.14, uv.x) * smoothstep(1.0, 0.86, uv.x);
        float cloudScatter = cloudEnv * (0.34 + 0.78 * cloudBillow + 0.45 * cloudRim) * (0.58 + 0.42 * uAfterglow);

        // 5. Physical HDR plasma ramp (AdditiveBlending with alpha=1 prevents quadratic dimming of fine forks!)
        vec3 coreCol  = vec3(1.0, 0.995, 0.99) * coreSum * 2.15;
        vec3 innerCol = vec3(0.54, 0.82, 1.0) * min(innerSum, 1.85) * 0.82;
        vec3 outerCol = vec3(0.24, 0.46, 0.98) * min(outerSum, 1.50) * 0.42;
        vec3 cloudCol = mix(vec3(0.26, 0.46, 0.84), vec3(0.78, 0.90, 1.0), cloudRim) * cloudScatter * 0.68;

        vec3 col = (coreCol + innerCol + outerCol + cloudCol) * uIntensity * uFlash;
        float energy = max(col.r, max(col.g, col.b));
        if (energy < 0.005) discard;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// One drop per lane, falling in viewport-height units so the lenses keep their shape on resize.
const RAIN_DROP_LANES = [0.065, 0.17, 0.29, 0.71, 0.83, 0.935];

export function updateRainLensDrops(drops, time) {
  for (let i = 0; i < drops.length; i++) {
    const phase = (time / (4.1 + (i % 3) * 0.72) + i * 0.381966) % 1;
    const x = RAIN_DROP_LANES[i] + Math.sin(phase * 4.5 + i * 2.4) * 0.012;
    const y = 1.035 - (0.27 * phase + 0.73 * phase * phase) * 1.26;
    const radius = 0.008 + (i % 3) * 0.0023;
    const trailLength = 0.055 + phase * 0.12;
    drops[i].set(x, y, radius, trailLength);
  }
}

export const RAIN_LENS_GLSL = /* glsl */ `
  uniform float uRainLens;
  uniform vec4 uLensDrops[6];

  // Reversing the slope at the core maps the scene upside down inside the convex droplet.
  void mergeLensDrop(vec2 delta, vec2 radii, vec2 aspect, float opacity,
    inout vec2 offset, inout float blur, inout float glint) {
    vec2 point = delta / radii;
    float radius = length(point);
    float body = (1.0 - smoothstep(0.67, 1.0, radius)) * opacity;
    float halo = smoothstep(0.63, 0.95, radius) * (1.0 - smoothstep(1.0, 1.55, radius));
    vec2 normalXY = -point;
    offset += 2.55 * normalXY * (radii / aspect) * body;
    blur = max(blur, halo * opacity);
    float highlight = (1.0 - smoothstep(0.10, 0.36, length(point - vec2(-0.30, 0.62)))) * 1.15
      + (1.0 - smoothstep(0.05, 0.18, abs(radius - 0.87))) * (0.20 + max(0.0, -point.y) * 0.42);
    glint = max(glint, highlight * opacity);
  }

  void sampleRainLens(vec2 uv, out vec2 offset, out float blur, out float glint) {
    offset = vec2(0.0);
    blur = 0.0;
    glint = 0.0;
    if (uRainLens <= 0.0) return;

    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    float clearTrail = 0.0;
    if (uReducedMotion < 0.5) {
      for (int i = 0; i < 6; i++) {
        vec4 drop = uLensDrops[i];
        vec2 delta = (uv - drop.xy) * aspect;
        if (abs(delta.x) > drop.z * 1.6 || delta.y < -drop.z * 2.1 || delta.y > drop.w) continue;
        float trailP = clamp(delta.y / drop.w, 0.0, 1.0);
        float trailWidth = mix(drop.z * 0.58, drop.z * 0.10, trailP);
        float trail = (1.0 - smoothstep(trailWidth * 0.45, trailWidth, abs(delta.x)))
          * smoothstep(0.0, drop.z * 0.42, delta.y) * (1.0 - smoothstep(0.55, 1.0, trailP));
        clearTrail = max(clearTrail, trail);
        offset.x -= 0.38 * delta.x / aspect.x * trail;
        blur = max(blur, trail * 0.30);
        mergeLensDrop(delta, vec2(drop.z, drop.z * 1.32), aspect, 1.0, offset, blur, glint);
      }
    }

    vec2 grid = uv * aspect * 36.0;
    vec2 cell = floor(grid);
    float seed = hash21(cell + 0.19);
    float edge = smoothstep(0.09, 0.43, abs(uv.x - 0.5));
    if (seed > mix(0.91, 0.68, edge)) {
      vec2 jitter = vec2(hash21(cell + 8.31), hash21(cell - 4.27));
      vec2 delta = (fract(grid) - mix(vec2(0.30), vec2(0.70), jitter)) / 36.0;
      float radius = mix(0.00135, 0.0039, jitter.y);
      mergeLensDrop(delta, vec2(radius, radius * 1.10), aspect, 0.76 * (1.0 - clearTrail),
        offset, blur, glint);
    }
  }
`;
