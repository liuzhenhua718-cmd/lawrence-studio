import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color,
  CylinderGeometry, DoubleSide, DynamicDrawUsage, EdgesGeometry, Float32BufferAttribute, Group,
  InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, SRGBColorSpace, SphereGeometry, TubeGeometry, Vector3,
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
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < count; i++) {
    const x = rng();
    const y = rng();
    ctx.strokeStyle = i % 3 ? 'rgba(244,226,185,.14)' : 'rgba(48,39,34,.13)';
    ctx.lineWidth = 0.00055 + rng() * 0.0007;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 0.002, y - 0.001, x + 0.002 + rng() * 0.009, y + (rng() - 0.5) * 0.006);
    ctx.stroke();
  }
  ctx.restore();
}

function createWaveWoodblockTexture(textures) {
  return paintTexture(textures, 1024, (ctx) => {
    const rng = mulberry32(411);
    ctx.fillStyle = '#e0e9e4';
    ctx.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 290; i++) {
      const y = rng();
      const x = -0.14 + rng();
      const length = 0.04 + rng() ** 1.45 * 0.67;
      const width = 0.00055 + rng() ** 2 * 0.0025;
      ctx.fillStyle = i % 3 ? 'rgba(47,83,114,.21)' : 'rgba(255,250,228,.48)';
      ctx.beginPath();
      for (const side of [-1, 1]) {
        for (let j = 0; j <= 28; j++) {
          const t = (side < 0 ? j : 28 - j) / 28;
          const u = x + length * t;
          const groove = y + 0.018 * Math.sin(u * 11 + y * 25) + 0.009 * Math.sin(u * 27 + y * 19);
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
      const x = 0.095 + 0.81 * (i + rng()) / 35;
      const y = 0.59 + 0.08 * Math.sin(i * 1.34) - 0.20 * Math.sin(Math.PI * x) + rng() * 0.15;
      const fan = -0.78 + 1.54 * x + 0.66 * (rng() - 0.5);
      const reach = 0.115 + rng() * 0.16;
      for (let j = 0; j < 26; j++) {
        const arc = fan + (j / 25 - 0.5) * 2.48;
        const len = reach * (0.30 + 0.69 * rng());
        const dx = Math.sin(arc) * len * 0.59;
        const dy = Math.cos(arc) * len;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + dx * 0.38, y - dy * 0.74, x + dx, y - dy);
        ctx.lineWidth = 0.0018 + 0.0019 * rng();
        ctx.strokeStyle = colors[(j + i * 3) % colors.length];
        ctx.stroke();
      }
      ctx.fillStyle = '#523d2d';
      ctx.fillRect(x - 0.003, y - 0.005, 0.006, 0.019);
    }
    fibers(ctx, 63, 2400);
  });
}

function createRockTexture(textures) {
  return paintTexture(textures, 1024, (ctx) => {
    const rng = mulberry32(219);
    const strata = (x, y) => y + 0.064 * Math.sin(TAU * x) + 0.025 * Math.sin(TAU * 3 * x + y * 4)
      + 0.010 * Math.sin(TAU * 8 * x + 0.53);
    const wash = ctx.createLinearGradient(0, 0.94, 0, 0.03);
    wash.addColorStop(0, '#344d61');
    wash.addColorStop(0.38, '#5b6d70');
    wash.addColorStop(0.60, '#8f7c61');
    wash.addColorStop(0.83, '#c2a373');
    wash.addColorStop(1, '#d1b68d');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 142; i++) {
      const y = i / 138;
      const x = -0.16 + rng();
      const len = 0.09 + rng() * 0.49;
      const tint = i % 7 === 0 ? '#3f5a44' : i % 5 === 0 ? '#e0c6a2' : INK;
      ctx.strokeStyle = tint;
      ctx.globalAlpha = tint === INK ? (0.36 + rng() * 0.48) : (0.28 + rng() * 0.42);
      ctx.lineWidth = (tint === INK ? 0.0012 : 0.0009) + rng() ** 2 * 0.0034;
      for (const offset of [-1, 0, 1]) {
        ctx.beginPath();
        for (let j = 0; j <= 36; j++) {
          const u = x + len * j / 36;
          ctx.lineTo(u + offset, strata(u, y) + 0.002 * Math.sin(101 * u + i * 0.8));
        }
        ctx.stroke();
      }
    }
    // Crisp Hokusai sumi-sen angled cliff-facet hatch lines (浮世絵墨線岩層)
    for (let i = 0; i < 620; i++) {
      const x = rng(), y = rng();
      const len = 0.010 + rng() ** 2 * 0.052;
      ctx.strokeStyle = i % 4 === 0 ? '#d2b88a' : i % 3 === 0 ? INK : '#1e3244';
      ctx.globalAlpha = 0.20 + rng() * 0.44;
      ctx.lineWidth = 0.0009 + rng() * 0.0016;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - len * 0.25, y + len * 0.52, x - len * 0.62, y + len);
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
      const y = rng(), x = rng() - 0.22, length = 0.19 + rng() * 0.73;
      ctx.strokeStyle = i % 4 ? 'rgba(83,51,26,.28)' : 'rgba(118,85,54,.52)';
      ctx.lineWidth = 0.0014 + rng() * 0.004;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + length * 0.32, y + 0.032 * Math.sin(i),
        x + length * 0.61, y - 0.058 * Math.cos(i),
        x + length, y - 0.015
      );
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
      const start = 0.07 + rng() * 0.77;
      const radius = 0.23 + 0.22 * rng() ** 1.8;
      const length = 0.019 + rng() ** 1.4 * (isWake ? 0.31 : 0.73);
      const direction = i % 2 ? 1 : -1;
      ctx.beginPath();
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        const angle = a + length * t;
        const r = radius * (1 + 0.039 * Math.sin(angle * 13) + 0.027 * Math.sin(angle * 23 + 0.5));
        const u = start + length * t;
        const v = 0.5 + direction * ((0.055 + radius * 0.45) * (0.18 + u ** 0.62)
          + 0.023 * Math.sin(u * 25 + i));
        ctx.lineTo(
          isWake ? u : 0.5 + Math.cos(angle) * r,
          isWake ? v : 0.5 + Math.sin(angle) * r
        );
      }
      ctx.globalAlpha = 0.36 + rng() * 0.61;
      ctx.strokeStyle = i % 5 ? PAPER : '#9dbdc7';
      ctx.lineWidth = 0.0022 + rng() ** 1.8 * 0.009;
      ctx.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const a = rng() * TAU, r = 0.26 + rng() * 0.20;
      const u = 0.04 + rng() * 0.89;
      const side = i % 2 ? 1 : -1;
      ctx.fillStyle = i % 4 ? PAPER : '#91aebd';
      ctx.globalAlpha = 0.25 + rng() * 0.62;
      ctx.beginPath();
      const size = 0.0008 + rng() ** 2 * 0.0045;
      ctx.ellipse(
        isWake ? u : 0.5 + Math.cos(a) * r,
        isWake ? 0.5 + side * (0.06 + rng() * 0.28 * u) : 0.5 + Math.sin(a) * r,
        size * 1.7, size, isWake ? 0 : a + Math.PI / 2, 0, TAU
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function createBreakerPrint(textures) {
  return paintTexture(textures, 512, (ctx) => {
    const rng = mulberry32(517);
    for (let i = 0; i < 128; i++) {
      const x = 0.05 + 0.85 * rng(), y = 0.25 + 0.52 * rng();
      const len = 0.008 + 0.075 * rng() ** 2;
      const sweep = 0.036 * Math.sin(x * 19 + y * 3);
      ctx.globalAlpha = (0.26 + 0.52 * rng()) * Math.sin(Math.PI * x);
      ctx.strokeStyle = i % 3 ? PAPER : '#9ebfcd';
      ctx.lineWidth = 0.002 + rng() ** 2 * 0.015;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + len * 0.41, y + sweep,
        x + len * 0.79, y + sweep - len * 0.46,
        x + len, y - len * 0.33
      );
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
            ctx.bezierCurveTo(
              t.len * 0.44, -t.w * 0.78 + t.hook * 0.16,
              t.len * 0.88, -t.w * 0.22 + t.hook * 0.72,
              t.len, t.hook
            );
            ctx.bezierCurveTo(
              t.len * 0.76, t.hook * 0.88 + t.w * 0.26,
              t.len * 0.38, t.w * 0.45 + t.hook * 0.16,
              0, t.w * 0.54
            );
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }
      }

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
          ctx.bezierCurveTo(
            t.len * 0.44, -t.w * 0.78 + t.hook * 0.16,
            t.len * 0.88, -t.w * 0.22 + t.hook * 0.72,
            t.len, t.hook
          );
          ctx.bezierCurveTo(
            t.len * 0.76, t.hook * 0.88 + t.w * 0.26,
            t.len * 0.38, t.w * 0.45 + t.hook * 0.16,
            0, t.w * 0.54
          );
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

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

    // 1. Iconic C-shaped Great Wave overhanging silhouette
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(60, baseY + 30);
    ctx.bezierCurveTo(210, baseY - 270 * scaleY, 520, topY + 28, 990, topY + 12);
    ctx.bezierCurveTo(1310, topY, 1550, topY + 150 * scaleY, 1615, topY + 355 * scaleY);
    ctx.bezierCurveTo(1380, topY + 250 * scaleY, 1170, topY + 375 * scaleY, 1205, topY + 585 * scaleY);
    ctx.bezierCurveTo(1235, topY + 760 * scaleY, 1520, baseY - 95 * scaleY, 1960, baseY + 30);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = deepIndigo;
    ctx.fillRect(0, 0, W, H);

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

    ctx.beginPath();
    ctx.moveTo(40, baseY + 20);
    ctx.bezierCurveTo(190, baseY - 290 * scaleY, 510, topY + 18, 990, topY + 5);
    ctx.bezierCurveTo(1260, topY + 2, 1450, topY + 115 * scaleY, 1460, topY + 235 * scaleY);
    ctx.bezierCurveTo(1260, topY + 195 * scaleY, 960, topY + 165 * scaleY, 700, topY + 245 * scaleY);
    ctx.bezierCurveTo(440, topY + 325 * scaleY, 240, baseY - 135 * scaleY, 155, baseY + 30);
    ctx.closePath();
    ctx.fillStyle = ivory;
    ctx.fill();
    ctx.restore();

    // 2. Outer dark indigo keylines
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

    // 3. Multi-layered unified Hokusai claw-foam bursts
    const crownPts = [
      [510, topY + 175 * scaleY, 76, -0.40, 1],
      [640, topY + 120 * scaleY, 84, -0.25, 1],
      [780, topY + 82 * scaleY, 92, -0.10, 1],
      [930, topY + 62 * scaleY, 100, 0.08, 1],
      [1085, topY + 72 * scaleY, 112, 0.30, 1],
      [1245, topY + 125 * scaleY, 122, 0.56, 1],
      [1405, topY + 210 * scaleY, 128, 0.85, 1],
      [1545, topY + 325 * scaleY, 116, 1.15, 1],
      [1370, topY + 295 * scaleY, 98, 1.45, 1],
      [250, topY + 430 * scaleY, 84, -0.35, 1],
      [410, topY + 355 * scaleY, 92, -0.18, 1],
      [580, topY + 325 * scaleY, 90, 0.04, 1],
      [755, topY + 345 * scaleY, 86, 0.28, 1],
      [915, topY + 405 * scaleY, 76, 0.52, 1],
      [1040, topY + 475 * scaleY, 64, 0.72, 1],
    ];
    const burstPts = [];
    for (let i = 0; i < (isHero ? 12 : 8); i++) {
      const t = i / (isHero ? 11 : 7);
      burstPts.push([
        1060 + t * 590 + (rng() - 0.5) * 60,
        topY + (78 + t * 315 + (rng() - 0.5) * 70) * scaleY,
        36 + rng() * 36,
        0.45 + t * 0.85 + (rng() - 0.5) * 0.35,
        1,
      ]);
    }
    const allPts = [...crownPts, ...burstPts];
    paintClawLayer(buildClawSpecs(allPts, -12, 22, 1.06), paleCyan, true, 2.2);
    paintClawLayer(buildClawSpecs(allPts, 0, 0, 0.94), ivory, true, 2.5);

    // 4. Scattered spray droplets arcing from claw head
    const dropCount = isHero ? 120 : 65;
    for (let i = 0; i < dropCount; i++) {
      const cx = 1180 + rng() * 760;
      const cy = Math.max(24, topY + rng() * 560 * scaleY);
      const r = 3.0 + Math.pow(rng(), 1.6) * 8.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fillStyle = ivory;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 5. Smooth bottom + left-root feather into rolling sea
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, baseY - 260, 0, baseY + 12);
    mask.addColorStop(0.0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.55, 'rgba(255,255,255,0.92)');
    mask.addColorStop(0.84, 'rgba(255,255,255,0.42)');
    mask.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, W, H);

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
      swell: createDioramaWaveMaterial(foam, createHokusaiWaveTexture(textures, 'swell', 943)),
    },
    crew: ['#142c47', '#315675', '#bc9c5e', '#dfc782', '#9b714c'].map((color) => pigment(color)),
    pine: print(createPineTexture(textures), 0.43),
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
    redLight: pigment('#cf5136'),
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

const crestSizes = {
  hero: { width: 0.86, height: 0.44, depth: 0.26, drops: 135 },
  mid: { width: 0.64, height: 0.28, depth: 0.18, drops: 72 },
  swell: { width: 0.48, height: 0.18, depth: 0.12, drops: 42 },
};

function smoothstep(a, b, value) {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function buildWaveCrestModule({ kind, seed, slant = 1 }, assets) {
  const { width, height, depth, drops } = crestSizes[kind];
  const root = new Group();
  root.name = `Woodblock diorama wave · ${kind}`;
  const rng = mulberry32(seed);
  const phase = rng() * TAU;

  const shell = new Group();
  root.add(shell);

  const motionWeight = (u) => smoothstep(0.06, 0.62, u) * (1 - smoothstep(0.84, 0.99, u));
  const curlMotion = (u, weight = 1) => [motionWeight(u) * weight, phase, slant * depth * 0.14];

  function makeRibbon(wScale, hScale, dOffset, zOffset, mat) {
    const ribbonMotion = [];
    const geo = surface(84, 24, (u, v) => {
      const arch = Math.sin(u * Math.PI);
      const x = slant * width * wScale * (u - 0.50);
      const curlForward = Math.pow(v, 1.85) * depth * 0.18 * (0.35 + 0.65 * arch);
      const curveZ = -Math.sin(u * Math.PI) * depth * 0.28 + curlForward + zOffset;
      const y = -0.012 + v * height * hScale + dOffset;
      ribbonMotion.push(...curlMotion(u, Math.pow(v, 1.3)));
      return [x, y, curveZ];
    });
    geo.setAttribute('aCrest', new Float32BufferAttribute(ribbonMotion, 3));
    const mesh = new Mesh(geo, mat);
    mesh.name = 'WoodblockWaveRibbon';
    mesh.frustumCulled = false;
    mesh.renderOrder = kind === 'hero' ? 12 : kind === 'mid' ? 10 : 8;
    return mesh;
  }

  shell.add(makeRibbon(1.0, 1.0, 0, 0, assets.diorama[kind]));

  if (kind === 'hero') {
    shell.add(makeRibbon(0.76, 0.56, -0.005, depth * 0.52, assets.diorama.mid));
  } else if (kind === 'mid') {
    shell.add(makeRibbon(0.72, 0.58, -0.004, depth * 0.44, assets.diorama.swell));
  }

  if (kind === 'hero') {
    const apron = surface(32, 10, (u, v) => [
      slant * width * (u * 0.88 - 0.44), 0,
      depth * (0.38 + 0.10 * Math.sin(u * Math.PI) + (v - 0.5) * 0.32),
    ]);
    const apronMesh = new Mesh(apron, assets.breaker);
    apronMesh.renderOrder = 4;
    root.add(apronMesh);
  }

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
      vx: slant * (0.04 + rng() * 0.16), vy: 0.10 + rng() * 0.24, vz: 0.10 + rng() * 0.24,
    };
  });
  const plot = sprayInstances(spray, particles.length, assets);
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
        launch.set(
          (p.x + curl * slant * depth * 0.10) * scale - sinY * advection,
          py * cos - pz * sin,
          py * sin + pz * cos - cosY * advection
        );
        launch.applyMatrix4(root.matrix);
        const y0 = launch.y + sampleHeight(launch.x, launch.z, born, advection);
        drop.set(
          launch.x + age * (cosY * p.vx + sinY * p.vz),
          y0 + p.vy * age - 0.5 * GRAVITY * age ** 2,
          launch.z + age * (cosY * p.vz - sinY * p.vx)
        );
        const clearance = drop.y - sampleHeight(drop.x, drop.z);
        const alpha = smoothstep(0, 0.04, age) * smoothstep(0.002, 0.022, clearance);
        drop.set(drop.x - root.position.x, drop.y, drop.z - root.position.z);
        plot.dot(
          i,
          cosY * drop.x - sinY * drop.z,
          drop.y,
          sinY * drop.x + cosY * drop.z,
          p.r * alpha * gain,
          p.phase
        );
      }
      plot.commit();
    },
  };
}

const sprayHighlight = new Vector3(-0.19, 0.27, 0.18);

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
      pen.scale.set(r, r * 0.71, r * 1.19);
      pen.rotation.y = phase;
      pen.updateMatrix();
      ink.setMatrixAt(i, pen.matrix);
      pen.position.addScaledVector(sprayHighlight, r);
      pen.scale.multiplyScalar(0.78);
      pen.updateMatrix();
      ivory.setMatrixAt(i, pen.matrix);
    },
    commit() {
      ivory.instanceMatrix.needsUpdate = ink.instanceMatrix.needsUpdate = true;
    },
  };
}

export function buildDragSpray(seed, assets) {
  const rng = mulberry32(seed);
  const root = new Group();
  const particles = Array.from({ length: 26 }, () => {
    const angle = rng() * TAU, r = 0.008 + rng() * 0.047;
    return {
      x: Math.cos(angle) * r,
      y: 0.014 + rng() * 0.03,
      z: Math.sin(angle) * r,
      r: 0.002 + rng() * 0.0045,
      phase: angle,
    };
  });
  const plot = sprayInstances(root, particles.length, assets);
  return {
    root,
    update(phase, strength, age = 0) {
      particles.forEach((p, i) => {
        const t = phase + p.phase;
        plot.dot(
          i,
          p.x + Math.sin(t) * 0.006 + p.x * age * 2.4,
          p.y + Math.cos(t) * 0.007 + Math.sin(age * Math.PI) * (0.045 + p.y),
          p.z + Math.sin(t + 0.3) * 0.007 + p.z * age * 2.4,
          p.r * strength,
          p.phase
        );
      });
      plot.commit();
    },
  };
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
  const stations = [
    [-0.131, 0.001, 0.025], [-0.113, 0.015, 0.016], [-0.079, 0.025, 0.009],
    [0.012, 0.029, 0.007], [0.066, 0.024, 0.01], [0.111, 0.011, 0.021], [0.143, 0.001, 0.039],
  ];
  for (const side of [-1, 1]) {
    for (let plank = 0; plank < 3; plank++) {
      const row = (fraction) => stations.map(([x, w, y]) => [
        x, y - 0.018 * (1 - fraction), side * w * (0.46 + fraction * 0.54),
      ]);
      const low = row(plank / 3), high = row((plank + 1) / 3);
      const positions = [], uv = [], indices = [];
      for (let i = 0; i < stations.length; i++) {
        positions.push(...low[i], ...high[i]);
        const u = (stations[i][0] + 0.131) / 0.274;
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
      stroke(deck, high, plank === 2 ? 0.0019 : 0.00083, assets.ink);
    }
  }

  const floor = surface(28, 4, (s, t) => {
    const x = -0.121 + s * 0.252;
    return [x, -0.003 + 0.022 * (Math.abs(2 * s - 1) ** 4), (t - 0.5) * 0.044 * Math.sin(Math.PI * s) ** 0.66];
  });
  deck.add(new Mesh(floor, assets.wood[0]));
  for (let i = 0; i < 13; i++) {
    const x = -0.105 + i * 0.0175;
    const span = 0.051 * Math.sin(Math.PI * (x + 0.13) / 0.273) ** 0.68;
    const plank = edged(deck, new BoxGeometry(i % 4 ? 0.0046 : 0.009, 0.0031, span), assets.wood[3], assets);
    plank.position.set(x, 0.005 + 0.020 * (Math.abs(x) / 0.134) ** 4, 0);
    plank.rotation.y = 0.035;
  }

  const oars = [];
  const figure = new SphereGeometry(1, 12, 8);
  const hat = new CylinderGeometry(0.0014, 0.0091, 0.0057, 14);
  const brim = new CylinderGeometry(0.0092, 0.0094, 0.0016, 14);
  const [robe, collar, strawShade, straw, skin] = assets.crew;
  const bodyPart = (parent, material, position, size, angle = 0) => {
    const part = new Mesh(figure, material);
    part.position.set(...position);
    part.scale.set(...size);
    part.rotation.z = angle;
    parent.add(part);
  };
  for (const [i, [x, side]] of [[-0.084, 1], [-0.056, -1], [-0.027, 1], [0.003, -1], [0.032, 1], [0.062, -1]].entries()) {
    const station = stations.findIndex(([stationX]) => stationX > x);
    const [ax, aw, ay] = stations[station - 1];
    const [bx, bw, by] = stations[station];
    const fraction = (x - ax) / (bx - ax);
    const rail = side * (aw + fraction * (bw - aw));
    const gunwale = ay + fraction * (by - ay);
    const peg = new Mesh(new CylinderGeometry(0.0031, 0.0039, 0.012, 9), assets.wood[0]);
    peg.position.set(x, gunwale + 0.002, rail);
    deck.add(peg);

    const pivot = new Group();
    pivot.position.set(x, gunwale + 0.0075, rail);
    deck.add(pivot);
    const length = 0.043;
    stroke(pivot, [[0, 0, -0.018], [0, 0, 0], [0, 0, 0.032]], 0.00265, assets.wood[1]);
    const bladeShape = new BoxGeometry(0.0148, 0.0027, 0.021, 1, 1, 3);
    const bladeVertices = bladeShape.attributes.position;
    for (let j = 0; j < bladeVertices.count; j++) {
      const t = bladeVertices.getZ(j) / 0.021 + 0.5;
      bladeVertices.setX(j, bladeVertices.getX(j) * (0.43 + 0.57 * Math.sin(t * Math.PI * 0.76)));
      bladeVertices.setY(j, bladeVertices.getY(j) - 0.0027 * t ** 2);
    }
    const blade = edged(pivot, bladeShape, assets.wood[2], assets);
    blade.position.z = length - 0.006;

    const rower = new Group();
    rower.position.set(x - 0.011, 0.006, rail * 0.29);
    deck.add(rower);
    bodyPart(rower, robe, [-0.004, 0.004, 0], [0.009, 0.0052, 0.008]);
    bodyPart(rower, robe, [0.002, 0.010, 0], [0.011, 0.007, 0.008], -0.45);
    bodyPart(rower, collar, [0.008, 0.012, side * 0.003], [0.008, 0.0057, 0.0045], -0.58);
    bodyPart(rower, skin, [0.012, 0.014, 0], [0.0048, 0.0055, 0.0046]);
    const headwear = new Group();
    headwear.position.set(0.013, 0.018, 0);
    headwear.rotation.z = -0.34;
    const kasa = new Mesh(hat, straw);
    kasa.position.y = 0.003;
    headwear.add(kasa, new Mesh(brim, strawShade));
    rower.add(headwear);
    const sleeve = new Mesh(figure, collar);
    const hand = new Mesh(figure, skin);
    hand.scale.set(0.0036, 0.0031, 0.0031);
    deck.add(sleeve, hand);
    oars.push({ pivot, rower, sleeve, hand, side, length, phase: i * 0.19 });
  }

  const wake = new Mesh(surface(38, 14, (u, v) => [
    -0.119 - 0.30 * u, 0, (v - 0.5) * (0.095 + 0.105 * u),
  ]), assets.wake);
  wake.name = 'Stern wake';
  wake.renderOrder = 7;
  const bow = new Mesh(surface(22, 16, (u, v) => [
    0.105 + 0.111 * u - 0.066 * (2 * v - 1) ** 2, 0, (v - 0.5) * 0.16,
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
  const light = new Vector3(-0.62, 0.83, 0.34).normalize();
  const normal = new Vector3();
  for (let i = 0; i < points.count; i++) {
    const nx = points.getX(i), ny = points.getY(i), nz = points.getZ(i);
    const terrace = 0.057 * Math.sin(22 * ny + 3.2 * nx + 1.4 * nz + phase)
      + 0.021 * Math.sin(47 * ny - 9 * nz) + 0.011 * Math.sin(35 * nx + 21 * nz);
    const fracture = 0.12 * Math.sin(5.3 * nx - 3.0 * nz + phase) + 0.053 * Math.sin(13 * nz + 6 * nx);
    const shoulder = 1 + fracture + terrace + 0.07 * ny;
    points.setXYZ(
      i,
      x + width * (nx * shoulder - 0.21 * (ny + 0.37) ** 2),
      y + height * (0.38 + 0.67 * ny + fracture * 0.25 + terrace * 0.22),
      z + depth * (nz * shoulder + ny * 0.09)
    );
    const exposure = normal.set(nx, ny, nz).dot(light);
    const ledge = 0.052 * Math.sin(22 * ny + 3.2 * nx + 1.4 * nz + phase + 0.84);
    const tone = 0.57 + 0.37 * smoothstep(-0.64, 0.66, exposure) + terrace * 1.45 + ledge;
    const wet = smoothstep(-0.25, 0.28, ny);
    const mossCap = smoothstep(0.45, 0.88, ny) * smoothstep(-0.1, 0.45, Math.sin(nx * 6.5 + phase) * Math.cos(nz * 6.5));
    const r = tone * (0.68 + 0.32 * wet) * (1 - mossCap * 0.28);
    const g = tone * (0.86 + 0.14 * wet) * (1 + mossCap * 0.08);
    const b = tone * (1 - mossCap * 0.30);
    colors.push(r, g, b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, assets.stone);
  root.add(mesh);
  // Crisp woodblock sumi ridge lines along sharp crag facets
  const lines = new LineSegments(new EdgesGeometry(geometry, 26), assets.edge);
  root.add(lines);
}

function stoneLantern(root, assets, x, y, z) {
  const lamp = new Group();
  lamp.position.set(x, y, z);
  root.add(lamp);
  for (const [height, top, bottom, center] of [
    [0.004, 0.009, 0.011, 0.002], [0.018, 0.004, 0.0045, 0.012], [0.004, 0.010, 0.007, 0.022],
    [0.007, 0.003, 0.012, 0.034], [0.004, 0.002, 0.004, 0.039],
  ]) {
    const stone = edged(lamp, new CylinderGeometry(top, bottom, height, 8), assets.lantern, assets);
    stone.position.y = center;
  }
  const chamber = new Mesh(new BoxGeometry(0.012, 0.008, 0.012), assets.ink);
  chamber.position.y = 0.027;
  lamp.add(chamber);
  const win = new Mesh(new BoxGeometry(0.0044, 0.0038, 0.0123), assets.ivory);
  win.position.y = 0.027;
  lamp.add(win);
}

export function buildMyojinTorii(assets) {
  const root = new Group();
  for (const side of [-1, 1]) {
    const post = edged(root, new CylinderGeometry(0.0045, 0.0056, 0.079, 16), assets.red, assets);
    post.position.set(side * 0.0325, 0.0395, 0);
    post.rotation.z = side * 0.085;
    const foot = new Mesh(new CylinderGeometry(0.0065, 0.0078, 0.011, 12), assets.lantern);
    foot.position.set(side * 0.036, 0.0055, 0);
    root.add(foot);
  }
  const beam = edged(root, new BoxGeometry(0.098, 0.0065, 0.0084), assets.redLight, assets);
  beam.position.y = 0.057;
  const tablet = edged(root, new BoxGeometry(0.009, 0.017, 0.004), assets.red, assets);
  tablet.position.y = 0.067;
  for (const [offset, thickness, material] of [[0, 0.0068, assets.redLight], [0.005, 0.004, assets.ink]]) {
    const roof = new BoxGeometry(0.118, thickness, 0.014, 22, 1, 1);
    const pos = roof.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + (Math.abs(pos.getX(i)) / 0.059) ** 3 * 0.011);
    edged(root, roof, material, assets).position.y = 0.080 + offset;
  }
  // Traditional Shinto Shimenawa braided rope & 3 white shide paper zigzags under the nuki crossbeam
  stroke(root, [[-0.030, 0.054, 0.005], [-0.014, 0.049, 0.006], [0, 0.047, 0.0065], [0.014, 0.049, 0.006], [0.030, 0.054, 0.005]], 0.0019, assets.ivory);
  for (const sx of [-0.015, 0, 0.015]) {
    const shide = new Mesh(new BoxGeometry(0.0036, 0.0095, 0.0012), assets.ivory);
    shide.position.set(sx, 0.043, 0.0065);
    shide.rotation.z = sx * 4.0;
    root.add(shide);
  }
  return root;
}

function addPine(root, assets, x, y, z, scale, yaw) {
  const tree = new Group();
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);
  tree.rotation.y = yaw;
  root.add(tree);
  const trunk = [[0, 0, 0], [-0.008, 0.027, 0.004], [-0.004, 0.058, -0.006], [0.024, 0.076, -0.012], [0.028, 0.104, -0.019]];
  stroke(tree, trunk, 0.0053, assets.ink);
  stroke(tree, trunk.map(([tx, ty, tz]) => [tx - 0.001, ty, tz + 0.0018]), 0.0038, assets.wood[1]);
  for (const [bx, by, bz, width, spin] of [
    [-0.041, 0.069, 0.022, 0.101, 0.23], [0.055, 0.085, 0.008, 0.094, -0.29],
    [-0.019, 0.102, -0.025, 0.09, 0.04], [0.039, 0.118, -0.025, 0.103, -0.14],
  ]) {
    const branch = [[-0.001, 0.051, -0.004], [bx * 0.52, by - 0.017, bz * 0.40], [bx, by, bz]];
    stroke(tree, branch, 0.0023, assets.bark);
    for (const side of [-1, 1]) {
      const tip = [bx + side * width * 0.26, by + 0.008, bz - side * 0.012];
      stroke(tree, [branch[1], [bx + side * width * 0.11, by - 0.004, bz], tip], 0.0011, assets.bark);
      const canopy = new Mesh(new PlaneGeometry(width * 0.74, width * 0.51), assets.pine);
      canopy.position.set(tip[0], tip[1] + 0.004, tip[2]);
      canopy.rotation.set(-0.91 + side * 0.20, spin + side * 0.24, spin + side * 0.19);
      tree.add(canopy);
    }
  }
}

export function buildMeotoIwaReef({ seed, scale = 1 }, assets) {
  const root = new Group();
  const rng = mulberry32(seed);
  // Taller "O-iwa" (husband crag) + smaller "Me-iwa" (wife crag) separated by a surf channel
  rock(root, assets, rng, -0.056, 0.008, -0.006, 0.068, 0.094, 0.056);
  rock(root, assets, rng, -0.088, 0.002, 0.016, 0.036, 0.032, 0.034);
  rock(root, assets, rng, 0.058, 0.005, 0.012, 0.050, 0.058, 0.044);
  rock(root, assets, rng, 0.084, 0.001, -0.008, 0.028, 0.024, 0.028);

  // Miniature vermilion summit Torii crowning the larger sea stack (Futami-ga-ura motif)
  const topTorii = buildMyojinTorii(assets);
  topTorii.scale.setScalar(0.46);
  topTorii.position.set(-0.054, 0.092, -0.006);
  topTorii.rotation.y = 0.28;
  root.add(topTorii);

  // Wind-swept coastal dwarf pine clinging to the smaller rock
  addPine(root, assets, 0.052, 0.050, 0.008, 0.56, -0.52);

  // Sacred braided ivory Shimenawa rope spanning the gap between the twin sea stacks + 5 sumi-outlined shide
  const ropePts = [
    [-0.036, 0.082, -0.002], [-0.015, 0.070, 0.003], [0.006, 0.066, 0.006],
    [0.028, 0.068, 0.009], [0.048, 0.074, 0.011],
  ];
  // Thin dark sumi backing strictly tucked behind/under the ivory rope so it never swallows the white rope
  stroke(root, ropePts.map(([rx, ry, rz]) => [rx, ry - 0.0024, rz - 0.0032]), 0.0036, assets.ink);
  stroke(root, ropePts, 0.0044, assets.ivory);
  stroke(root, ropePts.map(([rx, ry, rz], idx) => [rx, ry + (idx % 2 ? 0.0020 : -0.0014), rz + 0.0024]), 0.0026, assets.ivory);
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5;
    const sx = -0.024 + t * 0.062;
    const sy = 0.074 - Math.sin(t * Math.PI) * 0.011 - 0.011;
    const sz = 0.004 + t * 0.009;
    const shide = edged(root, new BoxGeometry(0.0074, 0.0175, 0.0022), assets.ivory, assets);
    shide.position.set(sx, sy, sz);
    shide.rotation.z = (t - 0.5) * 0.42;
  }

  // Dual surging reef-foam apron hugging the twin rocks
  const foam = new Mesh(surface(34, 24, (u, v) => [(u - 0.5) * 0.34, 0.001, (v - 0.5) * 0.24]), assets.reefFoam);
  foam.name = 'Reef wash';
  foam.renderOrder = 8;
  root.add(foam);
  const surfRing = new Mesh(surface(28, 20, (u, v) => [(u - 0.5) * 0.28, 0.0045, (v - 0.5) * 0.19]), assets.reefFoam);
  surfRing.rotation.y = -0.28;
  surfRing.renderOrder = 9;
  root.add(surfRing);

  root.scale.setScalar(scale);
  return root;
}

export function buildPineIslet({ seed, torii, scale }, assets) {
  const root = new Group();
  const rng = mulberry32(seed);
  rock(root, assets, rng, 0, 0.001, 0, 0.122, 0.030, 0.076);
  rock(root, assets, rng, -0.03, 0.011, -0.01, 0.069, 0.079, 0.052);
  rock(root, assets, rng, 0.041, 0.008, 0.009, 0.062, 0.050, 0.045);
  rock(root, assets, rng, -0.089, 0.005, 0.022, 0.036, 0.027, 0.035);
  addPine(root, assets, -0.038, 0.07, -0.016, 0.89, 0.13);
  addPine(root, assets, 0.038, 0.041, -0.023, 0.58, -0.68);
  if (torii) {
    const gate = buildMyojinTorii(assets);
    gate.position.set(0.056, 0.041, 0.039);
    gate.rotation.y = -0.22;
    root.add(gate);
    // Weathered granite shrine steps (石段) climbing from surf up to the coastal Torii
    for (let s = 0; s < 4; s++) {
      const st = edged(root, new BoxGeometry(0.032 - s * 0.002, 0.0055, 0.012), assets.lantern, assets);
      st.position.set(0.062 + s * 0.004, 0.035 - s * 0.007, 0.052 + s * 0.012);
      st.rotation.y = -0.22;
    }
  }
  // Layered foaming surf collar hugging the rocky islet shoreline
  const foam = new Mesh(surface(34, 24, (u, v) => [(u - 0.5) * 0.36, 0.001, (v - 0.5) * 0.26]), assets.reefFoam);
  foam.name = 'Reef wash';
  foam.renderOrder = 8;
  root.add(foam);
  const surfRing = new Mesh(surface(28, 20, (u, v) => [(u - 0.5) * 0.30, 0.0045, (v - 0.5) * 0.21]), assets.reefFoam);
  surfRing.rotation.y = 0.35;
  surfRing.renderOrder = 9;
  root.add(surfRing);
  if (torii) stoneLantern(root, assets, 0.091, 0.027, 0.028);
  root.scale.setScalar(scale);
  return root;
}
