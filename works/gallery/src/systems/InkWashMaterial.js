import { Color, DoubleSide, ShaderMaterial, Vector3 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { SUN } from '../worlds/BaseWorld.js';

/**
 * 东方绘画 NPR 水墨材质共享 GLSL 库
 * 包含宣纸纤维、墨缘沉积、干笔飞白、披麻皴/斧劈皴、矿物颜料颗粒、木版套色色阶
 */
export const inkWashGLSL = /* glsl */`
// 宣纸 / 古绢纤维纹理
float xuanPaper(vec2 p) {
  float tooth = hash21(floor(p * 1450.0)) - 0.5;
  float longFiber = valueNoise(p * vec2(280.0, 1680.0)) - 0.5;
  float crossFiber = valueNoise(p * vec2(1520.0, 310.0)) - 0.5;
  return tooth * 0.036 + longFiber * 0.032 + crossFiber * 0.022;
}

// 矿物颜料微颗粒（石青、石绿、赭石沉积）
float mineralGrain(vec2 p) {
  float coarse = valueNoise(p * 420.0) - 0.5;
  float fine = hash21(floor(p * 2100.0)) - 0.5;
  float clump = smoothstep(0.25, 0.85, fbm2(p * 48.0, 2));
  return (coarse * 0.55 + fine * 0.45) * (0.45 + 0.55 * clump);
}

// 干笔飞白笔触（沿 dir 方向拉长的毛笔飞白）
float dryBrush(vec2 p, vec2 dir, float scale, float density) {
  vec2 perp = vec2(-dir.y, dir.x);
  float u = dot(p, dir) * scale * 0.24;
  float v = dot(p, perp) * scale;
  float bristle = valueNoise(vec2(u, v)) * 0.65 + valueNoise(vec2(u * 2.1, v * 2.7)) * 0.35;
  return smoothstep(1.0 - density, 1.0 - density * 0.28, bristle);
}

// 传统山水披麻皴 / 斧劈皴程序化近似
float pimaCun(vec2 p, vec2 flowDir, float freq) {
  vec2 perp = vec2(-flowDir.y, flowDir.x);
  vec2 warped = p + 0.018 * vec2(fbm2(p * 18.0, 2), fbm2(p * 18.0 + 7.3, 2));
  float u = dot(warped, flowDir) * freq * 0.28;
  float v = dot(warped, perp) * freq;
  float line1 = 1.0 - abs(simplex2(vec2(u, v)));
  float line2 = 1.0 - abs(simplex2(vec2(u * 1.9 + 3.1, v * 1.8 - 2.4)));
  return pow(clamp(line1 * 0.65 + line2 * 0.35, 0.0, 1.0), 2.4);
}

// 墨色边缘沉积（水彩/水墨边界浓度加深）
float inkPooling(float mask, float width) {
  float inner = smoothstep(0.0, width, mask);
  float rim = smoothstep(0.0, width * 0.65, mask) * (1.0 - smoothstep(width * 0.45, width * 1.35, mask));
  return clamp(rim, 0.0, 1.0) * inner;
}

// 浮世绘木版套色分阶（带微弱纸纹扰动避免电子感）
float woodblockStep(float v, float levels, float jitter) {
  float q = v * levels + jitter * 0.16;
  float i = floor(q);
  float f = smoothstep(0.42, 0.58, fract(q));
  return (i + f) / levels;
}
`;

/**
 * 东方绘画 NPR 3D 物体材质（建筑、瓦顶、桥梁、山石、亭台、舟楫）
 * 具有清晰墨线轮廓、手绘水墨明暗阶、宣纸纤维、无塑料高光
 */
export function createInkMaterial(hex, {
  inkHex = 0x262a28,
  highlightHex = null,
  inkStrength = 0.48,
  paperStrength = 0.09,
  roofTiles = 0,
  doubleSide = false,
  opacity = 1
} = {}) {
  const base = new Color(hex);
  const inkCol = new Color(inkHex);
  const hi = highlightHex ? new Color(highlightHex) : base.clone().lerp(new Color(0xf6f1e4), 0.24);
  return new ShaderMaterial({
    transparent: opacity < 1,
    side: doubleSide ? DoubleSide : undefined,
    uniforms: {
      uBase: { value: base },
      uInk: { value: inkCol },
      uHi: { value: hi },
      uSun: { value: SUN.clone() },
      uInkStrength: { value: inkStrength },
      uPaperStrength: { value: paperStrength },
      uRoofTiles: { value: roofTiles },
      uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */`
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vLocal = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocal;
      varying vec2 vUv;
      uniform vec3 uBase, uInk, uHi, uSun;
      uniform float uInkStrength, uPaperStrength, uRoofTiles, uOpacity;
      ${glslNoise}
      ${inkWashGLSL}

      void main() {
        vec3 n = normalize(vNormalW);
        float ndl = dot(n, normalize(uSun));
        // 水墨明暗：偏柔和的二阶半调，避免现代 PBR 塑料感
        float wash = fbm2(vPosW.xz * 42.0 + vPosW.y * 19.0, 2) * 0.14;
        float lit = smoothstep(-0.35, 0.85, ndl + wash);
        vec3 col = mix(mix(uBase * 0.68, uInk, 0.28), uBase, smoothstep(0.0, 0.58, lit));
        col = mix(col, uHi, smoothstep(0.62, 1.0, lit) * 0.36);

        // 精细中式瓦垄与椽线（仅在屋顶材质启用）
        if (uRoofTiles > 0.5) {
          float ridgeLine = abs(sin((vLocal.x * 165.0 + vLocal.z * 165.0) * 1.0));
          float rib = smoothstep(0.76, 0.96, ridgeLine);
          float row = smoothstep(0.84, 0.97, abs(sin(vLocal.y * 220.0 + vLocal.z * 85.0)));
          col = mix(col, uInk, (rib * 0.24 + row * 0.18) * uInkStrength);
        }

        // 墨线轮廓（基于视角法线夹角 + UV 边缘微勾）
        vec3 viewDir = normalize(vec3(0.06, 0.96, 0.26));
        float rim = 1.0 - abs(dot(n, viewDir));
        float outline = smoothstep(0.56, 0.84, rim) * uInkStrength;
        col = mix(col, uInk, outline);

        // 宣纸纹理与水墨颗粒
        float grain = xuanPaper(vPosW.xz * 1.6 + vLocal.xy * 0.4);
        col += grain * uPaperStrength;

        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });
}
