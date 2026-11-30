import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { glslNoise, screenVertex } from '../utils/glslNoise.js';

/**
 * 东方画卷干笔飞白与宣纸渗透边缘遮罩
 * 用不规则手绘飞白、纸纤维断续与轻微墨迹沉积替代机械羽化
 */
export class EdgeMaskSystem extends Mesh {
  constructor(paperHex = 0xf3f0e6) {
    const paper = new Color(paperHex);
    super(new PlaneGeometry(2, 2), new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPaper: { value: paper }
      },
      vertexShader: screenVertex,
      fragmentShader: /* glsl */`
        varying vec2 vScreen;
        uniform vec3 uPaper;
        ${glslNoise}

        float brushEdge(float d, vec2 uv, vec2 axis, float seed) {
          float along = dot(uv, axis);
          float across = dot(uv, vec2(-axis.y, axis.x));
          float macro = fbm2(uv * 8.5 + seed, 3) * 0.026;
          float mid = fbm2(vec2(along * 26.0, across * 54.0) + seed * 1.9, 2) * 0.015;
          // 干笔飞白丝纹：沿边缘方向拉长的干笔断续
          float bristle = (valueNoise(vec2(along * 150.0 + seed * 3.1, across * 24.0)) - 0.5) * 0.014;
          float fiber = (hash21(floor(uv * 320.0 + seed * 5.3)) - 0.5) * 0.004;
          return d + macro + mid + bristle + fiber;
        }

        void main() {
          float d = min(min(vScreen.x, 1.0 - vScreen.x), min(vScreen.y, 1.0 - vScreen.y));
          if (d > 0.075) discard;

          float eL = brushEdge(vScreen.x, vScreen, vec2(0.0, 1.0), 2.1);
          float eR = brushEdge(1.0 - vScreen.x, vScreen, vec2(0.0, 1.0), 9.4);
          float eT = brushEdge(vScreen.y, vScreen, vec2(1.0, 0.0), 6.7);
          float eB = brushEdge(1.0 - vScreen.y, vScreen, vec2(1.0, 0.0), 12.3);
          float edge = min(min(eL, eR), min(eT, eB));

          // 干笔飞白：靠外缘出现细碎宣纸透白
          float dryStreak = valueNoise(vScreen * vec2(110.0, 28.0) + 4.2)
                          * valueNoise(vScreen * vec2(26.0, 120.0) + 1.7);
          float feibai = smoothstep(0.018, 0.048, edge) - (1.0 - smoothstep(0.022, 0.056, edge)) * dryStreak * 0.42;
          float keep = clamp(feibai, 0.0, 1.0) * smoothstep(0.008, 0.022, d);

          // 颜料边缘微弱沉积水痕
          float rimStain = smoothstep(0.010, 0.028, edge) * (1.0 - smoothstep(0.026, 0.048, edge));
          vec3 paperTint = mix(uPaper, uPaper * vec3(0.955, 0.95, 0.935), rimStain * 0.65);

          gl_FragColor = vec4(paperTint, 1.0 - keep);
        }
      `
    }));
    this.frustumCulled = false;
    this.renderOrder = 100;
  }
}
