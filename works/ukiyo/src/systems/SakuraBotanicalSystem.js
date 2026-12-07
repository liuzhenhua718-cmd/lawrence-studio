import {
  CanvasTexture, CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';
import { makeArchedFanGeo, makeTaperedBranchGeo } from './BotanicalSystem.js';
import { createWoodblockMaterial } from './WoodblockMaterial.js';
import { mulberry32 } from '../utils/random.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/**
 * Calligraphic Japanese Shin-Hanga cherry bark (山桜樹皮):
 * Deep ink-brown weathered bark with fine horizontal lenticels & woodblock fissures.
 */
function paintSakuraBarkCanvas(seed = 801) {
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(128, 256);
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0.0, '#2c201c');
  g.addColorStop(0.32, '#4a3830');
  g.addColorStop(0.68, '#5c463c');
  g.addColorStop(1.0, '#281d1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 34; i++) {
    const y = rng() * 256;
    const x = rng() * 116;
    const w = 10 + rng() * 26;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(20, 14, 12, 0.55)' : 'rgba(136, 114, 100, 0.30)';
    ctx.fillRect(x, y, w, 1.5 + rng() * 1.4);
  }
  for (let i = 0; i < 16; i++) {
    const x = rng() * 128;
    ctx.strokeStyle = 'rgba(18, 12, 10, 0.44)';
    ctx.lineWidth = 1.0 + rng() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 14, 85, x + (rng() - 0.5) * 14, 170, x + (rng() - 0.5) * 10, 256);
    ctx.stroke();
  }
  return canvas;
}

/**
 * Crisp Japanese Shin-Hanga 5-petal sakura blossom with authentic petal notch,
 * delicate sumi-sepia woodblock keyline & warm golden-crimson stamen heart!
 */
function drawShinHangaBlossom(ctx, x, y, r, rot, fillCol, outlineAlpha = 0.52, centerCol = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = `rgba(54, 34, 38, ${outlineAlpha})`;
  ctx.lineWidth = Math.max(0.85, r * 0.095);
  ctx.lineJoin = 'round';
  for (let p = 0; p < 5; p++) {
    ctx.save();
    ctx.rotate((p / 5) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.40, -r * 0.32, -r * 0.38, -r * 0.90, -r * 0.08, -r * 0.98);
    ctx.lineTo(0, -r * 0.80);
    ctx.lineTo(r * 0.08, -r * 0.98);
    ctx.bezierCurveTo(r * 0.38, -r * 0.90, r * 0.40, -r * 0.32, 0, 0);
    ctx.closePath();
    ctx.fill();
    if (outlineAlpha > 0.05) ctx.stroke();
    ctx.restore();
  }
  if (centerCol) {
    ctx.fillStyle = centerCol;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c468';
    for (let s = 0; s < 5; s++) {
      const sa = (s / 5) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * r * 0.25, Math.sin(sa) * r * 0.25, Math.max(0.65, r * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * 512x512 Japanese Shin-Hanga Blossom Spray Atlas (6 asymmetric variants):
 * Inspired directly by Hasui (Kintai Bridge), Shinsui & Shiro Kasamatsu woodblock prints:
 * - Slender ink-black crooked woodblock twigs weaving clearly through open airy negative space
 * - 4-tier tonal depth: mauve-plum deep shadow blossoms (#9C6F86) -> rose mid-shadow (#DF96AA)
 *   -> luminous spring pink (#F9CAD6) -> crisp sunlit blush-white (#FFF1F4)
 */
function paintSakuraSprayCanvas(seed = 811, variant = 0) {
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  const twigTips = [];
  const drawTwig = (x0, y0, ang, len, width, depth) => {
    const bend = (rng() - 0.5) * 0.48;
    const xm = x0 + Math.cos(ang + bend) * len * 0.52;
    const ym = y0 + Math.sin(ang + bend) * len * 0.52;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;

    ctx.strokeStyle = depth === 0 ? 'rgba(42, 30, 28, 0.94)' : 'rgba(54, 38, 36, 0.86)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(xm, ym, x1, y1);
    ctx.stroke();

    if (depth >= 1) twigTips.push({ x: xm, y: ym, r: 30 + rng() * 24, depth });
    if (depth >= 2 || len < 34) {
      twigTips.push({ x: x1, y: y1, r: 38 + rng() * 32, depth });
      return;
    }
    const forks = (variant === 2 && depth === 0) ? 3 : 2;
    for (let f = 0; f < forks; f++) {
      const tSpread = forks === 3 ? (f - 1) * 0.60 : (f === 0 ? -1 : 1) * (0.40 + rng() * 0.36);
      drawTwig(x1, y1, ang + tSpread, len * (0.58 + rng() * 0.16), width * 0.62, depth + 1);
    }
  };

  if (variant === 0) {
    drawTwig(110, 320, -0.34, 155, 4.0, 0);
    drawTwig(110, 320,  0.14, 148, 3.6, 0);
    drawTwig(195, 290, -0.62, 108, 2.8, 1);
  } else if (variant === 1) {
    drawTwig(205, 368, -Math.PI * 0.5 + 0.24, 144, 3.8, 0);
    drawTwig(205, 368, -Math.PI * 0.5 + 0.72, 128, 3.2, 0);
    drawTwig(205, 354, -Math.PI * 0.5 - 0.36, 98, 2.8, 1);
  } else if (variant === 2) {
    drawTwig(256, 362, -Math.PI * 0.5, 122, 3.8, 0);
  } else if (variant === 3) {
    drawTwig(260, 372, -Math.PI * 0.5 - 0.48, 124, 3.2, 0);
    drawTwig(260, 372, -Math.PI * 0.5 + 0.48, 126, 3.2, 0);
  } else if (variant === 4) {
    drawTwig(400, 322, Math.PI + 0.32, 152, 3.8, 0);
    drawTwig(400, 322, Math.PI - 0.18, 142, 3.4, 0);
  } else {
    drawTwig(256, 390, -Math.PI * 0.5 - 0.28, 134, 3.6, 0);
    drawTwig(256, 390, -Math.PI * 0.5 + 0.32, 136, 3.6, 0);
  }

  const mauveShadow = ['#985a78', '#b06d8c', '#c6829e'];
  const roseMid     = ['#e88ca8', '#f2a4bc', '#f8b8cc'];
  const sakuraMain  = ['#ffd0df', '#ffdae6', '#fcc6d6'];
  const sunlitTip   = ['#fff8fa', '#ffffff', '#ffedf2'];

  const density = variant === 3 ? 0.92 : 1.16;

  for (const tip of twigTips) {
    if (tip.depth === 2 && rng() > 0.72) continue;
    const g = ctx.createRadialGradient(tip.x + 7, tip.y + 8, 4, tip.x + 7, tip.y + 8, tip.r * 1.10);
    g.addColorStop(0.0, 'rgba(172, 108, 138, 0.56)');
    g.addColorStop(0.62, 'rgba(232, 162, 186, 0.28)');
    g.addColorStop(1.0, 'rgba(232, 162, 186, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tip.x + 7, tip.y + 8, tip.r * 1.10, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const tip of twigTips) {
    const n = Math.max(4, Math.floor((6 + rng() * 5) * density));
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.pow(rng(), 0.70) * tip.r * 0.92;
      const x = tip.x + Math.cos(a) * d + 5;
      const y = tip.y + Math.sin(a) * d + 6;
      const rad = 9.0 + rng() * 8.5;
      drawShinHangaBlossom(ctx, x, y, rad, rng() * Math.PI * 2, mauveShadow[Math.floor(rng() * mauveShadow.length)], 0.42, null);
    }
  }

  for (const tip of twigTips) {
    const n = Math.max(6, Math.floor((10 + rng() * 6) * density));
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.pow(rng(), 0.74) * tip.r * 0.94;
      const x = tip.x + Math.cos(a) * d;
      const y = tip.y + Math.sin(a) * d - 2;
      const rad = 8.5 + rng() * 8.5;
      const pal = rng() > 0.42 ? sakuraMain : roseMid;
      drawShinHangaBlossom(ctx, x, y, rad, rng() * Math.PI * 2, pal[Math.floor(rng() * pal.length)], 0.56, rng() > 0.34 ? '#b8425e' : '#d89b44');
    }
  }

  for (const tip of twigTips) {
    const n = Math.max(4, Math.floor((7 + rng() * 4) * density));
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.pow(rng(), 0.78) * tip.r * 0.80;
      const x = tip.x - 7 + Math.cos(a) * d;
      const y = tip.y - 7 + Math.sin(a) * d;
      const rad = 7.5 + rng() * 7.5;
      drawShinHangaBlossom(ctx, x, y, rad, rng() * Math.PI * 2, sunlitTip[Math.floor(rng() * sunlitTip.length)], 0.50, rng() > 0.42 ? '#c44d68' : null);
    }

    for (let b = 0; b < 3; b++) {
      const a = rng() * Math.PI * 2;
      const bx = tip.x + Math.cos(a) * (tip.r * (0.76 + rng() * 0.24));
      const by = tip.y + Math.sin(a) * (tip.r * (0.76 + rng() * 0.24));
      ctx.fillStyle = '#c4526d';
      ctx.strokeStyle = 'rgba(54, 28, 32, 0.72)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(bx, by, 4.4, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (rng() > 0.50) {
      const a = rng() * Math.PI * 2;
      const lx = tip.x + Math.cos(a) * tip.r * 0.74;
      const ly = tip.y + Math.sin(a) * tip.r * 0.74;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a + 0.4);
      ctx.fillStyle = '#7ba854';
      ctx.strokeStyle = 'rgba(38, 56, 30, 0.62)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.6, 2.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  return canvas;
}

/**
 * Delicate hanging Shidare-zakura (枝垂れ桜) blossom garlands with fine ink stems.
 */
function paintWeepingSakuraCurtainCanvas(seed = 831) {
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);

  const strandCount = 5;
  const cols = ['#f9cad6', '#fff2f4', '#eaabb9', '#c88098', '#fcd4df'];
  for (let s = 0; s < strandCount; s++) {
    const baseX = 34 + (s / (strandCount - 1)) * 188 + (rng() - 0.5) * 16;
    const len = 260 + rng() * 180;
    const sway = (rng() - 0.5) * 28;

    ctx.strokeStyle = 'rgba(66, 48, 44, 0.65)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(baseX, 8);
    ctx.quadraticCurveTo(baseX + sway * 0.5, len * 0.52, baseX + sway, len);
    ctx.stroke();

    const blossoms = 15 + Math.floor(rng() * 9);
    for (let i = 0; i < blossoms; i++) {
      const t = i / blossoms;
      const inv = 1 - t;
      const x = baseX + sway * (t * t * 0.55 + t * 0.45) + (rng() - 0.5) * (15 * inv + 4);
      const y = 14 + t * len;
      const rad = (5.4 + rng() * 5.8) * (0.45 + 0.65 * inv);
      drawShinHangaBlossom(ctx, x, y, rad, rng() * Math.PI * 2, cols[Math.floor(rng() * cols.length)], 0.44, rng() > 0.55 ? '#b8425e' : null);
    }
  }
  return canvas;
}

/**
 * Grounded Sunlit Tree Canopy Shadow + Delicate Scattered Petals.
 */
function paintTreeCanopyShadowCanvas(seed = 841) {
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const blobs = [
    { x: 140, y: 138, r: 80, a: 0.16 },
    { x: 118, y: 126, r: 58, a: 0.13 },
    { x: 158, y: 146, r: 54, a: 0.12 },
    { x: 128, y: 152, r: 50, a: 0.11 },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r);
    g.addColorStop(0.0, `rgba(74, 86, 78, ${b.a})`);
    g.addColorStop(0.62, `rgba(88, 96, 84, ${b.a * 0.50})`);
    g.addColorStop(1.0, 'rgba(88, 96, 84, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const rootG = ctx.createRadialGradient(124, 128, 2, 124, 128, 20);
  rootG.addColorStop(0.0, 'rgba(44, 38, 34, 0.44)');
  rootG.addColorStop(0.6, 'rgba(58, 52, 46, 0.18)');
  rootG.addColorStop(1.0, 'rgba(58, 52, 46, 0.0)');
  ctx.fillStyle = rootG;
  ctx.beginPath();
  ctx.arc(124, 128, 20, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 40; i++) {
    const a = rng() * Math.PI * 2;
    const d = 14 + Math.pow(rng(), 0.72) * 82;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(250, 212, 222, 0.80)' : 'rgba(232, 166, 184, 0.74)';
    ctx.beginPath();
    ctx.ellipse(134 + Math.cos(a) * d, 134 + Math.sin(a) * d, 3.0, 1.5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

export function createSakuraBotanicalMaterials() {
  const mkSprayTex = (seed, variant) => {
    const tex = new CanvasTexture(paintSakuraSprayCanvas(seed, variant));
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const fanTexA = mkSprayTex(811, 0);
  const fanTexB = mkSprayTex(812, 1);
  const fanTexC = mkSprayTex(813, 2);
  const fanTexD = mkSprayTex(814, 3);
  const fanTexE = mkSprayTex(815, 4);
  const fanTexF = mkSprayTex(816, 5);

  const weepTex = new CanvasTexture(paintWeepingSakuraCurtainCanvas(831));
  weepTex.colorSpace = SRGBColorSpace;
  weepTex.needsUpdate = true;

  const barkTex = new CanvasTexture(paintSakuraBarkCanvas(801));
  barkTex.colorSpace = SRGBColorSpace;
  barkTex.wrapS = RepeatWrapping;
  barkTex.wrapT = RepeatWrapping;
  barkTex.repeat.set(1, 3);
  barkTex.needsUpdate = true;

  const shadowTex = new CanvasTexture(paintTreeCanopyShadowCanvas(841));
  shadowTex.colorSpace = SRGBColorSpace;
  shadowTex.needsUpdate = true;

  return {
    textures: [fanTexA, fanTexB, fanTexC, fanTexD, fanTexE, fanTexF, weepTex, barkTex, shadowTex],
    bark: createWoodblockMaterial(0x46342c, {
      inkHex: 0x1a1210,
      shadowHex: 0x261a16,
      highlightHex: 0x745d50,
      inkStrength: 0.42,
      paperStrength: 0.035,
      map: barkTex,
      mapWeight: 0.90,
      brushMode: 1,
      bokashiStrength: 0.04,
    }),
    blossomFans: [fanTexA, fanTexB, fanTexC, fanTexD, fanTexE, fanTexF].map((tex) => createWoodblockMaterial(0xffffff, {
      inkHex: 0x522e3a,
      shadowHex: 0xb67d96,
      highlightHex: 0xffffff,
      emissiveHex: 0xffd6e2,
      emissiveIntensity: 0.16,
      inkStrength: 0.012,
      paperStrength: 0.02,
      map: tex,
      alphaTest: 0.22,
      doubleSide: true,
      brushMode: 3,
      bokashiStrength: 0.02,
    })),
    weepingCurtain: createWoodblockMaterial(0xffffff, {
      inkHex: 0x522e3a,
      shadowHex: 0xbc829b,
      highlightHex: 0xffffff,
      emissiveHex: 0xffd6e2,
      emissiveIntensity: 0.15,
      inkStrength: 0.01,
      paperStrength: 0.02,
      map: weepTex,
      alphaTest: 0.20,
      doubleSide: true,
      brushMode: 3,
      bokashiStrength: 0.02,
    }),
    canopyShadowMat: new MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  };
}

/**
 * Slender Calligraphic Shin-Hanga Japanese Cherry Tree (6 distinct postures):
 * Fine dark-ink tapering branches, multi-tier independent 5-petal blossom clusters,
 * and sweeping waterside boughs reaching far over the clear celadon pond!
 */
export function buildSakuraTree({
  scale = 1.0,
  seed = 1,
  leanAngle = 0,
  posture = 'spreading',
  materials,
}) {
  const rng = mulberry32(seed * 317 + 29);
  const group = new Group();
  const canopyGroup = new Group();
  const weepingFronds = [];

  const shadowPlane = new Mesh(new PlaneGeometry(0.135 * scale, 0.135 * scale), materials.canopyShadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.0014;
  group.add(shadowPlane);

  const lx = Math.cos(leanAngle);
  const lz = Math.sin(leanAngle);

  const isReach = posture === 'lean_over_water';
  const isOver  = posture === 'overhanging' || isReach;
  const isTall  = posture === 'tall_grove';
  const isWeep  = posture === 'weeping';
  const isTwin  = posture === 'double_trunk';

  const trunkH = (isTall ? 0.108 : isReach ? 0.066 : isOver ? 0.072 : isWeep ? 0.088 : 0.082) * scale;
  const reach  = (isReach ? 0.068 : isOver ? 0.056 : isWeep ? 0.034 : isTall ? 0.018 : 0.028) * scale;

  const trunkCurve = new CatmullRomCurve3([
    new Vector3(-lx * 0.004 * scale, -0.008, -lz * 0.004 * scale),
    new Vector3(lx * reach * 0.28 + (rng() - 0.5) * 0.009 * scale, trunkH * 0.36, lz * reach * 0.28 + (rng() - 0.5) * 0.009 * scale),
    new Vector3(lx * reach * 0.72 + (rng() - 0.5) * 0.010 * scale, trunkH * 0.70, lz * reach * 0.72 + (rng() - 0.5) * 0.010 * scale),
    new Vector3(lx * reach * 1.00, trunkH * 0.96, lz * reach * 1.00),
  ]);
  const rBase = (isReach ? 0.0056 : isOver ? 0.0052 : 0.0046) * scale;
  const trunk = new Mesh(makeTaperedBranchGeo(trunkCurve, rBase * 1.38, 0.0012 * scale, 14, 7), materials.bark);
  group.add(trunk);

  if (isTwin || seed % 5 === 0) {
    const subAz = leanAngle + (seed % 2 === 0 ? 1.15 : -1.15);
    const subReach = 0.038 * scale;
    const subCurve = new CatmullRomCurve3([
      new Vector3(0, 0.004 * scale, 0),
      new Vector3(Math.cos(subAz) * subReach * 0.5, trunkH * 0.44, Math.sin(subAz) * subReach * 0.5),
      new Vector3(Math.cos(subAz) * subReach, trunkH * 0.78, Math.sin(subAz) * subReach),
    ]);
    group.add(new Mesh(makeTaperedBranchGeo(subCurve, rBase * 0.68, 0.0010 * scale, 10, 6), materials.bark));
  }

  const branchCount = isReach ? 7 : isOver ? 6 : isTall ? 6 : 7;
  const sprayAnchors = [];

  for (let i = 0; i < branchCount; i++) {
    const startT = 0.36 + (i / branchCount) * 0.58;
    const p0 = trunkCurve.getPoint(startT);
    const baseAz = isOver
      ? leanAngle + ((i / (branchCount - 1)) - 0.5) * (isReach ? 1.65 : 2.15) + (rng() - 0.5) * 0.28
      : (i / branchCount) * Math.PI * 2 + rng() * 0.75;
    const aligned = Math.abs(Math.atan2(Math.sin(baseAz - leanAngle), Math.cos(baseAz - leanAngle))) < 0.95;
    const bLen = (isReach && aligned
      ? (0.068 + rng() * 0.026)
      : isOver && aligned
        ? (0.058 + rng() * 0.026)
        : (0.044 + rng() * 0.028)) * scale;
    const bRise = (isTall ? (0.024 + rng() * 0.020) : isReach ? (0.002 + rng() * 0.014) : isOver ? (0.006 + rng() * 0.016) : (0.012 + rng() * 0.018)) * scale;

    const pMid = new Vector3(
      p0.x + Math.cos(baseAz) * bLen * 0.52,
      p0.y + bRise * 0.65 + 0.006 * scale,
      p0.z + Math.sin(baseAz) * bLen * 0.52
    );
    const pEnd = new Vector3(
      p0.x + Math.cos(baseAz) * bLen,
      p0.y + bRise,
      p0.z + Math.sin(baseAz) * bLen
    );
    const limbCurve = new CatmullRomCurve3([p0, pMid, pEnd]);
    const limb = new Mesh(makeTaperedBranchGeo(limbCurve, 0.0020 * scale, 0.00050 * scale, 9, 6), materials.bark);
    canopyGroup.add(limb);

    const forkAz = baseAz + (i % 2 === 0 ? 1 : -1) * (0.48 + rng() * 0.34);
    const forkLen = bLen * (0.42 + rng() * 0.16);
    const pFork = new Vector3(
      pMid.x + Math.cos(forkAz) * forkLen,
      pMid.y + (0.006 + rng() * 0.014) * scale,
      pMid.z + Math.sin(forkAz) * forkLen
    );
    const forkCurve = new CatmullRomCurve3([pMid, pMid.clone().lerp(pFork, 0.55).add(new Vector3(0, 0.004 * scale, 0)), pFork]);
    canopyGroup.add(new Mesh(makeTaperedBranchGeo(forkCurve, 0.0012 * scale, 0.00040 * scale, 6, 5), materials.bark));

    // Anchor blossom sprays along both mid-branch & branch tips so NO bare horizontal stick floats unleafed!
    sprayAnchors.push({ pos: pEnd.clone().lerp(pMid, 0.14), w: 0.074 + rng() * 0.028, d: 0.062 + rng() * 0.024, dome: 0.15 + rng() * 0.06 });
    sprayAnchors.push({ pos: pMid.clone().lerp(pEnd, 0.25), w: 0.060 + rng() * 0.022, d: 0.052 + rng() * 0.020, dome: 0.14 + rng() * 0.05 });
    if (i % 2 === 0 || isReach) {
      sprayAnchors.push({ pos: pFork.clone().lerp(pMid, 0.16), w: 0.062 + rng() * 0.022, d: 0.052 + rng() * 0.020, dome: 0.14 + rng() * 0.05 });
    }
  }

  sprayAnchors.forEach((a, idx) => {
    const fanMat = materials.blossomFans[(idx * 5 + seed * 3) % materials.blossomFans.length];
    const spray = new Mesh(makeArchedFanGeo(a.w * scale, a.d * scale, a.dome), fanMat);
    spray.position.copy(a.pos);
    spray.position.y += (0.002 + (idx % 3) * 0.002) * scale;
    spray.rotation.set((rng() - 0.5) * 0.28, rng() * Math.PI * 2, (rng() - 0.5) * 0.28);
    canopyGroup.add(spray);
  });

  // Always crown the apex of every tree (including lean_over_water!) so trunks never look bare at the crown
  const apex = trunkCurve.getPoint(1.0);
  const crownA = new Mesh(makeArchedFanGeo(0.078 * scale, 0.064 * scale, 0.17), materials.blossomFans[(seed + 2) % materials.blossomFans.length]);
  crownA.position.set(apex.x + lx * 0.012 * scale, apex.y + 0.010 * scale, apex.z + lz * 0.012 * scale);
  crownA.rotation.set(0.08, rng() * Math.PI * 2, -0.06);
  canopyGroup.add(crownA);

  if (isWeep || isReach) {
    const frondGeo = new PlaneGeometry(0.030 * scale, (isWeep ? 0.064 : 0.042) * scale, 3, 6);
    const fPos = frondGeo.attributes.position;
    const hLen = (isWeep ? 0.064 : 0.042) * scale;
    for (let i = 0; i < fPos.count; i++) {
      const fy = fPos.getY(i);
      const t = 0.5 - fy / hLen;
      fPos.setY(i, -t * hLen);
      fPos.setZ(i, Math.sin(t * Math.PI) * 0.0045 * scale);
    }
    frondGeo.computeVertexNormals();

    const fCount = isWeep ? 5 : 3;
    for (let i = 0; i < fCount; i++) {
      const anchor = sprayAnchors[i % sprayAnchors.length];
      const frond = new Mesh(frondGeo, materials.weepingCurtain);
      frond.position.set(anchor.pos.x, anchor.pos.y + 0.002 * scale, anchor.pos.z);
      frond.rotation.y = (i / fCount) * Math.PI + rng() * 0.5;
      canopyGroup.add(frond);
      weepingFronds.push({ mesh: frond, phase: rng() * Math.PI * 2 });
    }
  }

  group.add(canopyGroup);
  return { group, canopyGroup, weepingFronds, burstOrigin: trunkCurve.getPoint(0.85) };
}
