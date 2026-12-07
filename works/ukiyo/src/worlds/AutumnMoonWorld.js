import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3,
  CylinderGeometry, EdgesGeometry, Group, LineSegments, Mesh, PlaneGeometry, Points,
  RepeatWrapping, SRGBColorSpace, ShaderMaterial, SphereGeometry, TubeGeometry,
  Vector3, Vector4,
} from 'three';
import {
  buildMapleTree,
  createMapleBotanicalMaterials,
  paintSingleMomijiLeafTexture,
} from '../systems/MapleBotanicalSystem.js';
import {
  buildMountainShrine,
  buildMountainStoneSteps,
  buildMyojinTorii,
  buildTraditionalShrineLantern,
  buildWaysideHokora,
  createShrineArchMaterials,
  createShrineMoonlitMaterial,
} from '../systems/ShrineArchitectureGenerator.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, groundZ } from './BaseWorld.js';

const AUTUMN_PERIOD = 3.0;
const AUTUMN_SCROLL_SPEED = 0.0145;
const MAX_LANTERNS = 8;
const MAX_RIPPLES = 10;
const MOON_DIR = new Vector3(-0.36, 0.78, -0.50).normalize();

function wrapLocalZ(z) {
  return wrap(z + AUTUMN_PERIOD * 0.5, AUTUMN_PERIOD) - AUTUMN_PERIOD * 0.5;
}

/**
 * Single Tranquil Deep-Indigo Mountain Mirror Pond nestled below the stone steps (local y ~ +0.18..+0.62).
 * Exists ONLY ONCE per AUTUMN_PERIOD (3.0 units) so continuous movement NEVER shows two ponds or two moons!
 */
export function moonPondSDF(x, y) {
  const yp = wrapLocalZ(y);
  const dx = x - 0.015;
  const dy = yp - 0.40;
  const warp = 0.022 * Math.sin(x * 7.4 + yp * 5.2) + 0.013 * Math.cos(x * 13.0 - yp * 8.6);
  const mainBasin = Math.hypot(dx / 0.335, dy / 0.215) - 1.0;
  const coveL = Math.hypot((x + 0.24) / 0.145, (yp - 0.44) / 0.112) - 1.0;
  const coveR = Math.hypot((x - 0.26) / 0.138, (yp - 0.39) / 0.108) - 1.0;
  return Math.min(mainBasin, Math.min(coveL, coveR)) * 0.24 + warp;
}

/**
 * Periodic C1-Smooth Mountain Sanctuary Elevation Heightfield (y wraps seamlessly at ±1.5):
 * - Raised sanctuary terrace around y = -0.39 (actual height difference for the Mountain Shrine!)
 * - Sloping mountain stairway approach from y = -0.26 down to the mirror pond at y = +0.18..+0.62
 * - Asymmetrical rocky mountain flanks (higher bluff on left-mid, terraced ledges on right)
 * - Smooth transition into the upper mountain maple gorge (y < -0.65 / y > +0.75) for continuous scroll.
 */
export function mountainHeight(x, y) {
  const yp = wrapLocalZ(y);
  // Smooth bell-plateau centered on the mountain sanctuary (y = -0.44) fading smoothly toward ±1.5
  const shrinePlateau = Math.exp(-Math.pow((yp + 0.44) / 0.46, 2.0)) * 0.128;
  // Gentle secondary mountain ridge in the upper gorge (y = -1.10)
  const gorgeRidge = Math.exp(-Math.pow((yp + 1.12) / 0.42, 2.0)) * 0.072;
  // Approach slope smoothing seamlessly from shrine terrace down to pond shore
  const stairSlope = Math.exp(-Math.pow((yp + 0.12) / 0.28, 2.0)) * 0.052;
  const coreY = Math.max(shrinePlateau, gorgeRidge) + stairSlope * 0.38;

  // Asymmetrical flanking mountain slopes framing the central sanctuary corridor
  const asymShift = x < 0 ? 0.135 : 0.155;
  const flankDist = Math.max(0, Math.abs(x) - asymShift);
  const flankRise = flankDist * (x < 0 ? 0.155 : 0.132) * (0.48 + 0.52 * Math.min(1, coreY / 0.10));

  // Periodic organic rock crag undulations (strictly 2*PI / AUTUMN_PERIOD harmonic in y for zero seam!)
  const aY = (yp / AUTUMN_PERIOD) * Math.PI * 2;
  const crag = (Math.sin(x * 7.8 + 0.5) * Math.cos(aY * 3.0 - 0.4) * 0.010
    + Math.cos(x * 13.4 - aY * 5.0) * 0.005) * Math.min(1, Math.abs(x) / 0.16);

  // Clean depressed basin for the single mirror pond (dips slightly below 0 so pond plane never shows a double-rim!)
  const sdf = moonPondSDF(x, yp);
  const pondFade = sdf < 0.095 ? Math.max(0, Math.min(1, (sdf + 0.015) / 0.110)) : 1.0;
  const pondDip = sdf < 0.032 ? -0.020 * (1.0 - Math.max(0, sdf) / 0.032) : 0;

  return (coreY + flankRise + crag) * pondFade + pondDip;
}

/**
 * Stratified Inked Nocturnal Basalt Mountain Boulder Geometry.
 */
function makeStratifiedRockGeo(rx, ry, rz, seed) {
  const geo = new SphereGeometry(1.0, 14, 10);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = Math.sin(x * 4.5 + seed) * Math.cos(z * 3.9 - seed * 0.7) * 0.25;
    const n2 = Math.cos(y * 6.2 + x * 3.3 + seed * 1.4) * 0.14;
    const shelf = Math.floor((y + 1.0) * 3.8) * 0.042;
    const r = 1.0 + n1 + n2 + shelf;
    if (y > 0.34) y = 0.34 + (y - 0.34) * 0.30;
    if (y < -0.15) y *= 0.42;
    const vx = x * rx * r;
    const vy = y * ry * r;
    const vz = z * rz * r;
    pos.setXYZ(i, vx, vy, vz);
    uv.setXY(i, vx * 3.4 + vz * 2.6 + seed * 0.13, vy * 4.8 + vz * 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

function addInkEdges(mesh, thresh, mat) {
  const ls = new LineSegments(new EdgesGeometry(mesh.geometry, thresh), mat);
  ls.position.copy(mesh.position);
  ls.rotation.copy(mesh.rotation);
  ls.scale.copy(mesh.scale);
  return ls;
}

/**
 * 512x512 Hand-Painted Nocturnal Indigo-Basalt Mountain Rock Texture (斧劈皴岩肌 + 暗苔).
 */
function paintMountainRockTexture(seed = 611) {
  const rng = mulberry32(seed);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#273a52');
  g.addColorStop(0.38, '#172538');
  g.addColorStop(0.74, '#0f1928');
  g.addColorStop(1.0, '#080e18');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 72; i++) {
    const x = rng() * 512, y = rng() * 512;
    const w = 20 + rng() * 68, h = 14 + rng() * 44;
    ctx.fillStyle = rng() > 0.48 ? 'rgba(82, 112, 146, 0.24)' : 'rgba(5, 9, 17, 0.56)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + (rng() - 0.5) * 18);
    ctx.lineTo(x + w * 0.84, y + h);
    ctx.lineTo(x - w * 0.10, y + h * 0.86);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 74; i++) {
    const x0 = rng() * 512, y0 = rng() * 512;
    const len = 32 + rng() * 114, ang = (rng() - 0.5) * 0.65;
    ctx.strokeStyle = rng() > 0.28 ? 'rgba(5, 8, 15, 0.86)' : 'rgba(170, 198, 226, 0.22)';
    ctx.lineWidth = 1.2 + rng() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + Math.cos(ang) * len * 0.5, y0 + Math.sin(ang) * len * 0.5 + (rng() - 0.5) * 12);
    ctx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    ctx.stroke();
  }

  for (let i = 0; i < 34; i++) {
    const x = rng() * 512, y = rng() * 512, r = 10 + rng() * 24;
    ctx.fillStyle = 'rgba(20, 46, 40, 0.46)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

export class AutumnMoonWorld extends BaseWorld {
  constructor(audio = null, onLightRatioChange = null) {
    super('autumn', 0x071020);
    this.audio = audio;
    this.onLightRatioChange = onLightRatioChange;

    // Preserve existing round-window 2.5D camera framing: Shrine top -> Torii & steps center -> Moon Pond bottom!
    this.cameraConfig = { elevationDeg: 38, azimuthDeg: 8, radius: 2.8 };
    this.compositeConfig = {
      bokashiTint: [0.03, 0.06, 0.13],
      bokashiStrength: 0.18,
    };

    // Continuous smooth progression along the mountain sanctuary ("记得移动" + ZERO duplicate moons!)
    this.scrollEnabled = true;
    this.scroll = 0;

    this.lanternUniforms = Array.from({ length: MAX_LANTERNS }, () => new Vector4(9, 9, 0.05, 0));
    // Ripples stored in canonical pond local (x, y) coordinates so ripples stay locked to water during scroll!
    this.ripples = Array.from({ length: MAX_RIPPLES }, () => new Vector4(9, 9, -99, 0));
    this.rippleCursor = 0;

    this.sharedUniforms = {
      uTime: { value: 0 },
      uLanterns: { value: this.lanternUniforms },
      uMoonDir: { value: MOON_DIR.clone() },
    };

    this.periodicItems = [];
    this.lanterns = [];
    this.mapleTrees = [];
    this.shideList = [];
    this.floatingLeaves = [];

    this._createMaterials();
    this._buildPeriodicMountainTerrainAndMoonPond();
    this._buildSanctuaryArchitectureAndSteps();
    this._buildUpperGorgeTrail();
    this._buildEnclosingMapleForest();
    this._buildMountainDeer();
    this._buildFallingMomijiLeaves();
    this._buildForestFireflies();

    this._syncPeriodic(0);
    this._syncLanternUniforms();
    this._notifyLightRatio();
  }

  _createMaterials() {
    const rockTex = paintMountainRockTexture(611);
    const singleLeafTex = paintSingleMomijiLeafTexture();
    this.textures.add(rockTex);
    this.textures.add(singleLeafTex);

    const bot = createMapleBotanicalMaterials(this.sharedUniforms);
    this.botMats = bot;
    for (const t of bot.textures) this.textures.add(t);

    this.archMats = createShrineArchMaterials(this.sharedUniforms, rockTex, singleLeafTex);
    for (const t of this.archMats.textures) this.textures.add(t);

    this.deerMats = {
      coat: createShrineMoonlitMaterial(0x7a5c48, this.sharedUniforms, { moonRim: 0.36, lanternGain: 1.05 }),
      dark: createShrineMoonlitMaterial(0x221d24, this.sharedUniforms, { moonRim: 0.22, lanternGain: 0.65 }),
      whiteTail: createShrineMoonlitMaterial(0xdbe3ee, this.sharedUniforms, { moonRim: 0.42, lanternGain: 0.85 }),
    };
  }

  /**
   * Seamless 3.0-Period Nocturnal Midnight-Blue Mountain Terrain (2 tiled strips)
   * + ONE Deep Indigo Mirror Pond with Fine Broken Varying-Width Silver-White Painterly Brushstroke Moon!
   */
  _buildPeriodicMountainTerrainAndMoonPond() {
    const segX = 112;
    const segZ = 144;
    const terrainGeo = new PlaneGeometry(3.2, AUTUMN_PERIOD, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const y = tPos.getZ(i);
      tPos.setY(i, mountainHeight(x, y));
    }
    terrainGeo.computeVertexNormals();

    this.terrainMat = new ShaderMaterial({
      uniforms: {
        uTime: this.sharedUniforms.uTime,
        uLanterns: this.sharedUniforms.uLanterns,
        uMoonDir: this.sharedUniforms.uMoonDir,
      },
      vertexShader: /* glsl */`
        varying vec3 vWorld, vLocal, vNormal;
        void main() {
          vLocal = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform vec4 uLanterns[${MAX_LANTERNS}];
        uniform vec3 uMoonDir;
        varying vec3 vWorld, vLocal, vNormal;
        ${glslNoise}

        float pondSDF(vec2 p) {
          vec2 d = p - vec2(0.015, 0.40);
          float warp = 0.022 * sin(p.x * 7.4 + p.y * 5.2) + 0.013 * cos(p.x * 13.0 - p.y * 8.6);
          float mainB = length(vec2(d.x / 0.335, d.y / 0.215)) - 1.0;
          float coveL = length(vec2((p.x + 0.24) / 0.145, (p.y - 0.44) / 0.112)) - 1.0;
          float coveR = length(vec2((p.x - 0.26) / 0.138, (p.y - 0.39) / 0.108)) - 1.0;
          return min(mainB, min(coveL, coveR)) * 0.24 + warp;
        }

        void main() {
          vec2 p = vLocal.xz;
          float sdf = pondSDF(p);
          if (sdf < -0.002) discard;

          vec3 n = normalize(vNormal);
          // Periodic y coordinate in texture space so seam at ±1.5 is 100% invisible
          float angY = (p.y / ${AUTUMN_PERIOD.toFixed(1)}) * 6.2831853;
          vec2 pTile = vec2(p.x * 3.4, sin(angY) * 1.45 + cos(angY) * 1.45);
          float macro = fbm2(pTile + vec2(0.6, 0.2), 3);
          float strata = fbm2(vec2(p.x * 9.5 + sin(angY * 2.0) * 0.4, cos(angY * 3.0) * 2.2 + p.x * 2.8), 3);
          float fineRock = valueNoise(vec2(p.x * 54.0, sin(angY * 6.0) * 14.0 + cos(angY * 6.0) * 14.0));

          // Unified deep midnight-blue rocky mountain earth (NO flat smooth blue polygons, NO yellow ground blotches!)
          vec3 abyssIndigo = vec3(0.026, 0.048, 0.090);
          vec3 slateBlue   = vec3(0.056, 0.095, 0.152);
          vec3 mossDark    = vec3(0.048, 0.115, 0.118);
          vec3 col = mix(abyssIndigo, slateBlue, smoothstep(0.20, 0.82, macro));

          // Hand-painted carved basalt rock strata & dry-brush ink contour lines
          float contour = smoothstep(0.74, 0.92, abs(sin((vLocal.y * 54.0 + macro * 3.6) * 3.14159)));
          col = mix(col, vec3(0.016, 0.030, 0.058), contour * 0.56);
          float rockBrush = smoothstep(0.50, 0.84, strata);
          col = mix(col, vec3(0.102, 0.160, 0.232), rockBrush * 0.42);

          // Organic dark mountain moss banks around pond shore & rocky flanks
          float mossNoise = fbm2(vec2(p.x * 5.6 + 2.1, sin(angY * 2.0) * 2.6 + cos(angY * 2.0) * 1.9), 3);
          float mossMask = smoothstep(0.42, 0.70, mossNoise + (1.0 - smoothstep(0.0, 0.16, sdf)) * 0.28);
          col = mix(col, mossDark, mossMask * 0.72);

          // Rich fallen deep-crimson & amber maple leaf scatter along mossy forest floor, banks & stone-step courtyard
          float stepCourt = exp(-pow(p.x / 0.24, 2.0)) * exp(-pow((p.y - 0.08) / 0.19, 2.0));
          float leafZone = smoothstep(0.32, 0.68, fbm2(vec2(p.x * 4.8 - 1.5, cos(angY * 2.0) * 2.4), 3) + stepCourt * 0.34);
          float leafSpeck = smoothstep(0.62 - stepCourt * 0.14, 0.84, valueNoise(vec2(p.x * 84.0, p.y * 84.0))) * leafZone;
          float leafFine  = smoothstep(0.70, 0.88, valueNoise(vec2(p.x * 145.0 + 3.1, p.y * 145.0 - 1.9))) * stepCourt;
          vec3 leafCol = mix(vec3(0.38, 0.072, 0.084), vec3(0.76, 0.205, 0.115), fineRock);
          // Damp nocturnal moss & darkened soil bedding beneath lower stone steps
          col = mix(col, mossDark * 0.78, stepCourt * 0.42);
          col = mix(col, leafCol, clamp(leafSpeck * 0.84 + leafFine * 0.72, 0.0, 0.94));

          // Damp darkened stone shoreline transition meeting the indigo pond
          float wetEdge = 1.0 - smoothstep(0.0, 0.032, sdf);
          col = mix(col, vec3(0.018, 0.036, 0.068), wetEdge * 0.74);

          // Ambient occlusion under shrine terrace & steep slopes (ZERO bright yellow shrine halo!)
          float shrineAO = exp(-dot((p - vec2(0.0, -0.39)) * vec2(3.6, 5.2), (p - vec2(0.0, -0.39)) * vec2(3.6, 5.2)));
          col *= (1.0 - shrineAO * 0.46);

          // Layer 2: Crisp cool silver-white directional moonlight catching raised rock ridges
          float ndl = dot(n, normalize(uMoonDir));
          float moonCatch = smoothstep(0.14, 0.84, ndl);
          col = mix(col * 0.72, col * 1.16 + vec3(0.068, 0.102, 0.148) * rockBrush, moonCatch);

          // Layer 3: Strictly localized warm golden lantern glow (tight radius — ONLY right beside lit lanterns!)
          for (int i = 0; i < ${MAX_LANTERNS}; i++) {
            vec4 L = uLanterns[i];
            if (L.w <= 0.01) continue;
            float d2 = dot(vWorld.xz - L.xy, vWorld.xz - L.xy);
            float glow = exp(-d2 / 0.020) * L.w;
            col += vec3(0.84, 0.42, 0.12) * glow * (0.70 + 0.72 * leafSpeck);
          }

          // Silky quintic nocturnal valley mist breathing smoothly along the deep mountain backdrop
          float mT = clamp((-vWorld.z - 0.50) / 0.44, 0.0, 1.0);
          float mEase = mT * mT * mT * (mT * (mT * 6.0 - 15.0) + 10.0);
          float mistDrift = 0.72 + 0.28 * sin(vWorld.x * 4.2 + uTime * 0.14) * cos(vWorld.z * 3.0 - uTime * 0.08);
          float farMist = mEase * mistDrift;
          col = mix(col, vec3(0.11, 0.20, 0.31), farMist * 0.46);

          // Gentle far-flank depth falloff
          float sideDepth = smoothstep(0.52, 0.98, abs(vWorld.x));
          col = mix(col, vec3(0.022, 0.040, 0.075), sideDepth * 0.45);

          col *= 1.0 + (hash21(floor(vLocal.xz * 780.0)) - 0.5) * 0.04;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });

    this.terrainStrips = [0, 1].map(() => {
      const m = new Mesh(terrainGeo, this.terrainMat);
      m.userData.autumnGround = true;
      this.scene.add(m);
      return m;
    });

    // === 2. DEEP MIDNIGHT-INDIGO POND + PAINTERLY BROKEN SILVER-WHITE BRUSHSTROKE MOON REFLECTION ===
    this.pondMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: this.sharedUniforms.uTime,
        uLanterns: this.sharedUniforms.uLanterns,
        uRipples: { value: this.ripples },
      },
      vertexShader: /* glsl */`
        varying vec3 vWorld, vLocal;
        void main() {
          vLocal = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform vec4 uLanterns[${MAX_LANTERNS}];
        uniform vec4 uRipples[${MAX_RIPPLES}];
        varying vec3 vWorld, vLocal;
        ${glslNoise}

        float pondSDF(vec2 p) {
          vec2 d = p - vec2(0.015, 0.40);
          float warp = 0.022 * sin(p.x * 7.4 + p.y * 5.2) + 0.013 * cos(p.x * 13.0 - p.y * 8.6);
          float mainB = length(vec2(d.x / 0.335, d.y / 0.215)) - 1.0;
          float coveL = length(vec2((p.x + 0.24) / 0.145, (p.y - 0.44) / 0.112)) - 1.0;
          float coveR = length(vec2((p.x - 0.26) / 0.138, (p.y - 0.39) / 0.108)) - 1.0;
          return min(mainB, min(coveL, coveR)) * 0.24 + warp;
        }

        void main() {
          // Canonical local pond coordinates (centered around (0.015, 0.40))
          vec2 p = vec2(vLocal.x + 0.015, vLocal.y * -1.0 + 0.40);
          float sdf = pondSDF(p);
          if (sdf > 0.008) discard;

          float waterMask = smoothstep(0.000, 0.024, -sdf);
          float depth = clamp(-sdf / 0.15, 0.0, 1.0);

          // Physical interactive ripple displacement (geometrically fractures & reassembles moon brushstrokes — NO opacity fade!)
          vec2 ripDisp = vec2(0.0);
          float ripRing = 0.0;
          float ripBreak = 0.0;
          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            vec4 R = uRipples[i];
            float age = uTime - R.z;
            if (age < 0.0 || age > 4.6 || R.w <= 0.01) continue;
            vec2 dv = p - R.xy;
            float dist = length(dv) + 1e-4;
            float rad = 0.014 + age * 0.102;
            float env = pow(1.0 - smoothstep(0.18, 4.6, age), 1.35) * R.w;
            float packet = exp(-pow((dist - rad) / 0.036, 2.0));
            float wave = sin((dist - rad) * 165.0 - age * 5.0);
            // Tangential + radial physical displacement splits horizontal strokes naturally
            vec2 radDir = dv / dist;
            vec2 tanDir = vec2(-radDir.y, radDir.x);
            ripDisp += (radDir * wave * 0.028 + tanDir * cos((dist - rad) * 115.0) * 0.018) * packet * env;
            ripRing += max(0.0, wave) * exp(-pow((dist - rad) / 0.0085, 2.0)) * env;
            ripBreak += packet * env;
          }

          // Fine organic water surface ripples (delicate micro-wave, ZERO coarse thick bars!)
          float microWaveA = sin(p.y * 155.0 - uTime * 1.15 + fbm2(p * 16.0, 2) * 3.8);
          float microWaveB = sin(p.y * 280.0 + uTime * 1.65 + p.x * 24.0);
          float shearX = microWaveA * 0.0042 + microWaveB * 0.0018;

          // Deep midnight indigo pond palette (深邃靛蓝色)
          vec3 indigoEdge = vec3(0.016, 0.038, 0.082);
          vec3 indigoMid  = vec3(0.028, 0.068, 0.138);
          vec3 indigoDeep = vec3(0.044, 0.104, 0.192);
          vec3 col = mix(indigoEdge, mix(indigoMid, indigoDeep, smoothstep(0.16, 0.84, depth)), smoothstep(0.0, 0.34, depth));

          // Painterly horizontal-stroked crimson red maple reflections along left & right pond margins
          float strokeBand = 0.55 + 0.45 * sin(p.y * 210.0 - uTime * 1.2 + fbm2(p * 20.0, 2) * 4.0);
          float mapleSideL = exp(-pow((p.x + 0.21 + shearX * 2.2) / 0.13, 2.0)) * exp(-pow((p.y - 0.36) / 0.16, 2.0));
          float mapleSideR = exp(-pow((p.x - 0.23 + shearX * 2.2) / 0.13, 2.0)) * exp(-pow((p.y - 0.37) / 0.15, 2.0));
          float mapleTex = smoothstep(0.28, 0.74, fbm2(vec2((p.x + ripDisp.x) * 8.5 + shearX * 16.0, (p.y + ripDisp.y) * 24.0), 3));
          float mapleRefl = clamp(mapleSideL + mapleSideR, 0.0, 1.0) * mapleTex * strokeBand * waterMask;
          col = mix(col, vec3(0.42, 0.095, 0.115), mapleRefl * 0.58);

          // Dark shoreline boulder silhouette reflections tucked near pond rim
          float rockRefl = (1.0 - smoothstep(0.02, 0.26, depth)) * smoothstep(0.44, 0.78, fbm2(vec2(p.x * 12.0, p.y * 26.0), 2));
          col = mix(col, vec3(0.010, 0.022, 0.048), rockRefl * 0.62 * waterMask);

          // Subtle broken crimson-vermilion vertical reflection of the monumental Torii pillars in upper pond
          float toriiSpan = exp(-pow((p.y - 0.26) / 0.085, 2.0));
          float toriiPillars = exp(-pow((abs(p.x - 0.005 + shearX * 2.5 + ripDisp.x * 1.6) - 0.066) / 0.009, 2.0));
          float toriiLintel  = exp(-pow((p.y - 0.315 + ripDisp.y * 1.2) / 0.008, 2.0)) * smoothstep(0.115, 0.045, abs(p.x - 0.005));
          float toriiRefl = (toriiSpan * toriiPillars + toriiLintel * 0.72) * strokeBand * waterMask;
          col = mix(col, vec3(0.46, 0.125, 0.110), toriiRefl * 0.44);

          // === HERO VISUAL ELEMENT: ORGANIC PAINTERLY SILVER-WHITE BRUSHSTROKE MOON REFLECTION ===
          // ZERO mechanical CRT scanlines! 3 layered domain-warped Nihonga ink-wash horizontal strokes!
          vec2 moonCenter = vec2(0.015, 0.405);
          vec2 mp = (p - moonCenter) + ripDisp * 1.45;
          // Organic slow water swell warping horizontal brushstrokes gently (never flat straight lines!)
          float swellA = fbm2(vec2(mp.x * 7.5 + uTime * 0.10, mp.y * 16.0 - uTime * 0.24), 3) - 0.5;
          float swellB = fbm2(vec2(mp.x * 14.0 - uTime * 0.14, mp.y * 34.0 + uTime * 0.30), 2) - 0.5;
          vec2 mpWarp = mp + vec2(swellA * (0.022 + ripBreak * 0.042) + swellB * 0.008, swellA * 0.006);

          vec2 mNorm = vec2(mpWarp.x / 0.130, mpWarp.y / 0.106);
          float mDist = length(mNorm);

          // Organic hand-painted irregular silhouette edge
          float edgeIrreg = (fbm2(vec2(mNorm.x * 2.6, mNorm.y * 5.2 + uTime * 0.10), 2) - 0.5) * 0.20;
          float discCore = 1.0 - smoothstep(0.45 + edgeIrreg * 0.6, 0.94 + edgeIrreg, mDist);
          float discOuter = 1.0 - smoothstep(0.72 + edgeIrreg, 1.16 + edgeIrreg, mDist);

          // Layer 1: Elongated horizontal shimmering silver-ivory water-wave ribbons (横向月影波纹)
          float waveRibbons = 0.5 + 0.5 * sin(mpWarp.y * 118.0 - uTime * 1.15 + swellA * 5.2);
          float brushBroad = fbm2(vec2(mpWarp.x * 4.4 + swellB * 1.6, mpWarp.y * 42.0 - uTime * 0.24 + swellA * 2.4), 3);
          float strokeBroad = smoothstep(0.32, 0.64, brushBroad * 0.72 + waveRibbons * 0.28);

          // Layer 2: Finer intermittent silver-white dry-brush highlights breaking edges organically
          float brushFine = fbm2(vec2(mpWarp.x * 7.8 - swellA * 2.2, mpWarp.y * 78.0 + uTime * 0.34), 2);
          float strokeFine = smoothstep(0.42, 0.76, brushFine);

          // Interactive ripple fracture breaks strokes into drifting moonlit shards without fading opacity!
          float ripFracture = 1.0 - ripBreak * 0.68 * smoothstep(0.32, 0.68, fbm2(vec2(mp.x * 16.0, mp.y * 44.0 + uTime * 1.1), 2));

          // Soft shimmering horizontal water-broken moon reflection (less opaque blob, more poetic rippling water!)
          float moonPaint = clamp(
            discCore * (0.44 + 0.56 * strokeBroad) * (0.72 + 0.28 * ripFracture)
            + discOuter * (strokeBroad * 0.56 + strokeFine * 0.48) * ripFracture,
            0.0, 1.0
          );

          // Subtle hand-painted lunar surface texture (cool silver-white + whisper-soft pale ivory + silver-blue maria)
          float maria = smoothstep(0.38, 0.72, fbm2(mNorm * 2.8 + vec2(0.7, 1.1), 3));
          vec3 moonSilverWhite = vec3(0.955, 0.968, 1.000);
          vec3 moonPaleIvory   = vec3(0.950, 0.916, 0.842);
          vec3 moonShadowBlue  = vec3(0.580, 0.695, 0.835);
          vec3 moonBrushCol = mix(moonSilverWhite, moonPaleIvory, smoothstep(0.85, 0.08, mDist) * 0.36);
          moonBrushCol = mix(moonBrushCol, moonShadowBlue, maria * 0.44);

          // Delicate detached shimmering horizontal brushstroke tail extending gently below & above the moon
          float trailEnv = exp(-pow(mNorm.x / 0.72, 2.0)) * exp(-pow(mNorm.y / 1.68, 2.0));
          float trailStroke = smoothstep(0.58, 0.84, brushBroad * 0.6 + brushFine * 0.4) * trailEnv * (1.0 - discCore * 0.75);

          // Soft cool moonlight reflection glow on dark indigo water strictly around the moon
          float moonWaterHalo = exp(-mDist * mDist * 1.65) * 0.38 * waterMask;
          col = mix(col, vec3(0.15, 0.27, 0.44), moonWaterHalo);

          // Apply painterly silver-white brushstrokes strictly inside waterMask!
          col = mix(col, moonBrushCol, moonPaint * 0.93 * waterMask);
          col += moonSilverWhite * trailStroke * (0.36 + ripBreak * 0.38) * waterMask;

          // Physical ripple crest glints catching cool silver moonlight
          col += mix(vec3(0.58, 0.74, 0.92), moonSilverWhite, clamp(moonWaterHalo * 2.8, 0.0, 1.0)) * ripRing * 0.44 * waterMask;

          // Tight localized warm amber water reflections from pond-side lanterns
          for (int i = 0; i < ${MAX_LANTERNS}; i++) {
            vec4 L = uLanterns[i];
            if (L.w <= 0.01) continue;
            vec2 lp = vWorld.xz - L.xy;
            float lWave = 0.55 + 0.45 * sin(p.y * 165.0 - uTime * 1.4 + lp.x * 24.0);
            float lRefl = exp(-pow(lp.x / 0.026, 2.0)) * exp(-pow((lp.y - 0.055) / 0.088, 2.0)) * L.w;
            col += vec3(0.95, 0.52, 0.18) * lRefl * (0.45 + 0.55 * lWave) * 0.66 * waterMask;
          }

          // Sparse organic silver micro-ripples across dark indigo basin (ZERO uniform stripes!)
          float microGlint = smoothstep(0.68, 0.88, fbm2(vec2(p.x * 12.0, p.y * 54.0 - uTime * 0.35), 2))
            * smoothstep(0.54, 0.84, fbm2(p * 9.0 + vec2(uTime * 0.03, 0.0), 2)) * depth;
          col = mix(col, vec3(0.54, 0.68, 0.84), microGlint * 0.16 * waterMask);

          // Seamless feathered shoreline alpha (eliminates hard bottom pond rim / double-shore cutoff!)
          float shoreAlpha = smoothstep(0.008, -0.032, sdf);
          col = mix(vec3(0.014, 0.030, 0.058), col, smoothstep(0.0, 0.034, -sdf));
          col *= 1.0 + (hash21(floor(p * 780.0)) - 0.5) * 0.030;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), shoreAlpha);
          #include <colorspace_fragment>
        }
      `,
    });

    const pondMesh = new Mesh(new PlaneGeometry(1.5, 1.2), this.pondMat);
    pondMesh.rotation.x = -Math.PI / 2;
    pondMesh.userData.autumnPond = true;
    this.pondMesh = pondMesh;
    this.scene.add(pondMesh);
    this.periodicItems.push({ object: pondMesh, x: 0.015, y: 0.40, baseY: 0.004, yaw: 0 });

    // Real 3D crisp 5-lobed floating fallen red Momiji leaves resting on the dark indigo pond!
    const rng = mulberry32(9407);
    const floatGeo = new PlaneGeometry(0.0155, 0.0155);
    floatGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      // Place along quiet outer & mid pond water, leaving the central moon disc crisp & uncluttered
      const ang = (i / 18) * Math.PI * 2 + rng() * 0.45;
      const radX = 0.13 + rng() * 0.16;
      const radY = 0.09 + rng() * 0.10;
      const fx = 0.015 + Math.cos(ang) * radX;
      const fy = 0.40 + Math.sin(ang) * radY;
      if (moonPondSDF(fx, fy) > -0.014) continue;
      const leaf = new Mesh(floatGeo, this.archMats.fallenLeaf);
      const sc = 0.78 + rng() * 0.52;
      leaf.scale.set(sc, 1, sc);
      leaf.rotation.y = rng() * Math.PI * 2;
      this.scene.add(leaf);
      this.floatingLeaves.push({
        mesh: leaf,
        x0: fx,
        y0: fy,
        rot0: leaf.rotation.y,
        phase: rng() * Math.PI * 2,
        driftR: 0.006 + rng() * 0.007,
      });
    }
  }

  /**
   * Composed Mountain Sanctuary Centerpiece:
   * - High-Precision Traditional Japanese Mountain Shrine atop raised stone terrace (y = -0.39)
   * - Organic Weathered Mountain Granite Stone Steps with cracks, moss & fallen Momiji leaves
   * - Monumental Weathered Deep-Cinnabar Myojin Torii straddling mid-steps (y = -0.05)
   * - 6 Detailed Wooden-Lattice & Carved Stone Lanterns flanking steps & pond shore
   * - Inked Nocturnal Basalt Boulders & Mossy Pond Shoreline Rocks (including natural emergent pond edge stones!)
   */
  _buildSanctuaryArchitectureAndSteps() {
    const rng = mulberry32(8801);

    // 1. Organic Mountain Granite Stone Steps
    const stepsBuilt = buildMountainStoneSteps(this.archMats, mountainHeight, rng);
    this.scene.add(stepsBuilt.group);
    this.periodicItems.push({ object: stepsBuilt.group, x: 0, y: 0, baseY: 0, yaw: 0 });

    // 2. High-Precision Traditional Japanese Mountain Shrine (上层视觉中心)
    const shrineBuilt = buildMountainShrine(this.archMats, this.sharedUniforms);
    const shrineY = -0.39;
    shrineBuilt.group.traverse((o) => { if (o.isMesh) o.userData.autumnLandmark = 'shrine'; });
    this.scene.add(shrineBuilt.group);
    this.periodicItems.push({
      object: shrineBuilt.group,
      x: 0.0,
      y: shrineY,
      baseY: mountainHeight(0, shrineY) - 0.004,
      yaw: 0.0,
    });
    this.shideList.push(...shrineBuilt.shideList);

    // 3. Monumental Weathered Deep-Cinnabar Myojin Torii (中景视觉核心 — straddling curbs cleanly with ZERO clip!)
    const toriiBuilt = buildMyojinTorii(this.archMats);
    const toriiY = -0.05;
    const toriiX = 0.008;
    toriiBuilt.group.traverse((o) => { if (o.isMesh) o.userData.autumnLandmark = 'torii'; });
    this.scene.add(toriiBuilt.group);
    this.periodicItems.push({
      object: toriiBuilt.group,
      x: toriiX,
      y: toriiY,
      baseY: mountainHeight(toriiX, toriiY) + 0.001,
      yaw: 0.02,
    });
    this.shideList.push(...toriiBuilt.shideList);

    // 4. High-Detail Standing Shrine Lanterns (6 Sanctuary + 2 Upper Gorge = 8 MAX_LANTERNS)
    const lanternSpecs = [
      { x: -0.106, y: -0.20, style: 'wood',  lit: true },
      { x:  0.112, y: -0.17, style: 'wood',  lit: true }, // subtle asymmetry!
      { x: -0.112, y:  0.04, style: 'wood',  lit: true },
      { x:  0.108, y:  0.06, style: 'wood',  lit: true },
      { x: -0.205, y:  0.22, style: 'stone', lit: true },
      { x:  0.215, y:  0.20, style: 'stone', lit: true },
      // Two quiet wayside stone lanterns in the upper maple gorge during continuous scroll
      { x: -0.118, y: -0.92, style: 'stone', lit: true },
      { x:  0.122, y: -1.18, style: 'stone', lit: true },
    ];
    lanternSpecs.forEach((spec, idx) => {
      const built = buildTraditionalShrineLantern(spec.style, spec.lit, this.archMats);
      const ly = mountainHeight(spec.x, spec.y);
      const entry = {
        idx,
        group: built.group,
        fireMat: built.fireMat,
        haloMat: built.haloMat,
        x: spec.x,
        y0: spec.y,
        baseY: ly,
        fireOffsetY: built.fireY,
        worldZ: spec.y,
        lit: spec.lit,
        intensity: spec.lit ? 1.0 : 0.0,
        phase: idx * 1.37,
      };
      built.group.traverse((o) => { if (o.isMesh) o.userData.autumnLantern = entry; });
      this.lanterns.push(entry);
      this.scene.add(built.group);
      this.periodicItems.push({ object: built.group, x: spec.x, y: spec.y, baseY: ly, yaw: (idx % 2 === 0 ? 0.08 : -0.06) });
    });

    // 5. Inked Nocturnal Basalt Boulders framing steps, shrine cliff & pond rim (asymmetrical + emergent pond edge stones!)
    const rockSpecs = [
      { x: -0.205, y: -0.11, rx: 0.052, ry: 0.036, rz: 0.042 },
      { x:  0.215, y: -0.08, rx: 0.048, ry: 0.032, rz: 0.040 },
      { x: -0.215, y:  0.10, rx: 0.054, ry: 0.034, rz: 0.046 },
      { x:  0.220, y:  0.09, rx: 0.046, ry: 0.028, rz: 0.038 },
      { x: -0.345, y:  0.25, rx: 0.062, ry: 0.038, rz: 0.050 },
      { x: -0.390, y:  0.42, rx: 0.066, ry: 0.040, rz: 0.052 },
      { x: -0.270, y:  0.57, rx: 0.058, ry: 0.032, rz: 0.044 },
      { x:  0.358, y:  0.24, rx: 0.058, ry: 0.034, rz: 0.048 },
      { x:  0.395, y:  0.41, rx: 0.062, ry: 0.036, rz: 0.050 },
      { x:  0.280, y:  0.56, rx: 0.054, ry: 0.030, rz: 0.042 },
      { x: -0.140, y:  0.17, rx: 0.038, ry: 0.022, rz: 0.030 },
      { x:  0.155, y:  0.16, rx: 0.036, ry: 0.020, rz: 0.028 },
      { x: -0.295, y: -0.36, rx: 0.072, ry: 0.052, rz: 0.056 },
      { x:  0.310, y: -0.38, rx: 0.068, ry: 0.048, rz: 0.054 },
      // Natural dark mossy stones emerging delicately near outer pond shoreline (matching Ref 2 — clear of central moon!)
      { x: -0.240, y:  0.47, rx: 0.034, ry: 0.015, rz: 0.024, inPond: true },
      { x: -0.175, y:  0.54, rx: 0.028, ry: 0.013, rz: 0.020, inPond: true },
      { x:  0.225, y:  0.49, rx: 0.036, ry: 0.016, rz: 0.025, inPond: true },
      { x:  0.150, y:  0.56, rx: 0.030, ry: 0.014, rz: 0.022, inPond: true },
      { x: -0.155, y:  0.28, rx: 0.024, ry: 0.012, rz: 0.018, inPond: true },
    ];
    rockSpecs.forEach((r, i) => {
      const geo = makeStratifiedRockGeo(r.rx, r.ry, r.rz, i * 17 + 9);
      const rg = new Group();
      const mesh = new Mesh(geo, this.archMats.rock);
      rg.add(mesh, addInkEdges(mesh, 34, this.archMats.inkLine));
      const baseY = r.inPond ? 0.002 + r.ry * 0.16 : mountainHeight(r.x, r.y) + r.ry * 0.14;
      this.scene.add(rg);
      this.periodicItems.push({ object: rg, x: r.x, y: r.y, baseY, yaw: i * 0.82 });
    });
  }

  /**
   * Organic Upper Mountain Maple Gorge & Lower Pilgrim Trail (y < -0.68 / y > +0.72)
   * Keeps continuous movement richly scenic with ZERO repeated shrines, torii, ponds, or moons!
   */
  _buildUpperGorgeTrail() {
    const rng = mulberry32(7731);
    const trailGroup = new Group();

    // Winding flat mountain stepping stones meandering through the misty maple gorge
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      const y = -1.46 + t * 0.80;
      const x = Math.sin(t * Math.PI * 1.8 + 0.4) * 0.075;
      const h = mountainHeight(x, y);
      const stone = new Mesh(
        new CylinderGeometry(0.032 + rng() * 0.016, 0.038 + rng() * 0.016, 0.010, 7),
        i % 2 === 0 ? this.archMats.stepStone : this.archMats.stepStoneDark
      );
      stone.scale.set(1.25, 1, 0.78);
      stone.position.set(x, h + 0.003, y);
      stone.rotation.y = rng() * Math.PI;
      trailGroup.add(stone, addInkEdges(stone, 36, this.archMats.inkLine));
    }
    // Lower approach stepping stones below the pond connecting smoothly back around the loop
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const y = 0.70 + t * 0.76;
      const x = Math.cos(t * Math.PI * 1.4 - 0.3) * 0.065;
      const h = mountainHeight(x, y);
      const stone = new Mesh(
        new CylinderGeometry(0.034 + rng() * 0.016, 0.040 + rng() * 0.016, 0.010, 7),
        i % 2 === 0 ? this.archMats.stepStoneDark : this.archMats.stepStone
      );
      stone.scale.set(1.2, 1, 0.80);
      stone.position.set(x, h + 0.003, y);
      stone.rotation.y = rng() * Math.PI;
      trailGroup.add(stone, addInkEdges(stone, 36, this.archMats.inkLine));
    }
    this.scene.add(trailGroup);
    this.periodicItems.push({ object: trailGroup, x: 0, y: 0, baseY: 0, yaw: 0 });

    // One tiny mossy wooden mountain wayside hokora tucked off to the left of the upper gorge trail
    const hokora = buildWaysideHokora(this.archMats);
    const hx = -0.22, hy = -1.08;
    this.scene.add(hokora);
    this.periodicItems.push({ object: hokora, x: hx, y: hy, baseY: mountainHeight(hx, hy) - 0.003, yaw: 0.45 });

    // Flanking mountain boulders along the upper gorge & lower approach
    const gorgeRocks = [
      { x: -0.26, y: -0.82, rx: 0.068, ry: 0.048, rz: 0.054 },
      { x:  0.24, y: -0.96, rx: 0.072, ry: 0.050, rz: 0.056 },
      { x: -0.28, y: -1.26, rx: 0.064, ry: 0.044, rz: 0.050 },
      { x:  0.26, y: -1.36, rx: 0.070, ry: 0.046, rz: 0.052 },
      { x: -0.24, y:  0.86, rx: 0.060, ry: 0.038, rz: 0.048 },
      { x:  0.25, y:  0.98, rx: 0.064, ry: 0.042, rz: 0.052 },
      { x: -0.26, y:  1.24, rx: 0.058, ry: 0.036, rz: 0.046 },
      { x:  0.22, y:  1.34, rx: 0.062, ry: 0.040, rz: 0.048 },
    ];
    gorgeRocks.forEach((r, i) => {
      const geo = makeStratifiedRockGeo(r.rx, r.ry, r.rz, 400 + i * 23);
      const rg = new Group();
      const m = new Mesh(geo, this.archMats.rock);
      rg.add(m, addInkEdges(m, 34, this.archMats.inkLine));
      this.scene.add(rg);
      this.periodicItems.push({ object: rg, x: r.x, y: r.y, baseY: mountainHeight(r.x, r.y) + r.ry * 0.14, yaw: i * 1.1 });
    });
  }

  /**
   * Asymmetrical Layered Red Maple Groves + Graceful Painterly Foreground Framing Boughs:
   * - Varied heights & spatial occlusion (ZERO mechanical left-right mirror symmetry!)
   * - Keeps central sightline cleanly open so the High-Detail Shrine, Torii, Lanterns & Moon Pond shine!
   */
  _buildEnclosingMapleForest() {
    const specs = [
      // Upper backdrop maples framing the elevated mountain shrine asymmetrically
      { x: -0.34, y: -0.49, scale: 1.46, seed: 501, leanAngle:  0.48, posture: 'tall' },
      { x:  0.37, y: -0.45, scale: 1.32, seed: 502, leanAngle:  2.55, posture: 'tall' },
      { x: -0.50, y: -0.35, scale: 1.50, seed: 503, leanAngle:  0.18, posture: 'foreground_frame' },
      { x:  0.52, y: -0.39, scale: 1.40, seed: 504, leanAngle:  2.88, posture: 'tall' },
      // Mid-corridor asymmetrical framing maples (with foreground_frame boughs reaching gracefully inward!)
      { x: -0.39, y: -0.16, scale: 1.44, seed: 506, leanAngle:  0.12, posture: 'overhang' },
      { x:  0.41, y: -0.20, scale: 1.36, seed: 507, leanAngle:  3.02, posture: 'overhang' },
      { x: -0.52, y: -0.04, scale: 1.48, seed: 508, leanAngle:  0.06, posture: 'tall' },
      { x:  0.53, y: -0.08, scale: 1.46, seed: 509, leanAngle:  3.08, posture: 'foreground_frame' },
      { x: -0.38, y:  0.10, scale: 1.34, seed: 510, leanAngle:  0.30, posture: 'overhang' },
      { x:  0.42, y:  0.07, scale: 1.42, seed: 511, leanAngle:  2.80, posture: 'overhang' },
      { x: -0.55, y:  0.18, scale: 1.46, seed: 512, leanAngle:  0.08, posture: 'tall' },
      { x:  0.56, y:  0.19, scale: 1.38, seed: 513, leanAngle:  3.04, posture: 'tall' },
      // Lower pond-flanking maples (asymmetrical canopy heights casting crimson reflection on pond!)
      { x: -0.45, y:  0.35, scale: 1.44, seed: 514, leanAngle: -0.08, posture: 'foreground_frame' },
      { x:  0.48, y:  0.38, scale: 1.34, seed: 515, leanAngle:  3.22, posture: 'overhang' },
      { x: -0.43, y:  0.57, scale: 1.30, seed: 516, leanAngle: -0.38, posture: 'framing' },
      { x:  0.45, y:  0.54, scale: 1.36, seed: 517, leanAngle:  3.48, posture: 'framing' },
      // Upper mountain maple gorge & lower approach groves (seamless scenic scroll!)
      { x: -0.36, y: -0.78, scale: 1.42, seed: 520, leanAngle:  0.22, posture: 'overhang' },
      { x:  0.34, y: -0.84, scale: 1.36, seed: 521, leanAngle:  2.85, posture: 'tall' },
      { x: -0.46, y: -1.04, scale: 1.48, seed: 522, leanAngle:  0.14, posture: 'tall' },
      { x:  0.38, y: -1.14, scale: 1.40, seed: 523, leanAngle:  2.96, posture: 'overhang' },
      { x: -0.34, y: -1.34, scale: 1.36, seed: 524, leanAngle:  0.28, posture: 'framing' },
      { x:  0.44, y: -1.40, scale: 1.44, seed: 525, leanAngle:  2.90, posture: 'tall' },
      { x: -0.36, y:  0.84, scale: 1.38, seed: 526, leanAngle:  0.18, posture: 'overhang' },
      { x:  0.38, y:  0.88, scale: 1.42, seed: 527, leanAngle:  2.95, posture: 'overhang' },
      { x: -0.44, y:  1.16, scale: 1.46, seed: 528, leanAngle:  0.12, posture: 'tall' },
      { x:  0.36, y:  1.22, scale: 1.34, seed: 529, leanAngle:  2.88, posture: 'framing' },
    ];

    for (const t of specs) {
      if (moonPondSDF(t.x, t.y) < 0.045) continue;
      const built = buildMapleTree({
        scale: t.scale,
        seed: t.seed,
        leanAngle: t.leanAngle,
        posture: t.posture,
        materials: this.botMats,
      });
      const baseY = mountainHeight(t.x, t.y) - 0.008;
      this.scene.add(built.group);
      this.periodicItems.push({ object: built.group, x: t.x, y: t.y, baseY, yaw: 0 });
      const treeEntry = {
        group: built.group,
        canopyGroup: built.canopyGroup,
        phase: (t.seed % 19) * 0.45,
        shakeAmp: 0,
        shakeTime: 0,
      };
      built.group.traverse((o) => { if (o.isMesh) o.userData.autumnMaple = treeEntry; });
      this.mapleTrees.push(treeEntry);
    }
  }

  /**
   * Quiet Mountain Deer (小鹿) occasionally strolling gracefully across the lower stone steps & shore!
   */
  _buildMountainDeer() {
    const deer = new Group();
    const shadow = new Mesh(new PlaneGeometry(0.056, 0.042), this.botMats.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.0014;
    deer.add(shadow);

    const bodyPivot = new Group();
    deer.add(bodyPivot);

    const body = new Mesh(new SphereGeometry(0.0108, 10, 8), this.deerMats.coat);
    body.scale.set(0.74, 0.80, 1.68);
    body.position.set(0, 0.025, 0);
    bodyPivot.add(body);

    const tail = new Mesh(new SphereGeometry(0.0032, 6, 5), this.deerMats.whiteTail);
    tail.position.set(0, 0.028, -0.017);
    bodyPivot.add(tail);

    const legs = [];
    for (const [lx, lz] of [[-0.0044, 0.010], [0.0044, 0.010], [-0.0044, -0.010], [0.0044, -0.010]]) {
      const legPivot = new Group();
      legPivot.position.set(lx, 0.021, lz);
      const leg = new Mesh(new CylinderGeometry(0.0015, 0.0011, 0.021, 6), this.deerMats.dark);
      leg.position.y = -0.0105;
      legPivot.add(leg);
      bodyPivot.add(legPivot);
      legs.push(legPivot);
    }

    const headPivot = new Group();
    headPivot.position.set(0, 0.032, 0.012);
    const neck = new Mesh(new CylinderGeometry(0.0030, 0.0044, 0.018, 8), this.deerMats.coat);
    neck.position.set(0, 0.006, 0.002);
    neck.rotation.x = 0.32;
    const head = new Mesh(new SphereGeometry(0.0045, 8, 6), this.deerMats.coat);
    head.scale.set(0.80, 0.76, 1.40);
    head.position.set(0, 0.015, 0.008);
    headPivot.add(neck, head);

    for (const side of [-1, 1]) {
      const ear = new Mesh(new SphereGeometry(0.0020, 6, 5), this.deerMats.coat);
      ear.scale.set(0.55, 1.35, 0.65);
      ear.position.set(side * 0.0038, 0.019, 0.004);
      ear.rotation.z = -side * 0.45;
      const curve = new CatmullRomCurve3([
        new Vector3(side * 0.0018, 0.018, 0.006),
        new Vector3(side * 0.0075, 0.027, 0.003),
        new Vector3(side * 0.0115, 0.034, 0.007),
      ]);
      headPivot.add(ear, new Mesh(new TubeGeometry(curve, 6, 0.0008, 4, false), this.deerMats.dark));
    }
    bodyPivot.add(headPivot);

    this.deer = {
      group: deer,
      bodyPivot,
      headPivot,
      legs,
      // Quiet cyclic stroll along lower steps edge (-0.26 -> +0.16) pausing gracefully by the mossy shore
      cycleLen: 26.0,
    };
    this.scene.add(deer);
  }

  /**
   * Real 5-Lobed Palmate Momiji Falling Leaves gently rotating on night wind (ZERO star-dot particles!).
   */
  _buildFallingMomijiLeaves() {
    const count = 135;
    const rng = mulberry32(9904);
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const scaleMul = (typeof window !== 'undefined' && window.innerWidth < 680) ? 0.80 : 1.0;

    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (rng() - 0.5) * 1.25;
      pos[i * 3 + 1] = 0.04 + rng() * 0.46;
      pos[i * 3 + 2] = (rng() - 0.5) * 1.20;
      const isHero = rng() > 0.72;
      seeds[i * 4 + 0] = (isHero ? (10.5 + rng() * 4.5) : (6.5 + rng() * 3.8)) * scaleMul;
      seeds[i * 4 + 1] = 0.026 + rng() * 0.022;
      seeds[i * 4 + 2] = rng() * Math.PI * 2;
      seeds[i * 4 + 3] = rng();
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seeds, 4));

    this.leafMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: this.sharedUniforms.uTime,
        uLanterns: this.sharedUniforms.uLanterns,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */`
        attribute vec4 aSeed;
        uniform float uTime, uPixelRatio;
        varying float vPhase, vTint, vAlpha;
        varying vec3 vWorld;
        void main() {
          vec3 p = position;
          float life = fract(p.y * 2.1 + uTime * aSeed.y);
          float fallY = mix(0.48, 0.02, life);
          float sway = sin(uTime * (0.78 + aSeed.w * 0.55) + aSeed.z) * 0.055;
          p.x += sway + life * 0.055;
          p.y = fallY;
          p.z += cos(uTime * 0.65 + aSeed.z * 1.4) * 0.036 + life * 0.04;

          vWorld = p;
          vPhase = uTime * (1.15 + aSeed.w * 1.15) + aSeed.z;
          vTint = aSeed.w;
          vAlpha = smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.84, 1.0, life));

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSeed.x * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec4 uLanterns[${MAX_LANTERNS}];
        varying float vPhase, vTint, vAlpha;
        varying vec3 vWorld;
        void main() {
          vec2 uv = gl_PointCoord * 2.0 - 1.0;
          float c = cos(vPhase), s = sin(vPhase);
          vec2 q = mat2(c, -s, s, c) * uv;
          q.x /= (0.50 + 0.50 * abs(cos(vPhase * 0.68)));

          float r = length(q);
          float ang = atan(q.y, q.x);
          float palm = 0.44 + 0.44 * pow(max(0.0, cos((ang - 1.5708) * 2.5)), 1.65);
          float tipReach = palm * (0.62 + 0.38 * smoothstep(-0.3, 0.9, sin(ang)));
          float stem = smoothstep(0.09, 0.03, abs(q.x)) * step(q.y, -0.15) * step(-0.85, q.y);
          float leaf = max(1.0 - smoothstep(tipReach - 0.10, tipReach + 0.04, r), stem * 0.9);
          if (leaf < 0.16) discard;

          // Exact V5 maple palette (#70262F -> #AB292C -> #D94730)
          vec3 darkMaple = vec3(0.439, 0.149, 0.184);
          vec3 richCrim  = vec3(0.671, 0.161, 0.173);
          vec3 scarlet   = vec3(0.851, 0.278, 0.188);
          vec3 col = mix(darkMaple, mix(richCrim, scarlet, smoothstep(0.55, 0.95, vTint)), smoothstep(0.12, 0.72, vTint));

          float lanternHit = 0.0;
          for (int i = 0; i < ${MAX_LANTERNS}; i++) {
            vec4 L = uLanterns[i];
            if (L.w <= 0.01) continue;
            float d2 = dot(vWorld.xz - L.xy, vWorld.xz - L.xy);
            lanternHit += exp(-d2 / 0.024) * L.w;
          }
          col *= (0.54 + 0.34 * smoothstep(0.05, 0.40, vWorld.y) + clamp(lanternHit, 0.0, 1.0) * 0.68);
          float rim = smoothstep(tipReach - 0.16, tipReach - 0.02, r);
          col = mix(col, vec3(0.14, 0.05, 0.08), rim * 0.48);

          gl_FragColor = vec4(col, leaf * vAlpha * 0.90);
          #include <colorspace_fragment>
        }
      `,
    });

    const pts = new Points(geo, this.leafMat);
    pts.renderOrder = 30;
    this.scene.add(pts);
  }

  /**
   * Restrained Forest Fireflies (林间若隐若现的萤火虫 — quiet, delicate, organic pulse!).
   */
  _buildForestFireflies() {
    const count = 22;
    const rng = mulberry32(9971);
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      // Hover quietly among flanking maple groves & mossy shoreline rocks
      const side = i % 2 === 0 ? -1 : 1;
      pos[i * 3 + 0] = side * (0.16 + rng() * 0.34);
      pos[i * 3 + 1] = 0.045 + rng() * 0.14;
      pos[i * 3 + 2] = -0.45 + rng() * 1.05;
      seeds[i * 4 + 0] = 3.2 + rng() * 2.4;
      seeds[i * 4 + 1] = 0.35 + rng() * 0.45;
      seeds[i * 4 + 2] = rng() * Math.PI * 2;
      seeds[i * 4 + 3] = 0.5 + rng() * 0.6;
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seeds, 4));

    this.fireflyMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: this.sharedUniforms.uTime,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */`
        attribute vec4 aSeed;
        uniform float uTime, uPixelRatio;
        varying float vPulse;
        void main() {
          vec3 p = position;
          float t = uTime * aSeed.y + aSeed.z;
          p.x += sin(t * 1.1) * 0.028;
          p.y += sin(t * 1.7 + 1.3) * 0.016;
          p.z += cos(t * 0.85) * 0.026;
          float wave = 0.5 + 0.5 * sin(uTime * aSeed.w + aSeed.z * 2.1);
          vPulse = pow(wave, 2.8);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSeed.x * (0.65 + 0.45 * vPulse) * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */`
        varying float vPulse;
        void main() {
          float d = length(gl_PointCoord * 2.0 - 1.0);
          if (d > 1.0) discard;
          float core = exp(-d * d * 5.2);
          vec3 col = mix(vec3(0.76, 0.84, 0.42), vec3(1.0, 0.94, 0.68), core);
          gl_FragColor = vec4(col, core * vPulse * 0.72);
          #include <colorspace_fragment>
        }
      `,
    });

    const fireflies = new Points(geo, this.fireflyMat);
    fireflies.renderOrder = 32;
    this.scene.add(fireflies);

    // Interactive summoned firefly swarm (萤火流光 — awakened on shrine/torii tap, hold, or wind gust)
    this.shideGust = 0;
    const bCount = 32;
    this.burstFlies = Array.from({ length: bCount }, () => ({
      active: false, x: 0, y: -5, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 3.5, phase: Math.random() * Math.PI * 2,
    }));
    const bPos = new Float32Array(bCount * 3);
    const bAlpha = new Float32Array(bCount);
    this.burstFlyGeo = new BufferGeometry();
    this.burstFlyGeo.setAttribute('position', new BufferAttribute(bPos, 3));
    this.burstFlyGeo.setAttribute('aAlpha', new BufferAttribute(bAlpha, 1));
    const bMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (5.2 + 3.2 * aAlpha) * uPixelRatio;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          float d = length(gl_PointCoord * 2.0 - 1.0);
          if (d > 1.0) discard;
          float core = exp(-d * d * 4.4);
          vec3 col = mix(vec3(0.76, 0.90, 0.44), vec3(1.0, 0.96, 0.72), core);
          gl_FragColor = vec4(col, core * vAlpha * 0.92);
          #include <colorspace_fragment>
        }
      `,
    });
    const burstPts = new Points(this.burstFlyGeo, bMat);
    burstPts.renderOrder = 34;
    burstPts.frustumCulled = false;
    this.scene.add(burstPts);

    // Interactive Floating Paper Water-Lantern Pool (灯籠流し — launched when tapping the moonlit pond!)
    this.waterLanterns = [];
    this.waterLanternCursor = 0;
    const baseMat = createShrineMoonlitMaterial(0x3a261c, this.sharedUniforms, { moonRim: 0.2, lanternGain: 0.8 });
    const paperMat = new ShaderMaterial({
      transparent: true,
      uniforms: { uTime: this.sharedUniforms.uTime },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv; uniform float uTime;
        void main() {
          float flick = 0.90 + 0.10 * sin(uTime * 5.2 + vUv.x * 6.0);
          vec3 c = mix(vec3(0.95, 0.62, 0.24), vec3(1.0, 0.92, 0.70), smoothstep(0.15, 0.85, 1.0 - abs(vUv.y - 0.48) * 1.6));
          gl_FragColor = vec4(c * flick, 0.94);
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
          float g = exp(-d * d * 4.5);
          gl_FragColor = vec4(1.0, 0.72, 0.34, g * 0.42);
          #include <colorspace_fragment>
        }
      `,
    });
    for (let i = 0; i < 6; i++) {
      const lg = new Group();
      const tray = new Mesh(new BoxGeometry(0.022, 0.0032, 0.022), baseMat);
      tray.position.y = 0.0018;
      const body = new Mesh(new BoxGeometry(0.015, 0.018, 0.015), paperMat);
      body.position.y = 0.012;
      const halo = new Mesh(new PlaneGeometry(0.072, 0.072), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.0012;
      lg.add(halo, tray, body);
      lg.visible = false;
      this.scene.add(lg);
      this.waterLanterns.push({ group: lg, active: false, lx: 0, ly: 0, vx: 0, vy: 0, age: 0, phase: i * 1.2 });
    }
  }

  _spawnFireflyBurst(origin, count = 10) {
    let n = 0;
    for (const f of this.burstFlies) {
      if (n >= count) break;
      if (!f.active || f.age > f.life * 0.72) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.025 + Math.random() * 0.055;
        f.active = true;
        f.x = origin.x + (Math.random() - 0.5) * 0.05;
        f.y = Math.max(0.035, (origin.y ?? 0.04) + Math.random() * 0.04);
        f.z = origin.z + (Math.random() - 0.5) * 0.05;
        f.vx = Math.cos(ang) * spd;
        f.vy = 0.018 + Math.random() * 0.032;
        f.vz = Math.sin(ang) * spd;
        f.age = 0;
        f.life = 2.6 + Math.random() * 1.8;
        n++;
      }
    }
  }

  _spawnWaterLantern(worldX, worldZ) {
    const [lx, ly] = this._worldToLocalPond(worldX, worldZ);
    if (moonPondSDF(lx, ly) >= -0.015) return;
    const wl = this.waterLanterns[this.waterLanternCursor];
    this.waterLanternCursor = (this.waterLanternCursor + 1) % this.waterLanterns.length;
    wl.active = true;
    wl.lx = lx;
    wl.ly = ly;
    wl.vx = (Math.random() - 0.5) * 0.010;
    wl.vy = -0.004 + (Math.random() - 0.5) * 0.008;
    wl.age = 0;
    wl.group.visible = true;
  }

  _syncPeriodic() {
    // 1. Seamless tiled periodic mountain terrain strips
    const zA = groundZ(0, this.scroll, AUTUMN_PERIOD);
    const zB = zA >= 0 ? zA - AUTUMN_PERIOD : zA + AUTUMN_PERIOD;
    this.terrainStrips[0].position.set(0, 0, zA);
    this.terrainStrips[1].position.set(0, 0, zB);

    // 2. All periodic architecture, rocks, steps, trees, pond & lanterns
    for (const item of this.periodicItems) {
      item.object.position.set(item.x, item.baseY, groundZ(item.y, this.scroll, AUTUMN_PERIOD));
      item.object.rotation.y = item.yaw;
    }

    // 3. Update world Z of lanterns for shader lighting
    for (const l of this.lanterns) {
      l.worldZ = groundZ(l.y0, this.scroll, AUTUMN_PERIOD);
    }

    // 4. Gently bobbing floating Momiji leaves locked to the moving pond surface
    for (const fl of this.floatingLeaves) {
      const fx = fl.x0 + Math.sin(this.elapsed * 0.35 + fl.phase) * fl.driftR;
      const fy = fl.y0 + Math.cos(this.elapsed * 0.28 + fl.phase) * fl.driftR * 0.75;
      fl.mesh.position.set(fx, 0.0056, groundZ(fy, this.scroll, AUTUMN_PERIOD));
      fl.mesh.rotation.y = fl.rot0 + Math.sin(this.elapsed * 0.42 + fl.phase) * 0.25;
    }

    // 5. Mountain deer occasionally stepping across the mossy lower steps & pausing quietly by the pond
    if (this.deer) {
      const d = this.deer;
      const cyc = (this.elapsed % d.cycleLen) / d.cycleLen;
      // Pause calmly at left mossy shore (0..0.48), slowly cross steps (0.48..0.72), pause on right (0.72..0.88), return softly
      let u = 0;
      let walking = false;
      let dir = 1;
      if (cyc < 0.45) {
        u = 0.0;
      } else if (cyc < 0.72) {
        const s = (cyc - 0.45) / 0.27;
        u = s * s * (3 - 2 * s);
        walking = true;
        dir = 1;
      } else if (cyc < 0.84) {
        u = 1.0;
      } else {
        const s = (cyc - 0.84) / 0.16;
        u = 1.0 - s * s * (3 - 2 * s);
        walking = true;
        dir = -1;
      }
      const dx = -0.27 + u * 0.49;
      const dy = 0.24 - Math.sin(u * Math.PI) * 0.11;
      const dh = mountainHeight(dx, dy);
      d.group.position.set(dx, dh, groundZ(dy, this.scroll, AUTUMN_PERIOD));
      const targetYaw = walking ? (dir > 0 ? 1.48 : -1.66) : (u < 0.5 ? 1.12 : -1.25);
      d.group.rotation.y = targetYaw + Math.sin(this.elapsed * 0.4) * 0.04;
      d.headPivot.rotation.y = walking ? 0 : Math.sin(this.elapsed * 0.72) * 0.22;
      d.headPivot.rotation.x = walking ? 0.08 : Math.max(0, Math.sin(this.elapsed * 0.38)) * 0.24;

      const stride = walking ? Math.sin(this.elapsed * 5.6) * 0.34 : 0;
      d.legs[0].rotation.x = stride;
      d.legs[1].rotation.x = -stride;
      d.legs[2].rotation.x = -stride * 0.85;
      d.legs[3].rotation.x = stride * 0.85;
      d.bodyPivot.position.y = walking ? Math.abs(Math.sin(this.elapsed * 5.6)) * 0.0016 : 0;
    }
  }

  _syncLanternUniforms() {
    for (let i = 0; i < MAX_LANTERNS; i++) {
      const l = this.lanterns[i];
      if (!l) continue;
      const flicker = l.lit ? (0.95 + 0.05 * Math.sin(this.elapsed * 4.8 + l.phase)) : 0.0;
      l.intensity += ((l.lit ? 1.0 : 0.0) - l.intensity) * 0.16;
      const val = l.intensity * flicker;
      this.lanternUniforms[i].set(l.x, l.worldZ, l.baseY + l.fireOffsetY, val);
      l.haloMat.opacity = val * 0.56;
    }
  }

  _notifyLightRatio() {
    if (!this.onLightRatioChange || !this.lanterns.length) return;
    const litCount = this.lanterns.filter((l) => l.lit).length;
    this.onLightRatioChange(litCount / this.lanterns.length);
  }

  _worldToLocalPond(wx, wz) {
    return [wx, wrapLocalZ(wz - this.scroll)];
  }

  _spawnRippleWorld(wx, wz, strength = 1.0) {
    const [lx, ly] = this._worldToLocalPond(wx, wz);
    this.ripples[this.rippleCursor].set(lx, ly, this.elapsed, strength);
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
  }

  onTap(ground, raycaster) {
    if (!ground || !raycaster) return;
    const hits = raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      if (h.object.userData.autumnLantern) {
        const l = h.object.userData.autumnLantern;
        l.lit = !l.lit;
        l.fireMat.uniforms.uEmissiveStrength.value = l.lit ? 0.82 : 0.0;
        l.fireMat.uniforms.uBase.value.set(
          l.lit ? 1.0 : 0.23,
          l.lit ? 0.82 : 0.28,
          l.lit ? 0.52 : 0.35
        );
        this.audio?.playWindowLight?.(l.lit);
        this._notifyLightRatio();
        return;
      }
      if (h.object.userData.autumnLandmark) {
        this.shideGust = 1.5;
        this._spawnFireflyBurst(h.point.clone().add(new Vector3(0, 0.05, 0)), 14);
        this.audio?.playTempleBell?.(h.object.userData.autumnLandmark === 'shrine' ? 0.92 : 1.06);
        return;
      }
      if (h.object.userData.autumnMaple) {
        const t = h.object.userData.autumnMaple;
        t.shakeAmp = 0.075;
        t.shakeTime = 0;
        this._spawnFireflyBurst(h.point.clone().add(new Vector3(0, 0.04, 0)), 8);
        this.audio?.playSakuraGust?.();
        return;
      }
      if (h.object.userData.autumnPond) {
        const [lx, ly] = this._worldToLocalPond(h.point.x, h.point.z);
        if (moonPondSDF(lx, ly) < 0.01) {
          this._spawnRippleWorld(h.point.x, h.point.z, 1.32);
          this._spawnWaterLantern(h.point.x, h.point.z);
          this.audio?.playWaterRipple?.(0.94);
          return;
        }
      }
    }
    const [gx, gy] = this._worldToLocalPond(ground.x, ground.z);
    if (moonPondSDF(gx, gy) < 0.02) {
      this._spawnRippleWorld(ground.x, ground.z, 1.25);
      this._spawnWaterLantern(ground.x, ground.z);
      this.audio?.playWaterRipple?.(0.94);
    }
  }

  onDragStart(ground) {
    if (!ground) return;
    const [gx, gy] = this._worldToLocalPond(ground.x, ground.z);
    if (moonPondSDF(gx, gy) < 0.02) {
      this._spawnRippleWorld(ground.x, ground.z, 1.10);
      this.lastDrag = ground.clone();
    }
  }

  onDrag(ground) {
    if (!ground) return;
    const [gx, gy] = this._worldToLocalPond(ground.x, ground.z);
    if (moonPondSDF(gx, gy) >= 0.02) return;
    if (!this.lastDrag || this.lastDrag.distanceTo(ground) > 0.045) {
      this._spawnRippleWorld(ground.x, ground.z, 0.96);
      this.lastDrag = ground.clone();
    }
  }

  onHold(ground, holdSec) {
    if (!ground) return;
    // Summon glowing golden-emerald forest fireflies spiraling gently around cursor
    this._spawnFireflyBurst(new Vector3(ground.x, 0.05, ground.z), 4);
    if (holdSec < 0.42) this.audio?.playSoftBell?.(784);
  }

  onHoldRelease(ground) {
    if (!ground) return;
    this._spawnFireflyBurst(new Vector3(ground.x, 0.06, ground.z), 12);
    this.shideGust = Math.max(this.shideGust, 0.9);
    this.audio?.playTempleBell?.(1.04);
  }

  triggerWindGust(strength = 1.0) {
    this.shideGust = Math.max(this.shideGust, 1.5 * strength);
    for (const t of this.mapleTrees) {
      t.shakeAmp = Math.max(t.shakeAmp ?? 0, 0.072 * strength);
      t.shakeTime = 0;
    }
    this._spawnFireflyBurst(new Vector3(0, 0.07, 0.08), 16);
  }

  onHover(ground, raycaster) {
    if (!ground || !raycaster) return false;
    const [gx, gy] = this._worldToLocalPond(ground.x, ground.z);
    if (moonPondSDF(gx, gy) < 0.02) return true;
    const hits = raycaster.intersectObjects(this.scene.children, true);
    return hits.some((h) => Boolean(h.object.userData.autumnLantern || h.object.userData.autumnLandmark || h.object.userData.autumnMaple));
  }

  update(dt) {
    super.update(dt);
    if (this.scrollEnabled) {
      this.scroll = (this.scroll + dt * AUTUMN_SCROLL_SPEED) % AUTUMN_PERIOD;
    }
    this.sharedUniforms.uTime.value = this.elapsed;
    this.shideGust = Math.max(0, (this.shideGust ?? 0) - dt * 0.95);

    this._syncPeriodic();
    this._syncLanternUniforms();

    // Subtle organic night breeze + interactive shake across maple canopies
    for (const t of this.mapleTrees) {
      let shake = 0;
      if (t.shakeAmp > 0.001) {
        t.shakeTime += dt;
        t.shakeAmp *= Math.exp(-dt * 2.4);
        shake = Math.sin(t.shakeTime * 15.0) * t.shakeAmp;
      }
      const sway = Math.sin(this.elapsed * 0.88 + t.phase) * 0.022 + Math.cos(this.elapsed * 0.48 + t.phase * 1.4) * 0.011 + shake;
      t.canopyGroup.rotation.z = sway;
      t.canopyGroup.rotation.x = sway * 0.50;
    }

    // Gently fluttering sacred shrine & Torii white paper shide streamers (紙垂)
    const gustAmp = 1 + (this.shideGust ?? 0) * 1.3;
    for (const sh of this.shideList) {
      sh.node.rotation.z = (Math.sin(this.elapsed * 1.85 + sh.phase) * 0.14 + Math.sin(this.elapsed * 3.1 + sh.phase) * 0.04) * gustAmp;
      sh.node.rotation.x = Math.cos(this.elapsed * 1.35 + sh.phase) * 0.08 * gustAmp;
    }

    // Update summoned glowing fireflies
    if (this.burstFlies) {
      const posArr = this.burstFlyGeo.attributes.position.array;
      const alphaArr = this.burstFlyGeo.attributes.aAlpha.array;
      let dirty = false;
      for (let i = 0; i < this.burstFlies.length; i++) {
        const f = this.burstFlies[i];
        if (!f.active) continue;
        dirty = true;
        f.age += dt;
        if (f.age >= f.life) {
          f.active = false;
          alphaArr[i] = 0;
          continue;
        }
        const t = f.age / f.life;
        f.x += (f.vx + Math.sin(this.elapsed * 2.8 + f.phase) * 0.018) * dt;
        f.y += (f.vy * (1 - t * 0.7) + Math.cos(this.elapsed * 3.4 + f.phase) * 0.010) * dt;
        f.z += (f.vz + Math.cos(this.elapsed * 2.2 + f.phase) * 0.018) * dt;
        posArr[i * 3 + 0] = f.x;
        posArr[i * 3 + 1] = f.y;
        posArr[i * 3 + 2] = f.z;
        alphaArr[i] = Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(this.elapsed * 6.0 + f.phase));
      }
      if (dirty) {
        this.burstFlyGeo.attributes.position.needsUpdate = true;
        this.burstFlyGeo.attributes.aAlpha.needsUpdate = true;
      }
    }

    // Update floating paper water-lanterns (灯籠流し) drifting smoothly across the moon pond
    if (this.waterLanterns) {
      for (const wl of this.waterLanterns) {
        if (!wl.active) continue;
        wl.age += dt;
        if (wl.age > 24) {
          wl.active = false;
          wl.group.visible = false;
          continue;
        }
        const nx = wl.lx + wl.vx * dt;
        const ny = wl.ly + wl.vy * dt;
        if (moonPondSDF(nx, ny) < -0.025) {
          wl.lx = nx;
          wl.ly = ny;
        } else {
          wl.vx *= -0.7;
          wl.vy *= -0.7;
        }
        const wz = groundZ(wl.ly, this.scroll, AUTUMN_PERIOD);
        const fade = Math.min(1, wl.age * 2.2) * Math.min(1, (24 - wl.age) * 0.4);
        wl.group.position.set(wl.lx, 0.0052 + Math.sin(this.elapsed * 2.4 + wl.phase) * 0.0012, wz);
        wl.group.rotation.y = wl.phase + Math.sin(this.elapsed * 0.8 + wl.phase) * 0.16;
        wl.group.scale.setScalar(0.85 + 0.15 * fade);
        wl.group.visible = Math.abs(wz) < 0.72;
      }
    }
  }
}
