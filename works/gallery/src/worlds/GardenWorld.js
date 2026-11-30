import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry,
  DoubleSide, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry,
  ShaderMaterial, TorusGeometry, Vector2
} from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow, ridgeGeometry, softShadow } from '../systems/FoliageSystem.js';
import { createInkMaterial, inkWashGLSL } from '../systems/InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { spots, stampSpot } from './painting.js';

const SPEED = SCROLL_SPEED * 0.62;

// 蜿蜒曲水溪流与荷花池中心线（参考文徵明园林绘画与《曲水流觞》意象）
function streamX(y) {
  const a = (y / PERIOD) * Math.PI * 2;
  return 0.48 + 0.145 * Math.sin(a + 0.3) + 0.045 * Math.cos(a * 2 - 0.5);
}

function streamHalfW(y) {
  const a = (y / PERIOD) * Math.PI * 2;
  // 局部拓宽为荷花锦鲤池
  const pond1 = Math.exp(-Math.pow((wrap(y - 0.72 + PERIOD * 0.5, PERIOD) - PERIOD * 0.5) / 0.24, 2)) * 0.088;
  const pond2 = Math.exp(-Math.pow((wrap(y - 1.90 + PERIOD * 0.5, PERIOD) - PERIOD * 0.5) / 0.24, 2)) * 0.085;
  return 0.056 + 0.010 * Math.sin(a * 2) + pond1 + pond2;
}

// 苏式八角重檐亭台（黛青翘角瓦顶、朱红细柱、挂灯）
function buildGardenPavilion(mats) {
  const g = new Group();
  const base = new Mesh(new CylinderGeometry(0.028, 0.032, 0.007, 8), mats.stone);
  base.position.y = 0.0035;
  g.add(base);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new Mesh(new CylinderGeometry(0.0014, 0.0015, 0.018, 6), mats.vermilion);
    col.position.set(Math.cos(a) * 0.020, 0.016, Math.sin(a) * 0.020);
    g.add(col);
  }
  const roof = new Mesh(new ConeGeometry(0.038, 0.015, 8), mats.roof);
  roof.position.y = 0.031;
  g.add(roof);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const tip = new Mesh(new BoxGeometry(0.010, 0.0018, 0.0022), mats.roof);
    tip.position.set(Math.cos(a) * 0.034, 0.026, Math.sin(a) * 0.034);
    tip.rotation.y = -a;
    tip.rotation.z = 0.34;
    g.add(tip);
  }

  const finial = new Mesh(new CylinderGeometry(0.0006, 0.0024, 0.006, 8), mats.ochreGold);
  finial.position.y = 0.041;
  g.add(finial);

  const lantern = new Mesh(new CylinderGeometry(0.0026, 0.0026, 0.005, 8), mats.lantern);
  lantern.position.set(0.018, 0.020, 0.006);
  g.add(lantern);

  const shadow = ovalShadow(0.088, 0.084, 0.30, [0.16, 0.15, 0.12]);
  shadow.position.set(0.008, 0.001, 0.009);
  g.add(shadow);
  return g;
}

// 白墙波浪黛瓦月洞门（苏式园林标志性框景）
function buildMoonGate(mats) {
  const g = new Group();
  // 左右粉墙
  for (const s of [-1, 1]) {
    const w = new Mesh(new BoxGeometry(0.036, 0.036, 0.006), mats.wall);
    w.position.set(s * 0.033, 0.018, 0);
    g.add(w);
  }
  // 门楣与门框
  const topWall = new Mesh(new BoxGeometry(0.034, 0.009, 0.006), mats.wall);
  topWall.position.set(0, 0.032, 0);
  g.add(topWall);

  const ring = new Mesh(new TorusGeometry(0.0155, 0.0024, 8, 22), mats.stone);
  ring.position.set(0, 0.016, 0);
  g.add(ring);

  // 黛青波浪瓦顶
  const cap = new Mesh(new BoxGeometry(0.106, 0.0042, 0.012), mats.roof);
  cap.position.set(0, 0.038, 0);
  g.add(cap);

  const shadow = softShadow(0.115, 0.026, 0.26, [0.16, 0.15, 0.12]);
  shadow.position.set(0.006, 0.001, 0.010);
  g.add(shadow);
  return g;
}

// 曲折苏式粉墙黛瓦木构回廊（清晰白粉墙基座 + 哑光青瓦脊 + 朱红柱栏，彻底告别“纯黑尺子”）
function buildCorridor(len, mats) {
  const g = new Group();
  // 白粉墙廊底与青石台基（从俯视角一眼认出苏式园林白墙黛瓦）
  const plinth = new Mesh(new BoxGeometry(0.044, 0.005, len * 1.02), mats.stone);
  plinth.position.y = 0.0025;
  g.add(plinth);
  const backWall = new Mesh(new BoxGeometry(0.006, 0.022, len), mats.wall);
  backWall.position.set(-0.017, 0.013, 0);
  g.add(backWall);

  // 哑光黛青双坡瓦顶 + 清晰正脊
  const roof = new Mesh(ridgeGeometry(0.42), mats.roof);
  roof.scale.set(0.044, 0.015, len * 1.04);
  roof.position.y = 0.023;
  g.add(roof);
  const ridge = new Mesh(new BoxGeometry(0.0032, 0.0024, len * 1.05), mats.stone);
  ridge.position.y = 0.030;
  g.add(ridge);

  const count = Math.max(4, Math.floor(len / 0.028));
  for (let i = 0; i <= count; i++) {
    const z = -len * 0.5 + (i / count) * len;
    const p = new Mesh(new CylinderGeometry(0.0016, 0.0017, 0.021, 6), mats.vermilion);
    p.position.set(0.014, 0.013, z);
    g.add(p);
  }
  // 临水朱红美人靠栏杆
  const rail = new Mesh(new BoxGeometry(0.0024, 0.0055, len), mats.vermilion);
  rail.position.set(0.014, 0.007, 0);
  g.add(rail);

  const shadow = softShadow(0.056, len * 1.08, 0.24, [0.16, 0.15, 0.12]);
  shadow.position.set(0.008, 0.001, 0.009);
  g.add(shadow);
  return g;
}

// 瘦皱漏透太湖石假山（硬朗多面皴裂 + 深墨镂空洞影，彻底告别光滑灰卵石）
function buildTaihuRock(seed, mats) {
  const rng = mulberry32(seed);
  const g = new Group();
  const baseGeo = new DodecahedronGeometry(0.014, 0);
  for (let i = 0; i < 5; i++) {
    const m = new Mesh(baseGeo, i % 2 === 0 ? mats.rock : mats.rockDark);
    const sx = 0.55 + rng() * 0.72;
    const sy = 1.10 + rng() * 1.25;
    const sz = 0.55 + rng() * 0.72;
    m.scale.set(sx, sy, sz);
    m.position.set((rng() - 0.5) * 0.026, sy * 0.009, (rng() - 0.5) * 0.024);
    m.rotation.set(rng() * 1.1, rng() * 3.14, rng() * 1.1);
    g.add(m);
  }
  // 中心瘦透暗墨孔洞暗示
  const hole = new Mesh(new CylinderGeometry(0.0042, 0.0042, 0.012, 7), mats.inkHole);
  hole.rotation.z = Math.PI * 0.42;
  hole.position.set(0.002, 0.016, 0.004);
  g.add(hole);

  const shadow = ovalShadow(0.054, 0.048, 0.30, [0.16, 0.16, 0.13]);
  shadow.position.set(0.006, 0.001, 0.007);
  g.add(shadow);
  return g;
}

// 小巧园林石拱桥
function buildGardenBridge(mats) {
  const g = new Group();
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const archY = 0.003 + (1 - t * t) * 0.010;
    const step = new Mesh(new BoxGeometry(0.014, 0.0032, 0.018), mats.stone);
    step.position.set(t * 0.046, archY, 0);
    step.rotation.z = -t * 0.26;
    g.add(step);
    for (const s of [-0.008, 0.008]) {
      const rail = new Mesh(new BoxGeometry(0.014, 0.0034, 0.0018), mats.rockDark);
      rail.position.set(t * 0.046, archY + 0.0030, s);
      rail.rotation.z = -t * 0.26;
      g.add(rail);
    }
  }
  const shadow = softShadow(0.11, 0.026, 0.28, [0.12, 0.17, 0.15]);
  shadow.position.set(0.005, 0.001, 0.009);
  g.add(shadow);
  return g;
}

export class GardenWorld extends BaseWorld {
  constructor(quality) {
    super('garden', 1.0, 0xf4efe2);
    this.light(0xfff2d8, 0xf3ecdc, 0x7d8670);
    this.scroll = 0;
    this.ripples = spots(6);
    this.lastDrag = new Vector2(-10, -10);

    // 1. 暖宣纸浅绛文人园林地表（曲水溪流 + 荷花池 + 石板小径 + 苔藓草坡）
    const groundGeo = new PlaneGeometry(1.88, 1.88);
    groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uRipples: { value: this.ripples }
      },
      vertexShader: /* glsl */`
        varying vec3 vPosW;
        void main() {
          vPosW = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime, uScroll;
        uniform vec4 uRipples[6];
        varying vec3 vPosW;
        ${glslNoise}
        ${inkWashGLSL}

        float wrapP(float v) {
          return mod(mod(v, ${PERIOD.toFixed(2)}) + ${PERIOD.toFixed(2)}, ${PERIOD.toFixed(2)});
        }
        float sX(float y) {
          float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          return 0.48 + 0.145 * sin(a + 0.3) + 0.045 * cos(a * 2.0 - 0.5);
        }
        float sW(float y) {
          float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          float p1 = exp(-pow((wrapP(y - 0.72 + ${(PERIOD * 0.5).toFixed(2)}) - ${(PERIOD * 0.5).toFixed(2)}) / 0.24, 2.0)) * 0.088;
          float p2 = exp(-pow((wrapP(y - 1.90 + ${(PERIOD * 0.5).toFixed(2)}) - ${(PERIOD * 0.5).toFixed(2)}) / 0.24, 2.0)) * 0.085;
          return 0.056 + 0.010 * sin(a * 2.0) + p1 + p2;
        }

        void main() {
          float x = vPosW.x + 0.5;
          float y = wrapP(vPosW.z + 0.5 - uScroll);

          // 文徵明浅绛园林色表
          vec3 warmPaper = pigmentToLinear(vec3(0.957, 0.937, 0.886)); // #F4EFE2 暖宣纸白
          vec3 lightOchre= pigmentToLinear(vec3(0.851, 0.800, 0.702)); // #D9CCB3 浅赭石
          vec3 paleBamboo= pigmentToLinear(vec3(0.659, 0.682, 0.569)); // #A8AE91 淡竹绿
          vec3 mossGreen = pigmentToLinear(vec3(0.400, 0.455, 0.361)); // #66745C 苍绿色
          vec3 inkDark   = pigmentToLinear(vec3(0.267, 0.290, 0.235)); // #444A3C 墨色
          vec3 pondJade  = pigmentToLinear(vec3(0.490, 0.612, 0.565)); // 曲水青碧
          vec3 pondDeep  = pigmentToLinear(vec3(0.320, 0.455, 0.430));

          float sc = sX(y);
          float sw = sW(y);
          float dist = abs(x - sc);
          float ang = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          vec2 pCoord = vec2(x * 4.5, sin(ang) * 1.6 + cos(ang) * 1.6);
          float wash = fbm2(pCoord * 1.9, 3);
          float paper = xuanPaper(vPosW.xz * 1.65);

          vec3 col;

          if (dist < sw) {
            // 曲水溪流与荷花池：清透青碧水色 + 柔和水丝 + 墨色涟漪
            float edgeT = clamp(dist / sw, 0.0, 1.0);
            col = mix(pondDeep, pondJade, smoothstep(0.0, 0.82, edgeT));
            col = mix(col, warmPaper * 0.92, smoothstep(0.65, 1.0, edgeT) * 0.38);

            // 沿溪流向轻盈流淌的水纹短丝
            float flow = sin((y - uTime * 0.055) * 170.0 + simplex2(vec2(x * 32.0, y * 18.0)) * 5.0);
            float flowMask = smoothstep(0.15, 0.72, simplex2(vec2(x * 38.0 + 2.1, y * 24.0)));
            col = mix(col, warmPaper, smoothstep(0.72, 0.96, flow) * flowMask * 0.28);

            // 点击/划动水面触发淡墨水纹涟漪
            for (int i = 0; i < 6; i++) {
              vec4 rp = uRipples[i];
              float age = uTime - rp.z;
              if (age < 0.0 || age > 2.6) continue;
              float d = length(vPosW.xz - rp.xy);
              float ring = exp(-pow((d - age * 0.082) / 0.008, 2.0)) * (1.0 - smoothstep(0.35, 2.6, age));
              col = mix(col, inkDark * 1.15, ring * 0.32);
              col = mix(col, warmPaper, exp(-pow((d - max(0.0, age - 0.18) * 0.075) / 0.006, 2.0)) * (1.0 - smoothstep(0.4, 2.6, age)) * 0.42);
            }
          } else {
            // 干净温润的暖宣纸庭院（各向同性淡浅绛晕染，彻底清除纵向灰绿污渍！）
            vec2 isoP = vec2(x * 3.2, sin(ang) * 1.2 + cos(ang) * 1.2);
            float softSoil = fbm2(isoP * 1.35, 2);
            col = mix(warmPaper, lightOchre, 0.28 + softSoil * 0.14);
            float moss = smoothstep(0.08, 0.68, fbm2(isoP * 1.9 + 4.1, 2));
            col = mix(col, paleBamboo, moss * 0.26);

            // 温润错落的圆角青石汀步（彻底替代“铁路枕木/拉链”斑马线）
            float pathCenter = sc - sw - 0.072 - sin(ang * 2.0) * 0.022;
            float stepIdx = floor(y * 26.0);
            float stepFrac = fract(y * 26.0) - 0.5;
            float jitterX = (hash21(vec2(stepIdx, 3.7)) - 0.5) * 0.008;
            vec2 stoneD = vec2((x - pathCenter - jitterX) / 0.017, stepFrac / 0.34);
            float stoneR = length(stoneD);
            if (stoneR < 1.0) {
              float slabMask = 1.0 - smoothstep(0.76, 0.98, stoneR);
              float slabEdge = smoothstep(0.70, 0.92, stoneR) * (1.0 - smoothstep(0.92, 1.0, stoneR));
              col = mix(col, mix(warmPaper, lightOchre, 0.42), slabMask * 0.85);
              col = mix(col, inkDark, slabEdge * 0.32);
            }
          }

          // 溪岸自然石砌微墨线
          float shoreInk = exp(-pow((dist - sw) / 0.0042, 2.0));
          col = mix(col, inkDark, shoreInk * 0.38);
          col += paper * 0.95;

          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `
    });
    const ground = new Mesh(groundGeo, this.groundMat);
    ground.renderOrder = 1;
    this.scene.add(ground);

    // 2. 苏式园林建筑群（八角亭、白墙月洞门、曲折木回廊、小石拱桥、太湖石假山）
    const mats = {
      wall: createInkMaterial(0xf4efe2, { inkHex: 0x444a3c, highlightHex: 0xf8f5eb, inkStrength: 0.48 }),
      roof: createInkMaterial(0x3a433e, { inkHex: 0x1c221e, highlightHex: 0x57615a, inkStrength: 0.76, roofTiles: 1 }),
      vermilion: createInkMaterial(0xa44532, { inkHex: 0x3b1911, highlightHex: 0xc25b45, inkStrength: 0.45 }),
      stone: createInkMaterial(0xd9ccb3, { inkHex: 0x3e4438, highlightHex: 0xe7dcc6, inkStrength: 0.60 }),
      rock: createInkMaterial(0xcfc5b0, { inkHex: 0x3c4337, highlightHex: 0xdfd6c3, inkStrength: 0.74 }),
      rockDark: createInkMaterial(0xa59c87, { inkHex: 0x2f352c, highlightHex: 0xbcb39f, inkStrength: 0.80 }),
      inkHole: createInkMaterial(0x343a31, { inkHex: 0x1e231d, highlightHex: 0x454c42, inkStrength: 0.65 }),
      ochreGold: createInkMaterial(0xd6b46c, { inkHex: 0x4a3b1f, highlightHex: 0xe6ca85, inkStrength: 0.34 }),
      lantern: createInkMaterial(0xf4cc7a, { inkHex: 0x7c4f1d, highlightHex: 0xffe29c, inkStrength: 0.22 })
    };

    this.landmarks = [];
    const addLandmark = (mesh, x, y, rotY = 0) => {
      mesh.rotation.y = rotY;
      this.scene.add(mesh);
      this.landmarks.push({ mesh, x, y });
    };

    // 亭台（临荷花池）
    addLandmark(buildGardenPavilion(mats), 0.74, 0.72, 0.2);
    addLandmark(buildGardenPavilion(mats), 0.28, 1.88, -0.25);

    // 白墙月洞门
    addLandmark(buildMoonGate(mats), 0.64, 0.32, 0.14);
    addLandmark(buildMoonGate(mats), 0.34, 1.48, -0.18);

    // 苏式回廊
    addLandmark(buildCorridor(0.22, mats), 0.24, 0.46, 0.28);
    addLandmark(buildCorridor(0.24, mats), 0.78, 1.56, -0.24);

    // 小石拱桥
    addLandmark(buildGardenBridge(mats), streamX(0.96), 0.96, 0.20);
    addLandmark(buildGardenBridge(mats), streamX(2.14), 2.14, -0.18);

    // 太湖石假山（按疏密簇立于溪畔与月洞门旁）
    const rockCoords = [
      [0.33, 0.64, 501], [0.64, 0.88, 502], [0.76, 0.42, 503],
      [0.36, 1.24, 504], [0.68, 1.78, 505], [0.24, 2.08, 506]
    ];
    for (const [rx, ry, seed] of rockCoords) {
      addLandmark(buildTaihuRock(seed, mats), rx, ry, seed * 0.4);
    }

    // 3. 荷花池：碧绿荷叶 + 粉白荷花（点击荷花起微纹）
    const rng = mulberry32(512);
    const padMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          // 荷叶缺口与脉络
          float notch = smoothstep(0.12, 0.28, abs(ang - 0.4));
          float mask = (1.0 - smoothstep(0.78, 0.96, r)) * notch;
          if (mask < 0.08) discard;
          float vein = smoothstep(0.82, 0.98, abs(sin(ang * 9.0))) * (1.0 - r * 0.5);
          vec3 col = mix(vec3(0.42, 0.53, 0.37), vec3(0.56, 0.65, 0.46), r);
          col = mix(col, vec3(0.28, 0.36, 0.25), vein * 0.28 + smoothstep(0.66, 0.92, r) * 0.32);
          gl_FragColor = vec4(col, mask * 0.94);
        }
      `
    });
    const flowerMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float petals = 0.62 + 0.32 * abs(cos(ang * 4.0));
          float mask = 1.0 - smoothstep(petals - 0.14, petals, r);
          if (mask < 0.1) discard;
          vec3 col = mix(vec3(0.96, 0.89, 0.72), vec3(0.94, 0.72, 0.74), smoothstep(0.18, 0.75, r));
          gl_FragColor = vec4(col, mask * 0.96);
        }
      `
    });
    this.lotuses = [];
    for (const pondY of [0.72, 1.90]) {
      const cx = streamX(pondY);
      for (let i = 0; i < 11; i++) {
        const lx = cx + (rng() - 0.5) * 0.15;
        const ly = wrap(pondY + (rng() - 0.5) * 0.20, PERIOD);
        const pad = new Mesh(new PlaneGeometry(0.026 + rng() * 0.016, 0.026 + rng() * 0.016), padMat);
        pad.rotation.set(-Math.PI / 2, 0, rng() * Math.PI * 2);
        pad.renderOrder = 4;
        const group = new Group();
        group.add(pad);
        if (i < 4) {
          const fl = new Mesh(new PlaneGeometry(0.017, 0.017), flowerMat);
          fl.rotation.x = -Math.PI / 2;
          fl.position.y = 0.0025;
          fl.renderOrder = 5;
          group.add(fl);
        }
        this.scene.add(group);
        this.lotuses.push({ group, x: lx, y: ly, phase: rng() * Math.PI * 2 });
      }
    }

    // 4. 荷花池游动锦鲤（6 尾朱砂红白锦鲤，点击池水自然游散）
    const koiGeo = new PlaneGeometry(0.007, 0.022);
    koiGeo.rotateX(-Math.PI / 2);
    const koiMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float body = 1.0 - smoothstep(0.0, 1.0, length(vec2(p.x * 1.45, (p.y + 0.1) * 1.05)));
          float tail = (1.0 - smoothstep(0.0, 0.7, abs(p.x) / max(0.15, (p.y - 0.45) * 1.5))) * smoothstep(0.35, 0.95, p.y);
          float m = clamp(body + tail * 0.7, 0.0, 1.0);
          if (m < 0.25) discard;
          vec3 col = mix(vec3(0.95, 0.92, 0.86), vec3(0.86, 0.31, 0.21), smoothstep(-0.3, 0.45, sin(p.y * 5.0 + p.x * 2.0)));
          gl_FragColor = vec4(col, m * 0.92);
        }
      `
    });
    this.kois = [];
    for (let i = 0; i < 6; i++) {
      const mesh = new Mesh(koiGeo, koiMat);
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      const pondY = i < 3 ? 0.72 : 1.90;
      this.kois.push({
        mesh,
        pondY,
        angle: rng() * Math.PI * 2,
        radius: 0.026 + rng() * 0.042,
        speed: (0.45 + rng() * 0.35) * (i % 2 ? 1 : -1),
        dart: 0
      });
    }

    // 5. 曲水流觞：4 只随溪缓慢漂动的小酒杯（羽觞）
    const cupMat = createInkMaterial(0xf6efe0, { inkHex: 0x9f4935, inkStrength: 0.55 });
    const wineMat = createInkMaterial(0xdcb464, { inkHex: 0x7c5b22, inkStrength: 0.25 });
    this.cups = [0.22, 0.78, 1.38, 1.96].map((cy, idx) => {
      const g = new Group();
      const bowl = new Mesh(new CylinderGeometry(0.0075, 0.0045, 0.0045, 10), cupMat);
      bowl.position.y = 0.0022;
      const wine = new Mesh(new CylinderGeometry(0.0056, 0.0056, 0.001, 10), wineMat);
      wine.position.y = 0.0044;
      g.add(bowl, wine);
      g.renderOrder = 6;
      this.scene.add(g);
      return { group: g, y: cy, lane: (idx % 2 ? 0.014 : -0.014) };
    });

    // 6. 园林植被：文人画青竹 + 苍松 + 少量桃花与红枫（全部非球体）
    const bambooTrees = [];
    const pineTrees = [];
    const accentTrees = [];
    const bambooCols = [0x6e8260, 0x849672, 0x566b4e, 0x95a37e];
    const pineCols = [0x4c634d, 0x3b5240, 0x5d7258];
    const accentCols = [0xc95a42, 0xb84836, 0xe8bdbb, 0xdfaaaa]; // 红枫 + 工笔桃花

    for (let i = 0; i < 40; i++) {
      const ty = wrap(i * (PERIOD / 40) + rng() * 0.04, PERIOD);
      const side = i % 2 === 0 ? -1 : 1;
      const bx = streamX(ty) + side * (streamHalfW(ty) + 0.08 + rng() * 0.20);
      if (bx > 0.06 && bx < 0.94) {
        bambooTrees.push({
          x: bx, y: ty, size: 1.05 + rng() * 0.55, spin: rng() * Math.PI * 2,
          color: new Color(bambooCols[i % bambooCols.length])
        });
      }
    }
    for (let i = 0; i < 16; i++) {
      const ty = wrap(i * (PERIOD / 16) + 0.06 + rng() * 0.06, PERIOD);
      const side = i % 2 === 0 ? 1 : -1;
      const px = streamX(ty) + side * (streamHalfW(ty) + 0.14 + rng() * 0.16);
      if (px > 0.07 && px < 0.93) {
        pineTrees.push({
          x: px, y: ty, size: 1.15 + rng() * 0.55, spin: rng() * Math.PI * 2,
          color: new Color(pineCols[i % pineCols.length])
        });
      }
    }
    for (let i = 0; i < 18; i++) {
      const ty = wrap(i * (PERIOD / 18) + 0.10 + rng() * 0.05, PERIOD);
      const side = i % 2 === 0 ? 1 : -1;
      const ax = streamX(ty) + side * (streamHalfW(ty) + 0.045 + rng() * 0.15);
      if (ax > 0.08 && ax < 0.92) {
        accentTrees.push({
          x: ax, y: ty, size: 0.92 + rng() * 0.48, spin: rng() * Math.PI * 2,
          color: new Color(accentCols[i % accentCols.length])
        });
      }
    }

    this.bamboos = new FoliageSystem(this.scene, bambooTrees, {
      style: 'bamboo', seed: 521, trunkHex: [0.42, 0.49, 0.35], inkHex: [0.22, 0.27, 0.20], shadowOpacity: 0.20
    });
    this.pines = new FoliageSystem(this.scene, pineTrees, {
      style: 'pine', seed: 522, trunkHex: [0.28, 0.21, 0.15], inkHex: [0.18, 0.24, 0.18], shadowOpacity: 0.24
    });
    this.accents = new FoliageSystem(this.scene, accentTrees, {
      style: 'dotTree', seed: 523, trunkHex: [0.28, 0.21, 0.16], inkHex: [0.46, 0.24, 0.20], shadowOpacity: 0.20
    });

    // 7. 飘落红枫与花瓣（柔和椭圆花瓣，彻底告别方形红像素块）
    const petalCount = quality.tier === 'high' ? 38 : 22;
    const petalGeo = new PlaneGeometry(0.0082, 0.0058);
    petalGeo.rotateX(-Math.PI / 2);
    const petalMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vCol; void main(){ vUv = uv; vCol = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        varying vec3 vCol;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float a = 1.0 - smoothstep(0.45, 0.98, length(vec2(p.x * 0.9, p.y * 1.25)));
          if (a < 0.08) discard;
          gl_FragColor = vec4(vCol, a * 0.82);
        }
      `
    });
    this.petals = new InstancedMesh(petalGeo, petalMat, petalCount);
    this.petals.renderOrder = 22;
    this.petals.frustumCulled = false;
    this.petalObj = new Object3D();
    this.petalList = Array.from({ length: petalCount }, (_, idx) => {
      const col = new Color(idx % 2 === 0 ? 0xc8543d : 0xebc0be);
      this.petals.setColorAt(idx, col);
      return { x: (rng() - 0.5) * 0.9, z: (rng() - 0.5) * 0.9, phase: rng(), speed: 0.14 + rng() * 0.12 };
    });
    if (this.petals.instanceColor) this.petals.instanceColor.needsUpdate = true;
    this.scene.add(this.petals);

    // 8. 淡薄暖宣纸烟岚
    this.clouds = new CloudSystem(this.scene, quality, 'garden');

    // 9. 3 只剪刀尾微型燕子（亭台、屋檐与竹林间轻盈穿梭，轻快而不乱飞）
    this.swallows = new BirdSystem(this.scene, 'swallow', {
      count: 3,
      seed: 530,
      scale: 0.64,
      altitude: 0.15,
      shadowTint: 0x2c3028,
      shadowOpacity: 0.12,
      pathFn: (b, t) => {
        const a = t * 0.34 + b.index * 2.09;
        // 优雅的 8 字形穿梭于亭台、月洞门与溪水上方
        const x = Math.sin(a) * 0.25 + Math.cos(a * 0.5 + b.index) * 0.05;
        const z = Math.sin(a * 2.0) * 0.17 + Math.cos(a * 0.65) * 0.08;
        const alt = b.baseAlt + Math.sin(a * 1.5 + b.phase) * 0.018;
        return { x, y: alt, z };
      }
    });
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x, ground.z);
    stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 0.8);
  }

  onDrag(ground) {
    const dx = ground.x - this.lastDrag.x;
    this.lastDrag.set(ground.x, ground.z);
    const wy = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    this.bamboos.gust(ground.x + 0.5, wy, dx, this.elapsed);
    this.accents.gust(ground.x + 0.5, wy, dx, this.elapsed);
    if (Math.abs(ground.x + 0.5 - streamX(wy)) < streamHalfW(wy)) {
      stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 0.7);
    }
  }

  onTap(ground, raycaster) {
    if (this.swallows.onTap(ground, raycaster)) return;
    // 点击池水或荷花：产生墨色水纹并让锦鲤自然游散
    stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 1);
    for (const k of this.kois) {
      if (k.mesh.position.distanceTo(ground) < 0.20) {
        k.dart = 1.0;
        k.speed *= -1;
      }
    }
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
  }

  onHover(ground, raycaster) {
    if (this.swallows.onHover(ground, raycaster)) return true;
    const wy = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    return Math.abs(ground.x + 0.5 - streamX(wy)) < streamHalfW(wy) + 0.02;
  }

  update(dt) {
    super.update(dt);
    this.scroll = (this.scroll + dt * SPEED) % PERIOD;
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uScroll.value = this.scroll;

    for (const lm of this.landmarks) {
      const z = groundZ(lm.y, this.scroll);
      lm.mesh.visible = Math.abs(z) < 0.68;
      lm.mesh.position.set(lm.x - 0.5, 0.0005, z);
    }

    for (const lt of this.lotuses) {
      const z = groundZ(lt.y, this.scroll);
      lt.group.visible = Math.abs(z) < 0.62;
      const sway = Math.sin(this.elapsed * 1.4 + lt.phase) * 0.0025;
      lt.group.position.set(lt.x - 0.5 + sway, 0.0018, z);
    }

    // 锦鲤游动
    for (const k of this.kois) {
      k.dart = Math.max(0, k.dart - dt * 0.7);
      const spd = k.speed * (1 + k.dart * 2.4);
      k.angle += dt * spd;
      const centerZ = groundZ(k.pondY, this.scroll);
      const centerX = streamX(k.pondY) - 0.5;
      k.mesh.visible = Math.abs(centerZ) < 0.62;
      const kx = centerX + Math.cos(k.angle) * k.radius;
      const kz = centerZ + Math.sin(k.angle) * k.radius * 1.25;
      k.mesh.position.set(kx, 0.0014, kz);
      k.mesh.rotation.y = -k.angle + (spd > 0 ? 0 : Math.PI);
    }

    // 曲水流觞酒杯随溪缓慢漂动
    for (const c of this.cups) {
      c.y = wrap(c.y + dt * 0.020, PERIOD);
      const z = groundZ(c.y, this.scroll);
      const x = streamX(c.y) - 0.5 + c.lane + Math.sin(this.elapsed * 1.1 + c.y * 5) * 0.006;
      c.group.visible = Math.abs(z) < 0.58;
      c.group.position.set(x, 0.0018, z);
      c.group.rotation.y = this.elapsed * 0.6 + c.y * 3;
    }

    this.bamboos.update(this.elapsed, this.scroll);
    this.pines.update(this.elapsed, this.scroll);
    this.accents.update(this.elapsed, this.scroll);

    // 飘落红枫与花瓣
    const po = this.petalObj;
    for (let i = 0; i < this.petalList.length; i++) {
      const p = this.petalList[i];
      const t = (p.phase + this.elapsed * p.speed) % 1;
      po.position.set(
        p.x + Math.sin(t * 6.28 + i) * 0.04,
        0.14 * (1 - t) + 0.003,
        p.z + t * 0.14
      );
      po.rotation.set(t * 2.5, t * 4.2 + i, t * 1.8);
      po.updateMatrix();
      this.petals.setMatrixAt(i, po.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;

    this.clouds.update(this.elapsed);
    this.swallows.update(this.elapsed, dt);
  }
}
