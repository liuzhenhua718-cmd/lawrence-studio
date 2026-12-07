// Procedural WebGL2 PBR Japanese Moon Window, Window Light Coupling System,
// Translucent Mulberry Washi Shoji with Seasonal Dynamic Silhouettes & Rinpa Jurakukabe Wall (V3 Craft)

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
uniform float uWinRadius;
uniform float uShojiOpen;
uniform float uImmersion;
uniform float uTime;
uniform vec2 uParallax;

uniform vec3 uWallBase;
uniform vec3 uWallMid;
uniform vec3 uWallHi;
uniform vec3 uWoodLight;
uniform vec3 uWoodDark;
uniform vec3 uWashiTint;
uniform vec3 uSpillCool;
uniform vec3 uSpillWarm;
uniform float uSpillStrength;
uniform float uWarmBalance;
uniform vec3 uRimGlow;
uniform float uWind;
uniform vec2 uLightDir;
uniform vec4 uWorldWeights; // [kyoto, sakura, autumn, wave]
uniform float uCausticStrength;
uniform vec3 uShojiShadowTint;
uniform sampler2D uWashiTex; // Seamless 512x512 procedural Unryu/Kozo mulberry fiber washi (R=pulp, G=long fibers, B=micro fibers)
uniform sampler2D uWallTex;  // Seamless 512x512 procedural Kyoto Jurakukabe clay plaster (R=trowel height, G=sand grit, B=warasusa straw)

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = rot * p * 2.03 + vec2(7.3, 11.7);
    a *= 0.5;
  }
  return s;
}

// Segment distance helper for procedural botanical silhouettes on translucent washi paper
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Soft 5-lobed maple leaf silhouette for autumn shoji shadow projection
float mapleLeafSilhouette(vec2 p, vec2 c, float size, float rot, float blur) {
  vec2 d = p - c;
  float cs = cos(rot), sn = sin(rot);
  d = mat2(cs, -sn, sn, cs) * d;
  float r = length(d) / max(size, 0.001);
  float a = atan(d.y, d.x);
  // 5-to-7 lobed organic Japanese Momiji polar shape
  float lobes = 0.62 + 0.34 * pow(max(cos(a * 2.5 + 0.2), 0.0), 1.4) + 0.16 * sin(a * 5.0);
  return smoothstep(lobes + blur, lobes - blur * 0.4, r);
}

// Soft animated ocean caustic light field (for wave washi & water-reflection frame bounce)
float waterCaustics(vec2 p, float t) {
  vec2 q = p * 4.2;
  float w1 = sin(q.x * 1.4 + t * 0.95 + fbm(q * 0.75 + vec2(t * 0.22, -t * 0.16)) * 4.4);
  float w2 = sin(q.y * 1.8 - t * 0.78 + fbm(q * 0.85 - vec2(t * 0.18, t * 0.25)) * 3.8);
  float ridge = 1.0 - abs(w1 * 0.55 + w2 * 0.45);
  return pow(clamp(ridge, 0.0, 1.0), 3.2);
}

// Seasonal dynamic silhouettes projected onto the translucent washi shoji panels (world-anchored!)
// Returns vec2(darkShadowMask, causticGlowMask)
vec2 sampleSeasonalShojiShadows(vec2 wp, float t, float sideSign) {
  // Mirror-varied coordinates so left & right shoji wings feel organic, never mechanical clones
  vec2 sp = vec2(wp.x * sideSign, wp.y);
  float swaySlow = sin(t * 0.68 + sideSign * 1.4) * 0.018 * (0.5 + uWind * 0.7);
  float swayMid  = sin(t * 1.15 + wp.y * 2.5 + sideSign) * 0.012 * (0.5 + uWind * 0.8);
  vec2 p1 = sp + vec2(swaySlow * (0.6 + sp.y * 0.5), swaySlow * 0.35);
  vec2 p2 = sp + vec2(swayMid * 1.3, -swayMid * 0.45);

  float shadow = 0.0;
  float caustic = 0.0;

  // 1) KYOTO (Winter): Sharp near pine/plum branch + soft distant bare twigs
  if (uWorldWeights.x > 0.005) {
    float kS = 0.0;
    // Near crisp dark winter branch sweeping down-inward from upper outer corner
    float b1 = sdSegment(p1, vec2(1.06, 0.48), vec2(0.84, 0.24));
    float b2 = sdSegment(p1, vec2(0.88, 0.28), vec2(0.76, 0.06));
    float b3 = sdSegment(p1, vec2(0.95, 0.36), vec2(0.82, 0.42));
    float b4 = sdSegment(p2, vec2(1.04, -0.18), vec2(0.82, -0.34));
    kS = max(kS, smoothstep(0.025, 0.006, b1) * 0.78);
    kS = max(kS, smoothstep(0.020, 0.004, b2) * 0.66);
    kS = max(kS, smoothstep(0.018, 0.004, b3) * 0.56);
    // Out-of-focus deeper pine bough lower down (larger blur, lower alpha)
    kS = max(kS, smoothstep(0.058, 0.008, b4) * 0.42);
    // Pine needle clusters along upper branch
    float n1 = length((p1 - vec2(0.84, 0.24)) * vec2(1.0, 1.35));
    float n2 = length((p1 - vec2(0.92, 0.38)) * vec2(1.1, 1.25));
    kS = max(kS, smoothstep(0.105, 0.025, n1) * (0.42 + 0.22 * fbm(p1 * 32.0)));
    kS = max(kS, smoothstep(0.095, 0.022, n2) * (0.36 + 0.18 * fbm(p1 * 28.0 + 3.0)));
    shadow += kS * uWorldWeights.x;
  }

  // 2) SAKURA (Spring): Graceful swaying cherry twigs + layered soft blossom cluster shadows
  if (uWorldWeights.y > 0.005) {
    float sS = 0.0;
    float t1 = sdSegment(p1, vec2(1.05, 0.56), vec2(0.80, 0.16));
    float t2 = sdSegment(p1, vec2(0.92, 0.34), vec2(0.76, 0.28));
    float t3 = sdSegment(p2, vec2(1.04, -0.06), vec2(0.80, -0.30));
    sS = max(sS, smoothstep(0.022, 0.005, t1) * 0.46);
    sS = max(sS, smoothstep(0.016, 0.004, t2) * 0.36);
    sS = max(sS, smoothstep(0.044, 0.008, t3) * 0.26);

    // Delicate swaying sakura blossom cloud clusters with depth blur
    vec2 c1 = vec2(0.84, 0.20 + sin(t * 0.9) * 0.012);
    vec2 c2 = vec2(0.91, 0.38 - cos(t * 0.8) * 0.010);
    vec2 c3 = vec2(0.82, -0.22 + sin(t * 1.1 + 1.2) * 0.014);
    vec2 c4 = vec2(0.94, -0.08 + cos(t * 0.7) * 0.010);
    float fl = fbm(p1 * 18.0 + vec2(t * 0.12, 0.0));
    sS = max(sS, smoothstep(0.115, 0.028, length(p1 - c1)) * (0.34 + 0.18 * fl));
    sS = max(sS, smoothstep(0.105, 0.032, length(p1 - c2)) * (0.28 + 0.16 * fl));
    sS = max(sS, smoothstep(0.125, 0.035, length(p2 - c3)) * (0.24 + 0.12 * fl));
    sS = max(sS, smoothstep(0.095, 0.025, length(p2 - c4)) * (0.22 + 0.12 * fl));
    shadow += sS * uWorldWeights.y;
  }

  // 3) AUTUMN (Momiji): Crisp foreground & soft distant crimson-tinted maple silhouettes
  if (uWorldWeights.z > 0.005) {
    float aS = 0.0;
    float mTwig1 = sdSegment(p1, vec2(1.06, 0.44), vec2(0.82, 0.14));
    float mTwig2 = sdSegment(p2, vec2(1.05, -0.10), vec2(0.80, -0.34));
    aS = max(aS, smoothstep(0.022, 0.004, mTwig1) * 0.62);
    aS = max(aS, smoothstep(0.040, 0.008, mTwig2) * 0.40);

    // Sharp near maple leaves + dreamy blurred background maple leaves
    aS = max(aS, mapleLeafSilhouette(p1, vec2(0.84, 0.22), 0.084, 0.45 + swayMid * 2.5, 0.11) * 0.78);
    aS = max(aS, mapleLeafSilhouette(p1, vec2(0.92, 0.36), 0.078, -0.55 + swaySlow * 2.0, 0.13) * 0.72);
    aS = max(aS, mapleLeafSilhouette(p1, vec2(0.82, 0.06), 0.070, 0.85 - swayMid * 2.2, 0.15) * 0.62);
    aS = max(aS, mapleLeafSilhouette(p2, vec2(0.89, -0.18), 0.096, -0.35 + swaySlow * 1.8, 0.32) * 0.48);
    aS = max(aS, mapleLeafSilhouette(p2, vec2(0.82, -0.34), 0.086, 0.65 - swaySlow * 1.6, 0.34) * 0.44);
    shadow += aS * uWorldWeights.z;
  }

  // 4) WAVE (Ocean): Flowing luminous indigo caustic bands & soft wave mist
  if (uWorldWeights.w > 0.005) {
    float cField = waterCaustics(sp * vec2(1.25, 1.55) + vec2(0.0, -t * 0.08), t * 1.15);
    float bandFade = smoothstep(0.75, -0.35, sp.y) * 0.72 + 0.28;
    caustic += cField * bandFade * uWorldWeights.w;
    // Soft undulating wave shadow trough
    float trough = smoothstep(0.35, 0.85, fbm(sp * vec2(5.5, 9.0) + vec2(-t * 0.28, t * 0.14)));
    shadow += trough * 0.22 * uWorldWeights.w;
  }

  return vec2(clamp(shadow, 0.0, 0.85), clamp(caustic, 0.0, 1.0));
}

// Satin-matte natural hinoki/cedar wood grain (straight architectural grain + crisp micro pores)
vec3 hinokiWood(vec2 uv, float shade, vec3 lightCol, vec3 darkCol, vec3 envBounce) {
  float warp = fbm(uv * vec2(0.85, 2.6)) * 0.36;
  float grain = sin(uv.x * 7.8 + warp * 4.4 + uv.y * 0.7) * 0.5 + 0.5;
  float fineRing = sin(uv.x * 23.0 + warp * 8.2) * 0.5 + 0.5;
  float fiber = vnoise(vec2(uv.x * 64.0 + warp * 2.4, uv.y * 7.5));
  float micro = vnoise(vec2(uv.x * 210.0, uv.y * 16.0));
  float tone = smoothstep(0.14, 0.88, grain) * 0.42 + fineRing * 0.14 + fiber * 0.28 + micro * 0.16;
  vec3 col = mix(darkCol, lightCol, 0.26 + 0.74 * tone);
  col *= shade;
  col += envBounce;
  return col;
}

// Unified architectural diagonal sunlight / komorebi (木漏れ日) field shared across wall, frame, kumiko & washi.
// Returns vec4(sunColor.rgb, sunIntensity 0..1) so light & dappled foliage shadows flow continuously across surfaces.
vec4 sampleSunbeamGobo(vec2 p, float R, float t) {
  vec2 np = p / max(R, 0.001);
  // Slanting ~38 deg sunlight rays sweeping from upper-right across the round window & left washitsu wall
  vec2 rayAxis = normalize(vec2(0.62, 0.78));   // perpendicular to light beams (bands run along (-0.78, 0.62))
  vec2 alongRay = normalize(vec2(-0.78, 0.62)); // direction along the diagonal shaft
  float dBand = dot(np, rayAxis);
  float dAlong = dot(np, alongRay);

  // Three organic architectural sun shafts with crisp-yet-soft courtyard eave & canopy penumbra
  float shaftMain  = exp(-pow((dBand + 0.08) / 0.36, 2.0));
  float shaftUpper = exp(-pow((dBand - 0.54) / 0.25, 2.0)) * 0.84;
  float shaftLower = exp(-pow((dBand + 0.72) / 0.29, 2.0)) * 0.72;
  float rawShafts  = clamp(shaftMain + shaftUpper + shaftLower, 0.0, 1.0);

  // Natural falloff: sunlit pool enters brightly from upper-right/center & washes warmly across left wall, frame & shoji
  float zoneEnv = smoothstep(2.25, -0.45, np.x) * smoothstep(-1.55, 0.55, np.y + 0.45);
  zoneEnv = 0.34 + 0.66 * zoneEnv;

  // Dappled komorebi foliage shadow gobo (gentle breeze drift + photographic sunlit leaf openings)
  float breeze = sin(t * 0.52) * 0.032 * (0.45 + uWind * 0.65);
  vec2 gUv = vec2(dBand * 2.9, dAlong * 1.45) + vec2(breeze, -breeze * 0.55);
  float canopyMacro = fbm(gUv * 1.45 + vec2(2.4, 5.1));
  float canopyLeaf  = fbm(gUv * 4.10 + vec2(-1.7, 3.2) + vec2(sin(t * 0.85 + dBand * 3.0) * 0.04, 0.0));
  float komorebi = smoothstep(0.36, 0.60, canopyMacro * 0.56 + canopyLeaf * 0.44);
  // Crisp courtyard branch & leaf-cluster shadow cutting organically across the sunlit plaster
  float branchBar1 = 1.0 - 0.56 * exp(-pow((dBand + 0.24 + sin(dAlong * 2.3 + breeze * 4.0) * 0.055) / 0.052, 2.0));
  float branchBar2 = 1.0 - 0.38 * exp(-pow((dBand - 0.38 + cos(dAlong * 3.1 - breeze * 3.0) * 0.045) / 0.042, 2.0));
  float dapple = (0.22 + 0.78 * komorebi) * branchBar1 * branchBar2;

  // Wave adds gentle coastal water-caustic shimmer dancing inside the sunlit wall & window shafts
  float waveSparkle = 0.0;
  if (uWorldWeights.w > 0.01) {
    waveSparkle = waterCaustics(np * 0.95 + vec2(0.0, -t * 0.06), t * 0.95) * 0.42 * uWorldWeights.w;
  }

  // Crisp eave-cut core beam inside the broad soft shaft (clean architectural light edge)
  float crispCore = smoothstep(0.21, 0.13, abs(dBand + 0.08)) * 0.34 + smoothstep(0.13, 0.08, abs(dBand - 0.54)) * 0.22;
  float sunInt = clamp((rawShafts + crispCore) * zoneEnv * dapple + rawShafts * waveSparkle * 0.58, 0.0, 1.0);

  // Per-world authentic sunlight / moonlight color & strength (winter sun, spring sun, autumn moonbeam, coastal morning sun)
  vec3 sunCol = vec3(1.00, 0.86, 0.63) * uWorldWeights.x * 0.96
              + vec3(1.00, 0.91, 0.76) * uWorldWeights.y * 1.12
              + vec3(0.74, 0.85, 1.00) * uWorldWeights.z * 0.66
              + vec3(0.98, 0.91, 0.77) * uWorldWeights.w * 0.98;

  return vec4(sunCol, sunInt);
}

// Translucent handmade Unryu/Kozo mulberry washi paper with swirling long fibers, real light scatter & seasonal shadows
void sampleWashi(vec2 panelUv, vec2 worldUv, vec4 sunSample, float innerProx, float sideSign, out vec3 col, out float alpha) {
  // Dual-scale rotated sampling of seamless procedural 512x512 Unryu Kozo fiber texture (zero visible tiling)
  vec2 uvA = panelUv * 1.65 + vec2(sideSign * 0.17, 0.08);
  mat2 rotW = mat2(0.766, 0.643, -0.643, 0.766);
  vec2 uvB = (rotW * panelUv) * 2.45 + vec2(0.41, 0.29);
  vec3 wA = texture(uWashiTex, uvA).rgb;
  vec3 wB = texture(uWashiTex, uvB).rgb;

  float pulpCloud = wA.r * 0.65 + wB.r * 0.35;
  float kozoLong  = clamp(wA.g * 0.88 + wB.g * 0.48, 0.0, 1.0);
  float microFib  = clamp(wA.b * 0.72 + wB.b * 0.52, 0.0, 1.0);
  float fineTooth = vnoise(panelUv * 240.0);

  // Directional light scattering across the backlit washi sheet (luminous ivory-white like real kozo paper!)
  vec2 lDir = normalize(uLightDir + vec2(0.0001));
  float dirTrans = clamp(dot(normalize(worldUv + vec2(0.0001)), lDir) * 0.5 + 0.5, 0.0, 1.0);
  float scatter = (0.64 + 0.36 * innerProx) * (0.76 + 0.36 * dirTrans);

  // Clean luminous natural kozo ivory-white base, gently modulated by exterior seasonal sky/light color
  vec3 rawKozo = vec3(0.985, 0.978, 0.958);
  vec3 litPaper = mix(rawKozo, rawKozo * mix(vec3(1.0), uWashiTint, 0.72), 0.38 + 0.24 * innerProx);

  // Subtle pulp floccule translucency variation + bright silky swirling mulberry kozo threads
  float pulpMod = 0.88 + 0.14 * scatter + (pulpCloud - 0.52) * 0.14 + (fineTooth - 0.5) * 0.022;
  col = litPaper * pulpMod;

  // Direct slanting sunlight patch passing through the translucent washi (luminous backlit glow!)
  float sunAmt = sunSample.a;
  vec3 sunTint = sunSample.rgb;
  col *= (0.94 + 0.16 * sunAmt);
  col += sunTint * sunAmt * (0.21 + 0.14 * pulpCloud);

  // Long Unryu mulberry fibers scatter bright silvery-ivory highlights (and glow golden inside sunbeams!)
  vec3 fiberHi = mix(vec3(0.995, 0.988, 0.972), mix(uWashiTint, sunTint * 1.15, sunAmt * 0.65), 0.28);
  vec3 fiberDepth = col * 0.915;
  col = mix(col, fiberDepth, microFib * 0.24);
  col = mix(col, fiberHi, kozoLong * (0.42 + 0.22 * sunAmt));
  col += fiberHi * pow(kozoLong, 2.0) * (0.085 + 0.11 * sunAmt) * (0.6 + 0.4 * dirTrans);

  // Warm lower lantern bounce inside Kyoto winter washi
  float kyotoWarm = uWorldWeights.x * smoothstep(0.25, -0.75, worldUv.y) * (0.35 + 0.65 * uWarmBalance);
  col += uSpillWarm * kyotoWarm * 0.13;

  // Subsurface exterior rim glow near inner meeting stile
  col += uRimGlow * innerProx * uSpillStrength * (0.12 + 0.11 * dirTrans);

  // Dynamic seasonal exterior shadows & ocean caustics projected onto the translucent kozo washi
  vec2 sh = sampleSeasonalShojiShadows(worldUv, uTime, sideSign);
  float shadAmt = sh.x;
  float causAmt = sh.y;
  col = mix(col, col * mix(vec3(0.46), uShojiShadowTint * 1.38, 0.68), shadAmt * 0.74);
  col += mix(uSpillCool, uRimGlow, 0.55) * causAmt * 0.24;

  // Tactile opaque-translucent handmade mulberry paper feel (never clear plastic!)
  alpha = clamp(0.88 + pulpCloud * 0.05 + kozoLong * 0.06 + shadAmt * 0.04, 0.86, 0.96);
}

// Authentic Kyoto Sukiya-zukuri Jurakukabe clay plaster wall (手塗り聚楽壁 + すさ藁 + 砂粒)
// with real Shinkabe-zukuri timber posts & beams (真壁造り: 柱・長押・釘隠), architectural depth & raking sunlight
vec3 sampleSandWall(vec2 p, float r, float R, float slide, vec4 sunSample) {
  vec2 wUvA = p * 1.15 + vec2(0.31, 0.17);
  mat2 rotP = mat2(0.848, 0.530, -0.530, 0.848);
  vec2 wUvB = (rotP * p) * 2.10 + vec2(0.62, 0.44);
  vec3 texA = texture(uWallTex, wUvA).rgb;
  vec3 texB = texture(uWallTex, wUvB).rgb;

  float trowelH = texA.r * 0.68 + texB.r * 0.32;
  float gritH   = texA.g * 0.58 + texB.g * 0.42;
  float susa    = clamp(texA.b * 0.85 + texB.b * 0.45, 0.0, 1.0);

  // Real tangent-space normal from hand-troweled clay ridges & river-sand quartz grit (catches raking sunlight!)
  float eps = 0.0022;
  vec2 tXp = texture(uWallTex, wUvA + vec2(eps, 0.0)).rg;
  vec2 tYp = texture(uWallTex, wUvA + vec2(0.0, eps)).rg;
  float h0 = texA.r * 0.58 + texA.g * 0.42;
  float hx = tXp.r * 0.58 + tXp.g * 0.42;
  float hy = tYp.r * 0.58 + tYp.g * 0.42;
  vec3 n = normalize(vec3((h0 - hx) * 3.4, (h0 - hy) * 3.4, 1.0));

  float broad = fbm(p * 3.4 + vec2(1.2, -0.7));
  float sandMicro = hash21(floor(p * 860.0));
  float mica = smoothstep(0.952, 0.998, sandMicro);

  // Raking sunlight direction aligns with diagonal sun shafts so plaster trowel marks come alive in relief!
  vec2 lDir2 = normalize(uLightDir + vec2(0.0001));
  vec3 sunKey3 = normalize(vec3(0.76, 0.56, 0.34));
  vec3 key3 = normalize(vec3(lDir2 * 0.58, 0.81));
  float ndl = max(dot(n, key3), 0.0);
  float rakeNdl = max(dot(n, sunKey3), 0.0);

  vec3 col = mix(uWallBase, uWallMid, smoothstep(0.16, 0.84, broad * 0.52 + trowelH * 0.48));
  col = mix(col, uWallHi, smoothstep(0.48, 0.95, ndl) * 0.16 + (gritH - 0.5) * 0.14);
  col *= 0.86 + 0.18 * ndl;
  // Subtle golden chopped rice-straw flecks (すさ / warasusa) + river-sand mineral mica catching raking light
  vec3 strawCol = mix(uWallHi * 1.24, vec3(0.78, 0.65, 0.42), 0.55);
  col = mix(col, strawCol, susa * (0.20 + 0.24 * sunSample.a));
  col += vec3(0.18, 0.14, 0.09) * mica * (0.07 + 0.16 * sunSample.a);

  // Subtle architectural room aging patina: slight plaster settling/occlusion near top ceiling eave & bottom tatami edge
  float topCeilingAO = 1.0 - 0.24 * smoothstep(0.84, 1.0, vUv.y);
  float botFloorAO   = 1.0 - 0.20 * smoothstep(0.14, 0.0, vUv.y);
  col *= topCeilingAO * botFloorAO;

  // === Ultra-Low-Contrast Rinpa Flowing-Water Dark Motif (琳派流水暗纹) in lower-right margin ===
  vec2 rp = (p - vec2(R * 1.02, -R * 0.58)) / max(R, 0.001);
  float rinpaZone = smoothstep(0.92, 0.18, length(rp * vec2(0.82, 1.15)))
                  * smoothstep(R * 1.12, R * 1.26, r);
  if (rinpaZone > 0.002) {
    float flowWarp = sin(rp.x * 3.8 + 0.6) * 0.20 + sin(rp.x * 7.2 - 1.1) * 0.055;
    float yRel = rp.y - flowWarp;
    float rib1 = exp(-pow(abs(yRel - 0.11) / 0.011, 2.0));
    float rib2 = exp(-pow(abs(yRel - 0.02) / 0.014, 2.0));
    float rib3 = exp(-pow(abs(yRel + 0.07) / 0.010, 2.0));
    float rib4 = exp(-pow(abs(yRel + 0.16) / 0.009, 2.0));
    float ribbons = clamp(rib1 * 0.85 + rib2 + rib3 * 0.80 + rib4 * 0.65, 0.0, 1.0);
    float goldDust = smoothstep(0.962, 0.996, hash21(floor(p * 420.0))) * smoothstep(0.45, 0.0, abs(yRel));
    vec3 rinpaGold = mix(uWallHi * 1.20, vec3(0.78, 0.65, 0.40), 0.45);
    col = mix(col, rinpaGold, (ribbons * 0.105 + goldDust * 0.16) * rinpaZone);
  }

  // === Real Shinkabe-zukuri Architectural Timber Structure (真壁造り: 厚重長押 & 柱 & 釘隠) ===
  float px = 1.0 / max(uRes.y, 1.0);
  float nageshiY = R * 0.785;
  float nageshiHalf = R * 0.021;
  float dNag = abs(p.y - nageshiY);
  float inNag = smoothstep(nageshiHalf + px, nageshiHalf - px, dNag);
  // Real directional timber overhang shadow cast onto recessed clay wall below the nageshi beam!
  float nagCastBelow = (p.y < nageshiY - nageshiHalf)
    ? exp(-(nageshiY - nageshiHalf - p.y) / (R * 0.036)) * 0.42
    : exp(-max(dNag - nageshiHalf, 0.0) / (R * 0.014)) * 0.16;

  float postX = R * 1.24;
  float postHalf = R * 0.021;
  float dPost = abs(abs(p.x) - postX);
  float inPost = smoothstep(postHalf + px, postHalf - px, dPost);
  // Angled shadow thrown to the left-side of each structural pillar by upper-right sunlight!
  float postLeftDist = (p.x < 0.0) ? ((p.x < -postX - postHalf) ? (-postX - postHalf - p.x) : 1.0)
                                   : ((p.x <  postX - postHalf) ? ( postX - postHalf - p.x) : 1.0);
  float postTightAO = exp(-max(dPost - postHalf, 0.0) / (R * 0.014)) * 0.24;
  float postCastShad = exp(-postLeftDist / (R * 0.038)) * (0.20 + 0.18 * sunSample.a);
  float postShadow = max(postTightAO, postCastShad);

  float lowerY = -R * 0.785;
  float lowerHalf = R * 0.0165;
  float dLow = abs(p.y - lowerY);
  float inLow = smoothstep(lowerHalf + px, lowerHalf - px, dLow);
  float lowShadow = (p.y < lowerY - lowerHalf)
    ? exp(-(lowerY - lowerHalf - p.y) / (R * 0.028)) * 0.34
    : exp(-max(dLow - lowerHalf, 0.0) / (R * 0.012)) * 0.16;

  // === 筬欄間 Osa-Ranma: fine vertical cedar transom slats above the nageshi, open to a dim engawa corridor ===
  float ranmaBase = nageshiY + nageshiHalf;
  float ranmaMask = smoothstep(ranmaBase - px, ranmaBase + px, p.y)
                  * smoothstep(postX - postHalf + px, postX - postHalf - px, abs(p.x));
  float ranmaGap = 0.0;
  if (ranmaMask > 0.001) {
    float pitch = R * 0.024;
    float cellU = fract(p.x / pitch);
    float cellId = floor(p.x / pitch);
    float slat = smoothstep(0.30, 0.34, cellU) * smoothstep(0.70, 0.66, cellU);
    float bu = clamp((cellU - 0.32) / 0.36, 0.0, 1.0);
    // Mid kumiko rail & top kamoi strip binding the slats
    float railY = ranmaBase + R * 0.105;
    float inRailR = smoothstep(R * 0.0055 + px, R * 0.0055 - px, abs(p.y - railY));
    float railProf = clamp((p.y - railY) / (R * 0.0055), -1.0, 1.0);

    // Dim engawa corridor seen through the slats, faintly lit by the season beyond
    float corridorGrad = smoothstep(ranmaBase, ranmaBase + R * 0.22, p.y);
    vec3 corridor = uWallBase * (0.26 + 0.10 * corridorGrad)
                  + mix(uSpillCool, uSpillWarm, uWarmBalance * 0.5) * uSpillStrength * 0.07 * (1.0 - corridorGrad);

    float slatShade = 0.66 + 0.24 * smoothstep(0.55, 0.95, bu) - 0.30 * smoothstep(0.38, 0.0, bu);
    vec3 slatCol = hinokiWood(vec2(bu * 1.4 + cellId * 0.37, p.y / R * 1.3 + cellId * 1.7), slatShade,
                              uWoodLight * 0.56, uWoodDark * 0.42, vec3(0.0));
    float railShade = 0.74 + 0.22 * smoothstep(0.3, 0.9, railProf) - 0.30 * smoothstep(-0.3, -0.9, railProf);
    vec3 railCol = hinokiWood(vec2(railProf * 2.0, p.x / R * 1.6), railShade, uWoodLight * 0.58, uWoodDark * 0.44, vec3(0.0));

    // Slat contact shadow on the corridor void + warm seating AO where slats enter the nageshi rail
    float slatAO = exp(-min(abs(cellU - 0.30), abs(cellU - 0.70)) / 0.08) * 0.38;
    float baseSeatAO = 1.0 - 0.32 * exp(-(p.y - ranmaBase) / (R * 0.022));
    vec3 ranmaCol = mix(corridor * (1.0 - slatAO), slatCol * baseSeatAO, slat);
    ranmaCol = mix(ranmaCol, railCol, inRailR);
    ranmaGap = (1.0 - slat) * (1.0 - inRailR) * ranmaMask;
    col = mix(col, ranmaCol, ranmaMask);
  }

  // === 腰板 Koshi-ita: vertical aged cedar wainscot boards with recessed 目地 joints ===
  float koshiTop = lowerY - lowerHalf;
  float koshiMask = smoothstep(koshiTop + px, koshiTop - px, p.y);
  if (koshiMask > 0.001) {
    float bw = R * 0.115;
    float bxF = p.x / bw;
    float bId = floor(bxF);
    float bu = fract(bxF);
    float hb = hash21(vec2(bId, 7.31));
    float jointW = 0.055;
    float joint = 1.0 - smoothstep(0.0, jointW, bu) * smoothstep(1.0, 1.0 - jointW * 0.6, bu);
    float edgeLit = exp(-pow((bu - jointW * 1.3) / 0.05, 2.0)) * 0.16; // board edge catching light beside the joint
    float shade = 0.80 + (hb - 0.5) * 0.15 + edgeLit;
    vec3 koshiCol = hinokiWood(vec2(bu * 3.6 + hb * 11.0, p.y / R * 1.25 + hb * 7.0), shade,
                               uWoodLight * 0.44, uWoodDark * 0.31, vec3(0.0));
    koshiCol *= 1.0 - joint * 0.62;
    // Floor-level occlusion at the very bottom of the wainscot
    koshiCol *= 0.82 + 0.18 * smoothstep(-R * 1.25, koshiTop, p.y);
    col = mix(col, koshiCol, koshiMask);
  }

  // Apply timber shadows to plaster BEFORE painting the proud protruding wooden beams on top!
  col *= (1.0 - nagCastBelow) * (1.0 - postShadow) * (1.0 - lowShadow);

  // Soft interior directional window light spill onto surrounding plaster
  vec2 rad = (r > 0.0001) ? (p / r) : vec2(0.0, 1.0);
  float dirSpill = 0.55 + 0.45 * clamp(dot(rad, -lDir2) * 0.65 + 0.45, 0.0, 1.0);
  float openGain = 0.62 + 0.38 * slide;
  float halo = exp(-max(r - R * 1.052, 0.0) * 4.8) * dirSpill * openGain;
  vec3 spillCol = mix(uSpillCool, uSpillWarm, uWarmBalance * 0.45);
  col += spillCol * halo * uSpillStrength * 0.26;

  // Autumn local crimson maple shadow tint subtly touching wall immediately flanking the round window
  if (uWorldWeights.z > 0.01) {
    float mapleWallProx = exp(-max(r - R * 1.050, 0.0) * 7.2) * smoothstep(0.1, 0.85, abs(p.x) / R);
    float mapleGobo = smoothstep(0.38, 0.78, fbm(p * 9.0 + vec2(sin(uTime * 0.45) * 0.08, 0.0)));
    col = mix(col, col * vec3(1.14, 0.82, 0.80), mapleWallProx * mapleGobo * 0.24 * uWorldWeights.z * openGain);
  }

  // === Raking Diagonal Sunlight & Komorebi Shadows on Kyoto Clay Wall ===
  float sunAmt = sunSample.a;
  vec3 sunTint = sunSample.rgb;
  // Airy backlit sunlight glow across the Kyoto clay wall (clean luminous highlights, soft shadow depth)
  float rakeRelief = 0.62 + 0.74 * rakeNdl + mica * 0.48;
  col *= (0.87 + 0.16 * sunAmt);
  // Corridor voids behind the ranma slats receive almost no direct sun
  col += sunTint * sunAmt * (0.245 * rakeRelief + 0.062 * trowelH) * (0.88 + 0.12 * openGain) * (1.0 - 0.8 * ranmaGap);

  // === Rinpa 金砂子 (Kin-Sunago fine antique gold-dust mist) along upper plaster & window outer aura ===
  float sunagoBand = (smoothstep(R * 0.36, R * 0.74, p.y) * smoothstep(R * 0.80, R * 0.76, p.y)
                   + exp(-max(r - R * 1.08, 0.0) * 6.5) * 0.65)
                   * (1.0 - koshiMask) * (1.0 - ranmaMask);
  if (sunagoBand > 0.01) {
    float dustA = smoothstep(0.968, 0.996, hash21(floor(p * 520.0)));
    float dustB = smoothstep(0.978, 0.998, hash21(floor(p * 260.0 + 17.3)));
    vec3 sunagoGold = vec3(0.78, 0.64, 0.36) * (0.50 + 0.50 * rakeNdl) + sunTint * sunAmt * 0.16;
    col = mix(col, sunagoGold, clamp(dustA * 0.22 + dustB * 0.32, 0.0, 0.42) * sunagoBand * (0.45 + 0.55 * sunAmt));
  }

  // === Rinpa 切箔 Kirihaku: sparse hand-cut gold-leaf flecks on the outer right wall bays ===
  float kiriZone = smoothstep(postX + postHalf * 2.0, postX + postHalf * 4.0, p.x)
                 * max(smoothstep(R * 0.30, R * 0.55, p.y), smoothstep(-R * 0.30, -R * 0.55, p.y))
                 * (1.0 - koshiMask);
  if (kiriZone > 0.001) {
    float cell = R * 0.040;
    vec2 cId = floor(p / cell);
    vec2 cUv = fract(p / cell) - 0.5;
    float hk = hash21(cId + 3.7);
    if (hk > 0.955) {
      float ang = hash21(cId + 9.1) * 6.2832;
      vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (cUv - (vec2(hash21(cId + 1.3), hash21(cId + 5.9)) - 0.5) * 0.4);
      float sz = 0.10 + 0.14 * hash21(cId + 2.2);
      float leaf = smoothstep(sz + 0.03, sz, max(abs(q.x), abs(q.y) * 1.35));
      vec3 gold = vec3(0.74, 0.60, 0.34) * (0.55 + 0.45 * rakeNdl) + sunTint * sunAmt * 0.20;
      col = mix(col, gold, leaf * kiriZone * (0.30 + 0.35 * sunAmt));
    }
  }

  // Paint proud structural aged-cedar timbers (柱 first, then overlapping 長押 & 腰見切り + 釘隠 nail-covers)
  float outsideFrame = smoothstep(R * 1.046, R * 1.056, r);
  if (outsideFrame > 0.001) {
    vec3 timberLight = uWoodLight * vec3(0.58, 0.54, 0.48);
    vec3 timberDark  = uWoodDark  * vec3(0.44, 0.40, 0.35);
    vec3 timberSun   = sunTint * sunAmt * 0.18;

    float vMask = inPost * outsideFrame;
    if (vMask > 0.001) {
      float signedX = (p.x >= 0.0 ? (p.x - postX) : (p.x + postX)) / postHalf; // -1 left edge, +1 right edge
      float topBevel = smoothstep(0.55, 0.94, signedX) * 0.24;     // right edge catches upper-right sun!
      float leftSide = smoothstep(-0.55, -0.96, signedX) * 0.38;   // left recessed depth face!
      float shade = 0.76 + 0.10 * cos(signedX * 1.57) + topBevel - leftSide;
      vec3 postCol = hinokiWood(vec2(signedX * 2.6, p.y / R * 1.6), shade, timberLight, timberDark, timberSun * (0.6 + 0.4 * max(signedX, 0.0)));
      col = mix(col, postCol, vMask * 0.96);
    }

    float hMask = max(inNag, inLow) * outsideFrame;
    if (hMask > 0.001) {
      float profY = (inNag > inLow) ? ((p.y - nageshiY) / nageshiHalf) : ((p.y - lowerY) / lowerHalf);
      float topShelf = smoothstep(0.54, 0.94, profY) * 0.28;       // bright sunlit top ledge of horizontal beam!
      float underLip = smoothstep(-0.56, -0.96, profY) * 0.44;     // deep shadowed underside!
      float shade = 0.78 + 0.08 * cos(profY * 1.57) + topShelf - underLip;
      vec3 beamCol = hinokiWood(vec2(profY * 2.8, p.x / R * 1.8), shade, timberLight * 1.05, timberDark, timberSun * (0.65 + 0.45 * max(profY, 0.0)));

      // Authentic Rokuyo Kugikakushi (六葉釘隠 — sculpted six-petal oxidized-bronze nail cover at nageshi x hashira)
      if (inNag > 0.5 && abs(abs(p.x) - postX) < postHalf * 0.70) {
        vec2 kPos = vec2(abs(p.x) - postX, p.y - nageshiY) / (R * 0.0125);
        float kRad = length(kPos);
        float kAng = atan(kPos.y, kPos.x);
        float sixLobe = 0.84 + 0.16 * cos(kAng * 6.0);
        float kPlate = smoothstep(sixLobe + 0.12, sixLobe - 0.10, kRad);
        float kBoss  = smoothstep(0.36, 0.16, kRad);
        float kSpec  = smoothstep(0.32, 0.06, length(kPos - vec2(0.18, 0.20)));
        vec3 bronze = vec3(0.14, 0.11, 0.085)
                    + vec3(0.24, 0.18, 0.11) * kBoss
                    + vec3(0.34, 0.27, 0.16) * kSpec * (0.55 + 0.45 * sunAmt);
        beamCol = mix(beamCol, bronze, kPlate * 0.92);
      }
      col = mix(col, beamCol, hMask * 0.96);
    }
  }

  // Calm airy architectural room vignette (lighter so room stays open and luminous)
  float vig = smoothstep(1.48, 0.44, length(p * vec2(0.84, 1.06)));
  col *= 0.85 + 0.15 * vig;

  // Sculpted Kyoto plaster return (塗回し) + soft realistic contact shadow around circular hinoki frame
  float frameOuter = R * 1.052;
  float nurimawashiLip = exp(-pow((r - (frameOuter + R * 0.010)) / (R * 0.010), 2.0))
                       * (0.35 + 0.65 * clamp(dot(rad, normalize(vec2(0.68, 0.73))) * 0.5 + 0.5, 0.0, 1.0));
  col += (uWallHi * 0.10 + sunTint * sunAmt * 0.14) * nurimawashiLip;

  float outerAO = 1.0 - 0.34 * exp(-max(r - frameOuter, 0.0) / (R * 0.022));
  vec2 shadShift = normalize(vec2(-0.74, -0.67)) * (R * 0.018);
  float rShad = length(p - shadShift);
  float dropShad = 1.0 - 0.26 * smoothstep(frameOuter + R * 0.052, frameOuter - R * 0.004, rShad);
  col *= outerAO * dropShad;

  return col;
}

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = (vUv - uWinCenter) * vec2(aspect, 1.0);
  p -= uParallax * (1.0 - uImmersion) * 0.006;

  // Quintic smooth Step-Through-Window zoom: hinoki round window rushes gracefully past the viewer!
  float immEase = uImmersion * uImmersion * uImmersion * (uImmersion * (uImmersion * 6.0 - 15.0) + 10.0);
  float R = uWinRadius * mix(1.0, 2.68, immEase);
  float wallFade = 1.0 - smoothstep(0.58, 0.94, uImmersion);

  if (wallFade <= 0.001) {
    fragColor = vec4(0.0);
    return;
  }

  float r = length(p);
  float px = 1.0 / max(uRes.y, 1.0);
  float slide = uShojiOpen * uShojiOpen * (3.0 - 2.0 * uShojiOpen);
  float openGain = 0.65 + 0.35 * slide;

  float frameOuter = R * 1.052;
  float grooveOuter = R * 1.057;
  float frameInner = R * 1.000;
  float cavityInner = R * 0.964;

  vec4 sunSample = sampleSunbeamGobo(p, R, uTime);
  vec3 wallCol = sampleSandWall(p, r, R, slide, sunSample);
  float inGroove = smoothstep(grooveOuter + px, grooveOuter - px, r)
                 * smoothstep(frameOuter - px, frameOuter + px, r);

  // === 02 WINDOW LIGHT COUPLING SYSTEM (Directional light-dark variation across frame parts) ===
  float ringT = clamp((r - frameInner) / max(frameOuter - frameInner, 0.0001), 0.0, 1.0);
  float angle = atan(p.y, p.x);
  vec2 ringGrainUv = vec2(ringT * 1.15, angle * 1.9);
  float bevelProf = sin(ringT * 3.14159265);
  vec2 radDir = (r > 0.0001) ? (p / r) : vec2(0.0, 1.0);

  vec2 lDir2 = normalize(uLightDir + vec2(0.0001));
  vec3 key3 = normalize(vec3(lDir2 * 0.68, 0.73));
  vec3 ringNorm = normalize(vec3(radDir * cos(ringT * 3.14159265) * 0.52, 0.85));

  // Clear natural directional chiaroscuro across the circular wooden frame (NOT flat uniform brightness!)
  float ndl = max(dot(ringNorm, key3), 0.0);
  float macroDir = dot(radDir, lDir2) * 0.5 + 0.5;
  float ringLight = 0.56 + 0.32 * ndl + 0.12 * macroDir; // matte aged hinoki (no polished-tube specular)

  // Traditional 4-piece curved hinoki joinery miter seams at 12/3/6/9 o'clock
  float joinH = exp(-pow(abs(sin(angle)) / 0.0042, 2.0)) * 0.15;
  float joinV = exp(-pow(abs(cos(angle)) / 0.0042, 2.0)) * 0.13;
  float joinLine = max(joinH, joinV);

  // Directional exterior light grazing the inner bevel (distinct seasonal chromatic coupling, NEVER uniform LED ring!)
  float innerCatch = smoothstep(-0.35, 0.88, dot(-radDir, lDir2)) * 0.72 + 0.28 * smoothstep(-0.2, 0.9, sin(angle));
  vec3 seasonalRimCol = mix(uSpillCool, uRimGlow, 0.52);
  // Autumn adds warm crimson-amber reflection along lower-side inner wood rim to contrast cool upper moonlight!
  seasonalRimCol = mix(seasonalRimCol, vec3(0.94, 0.42, 0.24), uWorldWeights.z * smoothstep(0.35, -0.75, sin(angle)) * 0.58);
  vec3 extRimLight = seasonalRimCol * pow(1.0 - ringT, 1.65) * uSpillStrength * 1.05 * innerCatch * openGain;

  // Subtle Kyoto warm lower lantern bounce touching the bottom-right hinoki rim
  float kyotoLower = uWorldWeights.x * smoothstep(0.15, -0.85, sin(angle)) * (0.35 + 0.65 * uWarmBalance);
  extRimLight += uSpillWarm * kyotoLower * pow(1.0 - ringT, 1.45) * 0.34;

  // Direct diagonal sunlight grazing the hinoki circular frame bevel & grain (continuous with wall sunbeams!)
  vec3 frameSunHit = sunSample.rgb * sunSample.a * (0.10 + 0.10 * ndl + 0.06 * bevelProf);
  // Warm honey-hinoki natural cedar saturation boost so woodwork reads like authentic Kyoto sukiya cypress
  vec3 honeyLight = uWoodLight * vec3(1.04, 0.99, 0.92);
  vec3 honeyDark  = uWoodDark  * vec3(1.04, 0.96, 0.87);

  vec3 frameCol = hinokiWood(ringGrainUv, ringLight * (0.88 + 0.12 * bevelProf) * (1.0 - joinLine),
                             honeyLight, honeyDark, extRimLight + frameSunHit);

  // Fine Traditional Woodworking Inlay Fillet along Inner Rim (圆框内沿极细胡桃木嵌线)
  float inlayCenter = 0.17;
  float dInlay = abs(ringT - inlayCenter);
  float inlayGroove = smoothstep(0.028, 0.011, dInlay);
  float inlayLip = exp(-pow((ringT - (inlayCenter + 0.034)) / 0.015, 2.0));
  vec3 darkWalnut = uWoodDark * 0.34;
  frameCol = mix(frameCol, darkWalnut, inlayGroove * 0.82);
  frameCol += (uWoodLight * 0.18 + uRimGlow * 0.10 * innerCatch) * inlayLip;
  // Hairline matte gold lacquer (金線) inside the walnut groove: only glints where light rakes across
  float goldLine = exp(-pow((ringT - inlayCenter) / 0.020, 2.0));
  vec3 goldLac = vec3(0.80, 0.64, 0.34) * (0.55 + 0.45 * ndl);
  frameCol = mix(frameCol, goldLac, goldLine * (0.18 + 0.55 * max(sunSample.a, innerCatch * 0.55)));

  // Crisp stepped sukiya carpentry bead & outer chamfer along frame edge (段差面取り)
  float outerBead = smoothstep(0.025, 0.008, abs(ringT - 0.86));
  float outerLip  = exp(-pow((ringT - 0.82) / 0.018, 2.0));
  frameCol = mix(frameCol, uWoodDark * 0.48, outerBead * 0.46);
  frameCol += uWoodLight * outerLip * 0.09 * (0.45 + 0.55 * ndl);

  // Subtle recessed wood-keyed scarf joinery (契り / chigiri butterfly keys at 12 & 6 o'clock miter seams)
  float keyHalfW = 0.017 + 0.015 * abs(ringT - 0.50) * 2.0;
  float keyMask = smoothstep(keyHalfW + 0.004, keyHalfW - 0.003, abs(cos(angle)))
                * smoothstep(0.28, 0.33, ringT) * smoothstep(0.72, 0.67, ringT);
  float keyOutline = smoothstep(keyHalfW + 0.009, keyHalfW + 0.002, abs(cos(angle)))
                   * smoothstep(0.26, 0.31, ringT) * smoothstep(0.74, 0.69, ringT) * (1.0 - keyMask);
  vec3 chigiriWood = mix(uWoodDark * 0.34, vec3(0.32, 0.20, 0.12), 0.58) * (0.76 + 0.28 * ndl);
  frameCol = mix(frameCol, vec3(0.08, 0.055, 0.038), keyOutline * 0.55);
  frameCol = mix(frameCol, chigiriWood, keyMask * 0.90);

  // Directional crisp inner chamfer catching exterior light (no full-circle glow!)
  float innerChamfer = exp(-pow((ringT - 0.042) / 0.036, 2.0));
  frameCol += uRimGlow * innerChamfer * (0.06 + 0.34 * innerCatch) * openGain;

  // === Recessed Inner Window Reveal (内凹窗壁 + 障子滑槽 鴨居/敷居) coupled to exterior light ===
  float cavT = clamp((r - cavityInner) / max(frameInner - cavityInner, 0.0001), 0.0, 1.0);
  vec3 cavNorm = normalize(vec3(-radDir * 0.88, 0.47));
  float cavLight = 0.38 + 0.50 * max(dot(cavNorm, key3), 0.0);
  float cavAO = 0.70 + 0.30 * smoothstep(0.0, 0.90, cavT);
  // Real recessed shoji sliding track groove (敷居溝) carved inside the circular reveal
  float trackGroove = smoothstep(0.18, 0.06, abs(cavT - 0.46));
  float trackLip    = exp(-pow((cavT - 0.64) / 0.055, 2.0));
  cavAO *= (1.0 - trackGroove * 0.38);

  // Light coming from exterior direction strikes the opposite inner cavity wall naturally
  float cavCatch = 0.32 + 0.68 * smoothstep(-0.45, 0.85, dot(-radDir, lDir2));
  vec3 cavBounce = mix(uSpillCool, uRimGlow, 0.54) * (1.0 - cavT * 0.78) * uSpillStrength * 1.25 * cavCatch * openGain;
  cavBounce += uSpillWarm * uWarmBalance * (1.0 - cavT) * smoothstep(0.25, -0.85, sin(angle)) * 0.26;
  cavBounce += uWoodLight * trackLip * 0.10 + sunSample.rgb * sunSample.a * (0.14 + 0.12 * trackLip);

  // Animated ocean / pond caustic water-ripple reflection dancing along the lower/side inner cavity rim!
  if (uCausticStrength > 0.01) {
    float lowerArc = smoothstep(0.55, -0.65, sin(angle));
    float caus = waterCaustics(vec2(angle * 0.95, cavT * 1.8), uTime * 1.15);
    vec3 causCol = mix(uSpillCool, uRimGlow, 0.65);
    cavBounce += causCol * caus * lowerArc * uCausticStrength * (1.0 - cavT * 0.45) * 0.44 * openGain;
    frameCol += causCol * caus * lowerArc * uCausticStrength * innerChamfer * 0.22 * openGain;
  }

  vec3 cavityCol = hinokiWood(vec2(cavT * 0.8, angle * 1.9), cavLight * cavAO,
                              honeyLight * 0.86, honeyDark * 0.74, cavBounce);

  vec4 outCol = vec4(wallCol, 1.0);
  // Restrained carpentry seam groove (reduced from heavy black 0.94 -> subtle natural dark seam 0.54)
  outCol.rgb = mix(outCol.rgb, vec3(0.06, 0.045, 0.034), inGroove * 0.54);

  float maskRing = smoothstep(frameOuter + px, frameOuter - px, r)
                 * smoothstep(frameInner - px, frameInner + px, r);
  outCol.rgb = mix(outCol.rgb, frameCol, maskRing);

  float maskCav = smoothstep(frameInner + px, frameInner - px, r)
                * smoothstep(cavityInner - px, cavityInner + px, r);
  outCol.rgb = mix(outCol.rgb, cavityCol, maskCav);

  float insideAperture = smoothstep(cavityInner + px, cavityInner - px, r);
  if (insideAperture > 0.001) {
    // Soft inner lip ambient occlusion + subtle sunlit atmospheric window-opening air bloom (空気感)
    float rimAO = exp(-max(cavityInner - r, 0.0) / (R * 0.024)) * 0.26;
    float airBloom = exp(-max(cavityInner - r, 0.0) / (R * 0.055)) * sunSample.a * 0.14;
    vec4 apertureCol = vec4(
      mix(vec3(0.045, 0.040, 0.036), sunSample.rgb * 1.05, clamp(airBloom / max(rimAO + airBloom, 0.001), 0.0, 0.75)),
      max(rimAO, airBloom)
    );

    // === Narrow Left & Right Sliding Kumiko Shoji Panels (~78.5% clear central view!) ===
    float innerEdge = mix(0.785, 1.045, slide) * R;
    float ax = abs(p.x);
    float sideSign = (p.x >= 0.0) ? 1.0 : -1.0;

    float distInward = innerEdge - ax;
    if (distInward > 0.0 && distInward < R * 0.044 && innerEdge < cavityInner) {
      float castShad = exp(-distInward / (R * 0.015)) * 0.28 * (1.0 - slide);
      apertureCol.rgb = mix(apertureCol.rgb, vec3(0.04, 0.035, 0.032), castShad);
      apertureCol.a = max(apertureCol.a, castShad);
    }

    float panelMask = smoothstep(innerEdge - px * 1.2, innerEdge + px * 1.2, ax);
    if (panelMask > 0.001) {
      float lx = ax - innerEdge;
      float ly = p.y;
      float innerProx = 1.0 - clamp(lx / max(R * 0.20, 0.001), 0.0, 1.0);

      vec3 washiCol;
      float washiAlpha;
      sampleWashi(vec2(lx * sideSign, ly) / R, p / R, sunSample, innerProx, sideSign, washiCol, washiAlpha);
      float paperEdgeShade = 0.88 + 0.12 * smoothstep(cavityInner, innerEdge, r);
      washiCol *= paperEdgeShade;

      // === Architectural 3D Kumiko Joinery (組子木工: 召合せ框 + 縦桟 + 横桟 + 相欠き継ぎ) ===
      float stileW = R * 0.037;
      float inStile = smoothstep(stileW + px, stileW - px, lx);

      // Tall authentic Japanese shoji grid proportions (~1 : 2.3 vertical panes like traditional tategu)
      float muntinX = R * 0.114;
      float muntinHalf = R * 0.0094;
      float dxMuntin = lx - muntinX; // signed: <0 toward open center, >0 toward outer wall
      float inMuntin = smoothstep(muntinHalf + px, muntinHalf - px, abs(dxMuntin));

      float railSpacing = R * 0.218;
      float railHalf = R * 0.0088;
      float dyRail = mod(ly + railSpacing * 0.5, railSpacing) - railSpacing * 0.5; // signed: >0 top edge, <0 bottom edge
      float inRail = smoothstep(railHalf + px, railHalf - px, abs(dyRail));

      float woodMask = clamp(max(inStile, max(inMuntin, inRail)), 0.0, 1.0);

      // 3-plane sculptural carpentry shading (warmer honey-hinoki cedar + sunlight grazing highlight!)
      float lightSideX = clamp(sideSign * lDir2.x, -1.0, 1.0);
      vec3 barBounce = mix(uSpillCool, uRimGlow, 0.50) * uSpillStrength * 0.28 * innerProx
                     + sunSample.rgb * sunSample.a * 0.22;
      vec3 kWoodLight = honeyLight * 1.04;
      vec3 kWoodDark  = honeyDark  * 0.80;

      // 1) Meeting Stile (召合せ框): front bevel + vertical straight hinoki grain + inner rabbet step (しゃくり)
      float stileU = clamp(lx / max(stileW, 0.0001), 0.0, 1.0);
      float stileEdgeDepth = smoothstep(0.14, 0.0, stileU) * 0.42; // dark aperture-facing depth edge
      float stileFrontBevel = exp(-pow((stileU - 0.18) / 0.09, 2.0)) * 0.18;
      float stileRabbetStep = smoothstep(0.80, 0.96, stileU) * 0.34; // recessed side depth wall meeting washi
      float stileShade = (0.82 + 0.08 * sin(stileU * 3.14159) + stileFrontBevel - stileEdgeDepth - stileRabbetStep)
                       * (0.94 + 0.08 * lightSideX);
      vec3 stileCol = hinokiWood(vec2(lx / R * 14.0, ly / R * 1.4), stileShade, kWoodLight, kWoodDark, barBounce);

      // 2) Vertical Kumiko Muntin (組子縦桟): vertical grain + crisp lit chamfer + darker recessed side wall
      float mNorm = clamp(dxMuntin / max(muntinHalf, 0.0001), -1.0, 1.0);
      float mLitSide = (lightSideX >= 0.0) ? mNorm : -mNorm;
      float mSideWall = smoothstep(0.54, 0.96, -mLitSide) * 0.42; // real 3D recessed side depth!
      float mChamfer  = smoothstep(0.46, 0.86, mLitSide) * 0.20;  // crisp bright bevel catching window light!
      float mShade = 0.86 + mChamfer - mSideWall;
      vec3 muntinCol = hinokiWood(vec2(dxMuntin / R * 38.0, ly / R * 1.5), mShade, kWoodLight, kWoodDark, barBounce);

      // 3) Horizontal Kumiko Rail (組子横桟): horizontal grain + bright top bevel + darker underside thickness wall!
      float rNorm = clamp(dyRail / max(railHalf, 0.0001), -1.0, 1.0);
      float rTopBevel = smoothstep(0.42, 0.88, rNorm) * 0.22;      // bright sunlit top edge of horizontal slat
      float rUnderWall = smoothstep(-0.42, -0.94, rNorm) * 0.44;   // authentic 3D underside depth wall!
      float rShade = 0.85 + rTopBevel - rUnderWall;
      vec3 railCol = hinokiWood(vec2(dyRail / R * 38.0, lx / R * 1.6), rShade, kWoodLight, kWoodDark, barBounce);

      // Combine wood members with crisp Japanese joinery seams (ほぞ継ぎ & 相欠き継ぎ)
      vec3 barCol = railCol;
      if (inMuntin > 0.01) {
        // Cross-lap kumiko joint (相欠き継ぎ): crisp hairline lap seam where horizontal rail meets vertical muntin
        float jointOverlap = inMuntin * inRail;
        float lapSeam = exp(-pow((abs(dxMuntin) - muntinHalf * 0.88) / (px * 1.35), 2.0)) * inRail;
        float lapVert = exp(-pow((abs(dyRail) - railHalf * 0.86) / (px * 1.35), 2.0)) * inMuntin;
        vec3 jointCol = mix(railCol, muntinCol, 0.68);
        jointCol *= 1.0 - max(lapSeam, lapVert) * 0.42;
        barCol = mix(barCol, mix(muntinCol, jointCol, jointOverlap), inMuntin);
      }
      if (inStile > 0.01) {
        // Mortise shoulder line where horizontal rail tenons cleanly into meeting stile
        float tenonSeam = exp(-pow((lx - stileW) / (px * 1.6), 2.0)) * inRail;
        stileCol *= 1.0 - tenonSeam * 0.35;
        barCol = mix(barCol, stileCol, inStile);
      }

      // Refined recessed hikite finger-pull groove (引手) with dark walnut/bronze bezel
      vec2 pullPos = vec2(lx - stileW * 0.47, ly);
      vec2 pullRad = vec2(stileW * 0.16, R * 0.042);
      float pullDist = length(pullPos / pullRad);
      float pullRecess = smoothstep(1.04, 0.76, pullDist) * inStile;
      float pullRim = smoothstep(1.22, 0.98, pullDist) * (1.0 - pullRecess) * inStile;
      barCol = mix(barCol, vec3(0.075, 0.055, 0.038), pullRecess * 0.90);
      barCol += uWoodLight * pullRim * 0.13;

      // === Two-Layer Recessed Pane Shadows Cast by 3D Kumiko Wood onto Backlit Kozo Washi ===
      // 1) Crisp tight contact AO right where wood slats press against the washi sheet
      float dRailEdge   = max(abs(dyRail) - railHalf, 0.0);
      float dMuntinEdge = max(abs(dxMuntin) - muntinHalf, 0.0);
      float dStileEdge  = max(lx - stileW, 0.0);
      float contactAO = exp(-dRailEdge / (R * 0.0042)) * 0.28
                      + exp(-dMuntinEdge / (R * 0.0042)) * 0.25
                      + exp(-dStileEdge / (R * 0.0052)) * 0.30;
      contactAO = clamp(contactAO, 0.0, 0.46); // naturally deepens inside the 4 inner corners of each pane!

      // 2) Directional soft recessed cast shadow (strongest under horizontal rails & shadow side of vertical bars)
      float underRail = (dyRail < -railHalf) ? (-(dyRail + railHalf)) : 1.0;
      float castRail  = exp(-underRail / (R * 0.015)) * 0.22;
      float shSideM   = (lightSideX >= 0.0) ? (dxMuntin < -muntinHalf ? -(dxMuntin + muntinHalf) : 1.0)
                                            : (dxMuntin >  muntinHalf ?  (dxMuntin - muntinHalf) : 1.0);
      float castMuntin = exp(-shSideM / (R * 0.013)) * 0.18;
      float castStile  = exp(-dStileEdge / (R * 0.018)) * 0.20;
      float castTotal  = max(castRail, max(castMuntin, castStile));

      washiCol *= (1.0 - contactAO * 0.65) * (1.0 - castTotal * 0.82);

      vec3 panelRgb = mix(washiCol, barCol, woodMask);
      float panelAlpha = mix(washiAlpha, 1.0, woodMask);

      float aOut = panelAlpha * panelMask + apertureCol.a * (1.0 - panelAlpha * panelMask);
      vec3 rgbOut = (panelRgb * (panelAlpha * panelMask) + apertureCol.rgb * apertureCol.a * (1.0 - panelAlpha * panelMask))
                  / max(aOut, 0.0001);
      apertureCol = vec4(rgbOut, aOut);
    }

    outCol = mix(outCol, apertureCol, insideAperture);
  }

  outCol.a *= wallFade;
  fragColor = outCol;
}
`;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate seamless 512x512 procedural Unryu / Kozo handmade washi texture
// R = cloudy cottony paper pulp density, G = long curling kozo mulberry fibers, B = fine short micro-fibers
function createUnryuWashiTexture(gl) {
  const S = 512;
  const rng = mulberry32(84217);

  // Offscreen canvases for independent clean channel composition
  const mkLayer = () => {
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    return c;
  };

  // Channel R: soft cloudy handmade kozo paper pulp floccules (wrapped 3x3 for seamless tiling)
  const pulpC = mkLayer();
  const pCtx = pulpC.getContext('2d');
  pCtx.fillStyle = '#828282';
  pCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    const cx = rng() * S;
    const cy = rng() * S;
    const rad = 16 + rng() * 54;
    const bright = rng() > 0.44;
    const alpha = 0.035 + rng() * 0.055;
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        if (cx + ox + rad < 0 || cx + ox - rad > S || cy + oy + rad < 0 || cy + oy - rad > S) continue;
        const g = pCtx.createRadialGradient(cx + ox, cy + oy, rad * 0.1, cx + ox, cy + oy, rad);
        g.addColorStop(0, bright ? `rgba(245,245,245,${alpha})` : `rgba(48,48,48,${alpha * 0.85})`);
        g.addColorStop(1, 'rgba(128,128,128,0)');
        pCtx.fillStyle = g;
        pCtx.beginPath();
        pCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        pCtx.fill();
      }
    }
  }

  // Channel G: signature long swirling Unryu/Kozo mulberry bark strands (雲龍繊維)
  const longC = mkLayer();
  const lCtx = longC.getContext('2d');
  lCtx.fillStyle = '#000000';
  lCtx.fillRect(0, 0, S, S);
  lCtx.lineCap = 'round';
  lCtx.lineJoin = 'round';

  const drawWrappedCurve = (ctx, pts, width, strokeStyle) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = strokeStyle;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [px, py] of pts) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    for (let ox = -S; ox <= S; ox += S) {
      if (maxX + ox < -4 || minX + ox > S + 4) continue;
      for (let oy = -S; oy <= S; oy += S) {
        if (maxY + oy < -4 || minY + oy > S + 4) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
        for (let k = 1; k < pts.length - 1; k++) {
          const mx = (pts[k][0] + pts[k + 1][0]) * 0.5 + ox;
          const my = (pts[k][1] + pts[k + 1][1]) * 0.5 + oy;
          ctx.quadraticCurveTo(pts[k][0] + ox, pts[k][1] + oy, mx, my);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last[0] + ox, last[1] + oy);
        ctx.stroke();
      }
    }
  };

  // 720 long curling translucent mulberry kozo threads
  for (let i = 0; i < 720; i++) {
    let x = rng() * S;
    let y = rng() * S;
    let ang = rng() * Math.PI * 2;
    const segs = 4 + Math.floor(rng() * 5);
    const step = 4.5 + rng() * 9.5;
    const curl = (rng() - 0.5) * 0.68;
    const pts = [[x, y]];
    for (let s = 0; s < segs; s++) {
      ang += curl + (rng() - 0.5) * 0.58;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      pts.push([x, y]);
    }
    const w = 0.65 + Math.pow(rng(), 1.8) * 1.45;
    const a = 0.16 + Math.pow(rng(), 1.2) * 0.58;
    // Soft translucent fiber sheath + crisp luminous core
    drawWrappedCurve(lCtx, pts, w * 2.1, `rgba(255,255,255,${(a * 0.24).toFixed(3)})`);
    drawWrappedCurve(lCtx, pts, w, `rgba(255,255,255,${a.toFixed(3)})`);
  }

  // Channel B: 1200 fine short interwoven micro-fibers for rich close-up tactile paper feel
  const microC = mkLayer();
  const mCtx = microC.getContext('2d');
  mCtx.fillStyle = '#000000';
  mCtx.fillRect(0, 0, S, S);
  mCtx.lineCap = 'round';
  for (let i = 0; i < 1200; i++) {
    let x = rng() * S;
    let y = rng() * S;
    let ang = rng() * Math.PI * 2;
    const step = 2.8 + rng() * 5.2;
    const pts = [[x, y]];
    for (let s = 0; s < 3; s++) {
      ang += (rng() - 0.5) * 0.95;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      pts.push([x, y]);
    }
    const a = 0.14 + rng() * 0.42;
    drawWrappedCurve(mCtx, pts, 0.55 + rng() * 0.65, `rgba(255,255,255,${a.toFixed(3)})`);
  }

  // Pack R (pulp), G (long kozo fibers), B (micro fibers) into one RGBA buffer
  const pData = pCtx.getImageData(0, 0, S, S).data;
  const lData = lCtx.getImageData(0, 0, S, S).data;
  const mData = mCtx.getImageData(0, 0, S, S).data;
  const packed = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const idx = i * 4;
    packed[idx]     = pData[idx];
    packed[idx + 1] = lData[idx];
    packed[idx + 2] = mData[idx];
    packed[idx + 3] = 255;
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, packed);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

// Generate seamless 512x512 procedural Kyoto Jurakukabe clay plaster texture (聚楽壁)
// R = hand-troweled kote-nami clay relief, G = fine river-sand mineral grit, B = golden chopped straw flecks (すさ)
function createJurakukabeTexture(gl) {
  const S = 512;
  const rng = mulberry32(51923);
  const mkLayer = () => {
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    return c;
  };

  // Channel R: sweeping hand-trowel arcs (鏝波) + subtle earthy clay density undulation
  const trowC = mkLayer();
  const tCtx = trowC.getContext('2d');
  tCtx.fillStyle = '#808080';
  tCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) {
    const cx = rng() * S;
    const cy = rng() * S;
    const rad = 28 + rng() * 76;
    const bright = rng() > 0.48;
    const alpha = 0.03 + rng() * 0.045;
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        if (cx + ox + rad < 0 || cx + ox - rad > S || cy + oy + rad < 0 || cy + oy - rad > S) continue;
        const g = tCtx.createRadialGradient(cx + ox, cy + oy, rad * 0.12, cx + ox, cy + oy, rad);
        g.addColorStop(0, bright ? `rgba(235,235,235,${alpha})` : `rgba(38,38,38,${alpha})`);
        g.addColorStop(1, 'rgba(128,128,128,0)');
        tCtx.fillStyle = g;
        tCtx.beginPath();
        tCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        tCtx.fill();
      }
    }
  }
  // Sweeping plasterer's trowel arc ridges (gentle curved sweeps)
  tCtx.lineCap = 'round';
  for (let i = 0; i < 95; i++) {
    const cx = rng() * S;
    const cy = rng() * S;
    const rad = 55 + rng() * 115;
    const a0 = -0.6 + rng() * Math.PI * 2;
    const span = 0.45 + rng() * 0.85;
    const w = 4 + rng() * 10;
    const bright = rng() > 0.5;
    const a = 0.04 + rng() * 0.06;
    tCtx.lineWidth = w;
    tCtx.strokeStyle = bright ? `rgba(220,220,220,${a.toFixed(3)})` : `rgba(52,52,52,${a.toFixed(3)})`;
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        if (cx + ox + rad < -w || cx + ox - rad > S + w || cy + oy + rad < -w || cy + oy - rad > S + w) continue;
        tCtx.beginPath();
        tCtx.arc(cx + ox, cy + oy, rad, a0, a0 + span);
        tCtx.stroke();
      }
    }
  }

  // Channel G: fine quartz river-sand mineral grit & micro clay pits
  const gritC = mkLayer();
  const gCtx = gritC.getContext('2d');
  const gImg = gCtx.createImageData(S, S);
  const gd = gImg.data;
  for (let i = 0; i < S * S; i++) {
    const n1 = rng();
    const n2 = rng();
    // Crisp sandy mineral speckle centered at 128 with occasional bright quartz grain or dark micro-pit
    let v = 128 + (n1 - 0.5) * 68;
    if (n2 > 0.965) v += 58;
    else if (n2 < 0.035) v -= 52;
    v = Math.max(0, Math.min(255, Math.round(v)));
    const idx = i * 4;
    gd[idx] = gd[idx + 1] = gd[idx + 2] = v;
    gd[idx + 3] = 255;
  }
  gCtx.putImageData(gImg, 0, 0);

  // Channel B: authentic delicate chopped golden rice-straw slivers (すさ / warasusa)
  const strawC = mkLayer();
  const sCtx = strawC.getContext('2d');
  sCtx.fillStyle = '#000000';
  sCtx.fillRect(0, 0, S, S);
  sCtx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const x0 = rng() * S;
    const y0 = rng() * S;
    const ang = rng() * Math.PI * 2;
    const len = 4.5 + rng() * 11.5;
    const bend = (rng() - 0.5) * 3.8;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    const mx = (x0 + x1) * 0.5 - Math.sin(ang) * bend;
    const my = (y0 + y1) * 0.5 + Math.cos(ang) * bend;
    const w = 0.65 + rng() * 0.75;
    const a = 0.25 + rng() * 0.58;
    sCtx.lineWidth = w;
    sCtx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    for (let ox = -S; ox <= S; ox += S) {
      if (Math.max(x0, x1) + ox < -2 || Math.min(x0, x1) + ox > S + 2) continue;
      for (let oy = -S; oy <= S; oy += S) {
        if (Math.max(y0, y1) + oy < -2 || Math.min(y0, y1) + oy > S + 2) continue;
        sCtx.beginPath();
        sCtx.moveTo(x0 + ox, y0 + oy);
        sCtx.quadraticCurveTo(mx + ox, my + oy, x1 + ox, y1 + oy);
        sCtx.stroke();
      }
    }
  }

  const rData = tCtx.getImageData(0, 0, S, S).data;
  const gData = gCtx.getImageData(0, 0, S, S).data;
  const bData = sCtx.getImageData(0, 0, S, S).data;
  const packed = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const idx = i * 4;
    packed[idx]     = rData[idx];
    packed[idx + 1] = gData[idx];
    packed[idx + 2] = bData[idx];
    packed[idx + 3] = 255;
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, packed);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('MoonWindow shader compile failed: ' + info);
  }
  return shader;
}

export class MoonWindowOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
    if (!this.gl) throw new Error('WebGL2 unavailable for MoonWindowOverlay');

    const gl = this.gl;
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG);
    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error('MoonWindow program link failed: ' + gl.getProgramInfoLog(this.program));
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const loc = gl.getAttribLocation(this.program, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.u = {};
    const names = [
      'uRes', 'uWinCenter', 'uWinRadius', 'uShojiOpen', 'uImmersion', 'uTime', 'uParallax',
      'uWallBase', 'uWallMid', 'uWallHi', 'uWoodLight', 'uWoodDark', 'uWashiTint',
      'uSpillCool', 'uSpillWarm', 'uSpillStrength', 'uWarmBalance', 'uRimGlow', 'uWind',
      'uLightDir', 'uWorldWeights', 'uCausticStrength', 'uShojiShadowTint', 'uWashiTex', 'uWallTex',
    ];
    for (const name of names) this.u[name] = gl.getUniformLocation(this.program, name);

    this.washiTex = createUnryuWashiTexture(gl);
    this.wallTex = createJurakukabeTexture(gl);

    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.winCenter = [0.5, 0.5];
    this.winRadius = 0.48;
    this.shojiOpen = 0;
    this.immersion = 0;
    this.parallax = [0, 0];
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }

    const aspect = w / h;
    if (aspect < 0.88) {
      this.winCenter = [0.5, 0.555];
      this.winRadius = Math.min(aspect * 0.43, 0.34);
    } else {
      this.winCenter = [0.5, 0.5];
      const maxByWidth = aspect * 0.305;
      this.winRadius = Math.min(0.478, maxByWidth);
    }
  }

  getApertureRect() {
    const cx = this.winCenter[0] * this.width;
    const cy = (1 - this.winCenter[1]) * this.height;
    const rPx = this.winRadius * this.height;
    return {
      cx, cy, radius: rPx,
      x: cx - rPx, y: cy - rPx,
      width: rPx * 2, height: rPx * 2,
    };
  }

  render(time, lighting) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.u.uWinCenter, this.winCenter[0], this.winCenter[1]);
    gl.uniform1f(this.u.uWinRadius, this.winRadius);
    gl.uniform1f(this.u.uShojiOpen, this.shojiOpen);
    gl.uniform1f(this.u.uImmersion, this.immersion);
    gl.uniform1f(this.u.uTime, time);
    gl.uniform2f(this.u.uParallax, this.parallax[0], this.parallax[1]);

    gl.uniform3fv(this.u.uWallBase, lighting.wallBase);
    gl.uniform3fv(this.u.uWallMid, lighting.wallMid);
    gl.uniform3fv(this.u.uWallHi, lighting.wallHi);
    gl.uniform3fv(this.u.uWoodLight, lighting.woodLight);
    gl.uniform3fv(this.u.uWoodDark, lighting.woodDark);
    gl.uniform3fv(this.u.uWashiTint, lighting.washiTint);
    gl.uniform3fv(this.u.uSpillCool, lighting.spillCool);
    gl.uniform3fv(this.u.uSpillWarm, lighting.spillWarm);
    gl.uniform1f(this.u.uSpillStrength, lighting.spillStrength);
    gl.uniform1f(this.u.uWarmBalance, lighting.warmBalance);
    gl.uniform3fv(this.u.uRimGlow, lighting.rimGlow);
    gl.uniform1f(this.u.uWind, lighting.windStrength);
    gl.uniform2fv(this.u.uLightDir, lighting.lightDir);
    gl.uniform4fv(this.u.uWorldWeights, lighting.worldWeights);
    gl.uniform1f(this.u.uCausticStrength, lighting.causticStrength);
    gl.uniform3fv(this.u.uShojiShadowTint, lighting.shojiShadowTint);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.washiTex);
    gl.uniform1i(this.u.uWashiTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.wallTex);
    gl.uniform1i(this.u.uWallTex, 1);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  dispose() {
    const gl = this.gl;
    if (!gl) return;
    if (this.washiTex) gl.deleteTexture(this.washiTex);
    if (this.wallTex) gl.deleteTexture(this.wallTex);
    gl.deleteProgram(this.program);
    gl.deleteVertexArray(this.vao);
  }
}
