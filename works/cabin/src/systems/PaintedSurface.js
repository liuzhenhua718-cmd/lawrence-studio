import { Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';

export const rippleGLSL = /* glsl */`
  uniform float uTime;
  uniform vec3 uRipples[5];
  float rippleHeight(vec2 p, float period) {
    float wave=0.0;
    for(int i=0;i<5;i++) {
      float age=uTime-uRipples[i].z;
      if(age<0.0 || age>2.8) continue;
      vec2 q=p-uRipples[i].xy;
      if(period>0.0) q.y=mod(q.y+period*.5,period)-period*.5;
      float r=length(q)-age*.043;
      wave+=cos(r*1050.0)*gaussian(r/.009)*smoothstep(0.0,.16,age)*
        (1.0-smoothstep(.35,2.8,age));
    }
    return wave;
  }
`;

export class PaintedSurface extends Mesh {
  constructor(fragment, uniforms = {}) {
    const ripples = Array.from({ length: 5 }, () => new Vector3(-4,-4,-30));
    super(new PlaneGeometry(2.6,2.6), new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRipples: { value: ripples }, ...uniforms },
      vertexShader: /* glsl */`
        varying vec2 vGround;
        void main() {
          vGround=vec2(position.x,-position.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }
      `,
      fragmentShader: `varying vec2 vGround; ${glslNoise} ${rippleGLSL} ${fragment}`
    }));
    this.rotation.x = -Math.PI / 2;
    this.ripples = ripples;
    this.nextRipple = 0;
  }

  ripple(x, z, time) {
    this.ripples[this.nextRipple].set(x,z,time);
    this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
  }
}
