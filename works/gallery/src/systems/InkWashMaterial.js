import { Color, DoubleSide, FrontSide, ShaderMaterial } from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { SUN } from '../worlds/BaseWorld.js';

/**
 * 东方绘画 NPR 水墨材质共享 GLSL 库
 * 包含宣纸纤维、墨缘沉积、干笔飞白、披麻皴/斧劈皴、矿物颜料颗粒、木版套色色阶
 */
export const inkWashGLSL = /* glsl */`
// 宣纸 / 古绢纤维纹理
float xuanPaper(vec2 p) {
  float longFiber = valueNoise(p * vec2(24.0, 170.0)) - 0.5;
  float crossFiber = valueNoise(p * vec2(125.0, 32.0)) - 0.5;
  float wash = valueNoise(p * 9.0) - 0.5;
  return longFiber * 0.017 + crossFiber * 0.007 + wash * 0.013;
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
  map = null,
  opacity = 1,
  bandedLight = 1.0,
  contourScale = 1.0,
  fadeStrength = 0.0,
  paperHex = null
} = {}) {
  const base = new Color(hex);
  const inkCol = new Color(inkHex);
  const paper = new Color(paperHex ?? 0xf6f1e4);
  const hi = highlightHex !== null ? new Color(highlightHex) : base.clone().lerp(new Color(0xf6f1e4), 0.20);
  return new ShaderMaterial({
    defines: map ? { USE_INK_MAP: 1 } : {},
    transparent: opacity < 1,
    side: doubleSide ? DoubleSide : FrontSide,
    uniforms: {
      uMap: { value: map },
      uBase: { value: base },
      uInk: { value: inkCol },
      uHi: { value: hi },
      uPaper: { value: paper },
      uSun: { value: SUN.clone() },
      uInkStrength: { value: inkStrength },
      uPaperStrength: { value: paperStrength },
      uRoofTiles: { value: roofTiles },
      uOpacity: { value: opacity },
      uBandedLight: { value: bandedLight },
      uContourScale: { value: contourScale },
      uFadeStrength: { value: fadeStrength }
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
        vNormalW = (normalMatrix * normal) * mat3(viewMatrix);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocal;
      varying vec2 vUv;
      #ifdef USE_INK_MAP
      uniform sampler2D uMap;
      #endif
      uniform vec3 uBase, uInk, uHi, uSun, uPaper;
      uniform float uInkStrength, uPaperStrength, uRoofTiles, uOpacity;
      uniform float uBandedLight, uContourScale, uFadeStrength;
      ${glslNoise}
      ${inkWashGLSL}

      void main() {
        vec3 n = normalize(vNormalW);
        if (!gl_FrontFacing) n = -n;
        float ndl = dot(n, normalize(uSun));
        vec2 brushPos = vLocal.xz + vLocal.y * vec2(0.61, 0.83);
        float wash = (valueNoise(brushPos * 24.0) - 0.5) * 0.15
                   + (valueNoise(brushPos * 67.0) - 0.5) * 0.05;
        float tone = ndl + wash;
        // 笔触扰动随物体移动，套色锐度提高时仍保留像素级过渡。
        float bandWidth = max(0.002, min(fwidth(tone) * 0.5, 0.13));
        bandWidth = max(bandWidth, 0.085 / max(uBandedLight, 0.25));
        float midtone = smoothstep(-0.14 - bandWidth, -0.14 + bandWidth, tone);
        float sunlight = smoothstep(0.56 - bandWidth, 0.56 + bandWidth, tone);
        vec3 shadow = mix(uBase * 0.67, uInk, 0.34);
        vec3 col = mix(mix(shadow, uBase, midtone), uHi, sunlight * 0.65);

        // 精细中式瓦垄与椽线（仅在屋顶材质启用）
        if (uRoofTiles > 0.5) {
          float ridgeLine = abs(sin((vLocal.x * 165.0 + vLocal.z * 165.0) * 1.0));
          float rib = smoothstep(0.76, 0.96, ridgeLine);
          float row = smoothstep(0.84, 0.97, abs(sin(vLocal.y * 220.0 + vLocal.z * 85.0)));
          col = mix(col, uInk, (rib * 0.24 + row * 0.18) * uInkStrength);
        }

        #ifdef USE_INK_MAP
        col *= texture2D(uMap, vUv).rgb;
        #endif

        // 阴面湿墨沿折线聚集，受光边缘露出断续的飞白。
        vec3 viewDir = isOrthographic ? vec3(0.0, 0.0, 1.0) * mat3(viewMatrix)
                                      : normalize(cameraPosition - vPosW);
        float rim = 1.0 - abs(dot(n, viewDir));
        float wet = 1.0 - smoothstep(-0.28, 0.55, tone);
        float skip = dryBrush(brushPos, vec2(0.8, 0.6), 240.0, 0.67);
        float edge = smoothstep(mix(0.77, 0.57, wet) + wash, 0.94, rim);
        float pooling = inkPooling(-0.14 - tone, 0.19) * (0.55 + 0.45 * skip);
        float stroke = edge * mix(0.08 + 0.42 * (1.0 - skip), 1.0, wet) + 0.23 * pooling;
        float outline = clamp(stroke * uInkStrength * uContourScale, 0.0, 1.0);
        col = mix(col, uInk, outline);

        col += xuanPaper(brushPos * 1.6) * uPaperStrength;

        if (uFadeStrength > 0.0) {
          float edgeDistance = length(vPosW.xz * vec2(1.0, 0.88));
          float distanceWash = smoothstep(0.24, 0.84, edgeDistance + wash * 0.16);
          float lowHaze = 1.0 - smoothstep(0.01, 0.35, vPosW.y);
          float fade = distanceWash * mix(0.55, 1.0, lowHaze) * uFadeStrength;
          col = mix(col, uPaper, clamp(fade, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });
}
