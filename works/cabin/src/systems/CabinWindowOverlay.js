// Photorealistic 3D Raymarched PBR Private-Jet Cabin Window Overlay
// Cinematic Luxury Aviation Experience — 100% procedural WebGL2/GLSL (Zero External Visual Assets)
// Features:
//  - 5-Layer Window Architecture: curved matte cabin bulkhead with flanking fuselage panel seams,
//    sleek thin sculpted outer bezel, deep recessed inner tunnel with rich AO, restrained double-pane
//    Fresnel glass + bleed hole, and 100% solid Lipschitz-safe pull-down shade with slender 3D handle.
//  - Dynamic Per-World Cabin PBR Material & Environmental Lighting (Night Midnight-Navy + Day Champagne/Pearl):
//    aurora (flowing mint/violet aurora spill), manhattan (midnight navy + restrained warm city rim),
//    autumn (champagne ivory + drifting amber sunset), ocean (pearl cream + airy sea-blue/rose bounce).
//  - Subtle non-dizzying 3D flight/pointer parallax.

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform vec2 uWinCenter;
uniform vec2 uWinSize;
uniform float uShade;
uniform float uTime;
uniform vec2 uParallax;
uniform float uEmbedMask;
uniform int uRaySteps;
uniform bool uApproximateAO;

// Dynamic per-world cabin material & environmental lighting uniforms (smoothly interpolated in JS)
uniform vec3 uWallCol;
uniform vec3 uBezelCol;
uniform vec3 uTrimCol;
uniform vec3 uShadeCol;
uniform vec3 uSpillA;      // Primary exterior atmospheric spill color
uniform vec3 uSpillB;      // Secondary exterior atmospheric spill color
uniform vec3 uHaloCol;     // Soft ambient rim halo around window lip
uniform float uDayMode;    // 0.0 = Night (aurora/manhattan), 1.0 = Day (autumn/ocean)
uniform float uFlowMode;   // Animated light flow strength (1.0 aurora, 0.35 sunset, 0.2 ocean, 0.0 city)

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// 2D Gulfstream / luxury jet vertical oval-capsule SDF
float sdWindow2D(vec2 p, vec2 halfExt, float r) {
  vec2 q = abs(p) - (halfExt - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Smooth value noise for organic matte aviation leather/composite finish
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// 3D SDF of curved cabin wall, sleek thin bezel, deep recessed tunnel, double-pane trim & solid shade
vec2 mapScene(vec3 p) {
  vec2 ext = uWinSize;
  float cornerR = ext.x * 0.90;
  float dHole = sdWindow2D(p.xy, ext, cornerR);

  // Layer 1: Realistic cylindrical fuselage wall curvature
  float wallCurve = -0.062 * p.x * p.x - 0.018 * p.y * p.y;

  // Two graceful curved vertical fuselage panel seam grooves flanking the window (like luxury jet interior)
  float seamX = ext.x * 1.44 + 0.065 * p.y * p.y;
  float seamDist = abs(abs(p.x) - seamX);
  float panelSeam = exp(-pow(seamDist / 0.0055, 2.0)) * 0.0065 * smoothstep(0.05, 0.14, dHole);

  // Layer 2: Sleek, slimmer sculpted outer bezel (eliminates chunky plastic mold look)
  float bezelW = ext.x * 0.165;
  float bezelOuter = dHole - bezelW;
  float groove = exp(-pow(bezelOuter / 0.013, 2.0)) * 0.009;
  float ringT = clamp(-bezelOuter / bezelW, 0.0, 1.0);
  float pillow = pow(sin(ringT * 3.1415926), 0.72) * 0.025 * smoothstep(-0.012, 0.032, -bezelOuter);

  // Layer 3: Deeply recessed inner tunnel with genuine perspective depth (z = 0 -> -0.32)
  float tunnelDepth = 0.32;
  float taper = clamp(-p.z / tunnelDepth, 0.0, 1.0);
  float dTunnel2D = sdWindow2D(p.xy, ext + vec2(0.038 * (1.0 - taper * 0.76)), cornerR + 0.032 * (1.0 - taper * 0.76));

  float frontSurface = p.z - (wallCurve + pillow - groove - panelSeam);
  float lipK = 0.036;
  float h = clamp(0.5 + 0.5 * (frontSurface + dTunnel2D) / lipK, 0.0, 1.0);
  float dHousing = mix(-dTunnel2D, frontSurface, h) + lipK * h * (1.0 - h);

  float matId = (bezelOuter < 0.012) ? 2.0 : 1.0;

  // Inner refined brushed metallic double-pane glass trim at z = -0.27..-0.315
  float dTrim2D = sdWindow2D(p.xy, ext * 0.986, cornerR * 0.986);
  float trimWall = max(max(-dTrim2D, dTrim2D - 0.018), abs(p.z + 0.292) - 0.022);

  vec2 res = vec2(dHousing, matId);
  if (trimWall < res.x && p.z < -0.22) {
    res = vec2(trimWall, 3.0);
  }

  // Layer 5: 100% solid continuous Lipschitz-safe pull-down shade at z = -0.245 (NO p.z discontinuity!)
  float shadeBottomY = mix(ext.y * 0.78, -ext.y * 1.06, uShade);
  vec3 sp = p - vec3(0.0, 0.0, -0.245);
  float dy = shadeBottomY - sp.y;
  float dz = abs(sp.z) - 0.015;
  float dShadePanel = length(max(vec2(dy, dz), 0.0)) + min(max(dy, dz), 0.0) - 0.004;
  dShadePanel = max(dShadePanel, dHole - 0.024);

  // Slender sculpted 3D oval pill handle
  float handleY = mix(ext.y * 0.805, -ext.y * 0.68, uShade);
  vec3 hp = p - vec3(0.0, handleY, -0.224);
  vec3 hRad = vec3(ext.x * 0.26, 0.018, 0.017);
  float dHandle = (length(hp / hRad) - 1.0) * 0.017;
  dHandle = max(dHandle, dHole - 0.015);

  float dShadeUnion = smin(dShadePanel, dHandle, 0.0045);
  if (dShadeUnion < res.x) {
    res = vec2(dShadeUnion, (dHandle < dShadePanel + 0.003) ? 5.0 : 4.0);
  }

  return res;
}

vec3 calcNormal(vec3 p) {
  const float e = 0.00085;
  vec2 h = vec2(e, -e);
  return normalize(
    h.xyy * mapScene(p + h.xyy).x +
    h.yyx * mapScene(p + h.yyx).x +
    h.yxy * mapScene(p + h.yxy).x +
    h.xxx * mapScene(p + h.xxx).x
  );
}

// 4-tap physically-grounded ambient occlusion for deep window cavity & crevices
float calcAO(vec3 p, vec3 n) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 4; i++) {
    float h = 0.011 + 0.044 * float(i);
    float d = mapScene(p + n * h).x;
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 2.6 * occ, 0.08, 1.0);
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 uv = (vUv - uWinCenter) * vec2(aspect, 1.0);

  // Subtle non-dizzying 3D optical parallax from gentle pointer / flight sway
  vec3 ro = vec3(uParallax.x, uParallax.y, 1.48);
  vec3 rd = normalize(vec3(uv - uParallax * 0.35, -1.48));

  // The frontmost part of the bezel is below z = 0.04, so fast rays skip the empty space above it.
  float t = uRaySteps < 96 ? (0.04 - ro.z) / rd.z : 0.0;
  float hitMat = 0.0;
  vec3 pos = ro;
  for (int i = 0; i < uRaySteps; i++) {
    pos = ro + rd * t;
    if (pos.z < -0.33) break;
    vec2 h = mapScene(pos);
    if (h.x < 0.00045) {
      hitMat = h.y;
      break;
    }
    t += max(h.x * 0.65, 0.0005);
    if (t > 2.5) break;
  }

  // Multi-scale procedural matte aviation leather / composite texture (zero external textures!)
  float fineGrain = (hash21(gl_FragCoord.xy * 0.92) - 0.5) * 0.015;

  // === LAYER 4: RESTRAINED DOUBLE-PANE OPTICAL GLASS (World shines cleanly through!) ===
  if (hitMat < 0.5) {
    float tg = (-0.318 - ro.z) / rd.z;
    vec2 gp = (ro + rd * tg).xy;
    vec2 ext = uWinSize;
    float cornerR = ext.x * 0.90;
    float dGlass = sdWindow2D(gp, ext, cornerR);

    // Perspective-aligned silky soft contact shadow beneath sliding shade
    float shadeBottomY = mix(ext.y * 0.78, -ext.y * 1.12, uShade);
    float projShadeY = shadeBottomY * (1.798 / 1.735);
    float lipShadow = (1.0 - smoothstep(projShadeY - 0.012, projShadeY + 0.028, gp.y))
                    * exp(-max(0.0, projShadeY - gp.y) * 18.0) * 0.26;
    float edgeVignette = smoothstep(-0.068, 0.004, dGlass) * mix(0.28, 0.16, uDayMode);

    // Restrained Fresnel curved acrylic reflection + subtle double-pane rim glint (never obscures world)
    float fresnel = pow(smoothstep(-0.12, 0.0, dGlass), 2.2) * 0.11;
    float diagSheen = (1.0 - smoothstep(-0.34, 0.24, gp.x * 0.80 - gp.y * 0.48)) * mix(0.032, 0.055, uDayMode);
    float rimGlint = smoothstep(-0.016, -0.001, dGlass) * 0.15;

    // Tiny aircraft double-pane pressurization bleed hole near bottom center
    vec2 holePos = vec2(0.0, -ext.y * 0.845);
    float hd = length(gp - holePos);
    float holeRing = (1.0 - smoothstep(0.0062, 0.0095, hd)) - (1.0 - smoothstep(0.0028, 0.0052, hd));
    float holeCore = 1.0 - smoothstep(0.0018, 0.0048, hd);

    vec3 glintCol = mix(uSpillA, vec3(0.95, 0.97, 1.0), 0.72);
    float bright = diagSheen + fresnel + rimGlint + holeRing * 0.46;
    float dark = edgeVignette + lipShadow + holeCore * 0.36;
    float glassAlpha = clamp(bright + dark, 0.0, 0.58);
    vec3 finalGlass = mix(vec3(0.02, 0.03, 0.05), glintCol, clamp(bright / max(bright + dark, 0.001), 0.0, 1.0));
    fragColor = vec4(finalGlass, glassAlpha);
    return;
  }

  // === OPAQUE 3D SCULPTED CABIN BULKHEAD / BEZEL / TUNNEL / SHADE ===
  float softMottle = (vnoise(pos.xy * 18.0) - 0.5) * 0.022 + (vnoise(pos.xy * 52.0) - 0.5) * 0.012;
  vec3 N = calcNormal(pos);
  vec3 V = -rd;
  float dWin = sdWindow2D(pos.xy, uWinSize, uWinSize.x * 0.90);
  float ao;
  if (uApproximateAO) {
    float cavity = 1.0 - smoothstep(-0.28, 0.01, pos.z);
    float rim = smoothstep(-0.065, 0.015, dWin);
    ao = 1.0 - 0.32 * cavity * rim;
  } else {
    ao = calcAO(pos, N);
  }
  float openFactor = 1.0 - uShade * 0.88;

  // Material base albedo & matte roughness (ZERO plastic gloss!)
  vec3 albedo = uWallCol * (1.0 + softMottle);
  float rough = 0.84;
  if (hitMat > 1.5 && hitMat < 2.5) {
    // Sleek sculpted bezel & recessed tunnel (gradual transition into cavity)
    albedo = mix(uBezelCol, mix(uBezelCol, uTrimCol, 0.42), 1.0 - smoothstep(-0.26, -0.03, pos.z));
    albedo *= (1.0 + softMottle * 0.65);
    rough = 0.64;
  } else if (hitMat > 2.5 && hitMat < 3.5) {
    // Brushed metallic double-pane inner trim
    albedo = uTrimCol;
    rough = 0.36;
  } else if (hitMat > 3.5 && hitMat < 4.5) {
    // Solid matte aviation composite shade panel
    albedo = uShadeCol * (1.0 + softMottle * 0.55);
    rough = 0.76;
  } else if (hitMat > 4.5) {
    // Slender sculpted satin pill handle
    albedo = mix(uShadeCol, uTrimCol, 0.32);
    rough = 0.48;
  }

  // Light 1: Restrained overhead cabin fill so the window itself becomes the dramatic hero light source
  vec3 L1 = normalize(vec3(-0.28, 0.80, 0.72));
  float diff1 = max(dot(N, L1), 0.0);
  float keyStrength = mix(0.22, 0.78, uDayMode);
  vec3 keyTint = mix(vec3(0.66, 0.76, 0.96), vec3(1.0, 0.96, 0.91), uDayMode);

  // Light 2: High-contrast exterior light radiating OUT of the window opening onto recessed bevels & curved shoulder
  vec3 Lwin = normalize(vec3(0.0, -0.06, -0.38) - pos);
  float winDist = length(vec3(0.0, -0.04, -0.35) - pos);
  float diffWin = max(dot(N, Lwin), 0.0) * (1.0 / (0.28 + winDist * winDist * 4.4)) * openFactor;

  // Dynamic animated atmospheric color blend (flowing aurora ribbons, drifting amber sunset, gentle lagoon shimmer)
  float flowWave = 0.5 + 0.5 * sin(pos.x * 4.2 - pos.y * 2.8 + uTime * 0.55);
  float flowWave2 = 0.5 + 0.5 * sin(pos.x * 2.5 + pos.y * 4.6 - uTime * 0.38);
  float directionalBlend = clamp(smoothstep(-0.28, 0.32, pos.x * 0.65 + pos.y * 0.75) + (flowWave - 0.5) * 0.50 * uFlowMode, 0.0, 1.0);
  vec3 dynamicSpillCol = mix(uSpillA, uSpillB, directionalBlend);
  float flowPulse = 1.0 + (flowWave2 - 0.5) * 0.22 * uFlowMode;

  // Spatial masks for photographic chiaroscuro (deep dark flanks vs luminous warm-to-cool window shoulder)
  float nearShoulder = exp(-max(0.0, dWin) * mix(9.2, 6.2, uDayMode));
  float wideBloom = exp(-max(0.0, dWin) * mix(4.2, 3.2, uDayMode));
  float cavityFactor = 1.0 - smoothstep(-0.26, 0.03, pos.z);
  float archOcclusion = 1.0 - 0.72 * smoothstep(0.06, 0.38, pos.y) * (1.0 - smoothstep(-0.25, 0.02, pos.z));
  // Warm-to-cool vertical transition matching reference: warm champagne along lower/side flanks, cool sky/aurora higher up
  float warmZone = 1.0 - smoothstep(-0.22, 0.28, pos.y);
  float sideFlank = smoothstep(0.02, 0.26, abs(pos.x));

  // Deep dramatic cabin vignette (outer flanks drop into moody midnight shadow / soft daylight falloff)
  float vig = clamp(1.0 - dot(uv * vec2(0.95, 0.80), uv * vec2(0.95, 0.80)) * mix(0.76, 0.42, uDayMode), mix(0.14, 0.46, uDayMode), 1.0);
  vec3 ambientTint = mix(vec3(0.18, 0.23, 0.36), vec3(0.42, 0.40, 0.38), uDayMode);
  vec3 ambient = albedo * ambientTint * ao * vig * archOcclusion;

  // Directional cabin key light (adds subtle left-to-right cylindrical fuselage shading)
  vec3 keyLight = albedo * keyTint * diff1 * keyStrength * (0.28 + 0.72 * ao) * vig;

  // High-contrast recessed inner tunnel illumination (silky luminous bevels with rich warm/cool contrast)
  vec3 bevelTint = mix(dynamicSpillCol, uHaloCol, warmZone * mix(0.68, 0.42, uDayMode));
  vec3 tunnelSpill = mix(albedo, vec3(0.94), 0.34) * bevelTint * diffWin * flowPulse * mix(1.42, 0.72, uDayMode) * (0.40 + 0.60 * ao) * archOcclusion;

  // Photographic grazing shoulder bloom: bright warm champagne glow hugging the curved bulkhead, dropping rapidly into deep midnight blue!
  float grainCatch = 1.0 + softMottle * 2.4;
  vec3 shoulderCol = mix(dynamicSpillCol, uHaloCol, clamp(warmZone * 0.78 + 0.14, 0.0, 1.0));
  float shoulderMask = (nearShoulder * 0.82 + wideBloom * 0.22) * (1.0 - cavityFactor * 0.55) * openFactor;
  float shoulderWeight = (0.38 + 0.62 * warmZone) * (0.55 + 0.45 * sideFlank);
  vec3 haloSpill = shoulderCol * shoulderMask * shoulderWeight * grainCatch * mix(0.66, 0.24, uDayMode) * flowPulse * (0.40 + 0.60 * ao);

  // Razor-crisp thin champagne-metallic rim catchlight along the sculpted outer window lip (iconic detail from reference!)
  float lipRidge = exp(-pow((dWin - uWinSize.x * 0.048) / 0.0075, 2.0)) * smoothstep(-0.06, 0.015, pos.z);
  vec3 lipGlint = mix(uHaloCol, vec3(1.0, 0.96, 0.88), 0.38) * lipRidge * (0.35 + 0.65 * warmZone) * openFactor * mix(0.72, 0.36, uDayMode);

  // Grazing Fresnel & Blinn-Phong speculars
  vec3 H1 = normalize(L1 + V);
  float specPow = mix(64.0, 11.0, rough);
  float spec1 = pow(max(dot(N, H1), 0.0), specPow) * (1.0 - rough) * mix(0.18, 0.26, uDayMode) * ao;
  vec3 Hw = normalize(Lwin + V);
  float specW = pow(max(dot(N, Hw), 0.0), specPow * 0.85) * (1.0 - rough) * 0.46 * openFactor;
  float fresnelRim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * (1.0 - rough) * nearShoulder * 0.32 * openFactor;

  vec3 col = ambient + keyLight + tunnelSpill + haloSpill + lipGlint
           + keyTint * spec1
           + mix(uHaloCol, dynamicSpillCol, 0.42) * (specW + fresnelRim);

  // Crisp recessed bezel crease + dual-edge curved fuselage panel seam (dark groove + subtle grazing edge highlight)
  float bezelGroove = exp(-pow((dWin - uWinSize.x * 0.155) / 0.0085, 2.0));
  float seamX = uWinSize.x * 1.44 + 0.065 * pos.y * pos.y;
  float seamDelta = abs(pos.x) - seamX;
  float panelCrease = exp(-pow(seamDelta / 0.0042, 2.0)) * smoothstep(0.05, 0.14, dWin);
  float panelLip = exp(-pow((seamDelta - 0.0065) / 0.0045, 2.0)) * smoothstep(0.05, 0.14, dWin);
  col *= (1.0 - 0.62 * bezelGroove * smoothstep(-0.04, 0.02, pos.z));
  col *= (1.0 - 0.52 * panelCrease * smoothstep(-0.03, 0.02, pos.z));
  col += mix(vec3(0.28, 0.34, 0.48), vec3(0.96, 0.94, 0.90), uDayMode) * panelLip * mix(0.12, 0.10, uDayMode) * vig;

  // High-contrast filmic S-curve preserving velvety dark shadows and luminous warm champagne highlights + fine grain
  col = col / (col + vec3(0.68)) * 1.46;
  col = pow(clamp(col, 0.0, 1.0), vec3(1.04)) + fineGrain * 1.15;

  float outAlpha = 1.0;
  if (uEmbedMask > 0.5) {
    // Cut cleanly right at the outer sculpted bezel rim so ZERO cabin wall remains
    float bezelOuter = uWinSize.x * 0.152;
    outAlpha = 1.0 - smoothstep(bezelOuter - 0.005, bezelOuter + 0.004, dWin);
    if (outAlpha < 0.004) discard;
  }
  fragColor = vec4(col, outAlpha);
}
`;

// Dynamic A + B Per-World Cabin Presets (Night Midnight-Navy + Day Champagne/Pearl)
const CABIN_PRESETS = {
  aurora: {
    wall:  [0.085, 0.112, 0.172],
    bezel: [0.145, 0.178, 0.245],
    trim:  [0.62,  0.68,  0.78],
    shade: [0.118, 0.146, 0.210],
    spillA:[0.26,  0.90,  0.70], // Flowing mint-green aurora
    spillB:[0.58,  0.38,  0.96], // Flowing aurora violet
    halo:  [0.95,  0.76,  0.54], // Subtle warm champagne rim halo like reference
    day:   0.0,
    flow:  1.0
  },
  manhattan: {
    wall:  [0.070, 0.090, 0.142],
    bezel: [0.130, 0.155, 0.215],
    trim:  [0.68,  0.65,  0.60],
    shade: [0.105, 0.128, 0.182],
    spillA:[0.96,  0.72,  0.40], // Restrained warm city gold reflection
    spillB:[0.30,  0.46,  0.74], // Cool midnight sky bounce
    halo:  [0.92,  0.68,  0.40],
    day:   0.0,
    flow:  0.15
  },
  autumn: {
    wall:  [0.74,  0.69,  0.62], // Champagne ivory first-class bulkhead
    bezel: [0.83,  0.78,  0.71],
    trim:  [0.74,  0.69,  0.63],
    shade: [0.71,  0.66,  0.59],
    spillA:[0.98,  0.66,  0.36], // Slow-drifting amber sunset
    spillB:[0.96,  0.84,  0.66],
    halo:  [0.98,  0.74,  0.46],
    day:   1.0,
    flow:  0.42
  },
  ocean: {
    wall:  [0.79,  0.81,  0.84], // Airy pearl-cream modern cabin
    bezel: [0.88,  0.895, 0.915],
    trim:  [0.74,  0.81,  0.88],
    shade: [0.76,  0.78,  0.81],
    spillA:[0.60,  0.84,  0.98], // Soft translucent ocean-blue bounce
    spillB:[0.98,  0.76,  0.84], // Delicate rose-lagoon reflection
    halo:  [0.86,  0.92,  0.98],
    day:   1.0,
    flow:  0.25
  }
};

function clonePreset(p) {
  return {
    wall: [...p.wall], bezel: [...p.bezel], trim: [...p.trim], shade: [...p.shade],
    spillA: [...p.spillA], spillB: [...p.spillB], halo: [...p.halo],
    day: p.day, flow: p.flow
  };
}

export class CabinWindowOverlay {
  constructor(canvas, { embedded, mobileViewport }) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
    this.contextLost = false;
    this.prog = null;
    this.buf = null;
    this.u = null;
    this.shade = 0;
    this.targetPreset = CABIN_PRESETS.aurora;
    this.cur = clonePreset(CABIN_PRESETS.aurora);
    this.parallax = [0, 0];
    this.targetParallax = [0, 0];
    this.embedWindow = embedded;
    this.mobileViewport = mobileViewport;
    this.metrics = { cx: 0.50, cy: 0.50, hw: 0.33, hh: 0.445, aspect: 1.6 };
    if (!this.gl) return;
    this.onContextLost = (e) => { e.preventDefault(); this.contextLost = true; };
    this.onContextRestored = () => { this.contextLost = false; this.initGL(); this.resize(); };
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.initGL();
    this.resize();
  }

  initGL() {
    const gl = this.gl;
    if (!gl || gl.isContextLost()) return;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('CabinWindowOverlay shader error:', gl.getShaderInfoLog(s));
        gl.deleteShader(s);
        return null;
      }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('CabinWindowOverlay link error:', gl.getProgramInfoLog(prog));
      gl.deleteProgram(prog);
      return;
    }
    this.prog = prog;
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.u = {
      res: gl.getUniformLocation(prog, 'uRes'),
      center: gl.getUniformLocation(prog, 'uWinCenter'),
      size: gl.getUniformLocation(prog, 'uWinSize'),
      shade: gl.getUniformLocation(prog, 'uShade'),
      time: gl.getUniformLocation(prog, 'uTime'),
      parallax: gl.getUniformLocation(prog, 'uParallax'),
      wallCol: gl.getUniformLocation(prog, 'uWallCol'),
      bezelCol: gl.getUniformLocation(prog, 'uBezelCol'),
      trimCol: gl.getUniformLocation(prog, 'uTrimCol'),
      shadeCol: gl.getUniformLocation(prog, 'uShadeCol'),
      spillA: gl.getUniformLocation(prog, 'uSpillA'),
      spillB: gl.getUniformLocation(prog, 'uSpillB'),
      haloCol: gl.getUniformLocation(prog, 'uHaloCol'),
      dayMode: gl.getUniformLocation(prog, 'uDayMode'),
      flowMode: gl.getUniformLocation(prog, 'uFlowMode'),
      embedMask: gl.getUniformLocation(prog, 'uEmbedMask'),
      raySteps: gl.getUniformLocation(prog, 'uRaySteps'),
      approximateAO: gl.getUniformLocation(prog, 'uApproximateAO')
    };
  }

  dispose() {
    if (this.onContextLost) this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    if (this.onContextRestored) this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    if (this.gl && !this.gl.isContextLost()) {
      if (this.buf) this.gl.deleteBuffer(this.buf);
      if (this.prog) this.gl.deleteProgram(this.prog);
    }
    this.buf = null;
    this.prog = null;
    this.u = null;
  }

  setWorld(id) {
    this.targetPreset = CABIN_PRESETS[id] ?? CABIN_PRESETS.aurora;
  }

  setShade(p) {
    this.shade = Math.max(0, Math.min(1, p));
  }

  setParallax(nx, ny) {
    this.targetParallax[0] = Math.max(-1, Math.min(1, nx)) * 0.018;
    this.targetParallax[1] = Math.max(-1, Math.min(1, ny)) * 0.014;
  }

  resize() {
    if (!this.gl) return;
    const dprCap = this.mobileViewport.matches ? 1.25 : this.embedWindow ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (this.embedWindow) {
      const hh = 0.415;
      const hw = Math.min(hh * 0.76, aspect * 0.37);
      this.metrics = { cx: 0.50, cy: 0.50, hw, hh, aspect };
      return;
    }
    const mobile = window.innerWidth <= 860;
    const hh = mobile ? 0.36 : 0.445;
    const hw = Math.min(hh * 0.74, aspect * (mobile ? 0.38 : 0.32));
    const cx = 0.50;
    const cy = mobile ? 0.58 : 0.50;
    this.metrics = { cx, cy, hw, hh, aspect };
  }

  getApertureRect() {
    const { cx, cy, hw, hh, aspect } = this.metrics;
    const W = window.innerWidth, H = window.innerHeight;
    const persp = 1.48 / 1.798;
    const halfW = (hw * persp / aspect) * W;
    const halfH = (hh * persp) * H;
    const x = cx * W - halfW;
    const y = (1 - cy) * H - halfH;
    return { x, y, width: halfW * 2, height: halfH * 2, cx: cx * W, cy: (1 - cy) * H };
  }

  render(time = 0, frameScale = 1) {
    if (!this.gl || this.contextLost || !this.prog || !this.u) return;
    const lerpRate = 1 - 0.935 ** frameScale;
    const t = this.targetPreset;
    const c = this.cur;
    for (const key of ['wall', 'bezel', 'trim', 'shade', 'spillA', 'spillB', 'halo']) {
      for (let i = 0; i < 3; i++) c[key][i] += (t[key][i] - c[key][i]) * lerpRate;
    }
    c.day += (t.day - c.day) * lerpRate;
    c.flow += (t.flow - c.flow) * lerpRate;
    const parallaxRate = 1 - 0.92 ** frameScale;
    this.parallax[0] += (this.targetParallax[0] - this.parallax[0]) * parallaxRate;
    this.parallax[1] += (this.targetParallax[1] - this.parallax[1]) * parallaxRate;

    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.res, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.u.center, this.metrics.cx, this.metrics.cy);
    gl.uniform2f(this.u.size, this.metrics.hw, this.metrics.hh);
    gl.uniform1f(this.u.shade, this.shade);
    gl.uniform1f(this.u.time, time);
    gl.uniform2f(this.u.parallax, this.parallax[0], this.parallax[1]);
    gl.uniform3fv(this.u.wallCol, c.wall);
    gl.uniform3fv(this.u.bezelCol, c.bezel);
    gl.uniform3fv(this.u.trimCol, c.trim);
    gl.uniform3fv(this.u.shadeCol, c.shade);
    gl.uniform3fv(this.u.spillA, c.spillA);
    gl.uniform3fv(this.u.spillB, c.spillB);
    gl.uniform3fv(this.u.haloCol, c.halo);
    gl.uniform1f(this.u.dayMode, c.day);
    gl.uniform1f(this.u.flowMode, c.flow);
    gl.uniform1f(this.u.embedMask, this.embedWindow ? 1.0 : 0.0);
    const mobile = this.mobileViewport.matches;
    gl.uniform1i(this.u.raySteps, mobile ? 28 : this.embedWindow ? 48 : 96);
    gl.uniform1i(this.u.approximateAO, mobile ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
