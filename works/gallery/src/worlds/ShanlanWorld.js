import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group,
  Mesh, PlaneGeometry, ShaderMaterial, Vector2
} from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow, softShadow } from '../systems/FoliageSystem.js';
import { createInkMaterial, inkWashGLSL } from '../systems/InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { boatAt, skiff, spots, stampSpot } from './painting.js';

const SPEED = SCROLL_SPEED * 0.85;

// 蜿蜒收窄的翡翠江道（压缩秃黄河谷，让两岸青绿峰峦连绵咬合）
function riverX(y) {
  const a = (y / PERIOD) * Math.PI * 2;
  return 0.50 + 0.13 * Math.sin(a) + 0.048 * Math.cos(a * 2 + 0.85);
}

function riverHalfW(y) {
  const a = (y / PERIOD) * Math.PI * 2;
  return 0.056 + 0.012 * Math.sin(a * 2 - 0.5);
}

// 连绵交错的山脉主副峰群（18 座大小错落、沿两岸紧密咬合，前山压后山）
const PEAK_DATA = [
  // 左岸连绵主峰与余脉
  [0.14, 0.14, 0.25, 0.24, 0.205, 0.42],
  [0.32, 0.34, 0.19, 0.22, 0.150, -0.35],
  [0.11, 0.56, 0.26, 0.26, 0.225, 0.25],
  [0.29, 0.78, 0.21, 0.23, 0.165, -0.28],
  [0.15, 1.02, 0.25, 0.27, 0.215, 0.32],
  [0.35, 1.24, 0.18, 0.20, 0.140, -0.40],
  [0.13, 1.48, 0.26, 0.26, 0.220, 0.20],
  [0.30, 1.72, 0.20, 0.22, 0.160, -0.30],
  [0.16, 1.98, 0.25, 0.26, 0.210, 0.36],
  [0.28, 2.22, 0.20, 0.22, 0.155, -0.25],
  // 右岸连绵主峰与余脉
  [0.86, 0.24, 0.26, 0.25, 0.220, -0.38],
  [0.68, 0.46, 0.20, 0.22, 0.155, 0.30],
  [0.88, 0.70, 0.25, 0.27, 0.210, -0.25],
  [0.71, 0.96, 0.21, 0.23, 0.168, 0.36],
  [0.85, 1.22, 0.26, 0.26, 0.225, -0.32],
  [0.67, 1.46, 0.19, 0.21, 0.148, 0.28],
  [0.87, 1.74, 0.26, 0.27, 0.218, -0.40],
  [0.72, 2.06, 0.22, 0.24, 0.172, 0.24]
];

function samplePeakHeight(x, y) {
  const rx = riverX(y);
  const rw = riverHalfW(y);
  const bankDist = Math.abs(x - rx) - rw;
  if (bankDist <= 0.004) return 0;
  const bankMask = Math.min(1, Math.max(0, (bankDist - 0.004) / 0.068));
  let h = 0;
  for (const [px, py, radX, radY, ph, ang] of PEAK_DATA) {
    const dy = wrap(y - py + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
    const dx = x - px;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const lx = (dx * ca - dy * sa) / radX;
    const ly = (dx * sa + dy * ca) / radY;
    const d = Math.hypot(lx * 1.15, ly * 0.92);
    if (d < 1.55) {
      // 锐利非对称山脊剖面（陡崖面 + 缓坡面）
      const asym = lx > 0 ? 1.22 : 0.82;
      const ridge = Math.pow(Math.max(0, 1 - Math.hypot(lx * asym, ly * 0.88) * 0.72), 1.65);
      h = Math.max(h, ph * ridge);
    }
  }
  return h * bankMask;
}

const PEAK_GLSL = PEAK_DATA.map(([px, py, rx, ry, ph, ang]) => {
  const ca = Math.cos(ang).toFixed(4), sa = Math.sin(ang).toFixed(4);
  return `h = max(h, peakShape(x, y, ${px.toFixed(3)}, ${py.toFixed(3)}, ${rx.toFixed(3)}, ${ry.toFixed(3)}, ${ph.toFixed(3)}, ${ca}, ${sa}));`;
}).join('\n  ');

const TERRAIN_GLSL = /* glsl */`
float wrapP(float v) {
  return mod(mod(v, ${PERIOD.toFixed(2)}) + ${PERIOD.toFixed(2)}, ${PERIOD.toFixed(2)});
}

float riverCenter(float y) {
  float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
  return 0.50 + 0.13 * sin(a) + 0.048 * cos(a * 2.0 + 0.85);
}

float riverWidth(float y) {
  float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
  return 0.056 + 0.012 * sin(a * 2.0 - 0.5);
}

float peakShape(float x, float y, float px, float py, float rx, float ry, float ph, float ca, float sa) {
  float dy = wrapP(y - py + ${(PERIOD * 0.5).toFixed(2)}) - ${(PERIOD * 0.5).toFixed(2)};
  float dx = x - px;
  float lx = (dx * ca - dy * sa) / rx;
  float ly = (dx * sa + dy * ca) / ry;
  // 非对称锐利峰脊（向阳缓坡、背阴陡崖，彻底告别圆形圆包）
  float asym = lx > 0.0 ? 1.25 : 0.80;
  float d = length(vec2(lx * asym, ly * 0.86));
  if (d > 1.48) return 0.0;
  float spine = pow(clamp(1.0 - d * 0.70, 0.0, 1.0), 1.55);
  // 沿脊线锐化脊骨与支脉
  float keel = exp(-abs(lx + sin(ly * 2.6) * 0.18) * 3.2) * exp(-ly * ly * 1.15) * 0.30;
  return ph * clamp(spine + keel * spine, 0.0, 1.15);
}

float mountainHeight(float x, float y) {
  float rc = riverCenter(y);
  float rw = riverWidth(y);
  float bankDist = abs(x - rc) - rw;
  float bankMask = smoothstep(0.003, 0.068, bankDist);
  if (bankMask <= 0.001) return 0.0;
  float h = 0.0;
  ${PEAK_GLSL}
  // 周期无缝脊线噪声叠加，雕琢斧劈棱角与层峦起伏
  float ang = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
  vec2 cy = vec2(cos(ang), sin(ang));
  float r1 = 1.0 - abs(simplex2(vec2(x * 7.2, cy.x * 2.2 + cy.y * 2.2)));
  float r2 = 1.0 - abs(simplex2(vec2(x * 14.5 + 4.1, cy.x * 4.4 - cy.y * 4.4)));
  float baseRange = 0.024 + r1 * 0.026 + r2 * 0.012;
  h = max(h, baseRange * smoothstep(0.04, 0.24, bankDist));
  h += (r1 * 0.022 + r2 * 0.012) * smoothstep(0.02, 0.16, h);
  return h * bankMask;
}
`;

// 宋式重檐六角翘角古亭（清晰青黛飞檐 + 朱红亭柱 + 可点击暖灯）
function buildPavilion() {
  const group = new Group();
  const baseMat = createInkMaterial(0xd8ccb3, { inkHex: 0x1b2325, inkStrength: 0.64 });
  const pillarMat = createInkMaterial(0xa83b2e, { inkHex: 0x2e120d, inkStrength: 0.52 });
  const roofMat = createInkMaterial(0x23333a, {
    inkHex: 0x10191e, highlightHex: 0xdfcfa8, inkStrength: 0.78, roofTiles: 1
  });
  const eaveGold = createInkMaterial(0xe0c072, { inkHex: 0x453418, inkStrength: 0.36 });
  const lanternMat = new ShaderMaterial({
    transparent: true,
    uniforms: { uGlow: { value: 0.35 } },
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uGlow;
      void main() {
        vec3 col = mix(vec3(0.96, 0.74, 0.34), vec3(1.0, 0.94, 0.72), uGlow);
        gl_FragColor = vec4(col, 0.78 + uGlow * 0.22);
      }
    `
  });

  const base = new Mesh(new CylinderGeometry(0.018, 0.022, 0.007, 6), baseMat);
  base.position.y = 0.0035;
  group.add(base);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new Mesh(new CylinderGeometry(0.0014, 0.0015, 0.015, 6), pillarMat);
    col.position.set(Math.cos(a) * 0.0125, 0.014, Math.sin(a) * 0.0125);
    group.add(col);
  }

  // 下层飞檐 + 六处翘角脊
  const lowerRoof = new Mesh(new ConeGeometry(0.027, 0.011, 6), roofMat);
  lowerRoof.position.y = 0.024;
  group.add(lowerRoof);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const tip = new Mesh(new BoxGeometry(0.010, 0.0020, 0.0024), eaveGold);
    tip.position.set(Math.cos(a) * 0.023, 0.0215, Math.sin(a) * 0.023);
    tip.rotation.y = -a;
    tip.rotation.z = 0.34;
    group.add(tip);
  }

  const upperRoof = new Mesh(new ConeGeometry(0.017, 0.013, 6), roofMat);
  upperRoof.position.y = 0.034;
  group.add(upperRoof);

  const finial = new Mesh(new CylinderGeometry(0.0005, 0.0020, 0.006, 6), eaveGold);
  finial.position.y = 0.043;
  group.add(finial);

  const lantern = new Mesh(new CylinderGeometry(0.0036, 0.0036, 0.006, 8), lanternMat);
  lantern.position.y = 0.0145;
  group.add(lantern);

  const shadow = ovalShadow(0.062, 0.058, 0.34, [0.10, 0.15, 0.16]);
  shadow.position.set(0.007, 0.001, 0.008);
  group.add(shadow);

  return { group, lanternMat, glow: 0 };
}

// 跨江古石拱桥（带清晰石栏墨线与桥拱水影）
function buildArchBridge() {
  const group = new Group();
  const stoneMat = createInkMaterial(0xd5c7ab, { inkHex: 0x1c2424, inkStrength: 0.72 });
  const railMat = createInkMaterial(0x3a3d38, { inkHex: 0x141a1a, inkStrength: 0.85 });
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const archY = 0.004 + (1 - t * t) * 0.011;
    const seg = new Mesh(new BoxGeometry(0.014, 0.0032, 0.014), stoneMat);
    seg.position.set(t * 0.040, archY, 0);
    seg.rotation.z = -t * 0.28;
    group.add(seg);
    for (const side of [-0.0065, 0.0065]) {
      const rail = new Mesh(new BoxGeometry(0.014, 0.0035, 0.0016), railMat);
      rail.position.set(t * 0.040, archY + 0.0034, side);
      rail.rotation.z = -t * 0.28;
      group.add(rail);
    }
  }
  const shadow = softShadow(0.095, 0.022, 0.36, [0.08, 0.16, 0.19]);
  shadow.position.set(0.005, 0.001, 0.009);
  group.add(shadow);
  return group;
}

// 陡崖素白细长飞瀑 + 底部微白水雾潭（高对比度，紧贴深石青崖壁倾泻）
function buildWaterfall(length = 0.115) {
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBurst: { value: 0 }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uTime, uBurst;
      ${glslNoise}
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float wiggle = sin(vUv.y * 10.0) * 0.10;
        float core = 1.0 - smoothstep(0.08, 0.48, abs(x + wiggle));
        float streak = valueNoise(vec2(vUv.x * 22.0, vUv.y * 14.0 + uTime * 3.0));
        float silk = smoothstep(0.18, 0.78, streak * 0.55 + core * 0.75);
        float ends = smoothstep(0.0, 0.10, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));

        // 潭底素白水雾晕
        float poolDist = length(vec2(x * 0.85, (vUv.y - 0.10) * 3.8));
        float mist = (1.0 - smoothstep(0.18, 0.92 + uBurst * 0.25, poolDist)) * (0.72 + uBurst * 0.28);

        float alpha = clamp(core * silk * ends * 0.95 + mist * 0.72, 0.0, 0.96);
        if (alpha < 0.04) discard;
        vec3 col = mix(vec3(0.90, 0.94, 0.92), vec3(0.99, 0.98, 0.94), silk);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const mesh = new Mesh(new PlaneGeometry(0.032, length), mat);
  mesh.rotation.x = -Math.PI * 0.42;
  mesh.renderOrder = 9;
  return { mesh, mat };
}

export class ShanlanWorld extends BaseWorld {
  constructor(quality) {
    super('shanlan', 1.0, 0xf3f0e6);
    this.light(0xfff1d2, 0xeee8d5, 0x6f8479);
    this.scroll = 0;
    this.ripples = spots(4);
    this.lastDrag = new Vector2(-10, -10);

    // 1. 扩大至 1.88×1.88 彻底消除斜视角顶部边缘穿帮 + 片元级解析法线彻底消灭拉链锯齿
    const segs = quality.tier === 'high' ? 164 : quality.tier === 'medium' ? 128 : 96;
    const terrainGeo = new PlaneGeometry(1.88, 1.88, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    this.terrainMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uRipples: { value: this.ripples }
      },
      vertexShader: /* glsl */`
        uniform float uScroll;
        varying vec2 vWorld;
        varying vec3 vPosW;
        ${glslNoise}
        ${TERRAIN_GLSL}

        void main() {
          vec3 p = position;
          float wx = p.x + 0.5;
          float wy = wrapP(p.z + 0.5 - uScroll);
          p.y = mountainHeight(wx, wy);
          vWorld = vec2(wx, wy);
          vPosW = p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime, uScroll;
        uniform vec4 uRipples[4];
        varying vec2 vWorld;
        varying vec3 vPosW;
        ${glslNoise}
        ${inkWashGLSL}
        ${TERRAIN_GLSL}

        void main() {
          float x = vWorld.x;
          float y = vWorld.y;
          // 逐像素精准计算高度与法线，100% 彻底消除网格三角锯齿
          float vH = mountainHeight(x, y);
          float eps = 0.0042;
          float hx = mountainHeight(x + eps, y);
          float hz = mountainHeight(x, wrapP(y + eps));
          vec3 n = normalize(vec3(vH - hx, eps * 0.90, vH - hz));

          // 王希孟《千里江山图》古绢与矿物颜料精确色表
          vec3 silkGold  = pigmentToLinear(vec3(0.875, 0.812, 0.659)); // #DFCFA8 古绢浅金
          vec3 ochre     = pigmentToLinear(vec3(0.725, 0.541, 0.337)); // #B98A56 暖赭石
          vec3 paleGreen = pigmentToLinear(vec3(0.557, 0.678, 0.529)); // #8EAD87 淡石绿
          vec3 malachite = pigmentToLinear(vec3(0.294, 0.549, 0.447)); // #4B8C72 石绿
          vec3 azurite   = pigmentToLinear(vec3(0.118, 0.310, 0.431)); // #1E4F6E 重石青
          vec3 deepInk   = pigmentToLinear(vec3(0.078, 0.169, 0.227)); // #142B3A 深青墨
          vec3 ridgeInk  = pigmentToLinear(vec3(0.118, 0.141, 0.133)); // #1E2422 焦墨勾线
          vec3 goldBrush = pigmentToLinear(vec3(0.920, 0.800, 0.470)); // 局部泥金微光
          vec3 waveSilk  = pigmentToLinear(vec3(0.776, 0.875, 0.855)); // #C6DFDA 国画细水波

          float rc = riverCenter(y);
          float rw = riverWidth(y);
          float distR = abs(x - rc);
          float inRiver = 1.0 - smoothstep(rw - 0.007, rw + 0.005, distR);

          float ang = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          vec2 periodicP = vec2(x * 3.6, sin(ang) * 1.4 + cos(ang) * 1.4);
          float mottle = fbm2(periodicP * 2.1, 3);
          float grain = mineralGrain(vec2(x, y * 0.6));
          float paper = xuanPaper(vPosW.xz * 1.65);

          vec3 col;

          if (inRiver > 0.55) {
            // 宋画翡翠江水：细密水平微颤国画水波短丝 + 宣纸肌理
            float centerT = clamp(1.0 - distR / rw, 0.0, 1.0);
            vec3 jadeDeep = pigmentToLinear(vec3(0.235, 0.455, 0.470));
            vec3 jadeShallow = pigmentToLinear(vec3(0.665, 0.715, 0.625));
            col = mix(jadeShallow, jadeDeep, smoothstep(0.0, 0.88, centerT));
            col = mix(col, silkGold, 0.16 * (1.0 - centerT));

            // 细密水平微颤短笔水纹（无平行车道感）
            float tremor = simplex2(vec2(x * 26.0, y * 14.0)) * 0.45;
            float s1 = sin((y - uTime * 0.032) * 210.0 + tremor * 6.0);
            float segMask = smoothstep(0.05, 0.65, simplex2(vec2(x * 42.0 + 1.7, y * 28.0)));
            float fineWave = smoothstep(0.74, 0.96, s1) * segMask * smoothstep(0.06, 0.55, centerT);
            col = mix(col, waveSilk, fineWave * 0.28);

            // 点击水面涟漪
            for (int i = 0; i < 4; i++) {
              vec4 rp = uRipples[i];
              float age = uTime - rp.z;
              if (age < 0.0 || age > 2.6) continue;
              float d = length(vPosW.xz - rp.xy);
              float ring = exp(-pow((d - age * 0.085) / 0.008, 2.0)) * (1.0 - smoothstep(0.4, 2.6, age));
              col = mix(col, waveSilk * 1.08, ring * 0.58);
            }
            col += paper * 0.95 + grain * 0.032;
          } else {
            // 强方向性侧光二分面
            vec3 sunDir = normalize(vec3(-0.62, 0.68, -0.40));
            float ndl = dot(n, sunDir);
            float slope = clamp(1.0 - n.y, 0.0, 1.0);

            // 1. 山脚暖赭石与古绢过渡
            col = mix(silkGold, ochre, smoothstep(0.003, 0.042, vH + mottle * 0.016));
            // 2. 向阳山腰淡石绿 -> 石绿
            col = mix(col, paleGreen, smoothstep(0.026, 0.072, vH + mottle * 0.016));
            col = mix(col, malachite, smoothstep(0.054, 0.122, vH + mottle * 0.015));
            // 3. 峰顶与背光陡壁重石青 -> 深青墨
            float shadowFace = smoothstep(0.54, 0.14, ndl);
            float azuriteBand = clamp(smoothstep(0.085, 0.165, vH) * 0.80 + shadowFace * smoothstep(0.030, 0.11, vH) * 0.74, 0.0, 1.0);
            col = mix(col, azurite, azuriteBand);
            col = mix(col, deepInk, shadowFace * smoothstep(0.045, 0.16, vH) * 0.68);

            // 4. 披麻皴墨丝（覆盖山腰与赭石坡地，彻底去除喷枪光滑感）
            vec2 slopeDir = normalize(n.xz + vec2(0.0001, 0.0001));
            float cun = pimaCun(vec2(x * 1.2, y * 0.9), slopeDir, 44.0);
            float softWash = fbm2(vec2(x * 14.0, y * 14.0) + mottle * 2.0, 3);
            col = mix(col, deepInk * 0.80, cun * (0.20 + 0.30 * smoothstep(0.06, 0.38, slope)) * smoothstep(0.006, 0.05, vH));
            col *= 0.94 + 0.10 * softWash;

            // 5. 逐像素锐利焦墨山脊勾线（无拉链锯齿）
            float crestLine = exp(-pow((ndl - 0.44) / 0.075, 2.0)) * smoothstep(0.14, 0.44, slope) * smoothstep(0.038, 0.125, vH);
            float footLine = exp(-pow((vH - 0.020) / 0.0045, 2.0)) * smoothstep(0.08, 0.28, slope) * 0.46;
            col = mix(col, ridgeInk, clamp(crestLine * 0.64 + footLine, 0.0, 0.74));

            // 6. 向光山脊细腻泥金点染
            float goldEdge = smoothstep(0.74, 0.92, ndl) * smoothstep(0.072, 0.160, vH) * smoothstep(-0.12, 0.45, mottle);
            col = mix(col, goldBrush, goldEdge * 0.44);

            // 7. 强化矿物颜料沉积颗粒 + 宣纸底纹
            col += grain * 0.095 * (0.35 + 0.65 * smoothstep(0.01, 0.08, vH)) + paper * 1.15;

            // 岸边浅赭石沙岸过渡
            float shoreRim = smoothstep(rw + 0.022, rw + 0.003, distR);
            col = mix(col, mix(ochre, silkGold, 0.42), shoreRim * 0.45);
          }

          // 江岸细淡墨钩边
          float shoreInk = exp(-pow((distR - rw) / 0.0035, 2.0));
          col = mix(col, ridgeInk, shoreInk * 0.34);

          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `
    });
    const terrain = new Mesh(terrainGeo, this.terrainMat);
    terrain.renderOrder = 1;
    this.scene.add(terrain);

    // 2. 聚簇成林的山间写意古松（放大 1.35-1.65x，配焦墨枝干）
    const rng = mulberry32(317);
    const pinePalette = [0x244642, 0x2f584f, 0x1f3d40, 0x3b6453, 0x2c4f49];
    const pineGroves = [
      [0.24, 0.22, 13], [0.74, 0.34, 13], [0.32, 0.56, 12],
      [0.68, 0.78, 13], [0.23, 1.02, 14], [0.76, 1.18, 12],
      [0.33, 1.38, 12], [0.69, 1.58, 13], [0.24, 1.78, 13],
      [0.77, 1.98, 13], [0.29, 2.18, 12], [0.72, 2.30, 12]
    ];
    const trees = [];
    for (const [gx, gy, count] of pineGroves) {
      for (let i = 0; i < count; i++) {
        const x = Math.max(0.06, Math.min(0.94, gx + (rng() - 0.5) * 0.13));
        const y = wrap(gy + (rng() - 0.5) * 0.15, PERIOD);
        if (Math.abs(x - riverX(y)) < riverHalfW(y) + 0.022) continue;
        const h = samplePeakHeight(x, y);
        if (h > 0.165) continue;
        trees.push({
          x, y,
          yBase: h + 0.001,
          size: 1.08 + rng() * 0.68,
          spin: rng() * Math.PI * 2,
          color: new Color(pinePalette[Math.floor(rng() * pinePalette.length)])
        });
      }
    }
    this.pines = new FoliageSystem(this.scene, trees, {
      style: 'pine',
      seed: 317,
      trunkHex: [0.16, 0.13, 0.10],
      inkHex: [0.10, 0.17, 0.18],
      shadowOpacity: 0.28
    });

    // 3. 山腰翘角古亭（3 座）
    const pavilionSpecs = [
      { x: 0.33, y: 0.42 },
      { x: 0.67, y: 1.16 },
      { x: 0.31, y: 1.84 }
    ];
    this.pavilions = pavilionSpecs.map((spec) => {
      const pav = buildPavilion();
      pav.x = spec.x;
      pav.y = spec.y;
      pav.h = samplePeakHeight(spec.x, spec.y);
      this.scene.add(pav.group);
      return pav;
    });

    // 4. 跨江石拱桥（2 座）
    this.bridges = [0.66, 1.76].map((by) => {
      const mesh = buildArchBridge();
      this.scene.add(mesh);
      return { mesh, y: by };
    });

    // 5. 陡峭青绿崖壁素白飞瀑（3 条，紧贴临江峭壁）
    const wfSpecs = [
      { x: 0.25, y: 0.30, len: 0.115, dir: 1 },
      { x: 0.74, y: 1.04, len: 0.120, dir: -1 },
      { x: 0.26, y: 1.66, len: 0.110, dir: 1 }
    ];
    this.waterfalls = wfSpecs.map((s) => {
      const wf = buildWaterfall(s.len);
      wf.x = s.x;
      wf.y = s.y;
      wf.dir = s.dir;
      wf.baseH = samplePeakHeight(s.x, s.y);
      wf.burst = 0;
      this.scene.add(wf.mesh);
      return wf;
    });

    // 6. 江面孤舟（缩小至 0.58x，比例精致协调，位于画面中段防底边裁切）
    this.boat = skiff(this.scene, true);
    this.boat.root.scale.setScalar(0.58);
    this.boat.y = 0.54;
    this.boat.dir = 1;

    // 7. 山谷温润淡墨烟岚
    this.clouds = new CloudSystem(this.scene, quality, 'shanlan');

    // 8. 6 只丹顶鹤（《瑞鹤图》微观尺度 0.54x，与古亭石桥比例协调，优雅流线弧翼）
    this.cranes = new BirdSystem(this.scene, 'crane', {
      count: 6,
      seed: 812,
      scale: 0.54,
      altitude: 0.26,
      shadowTint: 0x16282c,
      shadowOpacity: 0.10,
      pathFn: (b, t) => {
        const leadPhase = t * 0.14;
        const leadX = Math.sin(leadPhase) * 0.18 + Math.cos(leadPhase * 0.55) * 0.05;
        const leadZ = Math.cos(leadPhase * 0.80) * 0.20;
        const rank = b.index - 2.5;
        const formX = rank * 0.044 + Math.sin(t * 0.44 + b.phase) * 0.015;
        const formZ = Math.abs(rank) * 0.036 + rank * 0.018 + Math.cos(t * 0.38 + b.phase) * 0.014;
        const alt = b.baseAlt + Math.sin(t * 0.52 + b.phase) * 0.016;
        return { x: leadX + formX, y: alt, z: leadZ + formZ };
      }
    });
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x, ground.z);
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
  }

  onDrag(ground) {
    const dx = ground.x - this.lastDrag.x;
    this.lastDrag.set(ground.x, ground.z);
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
    const wy = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    this.pines.gust(ground.x + 0.5, wy, dx, this.elapsed);
  }

  onTap(ground, raycaster) {
    if (this.cranes.onTap(ground, raycaster)) return;
    for (const pav of this.pavilions) {
      if (raycaster.ray.distanceSqToPoint(pav.group.position) < 0.045 ** 2) {
        pav.glow = 1.0;
        return;
      }
    }
    for (const wf of this.waterfalls) {
      if (raycaster.ray.distanceSqToPoint(wf.mesh.position) < 0.050 ** 2) {
        wf.burst = 1.0;
        return;
      }
    }
    if (boatAt([this.boat], raycaster)) {
      this.boat.dir *= -1;
      this.boat.tapped = this.elapsed;
      return;
    }
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
    stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 1);
  }

  onHover(ground, raycaster) {
    if (this.cranes.onHover(ground, raycaster)) return true;
    if (boatAt([this.boat], raycaster)) return true;
    for (const pav of this.pavilions) {
      if (raycaster.ray.distanceSqToPoint(pav.group.position) < 0.045 ** 2) return true;
    }
    return this.clouds.sampleDensity(new Vector2(ground.x + 0.5, ground.z + 0.5)) > 0.08;
  }

  update(dt) {
    super.update(dt);
    this.scroll = (this.scroll + dt * SPEED) % PERIOD;
    this.terrainMat.uniforms.uTime.value = this.elapsed;
    this.terrainMat.uniforms.uScroll.value = this.scroll;

    this.pines.update(this.elapsed, this.scroll);

    for (const pav of this.pavilions) {
      const z = groundZ(pav.y, this.scroll);
      pav.group.visible = Math.abs(z) < 0.62;
      pav.group.position.set(pav.x - 0.5, pav.h, z);
      pav.glow = Math.max(0, pav.glow - dt * 0.45);
      pav.lanternMat.uniforms.uGlow.value = 0.28 + 0.72 * pav.glow;
    }

    for (const b of this.bridges) {
      const z = groundZ(b.y, this.scroll);
      b.mesh.visible = Math.abs(z) < 0.62;
      b.mesh.position.set(riverX(b.y) - 0.5, 0.001, z);
      const dx = riverX(b.y + 0.03) - riverX(b.y - 0.03);
      b.mesh.rotation.y = Math.atan2(dx, 0.06) * 0.45;
    }

    for (const wf of this.waterfalls) {
      const z = groundZ(wf.y, this.scroll);
      wf.mesh.visible = Math.abs(z) < 0.62;
      const rx = riverX(wf.y) + (wf.dir > 0 ? -riverHalfW(wf.y) - 0.012 : riverHalfW(wf.y) + 0.012);
      const midX = (wf.x + rx) * 0.5;
      const surfaceH = Math.max(wf.baseH, samplePeakHeight(midX, wf.y));
      wf.mesh.position.set(midX - 0.5, surfaceH + 0.028, z);
      wf.mesh.rotation.z = wf.dir * -0.42;
      wf.burst = Math.max(0, wf.burst - dt * 0.55);
      wf.mat.uniforms.uTime.value = this.elapsed;
      wf.mat.uniforms.uBurst.value = wf.burst;
    }

    this.boat.y = wrap(this.boat.y + dt * 0.020 * this.boat.dir, PERIOD);
    const bz = groundZ(this.boat.y, this.scroll);
    const bx = riverX(this.boat.y) - 0.5 + Math.sin(this.elapsed * 0.6) * 0.010;
    this.boat.root.visible = Math.abs(bz) < 0.54;
    this.boat.root.position.set(bx, 0.0025, bz);
    const bdx = riverX(this.boat.y + 0.02 * this.boat.dir) - riverX(this.boat.y);
    this.boat.root.rotation.y = Math.atan2(bdx, 0.02 * this.boat.dir);
    this.boat.deck.rotation.z = Math.sin(this.elapsed * 2.1) * 0.04;

    this.clouds.update(this.elapsed);
    this.cranes.update(this.elapsed, dt);
  }
}
