import { Color, Mesh, MultiplyBlending, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { wrap } from '../utils/random.js';

const DRIFT = 0.048;

const PRESETS = {
  jiangnan: [
    { x: 0.13, y: 0.14, width: 0.25, seed: 3.4, strength: 0.92, height: 0.70 },
    { x: 0.87, y: 0.48, width: 0.23, seed: 9.2, strength: 0.90, height: 0.74 },
    { x: 0.49, y: 0.84, width: 0.21, seed: 13.7, strength: 0.78, height: 0.72 },
    { x: 0.11, y: 0.70, width: 0.14, seed: 6.1, strength: 0.84, height: 0.86 }
  ],
  zen: [
    { x: 0.10, y: 0.12, width: 0.20, seed: 2.8, strength: 0.72, height: 0.74 },
    { x: 0.90, y: 0.82, width: 0.21, seed: 11.4, strength: 0.70, height: 0.72 }
  ],
  shanlan: [
    { x: 0.12, y: 0.18, width: 0.29, seed: 4.1, strength: 0.98, height: 0.68 },
    { x: 0.86, y: 0.36, width: 0.27, seed: 8.6, strength: 0.96, height: 0.72 },
    { x: 0.48, y: 0.56, width: 0.25, seed: 12.3, strength: 0.86, height: 0.68 },
    { x: 0.18, y: 0.84, width: 0.24, seed: 15.9, strength: 0.90, height: 0.74 },
    { x: 0.82, y: 0.88, width: 0.22, seed: 6.7, strength: 0.88, height: 0.76 }
  ],
  ukiyoe: [
    { x: 0.12, y: 0.14, width: 0.24, seed: 5.2, strength: 0.88, height: 0.70 },
    { x: 0.88, y: 0.54, width: 0.23, seed: 10.7, strength: 0.90, height: 0.72 },
    { x: 0.44, y: 0.88, width: 0.20, seed: 14.2, strength: 0.80, height: 0.74 }
  ]
};

const STYLES = {
  jiangnan: { lit: 0xfbf8f1, shade: 0xd1dbd7, rim: 0xfffaf0, shadow: [0.76, 0.80, 0.81], opacity: 0.88, edge: 0.026 },
  zen: { lit: 0xfaf6ee, shade: 0xdfd7ca, rim: 0xfffaf2, shadow: [0.84, 0.82, 0.78], opacity: 0.52, edge: 0.032 },
  shanlan: { lit: 0xfdfaf3, shade: 0xc9d8d5, rim: 0xfff6e3, shadow: [0.70, 0.77, 0.78], opacity: 0.94, edge: 0.024 },
  ukiyoe: { lit: 0xfcebd4, shade: 0xd3ad9a, rim: 0xffe2b8, shadow: [0.72, 0.69, 0.74], opacity: 0.78, edge: 0.026 }
};

const LOBES = [
  [[-0.017, -0.025, 0.01], [0.36, 0.31, 0.41]],
  [[-0.247, 0.006, -0.045], [0.244, 0.234, 0.266]],
  [[-0.105, -0.223, 0.038], [0.255, 0.230, 0.325]],
  [[0.174, -0.135, 0.092], [0.292, 0.282, 0.366]],
  [[0.291, 0.055, -0.025], [0.231, 0.224, 0.286]],
  [[0.102, 0.206, -0.077], [0.295, 0.231, 0.271]],
  [[-0.204, 0.199, -0.11], [0.247, 0.218, 0.224]]
];

const vertexShader = /* glsl */`
  uniform vec2 uCenter;
  uniform float uWidth;
  varying vec2 vP, vScreen;
  void main() {
    vP = position.xy * vec2(1.0, -1.0);
    vScreen = uCenter + vP * uWidth;
    gl_Position = vec4(vScreen * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  }
`;

const volumeGLSL = /* glsl */`
  uniform float uTime, uSeed, uHeight;
  uniform int uOctaves;

  float lobe(vec3 q, vec3 center, vec3 axes) {
    vec3 p = (q - center) / axes;
    return 1.0 - dot(p, p);
  }

  float cloudShape(vec3 p) {
    float f = -20.0;
    ${LOBES.map(([center, axes]) => `f = max(f, lobe(p, vec3(${center}), vec3(${axes})));`).join(' ')}
    return f;
  }

  vec2 cloudCoordinates(vec2 p) {
    float a = 0.28 * sin(uSeed);
    vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    q.x += sin(uSeed + q.y * 7.2) * 0.034 + q.y * 0.13;
    return q / vec2(1.14, uHeight);
  }
`;

const cloudFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform float uStrength, uOpacity, uEdge;
  uniform vec3 uLit, uShade, uRim;
  uniform int uSteps;
  uniform vec4 uImpulses[4];
  ${glslNoise}
  ${volumeGLSL}

  void main() {
    if (dot(vP, vP) > 0.47) discard;
    vec2 p = cloudCoordinates(vP);
    if (dot(p, p) > 0.40) discard;

    float impulseCut = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 impulse = uImpulses[i];
      float age = uTime - impulse.z;
      if (age < 0.0 || age > 2.2) continue;
      float d = length(vScreen - impulse.xy - vec2(0.0, ${DRIFT} * age));
      float radius = 0.012 + 0.068 * age;
      float pulse = 1.0 - smoothstep(0.004, 0.026, abs(d - radius));
      float center = (1.0 - smoothstep(0.0, radius + 0.02, d)) * 0.85;
      impulseCut = max(impulseCut, max(center, pulse * 0.62) * (1.0 - smoothstep(0.25, 2.2, age)));
    }
    float cut = impulseCut * 1.25;

    float dt = 0.99 / float(uSteps);
    float alpha = 0.0;
    vec3 color = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      if (i >= uSteps) break;
      float z = 0.50 - (float(i) + 0.5) * dt;
      vec3 q = vec3(p, z);
      float shape = cloudShape(q);
      if (shape < -0.36) continue;
      vec3 seed = vec3(uSeed * 7.6, 1.1, uTime * 0.13);
      float turbulence = fbm3(q * 8.5 + seed, uOctaves);
      float density = smoothstep(-0.38, 0.22, shape + turbulence * 0.74 - cut);
      if (density < 0.001) continue;
      float litNeighbor = cloudShape(q + vec3(-0.091, -0.093, 0.11));
      float shade = clamp(0.54 + 1.05 * (shape - litNeighbor) + z * 0.46 - dot(p, vec2(0.50, 0.53)) + turbulence * 0.50, 0.0, 1.0);
      vec3 pigment = mix(uShade, uLit, shade);
      float silver = (1.0 - smoothstep(0.15, 0.82, density)) * smoothstep(0.30, 0.86, shade);
      pigment = mix(pigment, uRim, clamp(silver * 0.58, 0.0, 1.0));
      float amount = (1.0 - exp(-density * dt * 7.5 * uStrength)) * (1.0 - alpha);
      color += pigment * amount;
      alpha += amount;
      if (alpha > 0.979) break;
    }

    float border = min(min(vScreen.x, 1.0 - vScreen.x), min(vScreen.y, 1.0 - vScreen.y));
    float fringe = smoothstep(uEdge * 0.27, uEdge, border) * (1.0 - smoothstep(0.288, 0.347, dot(p, p)));
    if (alpha * fringe < 0.001) discard;
    vec3 pigment = color / max(alpha, 0.001);
    gl_FragColor = vec4(pigment, min(1.0, alpha) * fringe * uOpacity);
  }
`;

const shadowFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform vec3 uShadowTint;
  uniform vec4 uImpulses[4];
  ${glslNoise}
  ${volumeGLSL}

  void main() {
    vec2 p = cloudCoordinates(vP * 0.90);
    if (dot(p, p) > 0.43) discard;
    float form = cloudShape(vec3(p, -0.05));
    float cut = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 impulse = uImpulses[i];
      float age = uTime - impulse.z;
      if (age < 0.0 || age > 2.2) continue;
      float d = length(vScreen - vec2(0.045, 0.060) - impulse.xy - vec2(0.0, ${DRIFT} * age));
      float radius = 0.02 + 0.065 * age;
      cut = max(cut, (1.0 - smoothstep(0.0, radius, d)) * (1.0 - smoothstep(0.25, 2.2, age)));
    }
    float feather = smoothstep(-0.48, 0.52, form) * (0.86 + 0.14 * valueNoise(p * 9.0 + uSeed)) * (1.0 - cut * 0.8);
    vec3 tint = mix(vec3(1.0), uShadowTint, feather);
    gl_FragColor = vec4(tint, 1.0);
  }
`;

export class CloudSystem {
  constructor(scene, quality, world = 'jiangnan', options = {}) {
    const style = { ...(STYLES[world] ?? STYLES.jiangnan), ...options };
    this.tint = new Color(style.lit);
    this.opacity = style.opacity ?? 0.88;
    this.drift = options.drift ?? DRIFT;
    this.impulses = Array.from({ length: 4 }, () => new Vector4(-4, -4, -30, 0));
    this.impulseWrite = 0;
    this.geometry = new PlaneGeometry(1.46, 1.46);
    const list = options.clouds ?? PRESETS[world] ?? PRESETS.jiangnan;

    this.clouds = list.map((entry) => {
      const center = new Vector2();
      const shadowCenter = new Vector2();
      const common = {
        uTime: { value: 0 },
        uSeed: { value: entry.seed },
        uOctaves: { value: quality.cloudOctaves ?? 3 },
        uHeight: { value: entry.height ?? 0.74 }
      };
      const material = new ShaderMaterial({
        uniforms: {
          ...common,
          uCenter: { value: center },
          uWidth: { value: entry.width },
          uStrength: { value: entry.strength },
          uSteps: { value: quality.cloudSteps ?? 6 },
          uImpulses: { value: this.impulses },
          uLit: { value: this.tint },
          uShade: { value: new Color(style.shade) },
          uRim: { value: new Color(style.rim) },
          uOpacity: { value: this.opacity },
          uEdge: { value: style.edge ?? 0.026 }
        },
        vertexShader,
        fragmentShader: cloudFragment,
        transparent: true,
        depthTest: false,
        depthWrite: false
      });
      const shadowMaterial = new ShaderMaterial({
        uniforms: {
          ...common,
          uCenter: { value: shadowCenter },
          uWidth: { value: entry.width * 1.13 },
          uImpulses: { value: this.impulses },
          uShadowTint: { value: new Vector3(...style.shadow) }
        },
        vertexShader,
        fragmentShader: shadowFragment,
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
      shadow.renderOrder = 12;
      scene.add(shadow, cloud);
      return { ...entry, center, shadowCenter, common };
    });
  }

  update(time) {
    for (const cloud of this.clouds) {
      const gutter = cloud.width * 0.81 + 0.07;
      const y = wrap(cloud.y + time * this.drift + gutter, 1 + 2 * gutter) - gutter;
      const x = cloud.x + 0.022 * Math.sin(time * 0.22 + cloud.seed) - 0.022 * Math.sin(cloud.seed);
      cloud.center.set(x, y);
      cloud.shadowCenter.set(x + 0.045, y + 0.060);
      cloud.common.uTime.value = time;
    }
  }

  sampleDensity(screen) {
    let transmission = 1;
    for (const { center, width, seed, strength, height = 0.74 } of this.clouds) {
      const x = (screen.x - center.x) / width;
      const y = (screen.y - center.y) / width;
      if (x * x + y * y > 0.44) continue;
      const angle = 0.28 * Math.sin(seed);
      const v = Math.cos(angle) * y + Math.sin(angle) * x;
      const qy = v / height;
      const qx = (Math.cos(angle) * x - Math.sin(angle) * y + 0.034 * Math.sin(seed + v * 7.2) + v * 0.13) / 1.14;
      let form = -1;
      for (const [[lx, ly, lz], [rx, ry, rz]] of LOBES) {
        form = Math.max(form, 1 - ((qx - lx) / rx) ** 2 - ((qy - ly) / ry) ** 2 - ((-0.025 - lz) / rz) ** 2);
      }
      const t = Math.max(0, Math.min(1, (form + 0.18) / 0.96));
      transmission *= 1 - t * t * (3 - 2 * t) * Math.min(1, strength) * this.opacity;
    }
    return 1 - transmission;
  }

  hit(screen) {
    return this.sampleDensity(screen) > 0.30 * this.opacity;
  }

  disperse(screen, time) {
    this.impulses[this.impulseWrite].set(screen.x, screen.y, time, 1);
    this.impulseWrite = (this.impulseWrite + 1) % this.impulses.length;
  }
}
