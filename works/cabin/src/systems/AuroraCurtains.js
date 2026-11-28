import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh,
  Plane, ShaderMaterial, Vector3, Vector4 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';

export const CURTAIN_PHASES = [-.78, .24, 1.18];

// Wide soaring 3D aurora curtains sweeping across the upper-right twilight sky
// Tilted ~36° toward the top-down orthographic camera so vertical silk rays unfurl majestically
const RIBBONS = [
  { baseY: .115, height: .44, sweepZ: .34, zBase: -.105, zSlope: -.36, zAmp: .072, x0: -.36, x1: .62, phase: CURTAIN_PHASES[0], strength: 1.00 },
  { baseY: .135, height: .48, sweepZ: .38, zBase: -.185, zSlope: -.32, zAmp: .064, x0: -.22, x1: .66, phase: CURTAIN_PHASES[1], strength: .92 },
  { baseY: .155, height: .40, sweepZ: .30, zBase: -.035, zSlope: -.42, zAmp: .056, x0: -.40, x1: .48, phase: CURTAIN_PHASES[2], strength: .76 }
];

const CENTER = '-.145-.36*x+.072*sin(x*6.2+t*.22+phase*.55)+.022*sin(x*12.5-t*.16+phase)+phase*.088';

function curtainCenter(x, t, phase) {
  const { sin } = Math;
  return -.145-.36*x+.072*sin(x*6.2+t*.22+phase*.55)+.022*sin(x*12.5-t*.16+phase)+phase*.088;
}

// Smooth ground & glacial river reflection field (no ground-pasted contour noise)
export const curtainGLSL = /* glsl */`
  float curtainCenter(float x,float t,float phase) {
    return ${CENTER};
  }
  vec3 curtainField(vec2 p,float t,float phase) {
    float d=p.y-curtainCenter(p.x,t,phase);
    if(d<-.34 || d>.18) return vec3(0);
    float drift=d+.012*sin(p.x*10.0+t*.32+phase*1.7);
    float taper=smoothstep(-.48,-.12,p.x)*(1.0-smoothstep(.44,.66,p.x));
    float hem=gaussian(drift/.045);
    float veil=gaussian((drift+.095)/.145);
    float shimmer=.84+.16*sin(p.x*22.0+t*.42+phase*2.1);
    float light=(.56*hem+.52*veil)*taper*shimmer;
    return vec3(clamp(light,0.0,1.0),drift,hem);
  }
  vec3 curtainInk(vec3 silk,float phase) {
    vec3 emerald=vec3(.16,1.0,.70), aqua=vec3(.22,.85,1.0), violet=vec3(.62,.32,1.0);
    float h=smoothstep(-.16,.02,silk.y+.012*sin(phase*1.5));
    return mix(violet,mix(aqua,emerald,silk.z*.78),h);
  }
`;

function ribbonGeometry(segU = 112, segV = 24) {
  const positions = [], uvs = [], indices = [];
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      positions.push(u, v, 0);
      uvs.push(u, v);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const geom = new BufferGeometry();
  geom.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

const ribbonVertex = /* glsl */`
  uniform float uTime, uPhase, uBaseY, uHeight, uSweepZ, uZBase, uZSlope, uZAmp, uX0, uX1;
  uniform vec4 uImpulses[3];
  varying vec2 vUv;
  varying float vFold;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    float x = mix(uX0, uX1, uv.x);
    float wave1 = sin(x * 6.0 + uTime * .26 + uPhase * 1.4);
    float wave2 = sin(x * 13.5 - uTime * .20 + uPhase * 2.3);
    float wave3 = cos(x * 22.0 + uTime * .34 - uPhase);
    float z = uZBase + uZSlope * x + uZAmp * wave1 + .024 * wave2 + .009 * wave3;

    // Soar upward in Y and sweep northward (-Z) so the curtain unfurls as a tall, wide vertical veil
    float y = uBaseY + uv.y * uHeight;
    z -= uv.y * uSweepZ + uv.y * .026 * wave2;
    // Gentle rightward shear at high altitude to match sweeping polar magnetic field lines
    x += uv.y * .055;

    float response = 0.0;
    for (int i = 0; i < 3; i++) {
      float age = uTime - uImpulses[i].z;
      if (age < 0.0 || age > 5.0) continue;
      float dist = length(vec2(x, z) - uImpulses[i].xy);
      float shell = dist - age * .055;
      float ripple = sin(shell * 48.0) * exp(-shell * shell * 110.0) *
        smoothstep(0.0, .25, age) * (1.0 - smoothstep(.8, 5.0, age));
      z += ripple * .030;
      response += abs(ripple);
    }
    vFold = .5 + .5 * wave2 + response * .35;
    vWorld = vec3(x, y, z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vWorld, 1.0);
  }
`;

const ribbonFragment = /* glsl */`
  uniform float uTime, uPhase, uStrength;
  varying vec2 vUv;
  varying float vFold;
  varying vec3 vWorld;
  ${glslNoise}

  void main() {
    float u = vUv.x;
    float v = vUv.y;

    // Soft feathered horizontal & top edges so aurora stays cleanly inside the deckle-edge frame
    float edgeFade = smoothstep(0.0, .18, u) * (1.0 - smoothstep(.74, .94, u)) * (1.0 - smoothstep(.78, .98, v));

    // Luminous emerald ionizing lower hem + lush soaring upper curtain body fading smoothly at top
    float bottomHem = exp(-pow((v - .085) / .068, 2.0));
    float verticalBody = smoothstep(0.0, .09, v) * pow(1.0 - v, 1.15);

    // Rich vertical silky aurora pillars (multi-octave vertical striations flowing along the arc)
    float driftU = u * 24.0 + .14 * sin(u * 13.0 - uTime * .30 + uPhase);
    float rayA = pow(.5 + .5 * sin(driftU * 3.8 + sin(u * 18.0 + uTime * .24) * 2.0 - uTime * .52), 2.0);
    float rayB = pow(.5 + .5 * sin(driftU * 8.2 - uTime * .68 + uPhase * 3.1), 2.4);
    float rayC = valueNoise(vec2(u * 42.0 - uTime * .14, v * 2.2 + uPhase));
    float rays = .36 + .44 * rayA + .28 * rayB + .20 * rayC;

    float shimmer = .82 + .18 * sin(u * 16.0 - v * 4.5 + uTime * .62 + uPhase);
    float intensity = (bottomHem * .88 + verticalBody * rays * .96) * edgeFade * shimmer * (.76 + .28 * vFold);

    if (intensity < .004) discard;

    // Reference-faithful aurora vertical spectrum:
    // Bottom 30%: radiant emerald-mint -> Mid 20%: ice aqua -> Top 50%: deep saturated electric violet
    vec3 emerald = vec3(.14, 1.00, .68);
    vec3 aqua    = vec3(.20, .84, 1.00);
    vec3 violet  = vec3(.54, .22, .98);
    vec3 magenta = vec3(.64, .20, .94);

    float bandShift = .07 * sin(u * 8.5 + uTime * .22 + uPhase);
    vec3 col = mix(emerald, aqua, smoothstep(.08, .28, v + bandShift));
    col = mix(col, violet, smoothstep(.22, .50, v + bandShift));
    col = mix(col, magenta, smoothstep(.52, .88, v + .05 * sin(u * 12.0 + uPhase)));
    // Subtle luminous core along the lower ionizing curtain rim
    col += vec3(.22, .38, .28) * bottomHem * (.45 + .55 * rayA);

    float alpha = clamp(intensity * mix(.54, .44, smoothstep(.45, .95, v)) * uStrength, 0.0, .78);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

export class AuroraCurtains {
  constructor(scene) {
    this.time = { value: 0 };
    this.impulses = Array.from({ length: 3 }, () => new Vector4(-4, -4, -20, 0));
    this.nextImpulse = 0;
    this.pickPlane = new Plane(new Vector3(0, 1, 0));
    this.point = new Vector3();
    const geometry = ribbonGeometry(112, 24);

    for (const cfg of RIBBONS) {
      const layer = new Mesh(geometry, new ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uPhase: { value: cfg.phase },
          uBaseY: { value: cfg.baseY },
          uHeight: { value: cfg.height },
          uSweepZ: { value: cfg.sweepZ },
          uZBase: { value: cfg.zBase },
          uZSlope: { value: cfg.zSlope },
          uZAmp: { value: cfg.zAmp },
          uX0: { value: cfg.x0 },
          uX1: { value: cfg.x1 },
          uStrength: { value: cfg.strength },
          uImpulses: { value: this.impulses }
        },
        vertexShader: ribbonVertex,
        fragmentShader: ribbonFragment,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending
      }));
      layer.frustumCulled = false;
      layer.renderOrder = 18;
      scene.add(layer);
    }
  }

  hit(ray) {
    for (const cfg of RIBBONS) {
      this.pickPlane.constant = -(cfg.baseY + cfg.height * .35);
      if (!ray.intersectPlane(this.pickPlane, this.point)) continue;
      const { x, z } = this.point;
      const center = curtainCenter(x, this.time.value, cfg.phase);
      if (x > cfg.x0 && x < cfg.x1 && Math.abs(z - center) < .18) return this.point;
    }
    return null;
  }

  disturb(point) {
    this.impulses[this.nextImpulse].set(point.x, point.z, this.time.value, 1);
    this.nextImpulse = (this.nextImpulse + 1) % this.impulses.length;
  }
}
