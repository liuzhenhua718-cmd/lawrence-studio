import {
  BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector4
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';
import { AUTUMN_PERIOD } from './autumnGeography.js';

const leafVertex = /* glsl */`
  uniform float uTime, uScroll, uPixels;
  uniform vec4 uBursts[4];
  varying float vSpin, vTint, vAlpha, vTilt;
  void main() {
    vec3 seed=position;
    float wind=uTime*.029+seed.z;
    vec2 p=vec2(fract(seed.x+wind*.89),fract(seed.y+wind*.37));
    float fall=fract(seed.z*.68+uTime*.21);
    float height=.021+.081*(1.0-fall);
    float flutter=sin(uTime*(3.3+seed.z)+seed.x*80.0);
    vAlpha=sin(fall*3.14159)*.80;
    if (seed.y<0.0) {
      int slot=int(-seed.y-1.0);
      vec4 burst=uBursts[slot];
      float age=uTime-burst.z-seed.z*.19;
      if (age<0.0 || age>3.4){
        gl_Position=vec4(3.0,3.0,3.0,1.0);
        gl_PointSize=1.0;
        return;
      }
      float spread=.080*(1.0-exp(-age*1.65));
      float heading=seed.x*6.28319;
      vec2 drift=vec2(cos(heading),sin(heading))*spread*(.20+.80*seed.z);
      p=vec2(burst.x,mod(burst.y+uScroll+.27,${AUTUMN_PERIOD})-.27)
        +drift+vec2(.022,.035)*age+vec2(.006,.010)*flutter;
      height=.016+.060*age*exp(-age*1.17)*(1.0+seed.z);
      vAlpha=smoothstep(0.0,.22,age)*(1.0-smoothstep(1.10,3.4,age));
    } else {
      p+=vec2(.011,.017)*flutter;
      vAlpha*=smoothstep(.035,.115,min(min(p.x,1.0-p.x),min(p.y,1.0-p.y)));
    }
    vSpin=seed.x*48.0+uTime*(1.1+seed.z*1.3);
    vTilt=.38+.62*abs(sin(uTime*2.7+seed.x*67.0));
    vTint=seed.z;
    gl_Position=projectionMatrix*viewMatrix*vec4(p.x-.5,height,p.y-.5,1.0);
    gl_PointSize=max(2.5,uPixels*(.0062+.004*seed.z));
  }
`;

const leafFragment = /* glsl */`
  varying float vSpin, vTint, vAlpha, vTilt;
  ${glslNoise}
  void main() {
    vec2 q=(gl_PointCoord-.5)*2.0;
    q=mat2(cos(vSpin),sin(vSpin),-sin(vSpin),cos(vSpin))*q;
    q.x/=vTilt;
    float body=(1.0-smoothstep(.71,.95,length(vec2(q.x*1.7,q.y*.98))+abs(q.y)*.12))
      *(1.0-smoothstep(.30,.76,abs(q.x)+abs(q.y)*.36));
    float stem=(1.0-smoothstep(.025,.13,abs(q.x)))*smoothstep(.56,.65,q.y)*(1.0-smoothstep(.81,.96,q.y));
    vec3 ink=mix(vec3(.647,.260,.121),vec3(.908,.674,.278),smoothstep(.13,.81,vTint));
    float vein=(1.0-smoothstep(.018,.12,abs(q.x)))*.16;
    ink+=vein+(valueNoise(q*8.0)-.5)*.09;
    gl_FragColor=vec4(pigmentToLinear(ink),max(body,stem*.67)*vAlpha);
  }
`;

const smokeVertex = /* glsl */`
  uniform float uTime, uScroll, uPixels;
  attribute float phase;
  varying float vProgress, vShape, vVisibility;
  void main(){
    float life=fract(uTime*.39+phase);
    float size=life*life;
    float y=mod(position.y+uScroll+.27,${AUTUMN_PERIOD})-.27;
    vec2 wind=vec2(.034,.048)*size;
    wind.x+=sin(uTime*2.1+life*7.0+position.x*29.0)*life*.004;
    vec3 p=vec3(position.x-.5+wind.x,position.z+life*.068,y-.5+wind.y);
    vProgress=life;
    vShape=phase;
    vVisibility=smoothstep(-.01,.055,min(y,1.0-y));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
    gl_PointSize=max(2.5,uPixels*(.004+.014*size));
  }
`;

const smokeFragment = /* glsl */`
  varying float vProgress, vShape, vVisibility;
  ${glslNoise}
  void main(){
    vec2 q=(gl_PointCoord-.5)*2.0;
    float r=length(q)+fbm2(q*3.0+vec2(vShape*18.0,vProgress*4.0),2)*.48;
    float alpha=(1.0-smoothstep(.08,.97,r))*sin(vProgress*3.14159)*(.28-vProgress*.18)*vVisibility;
    gl_FragColor=vec4(.89,.79,.66,alpha);
  }
`;

export class AutumnParticles {
  constructor(scene, quality, chimneys) {
    const random = mulberry32(8387);
    const positions = [];
    for (let i = 0; i < Math.round(49 * quality.detail); i++) positions.push(random(),random(),random());
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < Math.round(30 * quality.detail); j++) positions.push(random(),-1-i,random());
    }
    const leaves = new BufferGeometry();
    leaves.setAttribute('position', new Float32BufferAttribute(positions, 3));
    this.bursts = Array.from({ length: 4 }, () => new Vector4(-5,-5,-20,0));
    this.nextBurst = 0;
    const smoke = new BufferGeometry();
    const plugs = [], phases = [];
    for (const chimney of chimneys) {
      const offset = random();
      for (let i = 0; i < 9; i++) {
        plugs.push(...chimney);
        phases.push(offset + i / 9);
      }
    }
    smoke.setAttribute('position', new Float32BufferAttribute(plugs, 3));
    smoke.setAttribute('phase', new Float32BufferAttribute(phases, 1));

    this.uniforms = { uTime: { value: 0 }, uScroll: { value: 0 }, uPixels: { value: 680 } };
    for (const [geometry, vertexShader, fragmentShader, order] of [
      [leaves, leafVertex, leafFragment, 13], [smoke, smokeVertex, smokeFragment, 8]
    ]) {
      const mesh = new Points(geometry, new ShaderMaterial({
        uniforms: { ...this.uniforms, uBursts: { value: this.bursts } },
        vertexShader, fragmentShader, transparent: true, depthWrite: false
      }));
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.onBeforeRender = (renderer) => { this.uniforms.uPixels.value = renderer.getCurrentViewport(this.viewport).z; };
      scene.add(mesh);
    }
    this.viewport = new Vector4();
  }

  update(time, scroll) {
    this.uniforms.uTime.value = time;
    this.uniforms.uScroll.value = scroll;
  }

  release(x, y, time) {
    this.bursts[this.nextBurst].set(x, y, time, 1);
    this.nextBurst = (this.nextBurst + 1) % this.bursts.length;
  }
}
