import {
  CanvasTexture, CatmullRomCurve3, DoubleSide, Group, Mesh, PlaneGeometry,
  RepeatWrapping, SRGBColorSpace, ShaderMaterial, Vector3,
} from 'three';
import { makeArchedFanGeo, makeTaperedBranchGeo } from './BotanicalSystem.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';

const MAX_LANTERNS = 8;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/**
 * Weathered Mountain Maple Bark (山紅葉樹皮):
 * Deep plum-charcoal bark with calligraphic longitudinal fissures & cool moonlit silver-blue ridge catch.
 */
function paintMapleBarkCanvas(seed = 901) {
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#130e14');
  g.addColorStop(0.28, '#261b20');
  g.addColorStop(0.64, '#36262a');
  g.addColorStop(1.0, '#120d13');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 42; i++) {
    const x = rng() * 256;
    ctx.strokeStyle = i % 4 === 0
      ? 'rgba(138, 158, 184, 0.22)'
      : 'rgba(10, 7, 12, 0.68)';
    ctx.lineWidth = 1.0 + rng() * 2.0;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 18, 86, x + (rng() - 0.5) * 18, 174, x + (rng() - 0.5) * 12, 256);
    ctx.stroke();
  }
  return canvas;
}

/**
 * Authentic 7-lobed Japanese Momiji (いろは紅葉) leaf silhouette with crisp pointed lobes,
 * fine radial midrib veins, and subtle dark plum-ink edge (ZERO blurry dots!).
 */
function drawMomijiLeaf(ctx, x, y, r, rot, fillCol, tipCol = null, outlineAlpha = 0.48) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const lobes = [
    { a: -Math.PI * 0.5, len: 1.00, w: 0.165 },
    { a: -Math.PI * 0.5 - 0.58, len: 0.88, w: 0.150 },
    { a: -Math.PI * 0.5 + 0.58, len: 0.88, w: 0.150 },
    { a: -Math.PI * 0.5 - 1.18, len: 0.68, w: 0.130 },
    { a: -Math.PI * 0.5 + 1.18, len: 0.68, w: 0.130 },
    { a: -Math.PI * 0.5 - 1.78, len: 0.38, w: 0.095 },
    { a: -Math.PI * 0.5 + 1.78, len: 0.38, w: 0.095 },
  ];

  // Delicate slender petiole stem
  ctx.strokeStyle = 'rgba(42, 18, 24, 0.65)';
  ctx.lineWidth = Math.max(0.8, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, r * 0.42);
  ctx.stroke();

  ctx.strokeStyle = `rgba(32, 14, 24, ${outlineAlpha})`;
  ctx.lineWidth = Math.max(0.7, r * 0.065);
  ctx.lineJoin = 'round';

  for (const l of lobes) {
    ctx.save();
    ctx.rotate(l.a + Math.PI * 0.5);
    const L = r * l.len;
    const W = r * l.w;
    if (tipCol) {
      const lg = ctx.createLinearGradient(0, 0, 0, -L);
      lg.addColorStop(0.0, fillCol);
      lg.addColorStop(0.68, fillCol);
      lg.addColorStop(1.0, tipCol);
      ctx.fillStyle = lg;
    } else {
      ctx.fillStyle = fillCol;
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-W * 1.18, -L * 0.28, -W * 0.86, -L * 0.72, 0, -L);
    ctx.bezierCurveTo(W * 0.86, -L * 0.72, W * 1.18, -L * 0.28, 0, 0);
    ctx.closePath();
    ctx.fill();
    if (outlineAlpha > 0.05) ctx.stroke();
    ctx.restore();
  }

  // Subtle radial dark veins inside central 5 lobes
  ctx.strokeStyle = 'rgba(40, 14, 22, 0.34)';
  ctx.lineWidth = Math.max(0.5, r * 0.035);
  for (let i = 0; i < 5; i++) {
    const l = lobes[i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(l.a) * r * l.len * 0.70, Math.sin(l.a) * r * l.len * 0.70);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 256x256 Crisp Single Japanese Momiji Leaf Texture for fallen step leaves & floating pond leaves.
 */
export function paintSingleMomijiLeafTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  drawMomijiLeaf(ctx, 128, 152, 108, 0, '#AB292C', '#D94730', 0.52);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 768x768 Painterly Japanese Red Maple Rosette Spray Atlas (4 asymmetric botanical variants):
 * Strict adherence to Lawrence's V5 Palette:
 *   深影 #321D2C · 暗枫 #70262F · 浓朱 #AB292C · 绯红 #D94730 · 亮枫 #E8783E · 受光 #EAB47C
 * - Deep crimson & scarlet form 80%+ of foliage mass; bright maple/apricot ONLY on sparse upper moonlit tips!
 * - Clean open negative space (自然留白) between delicate palmate rosettes — ZERO harsh black triangle lines or noisy speckles!
 */
function paintMapleSprayCanvas(seed = 911, variant = 0) {
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(768, 768);
  ctx.clearRect(0, 0, 768, 768);

  const clusters = [];

  // Delicate, fine-tapered plum-ink twigs (NEVER heavy crossing black bars!)
  const drawSlenderTwig = (x0, y0, ang, len, width, depth) => {
    const bend = (rng() - 0.5) * 0.34;
    const xm = x0 + Math.cos(ang + bend) * len * 0.52;
    const ym = y0 + Math.sin(ang + bend) * len * 0.52;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;

    ctx.strokeStyle = depth === 0 ? 'rgba(38, 22, 32, 0.85)' : 'rgba(46, 26, 36, 0.72)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(xm, ym, x1, y1);
    ctx.stroke();

    if (depth >= 1) {
      clusters.push({ x: x1, y: y1, ang, r: 62 + rng() * 36, depth });
    }
    if (depth >= 2 || len < 60) {
      // Keep twigs cleanly nestled inside leaf rosettes (eliminates 1px aliased dark streaks outside canopy!)
      return;
    }

    const forks = depth === 0 ? 3 : 2;
    for (let f = 0; f < forks; f++) {
      const spread = forks === 3 ? (f - 1) * (0.44 + rng() * 0.16) : (f === 0 ? -1 : 1) * (0.36 + rng() * 0.24);
      drawSlenderTwig(x1, y1, ang + spread, len * (0.60 + rng() * 0.14), width * 0.62, depth + 1);
    }
  };

  if (variant === 0) {
    drawSlenderTwig(138, 520, -0.34, 210, 4.0, 0);
    drawSlenderTwig(138, 520,  0.14, 185, 3.2, 0);
  } else if (variant === 1) {
    drawSlenderTwig(384, 595, -Math.PI * 0.5, 195, 3.8, 0);
  } else if (variant === 2) {
    drawSlenderTwig(630, 520, Math.PI + 0.32, 205, 4.0, 0);
    drawSlenderTwig(630, 520, Math.PI - 0.16, 180, 3.2, 0);
  } else {
    drawSlenderTwig(384, 608, -Math.PI * 0.5 - 0.36, 192, 3.6, 0);
    drawSlenderTwig(384, 608, -Math.PI * 0.5 + 0.36, 192, 3.6, 0);
  }

  // Exact V5 palette hierarchy
  const colShadow = '#321D2C';
  const colDark   = '#70262F';
  const colRich   = '#AB292C';
  const colScarl  = '#D94730';
  const colBright = '#E8783E';
  const colLit    = '#EAB47C';

  // Helper: fan-like botanical Momiji rosette (5-8 distinct sweeping leaves radiating like real Acer palmatum!)
  const paintRosette = (cx, cy, rad, baseAng, leafCount, fillA, fillB, tipCol, outlineA) => {
    for (let i = 0; i < leafCount; i++) {
      const fanT = leafCount > 1 ? (i / (leafCount - 1) - 0.5) : 0;
      const a = baseAng + fanT * 2.25 + (rng() - 0.5) * 0.35;
      const dist = (0.28 + rng() * 0.68) * rad;
      const lx = cx + Math.cos(a) * dist;
      const ly = cy + Math.sin(a) * dist;
      const size = (24 + rng() * 18) * (0.85 + 0.25 * (1.0 - Math.abs(fanT)));
      const fill = rng() > 0.45 ? fillA : fillB;
      drawMomijiLeaf(ctx, lx, ly, size, a + Math.PI * 0.5 + (rng() - 0.5) * 0.45, fill, tipCol, outlineA);
    }
  };

  // Tier 1: Soft deep shadow under-mass (#321D2C -> #70262F) for painterly silhouette volume (no blobby circles!)
  for (const cl of clusters) {
    paintRosette(cl.x + 8, cl.y + 12, cl.r * 0.92, cl.ang, 6, colShadow, colDark, null, 0.35);
  }

  // Tier 2: Dominant rich crimson-scarlet leaf rosettes (#70262F / #AB292C / #D94730)
  for (const cl of clusters) {
    paintRosette(cl.x, cl.y, cl.r * 0.94, cl.ang, 7, colDark, colRich, colScarl, 0.46);
    paintRosette(cl.x - 4, cl.y - 5, cl.r * 0.78, cl.ang - 0.15, 5, colRich, colScarl, null, 0.44);
  }

  // Tier 3: Sparse upper-edge moonlit maple accents (#D94730 -> #E8783E / #EAB47C ONLY on outer top tips!)
  for (const cl of clusters) {
    const isOuterLit = cl.y < 410 && rng() > 0.25;
    if (!isOuterLit) continue;
    const count = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.5 + (rng() - 0.5) * 1.65;
      const dist = (0.35 + rng() * 0.55) * cl.r;
      const lx = cl.x - 8 + Math.cos(a) * dist;
      const ly = cl.y - 10 + Math.sin(a) * dist;
      const useHighlightTip = rng() > 0.62;
      drawMomijiLeaf(
        ctx,
        lx,
        ly,
        20 + rng() * 14,
        a + Math.PI * 0.5 + (rng() - 0.5) * 0.35,
        useHighlightTip ? colScarl : colRich,
        useHighlightTip ? colLit : colBright,
        0.42
      );
    }
  }

  return canvas;
}

function paintMapleShadowCanvas() {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(6, 10, 20, 0.58)');
  g.addColorStop(0.55, 'rgba(8, 13, 24, 0.25)');
  g.addColorStop(1.0, 'rgba(8, 13, 24, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

/**
 * Smooth Three-Layer Painterly Maple Canopy Shader:
 * - Blends mesh normal with smooth dome normal to eliminate ANY dark polygon/triangle lighting creases!
 * - Backlit underside falls into deep #321D2C plum-indigo shadow; moon-facing upper rim catches silver-apricot sheen;
 * - Strictly localized lantern bounce ONLY on lower boughs right next to lit lanterns — NEVER uniform glowing trees!
 */
function createMapleFoliageMaterial(map, sharedUniforms, toneBias = 1.0, shadowDepth = 0.0) {
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: false,
    alphaTest: 0.44,
    uniforms: {
      uMap: { value: map },
      uTime: sharedUniforms.uTime,
      uLanterns: sharedUniforms.uLanterns,
      uMoonDir: sharedUniforms.uMoonDir,
      uToneBias: { value: toneBias },
      uShadowDepth: { value: shadowDepth },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorld, vNormal, vSmoothNorm;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        // Smooth outward dome normal prevents sharp triangular quad shading breaks
        vec3 localDome = normalize(vec3(position.x * 4.5, 0.85, position.z * 4.5));
        vSmoothNorm = normalize(mat3(modelMatrix) * localDome);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      uniform vec4 uLanterns[${MAX_LANTERNS}];
      uniform vec3 uMoonDir;
      uniform float uToneBias, uShadowDepth;
      varying vec2 vUv;
      varying vec3 vWorld, vNormal, vSmoothNorm;
      ${glslNoise}

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.44) discard;

        vec3 fn = normalize(gl_FrontFacing ? vNormal : -vNormal);
        vec3 n = normalize(mix(fn, normalize(vSmoothNorm), 0.72));
        float moonDot = dot(n, normalize(uMoonDir));
        float upLift = clamp((vWorld.y - 0.04) / 0.24, 0.0, 1.0);

        // Deep #321D2C nocturnal plum-indigo shadow vs rich crimson moonlit exterior (ZERO neon orange glow!)
        float directLit = smoothstep(-0.24, 0.76, moonDot) * (0.30 + 0.70 * upLift) * (1.0 - uShadowDepth * 0.45);
        vec3 base = tex.rgb * uToneBias;
        vec3 shadowCol = mix(base * vec3(0.28, 0.20, 0.34), vec3(0.196, 0.114, 0.173) * 0.72, 0.34);
        vec3 litCol = base * vec3(1.18, 0.96, 0.86);
        vec3 col = mix(shadowCol, litCol, directLit);

        // Restrained cool silver-apricot moonlight edge highlight strictly on outer moon-facing crest
        float viewRim = 1.0 - max(0.0, abs(dot(n, normalize(cameraPosition - vWorld))));
        float moonRim = smoothstep(0.26, 0.86, moonDot) * smoothstep(0.24, 0.88, viewRim) * upLift * (1.0 - uShadowDepth * 0.7);
        col += vec3(0.76, 0.62, 0.56) * moonRim * 0.36;

        // Strictly localized warm amber light from nearby lit shrine lanterns
        vec3 lanternBounce = vec3(0.0);
        for (int i = 0; i < ${MAX_LANTERNS}; i++) {
          vec4 L = uLanterns[i];
          if (L.w <= 0.01) continue;
          float d = length(vWorld.xz - L.xy);
          float hFall = exp(-max(0.0, vWorld.y - L.z) * 5.2);
          float glow = exp(-d * d / 0.018) * hFall * L.w;
          lanternBounce += vec3(1.25, 0.58, 0.18) * glow;
        }
        col += base * lanternBounce * 1.15;

        col *= 1.0 + (hash21(floor(vWorld.xz * 780.0)) - 0.5) * 0.038;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function createMapleBarkMaterial(map, sharedUniforms) {
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uLanterns: sharedUniforms.uLanterns,
      uMoonDir: sharedUniforms.uMoonDir,
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorld, vNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      uniform vec4 uLanterns[${MAX_LANTERNS}];
      uniform vec3 uMoonDir;
      varying vec2 vUv;
      varying vec3 vWorld, vNormal;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 tex = texture2D(uMap, vUv).rgb;
        float moon = smoothstep(-0.18, 0.82, dot(n, normalize(uMoonDir)));
        vec3 col = mix(tex * vec3(0.40, 0.42, 0.58), tex * vec3(1.02, 1.02, 1.12) + vec3(0.05, 0.07, 0.11), moon);
        for (int i = 0; i < ${MAX_LANTERNS}; i++) {
          vec4 L = uLanterns[i];
          if (L.w <= 0.01) continue;
          float d = length(vWorld.xz - L.xy);
          col += vec3(0.28, 0.14, 0.05) * exp(-d * d / 0.012) * L.w;
        }
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createMapleBotanicalMaterials(sharedUniforms) {
  const barkTex = new CanvasTexture(paintMapleBarkCanvas(901));
  barkTex.colorSpace = SRGBColorSpace;
  barkTex.wrapS = barkTex.wrapT = RepeatWrapping;

  const sprayTex = [0, 1, 2, 3].map((v) => {
    const t = new CanvasTexture(paintMapleSprayCanvas(911 + v * 43, v));
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });

  const shadowTex = new CanvasTexture(paintMapleShadowCanvas());
  shadowTex.colorSpace = SRGBColorSpace;

  const barkMat = createMapleBarkMaterial(barkTex, sharedUniforms);
  const foliageDeep = sprayTex.map((t) => createMapleFoliageMaterial(t, sharedUniforms, 0.74, 0.85));
  const foliageMid  = sprayTex.map((t) => createMapleFoliageMaterial(t, sharedUniforms, 0.96, 0.25));
  const foliageEdge = sprayTex.map((t) => createMapleFoliageMaterial(t, sharedUniforms, 1.08, 0.0));

  const shadowMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uMap: { value: shadowTex } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; void main() { gl_FragColor = texture2D(uMap, vUv); }`,
  });

  return {
    barkMat,
    foliageDeep,
    foliageMid,
    foliageEdge,
    shadowMat,
    textures: [barkTex, shadowTex, ...sprayTex],
  };
}

/**
 * Builds a Sculptural Mountain Japanese Red Maple (山紅葉):
 * - Curved gnarled dark trunk with flared root collar & delicate natural forking limbs
 * - Shingled, NON-COLLIDING painterly Momiji leaf spray tiers (ZERO intersecting X-plane seam triangles!)
 * - Supports 'framing' | 'overhang' | 'tall' | 'foreground_frame' postures for asymmetrical depth & painterly framing.
 */
export function buildMapleTree({
  scale = 1.0,
  seed = 1,
  leanAngle = 0,
  posture = 'framing',
  materials,
}) {
  const rng = mulberry32(seed);
  const group = new Group();
  const canopyGroup = new Group();
  group.add(canopyGroup);

  const cosL = Math.cos(leanAngle);
  const sinL = Math.sin(leanAngle);

  const isOverhang = posture === 'overhang';
  const isTall = posture === 'tall';
  const isFrame = posture === 'foreground_frame';

  const h = (isTall ? 0.185 : isFrame ? 0.165 : isOverhang ? 0.140 : 0.155) * scale;
  const rBase = (isTall ? 0.0054 : isFrame ? 0.0052 : 0.0046) * scale;
  const leanDist = (isFrame ? 0.135 : isOverhang ? 0.092 : 0.048) * scale;

  const shadow = new Mesh(new PlaneGeometry(0.17 * scale, 0.17 * scale), materials.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(cosL * leanDist * 0.42, 0.0014, sinL * leanDist * 0.42);
  group.add(shadow);

  // Sinuous calligraphic trunk tucked naturally into rocky mountain slope
  const p0 = new Vector3(-cosL * 0.008 * scale, -0.020, -sinL * 0.008 * scale);
  const p1 = new Vector3(
    cosL * leanDist * 0.24 + (rng() - 0.5) * 0.016,
    h * 0.34,
    sinL * leanDist * 0.24 + (rng() - 0.5) * 0.016
  );
  const p2 = new Vector3(
    cosL * leanDist * 0.68 + (rng() - 0.5) * 0.014,
    h * 0.68,
    sinL * leanDist * 0.68 + (rng() - 0.5) * 0.014
  );
  const p3 = new Vector3(cosL * leanDist * 1.00, h * 0.94, sinL * leanDist * 1.00);
  const trunkCurve = new CatmullRomCurve3([p0, p1, p2, p3]);
  group.add(new Mesh(makeTaperedBranchGeo(trunkCurve, rBase * 1.48, rBase * 0.18, 16, 7), materials.barkMat));

  const sprayAnchors = [];
  const mainBranches = isFrame ? 5 : isOverhang ? 5 : 4;

  for (let b = 0; b < mainBranches; b++) {
    const tSplit = 0.40 + (b / Math.max(1, mainBranches - 1)) * 0.52;
    const origin = trunkCurve.getPoint(tSplit);
    const spreadSpan = isFrame ? 0.68 : 0.96;
    const bAng = leanAngle + (b - (mainBranches - 1) * 0.5) * spreadSpan + (rng() - 0.5) * 0.34;
    const bLen = ((isFrame && b === 2 ? 0.125 : isOverhang && b === 1 ? 0.098 : 0.068 + rng() * 0.028)) * scale;
    const bRise = (isFrame ? 0.018 : isOverhang ? 0.020 : 0.030) * scale + rng() * 0.016 * scale;

    const mid = new Vector3(
      origin.x + Math.cos(bAng) * bLen * 0.54,
      origin.y + bRise * 0.72,
      origin.z + Math.sin(bAng) * bLen * 0.54
    );
    const tip = new Vector3(
      origin.x + Math.cos(bAng) * bLen,
      origin.y + bRise,
      origin.z + Math.sin(bAng) * bLen
    );
    const bCurve = new CatmullRomCurve3([origin, mid, tip]);
    const rB = rBase * (0.34 - tSplit * 0.12);
    canopyGroup.add(new Mesh(makeTaperedBranchGeo(bCurve, rB, rB * 0.22, 10, 5), materials.barkMat));

    // Staggered NON-INTERSECTING foliage pad tiers (lower deep shadow pad + upper mid/lit spray)
    sprayAnchors.push({
      pos: mid.clone().add(new Vector3(0, -0.008 * scale, 0)),
      ang: bAng,
      tier: 'deep',
      size: (0.084 + rng() * 0.020) * scale,
      tilt: 0.08,
    });
    sprayAnchors.push({
      pos: tip.clone().add(new Vector3(0, 0.005 * scale, 0)),
      ang: bAng,
      tier: b % 2 === 0 ? 'edge' : 'mid',
      size: (0.092 + rng() * 0.024) * scale,
      tilt: 0.14,
    });

    // Slender secondary fork twigs
    for (const side of [-1, 1]) {
      const fAng = bAng + side * (0.44 + rng() * 0.24);
      const fLen = bLen * (0.44 + rng() * 0.16);
      const fTip = new Vector3(
        mid.x + Math.cos(fAng) * fLen,
        mid.y + 0.010 * scale + rng() * 0.012 * scale,
        mid.z + Math.sin(fAng) * fLen
      );
      const fCurve = new CatmullRomCurve3([
        mid,
        mid.clone().lerp(fTip, 0.45).add(new Vector3(0, 0.004 * scale, 0)),
        mid.clone().lerp(fTip, 0.80),
      ]);
      canopyGroup.add(new Mesh(makeTaperedBranchGeo(fCurve, rB * 0.48, rB * 0.24, 7, 4), materials.barkMat));
      sprayAnchors.push({
        pos: fTip.clone().add(new Vector3(0, (side < 0 ? 0.006 : -0.004) * scale, 0)),
        ang: fAng,
        tier: side < 0 ? 'edge' : 'mid',
        size: (0.078 + rng() * 0.020) * scale,
        tilt: side < 0 ? 0.16 : 0.09,
      });
    }
  }

  // Sculpted crown apex cluster
  sprayAnchors.push({
    pos: p3.clone().add(new Vector3(0, 0.012 * scale, 0)),
    ang: leanAngle,
    tier: 'edge',
    size: 0.100 * scale,
    tilt: 0.10,
  });

  // Single gently arched painterly fan per anchor (strictly NO intersecting X-cross collisions!)
  for (let i = 0; i < sprayAnchors.length; i++) {
    const a = sprayAnchors[i];
    const vIdx = (i + Math.floor(rng() * 4)) % 4;
    const matList = a.tier === 'deep' ? materials.foliageDeep : a.tier === 'edge' ? materials.foliageEdge : materials.foliageMid;
    const fanGeo = makeArchedFanGeo(a.size, a.size * 0.86, 0.20);
    const fan = new Mesh(fanGeo, matList[vIdx]);
    fan.position.copy(a.pos);
    fan.rotation.set(
      a.tilt + (rng() - 0.5) * 0.14,
      a.ang + (rng() - 0.5) * 0.55,
      (rng() - 0.5) * 0.14
    );
    canopyGroup.add(fan);
  }

  return { group, canopyGroup, burstOrigin: p3.clone() };
}
