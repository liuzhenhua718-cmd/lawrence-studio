import * as THREE from '../vendor/three.module.js';
import {
  loadSpatialActPack,
  createSpatialRelightMaterial,
} from './spatial_reconstruct.js?v=68';
import {
  createCameraProjectionMaterial,
  createFeatheredPropMaterial,
  createDetectiveMaterial,
  createWetReflectionMaterial,
  createRainMaterial,
  createRainSplashMaterial,
  createSteamMaterial,
  createLampGlowMaterial,
  createFlashlightConeMaterial,
  createSearchlightMaterial,
  createNoirPropMaterial,
  createLightningBoltMaterial,
  RAIN_LENS_GLSL,
  updateRainLensDrops,
} from './shaders.js?v=67';
import {
  createArtDecoBladeSign,
  createElevatedDecoBridge,
  createSunburstTransom,
} from './deco_props.js';
import {
  createLeftAlleyClueTexture,
  createRightAlleyClueTexture,
} from './clues.js';
import { NoirAudioEngine } from './audio.js?v=65';
import { DecoReticleCursor } from './cursor.js?v=65';
import { buildAct1Scene } from './acts/act1_office.js?v=68';
import { buildAct4Scene } from './acts/act4_club.js?v=68';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dampFactor = (rate, dt) => 1 - Math.exp(-rate * dt);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function rainLensStrength(p) {
  return (0.6 * smoothstep(0.22, 0.245, p) + 0.2 * smoothstep(0.503, 0.547, p)) * (1 - smoothstep(0.781, 0.805, p));
}

function rayFromRefCam(refCam, u, vTop) {
  const ndcX = u * 2 - 1;
  const ndcY = 1 - vTop * 2;
  const p = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(refCam);
  const dir = p.sub(refCam.position).normalize();
  return { origin: refCam.position.clone(), dir };
}

function intersectY(ray, yVal) {
  const t = (yVal - ray.origin.y) / ray.dir.y;
  return ray.origin.clone().addScaledVector(ray.dir, t);
}

function intersectZ(ray, zVal) {
  const t = (zVal - ray.origin.z) / ray.dir.z;
  return ray.origin.clone().addScaledVector(ray.dir, t);
}

function createRainField({
  count = 1400,
  width = 12,
  depthStart = 2,
  depthEnd = -32,
  heightSpan = 16,
  baseWidth = 0.022,
  lenMin = 0.55,
  lenMax = 1.45,
}) {
  const positions = new Float32Array(count * 4 * 3);
  const quadUvs = new Float32Array(count * 4 * 2);
  const phases = new Float32Array(count * 4);
  const lens = new Float32Array(count * 4);
  const widths = new Float32Array(count * 4);
  const speeds = new Float32Array(count * 4);
  const indices = new Uint32Array(count * 6);
  const uvCorners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];

  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * width;
    const z = lerp(depthStart, depthEnd, Math.random());
    const phase = Math.random();
    const len = lerp(lenMin, lenMax, Math.random());
    const w = baseWidth * (0.65 + Math.random() * 0.95);
    const sp = 0.8 + Math.random() * 0.45;

    for (let k = 0; k < 4; k++) {
      const vi = i * 4 + k;
      positions[vi * 3 + 0] = x;
      positions[vi * 3 + 1] = 0;
      positions[vi * 3 + 2] = z;
      quadUvs[vi * 2 + 0] = uvCorners[k][0];
      quadUvs[vi * 2 + 1] = uvCorners[k][1];
      phases[vi] = phase;
      lens[vi] = len;
      widths[vi] = w;
      speeds[vi] = sp;
    }
    const b = i * 4;
    indices[i * 6 + 0] = b;
    indices[i * 6 + 1] = b + 2;
    indices[i * 6 + 2] = b + 1;
    indices[i * 6 + 3] = b + 1;
    indices[i * 6 + 4] = b + 2;
    indices[i * 6 + 5] = b + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aQuadUv', new THREE.BufferAttribute(quadUvs, 2));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aLen', new THREE.BufferAttribute(lens, 1));
  geo.setAttribute('aWidth', new THREE.BufferAttribute(widths, 1));
  geo.setAttribute('aSpeedScale', new THREE.BufferAttribute(speeds, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = createRainMaterial();
  mat.uniforms.uHeightSpan.value = heightSpan;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, material: mat };
}

function createRainSplashField({ count = 420, width = 8.0, depthStart = -1.5, depthEnd = -20.0, groundY }) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const bursts = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * width;
    const z = lerp(depthStart, depthEnd, Math.random());
    const y = groundY ? groundY(x, z) + 0.03 : 0.03;
    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    seeds[i] = Math.random();
    bursts[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aBurst', new THREE.BufferAttribute(bursts, 1));
  const mat = createRainSplashMaterial();
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 7;
  return { mesh: points, material: mat };
}

/**
 * Embedded 3D Art Deco Jazz Club Marquee ("THE VELVET HOUR") for Act II
 * Dark ink-patinated brass frame embedded firmly into the left skyscraper facade
 */
function createJazzMarquee() {
  const group = new THREE.Group();

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#120E0B';
  ctx.fillRect(0, 0, 512, 144);

  const grad = ctx.createLinearGradient(0, 0, 0, 144);
  grad.addColorStop(0, '#A5834B');
  grad.addColorStop(0.5, '#C9A769');
  grad.addColorStop(1, '#826334');
  ctx.fillStyle = grad;
  ctx.fillRect(14, 16, 484, 112);

  ctx.strokeStyle = '#16100A';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 22, 472, 100);
  ctx.strokeStyle = '#6A1F28';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 30, 456, 84);

  ctx.fillStyle = '#120D09';
  ctx.font = '700 32px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THE VELVET HOUR', 256, 62);
  ctx.fillStyle = '#6A1F28';
  ctx.font = '600 17px "Josefin Sans", sans-serif';
  ctx.fillText('J A Z Z   ·   C O C K T A I L S', 256, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const ironMat = new THREE.MeshBasicMaterial({ color: '#141112' });
  const signMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color('#BFA67B') });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.66, 2.45), [
    signMat,
    ironMat,
    ironMat,
    ironMat,
    signMat,
    ironMat,
  ]);
  group.add(box);

  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.09, 2.58),
    new THREE.MeshBasicMaterial({ color: '#6E5631' })
  );
  cornice.position.y = 0.37;
  group.add(cornice);

  const underGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.1),
    createLampGlowMaterial('#C5A36C', 0.36)
  );
  underGlow.rotation.x = Math.PI / 2;
  underGlow.position.set(0.18, -0.35, 0);
  group.add(underGlow);

  return { group, signMat, underGlow };
}

function createDetectiveRig(detectiveTex, {
  fogColor, fogDensity, reflectionOpacity = 0.44, aspect = null, reflectionTex = null, rainSheen = 0,
} = {}) {
  const group = new THREE.Group();
  const detH = 1.78;
  const imgW = detectiveTex?.image?.naturalWidth || detectiveTex?.image?.width;
  const imgH = detectiveTex?.image?.naturalHeight || detectiveTex?.image?.height;
  const detAspect = aspect || (imgW && imgH ? imgW / imgH : 391 / 1028);
  const detW = detH * detAspect;

  const geo = new THREE.PlaneGeometry(detW, detH, 6, 16);
  geo.translate(0, detH / 2, 0);
  const mat = createDetectiveMaterial(detectiveTex, { fogColor, fogDensity, rainSheen });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  group.add(mesh);

  const reflGeo = new THREE.PlaneGeometry(detW * 1.04, detH * 0.90);
  reflGeo.rotateX(-Math.PI / 2);
  reflGeo.translate(0, 0.012, detH * 0.44);
  const reflMat = createWetReflectionMaterial(reflectionTex || detectiveTex);
  reflMat.uniforms.uOpacity.value = reflectionOpacity;
  const reflMesh = new THREE.Mesh(reflGeo, reflMat);
  reflMesh.renderOrder = 2;
  group.add(reflMesh);

  return { group, mesh, mat, reflMat };
}

function createPropPlane(tex, width, height, {
  anchorBottom = true,
  flipX = false,
  opacity = 1.0,
  tint = '#B8C6D8',
  renderOrder = 3,
  depthWrite = true,
  noirMat = false,
  fogColor = new THREE.Color('#0B1729'),
  fogDensity = 0.015,
  rimColor = '#E6BE78',
  rimStrength = 0.52,
  groundBounce = 0.30,
  bottomAo = 0.45,
  rainSheen = 0.0,
  brassGlint = 0.0,
} = {}) {
  const geo = new THREE.PlaneGeometry(width, height);
  if (anchorBottom) geo.translate(0, height / 2, 0);
  if (flipX) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  }
  const mat = noirMat
    ? createNoirPropMaterial(tex, {
        tint,
        fogColor,
        fogDensity,
        rimColor,
        rimStrength,
        groundBounce,
        bottomAo,
        rainSheen,
        brassGlint,
      })
    : new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.08,
        depthWrite,
        opacity,
        color: new THREE.Color(tint),
        side: THREE.DoubleSide,
      });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = renderOrder;
  return mesh;
}

function createFeatheredWallProp(tex, width, height, { flipX = false, tint = '#78899C', featherBottom = 0.26, fogColor, fogDensity = 0.018 } = {}) {
  const geo = new THREE.PlaneGeometry(width, height);
  if (flipX) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  }
  const mat = createFeatheredPropMaterial(tex, { tint, featherBottom, fogColor, fogDensity });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  return mesh;
}

function createGroundedCarShadow(width = 3.2, depth = 1.4) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 64, 18, 128, 64, 120);
  g.addColorStop(0, 'rgba(3, 5, 10, 0.92)');
  g.addColorStop(0.65, 'rgba(4, 7, 14, 0.55)');
  g.addColorStop(1, 'rgba(4, 7, 14, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

export class MidnightEnigmaEngine {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.isScreenshotMode = this.params.get('screenshot') === '1';
    this.isReducedMotion =
      this.params.get('reducedMotion') === '1' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.initialP = this.params.has('p') ? clamp(parseFloat(this.params.get('p')) || 0, 0, 1) : 0;

    this.canvas = document.getElementById('cinema-stage');
    this.scrollTrack = document.getElementById('scroll-track');
    this.loaderEl = document.getElementById('stage-loader');
    this.hudHeader = document.getElementById('hud-header');
    this.actRail = document.getElementById('act-rail');
    this.whisperEl = document.getElementById('diegetic-whisper');
    this.clueCounterEl = document.getElementById('clue-status');
    this.coverOverlay = document.getElementById('opening-title');
    this.finaleOverlay = document.getElementById('finale-title');
    this.letterDialog = document.getElementById('letter-dialog');
    this.dossierDialog = document.getElementById('dossier-dialog');
    this.radioDialog = document.getElementById('radio-dialog');
    this.lockDialog = document.getElementById('lock-dialog');
    this.actToolBtn = document.getElementById('act-tool-btn');
    this.actToolLabel = document.getElementById('act-tool-label');

    this.audio = new NoirAudioEngine();
    this.reticle = new DecoReticleCursor({ disabled: this.isScreenshotMode || this.isReducedMotion });

    this.targetP = this.initialP;
    this.currentP = this.initialP;
    this.prevP = this.initialP;
    this.scrollVelocity = 0;
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0, active: false };
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    // Interactive state across all 4 acts
    this.doorOpenTarget = this.params.get('door') === 'open' ? 1.0 : 0.0;
    this.doorOpen = this.doorOpenTarget;
    this.discoveredClues = new Set();
    this.evidenceLog = new Map();
    this.investigationLog = {
      actSec: { 1: 0, 2: 0, 3: 0, 4: 0 },
      torchToggles: 0,
      reversedRecord: false,
      loopCount: 0,
    };
    this.act3FlashOn = true;
    this.act3RedLens = false;
    this.act3FlashBattery = 1.0;
    this.darkStareTimer = 0;
    this.doorUnlocked = this.params.get('door') === 'open';
    this.lockWheels = [0, 0, 0];
    this.deskLampOff = false;
    this.sedanHover = 0;
    this.lampHover = 0;
    this.selectedPinId = null;
    this.userStringPairs = [];
    this.deductionSolved = false;
    this.reverseSpinTimer = 0;
    this.recordSpeed = -2.8;
    this.fogDragActive = false;
    this.fogIntensity = 0;
    this.marqueeHover = 0;
    this.letterHover = 0;
    this.gramophoneHover = 0;

    this.caseFolderEl = document.getElementById('case-folder');
    this.breathFogEl = document.getElementById('breath-fog-layer');
    this.stingerEl = document.getElementById('act-stinger');
    this.stingerTitleEl = document.getElementById('act-stinger-title');
    this.stingerSubEl = document.getElementById('act-stinger-sub');
    this.lastStingerAct = 1;
    this.stingerTimer = null;
    this.lightningFlash = 0;
    this.lightningProgress = 1;
    this.lightningSeed = 1.7;
    this.lightningOffsetX = 0;
    this.lightningAge = 99;
    this.nextLightningAt = 2.4;
    this.thunderPlayed = true;
    this.userMuted = false;
    this.blindsClosed = false;
    this.blindsMix = 0;
    this.clickRippleTimer = 0;
    this.clickRipplePos = new THREE.Vector3(0, 0, -7.5);
    this.lampFlickerTimer = 0;
    this.cameraFlashTimer = 0;
    this.micPulseTimer = 0;
    this.pianoPulseTimer = 0;
    this.customWhisper = '';
    this.customWhisperTimer = 0;
    const v4Link = document.getElementById('v4-qa-link');
    if (v4Link && this.params.get('debug') === '1') v4Link.hidden = false;

    // Act IV Gramophone Finale state (3-tier sequential blackout -> overhead spotlight -> title card)
    this.finaleTriggered = this.params.get('finale') === '1';
    this.finaleTimer = this.finaleTriggered ? 4.0 : 0.0;

    this.raycaster = new THREE.Raycaster();
    this.mouseNdc = new THREE.Vector2(0, 0);

    this._initRenderer();
    this._bindEvents();
    this._boot();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: this.isScreenshotMode,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.autoClear = false;

    // Procedural Dark Deco Gold-and-Midnight Environment Map for gleaming PBR brass, obsidian & crystal!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#091122');
    const goldStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 2.2),
      new THREE.MeshBasicMaterial({ color: '#F5D28A', side: THREE.DoubleSide })
    );
    goldStrip.position.set(0, 6, -6);
    const goldStrip2 = goldStrip.clone();
    goldStrip2.position.set(6, 4, 4);
    goldStrip2.rotation.y = -Math.PI / 2;
    const crimsonBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 4),
      new THREE.MeshBasicMaterial({ color: '#7D222D', side: THREE.DoubleSide })
    );
    crimsonBounce.position.set(-6, 1, -4);
    crimsonBounce.rotation.y = Math.PI / 2;
    const steelSky = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshBasicMaterial({ color: '#27405E', side: THREE.DoubleSide })
    );
    steelSky.rotation.x = Math.PI / 2;
    steelSky.position.y = 10;
    envScene.add(goldStrip, goldStrip2, crimsonBounce, steelSky);
    this.decoEnvMap = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 62 : 48, aspect, 0.1, 140);

    // Orthographic overlay scene for the solid 3D Dark Deco Column Occlusion Wipe (Act II -> Act III)
    this.wipeScene = new THREE.Scene();
    this.wipeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    this.wipeCam.position.z = 2;

    // Subtle aperture mist veil strictly during the Act I window dive & Act III doorway entry
    this.transitionVeil = document.getElementById('aperture-veil');

    // 35mm Dark Deco Cinema Post-Process Pipeline (HalfFloat RT -> Tungsten Bloom + Film Halation + Wet Lens Raindrops + Filmic Grade)
    this._initPostProcess();
  }

  _initPostProcess() {
    const pr = this.renderer.getPixelRatio();
    const rw = Math.max(2, Math.round(window.innerWidth * pr));
    const rh = Math.max(2, Math.round(window.innerHeight * pr));
    const isWebGL2 = this.renderer.capabilities.isWebGL2;
    this.postRT = new THREE.WebGLRenderTarget(rw, rh, {
      type: isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tDiffuse: { value: this.postRT.texture },
        uResolution: { value: new THREE.Vector2(rw, rh) },
        uTime: { value: 0.0 },
        uRainLens: { value: 0.0 },
        uLensDrops: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
        uOpticBlur: { value: 0.0 },
        uReducedMotion: { value: this.isReducedMotion ? 1.0 : 0.0 },
        uHalationBoost: { value: 1.0 },
        uLightning: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform vec2 uResolution;
        uniform float uTime;
        uniform float uOpticBlur;
        uniform float uReducedMotion;
        uniform float uHalationBoost;
        uniform float uLightning;
        varying vec2 vUv;

        const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
        const vec3 TUNGSTEN = vec3(197.0, 163.0, 108.0) / 255.0;

        vec3 sceneSample(vec2 uv) {
          return max(texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb, vec3(0.0));
        }

        vec3 highlight(vec3 rgb) {
          float luma = dot(rgb, LUMA);
          const float threshold = 0.39;
          const float knee = 0.16;
          float soft = clamp(luma - threshold + knee, 0.0, 2.0 * knee);
          float excess = max(luma - threshold, soft * soft / (4.0 * knee));
          return rgb * (excess / max(luma, 0.0001)) / (1.0 + excess * 0.55);
        }

        float acesFit(float x) {
          return x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
        }

        vec3 filmShoulder(vec3 rgb) {
          float peak = max(rgb.r, max(rgb.g, rgb.b));
          const float start = 0.55;
          float shoulder = (acesFit(start + max(peak - start, 0.0) * 1.55) - acesFit(start))
            / (2.51 / 2.43 - acesFit(start));
          float rolledPeak = min(peak, start) + (1.0 - start) * shoulder;
          return rgb * (rolledPeak / max(peak, 0.0001));
        }

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        ${RAIN_LENS_GLSL}

        void main() {
          vec2 centered = vUv - 0.5;
          float dist2 = dot(centered, centered);

          vec2 lensOffset;
          float lensBlur, lensGlint;
          sampleRainLens(vUv, lensOffset, lensBlur, lensGlint);
          vec2 uv = vUv + lensOffset * uRainLens;

          // 2. Micro anamorphic chromatic aberration strictly at outer corners (center stays razor-sharp)
          vec2 ca = centered * dist2 * 0.0055;
          vec3 col;
          col.r = texture2D(tDiffuse, clamp(uv + ca, 0.001, 0.999)).r;
          col.g = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).g;
          col.b = texture2D(tDiffuse, clamp(uv - ca, 0.001, 0.999)).b;

          // 3. Fine detail before diffusion, with staggered radii for smooth highlight falloff.
          vec2 px = 1.0 / max(uResolution, vec2(1.0));
          vec3 localMean = (
            sceneSample(uv + vec2(px.x, 0.0)) + sceneSample(uv - vec2(px.x, 0.0))
            + sceneSample(uv + vec2(0.0, px.y)) + sceneSample(uv - vec2(0.0, px.y))
          ) * 0.25;
          float luminance = dot(max(col, vec3(0.0)), LUMA);
          float detail = clamp(luminance - dot(localMean, LUMA), -0.035, 0.035);
          col *= 1.0 + detail * 1.4 * smoothstep(0.025, 0.15, luminance)
            * (1.0 - smoothstep(0.45, 0.9, luminance)) * (1.0 - uOpticBlur);

          vec3 innerGlow = vec3(0.0);
          vec3 outerGlow = vec3(0.0);
          vec3 opticMean = vec3(0.0);
          float scale = clamp(uResolution.y / 900.0, 0.65, 2.0);
          float blurR = (3.4 + uOpticBlur * 7.5) * scale;
          float wideR = (10.0 + uOpticBlur * 10.0) * scale;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.78539816 + 0.3927;
            vec2 dir = vec2(cos(a), sin(a));
            float stagger = mod(float(i), 2.0);
            vec3 s1 = sceneSample(uv + dir * px * blurR * mix(0.65, 1.2, stagger));
            vec3 s2 = sceneSample(uv + vec2(-dir.y, dir.x) * px * wideR * mix(1.18, 0.72, stagger));
            innerGlow += highlight(s1) * mix(1.15, 0.85, stagger);
            outerGlow += highlight(s2) * mix(0.85, 1.15, stagger);
            opticMean += s1;
          }
          col = mix(col, opticMean * 0.125, max(uOpticBlur * 0.42, lensBlur * uRainLens * 0.34));
          col += (innerGlow * 0.052 + outerGlow * 0.019) * vec3(1.08, 0.91, 0.66) * uHalationBoost;
          col += dot(outerGlow, LUMA) * vec3(1.0, 0.28, 0.095) * (0.022 * uHalationBoost);
          col += vec3(0.035, 0.056, 0.10) * uLightning;

          // 4. Filmic shoulder + calibrated linear-to-display gamma lift (restores true golden highlights & readable dark drapes/wood without washing out blacks)
          col = max(col, vec3(0.0));
          col = filmShoulder(col * 1.12);
          col = pow(max(col, vec3(0.0)), vec3(0.64));
          float luma = dot(col, LUMA);
          // Subtle rich noir contrast anchor keeping pure obsidian blacks crisp
          col *= mix(0.86, 1.04, smoothstep(0.02, 0.24, luma));

          // 5. Restrained anamorphic lens vignette & subtle 35mm film grain (preserves edge curtains & wall relief)
          float vig = 1.0 - smoothstep(0.42, 0.96, dist2 * 1.25) * 0.14;
          col *= vig;
          float grain = hash21(gl_FragCoord.xy + fract(uTime * 14.0) * 19.0) - 0.5;
          col += grain * 0.012 * smoothstep(0.006, 0.12, luma);

          vec3 lensTint = mix(TUNGSTEN, vec3(0.76, 0.88, 1.0), 0.36 + 0.42 * uLightning);
          col += lensTint * lensGlint * uRainLens * (0.19 + 0.32 * uLightning);
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));
  }

  async _loadTextures() {
    const loader = new THREE.TextureLoader();
    const inlineMap = window.__INLINE_ASSETS__ || {};
    const loadOne = (url) =>
      new Promise((resolve, reject) => {
        loader.load(
          inlineMap[url] || url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    const entries = {
      act1Skyline: 'assets/layers/act1_skyline_bg.webp',
      act2Bg: 'assets/layers/act2_bg.webp',
      act3Bg: 'assets/layers/act3_bg.webp',
      act3Door: 'assets/layers/act3_door_leaf.webp',
      detective: 'assets/layers/detective_back.webp',
      detectiveClub: 'assets/layers/detective_club.webp',
      column: 'assets/layers/fg_deco_column.webp',
      sedan: 'assets/layers/fg_sedan_1936.webp',
      streetlamp: 'assets/layers/fg_streetlamp.webp',
      fireEscape: 'assets/layers/fg_fire_escape.webp',
      pedestrian: 'assets/layers/fg_pedestrian_umbrella.webp',
    };

    const keys = Object.keys(entries);
    const loaded = await Promise.all(keys.map((k) => loadOne(entries[k])));
    this.textures = {};
    keys.forEach((k, idx) => {
      this.textures[k] = loaded[idx];
    });
  }

  async _boot() {
    try {
      await this._loadTextures();
      // Load verified V4 Spatial Asset Packs for ALL 4 ACTS (DA3METRIC-LARGE + PlayBanana3 Screened Poisson + BG Fill)
      const [p1, p2, p3, p4] = await Promise.all([
        loadSpatialActPack('spatial/act1', this.renderer, { meshMaxDim: 220 }).catch(() => null),
        loadSpatialActPack('spatial/act2', this.renderer, { meshMaxDim: 260 }).catch(() => null),
        loadSpatialActPack('spatial/act3', this.renderer, { meshMaxDim: 280 }).catch(() => null),
        loadSpatialActPack('spatial/act4', this.renderer, { meshMaxDim: 260 }).catch(() => null),
      ]);
      this.act1SpatialPack = p1;
      this.act2SpatialPack = p2;
      this.act3SpatialPack = p3;
      this.act4SpatialPack = p4;

      // Load zero-green-fringe V4 RGBA props
      const tl = new THREE.TextureLoader();
      const loadPng = (url) =>
        new Promise((res) =>
          tl.load(
            url,
            (tx) => {
              tx.colorSpace = THREE.SRGBColorSpace;
              tx.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
              res(tx);
            },
            undefined,
            () => res(null)
          )
        );
      const [v4Office, v4Sedan, v4Lamp, v4Door, v4Det, v4Gram] = await Promise.all([
        loadPng('assets/props/office_frame.png'),
        loadPng('assets/props/sedan_1936.png'),
        loadPng('assets/props/streetlamp.png'),
        loadPng('spatial/act3/foreground/red_door.png'),
        loadPng('spatial/act3/foreground/detective_back.png'),
        loadPng('assets/props/gramophone.png'),
      ]);
      if (v4Office) this.textures.officeFrameV4 = v4Office;
      if (v4Sedan) this.textures.sedanV4 = v4Sedan;
      if (v4Lamp) this.textures.streetlampV4 = v4Lamp;
      if (v4Door) this.textures.act3DoorV4 = v4Door;
      if (v4Det) this.textures.detectiveV4 = v4Det;
      if (v4Gram) this.textures.gramophoneV4 = v4Gram;

      this.act1 = buildAct1Scene({
        textures: this.textures,
        act1SpatialPack: this.act1SpatialPack,
        createDetectiveRig,
      });
      this.act1.scene.environment = this.decoEnvMap;
      if (this.act2SpatialPack) {
        this._buildAct2SpatialV4Scene();
      } else {
        this._buildAct2Scene();
      }
      if (this.act3SpatialPack) {
        this._buildAct3SpatialV4Scene();
      } else {
        this._buildAct3Scene();
      }
      this.act4 = buildAct4Scene({
        textures: this.textures,
        act4SpatialPack: this.act4SpatialPack,
        createDetectiveRig,
      });
      this.act4.scene.environment = this.decoEnvMap;
      this._buildWipeColumn();
      this._initWatchAndFolder();

      this._syncScrollToP(this.initialP);
      this._update(0.016);
      this._render();

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      if (this.isScreenshotMode) {
        if (this.loaderEl) this.loaderEl.style.display = 'none';
        requestAnimationFrame(() => {
          this._update(0.016);
          this._render();
          requestAnimationFrame(() => {
            this._update(0.016);
            this._render();
            // Expose deterministic WCAG pixel-contrast bounding boxes per nano-banana-parallax QA spec
            window.__QA_TEXT_BOXES__ = [];
            ['#opening-title .cover-title', '#opening-title .cover-subtitle', '#finale-title .finale-wordmark', '#finale-title .finale-tagline', '#hud-header .brand-anchor'].forEach((sel) => {
              const el = document.querySelector(sel);
              if (!el) return;
              const cs = getComputedStyle(el);
              if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.1) return;
              const r = el.getBoundingClientRect();
              if (r.width > 2 && r.height > 2) {
                window.__QA_TEXT_BOXES__.push({
                  label: sel,
                  color: cs.color,
                  fontSize: parseFloat(cs.fontSize),
                  fontWeight: cs.fontWeight,
                  x0: Math.round(r.left),
                  y0: Math.round(r.top),
                  x1: Math.round(r.right),
                  y1: Math.round(r.bottom),
                });
              }
            });
            document.body.id = 'screenshot-ready';
          });
        });
      } else {
        if (this.loaderEl) {
          this.loaderEl.classList.add('is-loaded');
          setTimeout(() => {
            this.loaderEl.style.display = 'none';
          }, 650);
        }
        this._loop();
      }
    } catch (err) {
      console.error('Failed to boot Midnight Enigma:', err);
    }
  }

  /**
   * ACT II — THE RAIN-SOAKED AVENUE (V4 Spatial Reconstruction Edition)
   * - Built on DA3METRIC-LARGE + PlayBanana3 Screened Poisson + Continuous Background Fill
   * - Removes blocky elevated bridge & train; adds zero-fringe 1936 sedans, cast-iron streetlamps,
   *   sweeping foreground fluted columns, interactive mouse wet-asphalt ripples & jazz marquee!
   */
  _buildAct2SpatialV4Scene() {
    const pack = this.act2SpatialPack;
    const { camMeta, gridSize, fGrid, eyeOffsetY, textures, meshCFront, meshCBgFill } = pack;
    const gp = camMeta.camera.ground_plane_world;
    const groundY = (x, z) => (gp ? gp.a_x * x + gp.b_z * z + gp.c_offset : 0.0);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080F20');
    const fogColor = new THREE.Color('#0B1729');

    const sharedOpts = {
      normalTex: textures.normalTex,
      segTex: textures.segTex,
      materialMaskTex: textures.materialMaskTex,
      depthFloatTex: textures.depthFloatTex,
      depthSize: gridSize,
      fx: fGrid[0],
      fy: fGrid[1],
      eyeOffsetY,
      useNormals: true,
      sceneMode: 2,
      ambientDarken: 0.04,
      fogColor,
    };
    const matFront = createSpatialRelightMaterial({ ...sharedOpts, colorTex: textures.colorTex, isBackgroundFill: false });
    const frontMesh = new THREE.Mesh(meshCFront.geometry, matFront);
    frontMesh.frustumCulled = false;
    scene.add(frontMesh);
    const spatialMats = [matFront];
    if (meshCBgFill) {
      const matBg = createSpatialRelightMaterial({ ...sharedOpts, colorTex: textures.bgColorTex, isBackgroundFill: true });
      const bgMesh = new THREE.Mesh(meshCBgFill.geometry, matBg);
      bgMesh.frustumCulled = false;
      scene.add(bgMesh);
      spatialMats.push(matBg);
    }

    // 3D Depth-Occluded Midnight Forked Lightning Bolt behind Manhattan Skyscraper Canyon!
    const lightningBoltMat = createLightningBoltMaterial();
    lightningBoltMat.uniforms.uAspect.value = 46 / 28;
    lightningBoltMat.uniforms.uThickness.value = 0.95;
    lightningBoltMat.uniforms.uIntensity.value = 1.38;
    const lightningBolt = new THREE.Mesh(new THREE.PlaneGeometry(46, 28), lightningBoltMat);
    lightningBolt.position.set(1.2, 16.5, -58.0);
    lightningBolt.renderOrder = 3;
    scene.add(lightningBolt);

    // Sweeping Midnight Sky Searchlights framing distant Art Deco spires
    const searchlights = [];
    [
      [-5.2, 3.0, -44.0, 0.24],
      [5.8, 2.6, -46.0, -0.28],
    ].forEach(([sx, sy, sz, baseRot]) => {
      const slMat = createSearchlightMaterial();
      slMat.uniforms.uOpacity.value = 0.14;
      const geo = new THREE.PlaneGeometry(5.8, 34);
      geo.translate(0, 17, 0);
      const sl = new THREE.Mesh(geo, slMat);
      sl.position.set(sx, sy, sz);
      sl.rotation.z = baseRot;
      sl.userData.baseRot = baseRot;
      scene.add(sl);
      searchlights.push(sl);
    });

    // Near & Ultra-Near Monumental Fluted Art Deco Columns (dynamic rim-lit & rushing past foreground for massive 3D parallax!)
    const dynamicProps = [];
    const nearCols = [];
    [
      [-3.95, -0.65, 2.35, 9.6, '#6C7D94', 8],
      [3.95, -0.65, 2.35, 9.6, '#6C7D94', 8],
      [-4.85, -2.6, 2.95, 11.2, '#8A9BB0', 7],
      [4.85, -2.6, 2.95, 11.2, '#8A9BB0', 7],
    ].forEach(([cx, cz, cw, ch, tint, ro], idx) => {
      const col = createPropPlane(this.textures.column, cw, ch, {
        anchorBottom: true,
        flipX: cx > 0,
        tint,
        renderOrder: ro,
        noirMat: true,
        fogColor,
        fogDensity: 0.015,
        rimStrength: 0.55,
        brassGlint: 0.45,
        bottomAo: 0.55,
      });
      col.position.set(cx, groundY(cx, cz) - 0.5, cz);
      scene.add(col);
      dynamicProps.push(col.material);
      if (idx < 2) nearCols.push(col);
    });

    // Zero-Green-Fringe Dynamic-Lit Cast-Iron 1936 Streetlamps strictly inside open curb bounds (zero wall clipping!)
    const lampTex = this.textures.streetlampV4 || this.textures.streetlamp;
    const lampGlows = [];
    [
      [-3.05, -4.65, 0.94, '#DCE6F4'],
      [3.12, -5.15, 0.92, '#D6E2F0'],
      [-3.95, -11.0, 0.86, '#A8BAD0'],
    ].forEach(([lx, lz, sc, tint]) => {
      const gy = groundY(lx, lz);
      const lamp = createPropPlane(lampTex, 1.12 * sc, 4.35 * sc, {
        anchorBottom: true,
        tint,
        renderOrder: 5,
        noirMat: true,
        fogColor,
        fogDensity: 0.014,
        rimStrength: 0.62,
        rainSheen: 0.55,
        groundBounce: 0.35,
        bottomAo: 0.55,
      });
      lamp.position.set(lx, gy + 0.04, lz);
      scene.add(lamp);
      dynamicProps.push(lamp.material);

      const glowMat = createLampGlowMaterial('#F0C87E', 0.58 * sc);
      lampGlows.push(glowMat);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * sc, 2.4 * sc), glowMat);
      glow.position.set(lx, gy + 3.68 * sc, lz + 0.08);
      glow.renderOrder = 6;
      scene.add(glow);

      const shaftGeo = new THREE.ConeGeometry(1.70 * sc, 3.8 * sc, 18, 1, true);
      shaftGeo.translate(0, -1.9 * sc, 0);
      const shaftMat = createFlashlightConeMaterial('#E8C27A', 0.16 * sc);
      shaftMat.uniforms.uStrength.value = 1.0;
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(lx, gy + 3.66 * sc, lz);
      shaft.renderOrder = 7;
      scene.add(shaft);
    });

    // Zero-Green-Fringe Dynamic-Lit 1936 Streamlined Black Art Deco Sedans cleanly on open wet asphalt (zero tire/wall clipping!)
    const parkedSedanTex = this.textures.sedan;
    const groundSlopePitch = gp ? Math.atan(gp.b_z) : 0;
    const carNearL = createPropPlane(parkedSedanTex, 2.55, 1.10, {
      anchorBottom: true,
      tint: '#E6EEF8',
      renderOrder: 5,
      noirMat: true,
      fogColor,
      fogDensity: 0.013,
      rimStrength: 0.68,
      rainSheen: 0.72,
      groundBounce: 0.42,
      bottomAo: 0.60,
    });
    const carLY = groundY(-2.22, -5.85);
    carNearL.position.set(-2.22, carLY + 0.05, -5.85);
    carNearL.rotation.y = 0.08;
    carNearL.name = 'sedan-radio';
    scene.add(carNearL);
    dynamicProps.push(carNearL.material);
    const carShadowL = createGroundedCarShadow(2.55, 1.15);
    carShadowL.position.set(-2.22, carLY + 0.04, -5.85);
    carShadowL.rotation.x = -Math.PI / 2 - groundSlopePitch;
    carShadowL.rotation.z = -0.08;
    carShadowL.material.opacity = 0.65;
    scene.add(carShadowL);

    const tailGlowMat = createLampGlowMaterial('#C82A38', 0.58);
    lampGlows.push(tailGlowMat);
    const tailGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), tailGlowMat);
    tailGlow.position.set(-2.90, carLY + 0.54, -5.52);
    tailGlow.renderOrder = 6;
    scene.add(tailGlow);

    const carMidR = createPropPlane(parkedSedanTex, 2.45, 1.05, {
      anchorBottom: true,
      flipX: true,
      tint: '#B6C6DA',
      renderOrder: 5,
      noirMat: true,
      fogColor,
      fogDensity: 0.014,
      rimStrength: 0.58,
      rainSheen: 0.65,
      groundBounce: 0.35,
      bottomAo: 0.55,
    });
    const carRY = groundY(2.75, -11.6);
    carMidR.position.set(2.75, carRY + 0.05, -11.6);
    carMidR.rotation.y = -0.08;
    scene.add(carMidR);
    dynamicProps.push(carMidR.material);
    const carShadowR = createGroundedCarShadow(2.50, 1.10);
    carShadowR.position.set(2.75, carRY + 0.04, -11.6);
    carShadowR.rotation.x = -Math.PI / 2 - groundSlopePitch;
    carShadowR.rotation.z = 0.08;
    carShadowR.material.opacity = 0.58;
    scene.add(carShadowR);

    // Interactive Marquee Glow aligned with painted Art Deco Jazz Marquee on Right Midground!
    const marqueeGlowMat = createLampGlowMaterial('#E6BC72', 0.34);
    const marqueeGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.4), marqueeGlowMat);
    marqueeGlow.position.set(3.45, groundY(3.45, -10.5) + 3.25, -10.5);
    marqueeGlow.renderOrder = 6;
    scene.add(marqueeGlow);

    // Passing Distant Headlights gliding down the misty avenue
    const passingCarGroup = new THREE.Group();
    const hlL = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), createLampGlowMaterial('#F2D290', 0.55));
    const hlR = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), createLampGlowMaterial('#F2D290', 0.55));
    hlL.position.set(-0.38, 0.58, 0);
    hlR.position.set(0.38, 0.58, 0);
    passingCarGroup.add(hlL, hlR);
    passingCarGroup.position.set(0.65, groundY(0.65, -24), -24);
    scene.add(passingCarGroup);

    // Rising Street-Grate Steam Plumes
    const steamMats = [];
    [
      [-1.55, -5.2, 2.8, 2.3],
      [1.95, -8.4, 2.9, 2.4],
      [-1.95, -13.4, 3.1, 2.5],
    ].forEach(([sx, sz, sw, sh]) => {
      const sm = createSteamMaterial('#607A94', 0.22);
      steamMats.push(sm);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sm);
      plane.position.set(sx, groundY(sx, sz) + 1.15, sz);
      plane.renderOrder = 6;
      scene.add(plane);
    });

    // Grounded Full-Body Rainy Stride Detective holding black umbrella — wet reflection intentionally shows NO umbrella!
    const detX = -0.82;
    const detZ = -4.15;
    const detective = createDetectiveRig(this.textures.pedestrian, {
      fogColor,
      fogDensity: 0.012,
      reflectionOpacity: 0.44,
      rainSheen: 0.45,
      aspect: 495 / 966,
      reflectionTex: this.textures.detective,
    });
    detective.group.scale.setScalar(1.06);
    detective.group.position.set(detX, groundY(detX, detZ) + 0.02, detZ);
    detective.group.rotation.y = 0.14;
    scene.add(detective.group);

    // Multi-Layer Fine Realistic 35mm Rain + Microscopic Wet-Asphalt Ricochet Sparks!
    const rain = createRainField({ count: 1250, width: 12.5, depthStart: 1.5, depthEnd: -30, heightSpan: 15, baseWidth: 0.0065, lenMin: 0.42, lenMax: 0.96 });
    rain.material.uniforms.uOpacity.value = 0.28;
    const nearRain = createRainField({ count: 140, width: 5.5, depthStart: 1.2, depthEnd: -5.5, heightSpan: 9, baseWidth: 0.0088, lenMin: 0.52, lenMax: 1.15 });
    nearRain.material.uniforms.uOpacity.value = 0.17;
    nearRain.material.uniforms.uSpeed.value = 26.0;
    const splashes = createRainSplashField({ count: 380, width: 7.4, depthStart: -1.8, depthEnd: -20.0, groundY });
    scene.add(rain.mesh, nearRain.mesh, splashes.mesh);

    this.act2 = {
      isSpatialV4: true,
      scene,
      spatialMats,
      dynamicProps,
      nearCols,
      groundY,
      eyeOffsetY,
      detective,
      rain,
      nearRain,
      splashes,
      steamMats,
      lampGlows,
      marqueeGlowMat,
      searchlights,
      lightningBolt,
      lightningBoltMat,
      passingCarGroup,
      carNearL,
    };
  }

  /**
   * ACT II — THE RAIN-SOAKED CITY (1936 Manhattan Jazz District)
   * Legacy fallback if spatial/act2/ unavailable
   */
  _buildAct2Scene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080F20');

    const refCam = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 200);
    refCam.position.set(0, 1.55, 0);
    refCam.rotation.x = THREE.MathUtils.degToRad(13.2);
    refCam.updateMatrixWorld(true);
    refCam.updateProjectionMatrix();
    const refVP = new THREE.Matrix4().multiplyMatrices(refCam.projectionMatrix, refCam.matrixWorldInverse);

    const fogColor = new THREE.Color('#0B1729');
    const projMats = [];

    const makeProjMat = (surfaceType, fogDensity = 0.018) => {
      const m = createCameraProjectionMaterial({
        map: this.textures.act2Bg,
        refViewProj: refVP,
        surfaceType,
        noirContrast: 1.12,
        noirDarken: 0.94,
        fogColor,
        fogDensity,
      });
      projMats.push(m);
      return m;
    };

    // 1. 3D Wet Asphalt Avenue & Sidewalks (y = 0)
    const groundGeo = new THREE.PlaneGeometry(18, 62, 16, 48);
    groundGeo.rotateX(-Math.PI / 2);
    groundGeo.translate(0, 0, -29);
    scene.add(new THREE.Mesh(groundGeo, makeProjMat(1, 0.020)));

    // 2. Left & Right Towering Art Deco Skyscraper Facades
    const leftWallGeo = new THREE.PlaneGeometry(60, 36, 20, 12);
    leftWallGeo.rotateY(Math.PI / 2);
    leftWallGeo.translate(-5.35, 18, -28);
    scene.add(new THREE.Mesh(leftWallGeo, makeProjMat(0, 0.017)));

    const rightWallGeo = new THREE.PlaneGeometry(60, 36, 20, 12);
    rightWallGeo.rotateY(-Math.PI / 2);
    rightWallGeo.translate(5.35, 18, -28);
    scene.add(new THREE.Mesh(rightWallGeo, makeProjMat(0, 0.017)));

    // 3. Distant Empire-Spire Skyline & Midnight Sky Backdrop
    const backGeo = new THREE.PlaneGeometry(82, 54);
    backGeo.translate(0, 23, -57);
    scene.add(new THREE.Mesh(backGeo, makeProjMat(0, 0.009)));

    // 4. Embedded Sculpted 3D Art Deco Jazz Club Marquee ("THE VELVET HOUR")
    const marquee = createJazzMarquee();
    marquee.group.position.set(-5.12, 3.55, -8.8);
    scene.add(marquee.group);

    // 4B. ICONIC DARK DECO ARCHITECTURE: Sleek Vertical Illuminated Blade Signs ("METROPOLIS" & "CLUBNOIR")!
    const bladeR = createArtDecoBladeSign('METROPOLIS', { side: 'right', accent: '#8A222C', glowColor: '#E2B464', height: 4.1 });
    bladeR.group.position.set(4.82, 4.95, -10.8);
    scene.add(bladeR.group);

    const bladeL = createArtDecoBladeSign('CLUBNOIR', { side: 'left', accent: '#8A222C', glowColor: '#D69A52', height: 3.9 });
    bladeL.group.position.set(-4.82, 5.15, -17.6);
    scene.add(bladeL.group);

    // 4C. ICONIC DARK DECO OVERHEAD ELEVATED TRAIN SKYBRIDGE + MOVING ILLUMINATED 1936 TRAIN (Misty Mid-Far Canyon!)
    const skyBridge = createElevatedDecoBridge({ span: 11.4 });
    skyBridge.group.position.set(0, 7.65, -20.5);
    scene.add(skyBridge.group);

    // 4D. Sweeping Midnight Sky Searchlights + Subtle Crimson Horizon Underglow behind Empire Spire!
    const searchlights = [];
    [
      [-3.2, 2.5, -48.0, 0.24],
      [3.8, 2.2, -49.0, -0.28],
    ].forEach(([sx, sy, sz, baseRot]) => {
      const slMat = createSearchlightMaterial();
      slMat.uniforms.uOpacity.value = 0.16;
      const geo = new THREE.PlaneGeometry(5.6, 36);
      geo.translate(0, 18, 0);
      const sl = new THREE.Mesh(geo, slMat);
      sl.position.set(sx, sy, sz);
      sl.rotation.z = baseRot;
      sl.userData.baseRot = baseRot;
      scene.add(sl);
      searchlights.push(sl);
    });

    // Midground Fluted Art Deco Limestone Pilasters framing the elevated bridge canyon
    [-4.85, 4.85].forEach((px) => {
      const midCol = createPropPlane(this.textures.column, 2.45, 11.2, {
        anchorBottom: true,
        flipX: px > 0,
        tint: '#64768C',
        renderOrder: 4,
      });
      midCol.position.set(px, 0, -13.15);
      scene.add(midCol);
    });

    // 5. Staggered 3D Architectural Framing & Rich Street Elements
    const lampGlows = [];

    // Near monumental fluted Art Deco corner columns
    const colL = createPropPlane(this.textures.column, 3.1, 11.4, { anchorBottom: true, tint: '#8496AC', renderOrder: 7 });
    colL.position.set(-4.65, -0.4, -1.55);
    scene.add(colL);

    const colR = createPropPlane(this.textures.column, 3.1, 11.4, { anchorBottom: true, flipX: true, tint: '#8496AC', renderOrder: 7 });
    colR.position.set(4.65, -0.4, -1.55);
    scene.add(colR);

    // 3 Pairs of Ornate 1936 Cast-Iron Twin-Globe Streetlamps
    [-3.45, -10.2, -17.2].forEach((lz, idx) => {
      const scale = 1.0 - idx * 0.04;
      const tint = idx === 0 ? '#AEBFD4' : idx === 1 ? '#8398B0' : '#587088';
      [-3.82, 3.82].forEach((lx) => {
        const lamp = createPropPlane(this.textures.streetlamp, 1.38 * scale, 4.85 * scale, {
          anchorBottom: true,
          tint,
          renderOrder: 4,
        });
        lamp.position.set(lx, 0, lz);
        scene.add(lamp);

        const glowMat = createLampGlowMaterial('#D8B372', idx === 0 ? 0.44 : 0.34);
        lampGlows.push(glowMat);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), glowMat);
        glow.position.set(lx, 3.68 * scale, lz + 0.08);
        glow.renderOrder = 6;
        scene.add(glow);

        // Volumetric 3D tungsten rain-light shaft cone pouring down from the streetlamp!
        const shaftGeo = new THREE.ConeGeometry(1.75 * scale, 3.9 * scale, 18, 1, true);
        shaftGeo.translate(0, -1.95 * scale, 0);
        const shaftMat = createFlashlightConeMaterial('#E2BC76', idx === 0 ? 0.14 : 0.10);
        shaftMat.uniforms.uStrength.value = 1.0;
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.set(lx, 3.65 * scale, lz);
        shaft.renderOrder = 7;
        scene.add(shaft);
      });
    });

    // Parked 1936 Black Streamlined Art Deco Sedans WITH Grounded Tire Contact Shadows!
    const carNearL = createPropPlane(this.textures.sedan, 3.2, 1.38, {
      anchorBottom: true,
      tint: '#9DB0C4',
      renderOrder: 4,
    });
    carNearL.position.set(-2.72, 0.01, -5.05);
    carNearL.rotation.y = 0.22;
    scene.add(carNearL);
    const carShadowL = createGroundedCarShadow(3.3, 1.5);
    carShadowL.position.set(-2.72, 0.015, -5.05);
    carShadowL.rotation.z = -0.22;
    scene.add(carShadowL);

    const tailGlowMat = createLampGlowMaterial('#B82C38', 0.40);
    lampGlows.push(tailGlowMat);
    const tailGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), tailGlowMat);
    tailGlow.position.set(-3.16, 0.62, -4.62);
    tailGlow.renderOrder = 6;
    scene.add(tailGlow);

    const carMidR = createPropPlane(this.textures.sedan, 3.05, 1.32, {
      anchorBottom: true,
      flipX: true,
      tint: '#788CA2',
      renderOrder: 4,
    });
    carMidR.position.set(2.82, 0.01, -11.4);
    carMidR.rotation.y = -0.18;
    scene.add(carMidR);
    const carShadowR = createGroundedCarShadow(3.15, 1.45);
    carShadowR.position.set(2.82, 0.015, -11.4);
    carShadowR.rotation.z = 0.18;
    scene.add(carShadowR);

    // Passing Distant 1936 Taxi/Sedan Headlights cruising down the misty far avenue!
    const passingCarGroup = new THREE.Group();
    const hlMatL = createLampGlowMaterial('#F2D290', 0.58);
    const hlMatR = createLampGlowMaterial('#F2D290', 0.58);
    const hlL = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), hlMatL);
    const hlR = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), hlMatR);
    hlL.position.set(-0.42, 0.65, 0);
    hlR.position.set(0.42, 0.65, 0);
    passingCarGroup.add(hlL, hlR);
    passingCarGroup.position.set(1.15, 0, -28);
    scene.add(passingCarGroup);

    // Feathered Protruding 3D Wrought-Iron Fire Escapes (ZERO hard floating bottom seam!)
    const feL = createFeatheredWallProp(this.textures.fireEscape, 2.75, 4.1, {
      tint: '#7A8CA0',
      featherBottom: 0.30,
      fogColor,
      fogDensity: 0.017,
    });
    feL.position.set(-4.58, 5.7, -5.4);
    feL.rotation.y = 0.12;
    scene.add(feL);

    const feR = createFeatheredWallProp(this.textures.fireEscape, 2.75, 4.1, {
      flipX: true,
      tint: '#728499',
      featherBottom: 0.30,
      fogColor,
      fogDensity: 0.017,
    });
    feR.position.set(4.58, 6.0, -8.8);
    feR.rotation.y = -0.12;
    scene.add(feR);

    // Rainy Pedestrians placed cleanly on OPEN sidewalks (never colliding with car roofs!)
    const ped1 = createPropPlane(this.textures.pedestrian, 0.86, 1.70, {
      anchorBottom: true,
      tint: '#8094A8',
      renderOrder: 4,
    });
    ped1.position.set(-4.35, 0, -10.8);
    scene.add(ped1);

    const ped2 = createPropPlane(this.textures.pedestrian, 0.82, 1.64, {
      anchorBottom: true,
      flipX: true,
      tint: '#64788E',
      renderOrder: 4,
    });
    ped2.position.set(4.25, 0, -16.8);
    scene.add(ped2);

    // 4 Staggered Rising Street-Grate Steam Plumes
    const steamMats = [];
    [
      [-1.75, 1.15, -4.6, 2.9, 2.4],
      [2.05, 1.05, -7.2, 2.7, 2.2],
      [-2.25, 1.2, -12.6, 3.2, 2.5],
      [1.85, 1.1, -16.2, 3.0, 2.4],
    ].forEach(([sx, sy, sz, sw, sh]) => {
      const sm = createSteamMaterial('#607A94', 0.24);
      steamMats.push(sm);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sm);
      plane.position.set(sx, sy, sz);
      plane.renderOrder = 6;
      scene.add(plane);
    });

    // 6. Grounded 3D Detective Assembly (Dynamically crosses from Left Curb -> Right Alley Mouth!)
    const detective = createDetectiveRig(this.textures.detective, {
      fogColor,
      fogDensity: 0.014,
      reflectionOpacity: 0.48,
    });
    detective.group.position.set(-0.76, 0, -5.65);
    scene.add(detective.group);

    // 7. 1,500 Crisp Hand-Inked Noir Rain Streaks
    const rain = createRainField({ count: 1500, width: 12.5, depthStart: 1.5, depthEnd: -32, heightSpan: 15 });
    scene.add(rain.mesh);

    this.act2 = {
      scene,
      projMats,
      detective,
      rain,
      steamMats,
      lampGlows,
      marquee,
      bladeR,
      bladeL,
      skyBridge,
      searchlights,
      passingCarGroup,
      ped1,
      ped2,
    };
  }

  _initWatchAndFolder() {
    const updateWatch = () => {
      const timeEl = document.getElementById('pocket-watch-time');
      const wrapEl = document.getElementById('pocket-watch');
      if (!timeEl) return;
      const now = new Date();
      timeEl.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (wrapEl) wrapEl.classList.toggle('is-midnight', now.getHours() === 0);
    };
    updateWatch();
    setInterval(updateWatch, 15000);

    const tab = document.getElementById('case-folder-tab');
    if (tab && this.caseFolderEl) {
      tab.addEventListener('click', () => this.caseFolderEl.classList.toggle('is-open'));
    }

    // 1. Contextual Period Tool Button in HUD (switches seamlessly per Act!)
    if (this.actToolBtn) {
      this.actToolBtn.addEventListener('click', () => {
        this.audio.playBrassClick?.();
        if (this.activeAct === 1) {
          this.deskLampOff = !this.deskLampOff;
          if (this.deskLampOff) {
            this._logEvidence('skyline_beacon', '54TH FLOOR BEACON', 'Lamp off reveals a flashing golden Morse beacon across Manhattan.');
          }
        } else if (this.activeAct === 2 && this.radioDialog) {
          this.radioDialog.showModal();
        } else if (this.activeAct === 3) {
          this.act3RedLens = !this.act3RedLens;
          this.act3FlashOn = true;
        } else if (this.activeAct === 4) {
          this.reverseSpinTimer = 4.2;
          this.investigationLog.reversedRecord = true;
          this.audio.playReverseWhisper?.();
          this._logEvidence('reverse_record', 'REVERSED 78 RPM', '“...he never left the 54th floor... look behind you...”');
        }
      });
    }

    // 2. Act I Lamp-Held Translucent Letter Watermark Reveal
    const parchment = document.getElementById('letter-parchment');
    const watermark = document.getElementById('letter-watermark');
    if (parchment && watermark) {
      parchment.addEventListener('pointermove', (e) => {
        const rect = parchment.getBoundingClientRect();
        const lx = ((e.clientX - rect.left) / rect.width) * 100;
        const ly = ((e.clientY - rect.top) / rect.height) * 100;
        parchment.style.setProperty('--lamp-x', `${lx.toFixed(1)}%`);
        parchment.style.setProperty('--lamp-y', `${ly.toFixed(1)}%`);
        if (ly > 44 && ly < 84) {
          if (!watermark.classList.contains('is-revealed')) {
            watermark.classList.add('is-revealed');
            this.audio.playClueChime?.();
            this._logEvidence('lamp_cipher', 'LAMP WATERMARK 3-9-6', 'Held to brass lamp: Door tumbler 3-9-6 · Spin shellac backwards.');
          }
        }
      });
    }

    // 3. Act II 1936 Philco Vacuum-Tube Car Radio Frequency Tuner (936 kHz!)
    const radioSlider = document.getElementById('radio-tuner');
    const radioVal = document.getElementById('radio-freq-val');
    const radioEye = document.getElementById('magic-eye');
    const radioText = document.getElementById('radio-transcript');
    if (radioSlider) {
      radioSlider.addEventListener('input', () => {
        const f = Number(radioSlider.value);
        if (radioVal) radioVal.textContent = String(f);
        const dist = Math.abs(f - 936);
        const locked = dist <= 6;
        if (radioEye) radioEye.classList.toggle('is-locked', locked);
        this.audio.playRadioSweep?.(locked);
        if (locked) {
          if (radioText) {
            radioText.textContent = 'ALL UNITS - NYPD 936 kHz - Mercer Alley red door. Lock 3-9-6. Ask for Lazarus.';
          }
          this._logEvidence('police_radio', 'NYPD BAND 936 kHz', 'Intercepted midnight dispatch: Red Door tumbler 3-9-6 · Ask for Lazarus.');
        } else if (dist < 42) {
          if (radioText) radioText.textContent = '...crackle... faint horn jazz and a dispatcher voice... keep tuning near 936...';
        } else {
          if (radioText) radioText.textContent = '...vacuum tube static... sweep gently toward the NYPD midnight band...';
        }
      });
    }

    // 4. Act III 3-Wheel Brushed-Brass Art Deco Tumbler Lock (3 - 9 - 6!)
    const lockWheelsEls = document.querySelectorAll('.tumbler-wheel');
    const lockStatusEl = document.getElementById('lock-status');
    const unlockRedDoor = (msg) => {
      this.doorUnlocked = true;
      this.doorOpenTarget = 1.0;
      lockWheelsEls.forEach((w) => w.classList.add('is-unlocked'));
      if (lockStatusEl) lockStatusEl.textContent = msg;
      this.audio.playDoorCreak?.();
      this._logEvidence('brass_lock', 'MERCER DEADBOLT', 'Unbolted the crimson Art Deco tumbler lock (3-9-6).');
      setTimeout(() => {
        if (this.lockDialog?.open) this.lockDialog.close();
      }, 650);
    };
    lockWheelsEls.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-wheel'));
        this.lockWheels[idx] = (this.lockWheels[idx] + 1) % 10;
        btn.textContent = String(this.lockWheels[idx]);
        this.audio.playBrassClick?.();
        if (this.lockWheels[0] === 3 && this.lockWheels[1] === 9 && this.lockWheels[2] === 6) {
          unlockRedDoor('Deadbolt released. Opening crimson door.');
        } else if (lockStatusEl) {
          lockStatusEl.textContent = `Current dial: ${this.lockWheels.join(' - ')} (Check lamp letter or Red Lens)`;
        }
      });
    });
    const lockBypass = document.getElementById('lock-bypass-btn');
    if (lockBypass) {
      lockBypass.addEventListener('click', () => {
        this.lockWheels = [3, 9, 6];
        lockWheelsEls.forEach((w, i) => (w.textContent = String(this.lockWheels[i])));
        unlockRedDoor('Latch forced with brass pick — opening crimson door...');
      });
    }

    // 5. Case Folder Interactive Red-String Deduction Button
    const deduceBtn = document.getElementById('deduce-truth-btn');
    if (deduceBtn) {
      deduceBtn.addEventListener('click', () => {
        this.deductionSolved = true;
        this.audio.playClueChime?.();
        deduceBtn.textContent = 'DEDUCTION STAMPED ✓';
        deduceBtn.disabled = true;
        this._logEvidence('true_deduction', 'RED-STRING DEDUCTION', 'Every clue converges on one name: The detective IS Lazarus.');
      });
    }

    const phoneBtn = document.getElementById('answer-phone-btn');
    const phoneLine = document.getElementById('phone-transcript');
    if (phoneBtn) {
      phoneBtn.addEventListener('click', () => {
        this.audio.playPhoneRing?.();
        if (phoneLine) phoneLine.textContent = '“Same time tomorrow, detective.”';
        this.investigationLog.loopCount += 1;
        setTimeout(() => {
          if (this.dossierDialog?.open) this.dossierDialog.close();
          this.doorOpenTarget = 0.0;
          this.finaleTriggered = false;
          this.finaleTimer = 0;
          this.audio.jazzPlaying = true;
          this._syncScrollToP(0, !this.isReducedMotion);
        }, 2200);
      });
    }
  }

  _logEvidence(id, title, detail) {
    if (this.evidenceLog.has(id)) return;
    this.evidenceLog.set(id, { id, title, detail, at: Math.round(this.elapsed) });
    this.audio.playTypewriterKey?.();
    const countEl = document.getElementById('case-folder-count');
    if (countEl) countEl.textContent = `${this.evidenceLog.size} / 6`;

    const grid = document.getElementById('case-evidence-grid');
    if (grid) {
      const card = document.createElement('div');
      card.className = 'evidence-pin';
      card.dataset.pinId = id;
      card.innerHTML = `<strong>${title}</strong><span>${detail}</span>`;
      card.addEventListener('click', () => {
        this.audio.playBrassClick?.();
        if (!this.selectedPinId) {
          this.selectedPinId = id;
          card.classList.add('is-selected');
        } else if (this.selectedPinId === id) {
          this.selectedPinId = null;
          card.classList.remove('is-selected');
        } else {
          const pairKey = [this.selectedPinId, id].sort().join('::');
          if (!this.userStringPairs.includes(pairKey)) {
            this.userStringPairs.push(pairKey);
            this.audio.playClueChime?.();
          }
          grid.querySelectorAll('.evidence-pin').forEach((el) => el.classList.remove('is-selected'));
          this.selectedPinId = null;
          this._redrawRedStrings();
          const deduceBtn = document.getElementById('deduce-truth-btn');
          if (deduceBtn && this.userStringPairs.length >= 2) deduceBtn.hidden = false;
        }
      });
      grid.appendChild(card);
    }
    this._redrawRedStrings();
  }

  _redrawRedStrings() {
    const svg = document.getElementById('red-string-svg');
    if (!svg) return;
    const keys = [...this.evidenceLog.keys()];
    const count = keys.length;
    if (count === 0) return;
    const posByKey = new Map();
    keys.forEach((k, i) => {
      const x = count === 1 ? 300 : 48 + (i / (count - 1)) * 504;
      const y = 26 + (i % 2 === 0 ? -10 : 12);
      posByKey.set(k, [x, y]);
    });
    let markup = '';
    // Base faint chronological thread
    for (let i = 0; i < keys.length - 1; i++) {
      const [x0, y0] = posByKey.get(keys[i]);
      const [x1, y1] = posByKey.get(keys[i + 1]);
      const mx = (x0 + x1) * 0.5;
      const my = Math.max(y0, y1) + 18;
      markup += `<path d="M ${x0} ${y0} Q ${mx} ${my} ${x1} ${y1}" stroke="rgba(156,53,63,0.42)" stroke-width="1.5" stroke-dasharray="4 3" fill="none" />`;
    }
    // User-tied taut crimson deduction strings!
    this.userStringPairs.forEach((pair) => {
      const [a, b] = pair.split('::');
      const pa = posByKey.get(a);
      const pb = posByKey.get(b);
      if (pa && pb) {
        const mx = (pa[0] + pb[0]) * 0.5;
        const my = Math.max(pa[1], pb[1]) + 14;
        markup += `<path d="M ${pa[0]} ${pa[1]} Q ${mx} ${my} ${pb[0]} ${pb[1]}" stroke="#D93B48" stroke-width="2.6" fill="none" />`;
      }
    });
    posByKey.forEach(([x, y]) => {
      markup += `<circle cx="${x}" cy="${y}" r="4.8" fill="#C5A36C" stroke="#70262E" stroke-width="1.6" />`;
    });
    svg.innerHTML = markup;
  }

  _populateUserDossier() {
    const logBox = document.getElementById('dossier-log-box');
    const verdictEl = document.getElementById('dossier-verdict');
    const summaryEl = document.getElementById('dossier-summary');
    const phoneLine = document.getElementById('phone-transcript');
    if (phoneLine) phoneLine.textContent = '';

    const found = this.evidenceLog.size;
    const totalSec = Math.max(
      1,
      Math.round(
        this.investigationLog.actSec[1] +
          this.investigationLog.actSec[2] +
          this.investigationLog.actSec[3] +
          this.investigationLog.actSec[4]
      )
    );
    const longestAct = Object.entries(this.investigationLog.actSec).sort((a, b) => b[1] - a[1])[0][0];
    const actNames = { 1: 'Penthouse Office', 2: 'Rain Avenue', 3: 'Mercer Alley', 4: 'Midnight Club' };

    if (summaryEl) {
      summaryEl.textContent =
        'Every doorway you pushed, every brick you swept with tungsten light, was logged from the window across the street.';
    }
    if (logBox) {
      const items = [...this.evidenceLog.values()].map((e) => `• ${e.title}`).join('<br>') || '• None logged';
      logBox.innerHTML = [
        `OBSERVATION TIME: ${totalSec}s (Lingered longest: Act ${longestAct} · ${actNames[longestAct]})`,
        `EVIDENCE PINNED: ${found} / 5 · TORCH KILLED: ${this.investigationLog.torchToggles}x · RECORD REVERSED: ${this.investigationLog.reversedRecord ? 'YES' : 'NO'}`,
        `TRAIL:<br>${items}`,
      ].join('<br>');
    }
    if (verdictEl) {
      verdictEl.textContent = this.deductionSolved
        ? 'VERDICT: CASE SOLVED · TRUE NOIR ENDING'
        : found >= 4
        ? 'VERDICT: YOU KNOW TOO MUCH'
        : found >= 2
        ? 'VERDICT: CASE CLOSED — BUT THE LINE IS STILL RINGING'
        : 'VERDICT: OPEN COLD CASE';
    }
    this.audio.playPhoneRing?.();
  }

  /**
   * ACT III — V4 SPATIAL RECONSTRUCTION (Mercer Alley)
   * Upgraded with verified Depth Anything 3 + PlayBanana3 Screened Poisson + Continuous Background Fill,
   * 32-step Depth-Raymarched Toon-Ramped Flashlight, Grounded Full-Body Detective & Hinged Crimson Door!
   */
  _buildAct3SpatialV4Scene() {
    const pack = this.act3SpatialPack;
    const { camMeta, gridSize, fGrid, eyeOffsetY, textures, meshCFront, meshCBgFill } = pack;
    const d3 = camMeta.doorway_3d;
    const [doorU0, doorV0, doorU1, doorV1] = d3.uv_rect || [0, 0, 1, 1];
    const gp = camMeta.camera.ground_plane_world;
    const groundY = (x, z) => (gp ? gp.a_x * x + gp.b_z * z + gp.c_offset : 0.0);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070D1B');

    const leftClueTex = createLeftAlleyClueTexture();
    const rightClueTex = createRightAlleyClueTexture();
    const midGroundL = groundY(-2.4, -8.5);
    const midGroundR = groundY(2.4, -9.0);

    const sharedOpts = {
      normalTex: textures.normalTex,
      segTex: textures.segTex,
      materialMaskTex: textures.materialMaskTex,
      depthFloatTex: textures.depthFloatTex,
      depthSize: gridSize,
      fx: fGrid[0],
      fy: fGrid[1],
      eyeOffsetY,
      doorPos: new THREE.Vector3(d3.center_x_m, 0, d3.z_m),
      doorWidth: d3.width_m,
      doorUvBounds: new THREE.Vector4(doorU0, 1 - doorV1, doorU1, 1 - doorV0),
      clueLeftTex: leftClueTex,
      clueRightTex: rightClueTex,
      leftClueBounds: new THREE.Vector4(-10.8, midGroundL + 0.95, -5.8, midGroundL + 2.65),
      rightClueBounds: new THREE.Vector4(-11.4, midGroundR + 0.95, -6.2, midGroundR + 2.65),
      useNormals: true,
    };

    const matFront = createSpatialRelightMaterial({ ...sharedOpts, colorTex: textures.colorTex, isBackgroundFill: false });
    const matBg = createSpatialRelightMaterial({ ...sharedOpts, colorTex: textures.bgColorTex, isBackgroundFill: true });
    const frontMesh = new THREE.Mesh(meshCFront.geometry, matFront);
    const bgMesh = new THREE.Mesh(meshCBgFill.geometry, matBg);
    frontMesh.frustumCulled = bgMesh.frustumCulled = false;
    scene.add(frontMesh, bgMesh);

    const doorZ = d3.z_m;
    const doorW = d3.width_m;
    const doorH = d3.height_m;
    const doorCX = d3.center_x_m;

    // Fitted gilded Midnight Club interior behind the exact inner stone portal
    const clubCanvas = document.createElement('canvas');
    clubCanvas.width = 256;
    clubCanvas.height = 384;
    const cctx = clubCanvas.getContext('2d');
    const cg = cctx.createRadialGradient(128, 175, 18, 128, 192, 210);
    cg.addColorStop(0, '#F5CC87');
    cg.addColorStop(0.29, '#A36835');
    cg.addColorStop(0.59, '#3D211C');
    cg.addColorStop(0.84, '#11101B');
    cg.addColorStop(1, '#080F20');
    cctx.fillStyle = cg;
    cctx.fillRect(0, 0, 256, 384);
    const clubTex = new THREE.CanvasTexture(clubCanvas);
    clubTex.colorSpace = THREE.SRGBColorSpace;

    const interiorBack = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW * 1.06, doorH * 1.04),
      new THREE.MeshBasicMaterial({ map: clubTex })
    );
    interiorBack.position.set(doorCX, doorH * 0.5, doorZ - 0.85);
    const interiorWarmGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW * 1.02, doorH * 1.02),
      createLampGlowMaterial('#E8B768', 0.82)
    );
    interiorWarmGlow.position.set(doorCX, doorH * 0.5, doorZ - 0.42);
    scene.add(interiorBack, interiorWarmGlow);

    // Depth-tested watching eyes in doorway shadow when torch is toggled OFF
    const eyesGroup = new THREE.Group();
    const darkEyesMat = new THREE.MeshBasicMaterial({ color: '#FFE29A', transparent: true, opacity: 0.0, depthTest: true });
    const eyeL = new THREE.Mesh(new THREE.CircleGeometry(0.065, 14), darkEyesMat);
    const eyeR = new THREE.Mesh(new THREE.CircleGeometry(0.065, 14), darkEyesMat);
    eyeL.scale.set(1.35, 0.62, 1);
    eyeR.scale.set(1.35, 0.62, 1);
    eyeL.position.set(-0.18, 0, 0);
    eyeR.position.set(0.18, 0, 0);
    eyesGroup.add(eyeL, eyeR);
    eyesGroup.position.set(doorCX, doorH * 0.68, doorZ + 0.26);
    scene.add(eyesGroup);

    // 3D Hinged Crimson Art Deco Door Leaf with REAL Dynamic 3D Flashlight & Red Lens Relighting!
    const doorPivot = new THREE.Group();
    doorPivot.position.set(doorCX - doorW * 0.5, 0.0, doorZ - 0.06);
    const doorSideMat = new THREE.MeshBasicMaterial({ color: '#4A151B' });
    const doorFrontMat = createNoirPropMaterial(this.textures.act3DoorV4 || this.textures.act3Door, {
      tint: '#E8D5C8',
      fogColor: new THREE.Color('#070D1B'),
      fogDensity: 0.011,
      rimColor: '#F0C67A',
      rimStrength: 0.45,
      groundBounce: 0.25,
      bottomAo: 0.38,
      rainSheen: 0.35,
      brassGlint: 0.65,
    });
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.085), [
      doorSideMat, doorSideMat, doorSideMat, doorSideMat, doorFrontMat, doorSideMat,
    ]);
    doorLeaf.position.set(doorW * 0.5, doorH * 0.5, 0);
    doorLeaf.name = 'crimson-door';
    doorPivot.add(doorLeaf);

    const handleMat = new THREE.MeshBasicMaterial({ color: '#DFB978' });
    const handleLever = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.055), handleMat);
    handleLever.position.set(doorW * 0.84, doorH * 0.46, 0.065);
    doorPivot.add(handleLever);
    scene.add(doorPivot);

    // 3 Dramatic Angled Golden God-Ray Shafts bursting out into Mercer Alley when the Crimson Door opens!
    const doorRayMats = [];
    [-0.18, 0.0, 0.18].forEach((ang, idx) => {
      const rayGeo = new THREE.ConeGeometry(1.15 + idx * 0.15, 7.8, 18, 1, true);
      rayGeo.translate(0, -3.9, 0);
      rayGeo.rotateX(Math.PI / 2);
      const rm = createFlashlightConeMaterial('#F5CC7E', 0.0);
      const rayMesh = new THREE.Mesh(rayGeo, rm);
      rayMesh.position.set(doorCX + ang * 1.4, doorH * 0.52, doorZ - 0.15);
      rayMesh.rotation.y = ang;
      rayMesh.rotation.x = -0.10;
      rayMesh.renderOrder = 8;
      scene.add(rayMesh);
      doorRayMats.push(rm);
    });

    // Ultra-Near Overhead Wrought-Iron Fire Escape Foreground Silhouette (z-near rushes across upper corners!)
    const nearAlleyFrame = createPropPlane(this.textures.fireEscape, 3.2, 2.2, {
      anchorBottom: false,
      tint: '#243248',
      renderOrder: 9,
      noirMat: true,
      fogColor: new THREE.Color('#070D1B'),
      fogDensity: 0.008,
      rimColor: '#98B4D8',
      rimStrength: 0.42,
      bottomAo: 0.0,
      groundBounce: 0.0,
    });
    nearAlleyFrame.position.set(-1.35, eyeOffsetY + 1.05, -0.78);
    scene.add(nearAlleyFrame);

    // Grounded Mid-Stride Rain-Alley Detective with Black Umbrella (dynamic asymmetrical 3/4 stance, clear of crimson door!)
    const detective = createDetectiveRig(this.textures.pedestrian, {
      fogColor: new THREE.Color('#081020'),
      fogDensity: 0.010,
      reflectionOpacity: 0.40,
      rainSheen: 0.52,
      aspect: 495 / 966,
      reflectionTex: this.textures.detective,
    });
    detective.group.scale.setScalar(1.08);
    detective.group.position.set(0.88, groundY(0.88, -4.9) + 0.03, -4.9);
    detective.group.rotation.y = -0.16;
    scene.add(detective.group);

    // Volumetric flashlight dust cone + 3D rain
    const coneLen = 9.5;
    const coneGeo = new THREE.ConeGeometry(1.55, coneLen, 24, 1, true);
    coneGeo.translate(0, -coneLen * 0.5, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = createFlashlightConeMaterial('#F2D59B', 0.09);
    const flashCone = new THREE.Mesh(coneGeo, coneMat);
    flashCone.renderOrder = 7;
    scene.add(flashCone);

    const rain = createRainField({ count: 680, width: 6.2, depthStart: -0.6, depthEnd: doorZ + 1.0, heightSpan: 12, baseWidth: 0.0060, lenMin: 0.38, lenMax: 0.86 });
    rain.material.uniforms.uOpacity.value = 0.24;
    rain.material.uniforms.uSpeed.value = 20.5;
    rain.material.uniforms.uLampPos1.value.set(doorCX, doorH * 0.75, doorZ + 0.5);
    rain.material.uniforms.uLampPos2.value.set(-2.2, 4.2, -9.5);
    rain.material.uniforms.uDoorPos.value.set(doorCX, doorH * 0.5, doorZ);
    const splashes = createRainSplashField({ count: 340, width: 4.8, depthStart: -1.6, depthEnd: doorZ + 0.8, groundY });
    splashes.material.uniforms.uDoorPos.value.set(doorCX, doorH * 0.4, doorZ);
    scene.add(rain.mesh, splashes.mesh);

    // 3D Depth-Occluded Overhead Forked Lightning Bolt & Cloud Burst squared inside Mercer Alley's narrow sky gap!
    const lightningCloudMat = createLampGlowMaterial('#B8DAFF', 0.0);
    const lightningCloud = new THREE.Mesh(new THREE.PlaneGeometry(24, 15), lightningCloudMat);
    lightningCloud.position.set(-0.2, 9.8, -26.2);
    lightningCloud.renderOrder = 2;
    scene.add(lightningCloud);

    const lightningBoltMat = createLightningBoltMaterial();
    lightningBoltMat.uniforms.uAspect.value = 17 / 13;
    lightningBoltMat.uniforms.uIntensity.value = 1.68;
    lightningBoltMat.uniforms.uThickness.value = 1.05;
    const lightningBolt = new THREE.Mesh(new THREE.PlaneGeometry(17, 13), lightningBoltMat);
    lightningBolt.position.set(-0.2, 8.3, -25.5);
    lightningBolt.renderOrder = 3;
    scene.add(lightningBolt);

    this.act3 = {
      isSpatialV4: true,
      scene,
      spatialMats: [matFront, matBg],
      lightningCloudMat,
      lightningBolt,
      lightningBoltMat,
      groundY,
      eyeOffsetY,
      doorPivot,
      doorLeaf,
      doorFrontMat,
      doorRayMats,
      nearAlleyFrame,
      handleMat,
      handleLever,
      interiorWarmGlow,
      darkEyesMat,
      detective,
      flashCone,
      coneMat,
      rain,
      splashes,
      doorZ,
      doorCenterX: doorCX,
      doorW,
      doorH,
      rayTargets: [doorLeaf],
    };
  }

  /**
   * ACT III — THE RED DOOR (Mercer Alley)
   * Crisp brick masonry clarity, feathered fire escapes, unobstructed glowing Crimson Door,
   * real-time 3D warm tungsten flashlight revealing hidden wall clues, and hinged 3D door!
   */
  _buildAct3Scene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080E1B');

    const refCam = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 120);
    refCam.position.set(0, 1.38, 0);
    refCam.rotation.x = THREE.MathUtils.degToRad(7.0);
    refCam.updateMatrixWorld(true);
    refCam.updateProjectionMatrix();
    const refVP = new THREE.Matrix4().multiplyMatrices(refCam.projectionMatrix, refCam.matrixWorldInverse);

    const sillRay = rayFromRefCam(refCam, 0.5004, 0.716);
    const sillPoint = intersectY(sillRay, 0);
    const doorZ = clamp(sillPoint.z, -24.5, -18.5);
    const doorBL = intersectZ(rayFromRefCam(refCam, 0.4855, 0.716), doorZ);
    const doorTR = intersectZ(rayFromRefCam(refCam, 0.5152, 0.612), doorZ);
    const doorW = Math.max(0.98, doorTR.x - doorBL.x);
    const doorH = Math.max(1.94, doorTR.y);
    const doorCenterX = (doorBL.x + doorTR.x) * 0.5;
    const cutoutRect = new THREE.Vector4(
      doorCenterX - doorW * 0.5,
      0.0,
      doorCenterX + doorW * 0.5,
      doorH
    );

    const fogColor = new THREE.Color('#0A1324');
    const projMats = [];
    const alleyHalfW = 2.65;

    const leftClueTex = createLeftAlleyClueTexture();
    const rightClueTex = createRightAlleyClueTexture();

    // 1. Wet Cobblestone Alley Floor (y = 0) — balanced brightness & crisp cobble shimmer
    const floorGeo = new THREE.PlaneGeometry(alleyHalfW * 2 + 1.2, Math.abs(doorZ) + 4, 14, 36);
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, 0, doorZ * 0.5 + 1);
    const floorMat = createCameraProjectionMaterial({
      map: this.textures.act3Bg,
      refViewProj: refVP,
      surfaceType: 1,
      noirContrast: 1.08,
      noirDarken: 1.04,
      fogColor,
      fogDensity: 0.017,
    });
    floorMat.uniforms.uDoorPos.value.set(doorCenterX, 0.0, doorZ);
    projMats.push(floorMat);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    scene.add(floorMesh);

    // 2. Left Towering Brick Alley Wall (Hidden Crimson Eye Sigil positioned right in mid-alley viewing range!)
    const wallLen = Math.abs(doorZ) + 4;
    const leftGeo = new THREE.PlaneGeometry(wallLen, 16, 20, 10);
    leftGeo.rotateY(Math.PI / 2);
    leftGeo.translate(-alleyHalfW, 8, doorZ * 0.5 + 1);
    const leftWallMat = createCameraProjectionMaterial({
      map: this.textures.act3Bg,
      refViewProj: refVP,
      surfaceType: 0,
      clueMap: leftClueTex,
      clueBounds: new THREE.Vector4(-16.6, 0.85, -11.4, 3.25),
      clueFlipX: true,
      noirContrast: 1.06,
      noirDarken: 1.06,
      fogColor,
      fogDensity: 0.016,
    });
    projMats.push(leftWallMat);
    const leftWallMesh = new THREE.Mesh(leftGeo, leftWallMat);
    scene.add(leftWallMesh);

    // 3. Right Towering Brick Alley Wall (Hidden "ASK FOR LAZARUS" chalk clue!)
    const rightGeo = new THREE.PlaneGeometry(wallLen, 16, 20, 10);
    rightGeo.rotateY(-Math.PI / 2);
    rightGeo.translate(alleyHalfW, 8, doorZ * 0.5 + 1);
    const rightWallMat = createCameraProjectionMaterial({
      map: this.textures.act3Bg,
      refViewProj: refVP,
      surfaceType: 0,
      clueMap: rightClueTex,
      clueBounds: new THREE.Vector4(-19.4, 0.90, -14.2, 3.25),
      noirContrast: 1.06,
      noirDarken: 1.06,
      fogColor,
      fogDensity: 0.016,
    });
    projMats.push(rightWallMat);
    const rightWallMesh = new THREE.Mesh(rightGeo, rightWallMat);
    scene.add(rightWallMesh);

    // 4. Alley End Masonry Wall (with REAL 3D physical doorway cutout!)
    const endGeo = new THREE.PlaneGeometry(24, 22);
    endGeo.translate(0, 10, doorZ);
    const endWallMat = createCameraProjectionMaterial({
      map: this.textures.act3Bg,
      refViewProj: refVP,
      surfaceType: 2,
      noirContrast: 1.06,
      noirDarken: 1.05,
      fogColor,
      fogDensity: 0.013,
      hasCutout: true,
      cutoutRect,
    });
    projMats.push(endWallMat);
    const endWallMesh = new THREE.Mesh(endGeo, endWallMat);
    scene.add(endWallMesh);

    // 5. Glowing Warm Gilded Midnight Club Interior Visible Behind the Swinging Crimson Door!
    const interiorGroup = new THREE.Group();
    const interiorBack = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW * 2.8, doorH * 1.6),
      new THREE.MeshBasicMaterial({ color: '#331E12' })
    );
    interiorBack.position.set(doorCenterX, doorH * 0.55, doorZ - 2.6);
    interiorGroup.add(interiorBack);

    const interiorWarmGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW * 2.5, doorH * 1.5),
      createLampGlowMaterial('#E6B668', 0.92)
    );
    interiorWarmGlow.position.set(doorCenterX, doorH * 0.52, doorZ - 1.3);
    interiorGroup.add(interiorWarmGlow);

    const jambMat = new THREE.MeshBasicMaterial({ color: '#14171D' });
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.09, doorH + 0.08, 0.44), jambMat);
    jambL.position.set(doorCenterX - doorW * 0.5 - 0.04, doorH * 0.5, doorZ - 0.18);
    const jambR = jambL.clone();
    jambR.position.x = doorCenterX + doorW * 0.5 + 0.04;
    const jambTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.16, 0.11, 0.44), jambMat);
    jambTop.position.set(doorCenterX, doorH + 0.04, doorZ - 0.18);
    interiorGroup.add(jambL, jambR, jambTop);
    scene.add(interiorGroup);

    // 6. REAL 3D HINGED CRIMSON ART DECO DOOR LEAF
    const doorPivot = new THREE.Group();
    doorPivot.position.set(doorCenterX - doorW * 0.5, 0, doorZ - 0.04);

    const doorSideMat = new THREE.MeshBasicMaterial({ color: '#46151B' });
    const doorFrontMat = new THREE.MeshBasicMaterial({
      map: this.textures.act3Door,
      color: new THREE.Color('#E8D6C8'),
    });
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.09), [
      doorSideMat,
      doorSideMat,
      doorSideMat,
      doorSideMat,
      doorFrontMat,
      doorSideMat,
    ]);
    doorLeaf.position.set(doorW * 0.5, doorH * 0.5, 0);
    doorLeaf.name = 'crimson-door';
    doorPivot.add(doorLeaf);

    const handleMat = new THREE.MeshBasicMaterial({ color: '#D4B074' });
    const handlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.25, 0.025), handleMat);
    handlePlate.position.set(doorW * 0.87, doorH * 0.47, 0.05);
    const handleLever = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.045), handleMat);
    handleLever.position.set(doorW * 0.82, doorH * 0.475, 0.075);
    doorPivot.add(handlePlate, handleLever);

    // Refined antique bronze Art Deco sunburst fan nestled cleanly inside the doorway pediment
    const doorSunburst = createSunburstTransom({ width: doorW + 0.18, height: 0.36, rays: 9, color: '#947442' });
    doorSunburst.position.set(doorCenterX, doorH + 0.06, doorZ + 0.02);
    scene.add(doorSunburst);

    [-1, 1].forEach((side) => {
      const lx = doorCenterX + side * (doorW * 0.5 + 0.24);
      const lanternBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.035, 0.24, 8),
        new THREE.MeshBasicMaterial({ color: '#B48E54' })
      );
      lanternBody.position.set(lx, doorH * 0.78, doorZ + 0.07);
      const lGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.75),
        createLampGlowMaterial('#E4B86E', 0.44)
      );
      lGlow.position.set(lx, doorH * 0.78, doorZ + 0.10);
      lGlow.renderOrder = 6;
      scene.add(lanternBody, lGlow);
    });

    // Dark Deco Stepped Archway Lintels Overhead in Mercer Alley
    [-5.8, -12.6].forEach((az) => {
      const archBeam = new THREE.Mesh(
        new THREE.BoxGeometry(alleyHalfW * 2 + 0.4, 0.32, 0.45),
        new THREE.MeshBasicMaterial({ color: '#0B101C' })
      );
      archBeam.position.set(0, 6.2, az);
      const archBrass = new THREE.Mesh(
        new THREE.BoxGeometry(alleyHalfW * 2, 0.05, 0.48),
        new THREE.MeshBasicMaterial({ color: '#7D633A' })
      );
      archBrass.position.set(0, 6.02, az);
      scene.add(archBeam, archBrass);
    });

    const sconceGlowMat = createLampGlowMaterial('#E2B872', 0.55);
    const sconceGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), sconceGlowMat);
    sconceGlow.position.set(doorCenterX, doorH + 0.58, doorZ + 0.08);
    sconceGlow.renderOrder = 6;
    scene.add(sconceGlow);
    scene.add(doorPivot);

    // 7. Feathered Protruding 3D Fire Escapes & Overhead Utility Wires (ZERO floating seams!)
    const feLeft1 = createFeatheredWallProp(this.textures.fireEscape, 2.05, 3.45, {
      tint: '#7A8BA0',
      featherBottom: 0.30,
      fogColor,
      fogDensity: 0.016,
    });
    feLeft1.position.set(-alleyHalfW + 0.62, 3.85, -4.6);
    scene.add(feLeft1);

    const feRight1 = createFeatheredWallProp(this.textures.fireEscape, 2.0, 3.4, {
      flipX: true,
      tint: '#708298',
      featherBottom: 0.30,
      fogColor,
      fogDensity: 0.016,
    });
    feRight1.position.set(alleyHalfW - 0.62, 4.15, -9.2);
    scene.add(feRight1);

    const feLeft2 = createFeatheredWallProp(this.textures.fireEscape, 1.85, 3.15, {
      tint: '#62748A',
      featherBottom: 0.30,
      fogColor,
      fogDensity: 0.016,
    });
    feLeft2.position.set(-alleyHalfW + 0.56, 3.95, -14.2);
    scene.add(feLeft2);

    const wireMat = new THREE.MeshBasicMaterial({ color: '#0A101A' });
    [
      [-6.5, 5.2, 5.5, 0.65],
      [-11.2, 5.8, 5.3, 0.55],
      [-15.8, 5.1, 5.7, 0.62],
    ].forEach(([wz, yL, yR, sag]) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-alleyHalfW, yL, wz),
        new THREE.Vector3(0, (yL + yR) * 0.5 - sag, wz - 0.3),
        new THREE.Vector3(alleyHalfW, yR, wz - 0.6),
      ]);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.016, 5, false), wireMat));
    });

    const steamMats = [];
    [
      [-1.1, 0.75, -9.2, 2.7, 1.8],
      [1.05, 0.72, -16.8, 2.9, 1.8],
    ].forEach(([sx, sy, sz, sw, sh]) => {
      const sm = createSteamMaterial('#5B728A', 0.20);
      steamMats.push(sm);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sm);
      plane.position.set(sx, sy, sz);
      plane.renderOrder = 6;
      scene.add(plane);
    });

    // 8. Grounded 3D Detective (Moves diagonally Right -> Left Third so the Crimson Door stays 100% UNOBSTRUCTED!)
    const detective = createDetectiveRig(this.textures.detective, {
      fogColor,
      fogDensity: 0.015,
      reflectionOpacity: 0.44,
    });
    detective.group.position.set(0.52, 0, -5.2);
    scene.add(detective.group);

    // 9. Volumetric 3D Flashlight Dust Beam Cone
    const coneLen = 10.5;
    const coneGeo = new THREE.ConeGeometry(1.85, coneLen, 24, 1, true);
    coneGeo.translate(0, -coneLen * 0.5, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = createFlashlightConeMaterial('#F2D59B', 0.14);
    const flashCone = new THREE.Mesh(coneGeo, coneMat);
    flashCone.renderOrder = 8;
    scene.add(flashCone);

    // 10. 3D Alley Rain Streaks
    const rain = createRainField({ count: 960, width: 6.0, depthStart: 1.5, depthEnd: doorZ + 1, heightSpan: 13 });
    scene.add(rain.mesh);

    this.act3 = {
      scene,
      projMats,
      floorMesh,
      leftWallMesh,
      rightWallMesh,
      endWallMesh,
      doorPivot,
      doorLeaf,
      handleMat,
      handleLever,
      sconceGlowMat,
      interiorWarmGlow,
      detective,
      flashCone,
      coneMat,
      rain,
      steamMats,
      doorZ,
      doorCenterX,
      doorW,
      doorH,
      rayTargets: [leftWallMesh, rightWallMesh, floorMesh, endWallMesh, doorLeaf],
    };
  }

  _buildWipeColumn() {
    const group = new THREE.Group();
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 2.2),
      new THREE.MeshBasicMaterial({ color: '#090E18' })
    );
    backing.position.z = -0.02;
    group.add(backing);

    const colMat = new THREE.MeshBasicMaterial({
      map: this.textures.column,
      transparent: true,
      alphaTest: 0.05,
      color: new THREE.Color('#97A9BD'),
    });
    const colPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.18), colMat);
    group.add(colPlane);

    group.visible = false;
    this.wipeScene.add(group);
    this.wipeColumn = group;
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());

    window.addEventListener(
      'scroll',
      () => {
        const maxScroll = Math.max(1, this.scrollTrack.scrollHeight - window.innerHeight);
        this.targetP = clamp(window.scrollY / maxScroll, 0, 1);
      },
      { passive: true }
    );

    // Iframe-safe fallback: if a sandboxed container prevents native window.scrollY movement,
    // allow wheel & arrow keys to still drive the 3D camera seamlessly!
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.letterDialog?.open || this.dossierDialog?.open) return;
        const maxScroll = this.scrollTrack.scrollHeight - window.innerHeight;
        if (maxScroll <= 10) {
          this.targetP = clamp(this.targetP + e.deltaY * 0.00018, 0, 1);
        }
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      if (this.letterDialog?.open || this.dossierDialog?.open) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        const next = clamp(this.targetP + 0.06, 0, 1);
        this._syncScrollToP(next, !this.isReducedMotion);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        const prev = clamp(this.targetP - 0.06, 0, 1);
        this._syncScrollToP(prev, !this.isReducedMotion);
      } else if ((e.key === 'r' || e.key === 'R') && this.activeAct === 3) {
        this.act3RedLens = !this.act3RedLens;
        this.act3FlashOn = true;
        this.audio.playBrassClick?.();
      } else if ((e.key === 'l' || e.key === 'L') && this.activeAct === 1) {
        this.deskLampOff = !this.deskLampOff;
        this.audio.playBrassClick?.();
      } else if ((e.key === 't' || e.key === 'T') && this.activeAct <= 3) {
        this._autoStartAudio();
        this.triggerLightning();
      }
    });

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (isFinePointer && !this.isReducedMotion) {
      window.addEventListener('pointermove', (e) => {
        this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        this.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
        this.pointer.active = true;
        this.mouseNdc.set(this.pointer.x, this.pointer.y);
      });
    }

    // Act I Breath-Fog Window Drag (requires intentional >24px drag, never flashes on simple click/boot!) + Right-click Act III/IV
    this.fogDragDown = false;
    this.fogDragOriginX = 0;
    this.fogDragOriginY = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 0 && this.activeAct === 1 && this.currentP < 0.16) {
        this.fogDragDown = true;
        this.fogDragOriginX = e.clientX;
        this.fogDragOriginY = e.clientY;
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.fogDragDown && !this.fogDragActive) {
        const dist = Math.hypot(e.clientX - this.fogDragOriginX, e.clientY - this.fogDragOriginY);
        if (dist > 24) this.fogDragActive = true;
      }
    });
    window.addEventListener('pointerup', () => {
      this.fogDragDown = false;
      this.fogDragActive = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.activeAct === 3) {
        this.act3FlashOn = !this.act3FlashOn;
        if (!this.act3FlashOn) this.investigationLog.torchToggles += 1;
      } else if (this.activeAct === 4 && this.act4) {
        this.reverseSpinTimer = 4.2;
        this.investigationLog.reversedRecord = true;
        this.audio.playReverseWhisper?.();
        this._logEvidence('reverse_record', 'REVERSED 78 RPM', '“...he never left the 54th floor... look behind you...”');
      }
    });

    // Unified 3D World Click Raycasting across all 4 Acts!
    this.canvas.addEventListener('click', (e) => {
      this._autoStartAudio();
      this.mouseNdc.set(
        (e.clientX / window.innerWidth) * 2 - 1,
        -((e.clientY / window.innerHeight) * 2 - 1)
      );
      this.raycaster.setFromCamera(this.mouseNdc, this.camera);

      // Act I: Click Crimson-Sealed Letter, Banker's Lamp, Upper Venetian Blinds OR Storm Skyline
      if (this.currentP < 0.22 && this.act1) {
        const hits = this.raycaster.intersectObject(this.act1.letterMesh, false);
        if (hits.length > 0 && this.letterDialog) {
          this._logEvidence('wax_letter', 'CRIMSON-SEALED LETTER', '“Mercer Alley · Midnight. Silence the record player.”');
          this.letterDialog.showModal();
          return;
        }
        if (this.act1.deskLampHit && this.raycaster.intersectObject(this.act1.deskLampHit, false).length > 0) {
          this.deskLampOff = !this.deskLampOff;
          this.audio.playBrassClick?.();
          if (this.deskLampOff) {
            this._logEvidence('skyline_beacon', '54TH FLOOR BEACON', 'Lamp off reveals a flashing golden Morse beacon across Manhattan.');
          }
          return;
        }
        if (this.mouseNdc.y > 0.56) {
          this.blindsClosed = !this.blindsClosed;
          this.audio.playVenetianRattle?.();
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          this._showWhisper(this.blindsClosed ? 'Venetian blinds rattled low — shadows slice the office.' : 'Venetian blinds raised over Manhattan.', 2.6);
          return;
        }
        if (this.mouseNdc.y > 0.14 && this.mouseNdc.y <= 0.56) {
          this.triggerLightning(this.mouseNdc.x);
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          return;
        }
      }

      // Act II: Click 1936 Sedan Radio, Jazz Marquee, Wet Asphalt Ripple, Side Streetlamps OR Storm Sky
      if (this.currentP >= 0.22 && this.currentP < 0.525 && this.act2) {
        if (this.act2.carNearL && this.raycaster.intersectObject(this.act2.carNearL, false).length > 0 && this.radioDialog) {
          this.audio.playBrassClick?.();
          this.radioDialog.showModal();
          return;
        }
        if (this.marqueeHover > 0.3) {
          this.audio.playClueChime?.();
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          this._logEvidence('marquee_signal', 'VELVET HOUR MARQUEE', 'Flickering tungsten filament spells “MERCER LN.”');
          return;
        }
        if (this.mouseNdc.y > 0.42) {
          this.triggerLightning(this.mouseNdc.x);
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          return;
        }
        if (Math.abs(this.mouseNdc.x) > 0.56 && this.mouseNdc.y > -0.15 && this.mouseNdc.y <= 0.42) {
          this.lampFlickerTimer = 1.6;
          this.audio.playBrassClick?.();
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          this._showWhisper('Streetlamp tungsten bulb sputters in the downpour.', 2.2);
          return;
        }
        if (this.mouseNdc.y < -0.15) {
          this.clickRippleTimer = 2.4;
          if (this.lastRippleWorld) this.clickRipplePos.copy(this.lastRippleWorld);
          this.audio.playWaterDrop?.();
          this.reticle.spawnRipple(e.clientX, e.clientY, 'crimson');
          this._logEvidence('puddle_reflection', 'PUDDLE REFLECTION', 'The figure reflected in the wet asphalt carries no umbrella.');
          return;
        }
      }

      // Act III: Click Crimson Door, Overhead Storm Sky Gap OR Snap Evidence Photo on Brick Walls!
      if (this.currentP >= 0.52 && this.currentP < 0.82 && this.act3) {
        const hits = this.raycaster.intersectObject(this.act3.doorLeaf, false);
        if (hits.length > 0) {
          if (!this.doorUnlocked && this.lockDialog) {
            this.audio.playBrassClick?.();
            this.lockDialog.showModal();
            return;
          }
          this.doorOpenTarget = this.doorOpenTarget > 0.5 ? 0.0 : 1.0;
          this.audio.playDoorCreak();
          if (this.doorOpenTarget > 0.5 && this.currentP > 0.66) {
            setTimeout(() => this._syncScrollToP(0.86, true), 520);
          }
          return;
        }
        if (Math.abs(this.mouseNdc.x) < 0.30 && this.mouseNdc.y > 0.32) {
          this.triggerLightning(this.mouseNdc.x * 2.2);
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          return;
        }
        if (this.act3FlashOn && Math.abs(this.mouseNdc.x) > 0.26 && this.mouseNdc.y > -0.28 && this.mouseNdc.y < 0.42) {
          this.cameraFlashTimer = 0.34;
          this.audio.playCameraShutter?.();
          this.reticle.spawnRipple(e.clientX, e.clientY, 'crimson');
          if (this.mouseNdc.x < 0) {
            this._logEvidence('mercer', 'MERCER ALLEY SIGIL', 'Photographed crimson eye chevron etched in wet brick.');
            this._showWhisper('Leica shutter snapped — Mercer sigil archived to Case File.', 2.6);
          } else {
            this._logEvidence('lazarus', 'ASK FOR LAZARUS', 'Photographed chalk directive beside the crimson door.');
            this._showWhisper('Leica shutter snapped — Lazarus mark archived to Case File.', 2.6);
          }
          return;
        }
      }

      // Act IV: Gramophone Finale/Reverse, Grand Piano Live Chord, Stage Ribbon Mic Tap OR Stage Dossier!
      if (this.currentP >= 0.80 && this.act4) {
        const gramHits = this.raycaster.intersectObject(this.act4.gramophone.hitBox, false);
        if (gramHits.length > 0) {
          if (e.shiftKey) {
            this.reverseSpinTimer = 4.2;
            this.investigationLog.reversedRecord = true;
            this.audio.playReverseWhisper?.();
            this._logEvidence('reverse_record', 'REVERSED 78 RPM', '“...he never left the 54th floor... look behind you...”');
            return;
          }
          this._toggleGramophoneFinale();
          return;
        }
        if (this.act4.pianoHit && this.raycaster.intersectObject(this.act4.pianoHit, false).length > 0) {
          this.pianoPulseTimer = 2.2;
          this.audio.playNoirPianoChord?.();
          this.reticle.spawnRipple(e.clientX, e.clientY, 'gold');
          this._logEvidence('midnight_piano', 'STAGE GRAND PIANO', 'Dm9 chord lingers — the exact motif pressed into the 78 RPM shellac.');
          this._showWhisper('Dm9 chord resonates through the empty jazz hall…', 2.8);
          return;
        }
        const dossierHits = this.raycaster.intersectObject(this.act4.dossierFolder, false);
        if (dossierHits.length > 0) {
          if (!this.finaleTriggered) {
            this.micPulseTimer = 2.4;
            this.audio.playMicFeedback?.();
            this.reticle.spawnRipple(e.clientX, e.clientY, 'crimson');
            this._showWhisper('“Check… 1936… Who sent the crimson letter, detective?”', 3.2);
          } else if (this.dossierDialog) {
            this._populateUserDossier();
            this.dossierDialog.showModal();
          }
        }
      }
    });

    // Top-left brand mark returns smoothly to Act I penthouse
    const brandBtn = document.getElementById('brand-home');
    if (brandBtn) {
      brandBtn.addEventListener('click', () => {
        this._syncScrollToP(0, !this.isReducedMotion);
      });
    }

    // Sound toggle (1936 Noir Jazz Quartet + Ambient Rain)
    const soundBtn = document.getElementById('sound-toggle');
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        const on = this.audio.toggle();
        this.userMuted = !on;
        soundBtn.setAttribute('aria-pressed', String(on));
        soundBtn.querySelector('.ctrl-label').textContent = on ? 'Jazz On' : 'Jazz Off';
      });
    }

    // Reset journey
    const resetBtn = document.getElementById('reset-journey');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.doorOpenTarget = 0.0;
        this.finaleTriggered = false;
        this.finaleTimer = 0;
        this.discoveredClues.clear();
        this.audio.jazzPlaying = true;
        this._syncScrollToP(0, !this.isReducedMotion);
      });
    }

    // Finale inspect dossier & replay buttons
    const inspectBtn = document.getElementById('inspect-dossier-btn');
    if (inspectBtn && this.dossierDialog) {
      inspectBtn.addEventListener('click', () => {
        this._populateUserDossier();
        this.dossierDialog.showModal();
      });
    }
    const replayBtn = document.getElementById('replay-btn');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        this.doorOpenTarget = 0.0;
        this.finaleTriggered = false;
        this.finaleTimer = 0;
        this.audio.jazzPlaying = true;
        this._syncScrollToP(0, !this.isReducedMotion);
      });
    }

    // Dialog close buttons & backdrop click
    [this.letterDialog, this.dossierDialog, this.radioDialog, this.lockDialog].forEach((dlg) => {
      if (!dlg) return;
      dlg.querySelectorAll('[data-close-dialog]').forEach((b) =>
        b.addEventListener('click', () => dlg.close())
      );
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
    });

    // Silent Art Deco Chapter Rail click jumps
    document.querySelectorAll('[data-jump-p]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = parseFloat(btn.getAttribute('data-jump-p')) || 0;
        this._syncScrollToP(p, !this.isReducedMotion);
      });
    });
  }

  _autoStartAudio() {
    if (this.isScreenshotMode || this.userMuted || this.audio.enabled) return;
    const on = this.audio.ensureStarted?.();
    const soundBtn = document.getElementById('sound-toggle');
    if (on && soundBtn) {
      soundBtn.setAttribute('aria-pressed', 'true');
      soundBtn.querySelector('.ctrl-label').textContent = 'Jazz On';
    }
  }

  _showWhisper(msg, duration = 2.6) {
    this.customWhisper = msg;
    this.customWhisperTimer = duration;
  }

  triggerLightning(targetOffsetX = null) {
    this.lightningAge = 0;
    this.lightningSeed = ((this.lightningSeed * 1.61803 + 2.37) % 97.0) + 0.5;
    this.lightningOffsetX = targetOffsetX !== null
      ? clamp(targetOffsetX, -1.0, 1.0)
      : (Math.sin(this.lightningSeed * 19.3) * 0.5) + (Math.cos(this.lightningSeed * 7.1) * 0.5);
    this.thunderPlayed = false;
    this.nextLightningAt = this.elapsed + 6.8 + (Math.abs(Math.sin(this.lightningSeed * 11.7)) * 4.8);
  }

  _toggleGramophoneFinale() {
    this.finaleTriggered = !this.finaleTriggered;
    if (this.finaleTriggered) {
      this.finaleTimer = 0;
      this.audio.playGramophoneStop();
      this.audio.playLightSwitch(0.35);
      this.audio.playLightSwitch(0.95);
      this.audio.playLightSwitch(1.55);
    } else {
      this.finaleTimer = 0;
      this.audio.jazzPlaying = true;
      this.audio.updateSceneMix(4, true);
    }
  }

  _syncScrollToP(p, smooth = false) {
    const maxScroll = Math.max(1, this.scrollTrack.scrollHeight - window.innerHeight);
    window.scrollTo({ top: p * maxScroll, behavior: smooth ? 'smooth' : 'auto' });
    this.targetP = p;
    if (!smooth) this.currentP = p;
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.85 ? 62 : 48;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postRT) {
      const pr = this.renderer.getPixelRatio();
      const rw = Math.max(2, Math.round(w * pr));
      const rh = Math.max(2, Math.round(h * pr));
      this.postRT.setSize(rw, rh);
      this.postMat?.uniforms.uResolution?.value.set(rw, rh);
    }
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this._update(dt);
    this._render(dt);
  }

  _update(dt) {
    this.elapsed += dt;
    const t = this.isReducedMotion ? 0 : this.elapsed;

    const smoothFactor = this.isScreenshotMode ? 1.0 : dampFactor(4.3, dt);
    this.prevP = this.currentP;
    this.currentP = lerp(this.currentP, this.targetP, smoothFactor);
    const vel = dt > 0 ? Math.min(1, Math.abs(this.currentP - this.prevP) / dt * 4.5) : 0;
    this.scrollVelocity = lerp(this.scrollVelocity, vel, dampFactor(5.5, dt));

    const pSmooth = this.isScreenshotMode ? 1.0 : dampFactor(3.8, dt);
    this.pointer.sx = lerp(this.pointer.sx, this.isReducedMotion ? 0 : this.pointer.x, pSmooth);
    this.pointer.sy = lerp(this.pointer.sy, this.isReducedMotion ? 0 : this.pointer.y, pSmooth);

    if (this.params.has('flash')) {
      const [fx, fy] = this.params.get('flash').split(',').map(Number);
      if (Number.isFinite(fx) && Number.isFinite(fy)) {
        this.pointer.sx = fx;
        this.pointer.sy = fy;
        this.pointer.active = true;
        this.mouseNdc.set(fx, fy);
      }
    }

    const p = this.currentP;

    let activeAct = 1;
    if (p < 0.22) activeAct = 1;
    else if (p < 0.525) activeAct = 2;
    else if (p < 0.805) activeAct = 3;
    else activeAct = 4;

    this.activeAct = activeAct;
    if (activeAct !== this.lastStingerAct) {
      this.lastStingerAct = activeAct;
      if (!this.isScreenshotMode && !this.finaleTriggered && this.stingerEl && activeAct > 1) {
        const meta = {
          2: ['MANHATTAN AVENUE', '11:52 PM · RAIN ON FIFTH'],
          3: ['MERCER ALLEY', '11:58 PM · THE RED DOOR'],
          4: ['THE MIDNIGHT CLUB', '00:00 · FINAL TESTIMONY'],
        }[activeAct];
        if (meta) {
          if (this.stingerTitleEl) this.stingerTitleEl.textContent = meta[0];
          if (this.stingerSubEl) this.stingerSubEl.textContent = meta[1];
          this.stingerEl.classList.add('is-visible');
          clearTimeout(this.stingerTimer);
          this.stingerTimer = setTimeout(() => this.stingerEl.classList.remove('is-visible'), 2300);
        }
      } else if (activeAct === 1 && this.stingerEl) {
        clearTimeout(this.stingerTimer);
        this.stingerEl.classList.remove('is-visible');
      }
    }

    // Organic Midnight Manhattan Thunder-Lightning Storm (Forked 3D Bolts + Multi-Stroke Sheet Flash + Thunder Foley in Acts I–III!)
    if (this.clickRippleTimer > 0) this.clickRippleTimer = Math.max(0, this.clickRippleTimer - dt);
    if (this.lampFlickerTimer > 0) this.lampFlickerTimer = Math.max(0, this.lampFlickerTimer - dt);
    if (this.cameraFlashTimer > 0) this.cameraFlashTimer = Math.max(0, this.cameraFlashTimer - dt);
    if (this.micPulseTimer > 0) this.micPulseTimer = Math.max(0, this.micPulseTimer - dt);
    if (this.pianoPulseTimer > 0) this.pianoPulseTimer = Math.max(0, this.pianoPulseTimer - dt);
    if (this.customWhisperTimer > 0) this.customWhisperTimer = Math.max(0, this.customWhisperTimer - dt);

    const forceBolt = this.isScreenshotMode && this.params.get('lightning') === '1';
    if (forceBolt && activeAct <= 3) {
      this.lightningFlash = 0.96;
      this.lightningProgress = 1.0;
      this.lightningAfterglow = 0.08;
    } else if (!this.isScreenshotMode && !this.isReducedMotion && activeAct <= 3) {
      // Act I lightning is purely interactive (sky click / T key); rain Acts II & III have occasional storm flashes
      if (activeAct >= 2 && t >= this.nextLightningAt) {
        this.triggerLightning();
      }
      this.lightningAge += dt;
      const age = this.lightningAge;
      if (age < 0.84) {
        const stroke1 = Math.exp(-Math.pow((age - 0.055) / 0.045, 2));
        const stroke2 = Math.exp(-Math.pow((age - 0.23) / 0.068, 2)) * 0.86;
        const glowTail = Math.exp(-Math.pow((age - 0.42) / 0.17, 2)) * 0.28;
        this.lightningFlash = clamp(stroke1 + stroke2 + glowTail, 0, 1);
        this.lightningProgress = clamp(age / 0.048, 0.04, 1.0);
        this.lightningAfterglow = smoothstep(0.14, 0.62, age);
        if (!this.thunderPlayed && age > 0.02) {
          this.thunderPlayed = true;
          this.audio.playThunder?.(activeAct === 1 ? 0.65 : activeAct === 3 ? 1.1 : 0.95, activeAct === 1);
        }
      } else {
        this.lightningFlash = 0;
        this.lightningAfterglow = 0;
      }
    } else {
      this.lightningFlash = 0;
      this.lightningAfterglow = 0;
    }
    if (!this.isScreenshotMode && dt > 0) {
      this.investigationLog.actSec[activeAct] += dt;
    }
    this.audio.updateSceneMix(activeAct, !this.finaleTriggered);

    // Header chrome & Case Folder hidden at p = 0, revealed smoothly on scroll!
    const showChrome = p > 0.03;
    if (this.hudHeader) {
      this.hudHeader.classList.toggle('is-visible', showChrome);
      this.hudHeader.inert = !showChrome;
    }
    if (this.caseFolderEl) {
      this.caseFolderEl.classList.toggle('is-visible', showChrome && !this.isScreenshotMode);
    }
    if (this.actToolBtn && this.actToolLabel) {
      this.actToolBtn.hidden = !showChrome || this.isScreenshotMode;
      this.actToolBtn.classList.toggle('is-crimson', activeAct === 3 && this.act3RedLens);
      if (activeAct === 1) this.actToolLabel.textContent = this.deskLampOff ? 'Lamp: Off' : 'Lamp: On';
      else if (activeAct === 2) this.actToolLabel.textContent = 'Car Radio';
      else if (activeAct === 3) this.actToolLabel.textContent = this.act3RedLens ? 'Red Lens: On' : 'Red Lens';
      else this.actToolLabel.textContent = 'Reverse 78 RPM ↺';
    }

    // Opening Cover Title (Act I — calm midnight sky pocket above spires, pushes past camera on dive!)
    if (this.coverOverlay) {
      const titleFade = 1.0 - smoothstep(0.02, 0.13, p);
      this.coverOverlay.style.opacity = titleFade.toFixed(3);
      this.coverOverlay.style.transform = `translate3d(${(-this.pointer.sx * 16).toFixed(1)}px, ${(
        -this.pointer.sy * 8 -
        p * 260
      ).toFixed(1)}px, 0) scale(${(1 + p * 0.75).toFixed(3)})`;
      this.coverOverlay.style.visibility = titleFade < 0.01 ? 'hidden' : 'visible';
    }

    // Act rail active diamond
    if (this.actRail) {
      this.actRail.querySelectorAll('[data-act]').forEach((el) => {
        el.classList.toggle('is-active', Number(el.getAttribute('data-act')) === activeAct);
      });
    }

    // Aperture mist veil strictly peaks at the exact window-pass (0.22) & crimson-door-pass (0.805) seams
    const windowMist = Math.exp(-Math.pow((p - 0.22) / 0.028, 2)) * 0.92;
    const doorMist = Math.exp(-Math.pow((p - 0.805) / 0.022, 2)) * 0.88;
    if (this.transitionVeil) {
      const vOp = Math.max(windowMist, doorMist);
      this.transitionVeil.style.opacity = vOp.toFixed(3);
      this.transitionVeil.style.background =
        doorMist > windowMist
          ? 'radial-gradient(circle at 50% 50%, rgba(212, 162, 92, 0.55) 0%, rgba(8, 13, 24, 0.96) 72%)'
          : 'radial-gradient(circle at 50% 50%, rgba(32, 53, 76, 0.82) 0%, rgba(8, 15, 32, 0.98) 76%)';
    }

    // Act II -> Act III 3D Fluted Corner Column Occlusion Wipe (p ∈ [0.49, 0.56])
    this.inWipe23 = p > 0.49 && p < 0.56;
    if (this.inWipe23) {
      const wt = smoothstep(0.49, 0.56, p);
      this.wipeColumn.visible = true;
      const colX = lerp(1.32, -1.32, wt);
      this.wipeColumn.position.set(colX, 0, 0);
      this.splitScreenX = clamp((colX * 0.5 + 0.5) * window.innerWidth, 0, window.innerWidth);
    } else {
      this.wipeColumn.visible = false;
      this.splitScreenX = p <= 0.49 ? window.innerWidth : 0;
    }

    // Update active scenes cleanly
    let whisperMsg = '';
    if (p < 0.25) {
      whisperMsg = this._updateAct1(p, t, dt);
    }
    if (p >= 0.20 && p < 0.57) {
      const w2 = this._updateAct2(p, t, dt);
      if (activeAct === 2 && w2) whisperMsg = w2;
    }
    if (p > 0.48 && p < 0.84) {
      const w3 = this._updateAct3(p, t, dt);
      if (activeAct === 3) whisperMsg = w3;
    }
    if (p >= 0.79) {
      const w4 = this._updateAct4(p, t, dt);
      if (activeAct === 4) whisperMsg = w4;
    }

    if (this.whisperEl) {
      const displayWhisper = this.customWhisperTimer > 0.05 ? this.customWhisper : whisperMsg;
      this.whisperEl.textContent = displayWhisper;
      this.whisperEl.classList.toggle('is-visible', Boolean(displayWhisper));
    }
    if (this.clueCounterEl) {
      const showClues = activeAct === 3 && this.discoveredClues.size > 0;
      this.clueCounterEl.textContent =
        this.discoveredClues.size === 1
          ? 'Mark revealed in Mercer Alley'
          : 'Mercer Alley markings uncovered';
      this.clueCounterEl.classList.toggle('is-visible', showClues);
    }
  }

  _updateAct1(p, t, dt) {
    const a1 = this.act1;
    const localP = clamp(p / 0.22, 0, 1);

    // Stronger 3D Spatial Depth: starts inside penthouse behind office_frame, glides boldly PAST
    // detective straight THROUGH the panoramic glass into the DA3 3D reconstructed Manhattan skyline!
    const dive = smoothstep(0.14, 1.0, localP);
    const camZ = lerp(0.72, -10.4, dive);
    const camX = lerp(-0.18, -0.36, dive) + this.pointer.sx * 0.54;
    const camY = lerp(1.66, 1.48, dive) + this.pointer.sy * 0.22;
    const lookY = lerp(1.76, 1.24, dive) - this.pointer.sy * 0.28;

    // Update DA3 3D skyline shader time & storm lightning response
    if (a1.spatialMats) {
      a1.spatialMats.forEach((m) => {
        m.uniforms.uTime.value = t;
        m.uniforms.uLightning.value = this.lightningFlash;
      });
    }
    if (a1.lightningBoltMat) {
      a1.lightningBoltMat.uniforms.uFlash.value = this.lightningFlash;
      a1.lightningBoltMat.uniforms.uSeed.value = this.lightningSeed;
      a1.lightningBoltMat.uniforms.uProgress.value = this.lightningProgress;
      a1.lightningBoltMat.uniforms.uAfterglow.value = this.lightningAfterglow || 0;
      a1.lightningBolt.position.x = 1.8 + this.lightningOffsetX * 8.5;
    }

    // Sweeping 1936 Manhattan searchlights behind foreground skyscrapers
    a1.searchlights.forEach((sl, idx) => {
      sl.rotation.z = sl.userData.baseRot + Math.sin(t * (0.28 + idx * 0.11) + idx * 2.1) * 0.24;
    });
    a1.mistMat.uniforms.uTime.value = t;
    a1.moteMat.uniforms.uTime.value = t;
    if (a1.officeFrameMat) {
      a1.officeFrameMat.uniforms.uTime.value = t;
      a1.officeFrameMat.uniforms.uLightLevel.value = this.deskLampOff ? 0.56 : 1.04;
      a1.officeFrameMat.uniforms.uLightning.value = this.lightningFlash;
    }
    if (a1.lightningGlowMat) {
      a1.lightningGlowMat.uniforms.uOpacity.value = this.lightningFlash * 0.65;
    }
    if (a1.nearCornice) {
      // Ultra-near penthouse cornice rushes dramatically upward & offscreen as you dive through glass!
      a1.nearCornice.position.y = 3.35 + dive * 2.6 + this.pointer.sy * 0.35;
      a1.nearCornice.position.x = -this.pointer.sx * 0.45;
    }
    if (a1.smokeMat) a1.smokeMat.uniforms.uTime.value = t * 0.72;
    if (a1.windowRainMat) {
      a1.windowRainMat.uniforms.uTime.value = t;
      a1.windowRainMat.uniforms.uLightning.value = this.lightningFlash;
    }
    a1.deskLampGlowMat.uniforms.uTime.value = t;
    a1.waxGlowMat.uniforms.uTime.value = t;

    // Venetian blind slats subtly descend & tilt with scroll progress (or rattle low when clicked!)
    this.blindsMix = lerp(this.blindsMix, this.blindsClosed ? 1 : 0, Math.min(1, dt * 7));
    const slatBaseY = a1.isSpatialV4 ? 2.62 : 5.05;
    a1.blindSlats.forEach((slat, i) => {
      slat.position.y = slatBaseY - i * (0.135 + localP * 0.045 + this.blindsMix * 0.16) - localP * 0.42 - this.blindsMix * 0.28;
      slat.rotation.x = 0.30 + localP * 0.48 + this.blindsMix * 0.62 + Math.sin(t * 0.9 + i * 0.4) * 0.03;
    });

    // Breath-fog condensation on window when dragging in Act I (reveals Morse transmission!)
    if (this.breathFogEl) {
      const fogTarget = this.fogDragActive && localP < 0.45 ? 1.0 : 0.0;
      this.fogIntensity = lerp(this.fogIntensity, fogTarget, Math.min(1, dt * 3.5));
      const active = this.fogIntensity > 0.12;
      this.breathFogEl.classList.toggle('is-active', active);
      this.breathFogEl.style.visibility = active ? 'visible' : 'hidden';
      if (this.fogDragActive) {
        this.breathFogEl.style.setProperty('--fog-x', `${((this.pointer.x + 1) * 50).toFixed(1)}%`);
        this.breathFogEl.style.setProperty('--fog-y', `${((1 - this.pointer.y) * 50).toFixed(1)}%`);
        if (this.fogIntensity > 0.45) {
          this._logEvidence('morse_window', 'WINDOW MORSE CODE', 'Breath on glass reveals “MERCER · 00:00”');
        }
      }
    }

    // Detective poised looking over Manhattan, gently shifts coat in night draft
    a1.detective.mat.uniforms.uTime.value = t;
    a1.detective.mat.uniforms.uWindAmp.value = this.isReducedMotion ? 0 : 0.45;
    a1.detective.reflMat.uniforms.uTime.value = t;

    const camPos = new THREE.Vector3(camX, camY, camZ);
    const lookAt = new THREE.Vector3(
      lerp(0.12, 0.0, dive) - this.pointer.sx * 0.52,
      lookY,
      -28.0
    );
    this.act1CamState = { pos: camPos, lookAt };

    // Raycast desk letter & brass banker's lamp hover
    let hoverLetter = false;
    let hoverLamp = false;
    if (localP < 0.52) {
      this.camera.position.copy(camPos);
      this.camera.lookAt(lookAt);
      this.camera.updateMatrixWorld(true);
      this.raycaster.setFromCamera(this.mouseNdc, this.camera);
      hoverLetter = this.raycaster.intersectObject(a1.letterMesh, false).length > 0;
      if (a1.deskLampHit) hoverLamp = this.raycaster.intersectObject(a1.deskLampHit, false).length > 0;
    }
    this.letterHover = lerp(this.letterHover, hoverLetter ? 1 : 0, Math.min(1, dt * 8));
    this.lampHover = lerp(this.lampHover, hoverLamp ? 1 : 0, Math.min(1, dt * 8));
    const lampBreath = this.isReducedMotion ? 1.0 : (0.95 + 0.05 * Math.sin(t * 2.4) * Math.cos(t * 1.1));
    a1.deskLampGlowMat.uniforms.uOpacity.value = this.deskLampOff ? 0.02 : (0.44 + this.lampHover * 0.28) * lampBreath;
    if (a1.morseBeaconMat) {
      // Rhythmic Morse dot-dash flash across Manhattan tower when desk lamp is OFF!
      const morsePulse = ((Math.floor(t * 3.2) % 6) === 0 || (Math.floor(t * 3.2) % 6) === 2 || (Math.floor(t * 3.2) % 6) === 3) ? 0.85 : 0.08;
      a1.morseBeaconMat.uniforms.uOpacity.value = this.deskLampOff ? morsePulse : 0.0;
    }
    const waxBreath = this.isReducedMotion ? 1.0 : (0.92 + 0.08 * Math.sin(t * 1.9 + 0.7));
    a1.waxGlowMat.uniforms.uOpacity.value = (0.36 + this.letterHover * 0.48) * waxBreath;

    if (this.activeAct === 1) {
      const hoverBlinds = !hoverLetter && !hoverLamp && this.mouseNdc.y > 0.56;
      const hoverSky = !hoverLetter && !hoverLamp && this.mouseNdc.y > 0.14 && this.mouseNdc.y <= 0.56;
      this.canvas.style.cursor = hoverLetter || hoverLamp || hoverBlinds || hoverSky ? 'pointer' : 'default';
      this.reticle.setState(
        hoverLetter || hoverLamp || hoverBlinds || hoverSky ? 'action' : 'default',
        hoverLetter ? 'READ' : hoverLamp ? 'LAMP' : hoverBlinds ? 'BLINDS' : hoverSky ? 'STORM' : ''
      );
    }
    if (hoverLetter) return 'Read the crimson-sealed letter (hold to lamp light)';
    if (hoverLamp) return this.deskLampOff ? 'Switch desk lamp back ON' : 'Switch desk lamp OFF to spot skyline signal';
    if (this.mouseNdc.y > 0.56) return 'Click Venetian blinds to rattle slats';
    return '';
  }

  _updateAct2(p, t, dt) {
    const a2 = this.act2;
    const localP = clamp((p - 0.22) / 0.30, 0, 1);

    if (a2.isSpatialV4) {
      // Artifact-free single-view cone dolly (stays inside safe depth envelope while independent
      // foreground columns, streetlamps, sedans & rain deliver bold 3D parallax!)
      const camZ = lerp(0.55, -4.75, smoothstep(0.0, 1.0, localP));
      const passShoulder = smoothstep(0.18, 0.72, localP);
      const alleyTurn = smoothstep(0.75, 1.0, localP);
      const povBreath = this.isReducedMotion ? 0 : Math.sin(t * 1.45) * 0.020 * passShoulder;
      const camX = lerp(-0.14, 0.20, passShoulder) + alleyTurn * 0.24 + this.pointer.sx * 0.28;
      const camY = a2.eyeOffsetY + lerp(0.02, -0.32, localP) + povBreath + this.pointer.sy * 0.11;

      // Firmly planted Detective beside the 1936 sedan — camera glides silkily past his right shoulder into POV!
      const detX = -0.82;
      const detZ = -4.15;
      a2.detective.group.position.set(detX, a2.groundY(detX, detZ) + 0.02, detZ);
      a2.detective.mat.uniforms.uTime.value = t;
      a2.detective.mat.uniforms.uWindAmp.value = this.isReducedMotion ? 0 : 0.85;
      a2.detective.mat.uniforms.uRimStrength.value = 0.48;
      a2.detective.reflMat.uniforms.uTime.value = t;
      a2.detective.group.visible = camZ > detZ + 0.85;

      // Distant approaching twin headlights gliding smoothly down the open center lane (zero wall clipping!)
      const passZ = -34 + ((t * 2.6) % 19);
      a2.passingCarGroup.position.set(0.55, a2.groundY(0.55, passZ) + 0.05, passZ);
      if (a2.dynamicProps) {
        a2.dynamicProps.forEach((m) => {
          m.uniforms.uTime.value = t;
          m.uniforms.uLightning.value = this.lightningFlash * 0.85;
        });
      }
      if (a2.nearCols) {
        // Ultra-near columns sweep dramatically outward as camera pushes down the avenue!
        a2.nearCols[0].position.x = -3.95 - localP * 1.45 - this.pointer.sx * 0.45;
        a2.nearCols[1].position.x = 3.95 + localP * 1.45 - this.pointer.sx * 0.45;
      }
      if (a2.nearRain) a2.nearRain.material.uniforms.uTime.value = t * 1.35;

      a2.searchlights.forEach((sl, idx) => {
        sl.rotation.z = sl.userData.baseRot + Math.sin(t * (0.26 + idx * 0.12) + idx * 1.8) * 0.22;
      });

      // Right-side Art Deco Jazz Marquee hover warmth & click target
      const isNearMarquee = this.pointer.sx > 0.16 && this.pointer.sy > -0.16 && this.pointer.sy < 0.38 && localP > 0.08 && localP < 0.72;
      this.marqueeHover = lerp(this.marqueeHover, isNearMarquee ? 1.0 : 0.0, Math.min(1, dt * 6));
      const filamentPulse = 0.94 + 0.06 * Math.sin(t * 9.0) * Math.sin(t * 2.3);
      a2.marqueeGlowMat.uniforms.uTime.value = t;
      a2.marqueeGlowMat.uniforms.uOpacity.value = (0.30 + this.marqueeHover * 0.34) * filamentPulse;

      const camPos = new THREE.Vector3(camX, camY, camZ);
      const lookAt = new THREE.Vector3(
        lerp(0.0, 0.75, alleyTurn) - this.pointer.sx * 0.46,
        a2.eyeOffsetY + lerp(-0.08, -1.25, localP) - this.pointer.sy * 0.24,
        camZ - 15.0
      );
      this.act2CamState = { pos: camPos, lookAt };

      // Interactive pointer wet-asphalt water ripple world projection!
      let rippleStrength = 0.0;
      const rippleWorld = new THREE.Vector3(0, 0, camZ - 7.5);
      if (this.pointer.active && this.pointer.y < -0.05) {
        this.camera.position.copy(camPos);
        this.camera.lookAt(lookAt);
        this.camera.updateMatrixWorld(true);
        const rDir = new THREE.Vector3(this.mouseNdc.x, this.mouseNdc.y, 0.5).unproject(this.camera).sub(camPos).normalize();
        if (rDir.y < -0.04) {
          const hitT = clamp((a2.groundY(0, camZ - 6) - camPos.y) / rDir.y, 2.0, 26.0);
          rippleWorld.copy(camPos).addScaledVector(rDir, hitT);
          this.lastRippleWorld = rippleWorld.clone();
          rippleStrength = clamp((-this.pointer.y - 0.05) * 1.8, 0.0, 1.0);
        }
      }
      if (this.clickRippleTimer > 0.01) {
        rippleWorld.copy(this.clickRipplePos);
        rippleStrength = Math.max(rippleStrength, clamp(this.clickRippleTimer * 0.85, 0, 1.55));
      }

      a2.spatialMats.forEach((m) => {
        m.uniforms.uTime.value = t;
        m.uniforms.uLightning.value = this.lightningFlash;
        m.uniforms.uDetectivePos.value.set(detX, a2.groundY(detX, detZ), detZ);
        m.uniforms.uDetectiveVisible.value = a2.detective.group.visible ? 1.0 : 0.0;
        m.uniforms.uWarmBoost.value = this.marqueeHover;
        m.uniforms.uPassCarZ.value = passZ;
        m.uniforms.uRipplePos.value.copy(rippleWorld);
        m.uniforms.uRippleStrength.value = rippleStrength;
      });
      if (a2.lightningBoltMat) {
        a2.lightningBoltMat.uniforms.uFlash.value = this.lightningFlash;
        a2.lightningBoltMat.uniforms.uSeed.value = this.lightningSeed;
        a2.lightningBoltMat.uniforms.uProgress.value = this.lightningProgress;
        a2.lightningBoltMat.uniforms.uAfterglow.value = this.lightningAfterglow || 0;
        a2.lightningBolt.position.x = 0.8 + this.lightningOffsetX * 10.0;
      }
      a2.rain.material.uniforms.uTime.value = t;
      a2.rain.material.uniforms.uLightning.value = this.lightningFlash;
      if (a2.nearRain) {
        a2.nearRain.material.uniforms.uTime.value = t;
        a2.nearRain.material.uniforms.uLightning.value = this.lightningFlash;
      }
      if (a2.splashes) a2.splashes.material.uniforms.uTime.value = t;
      a2.steamMats.forEach((sm) => (sm.uniforms.uTime.value = t));
      const lampSputter = this.lampFlickerTimer > 0.05
        ? (0.22 + 0.78 * (Math.abs(Math.sin(t * 28.0)) > 0.35 ? 1 : 0))
        : 1.0;
      a2.lampGlows.forEach((gm, idx) => {
        gm.uniforms.uTime.value = t;
        if (idx < 3 && gm.userData.baseOp == null) gm.userData.baseOp = gm.uniforms.uOpacity.value;
        if (idx < 3) gm.uniforms.uOpacity.value = gm.userData.baseOp * lampSputter;
      });

      // Raycast parked 1936 Black Sedan for Philco Car Radio interaction
      let hoverSedan = false;
      if (a2.carNearL && this.activeAct === 2) {
        this.camera.position.copy(camPos);
        this.camera.lookAt(lookAt);
        this.camera.updateMatrixWorld(true);
        this.raycaster.setFromCamera(this.mouseNdc, this.camera);
        hoverSedan = this.raycaster.intersectObject(a2.carNearL, false).length > 0;
      }
      this.sedanHover = lerp(this.sedanHover, hoverSedan ? 1 : 0, Math.min(1, dt * 8));

      if (this.activeAct === 2) {
        const hoverSky2 = !hoverSedan && !isNearMarquee && this.mouseNdc.y > 0.42;
        const hoverLamp2 = !hoverSedan && !isNearMarquee && Math.abs(this.mouseNdc.x) > 0.56 && this.mouseNdc.y > -0.15 && this.mouseNdc.y <= 0.42;
        const hoverPuddle2 = this.mouseNdc.y < -0.15;
        const anyHover2 = hoverSedan || isNearMarquee || hoverPuddle2 || hoverSky2 || hoverLamp2;
        this.canvas.style.cursor = anyHover2 ? 'pointer' : 'default';
        this.reticle.setState(
          anyHover2 ? 'action' : 'default',
          hoverSedan ? 'RADIO' : isNearMarquee ? 'JAZZ' : hoverSky2 ? 'STORM' : hoverLamp2 ? 'LAMP' : hoverPuddle2 ? 'RIPPLE' : ''
        );
      }
      if (hoverSedan) return 'Click 1936 sedan to tune the Philco police radio';
      if (isNearMarquee) return 'Click the flickering jazz club marquee';
      if (this.mouseNdc.y > 0.42) return 'Click storm sky (or press T) for lightning';
      if (this.mouseNdc.y < -0.15) return 'Click wet asphalt puddle for splash & reflection';
      return '';
    }

    // Legacy fallback path
    const detX = -0.62;
    const detZ = -4.25;
    a2.detective.group.position.set(detX, 0, detZ);
    a2.detective.mat.uniforms.uTime.value = t;
    a2.detective.mat.uniforms.uWindAmp.value = this.isReducedMotion ? 0 : 0.8;
    a2.detective.mat.uniforms.uRimStrength.value = 0.44;
    a2.detective.reflMat.uniforms.uTime.value = t;

    const camZ = lerp(0.55, -14.8, smoothstep(0.0, 1.0, localP));
    const passShoulder = smoothstep(0.08, 0.42, localP);
    const alleyTurn = smoothstep(0.72, 1.0, localP);
    const povBreath = this.isReducedMotion ? 0 : Math.sin(t * 1.45) * 0.022 * passShoulder;
    const camX = lerp(-0.14, 0.24, passShoulder) + alleyTurn * 0.65 + this.pointer.sx * 0.32;
    const camY = lerp(1.52, 1.56, localP) + povBreath + this.pointer.sy * 0.14;

    a2.detective.group.visible = camZ > detZ + 0.55;
    a2.passingCarGroup.position.z = -38 + ((t * 2.6) % 24);
    if (a2.skyBridge) {
      a2.skyBridge.trainGroup.position.x = -10.5 + ((t * 2.2 + 5.8) % 21.0);
      a2.skyBridge.clockGlowMat.uniforms.uTime.value = t;
    }
    if (a2.searchlights) {
      a2.searchlights.forEach((sl, idx) => {
        sl.rotation.z = sl.userData.baseRot + Math.sin(t * (0.26 + idx * 0.12) + idx * 1.8) * 0.22;
      });
    }
    if (a2.bladeR) a2.bladeR.haloMat.uniforms.uTime.value = t;
    if (a2.bladeL) a2.bladeL.haloMat.uniforms.uTime.value = t;

    const isNearMarquee = this.pointer.sx < -0.18 && this.pointer.sy > -0.12 && localP > 0.14 && localP < 0.65;
    this.marqueeHover = lerp(this.marqueeHover, isNearMarquee ? 1.0 : 0.0, Math.min(1, dt * 6));
    const filamentPulse = 0.95 + 0.05 * Math.sin(t * 9.0) * Math.sin(t * 2.3);
    a2.marquee.signMat.color
      .set('#BFA67B')
      .lerp(new THREE.Color('#F5DCAA'), this.marqueeHover * 0.45)
      .multiplyScalar(filamentPulse);
    a2.marquee.underGlow.material.uniforms.uOpacity.value = 0.36 + this.marqueeHover * 0.25;

    a2.ped1.position.z = -10.8 - ((t * 0.18) % 6.5);
    a2.ped2.position.z = -16.8 - ((t * 0.15) % 5.5);

    a2.projMats.forEach((m) => {
      m.uniforms.uTime.value = t;
      m.uniforms.uDetectivePos.value.set(detX, 0, detZ);
      m.uniforms.uDetectiveVisible.value = a2.detective.group.visible ? 1.0 : 0.0;
      m.uniforms.uWarmBoost.value = this.marqueeHover;
    });
    a2.rain.material.uniforms.uTime.value = t;
    a2.steamMats.forEach((sm) => (sm.uniforms.uTime.value = t));
    a2.lampGlows.forEach((gm) => (gm.uniforms.uTime.value = t));

    if (this.activeAct === 2) {
      this.canvas.style.cursor = 'default';
      this.reticle.setState(isNearMarquee ? 'action' : 'default', isNearMarquee ? 'JAZZ' : '');
    }

    this.act2CamState = {
      pos: new THREE.Vector3(camX, camY, camZ),
      lookAt: new THREE.Vector3(
        lerp(-0.10, 0.85, alleyTurn) - this.pointer.sx * 0.38,
        lerp(2.60, 2.04, localP) - this.pointer.sy * 0.22,
        camZ - 14.0
      ),
    };
  }

  _updateAct3(p, t, dt) {
    const a3 = this.act3;
    const localP = clamp((p - 0.525) / 0.28, 0, 1);

    // V4 Spatial Reconstruction path (Depth Anything 3 + PlayBanana3 Screened Poisson + Toon Flashlight!)
    if (a3.isSpatialV4) {
      const doorEntryPush = smoothstep(0.84, 1.0, localP);
      const camZ = lerp(0.0, a3.doorZ * 0.46, lerp(localP * 0.88, 1.0, doorEntryPush));
      const camX = Math.sin(localP * Math.PI) * 0.28 + this.pointer.sx * 0.22;
      const camY = a3.eyeOffsetY + lerp(0.0, -0.45, localP) + this.pointer.sy * 0.09;

      const scrollAutoOpen = smoothstep(0.78, 0.95, localP);
      const effectiveDoorTarget = Math.max(this.doorOpenTarget, scrollAutoOpen);
      this.doorOpen = lerp(this.doorOpen, effectiveDoorTarget, this.isScreenshotMode ? 1.0 : dampFactor(3.8, dt));
      a3.doorPivot.rotation.y = -this.doorOpen * THREE.MathUtils.degToRad(74);
      a3.handleLever.rotation.z = -Math.sin(Math.min(1, this.doorOpen * 3.5) * Math.PI) * 0.35;
      const opening = smoothstep(0.0, 1.0, this.doorOpen);
      const glowUniforms = a3.interiorWarmGlow?.material?.uniforms;
      if (glowUniforms) {
        glowUniforms.uOpacity.value = opening * 0.86;
        glowUniforms.uTime.value = t;
      }
      a3.doorRayMats?.forEach((rm, idx) => {
        rm.uniforms.uTime.value = t + idx * 0.9;
        rm.uniforms.uStrength.value = opening * (idx === 1 ? 0.38 : 0.24);
      });
      if (a3.nearAlleyFrame) {
        a3.nearAlleyFrame.position.x = -1.35 - localP * 1.15 - this.pointer.sx * 0.42;
        a3.nearAlleyFrame.position.y = a3.eyeOffsetY + 1.05 + localP * 0.75 + this.pointer.sy * 0.28;
        const frameTime = a3.nearAlleyFrame.material?.uniforms?.uTime;
        if (frameTime) frameTime.value = t;
      }
      if (a3.darkEyesMat) {
        const blink = (t % 4.2) > 4.08 ? 0.12 : 1.0;
        a3.darkEyesMat.opacity = lerp(a3.darkEyesMat.opacity, !this.act3FlashOn ? 0.94 * blink : 0.0, Math.min(1, dt * 8));
      }
      // Staring into the dark doorway for 1.8s triggers heartbeat & logs Watcher clue!
      if (!this.act3FlashOn && this.activeAct === 3) {
        this.darkStareTimer += dt;
        if (this.darkStareTimer > 1.8 && !this.evidenceLog.has('dark_watcher')) {
          this.audio.playHeartbeat?.();
          this._logEvidence('dark_watcher', 'WATCHER IN THE DARK', 'Golden eyes stared back from behind the locked crimson door.');
        }
      } else {
        this.darkStareTimer = 0;
      }

      // Firmly planted human-scale Detective on right cobblestone curb (NEVER skates across crimson door!)
      // As camera pushes deeper into the alley, it smoothly passes his left shoulder into 1st-person flashlight POV!
      const detX = 0.84;
      const detZ = -4.9;
      a3.detective.group.position.set(detX, a3.groundY(detX, detZ) + 0.03, detZ);
      a3.detective.group.visible = camZ > detZ + 1.05;
      a3.detective.mat.uniforms.uTime.value = t;
      a3.detective.mat.uniforms.uLightning.value = this.lightningFlash * 1.25;
      a3.detective.reflMat.uniforms.uTime.value = t;

      const camPos = new THREE.Vector3(camX, camY, camZ);
      const lookTarget = new THREE.Vector3(
        a3.doorCenterX * 0.5 + this.pointer.sx * 0.18,
        a3.eyeOffsetY + lerp(-0.08, -0.52, localP) + this.pointer.sy * 0.12,
        a3.doorZ
      );
      this.act3CamState = { pos: camPos, lookAt: lookTarget };

      this.camera.position.copy(camPos);
      this.camera.lookAt(lookTarget);
      this.camera.updateMatrixWorld(true);

      const aimNdc = this.pointer.active
        ? this.mouseNdc
        : new THREE.Vector2(Math.sin(t * 0.45) * 0.42, 0.02);
      this.raycaster.setFromCamera(aimNdc, this.camera);
      const hoveringDoor = this.raycaster.intersectObject(a3.doorLeaf, false).length > 0 && this.activeAct === 3;

      const flashOrigin = new THREE.Vector3(camX + 0.34, camY - 0.16, camZ - 0.35);
      const rayDir = new THREE.Vector3(aimNdc.x, aimNdc.y, 0.5).unproject(this.camera).sub(camPos).normalize();
      const flashTarget = camPos.clone().addScaledVector(rayDir, 9.5);
      const flashDir = flashTarget.sub(flashOrigin).normalize();
      const flashActive = this.act3FlashOn ? smoothstep(0.51, 0.56, p) * (1.0 - doorEntryPush) : 0.0;

      if (flashActive > 0.3) {
        if (aimNdc.x < -0.34 && aimNdc.y > -0.25 && aimNdc.y < 0.38 && !this.discoveredClues.has('mercer')) {
          this.discoveredClues.add('mercer');
          this.audio.playClueChime();
          this.reticle.spawnRipple(undefined, undefined, 'crimson');
          this._logEvidence('mercer', 'MERCER ALLEY SIGIL', 'Crimson eye chevron etched in wet mortar · 1936.');
        }
        if (aimNdc.x > 0.34 && aimNdc.y > -0.25 && aimNdc.y < 0.38 && !this.discoveredClues.has('lazarus')) {
          this.discoveredClues.add('lazarus');
          this.audio.playClueChime();
          this.reticle.spawnRipple(undefined, undefined, 'crimson');
          this._logEvidence('lazarus', 'ASK FOR LAZARUS', 'Chalk directive pointing toward the crimson door.');
        }
        if (this.act3RedLens && Math.abs(aimNdc.x) > 0.22 && !this.evidenceLog.has('red_lens_cipher')) {
          this.audio.playClueChime();
          this.reticle.spawnRipple(undefined, undefined, 'crimson');
          this._logEvidence('red_lens_cipher', 'RED LENS BLOOD INK', 'Darkroom crimson filter exposes wall cipher: LOCK 3-9-6.');
        }
      }

      a3.flashCone.visible = flashActive > 0.01;
      a3.flashCone.position.copy(flashOrigin);
      a3.flashCone.lookAt(flashOrigin.clone().add(flashDir));
      a3.coneMat.uniforms.uStrength.value = flashActive * 0.65;
      a3.coneMat.uniforms.uColor.value.set(this.act3RedLens ? '#E0424F' : '#F2D59B');
      a3.coneMat.uniforms.uTime.value = t;

      a3.handleMat.color.set(hoveringDoor ? '#FFE6AE' : '#DFB978');
      if (this.activeAct === 3) {
        const hoverSky3 = !hoveringDoor && Math.abs(this.mouseNdc.x) < 0.30 && this.mouseNdc.y > 0.32;
        const hoverClueWall = !hoveringDoor && this.act3FlashOn && Math.abs(this.mouseNdc.x) > 0.26 && this.mouseNdc.y > -0.28 && this.mouseNdc.y < 0.42;
        this.canvas.style.cursor = hoveringDoor || hoverSky3 ? 'pointer' : 'crosshair';
        this.reticle.setState(
          hoveringDoor || hoverSky3 ? 'action' : 'flashlight',
          hoveringDoor ? (this.doorUnlocked ? 'OPEN' : 'LOCK')
            : hoverSky3 ? 'STORM'
            : hoverClueWall ? (this.act3RedLens ? 'PHOTO' : 'SCAN')
            : this.act3FlashOn ? (this.act3RedLens ? 'CRIMSON' : 'BEAM') : 'DARK'
        );
      }

      const alleyBoltFlash = clamp(this.lightningFlash * 1.35 + (this.cameraFlashTimer / 0.34) * 0.95, 0, 1.8);
      a3.spatialMats.forEach((m) => {
        m.uniforms.uTime.value = t;
        m.uniforms.uLightning.value = alleyBoltFlash;
        m.uniforms.uFlashOn.value = flashActive;
        m.uniforms.uRedLens.value = this.act3RedLens ? 1.0 : 0.0;
        m.uniforms.uFlashPos.value.copy(flashOrigin);
        m.uniforms.uFlashDir.value.copy(flashDir);
        m.uniforms.uFlashBattery.value = this.act3FlashBattery;
        m.uniforms.uDetectivePos.value.copy(a3.detective.group.position);
        m.uniforms.uDetectiveVisible.value = a3.detective.group.visible ? 1.0 : 0.0;
        m.uniforms.uDoorOpen.value = opening;
      });
      if (a3.lightningCloudMat) {
        a3.lightningCloudMat.uniforms.uOpacity.value = this.lightningFlash * 0.96;
      }
      if (a3.lightningBoltMat) {
        a3.lightningBoltMat.uniforms.uFlash.value = this.lightningFlash;
        a3.lightningBoltMat.uniforms.uSeed.value = this.lightningSeed;
        a3.lightningBoltMat.uniforms.uProgress.value = this.lightningProgress;
        a3.lightningBoltMat.uniforms.uAfterglow.value = this.lightningAfterglow || 0;
        a3.lightningBolt.position.x = -0.20 + this.lightningOffsetX * 1.45;
      }
      const doorUniforms = a3.doorFrontMat?.uniforms;
      if (doorUniforms) {
        doorUniforms.uTime.value = t;
        doorUniforms.uLightLevel.value = this.act3FlashOn ? 0.82 : 0.24;
        doorUniforms.uFlashOn.value = flashActive;
        doorUniforms.uRedLens.value = this.act3RedLens ? 1.0 : 0.0;
        doorUniforms.uFlashPos.value.copy(flashOrigin);
        doorUniforms.uFlashDir.value.copy(flashDir);
        doorUniforms.uLightning.value = alleyBoltFlash * 0.85;
      }
      if (a3.nearAlleyFrame?.material?.uniforms?.uLightning) {
        a3.nearAlleyFrame.material.uniforms.uLightning.value = alleyBoltFlash;
      }
      a3.rain.material.uniforms.uTime.value = t;
      a3.rain.material.uniforms.uLightning.value = alleyBoltFlash;
      a3.rain.material.uniforms.uFlashOn.value = flashActive;
      a3.rain.material.uniforms.uRedLens.value = this.act3RedLens ? 1.0 : 0.0;
      a3.rain.material.uniforms.uFlashPos.value.copy(flashOrigin);
      a3.rain.material.uniforms.uFlashDir.value.copy(flashDir);
      a3.rain.material.uniforms.uDoorOpen.value = this.doorOpen;
      if (a3.splashes) {
        a3.splashes.material.uniforms.uTime.value = t;
        a3.splashes.material.uniforms.uFlashOn.value = flashActive;
        a3.splashes.material.uniforms.uRedLens.value = this.act3RedLens ? 1.0 : 0.0;
        a3.splashes.material.uniforms.uFlashPos.value.copy(flashOrigin);
        a3.splashes.material.uniforms.uFlashDir.value.copy(flashDir);
        a3.splashes.material.uniforms.uDoorOpen.value = this.doorOpen;
      }

      if (hoveringDoor) return this.doorOpenTarget > 0.5 ? 'Close the crimson door' : 'Open the crimson door';
      if (!this.act3FlashOn) return 'Right-click to restore your flashlight';
      if (localP > 0.52 && this.doorOpenTarget < 0.5) return 'Click the crimson door handle';
      if (localP > 0.06 && localP <= 0.52 && this.discoveredClues.size < 2) return 'Sweep the brick walls · Right-click to kill beam';
      return '';
    }

    // Legacy projection fallback if spatial pack missing
    a3.detective.group.visible = false;

    const doorEntryPush = smoothstep(0.84, 1.0, localP);
    const camZ = lerp(-2.2, a3.doorZ + 0.55, lerp(localP * 0.82, 1.0, doorEntryPush));
    const povBreath = this.isReducedMotion ? 0 : Math.sin(t * 1.65) * 0.022;
    const povSway = this.isReducedMotion ? 0 : Math.cos(t * 0.82) * 0.018;
    const camX = povSway + this.pointer.sx * 0.24;
    const camY = lerp(1.52, 1.32, localP) + povBreath + this.pointer.sy * 0.12;

    const scrollAutoOpen = smoothstep(0.76, 0.95, localP);
    const effectiveDoorTarget = Math.max(this.doorOpenTarget, scrollAutoOpen);
    this.doorOpen = lerp(this.doorOpen, effectiveDoorTarget, this.isScreenshotMode ? 1.0 : Math.min(1, dt * 3.4));
    a3.doorPivot.rotation.y = -this.doorOpen * 1.42;
    a3.handleLever.rotation.z = -Math.sin(Math.min(1, this.doorOpen * 3.5) * Math.PI) * 0.35;

    const camPos = new THREE.Vector3(camX, camY, camZ);
    const lookTarget = new THREE.Vector3(
      a3.doorCenterX - this.pointer.sx * 0.32,
      lerp(1.62, 1.18, localP) - this.pointer.sy * 0.18,
      a3.doorZ - 4.0
    );
    this.act3CamState = { pos: camPos, lookAt: lookTarget };

    // Hand-held First-Person 3D Flashlight (slight natural right-hand offset & subtle grip sway!)
    const flashOrigin = new THREE.Vector3(
      camX + 0.26 + povSway * 0.6,
      camY - 0.32 + povBreath * 1.1,
      camZ - 0.45
    );
    this.camera.position.copy(camPos);
    this.camera.lookAt(lookTarget);
    this.camera.updateMatrixWorld(true);

    const aimNdc = this.pointer.active
      ? this.mouseNdc
      : new THREE.Vector2(Math.sin(t * 0.45) * 0.42, 0.04);

    this.raycaster.setFromCamera(aimNdc, this.camera);
    const hits = this.raycaster.intersectObjects(a3.rayTargets, false);
    let flashTarget = new THREE.Vector3(aimNdc.x * 2.6, 1.6 + aimNdc.y * 1.7, Math.max(a3.doorZ, camZ - 11.0));
    let hoveringDoor = false;

    if (hits.length > 0) {
      flashTarget.copy(hits[0].point);
      if (hits[0].object === a3.doorLeaf && this.activeAct === 3) {
        hoveringDoor = true;
      }
      if (hits[0].object === a3.leftWallMesh && flashTarget.z > -16.8 && flashTarget.z < -11.2 && flashTarget.y > 0.75 && flashTarget.y < 3.35) {
        if (!this.discoveredClues.has('mercer')) {
          this.discoveredClues.add('mercer');
          this.audio.playClueChime();
          this.reticle.spawnRipple(undefined, undefined, 'crimson');
        }
      }
      if (hits[0].object === a3.rightWallMesh && flashTarget.z > -19.6 && flashTarget.z < -14.0 && flashTarget.y > 0.8 && flashTarget.y < 3.35) {
        if (!this.discoveredClues.has('lazarus')) {
          this.discoveredClues.add('lazarus');
          this.audio.playClueChime();
          this.reticle.spawnRipple(undefined, undefined, 'crimson');
        }
      }
    }

    const flashDir = flashTarget.clone().sub(flashOrigin).normalize();
    const flashActive = smoothstep(0.51, 0.56, p) * (1.0 - doorEntryPush);

    a3.flashCone.position.copy(flashOrigin);
    a3.flashCone.lookAt(flashTarget);
    a3.coneMat.uniforms.uStrength.value = flashActive;
    a3.coneMat.uniforms.uTime.value = t;

    a3.handleMat.color.set(hoveringDoor ? '#FFE6AE' : '#D4B074');
    if (this.activeAct === 3) {
      this.canvas.style.cursor = hoveringDoor ? 'pointer' : 'crosshair';
      this.reticle.setState(hoveringDoor ? 'action' : 'flashlight', hoveringDoor ? 'OPEN' : 'BEAM');
    }

    a3.projMats.forEach((m) => {
      m.uniforms.uTime.value = t;
      m.uniforms.uDetectiveVisible.value = 0.0;
      m.uniforms.uFlashOrigin.value.copy(flashOrigin);
      m.uniforms.uFlashDir.value.copy(flashDir);
      m.uniforms.uFlashStrength.value = flashActive;
      m.uniforms.uDoorOpen.value = this.doorOpen;
    });

    a3.sconceGlowMat.uniforms.uTime.value = t;
    a3.interiorWarmGlow.material.uniforms.uOpacity.value = 0.58 + this.doorOpen * 0.42;
    a3.rain.material.uniforms.uTime.value = t;
    a3.steamMats.forEach((sm) => (sm.uniforms.uTime.value = t));

    if (hoveringDoor) return this.doorOpenTarget > 0.5 ? 'Close the crimson door' : 'Open the crimson door';
    if (localP > 0.52 && this.doorOpenTarget < 0.5) return 'Click the crimson door handle';
    if (localP > 0.06 && localP <= 0.52 && this.discoveredClues.size < 2) return 'Sweep the brick walls with your beam';
    return '';
  }

  _updateAct4(p, t, dt) {
    const a4 = this.act4;
    const localP = clamp((p - 0.805) / 0.195, 0, 1);

    // Spinning 78 RPM turntable with mechanical spin-up / wind-down inertia (reverses during Reverse Testimony!)
    let targetSpin = 0.0;
    if (this.reverseSpinTimer > 0) {
      this.reverseSpinTimer = Math.max(0, this.reverseSpinTimer - dt);
      targetSpin = 4.6;
    } else if (!this.finaleTriggered && !this.isReducedMotion) {
      targetSpin = -2.8;
    }
    this.recordSpeed = lerp(this.recordSpeed, targetSpin, dampFactor(4.5, dt));
    a4.gramophone.recordGroup.rotation.y += dt * this.recordSpeed;

    if (this.finaleTriggered) {
      this.finaleTimer = Math.min(5.0, this.finaleTimer + (this.isScreenshotMode ? 5.0 : dt));
    } else {
      this.finaleTimer = Math.max(0.0, this.finaleTimer - dt * 2.5);
    }

    const finalePullback = smoothstep(0.6, 2.4, this.finaleTimer);
    const detX = -0.88;
    const detZ = -4.45;
    a4.detective.group.position.set(detX, a4.groundY(detX, detZ) + 0.02, detZ);
    a4.detective.mat.uniforms.uTime.value = t;
    a4.detective.mat.uniforms.uWindAmp.value = this.isReducedMotion ? 0 : 0.25;

    const povBreath = this.isReducedMotion ? 0 : Math.sin(t * 1.35) * 0.016;
    // Artifact-free single-view cone inside the DA3 jazz hall (stays cleanly in front of z_min = 2.15m!)
    const baseCamZ = lerp(0.35, -1.85, smoothstep(0.0, 1.0, localP));
    const camZ = lerp(baseCamZ, 0.18, finalePullback);
    const camX = lerp(-0.06, 0.14, finalePullback) + this.pointer.sx * 0.26;
    const camY = a4.eyeOffsetY + lerp(0.06, 0.18, localP) + povBreath + this.pointer.sy * 0.10;

    // Show Detective silhouette as camera pulls back during Finale reveal OR near entrance threshold
    a4.detective.group.visible = finalePullback > 0.15 || camZ > -0.75;

    // 3-Tier Sequential Blackout (Back Stage -> Mid Colonnade -> Front Booths) + Overhead Spotlight!
    const tierFade = [
      1.0 - smoothstep(0.25, 0.55, this.finaleTimer),
      1.0 - smoothstep(0.85, 1.15, this.finaleTimer),
      1.0 - smoothstep(1.45, 1.75, this.finaleTimer),
    ];
    const avgHallLight = (tierFade[0] + tierFade[1] + tierFade[2]) / 3;
    const stageBoost = clamp(this.micPulseTimer * 0.25 + this.pianoPulseTimer * 0.18, 0, 0.45);
    const stageSpotlight = clamp(lerp(0.18, 1.0, smoothstep(1.65, 2.35, this.finaleTimer)) + stageBoost, 0, 1.25);

    // Match Act IV detective shading dynamically to the 3-tier blackout & warm stage spotlight rim!
    const detLit = lerp(0.56, 1.0, tierFade[1]);
    a4.detective.mat.uniforms.uAmbientTint.value.setRGB(0.53 * detLit, 0.55 * detLit, 0.61 * detLit);
    a4.detective.mat.uniforms.uRimStrength.value = lerp(0.52, 0.86, stageSpotlight);

    if (a4.spatialMats) {
      a4.spatialMats.forEach((m) => {
        m.uniforms.uTime.value = t;
        m.uniforms.uTierFade.value.set(tierFade[0], tierFade[1], tierFade[2]);
        m.uniforms.uStageSpot.value = stageSpotlight;
        m.uniforms.uDetectivePos.value.copy(a4.detective.group.position);
        m.uniforms.uDetectiveVisible.value = a4.detective.group.visible ? 1.0 : 0.0;
      });
    }

    if (a4.gramophone.spriteMat && a4.gramophone.spriteMat.uniforms) {
      a4.gramophone.spriteMat.uniforms.uTime.value = t;
      a4.gramophone.spriteMat.uniforms.uLightLevel.value = clamp(
        lerp(0.28, 1.0, tierFade[2]) + this.gramophoneHover * 0.35 + stageSpotlight * 0.25,
        0.2,
        1.3
      );
    }
    if (a4.gramophone.sonicMat) {
      const isRev = this.reverseSpinTimer > 0.05;
      a4.gramophone.sonicMat.uniforms.uTime.value = t;
      a4.gramophone.sonicMat.uniforms.uReverse.value = isRev ? 1.0 : 0.0;
      a4.gramophone.sonicMat.uniforms.uColor.value.set(isRev ? '#E45260' : '#EBC476');
      a4.gramophone.sonicMat.uniforms.uOpacity.value = isRev
        ? 0.68
        : this.finaleTriggered
        ? 0.0
        : 0.44 + this.gramophoneHover * 0.24;
    }
    if (a4.nearCurtainMat) {
      a4.nearCurtainMat.uniforms.uTime.value = t;
      a4.nearCurtainMat.uniforms.uHallLight.value = avgHallLight;
      a4.nearCurtainMat.uniforms.uStageSpot.value = stageSpotlight;
    }
    if (a4.nearCurtainL && a4.nearCurtainR) {
      const spread = localP * 0.72 + finalePullback * 0.22;
      a4.nearCurtainL.position.x = -2.35 - spread - this.pointer.sx * 0.38;
      a4.nearCurtainR.position.x = 2.35 + spread - this.pointer.sx * 0.38;
    }

    a4.spotConeMat.uniforms.uTime.value = t;
    a4.spotConeMat.uniforms.uStrength.value = stageSpotlight;
    a4.stageHaloMat.uniforms.uTime.value = t;
    a4.stageHaloMat.uniforms.uOpacity.value = 0.20 + stageSpotlight * 0.50;
    a4.moteMat.uniforms.uTime.value = t;
    a4.moteMat.uniforms.uOpacity.value = 0.35 + stageSpotlight * 0.45;
    if (a4.smokeMat) {
      a4.smokeMat.uniforms.uTime.value = t * 0.55;
      a4.smokeMat.uniforms.uOpacity.value = 0.14 + stageSpotlight * 0.26;
    }
    if (a4.tableOrbs) {
      a4.tableOrbs.forEach(({ mat, tier, baseOpacity }, idx) => {
        mat.uniforms.uTime.value = t + idx * 1.3;
        const flicker = 0.92 + 0.08 * Math.sin(t * 5.2 + idx * 2.1);
        mat.uniforms.uOpacity.value = baseOpacity * tierFade[tier] * flicker;
      });
    }

    a4.detective.mat.uniforms.uBrightness.value = lerp(0.55, 0.96, avgHallLight);
    a4.detective.mat.uniforms.uRimStrength.value = lerp(0.46, 0.88, stageSpotlight);

    const titleOpacity = smoothstep(2.05, 2.85, this.finaleTimer) * smoothstep(0.81, 0.85, p);
    if (this.finaleOverlay) {
      this.finaleOverlay.style.opacity = titleOpacity.toFixed(3);
      this.finaleOverlay.style.visibility = titleOpacity < 0.02 ? 'hidden' : 'visible';
      this.finaleOverlay.classList.toggle('is-active', titleOpacity > 0.5);
    }

    const camPos = new THREE.Vector3(camX, camY, camZ);
    const lookAt = new THREE.Vector3(
      -this.pointer.sx * 0.46,
      a4.eyeOffsetY + lerp(0.22, 0.12, localP) - this.pointer.sy * 0.26,
      a4.stageZ
    );
    this.act4CamState = { pos: camPos, lookAt };

    this.camera.position.copy(camPos);
    this.camera.lookAt(lookAt);
    this.camera.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    const hoverGram = this.raycaster.intersectObject(a4.gramophone.hitBox, false).length > 0;
    const hoverPiano = Boolean(a4.pianoHit && this.raycaster.intersectObject(a4.pianoHit, false).length > 0);
    const finaleOverlayActive = titleOpacity > 0.5;
    const hoverDossier = !finaleOverlayActive && this.raycaster.intersectObject(a4.dossierFolder, false).length > 0;

    this.gramophoneHover = lerp(this.gramophoneHover, hoverGram ? 1 : 0, Math.min(1, dt * 8));
    a4.gramophone.hornGlowMat.uniforms.uTime.value = t;
    a4.gramophone.hornGlowMat.uniforms.uOpacity.value =
      (this.finaleTriggered ? 0.14 : 0.46) + this.gramophoneHover * 0.45;

    if (this.activeAct === 4) {
      this.canvas.style.cursor = hoverGram || hoverPiano || hoverDossier ? 'pointer' : 'default';
      this.reticle.setState(
        hoverGram || hoverPiano || hoverDossier ? 'action' : 'default',
        hoverGram ? (this.finaleTriggered ? 'PLAY' : 'SILENCE')
          : hoverPiano ? 'PIANO'
          : hoverDossier ? (this.finaleTriggered ? 'INSPECT' : 'MIC') : ''
      );
    }
    if (this.reverseSpinTimer > 0.05) return '“...he never left the 54th floor... look behind you...”';
    if (hoverGram) return this.finaleTriggered ? 'Resume the gramophone' : 'Click to silence · Right-click to spin backwards';
    if (hoverPiano) return 'Click the stage grand piano to play a noir Dm9 chord';
    if (hoverDossier) return this.finaleTriggered ? 'Inspect the stage dossier' : 'Tap the 1936 ribbon microphone';
    if (!this.finaleTriggered && localP > 0.35) return 'Click gramophone, grand piano, or stage microphone';
    return '';
  }

  _render(dt = 0) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const p = this.currentP;
    const postUniforms = this.postMat?.uniforms;
    const usePost = Boolean(this.postRT && postUniforms);

    // Subtle Hollywood Steadicam horizon roll + scroll-surge lens FOV breathing (enhances 3D 纵深!)
    const baseFov = w / h < 0.85 ? 62 : 48;
    const targetFov = baseFov + (this.isReducedMotion ? 0 : Math.min(2.6, Math.abs(this.scrollVelocity) * 16.0));
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = lerp(this.camera.fov, targetFov, this.isScreenshotMode || this.isReducedMotion ? 1.0 : dampFactor(9.0, dt));
      this.camera.updateProjectionMatrix();
    }
    const camRoll = this.isReducedMotion ? 0 : -this.pointer.sx * 0.013;

    const renderView = (scene, camState) => {
      this.camera.position.copy(camState.pos);
      this.camera.lookAt(camState.lookAt);
      this.camera.rotation.z += camRoll;
      this.renderer.render(scene, this.camera);
    };

    const pr = this.renderer.getPixelRatio();
    const rw = usePost ? this.postRT.width : w;
    const rh = usePost ? this.postRT.height : h;

    this.renderer.setRenderTarget(usePost ? this.postRT : null);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, rw, rh);
    this.renderer.clear();

    if (p < 0.22 && this.act1CamState) {
      renderView(this.act1.scene, this.act1CamState);
    } else if (p < 0.49 && this.act2CamState) {
      renderView(this.act2.scene, this.act2CamState);
    } else if (this.inWipe23) {
      const split = Math.round(usePost ? this.splitScreenX * pr : this.splitScreenX);
      if (split > 0 && this.act2CamState) {
        this.renderer.setScissorTest(true);
        this.renderer.setScissor(0, 0, split, rh);
        renderView(this.act2.scene, this.act2CamState);
      }
      if (split < rw && this.act3CamState) {
        this.renderer.setScissorTest(true);
        this.renderer.setScissor(split, 0, rw - split, rh);
        renderView(this.act3.scene, this.act3CamState);
      }
      this.renderer.setScissorTest(false);
      this.renderer.clearDepth();
      this.renderer.render(this.wipeScene, this.wipeCam);
    } else if (p < 0.805 && this.act3CamState) {
      renderView(this.act3.scene, this.act3CamState);
    } else if (this.act4CamState) {
      renderView(this.act4.scene, this.act4CamState);
    }

    // 35mm Cinema Post-Process Pass -> Screen (keeps screen rain droplets!)
    if (usePost) {
      const transBlur =
        Math.exp(-Math.pow((p - 0.22) / 0.025, 2)) + Math.exp(-Math.pow((p - 0.805) / 0.022, 2));
      postUniforms.uTime.value = this.elapsed;
      const lensStrength = rainLensStrength(p);
      postUniforms.uRainLens.value = lensStrength;
      if (lensStrength > 0 && !this.isReducedMotion) {
        updateRainLensDrops(postUniforms.uLensDrops.value, this.elapsed);
      }
      postUniforms.uOpticBlur.value = this.isReducedMotion ? 0.0 : Math.min(1.0, transBlur);
      postUniforms.uHalationBoost.value = lerp(1.12, 1.28, smoothstep(0.78, 0.84, p));
      postUniforms.uLightning.value = this.activeAct === 3
        ? clamp(this.lightningFlash * 1.65 + (this.cameraFlashTimer / 0.34) * 1.25, 0, 2.2)
        : (p < 0.805 ? this.lightningFlash : 0.0);

      this.renderer.setRenderTarget(null);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.clear();
      this.renderer.render(this.postScene, this.postCam);
    }
  }
}

const bootMidnightEnigma = () => {
  if (!window.__MIDNIGHT_ENIGMA__) {
    window.__MIDNIGHT_ENIGMA__ = new MidnightEnigmaEngine();
  }
};
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootMidnightEnigma);
} else {
  bootMidnightEnigma();
}
