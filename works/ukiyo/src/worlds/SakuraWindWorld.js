import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, ConeGeometry,
  CylinderGeometry, EdgesGeometry, Float32BufferAttribute, Group, LineSegments, Mesh,
  PlaneGeometry, Points, RepeatWrapping, SRGBColorSpace, ShaderMaterial, SphereGeometry, TorusGeometry,
  TubeGeometry, Vector3, Vector4,
} from 'three';
import {
  buildSakuraTree,
  createSakuraBotanicalMaterials,
} from '../systems/SakuraBotanicalSystem.js';
import {
  createSumiLineMaterial,
  createWoodblockMaterial,
  woodblockGLSL,
} from '../systems/WoodblockMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, PERIOD, SCROLL_SPEED, groundZ } from './BaseWorld.js';

const TURN = (Math.PI * 2) / PERIOD;
const MAX_PETAL_TRAILS = 28;
const MAX_WATER_RIPPLES = 12;

/**
 * 100% INDEPENDENT SPRING CHERRY GARDEN WATER TOPOGRAPHY:
 * Two irregular celadon garden lakes connected by a meandering narrow garden creek.
 */
export function gardenWaterSDF(x, y) {
  const yp = wrap(y + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
  const a = yp * TURN;
  // Multi-frequency organic shoreline coves, headlands & natural pebble inlets (ZERO geometric ovals!)
  const rippleEdge = 0.034 * Math.sin(a * 3.0 + x * 6.5)
    + 0.022 * Math.cos(a * 5.0 - x * 9.5 + 0.8)
    + 0.012 * Math.sin(a * 8.0 + x * 14.0 - 0.5);

  const dL1y = wrap(yp - 0.04 + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
  const dL1x = x - (-0.12 + 0.055 * Math.sin(dL1y * 4.4));
  const lake1 = Math.hypot(dL1x / 0.250, dL1y / 0.340) - 1.0;

  const dC1y = wrap(yp - (-0.16) + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
  const dC1x = x - 0.06;
  const cove1 = Math.hypot(dC1x / 0.165, dC1y / 0.175) - 1.0;

  const dL2y = wrap(yp - 1.12 + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
  const dL2x = x - (0.08 + 0.045 * Math.cos(dL2y * 4.2));
  const lake2 = Math.hypot(dL2x / 0.240, dL2y / 0.330) - 1.0;

  const creekCenter = -0.02 - 0.155 * Math.cos(a - 0.25) + 0.055 * Math.sin(a * 2.0 + 0.7);
  const creekHalfW = 0.064 + 0.018 * Math.sin(a * 3.0 - 0.4);
  const creek = (Math.abs(x - creekCenter) - creekHalfW) / 0.22;

  return Math.min(Math.min(lake1, cove1), Math.min(lake2, creek)) * 0.22 + rippleEdge;
}

export function gardenPathCenterX(y) {
  const a = y * TURN;
  return 0.235 + 0.095 * Math.sin(a + 0.85) - 0.042 * Math.cos(a * 2.0 - 0.30);
}

export function gardenPathSlope(y) {
  const eps = 0.005;
  return (gardenPathCenterX(y + eps) - gardenPathCenterX(y - eps)) / (2 * eps);
}

const SAKURA_FOREST = [
  // Hero Waterside Cherry Trees reaching long graceful calligraphic boughs directly over the clear celadon lake!
  { x: -0.36, y: -0.18, scale: 1.48, seed: 101, leanAngle:  0.14, posture: 'lean_over_water' },
  { x: -0.38, y:  0.14, scale: 1.44, seed: 102, leanAngle: -0.16, posture: 'lean_over_water' },
  { x: -0.33, y:  0.40, scale: 1.32, seed: 103, leanAngle: -0.38, posture: 'weeping' },
  { x:  0.18, y:  0.27, scale: 1.38, seed: 104, leanAngle:  2.75, posture: 'lean_over_water' },
  { x:  0.29, y: -0.32, scale: 1.30, seed: 105, leanAngle:  2.65, posture: 'lean_over_water' },
  { x: -0.02, y: -0.44, scale: 1.34, seed: 106, leanAngle:  1.45, posture: 'weeping' },
  // Varied Multi-Posture Spring Cherry Groves Framing Paths & Garden Terraces
  { x:  0.46, y: -0.04, scale: 1.26, seed: 107, leanAngle:  2.60, posture: 'double_trunk' },
  { x:  0.44, y:  0.38, scale: 1.28, seed: 108, leanAngle:  2.95, posture: 'tall_grove' },
  { x:  0.34, y:  0.56, scale: 1.24, seed: 109, leanAngle:  2.40, posture: 'spreading' },
  { x: -0.52, y: -0.02, scale: 1.38, seed: 110, leanAngle:  0.08, posture: 'tall_grove' },
  { x: -0.50, y:  0.32, scale: 1.32, seed: 111, leanAngle: -0.22, posture: 'double_trunk' },
  { x: -0.56, y: -0.36, scale: 1.30, seed: 112, leanAngle:  0.35, posture: 'spreading' },
  { x: -0.26, y: -0.54, scale: 1.26, seed: 113, leanAngle:  0.85, posture: 'tall_grove' },
  { x:  0.14, y: -0.56, scale: 1.28, seed: 114, leanAngle:  2.15, posture: 'double_trunk' },
  { x:  0.49, y: -0.44, scale: 1.28, seed: 115, leanAngle:  2.45, posture: 'tall_grove' },
  { x:  0.58, y: -0.14, scale: 1.32, seed: 116, leanAngle:  3.05, posture: 'spreading' },
  { x:  0.58, y:  0.22, scale: 1.28, seed: 117, leanAngle:  2.80, posture: 'tall_grove' },
  { x:  0.54, y:  0.48, scale: 1.26, seed: 118, leanAngle:  2.55, posture: 'spreading' },
  { x: -0.46, y:  0.58, scale: 1.26, seed: 119, leanAngle:  0.20, posture: 'tall_grove' },
  { x: -0.19, y:  0.54, scale: 1.24, seed: 120, leanAngle: -1.15, posture: 'lean_over_water' },
  // Second Half of Periodic Garden
  { x: -0.33, y:  0.76, scale: 1.32, seed: 121, leanAngle:  0.25, posture: 'lean_over_water' },
  { x:  0.18, y:  0.72, scale: 1.28, seed: 122, leanAngle:  2.70, posture: 'weeping' },
  { x:  0.44, y:  0.78, scale: 1.30, seed: 123, leanAngle:  2.90, posture: 'tall_grove' },
  { x: -0.54, y:  0.86, scale: 1.34, seed: 124, leanAngle:  0.10, posture: 'double_trunk' },
  { x: -0.21, y:  1.04, scale: 1.42, seed: 125, leanAngle:  0.18, posture: 'lean_over_water' },
  { x: -0.42, y:  1.16, scale: 1.32, seed: 126, leanAngle: -0.15, posture: 'tall_grove' },
  { x: -0.58, y:  1.34, scale: 1.30, seed: 127, leanAngle:  0.22, posture: 'spreading' },
  { x:  0.37, y:  1.08, scale: 1.38, seed: 128, leanAngle:  3.00, posture: 'lean_over_water' },
  { x:  0.54, y:  1.22, scale: 1.32, seed: 129, leanAngle:  2.65, posture: 'double_trunk' },
  { x:  0.36, y:  1.42, scale: 1.28, seed: 130, leanAngle:  2.30, posture: 'lean_over_water' },
  { x: -0.18, y:  1.42, scale: 1.32, seed: 131, leanAngle: -0.45, posture: 'weeping' },
  { x: -0.44, y:  1.54, scale: 1.28, seed: 132, leanAngle:  0.30, posture: 'tall_grove' },
  { x:  0.16, y:  1.58, scale: 1.26, seed: 133, leanAngle:  1.95, posture: 'spreading' },
  { x:  0.48, y:  1.60, scale: 1.30, seed: 134, leanAngle:  2.85, posture: 'tall_grove' },
  { x: -0.66, y: -0.18, scale: 1.32, seed: 135, leanAngle:  0.12, posture: 'spreading' },
  { x: -0.66, y:  0.42, scale: 1.30, seed: 136, leanAngle: -0.10, posture: 'tall_grove' },
  { x:  0.68, y: -0.34, scale: 1.32, seed: 137, leanAngle:  3.10, posture: 'double_trunk' },
  { x:  0.68, y:  0.38, scale: 1.30, seed: 138, leanAngle:  2.95, posture: 'tall_grove' },
  { x: -0.66, y:  1.08, scale: 1.32, seed: 139, leanAngle:  0.15, posture: 'spreading' },
  { x:  0.68, y:  0.96, scale: 1.30, seed: 140, leanAngle:  3.05, posture: 'tall_grove' },
];

const RUSTIC_BRIDGES = [
  { x: -0.085, y:  0.56, span: 0.235, width: 0.050, archH: 0.026, yaw:  0.08 },
  { x: -0.028, y: -0.58, span: 0.148, width: 0.046, archH: 0.021, yaw: -0.18 },
];

const YUKIMI_LANTERNS = [
  { x:  0.12, y:  0.08 },
  { x: -0.34, y: -0.02 },
  { x:  0.14, y:  0.44 },
  { x: -0.12, y:  0.86 },
  { x:  0.34, y:  1.26 },
  { x: -0.26, y: -0.38 },
];

/**
 * Faceted organic mossy Japanese garden shoreline rock (ishigumi) — ZERO smooth sphere balls!
 */
function makeGardenRockGeo(rx, ry, rz, seed) {
  const geo = new SphereGeometry(1.0, 10, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed * 0.7) * 0.22;
    const n2 = Math.cos(y * 4.2 + x * 2.4 + seed * 1.3) * 0.14;
    const r = 1.0 + n1 + n2;
    // Gently flatten underside & upper stone shelf
    if (y < 0) y *= 0.45;
    if (y > 0.55) y = 0.55 + (y - 0.55) * 0.42;
    pos.setXYZ(i, x * rx * r, y * ry * r, z * rz * r);
  }
  geo.computeVertexNormals();
  return geo;
}

function addInkOutline(mesh, thresh, lineMat) {
  const lines = new LineSegments(new EdgesGeometry(mesh.geometry, thresh), lineMat);
  lines.position.copy(mesh.position);
  lines.rotation.copy(mesh.rotation);
  lines.scale.copy(mesh.scale);
  return lines;
}

// Merge many small detail geometries (rafters, brackets, rails, studs) into one draw call.
function mergeGeos(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array, o * 2);
    o += p.attributes.position.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  return out;
}

function boxAt(sx, sy, sz, x, y, z, rotY = 0) {
  const g = new BoxGeometry(sx, sy, sz);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

// Round kawara eave-tile end caps (軒丸瓦) with mitsudomoe crest dots, repeated along the eave line.
function createEaveCapTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b3a38';
  ctx.fillRect(0, 0, 64, 32);
  const g = ctx.createRadialGradient(28, 12, 2, 32, 16, 14);
  g.addColorStop(0, '#c9c4b8');
  g.addColorStop(0.7, '#9d988d');
  g.addColorStop(1, '#6d6a63');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(32, 16, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40, 38, 36, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(32, 16, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#4a4744';
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094;
    ctx.beginPath(); ctx.arc(32 + Math.cos(a) * 4, 16 + Math.sin(a) * 4, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// Kitsuregoshi gable lattice (狐格子) with a gilded gegyo boss for irimoya gables.
function createGableLatticeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a2c24';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#8f7559';
  ctx.lineWidth = 3;
  for (let x = 8; x < 256; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  for (let y = 8; y < 256; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  // Plaster lower band + gilded gegyo boss below the ridge
  ctx.fillStyle = '#e9dfcc';
  ctx.fillRect(0, 0, 256, 34);
  ctx.fillStyle = '#c9a24c';
  ctx.beginPath(); ctx.ellipse(128, 214, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6e5222';
  ctx.lineWidth = 2;
  ctx.stroke();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDaylightParasolTexture(topHex, midHex, edgeHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.55, midHex);
  g.addColorStop(1.0, edgeHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // Subtle pleated washi-oilcloth fold shading + 48 crisp bamboo ribs (竹骨)
  const ribs = 48;
  for (let i = 0; i < ribs; i++) {
    const x = (i / ribs) * 512;
    const w = 512 / ribs;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 245, 232, 0.08)' : 'rgba(52, 22, 18, 0.10)';
    ctx.fillRect(x, 38, w, 474);
  }
  // Classic Japanese Janome (蛇の目) concentric ivory ring + antique gold hairline trim
  ctx.fillStyle = 'rgba(248, 240, 226, 0.88)';
  ctx.fillRect(0, 140, 512, 28);
  ctx.fillStyle = 'rgba(198, 158, 86, 0.62)';
  ctx.fillRect(0, 136, 512, 4);
  ctx.fillRect(0, 168, 512, 4);
  for (let i = 0; i < ribs; i++) {
    const x = (i / ribs) * 512;
    ctx.fillStyle = 'rgba(66, 36, 30, 0.68)';
    ctx.fillRect(x - 0.85, 22, 1.7, 490);
  }
  ctx.fillStyle = '#3a261d';
  ctx.fillRect(0, 0, 512, 44);
  ctx.fillStyle = 'rgba(210, 174, 108, 0.55)';
  ctx.fillRect(0, 44, 512, 5);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich Hand-Illustrated Daylight Slate-Blue Kawara Roof Atlas (#667580 -> #88969e with crisp tile ribs & shadow lines!)
 */
function createDaylightSlateRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#5a5a58');
  g.addColorStop(0.5, '#74726e');
  g.addColorStop(1.0, '#908d86');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp alternating kawara ceramic tile ribs + subtle sunlit edge bevels
  const cols = 32;
  for (let i = 0; i < cols; i++) {
    const x = (i / cols) * 512;
    ctx.fillStyle = 'rgba(42, 40, 38, 0.54)';
    ctx.fillRect(x, 0, 3.0, 512);
    ctx.fillStyle = 'rgba(242, 234, 218, 0.32)';
    ctx.fillRect(x + 3.2, 0, 2.2, 512);
  }
  const rows = 16;
  for (let r = 0; r < rows; r++) {
    const y = (r / rows) * 512;
    ctx.fillStyle = 'rgba(46, 44, 42, 0.36)';
    ctx.fillRect(0, y, 512, 2.4);
  }
  // Eave round tile end-caps (nokimarugawara) along bottom border
  ctx.fillStyle = '#4a4a48';
  ctx.fillRect(0, 488, 512, 24);
  for (let i = 0; i < cols; i++) {
    const x = (i + 0.5) * (512 / cols);
    ctx.fillStyle = '#cfc9bc';
    ctx.beginPath();
    ctx.arc(x, 500, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDaylightShojiTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#ddd0bc');
  g.addColorStop(0.5, '#f1e7d6');
  g.addColorStop(1.0, '#e6d8c2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#5c483b';
  ctx.lineWidth = 4.5;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 51) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  // Upper dark timber transoms (ranma)
  ctx.fillStyle = 'rgba(72, 56, 46, 0.28)';
  ctx.fillRect(0, 0, 256, 26);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hand-carved Edo Ishigaki Stone Masonry Wall Texture (石垣 — directly inspired by Yoshida shin-hanga prints!).
 */
function createIshigakiStoneTexture() {
  const rng = mulberry32(607);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#47433c';
  ctx.fillRect(0, 0, 512, 256);

  const tones = ['#8b8375', '#7c7467', '#9b9180', '#706a5f', '#a49b89', '#7f8370'];
  const rows = 5;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -18 + (r % 2) * 26;
    const y0 = r * rowH;
    while (x < 528) {
      const w = 44 + rng() * 44;
      const h = rowH - 4;
      const col = tones[Math.floor(rng() * tones.length)];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x + 3 + rng() * 3, y0 + 2);
      ctx.lineTo(x + w - 3 - rng() * 3, y0 + 2 + rng() * 2);
      ctx.lineTo(x + w - 2, y0 + h - 2);
      ctx.lineTo(x + 2, y0 + h - 1 - rng() * 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(42, 37, 32, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Sunlit upper mineral bevel + mossy crevice accent
      ctx.strokeStyle = 'rgba(232, 224, 206, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 6, y0 + 5);
      ctx.lineTo(x + w - 6, y0 + 5);
      ctx.stroke();
      if (rng() > 0.62) {
        ctx.fillStyle = 'rgba(106, 126, 86, 0.34)';
        ctx.fillRect(x + 4, y0 + h - 7, w * 0.55, 5);
      }
      x += w;
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Weathered Vertical Japanese Cedar Siding Texture (杉板張り) with fine woodblock plank seams & kōshi texture.
 */
function createCedarPlankTexture() {
  const rng = mulberry32(619);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7b6656';
  ctx.fillRect(0, 0, 256, 256);

  const planks = 16;
  const pw = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 0.88 + rng() * 0.24;
    ctx.fillStyle = `rgb(${Math.round(122 * shade)}, ${Math.round(101 * shade)}, ${Math.round(86 * shade)})`;
    ctx.fillRect(i * pw, 0, pw - 1.2, 256);
    ctx.fillStyle = 'rgba(46, 36, 30, 0.55)';
    ctx.fillRect(i * pw + pw - 1.4, 0, 1.4, 256);
  }
  // Subtle horizontal woodblock dampness wash near base
  const g = ctx.createLinearGradient(0, 160, 0, 256);
  g.addColorStop(0, 'rgba(48, 38, 32, 0)');
  g.addColorStop(1, 'rgba(48, 38, 32, 0.36)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 160, 256, 96);

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class SakuraWindWorld extends BaseWorld {
  constructor(audio = null, onLightRatioChange = null) {
    super('sakura', 0xf6efe2);
    this.audio = audio;
    this.onLightRatioChange = onLightRatioChange;
    this.cameraConfig = { elevationDeg: 36, azimuthDeg: 26, radius: 2.8 };
    this.compositeConfig = {
      bokashiTint: [0.99, 0.96, 0.90],
      bokashiStrength: 0.025,
    };

    this.light(0xfffcf2, 0xfcf8ec, 0xd8d6bc);

    this._createSpringMaterials();
    const bot = createSakuraBotanicalMaterials();
    this.botMats = bot;
    for (const t of bot.textures) this.textures.add(t);

    this.trails = Array.from({ length: MAX_PETAL_TRAILS }, () => new Vector4(9, 9, -99, 0));
    this.waterRipples = Array.from({ length: MAX_WATER_RIPPLES }, () => new Vector4(9, 9, -99, 0));
    this.trailCursor = 0;
    this.rippleCursor = 0;

    this.periodicItems = [];
    this.sakuraTrees = [];
    this.koiFish = [];
    this.walkers = [];
    this.swallows = [];
    this.gust = 0;
    this.lastDragPoint = null;

    this._buildGardenGroundAndLakes();
    this._buildNaturalShorelineStonesAndReeds();
    this._buildGardenArchitecture();
    this._buildSakuraForest();
    this._buildLivingSpringActors();
    this._buildSakuraPetals();

    this._syncPeriodic(0);
    this.onLightRatioChange?.(0.18);
  }

  _createSpringMaterials() {
    const roofTex = createDaylightSlateRoofTexture();
    roofTex.wrapS = RepeatWrapping;
    const eaveCapTex = createEaveCapTexture();
    const gableTex = createGableLatticeTexture();
    this.textures.add(eaveCapTex);
    this.textures.add(gableTex);
    this._archTex = { eaveCapTex, gableTex };
    const shojiTex = createDaylightShojiTexture();
    const ishigakiTex = createIshigakiStoneTexture();
    const cedarTex = createCedarPlankTexture();
    const parasolPink = createDaylightParasolTexture('#f7dce2', '#e9c5cb', '#c98c9f');
    const parasolIvory = createDaylightParasolTexture('#faf4ea', '#f0e2ce', '#d4bfa6');
    const parasolVerm = createDaylightParasolTexture('#d65c4a', '#bd3e2e', '#8e281d');
    this.textures.add(roofTex);
    this.textures.add(shojiTex);
    this.textures.add(ishigakiTex);
    this.textures.add(cedarTex);
    this.textures.add(parasolPink);
    this.textures.add(parasolIvory);
    this.textures.add(parasolVerm);

    const aoC = document.createElement('canvas');
    aoC.width = 128; aoC.height = 128;
    const aoCtx = aoC.getContext('2d');
    const g = aoCtx.createRadialGradient(64, 64, 14, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(42, 48, 38, 0.50)');
    g.addColorStop(0.55, 'rgba(54, 62, 48, 0.24)');
    g.addColorStop(1.0, 'rgba(54, 62, 48, 0.0)');
    aoCtx.fillStyle = g;
    aoCtx.fillRect(0, 0, 128, 128);
    const aoTex = new CanvasTexture(aoC);
    aoTex.colorSpace = SRGBColorSpace;
    aoTex.needsUpdate = true;
    this.textures.add(aoTex);

    this.mats = {
      wood: createWoodblockMaterial(0x887361, {
        inkHex: 0x342922, shadowHex: 0x56463a, highlightHex: 0xb49d88,
        inkStrength: 0.30, paperStrength: 0.04, map: cedarTex, mapWeight: 0.90, brushMode: 1, bokashiStrength: 0.06,
      }),
      woodDark: createWoodblockMaterial(0x5c4a3d, {
        inkHex: 0x261d18, shadowHex: 0x382c24, highlightHex: 0x857060,
        inkStrength: 0.30, paperStrength: 0.035, brushMode: 1, bokashiStrength: 0.05,
      }),
      woodLight: createWoodblockMaterial(0xae9780, {
        inkHex: 0x45372d, shadowHex: 0x766251, highlightHex: 0xd8c6b0,
        inkStrength: 0.26, paperStrength: 0.04, brushMode: 1, bokashiStrength: 0.05,
      }),
      slateRoof: createWoodblockMaterial(0x706e6a, {
        inkHex: 0x2a2928, shadowHex: 0x484644, highlightHex: 0xa4a098,
        inkStrength: 0.26, paperStrength: 0.045, map: roofTex, mapWeight: 0.95, brushMode: 2, bokashiStrength: 0.06,
      }),
      plaster: createWoodblockMaterial(0xefe5d4, {
        inkHex: 0x62574b, shadowHex: 0xc6baa6, highlightHex: 0xfaf5ec,
        inkStrength: 0.24, paperStrength: 0.05, brushMode: 0, bokashiStrength: 0.04,
      }),
      dayShoji: createWoodblockMaterial(0xffffff, {
        inkHex: 0x58473b, shadowHex: 0xd4c6b0, highlightHex: 0xf8f1e6,
        inkStrength: 0.16, paperStrength: 0.03, map: shojiTex, mapWeight: 0.96, brushMode: 1, bokashiStrength: 0.03,
      }),
      ishigaki: createWoodblockMaterial(0x91887a, {
        inkHex: 0x36312a, shadowHex: 0x5a544a, highlightHex: 0xc4bca8,
        inkStrength: 0.32, paperStrength: 0.045, map: ishigakiTex, mapWeight: 0.95, brushMode: 2, bokashiStrength: 0.06,
      }),
      gardenStone: createWoodblockMaterial(0x8a8c82, {
        inkHex: 0x363d36, shadowHex: 0x565d54, highlightHex: 0xbebfb2,
        inkStrength: 0.32, paperStrength: 0.045, brushMode: 2, bokashiStrength: 0.06,
      }),
      mossRock: createWoodblockMaterial(0x76896b, {
        inkHex: 0x2f3d2b, shadowHex: 0x4b5e43, highlightHex: 0xb2c49c,
        inkStrength: 0.28, paperStrength: 0.04, brushMode: 2, bokashiStrength: 0.05,
      }),
      reedGreen: createWoodblockMaterial(0x69855d, {
        inkHex: 0x2a3b26, shadowHex: 0x435b3b, highlightHex: 0xa0bd8a,
        inkStrength: 0.22, doubleSide: true,
      }),
      mutedVermilion: createWoodblockMaterial(0xd43826, {
        inkHex: 0x48140e, shadowHex: 0x821e16, highlightHex: 0xf8765c,
        inkStrength: 0.30, paperStrength: 0.035, bokashiStrength: 0.04,
      }),
      norenIndigo: createWoodblockMaterial(0x285478, {
        inkHex: 0x102436, shadowHex: 0x1a3852, highlightHex: 0x588eb4, inkStrength: 0.26, doubleSide: true,
      }),
      bronzeFinial: createWoodblockMaterial(0xc6a048, {
        inkHex: 0x483814, shadowHex: 0x826422, highlightHex: 0xf6de8e, inkStrength: 0.28,
      }),
      nodateCanopy: createWoodblockMaterial(0xffffff, {
        inkHex: 0x501c16, map: parasolVerm, mapWeight: 0.96, doubleSide: true, brushMode: 3, inkStrength: 0.18,
      }),
      inkLine: createSumiLineMaterial(0.46, 0x342b25),
      groundAo: new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uMap: { value: aoTex } },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; void main() { gl_FragColor = texture2D(uMap, vUv); }`,
      }),
      // 38-deg directional grounded contact shadow (cool-slate shin-hanga wash grounding buildings & cherry trunks)
      castShadow: new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uMap: { value: aoTex } },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; void main() { float a = texture2D(uMap, vUv).a; gl_FragColor = vec4(0.14, 0.21, 0.28, a * 0.48); }`,
      }),
      parasolPink,
      parasolIvory,
      roofRidge: createWoodblockMaterial(0x4d4b48, {
        inkHex: 0x1c1b1a, shadowHex: 0x33312e, highlightHex: 0x8f8b84,
        inkStrength: 0.30, paperStrength: 0.04, brushMode: 2, bokashiStrength: 0.05,
      }),
      roofFascia: createWoodblockMaterial(0x4c3b31, {
        inkHex: 0x1f1813, shadowHex: 0x31261f, highlightHex: 0x7d6656,
        inkStrength: 0.30, paperStrength: 0.035, brushMode: 1, doubleSide: true, bokashiStrength: 0.05,
      }),
      kawaraCap: createWoodblockMaterial(0xffffff, {
        inkHex: 0x2a2928, map: this._archTex.eaveCapTex, mapWeight: 0.96, inkStrength: 0.16,
        paperStrength: 0.03, doubleSide: true, brushMode: 2, bokashiStrength: 0.03,
      }),
      gableLattice: createWoodblockMaterial(0xffffff, {
        inkHex: 0x2a201a, map: this._archTex.gableTex, mapWeight: 0.96, inkStrength: 0.18,
        paperStrength: 0.03, doubleSide: true, brushMode: 1, bokashiStrength: 0.03,
      }),
      templeVerm: createWoodblockMaterial(0xb4432f, {
        inkHex: 0x3e120c, shadowHex: 0x74261a, highlightHex: 0xe2785c,
        inkStrength: 0.28, paperStrength: 0.035, brushMode: 1, bokashiStrength: 0.04,
      }),
      lanternPaper: createWoodblockMaterial(0xd9573b, {
        inkHex: 0x4a1610, shadowHex: 0x9a2e1e, highlightHex: 0xffb08a,
        inkStrength: 0.20, paperStrength: 0.05, bokashiStrength: 0.03,
      }),
    };
  }

  _buildGardenGroundAndLakes() {
    const vertShader = /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `;

    const fragShader = /* glsl */`
      varying vec3 vWorld;
      uniform float uTime, uScroll, uLayer;
      uniform vec4 uTrails[${MAX_PETAL_TRAILS}];
      uniform vec4 uRipples[${MAX_WATER_RIPPLES}];
      ${glslNoise}
      ${woodblockGLSL}

      const float PERIOD_F = ${PERIOD.toFixed(4)};
      const float TURN_F = ${TURN.toFixed(6)};

      float wrapP(float v) {
        return mod(v + PERIOD_F * 0.5, PERIOD_F) - PERIOD_F * 0.5;
      }

      float gardenWaterSDF(float x, float y) {
        float yp = wrapP(y);
        float a = yp * TURN_F;
        float rippleEdge = 0.034 * sin(a * 3.0 + x * 6.5)
          + 0.022 * cos(a * 5.0 - x * 9.5 + 0.8)
          + 0.012 * sin(a * 8.0 + x * 14.0 - 0.5);
        float dL1y = wrapP(yp - 0.04);
        float dL1x = x - (-0.12 + 0.055 * sin(dL1y * 4.4));
        float lake1 = length(vec2(dL1x / 0.250, dL1y / 0.340)) - 1.0;

        float dC1y = wrapP(yp - (-0.16));
        float dC1x = x - 0.06;
        float cove1 = length(vec2(dC1x / 0.165, dC1y / 0.175)) - 1.0;

        float dL2y = wrapP(yp - 1.12);
        float dL2x = x - (0.08 + 0.045 * cos(dL2y * 4.2));
        float lake2 = length(vec2(dL2x / 0.240, dL2y / 0.330)) - 1.0;

        float creekCenter = -0.02 - 0.155 * cos(a - 0.25) + 0.055 * sin(a * 2.0 + 0.7);
        float creekHalfW = 0.064 + 0.018 * sin(a * 3.0 - 0.4);
        float creek = (abs(x - creekCenter) - creekHalfW) / 0.22;

        return min(min(lake1, cove1), min(lake2, creek)) * 0.22 + rippleEdge;
      }

      float pathCenter(float y) {
        float a = y * TURN_F;
        return 0.235 + 0.095 * sin(a + 0.85) - 0.042 * cos(a * 2.0 - 0.30);
      }

      void main() {
        float x = vWorld.x;
        float y = wrapP(vWorld.z - uScroll);
        float sdf = gardenWaterSDF(x, y);

        if (uLayer > 0.5 && sdf < 0.0) discard;

        // === LAYER 0: CRYSTAL-CLEAR SHIN-HANGA TURQUOISE-CELADON WATER (NO MECHANICAL WHITE STRIPES!) ===
        if (uLayer < 0.5 && sdf < 0.0) {
          float depth = clamp(-sdf / 0.155, 0.0, 1.0);
          vec2 wp = vec2(x, vWorld.z - uScroll);
          vec2 dirHoriz = vec2( 0.899, 0.438);
          vec2 dirDown  = vec2(-0.438, 0.899);
          float sh = dot(wp, dirHoriz);
          float sv = dot(wp, dirDown);
          float current = fbm2(vec2(sh * 5.2, sv * 8.5 - uTime * 0.035), 3);

          vec3 waterShoal = vec3(0.885, 0.948, 0.915);
          vec3 waterMint  = vec3(0.585, 0.845, 0.862);
          vec3 waterDeep  = vec3(0.285, 0.568, 0.715);
          vec3 colSrgb = mix(waterShoal, mix(waterMint, waterDeep, smoothstep(0.18, 0.86, depth + (current - 0.5) * 0.22)), smoothstep(0.0, 0.24, depth));

          // Delicate hand-carved woodblock flow contours (soft organic long ripples, ZERO mechanical high-freq stripes!)
          float waveFlow = sin((sv - uTime * 0.018) * 34.0 + current * 5.8 + sin(sh * 9.0) * 1.4) * 0.5 + 0.5;
          float fineLine = smoothstep(0.82, 0.96, waveFlow) * smoothstep(0.32, 0.74, valueNoise(vec2(sh * 14.0, sv * 24.0)));
          float softSheen = smoothstep(0.54, 0.84, fbm2(vec2(sh * 6.5, (sv - uTime * 0.012) * 18.0), 2));
          colSrgb = mix(colSrgb, vec3(0.955, 0.945, 0.895), softSheen * 0.14 + fineLine * 0.16 * depth);

          // Organic trembling dark-blue vertical reflections of stone shore, bridge pilings & waterside pavilion (Hasui / Kasamatsu Shin-Hanga reflections!)
          float bankRefl = exp(-max(-sdf, 0.0) / 0.074) * (0.58 + 0.42 * valueNoise(vec2(sh * 14.0, sv * 20.0)));
          float tremble = 0.36 + 0.64 * sin((sv - uTime * 0.015) * 58.0 + current * 4.5);
          colSrgb = mix(colSrgb, vec3(0.145, 0.285, 0.395), bankRefl * tremble * 0.64);

          float br1 = exp(-pow(wrapP(y - 0.54) / 0.078, 2.0)) * exp(-pow((x + 0.02) / 0.165, 2.0));
          float br2 = exp(-pow(wrapP(y + 0.58) / 0.076, 2.0)) * exp(-pow((x + 0.15) / 0.155, 2.0));
          float pavRefl = exp(-pow(wrapP(y + 0.08) / 0.125, 2.0)) * exp(-pow((x - 0.09) / 0.125, 2.0));
          float archRefl = clamp((max(br1, br2) + pavRefl * 1.05) * (0.38 + 0.62 * tremble), 0.0, 1.0);
          colSrgb = mix(colSrgb, vec3(0.115, 0.225, 0.330), archRefl * 0.74);

          // Luminous rippled cherry-blossom pink reflections trembling across the turquoise-celadon pond beneath overhanging boughs!
          float blossomZone = (1.0 - smoothstep(0.01, 0.85, depth)) * smoothstep(0.22, 0.68, fbm2(vec2(sh * 4.8 + sin(sv * 18.0) * 0.12, sv * 6.5), 3));
          float blossomSlice = 0.45 + 0.55 * sin((sv - uTime * 0.014) * 52.0 + current * 4.0);
          colSrgb = mix(colSrgb, vec3(0.992, 0.805, 0.865), blossomZone * blossomSlice * 0.66);

          // Submerged river pebbles peeking clearly in shallow crystal edge
          float pebble = smoothstep(0.62, 0.84, valueNoise(wp * 52.0)) * (1.0 - smoothstep(0.0, 0.22, depth));
          colSrgb = mix(colSrgb, vec3(0.66, 0.72, 0.68), pebble * 0.38);

          float shoreInk = 1.0 - smoothstep(0.0, 0.011, -sdf);
          colSrgb = mix(colSrgb, vec3(0.18, 0.26, 0.28), shoreInk * 0.72);

          float ripPush = 0.0;
          for (int i = 0; i < ${MAX_WATER_RIPPLES}; i++) {
            vec4 R = uRipples[i];
            float age = uTime - R.z;
            if (age < 0.0 || age > 2.8 || R.w <= 0.01) continue;
            float rad = 0.012 + age * 0.072;
            float dist = length(vWorld.xz - R.xy);
            float ring = exp(-pow((dist - rad) / 0.006, 2.0)) * (1.0 - age / 2.8);
            float ring2 = exp(-pow((dist - rad * 0.60) / 0.005, 2.0)) * (1.0 - age / 2.8) * 0.55;
            colSrgb = mix(colSrgb, vec3(0.985, 0.965, 0.915), clamp((ring + ring2) * R.w * 0.72, 0.0, 0.80));
            ripPush += (ring + ring2) * R.w;
          }

          vec2 pUv = vec2(sh * 13.0 + sin(sv * 4.5 - uTime * 0.22) * 0.45, sv * 18.0 - uTime * 0.14);
          float pStream = smoothstep(0.62, 0.80, fbm2(pUv * vec2(0.45, 0.32), 2) + (1.0 - depth) * 0.10 - ripPush * 0.35);
          float pSpeck = smoothstep(0.66, 0.86, valueNoise(pUv * 4.8)) * pStream;
          colSrgb = mix(colSrgb, vec3(0.988, 0.855, 0.892), pStream * 0.22 + pSpeck * 0.68);

          colSrgb += vec3(washiFiber(wp * 3.2) * 0.30);
          gl_FragColor = vec4(pigmentToLinear(clamp(colSrgb, 0.0, 1.0)), 1.0);
          #include <colorspace_fragment>
          return;
        }

        // === LAYER 1: BRIGHT SHIN-HANGA SPRING GARDEN TERRAIN (NO FLAT UNIFORM GREEN LAWN!) ===
        vec2 bp = vec2(x, vWorld.z - uScroll);
        float terrainMacro = fbm2(bp * 2.5 + 0.7, 3);
        float mossPatch    = fbm2(bp * 4.2 + vec2(2.4, -1.3), 3);
        float microGrain   = valueNoise(bp * 58.0);
        float fineTooth    = valueNoise(bp * 145.0);

        // 1. Cohesive Shin-Hanga spring meadow earth (warm sunlight cream-ochre interwoven with rich layered woodblock moss embankments — NO isolated blurry green blobs!)
        vec3 washiCream = vec3(0.935, 0.892, 0.805);
        vec3 warmEarth  = vec3(0.848, 0.785, 0.675);
        vec3 colSrgb = mix(warmEarth, washiCream, smoothstep(0.24, 0.78, terrainMacro * 0.70 + microGrain * 0.30));

        // 2. Crisp terraced woodblock moss & spring grass embankment with hand-carved grass-blade hatching
        float contourStep = mossPatch * 0.58 + (1.0 - terrainMacro) * 0.42 + (valueNoise(bp * 32.0) - 0.5) * 0.18 + (1.0 - smoothstep(0.02, 0.24, sdf)) * 0.24;
        float vegMask = smoothstep(0.38, 0.47, contourStep);
        float vegEdgeInk = smoothstep(0.35, 0.41, contourStep) * (1.0 - smoothstep(0.41, 0.48, contourStep));
        vec3 mossDeep   = vec3(0.225, 0.405, 0.255);
        vec3 mossFresh  = vec3(0.445, 0.642, 0.375);
        vec3 sproutGold = vec3(0.755, 0.815, 0.510);
        vec3 vegCol = mix(mossDeep, mix(mossFresh, sproutGold, smoothstep(0.38, 0.82, microGrain * 0.50 + terrainMacro * 0.50)), smoothstep(0.18, 0.72, mossPatch));
        // Crisp vertical woodblock grass-tuft strokes & moss stippling
        float grassBlade = smoothstep(0.60, 0.84, valueNoise(vec2(bp.x * 115.0, bp.y * 28.0))) * smoothstep(0.35, 0.75, valueNoise(bp * 22.0));
        float grassHi = smoothstep(0.70, 0.90, valueNoise(vec2(bp.x * 95.0 + 3.1, bp.y * 24.0)));
        vegCol = mix(vegCol, vec3(0.135, 0.255, 0.165), grassBlade * 0.44);
        vegCol = mix(vegCol, vec3(0.835, 0.875, 0.585), grassHi * 0.24);
        colSrgb = mix(colSrgb, vegCol, vegMask * 0.92);
        colSrgb = mix(colSrgb, vec3(0.18, 0.29, 0.19), vegEdgeInk * 0.52);

        // 3. Natural cobblestone & mossy stone shoreline transition with crisp woodblock shore keyline
        float shoalBand = 1.0 - smoothstep(0.002, 0.048 + (microGrain - 0.5) * 0.018, sdf);
        float cobbleNoise = valueNoise(bp * 46.0);
        vec3 cobbleCol = mix(vec3(0.665, 0.682, 0.648), vec3(0.845, 0.818, 0.745), smoothstep(0.35, 0.76, cobbleNoise));
        float cobbleCrevice = smoothstep(0.64, 0.86, valueNoise(bp * 86.0));
        cobbleCol = mix(cobbleCol, vec3(0.28, 0.34, 0.32), cobbleCrevice * 0.54);
        colSrgb = mix(colSrgb, cobbleCol, shoalBand * 0.86);

        float rimInk = exp(-max(sdf, 0.0) / 0.0075);
        colSrgb = mix(colSrgb, vec3(0.17, 0.22, 0.21), rimInk * 0.74);

        // 4. Winding warm sunlit earth & carved stepping-stone hanami promenade (賞花小径)
        float pDist = abs(x - pathCenter(y));
        float pathNoise = (valueNoise(bp * 22.0) - 0.5) * 0.014;
        float pathMask = (1.0 - smoothstep(0.034, 0.060 + pathNoise, pDist)) * smoothstep(0.012, 0.030, sdf);
        vec3 pathWarm = vec3(0.855, 0.772, 0.652);
        vec3 pathSun  = vec3(0.968, 0.935, 0.858);
        vec3 pathCol  = mix(pathWarm, pathSun, smoothstep(0.22, 0.78, microGrain)) + (fineTooth - 0.5) * 0.036;
        float pathBorder = smoothstep(0.038, 0.056, pDist) * (1.0 - smoothstep(0.056, 0.072, pDist)) * smoothstep(0.014, 0.034, sdf);
        colSrgb = mix(colSrgb, vec3(0.48, 0.54, 0.38), pathBorder * 0.36);
        colSrgb = mix(colSrgb, pathCol, pathMask * 0.94);

        // Organic irregular Kyoto garden stepping stones (自然飛び石 — varied shapes, tilt, soft mossy collar)
        float stepCoord = (vWorld.z - uScroll) * 14.5;
        float stepIdx = floor(stepCoord);
        float stepF = fract(stepCoord) - 0.5;
        float hSt1 = hash21(vec2(stepIdx, 3.17));
        float hSt2 = hash21(vec2(stepIdx, 11.43));
        float hSt3 = hash21(vec2(stepIdx, 19.71));
        float stepSide = (mod(stepIdx, 2.0) - 0.5) * (0.013 + hSt1 * 0.009) + (hSt2 - 0.5) * 0.008;
        float stAng = (hSt3 - 0.5) * 0.65;
        vec2 stLocal = vec2((x - pathCenter(y) - stepSide) * 25.0, (stepF + (hSt1 - 0.5) * 0.14) * 2.55);
        mat2 stRot = mat2(cos(stAng), -sin(stAng), sin(stAng), cos(stAng));
        vec2 stP = stRot * stLocal * vec2(0.86 + hSt2 * 0.34, 0.84 + hSt3 * 0.32);
        float stEdgeWarp = (valueNoise(bp * 42.0 + stepIdx * 1.7) - 0.5) * 0.18
                         + (valueNoise(bp * 88.0) - 0.5) * 0.07;
        float stDist = length(stP) + stEdgeWarp;
        float stRad = 0.34 + hSt1 * 0.09;
        float stoneDisc = (1.0 - smoothstep(stRad - 0.04, stRad + 0.03, stDist)) * pathMask;
        float stoneMoss = smoothstep(stRad - 0.02, stRad + 0.04, stDist) * (1.0 - smoothstep(stRad + 0.04, stRad + 0.13, stDist)) * pathMask;
        float stoneShadow = (1.0 - smoothstep(stRad - 0.02, stRad + 0.09, length(stP - vec2(0.08, 0.10)) + stEdgeWarp)) * pathMask * (1.0 - stoneDisc);
        float stoneBorder = smoothstep(stRad - 0.04, stRad + 0.01, stDist) * (1.0 - smoothstep(stRad + 0.01, stRad + 0.06, stDist)) * pathMask;
        vec3 stCool = mix(vec3(0.58, 0.60, 0.57), vec3(0.66, 0.64, 0.58), hSt2);
        vec3 stWarm = mix(vec3(0.76, 0.75, 0.70), vec3(0.82, 0.79, 0.73), hSt3);
        vec3 stoneShade = mix(stCool, stWarm, smoothstep(-0.32, 0.34, stP.y + stP.x * 0.4));
        colSrgb = mix(colSrgb, vec3(0.44, 0.49, 0.35), stoneMoss * 0.44);
        colSrgb = mix(colSrgb, vec3(0.42, 0.38, 0.32), stoneShadow * 0.38);
        colSrgb = mix(colSrgb, stoneShade + (fineTooth - 0.5) * 0.05, stoneDisc * 0.90);
        colSrgb = mix(colSrgb, vec3(0.28, 0.30, 0.27), stoneBorder * 0.36);

        float driftZone = smoothstep(0.46, 0.78, fbm2(bp * 5.2 + 2.7, 3) + shoalBand * 0.14);
        float petalGrain = smoothstep(0.68, 0.87, valueNoise(bp * 78.0)) * driftZone;
        colSrgb = mix(colSrgb, vec3(0.975, 0.845, 0.878), driftZone * 0.20);
        colSrgb = mix(colSrgb, vec3(0.995, 0.878, 0.908), petalGrain * 0.84);

        for (int i = 0; i < ${MAX_PETAL_TRAILS}; i++) {
          vec4 tr = uTrails[i];
          float age = uTime - tr.z;
          if (age < 0.0 || age > 10.0 || tr.w <= 0.01) continue;
          float d = length(vWorld.xz - tr.xy);
          float fade = 1.0 - smoothstep(6.0, 10.0, age);
          float scatter = (1.0 - smoothstep(0.005, 0.024, d)) * fade * tr.w;
          colSrgb = mix(colSrgb, vec3(0.97, 0.79, 0.84), scatter * 0.74);
        }

        colSrgb += (fineTooth - 0.5) * 0.038 + vec3(washiFiber(bp * 3.0) * 0.34);
        gl_FragColor = vec4(pigmentToLinear(clamp(colSrgb, 0.0, 1.0)), 1.0);
        #include <colorspace_fragment>
      }
    `;

    const cleanFrag = fragShader;

    const mkUniforms = (layer) => ({
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uLayer: { value: layer },
      uTrails: { value: this.trails },
      uRipples: { value: this.waterRipples },
    });

    this.groundMat = new ShaderMaterial({ uniforms: mkUniforms(0.0), vertexShader: vertShader, fragmentShader: cleanFrag });
    this.groundMat.uniforms.uTrails.value = this.trails;
    this.groundMat.uniforms.uRipples.value = this.waterRipples;
    const waterPlane = new Mesh(new PlaneGeometry(3.2, 3.2), this.groundMat);
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = 0.0;
    waterPlane.userData.sakuraWater = true;
    this.scene.add(waterPlane);

    this.bankGroundMat = new ShaderMaterial({ uniforms: mkUniforms(1.0), vertexShader: vertShader, fragmentShader: cleanFrag });
    this.bankGroundMat.uniforms.uTrails.value = this.trails;
    this.bankGroundMat.uniforms.uRipples.value = this.waterRipples;
    const bankPlane = new Mesh(new PlaneGeometry(3.2, 3.2), this.bankGroundMat);
    bankPlane.rotation.x = -Math.PI / 2;
    bankPlane.position.y = 0.016;
    bankPlane.userData.sakuraGround = true;
    this.scene.add(bankPlane);
    this.groundPlane = bankPlane;
  }

  /**
   * Natural Japanese Garden Ishigumi Shoreline Rocks + Delicate Spring Pond Reeds framing the celadon coves!
   */
  _buildNaturalShorelineStonesAndReeds() {
    const rng = mulberry32(419);
    // Sample perimeter points tightly around gardenWaterSDF ~ 0.008 across the entire PERIOD!
    const rockSites = [];
    for (let iy = 0; iy < 34; iy++) {
      const y = -1.16 + (iy / 34) * PERIOD;
      for (let ix = 0; ix < 24; ix++) {
        const x = -0.58 + (ix / 24) * 1.16;
        const d = gardenWaterSDF(x, y);
        if (d > -0.008 && d < 0.018 && rng() > 0.50) {
          // Keep clear of rustic bridges & pavilion pier
          if (Math.abs(y - 0.54) < 0.07 || Math.abs(y + 0.58) < 0.07 || (Math.abs(y + 0.14) < 0.08 && x > 0.06)) continue;
          rockSites.push({ x, y });
        }
      }
    }

    rockSites.forEach((s, idx) => {
      const rx = 0.016 + rng() * 0.014;
      const ry = 0.010 + rng() * 0.009;
      const rz = 0.014 + rng() * 0.013;
      const rock = new Mesh(makeGardenRockGeo(rx, ry, rz, idx * 7 + 3), rng() > 0.42 ? this.mats.mossRock : this.mats.gardenStone);
      const grp = new Group();
      grp.add(rock, addInkOutline(rock, 34, this.mats.inkLine));

      // Add a tiny companion stone or cluster of slender spring pond reeds (芦苇)
      if (rng() > 0.48) {
        const r2 = new Mesh(makeGardenRockGeo(rx * 0.62, ry * 0.65, rz * 0.64, idx * 13 + 1), this.mats.gardenStone);
        r2.position.set(rx * 0.72, -0.002, rz * 0.45);
        grp.add(r2);
      }
      if (rng() > 0.40) {
        for (let b = 0; b < 4; b++) {
          const h = 0.022 + rng() * 0.016;
          const blade = new Mesh(new ConeGeometry(0.0014, h, 4), this.mats.reedGreen);
          blade.position.set((rng() - 0.5) * 0.020, h * 0.45, (rng() - 0.5) * 0.020);
          blade.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI, (rng() - 0.5) * 0.35);
          grp.add(blade);
        }
      }

      this.scene.add(grp);
      this.periodicItems.push({ object: grp, baseY: 0.010, x: s.x, y: s.y, yaw: rng() * Math.PI * 2 });
    });

    // Protruding mossy river boulders emerging gently from clear shallow creek & lake (Shinsui woodblock motif!)
    const creekRocks = [
      { x: -0.22, y:  0.14, sx: 0.026, sy: 0.014, sz: 0.018 },
      { x: -0.05, y:  0.24, sx: 0.022, sy: 0.012, sz: 0.016 },
      { x: -0.17, y: -0.18, sx: 0.024, sy: 0.013, sz: 0.017 },
      { x:  0.04, y:  1.22, sx: 0.025, sy: 0.014, sz: 0.018 },
      { x: -0.04, y:  0.96, sx: 0.020, sy: 0.011, sz: 0.015 },
    ];
    creekRocks.forEach((cr, idx) => {
      const grp = new Group();
      const b = new Mesh(makeGardenRockGeo(cr.sx, cr.sy, cr.sz, 701 + idx * 17), idx % 2 === 0 ? this.mats.mossRock : this.mats.gardenStone);
      grp.add(b, addInkOutline(b, 34, this.mats.inkLine));
      this.scene.add(grp);
      this.periodicItems.push({ object: grp, baseY: 0.002, x: cr.x, y: cr.y, yaw: idx * 1.1 });
    });
  }

  /**
   * Real Japanese kawara roof generator (入母屋 / 宝形): concave sori slope, swept-up corners,
   * down-slope tile ribs per face, kayaoi fascia + round eave-tile caps, tubular hip ridges,
   * onigawara end blocks and (irimoya) a kitsuregoshi gable with hafu bargeboards.
   */
  _buildKawaraRoof({ w, d, h, type = 'hogyo', lift = 0.45, thick = 0.0034, seg = 30 }) {
    const grp = new Group();
    const hx = w * 0.5;
    const hz = d * 0.5;
    const isIri = type === 'irimoya';
    const gableZ = isIri ? Math.max(0, hz - hx) + hx * 0.22 : 0;
    const yBase = h * 0.42;
    const profile = (r) => h * Math.pow(Math.max(0, 1 - r), 1.35);
    const rx0 = 1 - Math.pow(yBase / h, 1 / 1.35);

    const faceInfo = (x, z) => {
      const rx = Math.min(1, Math.abs(x) / hx);
      const rz = isIri
        ? Math.min(1, Math.max(0, Math.abs(z) - gableZ) / Math.max(hz - gableZ, 1e-4))
        : Math.min(1, Math.abs(z) / hz);
      return { rx, rz };
    };
    const heightAt = (x, z) => {
      const { rx, rz } = faceInfo(x, z);
      let y;
      if (isIri) {
        y = profile(rx);
        if (Math.abs(z) > gableZ) y = Math.min(y, yBase * Math.pow(Math.max(0, 1 - rz), 1.35));
      } else {
        y = profile(Math.max(rx, rz));
      }
      const rzc = Math.min(1, Math.abs(z) / hz);
      return y + h * lift * Math.pow(rx * rzc, 2.6);
    };

    // 1) Tiled roof surface with per-face down-slope rib UVs
    const geo = new PlaneGeometry(w, d, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, heightAt(x, z));
      const { rx, rz } = faceInfo(x, z);
      let sideFace = rx >= rz;
      if (isIri && Math.abs(z) > gableZ && heightAt(x, z) < profile(rx) - 1e-5) sideFace = false;
      const u = (sideFace ? z : x) / 0.134;
      const v = 1 - (sideFace ? rx : rz);
      uv.setXY(i, u, v);
    }
    geo.computeVertexNormals();
    grp.add(new Mesh(geo, this.mats.slateRoof));

    // 2) Eave ribbons: kayaoi fascia board + round tile caps following the swept eave line
    const perim = [];
    const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    for (let e = 0; e < 4; e++) {
      const [ax, az] = corners[e];
      const [bx, bz] = corners[(e + 1) % 4];
      for (let k = 0; k < seg; k++) {
        const t = k / seg;
        perim.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      }
    }
    perim.push(perim[0]);
    const ribbon = (off, yTop, yBot, mat) => {
      const verts = [];
      const uvs = [];
      const idx = [];
      let acc = 0;
      for (let k = 0; k < perim.length; k++) {
        const [x, z] = perim[k];
        if (k > 0) acc += Math.hypot(x - perim[k - 1][0], z - perim[k - 1][1]);
        let nx = Math.abs(Math.abs(x) - hx) < 1e-6 ? Math.sign(x) : 0;
        let nz = Math.abs(Math.abs(z) - hz) < 1e-6 ? Math.sign(z) : 0;
        const nl = Math.hypot(nx, nz) || 1;
        nx /= nl; nz /= nl;
        const y = heightAt(x, z);
        verts.push(x + nx * off, y + yTop, z + nz * off, x + nx * off, y + yBot, z + nz * off);
        uvs.push(acc / 0.0046, 1, acc / 0.0046, 0);
        if (k > 0) {
          const a = (k - 1) * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const rg = new BufferGeometry();
      rg.setAttribute('position', new Float32BufferAttribute(verts, 3));
      rg.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
      rg.setIndex(idx);
      rg.computeVertexNormals();
      return new Mesh(rg, mat);
    };
    grp.add(ribbon(0.0009, 0.0009, -thick * 0.42, this.mats.kawaraCap));
    grp.add(ribbon(0.0002, -thick * 0.40, -thick, this.mats.roofFascia));

    // 3) Tubular ridges (大棟 / 降棟) sweeping up at the corners + onigawara blocks
    const ridgeR = Math.max(0.0013, thick * 0.55);
    const ridgeTube = (x0, z0, x1, z1, rad) => {
      const pts = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        pts.push(new Vector3(x, heightAt(x, z) + rad * 0.75, z));
      }
      return new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 22, rad, 6, false), this.mats.roofRidge);
    };
    const oni = [];
    if (isIri) {
      grp.add(ridgeTube(0, -gableZ, 0, gableZ, ridgeR * 1.35));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          grp.add(ridgeTube(sx * hx, sz * hz, sx * rx0 * hx, sz * gableZ, ridgeR));
          oni.push(boxAt(ridgeR * 3.0, ridgeR * 3.0, ridgeR * 3.0, sx * hx * 0.97, heightAt(sx * hx, sz * hz) + ridgeR * 1.4, sz * hz * 0.97, Math.PI / 4));
        }
        oni.push(boxAt(ridgeR * 4.2, ridgeR * 5.2, ridgeR * 2.6, 0, h + ridgeR * 2.4, sx * gableZ));
      }

      // Kitsuregoshi gable triangles + hafu bargeboards + gilt kanamono studs
      const gold = [];
      const hafu = [];
      for (const sz of [-1, 1]) {
        const z = sz * gableZ;
        const tg = new BufferGeometry();
        tg.setAttribute('position', new Float32BufferAttribute([
          -rx0 * hx, yBase, z, rx0 * hx, yBase, z, 0, h, z,
        ], 3));
        tg.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
        tg.computeVertexNormals();
        grp.add(new Mesh(tg, this.mats.gableLattice));
        const len = Math.hypot(rx0 * hx, h - yBase) * 1.12;
        const ang = Math.atan2(h - yBase, rx0 * hx);
        for (const sx of [-1, 1]) {
          const hb = new BoxGeometry(len, ridgeR * 1.9, ridgeR * 1.3);
          hb.rotateZ(sx * -ang);
          hb.translate(sx * rx0 * hx * 0.5, (h + yBase) * 0.5 + ridgeR, z + sz * ridgeR * 0.8);
          hafu.push(hb);
          gold.push(boxAt(ridgeR * 1.0, ridgeR * 1.0, ridgeR * 0.6, sx * rx0 * hx * 0.25, h - (h - yBase) * 0.25 + ridgeR * 1.4, z + sz * ridgeR * 1.6));
          gold.push(boxAt(ridgeR * 1.0, ridgeR * 1.0, ridgeR * 0.6, sx * rx0 * hx * 0.72, yBase + (h - yBase) * 0.28 + ridgeR * 1.4, z + sz * ridgeR * 1.6));
        }
        gold.push(boxAt(ridgeR * 2.2, ridgeR * 1.6, ridgeR * 0.8, 0, h - ridgeR * 0.6, z + sz * ridgeR * 1.8));
      }
      grp.add(new Mesh(mergeGeos(hafu), this.mats.roofFascia));
      grp.add(new Mesh(mergeGeos(gold), this.mats.bronzeFinial));
    } else {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          grp.add(ridgeTube(sx * hx, sz * hz, 0, 0, ridgeR));
          oni.push(boxAt(ridgeR * 3.0, ridgeR * 3.0, ridgeR * 3.0, sx * hx * 0.97, heightAt(sx * hx, sz * hz) + ridgeR * 1.4, sz * hz * 0.97, Math.PI / 4));
        }
      }
    }
    grp.add(new Mesh(mergeGeos(oni), this.mats.roofRidge));
    return { group: grp, heightAt, apexY: h };
  }

  /**
   * Crafted Lakeside Viewing Pavilion (临水亭台 / Ukimidō) with stilt pier, carved kōran rails,
   * exposed rafters, slate kawara roof, and scarlet hanami viewing bench!
   */
  _buildLakesidePavilion() {
    const g = new Group();
    const deckW = 0.098, deckD = 0.092, deckY = 0.018;

    // Cross-braced timber stilts descending cleanly into the celadon water
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stilt = new Mesh(new CylinderGeometry(0.0026, 0.0030, deckY + 0.012, 8), this.mats.woodDark);
        stilt.position.set(sx * (deckW * 0.42), deckY * 0.5 - 0.004, sz * (deckD * 0.42));
        g.add(stilt);
      }
    }
    // Planked timber jetty connecting shore to pavilion + grounded submerged pilings (束柱)
    const pier = new Mesh(new BoxGeometry(0.072, 0.0042, 0.036), this.mats.woodLight);
    pier.position.set(deckW * 0.5 + 0.030, deckY, 0);
    g.add(pier, addInkOutline(pier, 38, this.mats.inkLine));
    for (let i = 0; i < 6; i++) {
      const pRail = new Mesh(new BoxGeometry(0.003, 0.0016, 0.038), this.mats.woodDark);
      pRail.position.set(deckW * 0.5 + 0.005 + i * 0.011, deckY + 0.0026, 0);
      g.add(pRail);
    }
    for (const px of [deckW * 0.5 + 0.018, deckW * 0.5 + 0.052]) {
      for (const pz of [-0.013, 0.013]) {
        const pile = new Mesh(new CylinderGeometry(0.0020, 0.0024, deckY + 0.014, 7), this.mats.woodDark);
        pile.position.set(px, deckY * 0.5 - 0.005, pz);
        g.add(pile);
      }
      const brace = new Mesh(new BoxGeometry(0.0024, 0.0024, 0.030), this.mats.woodDark);
      brace.position.set(px, deckY - 0.0045, 0);
      g.add(brace);
    }

    const deck = new Mesh(new BoxGeometry(deckW, 0.0050, deckD), this.mats.woodLight);
    deck.position.y = deckY;
    const tatami = new Mesh(new BoxGeometry(deckW * 0.72, 0.0024, deckD * 0.72), this.mats.mossRock);
    tatami.position.y = deckY + 0.0035;
    const cushion = new Mesh(new BoxGeometry(0.022, 0.0038, 0.036), this.mats.mutedVermilion);
    cushion.position.set(-0.012, deckY + 0.0062, 0);
    g.add(deck, addInkOutline(deck, 38, this.mats.inkLine), tatami, cushion);

    // Stout wooden columns + upper tie beams (kashiranuki) + carved low railings
    const colH = 0.048;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new Mesh(new CylinderGeometry(0.0026, 0.0029, colH, 8), this.mats.wood);
        col.position.set(sx * (deckW * 0.40), deckY + colH * 0.5, sz * (deckD * 0.40));
        g.add(col);
      }
    }
    const header = new Mesh(new BoxGeometry(deckW * 0.86, 0.0042, deckD * 0.86), this.mats.woodDark);
    header.position.y = deckY + colH - 0.004;
    g.add(header, addInkOutline(header, 38, this.mats.inkLine));

    for (const sz of [-1, 1]) {
      const rail = new Mesh(new BoxGeometry(deckW * 0.90, 0.0028, 0.0030), this.mats.woodDark);
      rail.position.set(0, deckY + 0.016, sz * (deckD * 0.44));
      g.add(rail);
      for (let b = -2; b <= 2; b++) {
        const post = new Mesh(new BoxGeometry(0.0022, 0.014, 0.0022), this.mats.wood);
        post.position.set(b * 0.018, deckY + 0.009, sz * (deckD * 0.44));
        g.add(post);
      }
    }
    const backRail = new Mesh(new BoxGeometry(0.0030, 0.0028, deckD * 0.90), this.mats.woodDark);
    backRail.position.set(-deckW * 0.44, deckY + 0.016, 0);
    g.add(backRail);

    // Hogyo (pyramidal) kawara roof with sori corners + bronze roban & hoju finial
    const roofSpec = this._buildKawaraRoof({ w: deckW * 1.62, d: deckD * 1.62, h: 0.040, type: 'hogyo', lift: 0.50, thick: 0.0036 });
    const roof = roofSpec.group;
    roof.position.y = deckY + colH - 0.001;
    const roban = new Mesh(new BoxGeometry(0.0085, 0.0040, 0.0085), this.mats.roofRidge);
    roban.position.y = deckY + colH + roofSpec.apexY + 0.0012;
    const finial = new Mesh(new SphereGeometry(0.0042, 10, 8), this.mats.bronzeFinial);
    finial.scale.set(0.9, 1.35, 0.9);
    finial.position.y = deckY + colH + roofSpec.apexY + 0.0072;
    const finialTip = new Mesh(new ConeGeometry(0.0016, 0.0050, 8), this.mats.bronzeFinial);
    finialTip.position.y = deckY + colH + roofSpec.apexY + 0.0128;

    // Half-rolled sudare bamboo blinds hanging under the eave on two sides
    const sudare = [];
    for (const sz of [-1, 1]) {
      for (let k = -4; k <= 4; k++) {
        sudare.push(boxAt(0.0062, 0.0007, 0.0012, k * 0.0072, deckY + colH - 0.012, sz * deckD * 0.40));
        sudare.push(boxAt(0.0062, 0.0007, 0.0012, k * 0.0072, deckY + colH - 0.016, sz * deckD * 0.40));
      }
      sudare.push(boxAt(deckW * 0.70, 0.0026, 0.0026, 0, deckY + colH - 0.0085, sz * deckD * 0.40));
    }
    g.add(roof, roban, finial, finialTip, new Mesh(mergeGeos(sudare), this.mats.woodLight));
    return g;
  }

  /**
   * Kiyomizu-style vermilion Five-Story Pagoda (五重塔): granite kidan podium with stairs,
   * vermilion posts & nuki beams over white plaster, gilt-studded doors, renji windows,
   * koran balconies, stepped kumimono brackets, swept kawara roofs with fūtaku bells,
   * and a full bronze sōrin (roban, fukubachi, 9 hōrin rings, suien, hōju).
   */
  _buildFiveStoryPagoda() {
    const g = new Group();
    const ao = new Mesh(new PlaneGeometry(0.150, 0.150), this.mats.groundAo);
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.001;
    g.add(ao);

    const base1 = new Mesh(new BoxGeometry(0.094, 0.012, 0.094), this.mats.ishigaki);
    base1.position.y = 0.006;
    const base2 = new Mesh(new BoxGeometry(0.078, 0.0065, 0.078), this.mats.gardenStone);
    base2.position.y = 0.0152;
    g.add(base1, addInkOutline(base1, 38, this.mats.inkLine), base2, addInkOutline(base2, 38, this.mats.inkLine));

    const stone = [];
    const verm = [];
    const dark = [];
    const gold = [];
    const light = [];
    // Granite stairs on all four sides of the kidan
    for (let s = 0; s < 4; s++) {
      const ang = s * Math.PI * 0.5;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = 0; k < 3; k++) {
        const dist = 0.049 + k * 0.0045;
        const sg = new BoxGeometry(0.024, 0.0042 * (3 - k), 0.0046);
        sg.rotateY(-ang + Math.PI * 0.5);
        sg.translate(ca * dist, 0.0021 * (3 - k), sa * dist);
        stone.push(sg);
      }
    }

    let y = 0.0185;
    const stories = 5;
    for (let i = 0; i < stories; i++) {
      const shrink = 1.0 - i * 0.11;
      const coreW = 0.050 * shrink;
      const storyH = 0.026 * (1.0 - i * 0.035);
      const roofW = 0.114 * shrink;
      const rise = 0.020 * shrink;
      const half = coreW * 0.5;

      // White plaster core
      const core = new Mesh(new BoxGeometry(coreW, storyH, coreW), this.mats.plaster);
      core.position.y = y + storyH * 0.5;
      g.add(core, addInkOutline(core, 38, this.mats.inkLine));

      // Vermilion posts (3 bays per face) + top & bottom nuki tie beams
      const postW = 0.0030 * (0.8 + 0.2 * shrink);
      const bayXs = [-0.5, -1 / 6, 1 / 6, 0.5];
      for (const fx of bayXs) {
        for (const fz of [-0.5, 0.5]) {
          verm.push(boxAt(postW, storyH, postW, fx * coreW, y + storyH * 0.5, fz * coreW));
          if (Math.abs(fx) < 0.4) verm.push(boxAt(postW, storyH, postW, fz * coreW, y + storyH * 0.5, fx * coreW));
        }
      }
      for (const ny of [0.12, 0.92]) {
        for (const s of [-1, 1]) {
          verm.push(boxAt(coreW + 0.003, 0.0024, 0.0024, 0, y + storyH * ny, s * (half + 0.0004)));
          verm.push(boxAt(0.0024, 0.0024, coreW + 0.003, s * (half + 0.0004), y + storyH * ny, 0));
        }
      }

      // Central gilt-studded plank doors + renji bar windows in the side bays
      for (let f = 0; f < 4; f++) {
        const ang = f * Math.PI * 0.5;
        const nx = Math.round(Math.cos(ang));
        const nz = Math.round(Math.sin(ang));
        const tx = -nz;
        const tz = nx;
        const off = half + 0.0006;
        const doorW = coreW * 0.28;
        const doorH = storyH * 0.66;
        const dGeo = new BoxGeometry(Math.abs(tx) * doorW + 0.0008, doorH, Math.abs(tz) * doorW + 0.0008);
        dGeo.translate(nx * off, y + storyH * 0.47, nz * off);
        dark.push(dGeo);
        for (let r = 0; r < 3; r++) {
          for (const sd of [-1, 1]) {
            const lx = sd * doorW * 0.25;
            gold.push(boxAt(0.0009, 0.0009, 0.0009, nx * (off + 0.0006) + tx * lx, y + storyH * (0.27 + r * 0.2), nz * (off + 0.0006) + tz * lx));
          }
        }
        for (const sd of [-1, 1]) {
          const cx = sd * coreW * 0.33;
          for (let b = -2; b <= 2; b++) {
            const lx = cx + b * coreW * 0.032;
            dark.push(boxAt(0.0007 + Math.abs(nx) * 0.0006, storyH * 0.38, 0.0007 + Math.abs(nz) * 0.0006,
              nx * (off + 0.0003) + tx * lx, y + storyH * 0.52, nz * (off + 0.0003) + tz * lx));
          }
        }
      }

      // Koran balcony: deck ring, top rail, balusters
      const bh = half + 0.0075;
      for (const s of [-1, 1]) {
        light.push(boxAt(bh * 2 + 0.002, 0.0018, 0.0062, 0, y + 0.0009, s * (half + 0.0036)));
        light.push(boxAt(0.0062, 0.0018, bh * 2 + 0.002, s * (half + 0.0036), y + 0.0009, 0));
        verm.push(boxAt(bh * 2, 0.0014, 0.0014, 0, y + 0.0062, s * bh));
        verm.push(boxAt(0.0014, 0.0014, bh * 2, s * bh, y + 0.0062, 0));
        const nB = Math.max(4, Math.round((bh * 2) / 0.0062));
        for (let k = 0; k <= nB; k++) {
          const t = -bh + (k / nB) * bh * 2;
          verm.push(boxAt(0.0010, 0.0050, 0.0010, t, y + 0.0036, s * bh));
          verm.push(boxAt(0.0010, 0.0050, 0.0010, s * bh, y + 0.0036, t));
        }
      }

      // Stepped kumimono bracket sets (三手先) at corners & bay posts, cantilevering the eaves
      const bTop = y + storyH;
      const bracketAt = (px, pz, dx, dz) => {
        for (let l = 0; l < 3; l++) {
          const reach = 0.0030 + l * 0.0036;
          const yy = bTop + 0.0012 + l * 0.0017;
          const bw = 0.0024 + l * 0.0006;
          verm.push(boxAt(bw, 0.0014, bw, px + dx * reach, yy, pz + dz * reach));
          dark.push(boxAt(bw * 1.25, 0.0007, bw * 1.25, px + dx * reach, yy + 0.0010, pz + dz * reach));
        }
      };
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) bracketAt(sx * half, sz * half, sx * 0.707, sz * 0.707);
        for (const fz of [-1 / 6, 1 / 6]) {
          bracketAt(sx * half, fz * coreW, sx, 0);
          bracketAt(fz * coreW, sx * half, 0, sx);
        }
      }
      // Dark rafter (taruki) band directly under each eave
      for (const s of [-1, 1]) {
        dark.push(boxAt(roofW * 0.86, 0.0020, roofW * 0.08, 0, bTop + 0.0058, s * roofW * 0.39));
        dark.push(boxAt(roofW * 0.08, 0.0020, roofW * 0.86, s * roofW * 0.39, bTop + 0.0058, 0));
      }

      const roofY = bTop + 0.0062;
      const lift = 0.55;
      const roofSpec = this._buildKawaraRoof({ w: roofW, d: roofW, h: rise, type: 'hogyo', lift, thick: 0.0030 + 0.0008 * shrink, seg: 26 });
      roofSpec.group.position.y = roofY;
      g.add(roofSpec.group);

      // Fūtaku wind bells hanging from the swept-up eave corners
      const cornerY = roofY + roofSpec.heightAt(roofW * 0.5, roofW * 0.5);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bx = sx * roofW * 0.48;
          const bz = sz * roofW * 0.48;
          gold.push(boxAt(0.0005, 0.0040, 0.0005, bx, cornerY - 0.0030, bz));
          const bell = new ConeGeometry(0.0016, 0.0034, 8);
          bell.translate(bx, cornerY - 0.0062, bz);
          gold.push(bell);
        }
      }

      if (i < stories - 1) {
        const nextHalf = 0.050 * (1.0 - (i + 1) * 0.11) * 0.5;
        y = roofY + roofSpec.heightAt(nextHalf + 0.004, 0) - 0.0008;
      } else {
        y = roofY + rise;
      }
    }

    // Bronze sōrin spire
    const roban = new Mesh(new BoxGeometry(0.0110, 0.0046, 0.0110), this.mats.bronzeFinial);
    roban.position.y = y + 0.0023;
    const fuku = new Mesh(new SphereGeometry(0.0046, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), this.mats.bronzeFinial);
    fuku.position.y = y + 0.0046;
    const mast = new Mesh(new CylinderGeometry(0.0009, 0.0014, 0.058, 8), this.mats.bronzeFinial);
    mast.position.y = y + 0.034;
    g.add(roban, fuku, mast);
    const rings = [];
    for (let k = 0; k < 9; k++) {
      const tr = new TorusGeometry(0.0040 - k * 0.00018, 0.00062, 6, 18);
      tr.rotateX(Math.PI * 0.5);
      tr.translate(0, y + 0.0118 + k * 0.0036, 0);
      rings.push(tr);
    }
    for (let k = 0; k < 4; k++) {
      const fl = new BoxGeometry(0.0078, 0.0080, 0.0005);
      fl.rotateY(k * Math.PI * 0.25);
      fl.translate(0, y + 0.0485, 0);
      rings.push(fl);
    }
    const ryusha = new SphereGeometry(0.0017, 8, 6);
    ryusha.translate(0, y + 0.0560, 0);
    const hoju = new SphereGeometry(0.0022, 10, 8);
    hoju.scale(1, 1.3, 1);
    hoju.translate(0, y + 0.0612, 0);
    rings.push(ryusha, hoju);
    g.add(new Mesh(mergeGeos(rings), this.mats.bronzeFinial));

    g.add(new Mesh(mergeGeos(stone), this.mats.gardenStone));
    g.add(new Mesh(mergeGeos(verm), this.mats.templeVerm));
    g.add(new Mesh(mergeGeos(dark), this.mats.woodDark));
    g.add(new Mesh(mergeGeos(gold), this.mats.bronzeFinial));
    g.add(new Mesh(mergeGeos(light), this.mats.woodLight));
    return g;
  }

  /**
   * Yoshida Shin-Hanga Two-Story Waterside Cedar Teahouse (水辺の茶屋):
   * Grounded on carved ishigaki stone masonry, vertical weathered cedar siding,
   * 2F slatted kōran balcony railing, daylight shoji screens, split indigo noren,
   * sloped timber side-porch, slate kawara roof, scarlet bench & ribbed red parasol!
   */
  _buildGardenTeahouse(w = 0.088, d = 0.114, h = 0.068, withParasol = true) {
    const g = new Group();
    const ao = new Mesh(new PlaneGeometry(w * 1.65, d * 1.55), this.mats.groundAo);
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.001;
    g.add(ao);

    // Carved ishigaki masonry stone embankment foundation (straight from Yoshida print!)
    const plinthH = 0.020;
    const plinth = new Mesh(new BoxGeometry(w + 0.014, plinthH, d + 0.014), this.mats.ishigaki);
    plinth.position.y = plinthH * 0.5;
    g.add(plinth, addInkOutline(plinth, 36, this.mats.inkLine));

    // 1F + 2F weathered cedar timber core
    const body = new Mesh(new BoxGeometry(w, h, d), this.mats.wood);
    body.position.y = plinthH + h * 0.5;
    g.add(body, addInkOutline(body, 38, this.mats.inkLine));

    // Upper plaster band + timber framing posts
    const upperBand = new Mesh(new BoxGeometry(w + 0.0014, h * 0.44, d + 0.0014), this.mats.plaster);
    upperBand.position.y = plinthH + h * 0.72;
    g.add(upperBand);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new Mesh(new BoxGeometry(0.0040, h + 0.002, 0.0040), this.mats.woodDark);
        post.position.set(sx * w * 0.5, plinthH + h * 0.5, sz * d * 0.5);
        g.add(post);
      }
    }
    const midBeam = new Mesh(new BoxGeometry(w + 0.006, 0.0040, d + 0.006), this.mats.woodDark);
    midBeam.position.y = plinthH + h * 0.48;
    g.add(midBeam, addInkOutline(midBeam, 38, this.mats.inkLine));

    // 1F & 2F daylight shoji windows (warm unlit cream washi with crisp mullion grid)
    const shoji1L = new Mesh(new PlaneGeometry(d * 0.68, h * 0.34), this.mats.dayShoji);
    shoji1L.rotation.y = -Math.PI / 2;
    shoji1L.position.set(-w * 0.5 - 0.0016, plinthH + h * 0.28, 0);
    const shoji2L = new Mesh(new PlaneGeometry(d * 0.76, h * 0.34), this.mats.dayShoji);
    shoji2L.rotation.y = -Math.PI / 2;
    shoji2L.position.set(-w * 0.5 - 0.0016, plinthH + h * 0.72, 0);
    const shoji2F = new Mesh(new PlaneGeometry(w * 0.72, h * 0.34), this.mats.dayShoji);
    shoji2F.position.set(0, plinthH + h * 0.72, d * 0.5 + 0.0016);
    g.add(shoji1L, shoji2L, shoji2F);

    // 2F slatted wooden balcony (kōran) projecting gracefully over 1F entrance
    const balcDeck = new Mesh(new BoxGeometry(0.015, 0.0032, d * 0.88), this.mats.woodLight);
    balcDeck.position.set(-w * 0.5 - 0.007, plinthH + h * 0.50, 0);
    const balcTop = new Mesh(new BoxGeometry(0.0028, 0.0026, d * 0.88), this.mats.woodDark);
    balcTop.position.set(-w * 0.5 - 0.013, plinthH + h * 0.64, 0);
    g.add(balcDeck, balcTop);
    for (let b = -3; b <= 3; b++) {
      const slat = new Mesh(new BoxGeometry(0.0020, h * 0.14, 0.0022), this.mats.woodDark);
      slat.position.set(-w * 0.5 - 0.013, plinthH + h * 0.57, b * (d * 0.12));
      g.add(slat);
    }

    // Sloped lower porch awning (hisashi) + split indigo noren curtains
    const hisashi = new Mesh(new BoxGeometry(0.022, 0.0034, d * 0.94), this.mats.slateRoof);
    hisashi.position.set(-w * 0.5 - 0.010, plinthH + h * 0.44, 0);
    hisashi.rotation.z = 0.24;
    g.add(hisashi, addInkOutline(hisashi, 38, this.mats.inkLine));
    for (let k = -1; k <= 1; k++) {
      const cloth = new Mesh(new PlaneGeometry(0.0095, 0.015), this.mats.norenIndigo);
      cloth.rotation.y = -Math.PI / 2;
      cloth.position.set(-w * 0.5 - 0.016, plinthH + h * 0.30, -0.016 + k * 0.011);
      g.add(cloth);
    }

    const engawa = new Mesh(new BoxGeometry(0.022, 0.0044, d * 0.94), this.mats.woodLight);
    engawa.position.set(-w * 0.5 - 0.011, plinthH + 0.003, 0);
    // Irimoya kawara roof with kitsuregoshi gables
    const roofSpec = this._buildKawaraRoof({ w: w * 1.48, d: d * 1.38, h: 0.042, type: 'irimoya', lift: 0.40, thick: 0.0036 });
    const roof = roofSpec.group;
    roof.position.y = plinthH + h - 0.002;
    g.add(engawa, addInkOutline(engawa, 38, this.mats.inkLine), roof);

    // Kyo-gōshi vertical lattice on the 1F street front, kutsunugi stepping stone, kanban & chōchin lanterns
    const koshi = [];
    for (let k = 0; k < 9; k++) {
      const z = d * 0.12 + k * 0.0042;
      if (z > d * 0.46) break;
      koshi.push(boxAt(0.0016, h * 0.36, 0.0016, -w * 0.5 - 0.0018, plinthH + h * 0.22, z));
    }
    koshi.push(boxAt(0.0022, 0.0020, d * 0.36, -w * 0.5 - 0.0018, plinthH + h * 0.41, d * 0.29));
    koshi.push(boxAt(0.0022, 0.0020, d * 0.36, -w * 0.5 - 0.0018, plinthH + h * 0.04, d * 0.29));
    koshi.push(boxAt(0.0016, 0.0088, 0.030, -w * 0.5 - 0.0012, plinthH + h * 0.86, 0));
    g.add(new Mesh(mergeGeos(koshi), this.mats.woodDark));
    const step = new Mesh(new BoxGeometry(0.014, 0.0040, 0.020), this.mats.gardenStone);
    step.position.set(-w * 0.5 - 0.030, 0.0022, -0.016);
    g.add(step);
    const caps = [];
    for (const sz of [-1, 1]) {
      const lz = sz * 0.034;
      const lantern = new Mesh(new SphereGeometry(0.0046, 12, 9), this.mats.lanternPaper);
      lantern.scale.set(1, 1.35, 1);
      lantern.position.set(-w * 0.5 - 0.020, plinthH + h * 0.33, lz);
      g.add(lantern);
      const capT = new CylinderGeometry(0.0026, 0.0026, 0.0014, 10);
      capT.translate(-w * 0.5 - 0.020, plinthH + h * 0.33 + 0.0060, lz);
      const capB = new CylinderGeometry(0.0024, 0.0024, 0.0012, 10);
      capB.translate(-w * 0.5 - 0.020, plinthH + h * 0.33 - 0.0060, lz);
      caps.push(capT, capB, boxAt(0.0006, 0.010, 0.0006, -w * 0.5 - 0.020, plinthH + h * 0.33 + 0.011, lz));
    }
    g.add(new Mesh(mergeGeos(caps), this.mats.woodDark));

    // Crafted Kyoto shōgi tea bench with wooden frame + draped scarlet mōsen cloth & nodate-gasa parasol!
    const benchX = -w * 0.5 - 0.042;
    const benchBase = new Mesh(new BoxGeometry(0.018, 0.0055, 0.040), this.mats.woodDark);
    benchBase.position.set(benchX, 0.0032, 0.012);
    const benchCloth = new Mesh(new BoxGeometry(0.021, 0.0046, 0.043), this.mats.mutedVermilion);
    benchCloth.position.set(benchX, 0.0080, 0.012);
    const benchSkirt = new Mesh(new BoxGeometry(0.0215, 0.0036, 0.004), this.mats.templeVerm);
    benchSkirt.position.set(benchX, 0.0050, 0.0325);
    g.add(benchBase, benchCloth, addInkOutline(benchCloth, 38, this.mats.inkLine), benchSkirt);

    if (withParasol) {
      const px = -w * 0.5 - 0.050;
      const pz = 0.024;
      const pole = new Mesh(new CylinderGeometry(0.0014, 0.0017, 0.052, 6), this.mats.woodDark);
      pole.position.set(px, 0.026, pz);
      const canopy = new Mesh(new ConeGeometry(0.028, 0.011, 32, 1, true), this.mats.nodateCanopy);
      canopy.position.set(px, 0.049, pz);
      const cap = new Mesh(new SphereGeometry(0.0024, 7, 5), this.mats.bronzeFinial);
      cap.position.set(px, 0.055, pz);
      g.add(pole, canopy, cap);
    }
    return g;
  }

  /**
   * Hand-crafted Edo Wooden Riverboat (和船 / Takasebune) moored beside the waterside embankment!
   */
  _buildMooredWasenBoat() {
    const g = new Group();
    const hull = new Mesh(new BoxGeometry(0.024, 0.0085, 0.092), this.mats.wood);
    hull.position.y = 0.004;
    const prow = new Mesh(new ConeGeometry(0.014, 0.024, 4), this.mats.wood);
    prow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    prow.scale.set(1.0, 1.0, 0.48);
    prow.position.set(0, 0.005, -0.056);
    const stern = prow.clone();
    stern.rotation.x = -Math.PI / 2;
    stern.position.z = 0.056;
    const deck = new Mesh(new BoxGeometry(0.020, 0.0022, 0.082), this.mats.woodLight);
    deck.position.y = 0.0088;
    // Woven rice-straw cargo bales & bamboo punting pole
    const bale1 = new Mesh(new CylinderGeometry(0.0068, 0.0068, 0.022, 8), this.mats.plaster);
    bale1.rotation.z = Math.PI / 2;
    bale1.position.set(0, 0.014, 0.006);
    const bale2 = bale1.clone();
    bale2.position.set(0, 0.014, -0.010);
    const pole = new Mesh(new CylinderGeometry(0.0010, 0.0012, 0.115, 6), this.mats.woodDark);
    pole.rotation.set(Math.PI / 2 - 0.12, 0.18, 0);
    pole.position.set(0.010, 0.014, 0.004);
    g.add(hull, addInkOutline(hull, 35, this.mats.inkLine), prow, stern, deck, bale1, bale2, pole);
    return g;
  }

  _buildRusticTimberBridge({ span, width, archH }) {
    const g = new Group();
    const segs = 22;
    const deckPos = [], deckUv = [], deckIdx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = (t - 0.5) * span;
      const arch = Math.sin(t * Math.PI) * archH;
      for (let s = 0; s < 2; s++) {
        const z = (s === 0 ? -0.5 : 0.5) * width;
        deckPos.push(x, 0.012 + arch, z);
        deckUv.push(t * 2, s);
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      deckIdx.push(a, b, c, b, d, c);
    }
    const deckGeo = new BufferGeometry();
    deckGeo.setAttribute('position', new Float32BufferAttribute(deckPos, 3));
    deckGeo.setAttribute('uv', new Float32BufferAttribute(deckUv, 2));
    deckGeo.setIndex(deckIdx);
    deckGeo.computeVertexNormals();
    g.add(new Mesh(deckGeo, this.mats.woodLight));

    // Authentic timber bridge pilings driven deep into the celadon water + stone abutments!
    const pilingFrac = span < 0.18 ? 0.16 : 0.24;
    for (const px of [-span * pilingFrac, span * pilingFrac]) {
      for (const pz of [-width * 0.42, width * 0.42]) {
        const piling = new Mesh(new CylinderGeometry(0.0032, 0.0036, 0.038, 8), this.mats.woodDark);
        piling.position.set(px, 0.004, pz);
        g.add(piling);
      }
      const crossBeam = new Mesh(new BoxGeometry(0.0055, 0.0048, width * 1.12), this.mats.woodDark);
      crossBeam.position.set(px, 0.019 + archH * 0.66, 0);
      g.add(crossBeam, addInkOutline(crossBeam, 38, this.mats.inkLine));
    }
    for (const ax of [-span * 0.49, span * 0.49]) {
      const abut = new Mesh(new BoxGeometry(0.020, 0.016, width * 1.24), this.mats.ishigaki);
      abut.position.set(ax, 0.005, 0);
      g.add(abut, addInkOutline(abut, 38, this.mats.inkLine));
    }

    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      const x = (t - 0.5) * span * 0.94;
      const arch = Math.sin(t * Math.PI) * archH;
      const slope = Math.cos(t * Math.PI) * (Math.PI * archH / span);
      const plank = new Mesh(new BoxGeometry(0.0056, 0.0022, width * 1.04), this.mats.wood);
      plank.position.set(x, 0.0136 + arch, 0);
      plank.rotation.z = Math.atan(slope);
      g.add(plank);
    }

    for (const sz of [-1, 1]) {
      const z = sz * (width * 0.5);
      const topPts = [], midPts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = (t - 0.5) * span;
        const arch = Math.sin(t * Math.PI) * archH;
        topPts.push(new Vector3(x, 0.034 + arch, z));
        midPts.push(new Vector3(x, 0.023 + arch, z));
      }
      // Authentic Hasui / Kasamatsu warm weathered cedar rails & bronze finial caps
      g.add(
        new Mesh(new TubeGeometry(new CatmullRomCurve3(topPts), 18, 0.0028, 6, false), this.mats.woodDark),
        new Mesh(new TubeGeometry(new CatmullRomCurve3(midPts), 18, 0.0018, 5, false), this.mats.wood)
      );
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        const x = (t - 0.5) * span * 0.96;
        const arch = Math.sin(t * Math.PI) * archH;
        const post = new Mesh(new CylinderGeometry(0.0022, 0.0026, 0.026, 6), this.mats.woodDark);
        post.position.set(x, 0.023 + arch, z);
        g.add(post);
        if (i === 0 || i === 7) {
          const finial = new Mesh(new SphereGeometry(0.0030, 8, 6), this.mats.bronzeFinial);
          finial.position.set(x, 0.037 + arch, z);
          g.add(finial);
        }
      }
    }
    return g;
  }

  _buildYukimiStoneLantern() {
    const g = new Group();
    const ao = new Mesh(new PlaneGeometry(0.030, 0.030), this.mats.groundAo);
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.001;
    g.add(ao);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new Mesh(new CylinderGeometry(0.0018, 0.0024, 0.013, 6), this.mats.gardenStone);
      leg.position.set(Math.cos(a) * 0.0046, 0.006, Math.sin(a) * 0.0046);
      leg.rotation.z = Math.cos(a) * 0.25;
      leg.rotation.x = -Math.sin(a) * 0.25;
      g.add(leg);
    }
    const basePlate = new Mesh(new CylinderGeometry(0.0078, 0.0066, 0.0026, 6), this.mats.gardenStone);
    basePlate.position.y = 0.013;
    const firebox = new Mesh(new CylinderGeometry(0.0052, 0.0052, 0.0085, 6), this.mats.plaster);
    firebox.position.y = 0.0185;
    const kasa = new Mesh(new ConeGeometry(0.0172, 0.0078, 6), this.mats.gardenStone);
    kasa.position.y = 0.0268;
    const finial = new Mesh(new SphereGeometry(0.0026, 7, 5), this.mats.gardenStone);
    finial.position.y = 0.0318;
    g.add(basePlate, firebox, kasa, addInkOutline(kasa, 32, this.mats.inkLine), finial);
    return g;
  }

  _buildGardenArchitecture() {
    const addCastShadow = (parent, w, d, ox, oy, oz) => {
      const sh = new Mesh(new PlaneGeometry(w, d), this.mats.castShadow);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(ox, oy, oz);
      sh.renderOrder = 2;
      parent.add(sh);
    };

    const pavilion = this._buildLakesidePavilion();
    addCastShadow(pavilion, 0.175, 0.145, -0.024, 0.0028, 0.022);
    pavilion.traverse((o) => { if (o.isMesh) o.userData.sakuraLandmark = { kind: 'pavilion', group: pavilion }; });
    this.scene.add(pavilion);
    this.periodicItems.push({ object: pavilion, baseY: 0.0, x: 0.14, y: -0.14, yaw: -0.18 });

    const pagoda = this._buildFiveStoryPagoda();
    addCastShadow(pagoda, 0.21, 0.165, -0.040, 0.0018, 0.034);
    pagoda.traverse((o) => { if (o.isMesh) o.userData.sakuraLandmark = { kind: 'pagoda', group: pagoda }; });
    this.scene.add(pagoda);
    this.periodicItems.push({ object: pagoda, baseY: 0.016, x: 0.34, y: -0.44, yaw: 0.06 });

    const teahouses = [
      { x:  0.39, y:  0.16, yaw:  0.14, w: 0.088, d: 0.114, h: 0.068, parasol: true },
      { x: -0.48, y:  1.00, yaw:  2.95, w: 0.080, d: 0.104, h: 0.060, parasol: false },
      { x:  0.46, y:  1.32, yaw: -0.10, w: 0.086, d: 0.110, h: 0.064, parasol: true },
    ];
    for (const th of teahouses) {
      const m = this._buildGardenTeahouse(th.w, th.d, th.h, th.parasol);
      addCastShadow(m, th.w * 1.95, th.d * 1.55, -0.028, 0.0018, 0.024);
      m.traverse((o) => { if (o.isMesh) o.userData.sakuraLandmark = { kind: 'teahouse', group: m }; });
      this.scene.add(m);
      this.periodicItems.push({ object: m, baseY: 0.016, x: th.x, y: th.y, yaw: th.yaw });
    }

    // Authentic moored wooden Edo wasen riverboat + stone ishigaki landing quay along the lakeside cove!
    const quayGrp = new Group();
    const quay = new Mesh(new BoxGeometry(0.028, 0.020, 0.145), this.mats.ishigaki);
    quayGrp.add(quay, addInkOutline(quay, 36, this.mats.inkLine));
    this.scene.add(quayGrp);
    this.periodicItems.push({ object: quayGrp, baseY: 0.008, x: 0.13, y: 0.04, yaw: 0.24 });

    const wasen = this._buildMooredWasenBoat();
    this.wasenBoat = { group: wasen, rockAmp: 0, rockTime: 0 };
    wasen.traverse((o) => { if (o.isMesh) o.userData.sakuraBoat = this.wasenBoat; });
    this.scene.add(wasen);
    this.periodicItems.push({ object: wasen, baseY: 0.001, x: 0.02, y: 0.08, yaw: 0.42 });

    for (const b of RUSTIC_BRIDGES) {
      const br = this._buildRusticTimberBridge(b);
      this.scene.add(br);
      this.periodicItems.push({ object: br, baseY: 0.008, x: b.x, y: b.y, yaw: b.yaw });
    }

    for (const l of YUKIMI_LANTERNS) {
      let lx = l.x, ly = l.y;
      const eps = 0.008;
      for (let it = 0; it < 12; it++) {
        const d = gardenWaterSDF(lx, ly);
        if (d >= 0.056) break;
        const gx = gardenWaterSDF(lx + eps, ly) - gardenWaterSDF(lx - eps, ly);
        const gy = gardenWaterSDF(lx, ly + eps) - gardenWaterSDF(lx, ly - eps);
        const gl = Math.hypot(gx, gy) || 1.0;
        lx += (gx / gl) * Math.max(0.016, 0.062 - d);
        ly += (gy / gl) * Math.max(0.016, 0.062 - d);
      }
      if (gardenWaterSDF(lx, ly) < 0.042) continue;
      const sl = this._buildYukimiStoneLantern();
      this.scene.add(sl);
      this.periodicItems.push({ object: sl, baseY: 0.016, x: lx, y: ly, yaw: 0.3 });
    }

    // Authentic Japanese Bamboo Garden Fences (竹垣 / Kenninji-gaki) strictly along outer garden margins (no isolated pagoda stub!)
    const fenceSpecs = [
      { x: -0.52, y:  0.14, len: 0.14, yaw: 1.48 },
      { x: -0.48, y: -0.44, len: 0.13, yaw: 0.42 },
      { x:  0.48, y:  0.34, len: 0.14, yaw: 1.62 },
      { x: -0.48, y:  1.22, len: 0.14, yaw: 1.52 },
    ];
    for (const fs of fenceSpecs) {
      const fg = new Group();
      const panel = new Mesh(new BoxGeometry(fs.len, 0.024, 0.0042), this.mats.woodLight);
      panel.position.y = 0.014;
      const topRail = new Mesh(new CylinderGeometry(0.0022, 0.0022, fs.len + 0.008, 6), this.mats.woodDark);
      topRail.rotation.z = Math.PI / 2;
      topRail.position.y = 0.027;
      fg.add(panel, addInkOutline(panel, 36, this.mats.inkLine), topRail);
      for (let p = -1; p <= 1; p++) {
        const post = new Mesh(new CylinderGeometry(0.0024, 0.0026, 0.032, 6), this.mats.woodDark);
        post.position.set(p * fs.len * 0.46, 0.016, 0);
        fg.add(post);
      }
      this.scene.add(fg);
      this.periodicItems.push({ object: fg, baseY: 0.016, x: fs.x, y: fs.y, yaw: fs.yaw });
    }

    // Sculpted mossy karikomi garden shrubs & boulder clusters filling empty meadow edges naturally!
    const shrubSites = [
      { x: -0.50, y:  0.44, s: 1.15 }, { x: -0.42, y:  0.26, s: 0.95 },
      { x: -0.56, y: -0.18, s: 1.10 }, { x: -0.34, y: -0.46, s: 1.05 },
      { x:  0.26, y:  0.46, s: 1.00 }, { x:  0.44, y: -0.26, s: 1.05 },
      { x: -0.48, y:  0.76, s: 1.00 }, { x:  0.48, y:  0.94, s: 1.05 },
    ];
    shrubSites.forEach((sh, idx) => {
      const sg = new Group();
      const ao = new Mesh(new PlaneGeometry(0.075 * sh.s, 0.075 * sh.s), this.mats.groundAo);
      ao.rotation.x = -Math.PI / 2;
      ao.position.y = 0.0012;
      const bush1 = new Mesh(makeGardenRockGeo(0.024 * sh.s, 0.015 * sh.s, 0.020 * sh.s, idx * 11 + 5), this.mats.mossRock);
      bush1.position.set(0, 0.007 * sh.s, 0);
      const bush2 = new Mesh(makeGardenRockGeo(0.017 * sh.s, 0.012 * sh.s, 0.016 * sh.s, idx * 17 + 9), this.mats.reedGreen);
      bush2.position.set(0.016 * sh.s, 0.005 * sh.s, 0.010 * sh.s);
      const stone = new Mesh(makeGardenRockGeo(0.014 * sh.s, 0.010 * sh.s, 0.012 * sh.s, idx * 23 + 3), this.mats.gardenStone);
      stone.position.set(-0.018 * sh.s, 0.004 * sh.s, -0.008 * sh.s);
      sg.add(ao, bush1, addInkOutline(bush1, 34, this.mats.inkLine), bush2, stone, addInkOutline(stone, 34, this.mats.inkLine));
      this.scene.add(sg);
      this.periodicItems.push({ object: sg, baseY: 0.016, x: sh.x, y: sh.y, yaw: idx * 0.9 });
    });
  }

  _buildSakuraForest() {
    SAKURA_FOREST.forEach((t) => {
      // Strictly validate every cherry trunk sits solidly on dry bank away from lakes, creek, bridges & pavilion!
      let tx = t.x;
      let ty = t.y;
      const eps = 0.008;
      for (let iter = 0; iter < 16; iter++) {
        const sdf = gardenWaterSDF(tx, ty);
        if (sdf >= 0.078) break;
        const gx = gardenWaterSDF(tx + eps, ty) - gardenWaterSDF(tx - eps, ty);
        const gy = gardenWaterSDF(tx, ty + eps) - gardenWaterSDF(tx, ty - eps);
        const gl = Math.hypot(gx, gy) || 1.0;
        const push = Math.max(0.018, 0.084 - sdf);
        tx += (gx / gl) * push;
        ty += (gy / gl) * push;
      }
      // Keep clear of lakeside pavilion (0.14, -0.14), pagoda (0.34, -0.44) & both rustic bridge landings!
      if (Math.hypot(tx - 0.14, ty - (-0.14)) < 0.14) return;
      if (Math.hypot(tx - 0.34, ty - (-0.44)) < 0.12) return;
      if (RUSTIC_BRIDGES.some((b) => Math.hypot(tx - b.x, ty - b.y) < b.span * 0.62)) return;
      if (gardenWaterSDF(tx, ty) < 0.068) return;

      const built = buildSakuraTree({
        scale: t.scale,
        seed: t.seed,
        leanAngle: t.leanAngle,
        posture: t.posture,
        materials: this.botMats,
      });
      // Grounded directional 38-deg canopy & trunk contact shadow so cherry trees anchor solidly in 入画
      const treeSh = new Mesh(new PlaneGeometry(0.115 * t.scale, 0.088 * t.scale), this.mats.castShadow);
      treeSh.rotation.x = -Math.PI / 2;
      treeSh.position.set(-0.022 * t.scale, 0.0018, 0.018 * t.scale);
      treeSh.renderOrder = 2;
      built.group.add(treeSh);
      this.scene.add(built.group);
      const entry = {
        group: built.group,
        canopyGroup: built.canopyGroup,
        weepingFronds: built.weepingFronds,
        burstOrigin: built.burstOrigin,
        phase: (t.seed % 23) * 0.41,
        shakeAmp: 0,
        shakeTime: 0,
      };
      built.group.traverse((o) => { if (o.isMesh) o.userData.sakuraTree = entry; });
      this.sakuraTrees.push(entry);
      this.periodicItems.push({ object: built.group, baseY: 0.016, x: tx, y: ty, yaw: 0 });
    });
  }

  _makeKoiMesh(variant, scale = 1.0) {
    const group = new Group();
    const isGold = variant === 'gold';
    const isShowa = variant === 'showa';

    const bodyMat = createWoodblockMaterial(isGold ? 0xf2c24b : 0xf9f3ea, {
      inkHex: isGold ? 0x6b4614 : 0x52645e, shadowHex: isGold ? 0xc08a24 : 0xb2c4be, highlightHex: 0xffffff, inkStrength: 0.14,
    });
    const vermMat = createWoodblockMaterial(0xd64834, { inkHex: 0x541812, highlightHex: 0xf47862, inkStrength: 0.12 });
    const sumiMat = createWoodblockMaterial(0x283038, { inkHex: 0x0e1216, inkStrength: 0.14 });
    const finMat = createWoodblockMaterial(isGold ? 0xf7e096 : 0xf6f0e8, {
      inkHex: 0x647872, opacity: 0.72, doubleSide: true, inkStrength: 0.08,
    });

    const headPivot = new Group();
    const head = new Mesh(new SphereGeometry(0.0046 * scale, 10, 7), bodyMat);
    head.scale.set(0.76, 0.54, 1.55);
    headPivot.add(head);
    if (!isGold) {
      const s1 = new Mesh(new SphereGeometry(0.0033 * scale, 8, 6), vermMat);
      s1.scale.set(0.70, 0.42, 1.05);
      s1.position.set(0, 0.0012 * scale, -0.0016 * scale);
      headPivot.add(s1);
    }

    const pecGeo = new BufferGeometry();
    pecGeo.setAttribute('position', new Float32BufferAttribute([
      0, 0, -0.0018 * scale, 0.0068 * scale, 0, 0.0012 * scale, 0.0018 * scale, 0, 0.0034 * scale,
    ], 3));
    pecGeo.computeVertexNormals();
    const finR = new Mesh(pecGeo, finMat);
    finR.position.set(0.0024 * scale, -0.0002 * scale, 0.0005 * scale);
    const finL = new Mesh(pecGeo, finMat);
    finL.scale.x = -1;
    finL.position.set(-0.0024 * scale, -0.0002 * scale, 0.0005 * scale);
    headPivot.add(finL, finR);

    const midPivot = new Group();
    midPivot.position.set(0, 0, 0.0052 * scale);
    const mid = new Mesh(new SphereGeometry(0.0040 * scale, 9, 6), bodyMat);
    mid.scale.set(0.66, 0.50, 1.62);
    mid.position.set(0, 0, 0.0038 * scale);
    midPivot.add(mid);
    if (!isGold) {
      const s2 = new Mesh(new SphereGeometry(0.0030 * scale, 8, 6), isShowa ? sumiMat : vermMat);
      s2.scale.set(0.64, 0.42, 1.22);
      s2.position.set(0.0002 * scale, 0.0011 * scale, 0.0042 * scale);
      midPivot.add(s2);
    }

    const tailPivot = new Group();
    tailPivot.position.set(0, 0, 0.0088 * scale);
    const peduncle = new Mesh(new ConeGeometry(0.0021 * scale, 0.0076 * scale, 7), bodyMat);
    peduncle.rotation.x = Math.PI / 2;
    peduncle.scale.set(0.68, 1.0, 0.56);
    peduncle.position.set(0, 0, 0.0032 * scale);

    const forkGeo = new BufferGeometry();
    forkGeo.setAttribute('position', new Float32BufferAttribute([
       0.0, 0.0002 * scale, 0.0058 * scale, -0.0052 * scale, 0.0002 * scale, 0.0154 * scale, 0.0, 0.0002 * scale, 0.0114 * scale,
       0.0, 0.0002 * scale, 0.0058 * scale,  0.0, 0.0002 * scale, 0.0114 * scale, 0.0052 * scale, 0.0002 * scale, 0.0154 * scale,
    ], 3));
    forkGeo.computeVertexNormals();
    tailPivot.add(peduncle, new Mesh(forkGeo, finMat));

    midPivot.add(tailPivot);
    headPivot.add(midPivot);
    group.add(headPivot);
    return { group, headPivot, midPivot, tailPivot, finL, finR };
  }

  _makeGardenVisitor(isPink) {
    const g = new Group();
    const kimonoMat = createWoodblockMaterial(isPink ? 0x9c768e : 0x6f847c, {
      inkHex: 0x342830, highlightHex: isPink ? 0xcfa8be : 0x9cb4aa, inkStrength: 0.24,
    });
    const collarMat = createWoodblockMaterial(0xf7f1e6, { inkHex: 0x5c5048, inkStrength: 0.14 });
    const obiMat = createWoodblockMaterial(isPink ? 0xd99e68 : 0xc9747e, { inkHex: 0x4a2c20, inkStrength: 0.22 });
    const hairMat = createWoodblockMaterial(0x282426, { inkHex: 0x100e10, inkStrength: 0.22 });
    const parasolMat = createWoodblockMaterial(0xffffff, {
      inkHex: 0x62444a, map: isPink ? this.mats.parasolPink : this.mats.parasolIvory,
      mapWeight: 0.96, doubleSide: true, brushMode: 3, inkStrength: 0.16,
    });

    const ao = new Mesh(new PlaneGeometry(0.022, 0.022), this.mats.groundAo);
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.0005;

    const bodyPivot = new Group();
    const skirt = new Mesh(new CylinderGeometry(0.0040, 0.0068, 0.022, 12), kimonoMat);
    skirt.position.y = 0.0125;
    const torso = new Mesh(new CylinderGeometry(0.0042, 0.0046, 0.012, 12), kimonoMat);
    torso.position.y = 0.0255;
    const obi = new Mesh(new CylinderGeometry(0.0054, 0.0056, 0.0050, 12), obiMat);
    obi.position.y = 0.0205;
    const collar = new Mesh(new CylinderGeometry(0.0026, 0.0034, 0.0030, 8), collarMat);
    collar.position.y = 0.0325;
    const head = new Mesh(new SphereGeometry(0.0038, 10, 7), hairMat);
    head.position.y = 0.0365;

    const umbrellaPivot = new Group();
    umbrellaPivot.position.set(0.002, 0.033, 0);
    umbrellaPivot.rotation.set(0.18, 0.12, -0.16);
    const handle = new Mesh(new CylinderGeometry(0.0006, 0.0006, 0.022, 6), this.mats.wood);
    handle.position.y = 0.005;
    const canopy = new Mesh(new ConeGeometry(0.0165, 0.0078, 36, 1, true), parasolMat);
    canopy.position.y = 0.0138;
    umbrellaPivot.add(handle, canopy);

    bodyPivot.add(skirt, torso, obi, collar, head, umbrellaPivot);
    g.add(ao, bodyPivot);
    return { group: g, bodyPivot, umbrellaPivot };
  }

  _buildLivingSpringActors() {
    // 1. 7 Swallowtail Nishikigoi gliding visibly in the celadon lakes (pure pond, zero stray plank!)
    const koiSpecs = [
      { variant: 'kohaku', cx: -0.14, cy:  0.04, rx: 0.095, ry: 0.125, speed:  0.42, scale: 1.22, phase: 0.0 },
      { variant: 'gold',   cx: -0.10, cy: -0.04, rx: 0.085, ry: 0.105, speed: -0.36, scale: 1.15, phase: 1.7 },
      { variant: 'showa',  cx: -0.16, cy:  0.14, rx: 0.075, ry: 0.095, speed:  0.38, scale: 1.18, phase: 3.1 },
      { variant: 'kohaku', cx:  0.02, cy: -0.14, rx: 0.065, ry: 0.070, speed: -0.40, scale: 1.12, phase: 4.5 },
      { variant: 'gold',   cx:  0.08, cy:  1.10, rx: 0.090, ry: 0.115, speed:  0.40, scale: 1.18, phase: 0.8 },
      { variant: 'kohaku', cx:  0.12, cy:  1.16, rx: 0.075, ry: 0.095, speed: -0.35, scale: 1.14, phase: 2.9 },
      { variant: 'showa',  cx:  0.04, cy:  1.04, rx: 0.070, ry: 0.085, speed:  0.38, scale: 1.15, phase: 4.9 },
    ];
    for (const k of koiSpecs) {
      const built = this._makeKoiMesh(k.variant, k.scale);
      this.scene.add(built.group);
      this.koiFish.push({ ...built, ...k, angle: k.phase, speedBoost: 0 });
    }

    // 2. Three Spring Garden Visitors strolling along the curved path + wooden bridge (Yoshida living scale!)
    for (const cfg of [
      { isPink: true, y: 0.28, speed: -0.011 },
      { isPink: false, y: -0.22, speed: 0.009 },
      { isPink: true, y: 1.26, speed: 0.010 },
    ]) {
      const v = this._makeGardenVisitor(cfg.isPink);
      this.scene.add(v.group);
      this.walkers.push({ ...v, y: cfg.y, speed: cfg.speed });
    }

    // 3. 2 Graceful Spring Swallows (春燕) gliding high above the cherry canopies (kept clear of pond reading as debris)
    const wingMat = createWoodblockMaterial(0x28384a, { inkHex: 0x101822, highlightHex: 0x5d748c, inkStrength: 0.20 });
    const bellyMat = createWoodblockMaterial(0xf7f2e8, { inkHex: 0x586068, inkStrength: 0.14 });
    for (const sc of [
      { y: -0.22, ampX: 0.42, alt: 0.28, speed: 0.46, phase: 0.9 },
      { y:  0.88, ampX: 0.44, alt: 0.29, speed: 0.44, phase: 3.1 },
    ]) {
      const bg = new Group();
      const body = new Mesh(new ConeGeometry(0.0032, 0.018, 7), wingMat);
      body.rotation.x = Math.PI / 2;
      const belly = new Mesh(new SphereGeometry(0.0028, 6, 5), bellyMat);
      belly.position.set(0, -0.0009, -0.0022);
      const tailL = new Mesh(new ConeGeometry(0.0014, 0.010, 4), wingMat);
      tailL.rotation.set(Math.PI / 2, 0, 0.28);
      tailL.position.set(-0.0022, 0, 0.012);
      const tailR = tailL.clone();
      tailR.rotation.z = -0.28;
      tailR.position.x = 0.0022;

      const wingL = new Group();
      const wlm = new Mesh(new BoxGeometry(0.022, 0.0008, 0.0056), wingMat);
      wlm.position.set(-0.011, 0, 0.001);
      wlm.rotation.y = 0.26;
      wingL.add(wlm);
      const wingR = new Group();
      const wrm = new Mesh(new BoxGeometry(0.022, 0.0008, 0.0056), wingMat);
      wrm.position.set(0.011, 0, 0.001);
      wrm.rotation.y = -0.26;
      wingR.add(wrm);
      bg.add(body, belly, tailL, tailR, wingL, wingR);
      this.scene.add(bg);
      this.swallows.push({ group: bg, wingL, wingR, ...sc });
    }
  }

  _buildSakuraPetals() {
    const count = 480;
    const rnd = mulberry32(202604);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const scaleMul = (typeof window !== 'undefined' && window.innerWidth < 680) ? 0.78 : 1.0;

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (rnd() - 0.5) * 1.80;
      positions[i * 3 + 1] = 0.02 + rnd() * 0.54;
      positions[i * 3 + 2] = (rnd() - 0.5) * 1.80;
      const isHero = rnd() > 0.74;
      seeds[i * 4 + 0] = (isHero ? (8.0 + rnd() * 4.6) : (4.6 + rnd() * 3.4)) * scaleMul;
      seeds[i * 4 + 1] = (isHero ? 0.042 : 0.030) + rnd() * 0.024;
      seeds[i * 4 + 2] = rnd() * Math.PI * 2;
      seeds[i * 4 + 3] = rnd();
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seeds, 4));

    this.petalMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uGust: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */`
        attribute vec4 aSeed;
        uniform float uTime, uGust, uPixelRatio;
        varying float vPhase, vAlpha, vTint, vIsFive, vOnWater;
        void main() {
          vec3 p = position;
          // Full lifecycle: 0..0.72 airborne wind drift -> 0.72..1.00 landed & drifting gently along water surface before fade-out!
          float speed = aSeed.y * 1.45;
          float life = fract(p.y * 1.85 + uTime * speed);
          float fallT = clamp(life / 0.72, 0.0, 1.0);
          float floatT = clamp((life - 0.72) / 0.28, 0.0, 1.0);
          float isFloating = step(0.72, life);

          float yAir = mix(0.56, 0.015, fallT);
          p.y = mix(yAir, 0.015, isFloating);

          float t = uTime * (1.10 + fract(aSeed.z) * 0.65) + aSeed.z;
          float windX = fallT * (0.28 + aSeed.w * 0.14) + uGust * fallT * 0.36 + sin(t) * 0.038 * (1.0 - isFloating * 0.85);
          float windZ = fallT * 0.10 + cos(t * 0.82) * 0.024 * (1.0 - isFloating * 0.85);
          float driftX = floatT * 0.055 * sin(aSeed.z + floatT * 3.0);
          float driftZ = floatT * 0.16;

          p.x = mod(p.x + windX + driftX + 0.90, 1.80) - 0.90;
          p.z = mod(p.z + windZ + driftZ + 0.90, 1.80) - 0.90;

          vPhase = mix(t * 1.65, aSeed.z + floatT * 1.1, isFloating);
          vTint = aSeed.w;
          vIsFive = step(0.76, fract(aSeed.z * 7.31));
          vOnWater = isFloating;
          vAlpha = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.88, 1.0, life));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSeed.x * mix(1.0, 1.25, vIsFive) * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */`
        varying float vPhase, vAlpha, vTint, vIsFive, vOnWater;
        ${glslNoise}
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float cs = cos(vPhase * 0.72), sn = sin(vPhase * 0.72);
          vec2 r = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
          float tumble = mix(0.38 + 0.62 * abs(cos(vPhase * 1.35)), 0.92, vOnWater);
          r.x /= tumble;

          float mask = 0.0;
          float edgeInk = 0.0;
          if (vIsFive > 0.5) {
            // Crisp 5-petal whole fallen sakura blossom SDF
            float ang = atan(r.y, r.x);
            float rad = length(r);
            float petal = 0.25 + 0.16 * cos(ang * 5.0) - 0.035 * pow(max(0.0, cos(ang * 5.0)), 6.0);
            mask = 1.0 - smoothstep(petal - 0.05, petal + 0.02, rad);
            edgeInk = smoothstep(petal - 0.07, petal - 0.01, rad) * mask;
          } else {
            // Authentic single sakura petal silhouette with classic V-notch tip
            float yNorm = r.y * 2.2;
            float w = mix(0.22, 0.44, smoothstep(-0.6, 0.45, yNorm)) * (1.0 - smoothstep(0.38, 0.92, yNorm));
            float notch = smoothstep(0.0, 0.16, abs(r.x)) * smoothstep(0.56, 0.84, yNorm);
            float dist = length(vec2(r.x / max(w, 0.08), (r.y - 0.04) * 2.15));
            mask = (1.0 - smoothstep(0.76, 1.0, dist)) * (1.0 - (1.0 - notch) * smoothstep(0.54, 0.78, yNorm));
            edgeInk = smoothstep(0.68, 0.92, dist) * mask;
          }
          if (mask <= 0.04) discard;
          vec3 cream = pigmentToLinear(vec3(0.996, 0.960, 0.965));
          vec3 blush = pigmentToLinear(vec3(0.965, 0.775, 0.825));
          vec3 rose  = pigmentToLinear(vec3(0.845, 0.525, 0.620));
          vec3 ink   = pigmentToLinear(vec3(0.35, 0.20, 0.24));
          vec3 col = mix(blush, cream, smoothstep(-0.35, 0.35, r.y) * 0.58 + vTint * 0.35);
          col = mix(col, rose, smoothstep(0.25, -0.45, r.y) * 0.38);
          col = mix(col, ink, edgeInk * 0.26);
          gl_FragColor = vec4(col, mask * vAlpha * 0.95);
          #include <colorspace_fragment>
        }
      `,
    });
    const pts = new Points(geo, this.petalMat);
    pts.renderOrder = 25;
    this.scene.add(pts);

    const burstCount = 150;
    this.burstPos = new Float32Array(burstCount * 3);
    this.burstAlpha = new Float32Array(burstCount);
    this.burstPhase = new Float32Array(burstCount);
    this.burstVel = Array.from({ length: burstCount }, () => new Vector3());
    this.burstLife = new Float32Array(burstCount);
    for (let i = 0; i < burstCount; i++) { this.burstPos[i * 3 + 1] = -9; this.burstPhase[i] = i * 1.41; }

    const bGeo = new BufferGeometry();
    bGeo.setAttribute('position', new BufferAttribute(this.burstPos, 3));
    bGeo.setAttribute('aAlpha', new BufferAttribute(this.burstAlpha, 1));
    bGeo.setAttribute('aPhase', new BufferAttribute(this.burstPhase, 1));
    this.burstGeo = bGeo;
    this.burstMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `attribute float aAlpha, aPhase; uniform float uTime, uPixelRatio; varying float vAlpha, vPhase;
        void main() { vAlpha = aAlpha; vPhase = aPhase + uTime * 3.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 8.0 * uPixelRatio; }`,
      fragmentShader: `varying float vAlpha, vPhase; ${glslNoise}
        void main() { if (vAlpha <= 0.01) discard; vec2 c = gl_PointCoord - 0.5; float cs = cos(vPhase), sn = sin(vPhase);
          vec2 r = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs); float d = length(vec2(r.x * 2.3, r.y * 1.9));
          float m = 1.0 - smoothstep(0.68, 0.98, d); if (m <= 0.03) discard;
          vec3 col = mix(pigmentToLinear(vec3(0.788, 0.549, 0.624)), pigmentToLinear(vec3(0.957, 0.922, 0.867)), smoothstep(-0.3, 0.35, r.y));
          gl_FragColor = vec4(col, m * vAlpha * 0.95); #include <colorspace_fragment> }`,
    });
    const bPts = new Points(bGeo, this.burstMat);
    bPts.renderOrder = 26;
    this.scene.add(bPts);
  }

  _spawnPetalBurst(origin, count = 48) {
    let spawned = 0;
    for (let i = 0; i < this.burstLife.length && spawned < count; i++) {
      if (this.burstLife[i] > 0.08) continue;
      this.burstPos[i * 3 + 0] = origin.x + (Math.random() - 0.5) * 0.075;
      this.burstPos[i * 3 + 1] = origin.y + (Math.random() - 0.3) * 0.036;
      this.burstPos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.075;
      this.burstVel[i].set(0.045 + (Math.random() - 0.3) * 0.08, 0.014 + Math.random() * 0.038, (Math.random() - 0.5) * 0.06);
      this.burstLife[i] = 1.2 + Math.random() * 1.1;
      this.burstAlpha[i] = 1.0;
      spawned++;
    }
  }

  _stampPetalTrail(x, z, strength = 1.0) {
    this.trails[this.trailCursor].set(x, z, this.elapsed, strength);
    this.trailCursor = (this.trailCursor + 1) % MAX_PETAL_TRAILS;
  }

  _spawnWaterRipple(x, z, strength = 1.0) {
    this.waterRipples[this.rippleCursor].set(x, z, this.elapsed, strength);
    this.rippleCursor = (this.rippleCursor + 1) % MAX_WATER_RIPPLES;
  }

  _scatterKoiNear(worldX, worldZ) {
    let hit = false;
    for (const k of this.koiFish) {
      const dx = k.group.position.x - worldX;
      const dz = k.group.position.z - worldZ;
      if (dx * dx + dz * dz < 0.25 * 0.25) {
        k.speedBoost = 1.45;
        hit = true;
      }
    }
    return hit;
  }

  _syncPeriodic(dt = 0) {
    for (const item of this.periodicItems) {
      item.object.position.set(item.x, item.baseY, groundZ(item.y, this.scroll));
      item.object.rotation.y = item.yaw;
    }

    for (const k of this.koiFish) {
      k.speedBoost *= Math.exp(-dt * 2.2);
      const omega = k.speed * (1 + k.speedBoost);
      k.angle += omega * dt;
      const lx = k.cx + Math.cos(k.angle) * k.rx;
      const ly = k.cy + Math.sin(k.angle) * k.ry;
      const vx = -Math.sin(k.angle) * k.rx * omega;
      const vy =  Math.cos(k.angle) * k.ry * omega;
      k.group.position.set(lx, 0.0045, groundZ(ly, this.scroll));
      k.group.rotation.y = Math.atan2(-vx, -vy);

      const f = 6.2 + k.speedBoost * 8.5;
      k.headPivot.rotation.y = Math.sin(this.elapsed * f + k.phase) * 0.09;
      k.midPivot.rotation.y = Math.sin(this.elapsed * f + k.phase - 1.1) * 0.24;
      k.tailPivot.rotation.y = Math.sin(this.elapsed * f + k.phase - 2.2) * 0.44;
      k.finL.rotation.z = Math.sin(this.elapsed * 4.4 + k.phase) * 0.16;
      k.finR.rotation.z = -Math.sin(this.elapsed * 4.4 + k.phase) * 0.16;
    }

    for (const w of this.walkers) {
      w.y = wrap(w.y + w.speed * dt + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
      let wx = gardenPathCenterX(w.y);
      const sdf = gardenWaterSDF(wx, w.y);
      if (sdf < 0.040) {
        // Keep kimono visitors strictly on dry shoreline path (never stepping into lake2!)
        wx += (0.044 - sdf);
      }
      const wz = groundZ(w.y, this.scroll);
      w.group.position.set(wx, 0.016, wz);
      const dir = w.speed >= 0 ? 1 : -1;
      w.group.rotation.y = Math.atan2(gardenPathSlope(w.y) * dir, dir);
      const st = this.elapsed * 5.2 + w.y * 10.0;
      w.bodyPivot.position.y = Math.abs(Math.sin(st)) * 0.0012;
      w.umbrellaPivot.rotation.z = -0.16 + Math.sin(this.elapsed * 1.8 + w.y * 5.0) * 0.04;
    }

    for (const sw of this.swallows) {
      const a = this.elapsed * sw.speed + sw.phase;
      const x = Math.sin(a) * sw.ampX;
      const z = groundZ(sw.y, this.scroll) + Math.cos(a * 0.78) * 0.24;
      const vx = Math.cos(a) * sw.ampX * sw.speed;
      const vz = -Math.sin(a * 0.78) * 0.24 * sw.speed * 0.78;
      sw.group.position.set(x, sw.alt + Math.sin(a * 2.2) * 0.014, z);
      sw.group.rotation.y = Math.atan2(vx, vz) + Math.PI;
      const flap = Math.sin(this.elapsed * 9.0 + sw.phase) * 0.52;
      sw.wingL.rotation.z = flap;
      sw.wingR.rotation.z = -flap;
    }
  }

  update(dt) {
    super.update(dt);
    if (this.scrollEnabled) {
      this.scroll = (this.scroll + dt * SCROLL_SPEED) % PERIOD;
    }

    this.gust *= Math.exp(-dt * 2.0);
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uScroll.value = this.scroll;
    this.bankGroundMat.uniforms.uTime.value = this.elapsed;
    this.bankGroundMat.uniforms.uScroll.value = this.scroll;
    this.petalMat.uniforms.uTime.value = this.elapsed;
    this.petalMat.uniforms.uGust.value = Math.sin(this.elapsed * 0.52) * 0.14 + this.gust;
    this.burstMat.uniforms.uTime.value = this.elapsed;

    if (this.wasenBoat && this.wasenBoat.rockAmp > 0.001) {
      this.wasenBoat.rockTime += dt * 7.5;
      this.wasenBoat.rockAmp *= Math.exp(-dt * 1.8);
      this.wasenBoat.group.rotation.z = Math.sin(this.wasenBoat.rockTime) * this.wasenBoat.rockAmp;
      this.wasenBoat.group.rotation.x = Math.cos(this.wasenBoat.rockTime * 0.8) * this.wasenBoat.rockAmp * 0.5;
    }

    for (const t of this.sakuraTrees) {
      let shakeRot = 0;
      if (t.shakeAmp > 0.0005) {
        t.shakeTime += dt * 15.0;
        t.shakeAmp *= Math.exp(-dt * 3.0);
        shakeRot = Math.sin(t.shakeTime) * t.shakeAmp;
      }
      const breeze = Math.sin(this.elapsed * 1.15 + t.phase) * 0.020 + this.gust * 0.06;
      t.canopyGroup.rotation.z = breeze + shakeRot;
      t.canopyGroup.rotation.x = Math.cos(this.elapsed * 0.90 + t.phase) * 0.012;
      for (const wf of t.weepingFronds) {
        wf.mesh.rotation.z = Math.sin(this.elapsed * 1.85 + wf.phase) * (0.08 + this.gust * 0.14) + shakeRot * 1.6;
      }
    }

    let burstDirty = false;
    for (let i = 0; i < this.burstLife.length; i++) {
      if (this.burstLife[i] <= 0) continue;
      this.burstLife[i] -= dt;
      if (this.burstLife[i] <= 0) {
        this.burstAlpha[i] = 0;
        this.burstPos[i * 3 + 1] = -9;
      } else {
        const v = this.burstVel[i];
        v.x += (0.042 + this.gust * 0.08 - v.x) * dt * 1.4;
        v.y += (-0.052 - v.y) * dt * 1.2;
        this.burstPos[i * 3 + 0] += v.x * dt + Math.sin(this.elapsed * 4.2 + i) * 0.0005;
        this.burstPos[i * 3 + 1] = Math.max(0.018, this.burstPos[i * 3 + 1] + v.y * dt);
        this.burstPos[i * 3 + 2] += v.z * dt;
        this.burstAlpha[i] = Math.min(1, this.burstLife[i] / 0.55);
      }
      burstDirty = true;
    }
    if (burstDirty) {
      this.burstGeo.attributes.position.needsUpdate = true;
      this.burstGeo.attributes.aAlpha.needsUpdate = true;
    }

    this._syncPeriodic(dt);
  }

  onTap(ground, raycaster) {
    if (!raycaster) return;
    const hits = raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      const obj = h.object;
      if (obj.userData.sakuraLandmark) {
        const lm = obj.userData.sakuraLandmark;
        if (lm.kind === 'pagoda') {
          this.gust = Math.min(0.85, this.gust + 0.45);
          this._spawnPetalBurst(h.point.clone().add(new Vector3(0, 0.09, 0)), 64);
          this.audio?.playTempleBell?.(1.14);
        } else if (lm.kind === 'teahouse') {
          this.gust = Math.min(0.75, this.gust + 0.30);
          this._spawnPetalBurst(h.point.clone().add(new Vector3(0, 0.05, 0)), 38);
          this.audio?.playWindowLight?.(true);
        } else {
          this._spawnWaterRipple(h.point.x, h.point.z, 1.15);
          this._scatterKoiNear(h.point.x, h.point.z);
          this._spawnPetalBurst(h.point.clone().add(new Vector3(0, 0.06, 0)), 30);
          this.audio?.playSoftBell?.(880);
        }
        return;
      }
      if (obj.userData.sakuraBoat) {
        this.wasenBoat.rockAmp = 0.16;
        this.wasenBoat.rockTime = 0;
        this._spawnWaterRipple(h.point.x, h.point.z, 1.15);
        this._scatterKoiNear(h.point.x, h.point.z);
        this.audio?.playWaterRipple?.(0.95);
        return;
      }
      if (obj.userData.sakuraTree) {
        const t = obj.userData.sakuraTree;
        t.shakeAmp = 0.075;
        t.shakeTime = 0;
        this.gust = Math.min(0.65, this.gust + 0.35);
        this._spawnPetalBurst(t.burstOrigin.clone().applyMatrix4(t.group.matrixWorld), 56);
        this.audio?.playSakuraGust?.();
        return;
      }
      if (obj.userData.sakuraGround || obj.userData.sakuraWater) {
        const yWorld = wrap(h.point.z - this.scroll + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
        if (gardenWaterSDF(h.point.x, yWorld) < 0) {
          this._spawnWaterRipple(h.point.x, h.point.z, 1.0);
          const scared = this._scatterKoiNear(h.point.x, h.point.z);
          this.audio?.playWaterRipple?.(scared ? 1.22 : 1.04);
        } else {
          this._stampPetalTrail(h.point.x, h.point.z, 1.0);
          this._spawnPetalBurst(h.point.clone().add(new Vector3(0, 0.03, 0)), 22);
          this.audio?.playSakuraGust?.();
        }
        return;
      }
    }
  }

  onDragStart(ground) {
    this.lastDragPoint = ground ? ground.clone() : null;
  }

  onDrag(ground) {
    if (!ground) return;
    // Shake nearby sakura canopies brushed by pointer drag
    for (const t of this.sakuraTrees) {
      if (t.shakeAmp >= 0.03) continue;
      const dist = Math.hypot(t.group.position.x - ground.x, t.group.position.z - ground.z);
      if (dist < 0.14) {
        t.shakeAmp = 0.055;
        t.shakeTime = 0;
        this._spawnPetalBurst(t.burstOrigin.clone().applyMatrix4(t.group.matrixWorld), 28);
        this.audio?.playSakuraGust?.();
      }
    }
    const moveDist = this.lastDragPoint ? this.lastDragPoint.distanceTo(ground) : 1;
    if (moveDist > 0.022) {
      const yWorld = wrap(ground.z - this.scroll + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
      if (gardenWaterSDF(ground.x, yWorld) < 0) {
        this._spawnWaterRipple(ground.x, ground.z, 0.72);
        this._scatterKoiNear(ground.x, ground.z);
      } else {
        this._stampPetalTrail(ground.x, ground.z, 0.85);
      }
      this.gust = Math.min(0.65, this.gust + Math.min(moveDist * 1.4, 0.14));
      this.lastDragPoint = ground.clone();
    }
  }

  onHold(ground, holdSec) {
    if (!ground) return;
    // Swirling hanafubuki cherry-blossom vortex gathering around held pointer
    const ang = holdSec * 6.5;
    const rad = 0.032 + Math.min(0.055, holdSec * 0.025);
    const origin = new Vector3(ground.x + Math.cos(ang) * rad, 0.045, ground.z + Math.sin(ang) * rad);
    this._spawnPetalBurst(origin, 14);
    this.gust = Math.min(0.88, this.gust + 0.14);
    if (holdSec < 0.42) this.audio?.playSakuraGust?.();
  }

  onHoldRelease(ground) {
    if (!ground) return;
    this.gust = 0.85;
    this._spawnPetalBurst(new Vector3(ground.x, 0.055, ground.z), 72);
    const yWorld = wrap(ground.z - this.scroll + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
    if (gardenWaterSDF(ground.x, yWorld) < 0) {
      this._spawnWaterRipple(ground.x, ground.z, 1.35);
      this._scatterKoiNear(ground.x, ground.z);
    }
    this.audio?.playSakuraGust?.();
  }

  triggerWindGust(strength = 1.0) {
    this.gust = Math.min(0.95, this.gust + 0.65 * strength);
    let spawned = 0;
    for (const t of this.sakuraTrees) {
      if (Math.abs(t.group.position.z) > 0.72) continue;
      t.shakeAmp = Math.max(t.shakeAmp, 0.065 * strength);
      t.shakeTime = 0;
      if (spawned < 4) {
        this._spawnPetalBurst(t.burstOrigin.clone().applyMatrix4(t.group.matrixWorld), 34);
        spawned++;
      }
    }
  }

  onHover(ground, raycaster) {
    if (!raycaster) return false;
    const hits = raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      if (h.object.userData.sakuraTree || h.object.userData.sakuraBoat || h.object.userData.sakuraLandmark) return true;
      if (h.object.userData.sakuraWater || h.object.userData.sakuraGround) {
        const yWorld = wrap(h.point.z - this.scroll + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
        return gardenWaterSDF(h.point.x, yWorld) < 0;
      }
    }
    return false;
  }
}
