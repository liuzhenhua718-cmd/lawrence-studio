import {
  BufferGeometry, Color, Float32BufferAttribute, DoubleSide, InstancedMesh, Object3D, ShaderMaterial
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';
import { WINTER_PERIOD, roadDistance, riverCenter, riverWidth, waterAt } from './auroraGeography.js';

// Dense Nordic spruce forest belts hugging the riverbanks, left ridge & southern foothills
// Intentionally leaving the upper-right moonlit snowfield (x > .16, z < -.06) open for aurora + aircraft shadow
const GROVES = [
  // Left & upper-left thick forest ridges
  [-.365,-.420,.155,.185,108], [-.345,-.120,.145,.175,112], [-.205,-.285,.105,.135,78],
  [-.355,.140,.145,.165,108], [-.195,.055,.095,.125,72], [-.360,.415,.150,.175,110],
  [-.175,.395,.105,.135,76], [-.370,.705,.145,.215,124], [-.155,.840,.115,.155,88],
  [-.085,-.440,.105,.125,72],
  // Eastern, upper-right framing & southern lush spruce clusters encircling the Christmas Plaza
  [.075,-.395,.115,.155,86], [.185,-.245,.095,.115,68], [.365,-.460,.135,.125,88],
  [.445,-.280,.105,.155,84], [.445,-.040,.115,.155,88], [.165,.025,.095,.105,66],
  [.395,.145,.115,.165,92], [.345,.395,.135,.175,106], [.065,.265,.095,.115,68],
  [.145,.435,.115,.145,86], [.410,.565,.105,.185,88], [.255,.725,.125,.155,92],
  // Far-loop seamless forest belts
  [.355,1.080,.145,.185,112], [-.305,1.285,.135,.155,98], [.215,1.435,.140,.190,110],
  [-.360,1.670,.155,.175,118], [.385,1.830,.130,.170,96], [-.165,1.925,.105,.150,76],
  [.065,1.255,.105,.135,72]
];

const INKS = [0x0f242c, 0x0c1e26, 0x152e36, 0x18343a, 0x0e222e, 0x1c3a3e];
const PLAZA_X = .215, PLAZA_Z = .205;

// Sculpted 5-tier 3D snow-laden Nordic spruce (2.15x larger than v4 for rich volumetric canopy!)
function crownGeometry(seed) {
  const random = mulberry32(seed);
  const positions = [], indices = [], snow = [];
  const sides = 12;
  for (let tier = 0; tier < 5; tier++) {
    const bottom = .009 + tier * .0145;
    const width = .0182 - tier * .0031;
    const base = positions.length / 3;
    for (let ring = 0; ring < 3; ring++) {
      for (let j = 0; j < sides; j++) {
        const a = (j + tier * .44) * Math.PI * 2 / sides;
        const branch = (j % 2 ? .72 : 1.04) * (.88 + random() * .24);
        const radius = width * [.82, 1.0, .06][ring] * branch;
        const y = bottom + [0, .0048, .0275][ring] + (random() - .5) * .0028;
        positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
        snow.push([.02, .34, 1.0][ring] + random() * .22);
      }
    }
    for (let ring = 0; ring < 2; ring++) {
      for (let j = 0; j < sides; j++) {
        const a = base + ring * sides + j, b = base + ring * sides + (j + 1) % sides;
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('frost', new Float32BufferAttribute(snow, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Elongated crisp SE directional moonlight tree shadow
function shadowGeometry() {
  const geometry = new BufferGeometry();
  const points = [[0, 0, 0]];
  for (const [x, z] of [
    [-.013, .002], [-.006, .022], [.002, .026], [.006, .042], [.014, .044],
    [.024, .064], [.032, .054], [.028, .040], [.024, .036], [.020, .024], [.016, .014], [.008, -.008]
  ]) {
    points.push([x, 0, z]);
  }
  const indices = [];
  for (let i = 1; i < points.length; i++) indices.push(0, i, i % (points.length - 1) + 1);
  geometry.setAttribute('position', new Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(indices);
  return geometry;
}

const transform = /* glsl */`
  uniform float uTime, uScroll;
  vec3 winterInstance(vec3 p, float anchor) {
    p.z+=mod(anchor+uScroll+.73,${WINTER_PERIOD})-.73-anchor;
    return p;
  }
`;

const pineVertex = /* glsl */`
  attribute float frost;
  varying float vFrost,vLight,vSunFace;
  varying vec3 vP,vInk;
  ${transform}
  void main(){
    vec3 p=(instanceMatrix*vec4(position,1.0)).xyz;
    float phase=instanceMatrix[3].x*28.0+instanceMatrix[3].z*16.0;
    float sway=pow(clamp(position.y/.085,0.0,1.0),2.0)*.0022;
    p.x+=sway*sin(phase+uTime*1.35);
    p.z+=sway*cos(phase+uTime*1.05)*.60;
    vP=p;
    vInk=instanceColor;
    vFrost=frost;
    vec3 facing=normalize(mat3(instanceMatrix)*normal);
    // Crisp high-contrast NW moonlight vs SE deep twilight indigo shadow
    float ndl=max(0.0,dot(facing,normalize(vec3(-.55,.72,-.42))));
    vSunFace=ndl;
    vLight=.30+.78*ndl;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(winterInstance(p,instanceMatrix[3].z),1.0);
  }
`;

const pineFragment = /* glsl */`
  varying float vFrost,vLight,vSunFace;
  varying vec3 vP,vInk;
  ${glslNoise}
  void main(){
    vec2 p=vP.xz+vP.y*vec2(.70,.65);
    float grain=hash21(floor(p*1650.0))-.5;
    float snow=smoothstep(.34,.82,vFrost+vSunFace*.26+simplex2(p*220.0)*.24+grain*.12);
    vec3 snowLit=pigmentToLinear(vec3(.64,.75,.87));
    vec3 snowShade=pigmentToLinear(vec3(.22,.32,.48));
    vec3 ice=mix(snowShade,snowLit,smoothstep(.15,.85,vSunFace));
    vec3 ink=mix(vInk,ice,snow*.92);
    gl_FragColor=vec4(ink*vLight*(1.0+grain*.18),1.0);
  }
`;

const shadowVertex = /* glsl */`
  varying float vEnd;
  ${transform}
  void main(){
    vEnd=length(position.xz)/.068;
    vec3 p=(instanceMatrix*vec4(position,1.0)).xyz;
    p.y=.0011;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(winterInstance(p,instanceMatrix[3].z),1.0);
  }
`;

export class AuroraForest {
  constructor(scene, quality, homes) {
    const random = mulberry32(12753);
    this.uniforms = { uTime: { value: 0 }, uScroll: { value: 0 } };
    const trees = [];
    for (const [xc, zc, xr, zr, count] of GROVES) {
      for (let i = 0; i < Math.round(count * 1.90 * quality.detail); i++) {
        const angle = random() * Math.PI * 2;
        const radius = Math.sqrt(random());
        const x = xc + Math.cos(angle) * xr * radius, z = zc + Math.sin(angle) * zr * radius;
        const plazaDz = ((z - PLAZA_Z + WINTER_PERIOD * .5) % WINTER_PERIOD + WINTER_PERIOD) % WINTER_PERIOD - WINTER_PERIOD * .5;
        const plazaDist = Math.hypot(x - PLAZA_X, plazaDz);
        // Keep a tasteful modest upper-right snow pocket for aurora & aircraft shadow without feeling empty
        if (x > .24 && x < .41 && z > -.32 && z < -.12) continue;
        if (Math.abs(roadDistance(x, z)) < .024 || waterAt(x, z) ||
            Math.abs(x - riverCenter(z)) < riverWidth(z) + .009 ||
            plazaDist < .084 ||
            homes.some((home) => Math.hypot(home.x - x, home.z - z) < .046 * home.size) ||
            (z > .24 && z < .36 && x < -.24 && x > -.39)) continue;
        trees.push({
          x, z,
          size: .62 + random() ** 1.4 * .68,
          yaw: random() * 6.283,
          ink: INKS[Math.floor(random() * INKS.length)]
        });
      }
    }
    const pines = new InstancedMesh(crownGeometry(24), new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: pineVertex, fragmentShader: pineFragment
    }), trees.length);
    const shadows = new InstancedMesh(shadowGeometry(), new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: shadowVertex,
      fragmentShader: /* glsl */`
        varying float vEnd;
        void main(){ gl_FragColor=vec4(.032,.062,.145,.62*(1.0-smoothstep(.25,1.02,vEnd))); }
      `, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true
    }), trees.length);
    pines.frustumCulled = shadows.frustumCulled = false;
    shadows.renderOrder = 2;
    const dummy = new Object3D(), color = new Color();
    trees.forEach(({ x, z, size, yaw, ink }, i) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.y = yaw;
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      pines.setMatrixAt(i, dummy.matrix);
      pines.setColorAt(i, color.set(ink));
      dummy.rotation.y = 0;
      dummy.updateMatrix();
      shadows.setMatrixAt(i, dummy.matrix);
    });
    scene.add(shadows, pines);
  }

  update(time, scroll) {
    this.uniforms.uTime.value = time;
    this.uniforms.uScroll.value = scroll;
  }
}
