import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry,
  Float32BufferAttribute, Group, Mesh, PlaneGeometry, Points, ShaderMaterial,
  SphereGeometry, Sprite, TubeGeometry, Vector2, Vector3, Vector4,
} from 'three';
import {
  buildArchedWoodBridge,
  buildCatenaryWire,
  buildGardenWall,
  buildKyotoMachiya,
  buildStreetLantern,
  buildUtilityPole,
  createKyotoArchAssets,
} from '../systems/JapaneseArchitectureGenerator.js';
import {
  buildSnowPine,
  buildWinterBareTree,
  createKyotoBotanicalMaterials,
} from '../systems/BotanicalSystem.js';
import {
  PALETTE,
  createWagasaTexture,
  createWoodblockMaterial,
  woodblockGLSL,
} from '../systems/WoodblockMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, PERIOD, SCROLL_SPEED, groundZ } from './BaseWorld.js';

const TURN = (Math.PI * 2) / PERIOD;
const MAX_WATER_LIGHTS = 22;
const MAX_SNOW_TRAILS = 32;
const MAX_WATER_RIPPLES = 10;

// Sweeping diagonal-S Kyoto canal calibrated precisely for 36°/26° moon window framing:
// Dark indigo basin upper-left -> graceful curve under arched bridge -> sweeps slightly left
// in lower foreground so the right-bank snowy lantern promenade, red wagasa walker, alley cat,
// and footprints sit prominently inside the open window well clear of the right shoji rail!
export function canalCenterX(y) {
  const a = y * TURN;
  return -0.105 + 0.128 * Math.sin(a + 0.14) + 0.024 * Math.cos(a * 2.0 - 0.50);
}

export function canalSlope(y) {
  const eps = 0.004;
  return (canalCenterX(y + eps) - canalCenterX(y - eps)) / (2 * eps);
}

export function canalHalfW(y) {
  const a = y * TURN;
  const dBasin = wrap(y + 0.44 + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
  const upperBasin = 0.042 * Math.exp(-(dBasin * dBasin) / (0.24 * 0.24));
  return 0.132 + upperBasin + 0.016 * Math.sin(a * 2.0 - 0.35) + 0.008 * Math.cos(a * 3.0 + 0.8);
}

export function bankX(y, side, setback = 0) {
  return canalCenterX(y) + side * (canalHalfW(y) + setback);
}

const BRIDGES = [
  { y: -0.18, width: 0.058, archHeight: 0.044 },
  { y:  1.02, width: 0.054, archHeight: 0.038 },
];

// Tight, interlocking Kyoto machiya village across PERIOD = 2.4!
// Multi-tier 2-story inns, L-wing annexes, riverside verandas, varied kirizuma / irimoya / kura roofs,
// AND dedicated open snowy courtyards & bank clearings so ZERO trees, poles, or lanterns clip any roof!
// Format: [side, y, setback, width, length, height, stories, roofStyle, litPattern, hasLantern, hasVeranda, hasFence, hasAnnex, yawExtra]
const VILLAGE_LAYOUT = [
  // === HERO VILLAGE VISTA (y in [-0.72, +0.72]) ===
  // Left Bank — Waterside Inns (narrow snowy curb at setback 0.032–0.040 for hero utility pole & bank lanterns!)
  [-1, -0.62, 0.032, 0.080, 0.110, 0.074, 2, 'kirizuma', [1, 1, 1, 1], true,  false, false, true,   0.03],
  [-1, -0.47, 0.030, 0.084, 0.118, 0.084, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, false, -0.04],
  [-1, -0.32, 0.036, 0.072, 0.098, 0.066, 2, 'kirizuma', [1, 1, 0, 1], true,  false, true,  false,  0.05],
  // Bridge approach alley around y ~ -0.18 opens cleanly onto the arched bridge!
  [-1,  0.005, 0.036, 0.082, 0.104, 0.072, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, false, -0.03],
  [-1,  0.135, 0.038, 0.076, 0.100, 0.074, 2, 'kirizuma', [1, 1, 1, 1], true,  false, false, false,  0.05],
  [-1,  0.27, 0.032, 0.088, 0.120, 0.088, 2, 'kirizuma', [1, 1, 1, 1], true,  true,  false, false, -0.02],
  [-1,  0.40, 0.036, 0.078, 0.106, 0.078, 2, 'irimoya',  [1, 1, 1, 0], true,  false, false, false,  0.04],
  [-1,  0.57, 0.034, 0.076, 0.102, 0.072, 2, 'kirizuma', [1, 0, 1, 1], true,  false, true,  false, -0.04],
  [-1,  0.74, 0.036, 0.078, 0.106, 0.074, 2, 'kirizuma', [1, 1, 0, 1], true,  false, false, true,   0.03],

  // Left Bank — 2nd Tier (interlocking alleys; leaves dedicated open courtyard at y ~ 0.16..0.28 for hero bare tree!)
  [-1, -0.54, 0.156, 0.080, 0.110, 0.068, 2, 'kirizuma', [1, 1, 0, 1], false, false, false, false, Math.PI * 0.5],
  [-1, -0.37, 0.156, 0.072, 0.094, 0.058, 1, 'kura',     [0, 1, 0, 1], false, false, true,  false,  0.03],
  [-1, -0.18, 0.152, 0.084, 0.114, 0.078, 2, 'irimoya',  [1, 1, 1, 0], true,  false, false, true,  -0.04],
  [-1, -0.01, 0.160, 0.078, 0.102, 0.068, 2, 'kirizuma', [1, 1, 1, 1], false, false, false, false, Math.PI * 0.5],
  // (Open snowy garden courtyard around y = 0.18..0.28, setback ~ 0.21 for Hero Bare Winter Tree — ZERO roof clipping!)
  [-1,  0.40, 0.160, 0.078, 0.106, 0.068, 2, 'kirizuma', [1, 0, 1, 1], false, false, true,  false,  0.05],
  [-1,  0.56, 0.158, 0.082, 0.110, 0.074, 2, 'irimoya',  [0, 1, 1, 1], false, false, false, false, Math.PI * 0.5],
  [-1,  0.72, 0.162, 0.078, 0.106, 0.068, 2, 'kirizuma', [1, 0, 1, 0], false, false, false, false, -0.03],

  // Left Bank — 3rd & 4th Cascading Village Roofs (fills entire wide window frame!)
  [-1, -0.46, 0.278, 0.084, 0.114, 0.068, 2, 'kirizuma', [0, 1, 1, 0], false, false, false, false,  0.02],
  [-1, -0.29, 0.288, 0.076, 0.100, 0.058, 1, 'irimoya',  [1, 0, 0, 1], false, false, false, false, -0.04],
  [-1, -0.06, 0.282, 0.082, 0.112, 0.072, 2, 'kirizuma', [1, 1, 1, 0], false, false, false, false, Math.PI * 0.5],
  [-1,  0.34, 0.284, 0.078, 0.108, 0.060, 1, 'kura',     [0, 0, 1, 0], false, false, false, false, -0.03],
  [-1,  0.52, 0.282, 0.084, 0.114, 0.068, 2, 'kirizuma', [0, 1, 0, 1], false, false, false, false,  0.02],
  [-1, -0.17, 0.412, 0.084, 0.114, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.0],
  [-1,  0.14, 0.398, 0.084, 0.116, 0.064, 1, 'irimoya',  [1, 0, 0, 0], false, false, false, false,  0.04],
  [-1,  0.42, 0.402, 0.086, 0.118, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false, -0.03],
  [-1,  0.62, 0.404, 0.084, 0.116, 0.064, 2, 'irimoya',  [0, 1, 0, 1], false, false, false, false,  0.02],
  // Left Bank — 4th & 5th Outer Perimeter Roofs (eliminates lower-left empty grey snow void!)
  [-1, -0.34, 0.514, 0.086, 0.118, 0.064, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.03],
  [-1, -0.03, 0.526, 0.086, 0.116, 0.068, 2, 'irimoya',  [1, 0, 1, 0], false, false, false, false, -0.04],
  [-1,  0.26, 0.514, 0.086, 0.118, 0.066, 2, 'kirizuma', [0, 1, 1, 0], false, false, false, false,  0.02],
  [-1,  0.54, 0.516, 0.086, 0.118, 0.064, 1, 'kirizuma', [1, 0, 0, 0], false, false, false, false, -0.03],
  [-1,  0.12, 0.624, 0.086, 0.120, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.0],
  [-1,  0.40, 0.622, 0.086, 0.118, 0.064, 2, 'irimoya',  [1, 0, 0, 0], false, false, false, false,  0.04],

  // Right Bank — Continuous Dedicated Snowy Promenade (setback >= 0.138 so walkers on lane 0.045 NEVER clip any eave!)
  [ 1, -0.60, 0.140, 0.082, 0.112, 0.082, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, true,  -0.03],
  [ 1, -0.44, 0.136, 0.078, 0.106, 0.076, 2, 'kirizuma', [1, 1, 1, 1], true,  false, false, false,  0.04],
  [ 1, -0.31, 0.140, 0.074, 0.094, 0.068, 2, 'kirizuma', [1, 1, 1, 1], true,  false, false, false, -0.04],
  // Bridge right approach opens generously onto snowy promenade + hero bridge pine clearing (y = -0.22..-0.13)!
  [ 1, -0.01, 0.154, 0.082, 0.112, 0.084, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, true,   0.03],
  [ 1,  0.15, 0.138, 0.076, 0.102, 0.074, 2, 'kirizuma', [1, 1, 1, 1], true,  false, false, false, -0.04],
  [ 1,  0.30, 0.142, 0.080, 0.110, 0.082, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, true,   0.04],
  // Dedicated courtyard recess at y = 0.44 for lower-right hero snow pine (matching Hero Ref!)
  [ 1,  0.50, 0.136, 0.078, 0.104, 0.074, 2, 'kirizuma', [1, 1, 1, 0], true,  false, false, false, -0.03],
  [ 1,  0.65, 0.136, 0.080, 0.108, 0.076, 2, 'kirizuma', [1, 0, 1, 1], true,  false, false, false,  0.03],

  // Right Bank — 2nd Tier (setback ~0.264 -> clean 0.130 spacing even for Math.PI*0.5 perpendicular gables!)
  [ 1, -0.66, 0.264, 0.082, 0.112, 0.072, 2, 'kirizuma', [1, 1, 0, 1], false, false, false, false,  0.03],
  [ 1, -0.50, 0.266, 0.082, 0.112, 0.074, 2, 'irimoya',  [1, 1, 1, 0], false, false, false, false, Math.PI * 0.5],
  [ 1, -0.34, 0.264, 0.080, 0.108, 0.070, 2, 'irimoya',  [1, 1, 1, 0], true,  false, false, true,  -0.03],
  [ 1, -0.14, 0.268, 0.076, 0.102, 0.062, 1, 'kura',     [0, 1, 1, 0], false, false, true,  false,  0.05],
  [ 1,  0.07, 0.272, 0.080, 0.106, 0.076, 2, 'kirizuma', [1, 1, 0, 1], false, false, false, false, Math.PI * 0.5],
  [ 1,  0.23, 0.264, 0.080, 0.108, 0.070, 2, 'kirizuma', [0, 1, 1, 1], false, false, false, true,   0.04],
  [ 1,  0.42, 0.266, 0.082, 0.112, 0.072, 2, 'irimoya',  [1, 0, 1, 1], false, false, false, false, -0.03],
  [ 1,  0.60, 0.264, 0.080, 0.108, 0.066, 2, 'kirizuma', [0, 1, 0, 1], false, false, false, false,  0.03],

  // Right Bank — 3rd Tier (setback ~0.398)
  [ 1, -0.58, 0.398, 0.082, 0.114, 0.070, 2, 'irimoya',  [1, 1, 0, 0], false, false, false, false, -0.03],
  [ 1, -0.40, 0.398, 0.082, 0.112, 0.068, 2, 'kirizuma', [0, 1, 1, 0], false, false, false, false,  0.02],
  [ 1, -0.22, 0.402, 0.080, 0.110, 0.066, 2, 'kirizuma', [1, 0, 1, 0], false, false, false, false, Math.PI * 0.5],
  [ 1, -0.04, 0.408, 0.082, 0.108, 0.068, 2, 'irimoya',  [1, 1, 0, 1], false, false, false, false,  0.04],
  [ 1,  0.14, 0.400, 0.082, 0.114, 0.070, 2, 'kirizuma', [0, 1, 1, 0], false, false, false, false, -0.03],
  [ 1,  0.34, 0.402, 0.078, 0.104, 0.060, 1, 'kura',     [0, 1, 0, 1], false, false, false, false,  0.03],
  [ 1,  0.52, 0.398, 0.082, 0.112, 0.068, 2, 'irimoya',  [1, 0, 1, 0], false, false, false, false, -0.02],
  [ 1,  0.70, 0.398, 0.082, 0.110, 0.066, 2, 'kirizuma', [0, 1, 0, 1], false, false, false, false,  0.03],

  // Right Bank — 4th & 5th Outer Perimeter Tiers (setback ~0.532 & ~0.656 — eliminates ALL outer right empty snow void!)
  [ 1, -0.66, 0.532, 0.084, 0.116, 0.068, 2, 'kirizuma', [1, 0, 1, 0], false, false, false, false,  0.03],
  [ 1, -0.48, 0.532, 0.084, 0.114, 0.068, 2, 'irimoya',  [0, 1, 1, 0], false, false, false, false, -0.04],
  [ 1, -0.30, 0.534, 0.084, 0.114, 0.070, 2, 'kirizuma', [1, 1, 0, 0], false, false, false, false,  0.02],
  [ 1, -0.10, 0.548, 0.080, 0.108, 0.066, 2, 'irimoya',  [0, 1, 0, 1], false, false, false, false, Math.PI * 0.5],
  [ 1,  0.10, 0.534, 0.084, 0.114, 0.068, 2, 'kirizuma', [1, 0, 1, 0], false, false, false, false, -0.03],
  [ 1,  0.28, 0.534, 0.084, 0.114, 0.066, 2, 'irimoya',  [0, 1, 1, 0], false, false, false, false,  0.03],
  [ 1,  0.46, 0.532, 0.084, 0.114, 0.066, 2, 'kirizuma', [1, 0, 0, 1], false, false, false, false, -0.02],
  [ 1,  0.64, 0.532, 0.084, 0.116, 0.068, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.03],
  [ 1, -0.54, 0.656, 0.084, 0.116, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.0],
  [ 1, -0.32, 0.656, 0.084, 0.116, 0.066, 2, 'irimoya',  [1, 0, 1, 0], false, false, false, false,  0.04],
  [ 1, -0.12, 0.676, 0.084, 0.114, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false, -0.02],
  [ 1,  0.08, 0.656, 0.084, 0.114, 0.064, 2, 'irimoya',  [1, 0, 0, 0], false, false, false, false,  0.03],
  [ 1,  0.28, 0.658, 0.084, 0.116, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false, -0.03],
  [ 1,  0.48, 0.656, 0.084, 0.114, 0.064, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.02],

  // === SECOND HALF OF PERIODIC LOOP (y in [0.80, 1.66]) ===
  [-1,  0.88, 0.034, 0.082, 0.114, 0.078, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, true,  -0.03],
  [-1,  1.20, 0.034, 0.080, 0.110, 0.074, 2, 'kirizuma', [1, 1, 1, 1], true,  false, true,  false,  0.04],
  [-1,  1.35, 0.036, 0.076, 0.104, 0.068, 2, 'kirizuma', [1, 1, 0, 1], false, false, false, false, -0.04],
  [-1,  1.52, 0.034, 0.082, 0.112, 0.080, 2, 'irimoya',  [1, 0, 1, 1], true,  true,  false, true,   0.03],
  [-1,  1.66, 0.036, 0.078, 0.106, 0.072, 2, 'kirizuma', [1, 1, 1, 1], true,  false, false, false, -0.03],
  [-1,  0.92, 0.162, 0.082, 0.112, 0.070, 2, 'kirizuma', [0, 1, 0, 1], false, false, false, false, Math.PI * 0.5],
  [-1,  1.26, 0.166, 0.080, 0.108, 0.066, 2, 'kirizuma', [1, 0, 1, 0], false, false, false, false,  0.03],
  [-1,  1.56, 0.166, 0.080, 0.110, 0.070, 2, 'irimoya',  [0, 1, 0, 1], false, false, false, false, -0.03],
  [-1,  0.88, 0.288, 0.082, 0.112, 0.066, 2, 'kirizuma', [1, 0, 0, 1], false, false, false, false,  0.02],
  [-1,  1.08, 0.286, 0.082, 0.112, 0.064, 1, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.0],
  [-1,  1.28, 0.288, 0.082, 0.112, 0.068, 2, 'irimoya',  [0, 1, 1, 0], false, false, false, false, -0.03],
  [-1,  1.48, 0.292, 0.082, 0.112, 0.068, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.03],
  [-1,  0.96, 0.408, 0.084, 0.114, 0.066, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.02],
  [-1,  1.24, 0.408, 0.084, 0.114, 0.066, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.03],
  [-1,  1.52, 0.408, 0.084, 0.114, 0.066, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.02],
  // Left Bank Second Loop Half — 4th & 5th Outer Perimeter Roofs (zero empty edges at viewHalf = 0.62!)
  [-1,  0.84, 0.522, 0.086, 0.116, 0.064, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.02],
  [-1,  1.10, 0.522, 0.086, 0.116, 0.066, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.03],
  [-1,  1.38, 0.522, 0.086, 0.116, 0.064, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.03],
  [-1,  1.62, 0.524, 0.086, 0.116, 0.064, 2, 'irimoya',  [1, 0, 0, 0], false, false, false, false, -0.02],
  [-1,  0.98, 0.630, 0.086, 0.118, 0.064, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.0],
  [-1,  1.26, 0.630, 0.086, 0.118, 0.064, 2, 'irimoya',  [1, 0, 0, 0], false, false, false, false,  0.03],
  [-1,  1.52, 0.630, 0.086, 0.118, 0.064, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false, -0.02],

  // Right Bank Second Loop Half — maintains continuous clear promenade (setback >= 0.128) + full outer density!
  [ 1,  0.80, 0.136, 0.082, 0.110, 0.076, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, true,   0.03],
  [ 1,  0.95, 0.128, 0.076, 0.100, 0.070, 2, 'kirizuma', [1, 1, 1, 0], false, false, false, false, -0.03],
  [ 1,  1.22, 0.136, 0.082, 0.110, 0.078, 2, 'irimoya',  [1, 1, 1, 1], true,  true,  false, true,   0.04],
  [ 1,  1.38, 0.128, 0.078, 0.104, 0.072, 2, 'kirizuma', [0, 1, 1, 1], true,  false, false, false, -0.03],
  [ 1,  1.62, 0.140, 0.080, 0.106, 0.074, 2, 'kirizuma', [1, 0, 1, 1], true,  false, false, false,  0.03],
  [ 1,  0.86, 0.266, 0.082, 0.110, 0.068, 2, 'kirizuma', [1, 0, 0, 1], false, false, false, false, Math.PI * 0.5],
  [ 1,  1.06, 0.266, 0.080, 0.106, 0.064, 1, 'kura',     [0, 1, 0, 1], false, false, false, false,  0.03],
  [ 1,  1.28, 0.264, 0.082, 0.112, 0.070, 2, 'irimoya',  [0, 1, 1, 0], false, false, false, false, -0.03],
  [ 1,  1.50, 0.264, 0.080, 0.108, 0.066, 2, 'kirizuma', [1, 0, 1, 0], false, false, false, false,  0.03],
  [ 1,  0.90, 0.398, 0.082, 0.112, 0.066, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.02],
  [ 1,  1.10, 0.398, 0.082, 0.112, 0.066, 2, 'kirizuma', [1, 0, 0, 1], false, false, false, false,  0.02],
  [ 1,  1.30, 0.400, 0.082, 0.112, 0.068, 2, 'irimoya',  [0, 1, 1, 0], false, false, false, false, -0.03],
  [ 1,  1.52, 0.398, 0.082, 0.112, 0.068, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.03],
  [ 1,  0.86, 0.532, 0.084, 0.114, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.02],
  [ 1,  1.08, 0.532, 0.084, 0.114, 0.066, 2, 'irimoya',  [1, 0, 0, 0], false, false, false, false, -0.03],
  [ 1,  1.32, 0.532, 0.084, 0.114, 0.066, 2, 'kirizuma', [0, 1, 0, 0], false, false, false, false,  0.02],
  [ 1,  1.54, 0.532, 0.084, 0.114, 0.066, 2, 'irimoya',  [1, 0, 0, 0], false, false, false, false, -0.03],
  // Right Bank Second Loop Half — 5th Outer Perimeter Tier (zero empty edges at viewHalf = 0.62!)
  [ 1,  0.76, 0.656, 0.084, 0.114, 0.064, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.02],
  [ 1,  0.98, 0.656, 0.084, 0.114, 0.064, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.03],
  [ 1,  1.20, 0.656, 0.084, 0.114, 0.064, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.02],
  [ 1,  1.42, 0.656, 0.084, 0.114, 0.064, 2, 'kirizuma', [1, 0, 0, 0], false, false, false, false,  0.02],
  [ 1,  1.64, 0.656, 0.084, 0.114, 0.064, 2, 'irimoya',  [0, 1, 0, 0], false, false, false, false, -0.03],
];

// Traditional Kyoto snow-capped tiled garden walls (築地塀) seated strictly in verified outer right-bank alley gaps
const GARDEN_WALLS = [
  { side: 1, y: -0.24, setback: 0.256, length: 0.064, yaw: Math.PI * 0.5 },
  { side: 1, y:  0.34, setback: 0.244, length: 0.060, yaw: 0.04 },
  { side: 1, y: -0.06, setback: 0.288, length: 0.052, yaw: Math.PI * 0.5 },
  { side: 1, y: -0.32, setback: 0.382, length: 0.062, yaw: 0.03 },
  { side: 1, y:  0.24, setback: 0.382, length: 0.062, yaw: -0.03 },
  { side: 1, y:  1.16, setback: 0.244, length: 0.062, yaw: 0.04 },
  { side: 1, y:  1.40, setback: 0.382, length: 0.060, yaw: Math.PI * 0.5 },
];

// Retro Shin-Hanga wooden utility poles cleanly perched on left-bank snowy curb (zero bridge lantern or house clipping!)
const UTILITY_POLES = [
  { side: -1, y:  0.195, setback: 0.009 }, // Iconic Hero Ref foreground wooden utility pole!
  { side: -1, y: -0.395, setback: 0.009 }, // Clean curb gap upstream of Bridge 0 (zero bridge lantern collision!)
  { side: -1, y:  0.655, setback: 0.008 }, // Cleanly centered in open gap between y=0.57 and y=0.74!
  { side: -1, y:  1.275, setback: 0.009 }, // Clean curb gap far downstream of Bridge 1 (zero bridge abutment/railing overlap!)
  { side: -1, y:  1.43,  setback: 0.009 },
];

// Warm glowing riverside & outer-alley Kyoto crafted post lanterns (curb setback 0.011 -> zero collision with walker lane 0.058!)
const STREET_LANTERNS = [
  { side:  1, y:  0.07, setback: 0.011 },
  { side:  1, y:  0.34, setback: 0.011 },
  { side:  1, y: -0.08, setback: 0.011 },
  { side: -1, y:  0.485, setback: 0.009 },
  { side:  1, y:  0.76, setback: 0.011 },
  { side:  1, y:  1.30, setback: 0.011 },
  { side: -1, y:  0.808, setback: 0.009 },
  // Outer right-bank alley lanterns casting warm apricot snow glow across courtyard gaps!
  { side:  1, y: -0.24, setback: 0.352 },
  { side:  1, y:  0.33, setback: 0.350 },
  { side:  1, y:  0.50, setback: 0.344 },
  { side:  1, y: -0.14, setback: 0.486 },
];

// Lush leaning snow pines & graceful calligraphic bare winter trees seated strictly in verified open courtyards/clearings!
// Right-bank riverside pines sit at setback >= 0.096 (outer edge of promenade) so walkers on lane 0.045 pass cleanly beside!
const BOTANICAL_PLACEMENTS = [
  { type: 'pine', side:  1, y: -0.17, setback: 0.098, scale: 1.34, seed: 411, leanDirX: -1 }, // Hero snow pine right beside arched bridge!
  { type: 'pine', side:  1, y:  0.41, setback: 0.098, scale: 1.22, seed: 412, leanDirX: -1 }, // Lower-right promenade snow pine!
  { type: 'bare', side: -1, y:  0.20, setback: 0.228, scale: 1.34, seed: 511, leanDirX:  1 }, // Hero calligraphic bare tree in dedicated lower-left open courtyard!
  { type: 'pine', side:  1, y: -0.18, setback: 0.172, scale: 1.08, seed: 414, leanDirX: -1 }, // Courtyard snow pine behind bridge approach!
  { type: 'pine', side: -1, y:  1.06, setback: 0.098, scale: 1.06, seed: 415, leanDirX:  1 }, // Mid-loop bridge courtyard pine (clear of Bridge 1 entrance & lanterns!)
  { type: 'pine', side:  1, y:  1.148, setback: 0.094, scale: 1.12, seed: 416, leanDirX: -1 }, // Mid-loop right-bank bridge pine (cleanly separated from shrine torii!)
  { type: 'bare', side: -1, y:  1.08, setback: 0.178, scale: 1.10, seed: 514, leanDirX:  1 }, // Open courtyard bare tree in second loop half!
  { type: 'pine', side:  1, y:  1.50, setback: 0.098, scale: 1.14, seed: 418, leanDirX: -1 }, // Lower-loop riverside pine in courtyard pocket!
  // Outer right-bank courtyard snow pines adding organic greenery & silhouette depth to the right district!
  { type: 'pine', side:  1, y: -0.26, setback: 0.344, scale: 0.94, seed: 421, leanDirX: -1 },
  { type: 'pine', side:  1, y:  0.22, setback: 0.482, scale: 0.96, seed: 422, leanDirX: -1 },
  { type: 'pine', side:  1, y: -0.20, setback: 0.622, scale: 0.94, seed: 423, leanDirX: -1 },
];

export class KyotoSnowWorld extends BaseWorld {
  constructor(audio = null, onLightRatioChange = null) {
    super('kyoto', PALETTE.deepIndigo);
    // Intimate 36° three-quarter oblique angle matching Hero Reference:
    // reveals rich 2-story facades, glowing 1F+2F shoji galleries, stone bridge arch, & deep eaves!
    this.cameraConfig = { elevationDeg: 36, azimuthDeg: 26, radius: 2.8 };
    this.audio = audio;
    this.onLightRatioChange = onLightRatioChange;
    this.light(0xf0e2c6, 0x648292, 0x10222e);

    const archAssets = createKyotoArchAssets();
    this.archMats = archAssets.materials;
    for (const t of archAssets.textures) this.textures.add(t);
    this.botanicalMats = createKyotoBotanicalMaterials();
    for (const t of this.botanicalMats.textures) this.textures.add(t);
    this.wagasaTexRed = createWagasaTexture(true);
    this.wagasaTexCream = createWagasaTexture(false);
    this.textures.add(this.wagasaTexRed, this.wagasaTexCream);

    this.periodicItems = [];
    this.windows = [];
    this.trees = [];
    this.lanternAnchors = [];
    this.lanternStates = [];
    this.bridgeItems = [];
    this.bridgeWalkers = [];
    this.wirePairs = [];
    this.walkers = [];
    this.egrets = [];
    this.smokePuffs = [];
    this.windX = 0;

    this.trails = Array.from({ length: MAX_SNOW_TRAILS }, () => new Vector4(9, 9, 0, 0));
    this.trailCursor = 0;
    this.lastTrailPos = new Vector2(99, 99);
    this.waterLights = Array.from({ length: MAX_WATER_LIGHTS }, () => new Vector4(9, 9, 0, 0.12));
    this.waterRipples = Array.from({ length: MAX_WATER_RIPPLES }, () => new Vector4(9, 9, -99, 0));
    this.rippleCursor = 0;

    this._buildGroundAndCanal();
    this._buildCanalEmbankments();
    this._buildTownArchitecture();
    this._buildBotanicals();
    this._buildLivingActors();
    this._buildWoodblockSnow();
    this._buildChimneySmoke();
    this._buildCanalWaterLanterns();

    // Seed delicate snow footprints trailing behind the hero vermilion wagasa walker on the scenic promenade!
    for (let k = 1; k <= 9; k++) {
      const fy = 0.16 + k * 0.019;
      this._stampSnowTrail(bankX(fy, 1, 0.058 + (k % 2 === 0 ? -0.0038 : 0.0038)), fy, 0.0078, 0.78 - k * 0.055);
    }

    this._syncPeriodic(0);
    this._reportLightRatio();
  }

  _buildGroundAndCanal() {
    const makeGroundShader = (isBankLayer) => {
      const mat = new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uLights: { value: this.waterLights },
          uTrails: { value: this.trails },
          uRipples: { value: this.waterRipples },
          uLayer: { value: isBankLayer ? 1.0 : 0.0 },
        },
        vertexShader: /* glsl */`
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
        fragmentShader: /* glsl */`
        varying vec3 vWorld;
        uniform float uTime;
        uniform float uScroll;
        uniform float uLayer;
        uniform vec4 uLights[${MAX_WATER_LIGHTS}];
        uniform vec4 uTrails[${MAX_SNOW_TRAILS}];
        uniform vec4 uRipples[${MAX_WATER_RIPPLES}];
        ${glslNoise}
        ${woodblockGLSL}

        const float PERIOD = ${PERIOD.toFixed(4)};
        const float TURN = ${(Math.PI * 2 / PERIOD).toFixed(6)};

        float canalX(float y) {
          float a = y * TURN;
          return -0.105 + 0.128 * sin(a + 0.14) + 0.024 * cos(a * 2.0 - 0.50);
        }

        float cycDist(float a, float b) {
          return mod(a - b + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
        }

        float canalHW(float y) {
          float a = y * TURN;
          float dBasin = cycDist(y, -0.44);
          float upperBasin = 0.042 * exp(-(dBasin * dBasin) / (0.24 * 0.24));
          return 0.132 + upperBasin + 0.016 * sin(a * 2.0 - 0.35) + 0.008 * cos(a * 3.0 + 0.8);
        }

        void main() {
          float wy = vWorld.z - uScroll;
          float cx = canalX(wy);
          float hw = canalHW(wy);
          float dx = vWorld.x - cx;
          float dist = abs(dx);
          float bankDelta = dist - hw;

          // Separate recessed canal water (y = 0.0) from elevated snowy village banks (y = 0.021)
          // so walkers, footprints, houses, lanterns, cat & trees sit 100% physically grounded on the snow!
          if (uLayer > 0.5 && bankDelta < 0.0) discard;
          if (uLayer < 0.5 && bankDelta > 0.035) discard;

          vec2 p = vec2(vWorld.x, wy);
          float driftNoise = fbm2(p * 6.8, 3);
          float microSnow = valueNoise(p * 58.0);
          float fineGrain = valueNoise(p * 155.0);
          float paper = washiFiber(p * 2.5);

          vec3 colSrgb;

          if (uLayer < 0.5) {
            // =========================================================================
            // 6-LAYER PAINTERLY SHIN-HANGA CANAL WATER
            // Palette: #142E39, #234B60, #28545E, #64898B, #E6AB48, #E9DFC8
            // =========================================================================
            float edgeT = clamp(-bankDelta / hw, 0.0, 1.0);

            // Layer 1: Deep jewel peacock-indigo center -> nocturnal twilight teal mid (Hero Ref richness!)
            vec3 cDeep   = vec3(0.055, 0.152, 0.204); // #0E2734
            vec3 cTeal   = vec3(0.110, 0.278, 0.362); // #1C475C
            vec3 cShadow = vec3(0.135, 0.305, 0.352); // #224E5A
            vec3 cSheen  = vec3(0.365, 0.525, 0.545); // #5D868B

            float swell = fbm2(vec2(vWorld.x * 10.0, (wy - uTime * 0.006) * 8.0), 3);
            float midMix = smoothstep(0.08, 0.62, edgeT + (swell - 0.25) * 0.14);
            float deepMix = smoothstep(0.40, 0.92, edgeT + (swell - 0.20) * 0.12);
            colSrgb = mix(cShadow, mix(cTeal, cDeep, deepMix), midMix);

            // Layer 2: Fine horizontal painterly water brushstrokes (ZERO giant cartoon S-squiggles!)
            // Subtle multi-scale thin horizontal brush ripples shimmering calmly
            float flowY = wy - uTime * 0.011;
            float strokeA = valueNoise(vec2(vWorld.x * 24.0 + swell * 1.4, flowY * 185.0));
            float strokeB = valueNoise(vec2(vWorld.x * 52.0 - swell * 1.2, flowY * 320.0));
            float brushMask = smoothstep(0.56, 0.84, strokeA) * 0.55 + smoothstep(0.62, 0.88, strokeB) * 0.45;
            colSrgb = mix(colSrgb, cSheen, brushMask * 0.24 * (0.45 + 0.55 * edgeT));

            // Layer 3: Soft dark painterly reflections of embankments, bridges & overhanging pines
            float bankRefl = exp(-max(-bankDelta, 0.0) / 0.038) * (0.58 + 0.42 * valueNoise(vec2(vWorld.x * 16.0, wy * 28.0)));
            colSrgb *= 1.0 - bankRefl * 0.46;

            float b1 = exp(-pow(cycDist(wy, -0.18) / 0.052, 2.0));
            float b2 = exp(-pow(cycDist(wy,  1.02) / 0.048, 2.0));
            colSrgb *= 1.0 - max(b1, b2) * 0.54;

            // Painterly dark pine canopy reflection near hero bridge right bank
            float pineRefl = exp(-pow(cycDist(wy, -0.22) / 0.065, 2.0)) * smoothstep(0.0, 0.09, dx);
            colSrgb *= 1.0 - pineRefl * 0.28;

            // Layer 4: Delicate shoreline snow/foam flecks (#E9DFC8) hugging occasional stone crevices
            float shoreZone = smoothstep(0.14, 0.012, edgeT);
            float foamPatch = smoothstep(0.66, 0.84, fbm2(vec2(vWorld.x * 26.0, wy * 22.0), 3));
            colSrgb = mix(colSrgb, vec3(0.914, 0.875, 0.784), shoreZone * foamPatch * 0.36);

            // Layer 5: Interactive expanding concentric woodblock water ripples (on canal tap!)
            float rippleBoost = 0.0;
            for (int r = 0; r < ${MAX_WATER_RIPPLES}; r++) {
              vec4 rip = uRipples[r];
              float age = uTime - rip.z;
              if (age < 0.0 || age > 3.6 || rip.w <= 0.01) continue;
              float d = length(vec2(vWorld.x - rip.x, cycDist(wy, rip.y)));
              float rad = age * 0.082;
              float env = exp(-age * 0.92) * rip.w;
              float ring1 = exp(-pow((d - rad) / 0.0055, 2.0));
              float ring2 = exp(-pow((d - rad * 0.68) / 0.0045, 2.0)) * 0.60;
              float ring3 = exp(-pow((d - rad * 0.40) / 0.0040, 2.0)) * 0.35;
              rippleBoost += (ring1 + ring2 + ring3) * env;
            }
            colSrgb = mix(colSrgb, vec3(0.68, 0.80, 0.82), clamp(rippleBoost * 0.65, 0.0, 0.72));

            // Layer 6: Discrete SCREEN-VERTICAL Warm Amber-Gold Reflections (#E89836 -> #B85E18)
            // Aligned to true camera screen-down (azimuth=26°: down=(-0.438, 0.899), horiz=(0.899, 0.438))!
            // Uses soft tone compression so overlapping lights NEVER blow out to white ribcage strips,
            // and irregular warped horizontal FBM so ripples NEVER look like mechanical comb ticks!
            float openWaterMask = smoothstep(0.008, 0.038, -bankDelta);
            vec2 dirDown  = vec2(-0.438, 0.899);
            vec2 dirHoriz = vec2( 0.899, 0.438);
            float goldAccum = 0.0;
            float goldCore = 0.0;

            // Precompute organic irregular horizontal painterly water wave breakups (stretched 6:1 horizontally!)
            vec2 wpWater = vec2(dot(p, dirHoriz), dot(p, dirDown) - uTime * 0.012);
            float warpX = (fbm2(wpWater * vec2(12.0, 26.0), 2) - 0.3) * 0.18;
            float brushA = fbm2(vec2((wpWater.x + warpX) * 18.0, wpWater.y * 108.0), 2);
            float brushB = valueNoise(vec2((wpWater.x - warpX) * 34.0, wpWater.y * 195.0));
            float painterlyStreak = smoothstep(0.32, 0.72, brushA * 0.65 + brushB * 0.35);

            for (int i = 0; i < ${MAX_WATER_LIGHTS}; i++) {
              vec4 L = uLights[i];
              if (L.z <= 0.01) continue;
              // Anchor reflection strictly below THIS light inside open canal water!
              float maxOff = max(0.015, hw - 0.030);
              float anchorX = clamp(L.x, cx - maxOff, cx + maxOff);
              vec2 rel = vec2(vWorld.x - anchorX, vWorld.z - L.y);

              // Project offset onto true screen-horizontal & screen-vertical axes!
              float sx = dot(rel, dirHoriz);
              float sy = dot(rel, dirDown) - 0.022;
              if (sy < -0.025 || sy > 0.24) continue;

              // Discrete narrow column gently widening & softening as it falls downward in water
              float colW = 0.018 + clamp(sy * 0.055, 0.0, 0.014);
              float rx = sx / colW;
              float ry = sy / 0.105;
              float env = exp(-rx * rx * 1.95) * smoothstep(-0.022, 0.018, sy) * exp(-max(sy, 0.0) * 9.5);

              if (env > 0.02) {
                // Irregular broken horizontal brushstrokes per column (zero comb-ticks!)
                float shimmer = 0.78 + 0.22 * sin(uTime * 2.1 + wpWater.y * 42.0 + float(i) * 1.9);
                float broken = smoothstep(0.18, 0.78, painterlyStreak + (0.28 - abs(rx) * 0.22)) * shimmer;
                float contrib = env * (0.18 + 0.82 * broken) * L.z;
                goldAccum += contrib;
                goldCore = max(goldCore, env * broken * L.z);
              }
            }

            // Luminous Saturated Liquid Amber-Gold Reflection Compression (Hero Ref shimmer!)
            float goldAmt = (1.0 - exp(-goldAccum * 2.25)) * openWaterMask * (1.0 + rippleBoost * 0.35);
            vec3 amberTail = vec3(0.845, 0.485, 0.135); // #D77C22
            vec3 amberCore = vec3(0.992, 0.805, 0.340); // #FDCD57 rich liquid gold
            vec3 goldCol = mix(amberTail, amberCore, clamp(goldCore * 1.42 + goldAmt * 0.50, 0.0, 1.0));
            colSrgb = mix(colSrgb, goldCol, clamp(goldAmt * 0.96, 0.0, 0.96));
            colSrgb += paper * 0.28;
          } else {
            // =========================================================================
            // PAINTERLY KYOTO WINTER SNOW TOWN GROUND & COBBLESTONE PROMENADE
            // =========================================================================
            vec3 warmSnow  = vec3(0.918, 0.868, 0.772); // Warm parchment-cream snow (#EADDC5)
            vec3 midSnow   = vec3(0.796, 0.800, 0.752);
            vec3 coolSnow  = vec3(0.545, 0.642, 0.680); // Crisp twilight blue-slate snow shadow
            vec3 deepAlley = vec3(0.288, 0.402, 0.460); // Deep tranquil alley shadow

            // Sculpted snow drift relief + powdery fine snow grain (NO plastic smooth grey!)
            float drift = smoothstep(-0.20, 0.48, driftNoise * 0.74 + (microSnow - 0.5) * 0.26);
            colSrgb = mix(coolSnow, mix(midSnow, warmSnow, drift), 0.38 + 0.62 * drift);
            colSrgb += (fineGrain - 0.5) * 0.048;

            // Dedicated Right-Bank Snowy Kyoto Ishidatami Promenade (natural organic staggered flagstones, zero mechanical squares or dark stripes!)
            float rightLaneDist = abs((vWorld.x - (cx + hw)) - 0.043);
            float laneMask = smoothstep(0.044, 0.012, rightLaneDist) * step(0.0, dx);
            float uCoord = (vWorld.x - (cx + hw)) * 52.0;
            float vCoord = wy * 26.0;
            float warp = (valueNoise(vec2(uCoord * 0.45, vCoord * 0.45)) - 0.5) * 0.22;
            float rowIdx = floor(vCoord + warp);
            float rowOff = fract(sin(rowIdx * 127.1) * 43758.5) * 0.85;
            vec2 flagUv = vec2(fract(uCoord * 0.65 + rowOff + warp * 0.4), fract(vCoord + warp));
            float mortar = smoothstep(0.03, 0.10, flagUv.x) * smoothstep(0.03, 0.10, 1.0 - flagUv.x)
                         * smoothstep(0.03, 0.11, flagUv.y) * smoothstep(0.03, 0.11, 1.0 - flagUv.y);
            float stonePeek = smoothstep(0.56, 0.86, valueNoise(vec2(rowIdx * 1.9, floor(uCoord * 0.65 + rowOff) * 2.7)));
            colSrgb = mix(colSrgb, warmSnow * 0.99, laneMask * 0.58);
            colSrgb = mix(colSrgb, coolSnow * 0.86, laneMask * (1.0 - mortar) * stonePeek * 0.24);

            // Connecting snowy alleys & outer stone courtyard paths (eliminates flat grey-blue snow voids!)
            float bAlley1 = exp(-pow(cycDist(wy, -0.18) / 0.036, 2.0)) * step(dx, 0.0) * smoothstep(0.32, 0.02, bankDelta);
            float bAlley2 = exp(-pow(cycDist(wy,  1.02) / 0.034, 2.0)) * step(dx, 0.0) * smoothstep(0.30, 0.02, bankDelta);
            float bAlley = max(bAlley1, bAlley2);
            colSrgb = mix(colSrgb, warmSnow * 0.96, bAlley * 0.56);

            // Tactile outer-village alley stone tracks & wind-swept snow contours
            float outerTrack = exp(-pow(mod(bankDelta - 0.08, 0.116) - 0.058, 2.0) / (0.018 * 0.018)) * smoothstep(0.10, 0.22, bankDelta);
            float outerCobble = smoothstep(0.55, 0.85, valueNoise(p * 38.0));
            colSrgb = mix(colSrgb, warmSnow * 0.90, outerTrack * 0.22);
            colSrgb = mix(colSrgb, coolSnow * 0.76, outerTrack * outerCobble * 0.20);

            // Cool twilight depth inside dense narrow machiya alleys (anchors buildings naturally!)
            float alleyShade = smoothstep(0.078, 0.20, bankDelta) * (1.0 - bAlley * 0.65);
            colSrgb = mix(colSrgb, deepAlley, alleyShade * 0.46);

            // Crisp dark sumi-ink contact line along stone canal embankment top
            float rimInk = exp(-bankDelta / 0.0055);
            colSrgb = mix(colSrgb, vec3(0.11, 0.18, 0.23), rimInk * 0.48);

            // Indented footprints & interactive snow drag trails
            float trailShade = 0.0;
            for (int i = 0; i < ${MAX_SNOW_TRAILS}; i++) {
              vec4 tr = uTrails[i];
              if (tr.z <= 0.005) continue;
              float d = length(vec2(vWorld.x - tr.x, cycDist(wy, tr.y)));
              float r = max(tr.w, 0.0062);
              trailShade += exp(-(d * d) / (r * r)) * tr.z;
            }
            colSrgb = mix(colSrgb, vec3(0.25, 0.37, 0.46), clamp(trailShade, 0.0, 0.86));

            // === SPATIAL WARM GOLDEN-APRICOT LIGHT SPILL ON SNOW GROUND (Hero Ref glow!) ===
            vec3 warmPool = vec3(0.0);
            for (int i = 0; i < ${MAX_WATER_LIGHTS}; i++) {
              vec4 L = uLights[i];
              if (L.z <= 0.01) continue;
              float d = length(vec2(vWorld.x - L.x, vWorld.z - L.y));
              float jitter = (microSnow - 0.5) * 0.014 + (fineGrain - 0.5) * 0.006;
              float core = smoothstep(0.082, 0.014, d + jitter);
              float halo = smoothstep(0.165, 0.040, d + jitter * 0.5) * 0.52;
              float wAmt = clamp((core * 0.82 + halo) * L.z, 0.0, 0.94);
              warmPool += vec3(0.99, 0.78, 0.38) * wAmt;
            }
            float warmStrength = clamp(length(warmPool) * 0.56, 0.0, 0.78);
            colSrgb = mix(colSrgb, mix(colSrgb, vec3(0.99, 0.80, 0.44), 0.80), warmStrength);

            colSrgb += paper * 0.45;
          }

          vec3 colLinear = pigmentToLinear(clamp(colSrgb, 0.0, 1.0));
          gl_FragColor = vec4(colLinear, 1.0);
          #include <colorspace_fragment>
        }
      `,
      });
      // Share live Vector4 uniform arrays directly so water lights, trails, & ripples stay in sync
      mat.uniforms.uLights.value = this.waterLights;
      mat.uniforms.uTrails.value = this.trails;
      mat.uniforms.uRipples.value = this.waterRipples;
      return mat;
    };

    this.groundMat = makeGroundShader(false);
    this.bankGroundMat = makeGroundShader(true);

    const waterPlane = new Mesh(new PlaneGeometry(3.2, 3.2), this.groundMat);
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = 0;

    const bankPlane = new Mesh(new PlaneGeometry(3.2, 3.2), this.bankGroundMat);
    bankPlane.rotation.x = -Math.PI / 2;
    bankPlane.position.y = 0.021;

    this.scene.add(waterPlane, bankPlane);
  }

  _buildCanalEmbankments() {
    const buildTile = () => {
      const tile = new Group();
      const segs = 88;
      const bankH = 0.022;
      const wallBot = -0.008;

      for (const side of [-1, 1]) {
        const wallPos = [], wallUv = [], wallIdx = [];
        const lipPos = [], lipUv = [], lipIdx = [];

        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const y = -PERIOD * 0.5 + t * PERIOD;
          const bx = bankX(y, side, 0.001);
          const outerX = bx + side * 0.024;
          const innerLipX = bx - side * 0.0065;
          const snowWave = Math.sin(t * Math.PI * 22.0 + side) * 0.0026 + Math.cos(t * Math.PI * 11.0) * 0.0014;

          wallPos.push(bx, wallBot, y, bx, bankH, y);
          wallUv.push(t * 10.0, 0, t * 10.0, 1);

          // Plush overhanging snow drift mound resting thick along stone canal embankment coping!
          lipPos.push(innerLipX, bankH + 0.0082 + snowWave, y, outerX, bankH + 0.0030, y);
          lipUv.push(t * 8.0, 0, t * 8.0, 1);
        }

        for (let i = 0; i < segs; i++) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          if (side > 0) {
            wallIdx.push(a, c, b, b, c, d);
            lipIdx.push(a, b, c, b, d, c);
          } else {
            wallIdx.push(a, b, c, b, d, c);
            lipIdx.push(a, c, b, b, c, d);
          }
        }

        const wallGeo = new BufferGeometry();
        wallGeo.setAttribute('position', new Float32BufferAttribute(wallPos, 3));
        wallGeo.setAttribute('uv', new Float32BufferAttribute(wallUv, 2));
        wallGeo.setIndex(wallIdx);
        wallGeo.computeVertexNormals();
        tile.add(new Mesh(wallGeo, this.archMats.stone));

        const lipGeo = new BufferGeometry();
        lipGeo.setAttribute('position', new Float32BufferAttribute(lipPos, 3));
        lipGeo.setAttribute('uv', new Float32BufferAttribute(lipUv, 2));
        lipGeo.setIndex(lipIdx);
        lipGeo.computeVertexNormals();
        tile.add(new Mesh(lipGeo, this.archMats.snowCap));
      }

      return tile;
    };

    this.bankTileA = buildTile();
    this.bankTileB = buildTile();
    this.scene.add(this.bankTileA, this.bankTileB);
  }

  _buildTownArchitecture() {
    BRIDGES.forEach((b, idx) => {
      const span = canalHalfW(b.y) * 2.18;
      const bridge = buildArchedWoodBridge({
        span,
        width: b.width,
        archHeight: b.archHeight,
        materials: this.archMats,
        bridgeIndex: idx,
      });
      const x = canalCenterX(b.y);
      const slope = canalSlope(b.y);
      bridge.group.rotation.y = -Math.atan(slope) * 0.78;
      this.scene.add(bridge.group);
      const item = { obj: bridge.group, baseX: x, baseY: 0.0075, y: b.y, span, archHeight: b.archHeight, rotY: bridge.group.rotation.y };
      this.periodicItems.push(item);
      this.bridgeItems.push(item);
      for (const l of bridge.lanternWorldAnchors) {
        this.lanternAnchors.push({ anchor: l.anchor, state: l.state, intensity: 1.15, radius: 0.13 });
        this.lanternStates.push(l.state);
      }
    });

    VILLAGE_LAYOUT.forEach(([side, y, setback, w, len, h, stories, roofStyle, litPattern, hasLantern, hasVeranda, hasFence, hasAnnex, yawExtra], idx) => {
      const m = buildKyotoMachiya({
        width: w,
        length: len,
        height: h,
        stories,
        roofStyle,
        facingSide: -side,
        litPattern,
        hasLantern,
        hasVeranda,
        hasFence,
        hasAnnex,
        seed: idx + 11,
        materials: this.archMats,
      });
      const x = bankX(y, side, setback + w * 0.44);
      const slope = canalSlope(y);
      m.group.rotation.y = -Math.atan(slope) * 0.52 + yawExtra;
      this.scene.add(m.group);
      this.periodicItems.push({ obj: m.group, baseX: x, baseY: 0.021, y });
      for (const win of m.windows) this.windows.push(win);
    });

    for (const l of STREET_LANTERNS) {
      const lantern = buildStreetLantern({ height: 0.052, materials: this.archMats });
      const x = bankX(l.y, l.side, l.setback);
      this.scene.add(lantern.group);
      this.periodicItems.push({ obj: lantern.group, baseX: x, baseY: 0.021, y: l.y });
      this.lanternAnchors.push({ anchor: lantern.glowAnchor, state: lantern.state, intensity: 1.12, radius: 0.12 });
      this.lanternStates.push(lantern.state);
    }

    const poleEntries = [];
    for (const p of UTILITY_POLES) {
      const pole = buildUtilityPole({ height: 0.185, materials: this.archMats });
      const x = bankX(p.y, p.side, p.setback);
      pole.group.rotation.y = p.side * 0.22;
      this.scene.add(pole.group);
      const entry = { obj: pole.group, baseX: x, baseY: 0.021, y: p.y, wireAnchors: pole.wireAnchors };
      this.periodicItems.push(entry);
      poleEntries.push(entry);
    }

    this._wireGroup = new Group();
    this.scene.add(this._wireGroup);
    this.wirePairs.push(
      { a: poleEntries[0], b: poleEntries[1], sag: 0.024 },
      { a: poleEntries[0], b: poleEntries[2], sag: 0.024 },
      { a: poleEntries[2], b: poleEntries[3], sag: 0.024 },
      { a: poleEntries[3], b: poleEntries[4], sag: 0.024 }
    );

    for (const gw of GARDEN_WALLS) {
      const wall = buildGardenWall({ length: gw.length, materials: this.archMats });
      const x = bankX(gw.y, gw.side, gw.setback);
      const slope = canalSlope(gw.y);
      wall.rotation.y = -Math.atan(slope) * 0.52 + gw.yaw;
      this.scene.add(wall);
      this.periodicItems.push({ obj: wall, baseX: x, baseY: 0.021, y: gw.y });
    }
  }

  _buildBotanicals() {
    for (const b of BOTANICAL_PLACEMENTS) {
      const tree = b.type === 'pine'
        ? buildSnowPine({ scale: b.scale, seed: b.seed, materials: this.botanicalMats, leanDirX: b.leanDirX })
        : buildWinterBareTree({ scale: b.scale, seed: b.seed, materials: this.botanicalMats });
      const x = bankX(b.y, b.side, b.setback);
      tree.group.rotation.y = b.type === 'pine' ? (b.seed % 5) * 0.35 : (b.seed % 7) * 0.85;
      this.scene.add(tree.group);
      this.periodicItems.push({ obj: tree.group, baseX: x, baseY: 0.021, y: b.y });
      this.trees.push(tree);
    }
  }

  _makeWalkerMesh(isCrimson) {
    const g = new Group();
    const kimonoMat = createWoodblockMaterial(isCrimson ? 0x1a3448 : 0x263844, {
      inkHex: 0x0a141c, shadowHex: 0x0e1f2d, highlightHex: 0x355870, inkStrength: 0.34,
    });
    const collarMat = createWoodblockMaterial(0xf0e8d6, { inkHex: 0x2a3842, inkStrength: 0.18 });
    const obiMat = createWoodblockMaterial(isCrimson ? 0xd9a246 : 0xc0523c, { inkHex: 0x38200c, inkStrength: 0.30 });
    const obijimeMat = createWoodblockMaterial(isCrimson ? 0xb82e24 : 0xe4c67a, { inkHex: 0x240c0a, inkStrength: 0.20 });
    const hairMat = createWoodblockMaterial(0x13161b, { inkHex: 0x06080c, highlightHex: 0x2c3440, inkStrength: 0.25 });
    const umbrellaMat = createWoodblockMaterial(0xffffff, {
      inkHex: isCrimson ? 0x280d0a : 0x0e1c26,
      shadowHex: isCrimson ? 0x86241a : 0x183446,
      highlightHex: isCrimson ? 0xf2705a : 0x6296b0,
      inkStrength: 0.22,
      map: isCrimson ? this.wagasaTexRed : this.wagasaTexCream,
      mapWeight: 0.96,
      doubleSide: true,
      brushMode: 3,
    });

    // Crisp grounded contact shadow glued flush to snow (never lifts during walk bob!)
    const ao = new Mesh(new PlaneGeometry(0.024, 0.024), this.archMats.groundAoMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.0005;
    const coreShadow = new Mesh(new PlaneGeometry(0.014, 0.015), this.archMats.groundAoMat);
    coreShadow.rotation.x = -Math.PI / 2;
    coreShadow.position.set(0.0008, 0.0007, -0.0006);

    const bodyPivot = new Group();
    const getaMat = createWoodblockMaterial(0x2d2118, { inkHex: 0x0b0806, shadowHex: 0x1a120c, inkStrength: 0.30 });

    // Wooden geta clogs + white tabi socks anchored directly onto the snow plane!
    const footL = new Group();
    const getaL = new Mesh(new BoxGeometry(0.0028, 0.0018, 0.0062), getaMat);
    getaL.position.y = 0.0009;
    const tabiL = new Mesh(new BoxGeometry(0.0024, 0.0022, 0.0046), collarMat);
    tabiL.position.set(0, 0.0024, 0.0004);
    footL.add(getaL, tabiL);
    footL.position.set(-0.0024, 0, 0.0014);

    const footR = footL.clone();
    footR.position.set(0.0024, 0, -0.0016);

    // Graceful Kyoto kimono silhouette: tapered hem kissing right above geta sandals + sleeves + collar + obi!
    const skirt = new Mesh(new CylinderGeometry(0.0044, 0.0074, 0.0245, 12), kimonoMat);
    skirt.position.y = 0.0144;
    const torso = new Mesh(new CylinderGeometry(0.0046, 0.0050, 0.013, 12), kimonoMat);
    torso.position.y = 0.0285;
    const shoulders = new Mesh(new SphereGeometry(0.0055, 10, 7), kimonoMat);
    shoulders.scale.set(1.24, 0.64, 0.90);
    shoulders.position.y = 0.0348;
    const collar = new Mesh(new CylinderGeometry(0.0029, 0.0038, 0.0034, 8), collarMat);
    collar.position.y = 0.0372;

    // Draped kimono sleeves (袖) framing the silhouette
    const sleeveL = new Mesh(new BoxGeometry(0.0034, 0.0125, 0.0068), kimonoMat);
    sleeveL.position.set(-0.0062, 0.0275, 0.0008);
    sleeveL.rotation.z = 0.16;
    const sleeveR = new Mesh(new BoxGeometry(0.0034, 0.0125, 0.0068), kimonoMat);
    sleeveR.position.set(0.0062, 0.0285, -0.0012);
    sleeveR.rotation.z = -0.18;

    const obi = new Mesh(new CylinderGeometry(0.0059, 0.0062, 0.0056, 12), obiMat);
    obi.position.y = 0.0230;
    const obijime = new Mesh(new CylinderGeometry(0.0062, 0.0063, 0.0012, 12), obijimeMat);
    obijime.position.y = 0.0232;
    const obiKnot = new Mesh(new BoxGeometry(0.0076, 0.0070, 0.0042), obiMat);
    obiKnot.position.set(0, 0.0240, 0.0056);

    // Sleek chignon hair bun (髷) + tiny crimson kanzashi hairpin
    const head = new Mesh(new SphereGeometry(0.0041, 10, 7), hairMat);
    head.position.y = 0.0408;
    const bun = new Mesh(new SphereGeometry(0.0024, 8, 6), hairMat);
    bun.position.set(0, 0.0424, 0.0036);
    const kanzashi = new Mesh(new SphereGeometry(0.0011, 6, 5), obijimeMat);
    kanzashi.position.set(0.0022, 0.0428, 0.0032);

    // Tilted 36-ribbed oiled-paper wagasa umbrella (crisp conical profile + wooden crown finial, ZERO white UFO look!)
    const umbrellaPivot = new Group();
    umbrellaPivot.position.set(0.002, 0.036, 0);
    umbrellaPivot.rotation.set(0.20, 0.14, -0.18);

    const handle = new Mesh(new CylinderGeometry(0.0007, 0.0007, 0.025, 6), this.archMats.timber);
    handle.position.y = 0.006;
    const canopy = new Mesh(new ConeGeometry(0.0182, 0.0088, 36, 1, true), umbrellaMat);
    canopy.position.y = 0.0152;
    const finial = new Mesh(new CylinderGeometry(0.0012, 0.0020, 0.0028, 8), this.archMats.timber);
    finial.position.y = 0.0204;
    umbrellaPivot.add(handle, canopy, finial);

    bodyPivot.add(skirt, torso, shoulders, collar, sleeveL, sleeveR, obi, obijime, obiKnot, head, bun, kanzashi, umbrellaPivot);
    g.add(ao, coreShadow, footL, footR, bodyPivot);
    return { group: g, bodyPivot, footL, footR, umbrellaPivot };
  }

  _buildLivingActors() {
    const addLaneWalker = (isCrimson, startY, speed, side, laneOffset) => {
      const { group, bodyPivot, footL, footR, umbrellaPivot } = this._makeWalkerMesh(isCrimson);
      this.scene.add(group);
      const state = { group, bodyPivot, footL, footR, umbrellaPivot, y: startY, speed, side, laneOffset, stepAccum: 0, pauseTimer: 0 };
      group.traverse((o) => { if (o.isMesh) o.userData.kyotoWalker = state; });
      this.walkers.push(state);
    };

    // Walkers glide down the CENTER of the dedicated right-bank snowy stone promenade (laneOffset = 0.058 -> generous clearance from BOTH curb lanterns AND house eaves!)
    addLaneWalker(true, 0.16, -0.014, 1, 0.058);
    addLaneWalker(false, 1.28, 0.013, 1, 0.058);

    // Interactive bridge-crossing walker pool (dispatched when user taps the arched bridge!)
    for (let i = 0; i < 2; i++) {
      const { group, bodyPivot, footL, footR, umbrellaPivot } = this._makeWalkerMesh(i === 0);
      group.visible = false;
      this.scene.add(group);
      const bw = { group, bodyPivot, footL, footR, umbrellaPivot, active: false, bridgeIdx: 0, t: 0, dir: 1, speed: 0.14 };
      group.traverse((o) => { if (o.isMesh) o.userData.kyotoWalker = bw; });
      this.bridgeWalkers.push(bw);
    }

    // =========================================================================
    // LIVELY JAPANESE KYOTO KURONEKO (京都招福黑猫 · 红绸金铃 + S形弯尾 + 自主神态)
    // =========================================================================
    const catGroup = new Group();
    const catMat = createWoodblockMaterial(0x1a1e25, { inkHex: 0x05070a, shadowHex: 0x0d1116, highlightHex: 0x485260, inkStrength: 0.34 });
    const innerEarMat = createWoodblockMaterial(0x7c4a4c, { inkHex: 0x261416, inkStrength: 0.20 });
    const eyeMat = createWoodblockMaterial(0xf7cc56, { inkHex: 0x2b1d06, highlightHex: 0xfff3b8, inkStrength: 0.14 });
    const sockMat = createWoodblockMaterial(0xede6d8, { inkHex: 0x3b4852, inkStrength: 0.18 });
    const redCollarMat = createWoodblockMaterial(0xb82e24, { inkHex: 0x2c0a08, highlightHex: 0xdf5846, inkStrength: 0.24 });
    const bellMat = createWoodblockMaterial(0xe8bc52, { inkHex: 0x4c3408, highlightHex: 0xfff2b8, inkStrength: 0.20 });

    const catAo = new Mesh(new PlaneGeometry(0.024, 0.030), this.archMats.groundAoMat);
    catAo.rotation.x = -Math.PI / 2;
    catAo.position.y = 0.0005;

    const catBodyPivot = new Group();

    // Sinuous 3-part feline spine (chest + slender waist + rounded haunch -> organic cat silhouette!)
    const chest = new Mesh(new SphereGeometry(0.0040, 10, 7), catMat);
    chest.scale.set(0.86, 0.90, 1.08);
    chest.position.set(0, 0.0074, -0.0044);

    const midBody = new Mesh(new SphereGeometry(0.0038, 10, 7), catMat);
    midBody.scale.set(0.76, 0.80, 1.38);
    midBody.position.set(0, 0.0072, 0.0002);

    const haunch = new Mesh(new SphereGeometry(0.0043, 10, 7), catMat);
    haunch.scale.set(0.92, 0.94, 1.12);
    haunch.position.set(0, 0.0070, 0.0052);

    // Traditional Japanese vermilion chirimen silk collar + gleaming golden suzu bell
    const catCollar = new Mesh(new CylinderGeometry(0.0030, 0.0035, 0.0018, 10), redCollarMat);
    catCollar.position.set(0, 0.0094, -0.0066);
    catCollar.rotation.x = 0.42;
    const bell = new Mesh(new SphereGeometry(0.0013, 8, 6), bellMat);
    bell.position.set(0, 0.0082, -0.0088);

    // Articulated 4 slender legs with dainty white-tipped Japanese "kutsushita" paws
    const makeCatLeg = (px, pz, isBack) => {
      const pivot = new Group();
      pivot.position.set(px, 0.0058, pz);
      const upper = new Mesh(new CylinderGeometry(0.00105, 0.00088, 0.0048, 7), catMat);
      upper.position.y = -0.0024;
      upper.rotation.x = isBack ? 0.14 : -0.06;
      const pawTip = new Mesh(new SphereGeometry(0.00115, 7, 5), sockMat);
      pawTip.scale.set(0.95, 0.65, 1.25);
      pawTip.position.set(0, -0.0052, isBack ? -0.0006 : -0.0008);
      pivot.add(upper, pawTip);
      return pivot;
    };
    const legFL = makeCatLeg(-0.0021, -0.0048, false);
    const legFR = makeCatLeg( 0.0021, -0.0048, false);
    const legBL = makeCatLeg(-0.0023,  0.0050, true);
    const legBR = makeCatLeg( 0.0023,  0.0050, true);

    // Expressive pivoted head: soft cheeks, perked outer+inner ears, glowing golden-amber eyes!
    const headPivot = new Group();
    headPivot.position.set(0, 0.0112, -0.0080);
    const skull = new Mesh(new SphereGeometry(0.0041, 10, 8), catMat);
    skull.scale.set(1.06, 0.94, 0.98);
    const muzzle = new Mesh(new SphereGeometry(0.0021, 8, 6), catMat);
    muzzle.scale.set(1.12, 0.78, 0.95);
    muzzle.position.set(0, -0.0008, -0.0032);
    const earL = new Mesh(new ConeGeometry(0.0016, 0.0038, 4), catMat);
    earL.position.set(-0.0024, 0.0038, -0.0002);
    earL.rotation.set(0.10, 0.18, 0.24);
    const earInnerL = new Mesh(new ConeGeometry(0.0009, 0.0024, 4), innerEarMat);
    earInnerL.position.set(-0.0024, 0.0035, -0.0007);
    earInnerL.rotation.copy(earL.rotation);
    const earR = new Mesh(new ConeGeometry(0.0016, 0.0038, 4), catMat);
    earR.position.set(0.0024, 0.0038, -0.0002);
    earR.rotation.set(0.10, -0.18, -0.24);
    const earInnerR = new Mesh(new ConeGeometry(0.0009, 0.0024, 4), innerEarMat);
    earInnerR.position.set(0.0024, 0.0035, -0.0007);
    earInnerR.rotation.copy(earR.rotation);
    const eyeL = new Mesh(new SphereGeometry(0.00088, 7, 5), eyeMat);
    eyeL.scale.set(0.95, 1.15, 0.65);
    eyeL.position.set(-0.0016, 0.0004, -0.0035);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.0016;
    headPivot.add(skull, muzzle, earL, earInnerL, earR, earInnerR, eyeL, eyeR);

    // Graceful S-curved whip tail (curling playfully at the tip like a live Kyoto kuroneko!)
    const tailPivot = new Group();
    tailPivot.position.set(0, 0.0086, 0.0082);
    const tailCurve = new CatmullRomCurve3([
      new Vector3(0.0000, 0.0000, 0.0000),
      new Vector3(0.0006, 0.0046, 0.0038),
      new Vector3(-0.0008, 0.0098, 0.0048),
      new Vector3(0.0010, 0.0138, 0.0026),
      new Vector3(0.0026, 0.0156, 0.0004),
    ]);
    const tailMesh = new Mesh(new TubeGeometry(tailCurve, 14, 0.00095, 6, false), catMat);
    const tailTip = new Mesh(new SphereGeometry(0.00095, 6, 5), catMat);
    tailTip.position.set(0.0026, 0.0156, 0.0004);
    tailPivot.add(tailMesh, tailTip);

    catBodyPivot.add(chest, midBody, haunch, catCollar, bell, legFL, legFR, legBL, legBR, headPivot, tailPivot);
    catGroup.add(catAo, catBodyPivot);
    catGroup.scale.setScalar(1.20);
    this.scene.add(catGroup);

    this.cat = {
      group: catGroup,
      ao: catAo,
      bodyPivot: catBodyPivot,
      chest,
      midBody,
      haunch,
      headPivot,
      tailPivot,
      earL,
      earR,
      legs: [legFL, legFR, legBL, legBR],
      y: 0.225,
      homeY: 0.225,
      side: 1,
      laneOffset: 0.034,
      homeLane: 0.034,
      stretchTimer: 0,
      yaw: 0.35,
      stepAccum: 0,
    };
    catGroup.traverse((o) => { if (o.isMesh) o.userData.kyotoCat = this.cat; });

    // =========================================================================
    // AUTHENTIC KYOTO TAKASEBUNE / JIKKOKUBUNE (京都和舟 · 屋形十石舟 + 船夫摇橹 + 船首提灯)
    // =========================================================================
    const boatGroup = new Group();
    const boatBody = new Group();
    boatGroup.add(boatBody);

    const warmCedarMat = createWoodblockMaterial(0x523b2a, { inkHex: 0x160f0a, shadowHex: 0x2d1f15, highlightHex: 0x826247, inkStrength: 0.36 });
    const darkTrimMat = this.archMats.timber;
    const reedRoofMat = createWoodblockMaterial(0x6c563a, { inkHex: 0x1e160d, shadowHex: 0x3b2c1c, highlightHex: 0xa4865c, inkStrength: 0.34 });
    const strawHatMat = createWoodblockMaterial(0xcda665, { inkHex: 0x36240c, shadowHex: 0x826230, highlightHex: 0xf2d99a, inkStrength: 0.28 });
    const happiMat = createWoodblockMaterial(0x1b3347, { inkHex: 0x09131c, shadowHex: 0x0e1d2b, highlightHex: 0x385c78, inkStrength: 0.34 });
    const redCurtainMat = createWoodblockMaterial(0x9a2e26, { inkHex: 0x280c0a, shadowHex: 0x5c1814, highlightHex: 0xc94a3c, inkStrength: 0.24, doubleSide: true });

    // 1. Gracefully lofted upturned Japanese wasen (和船) hull — authentic sweeping sheer at bow & stern!
    const stations = 16;
    const boatLen = 0.092;
    const maxBeam = 0.0128;
    const hullPos = [], hullUv = [], hullIdx = [];
    const gunwaleL = [], gunwaleR = [];
    for (let i = 0; i <= stations; i++) {
      const t = i / stations; // 0 = bow (-z), 1 = stern (+z)
      const z = (t - 0.5) * boatLen;
      const u = (t - 0.5) * 2.0; // -1..1
      const beam = maxBeam * Math.pow(Math.max(0.001, 1.0 - Math.pow(Math.abs(u), 2.15)), 0.72);
      const sheer = 0.0068 * Math.pow(Math.abs(u), 2.5) + (u < 0 ? 0.0022 * Math.pow(-u, 2.0) : 0);
      const keelY = -0.0015 + sheer * 0.62;
      const topY = 0.0058 + sheer;
      const botBeam = beam * 0.64;
      // 4 cross-section points: port gunwale, port chine, stbd chine, stbd gunwale
      hullPos.push(
        -beam, topY, z,
        -botBeam, keelY, z,
         botBeam, keelY, z,
         beam, topY, z
      );
      hullUv.push(t * 2, 1, t * 2, 0.35, t * 2, 0.35, t * 2, 1);
      gunwaleL.push(new Vector3(-beam * 1.02, topY + 0.0005, z));
      gunwaleR.push(new Vector3( beam * 1.02, topY + 0.0005, z));
    }
    for (let i = 0; i < stations; i++) {
      const r0 = i * 4, r1 = (i + 1) * 4;
      for (let s = 0; s < 3; s++) {
        const a = r0 + s, b = r0 + s + 1, c = r1 + s, d = r1 + s + 1;
        hullIdx.push(a, b, c, b, d, c);
        hullIdx.push(a, c, b, b, c, d);
      }
    }
    const hullGeo = new BufferGeometry();
    hullGeo.setAttribute('position', new Float32BufferAttribute(hullPos, 3));
    hullGeo.setAttribute('uv', new Float32BufferAttribute(hullUv, 2));
    hullGeo.setIndex(hullIdx);
    hullGeo.computeVertexNormals();
    const hullMesh = new Mesh(hullGeo, warmCedarMat);

    // Dark lacquered gunwale trim rails + upturned wooden miyoshi bow stempost + flat deck floor & benches
    const railL = new Mesh(new TubeGeometry(new CatmullRomCurve3(gunwaleL), 20, 0.0011, 5, false), darkTrimMat);
    const railR = new Mesh(new TubeGeometry(new CatmullRomCurve3(gunwaleR), 20, 0.0011, 5, false), darkTrimMat);
    const deckFloor = new Mesh(new BoxGeometry(maxBeam * 1.32, 0.0016, boatLen * 0.72), warmCedarMat);
    deckFloor.position.set(0, 0.0022, 0.001);
    const bowStem = new Mesh(new BoxGeometry(0.0024, 0.0095, 0.0038), darkTrimMat);
    bowStem.position.set(0, 0.0112, -boatLen * 0.49);
    bowStem.rotation.x = 0.38;
    const bowSnow = new Mesh(new SphereGeometry(0.0046, 8, 6), this.archMats.snowCap);
    bowSnow.scale.set(0.95, 0.32, 1.45);
    bowSnow.position.set(0, 0.0076, -boatLen * 0.36);

    // 2. Traditional Kyoto yakata/toma boat pavilion: 4 slender cedar stanchions + curved reed roof + snow blanket + warm cabin glow + crimson noren!
    const cabinZ = -0.004;
    const cabinLen = 0.036;
    const cabinW = maxBeam * 1.48;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const post = new Mesh(new CylinderGeometry(0.00075, 0.00085, 0.0145, 6), darkTrimMat);
      post.position.set(px * (cabinW * 0.46), 0.0115, cabinZ + pz * (cabinLen * 0.44));
      boatBody.add(post);
    }
    // Cozy warm glowing cabin core + low shoji side screens & crimson noren valance
    const cabinGlow = new Mesh(new BoxGeometry(cabinW * 0.74, 0.0082, cabinLen * 0.78), this.archMats.lanternGlow);
    cabinGlow.position.set(0, 0.0096, cabinZ);
    for (const sx of [-1, 1]) {
      const valance = new Mesh(new BoxGeometry(0.0010, 0.0042, cabinLen * 0.88), redCurtainMat);
      valance.position.set(sx * (cabinW * 0.48), 0.0156, cabinZ);
      const sideBeam = new Mesh(new BoxGeometry(0.0014, 0.0016, cabinLen * 0.96), darkTrimMat);
      sideBeam.position.set(sx * (cabinW * 0.47), 0.0182, cabinZ);
      boatBody.add(valance, sideBeam);
    }
    // Gently arched woven-reed Japanese yakata roof (stays <= 0.030 total height so boat glides cleanly under arched bridges!)
    const roofArc = new Mesh(new CylinderGeometry(cabinW * 0.62, cabinW * 0.62, cabinLen * 1.12, 12, 1, true, -Math.PI * 0.36, Math.PI * 0.72), reedRoofMat);
    roofArc.rotation.x = Math.PI / 2;
    roofArc.scale.set(1.0, 1.0, 0.52);
    roofArc.position.set(0, 0.0176, cabinZ);
    const roofRidge = new Mesh(new BoxGeometry(0.0022, 0.0018, cabinLen * 1.16), darkTrimMat);
    roofRidge.position.set(0, 0.0246, cabinZ);
    const roofSnow = new Mesh(new CylinderGeometry(cabinW * 0.66, cabinW * 0.66, cabinLen * 1.08, 12, 1, false, -Math.PI * 0.30, Math.PI * 0.60), this.archMats.snowCap);
    roofSnow.rotation.x = Math.PI / 2;
    roofSnow.scale.set(1.0, 1.0, 0.50);
    roofSnow.position.set(0, 0.0188, cabinZ);

    // 3. Curved wooden bow davit pole + gently swinging Japanese oval chōchin paper lantern + amber halo!
    const davitCurve = new CatmullRomCurve3([
      new Vector3(0, 0.009, -boatLen * 0.44),
      new Vector3(0, 0.020, -boatLen * 0.48),
      new Vector3(0, 0.024, -boatLen * 0.56),
    ]);
    const davit = new Mesh(new TubeGeometry(davitCurve, 10, 0.00065, 5, false), darkTrimMat);
    const lanternPivot = new Group();
    lanternPivot.position.set(0, 0.0235, -boatLen * 0.56);
    const lCord = new Mesh(new CylinderGeometry(0.0003, 0.0003, 0.0036, 4), darkTrimMat);
    lCord.position.y = -0.0018;
    const lCapTop = new Mesh(new CylinderGeometry(0.0018, 0.0022, 0.0012, 8), darkTrimMat);
    lCapTop.position.y = -0.0036;
    const bowLantern = new Mesh(new SphereGeometry(0.0034, 10, 8), this.archMats.redChochinGlow);
    bowLantern.scale.set(0.86, 1.24, 0.86);
    bowLantern.position.y = -0.0072;
    const lCapBot = new Mesh(new CylinderGeometry(0.0020, 0.0014, 0.0012, 8), darkTrimMat);
    lCapBot.position.y = -0.0108;
    const lHalo = new Sprite(this.archMats.lanternHaloMat);
    lHalo.scale.set(0.028, 0.028, 1);
    lHalo.position.y = -0.0072;
    lanternPivot.add(lCord, lCapTop, bowLantern, lCapBot, lHalo);

    // 4. Animated Kyoto Sendō boatman (船頭) in bamboo sugegasa hat & indigo happi sculling a cedar ro oar!
    const sendoPivot = new Group();
    sendoPivot.position.set(0.0022, 0.0046, 0.025);
    const sTorso = new Mesh(new CylinderGeometry(0.0026, 0.0038, 0.0118, 8), happiMat);
    sTorso.position.y = 0.0062;
    const sObi = new Mesh(new CylinderGeometry(0.0035, 0.0036, 0.0022, 8), redCurtainMat);
    sObi.position.y = 0.0055;
    const sHead = new Mesh(new SphereGeometry(0.0021, 7, 5), darkTrimMat);
    sHead.position.y = 0.0132;
    const sugegasa = new Mesh(new ConeGeometry(0.0068, 0.0034, 14), strawHatMat);
    sugegasa.position.y = 0.0156;
    const hatSnow = new Mesh(new ConeGeometry(0.0052, 0.0020, 12), this.archMats.snowCap);
    hatSnow.position.y = 0.0166;
    sendoPivot.add(sTorso, sObi, sHead, sugegasa, hatSnow);

    // Traditional stern sculling oar (櫓 ro) mounted on stern pivot — dips rhythmically into the canal!
    const oarPivot = new Group();
    oarPivot.position.set(-0.0042, 0.0092, 0.033);
    const oarShaft = new Mesh(new CylinderGeometry(0.00055, 0.00085, 0.036, 6), warmCedarMat);
    oarShaft.rotation.x = 1.08;
    oarShaft.position.set(0, -0.005, 0.012);
    const oarBlade = new Mesh(new BoxGeometry(0.0024, 0.0007, 0.011), warmCedarMat);
    oarBlade.rotation.x = 1.08;
    oarBlade.position.set(0, -0.0115, 0.024);
    oarPivot.add(oarShaft, oarBlade);

    boatBody.add(hullMesh, railL, railR, deckFloor, bowStem, bowSnow, cabinGlow, roofArc, roofRidge, roofSnow, davit, lanternPivot, sendoPivot, oarPivot);
    this.scene.add(boatGroup);
    // Start in the open upper-left canal basin at scroll=0 so the Kyoto takasebune & boatman are immediately alive!
    this.riverboat = {
      group: boatGroup,
      body: boatBody,
      sendoPivot,
      oarPivot,
      lanternPivot,
      y: -0.38,
      speed: 0.015,
      dir: 1,
      wakeAccum: 0,
      lanternAnchor: bowLantern,
    };
    boatGroup.traverse((o) => { if (o.isMesh) o.userData.kyotoBoat = this.riverboat; });
    this.lanternAnchors.push({ anchor: bowLantern, state: null, intensity: 1.05, radius: 0.13 });

    // =========================================================================
    // GRACEFUL ARTICULATED WHITE GULLS / WINTER BIRDS ROAMING THE ENTIRE MAP!
    // 2-segment wings (inner arm + phase-lagged swept outer primaries), curved neck,
    // fanned tail, flap-flap-glide rhythm, banking roll & climb pitch!
    // =========================================================================
    const gullMat = createWoodblockMaterial(0xfbf6ea, {
      inkHex: 0x162b38,
      shadowHex: 0x9ab0bd,
      highlightHex: 0xffffff,
      inkStrength: 0.34,
      paperStrength: 0.02,
      doubleSide: true,
    });
    const tipMat = createWoodblockMaterial(0x4f6472, {
      inkHex: 0x12222c,
      shadowHex: 0x263844,
      highlightHex: 0xd8e0e4,
      inkStrength: 0.30,
      doubleSide: true,
    });
    const beakMat = createWoodblockMaterial(0xd69644, {
      inkHex: 0x3b2410,
      inkStrength: 0.25,
    });

    // Inner cambered airfoil wing (shoulder x=0 -> wrist x=0.017)
    const innerWingGeo = new BufferGeometry();
    innerWingGeo.setAttribute('position', new Float32BufferAttribute([
      0.000, 0.000,  0.0055,  // 0: root leading
      0.009, 0.0022, 0.0068,  // 1: mid leading (camber peak)
      0.017, 0.0014, 0.0046,  // 2: wrist leading
      0.017, 0.0002, -0.0044, // 3: wrist trailing
      0.009, 0.0006, -0.0062, // 4: mid trailing
      0.000, -0.0004,-0.0058, // 5: root trailing
    ], 3));
    innerWingGeo.setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]);
    innerWingGeo.computeVertexNormals();

    // Outer swept pointed primary wing (wrist x=0 -> primary tip x=0.023)
    const outerWingGeo = new BufferGeometry();
    outerWingGeo.setAttribute('position', new Float32BufferAttribute([
      0.000,  0.0012,  0.0046, // 0: wrist leading
      0.011,  0.0008,  0.0018, // 1: mid leading sweep
      0.023, -0.0008, -0.0058, // 2: graceful swept wingtip!
      0.014, -0.0004, -0.0076, // 3: trailing feather notch
      0.000,  0.0002, -0.0044, // 4: wrist trailing
    ], 3));
    outerWingGeo.setIndex([0, 1, 4, 1, 3, 4, 1, 2, 3]);
    outerWingGeo.computeVertexNormals();

    // Delicate dark primary wingtip accent (ensures crisp readability even over creamy snowy roofs!)
    const wingTipGeo = new BufferGeometry();
    wingTipGeo.setAttribute('position', new Float32BufferAttribute([
      0.014,  0.0004, -0.0002,
      0.0235,-0.0008, -0.0059,
      0.0155,-0.0004, -0.0072,
    ], 3));
    wingTipGeo.setIndex([0, 1, 2]);
    wingTipGeo.computeVertexNormals();

    // Fanned swallow/gull tail
    const tailGeo = new BufferGeometry();
    tailGeo.setAttribute('position', new Float32BufferAttribute([
      0.000, 0.000,  0.000,
     -0.0062, 0.0006, -0.0115,
      0.000,  0.0004, -0.0092,
      0.0062, 0.0006, -0.0115,
    ], 3));
    tailGeo.setIndex([0, 1, 2, 0, 2, 3]);
    tailGeo.computeVertexNormals();

    // 5 full-map roaming soaring white birds (sweeping Lissajous / figure-8 paths calibrated for viewHalf = 0.62!)
    // At t = 0, birds 0,1,2 soar cleanly inside the closed moon window over the upper-left dark canal basin!
    const birdConfigs = [
      { cx:  0.00, cz: -0.02, ax: 0.48, az: 0.46, ax2: 0.08, az2: 0.07, wx: 0.135, wz: 0.095, px: -0.18, pz: 2.70, alt: 0.185, scale: 1.14, flapHz: 4.9, glideHz: 0.46, gPhase: 0.3 },
      { cx: -0.02, cz:  0.00, ax: 0.50, az: 0.44, ax2: 0.07, az2: 0.08, wx: 0.115, wz: 0.145, px: -0.04, pz: 2.46, alt: 0.205, scale: 1.02, flapHz: 5.3, glideHz: 0.39, gPhase: 2.0 },
      { cx:  0.01, cz: -0.02, ax: 0.50, az: 0.46, ax2: 0.07, az2: 0.07, wx: 0.150, wz: 0.108, px: -0.32, pz: 2.24, alt: 0.172, scale: 0.96, flapHz: 5.6, glideHz: 0.52, gPhase: 3.9 },
      { cx:  0.03, cz:  0.03, ax: 0.52, az: 0.48, ax2: 0.09, az2: 0.07, wx: 0.125, wz: 0.165, px:  0.48, pz: 0.65, alt: 0.222, scale: 1.06, flapHz: 4.7, glideHz: 0.42, gPhase: 1.4 },
      { cx: -0.02, cz:  0.00, ax: 0.54, az: 0.48, ax2: 0.08, az2: 0.08, wx: 0.102, wz: 0.132, px:  2.35, pz: 1.12, alt: 0.195, scale: 0.98, flapHz: 5.1, glideHz: 0.49, gPhase: 3.3 },
    ];

    for (const cfg of birdConfigs) {
      const bird = new Group();
      const bodyPivot = new Group();
      bird.add(bodyPivot);

      // Sleek tapered aerodynamic gull torso
      const torso = new Mesh(new SphereGeometry(0.0034, 8, 6), gullMat);
      torso.scale.set(0.88, 0.72, 2.75);
      // Graceful arched forward neck & small head
      const neck = new Mesh(new CylinderGeometry(0.0014, 0.0022, 0.0095, 6), gullMat);
      neck.rotation.x = Math.PI * 0.42;
      neck.position.set(0, 0.0014, 0.0112);
      const head = new Mesh(new SphereGeometry(0.0021, 7, 5), gullMat);
      head.scale.set(0.85, 0.82, 1.15);
      head.position.set(0, 0.0028, 0.0156);
      const beak = new Mesh(new ConeGeometry(0.0009, 0.0046, 5), beakMat);
      beak.rotation.x = Math.PI * 0.52;
      beak.position.set(0, 0.0024, 0.0188);

      const tail = new Mesh(tailGeo, gullMat);
      tail.position.set(0, 0.0002, -0.0078);

      // Right 2-segment wing (shoulder -> wrist -> outer primary)
      const innerR = new Group();
      innerR.position.set(0.0020, 0.0010, 0.0015);
      innerR.add(new Mesh(innerWingGeo, gullMat));
      const outerR = new Group();
      outerR.position.set(0.0168, 0.0008, 0.0);
      outerR.add(new Mesh(outerWingGeo, gullMat), new Mesh(wingTipGeo, tipMat));
      innerR.add(outerR);

      // Left 2-segment wing (mirrored)
      const innerL = new Group();
      innerL.position.set(-0.0020, 0.0010, 0.0015);
      const innerLMesh = new Mesh(innerWingGeo, gullMat);
      innerLMesh.scale.x = -1;
      innerL.add(innerLMesh);
      const outerL = new Group();
      outerL.position.set(-0.0168, 0.0008, 0.0);
      const outerLMesh = new Mesh(outerWingGeo, gullMat);
      outerLMesh.scale.x = -1;
      const tipLMesh = new Mesh(wingTipGeo, tipMat);
      tipLMesh.scale.x = -1;
      outerL.add(outerLMesh, tipLMesh);
      innerL.add(outerL);

      bodyPivot.add(torso, neck, head, beak, tail, innerL, innerR);
      bird.scale.setScalar(cfg.scale);
      this.scene.add(bird);

      const state = {
        group: bird,
        bodyPivot,
        innerL,
        innerR,
        outerL,
        outerR,
        tail,
        boost: 0,
        flightTime: 0,
        flapPhase: cfg.gPhase * 2.3,
        prevYaw: null,
        smoothBank: 0,
        ...cfg,
      };
      bird.traverse((o) => { if (o.isMesh) o.userData.kyotoBird = state; });
      this.egrets.push(state);
    }
  }

  /**
   * Rich Multi-Scale Heavy Kyoto Winter Snowfall (generous fluffy gofun flakes + fine depth powder!)
   */
  _buildWoodblockSnow() {
    const count = 1580;
    const rnd = mulberry32(192001);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);

    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 680;
    const flakeScale = isNarrow ? 0.72 : 1.0;

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (rnd() - 0.5) * 1.75;
      positions[i * 3 + 1] = 0.02 + rnd() * 0.52;
      positions[i * 3 + 2] = (rnd() - 0.5) * 1.75;
      // Generous multi-scale snowflakes: crisp mid/fine snow specks + bold fluffy foreground flakes (up to ~10.2px)
      const isHeroFlake = rnd() > 0.75;
      const basePx = isHeroFlake
        ? (5.8 + Math.pow(rnd(), 1.30) * 4.5)
        : (2.4 + Math.pow(rnd(), 1.50) * 3.8);
      seeds[i * 3 + 0] = basePx * flakeScale;
      seeds[i * 3 + 1] = (isHeroFlake ? 0.050 : 0.034) + rnd() * 0.036;
      seeds[i * 3 + 2] = rnd() * Math.PI * 2;
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seeds, 3));

    this.snowMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uWind: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */`
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uWind;
        uniform float uPixelRatio;
        varying float vSeed;
        varying float vAlpha;
        varying float vSize;
        void main() {
          vec3 p = position;
          float fall = mod(p.y - uTime * aSeed.y, 0.52) + 0.015;
          p.y = fall;
          float sway = sin(uTime * (0.95 + fract(aSeed.z) * 0.65) + aSeed.z) * 0.022;
          p.x = mod(p.x + uTime * 0.020 + uWind * (0.54 - fall) * 0.55 + sway + 0.875, 1.75) - 0.875;
          p.z = mod(p.z + cos(uTime * 0.78 + aSeed.z * 1.3) * 0.015 + 0.875, 1.75) - 0.875;
          vSeed = aSeed.z;
          vSize = aSeed.x;
          vAlpha = smoothstep(0.015, 0.055, fall) * smoothstep(0.53, 0.40, fall);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSeed.x * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */`
        varying float vSeed;
        varying float vAlpha;
        varying float vSize;
        ${glslNoise}
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float ang = atan(c.y, c.x);
          float wobble = 1.0 + 0.15 * sin(ang * 3.0 + vSeed) + 0.09 * cos(ang * 5.0 - vSeed * 2.0);
          float d = length(c) * 2.0 * wobble;
          // Soft fluffy edge on bigger flakes, crisp painterly gofun dot on fine flakes
          float feather = mix(0.52, 0.34, clamp((vSize - 3.0) / 6.0, 0.0, 1.0));
          float mask = 1.0 - smoothstep(feather, 0.98, d);
          if (mask <= 0.02) discard;
          vec3 gofun = pigmentToLinear(vec3(0.968, 0.946, 0.892));
          float coreBoost = 1.0 - smoothstep(0.0, 0.55, d);
          gl_FragColor = vec4(gofun, mask * vAlpha * (0.86 + 0.12 * coreBoost));
          #include <colorspace_fragment>
        }
      `,
    });

    this.snowPoints = new Points(geo, this.snowMat);
    this.snowPoints.renderOrder = 25;
    this.scene.add(this.snowPoints);

    // Interactive snow-burst pool (used when shaking trees, tapping roof eaves, or tapping walker!)
    const burstCount = 84;
    this.burstPos = new Float32Array(burstCount * 3);
    this.burstAlpha = new Float32Array(burstCount);
    this.burstVel = Array.from({ length: burstCount }, () => new Vector3());
    this.burstLife = new Float32Array(burstCount);
    for (let i = 0; i < burstCount; i++) this.burstPos[i * 3 + 1] = -9;

    const burstGeo = new BufferGeometry();
    burstGeo.setAttribute('position', new BufferAttribute(this.burstPos, 3));
    burstGeo.setAttribute('aAlpha', new BufferAttribute(this.burstAlpha, 1));
    this.burstGeo = burstGeo;

    this.burstMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: /* glsl */`
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 4.2 * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */`
        varying float vAlpha;
        ${glslNoise}
        void main() {
          if (vAlpha <= 0.01) discard;
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float m = 1.0 - smoothstep(0.52, 0.96, d);
          if (m <= 0.02) discard;
          gl_FragColor = vec4(pigmentToLinear(vec3(0.96, 0.93, 0.86)), m * vAlpha);
          #include <colorspace_fragment>
        }
      `,
    });
    const burstPts = new Points(burstGeo, this.burstMat);
    burstPts.renderOrder = 26;
    this.scene.add(burstPts);
    this.burstCursor = 0;
  }

  _buildChimneySmoke() {
    const smokeMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          float d = length((vUv - 0.5) * 2.0);
          float a = (1.0 - smoothstep(0.18, 1.0, d)) * 0.12;
          gl_FragColor = vec4(0.68, 0.74, 0.76, a);
          #include <colorspace_fragment>
        }
      `,
    });
    const origins = [
      { side: -1, y: -0.04, setback: 0.056, h: 0.148 },
      { side:  1, y: -0.44, setback: 0.078, h: 0.142 },
      { side: -1, y:  0.84, setback: 0.058, h: 0.145 },
    ];
    for (const o of origins) {
      for (let k = 0; k < 4; k++) {
        const puff = new Mesh(new PlaneGeometry(0.024, 0.024), smokeMat);
        puff.rotation.x = -Math.PI / 3;
        this.scene.add(puff);
        this.smokePuffs.push({ mesh: puff, origin: o, phase: k / 4 });
      }
    }
  }

  _spawnSnowBurst(worldPos, count = 20, yOffset = 0.055) {
    for (let i = 0; i < count; i++) {
      const idx = this.burstCursor;
      this.burstCursor = (this.burstCursor + 1) % this.burstLife.length;
      this.burstPos[idx * 3 + 0] = worldPos.x + (Math.random() - 0.5) * 0.056;
      this.burstPos[idx * 3 + 1] = worldPos.y + yOffset + Math.random() * 0.045;
      this.burstPos[idx * 3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.056;
      this.burstVel[idx].set((Math.random() - 0.5) * 0.032, -(0.042 + Math.random() * 0.034), (Math.random() - 0.5) * 0.032);
      this.burstLife[idx] = 1.0;
    }
  }

  _stampSnowTrail(x, wy, radius = 0.009, strength = 0.58) {
    const slot = this.trails[this.trailCursor];
    slot.set(x, wrap(wy + PERIOD * 0.5, PERIOD) - PERIOD * 0.5, strength, radius);
    this.trailCursor = (this.trailCursor + 1) % MAX_SNOW_TRAILS;
  }

  _spawnWaterRipple(x, wy, strength = 1.0) {
    const slot = this.waterRipples[this.rippleCursor];
    slot.set(x, wrap(wy + PERIOD * 0.5, PERIOD) - PERIOD * 0.5, this.elapsed, strength);
    this.rippleCursor = (this.rippleCursor + 1) % MAX_WATER_RIPPLES;
  }

  _dispatchBridgeWalker(bridgeIdx) {
    const slot = this.bridgeWalkers.find((w) => !w.active) ?? this.bridgeWalkers[0];
    slot.active = true;
    slot.bridgeIdx = bridgeIdx;
    slot.dir = Math.random() > 0.5 ? 1 : -1;
    slot.t = slot.dir > 0 ? 0.02 : 0.98;
    slot.group.visible = true;
    this.audio?.playSoftBell(659.25);
  }

  _reportLightRatio() {
    if (!this.onLightRatioChange || !this.windows.length) return;
    let litSum = 0;
    for (const w of this.windows) litSum += w.value;
    this.onLightRatioChange(litSum / this.windows.length);
  }

  _syncPeriodic(dt) {
    const tileShift = wrap(this.scroll, PERIOD);
    this.bankTileA.position.z = tileShift;
    this.bankTileB.position.z = tileShift - PERIOD;

    for (const item of this.periodicItems) {
      item.obj.position.set(item.baseX, item.baseY, groundZ(item.y, this.scroll));
    }

    this._syncPowerWires();

    for (const w of this.walkers) {
      if (w.pauseTimer > 0) {
        w.pauseTimer = Math.max(0, w.pauseTimer - dt);
        w.umbrellaPivot.rotation.z = -0.14 + Math.sin(w.pauseTimer * 18.0) * 0.24;
      } else {
        w.y = wrap(w.y + w.speed * dt + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
        w.umbrellaPivot.rotation.z = -0.14 + Math.sin(this.elapsed * 2.4) * 0.03;
      }
      const wx = bankX(w.y, w.side, w.laneOffset);
      const wz = groundZ(w.y, this.scroll);
      // Root group & contact shadow stay 100% locked to snow bank plane (y = 0.021); only body & geta stride bob subtly!
      w.group.position.set(wx, 0.021, wz);
      const stride = this.elapsed * 4.8;
      w.bodyPivot.position.y = Math.abs(Math.sin(stride)) * 0.0011;
      w.footL.position.z = Math.sin(stride) * 0.0026;
      w.footR.position.z = -Math.sin(stride) * 0.0026;
      const slope = canalSlope(w.y);
      w.group.rotation.y = (w.speed < 0 ? 0 : Math.PI) - Math.atan(slope);
      if (w.pauseTimer <= 0) {
        w.stepAccum += Math.abs(w.speed) * dt;
        if (w.stepAccum > 0.019) {
          w.stepAccum = 0;
          this._stampSnowTrail(wx, w.y, 0.0072, 0.46);
        }
      }
    }

    // Active interactive bridge-crossing walkers
    for (const bw of this.bridgeWalkers) {
      if (!bw.active) continue;
      bw.t += bw.dir * bw.speed * dt;
      if (bw.t > 1.02 || bw.t < -0.02) {
        bw.active = false;
        bw.group.visible = false;
        continue;
      }
      const br = this.bridgeItems[bw.bridgeIdx];
      if (!br) continue;
      const localX = (bw.t - 0.5) * br.span;
      const archY = 0.0175 + Math.sin(Math.max(0, Math.min(1, bw.t)) * Math.PI) * br.archHeight;
      const cosR = Math.cos(br.rotY);
      const sinR = Math.sin(br.rotY);
      bw.group.position.set(
        br.obj.position.x + localX * cosR,
        br.obj.position.y + archY,
        br.obj.position.z - localX * sinR
      );
      const bStride = this.elapsed * 5.2;
      bw.bodyPivot.position.y = Math.abs(Math.sin(bStride)) * 0.0011;
      bw.footL.position.z = Math.sin(bStride) * 0.0024;
      bw.footR.position.z = -Math.sin(bStride) * 0.0024;
      bw.group.rotation.y = br.rotY + (bw.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    }

    if (this.cat) {
      const c = this.cat;
      // Serene 14s Kyoto kuroneko autonomous life cycle: curious look -> graceful trot -> playful snow hop -> sit & groom!
      const cycle = this.elapsed % 14.0;
      const isStretch = c.stretchTimer > 0;
      let targetY = c.homeY;
      let targetLane = c.homeLane;
      let walkAmt = 0;
      let hopY = 0;
      let sitAmt = 0;
      let headYaw = 0;
      let headPitch = 0;
      let headTilt = 0;

      if (isStretch) {
        c.stretchTimer = Math.max(0, c.stretchTimer - dt);
        const s = Math.sin(c.stretchTimer * Math.PI);
        c.chest.position.y = 0.0074 - s * 0.0026;
        c.haunch.position.y = 0.0070 + s * 0.0024;
        c.midBody.rotation.x = s * 0.32;
        c.tailPivot.rotation.set(-s * 0.35, Math.sin(this.elapsed * 4.0) * 0.12, 0);
        headPitch = -s * 0.25;
      } else {
        c.chest.position.y = 0.0074;
        c.haunch.position.y = 0.0070;
        c.midBody.rotation.x = 0;

        if (cycle < 4.5) {
          // Curious pause & playful head-tilt watching falling snow & canal ripples
          const p = cycle / 4.5;
          sitAmt = Math.sin(Math.min(1, p * 3.0) * Math.PI * 0.5) * (1.0 - Math.max(0, (p - 0.78) / 0.22));
          headYaw = Math.sin(this.elapsed * 1.45) * 0.42;
          headPitch = 0.22 + Math.sin(this.elapsed * 2.1) * 0.14;
          headTilt = Math.sin(this.elapsed * 1.7) * 0.22;
        } else if (cycle < 9.2) {
          // Light-footed feline trot along a figure-8 arc inside the safe promenade snow pocket
          const p = (cycle - 4.5) / 4.7;
          const phase = p * Math.PI * 2.0;
          targetY = c.homeY + Math.sin(phase) * 0.026;
          targetLane = c.homeLane + (1.0 - Math.cos(phase)) * 0.0075;
          walkAmt = Math.sin(Math.min(p * 6.0, 1.0) * Math.PI * 0.5) * Math.sin(Math.min((1.0 - p) * 6.0, 1.0) * Math.PI * 0.5);
          headYaw = Math.sin(this.elapsed * 2.4) * 0.14;
          headPitch = 0.06;
        } else if (cycle < 10.6) {
          // Playful quick snow-pounce hop at a drifting snowflake!
          const p = (cycle - 9.2) / 1.4;
          hopY = Math.sin(p * Math.PI) * 0.0075;
          headPitch = 0.34 * Math.sin(p * Math.PI);
          headTilt = 0.18 * Math.sin(p * Math.PI * 2.0);
        } else {
          // Relaxed watch over the water with sweeping S-tail
          headYaw = -0.35 + Math.sin(this.elapsed * 1.1) * 0.28;
          headPitch = 0.10 + Math.sin(this.elapsed * 1.6) * 0.10;
          headTilt = Math.cos(this.elapsed * 1.3) * 0.14;
        }

        // Smooth position & facing follow (instant on freeze=1 dt=0!)
        const blend = dt > 0 ? Math.min(1, dt * 4.5) : 1;
        const prevX = bankX(c.y, c.side, c.laneOffset);
        const prevY = c.y;
        c.y += (targetY - c.y) * blend;
        c.laneOffset += (targetLane - c.laneOffset) * blend;
        const newX = bankX(c.y, c.side, c.laneOffset);
        const dxMove = newX - prevX;
        const dyMove = c.y - prevY;
        if (Math.hypot(dxMove, dyMove) > 1e-5) {
          const desiredYaw = Math.atan2(-dxMove, -dyMove);
          let diff = desiredYaw - c.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.yaw += diff * Math.min(1, dt * 6.5);
          c.stepAccum += Math.hypot(dxMove, dyMove);
          if (c.stepAccum > 0.015) {
            c.stepAccum = 0;
            this._stampSnowTrail(newX, c.y, 0.0042, 0.36);
          }
        }
      }

      const cx = bankX(c.y, c.side, c.laneOffset);
      const cz = groundZ(c.y, this.scroll);
      c.group.position.set(cx, 0.021, cz);
      c.group.rotation.y = c.yaw;

      // Grounded body height, feline gait, sitting posture & airborne shadow scaling
      const gait = this.elapsed * 8.6;
      const bounce = walkAmt * Math.abs(Math.sin(gait)) * 0.0010;
      c.bodyPivot.position.y = hopY + bounce - sitAmt * 0.0014;
      c.bodyPivot.rotation.x = sitAmt * 0.22 - (hopY > 0.001 ? 0.16 : 0);
      c.ao.scale.setScalar(1.0 - hopY * 28.0);

      // Diagonal feline leg swing (FL+BR paired, FR+BL paired)
      const swing = walkAmt * 0.46;
      c.legs[0].rotation.x = Math.sin(gait) * swing - (hopY > 0.001 ? 0.45 : 0);
      c.legs[3].rotation.x = Math.sin(gait) * swing + (hopY > 0.001 ? 0.45 : sitAmt * 0.35);
      c.legs[1].rotation.x = -Math.sin(gait) * swing - (hopY > 0.001 ? 0.45 : 0);
      c.legs[2].rotation.x = -Math.sin(gait) * swing + (hopY > 0.001 ? 0.45 : sitAmt * 0.35);

      // Expressive head tilt, ear twitch, & sinuous S-tail sweep!
      c.headPivot.rotation.set(headPitch, headYaw, headTilt);
      const earTwitch = Math.pow(Math.max(0, Math.sin(this.elapsed * 1.9)), 12) * 0.24;
      c.earL.rotation.z = 0.24 + earTwitch;
      c.earR.rotation.z = -0.24 - earTwitch * 0.5;
      if (!isStretch) {
        c.tailPivot.rotation.set(
          -0.08 + sitAmt * 0.26 + Math.sin(this.elapsed * 2.4) * 0.12,
          Math.sin(this.elapsed * 2.9) * 0.34,
          Math.cos(this.elapsed * 2.2) * 0.22
        );
      }
    }

    if (this.riverboat) {
      const b = this.riverboat;
      const scull = this.elapsed * 2.35;
      // Subtle rhythmic forward surge matching the boatman's sculling stroke!
      const surge = 1.0 + 0.18 * Math.sin(scull);
      b.y = wrap(b.y + b.speed * b.dir * surge * dt + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
      const bx = canalCenterX(b.y) + Math.sin(this.elapsed * 0.45) * 0.012;
      const bz = groundZ(b.y, this.scroll);
      b.group.position.set(bx, 0.0022 + Math.sin(this.elapsed * 1.85) * 0.0009, bz);
      // Graceful water roll, pitch, & canal tangent heading
      const heading = -Math.atan(canalSlope(b.y)) + (b.dir > 0 ? Math.PI : 0);
      b.group.rotation.y = heading + Math.sin(scull) * 0.025;
      b.body.rotation.z = Math.sin(scull) * 0.042 + Math.sin(this.elapsed * 1.3) * 0.018;
      b.body.rotation.x = Math.cos(scull) * 0.022;
      // Sendō boatman leans gently with each rhythmic scull & oar traces a soft figure-8 in the water!
      b.sendoPivot.rotation.z = Math.sin(scull) * 0.14;
      b.sendoPivot.rotation.x = Math.cos(scull) * 0.08;
      b.oarPivot.rotation.y = Math.sin(scull) * 0.34;
      b.oarPivot.rotation.z = Math.cos(scull) * 0.16;
      // Bow chōchin lantern sways warmly with boat motion
      b.lanternPivot.rotation.z = -b.body.rotation.z * 1.8 + Math.sin(this.elapsed * 2.6) * 0.09;
      b.lanternPivot.rotation.x = Math.cos(this.elapsed * 2.1) * 0.06;

      // Soft trailing stern wake ripples on the dark teal canal water
      b.wakeAccum += Math.abs(b.speed) * dt;
      if (b.wakeAccum > 0.026) {
        b.wakeAccum = 0;
        this._spawnWaterRipple(bx, b.y - b.dir * 0.042, 0.42);
      }
    }

    // Articulated full-map white gulls / birds (flap-flap-glide cycle, wrist phase lag, natural turn banking!)
    const evalBirdPos = (e, t) => {
      const x = e.cx + Math.sin(t * e.wx + e.px) * e.ax + Math.cos(t * e.wx * 1.7 + e.pz) * e.ax2;
      const z = e.cz + Math.cos(t * e.wz + e.pz) * e.az + Math.sin(t * e.wz * 1.45 + e.px) * e.az2;
      const y = e.alt + Math.sin(t * (e.wx + e.wz) * 0.85 + e.gPhase) * 0.024;
      return { x, y, z };
    };
    for (const e of this.egrets) {
      e.boost *= Math.exp(-dt * 1.25);
      const speedMul = 1.0 + e.boost * 0.85;
      e.flightTime += dt * speedMul;

      const tNow = e.flightTime;
      const eps = 0.06;
      const p0 = evalBirdPos(e, tNow);
      const p1 = evalBirdPos(e, tNow + eps);
      const pPrev = evalBirdPos(e, tNow - eps);

      const vx = (p1.x - pPrev.x) / (2 * eps);
      const vy = (p1.y - pPrev.y) / (2 * eps);
      const vz = (p1.z - pPrev.z) / (2 * eps);
      const yaw = Math.atan2(vx, vz);

      // Compute instantaneous turn curvature for natural soaring bank roll!
      const yawNext = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      const yawPrev = Math.atan2(p0.x - pPrev.x, p0.z - pPrev.z);
      let dYaw = yawNext - yawPrev;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const turnRate = dYaw / eps;
      const targetBank = Math.max(-0.52, Math.min(0.52, -turnRate * 0.72 + this.windX * 0.30));
      e.smoothBank += (targetBank - e.smoothBank) * (dt > 0 ? Math.min(1, dt * 4.5) : 1);

      // Natural flap-flap-glide rhythm (2-4 wingbeats alternating with graceful outstretched gull glides!)
      const glideWave = Math.sin(tNow * e.glideHz + e.gPhase);
      const flapWeight = Math.min(1.0, Math.max(0.0, (glideWave + 0.18) * 1.45) + e.boost * 0.95);
      e.flapPhase += dt * (e.flapHz + e.boost * 4.8) * (0.28 + 0.72 * flapWeight);

      const beatInner = Math.sin(e.flapPhase);
      const beatOuter = Math.sin(e.flapPhase - 0.78); // Fluid feather whip phase-lag at wrist!
      const liftBob = -Math.sin(e.flapPhase - 0.35) * 0.0038 * flapWeight + e.boost * 0.022;

      // Blend active wingbeat with classic graceful soaring gull M-arch dihedral glide!
      const innerAng = (0.18 * (1 - flapWeight)) + (beatInner * (0.54 + e.boost * 0.16) + 0.05) * flapWeight;
      const outerAng = (-0.28 * (1 - flapWeight)) + (beatOuter * (0.48 + e.boost * 0.14) - 0.08) * flapWeight;
      const sweepY = -0.10 * (1 - flapWeight) + Math.cos(e.flapPhase) * 0.14 * flapWeight;

      e.group.position.set(p0.x, p0.y + liftBob, p0.z);
      e.group.rotation.y = yaw;

      const climbPitch = Math.max(-0.24, Math.min(0.24, -vy * 2.8 - e.boost * 0.18));
      e.bodyPivot.rotation.set(climbPitch, 0, e.smoothBank);

      e.innerR.rotation.set(0, sweepY, innerAng);
      e.innerL.rotation.set(0, -sweepY, -innerAng);
      e.outerR.rotation.set(0, -0.06, outerAng);
      e.outerL.rotation.set(0, 0.06, -outerAng);
      e.tail.rotation.x = -climbPitch * 0.65 + (1 - flapWeight) * 0.08;
    }

    for (const s of this.smokePuffs) {
      const t = (this.elapsed * 0.14 + s.phase) % 1;
      const ox = bankX(s.origin.y, s.origin.side, s.origin.setback);
      const oz = groundZ(s.origin.y, this.scroll);
      s.mesh.position.set(
        ox + t * (0.024 + this.windX * 0.06) + Math.sin(t * 5.0) * 0.005,
        s.origin.h + t * 0.068,
        oz - t * 0.012
      );
      s.mesh.scale.setScalar(0.55 + t * 1.45);
    }
  }

  _syncPowerWires() {
    while (this._wireGroup.children.length) {
      const ch = this._wireGroup.children.pop();
      ch.geometry.dispose();
    }
    for (const pair of this.wirePairs) {
      if (!pair.b) continue;
      const zA = pair.a.obj.position.z;
      const zB = pair.b.obj.position.z;
      if (Math.abs(zA - zB) > 0.90) continue;
      const pA1 = pair.a.wireAnchors[0].clone().applyAxisAngle(new Vector3(0, 1, 0), pair.a.obj.rotation.y).add(pair.a.obj.position);
      const pA2 = pair.a.wireAnchors[1].clone().applyAxisAngle(new Vector3(0, 1, 0), pair.a.obj.rotation.y).add(pair.a.obj.position);
      const pB1 = pair.b.wireAnchors[0].clone().applyAxisAngle(new Vector3(0, 1, 0), pair.b.obj.rotation.y).add(pair.b.obj.position);
      const pB2 = pair.b.wireAnchors[1].clone().applyAxisAngle(new Vector3(0, 1, 0), pair.b.obj.rotation.y).add(pair.b.obj.position);
      this._wireGroup.add(buildCatenaryWire(pA1, pB1, pair.sag, this.archMats));
      this._wireGroup.add(buildCatenaryWire(pA2, pB2, pair.sag * 1.12, this.archMats));
    }
  }

  update(dt) {
    super.update(dt);
    const step = Math.min(dt, 0.05);
    this.windX *= Math.exp(-step * 1.4);
    if (this.scrollEnabled) {
      this.scroll = wrap(this.scroll + SCROLL_SPEED * step, PERIOD);
    }

    this._syncPeriodic(step);

    // Smoothly animate windows + per-house spatial warm timber light bounce!
    let anyWindowMoving = false;
    const dirtyHouses = new Set();
    for (const w of this.windows) {
      const target = w.lit ? 1.0 : 0.0;
      const diff = target - w.value;
      if (Math.abs(diff) > 0.002) {
        w.value += diff * (1 - Math.exp(-step * 5.2));
        anyWindowMoving = true;
        dirtyHouses.add(w.houseWindows);
      } else {
        w.value = target;
      }
      w.material.uniforms.uLit.value = w.value;
      w.material.uniforms.uTime.value = this.elapsed;
    }
    if (dirtyHouses.size) {
      for (const hWins of dirtyHouses) {
        const ratio = hWins.reduce((s, item) => s + item.value, 0) / Math.max(hWins.length, 1);
        for (const mat of hWins[0].houseMats) mat.uniforms.uWarmBounce.value = ratio;
      }
    }
    if (anyWindowMoving) this._reportLightRatio();

    // Street lantern warm flare decay (pulse both shoji paper and soft warm amber halo!)
    for (const ls of this.lanternStates) {
      if (ls.flare > 0.001) {
        ls.flare = Math.max(0, ls.flare - step * 0.85);
        ls.glowMat.uniforms.uEmissiveIntensity.value = 0.42 + ls.flare * 0.45;
        if (ls.haloMat) ls.haloMat.opacity = 0.72 + ls.flare * 0.28;
      }
    }

    for (const t of this.trees) {
      if (t.shakeEnergy > 0.002) {
        t.shakeEnergy *= Math.exp(-step * 3.8);
        t.crown.rotation.z = Math.sin(this.elapsed * 24.0) * 0.060 * t.shakeEnergy;
        t.crown.rotation.x = Math.cos(this.elapsed * 19.0) * 0.042 * t.shakeEnergy;
      } else {
        t.crown.rotation.z = Math.sin(this.elapsed * 0.85 + t.group.position.x * 10) * 0.007 + this.windX * 0.08;
        t.crown.rotation.x = 0;
      }
    }

    let burstDirty = false;
    for (let i = 0; i < this.burstLife.length; i++) {
      if (this.burstLife[i] <= 0) continue;
      burstDirty = true;
      this.burstLife[i] = Math.max(0, this.burstLife[i] - step * 0.58);
      this.burstPos[i * 3 + 0] += (this.burstVel[i].x + this.windX * 0.04) * step;
      this.burstPos[i * 3 + 1] += this.burstVel[i].y * step;
      this.burstPos[i * 3 + 2] += this.burstVel[i].z * step;
      this.burstAlpha[i] = this.burstLife[i];
    }
    if (burstDirty) {
      this.burstGeo.attributes.position.needsUpdate = true;
      this.burstGeo.attributes.aAlpha.needsUpdate = true;
    }

    for (const tr of this.trails) {
      if (tr.z > 0.001) tr.z = Math.max(0, tr.z - step * 0.028);
    }

    this.scene.updateMatrixWorld();
    const candidates = [];
    for (const l of this.lanternAnchors) {
      const wp = new Vector3();
      l.anchor.getWorldPosition(wp);
      if (Math.abs(wp.z) < 0.88) {
        const boost = l.state ? (1.0 + l.state.flare * 0.75) : 1.0;
        candidates.push({ x: wp.x, z: wp.z, intensity: l.intensity * boost, radius: l.radius, dist: Math.abs(wp.z) });
      }
    }
    for (const w of this.windows) {
      if (!w.reflectToCanal || w.value < 0.05) continue;
      w.mesh.getWorldPosition(w.worldPos);
      if (Math.abs(w.worldPos.z) < 0.88) {
        candidates.push({
          x: w.worldPos.x,
          z: w.worldPos.z,
          intensity: w.value * 0.96,
          radius: 0.12,
          dist: Math.abs(w.worldPos.z),
        });
      }
    }
    // Include active floating canal water-lanterns (灯籠流し) in shimmering canal reflections!
    if (this.waterLanterns) {
      for (const wl of this.waterLanterns) {
        if (!wl.active || !wl.group.visible) continue;
        candidates.push({
          x: wl.group.position.x,
          z: wl.group.position.z,
          intensity: 0.92 * wl.fade,
          radius: 0.085,
          dist: Math.abs(wl.group.position.z) * 0.5,
        });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < MAX_WATER_LIGHTS; i++) {
      const c = candidates[i];
      if (c) this.waterLights[i].set(c.x, c.z, c.intensity, c.radius);
      else this.waterLights[i].set(9, 9, 0, 0.1);
    }

    // Drift & bob launched floating paper water-lanterns smoothly along the curved snowy Kyoto canal
    if (this.waterLanterns) {
      for (const wl of this.waterLanterns) {
        if (!wl.active) continue;
        wl.age += step;
        if (wl.age > 28) {
          wl.active = false;
          wl.group.visible = false;
          continue;
        }
        wl.wy += wl.speed * step;
        const cx = canalCenterX(wl.wy);
        const hw = Math.max(0.03, canalHalfW(wl.wy) - 0.028);
        wl.offsetX = Math.max(-hw, Math.min(hw, wl.offsetX + Math.sin(this.elapsed * 0.7 + wl.phase) * 0.004 * step));
        const wx = cx + wl.offsetX;
        const wz = groundZ(wl.wy, this.scroll);
        wl.fade = Math.min(1, wl.age * 2.4) * Math.min(1, (28 - wl.age) * 0.45);
        wl.group.position.set(wx, 0.0042 + Math.sin(this.elapsed * 2.3 + wl.phase) * 0.0012, wz);
        wl.group.rotation.y = wl.phase + Math.sin(this.elapsed * 0.85 + wl.phase) * 0.18;
        wl.group.scale.setScalar(0.84 + 0.16 * wl.fade);
        wl.group.visible = Math.abs(wz) < 0.78;
      }
    }
    if (this.waterLanternPaperMat) {
      this.waterLanternPaperMat.uniforms.uTime.value = this.elapsed;
    }

    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uScroll.value = this.scroll;
    this.bankGroundMat.uniforms.uTime.value = this.elapsed;
    this.bankGroundMat.uniforms.uScroll.value = this.scroll;
    this.snowMat.uniforms.uTime.value = this.elapsed;
    // Autonomous calm winter breeze — falling snow NEVER shifts with mouse movement or drag!
    this.snowMat.uniforms.uWind.value = 0.028 * Math.sin(this.elapsed * 0.22);
  }

  onTap(ground, raycaster) {
    const hits = raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      const obj = hit.object;

      // 1. Tap flying white crane -> dips wings & glides with soft bell
      if (obj.userData.kyotoBird) {
        obj.userData.kyotoBird.boost = 1.0;
        this.audio?.playSoftBell(880);
        return;
      }

      // 2. Tap shoji / koshi window -> toggle warm hearth light + house bounce + river gold reflection
      if (obj.userData.kyotoWindow) {
        const win = obj.userData.kyotoWindow;
        win.lit = !win.lit;
        this.audio?.playWindowLight(win.lit);
        this._reportLightRatio();
        return;
      }

      // 3. Tap street or bridge lantern -> warm flame flare & shimmer
      if (obj.userData.kyotoLantern) {
        obj.userData.kyotoLantern.flare = 1.0;
        this.audio?.playWindowLight(true);
        return;
      }

      // 4. Tap wagasa walker -> pauses gently & tilts ribbed umbrella to shake off snow specks!
      if (obj.userData.kyotoWalker) {
        const w = obj.userData.kyotoWalker;
        if ('pauseTimer' in w) w.pauseTimer = 1.1;
        this._spawnSnowBurst(hit.point, 14, 0.012);
        this.audio?.playSnowShake();
        return;
      }

      // 5. Tap alley cat -> stretches back & swishes tail
      if (obj.userData.kyotoCat) {
        this.cat.stretchTimer = 1.0;
        this.cat.yawOffset += Math.PI * 0.45;
        this.audio?.playSoftBell(740);
        return;
      }

      // 6. Tap riverboat -> reverses direction gently + spawns water ripple
      if (obj.userData.kyotoBoat) {
        this.riverboat.dir *= -1;
        this._spawnWaterRipple(hit.point.x, hit.point.z - this.scroll, 1.0);
        this.audio?.playWaterRipple(0.92);
        return;
      }

      // 7. Tap pine or bare winter tree -> rustle boughs + snow shower
      if (obj.userData.kyotoTree) {
        const tree = obj.userData.kyotoTree;
        tree.shakeEnergy = 1.0;
        const wp = new Vector3();
        tree.group.getWorldPosition(wp);
        this._spawnSnowBurst(wp, 22, 0.062);
        this.audio?.playSnowShake();
        return;
      }

      // 8. Tap stone arch bridge -> send an oil-paper umbrella walker smoothly across!
      if (obj.userData.kyotoBridge !== undefined) {
        this._dispatchBridgeWalker(obj.userData.kyotoBridge);
        return;
      }

      // 9. Tap snowy roof eave -> localized snow-puff slides off that eave!
      if (obj.userData.kyotoRoof) {
        this._spawnSnowBurst(hit.point, 16, 0.008);
        this.audio?.playSnowShake();
        return;
      }
    }

    // Fallback: tap canal water -> concentric woodblock ripple ring + floating paper water-lantern (灯籠流し)!
    const wy = ground.z - this.scroll;
    if (Math.abs(ground.x - canalCenterX(wy)) < canalHalfW(wy)) {
      this._spawnWaterRipple(ground.x, wy, 1.0);
      this._spawnWaterLantern(ground.x, wy);
      this.audio?.playWaterRipple(0.95 + Math.random() * 0.16);
      return;
    }

    // Fallback: tap near a window or on snow ground -> toggle nearby window or stamp footprint
    let bestWin = null;
    let bestDist = 0.072;
    for (const w of this.windows) {
      w.mesh.getWorldPosition(w.worldPos);
      const d = Math.hypot(w.worldPos.x - ground.x, w.worldPos.z - ground.z);
      if (d < bestDist) {
        bestDist = d;
        bestWin = w;
      }
    }
    if (bestWin) {
      bestWin.lit = !bestWin.lit;
      this.audio?.playWindowLight(bestWin.lit);
      this._reportLightRatio();
      return;
    }

    this._stampSnowTrail(ground.x, wy, 0.012, 0.58);
  }

  onDragStart(ground) {
    this.lastTrailPos.set(ground.x, ground.z);
    const wy = ground.z - this.scroll;
    if (Math.abs(ground.x - canalCenterX(wy)) > canalHalfW(wy)) {
      this._stampSnowTrail(ground.x, wy, 0.011, 0.54);
    } else {
      this._spawnWaterRipple(ground.x, wy, 0.72);
    }
  }

  onDrag(ground) {
    const dx = ground.x - this.lastTrailPos.x;
    const dist = Math.hypot(dx, ground.z - this.lastTrailPos.y);
    if (dist < 0.014) return;
    this.lastTrailPos.set(ground.x, ground.z);
    // Keep falling snow & breeze strictly independent of pointer drag (only stamp snow trails & water ripples!)
    const wy = ground.z - this.scroll;
    if (Math.abs(ground.x - canalCenterX(wy)) > canalHalfW(wy)) {
      this._stampSnowTrail(ground.x, wy, 0.011, 0.52);
    } else {
      this._spawnWaterRipple(ground.x, wy, 0.55);
    }
  }

  _buildCanalWaterLanterns() {
    this.waterLanterns = [];
    this.waterLanternCursor = 0;
    const baseMat = this.archMats.woodDark ?? this.archMats.wood;
    this.waterLanternPaperMat = new ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv; uniform float uTime;
        void main() {
          float flick = 0.90 + 0.10 * sin(uTime * 5.4 + vUv.x * 6.0);
          vec3 c = mix(vec3(0.96, 0.60, 0.22), vec3(1.0, 0.93, 0.72), smoothstep(0.14, 0.86, 1.0 - abs(vUv.y - 0.48) * 1.6));
          gl_FragColor = vec4(c * flick, 0.96);
          #include <colorspace_fragment>
        }
      `,
    });
    const haloMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float d = length(vUv * 2.0 - 1.0);
          float g = exp(-d * d * 4.2);
          gl_FragColor = vec4(1.0, 0.74, 0.34, g * 0.48);
          #include <colorspace_fragment>
        }
      `,
    });
    for (let i = 0; i < 8; i++) {
      const lg = new Group();
      const tray = new Mesh(new BoxGeometry(0.022, 0.0032, 0.022), baseMat);
      tray.position.y = 0.0018;
      const body = new Mesh(new BoxGeometry(0.015, 0.019, 0.015), this.waterLanternPaperMat);
      body.position.y = 0.0125;
      const halo = new Mesh(new PlaneGeometry(0.078, 0.078), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.0012;
      lg.add(halo, tray, body);
      lg.visible = false;
      this.scene.add(lg);
      this.waterLanterns.push({ group: lg, active: false, wy: 0, offsetX: 0, speed: 0.018, age: 0, fade: 0, phase: i * 1.15 });
    }
  }

  _spawnWaterLantern(worldX, wy) {
    if (!this.waterLanterns) return;
    const hw = Math.max(0.03, canalHalfW(wy) - 0.028);
    const offsetX = Math.max(-hw, Math.min(hw, worldX - canalCenterX(wy)));
    const wl = this.waterLanterns[this.waterLanternCursor];
    this.waterLanternCursor = (this.waterLanternCursor + 1) % this.waterLanterns.length;
    wl.active = true;
    wl.wy = wy;
    wl.offsetX = offsetX;
    wl.speed = 0.014 + Math.random() * 0.010;
    wl.age = 0;
    wl.fade = 0.2;
    wl.group.visible = true;
  }

  onHover(ground, raycaster) {
    const hits = raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      const u = hit.object.userData;
      if (u.kyotoWindow || u.kyotoTree || u.kyotoCat || u.kyotoBridge !== undefined
        || u.kyotoLantern || u.kyotoWalker || u.kyotoBoat || u.kyotoBird || u.kyotoRoof) {
        return true;
      }
    }
    const wy = ground.z - this.scroll;
    return Math.abs(ground.x - canalCenterX(wy)) < canalHalfW(wy);
  }
}
