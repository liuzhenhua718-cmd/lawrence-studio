import {
  BoxGeometry, Color, CylinderGeometry, DodecahedronGeometry, Group,
  Mesh, PlaneGeometry, ShaderMaterial, Vector2
} from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { FoliageSystem, ovalShadow } from '../systems/FoliageSystem.js';
import { createInkMaterial, inkWashGLSL } from '../systems/InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, groundZ, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { boatAt, skiff, spots, stampSpot } from './painting.js';

const SPEED = SCROLL_SPEED * 1.05;

// 共享波高估算（JS 侧用于渔船随浪起伏）
function waveHeightJS(x, y, time) {
  const a = (y / PERIOD) * Math.PI * 2;
  const phase1 = a * 3.0 + Math.sin(x * 5.2 + 0.6) * 0.95 - time * 0.55;
  const phase2 = a * 5.0 - Math.cos(x * 7.4 - 0.4) * 0.72 - time * 0.78;
  const w1 = Math.pow(0.5 + 0.5 * Math.sin(phase1), 2.0) * 0.055;
  const w2 = Math.pow(0.5 + 0.5 * Math.sin(phase2), 2.2) * 0.028;
  return w1 + w2;
}

// 礁石松岛（暗靛青礁石底座 + 棱角古和纸崖岩，彻底告别“圆黄土豆”感）
function buildIslet(seed, mats) {
  const rng = mulberry32(seed);
  const g = new Group();
  // 暗礁潮间带底座
  const reefGeo = new DodecahedronGeometry(0.032, 0);
  const reef = new Mesh(reefGeo, mats.reefDark);
  reef.scale.set(1.35, 0.35, 1.20);
  reef.position.y = 0.004;
  g.add(reef);

  // 锐利棱角木刻岩峰（detail=0 保留硬朗版画切面）
  const rockGeo = new DodecahedronGeometry(0.020, 0);
  for (let i = 0; i < 5; i++) {
    const m = new Mesh(rockGeo, i % 2 === 0 ? mats.rockLight : mats.rockShade);
    const sx = 0.65 + rng() * 0.75;
    const sy = 0.95 + rng() * 1.15;
    const sz = 0.65 + rng() * 0.75;
    m.scale.set(sx, sy, sz);
    m.position.set((rng() - 0.5) * 0.042, sy * 0.011 + 0.004, (rng() - 0.5) * 0.036);
    m.rotation.set(rng() * 0.7, rng() * 3.14, rng() * 0.7);
    g.add(m);
  }
  const shadow = ovalShadow(0.115, 0.105, 0.42, [0.05, 0.12, 0.22]);
  shadow.position.set(0.008, 0.002, 0.010);
  g.add(shadow);
  return g;
}

// 经典朱红明神鸟居（放大并强化朱红双柱与宽翘笠木，一眼辨识）
function buildTorii(mats) {
  const g = new Group();
  for (const s of [-1, 1]) {
    const col = new Mesh(new CylinderGeometry(0.0032, 0.0040, 0.046, 8), mats.vermilion);
    col.position.set(s * 0.020, 0.023, 0);
    g.add(col);
    const base = new Mesh(new CylinderGeometry(0.0046, 0.0052, 0.007, 8), mats.inkDark);
    base.position.set(s * 0.020, 0.0035, 0);
    g.add(base);
  }
  const kasagi = new Mesh(new BoxGeometry(0.064, 0.0052, 0.0078), mats.vermilion);
  kasagi.position.set(0, 0.045, 0);
  g.add(kasagi);
  const cap = new Mesh(new BoxGeometry(0.068, 0.0026, 0.0084), mats.inkDark);
  cap.position.set(0, 0.0485, 0);
  g.add(cap);
  const nuki = new Mesh(new BoxGeometry(0.052, 0.0038, 0.0054), mats.vermilion);
  nuki.position.set(0, 0.034, 0);
  g.add(nuki);
  const tablet = new Mesh(new BoxGeometry(0.0055, 0.0080, 0.0062), mats.inkDark);
  tablet.position.set(0, 0.0395, 0);
  g.add(tablet);

  const shadow = ovalShadow(0.072, 0.036, 0.34, [0.05, 0.13, 0.23]);
  shadow.position.set(0.008, 0.001, 0.010);
  g.add(shadow);
  return g;
}

const WAVE_GLSL = /* glsl */`
float wrapP(float v) {
  return mod(mod(v, ${PERIOD.toFixed(2)}) + ${PERIOD.toFixed(2)}, ${PERIOD.toFixed(2)});
}

// 北斋式多层推进卷曲主浪与次浪（不对称陡峭波前，具有立体空间高度）
float ukiyoeWaveField(float x, float y, float t, out float crestFactor, out float striation) {
  float a = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
  // 主浪峰（3 道大跨度弧形主浪，沿 x 呈北斋式弧拱）
  float bend1 = sin(x * 5.2 + 0.6) * 0.92 + cos(x * 2.8 - 0.4) * 0.42;
  float ph1 = a * 3.0 + bend1 - t * 0.55;
  // 非对称陡峭波前波形
  float s1 = sin(ph1 + 0.38 * sin(ph1));
  float h1 = pow(clamp(0.5 + 0.5 * s1, 0.0, 1.0), 1.9);

  // 次级交错涌浪（5 道斜向副浪）
  float bend2 = -cos(x * 7.4 - 0.4) * 0.70 + sin(x * 4.1 + 1.1) * 0.32;
  float ph2 = a * 5.0 + bend2 - t * 0.78;
  float s2 = sin(ph2 + 0.32 * sin(ph2));
  float h2 = pow(clamp(0.5 + 0.5 * s2, 0.0, 1.0), 2.1);

  float h = h1 * 0.064 + h2 * 0.032;
  // 波峰卷曲前沿掩码（主浪与次浪顶部）
  crestFactor = clamp(smoothstep(0.54, 0.94, h1) * 0.92 + smoothstep(0.68, 0.96, h2) * 0.55, 0.0, 1.0);
  // 沿浪壁流向的木刻弧线条纹相位
  striation = sin((ph1 * 3.8 + x * 12.0 + sin(ph2) * 1.4) * 2.2);
  return h;
}
`;

export class UkiyoeWorld extends BaseWorld {
  constructor(quality) {
    super('ukiyoe', 1.0, 0xf3f0e6);
    this.light(0xfcf0d8, 0xe8dec5, 0x395b72);
    this.scroll = 0;
    this.ripples = spots(6);
    this.swells = spots(4);
    this.lastDrag = new Vector2(-10, -10);

    // 1. 真正 3D 立体卷曲的北斋浮世绘海潮（1.88×1.88 防顶边穿帮，片元级木版套色+鹰爪浪尖+深蓝木刻勾线）
    const segs = quality.tier === 'high' ? 156 : quality.tier === 'medium' ? 120 : 90;
    const seaGeo = new PlaneGeometry(1.88, 1.88, segs, segs);
    seaGeo.rotateX(-Math.PI / 2);

    this.seaMat = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uRipples: { value: this.ripples },
        uSwells: { value: this.swells }
      },
      vertexShader: /* glsl */`
        uniform float uTime, uScroll;
        varying vec2 vWorld;
        varying vec3 vPosW;
        ${glslNoise}
        ${WAVE_GLSL}

        void main() {
          vec3 p = position;
          float wx = p.x + 0.5;
          // 传递未取模的连续坐标到片元，彻底消灭跨周期插值导致的顶部水平撕裂缝！
          float wyRaw = p.z + 0.5 - uScroll;
          float crest, stria;
          p.y = ukiyoeWaveField(wx, wrapP(wyRaw), uTime, crest, stria);
          vWorld = vec2(wx, wyRaw);
          vPosW = p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime, uScroll;
        uniform vec4 uRipples[6];
        uniform vec4 uSwells[4];
        varying vec2 vWorld;
        varying vec3 vPosW;
        ${glslNoise}
        ${inkWashGLSL}
        ${WAVE_GLSL}

        void main() {
          float x = vWorld.x;
          float y = wrapP(vWorld.y);

          // 严格《神奈川冲浪里》木版套色色表
          vec3 deepIndigo   = pigmentToLinear(vec3(0.071, 0.196, 0.306)); // #12324E 深靛蓝
          vec3 prussianBlue = pigmentToLinear(vec3(0.098, 0.357, 0.537)); // #195B89 普鲁士蓝
          vec3 lightSeaBlue = pigmentToLinear(vec3(0.380, 0.584, 0.667)); // #6195AA 浅海蓝
          vec3 paleCyan     = pigmentToLinear(vec3(0.663, 0.784, 0.761)); // #A9C8C2 淡青色
          vec3 ivoryWhite   = pigmentToLinear(vec3(0.949, 0.922, 0.843)); // #F2EBD7 象牙白
          vec3 washiGold    = pigmentToLinear(vec3(0.863, 0.761, 0.569)); // #DCC291 古和纸

          float crest, stria;
          float h = ukiyoeWaveField(x, y, uTime, crest, stria);

          // 拖动海浪产生的局部浪花翻涌加成
          float swellBoost = 0.0;
          for (int i = 0; i < 4; i++) {
            vec4 sw = uSwells[i];
            float age = uTime - sw.z;
            if (age < 0.0 || age > 2.4) continue;
            float d = length(vPosW.xz - sw.xy);
            swellBoost = max(swellBoost, (1.0 - smoothstep(0.01, 0.14, d)) * (1.0 - smoothstep(0.3, 2.4, age)));
          }
          crest = clamp(crest + swellBoost * 0.42, 0.0, 1.0);

          // 逐像素梯度计算浪壁斜面
          float eps = 0.004;
          float cDum, sDum;
          float hx = ukiyoeWaveField(x + eps, y, uTime, cDum, sDum);
          float hz = ukiyoeWaveField(x, wrapP(y + eps), uTime, cDum, sDum);
          vec3 n = normalize(vec3(h - hx, eps * 0.65, h - hz));

          float paper = xuanPaper(vPosW.xz * 1.75);
          float grain = mineralGrain(vec2(x * 1.2, y * 0.8));

          // 1. 木版四阶套色（彻底拒绝现代光滑渐变）
          float levelVal = clamp(h / 0.088 + (0.5 - n.z) * 0.18, 0.0, 1.0);
          float banded = woodblockStep(levelVal, 4.0, grain);
          vec3 col = deepIndigo;
          col = mix(col, prussianBlue, smoothstep(0.18, 0.30, banded));
          col = mix(col, lightSeaBlue, smoothstep(0.44, 0.56, banded));
          col = mix(col, paleCyan,     smoothstep(0.70, 0.82, banded));

          // 2. 北斋木刻浪壁弧线条纹（深靛蓝与淡青色交替雕刻筋线）
          float ribDark = smoothstep(0.68, 0.94, stria);
          float ribLight = smoothstep(0.76, 0.96, -stria);
          col = mix(col, deepIndigo * 0.85, ribDark * 0.45 * (1.0 - crest));
          col = mix(col, paleCyan, ribLight * 0.32 * smoothstep(0.25, 0.75, levelVal) * (1.0 - crest));

          // 3. 递归分支“鹰爪形”卷曲浪尖（多频钩状分叉 + 细碎飞溅 + 清晰深靛蓝木刻勾线）
          float ang = y * ${(Math.PI * 2 / PERIOD).toFixed(5)};
          vec2 clawP = vec2(x * 16.0, sin(ang) * 6.0 + cos(ang) * 6.0);
          // 弯钩扭曲产生北斋标志性鹰爪分叉
          vec2 hookWarp = clawP + vec2(sin(clawP.y * 1.8 + x * 24.0) * 0.65, cos(clawP.x * 2.2) * 0.55);
          float clawBranch1 = sin(hookWarp.x * 2.8 + fbm2(hookWarp * 0.85, 2) * 3.2);
          float clawBranch2 = sin(hookWarp.x * 5.8 - hookWarp.y * 2.4 + fbm2(hookWarp * 1.6, 2) * 2.5);
          float claws = clawBranch1 * 0.58 + clawBranch2 * 0.42;

          // 浪花边缘距离场（正值为象牙白浪花内部，0 附近为深靛蓝木刻勾线）
          float foamSDF = crest + claws * 0.24 - 0.56;
          float foamMask = smoothstep(0.0, 0.045, foamSDF);
          // 深靛蓝木刻勾线：严格包裹每一根鹰爪浪尖轮廓
          float woodcutOutline = smoothstep(-0.045, 0.005, foamSDF) * (1.0 - smoothstep(0.012, 0.062, foamSDF));

          // 浪爪内部淡青阴影过渡（增加卷曲厚度，绝非纯白扁平色块）
          float foamShade = smoothstep(0.04, 0.24, foamSDF);
          vec3 foamCol = mix(paleCyan, ivoryWhite, smoothstep(0.15, 0.62, foamShade + grain * 0.25));
          // 浪花内再刻一道细微卷曲墨纹
          float innerCurl = smoothstep(0.74, 0.94, abs(sin(hookWarp.x * 4.2 + hookWarp.y * 1.9))) * smoothstep(0.12, 0.32, foamSDF);
          foamCol = mix(foamCol, deepIndigo, innerCurl * 0.34);

          col = mix(col, foamCol, foamMask);
          col = mix(col, deepIndigo * 0.72, woodcutOutline * 0.88);

          // 4. 浪尖前方细小飞溅水珠（点状象牙白飞沫）
          float sprayZone = smoothstep(-0.22, -0.02, foamSDF) * (1.0 - foamMask);
          vec2 sCell = floor(vec2(x, y) * 76.0);
          vec2 sF = fract(vec2(x, y) * 76.0) - 0.5;
          float drop = (1.0 - smoothstep(0.10, 0.26, length(sF))) * step(0.76, hash21(sCell + floor(uTime * 0.5) * 0.01));
          col = mix(col, ivoryWhite, drop * sprayZone * 0.88);

          // 5. 点击海面产生浮世绘木刻线条扩散水纹
          for (int i = 0; i < 6; i++) {
            vec4 rp = uRipples[i];
            float age = uTime - rp.z;
            if (age < 0.0 || age > 2.6) continue;
            float d = length(vPosW.xz - rp.xy);
            float r1 = exp(-pow((d - age * 0.095) / 0.006, 2.0)) * (1.0 - smoothstep(0.4, 2.6, age));
            float r2 = exp(-pow((d - max(0.0, age - 0.16) * 0.090) / 0.005, 2.0)) * (1.0 - smoothstep(0.5, 2.6, age));
            col = mix(col, deepIndigo * 0.75, r1 * 0.75);
            col = mix(col, ivoryWhite, r2 * 0.82);
          }

          // 6. 古和纸纤维与版画压印肌理
          col = mix(col, washiGold, 0.045);
          col += paper * 0.85 + grain * 0.045;

          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `
    });
    const sea = new Mesh(seaGeo, this.seaMat);
    sea.renderOrder = 1;
    this.scene.add(sea);

    // 2. 松岛礁石 + 朱红鸟居 + 海岸苍松（错落点缀于左右海角，留出中央磅礴主浪）
    const mats = {
      reefDark: createInkMaterial(0x2d485c, { inkHex: 0x0e2236, highlightHex: 0x5c7685, inkStrength: 0.85 }),
      rockLight: createInkMaterial(0xd5bc8c, { inkHex: 0x12324e, highlightHex: 0xe6d4ae, inkStrength: 0.82 }),
      rockShade: createInkMaterial(0xae946a, { inkHex: 0x12324e, highlightHex: 0xcab286, inkStrength: 0.88 }),
      vermilion: createInkMaterial(0xc83e2b, { inkHex: 0x2a1418, highlightHex: 0xe05844, inkStrength: 0.55 }),
      inkDark: createInkMaterial(0x162d42, { inkHex: 0x0c1b29, highlightHex: 0x26425c, inkStrength: 0.72 })
    };

    const isletSpecs = [
      { x: 0.16, y: 0.34, hasTorii: true, seed: 601 },
      { x: 0.84, y: 0.96, hasTorii: true, seed: 602 },
      { x: 0.17, y: 1.62, hasTorii: false, seed: 603 },
      { x: 0.83, y: 2.14, hasTorii: true, seed: 604 }
    ];
    this.islets = [];
    const pineTrees = [];
    const rng = mulberry32(610);
    const pineCols = [0x264b4a, 0x355f58, 0x1d3e42];

    for (const sp of isletSpecs) {
      const g = buildIslet(sp.seed, mats);
      if (sp.hasTorii) {
        const torii = buildTorii(mats);
        torii.position.set(0.004, 0.022, -0.002);
        torii.rotation.y = sp.x < 0.5 ? 0.32 : -0.32;
        g.add(torii);
      }
      this.scene.add(g);
      this.islets.push({ mesh: g, x: sp.x, y: sp.y });

      // 岛上点缀 6 株更饱满的浮世绘苍松
      for (let k = 0; k < 6; k++) {
        pineTrees.push({
          x: sp.x + (rng() - 0.5) * 0.062,
          y: wrap(sp.y + (rng() - 0.5) * 0.058, PERIOD),
          yBase: 0.025,
          size: 1.32 + rng() * 0.55,
          spin: rng() * Math.PI * 2,
          color: new Color(pineCols[k % pineCols.length])
        });
      }
    }
    this.pines = new FoliageSystem(this.scene, pineTrees, {
      style: 'pine',
      seed: 615,
      trunkHex: [0.30, 0.22, 0.14],
      inkHex: [0.07, 0.19, 0.30],
      shadowOpacity: 0.24
    });

    // 3. 2 艘日本木制渔船（随海浪实时起伏摇晃，点击调整航向）
    this.boats = [0.62, 1.72].map((by, idx) => {
      const b = skiff(this.scene, false);
      b.root.scale.setScalar(0.72);
      b.y = by;
      b.x = idx === 0 ? 0.44 : 0.62;
      b.dir = idx === 0 ? 1 : -1;
      b.turnBias = 0;
      return b;
    });

    // 4. 浮世绘木版套色云带
    this.clouds = new CloudSystem(this.scene, quality, 'ukiyoe');

    // 5. 4 只浮世绘木刻感海鸥（象牙白翼 + 深靛蓝翼尖，贴浪滑翔）
    this.seagulls = new BirdSystem(this.scene, 'seagull', {
      count: 4,
      seed: 630,
      scale: 0.58,
      altitude: 0.17,
      shadowTint: 0x0e253a,
      shadowOpacity: 0.12,
      pathFn: (b, t) => {
        const a = t * 0.26 + b.index * 1.55;
        const x = Math.sin(a * 0.85) * 0.30 + (b.index - 1.5) * 0.04;
        const z = Math.cos(a * 0.68) * 0.26;
        // 时而贴近海面，时而跃过浪峰
        const alt = b.baseAlt + Math.sin(a * 1.4 + b.phase) * 0.045;
        return { x, y: Math.max(0.085, alt), z };
      }
    });
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x, ground.z);
    stampSpot(this.swells, ground.x, ground.z, this.elapsed, 1);
  }

  onDrag(ground) {
    this.lastDrag.set(ground.x, ground.z);
    stampSpot(this.swells, ground.x, ground.z, this.elapsed, 1);
  }

  onTap(ground, raycaster) {
    if (this.seagulls.onTap(ground, raycaster)) return;
    const hit = boatAt(this.boats, raycaster);
    if (hit) {
      hit.dir *= -1;
      hit.turnBias = 0.28 * hit.dir;
      hit.tapped = this.elapsed;
      return;
    }
    this.clouds.pulse(new Vector2(ground.x + 0.5, ground.z + 0.5), this.elapsed);
    stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 1);
  }

  onHover(ground, raycaster) {
    return this.seagulls.onHover(ground, raycaster)
      || Boolean(boatAt(this.boats, raycaster))
      || true;
  }

  update(dt) {
    super.update(dt);
    this.scroll = (this.scroll + dt * SPEED) % PERIOD;
    this.seaMat.uniforms.uTime.value = this.elapsed;
    this.seaMat.uniforms.uScroll.value = this.scroll;

    for (const isl of this.islets) {
      const z = groundZ(isl.y, this.scroll);
      isl.mesh.visible = Math.abs(z) < 0.65;
      isl.mesh.position.set(isl.x - 0.5, 0.008, z);
    }

    this.pines.update(this.elapsed, this.scroll);

    this.boats.forEach((b, idx) => {
      b.y = wrap(b.y + dt * 0.025 * b.dir, PERIOD);
      b.turnBias *= Math.exp(-dt * 1.4);
      const z = groundZ(b.y, this.scroll);
      const x = b.x + Math.sin(this.elapsed * 0.5 + idx * 2) * 0.04 + b.turnBias * 0.05;
      const wh = waveHeightJS(x, b.y, this.elapsed);
      b.root.visible = Math.abs(z) < 0.58;
      b.root.position.set(x - 0.5, wh + 0.006, z);
      b.root.rotation.y = (b.dir > 0 ? 0.25 : Math.PI - 0.25) + b.turnBias;
      // 随波浪自然纵摇与横摇
      b.deck.rotation.x = Math.sin(this.elapsed * 2.4 + idx) * 0.14;
      b.deck.rotation.z = Math.cos(this.elapsed * 2.0 + idx) * 0.10;
    });

    this.clouds.update(this.elapsed);
    this.seagulls.update(this.elapsed, dt);
  }
}
