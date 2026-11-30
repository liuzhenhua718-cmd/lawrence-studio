import {
  BoxGeometry, BufferGeometry, Color, DataTexture, Float32BufferAttribute, Group,
  IcosahedronGeometry, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Points, RedFormat, RepeatWrapping, ShaderMaterial,
  UnsignedByteType, Vector2
} from 'three';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow, softShadow } from '../systems/FoliageSystem.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, valueNoise2D, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';

const GRID = 512;
const ZEN_SPEED = SCROLL_SPEED * 0.34;
const TAU = Math.PI * 2;

const ROCKS = [
  [0.34, 0.30, 0.062, 0.036, 0.045, 0.35],
  [0.40, 0.34, 0.035, 0.022, 0.027, -0.50],
  [0.67, 0.72, 0.068, 0.039, 0.050, -0.25],
  [0.61, 0.77, 0.036, 0.023, 0.029, 0.60],
  [0.36, 1.42, 0.066, 0.038, 0.048, 0.18],
  [0.66, 1.96, 0.060, 0.034, 0.044, -0.42],
  [0.71, 2.01, 0.032, 0.020, 0.026, 0.72]
];

const LANTERNS = [
  [0.145, 0.36], [0.855, 0.88], [0.145, 1.52], [0.855, 2.04]
];

const MAPLE_PALETTE = [
  [0xa83324, 0xbc442c, 0xd05832, 0xdc6d39, 0xe28c45],
  [0x3e543f, 0x4b6249, 0x587053, 0x677f5e, 0x768d69],
  [0xc78f3c, 0xd9a64c, 0xe3b85d, 0xba532d, 0x9c3224]
].map((g) => g.map((c) => new Color(c)));

function createGravelHeightfield() {
  const data = new Uint8Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) {
    const y = (j / GRID) * PERIOD;
    for (let i = 0; i < GRID; i++) {
      const x = i / GRID;
      let wave = Math.sin(x * 165.0 + Math.sin(y * TAU / PERIOD * 2.0) * 3.8);
      for (const [rx, ry, rw] of ROCKS) {
        const dy = wrap(y - ry + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
        const d = Math.hypot(x - rx, dy);
        const halo = Math.exp(-Math.pow(Math.max(0, d - rw * 0.7) / 0.075, 2));
        wave = wave * (1 - halo) + Math.sin(d * 190.0) * halo;
      }
      data[j * GRID + i] = Math.round(128 + wave * 62);
    }
  }
  return data;
}

function sculptedRock(seed, w, h, d) {
  const geo = new IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cRock = new Color(0x434a4d);
  const cLit = new Color(0x888f8f);
  const cMoss = new Color(0x4e6e42);
  const cMossHi = new Color(0x6d8c52);
  const tmp = new Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = valueNoise2D(x * 2.4 + seed * 7.1, z * 2.4 + y * 2.0 + seed * 3.3, 41) - 0.5;
    const n2 = valueNoise2D(x * 6.2 - seed * 2.7, z * 6.2 + y * 4.8, 89) - 0.5;
    const ridge = Math.abs(n2) * 0.16;
    const r = 1.0 + n1 * 0.32 + n2 * 0.14 - ridge * 0.35;
    x *= w * r;
    y = Math.max(-0.08, y) * h * r;
    z *= d * r;
    pos.setXYZ(i, x, y, z);

    const up = Math.max(0, Math.min(1, y / (h * 0.85)));
    const facet = Math.max(0, Math.min(1, 0.5 + n2 * 1.8));
    const moss = Math.max(0, Math.min(1, (up - 0.30 + n1 * 0.55) * 2.2));
    tmp.copy(cRock).lerp(cLit, up * 0.55 + facet * 0.30);
    tmp.lerp(facet > 0.5 ? cMossHi : cMoss, moss * 0.74);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: false }));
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
  uniform float uScroll;
  uniform sampler2D uSand;
  ${glslNoise}

  const float P = ${PERIOD.toFixed(2)};

  void main() {
    vec2 p = vec2(vGround.x, mod(vGround.y - uScroll + 0.20, P) - 0.20);
    vec2 uv = vec2(clamp(p.x, 0.0, 1.0), fract(p.y / P));
    float eps = 1.0 / ${GRID}.0;
    float hL = texture2D(uSand, uv - vec2(eps, 0.0)).r;
    float hR = texture2D(uSand, uv + vec2(eps, 0.0)).r;
    float hD = texture2D(uSand, uv - vec2(0.0, eps)).r;
    float hU = texture2D(uSand, uv + vec2(0.0, eps)).r;

    vec3 n = normalize(vec3((hL - hR) * 4.8, 0.62, (hD - hU) * 4.8));
    float sun = dot(n, normalize(vec3(-0.45, 0.78, -0.42)));

    float grain = hash21(floor(p * 1610.0)) - 0.5;
    float quartz = hash21(floor(p * 2400.0)) - 0.5;
    float mottle = fbm2(p * 9.5 + vec2(5.1, 13.7), 3);

    vec3 sand = mix(vec3(0.845, 0.815, 0.755), vec3(0.945, 0.925, 0.875), clamp(0.46 + sun * 0.56, 0.0, 1.0));
    sand += vec3(0.042, 0.036, 0.026) * mottle + grain * 0.034 + quartz * 0.022;

    // Moss border along the left/right edges
    float borderDist = min(p.x, 1.0 - p.x);
    float mossEdge = 1.0 - smoothstep(0.095, 0.145, borderDist + mottle * 0.028);
    vec3 moss = mix(vec3(0.36, 0.47, 0.31), vec3(0.51, 0.60, 0.39), 0.55 + mottle * 0.8) + grain * 0.035;
    sand = mix(sand, moss, mossEdge * 0.88);

    // Timber engawa corridor on outer strips
    float deck = 1.0 - smoothstep(0.068, 0.082, borderDist);
    float plank = gaussian(abs(fract(p.y * 28.0) - 0.5) / 0.04) * 0.12;
    vec3 cedar = mix(vec3(0.49, 0.38, 0.28), vec3(0.58, 0.46, 0.34), 0.5 + 0.5 * valueNoise(vec2(p.x * 90.0, p.y * 12.0)));
    cedar -= plank;
    float deckShadow = (1.0 - smoothstep(0.075, 0.105, borderDist)) * (1.0 - deck);
    sand = mix(sand, sand * 0.80, deckShadow * 0.65);
    sand = mix(sand, cedar + grain * 0.025, deck);

    gl_FragColor = vec4(pigmentToLinear(sand), 1.0);
  }
`;

export class ZenGardenWorld extends BaseWorld {
  constructor(quality) {
    super('zen');
    this.light(0xfff4de, 0xf2f4ed, 0x8a8775);
    this.box = new BoxGeometry(1, 1, 1);
    this.materials = new Map();

    this.sandData = createGravelHeightfield();
    this.sandTex = new DataTexture(this.sandData, GRID, GRID, RedFormat, UnsignedByteType);
    this.sandTex.wrapS = RepeatWrapping;
    this.sandTex.wrapT = RepeatWrapping;
    this.sandTex.magFilter = LinearFilter;
    this.sandTex.minFilter = LinearFilter;
    this.sandTex.needsUpdate = true;
    this.textures.add(this.sandTex);

    this.surface = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      uniforms: { uScroll: { value: 0 }, uSand: { value: this.sandTex } }
    }));
    this.surface.rotation.x = -Math.PI / 2;
    this.scene.add(this.surface);

    this.rocks = ROCKS.map(([x, y, w, h, d, yaw], idx) => this.buildRock(x, y, w, h, d, yaw, idx + 1));
    this.lanterns = LANTERNS.map(([x, y]) => this.buildLantern(x, y));

    this.foliage = new FoliageSystem(this.scene, this.generateMaples(quality.detail), {
      seed: 83,
      flatten: 0.94,
      warmLift: [0.065, 0.032, 0.012],
      shadowTint: [0.08, 0.06, 0.05],
      shadowOpacity: 0.40
    });

    this.leaves = this.createMapleLeaves(quality.detail);
    this.clouds = new CloudSystem(this.scene, quality, 'zen', { drift: 0.022 });
    this.lastRake = null;
  }

  get scroll() { return this.elapsed * ZEN_SPEED; }

  mat(hex) {
    if (!this.materials.has(hex)) {
      this.materials.set(hex, new MeshStandardMaterial({ color: hex, roughness: 0.90 }));
    }
    return this.materials.get(hex);
  }

  buildRock(x, y, w, h, d, yaw, seed) {
    const anchor = new Group();
    const mossBase = ovalShadow(w * 2.55, d * 2.55, 0.52, [0.28, 0.39, 0.22]);
    mossBase.position.set(0, 0.0011, 0);
    mossBase.renderOrder = 1;
    const shade = ovalShadow(w * 2.35, d * 2.25, 0.44, [0.07, 0.06, 0.05]);
    shade.position.set(w * 0.28, 0.0014, d * 0.26);
    const rock = sculptedRock(seed, w, h, d);
    rock.rotation.y = yaw;
    anchor.add(mossBase, shade, rock);
    this.scene.add(anchor);
    return { anchor, x, y };
  }

  buildLantern(x, y) {
    const anchor = new Group();
    const shade = ovalShadow(0.036, 0.036, 0.40, [0.08, 0.06, 0.05]);
    shade.position.set(0.006, 0.0014, 0.007);
    const root = new Group();
    const add = (hex, py, w, h, l) => {
      const m = new Mesh(this.box, this.mat(hex));
      m.position.y = py;
      m.scale.set(w, h, l);
      root.add(m);
    };
    add(0x88847b, 0.003, 0.020, 0.006, 0.020);
    add(0x9a958b, 0.011, 0.009, 0.014, 0.009);
    const glow = new Mesh(this.box, new MeshBasicMaterial({ color: 0xffd788 }));
    glow.position.y = 0.021;
    glow.scale.set(0.011, 0.008, 0.011);
    root.add(glow);
    add(0x7d7a72, 0.028, 0.024, 0.005, 0.024);
    add(0x6e6b64, 0.032, 0.012, 0.004, 0.012);
    anchor.add(shade, root);
    this.scene.add(anchor);
    return { anchor, x, y };
  }

  generateMaples(detail) {
    const rng = mulberry32(7104);
    const trees = [];
    for (let i = 0; i < Math.round(115 * detail); i++) {
      const left = rng() < 0.5;
      const x = left ? 0.04 + rng() * 0.13 : 0.83 + rng() * 0.13;
      const y = rng() * PERIOD;
      if (trees.some((t) => Math.hypot(x - t.x, y - t.y) < 0.018)) continue;
      const family = rng() < 0.62 ? 0 : rng() < 0.84 ? 1 : 2;
      const palette = MAPLE_PALETTE[family];
      trees.push({
        x, y,
        color: palette[Math.floor(rng() * palette.length)],
        size: 0.65 + rng() * 0.72,
        spin: rng() * TAU
      });
    }
    return trees;
  }

  createMapleLeaves(detail) {
    const count = Math.round(48 * detail);
    const rng = mulberry32(412);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rng() - 0.5;
      pos[i * 3 + 1] = 0.03 + rng() * 0.05;
      pos[i * 3 + 2] = rng() - 0.5;
      seed[i * 3] = rng() * TAU;
      seed[i * 3 + 1] = 0.4 + rng() * 0.8;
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
        varying float vTone;
        void main() {
          vTone = aSeed.z;
          vec3 p = position;
          p.z = mod(p.z + uTime * (0.028 + aSeed.y * 0.018) + 0.55, 1.1) - 0.55;
          p.x += sin(uTime * 1.1 + aSeed.x) * 0.03;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = mix(3.2, 5.4, aSeed.z);
        }
      `,
      fragmentShader: /* glsl */`
        varying float vTone;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          if (length(c) > 0.48) discard;
          vec3 col = mix(vec3(0.76, 0.24, 0.16), vec3(0.88, 0.52, 0.20), vTone);
          gl_FragColor = vec4(col, (1.0 - smoothstep(0.24, 0.48, length(c))) * 0.82);
        }
      `
    });
    const pts = new Points(geo, mat);
    pts.renderOrder = 16;
    this.scene.add(pts);
    return pts;
  }

  rakeAt(ground) {
    const x = ground.x + 0.5;
    if (x < 0.13 || x > 0.87) return;
    const y = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    const cur = new Vector2(x, y);
    if (!this.lastRake) {
      this.lastRake = cur;
      return;
    }
    const dx = cur.x - this.lastRake.x;
    const dy = wrap(cur.y - this.lastRake.y + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.0025) return;

    const nx = -dy / dist;
    const ny = dx / dist;
    const steps = Math.max(1, Math.ceil(dist / 0.003));
    const brushR = 0.026;
    const radPx = Math.ceil(brushR * GRID);

    for (let s = 1; s <= steps; s++) {
      const px = this.lastRake.x + (dx * s) / steps;
      const py = wrap(this.lastRake.y + (dy * s) / steps, PERIOD);
      const cx = Math.floor(px * GRID);
      const cy = Math.floor((py / PERIOD) * GRID);

      for (let oy = -radPx; oy <= radPx; oy++) {
        const gy = (cy + oy + GRID) % GRID;
        const wy = (oy / GRID) * PERIOD;
        for (let ox = -radPx; ox <= radPx; ox++) {
          const gx = cx + ox;
          if (gx < 0 || gx >= GRID) continue;
          const wx = ox / GRID;
          const across = wx * nx + wy * ny;
          const along = wx * (dx / dist) + wy * (dy / dist);
          const fall = Math.exp(-(along * along) / (0.008 * 0.008)) *
            Math.max(0, 1 - Math.abs(across) / brushR);
          if (fall < 0.02) continue;
          // 5-prong rake ridges across the stroke direction
          const target = 128 + Math.cos((across / brushR) * Math.PI * 5.0) * 92;
          const idx = gy * GRID + gx;
          this.sandData[idx] = Math.round(this.sandData[idx] * (1 - fall * 0.65) + target * (fall * 0.65));
        }
      }
    }
    this.sandTex.needsUpdate = true;
    this.lastRake.copy(cur);
  }

  update(dt) {
    super.update(dt);
    const s = this.scroll;
    this.surface.material.uniforms.uScroll.value = s;
    for (const r of this.rocks) {
      const z = groundZ(r.y, s);
      r.anchor.visible = Math.abs(z) < 0.60;
      r.anchor.position.set(r.x - 0.5, 0, z);
    }
    for (const l of this.lanterns) {
      const z = groundZ(l.y, s);
      l.anchor.visible = Math.abs(z) < 0.60;
      l.anchor.position.set(l.x - 0.5, 0, z);
    }
    this.foliage.update(this.elapsed, s);
    this.leaves.material.uniforms.uTime.value = this.elapsed;
    this.clouds.update(this.elapsed);
  }

  onHover(screen, raycaster, ground) {
    const x = ground.x + 0.5;
    return (x > 0.13 && x < 0.87) || this.clouds.hit(screen);
  }

  onDragStart(screen, ground) {
    this.lastRake = null;
    this.rakeAt(ground);
  }

  onDrag(screen, ground, dx) {
    this.rakeAt(ground);
    this.foliage.gust(ground.x + 0.5, ground.z + 0.5 - this.scroll, dx, this.elapsed);
  }

  onDoubleTap() {
    this.sandData.set(createGravelHeightfield());
    this.sandTex.needsUpdate = true;
  }

  onTap(screen) {
    if (this.clouds.hit(screen)) this.clouds.disperse(screen, this.elapsed);
  }
}
