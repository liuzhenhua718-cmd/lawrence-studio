import { Color, Mesh, MultiplyBlending, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { wrap } from '../utils/random.js';
import { WINGSPAN, WAKE_SAMPLES, WAKE_SECONDS } from './AircraftSystem.js';

const DRIFT = .055;
const CLOUDS = [
  { x: .045, y: .522, width: .232, seed: 1.4, altitude: .165, strength: 1.15 },
  { x: .935, y: .405, width: .125, seed: 6.8, altitude: .170, strength: 1.14 },
  { x: .510, y: .823, width: .268, seed: 2.7, altitude: .158, strength: .92, height: .76 },
  { x: .692, y: .400, width: .178, seed: 13.2, altitude: .166, strength: 1.02 },
  { x: .485, y: -.140, width: .238, seed: 10.1, altitude: .160, strength: .94 },
  { x: .495, y: .420, width: .210, seed: 4.5, altitude: .160, strength: .82, height: .72 }
];

const AUTUMN_CLOUDS = [
  { x: .119, y: .117, width: .278, seed: 3.9, altitude: .159, strength: .98, height: .69 },
  { x: .878, y: .527, width: .244, seed: 9.8, altitude: .165, strength: .98, height: .73 },
  { x: .090, y: .682, width: .124, seed: 11.2, altitude: .162, strength: .99, height: .90 },
  { x: .510, y: .360, width: .220, seed: 5.7, altitude: .158, strength: .80, height: .70 },
  { x: .480, y: .850, width: .205, seed: 14.1, altitude: .160, strength: .84, height: .74 }
];
const AURORA_CLOUDS = [
  { x: .045, y: .460, width: .255, seed: 2.3, altitude: .164, strength: .94, height: .76 },
  { x: .885, y: .875, width: .285, seed: 8.7, altitude: .160, strength: .98, height: .72 },
  { x: .095, y: .075, width: .225, seed: 5.1, altitude: .168, strength: .85, height: .80 },
  { x: .505, y: .420, width: .225, seed: 12.4, altitude: .168, strength: .78, height: .70 },
  { x: .475, y: .845, width: .215, seed: 15.8, altitude: .166, strength: .80, height: .74 }
];
const MANHATTAN_CLOUDS = [
  { x: .060, y: .075, width: .315, seed: 3.1, altitude: .352, strength: .78, height: .78 },
  { x: .920, y: .165, width: .275, seed: 7.4, altitude: .358, strength: .88, height: .78 },
  { x: .865, y: .885, width: .340, seed: 11.6, altitude: .348, strength: .96, height: .72 },
  { x: .505, y: .430, width: .230, seed: 4.9, altitude: .355, strength: .74, height: .72 },
  { x: .480, y: .860, width: .240, seed: 9.2, altitude: .354, strength: .78, height: .74 }
];
const CLOUD_STYLES = {
  ocean: { lit: 0xffffff, shade: 0xe6f0f7, rim: 0xfff8f5, shadow: [.84,.86,.91] },
  autumn: { lit: 0xfff7e7, shade: 0xe0cdbd, rim: 0xffe4b9, shadow: [.75,.68,.60] },
  aurora: { lit: 0xc2d6ee, shade: 0x5c749b, rim: 0xe2efff, shadow: [.56,.63,.76], edge: .052 },
  manhattan: { lit: 0x7b90ae, shade: 0x2c3a52, rim: 0xb6c8e0, bounce: .48,
    shadow: [.72,.76,.85], opacity: .64, edge: .085 }
};

const LOBES = [
  [[-.017,-.025,.01],[.36,.31,.41]],
  [[-.247,.006,-.045],[.244,.234,.266]],
  [[-.105,-.223,.038],[.255,.230,.325]],
  [[.174,-.135,.092],[.292,.282,.366]],
  [[.291,.055,-.025],[.231,.224,.286]],
  [[.102,.206,-.077],[.295,.231,.271]],
  [[-.204,.199,-.11],[.247,.218,.224]]
];

const vertexShader = /* glsl */`
  uniform vec2 uCenter;
  uniform float uWidth;
  varying vec2 vP, vScreen;
  void main() {
    vP=position.xy*vec2(1.,-1.);
    vScreen=uCenter+vP*uWidth;
    gl_Position=vec4(vScreen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  }
`;

const volume = /* glsl */`
  uniform float uTime, uSeed, uHeight;
  uniform int uOctaves;

  float lobe(vec3 q, vec3 center, vec3 axes) {
    vec3 p=(q-center)/axes;
    return 1.0-dot(p,p);
  }

  float cloudShape(vec3 p) {
    float f=-20.0;
    ${LOBES.map(([center, axes]) => `f=max(f,lobe(p,vec3(${center}),vec3(${axes})));`).join(' ')}
    return f;
  }

  vec2 cloudCoordinates(vec2 p) {
    float a=.28*sin(uSeed);
    vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
    q.x+=sin(uSeed+q.y*7.2)*.034 + q.y*.13;
    return q/vec2(1.14,uHeight);
  }
`;

const cloudFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform float uAltitude, uStrength, uOpacity, uWidth, uBounce, uEdge;
  uniform vec3 uLit, uShade, uRim, uUnderlight;
  uniform int uSteps;
  uniform vec4 uWake[${WAKE_SAMPLES}], uFlight[${WAKE_SAMPLES}];
  uniform vec4 uImpulses[3];
  ${glslNoise}
  ${volume}

  // Physically-inspired Lamb-Oseen counter-rotating wingtip vortices + fuselage downwash & turbulent diffusion
  vec4 wakeField() {
    vec2 warp=vec2(0.0);
    float opening=0.0, rim=0.0, weight=0.0;
    for(int i=0;i<${WAKE_SAMPLES};i++) {
      vec4 point=uWake[i], flight=uFlight[i];
      float age=uTime-point.z;
      float separation=abs(uAltitude-point.w);
      if (age<0.0 || age>${WAKE_SECONDS} || separation>.088) continue;
      // Advect wake with cloud drift + slight slipstream drag
      vec2 t=flight.xy, n=vec2(-t.y,t.x);
      vec2 relative=vScreen-point.xy-vec2(.004,${DRIFT})*age*.78 + t*(.0045*age);
      if (dot(relative,relative)>.018) continue;
      float along=dot(relative,t), side=dot(relative,n);
      float wing=${WINGSPAN};
      // Vortex pair spreads and diffuses with sqrt(age) per viscous Lamb-Oseen decay
      float rootAge=sqrt(max(age,.001));
      float halfSpan=wing*(.48+.11*rootAge);
      float coreR=.0085+.0085*rootAge;
      float alongFalloff=.012+flight.z*.15+age*.0035;
      float influence=gaussian((along+.005)/alongFalloff)*(1.0-smoothstep(.062,.092,abs(side)));
      if (influence<.005) continue;

      float vertAtten=1.0-smoothstep(.032,.088,separation);
      float ageDecay=(1.0-smoothstep(.35,${WAKE_SECONDS},age));
      float heal=ageDecay*vertAtten;

      // Exact counter-rotating Lamb-Oseen tangential velocity from both left & right wingtips
      vec2 toLeft=vec2(along, side+halfSpan);
      vec2 toRight=vec2(along, side-halfSpan);
      float rL2=dot(toLeft,toLeft)+coreR*coreR;
      float rR2=dot(toRight,toRight)+coreR*coreR;
      // Left tip spins CCW, right tip spins CW -> downward/outward parting in middle, upward rollup on shoulders
      vec2 vL=vec2(-toLeft.y, toLeft.x)/rL2;
      vec2 vR=vec2(toRight.y, -toRight.x)/rR2;
      vec2 vortexVel=(vL+vR)*coreR*.0285;

      // Two-octave Kelvin-Helmholtz secondary shear billows & wispy tendrils along aging vortex cores
      float kh1=valueNoise(vec2(56.0*along-age*3.1, 36.0*side+age*1.6))-.5;
      float kh2=valueNoise(vec2(124.0*along-age*5.4, 82.0*side-age*2.2))-.5;
      float khNoise=kh1*.68 + kh2*.32;
      float khAmp=smoothstep(.08,1.5,age)*.0125;
      vec2 turb=n*khNoise*khAmp + t*(khNoise*.52*khAmp);

      // Fuselage downwash parting + slipstream backward vapor drag + leading-edge bow compression
      float core=gaussian(side/(wing*(.62+.17*rootAge)));
      float shoulder=gaussian((abs(side)-halfSpan)/(.0095+.0062*rootAge));
      float bowCollar=exp(-age*6.5)*gaussian((abs(side)-halfSpan*.85)/.014);
      vec2 downwash=n*(side*.86*core) - t*(.0095*core);

      warp+=(downwash + n*vortexVel.y + t*vortexVel.x + turb)*influence*heal;
      opening+=core*influence*heal*(1.78-.30*smoothstep(1.1,${WAKE_SECONDS},age));
      float sideSign=sign(side);
      float sun=.74+.26*dot(sideSign*n,vec2(-.707,-.707));
      // Compressed cottony vapor wall piles up along outer vortex shoulders + bright condensation collar near wings
      rim+=(shoulder*1.85 + bowCollar*1.35)*influence*heal*sun;
      weight+=influence;
    }
    return vec4(warp,opening,rim)/max(.80,weight);
  }

  void main() {
    if (dot(vP,vP)>.47) discard;
    vec4 wake=wakeField();
    vec2 baseP=cloudCoordinates(vP);
    if (dot(baseP,baseP)>.40) discard;
    vec2 warpedP=cloudCoordinates(vP-wake.xy/uWidth);
    float impulseCut=0.0;
    for(int i=0;i<3;i++) {
      vec4 impulse=uImpulses[i];
      float age=uTime-impulse.z;
      if(age<0.0 || age>1.8) continue;
      float d=length(vScreen-impulse.xy-vec2(0,.055*age));
      float radius=.004+.057*age;
      float pulse=1.0-smoothstep(.003,.022,abs(d-radius));
      float center=(1.0-smoothstep(0.0,radius+.013,d))*.77;
      impulseCut=max(impulseCut,max(center,pulse*.58)*(1.0-smoothstep(.15,1.8,age)));
    }
    float cut=impulseCut*1.15;
    float dt=.99/float(uSteps);
    float alpha=0.0;
    vec3 color=vec3(0);
    for(int i=0;i<8;i++) {
      if(i>=uSteps) break;
      float z=.50-(float(i)+.5)*dt;
      // 3D volumetric tunnel: strongest vortex displacement & clearing near the cloud mid-plane, wispy top/bottom
      float sliceWake=exp(-z*z*6.5);
      vec2 p=mix(baseP,warpedP,sliceWake);
      vec3 q=vec3(p,z);
      float shape=cloudShape(q);
      if(shape<-.36) continue;
      vec3 seed=vec3(uSeed*7.6,1.1,uTime*.13);
      float turbulence=fbm3(q*8.5+seed,uOctaves);
      // Carve deep 3D volumetric canyon along fuselage & compress denser vapor ridges along wingtip vortex shoulders
      float density=smoothstep(-.38,.22,shape+turbulence*.74-cut - wake.z*sliceWake*.62 + wake.w*sliceWake*.24);
      if(density<.001) continue;
      float litNeighbor=cloudShape(q+vec3(-.091,-.093,.11));
      // Recessed 3D trough wall self-shadowing + sunlit silver-lining on rolled-up vortex crests
      float troughWall=smoothstep(.08,.48,wake.z)*(1.0-smoothstep(.48,.95,wake.z))*sliceWake;
      float shade=clamp(.54+1.05*(shape-litNeighbor)+z*.46-dot(p,vec2(.50,.53))
                       +turbulence*.50+wake.w*sliceWake*.22-troughWall*.22,0.0,1.0);
      vec3 pigment=mix(uShade,uLit,shade);
      float silver=(1.0-smoothstep(.15,.82,density))*smoothstep(.30,.86,shade);
      pigment=mix(pigment,uRim,clamp(silver*.58+wake.w*sliceWake*.46,0.0,1.0));
      float cityBounce=smoothstep(-.10,.37,p.y)*(.38+.62*(1.0-shade));
      pigment=mix(pigment,uUnderlight,cityBounce*uBounce);
      float amount=(1.0-exp(-density*dt*7.5*uStrength))*(1.0-alpha);
      color+=pigment*amount;
      alpha+=amount;
      if(alpha>.979) break;
    }
    float border=min(min(vScreen.x,1.0-vScreen.x),min(vScreen.y,1.0-vScreen.y));
    float fringe=smoothstep(uEdge*.27,uEdge,border)*(1.0-smoothstep(.288,.347,dot(baseP,baseP)));
    if(alpha*fringe<.001) discard;
    vec3 pigment=color/max(alpha,.001);
    pigment=mix(pigment,max(pigment,uRim),clamp(wake.w*.28,0.0,1.0));
    // Wispy filamentous slipstream trails lingering inside the carved canyon instead of flat cutout
    float wisp=valueNoise(vScreen*92.0 - vec2(0.0, uTime*1.8))*.16 + .05;
    float mass=mix(1.0,wisp,clamp(wake.z*.96,0.0,1.0))+.22*wake.w;
    gl_FragColor=vec4(pigment,min(1.0,alpha*mass)*fringe*uOpacity);
  }
`;

const shadowFragment = /* glsl */`
  varying vec2 vP, vScreen;
  uniform float uAltitude;
  uniform vec4 uWake[${WAKE_SAMPLES}];
  ${glslNoise}
  ${volume}
  uniform vec3 uShadowTint;
  void main() {
    vec2 p=cloudCoordinates(vP*.90);
    if (dot(p,p)>.43) discard;
    float form=cloudShape(vec3(p,-.05));
    // Part the cloud's ground shadow too when the aircraft carves a tunnel through the cloud!
    float wakeCut=0.0;
    for(int i=0;i<${WAKE_SAMPLES};i+=2) {
      vec4 pt=uWake[i];
      float age=uTime-pt.z;
      if (age<0.0 || age>${WAKE_SECONDS} || abs(uAltitude-pt.w)>.088) continue;
      vec2 rel=vScreen-vec2(.045,.060)-pt.xy-vec2(.004,${DRIFT})*age*.78;
      float d2=dot(rel,rel);
      if (d2>.008) continue;
      float r=.022+.014*sqrt(max(age,.001));
      wakeCut=max(wakeCut, exp(-d2/(r*r))*(1.0-smoothstep(.4,${WAKE_SECONDS},age)));
    }
    float feather=smoothstep(-.48,.52,form)*(.86+.14*valueNoise(p*9.0+uSeed))*(1.0-wakeCut*.78);
    vec3 tint=mix(vec3(1),uShadowTint,feather);
    gl_FragColor=vec4(tint,1.0);
  }
`;

export class CloudSystem {
  constructor(scene, quality, aircraft, world = 'ocean', options = {}) {
    const style = { ...CLOUD_STYLES[world], ...options };
    this.tint = new Color(style.lit);
    this.opacity = style.opacity ?? 1;
    this.impulses = Array.from({ length: 3 }, () => new Vector4(-4, -4, -30, 0));
    this.impulseWrite = 0;
    this.geometry = new PlaneGeometry(1.46, 1.46);
    this.clouds = (
      world === 'autumn' ? AUTUMN_CLOUDS :
      world === 'aurora' ? AURORA_CLOUDS :
      world === 'manhattan' ? MANHATTAN_CLOUDS : CLOUDS
    ).map((entry) => {
      const center = new Vector2();
      const shadowCenter = new Vector2();
      const common = {
        uTime: { value: 0 }, uSeed: { value: entry.seed },
        uOctaves: { value: quality.cloudOctaves }, uHeight: { value: entry.height ?? .86 }
      };
      const material = new ShaderMaterial({
        uniforms: {
          ...common, uCenter: { value: center }, uWidth: { value: entry.width },
          uAltitude: { value: entry.altitude }, uStrength: { value: entry.strength },
          uSteps: { value: quality.cloudSteps }, uWake: { value: aircraft.trail },
          uFlight: { value: aircraft.trailFlight }, uImpulses: { value: this.impulses },
          uLit: { value: this.tint }, uShade: { value: new Color(style.shade) },
          uRim: { value: new Color(style.rim) }, uOpacity: { value: this.opacity },
          uUnderlight: { value: new Color(0x9c6e3b) }, uBounce: { value: style.bounce ?? 0 },
          uEdge: { value: style.edge ?? .024 }
        },
        vertexShader, fragmentShader: cloudFragment, transparent: true,
        depthTest: false, depthWrite: false
      });
      const shadowMaterial = new ShaderMaterial({
        uniforms: { ...common, uCenter: { value: shadowCenter }, uWidth: { value: entry.width * 1.13 },
          uAltitude: { value: entry.altitude }, uWake: { value: aircraft.trail },
          uShadowTint: { value: new Vector3(...style.shadow) } },
        vertexShader, fragmentShader: shadowFragment, transparent: true,
        depthTest: false, depthWrite: false, blending: MultiplyBlending, premultipliedAlpha: true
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
      const gutter = cloud.width * .81 + .07;
      const y = wrap(cloud.y + time * DRIFT + gutter, 1 + 2 * gutter) - gutter;
      const x = cloud.x + .021 * Math.sin(time * .23 + cloud.seed) - .021 * Math.sin(cloud.seed);
      cloud.center.set(x, y);
      cloud.shadowCenter.set(x + .045, y + .060);
      cloud.common.uTime.value = time;
    }
  }

  // CPU approximation of the same lobes at cockpit height for localized paint veiling.
  sampleCloudDensity(screen, altitude) {
    let transmission = 1;
    for (const { center, width, seed, altitude: layer, strength, height = .86 } of this.clouds) {
      const x = (screen.x - center.x) / width, y = (screen.y - center.y) / width;
      if (x * x + y * y > .44) continue;
      const z = altitude === undefined ? -.025 : (altitude - layer) / (width * .57);
      const angle = .28 * Math.sin(seed);
      const v = Math.cos(angle) * y + Math.sin(angle) * x;
      const qy = v / height;
      const qx = (Math.cos(angle) * x - Math.sin(angle) * y + .034 * Math.sin(seed + v * 7.2) + v*.13) / 1.14;
      let form = -1;
      for (const [[lx, ly, lz], [rx, ry, rz]] of LOBES) {
        form = Math.max(form, 1 - ((qx - lx) / rx) ** 2 - ((qy - ly) / ry) ** 2 - ((z - lz) / rz) ** 2);
      }
      const t = Math.max(0, Math.min(1, (form + .18) / .96));
      transmission *= 1 - t * t * (3 - 2 * t) * Math.min(1, strength) * this.opacity;
    }
    return { density: 1 - transmission, tint: this.tint };
  }

  hit(screen) {
    return this.sampleCloudDensity(screen).density > .35 * this.opacity;
  }

  disperse(screen, time) {
    this.impulses[this.impulseWrite].set(screen.x, screen.y, time, 1);
    this.impulseWrite = (this.impulseWrite + 1) % this.impulses.length;
  }
}
