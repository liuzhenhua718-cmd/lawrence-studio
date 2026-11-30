import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  ShaderMaterial, Vector2, Vector3
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';

/**
 * 构建多段弯曲羽翼 + 躯干 + 颈头 + 尾羽/腿部的程序化飞鸟几何体
 * 顶点属性：
 *   position: 局部 3D 坐标（机头/鸟首朝 -Z，翼展沿 ±X，上为 +Y）
 *   color: 部位基色（如丹顶朱红、黑色飞羽、雪白羽翼、墨黑燕背）
 *   aSpan: 翼展权重（0=躯干，0..1=翼根到翼尖，用于顶点着色器行波延迟扇翅）
 *   aSide: -1 左翼 / +1 右翼 / 0 躯干
 *   aFeather: 羽毛纹理与笔触编码
 */
function pushTri(pos, col, span, side, feat, a, b, c, rgb, sa, sb, sc, sd, fa, fb, fc) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  col.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2]);
  span.push(sa, sb, sc);
  side.push(sd, sd, sd);
  feat.push(fa, fb, fc);
}

function pushQuad(pos, col, span, side, feat, a, b, c, d, rgb, sa, sb, sc, sd, sideVal, fa = 0.5, fb = 0.5, fc = 0.5, fd = 0.5) {
  pushTri(pos, col, span, side, feat, a, b, c, rgb, sa, sb, sc, sideVal, fa, fb, fc);
  pushTri(pos, col, span, side, feat, a, c, d, rgb, sa, sc, sd, sideVal, fa, fc, fd);
}

function hexRGB(hex) {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

function buildWing(pos, col, span, side, feat, s, cfg) {
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = cfg.wingRootX + t0 * cfg.wingSpan;
    const x1 = cfg.wingRootX + t1 * cfg.wingSpan;
    const lead0 = cfg.leadFn(t0);
    const lead1 = cfg.leadFn(t1);
    const trail0 = cfg.trailFn(t0);
    const trail1 = cfg.trailFn(t1);
    const y0 = cfg.archFn(t0);
    const y1 = cfg.archFn(t1);

    const mid0 = lead0 + (trail0 - lead0) * cfg.splitRatio;
    const mid1 = lead1 + (trail1 - lead1) * cfg.splitRatio;

    const cFront = cfg.frontColor(t0);
    const cBack = cfg.backColor(t0);

    // 翼尖最后 1 段收为自然圆润尖端，彻底消除矩形积木板边缘
    if (i === segs - 1) {
      const tipX = s * (x1 + cfg.tipExtend);
      const tipZ = (lead1 + trail1) * 0.5 + cfg.tipSweep;
      pushTri(pos, col, span, side, feat,
        [s * x0, y0, lead0], [tipX, y1, tipZ], [s * x0, y0 - 0.0005, mid0],
        cFront, t0, 1.0, t0, s, t0, 1.0, t0 + 0.2
      );
      pushTri(pos, col, span, side, feat,
        [s * x0, y0 - 0.0005, mid0], [tipX, y1, tipZ], [s * x0, y0 - 0.0009, trail0],
        cBack, t0, 1.0, t0, s, t0 + 0.2, 1.0, 0.95
      );
      continue;
    }

    pushQuad(
      pos, col, span, side, feat,
      [s * x0, y0, lead0], [s * x1, y1, lead1],
      [s * x1, y1 - 0.0004, mid1], [s * x0, y0 - 0.0004, mid0],
      cFront, t0, t1, t1, t0, s,
      t0, t1, t1 + 0.14, t0 + 0.14
    );
    const notch = i >= segs - 4 ? cfg.tipNotch * Math.sin((i - segs + 4) * 1.9) : 0;
    pushQuad(
      pos, col, span, side, feat,
      [s * x0, y0 - 0.0004, mid0], [s * x1, y1 - 0.0004, mid1],
      [s * x1, y1 - 0.0009, trail1 + notch], [s * x0, y0 - 0.0009, trail0],
      cBack, t0, t1, t1, t0, s,
      t0 + 0.24, t1 + 0.24, 0.96, 0.90
    );
  }
}

function buildBodyStrip(pos, col, span, side, feat, spine, colorFn) {
  for (let i = 0; i < spine.length - 1; i++) {
    const [z0, w0, y0] = spine[i];
    const [z1, w1, y1] = spine[i + 1];
    const rgb = colorFn(i / (spine.length - 1));
    pushQuad(
      pos, col, span, side, feat,
      [-w0, y0, z0], [w0, y0, z0],
      [w1, y1, z1], [-w1, y1, z1],
      rgb, 0, 0, 0, 0, 0,
      0.1, 0.1, 0.1, 0.1
    );
  }
}

function createBirdGeometry(species) {
  const pos = [];
  const col = [];
  const span = [];
  const side = [];
  const feat = [];

  if (species === 'crane') {
    // 丹顶鹤（参考《瑞鹤图》）：洁白修长身躯、黑白相间长颈、朱红丹顶、宽阔白翼+黑色初级/次级飞羽、后伸细长黑腿
    const white = hexRGB(0xf4f0e4);
    const warmWhite = hexRGB(0xe9e3d2);
    const inkBlack = hexRGB(0x1e2224);
    const vermilion = hexRGB(0xb8382e);
    const beak = hexRGB(0x6b614b);

    // 躯干 + 长直前伸颈 + 丹顶 + 细长喙
    buildBodyStrip(pos, col, span, side, feat, [
      [0.017, 0.0022, 0.0006],
      [0.010, 0.0046, 0.0016],
      [0.000, 0.0054, 0.0020],
      [-0.010, 0.0038, 0.0016],
      [-0.019, 0.0019, 0.0015], // 颈基（黑）
      [-0.027, 0.0016, 0.0016], // 颈中（白）
      [-0.032, 0.0021, 0.0018], // 头
      [-0.036, 0.0014, 0.0017], // 额
      [-0.044, 0.0003, 0.0014]  // 细长喙尖
    ], (t) => {
      if (t < 0.36) return white;
      if (t < 0.54) return inkBlack; // 颈下墨黑
      if (t < 0.72) return white;
      if (t < 0.86) return inkBlack;
      return beak;
    });

    // 朱红丹顶标记（头顶高光可见）
    pushQuad(pos, col, span, side, feat,
      [-0.0019, 0.0023, -0.0305], [0.0019, 0.0023, -0.0305],
      [0.0014, 0.0023, -0.0342], [-0.0014, 0.0023, -0.0342],
      vermilion, 0, 0, 0, 0, 0, 0.0, 0.0, 0.0, 0.0
    );

    // 后伸修长双腿
    for (const ls of [-1, 1]) {
      const lx = ls * 0.0016;
      pushQuad(pos, col, span, side, feat,
        [lx - 0.00045, 0.0002, 0.014], [lx + 0.00045, 0.0002, 0.014],
        [lx + 0.00035, 0.0000, 0.033], [lx - 0.00035, 0.0000, 0.033],
        inkBlack, 0, 0, 0, 0, 0, 0.0, 0.0, 0.0, 0.0
      );
    }

    // 宽阔优雅流线弧翼（圆润羽肩 + 优雅后掠 + 参差黑色初级飞羽）
    const wingCfg = {
      wingRootX: 0.0032,
      wingSpan: 0.033,
      splitRatio: 0.62,
      tipNotch: 0.0016,
      tipExtend: 0.0035,
      tipSweep: 0.0032,
      leadFn: (t) => -0.0065 - Math.sin(t * Math.PI * 0.72) * 0.0068 + t * t * 0.011,
      trailFn: (t) => 0.0078 + Math.sin(t * Math.PI * 0.85) * 0.0052 - t * t * 0.005,
      archFn: (t) => 0.0016 + Math.sin(t * Math.PI * 0.82) * 0.0035,
      frontColor: (t) => (t > 0.78 ? inkBlack : (t > 0.56 ? warmWhite : white)),
      backColor: (t) => (t > 0.28 ? inkBlack : warmWhite)
    };
    buildWing(pos, col, span, side, feat, -1, wingCfg);
    buildWing(pos, col, span, side, feat, 1, wingCfg);

  } else if (species === 'egret') {
    // 白鹭：修长雪白躯干、自然微弯 S 形颈部、细长黑喙与后伸细腿、柔和宽弧纯白羽翼
    const white = hexRGB(0xfaf8f2);
    const softGray = hexRGB(0xdce0da);
    const darkInk = hexRGB(0x2d3431);
    const beak = hexRGB(0x524c3f);

    // 微弯颈部与躯干
    const egretSpine = [
      [0.014, 0.0020, 0.0004, 0.0000],
      [0.006, 0.0040, 0.0013, 0.0000],
      [-0.004, 0.0042, 0.0016, 0.0000],
      [-0.012, 0.0024, 0.0014, 0.0008],
      [-0.018, 0.0015, 0.0014, 0.0016], // 优雅曲颈
      [-0.023, 0.0017, 0.0015, 0.0006],
      [-0.031, 0.0003, 0.0013, 0.0002]  // 细喙
    ];
    for (let i = 0; i < egretSpine.length - 1; i++) {
      const [z0, w0, y0, ox0] = egretSpine[i];
      const [z1, w1, y1, ox1] = egretSpine[i + 1];
      const rgb = i >= egretSpine.length - 2 ? beak : white;
      pushQuad(pos, col, span, side, feat,
        [ox0 - w0, y0, z0], [ox0 + w0, y0, z0],
        [ox1 + w1, y1, z1], [ox1 - w1, y1, z1],
        rgb, 0, 0, 0, 0, 0, 0.1, 0.1, 0.1, 0.1
      );
    }
    // 后伸细腿
    for (const ls of [-1, 1]) {
      const lx = ls * 0.0012;
      pushQuad(pos, col, span, side, feat,
        [lx - 0.00035, 0.0001, 0.012], [lx + 0.00035, 0.0001, 0.012],
        [lx + 0.00028, 0.0000, 0.026], [lx - 0.00028, 0.0000, 0.026],
        darkInk, 0, 0, 0, 0, 0, 0.0, 0.0, 0.0, 0.0
      );
    }

    const wingCfg = {
      wingRootX: 0.0028,
      wingSpan: 0.028,
      splitRatio: 0.65,
      tipNotch: 0.0012,
      tipExtend: 0.0030,
      tipSweep: 0.0026,
      leadFn: (t) => -0.0055 - Math.sin(t * Math.PI * 0.75) * 0.0055 + t * t * 0.0095,
      trailFn: (t) => 0.0068 + Math.sin(t * Math.PI * 0.85) * 0.0042 - t * t * 0.0042,
      archFn: (t) => 0.0013 + Math.sin(t * Math.PI * 0.85) * 0.0028,
      frontColor: () => white,
      backColor: (t) => (t > 0.72 ? softGray : white)
    };
    buildWing(pos, col, span, side, feat, -1, wingCfg);
    buildWing(pos, col, span, side, feat, 1, wingCfg);

  } else if (species === 'swallow') {
    // 燕子：墨黑背羽、浅色腹部、尖细后掠镰刀双翼、标志性深叉剪刀尾羽
    const inkBack = hexRGB(0x23282a);
    const slateWing = hexRGB(0x363e42);
    const belly = hexRGB(0xebe4d4);

    buildBodyStrip(pos, col, span, side, feat, [
      [0.011, 0.0018, 0.0008],
      [0.003, 0.0036, 0.0014],
      [-0.006, 0.0034, 0.0014],
      [-0.013, 0.0024, 0.0013],
      [-0.017, 0.0005, 0.0011]
    ], (t) => (t > 0.72 ? inkBack : (t < 0.25 ? slateWing : inkBack)));

    // 标志性深叉剪刀尾羽
    for (const ts of [-1, 1]) {
      pushTri(pos, col, span, side, feat,
        [0, 0.0008, 0.009],
        [ts * 0.0026, 0.0008, 0.011],
        [ts * 0.0068, 0.0006, 0.025],
        inkBack, 0, 0, 0, 0, 0.2, 0.2, 0.9
      );
    }
    // 颈胸浅米点缀（微露）
    pushQuad(pos, col, span, side, feat,
      [-0.0022, 0.0009, -0.008], [0.0022, 0.0009, -0.008],
      [0.0016, 0.0009, -0.013], [-0.0016, 0.0009, -0.013],
      belly, 0, 0, 0, 0, 0, 0.1, 0.1, 0.1, 0.1
    );

    const wingCfg = {
      wingRootX: 0.0020,
      wingSpan: 0.022,
      splitRatio: 0.58,
      tipNotch: 0.0004,
      tipExtend: 0.0032,
      tipSweep: 0.0052,
      leadFn: (t) => -0.0045 - Math.sin(t * Math.PI * 0.55) * 0.0025 + t * t * 0.014,
      trailFn: (t) => 0.0038 + Math.sin(t * Math.PI * 0.7) * 0.0024 + t * t * 0.006,
      archFn: (t) => 0.0012 + Math.sin(t * Math.PI * 0.78) * 0.0018,
      frontColor: () => inkBack,
      backColor: (t) => (t > 0.55 ? inkBack : slateWing)
    };
    buildWing(pos, col, span, side, feat, -1, wingCfg);
    buildWing(pos, col, span, side, feat, 1, wingCfg);

  } else {
    // 海鸥（浮世绘木版风）：象牙白羽翼、深靛蓝/墨色翼尖、清晰木刻轮廓感、修长滑翔翼
    const ivory = hexRGB(0xf4eedc);
    const paleBlue = hexRGB(0xc8d5d7);
    const prussian = hexRGB(0x16344f);
    const beak = hexRGB(0xc98a42);

    buildBodyStrip(pos, col, span, side, feat, [
      [0.015, 0.0032, 0.0008],
      [0.006, 0.0042, 0.0014],
      [-0.005, 0.0040, 0.0015],
      [-0.014, 0.0024, 0.0013],
      [-0.020, 0.0004, 0.0011]
    ], (t) => (t > 0.8 ? beak : ivory));

    // 扇形尾羽
    pushTri(pos, col, span, side, feat,
      [-0.0048, 0.0007, 0.017], [0.0048, 0.0007, 0.017], [0, 0.0010, 0.009],
      ivory, 0, 0, 0, 0, 0.2, 0.2, 0.2
    );

    const wingCfg = {
      wingRootX: 0.0026,
      wingSpan: 0.028,
      splitRatio: 0.60,
      tipNotch: 0.0006,
      tipExtend: 0.0034,
      tipSweep: 0.0040,
      leadFn: (t) => -0.0045 - Math.sin(t * Math.PI * 0.65) * 0.0042 + t * t * 0.0115,
      trailFn: (t) => 0.0042 + Math.sin(t * Math.PI * 0.75) * 0.0028 + t * t * 0.0035,
      archFn: (t) => 0.0013 + Math.sin(t * Math.PI * 0.72) * 0.0034 - Math.max(0, t - 0.65) * 0.004,
      frontColor: (t) => (t > 0.74 ? prussian : (t > 0.35 ? paleBlue : ivory)),
      backColor: (t) => (t > 0.66 ? prussian : ivory)
    };
    buildWing(pos, col, span, side, feat, -1, wingCfg);
    buildWing(pos, col, span, side, feat, 1, wingCfg);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setAttribute('aSpan', new Float32BufferAttribute(span, 1));
  geo.setAttribute('aSide', new Float32BufferAttribute(side, 1));
  geo.setAttribute('aFeather', new Float32BufferAttribute(feat, 1));
  geo.computeVertexNormals();
  return geo;
}

function createBirdMaterial(species) {
  const isWoodblock = species === 'seagull';
  const outlineHex = isWoodblock ? 0x12324e : 0x2c302e;
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      uFlap: { value: 0 },
      uGlide: { value: 0 },
      uOutline: { value: new Color(outlineHex) },
      uWoodblock: { value: isWoodblock ? 1 : 0 }
    },
    vertexShader: /* glsl */`
      attribute vec3 color;
      attribute float aSpan;
      attribute float aSide;
      attribute float aFeather;
      uniform float uFlap;
      uniform float uGlide;
      varying vec3 vColor;
      varying float vSpan;
      varying float vFeather;
      varying vec3 vPos;

      void main() {
        vec3 p = position;
        if (abs(aSide) > 0.5) {
          // 翼根 -> 翼中 -> 翼尖的行波延迟弯曲（非僵硬折纸翻转）
          float phase = uFlap - aSpan * 1.15;
          float amp = mix(0.0115, 0.0022, uGlide);
          float bend = sin(phase) * amp * pow(aSpan, 1.35);
          // 滑翔时自然微展上反角 + 翼尖轻垂
          float glideArch = uGlide * (sin(aSpan * 2.55) * 0.0042 - aSpan * aSpan * 0.0025);
          p.y += bend + glideArch;
          // 扇翅时翼展随弯曲微缩，保持物理真实感
          p.x *= 1.0 - abs(bend) * 6.5 * aSpan;
          // 翼尖微扭转（俯仰角变化）
          p.z += cos(phase) * 0.0018 * aSpan * (1.0 - uGlide * 0.7);
        }
        vColor = color;
        vSpan = aSpan;
        vFeather = aFeather;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uOutline;
      uniform float uWoodblock;
      varying vec3 vColor;
      varying float vSpan;
      varying float vFeather;
      varying vec3 vPos;
      ${glslNoise}

      void main() {
        // 细腻羽毛笔触纹理
        float barb = sin(vPos.x * 520.0 + vPos.z * 180.0 + valueNoise(vPos.xz * 240.0) * 3.0);
        float stroke = smoothstep(0.45, 0.96, abs(barb)) * vSpan * 0.075;
        vec3 col = vColor - stroke * vec3(0.75, 0.78, 0.80);

        // 宣纸微颗粒
        float grain = (hash21(floor(vPos.xz * 1800.0)) - 0.5) * 0.035;
        col += grain;

        // 浮世绘海鸥增加清晰的深靛蓝羽缘木刻线感；中国画鸟类增加极淡墨缘
        float edgeMask = smoothstep(0.84, 0.99, vFeather);
        float rimStrength = mix(0.18, 0.48, uWoodblock);
        col = mix(col, uOutline, edgeMask * rimStrength);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function createShadowMaterial(tintHex = 0x263230, opacity = 0.16) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTint: { value: new Color(tintHex) },
      uOpacity: { value: opacity },
      uFlap: { value: 0 },
      uGlide: { value: 0 }
    },
    vertexShader: /* glsl */`
      attribute float aSpan;
      attribute float aSide;
      uniform float uFlap;
      uniform float uGlide;
      void main() {
        vec3 p = position;
        if (abs(aSide) > 0.5) {
          float phase = uFlap - aSpan * 1.15;
          float amp = mix(0.0115, 0.0022, uGlide);
          float bend = sin(phase) * amp * pow(aSpan, 1.35);
          p.x *= 1.0 - abs(bend) * 9.0 * aSpan;
        }
        p.y = 0.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTint;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(uTint, uOpacity);
      }
    `
  });
}

/**
 * 程序化飞鸟系统
 * 支持 4 种完全独立的东方飞鸟：crane / egret / swallow / seagull
 */
export class BirdSystem {
  constructor(scene, species, {
    count = 5,
    seed = 101,
    scale = 1.0,
    altitude = 0.13,
    shadowTint = 0x24302e,
    shadowOpacity = 0.15,
    pathFn = null
  } = {}) {
    this.species = species;
    this.scene = scene;
    this.pathFn = pathFn;
    const rng = mulberry32(seed);
    const geo = createBirdGeometry(species);
    this.geometry = geo;
    this.birds = [];

    for (let i = 0; i < count; i++) {
      const mat = createBirdMaterial(species);
      const shadowMat = createShadowMaterial(shadowTint, shadowOpacity);
      const mesh = new Mesh(geo, mat);
      const shadow = new Mesh(geo, shadowMat);
      mesh.renderOrder = 42;
      shadow.renderOrder = 6;

      const s = scale * (0.88 + rng() * 0.24);
      mesh.scale.setScalar(s);
      shadow.scale.set(s * 0.94, 1, s * 0.94);

      const group = new Group();
      group.add(mesh);
      scene.add(group, shadow);

      this.birds.push({
        index: i,
        count,
        group,
        mesh,
        shadow,
        mat,
        shadowMat,
        scale: s,
        baseAlt: altitude + (i - (count - 1) * 0.5) * 0.012 + (rng() - 0.5) * 0.010,
        phase: rng() * Math.PI * 2,
        flapRate: species === 'swallow' ? 7.4 + rng() * 1.6
          : species === 'crane' ? 3.2 + rng() * 0.55
            : species === 'seagull' ? 3.8 + rng() * 0.7
              : 4.0 + rng() * 0.7,
        glideOffset: rng() * 10,
        offsetX: (rng() - 0.5) * 0.14,
        offsetZ: (rng() - 0.5) * 0.14,
        heading: 0,
        pos: new Vector3(),
        prevPos: new Vector3(),
        scatterVec: new Vector2(),
        scatterTimer: 0,
        seeded: false
      });
    }
  }

  /**
   * 点击飞鸟触发各物种专属微交互
   */
  onTap(ground, raycaster) {
    let hit = null;
    let best = Infinity;
    for (const b of this.birds) {
      const d = raycaster.ray.distanceSqToPoint(b.group.position);
      const r = 0.068 * b.scale;
      if (d < r * r && d < best) {
        best = d;
        hit = b;
      }
    }
    if (!hit) return false;

    for (const b of this.birds) {
      const dx = b.pos.x - ground.x;
      const dz = b.pos.z - ground.z;
      const len = Math.hypot(dx, dz) || 0.001;
      const push = this.species === 'crane' ? 0.065 : this.species === 'swallow' ? 0.11 : 0.095;
      b.scatterVec.set((dx / len) * push + (b.index % 2 ? 0.03 : -0.03), (dz / len) * push);
      b.scatterTimer = this.species === 'crane' ? 3.2 : 2.6;
    }
    return true;
  }

  onHover(ground, raycaster) {
    for (const b of this.birds) {
      const r = 0.065 * b.scale;
      if (raycaster.ray.distanceSqToPoint(b.group.position) < r * r) return true;
    }
    return false;
  }

  update(time, dt) {
    for (const b of this.birds) {
      if (b.scatterTimer > 0) b.scatterTimer = Math.max(0, b.scatterTimer - dt);
      const scatterEase = Math.sin(Math.min(1, b.scatterTimer / 2.6) * Math.PI);

      let tx, tz, ty;
      if (this.pathFn) {
        const p = this.pathFn(b, time);
        tx = p.x;
        ty = p.y;
        tz = p.z;
      } else {
        // 默认优雅弧线巡游
        const t = time * 0.20 + b.index * 0.45;
        tx = Math.sin(t) * 0.28 + b.offsetX;
        tz = Math.cos(t * 0.85) * 0.28 + b.offsetZ;
        ty = b.baseAlt;
      }

      tx += b.scatterVec.x * scatterEase;
      tz += b.scatterVec.y * scatterEase;

      if (!b.seeded) {
        b.pos.set(tx, ty, tz);
        b.prevPos.set(tx, ty, tz + 0.001);
        b.seeded = true;
      } else {
        b.prevPos.copy(b.pos);
        const lerpK = 1 - Math.exp(-dt * 4.5);
        b.pos.x += (tx - b.pos.x) * lerpK;
        b.pos.y += (ty - b.pos.y) * lerpK;
        b.pos.z += (tz - b.pos.z) * lerpK;
      }

      const vx = b.pos.x - b.prevPos.x;
      const vz = b.pos.z - b.prevPos.z;
      if (vx * vx + vz * vz > 1e-10) {
        // 鸟首在局部坐标朝向 -Z，atan2(-vx, -vz) 对应 Y 轴旋转角
        const targetHeading = Math.atan2(-vx, -vz);
        let diff = targetHeading - b.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        b.heading += diff * Math.min(1, dt * 6.5);
      }

      // 滑翔与扇翅交替：每只鸟完全独立相位，绝不同步
      const glideWave = Math.sin(time * 0.65 + b.glideOffset);
      const glide = this.species === 'seagull'
        ? Math.max(0, Math.min(1, 0.55 + 0.45 * glideWave))
        : this.species === 'crane'
          ? Math.max(0, Math.min(1, (glideWave - 0.15) * 1.4))
          : this.species === 'swallow'
            ? Math.max(0, Math.min(1, (glideWave - 0.35) * 1.6))
            : Math.max(0, Math.min(1, (glideWave - 0.25) * 1.4));

      const flapPhase = time * b.flapRate + b.phase;
      b.mat.uniforms.uFlap.value = flapPhase;
      b.mat.uniforms.uGlide.value = glide;
      b.shadowMat.uniforms.uFlap.value = flapPhase;
      b.shadowMat.uniforms.uGlide.value = glide;

      // 细微盘旋倾侧
      const bank = Math.max(-0.24, Math.min(0.24, vx * 18));
      b.group.position.copy(b.pos);
      b.group.rotation.set(0, b.heading, bank);

      // 柔和地面投影随高度偏移
      const shadowOff = 0.018 + b.pos.y * 0.22;
      b.shadow.position.set(b.pos.x + shadowOff, 0.0022, b.pos.z + shadowOff * 1.05);
      b.shadow.rotation.set(0, b.heading, 0);
    }
  }
}
