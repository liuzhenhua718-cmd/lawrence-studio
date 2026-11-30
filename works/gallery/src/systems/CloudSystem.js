import { Color, Mesh, MultiplyBlending, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { wrap } from '../utils/random.js';

const DRIFT = 0.028;

/**
 * 东方烟岚与浮世绘云带系统
 * - 中国风三卷（jiangnan / garden / shanlan）：取消西式棉花团，改为水平舒展的淡墨烟岚、山谷薄雾与宣纸留白云带
 * - 浮世绘卷（ukiyoe）：带木版套色色阶与靛蓝细勾边的传统浮世绘云带
 */
const PRESETS = {
  jiangnan: [
    { x: 0.22, y: 0.20, w: 0.54, h: 0.24, seed: 3.1, strength: 0.66, drift: 0.022, tilt: 0.22 },
    { x: 0.78, y: 0.54, w: 0.52, h: 0.23, seed: 8.7, strength: 0.62, drift: 0.019, tilt: -0.20 },
    { x: 0.34, y: 0.85, w: 0.48, h: 0.22, seed: 13.4, strength: 0.56, drift: 0.024, tilt: 0.16 }
  ],
  garden: [
    { x: 0.16, y: 0.16, w: 0.44, h: 0.20, seed: 2.4, strength: 0.42, drift: 0.015, tilt: 0.18 },
    { x: 0.84, y: 0.82, w: 0.46, h: 0.20, seed: 11.2, strength: 0.40, drift: 0.017, tilt: -0.18 }
  ],
  shanlan: [
    { x: 0.22, y: 0.22, w: 0.58, h: 0.28, seed: 4.3, strength: 0.72, drift: 0.020, tilt: 0.24 },
    { x: 0.76, y: 0.48, w: 0.56, h: 0.27, seed: 9.1, strength: 0.68, drift: 0.018, tilt: -0.22 },
    { x: 0.42, y: 0.74, w: 0.58, h: 0.26, seed: 14.6, strength: 0.62, drift: 0.022, tilt: 0.18 }
  ],
  ukiyoe: [
    { x: 0.20, y: 0.13, w: 0.46, h: 0.15, seed: 5.2, strength: 0.86, drift: 0.020, tilt: 0.06 },
    { x: 0.82, y: 0.48, w: 0.42, h: 0.14, seed: 10.7, strength: 0.82, drift: 0.018, tilt: -0.05 },
    { x: 0.36, y: 0.89, w: 0.44, h: 0.14, seed: 14.2, strength: 0.78, drift: 0.022, tilt: 0.04 }
  ]
};

const STYLES = {
  jiangnan: {
    mode: 'ink',
    lit: 0xf4f1e6,
    shade: 0xd4dad5,
    shadow: [0.88, 0.90, 0.90],
    opacity: 0.62
  },
  garden: {
    mode: 'ink',
    lit: 0xf5f0e2,
    shade: 0xe2dac8,
    shadow: [0.91, 0.89, 0.86],
    opacity: 0.46
  },
  shanlan: {
    mode: 'ink',
    lit: 0xf5efe0,
    shade: 0xd8d6c6,
    shadow: [0.85, 0.88, 0.86],
    opacity: 0.64
  },
  ukiyoe: {
    mode: 'ukiyoe',
    lit: 0xf2ebd7,
    shade: 0xdcc291,
    outline: 0x2c4b66,
    shadow: [0.80, 0.80, 0.82],
    opacity: 0.86
  }
};

const vertexShader = /* glsl */`
  uniform vec2 uCenter;
  uniform vec2 uSize;
  varying vec2 vP, vScreen;
  void main() {
    vP = position.xy * vec2(1.0, -1.0);
    vScreen = uCenter + vP * uSize;
    gl_Position = vec4(vScreen * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  }
`;

const inkMistFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform float uTime, uSeed, uStrength, uOpacity, uDrift, uTilt;
  uniform vec3 uLit, uShade;
  uniform vec4 uImpulses[4];
  ${glslNoise}

  void main() {
    vec2 p = vP * 2.0;
    if (abs(p.x) > 1.0 || abs(p.y) > 1.0) discard;

    // 缓慢柔和的拨云散雾脉冲（持续 3.8 秒）
    float cut = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 imp = uImpulses[i];
      float age = uTime - imp.z;
      if (age < 0.0 || age > 3.8) continue;
      float d = length(vScreen - imp.xy - vec2(0.0, uDrift * age));
      float r = 0.032 + 0.088 * smoothstep(0.0, 1.2, age);
      float hold = 1.0 - smoothstep(1.1, 3.8, age);
      float clear = (1.0 - smoothstep(r * 0.20, r * 1.50, d)) * hold;
      cut = max(cut, clear * 1.18);
    }

    // 斜向轻柔飘绕的山谷氤氲薄雾（低频柔和 FBM，彻底消除电子扫描拉丝）
    float c = cos(uTilt), s = sin(uTilt);
    vec2 rp = mat2(c, -s, s, c) * p;
    vec2 flow = vec2(rp.x * 1.35 + uTime * 0.035 + uSeed, rp.y * 1.95 - uTime * 0.012);
    float n1 = fbm2(flow * 1.15, 2);
    float n2 = fbm2(flow * 2.05 + vec2(3.4, -1.9), 2);
    float softCloud = n1 * 0.68 + n2 * 0.32;

    // 极大边缘羽化椭圆包络
    float radial = length(vec2(rp.x * 0.92, (rp.y + sin(rp.x * 2.2 + uSeed) * 0.16) * 1.18));
    float env = pow(clamp(1.0 - smoothstep(0.10, 0.96, radial), 0.0, 1.0), 1.45);

    float mist = smoothstep(-0.28, 0.68, softCloud * 0.55 + env * 0.82 - 0.24 - cut * 0.85);
    float alpha = clamp(mist * env * uStrength * uOpacity, 0.0, 0.72);

    float border = min(min(vScreen.x, 1.0 - vScreen.x), min(vScreen.y, 1.0 - vScreen.y));
    alpha *= smoothstep(0.010, 0.055, border);
    if (alpha < 0.004) discard;

    float inkGrad = smoothstep(-0.55, 0.60, rp.y - softCloud * 0.25);
    vec3 col = mix(uLit, uShade, inkGrad * 0.45);
    gl_FragColor = vec4(col, alpha);
  }
`;

const ukiyoeCloudFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform float uTime, uSeed, uStrength, uOpacity, uDrift;
  uniform vec3 uLit, uShade, uOutline;
  uniform vec4 uImpulses[4];
  ${glslNoise}

  void main() {
    vec2 p = vP * 2.0;
    if (abs(p.x) > 1.0 || abs(p.y) > 1.0) discard;

    float cut = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 imp = uImpulses[i];
      float age = uTime - imp.z;
      if (age < 0.0 || age > 3.2) continue;
      float d = length(vScreen - imp.xy - vec2(0.0, uDrift * age));
      float r = 0.022 + 0.07 * age;
      cut = max(cut, (1.0 - smoothstep(0.0, r, d)) * (1.0 - smoothstep(0.8, 3.2, age)));
    }

    // 浮世绘层云：收紧径向包络确保云体 100% 闭合在 Plane 内，彻底消除矩形直角裁切边
    float lobe = sin(p.x * 5.8 + uSeed) * 0.11 + sin(p.x * 11.5 - uSeed * 1.7) * 0.05;
    float radial = length(vec2(p.x * 1.38, (p.y + lobe) * 1.72));
    float shape = 1.0 - radial + fbm2(p * 3.4 + uSeed, 2) * 0.14 - cut * 0.85;
    // 在接近 Plane 边界前强制平滑归零，绝不碰边
    float safeBox = (1.0 - smoothstep(0.76, 0.96, abs(p.x))) * (1.0 - smoothstep(0.74, 0.95, abs(p.y)));
    shape = mix(-0.25, shape, safeBox);
    if (shape < 0.02) discard;

    float border = min(min(vScreen.x, 1.0 - vScreen.x), min(vScreen.y, 1.0 - vScreen.y));
    float mask = smoothstep(0.02, 0.06, shape) * smoothstep(0.008, 0.036, border);

    // 木版两阶套色
    float band = smoothstep(0.24, 0.30, shape - p.y * 0.22);
    vec3 col = mix(uShade, uLit, band);
    // 细木刻描边
    float edgeLine = smoothstep(0.02, 0.055, shape) * (1.0 - smoothstep(0.055, 0.095, shape));
    col = mix(col, uOutline, edgeLine * 0.55);
    col += (hash21(floor(vScreen * 900.0)) - 0.5) * 0.035;

    gl_FragColor = vec4(col, mask * uStrength * uOpacity);
  }
`;

const mistShadowFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform float uTime, uSeed, uDrift;
  uniform vec3 uShadowTint;
  uniform vec4 uImpulses[4];
  ${glslNoise}

  void main() {
    vec2 p = vP * 2.0;
    if (abs(p.x) > 1.0 || abs(p.y) > 1.0) discard;
    float cut = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 imp = uImpulses[i];
      float age = uTime - imp.z;
      if (age < 0.0 || age > 3.8) continue;
      float d = length(vScreen - vec2(0.03, 0.04) - imp.xy - vec2(0.0, uDrift * age));
      float r = 0.03 + 0.075 * smoothstep(0.0, 1.2, age);
      cut = max(cut, (1.0 - smoothstep(0.0, r * 1.4, d)) * (1.0 - smoothstep(1.1, 3.8, age)));
    }
    float env = (1.0 - smoothstep(0.25, 0.96, abs(p.x))) * (1.0 - smoothstep(0.15, 0.94, abs(p.y)));
    float n = 0.65 + 0.35 * fbm2(vec2(p.x * 2.0 + uSeed, p.y * 3.8), 2);
    float feather = clamp(env * n * (1.0 - cut * 0.9), 0.0, 1.0);
    gl_FragColor = vec4(mix(vec3(1.0), uShadowTint, feather * 0.58), 1.0);
  }
`;

export class CloudSystem {
  constructor(scene, quality, world = 'jiangnan', options = {}) {
    const style = { ...(STYLES[world] ?? STYLES.jiangnan), ...options };
    this.impulses = Array.from({ length: 4 }, () => new Vector4(-4, -4, -30, 0));
    this.impulseWrite = 0;
    this.geometry = new PlaneGeometry(1.0, 1.0);
    const list = options.clouds ?? PRESETS[world] ?? PRESETS.jiangnan;
    const isUkiyoe = style.mode === 'ukiyoe';

    this.clouds = list.map((entry) => {
      const center = new Vector2();
      const shadowCenter = new Vector2();
      const drift = entry.drift ?? options.drift ?? DRIFT;
      const common = {
        uTime: { value: 0 },
        uSeed: { value: entry.seed },
        uDrift: { value: drift },
        uTilt: { value: entry.tilt ?? 0 }
      };
      const material = new ShaderMaterial({
        uniforms: {
          ...common,
          uCenter: { value: center },
          uSize: { value: new Vector2(entry.w, entry.h) },
          uStrength: { value: entry.strength },
          uOpacity: { value: style.opacity },
          uImpulses: { value: this.impulses },
          uLit: { value: new Color(style.lit) },
          uShade: { value: new Color(style.shade) },
          uOutline: { value: new Color(style.outline ?? 0x2c4b66) }
        },
        vertexShader,
        fragmentShader: isUkiyoe ? ukiyoeCloudFragment : inkMistFragment,
        transparent: true,
        depthTest: false,
        depthWrite: false
      });

      const shadowMaterial = new ShaderMaterial({
        uniforms: {
          ...common,
          uCenter: { value: shadowCenter },
          uSize: { value: new Vector2(entry.w * 1.06, entry.h * 1.08) },
          uImpulses: { value: this.impulses },
          uShadowTint: { value: new Vector3(...style.shadow) }
        },
        vertexShader,
        fragmentShader: mistShadowFragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: MultiplyBlending,
        premultipliedAlpha: true
      });

      const cloud = new Mesh(this.geometry, material);
      const shadow = new Mesh(this.geometry, shadowMaterial);
      cloud.frustumCulled = shadow.frustumCulled = false;
      cloud.renderOrder = 30;
      shadow.renderOrder = 10;
      scene.add(shadow, cloud);
      return { ...entry, drift, center, shadowCenter, common };
    });
  }

  update(time) {
    for (const cloud of this.clouds) {
      const gutter = cloud.h * 0.65 + 0.08;
      const y = wrap(cloud.y + time * cloud.drift + gutter, 1 + 2 * gutter) - gutter;
      const x = cloud.x + 0.032 * Math.sin(time * 0.16 + cloud.seed) - 0.032 * Math.sin(cloud.seed);
      cloud.center.set(x, y);
      cloud.shadowCenter.set(x + 0.028, y + 0.038);
      cloud.common.uTime.value = time;
    }
  }

  sampleDensity(screen) {
    let hit = 0;
    for (const { center, w, h, strength } of this.clouds) {
      const dx = (screen.x - center.x) / (w * 0.5);
      const dy = (screen.y - center.y) / (h * 0.5);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
        hit = Math.max(hit, (1 - dx * dx) * (1 - dy * dy) * strength);
      }
    }
    return hit;
  }

  pulse(screen, time) {
    if (this.sampleDensity(screen) <= 0.06) return false;
    this.impulses[this.impulseWrite].set(screen.x, screen.y, time, 1);
    this.impulseWrite = (this.impulseWrite + 1) % this.impulses.length;
    return true;
  }
}
