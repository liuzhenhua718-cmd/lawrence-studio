import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { glslNoise, screenVertex } from '../utils/glslNoise.js';

export class EdgeMaskSystem extends Mesh {
  constructor() {
    super(new PlaneGeometry(2, 2), new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: screenVertex,
      fragmentShader: /* glsl */`
        varying vec2 vScreen;
        ${glslNoise}
        float contour(float d, vec2 uv, float seed) {
          float macro = fbm2(uv * 10.0 + seed, 3) * .027;
          float mid = fbm2(uv * 36.0 + seed * 2.1, 2) * .013;
          float fiber = (valueNoise(uv * 164.0 + seed * 3.7) - .5) * .004;
          return d + macro + mid + fiber;
        }
        void main() {
          float d = min(min(vScreen.x, 1.0 - vScreen.x), min(vScreen.y, 1.0 - vScreen.y));
          if (d > .065) discard;
          float edge = min(
            min(contour(vScreen.x, vScreen, 2.2), contour(1.0 - vScreen.x, vScreen, 9.8)),
            min(contour(vScreen.y, vScreen, 7.0), contour(1.0 - vScreen.y, vScreen, 11.5))
          );
          float ink = smoothstep(.009, .035, edge) * smoothstep(.004, .011, d);
          gl_FragColor = vec4(vec3(1.0), 1.0 - ink);
        }
      `
    }));
    this.frustumCulled = false;
    this.renderOrder = 100;
  }
}
