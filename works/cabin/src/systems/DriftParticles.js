import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial } from 'three';
import { mulberry32 } from '../utils/random.js';

// Snow drifts through the camera volume. Exhaust sources instead move with their world tile.
export class DriftParticles extends Points {
  constructor(count, { snow = false, color, period = 0, sources = [], opacity = 1, wisps = false } = {}) {
    const random = mulberry32(0x241cafe);
    const geometry = new BufferGeometry();
    const positions = [], seeds = [];
    for (const source of snow ? [[0,0,0]] : sources) {
      for (let i = 0; i < count; i++) {
        positions.push(...source);
        seeds.push(random(),random(),random(),random());
      }
    }
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setAttribute('seed',new Float32BufferAttribute(seeds,4));
    super(geometry,new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uScroll: { value: 0 }, uPeriod: { value: period },
        uPixels: { value: 680 }, uInk: { value: new Color(color) }, uOpacity: { value: opacity }
      },
      defines: snow ? { SNOW: 1 } : wisps ? { WISPS: 1 } : {},
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        uniform float uTime, uScroll, uPeriod, uPixels;
        attribute vec4 seed;
        varying float vAlpha, vSeed;
        void main(){
          vec3 p=position;
          #ifdef SNOW
            float age=fract(seed.y-uTime*(.10+.11*seed.z));
            p=vec3(fract(seed.x+uTime*.018+.015*sin(uTime+seed.w*20.0))-.5,
              .013+age*.155,fract(seed.w+uTime*.029+sin(uTime*.53+seed.x*17.0)*.017)-.5);
            vAlpha=smoothstep(0.0,.13,age)*(1.0-smoothstep(.86,1.0,age))*(.32+seed.z*.64);
            gl_PointSize=max(1.0,uPixels*(.0016+.0027*seed.z));
          #else
            float age=fract(seed.x+uTime*(.26+.09*seed.w));
            if(uPeriod>0.0) p.z=mod(p.z+uScroll+.73,uPeriod)-.73;
            #ifdef WISPS
              p+=vec3(age*.057+sin(age*8.2+uTime*.64)*age*.007,
                age*.051,age*.020+sin(age*6.6-uTime*.58)*age*.010+(seed.y-.5)*age*.006);
              vAlpha=smoothstep(0.0,.13,age)*(1.0-smoothstep(.36,1.0,age));
              gl_PointSize=max(1.0,uPixels*(.004+age*.020));
            #else
            p+=vec3(age*.024+sin(age*7.0+seed.z*6.0)*age*.008,
              age*.031,age*.014+(seed.y-.5)*age*.017);
            vAlpha=sin(age*3.14159)*pow(1.0-age,.85)*(.46+.54*seed.w);
            gl_PointSize=max(1.0,uPixels*(.003+age*.022));
            #endif
          #endif
          vSeed=seed.z;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uInk;
        uniform float uOpacity;
        varying float vAlpha, vSeed;
        void main(){
          vec2 p=gl_PointCoord*2.0-1.0;
          float d=dot(p,p)+.15*sin(p.x*9.0+vSeed*7.0)*sin(p.y*8.0);
          if(d>=1.0) discard;
          #ifdef WISPS
            vec3 pigment=mix(vec3(.40,.48,.57),uInk,1.0-smoothstep(.09,.85,d));
            gl_FragColor=vec4(pigment,exp(-2.8*d)*(1.0-smoothstep(.50,1.0,d))*vAlpha*uOpacity);
          #else
            gl_FragColor=vec4(uInk,exp(-3.7*d)*(1.0-smoothstep(.4,1.0,d))*vAlpha*uOpacity);
          #endif
        }
      `
    }));
    this.frustumCulled = false;
    this.renderOrder = snow ? 17 : 10;
  }

  update(time, scroll, pixels) {
    const uniforms = this.material.uniforms;
    uniforms.uTime.value = time;
    uniforms.uScroll.value = scroll;
    uniforms.uPixels.value = pixels;
  }
}
