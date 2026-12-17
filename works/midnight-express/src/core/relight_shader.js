import * as THREE from '../../vendor/three.module.js';
import { MATERIALS, PALETTE } from './palette.js';

export const WINDOW_BAY = Object.freeze({
  planeX: 0.96,
  segLength: 2.6,
  openWidth: 1.68,
  bottom: 0.84,
  top: 2.04,
  verticalWidth: 0.065,
  mullionY: 1.62,
  mullionWidth: 0.055,
  railY: 1.06,
  railWidth: 0.032,
  chamfer: 0.145,
});

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Dark Deco Chapter I Mercer Alley Relighting Ported to 3D Corridor:
// - Real 3D World-Space Flashlight with 3-band gouache cel-shaded toon quantization (toonRamp3)
// - Occasional sweeping exterior bridge-light beams clipped through right-wall window louvers
// - Obsidian-blue shadow discipline with readable hand-drawn walnut brushwork & razor-gold brass speculars
const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform bool uHasMap;
  uniform bool uMirrorMap;
  uniform vec4 uMapRegion;
  uniform vec2 uMapRepeat;
  uniform vec3 uBaseColor;
  uniform vec3 uTint;
  uniform float uSpecStrength;
  uniform float uShininess;
  uniform float uDiffuseStrength;
  uniform float uInk;
  uniform float uInkPulse;
  uniform float uOverheadLights;
  uniform float uTunnelFactor;
  uniform float uFogDensity;
  uniform vec3 uFogColor;
  uniform int uDebugMode;
  uniform int uPattern;
  uniform float uAlphaCutoff;
  uniform bool uCoat;
  uniform vec3 uEmission;
  uniform float uLampEmission;
  uniform vec3 uExtLightPos[4];
  uniform vec3 uExtLightColor[4];
  uniform float uExtLightIntensity[4];
  uniform float uWindowPlaneX;
  uniform float uSegLength;
  uniform float uWindowStartZ;
  uniform float uWindowEndZ;
  uniform vec4 uOpening;
  uniform vec4 uBars;
  uniform float uChamfer;
  uniform vec3 uCompartmentPos;
  uniform float uCompartmentGlow;

  // Real 3D Alley-Style Detective Flashlight
  uniform float uFlashOn;
  uniform vec3 uFlashPos;
  uniform vec3 uFlashDir;
  uniform float uFlashCos;
  uniform float uFlashReach;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float bayZ(float z) {
    return mod(z - uWindowStartZ, uSegLength) - 0.5 * uSegLength;
  }

  float openEdge(float distanceIn) {
    float aa = clamp(0.55 * fwidth(distanceIn), 0.00015, 0.012);
    return smoothstep(-aa, aa, distanceIn);
  }

  // Chapter I 3-band gouache / cel-shaded toon ramp (gives crisp graphic-novel flashlight pools!)
  float toonRamp3(float x, float dither) {
    float xd = x + (dither - 0.5) * 0.04;
    float b1 = smoothstep(0.09, 0.16, xd) * 0.28;
    float b2 = smoothstep(0.36, 0.45, xd) * 0.38;
    float b3 = smoothstep(0.68, 0.77, xd) * 0.34;
    return b1 + b2 + b3;
  }

  float aperture(vec3 lightPos) {
    float dx = lightPos.x - vWorldPos.x;
    float s = (uWindowPlaneX - vWorldPos.x) / max(dx, 0.0001);
    vec2 hit = mix(vWorldPos.yz, lightPos.yz, clamp(s, 0.0, 1.0));
    float z = abs(bayZ(hit.y));
    float y = hit.x;
    float end = min(uWindowStartZ - hit.y, hit.y - uWindowEndZ);
    float frame = min(min(uOpening.x - z, y - uOpening.y), uOpening.z - y);
    float corner = (uOpening.x - z) + (uOpening.z - y) - uChamfer;
    float bars = min(z - uOpening.w, abs(y - uBars.x) - uBars.y);
    bars = min(bars, abs(y - uBars.z) - uBars.w);
    float opening = openEdge(min(min(frame, corner), min(end, bars)));
    return opening * step(0.0, dx) * step(0.0, s) * step(s, 1.0);
  }

  vec3 proceduralAlbedo() {
    if (uPattern == 1) {
      vec2 p = vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y);
      float line = p.x * 150.0 + 1.7 * sin(p.y * 7.0 + p.x * 12.0)
                 + 0.8 * sin(p.y * 23.0 + p.x * 51.0);
      float grain = smoothstep(0.62, 0.90, sin(line));
      grain *= 1.0 - smoothstep(0.3, 2.3, fwidth(line));
      return uBaseColor * (1.12 + 0.11 * sin(p.x * 31.0) - 0.38 * grain);
    }
    if (uPattern == 2 || uPattern == 4) {
      float line = (vWorldPos.x + vWorldPos.z + 0.05 * vWorldPos.y) * 580.0;
      return uBaseColor * (1.0 + 0.09 * sin(line) * (1.0 - smoothstep(0.2, 2.0, fwidth(line))));
    }
    if (uPattern == 3) {
      vec2 p = abs(fract(vWorldPos.xz * vec2(5.0, 3.0)) - 0.5);
      float diamond = p.x + p.y;
      float stripe = openEdge(diamond - 0.28) - openEdge(diamond - 0.34);
      return mix(uBaseColor * (0.63 + 0.25 * openEdge(diamond - 0.46)),
                 vec3(0.34, 0.133, 0.046), stripe * 0.46);
    }
    return uBaseColor;
  }

  void main() {
    vec4 texel = vec4(1.0);
    if (uHasMap) {
      vec2 uv = vec2(uMirrorMap ? 1.0 - vUv.x : vUv.x, vUv.y);
      texel = texture2D(uMap, uMapRegion.xy + fract(uv * uMapRepeat) * uMapRegion.zw);
      if (texel.a < uAlphaCutoff) discard;
      if (uPattern == 3) {
        float center = smoothstep(0.10, 0.19, min(uv.x, 1.0 - uv.x));
        float bakedSpill = smoothstep(0.34, 0.82, texel.b / max(texel.r, 0.0001))
                   * smoothstep(0.055, 0.19, 0.5 * (texel.r + texel.b));
        texel.rgb -= center * bakedSpill * 0.80 * max(texel.rgb - vec3(0.073, 0.035, 0.038), 0.0);
      }
    }
    vec3 albedo = (uHasMap ? texel.rgb : proceduralAlbedo()) * uTint;
    vec3 eye = cameraPosition - vWorldPos;
    float distanceToEye = length(eye);
    vec3 V = eye / max(distanceToEye, 0.0001);
    vec3 N = normalize(vWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    if (uCoat) {
      N = normalize(vec3((vUv.x - 0.5) * 1.35, (vUv.y - 0.5) * 0.30, 0.67));
    }
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    // 1. Occasional sweeping exterior window light louvers across dark corridor
    vec3 exterior = vec3(0.0);
    for (int i = 0; i < 4; ++i) {
      vec3 ray = uExtLightPos[i] - vWorldPos;
      float distance2 = dot(ray, ray);
      vec3 L = ray * inversesqrt(max(distance2, 0.0001));
      vec3 H = normalize(L + V + vec3(0.0, 0.00001, 0.0));
      float diffuse = max(dot(N, L), 0.0);
      float specular = pow(max(dot(N, H), 0.0), uShininess) * smoothstep(0.0, 0.17, diffuse);
      float rim = uCoat ? 0.14 * pow(clamp((vUv.x - 0.35) / 0.65, 0.0, 1.0), 2.2) * (0.45 + 0.55 * abs(L.x)) : 0.0;
      float mask = uCoat
        ? smoothstep(-0.35, 0.55, dot(normalize(vec2(ray.x, ray.z)), vec2(1.0, 0.0))) * (0.28 + 0.72 * pow(clamp(vUv.x, 0.0, 1.0), 1.8))
        : aperture(uExtLightPos[i]);
      float energy = uExtLightIntensity[i] * mask / (1.0 + distance2 * 0.125);
      exterior += uExtLightColor[i] * energy * (
        (albedo * 1.65 + vec3(0.032, 0.036, 0.048)) * diffuse * uDiffuseStrength * (uCoat ? 0.38 : 1.0)
        + mix(vec3(0.42), albedo, 0.33) * specular * uSpecStrength * (uCoat ? 0.45 : 1.0) + rim
      );
    }
    exterior *= mix(2.35, 0.75, uOverheadLights) * mix(1.0, 0.06, uTunnelFactor);

    // 2. Overhead stepped amber carriage sconces (extinguished abruptly during blackout!)
    vec3 lampRay = vec3(-vWorldPos.x, 2.22 - vWorldPos.y, -bayZ(vWorldPos.z));
    float lampDistance2 = dot(lampRay, lampRay);
    vec3 lampDir = lampRay * inversesqrt(max(lampDistance2, 0.0001));
    float key = max(dot(N, lampDir), 0.0);
    float lampSpec = pow(max(dot(N, normalize(lampDir + V + vec3(0.0, 0.00001, 0.0))), 0.0), uShininess);
    float pool = uOverheadLights / (1.0 + 0.95 * lampDistance2);
    vec3 warm = vec3(1.0, 0.54, 0.24) * pool;
    vec3 localLift = warm * (albedo * (0.36 + 0.74 * key) + 0.020 * key + 0.38 * lampSpec * uSpecStrength);

    // Compartment No. 0 open doorway warm spill
    vec3 roomRay = uCompartmentPos - vWorldPos;
    float roomD2 = dot(roomRay, roomRay);
    vec3 roomDir = roomRay * inversesqrt(max(roomD2, 0.0001));
    localLift += vec3(1.0, 0.62, 0.28) * uCompartmentGlow * max(dot(N, roomDir), 0.0)
               * (albedo * 1.15 + 0.06) / (1.0 + 3.2 * roomD2);

    // 3. Real 3D World-Space Alley-Style Detective Flashlight (3-band toon cel ramp!)
    vec3 flashAdd = vec3(0.0);
    if (uFlashOn > 0.01) {
      vec3 fd = uFlashPos - vWorldPos;
      float fDist = length(fd);
      vec3 fL = fd / max(fDist, 0.0001);
      float ca = dot(-fL, normalize(uFlashDir));
      float outerCone = smoothstep(uFlashCos - 0.025, uFlashCos + 0.055, ca);
      float hotCore = smoothstep(mix(uFlashCos, 1.0, 0.48), mix(uFlashCos, 1.0, 0.74), ca);
      if (outerCone > 0.001) {
        float r = fDist / max(uFlashReach, 1.0);
        float att = 1.0 / (1.0 + 0.35 * r + 0.85 * r * r);
        float ndRaw = max(dot(N, fL), 0.0);
        float ndToon = toonRamp3(ndRaw, jit);
        float beam = (outerCone * 0.56 + hotCore * 0.54) * att * uFlashOn;
        vec3 flashTint = mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.86, 0.58), 0.45 + 0.55 * hotCore);
        vec3 fH = normalize(fL + V + vec3(0.0, 0.00001, 0.0));
        float fSpec = pow(max(dot(N, fH), 0.0), uShininess) * smoothstep(0.0, 0.14, ndRaw);
        flashAdd = flashTint * beam * (
          (albedo * 2.25 + vec3(0.048, 0.038, 0.026)) * (0.28 + 0.92 * ndToon)
          + mix(vec3(0.55), albedo, 0.25) * fSpec * uSpecStrength * 0.72
        );
      }
    }

    vec3 lift = localLift + exterior;
    lift *= min(1.0, 0.36 / max(0.0001, max(max(lift.r, lift.g), lift.b)));
    vec3 totalRelight = lift + min(flashAdd, vec3(0.82));

    // Obsidian-blue & razor-gold Dark Deco grading: deep Mercer Alley noir darkness when lights die
    float grazing = 1.0 - smoothstep(0.06, 0.52, abs(dot(N, V)));
    float ink = grazing * clamp(uInk * 1.24 * (1.0 + uInkPulse), 0.0, 0.58);
    vec3 coolAmbient = vec3(0.004, 0.009, 0.022) * mix(0.62, 0.70, uOverheadLights);
    vec3 steelRim = vec3(0.013, 0.026, 0.052) * pow(grazing, 2.2) * (uCoat ? 0.35 : 1.0) * mix(0.55, 1.0, uOverheadLights);
    vec3 lit = (albedo * mix(0.14, 0.46, uOverheadLights) + coolAmbient + steelRim + totalRelight) * (1.0 - ink);
    lit += uEmission * (1.0 + uLampEmission * uOverheadLights);
    float fog = smoothstep(2.0, 21.0, distanceToEye) * uFogDensity;
    vec3 col = mix(lit, vec3(0.012, 0.024, 0.052), fog);

    if (uDebugMode == 1) col = albedo;
    if (uDebugMode == 2) col = vec3(clamp(distanceToEye / 20.0, 0.0, 1.0));
    if (uDebugMode == 3) col = N * 0.5 + 0.5;
    if (uDebugMode == 4) col = totalRelight;
    gl_FragColor = vec4(col, texel.a);
  }
`;

export function createCorridorSurfaceMaterial(options = {}) {
  const tuning = { ...MATERIALS[options.surface ?? 'wood'], ...options };
  const {
    planeX, segLength, openWidth, bottom, top, verticalWidth,
    mullionY, mullionWidth, railY, railWidth, chamfer,
  } = WINDOW_BAY;
  const map = tuning.map ?? null;
  if (map && map.colorSpace !== THREE.SRGBColorSpace) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
  }
  return new THREE.ShaderMaterial({
    name: tuning.name ?? `Corridor ${options.surface ?? 'wood'}`,
    side: tuning.side ?? THREE.FrontSide,
    transparent: tuning.transparent ?? false,
    depthWrite: tuning.depthWrite ?? true,
    toneMapped: false,
    uniforms: {
      uMap: { value: map },
      uHasMap: { value: Boolean(map) },
      uMirrorMap: { value: Boolean(tuning.mirrorMap) },
      uMapRegion: { value: tuning.mapRegion ?? new THREE.Vector4(0, 0, 1, 1) },
      uMapRepeat: { value: tuning.mapRepeat ?? new THREE.Vector2(1, 1) },
      uBaseColor: { value: new THREE.Color(tuning.baseColor ?? PALETTE.walnut) },
      uTint: { value: new THREE.Color(tuning.tint ?? '#FFFFFF') },
      uSpecStrength: { value: tuning.specStrength ?? 0.28 },
      uShininess: { value: tuning.shininess ?? 30 },
      uDiffuseStrength: { value: tuning.diffuseStrength ?? 0.78 },
      uInk: { value: tuning.ink ?? 0.24 },
      uInkPulse: { value: tuning.inkPulse ?? 0 },
      uOverheadLights: { value: tuning.overheadLights ?? 1 },
      uTunnelFactor: { value: tuning.tunnelFactor ?? 0 },
      uFogDensity: { value: tuning.fogDensity ?? 0.57 },
      uFogColor: { value: new THREE.Color(tuning.fogColor ?? PALETTE.steelBlue) },
      uDebugMode: { value: tuning.debugMode ?? 0 },
      uPattern: { value: tuning.pattern ?? 0 },
      uAlphaCutoff: { value: tuning.alphaCutoff ?? 0.5 },
      uCoat: { value: options.surface === 'coat' },
      uEmission: { value: new THREE.Color(tuning.emission ?? '#000000').multiplyScalar(tuning.emissionStrength ?? 1) },
      uLampEmission: { value: tuning.lampEmission ?? 0 },
      uExtLightPos: { value: tuning.extLightPos ?? Array.from({ length: 4 }, () => new THREE.Vector3()) },
      uExtLightColor: { value: tuning.extLightColor ?? Array.from({ length: 4 }, () => new THREE.Color('#FFFFFF')) },
      uExtLightIntensity: { value: tuning.extLightIntensity ?? new Float32Array(4) },
      uWindowPlaneX: { value: tuning.windowPlaneX ?? planeX },
      uSegLength: { value: tuning.segLength ?? segLength },
      uWindowStartZ: { value: tuning.windowStartZ ?? 0 },
      uWindowEndZ: { value: tuning.windowEndZ ?? -7 * segLength },
      uOpening: { value: new THREE.Vector4(openWidth / 2, bottom, top, verticalWidth / 2) },
      uBars: { value: new THREE.Vector4(mullionY, mullionWidth / 2, railY, railWidth / 2) },
      uChamfer: { value: chamfer },
      uCompartmentPos: { value: tuning.compartmentPos ?? new THREE.Vector3(-1, 1.05, -16.9) },
      uCompartmentGlow: { value: 0 },
      // Real 3D World-Space Detective Flashlight
      uFlashOn: { value: 0 },
      uFlashPos: { value: tuning.flashPos ?? new THREE.Vector3(0.22, 1.24, 0) },
      uFlashDir: { value: tuning.flashDir ?? new THREE.Vector3(0, 0, -1) },
      uFlashCos: { value: Math.cos(0.30) },
      uFlashReach: { value: 9.5 },
    },
    vertexShader,
    fragmentShader,
  });
}

/**
 * Hidden Oxblood Detective Marking Material (Directly inspired by Chapter I Mercer Alley Clues!)
 * Strictly invisible in darkness; reveals crisp crimson chalk/etched secrets ONLY when
 * actually illuminated by the unoccluded 3D flashlight cone + grazing-angle sheen!
 */
export function createHiddenClueMaterial(map, flashPos, flashDir) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uMap: { value: map },
      uFlashOn: { value: 0 },
      uFlashPos: { value: flashPos },
      uFlashDir: { value: flashDir },
      uFlashCos: { value: Math.cos(0.30) },
      uFlashReach: { value: 9.5 },
      uDiscovered: { value: 0 },
      uOverheadLights: { value: 1 },
    },
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uFlashOn;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform float uFlashCos;
      uniform float uFlashReach;
      uniform float uDiscovered;
      uniform float uOverheadLights;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.04) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 d = uFlashPos - vWorldPos;
        float dist = length(d);
        vec3 L = d / max(dist, 0.0001);
        float ca = dot(-L, normalize(uFlashDir));

        float outerCone = smoothstep(uFlashCos - 0.015, uFlashCos + 0.05, ca);
        float hotCore = smoothstep(mix(uFlashCos, 1.0, 0.45), mix(uFlashCos, 1.0, 0.72), ca);
        float r = dist / max(uFlashReach, 1.0);
        float att = 1.0 / (1.0 + 0.35 * r + 0.80 * r * r);
        float nd = max(dot(N, L), 0.0);
        float grazing = mix(0.65, 1.45, 1.0 - abs(dot(N, V)));

        float beam = (outerCone * 0.55 + hotCore * 0.55) * att * (0.35 + 0.65 * nd) * uFlashOn;
        float reveal = smoothstep(0.05, 0.22, beam * grazing);
        // Subtle ghostly memory after discovery when beam moves away in dark corridor
        float memory = uDiscovered * 0.14 * (1.0 - uOverheadLights * 0.75);
        float alpha = tex.a * clamp(max(reveal * 0.96, memory), 0.0, 0.96);
        if (alpha < 0.01) discard;

        vec3 col = mix(tex.rgb, vec3(0.95, 0.22, 0.26), 0.32) * (0.95 + 0.45 * hotCore);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
