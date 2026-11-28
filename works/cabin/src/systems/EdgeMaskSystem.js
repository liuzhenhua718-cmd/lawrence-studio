import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { glslNoise, screenVertex } from '../utils/glslNoise.js';

export class EdgeMaskSystem extends Mesh {
  constructor(profile = 'light') {
    const dark = profile === 'dark';
    super(new PlaneGeometry(2, 2), new ShaderMaterial({
      defines: dark ? { DARK_WASH: 1 } : {},
      uniforms: { uBleed: { value: 0 }, uSlate: { value: new Color(0x1f2838) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: screenVertex,
      fragmentShader: /* glsl */`
        varying vec2 vScreen;
        uniform float uBleed;
        uniform vec3 uSlate;
        ${glslNoise}
        // Soft organic deckle-edge watercolor paper mask (no harsh high-frequency bristle spikes!)
        float contour(float d, vec2 uv, float seed) {
          float macro = (fbm2(uv * 11.0 + seed, 3) - .5) * .022;
          float mid   = (fbm2(uv * 34.0 + seed * 2.1, 2) - .5) * .0095;
          float fine  = (valueNoise(uv * 120.0 + seed * 3.7) - .5) * .0032;
          #ifdef DARK_WASH
            return d + macro * .82 + mid * .75 + fine * .55;
          #else
            return d + macro + mid + fine;
          #endif
        }
        void main() {
          float d = min(min(vScreen.x, 1.0 - vScreen.x), min(vScreen.y, 1.0 - vScreen.y));
          if (d > .085) discard;
          float edge = min(
            min(contour(vScreen.x, vScreen, 2.2), contour(1.0 - vScreen.x, vScreen, 9.8)),
            min(contour(vScreen.y, vScreen, 7.0), contour(1.0 - vScreen.y, vScreen, 11.5))
          );
          vec3 paper = pigmentToLinear(vec3(232.0 / 255.0));
          #ifdef DARK_WASH
            float line = .024 + uBleed * .45;
            float ink = smoothstep(line - .007, line + .016, edge);
            float bleed = .26 * smoothstep(line - .014, line + .002, edge) * smoothstep(.002, .012, d);
            gl_FragColor = vec4(mix(paper, uSlate, bleed), 1.0 - ink);
          #else
            float ink = smoothstep(.010, .034, edge) * smoothstep(.001, .009, d);
            gl_FragColor = vec4(paper, 1.0 - ink);
          #endif
        }
      `
    }));
    this.frustumCulled = false;
    this.renderOrder = 20;
    // Disabled paper border so the live 3D world fills 100% of the sculpted airplane cabin window glass
    this.visible = false;
  }
}
