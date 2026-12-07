import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { glslNoise, screenVertex } from '../utils/glslNoise.js';

/**
 * Authentic Kawase Hasui Shin-Hanga Print Border for STATE 03 (入画):
 * Warm antique textured washi margin + crisp hand-printed dark sumi keyblock inner hairline
 * with subtle organic woodblock ink wobble (NO fuzzy airbrushed blue-grey blur!).
 */
export class EdgeMaskSystem extends Mesh {
  constructor(paperHex = 0xf1e8d4) {
    const paper = new Color(paperHex);
    super(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: {
          uPaper: { value: paper },
          uOpacity: { value: 0.0 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: screenVertex,
        fragmentShader: /* glsl */`
          varying vec2 vScreen;
          uniform vec3 uPaper;
          uniform float uOpacity;
          ${glslNoise}
          void main() {
            if (uOpacity <= 0.001) discard;
            vec2 p = vScreen * 2.0 - 1.0;
            float d = max(abs(p.x), abs(p.y));
            // Subtle handmade woodblock registration wobble (~0.0025)
            float wobble = (valueNoise(vScreen * 48.0) - 0.5) * 0.0032
                         + (valueNoise(vScreen * 165.0) - 0.5) * 0.0014;
            float dw = d + wobble;

            // Crisp dark sumi-ink keyblock border frame (exact Hasui print framing!)
            float keyInner = 0.946;
            float keyOuter = 0.954;
            float marginMask = smoothstep(keyOuter - 0.0015, keyOuter + 0.0015, dw);
            float keyLine = smoothstep(keyInner - 0.0018, keyInner + 0.0012, dw) * (1.0 - marginMask);

            // Subtle warm antique washi fiber texture on outer print margin
            float paperGrain = (valueNoise(vScreen * vec2(32.0, 190.0)) - 0.5) * 0.025
                             + (valueNoise(vScreen * 95.0) - 0.5) * 0.015;
            vec3 marginCol = uPaper + vec3(paperGrain);
            vec3 inkCol = vec3(0.025, 0.040, 0.048); // Deep linear sumi ink

            float a = clamp(marginMask + keyLine * 0.92, 0.0, 1.0) * uOpacity;
            if (a <= 0.002) discard;
            vec3 col = mix(inkCol, marginCol, marginMask / max(marginMask + keyLine, 0.0001));
            gl_FragColor = vec4(col, a);
            #include <colorspace_fragment>
          }
        `,
      })
    );
    this.renderOrder = 999;
    this.frustumCulled = false;
  }

  setOpacity(v) {
    this.material.uniforms.uOpacity.value = v;
  }
}
