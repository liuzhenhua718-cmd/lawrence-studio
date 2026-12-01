import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CubicBezierCurve,
  Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, EdgesGeometry, Float32BufferAttribute, Group,
  InstancedBufferAttribute, InstancedMesh,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry,
  ShapeUtils, SRGBColorSpace, SphereGeometry, TubeGeometry, Vector2, Vector3
} from 'three';
import { mulberry32 } from '../utils/random.js';

const INK = '#0c2238';
const PAPER = '#f2ead7';
const TAU = Math.PI * 2;

function paintTexture(textures, width, paint, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.scale(width, height);
  ctx.lineCap = ctx.lineJoin = 'round';
  paint(ctx);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  textures.add(texture);
  return texture;
}

function fibers(ctx, seed, count) {
  const rng = mulberry32(seed);
  ctx.save();
  // Draw fibers only where the printing block has deposited pigment.
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < count; i++) {
    const x = rng();
    const y = rng();
    ctx.strokeStyle = i % 3 ? 'rgba(244,226,185,.14)' : 'rgba(48,39,34,.13)';
    ctx.lineWidth = .00055 + rng() * .0007;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + .002, y - .001, x + .002 + rng() * .009, y + (rng() - .5) * .006);
    ctx.stroke();
  }
  ctx.restore();
}

export function createWaveWoodblockTexture(textures) {
  return paintTexture(textures, 1024, (ctx) => {
    const rng = mulberry32(411);
    ctx.fillStyle = '#e0e9e4';
    ctx.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 290; i++) {
      const y = rng();
      const x = -.14 + rng();
      const length = .04 + rng() ** 1.45 * .67;
      const width = .00055 + rng() ** 2 * .0025;
      ctx.fillStyle = i % 3 ? 'rgba(47,83,114,.21)' : 'rgba(255,250,228,.48)';
      ctx.beginPath();
      for (const side of [-1, 1]) {
        for (let j = 0; j <= 28; j++) {
          const t = (side < 0 ? j : 28 - j) / 28;
          const u = x + length * t;
          const groove = y + .018 * Math.sin(u * 11 + y * 25) + .009 * Math.sin(u * 27 + y * 19);
          ctx.lineTo(u, groove + side * width * Math.sin(Math.PI * t));
        }
      }
      ctx.fill();
    }
    fibers(ctx, 444, 11000);
  });
}

function createPineTexture(textures) {
  return paintTexture(textures, 512, (ctx) => {
    const rng = mulberry32(84);
    const colors = [INK, '#23454b', '#355953', '#597763', '#78927a'];
    for (let i = 0; i < 35; i++) {
      const x = .095 + .81 * (i + rng()) / 35;
      const y = .59 + .08 * Math.sin(i * 1.34) - .20 * Math.sin(Math.PI * x) + rng() * .15;
      const fan = -.78 + 1.54 * x + .66 * (rng() - .5);
      const reach = .115 + rng() * .16;
      for (let j = 0; j < 26; j++) {
        const arc = fan + (j / 25 - .5) * 2.48;
        const len = reach * (.30 + .69 * rng());
        const dx = Math.sin(arc) * len * .59;
        const dy = Math.cos(arc) * len;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + dx * .38, y - dy * .74, x + dx, y - dy);
        ctx.lineWidth = .0018 + .0019 * rng();
        ctx.strokeStyle = colors[(j + i * 3) % colors.length];
        ctx.stroke();
      }
      ctx.fillStyle = '#523d2d';
      ctx.fillRect(x - .003, y - .005, .006, .019);
    }
    fibers(ctx, 63, 2400);
  });
}

function createRockTexture(textures) {
  return paintTexture(textures, 1024, (ctx) => {
    const rng = mulberry32(219);
    const strata = (x, y) => y + .064 * Math.sin(TAU * x) + .025 * Math.sin(TAU * 3 * x + y * 4)
      + .010 * Math.sin(TAU * 8 * x + .53);
    const wash = ctx.createLinearGradient(0, .94, 0, .03);
    wash.addColorStop(0, '#344d61');
    wash.addColorStop(.38, '#5b6d70');
    wash.addColorStop(.60, '#8f7c61');
    wash.addColorStop(.83, '#c2a373');
    wash.addColorStop(1, '#d1b68d');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 116; i++) {
      const y = i / 113;
      const x = -.16 + rng();
      const len = .09 + rng() * .49;
      const tint = i % 8 === 0 ? '#465c49' : i % 5 === 0 ? '#e0c6a2' : INK;
      ctx.strokeStyle = tint;
      ctx.globalAlpha = .24 + rng() * .43;
      ctx.lineWidth = .0008 + rng() ** 2 * .0030;
      for (const offset of [-1, 0, 1]) {
        ctx.beginPath();
        for (let j = 0; j <= 36; j++) {
          const u = x + len * j / 36;
          ctx.lineTo(u + offset, strata(u, y) + .002 * Math.sin(101 * u + i * .8));
        }
        ctx.stroke();
      }
    }
    for (let i = 0; i < 490; i++) {
      const x = rng(), y = rng();
      const len = .008 + rng() ** 2 * .044;
      ctx.strokeStyle = i % 3 ? '#24394a' : '#d2b88a';
      ctx.globalAlpha = .13 + rng() * .39;
      ctx.lineWidth = .0007 + rng() * .0013;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - len * .25, y + len * .52, x - len * .62, y + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    fibers(ctx, 325, 10500);
  });
}

function createWoodTexture(textures) {
  return paintTexture(textures, 512, (ctx) => {
    const rng = mulberry32(785);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 96; i++) {
      const y = rng(), x = rng() - .22, length = .19 + rng() * .73;
      ctx.strokeStyle = i % 4 ? 'rgba(83,51,26,.28)' : 'rgba(118,85,54,.52)';
      ctx.lineWidth = .0014 + rng() * .004;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + length * .32, y + .032 * Math.sin(i),
        x + length * .61, y - .058 * Math.cos(i), x + length, y - .015);
      ctx.stroke();
    }
    fibers(ctx, 786, 4600);
  });
}

function createSurfaceFoam(textures, isWake) {
  return paintTexture(textures, 512, (ctx) => {
    const rng = mulberry32(isWake ? 725 : 234);
    for (let i = 0; i < (isWake ? 54 : 128); i++) {
      const a = rng() * TAU;
      const start = .07 + rng() * .77;
      const radius = .23 + .22 * rng() ** 1.8;
      const length = .019 + rng() ** 1.4 * (isWake ? .31 : .73);
      const direction = i % 2 ? 1 : -1;
      ctx.beginPath();
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        const angle = a + length * t;
        const r = radius * (1 + .039 * Math.sin(angle * 13) + .027 * Math.sin(angle * 23 + .5));
        const u = start + length * t;
        const v = .5 + direction * ((.055 + radius * .45) * (.18 + u ** .62)
          + .023 * Math.sin(u * 25 + i));
        ctx.lineTo(isWake ? u : .5 + Math.cos(angle) * r,
          isWake ? v : .5 + Math.sin(angle) * r);
      }
      ctx.globalAlpha = .36 + rng() * .61;
      ctx.strokeStyle = i % 5 ? PAPER : '#9dbdc7';
      ctx.lineWidth = .0022 + rng() ** 1.8 * .009;
      ctx.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const a = rng() * TAU, r = .26 + rng() * .20;
      const u = .04 + rng() * .89;
      const side = i % 2 ? 1 : -1;
      ctx.fillStyle = i % 4 ? PAPER : '#91aebd';
      ctx.globalAlpha = .25 + rng() * .62;
      ctx.beginPath();
      const size = .0008 + rng() ** 2 * .0045;
      ctx.ellipse(isWake ? u : .5 + Math.cos(a) * r,
        isWake ? .5 + side * (.06 + rng() * .28 * u) : .5 + Math.sin(a) * r,
        size * 1.7, size, isWake ? 0 : a + Math.PI / 2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function createBreakerPrint(textures) {
  return paintTexture(textures, 512, (ctx) => {
    const rng = mulberry32(517);
    for (let i = 0; i < 128; i++) {
      const x = .05 + .85 * rng(), y = .25 + .52 * rng();
      const len = .008 + .075 * rng() ** 2;
      const sweep = .036 * Math.sin(x * 19 + y * 3);
      ctx.globalAlpha = (.26 + .52 * rng()) * Math.sin(Math.PI * x);
      ctx.strokeStyle = i % 3 ? PAPER : '#9ebfcd';
      ctx.lineWidth = .002 + rng() ** 2 * .015;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + len * .41, y + sweep, x + len * .79, y + sweep - len * .46,
        x + len, y - len * .33);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

function createHokusaiWaveTexture(textures, variant, seed) {
  return paintTexture(textures, 2048, (ctx) => {
    ctx.scale(1 / 2048, 1 / 1024);
    const rng = mulberry32(seed);
    const W = 2048, H = 1024;
    const ink = '#092242';
    const deepIndigo = '#0d315c';
    const prussian = '#1a4f82';
    const lightBlue = '#5c93b4';
    const paleCyan = '#c4ded8';
    const ivory = '#f7f2e3';

    const isHero = variant === 'hero';
    const isMid = variant === 'mid';
    const scaleY = isHero ? 1.0 : isMid ? 0.82 : 0.66;
    const baseY = 990;
    const topY = baseY - (baseY - 78) * scaleY;

    // Helper: collect claw geometry (lobes + hooked talons) so we can fill as ONE unified woodblock mass
    // and then stroke crisp exterior Hokusai hooks + C-scrolls without ugly interior stamp seams.
    function buildClawSpecs(points, offsetX = 0, offsetY = 0, scale = 1) {
      const specs = [];
      for (const [cx, cy, r0, ang, dir] of points) {
        const r = r0 * scale;
        const count = 4 + Math.floor(rng() * 3);
        const talons = [];
        for (let f = 0; f < count; f++) {
          const frac = count === 1 ? 0 : f / (count - 1) - 0.5;
          const baseA = frac * 1.15 + (rng() - 0.5) * 0.22;
          const len = r * (0.72 + (1 - Math.abs(frac)) * 0.62 + rng() * 0.34);
          const w = r * (0.24 + rng() * 0.12);
          const hook = dir * len * (0.44 + rng() * 0.30);
          talons.push({ baseA, len, w, hook });
        }
        specs.push({ x: cx + offsetX, y: cy + offsetY, r, ang, dir, talons });
      }
      return specs;
    }

    function paintClawLayer(specs, fill, strokeOuter = true, strokeW = 2.6) {
      // Pass 1: Draw all outer dark indigo keylines slightly thicker BEHIND the unified fill
      // (classic woodblock halo/outline technique — interior overlapping lines get completely erased by Pass 2!)
      if (strokeOuter) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = strokeW * 2.15;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (const s of specs) {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.ang);
          ctx.beginPath();
          ctx.arc(-s.r * 0.20, s.r * 0.06, s.r * 0.52, 0, TAU);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(s.r * 0.18, -s.r * 0.05, s.r * 0.46, 0, TAU);
          ctx.stroke();
          for (const t of s.talons) {
            ctx.save();
            ctx.rotate(t.baseA);
            ctx.beginPath();
            ctx.moveTo(0, -t.w * 0.62);
            ctx.bezierCurveTo(t.len * 0.44, -t.w * 0.78 + t.hook * 0.16, t.len * 0.88, -t.w * 0.22 + t.hook * 0.72, t.len, t.hook);
            ctx.bezierCurveTo(t.len * 0.76, t.hook * 0.88 + t.w * 0.26, t.len * 0.38, t.w * 0.45 + t.hook * 0.16, 0, t.w * 0.54);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }
      }

      // Pass 2: Unified solid fill merges all lobes & talons into ONE organic frothy Hokusai wave foam mass!
      ctx.fillStyle = fill;
      for (const s of specs) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.ang);
        ctx.beginPath();
        ctx.arc(-s.r * 0.20, s.r * 0.06, s.r * 0.52, 0, TAU);
        ctx.arc(s.r * 0.18, -s.r * 0.05, s.r * 0.46, 0, TAU);
        ctx.arc(0, s.r * 0.16, s.r * 0.40, 0, TAU);
        ctx.fill();
        for (const t of s.talons) {
          ctx.save();
          ctx.rotate(t.baseA);
          ctx.beginPath();
          ctx.moveTo(0, -t.w * 0.62);
          ctx.bezierCurveTo(t.len * 0.44, -t.w * 0.78 + t.hook * 0.16, t.len * 0.88, -t.w * 0.22 + t.hook * 0.72, t.len, t.hook);
          ctx.bezierCurveTo(t.len * 0.76, t.hook * 0.88 + t.w * 0.26, t.len * 0.38, t.w * 0.45 + t.hook * 0.16, 0, t.w * 0.54);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Pass 3: Delicate Hokusai swirling C-curl ink accents inside the foam crest
      if (strokeOuter) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = strokeW * 0.72;
        ctx.globalAlpha = 0.72;
        for (const s of specs) {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.ang);
          ctx.beginPath();
          ctx.arc(0, 0, s.r * 0.26, -0.4, 2.2 * s.dir, s.dir < 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }

    // 1. Iconic C-shaped Great Wave overhanging outer silhouette (left rising arch -> overhanging right claw head -> deep concave hollow)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(60, baseY + 30);
    // Smooth monumental rising outer back of the Great Wave (left to top peak)
    ctx.bezierCurveTo(210, baseY - 270 * scaleY, 520, topY + 28, 990, topY + 12);
    // Overhanging curling wave crown reaching dramatically to the right
    ctx.bezierCurveTo(1310, topY, 1550, topY + 150 * scaleY, 1615, topY + 355 * scaleY);
    // Deep concave inner hollow curving back underneath the overhanging claw head
    ctx.bezierCurveTo(1380, topY + 250 * scaleY, 1170, topY + 375 * scaleY, 1205, topY + 585 * scaleY);
    ctx.bezierCurveTo(1235, topY + 760 * scaleY, 1520, baseY - 95 * scaleY, 1960, baseY + 30);
    ctx.closePath();
    ctx.clip();

    // Fill entire wave body with deep indigo first
    ctx.fillStyle = deepIndigo;
    ctx.fillRect(0, 0, W, H);

    // Bold sweeping Prussian & light-blue woodblock stripes curving along the wave belly
    for (let k = 0; k < 18; k++) {
      const shiftX = k * 36;
      const shiftY = k * 28 * scaleY;
      ctx.beginPath();
      ctx.moveTo(90 + shiftX * 0.65, baseY + 30);
      ctx.bezierCurveTo(
        340 + shiftX * 0.58, baseY - (220 - shiftY * 0.45) * scaleY,
        660 + shiftX * 0.45, topY + (130 + shiftY * 0.62) * scaleY,
        1180 + shiftX * 0.25, topY + (195 + shiftY * 0.72) * scaleY
      );
      ctx.strokeStyle = k % 3 === 0 ? lightBlue : k % 3 === 1 ? prussian : ink;
      ctx.lineWidth = k % 3 === 0 ? 12 : 17;
      ctx.globalAlpha = 0.82;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Dense starry white foam specks inside the dark indigo wave hollow (exact Hokusai signature!)
    const speckCount = isHero ? 420 : isMid ? 250 : 150;
    for (let i = 0; i < speckCount; i++) {
      const x = 180 + rng() * 1300;
      const y = topY + (135 + rng() * 720) * scaleY;
      const r = 1.8 + Math.pow(rng(), 1.55) * 5.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = ivory;
      ctx.globalAlpha = 0.74 + rng() * 0.26;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Organic billowing ivory white cap along the sweeping upper-left outer back
    ctx.beginPath();
    ctx.moveTo(40, baseY + 20);
    ctx.bezierCurveTo(190, baseY - 290 * scaleY, 510, topY + 18, 990, topY + 5);
    ctx.bezierCurveTo(1260, topY + 2, 1450, topY + 115 * scaleY, 1460, topY + 235 * scaleY);
    // Broad scalloped lower edge of the white cap meeting the indigo belly
    ctx.bezierCurveTo(1260, topY + 195 * scaleY, 960, topY + 165 * scaleY, 700, topY + 245 * scaleY);
    ctx.bezierCurveTo(440, topY + 325 * scaleY, 240, baseY - 135 * scaleY, 155, baseY + 30);
    ctx.closePath();
    ctx.fillStyle = ivory;
    ctx.fill();
    ctx.restore();

    // 2. Crisp dark indigo woodblock keyline along the sweeping left outer arch & inner hollow
    ctx.beginPath();
    ctx.moveTo(62, baseY + 8);
    ctx.bezierCurveTo(210, baseY - 270 * scaleY, 520, topY + 28, 990, topY + 12);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(1205, topY + 585 * scaleY);
    ctx.bezierCurveTo(1170, topY + 375 * scaleY, 1380, topY + 250 * scaleY, 1515, topY + 310 * scaleY);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.0;
    ctx.stroke();

    // 3. Multi-layered unified Hokusai claw-foam bursts along the crown, overhanging head & mid-wave tiers
    const crownPts = [
      // Upper ridge & sweeping crest (tightly overlapping for one continuous frothy wave crown)
      [510, topY + 175 * scaleY, 76, -0.40, 1],
      [640, topY + 120 * scaleY, 84, -0.25, 1],
      [780, topY + 82 * scaleY, 92, -0.10, 1],
      [930, topY + 62 * scaleY, 100, 0.08, 1],
      [1085, topY + 72 * scaleY, 112, 0.30, 1],
      [1245, topY + 125 * scaleY, 122, 0.56, 1],
      [1405, topY + 210 * scaleY, 128, 0.85, 1],
      [1545, topY + 325 * scaleY, 116, 1.15, 1],
      [1370, topY + 295 * scaleY, 98, 1.45, 1],
      // Secondary mid-wave breaking foam tier on lower-left flank (classic Great Wave rhythm)
      [250, topY + 430 * scaleY, 84, -0.35, 1],
      [410, topY + 355 * scaleY, 92, -0.18, 1],
      [580, topY + 325 * scaleY, 90, 0.04, 1],
      [755, topY + 345 * scaleY, 86, 0.28, 1],
      [915, topY + 405 * scaleY, 76, 0.52, 1],
      [1040, topY + 475 * scaleY, 64, 0.72, 1]
    ];
    // Extra outer claw tips bursting off the overhanging head
    const burstPts = [];
    for (let i = 0; i < (isHero ? 12 : 8); i++) {
      const t = i / (isHero ? 11 : 7);
      burstPts.push([
        1060 + t * 590 + (rng() - 0.5) * 60,
        topY + (78 + t * 315 + (rng() - 0.5) * 70) * scaleY,
        36 + rng() * 36,
        0.45 + t * 0.85 + (rng() - 0.5) * 0.35,
        1
      ]);
    }
    const allPts = [...crownPts, ...burstPts];
    // Layer A: Unified pale cyan-grey woodblock shadow foam (#c4ded8) underneath
    paintClawLayer(buildClawSpecs(allPts, -12, 22, 1.06), paleCyan, true, 2.2);
    // Layer B: Unified crisp ivory white foreground foam with exterior dark indigo keylines & C-scrolls
    paintClawLayer(buildClawSpecs(allPts, 0, 0, 0.94), ivory, true, 2.5);

    // 4. Crisp scattered spray droplets arcing outward from the Great Wave claw head
    const dropCount = isHero ? 120 : 65;
    for (let i = 0; i < dropCount; i++) {
      const cx = 1180 + rng() * 760;
      const cy = Math.max(24, topY + (rng() * 560) * scaleY);
      const r = 3.0 + Math.pow(rng(), 1.6) * 8.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fillStyle = ivory;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 5. Smooth bottom + side-root alpha feather so wave base & left arch dissolve naturally into the 3D rolling sea
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, baseY - 260, 0, baseY + 12);
    mask.addColorStop(0.0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.55, 'rgba(255,255,255,0.92)');
    mask.addColorStop(0.84, 'rgba(255,255,255,0.42)');
    mask.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, W, H);
    // Gentle left-root feather so the sweeping left white arch emerges organically from sea water
    const leftMask = ctx.createLinearGradient(50, 0, 290, 0);
    leftMask.addColorStop(0.0, 'rgba(255,255,255,0)');
    leftMask.addColorStop(0.55, 'rgba(255,255,255,0.82)');
    leftMask.addColorStop(1.0, 'rgba(255,255,255,1)');
    ctx.fillStyle = leftMask;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    ctx.scale(2048, 1024);
    fibers(ctx, seed + 17, 4500);
  }, 1024);
}

function createDioramaWaveMaterial(baseMaterial, map) {
  const material = baseMaterial.clone();
  material.uniforms = { ...baseMaterial.uniforms, uWavePrint: { value: map } };
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  material.fragmentShader = /* glsl */`
    uniform sampler2D uWavePrint;
    varying vec2 vWaveUV;
    void main() {
      vec4 print = texture2D(uWavePrint, vWaveUV);
      if (print.a < 0.04) discard;
      gl_FragColor = vec4(print.rgb, print.a);
      #include <colorspace_fragment>
    }
  `;
  return material;
}

function pigment(color, options = {}) {
  return new MeshBasicMaterial({ color, ...options });
}

export function createUkiyoeAssets(textures, makeWaveMaterial, makeSurfacePrint) {
  const print = (map, alphaTest = 0) => pigment('#ffffff', { map, alphaTest, side: DoubleSide });
  const wood = createWoodTexture(textures);
  const foam = makeWaveMaterial(null, true);
  return {
    wave: makeWaveMaterial(createWaveWoodblockTexture(textures)),
    foam,
    diorama: {
      hero: createDioramaWaveMaterial(foam, createHokusaiWaveTexture(textures, 'hero', 911)),
      mid: createDioramaWaveMaterial(foam, createHokusaiWaveTexture(textures, 'mid', 927)),
      swell: createDioramaWaveMaterial(foam, createHokusaiWaveTexture(textures, 'swell', 943))
    },
    crew: ['#142c47', '#315675', '#bc9c5e', '#dfc782', '#9b714c'].map((color) => pigment(color)),
    pine: print(createPineTexture(textures), .43),
    ink: pigment(INK),
    ivory: pigment(PAPER),
    edge: new LineBasicMaterial({ color: INK }),
    drop: new SphereGeometry(1, 7, 5),
    wood: ['#73563e', '#a67c58', '#c49b69', '#d9b480'].map((color) => pigment(color, { map: wood, side: DoubleSide })),
    stone: pigment('#ffffff', { map: createRockTexture(textures), vertexColors: true }),
    bark: pigment('#614534', { map: wood }),
    reefFoam: makeSurfacePrint(createSurfaceFoam(textures, false)),
    wake: makeSurfacePrint(createSurfaceFoam(textures, true), 'wake'),
    breaker: makeSurfacePrint(createBreakerPrint(textures)),
    lantern: pigment('#a7aa99'),
    red: pigment('#a83225'),
    redLight: pigment('#cf5136')
  };
}

function surface(columns, rows, sample) {
  const positions = [], uv = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows;
      positions.push(...sample(u, v));
      uv.push(u, v);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}

function stroke(parent, points, radius, material) {
  const path = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  const mesh = new Mesh(new TubeGeometry(path, Math.max(8, points.length * 2), radius, 5, false), material);
  parent.add(mesh);
}

// Cross-section in (forward, height), starting and ending below the waterline.
const profile = [
  [[.83, -.075], [.59, -.061], [.23, -.025], [.105, .185]],
  [[.105, .185], [-.032, .405], [-.207, .679], [-.075, .77]],
  [[-.075, .77], [.033, .849], [.248, .839], [.389, .701]],
  [[.389, .701], [.515, .589], [.627, .78], [.487, .952]],
  [[.487, .952], [.284, 1.201], [-.213, 1.147], [-.418, .841]],
  [[-.418, .841], [-.625, .529], [-.827, -.029], [-1.31, -.081]],
  [[-1.31, -.081], [-.98, -.22], [.61, -.22], [.83, -.075]]
].map((section) => new CubicBezierCurve(...section.map(([z, y]) => new Vector2(z, y))));

const crestSizes = {
  hero: { width: .86, height: .44, depth: .26, drops: 135 },
  mid: { width: .64, height: .28, depth: .18, drops: 72 },
  swell: { width: .48, height: .18, depth: .12, drops: 42 }
};

function smoothstep(a, b, value) {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function buildWaveCrestModule({ kind, seed, slant = 1 }, assets) {
  const { width, height, depth, drops } = crestSizes[kind];
  const root = new Group();
  root.name = 'Woodblock diorama wave · ' + kind;
  const rng = mulberry32(seed);
  const phase = rng() * TAU;

  const shell = new Group();
  root.add(shell);

  const motionWeight = (u) => smoothstep(0.06, 0.62, u) * (1 - smoothstep(0.84, 0.99, u));
  const curlMotion = (u, weight = 1) => [motionWeight(u) * weight, phase, slant * depth * 0.14];

  // Build curved 2.5D upright woodblock wave ribbon:
  // v = 0 at bottom waterline (smoothly feathered into sea), v = 1 at top curling crest
  function makeRibbon(wScale, hScale, dOffset, zOffset, mat) {
    const ribbonMotion = [];
    const geo = surface(84, 24, (u, v) => {
      const arch = Math.sin(u * Math.PI);
      const x = slant * width * wScale * (u - 0.50);
      // Graceful forward lean & subtle concave curl as v rises toward crest
      const curlForward = Math.pow(v, 1.85) * depth * 0.18 * (0.35 + 0.65 * arch);
      const curveZ = -Math.sin(u * Math.PI) * depth * 0.28 + curlForward + zOffset;
      const y = -0.012 + v * height * hScale + dOffset;
      ribbonMotion.push(...curlMotion(u, Math.pow(v, 1.3)));
      return [x, y, curveZ];
    });
    // CanvasTexture already sets flipY=true, so v=0 maps to canvas bottom (waterline) and v=1 maps to canvas top (foam crest).
    geo.setAttribute('aCrest', new Float32BufferAttribute(ribbonMotion, 3));
    const mesh = new Mesh(geo, mat);
    mesh.name = 'WoodblockWaveRibbon';
    mesh.frustumCulled = false;
    mesh.renderOrder = kind === 'hero' ? 12 : kind === 'mid' ? 10 : 8;
    return mesh;
  }

  // Primary tall Hokusai wave ribbon
  shell.add(makeRibbon(1.0, 1.0, 0, 0, assets.diorama[kind]));

  // Secondary staggered foreground wave ribbon for rich 2.5D layered diorama depth
  if (kind === 'hero') {
    shell.add(makeRibbon(0.76, 0.56, -0.005, depth * 0.52, assets.diorama.mid));
  } else if (kind === 'mid') {
    shell.add(makeRibbon(0.72, 0.58, -0.004, depth * 0.44, assets.diorama.swell));
  }

  // Subtle surface foam apron on the water in front of hero waves
  if (kind === 'hero') {
    const apron = surface(32, 10, (u, v) => [
      slant * width * (u * 0.88 - 0.44), 0,
      depth * (0.38 + 0.10 * Math.sin(u * Math.PI) + (v - 0.5) * 0.32)
    ]);
    const apronMesh = new Mesh(apron, assets.breaker);
    apronMesh.renderOrder = 4;
    root.add(apronMesh);
  }

  // Dynamic parabolic 3D woodblock droplets arcing from the curling crest
  const spray = new Group();
  root.add(spray);
  const peakU = kind === 'hero' ? 0.65 : kind === 'mid' ? 0.58 : 0.52;
  const particles = Array.from({ length: drops }, () => {
    const u = Math.max(0.16, Math.min(0.88, peakU - 0.24 + rng() * 0.48));
    const arch = Math.sin(u * Math.PI);
    const x = slant * width * (u - 0.50);
    const y = height * (0.58 + 0.28 * arch);
    const z = -arch * depth * 0.42 + depth * 0.42;
    return {
      x, y, z, curl: motionWeight(u),
      r: 0.72 * (0.0011 + rng() ** 2.0 * 0.0030) * Math.sqrt(height / 0.34),
      phase: rng() * TAU, period: 0.55 + rng() * 0.68, offset: rng(),
      vx: slant * (0.04 + rng() * 0.16), vy: 0.10 + rng() * 0.24, vz: 0.10 + rng() * 0.24
    };
  });
  const plot = sprayInstances(spray, particles.length, assets);
  // Dual-harmonic organic ocean swell pitch & breathing for continuous, non-mechanical wave motion
  const pitch = (time) => -0.025 + 0.055 * Math.sin(time * 1.25 + phase - 0.42) + 0.022 * Math.sin(time * 2.05 + phase * 1.3);
  const breathe = (time) => 1 + 0.085 * Math.sin(time * 1.25 + phase + 0.9) + 0.032 * Math.sin(time * 2.15 + phase * 0.7);
  const drop = new Vector3();
  const launch = new Vector3();
  const GRAVITY = 1.65;

  return {
    root, shell, clearance: height * 1.15,
    update(time, scale, gain, sampleHeight, scrollRate) {
      shell.rotation.x = pitch(time) * gain;
      shell.scale.set(scale, scale * gain * breathe(time), scale);
      root.updateMatrix();
      const yaw = root.rotation.y, cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      for (const [i, p] of particles.entries()) {
        const age = ((time / p.period + p.offset) % 1) * p.period;
        const born = time - age;
        const curl = p.curl * Math.sin(born * 1.65 + phase);
        const angle = pitch(born) * gain, cos = Math.cos(angle), sin = Math.sin(angle);
        const py = (p.y - 0.012 * curl) * scale * gain * breathe(born);
        const pz = (p.z + 0.032 * curl) * scale;
        const advection = scrollRate * age;
        launch.set((p.x + curl * slant * depth * 0.10) * scale - sinY * advection,
          py * cos - pz * sin, py * sin + pz * cos - cosY * advection);
        launch.applyMatrix4(root.matrix);
        const y0 = launch.y + sampleHeight(launch.x, launch.z, born, advection);
        drop.set(launch.x + age * (cosY * p.vx + sinY * p.vz),
          y0 + p.vy * age - 0.5 * GRAVITY * age ** 2,
          launch.z + age * (cosY * p.vz - sinY * p.vx));
        const clearance = drop.y - sampleHeight(drop.x, drop.z);
        const alpha = smoothstep(0, 0.04, age) * smoothstep(0.002, 0.022, clearance);
        drop.set(drop.x - root.position.x, drop.y, drop.z - root.position.z);
        plot.dot(i, cosY * drop.x - sinY * drop.z, drop.y, sinY * drop.x + cosY * drop.z,
          p.r * alpha * gain, p.phase);
      }
      plot.commit();
    }
  };
}

function sprayInstances(parent, count, assets) {
  const ink = new InstancedMesh(assets.drop, assets.ink, count);
  const ivory = new InstancedMesh(assets.drop, assets.ivory, count);
  ink.frustumCulled = ivory.frustumCulled = false;
  parent.add(ink, ivory);
  ink.instanceMatrix.setUsage(DynamicDrawUsage);
  ivory.instanceMatrix.setUsage(DynamicDrawUsage);
  const pen = new Object3D();
  return {
    dot(i, x, y, z, r, phase) {
      pen.position.set(x, y, z);
      pen.scale.set(r, r * .71, r * 1.19);
      pen.rotation.y = phase;
      pen.updateMatrix();
      ink.setMatrixAt(i, pen.matrix);
      pen.position.addScaledVector(sprayHighlight, r);
      pen.scale.multiplyScalar(.78);
      pen.updateMatrix();
      ivory.setMatrixAt(i, pen.matrix);
    },
    commit() {
      ivory.instanceMatrix.needsUpdate = ink.instanceMatrix.needsUpdate = true;
    }
  };
}

function buildSpray(parent, particles, assets) {
  const plot = sprayInstances(parent, particles.length, assets);
  return (phase, strength, age = 0) => {
    particles.forEach((p, i) => {
      const t = phase + p.phase;
      plot.dot(i,
        p.x + Math.sin(t) * .006 + p.x * age * 2.4,
        p.y + Math.cos(t) * .007 + Math.sin(age * Math.PI) * (.045 + p.y),
        p.z + Math.sin(t + .3) * .007 + p.z * age * 2.4,
        p.r * strength, p.phase);
    });
    plot.commit();
  };
}

const sprayHighlight = new Vector3(-.19, .27, .18);

export function buildDragSpray(seed, assets) {
  const rng = mulberry32(seed);
  const root = new Group();
  const particles = Array.from({ length: 26 }, () => {
    const angle = rng() * TAU, r = .008 + rng() * .047;
    return {
      x: Math.cos(angle) * r, y: .014 + rng() * .03, z: Math.sin(angle) * r,
      r: .002 + rng() * .0045, phase: angle
    };
  });
  return { root, update: buildSpray(root, particles, assets) };
}

function edged(parent, geometry, material, assets) {
  const mesh = new Mesh(geometry, material);
  mesh.add(new LineSegments(new EdgesGeometry(geometry, 27), assets.edge));
  parent.add(mesh);
  return mesh;
}

export function buildJapaneseOshiokuriBoat(assets) {
  const root = new Group();
  root.name = 'Oshiokuri-bune';
  const deck = new Group();
  root.add(deck);
  // The bow has a higher sheer and a finer entry than the stern.
  const stations = [
    [-.131, .001, .025], [-.113, .015, .016], [-.079, .025, .009],
    [.012, .029, .007], [.066, .024, .01], [.111, .011, .021], [.143, .001, .039]
  ];
  for (const side of [-1, 1]) {
    for (let plank = 0; plank < 3; plank++) {
      const row = (fraction) => stations.map(([x, w, y]) =>
        [x, y - .018 * (1 - fraction), side * w * (.46 + fraction * .54)]);
      const low = row(plank / 3), high = row((plank + 1) / 3);
      const positions = [], uv = [], indices = [];
      for (let i = 0; i < stations.length; i++) {
        positions.push(...low[i], ...high[i]);
        const u = (stations[i][0] + .131) / .274;
        uv.push(u, plank / 3, u, (plank + 1) / 3);
        if (i === stations.length - 1) continue;
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
      geo.setIndex(indices);
      deck.add(new Mesh(geo, assets.wood[plank]));
      stroke(deck, high, plank === 2 ? .0019 : .00083, assets.ink);
    }
  }

  const floor = surface(28, 4, (s, t) => {
    const x = -.121 + s * .252;
    return [x, -.003 + .022 * (Math.abs(2 * s - 1) ** 4), (t - .5) * .044 * Math.sin(Math.PI * s) ** .66];
  });
  deck.add(new Mesh(floor, assets.wood[0]));
  for (let i = 0; i < 13; i++) {
    const x = -.105 + i * .0175;
    const span = .051 * Math.sin(Math.PI * (x + .13) / .273) ** .68;
    const plank = edged(deck, new BoxGeometry(i % 4 ? .0046 : .009, .0031, span), assets.wood[3], assets);
    plank.position.set(x, .005 + .020 * (Math.abs(x) / .134) ** 4, 0);
    plank.rotation.y = .035;
  }
  const oars = [];
  const figure = new SphereGeometry(1, 12, 8);
  const hat = new CylinderGeometry(.0014, .0091, .0057, 14);
  const brim = new CylinderGeometry(.0092, .0094, .0016, 14);
  const [robe, collar, strawShade, straw, skin] = assets.crew;
  const bodyPart = (parent, material, position, size, angle = 0) => {
    const part = new Mesh(figure, material);
    part.position.set(...position);
    part.scale.set(...size);
    part.rotation.z = angle;
    parent.add(part);
  };
  for (const [i, [x, side]] of [[-.084, 1], [-.056, -1], [-.027, 1],
    [.003, -1], [.032, 1], [.062, -1]].entries()) {
    const station = stations.findIndex(([stationX]) => stationX > x);
    const [ax, aw, ay] = stations[station - 1];
    const [bx, bw, by] = stations[station];
    const fraction = (x - ax) / (bx - ax);
    const rail = side * (aw + fraction * (bw - aw));
    const gunwale = ay + fraction * (by - ay);
    const peg = new Mesh(new CylinderGeometry(.0031, .0039, .012, 9), assets.wood[0]);
    peg.position.set(x, gunwale + .002, rail);
    deck.add(peg);

    const pivot = new Group();
    pivot.position.set(x, gunwale + .0075, rail);
    deck.add(pivot);
    const length = .043;
    stroke(pivot, [[0, 0, -.018], [0, 0, 0], [0, 0, .032]], .00265, assets.wood[1]);
    const bladeShape = new BoxGeometry(.0148, .0027, .021, 1, 1, 3);
    const bladeVertices = bladeShape.attributes.position;
    for (let j = 0; j < bladeVertices.count; j++) {
      const t = bladeVertices.getZ(j) / .021 + .5;
      bladeVertices.setX(j, bladeVertices.getX(j) * (.43 + .57 * Math.sin(t * Math.PI * .76)));
      bladeVertices.setY(j, bladeVertices.getY(j) - .0027 * t ** 2);
    }
    const blade = edged(pivot, bladeShape, assets.wood[2], assets);
    blade.position.z = length - .006;

    const rower = new Group();
    rower.position.set(x - .011, .006, rail * .29);
    deck.add(rower);
    bodyPart(rower, robe, [-.004, .004, 0], [.009, .0052, .008]);
    bodyPart(rower, robe, [.002, .010, 0], [.011, .007, .008], -.45);
    bodyPart(rower, collar, [.008, .012, side * .003], [.008, .0057, .0045], -.58);
    bodyPart(rower, skin, [.012, .014, 0], [.0048, .0055, .0046]);
    const headwear = new Group();
    headwear.position.set(.013, .018, 0);
    headwear.rotation.z = -.34;
    const kasa = new Mesh(hat, straw);
    kasa.position.y = .003;
    headwear.add(kasa, new Mesh(brim, strawShade));
    rower.add(headwear);
    const sleeve = new Mesh(figure, collar);
    const hand = new Mesh(figure, skin);
    hand.scale.set(.0036, .0031, .0031);
    deck.add(sleeve, hand);
    oars.push({ pivot, rower, sleeve, hand, side, length, phase: i * .19 });
  }
  const wake = new Mesh(surface(38, 14, (u, v) => [
    -.119 - .30 * u, 0, (v - .5) * (.095 + .105 * u)
  ]), assets.wake);
  wake.name = 'Stern wake';
  wake.renderOrder = 7;
  const bow = new Mesh(surface(22, 16, (u, v) => [
    .105 + .111 * u - .066 * (2 * v - 1) ** 2, 0, (v - .5) * .16
  ]), assets.reefFoam);
  bow.name = 'Bow foam';
  bow.renderOrder = 8;
  root.add(wake, bow);
  return { root, deck, oars, bow };
}

function rock(root, assets, rng, x, y, z, width, height, depth) {
  const geometry = new SphereGeometry(1, 64, 36);
  const points = geometry.attributes.position;
  const colors = [];
  const phase = rng() * TAU;
  const light = new Vector3(-.62, .83, .34).normalize();
  const normal = new Vector3();
  for (let i = 0; i < points.count; i++) {
    const nx = points.getX(i), ny = points.getY(i), nz = points.getZ(i);
    const terrace = .057 * Math.sin(22 * ny + 3.2 * nx + 1.4 * nz + phase)
      + .021 * Math.sin(47 * ny - 9 * nz) + .011 * Math.sin(35 * nx + 21 * nz);
    const fracture = .12 * Math.sin(5.3 * nx - 3.0 * nz + phase) + .053 * Math.sin(13 * nz + 6 * nx);
    const shoulder = 1 + fracture + terrace + .07 * ny;
    points.setXYZ(i,
      x + width * (nx * shoulder - .21 * (ny + .37) ** 2),
      y + height * (.38 + .67 * ny + fracture * .25 + terrace * .22),
      z + depth * (nz * shoulder + ny * .09));
    const exposure = normal.set(nx, ny, nz).dot(light);
    const ledge = .052 * Math.sin(22 * ny + 3.2 * nx + 1.4 * nz + phase + .84);
    const tone = .57 + .37 * smoothstep(-.64, .66, exposure) + terrace * 1.45 + ledge;
    const wet = smoothstep(-.25, .28, ny);
    colors.push(tone * (.68 + .32 * wet), tone * (.86 + .14 * wet), tone);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  root.add(new Mesh(geometry, assets.stone));
}

function stoneLantern(root, assets, x, y, z) {
  const lamp = new Group();
  lamp.position.set(x, y, z);
  root.add(lamp);
  for (const [height, top, bottom, center] of [
    [.004, .009, .011, .002], [.018, .004, .0045, .012], [.004, .010, .007, .022],
    [.007, .003, .012, .034], [.004, .002, .004, .039]
  ]) {
    const stone = edged(lamp, new CylinderGeometry(top, bottom, height, 8), assets.lantern, assets);
    stone.position.y = center;
  }
  const chamber = new Mesh(new BoxGeometry(.012, .008, .012), assets.ink);
  chamber.position.y = .027;
  lamp.add(chamber);
  const window = new Mesh(new BoxGeometry(.0044, .0038, .0123), assets.ivory);
  window.position.y = .027;
  lamp.add(window);
}

export function buildMyojinTorii(assets) {
  const root = new Group();
  for (const side of [-1, 1]) {
    const post = edged(root, new CylinderGeometry(.0045, .0056, .079, 16), assets.red, assets);
    post.position.set(side * .0325, .0395, 0);
    post.rotation.z = side * .085;
    const foot = new Mesh(new CylinderGeometry(.0065, .0078, .011, 12), assets.lantern);
    foot.position.set(side * .036, .0055, 0);
    root.add(foot);
  }
  const beam = edged(root, new BoxGeometry(.098, .0065, .0084), assets.redLight, assets);
  beam.position.y = .057;
  const tablet = edged(root, new BoxGeometry(.009, .017, .004), assets.red, assets);
  tablet.position.y = .067;
  for (const [offset, thickness, material] of [[0, .0068, assets.redLight], [.005, .004, assets.ink]]) {
    const roof = new BoxGeometry(.118, thickness, .014, 22, 1, 1);
    const pos = roof.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + (Math.abs(pos.getX(i)) / .059) ** 3 * .011);
    edged(root, roof, material, assets).position.y = .080 + offset;
  }
  return root;
}

function addPine(root, assets, x, y, z, scale, yaw) {
  const tree = new Group();
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);
  tree.rotation.y = yaw;
  root.add(tree);
  const trunk = [[0, 0, 0], [-.008, .027, .004], [-.004, .058, -.006], [.024, .076, -.012], [.028, .104, -.019]];
  stroke(tree, trunk, .0053, assets.ink);
  stroke(tree, trunk.map(([x, y, z]) => [x - .001, y, z + .0018]), .0038, assets.wood[1]);
  for (const [x, y, z, width, spin] of [
    [-.041, .069, .022, .101, .23], [.055, .085, .008, .094, -.29],
    [-.019, .102, -.025, .09, .04], [.039, .118, -.025, .103, -.14]
  ]) {
    const branch = [[-.001, .051, -.004], [x * .52, y - .017, z * .40], [x, y, z]];
    stroke(tree, branch, .0023, assets.bark);
    for (const side of [-1, 1]) {
      const tip = [x + side * width * .26, y + .008, z - side * .012];
      stroke(tree, [branch[1], [x + side * width * .11, y - .004, z], tip], .0011, assets.bark);
      const canopy = new Mesh(new PlaneGeometry(width * .74, width * .51), assets.pine);
      canopy.position.set(tip[0], tip[1] + .004, tip[2]);
      canopy.rotation.set(-.91 + side * .20, spin + side * .24, spin + side * .19);
      tree.add(canopy);
    }
  }
}

export function buildPineIslet({ seed, torii, scale }, assets) {
  const root = new Group();
  const rng = mulberry32(seed);
  rock(root, assets, rng, 0, .001, 0, .122, .030, .076);
  rock(root, assets, rng, -.03, .011, -.01, .069, .079, .052);
  rock(root, assets, rng, .041, .008, .009, .062, .050, .045);
  rock(root, assets, rng, -.089, .005, .022, .036, .027, .035);
  addPine(root, assets, -.038, .07, -.016, .89, .13);
  addPine(root, assets, .038, .041, -.023, .58, -.68);
  if (torii) {
    const gate = buildMyojinTorii(assets);
    gate.position.set(.056, .041, .039);
    gate.rotation.y = -.22;
    root.add(gate);
  }
  const foam = new Mesh(surface(34, 24, (u, v) => [(u - .5) * .34, 0, (v - .5) * .24]), assets.reefFoam);
  foam.name = 'Reef wash';
  foam.renderOrder = 8;
  root.add(foam);
  if (torii) stoneLantern(root, assets, .091, .027, .028);
  root.scale.setScalar(scale);
  return root;
}

