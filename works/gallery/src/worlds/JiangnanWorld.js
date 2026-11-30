import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh,
  Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector2
} from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ridgeGeometry, softShadow } from '../systems/FoliageSystem.js';
import { createInkMaterial, inkWashGLSL } from '../systems/InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { boatAt, skiff, spots, stampSpot } from './painting.js';

const SPEED = SCROLL_SPEED * 0.92;

// 蜿蜒江南青灰河道（宽阔流畅，为画面绝对轴线）
function canalX(y) {
  const a = (y / PERIOD) * Math.PI * 2;
  return 0.52 + 0.125 * Math.sin(a) + 0.036 * Math.cos(a * 2 + 0.7);
}

function canalHalfW(y) {
  const a = (y / PERIOD) * Math.PI * 2;
  return 0.118 + 0.018 * Math.sin(a * 2 - 0.4);
}

// 精工吴冠中式江南水乡建筑（白墙、显著阶梯马头墙、黛青精细瓦顶、临水朱砂小红灯笼）
function buildJiangnanHouse(w, d, h, hasLantern, mats) {
  const g = new Group();

  // 白墙主体
  const body = new Mesh(new BoxGeometry(w, h, d), mats.wall);
  body.position.y = h * 0.5;
  g.add(body);

  // 精细黛青瓦顶（双坡悬山 + 屋脊墨线）
  const roof = new Mesh(ridgeGeometry(0.55), mats.roof);
  roof.scale.set(w * 1.12, h * 0.68, d * 1.10);
  roof.position.y = h - 0.0004;
  g.add(roof);

  // 屋脊深墨正脊线
  const spine = new Mesh(new BoxGeometry(0.0022, 0.0020, d * 1.12), mats.inkLine);
  spine.position.set(0, h + h * 0.36, 0);
  g.add(spine);

  // 标志性阶梯状马头墙（南北两端清晰突出于瓦顶）
  for (const zSide of [-1, 1]) {
    const zPos = zSide * (d * 0.5 + 0.0012);
    // 底层山墙
    const g1 = new Mesh(new BoxGeometry(w * 1.06, h * 1.16, 0.0028), mats.wall);
    g1.position.set(0, h * 0.58, zPos);
    g.add(g1);
    const cap1 = new Mesh(new BoxGeometry(w * 1.10, 0.0022, 0.0044), mats.roof);
    cap1.position.set(0, h * 1.17, zPos);
    g.add(cap1);

    // 顶阶马头
    const g2 = new Mesh(new BoxGeometry(w * 0.52, h * 0.42, 0.0028), mats.wall);
    g2.position.set(0, h * 1.32, zPos);
    g.add(g2);
    const cap2 = new Mesh(new BoxGeometry(w * 0.58, 0.0022, 0.0046), mats.roof);
    cap2.position.set(0, h * 1.54, zPos);
    g.add(cap2);
  }

  // 木格花窗（克制墨褐，非亮黄块）
  const win = new Mesh(new BoxGeometry(w * 0.24, h * 0.30, 0.0016), mats.window);
  win.position.set(0, h * 0.48, d * 0.5 + 0.0006);
  g.add(win);

  // 临水檐下克制朱砂小红灯笼点缀
  if (hasLantern) {
    const lantern = new Mesh(new CylinderGeometry(0.0022, 0.0022, 0.0044, 8), mats.lantern);
    lantern.position.set(w * 0.54, h * 0.72, 0);
    g.add(lantern);
  }

  const shadow = softShadow(w * 1.48, d * 1.38, 0.30, [0.10, 0.13, 0.12]);
  shadow.position.set(0.006, 0.001, 0.007);
  g.add(shadow);
  return g;
}

// 跨河江南石拱桥（白石阶、石栏墨线、桥洞水影）
function buildCanalBridge(mats) {
  const g = new Group();
  for (let i = 0; i < 9; i++) {
    const t = (i - 4) / 4;
    const archY = 0.004 + (1 - t * t) * 0.015;
    const step = new Mesh(new BoxGeometry(0.018, 0.0036, 0.022), mats.stone);
    step.position.set(t * 0.072, archY, 0);
    step.rotation.z = -t * 0.30;
    g.add(step);
    for (const side of [-0.010, 0.010]) {
      const rail = new Mesh(new BoxGeometry(0.018, 0.0040, 0.0020), mats.roof);
      rail.position.set(t * 0.072, archY + 0.0036, side);
      rail.rotation.z = -t * 0.30;
      g.add(rail);
    }
  }
  const shadow = softShadow(0.16, 0.032, 0.34, [0.08, 0.13, 0.12]);
  shadow.position.set(0.006, 0.001, 0.011);
  g.add(shadow);
  return g;
}

export class JiangnanWorld extends BaseWorld {
  constructor(quality) {
    super('jiangnan', 1.0, 0xf3f0e6);
    this.light(0xf6f3ea, 0xe8ece8, 0x6f7f77);
    this.scroll = 0;
    this.ripples = spots(6);
    this.lastDrag = new Vector2(-10, -10);

    // 1. 宣纸江南水乡地貌（青灰河道 + 石板驳岸 + 庭院青石 + 远端少量水墨田野）
    const groundGeo = new PlaneGeometry(1.88, 1.88);
    groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uRipples: { value: this.ripples },
        uBoat0: { value: new Vector2(-2, -2) },
        uBoat1: { value: new Vector2(-2, -2) }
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
        uniform vec2 uBoat0, uBoat1;
        varying vec3 vPosW;
        ${glslNoise}
        ${inkWashGLSL}

        float wrapP(float v) {
          return mod(mod(v, ${PERIOD.toFixed(2)}) + ${PERIOD.toFixed(2)}, ${PERIOD.toFixed(2)});
        }
        float cX(float y) {
          float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          return 0.52 + 0.125 * sin(a) + 0.036 * cos(a * 2.0 + 0.7);
        }
        float cW(float y) {
          float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          return 0.118 + 0.018 * sin(a * 2.0 - 0.4);
        }

        void main() {
          float x = vPosW.x + 0.5;
          float y = wrapP(vPosW.z + 0.5 - uScroll);

          // 吴冠中江南水墨色表
          vec3 xuanPaperC = pigmentToLinear(vec3(0.953, 0.941, 0.902)); // #F3F0E6 宣纸白
          vec3 mistGray   = pigmentToLinear(vec3(0.788, 0.808, 0.784)); // #C9CEC8 淡墨灰
          vec3 celadon    = pigmentToLinear(vec3(0.612, 0.686, 0.647)); // #9CAFA5 青瓷绿
          vec3 slateGreen = pigmentToLinear(vec3(0.396, 0.471, 0.431)); // #65786E 黛青
          vec3 deepInk    = pigmentToLinear(vec3(0.157, 0.173, 0.169)); // #282C2B 浓墨黑
          vec3 fieldTint  = pigmentToLinear(vec3(0.745, 0.780, 0.705)); // 远端淡青田野

          float rc = cX(y);
          float rw = cW(y);
          float distR = abs(x - rc);
          float ang = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          vec2 pCoord = vec2(x * 4.2, sin(ang) * 1.6 + cos(ang) * 1.6);
          float wash = fbm2(pCoord * 1.8, 3);
          float paper = xuanPaper(vPosW.xz * 1.65);

          vec3 col;

          if (distR < rw) {
            // 江南青灰水墨河道：岸边淡墨倒影 + 中央青瓷水光 + 细雨涟漪 + 乌篷船尾波
            float edgeT = clamp(distR / rw, 0.0, 1.0);
            col = mix(celadon, slateGreen * 0.88, smoothstep(0.15, 0.92, edgeT));
            // 岸边白墙黛瓦柔化倒影
            float reflectNoise = fbm2(vec2(x * 16.0, y * 10.0 + uTime * 0.18), 2);
            float reflectBand = smoothstep(0.55, 0.98, edgeT) * (0.5 + 0.5 * reflectNoise);
            col = mix(col, mix(deepInk, xuanPaperC, smoothstep(-0.1, 0.4, reflectNoise)), reflectBand * 0.38);

            // 细腻微颤水波短丝
            float w1 = sin((y - uTime * 0.03) * 185.0 + simplex2(vec2(x * 28.0, y * 18.0)) * 4.5);
            float wMask = smoothstep(0.1, 0.65, simplex2(vec2(x * 36.0, y * 22.0)));
            col = mix(col, xuanPaperC, smoothstep(0.75, 0.97, w1) * wMask * 0.22);

            // 自然细雨微涟漪（水面上持续不断的小墨圈）
            vec2 cell = floor(vec2(x, y) * 16.0);
            vec2 f = fract(vec2(x, y) * 16.0) - 0.5;
            float phase = fract(uTime * 0.42 + hash21(cell));
            float dropR = phase * 0.42;
            float dropRing = exp(-pow((length(f) - dropR) / 0.045, 2.0)) * (1.0 - phase) * step(0.52, hash21(cell + 7.1));
            col = mix(col, xuanPaperC, dropRing * 0.34);

            // 点击水面淡墨扩散涟漪
            for (int i = 0; i < 6; i++) {
              vec4 rp = uRipples[i];
              float age = uTime - rp.z;
              if (age < 0.0 || age > 2.8) continue;
              float d = length(vPosW.xz - rp.xy);
              float ring = exp(-pow((d - age * 0.088) / 0.008, 2.0)) * (1.0 - smoothstep(0.35, 2.8, age));
              float ring2 = exp(-pow((d - max(0.0, age - 0.25) * 0.082) / 0.006, 2.0)) * (1.0 - smoothstep(0.5, 2.8, age));
              col = mix(col, deepInk * 1.4, ring * 0.36);
              col = mix(col, xuanPaperC, ring2 * 0.42);
            }

            // 乌篷船轻柔 V 形尾迹
            for (int b = 0; b < 2; b++) {
              vec2 bp = b == 0 ? uBoat0 : uBoat1;
              vec2 rel = vPosW.xz - bp;
              float dist = length(rel);
              if (dist < 0.12 && dist > 0.015) {
                float wake = exp(-pow((abs(rel.x) - dist * 0.34) / 0.007, 2.0)) * smoothstep(0.12, 0.02, dist);
                col = mix(col, xuanPaperC, wake * 0.30);
              }
            }
          } else {
            // 岸边青石板路 + 江南古镇院落地面 + 远离河道左侧留极少淡青田野
            float bankDist = distR - rw;
            // 紧贴河道的青石板小路
            float pathMask = smoothstep(0.036, 0.004, bankDist);
            // 院落宣纸灰白底色（带水墨晕染）
            col = mix(xuanPaperC, mistGray, 0.44 + wash * 0.24);
            // 青石板路纹理
            float flagstone = smoothstep(0.86, 0.96, abs(sin(y * 155.0))) + smoothstep(0.88, 0.97, abs(sin(bankDist * 260.0)));
            col = mix(col, mix(mistGray, slateGreen, 0.28), pathMask * 0.65);
            col = mix(col, deepInk, pathMask * flagstone * 0.14);

            // 远离古镇的左侧边缘保留少量淡青水墨田野（绝非画面主体）
            float farField = smoothstep(0.24, 0.34, bankDist) * smoothstep(0.32, 0.16, x);
            if (farField > 0.01) {
              float furrow = 0.5 + 0.5 * sin(x * 160.0 + wash * 4.0);
              vec3 fCol = mix(fieldTint, celadon, furrow * 0.25);
              float ridge = smoothstep(0.92, 0.98, abs(sin(y * 18.0 + x * 6.0)));
              fCol = mix(fCol, mistGray * 0.85, ridge * 0.45);
              col = mix(col, fCol, farField * 0.68);
            }
          }

          // 河岸石砌驳岸墨线
          float bankLine = exp(-pow((distR - rw) / 0.0040, 2.0));
          col = mix(col, deepInk, bankLine * 0.44);
          col += paper * 0.92;

          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `
    });
    const ground = new Mesh(groundGeo, this.groundMat);
    ground.renderOrder = 1;
    this.scene.add(ground);

    // 2. 江南古镇连片合院建筑群（打破机械单栋麻将牌，构建 2-3 进粉墙黛瓦错落院落）
    const mats = {
      wall: createInkMaterial(0xf3efe4, { inkHex: 0x3b4240, highlightHex: 0xf7f4ec, inkStrength: 0.48 }),
      // 哑光黛青墨瓦（彻底消除铁皮金属高光！）
      roof: createInkMaterial(0x313a39, { inkHex: 0x161b1b, highlightHex: 0x4b5654, inkStrength: 0.78, roofTiles: 1 }),
      inkLine: createInkMaterial(0x1e2221, { inkHex: 0x121515, highlightHex: 0x2c3231, inkStrength: 0.72 }),
      stone: createInkMaterial(0xd6d4ca, { inkHex: 0x2a302e, highlightHex: 0xe2e0d7, inkStrength: 0.64 }),
      window: createInkMaterial(0x6d5642, { inkHex: 0x2a231c, highlightHex: 0x866d56, inkStrength: 0.55 }),
      lantern: createInkMaterial(0xc04230, { inkHex: 0x5c1f16, highlightHex: 0xe66852, inkStrength: 0.22 })
    };

    const rng = mulberry32(419);
    const clusterYs = [0.16, 0.54, 0.94, 1.34, 1.74, 2.14];
    this.houses = [];
    for (const cy of clusterYs) {
      for (const side of [-1, 1]) {
        // 每组构建错落连片的 L 形 / U 形江南合院（临水主厅 + 侧厢房 + 后进院落 + 白墙围院）
        const compound = new Group();
        const anchorX = canalX(cy) + side * (canalHalfW(cy) + 0.056);
        if (anchorX < 0.08 || anchorX > 0.92) continue;

        const dir = side < 0 ? -1 : 1; // 向外延展方向
        // 第一进临水主屋（平行河道）
        const mainW = 0.048 + rng() * 0.022;
        const mainD = 0.082 + rng() * 0.032;
        const mainH = 0.026 + rng() * 0.012;
        const mainHouse = buildJiangnanHouse(mainW, mainD, mainH, true, mats);
        compound.add(mainHouse);

        // 垂直侧厢房（打破所有屋脊同向的麻将牌感）
        const wingW = 0.038 + rng() * 0.018;
        const wingD = 0.064 + rng() * 0.024;
        const wingH = 0.022 + rng() * 0.010;
        const wing = buildJiangnanHouse(wingW, wingD, wingH, false, mats);
        wing.rotation.y = Math.PI * 0.5;
        wing.position.set(dir * (mainW * 0.5 + wingD * 0.42), 0, (rng() > 0.5 ? 1 : -1) * (mainD * 0.36));
        compound.add(wing);

        // 第二进后院高墙主楼（向外填实画面两侧留白）
        const backW = 0.052 + rng() * 0.024;
        const backD = 0.076 + rng() * 0.030;
        const backH = 0.030 + rng() * 0.014;
        const back = buildJiangnanHouse(backW, backD, backH, rng() > 0.5, mats);
        back.position.set(dir * (0.095 + rng() * 0.035), 0, (rng() - 0.5) * 0.05);
        compound.add(back);

        // 粉白庭院围墙连接前后进
        const wallLen = 0.082;
        const courtWall = new Mesh(new BoxGeometry(wallLen, 0.016, 0.0035), mats.wall);
        courtWall.position.set(dir * 0.055, 0.008, -mainD * 0.32);
        const wallCap = new Mesh(new BoxGeometry(wallLen + 0.004, 0.0024, 0.0055), mats.roof);
        wallCap.position.set(dir * 0.055, 0.017, -mainD * 0.32);
        compound.add(courtWall, wallCap);

        // 第三进远侧小屋（进一步消除外侧大块秃白）
        if (rng() > 0.25) {
          const outer = buildJiangnanHouse(0.044 + rng() * 0.020, 0.062 + rng() * 0.026, 0.022 + rng() * 0.010, false, mats);
          outer.rotation.y = rng() > 0.5 ? Math.PI * 0.5 : 0;
          outer.position.set(dir * (0.175 + rng() * 0.045), 0, (rng() - 0.5) * 0.08);
          compound.add(outer);
        }

        compound.rotation.y = (rng() - 0.5) * 0.10;
        this.scene.add(compound);
        this.houses.push({ mesh: compound, x: anchorX, y: cy });
      }
    }

    // 3. 跨河石拱桥（2 座）
    this.bridges = [0.68, 1.84].map((by) => {
      const mesh = buildCanalBridge(mats);
      this.scene.add(mesh);
      return { mesh, y: by };
    });

    // 4. 东方植被：临水垂柳 + 院落竹林 + 少量工笔桃花（全部非球体）
    const willowTrees = [];
    const bambooTrees = [];
    const peachTrees = [];
    const willowCols = [0x6f8572, 0x82977e, 0x5d7464, 0x91a38a];
    const bambooCols = [0x4c6858, 0x5c7763, 0x3f594b];
    const peachCols = [0xe8c4c2, 0xdfb2b2, 0xf0d2cf];

    for (let i = 0; i < 48; i++) {
      const ty = wrap(i * (PERIOD / 48) + rng() * 0.04, PERIOD);
      const side = i % 2 === 0 ? -1 : 1;
      const wx = canalX(ty) + side * (canalHalfW(ty) + 0.016 + rng() * 0.028);
      if (wx > 0.05 && wx < 0.95) {
        willowTrees.push({
          x: wx, y: ty, size: 1.30 + rng() * 0.58, spin: rng() * Math.PI * 2,
          color: new Color(willowCols[i % willowCols.length])
        });
      }
    }
    for (let i = 0; i < 54; i++) {
      const ty = wrap(i * (PERIOD / 54) + rng() * 0.05, PERIOD);
      const side = i % 2 === 0 ? 1 : -1;
      const bx = canalX(ty) + side * (canalHalfW(ty) + 0.12 + rng() * 0.24);
      if (bx > 0.04 && bx < 0.96) {
        bambooTrees.push({
          x: bx, y: ty, size: 1.25 + rng() * 0.58, spin: rng() * Math.PI * 2,
          color: new Color(bambooCols[i % bambooCols.length])
        });
      }
    }
    for (let i = 0; i < 24; i++) {
      const ty = wrap(i * (PERIOD / 24) + 0.08 + rng() * 0.06, PERIOD);
      const side = i % 3 === 0 ? -1 : 1;
      const px = canalX(ty) + side * (canalHalfW(ty) + 0.03 + rng() * 0.22);
      if (px > 0.06 && px < 0.94) {
        peachTrees.push({
          x: px, y: ty, size: 1.15 + rng() * 0.48, spin: rng() * Math.PI * 2,
          color: new Color(peachCols[i % peachCols.length])
        });
      }
    }

    this.willows = new FoliageSystem(this.scene, willowTrees, {
      style: 'willow', seed: 413, trunkHex: [0.24, 0.23, 0.20], inkHex: [0.16, 0.22, 0.19], shadowOpacity: 0.22
    });
    this.bamboos = new FoliageSystem(this.scene, bambooTrees, {
      style: 'bamboo', seed: 414, trunkHex: [0.30, 0.39, 0.32], inkHex: [0.14, 0.20, 0.17], shadowOpacity: 0.20
    });
    this.peaches = new FoliageSystem(this.scene, peachTrees, {
      style: 'dotTree', seed: 415, trunkHex: [0.26, 0.21, 0.19], inkHex: [0.46, 0.30, 0.32], shadowOpacity: 0.18
    });

    // 5. 2 艘乌篷船（比例精致，点击缓慢转向）
    this.boats = [0.42, 1.48].map((by, idx) => {
      const b = skiff(this.scene, true);
      b.root.scale.setScalar(0.68);
      b.y = by;
      b.dir = idx === 0 ? 1 : -1;
      b.lane = idx === 0 ? -0.028 : 0.032;
      return b;
    });

    // 6. 细雨斜丝（轻盈淡墨微雨）
    const rainCount = quality.tier === 'high' ? 95 : 60;
    const rainGeo = new PlaneGeometry(0.0014, 0.042);
    const rainMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.84, 0.87, 0.85, 0.28); }'
    });
    this.rain = new InstancedMesh(rainGeo, rainMat, rainCount);
    this.rain.renderOrder = 36;
    this.rain.frustumCulled = false;
    this.rainDrops = Array.from({ length: rainCount }, () => ({
      x: (rng() - 0.5) * 1.1,
      z: (rng() - 0.5) * 1.1,
      phase: rng(),
      speed: 0.75 + rng() * 0.45
    }));
    this.rainObj = new Object3D();
    this.scene.add(this.rain);

    // 7. 淡墨烟雨云带
    this.clouds = new CloudSystem(this.scene, quality, 'jiangnan');

    // 8. 4 只水墨白鹭（沿河道缓慢盘旋并偶尔掠水）
    this.egrets = new BirdSystem(this.scene, 'egret', {
      count: 4,
      seed: 420,
      scale: 0.56,
      altitude: 0.16,
      shadowTint: 0x20302c,
      shadowOpacity: 0.11,
      pathFn: (b, t) => {
        const yTrack = wrap(t * 0.085 + b.index * 0.36, PERIOD);
        const cx = canalX(yTrack) - 0.5;
        const sway = Math.sin(t * 0.55 + b.phase) * 0.095 + (b.index - 1.5) * 0.032;
        const z = Math.sin(t * 0.24 + b.index * 0.95) * 0.28;
        // 偶尔优雅下降掠过水面
        const skim = Math.max(0, Math.sin(t * 0.42 + b.phase * 1.7) - 0.65) * 0.18;
        const alt = Math.max(0.045, b.baseAlt - skim);
        return { x: cx + sway, y: alt, z };
      }
    });
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x, ground.z);
  }

  onDrag(ground) {
    const dx = ground.x - this.lastDrag.x;
    this.lastDrag.set(ground.x, ground.z);
    const wy = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    this.willows.gust(ground.x + 0.5, wy, dx, this.elapsed);
    this.bamboos.gust(ground.x + 0.5, wy, dx, this.elapsed);
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
  }

  onTap(ground, raycaster) {
    if (this.egrets.onTap(ground, raycaster)) return;
    const hitBoat = boatAt(this.boats, raycaster);
    if (hitBoat) {
      hitBoat.dir *= -1;
      hitBoat.tapped = this.elapsed;
      return;
    }
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
    stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 1);
  }

  onHover(ground, raycaster) {
    return this.egrets.onHover(ground, raycaster)
      || Boolean(boatAt(this.boats, raycaster))
      || this.clouds.sampleDensity(new Vector2(ground.x + 0.5, ground.z + 0.5)) > 0.08;
  }

  update(dt) {
    super.update(dt);
    this.scroll = (this.scroll + dt * SPEED) % PERIOD;
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uScroll.value = this.scroll;

    for (const h of this.houses) {
      const z = groundZ(h.y, this.scroll);
      h.mesh.visible = Math.abs(z) < 0.65;
      h.mesh.position.set(h.x - 0.5, 0.0005, z);
    }

    for (const b of this.bridges) {
      const z = groundZ(b.y, this.scroll);
      b.mesh.visible = Math.abs(z) < 0.65;
      b.mesh.position.set(canalX(b.y) - 0.5, 0.001, z);
      const dx = canalX(b.y + 0.04) - canalX(b.y - 0.04);
      b.mesh.rotation.y = Math.atan2(dx, 0.08) * 0.4;
    }

    this.boats.forEach((b, idx) => {
      b.y = wrap(b.y + dt * 0.024 * b.dir, PERIOD);
      const z = groundZ(b.y, this.scroll);
      const x = canalX(b.y) - 0.5 + b.lane + Math.sin(this.elapsed * 0.7 + idx * 2) * 0.008;
      b.root.visible = Math.abs(z) < 0.58;
      b.root.position.set(x, 0.0025, z);
      const dx = canalX(b.y + 0.02 * b.dir) - canalX(b.y);
      b.root.rotation.y = Math.atan2(dx, 0.02 * b.dir);
      b.deck.rotation.z = Math.sin(this.elapsed * 2.2 + idx) * 0.04;
      const u = idx === 0 ? this.groundMat.uniforms.uBoat0.value : this.groundMat.uniforms.uBoat1.value;
      if (b.root.visible) u.set(x, z); else u.set(-2, -2);
    });

    this.willows.update(this.elapsed, this.scroll);
    this.bamboos.update(this.elapsed, this.scroll);
    this.peaches.update(this.elapsed, this.scroll);

    // 细雨微丝下落
    const ro = this.rainObj;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      const t = (d.phase + this.elapsed * d.speed) % 1;
      ro.position.set(d.x - t * 0.04, 0.22 - t * 0.20, d.z + t * 0.08);
      ro.rotation.set(-Math.PI * 0.42, 0, -0.14);
      ro.updateMatrix();
      this.rain.setMatrixAt(i, ro.matrix);
    }
    this.rain.instanceMatrix.needsUpdate = true;

    this.clouds.update(this.elapsed);
    this.egrets.update(this.elapsed, dt);
  }
}
