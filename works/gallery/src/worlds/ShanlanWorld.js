import {
  BoxGeometry, Color, ConeGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, ShaderMaterial
} from 'three';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow } from '../systems/FoliageSystem.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, valueNoise2D } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { egret } from './painting.js';

const TAU = Math.PI * 2;
const SHANLAN_SPEED = SCROLL_SPEED * 0.85;

function valleyCenter(y) {
  return 0.50 + 0.20 * Math.sin(TAU * (y - 0.25) / PERIOD) -
    0.055 * Math.sin(2 * TAU * (y + 0.18) / PERIOD);
}

const PAVILIONS = [
  [0.21, 0.46, 0.20], [0.79, 0.98, -0.18],
  [0.23, 1.56, -0.12], [0.77, 2.08, 0.16]
];

const PINE_GROVES = [
  [0.18, 0.22, 0.14, 0.14, 0], [0.80, 0.32, 0.14, 0.15, 1],
  [0.24, 0.54, 0.13, 0.14, 0], [0.76, 0.72, 0.15, 0.14, 2],
  [0.16, 0.96, 0.13, 0.15, 1], [0.82, 1.12, 0.14, 0.15, 0],
  [0.22, 1.42, 0.14, 0.14, 2], [0.78, 1.58, 0.14, 0.16, 1],
  [0.18, 1.88, 0.14, 0.14, 0], [0.80, 2.16, 0.14, 0.15, 0],
  [0.34, 1.18, 0.09, 0.10, 2], [0.66, 0.18, 0.09, 0.10, 0]
];

const PINE_PALETTE = [
  [0x244a42, 0x2f5b4e, 0x3b6c5a, 0x4b7d66, 0x5c8c72],
  [0x2a4d54, 0x366065, 0x447374, 0x558481, 0x67948e],
  [0x6e8050, 0x869458, 0xb27545, 0xc8824b, 0x4c6e4e]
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
  ${glslNoise}

  const float P = ${PERIOD.toFixed(2)};
  const float TAU = 6.283185307;

  float valleyCenter(float y) {
    return 0.50 + 0.20 * sin(TAU * (y - 0.25) / P) - 0.055 * sin(2.0 * TAU * (y + 0.18) / P);
  }

  // Isotropic ridged mountain peaks so ridges stay crisp and never smear vertically
  float ridged(vec2 q) {
    float n1 = 1.0 - abs(simplex2(q));
    float n2 = 1.0 - abs(simplex2(q * 2.05 + vec2(5.2, 3.7)));
    return n1 * n1 * 0.68 + n2 * n2 * 0.32;
  }

  float heightAt(vec2 p) {
    float vc = valleyCenter(p.y);
    float d = abs(p.x - vc);
    float valley = smoothstep(0.055, 0.34, d);
    vec2 q = vec2(p.x * 3.8, p.y * 3.8);
    float peaks = ridged(q + vec2(1.4, 2.1));
    float spurs = ridged(q * 1.7 + vec2(7.3, -4.2)) * 0.42;
    return valley * (0.28 + peaks * 0.64 + spurs * 0.30);
  }

  vec3 mountainPigment(vec2 p, float grain, float mottle) {
    float eps = 0.0045;
    float h = heightAt(p);
    float hx = heightAt(p + vec2(eps, 0.0)) - heightAt(p - vec2(eps, 0.0));
    float hy = heightAt(p + vec2(0.0, eps)) - heightAt(p - vec2(0.0, eps));
    vec3 n = normalize(vec3(-hx * 19.0, 1.0, -hy * 19.0));
    float sun = clamp(dot(n, normalize(vec3(-0.62, 0.64, -0.45))), 0.0, 1.0);
    float ridgeCrest = smoothstep(0.55, 0.92, h);

    // Song-dynasty mineral palette (千里江山图)
    vec3 goldOchre = vec3(0.815, 0.698, 0.505);
    vec3 warmSage = vec3(0.575, 0.678, 0.532);
    vec3 malachite = vec3(0.305, 0.565, 0.462);
    vec3 azurite = vec3(0.185, 0.365, 0.505);
    vec3 inkShadow = vec3(0.155, 0.255, 0.325);

    vec3 col = mix(goldOchre, warmSage, smoothstep(0.08, 0.30, h));
    col = mix(col, malachite, smoothstep(0.28, 0.58, h));
    col = mix(col, azurite, smoothstep(0.56, 0.86, h));

    // Crisp sunlit gold-green face vs cool deep azurite shadow face
    vec3 litFace = mix(col * 1.16, goldOchre * 1.08, 0.28 * (1.0 - ridgeCrest));
    vec3 darkFace = mix(col * 0.72, inkShadow, 0.35);
    col = mix(darkFace, litFace, smoothstep(0.26, 0.76, sun));

    // Crisp mineral terrace contours & ink brushwork (披麻皴)
    float stepBands = abs(fract(h * 9.5 + mottle * 0.14) - 0.5);
    float contour = (1.0 - smoothstep(0.0, 0.042, stepBands)) * smoothstep(0.16, 0.88, h);
    col = mix(col, inkShadow, contour * 0.26);

    // Subtle sunlit gold highlight along sharp ridge spines
    float spine = smoothstep(0.42, 0.88, length(vec2(hx, hy)) * 22.0) * smoothstep(0.45, 0.85, sun);
    col = mix(col, vec3(0.92, 0.85, 0.66), spine * 0.25);

    // Winding jade mountain river with sandy pebble banks
    float vc = valleyCenter(p.y);
    float riverW = 0.036 + 0.008 * sin(p.y * TAU / P * 3.0);
    float streamD = abs(p.x - vc) - riverW;
    if (streamD < 0.020) {
      float bank = 1.0 - smoothstep(0.0, 0.020, streamD);
      col = mix(col, vec3(0.82, 0.76, 0.62) + grain * 0.04, bank * 0.72);
    }
    if (streamD < 0.002) {
      float across = p.x - vc;
      vec3 water = mix(vec3(0.24, 0.45, 0.50), vec3(0.42, 0.62, 0.62), 0.55 + mottle * 0.5);
      float glint = smoothstep(0.24, 0.68, simplex2(vec2(across * 240.0, (p.y - uTime * 0.022) * 52.0)));
      water += glint * vec3(0.17, 0.19, 0.18);
      col = mix(col, water, 1.0 - smoothstep(-0.0015, 0.0015, streamD));
    }

    return col + vec3(0.065, 0.068, 0.055) * mottle + grain * 0.028;
  }

  void main() {
    vec2 p = vec2(vGround.x, mod(vGround.y - uScroll + 0.20, P) - 0.20);
    vec2 q = p;
    q.y += P;
    float join = 1.0 - smoothstep(-0.20, -0.10, p.y);
    float grain = hash21(floor(p * 1610.0)) - 0.5;
    float mottle = fbm2(p * 9.5 + vec2(8.3, 14.1), 3);

    vec3 col = mountainPigment(p, grain, mottle);
    if (join > 0.0) {
      float g2 = hash21(floor(q * 1610.0)) - 0.5;
      float m2 = fbm2(q * 9.5 + vec2(8.3, 14.1), 3);
      col = mix(col, mountainPigment(q, g2, m2), join);
    }
    gl_FragColor = vec4(pigmentToLinear(col), 1.0);
  }
`;

export class ShanlanWorld extends BaseWorld {
  constructor(quality) {
    super('shanlan');
    this.light(0xfff4dd, 0xdef0f4, 0x677e71);
    this.box = new BoxGeometry(1, 1, 1);
    this.materials = new Map();

    this.surface = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      uniforms: { uTime: { value: 0 }, uScroll: { value: 0 } }
    }));
    this.surface.rotation.x = -Math.PI / 2;
    this.scene.add(this.surface);

    this.pavilions = PAVILIONS.map(([x, y, yaw]) => this.buildPavilion(x, y, yaw));
    this.foliage = new FoliageSystem(this.scene, this.generatePines(quality.detail), {
      seed: 109,
      flatten: 0.92,
      warmLift: [0.036, 0.048, 0.032],
      shadowTint: [0.05, 0.075, 0.08],
      shadowOpacity: 0.38
    });

    this.egrets = [
      { draw: egret(this.scene, 0.88), phase: 0.4, r: 0.25, cx: 0.02, cz: -0.02, speed: 0.22 },
      { draw: egret(this.scene, 0.74), phase: 1.5, r: 0.22, cx: -0.04, cz: 0.04, speed: 0.24 },
      { draw: egret(this.scene, 0.66), phase: 4.1, r: 0.28, cx: 0.05, cz: 0.02, speed: 0.19 }
    ];
    this.clouds = new CloudSystem(this.scene, quality, 'shanlan', { drift: 0.042 });
  }

  get scroll() { return this.elapsed * SHANLAN_SPEED; }

  mat(hex) {
    if (!this.materials.has(hex)) {
      this.materials.set(hex, new MeshStandardMaterial({ color: hex, roughness: 0.86 }));
    }
    return this.materials.get(hex);
  }

  buildPavilion(x, y, yaw) {
    const anchor = new Group();
    const shade = ovalShadow(0.058, 0.058, 0.42, [0.05, 0.075, 0.08]);
    shade.position.set(0.008, 0.0014, 0.009);
    const root = new Group();
    root.rotation.y = yaw;

    // Warm stone terrace
    const base = new Mesh(this.box, this.mat(0xe3dcc8));
    base.position.y = 0.003;
    base.scale.set(0.032, 0.006, 0.032);
    root.add(base);

    // 4 Vermilion pillars + glowing warm paper lantern inside
    for (const px of [-0.010, 0.010]) {
      for (const pz of [-0.010, 0.010]) {
        const pillar = new Mesh(this.box, this.mat(0xb23e2e));
        pillar.position.set(px, 0.011, pz);
        pillar.scale.set(0.0028, 0.012, 0.0028);
        root.add(pillar);
      }
    }
    const lantern = new Mesh(this.box, new MeshBasicMaterial({ color: 0xffd782 }));
    lantern.position.y = 0.012;
    lantern.scale.set(0.006, 0.006, 0.006);
    root.add(lantern);

    // Warm-eaved celadon-slate two-tier roof with gold finial
    const eave = new Mesh(new ConeGeometry(0.025, 0.006, 6), this.mat(0xc99c62));
    eave.position.y = 0.018;
    const lowerRoof = new Mesh(new ConeGeometry(0.024, 0.011, 6), this.mat(0x466366));
    lowerRoof.position.y = 0.021;
    const upperRoof = new Mesh(new ConeGeometry(0.015, 0.009, 6), this.mat(0x557577));
    upperRoof.position.y = 0.029;
    const finial = new Mesh(this.box, this.mat(0xe8c474));
    finial.position.y = 0.035;
    finial.scale.set(0.003, 0.0045, 0.003);
    root.add(eave, lowerRoof, upperRoof, finial);

    anchor.add(shade, root);
    this.scene.add(anchor);
    return { anchor, x, y };
  }

  generatePines(detail) {
    const rng = mulberry32(55123);
    const trees = [];
    for (const [cx, cy, rx, ry, family] of PINE_GROVES) {
      for (let i = 0; i < 190; i++) {
        const x = cx + (rng() * 2 - 1) * rx;
        const y = cy + (rng() * 2 - 1) * ry;
        if (x < 0.04 || x > 0.96 || y < 0 || y > PERIOD) continue;
        const contour = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const n = valueNoise2D(x * 22, y * 22, 303);
        if (contour > 0.62 + n * 0.40 || rng() > detail * (0.14 + n ** 1.2 * 0.60)) continue;
        if (Math.abs(x - valleyCenter(y)) < 0.052) continue;
        if (PAVILIONS.some(([px, py]) => Math.hypot(x - px, y - py) < 0.034)) continue;
        if (trees.some((t) => Math.hypot(x - t.x, y - t.y) < 0.012)) continue;
        const species = rng() < 0.72 ? family : Math.floor(rng() * PINE_PALETTE.length);
        const group = PINE_PALETTE[species];
        trees.push({
          x, y,
          color: group[Math.floor(rng() * group.length)],
          size: 0.54 + rng() ** 0.85 * 0.74,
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

    for (const p of this.pavilions) {
      const z = groundZ(p.y, s);
      p.anchor.visible = Math.abs(z) < 0.58;
      p.anchor.position.set(p.x - 0.5, 0, z);
    }

    this.foliage.update(this.elapsed, s);
    for (const e of this.egrets) {
      const a = this.elapsed * e.speed + e.phase;
      const x = e.cx + Math.cos(a) * e.r;
      const z = e.cz + Math.sin(a * 1.15) * e.r * 0.72;
      const vx = -Math.sin(a) * e.r * e.speed;
      const vz = Math.cos(a * 1.15) * e.r * 0.72 * 1.15 * e.speed;
      e.draw(x, z, Math.atan2(vx, -vz), this.elapsed + e.phase, 0.095);
    }
    this.clouds.update(this.elapsed);
  }

  onHover(screen) {
    return this.clouds.hit(screen);
  }

  onTap(screen) {
    if (screen.x < 0.02 || screen.x > 0.98 || screen.y < 0.02 || screen.y > 0.98) return;
    this.clouds.disperse(screen, this.elapsed);
  }

  onDrag(screen, ground, dx) {
    if (screen.x < 0.03 || screen.x > 0.97 || screen.y < 0.03 || screen.y > 0.97) return;
    this.clouds.disperse(screen, this.elapsed);
    this.foliage.gust(ground.x + 0.5, ground.z + 0.5 - this.scroll, dx, this.elapsed);
  }
}
