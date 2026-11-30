import {
  BoxGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector3
} from 'three';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow } from '../systems/FoliageSystem.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, valueNoise2D, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { egret } from './painting.js';

const TAU = Math.PI * 2;
const UKIYOE_SPEED = SCROLL_SPEED * 0.95;

const ISLETS = [
  [0.21, 0.38, 0.078, 0.034, 0.058, 0.3],
  [0.79, 0.96, 0.084, 0.038, 0.064, -0.4],
  [0.24, 1.58, 0.074, 0.030, 0.056, 0.6],
  [0.77, 2.12, 0.078, 0.032, 0.060, -0.2]
];

const TORII = [
  [0.70, 0.44, -0.14],
  [0.32, 1.62, 0.18]
];

const COASTAL_PINES = [
  [0x22473e, 0x2d5a4e, 0x3b6c5c, 0x4b7e6b, 0x5c8d77],
  [0x264b52, 0x325e64, 0x417176, 0x518385, 0x325742]
].map((g) => g.map((c) => new Color(c)));

function isletRock(seed, w, h, d) {
  const geo = new IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const dark = new Color(0x4c5259);
  const warm = new Color(0x9a907d);
  const moss = new Color(0x4f714c);
  const tmp = new Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = valueNoise2D(x * 2.4 + seed * 5.7, z * 2.4 + y * 2.1, 71) - 0.5;
    const n2 = valueNoise2D(x * 5.8 - seed * 3.1, z * 5.8, 113) - 0.5;
    const r = 1.0 + n1 * 0.32 + n2 * 0.14;
    x *= w * r;
    y = Math.max(-0.04, y) * h * r;
    z *= d * r;
    pos.setXYZ(i, x, y, z);

    const up = Math.max(0, Math.min(1, y / (h * 0.85)));
    tmp.copy(dark).lerp(warm, up * 0.72 + Math.max(0, n2) * 0.4).lerp(moss, Math.max(0, up - 0.42) * 0.85);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.90, flatShading: false }));
}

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
  const float TAU = 6.283185307;

  float swellHeight(vec2 p) {
    float w1 = sin(p.y * TAU / P * 5.0 + sin(p.x * 7.8) * 1.25 - uTime * 0.9);
    float w2 = sin(p.y * TAU / P * 10.0 - p.x * 10.5 + uTime * 0.65) * 0.40;
    float w3 = fbm2(vec2(p.x * 6.0, p.y * 4.0 - uTime * 0.12), 3) * 0.72;
    return w1 * 0.55 + w2 * 0.28 + w3 * 0.36;
  }

  vec3 woodblockSea(vec2 p, float grain, float mottle) {
    float h = swellHeight(p);
    float hNext = swellHeight(p + vec2(0.0, 0.012));
    float slope = clamp((h - hNext) * 6.0, -1.0, 1.0);

    vec3 prussian = vec3(0.112, 0.238, 0.392);
    vec3 indigo = vec3(0.185, 0.365, 0.528);
    vec3 celadonWave = vec3(0.358, 0.585, 0.675);
    vec3 ivoryFoam = vec3(0.962, 0.935, 0.865);
    vec3 sunsetGold = vec3(0.935, 0.695, 0.465);

    // Crisp woodblock stepped tonal bands
    vec3 col = mix(prussian, indigo, smoothstep(-0.45, 0.12, h));
    col = mix(col, celadonWave, smoothstep(0.18, 0.56, h));

    // Sharp Hokusai carved wave striations
    float carve = sin(p.y * 78.0 + sin(p.x * 12.0) * 2.1 + h * 4.2);
    float darkLine = smoothstep(0.72, 0.92, carve) * (0.40 + 0.60 * smoothstep(-0.2, 0.75, h));
    float lightLine = smoothstep(0.74, 0.94, -carve) * smoothstep(0.08, 0.72, h);
    col = mix(col, prussian * 0.76, darkLine * 0.52);
    col = mix(col, ivoryFoam, lightLine * 0.22);

    // Crisp scalloped woodblock foam crests (not blurry fog bands)
    float scallop = valueNoise(vec2(p.x * 42.0, p.y * 32.0 - uTime * 0.45));
    float crestField = h + scallop * 0.34 + slope * 0.22;
    float crestEdge = smoothstep(0.68, 0.76, crestField);
    float outline = (smoothstep(0.62, 0.68, crestField) - crestEdge) * 0.55;
    col = mix(col, prussian * 0.68, outline);
    col = mix(col, ivoryFoam, crestEdge * 0.92);

    // Warm Edo sunset reflection along wave shoulders
    float sunBand = exp(-pow((p.x - 0.50) / 0.28, 2.0)) * smoothstep(0.18, 0.72, slope + 0.32);
    col = mix(col, sunsetGold, sunBand * 0.20 * (1.0 - crestEdge));

    // Soft natural boat wakes strictly trailing BEHIND the stern
    for (int i = 0; i < 2; i++) {
      float dy = mod(p.y - uBoats[i].y + P * 0.5, P) - P * 0.5;
      float dx = p.x - uBoats[i].x;
      // Boat travels along +dir in y; stern is at -dir
      float behind = -dy * uBoats[i].z;
      if (behind > 0.022 && behind < 0.14) {
        float wiggle = sin(behind * 95.0 - uTime * 4.0) * 0.003;
        float spread = abs(dx + wiggle) - behind * 0.28;
        float wake = gaussian(spread / (0.0045 + behind * 0.055)) * exp(-behind * 16.0);
        col = mix(col, ivoryFoam, wake * 0.36);
      }
    }

    // Interactive click ripples
    for (int i = 0; i < 6; i++) {
      float age = uTime - uRipples[i].z;
      if (age < 0.0 || age > 2.4) continue;
      float dy = mod(p.y - uRipples[i].y + P * 0.5, P) - P * 0.5;
      float r = length(vec2(p.x - uRipples[i].x, dy)) - 0.056 * age;
      float ring = cos(r * 920.0) * gaussian(r / 0.009);
      col += ring * vec3(0.28, 0.30, 0.28) * smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.20, 2.4, age)) * 0.70;
    }

    return col + vec3(0.038, 0.036, 0.030) * mottle + grain * 0.030;
  }

  void main() {
    vec2 p = vec2(vGround.x, mod(vGround.y - uScroll + 0.20, P) - 0.20);
    vec2 q = p;
    q.y += P;
    float join = 1.0 - smoothstep(-0.20, -0.10, p.y);
    float grain = hash21(floor(p * 1610.0)) - 0.5;
    float mottle = fbm2(p * 11.0 + vec2(3.7, 9.2), 3);

    vec3 col = woodblockSea(p, grain, mottle);
    if (join > 0.0) {
      float g2 = hash21(floor(q * 1610.0)) - 0.5;
      float m2 = fbm2(q * 11.0 + vec2(3.7, 9.2), 3);
      col = mix(col, woodblockSea(q, g2, m2), join);
    }
    gl_FragColor = vec4(pigmentToLinear(col), 1.0);
  }
`;

export class UkiyoeWorld extends BaseWorld {
  constructor(quality) {
    super('ukiyoe');
    this.light(0xffe9c7, 0xf2e4d8, 0x3b4d63);
    this.box = new BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.ripples = Array.from({ length: 6 }, () => new Vector3(-5, -5, -10));
    this.nextRipple = 0;
    this.boatUniforms = [new Vector3(0.46, 0.62, 1), new Vector3(0.56, 1.55, -1)];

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

    this.islets = ISLETS.map(([x, y, w, h, d, yaw], i) => this.buildIslet(x, y, w, h, d, yaw, i + 1));
    this.toriis = TORII.map(([x, y, yaw]) => this.buildTorii(x, y, yaw));
    this.boats = [
      this.buildFishingSkiff(0.46, 0.58, 1, 0.022),
      this.buildFishingSkiff(0.56, 1.58, -1, 0.019)
    ];

    this.foliage = new FoliageSystem(this.scene, this.generateIsletPines(quality.detail), {
      seed: 147,
      flatten: 0.90,
      warmLift: [0.048, 0.038, 0.026],
      shadowTint: [0.05, 0.07, 0.11],
      shadowOpacity: 0.40
    });

    this.egrets = [
      { draw: egret(this.scene, 0.82), phase: 0.7, r: 0.25, cx: 0.04, cz: -0.04, speed: 0.26 },
      { draw: egret(this.scene, 0.68), phase: 3.4, r: 0.20, cx: -0.05, cz: 0.06, speed: 0.30 }
    ];
    this.clouds = new CloudSystem(this.scene, quality, 'ukiyoe', { drift: 0.050 });
  }

  get scroll() { return this.elapsed * UKIYOE_SPEED; }

  mat(hex) {
    if (!this.materials.has(hex)) {
      this.materials.set(hex, new MeshStandardMaterial({ color: hex, roughness: 0.84 }));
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

  buildIslet(x, y, w, h, d, yaw, seed) {
    const anchor = new Group();
    // Crisp layered breaking surf rings around islet
    const outerSurf = ovalShadow(w * 2.85, d * 2.85, 0.38, [0.95, 0.93, 0.87]);
    outerSurf.position.set(0, 0.0010, 0);
    outerSurf.renderOrder = 1;
    const innerSurf = ovalShadow(w * 2.38, d * 2.38, 0.65, [0.97, 0.95, 0.89]);
    innerSurf.position.set(0, 0.0012, 0);
    innerSurf.renderOrder = 2;
    const shade = ovalShadow(w * 2.15, d * 2.15, 0.38, [0.06, 0.11, 0.20]);
    shade.position.set(w * 0.20, 0.0014, d * 0.22);
    const rock = isletRock(seed, w, h, d);
    rock.rotation.y = yaw;
    anchor.add(outerSurf, innerSurf, shade, rock);
    this.scene.add(anchor);
    return { anchor, x, y };
  }

  buildTorii(x, y, yaw) {
    const anchor = new Group();
    // Vermilion water reflection & ripple base
    const reflect = ovalShadow(0.080, 0.054, 0.34, [0.68, 0.22, 0.16]);
    reflect.position.set(0.010, 0.0014, 0.015);
    const foam = ovalShadow(0.068, 0.036, 0.42, [0.94, 0.92, 0.86]);
    foam.position.set(0, 0.0012, 0);
    foam.renderOrder = 1;

    const root = new Group();
    root.rotation.y = yaw;
    const vermilion = 0xd63c29;
    const brightVermilion = 0xe85038;
    const darkWood = 0x612018;
    for (const sx of [-0.020, 0.020]) {
      this.piece(root, vermilion, sx, 0.018, 0, 0.0062, 0.036, 0.0062);
      this.piece(root, darkWood, sx, 0.0025, 0, 0.0086, 0.005, 0.0086);
    }
    this.piece(root, vermilion, 0, 0.028, 0, 0.056, 0.0046, 0.0052);
    this.piece(root, brightVermilion, 0, 0.036, 0, 0.066, 0.0054, 0.0076);
    this.piece(root, darkWood, 0, 0.0392, 0, 0.068, 0.0020, 0.0050);
    this.piece(root, brightVermilion, 0, 0.032, 0, 0.0072, 0.0056, 0.0056);
    anchor.add(foam, reflect, root);
    this.scene.add(anchor);
    return { anchor, x, y };
  }

  buildFishingSkiff(x0, y0, dir, speed) {
    const root = new Group();
    const shade = ovalShadow(0.024, 0.068, 0.36, [0.05, 0.08, 0.15]);
    shade.position.set(0.005, 0.0014, 0.006);
    root.add(shade);

    const boat = new Group();
    this.piece(boat, 0x5c3e2a, 0, 0.0036, 0, 0.014, 0.0048, 0.054);
    this.piece(boat, 0xba8d5b, 0, 0.0062, 0, 0.011, 0.0016, 0.046);
    this.piece(boat, 0x7b563a, 0, 0.0085, -0.004, 0.010, 0.0032, 0.016);
    // Bow lantern placed at +z (forward travel direction in local boat space)
    const lanternMat = new MeshBasicMaterial({ color: 0xffbf5e });
    const lantern = new Mesh(this.box, lanternMat);
    lantern.position.set(0, 0.010, 0.020);
    lantern.scale.set(0.0042, 0.0052, 0.0042);
    boat.add(lantern);
    root.add(boat);
    this.scene.add(root);
    return { root, boat, lanternMat, x0, y: y0, dir, speed, boost: 0 };
  }

  generateIsletPines(detail) {
    const rng = mulberry32(8831);
    const trees = [];
    for (const [ix, iy, w, h, d] of ISLETS) {
      const count = Math.round(18 * detail);
      for (let i = 0; i < count; i++) {
        const a = rng() * TAU;
        const r = Math.sqrt(rng()) * 0.66;
        const x = ix + Math.cos(a) * w * r;
        const y = iy + Math.sin(a) * d * r;
        const group = COASTAL_PINES[rng() < 0.7 ? 0 : 1];
        trees.push({
          x, y,
          yBase: h * 0.45,
          color: group[Math.floor(rng() * group.length)],
          size: 0.52 + rng() * 0.50,
          spin: rng() * TAU
        });
      }
    }
    return trees;
  }

  update(dt) {
    super.update(dt);
    const s = this.scroll;
    this.surface.material.uniforms.uTime.value = this.elapsed;
    this.surface.material.uniforms.uScroll.value = s;

    for (const isle of this.islets) {
      const z = groundZ(isle.y, s);
      isle.anchor.visible = Math.abs(z) < 0.60;
      isle.anchor.position.set(isle.x - 0.5, 0, z);
    }
    for (const t of this.toriis) {
      const z = groundZ(t.y, s);
      t.anchor.visible = Math.abs(z) < 0.58;
      t.anchor.position.set(t.x - 0.5, 0, z);
    }

    this.boats.forEach((b, idx) => {
      b.boost = Math.max(0, b.boost - dt * 1.2);
      b.y = wrap(b.y + b.dir * (b.speed + b.boost * 0.05) * dt, PERIOD);
      const x = b.x0 + Math.sin(this.elapsed * 0.5 + idx * 2.1) * 0.04;
      const z = groundZ(b.y, s);
      b.root.visible = Math.abs(z) < 0.58;
      b.root.position.set(x - 0.5, 0.002 + Math.sin(this.elapsed * 2.2 + idx) * 0.0015, z);
      b.root.rotation.y = (b.dir < 0 ? Math.PI : 0) + Math.cos(this.elapsed * 0.5 + idx * 2.1) * 0.14;
      b.boat.rotation.z = Math.sin(this.elapsed * 2.5 + idx * 1.9) * 0.08;
      b.boat.rotation.x = Math.cos(this.elapsed * 1.9 + idx) * 0.05;
      b.lanternMat.color.setHex(b.boost > 0.15 ? 0xffe89e : 0xffbf5e);
      this.boatUniforms[idx].set(x, b.y, b.dir);
    });

    this.foliage.update(this.elapsed, s);
    for (const e of this.egrets) {
      const a = this.elapsed * e.speed + e.phase;
      const x = e.cx + Math.cos(a) * e.r;
      const z = e.cz + Math.sin(a * 1.15) * e.r * 0.72;
      const vx = -Math.sin(a) * e.r * e.speed;
      const vz = Math.cos(a * 1.15) * e.r * 0.72 * 1.15 * e.speed;
      e.draw(x, z, Math.atan2(vx, -vz), this.elapsed + e.phase, 0.088);
    }
    this.clouds.update(this.elapsed);
  }

  onHover(screen) {
    return this.clouds.hit(screen);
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
    this.ripples[this.nextRipple].set(x, y, this.elapsed);
    this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
  }
}
