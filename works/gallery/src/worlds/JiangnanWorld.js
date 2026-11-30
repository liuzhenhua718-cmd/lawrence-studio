import {
  BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points,
  ShaderMaterial, Vector3
} from 'three';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow, ridgeGeometry, softShadow } from '../systems/FoliageSystem.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, valueNoise2D, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { egret } from './painting.js';

const TAU = Math.PI * 2;
const LANE_INTERVAL = 0.80;
const LANE_START = 0.28;

function riverCenter(y) {
  return 0.50 - 0.25 * Math.sin(TAU * (y - 0.35) / PERIOD) +
    0.042 * Math.sin(2 * TAU * (y + 0.12) / PERIOD);
}

function riverWidth(y) {
  return 0.066 + 0.014 * Math.sin(TAU * y / LANE_INTERVAL + 0.6) +
    0.008 * Math.cos(TAU * y / PERIOD - 0.8);
}

function riverDistance(x, y) {
  return Math.abs(x - riverCenter(y)) - riverWidth(y);
}

function laneHeight(x, row = 0) {
  const t = Math.min(1, Math.max(0, (x - 0.04) / 0.88));
  return LANE_START + LANE_INTERVAL * row + 0.22 * (1 - t * t * (3 - 2 * t)) +
    0.032 * Math.sin(TAU * (x - 0.18));
}

function laneDistance(x, y) {
  return wrap(y - laneHeight(x) + LANE_INTERVAL / 2, LANE_INTERVAL) - LANE_INTERVAL / 2;
}

function bridgeSpan(row) {
  let start = null, end = null;
  for (let x = 0.06; x <= 0.94; x += 0.002) {
    if (riverDistance(x, laneHeight(x, row)) < 0.018) {
      start ??= x;
      end = x;
    }
  }
  return [start ?? 0.35, end ?? 0.65];
}

const VILLAGES = [
  // Cluster 1: west waterside courtyard (well clear of stone lane)
  [0.21, 0.44, 0.10, 1.08], [0.15, 0.49, -0.05, 0.88], [0.25, 0.51, 0.08, 0.78], [0.19, 0.56, -0.04, 0.72],
  // Cluster 2: east waterside courtyard
  [0.81, 0.46, -0.14, 1.05], [0.87, 0.52, -0.08, 0.84], [0.77, 0.54, 0.06, 0.74],
  // Cluster 3: mid-scroll east village
  [0.78, 1.32, 0.10, 1.10], [0.84, 1.38, -0.06, 0.86], [0.74, 1.40, 0.04, 0.76],
  // Cluster 4: lower-scroll west village
  [0.22, 1.66, -0.12, 1.04], [0.16, 1.72, 0.06, 0.82], [0.26, 1.74, -0.04, 0.74],
  // Cluster 5: far-scroll east village
  [0.79, 2.12, -0.08, 1.02], [0.85, 2.18, 0.10, 0.80]
];

const GROVES = [
  [0.14, 0.12, 0.11, 0.13, 0], [0.33, 0.24, 0.09, 0.11, 1], [0.68, 0.10, 0.10, 0.09, 2],
  [0.88, 0.56, 0.10, 0.14, 0], [0.15, 0.78, 0.11, 0.12, 1], [0.34, 0.92, 0.08, 0.11, 2],
  [0.86, 0.94, 0.09, 0.11, 0], [0.18, 1.28, 0.11, 0.13, 2], [0.64, 1.46, 0.09, 0.11, 1],
  [0.88, 1.68, 0.10, 0.14, 0], [0.30, 1.98, 0.10, 0.12, 1], [0.14, 2.22, 0.11, 0.12, 2],
  [0.86, 2.30, 0.09, 0.10, 1]
];

const WILLOW_PALETTE = [
  [0x4f6d5a, 0x5c7c63, 0x6f8e6f, 0x7ea07b, 0x8eb086],
  [0x3f5d4f, 0x4b6b59, 0x5d7e66, 0x6c8d72, 0x7b9d80],
  [0x637953, 0x788d61, 0x8ca070, 0x9cb07f, 0xd8a89d]
].map((g) => g.map((c) => new Color(c)));

const surfaceVertex = /* glsl */`
  varying vec2 vGround;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vGround = world.xz + 0.5;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const surfaceFragment = /* glsl */`
  varying vec2 vGround;
  uniform float uTime, uScroll;
  uniform vec3 uRipples[6];
  uniform vec3 uBoats[2];
  ${glslNoise}

  const float P = ${PERIOD.toFixed(2)};
  const float LANE = ${LANE_INTERVAL.toFixed(2)};
  const float TAU = 6.283185307;

  float riverCenter(float y) {
    return 0.50 - 0.25 * sin(TAU * (y - 0.35) / P) + 0.042 * sin(2.0 * TAU * (y + 0.12) / P);
  }
  float riverWidth(float y) {
    return 0.066 + 0.014 * sin(TAU * y / LANE + 0.6) + 0.008 * cos(TAU * y / P - 0.8);
  }
  float laneHeight(float x) {
    return ${LANE_START} + 0.22 * (1.0 - smoothstep(0.04, 0.92, x)) + 0.032 * sin(TAU * (x - 0.18));
  }
  float laneDistance(vec2 p) {
    return mod(p.y - laneHeight(p.x) + LANE * 0.5, LANE) - LANE * 0.5;
  }

  vec3 paddyFields(vec2 p, float mottle, float grain) {
    float bands = p.y / 0.19 + 0.14 * sin(p.x * 11.0) + 0.06 * sin(p.x * 26.0 + p.y * TAU / P);
    float row = floor(bands);
    float col = p.x * (4.4 + 0.3 * sin(row * 1.9)) + 0.38 * hash21(vec2(row, 13.0)) +
      0.09 * sin(p.y * TAU / P * 4.0 + p.x * 3.5);
    float parcel = hash21(vec2(floor(col), row) + vec2(7.0, 15.0));

    vec3 jade = vec3(0.565, 0.655, 0.545);
    vec3 tea = vec3(0.685, 0.722, 0.558);
    vec3 mistRice = vec3(0.768, 0.765, 0.642);
    vec3 earth = vec3(0.625, 0.595, 0.485);
    vec3 soil = mix(jade, tea, smoothstep(0.16, 0.48, parcel));
    soil = mix(soil, mistRice, smoothstep(0.52, 0.76, parcel));
    soil = mix(soil, earth, smoothstep(0.82, 0.96, parcel) * 0.68);

    float dir = p.x * (0.28 + hash21(vec2(floor(col), row)) * 0.75) + p.y + 0.015 * sin(p.x * 18.0 + p.y * 5.0);
    float furrow = sin(dir * 720.0);
    float detail = 1.0 - smoothstep(0.7, 2.1, fwidth(dir) * 120.0);
    float stripe = (pow(0.5 + 0.5 * furrow, 4.0) * 0.064 - 0.026) * detail * (0.65 + 0.35 * valueNoise(p * 126.0));
    soil += vec3(0.86, 0.92, 0.80) * stripe;

    vec2 edges = 0.5 - abs(fract(vec2(col, bands)) - 0.5);
    float edge = min(edges.x, edges.y) + mottle * 0.032;
    float berm = 1.0 - smoothstep(0.0045, 0.028, edge);
    float shade = 1.0 - smoothstep(0.020, 0.048, edge);
    float broken = valueNoise(p * 210.0);
    vec3 bermColor = vec3(0.415, 0.448, 0.365) + vec3(0.025, 0.028, 0.020) * (broken - 0.5);
    soil = mix(soil, soil * vec3(0.88, 0.90, 0.84), shade * 0.36);
    soil = mix(soil, bermColor, berm * (0.30 + 0.16 * broken));

    float wash = fbm2(p * 24.0 + vec2(4.2, 17.5), 3);
    soil += vec3(0.09, 0.10, 0.075) * (mottle + wash * 0.52) + grain * 0.026;
    return soil;
  }

  vec3 canal(vec2 p, float center, float width, float d, float mottle, float grain) {
    float across = p.x - center;
    float edge = smoothstep(0.20, 1.0, abs(across) / width);
    vec3 deep = vec3(0.278, 0.425, 0.452);
    vec3 shallow = vec3(0.412, 0.562, 0.565);
    vec3 ink = mix(deep, shallow, 0.55 + mottle * 0.55);
    ink = mix(ink, vec3(0.575, 0.655, 0.618), edge * 0.72);

    vec2 stream = vec2(across * 250.0, (p.y - uTime * 0.018) * 48.0);
    float wash = fbm2(stream * 0.34, 3);
    float shimmer = smoothstep(0.18, 0.58, simplex2(stream + vec2(wash * 1.8, 0.0)));
    float broken = smoothstep(0.24, 0.74, valueNoise(vec2(across * 460.0, p.y * 54.0 - uTime * 1.1)));
    ink += shimmer * broken * vec3(0.155, 0.168, 0.152) * (0.48 + edge * 0.30);

    float reflections = smoothstep(0.22, 0.65, simplex2(vec2(across * 260.0, p.y * 68.0 + uTime * 0.16)));
    ink = mix(ink, vec3(0.79, 0.78, 0.70), edge * (0.14 + 0.15 * reflections));
    float lining = gaussian((d + 0.0016) / 0.0022) * (0.22 + 0.44 * valueNoise(p * 185.0));
    ink = mix(ink, vec3(0.84, 0.85, 0.79), lining);

    for (int i = 0; i < 2; i++) {
      float dy = mod(p.y - uBoats[i].y + P * 0.5, P) - P * 0.5;
      float dx = p.x - uBoats[i].x;
      float behind = -dy * uBoats[i].z;
      if (behind > 0.005 && behind < 0.16) {
        float spread = abs(dx) - behind * 0.24;
        float vWake = gaussian(spread / (0.0032 + behind * 0.04)) * exp(-behind * 14.0);
        ink += vec3(0.17, 0.19, 0.18) * vWake * 0.75;
      }
    }

    for (int i = 0; i < 6; i++) {
      float age = uTime - uRipples[i].z;
      if (age < 0.0 || age > 2.4) continue;
      float dy = mod(p.y - uRipples[i].y + P * 0.5, P) - P * 0.5;
      float r = length(vec2(p.x - uRipples[i].x, dy)) - 0.052 * age;
      float ring = cos(r * 960.0) * gaussian(r / 0.008);
      ink += ring * vec3(0.22, 0.24, 0.22) * smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.20, 2.4, age)) * 0.65;
    }

    // Subtle rain drop micro-rings
    vec2 cell = floor(vec2(p.x * 26.0, p.y * 26.0));
    float seed = hash21(cell);
    float rainAge = fract(uTime * 0.55 + seed * 7.3);
    vec2 local = fract(vec2(p.x * 26.0, p.y * 26.0)) - 0.5;
    float rr = length(local) - rainAge * 0.36;
    float drop = gaussian(rr / 0.032) * (1.0 - rainAge) * step(0.55, seed);
    ink += vec3(0.12, 0.14, 0.13) * drop * 0.55;

    return ink + grain * 0.019 + wash * 0.034;
  }

  void main() {
    vec2 p = vec2(vGround.x, mod(vGround.y - uScroll + 0.20, P) - 0.20);
    vec2 q = p;
    q.y += P;
    float join = 1.0 - smoothstep(-0.20, -0.12, p.y);
    float grain = hash21(floor(p * 1610.0)) - 0.5;
    float mottle = fbm2(p * 10.0 + vec2(11.4, 5.8), 3);
    vec3 earth = paddyFields(p, mottle, grain);
    if (join > 0.0) {
      float g2 = hash21(floor(q * 1610.0)) - 0.5;
      float m2 = fbm2(q * 10.0 + vec2(11.4, 5.8), 3);
      earth = mix(earth, paddyFields(q, m2, g2), join);
      grain = mix(grain, g2, join);
      mottle = mix(mottle, m2, join);
    }

    float center = riverCenter(p.y);
    float width = riverWidth(p.y);
    float rag = sin(p.y * TAU / P * 44.0) * 0.0007 + sin(p.y * TAU / P * 69.0) * 0.0004;
    float d = abs(p.x - center) - width + rag;
    float quay = 1.0 - smoothstep(0.001, 0.018, d + mottle * 0.008);
    vec3 stone = mix(vec3(0.645, 0.648, 0.605), vec3(0.795, 0.790, 0.742), 0.65 + mottle * 0.60);
    earth = mix(earth, stone + grain * 0.048, quay);
    earth = mix(earth, vec3(0.36, 0.42, 0.35), gaussian((d - 0.018) / 0.006) * smoothstep(-0.08, 0.20, mottle) * 0.44);

    float lane = laneDistance(p);
    float verge = abs(lane) + mottle * 0.0026;
    vec3 flagstone = mix(vec3(0.72, 0.71, 0.66), vec3(0.85, 0.84, 0.79), 0.65 + mottle * 0.75);
    float seam = gaussian(abs(fract(p.x * 78.0) - 0.5) / 0.05) * 0.06;
    earth = mix(earth, earth * vec3(0.86, 0.88, 0.82), (1.0 - smoothstep(0.008, 0.017, verge)) * 0.65);
    earth = mix(earth, flagstone - seam + grain * 0.045, 1.0 - smoothstep(0.0062, 0.0102, verge));

    if (d < 0.003) {
      vec3 water = canal(p, center, width, d, mottle, grain);
      if (join > 0.0) water = mix(water, canal(q, center, width, d, mottle, grain), join);
      earth = mix(earth, water, 1.0 - smoothstep(-0.0012, 0.0015, d));
    }
    gl_FragColor = vec4(pigmentToLinear(earth), 1.0);
  }
`;

export class JiangnanWorld extends BaseWorld {
  constructor(quality) {
    super('jiangnan');
    this.light(0xfff6e5, 0xdfeef2, 0x768775);
    this.box = new BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.ripples = Array.from({ length: 6 }, () => new Vector3(-5, -5, -10));
    this.nextRipple = 0;
    this.boatUniforms = [new Vector3(0.5, 0.4, 1), new Vector3(0.5, 1.6, -1)];

    this.surface = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uRipples: { value: this.ripples },
        uBoats: { value: this.boatUniforms }
      }
    }));
    this.surface.rotation.x = -Math.PI / 2;
    this.scene.add(this.surface);

    this.houses = VILLAGES.map(([x, y, yaw, size]) => this.buildHuizhouHouse(x, y, yaw, size * 1.15));
    this.bridges = [0, 1, 2].map((row) => this.buildStoneBridge(row));
    this.boats = [
      this.buildWupengBoat(0.36, 1, 0.017),
      this.buildWupengBoat(0.76, -1, 0.014)
    ];

    this.foliage = new FoliageSystem(this.scene, this.generateGroves(quality.detail), {
      seed: 61,
      flatten: 0.96,
      warmLift: [0.032, 0.042, 0.025],
      shadowTint: [0.06, 0.075, 0.07],
      shadowOpacity: 0.38
    });

    this.petals = this.createPetals(quality.detail);
    this.egrets = [
      { draw: egret(this.scene, 0.85), phase: 0.3, r: 0.24, cx: 0.04, cz: -0.04, speed: 0.24 },
      { draw: egret(this.scene, 0.72), phase: 2.9, r: 0.19, cx: -0.06, cz: 0.05, speed: 0.28 }
    ];
    this.clouds = new CloudSystem(this.scene, quality, 'jiangnan');
  }

  get scroll() { return this.elapsed * SCROLL_SPEED; }

  mat(hex) {
    if (!this.materials.has(hex)) {
      this.materials.set(hex, new MeshStandardMaterial({ color: hex, roughness: 0.88 }));
    }
    return this.materials.get(hex);
  }

  piece(root, hex, x, y, z, w, h, l) {
    const m = new Mesh(this.box, this.mat(hex));
    m.position.set(x, y, z);
    m.scale.set(w, h, l);
    root.add(m);
    return m;
  }

  buildHuizhouHouse(x, y, yaw, size) {
    const anchor = new Group();
    const root = new Group();
    const shade = softShadow(0.056 * size, 0.046 * size, 0.42, [0.06, 0.07, 0.07]);
    shade.position.set(0.008 * size, 0.0014, 0.010 * size);
    anchor.add(shade, root);
    root.scale.setScalar(size);
    root.rotation.y = yaw;

    // Crisp white plaster walls & stone plinth
    this.piece(root, 0xfaf7ef, 0, 0.0075, 0, 0.036, 0.015, 0.024);
    this.piece(root, 0x7c8482, 0, 0.0014, 0, 0.037, 0.0028, 0.025);

    // Warm slate-charcoal pitched roof with lighter ridge & tile ribs
    const roof = new Mesh(ridgeGeometry(0.58), this.mat(0x505c63));
    roof.material.side = DoubleSide;
    roof.position.y = 0.015;
    roof.scale.set(0.040, 0.015, 0.028);
    root.add(roof);
    this.piece(root, 0x9aa3a6, 0, 0.0240, 0, 0.0024, 0.0014, 0.029);
    for (let j = -4; j <= 4; j++) {
      for (const side of [-1, 1]) {
        const seam = this.piece(root, j % 2 ? 0x3e494f : 0x626f76, side * 0.0095, 0.0196, j * 0.0029, 0.020, 0.0007, 0.0006);
        seam.rotation.z = -side * 0.45;
      }
    }

    // Prominent stepped Huizhou white horse-head gable walls (马头墙)
    for (const side of [-1, 1]) {
      this.piece(root, 0xfdfaf3, 0, 0.015, side * 0.0132, 0.040, 0.020, 0.0034);
      this.piece(root, 0x455056, 0, 0.0252, side * 0.0132, 0.041, 0.0016, 0.0042);
      this.piece(root, 0xfdfaf3, 0, 0.0268, side * 0.0132, 0.022, 0.0056, 0.0034);
      this.piece(root, 0x455056, 0, 0.0298, side * 0.0132, 0.023, 0.0016, 0.0042);
    }

    // Warm glowing amber windows & wooden door
    for (const wx of [-0.011, 0.011]) {
      this.piece(root, 0x564639, wx, 0.0085, 0.0122, 0.0050, 0.0050, 0.0007);
      this.piece(root, 0xffd578, wx, 0.0085, 0.0127, 0.0034, 0.0034, 0.0004);
    }
    this.piece(root, 0x473a30, 0, 0.0042, 0.0117, 0.0042, 0.0072, 0.0008);

    // Courtyard paving
    const yard = softShadow(0.068 * size, 0.056 * size, 0.22, [0.58, 0.60, 0.55]);
    yard.position.set(0.004, 0.0011, 0.011 * size);
    yard.rotation.z = yaw;
    yard.renderOrder = 1;
    anchor.add(yard);
    this.scene.add(anchor);
    return { anchor, x, y, yaw, size };
  }

  buildStoneBridge(row) {
    const root = new Group();
    const [start, end] = bridgeSpan(row);
    const center = (start + end) / 2;
    const y = laneHeight(center, row);
    const length = end - start;
    const shade = softShadow(length * 1.24, 0.040, 0.36, [0.05, 0.07, 0.08]);
    shade.position.set(0.006, 0.0013, 0.011);
    root.add(shade);

    const steps = Math.max(8, Math.ceil(length / 0.006));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const arch = Math.sin(t * Math.PI) * 0.011;
      const dx = length / steps;
      const x = start + (i + 0.5) * dx;
      const deck = new Group();
      const slope = (laneHeight(x + 0.001, row) - laneHeight(x - 0.001, row)) / 0.002;
      const span = dx * Math.hypot(1, slope);
      deck.position.set(x - center, arch, laneHeight(x, row) - y);
      deck.rotation.y = -Math.atan(slope);
      this.piece(deck, 0x878b84, 0, 0.0038, 0, span * 1.15, 0.0055, 0.021);
      this.piece(deck, i % 2 ? 0xc2c3ba : 0xb5b7ae, 0, 0.0070, 0, span * 0.94, 0.0018, 0.020);
      for (const side of [-1, 1]) {
        this.piece(deck, 0x9aa097, 0, 0.0115, side * 0.0095, span * 1.15, 0.0022, 0.0018);
        if (i % 3 === 0) this.piece(deck, 0xcacbc2, 0, 0.0095, side * 0.0096, 0.0024, 0.0075, 0.0022);
      }
      root.add(deck);
    }
    this.scene.add(root);
    return { root, center, y };
  }

  buildWupengBoat(y0, dir, speed) {
    const root = new Group();
    const shade = ovalShadow(0.024, 0.068, 0.36, [0.05, 0.08, 0.09]);
    shade.position.set(0.005, 0.0014, 0.006);
    root.add(shade);

    const boat = new Group();
    this.piece(boat, 0x3b2e25, 0, 0.0032, 0, 0.014, 0.0045, 0.050);
    this.piece(boat, 0x7e6248, 0, 0.0056, 0, 0.011, 0.0016, 0.042);
    // Curved dark bamboo canopy (乌篷)
    this.piece(boat, 0x262d2b, 0, 0.0105, 0.002, 0.0135, 0.0085, 0.026);
    this.piece(boat, 0x3f4946, 0, 0.0150, 0.002, 0.0105, 0.0024, 0.026);
    const lanternMat = new MeshBasicMaterial({ color: 0xffd27a });
    const lantern = new Mesh(this.box, lanternMat);
    lantern.position.set(0, 0.009, -0.018 * dir);
    lantern.scale.set(0.0038, 0.0048, 0.0038);
    boat.add(lantern);
    root.add(boat);
    this.scene.add(root);
    return { root, boat, lanternMat, y: y0, dir, speed, boost: 0 };
  }

  generateGroves(detail) {
    const rng = mulberry32(28411);
    const trees = [];
    for (const [cx, cy, rx, ry, family] of GROVES) {
      for (let i = 0; i < 230; i++) {
        const x = cx + (rng() * 2 - 1) * rx;
        const y = cy + (rng() * 2 - 1) * ry;
        const contour = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const n = valueNoise2D(x * 24, y * 24, 194);
        if (contour > 0.65 + n * 0.40 || rng() > detail * (0.12 + n ** 1.2 * 0.58) ||
            riverDistance(x, y) < 0.016 || Math.abs(laneDistance(x, y)) < 0.022 ||
            VILLAGES.some(([vx, vy]) => Math.hypot(x - vx, y - vy) < 0.042) ||
            trees.some((t) => Math.hypot(x - t.x, y - t.y) < 0.013)) continue;
        const species = rng() < 0.72 ? family : Math.floor(rng() * WILLOW_PALETTE.length);
        const group = WILLOW_PALETTE[species];
        trees.push({
          x, y,
          color: group[Math.floor(rng() * group.length)],
          size: 0.56 + rng() ** 0.85 * 0.70,
          spin: rng() * TAU
        });
      }
    }
    return trees;
  }

  createPetals(detail) {
    const count = Math.round(90 * detail);
    const rng = mulberry32(991);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rng() - 0.5;
      pos[i * 3 + 1] = 0.04 + rng() * 0.06;
      pos[i * 3 + 2] = rng() - 0.5;
      seed[i * 3] = rng() * TAU;
      seed[i * 3 + 1] = 0.5 + rng();
      seed[i * 3 + 2] = rng();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new Float32BufferAttribute(seed, 3));
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec3 aSeed;
        uniform float uTime;
        varying float vKind;
        void main() {
          vKind = aSeed.z;
          vec3 p = position;
          p.z = mod(p.z + uTime * (0.045 + aSeed.y * 0.03) + 0.55, 1.1) - 0.55;
          p.x += sin(uTime * 1.4 + aSeed.x) * 0.025;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(2.2, 4.2, aSeed.z);
        }
      `,
      fragmentShader: /* glsl */`
        varying float vKind;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          vec3 col = mix(vec3(0.86, 0.90, 0.88), vec3(0.96, 0.84, 0.82), smoothstep(0.65, 0.9, vKind));
          gl_FragColor = vec4(col, (1.0 - smoothstep(0.2, 0.5, d)) * 0.65);
        }
      `
    });
    const pts = new Points(geo, mat);
    pts.renderOrder = 16;
    this.scene.add(pts);
    return pts;
  }

  update(dt) {
    super.update(dt);
    const s = this.scroll;
    this.surface.material.uniforms.uTime.value = this.elapsed;
    this.surface.material.uniforms.uScroll.value = s;

    for (const h of this.houses) {
      const z = groundZ(h.y, s);
      h.anchor.visible = Math.abs(z) < 0.60;
      h.anchor.position.set(h.x - 0.5, 0, z);
    }
    for (const b of this.bridges) {
      const z = groundZ(b.y, s);
      b.root.visible = Math.abs(z) < 0.60;
      b.root.position.set(b.center - 0.5, 0, z);
    }

    this.boats.forEach((b, idx) => {
      b.boost = Math.max(0, b.boost - dt * 1.2);
      b.y = wrap(b.y + b.dir * (b.speed + b.boost * 0.045) * dt, PERIOD);
      const x = riverCenter(b.y) + (idx === 0 ? -0.015 : 0.015);
      const z = groundZ(b.y, s);
      b.root.visible = Math.abs(z) < 0.58;
      b.root.position.set(x - 0.5, 0, z);
      const slope = (riverCenter(b.y + 0.01) - riverCenter(b.y - 0.01)) / 0.02;
      b.root.rotation.y = Math.atan(slope) + (b.dir < 0 ? Math.PI : 0);
      b.boat.rotation.z = Math.sin(this.elapsed * 2.1 + idx * 2.4) * 0.04;
      b.lanternMat.color.setHex(b.boost > 0.15 ? 0xfff0b2 : 0xffd27a);
      this.boatUniforms[idx].set(x, b.y, b.dir);
    });

    this.foliage.update(this.elapsed, s);
    this.petals.material.uniforms.uTime.value = this.elapsed;

    for (const e of this.egrets) {
      const a = this.elapsed * e.speed + e.phase;
      const x = e.cx + Math.cos(a) * e.r;
      const z = e.cz + Math.sin(a * 1.2) * e.r * 0.72;
      const vx = -Math.sin(a) * e.r * e.speed;
      const vz = Math.cos(a * 1.2) * e.r * 0.72 * 1.2 * e.speed;
      e.draw(x, z, Math.atan2(vx, -vz), this.elapsed + e.phase, 0.075);
    }
    this.clouds.update(this.elapsed);
  }

  onHover(screen, raycaster, ground) {
    return this.clouds.hit(screen) || Boolean(this.foliage.nearby(ground.x + 0.5, ground.z + 0.5 - this.scroll));
  }

  onDrag(screen, ground, dx) {
    if (screen.x < 0.03 || screen.x > 0.97 || screen.y < 0.03 || screen.y > 0.97) return;
    this.foliage.gust(ground.x + 0.5, ground.z + 0.5 - this.scroll, dx, this.elapsed);
  }

  onTap(screen, ground) {
    if (screen.x < 0.02 || screen.x > 0.98 || screen.y < 0.02 || screen.y > 0.98) return;
    if (this.clouds.hit(screen)) {
      this.clouds.disperse(screen, this.elapsed);
      return;
    }
    const x = ground.x + 0.5;
    const y = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    for (const b of this.boats) {
      if (b.root.visible && Math.hypot(ground.x - b.root.position.x, ground.z - b.root.position.z) < 0.055) {
        b.boost = 1.0;
        this.ripples[this.nextRipple].set(x, y, this.elapsed);
        this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
        return;
      }
    }
    if (riverDistance(x, y) < 0.004) {
      this.ripples[this.nextRipple].set(x, y, this.elapsed);
      this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
    }
  }
}
