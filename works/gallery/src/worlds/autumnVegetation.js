import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  IcosahedronGeometry, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial,
  Vector3, Vector4
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, valueNoise2D, wrap } from '../utils/random.js';
import { AUTUMN_PERIOD, FARMS, groundZ, riverDistance, roadDistance } from './autumnGeography.js';

const GROVES = [
  [.158,.105,.116,.145,0], [.286,.217,.095,.101,1], [.638,.084,.098,.076,2],
  [.904,.295,.105,.137,0], [.525,.350,.071,.062,1], [.137,.705,.091,.094,2],
  [.288,.769,.105,.128,0], [.475,.887,.060,.145,1], [.884,.867,.094,.090,3],
  [.706,1.080,.064,.131,0], [.221,1.148,.118,.125,3], [.914,1.256,.088,.109,1],
  [.217,1.545,.113,.112,0], [.492,1.641,.081,.125,2], [.867,1.718,.116,.164,3],
  [.135,1.867,.109,.128,1], [.330,2.066,.121,.114,2], [.773,2.078,.090,.089,0],
  [.892,2.246,.119,.116,2], [.073,2.349,.086,.101,1]
];

const PAINT = [
  [0xaa412a,0xb95536,0xd36c38,0xc35631,0xe08b49],
  [0xb66531,0xd08a40,0xe29448,0xc57230,0xe5a958],
  [0xb89341,0xd6b45b,0xe4be63,0xd9a945,0xe7c574],
  [0x606c43,0x7b8350,0x939759,0x727649,0xa4a368]
].map((group) => group.map((color) => new Color(color)));

function treeGeometry() {
  const rng = mulberry32(43);
  const base = new IcosahedronGeometry(1, 1);
  const points = base.attributes.position;
  const positions = [], normals = [], grains = [];
  // Interlocking crowns vary in size and height and leave an asymmetric outline.
  for (let i = 0; i < 13; i++) {
    const ring = i < 8;
    const spin = i * 2.39996;
    const distance = ring ? .0049 + rng() * .0038 : rng() * .0052;
    const size = ring ? .0037 + rng() * .0026 : .0037 + rng() * .0033;
    const center = new Vector3(Math.cos(spin) * distance, .016 - distance * .7 + rng() * .006,
      Math.sin(spin) * distance);
    const tone = rng() * .27 - .15;
    for (let j = 0; j < points.count; j++) {
      const x = points.getX(j), y = points.getY(j), z = points.getZ(j);
      const ripple = 1 + .18 * Math.sin(x * 19.0 + z * 8.1 + y * 13 + i);
      positions.push(center.x + x * size * ripple, center.y + y * size * ripple * 1.06,
        center.z + z * size * ripple);
      normals.push(x, y, z);
      grains.push(tone + .046 * Math.sin(x * 34 + y * 37));
    }
  }
  base.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('tintShift', new Float32BufferAttribute(grains, 1));
  return geometry;
}

function groveDistribution(detail) {
  const random = mulberry32(27436);
  const trees = [];
  for (const [cx, cy, rx, ry, family] of GROVES) {
    for (let i = 0; i < 260; i++) {
      const x = cx + (random() * 2 - 1) * rx, y = cy + (random() * 2 - 1) * ry;
      const contour = Math.hypot((x-cx)/rx,(y-cy)/ry);
      const noise = valueNoise2D(x * 25, y * 25, 218);
      if (contour > .63 + noise * .42 || random() > detail * (.10 + noise ** 1.3 * .60) ||
          riverDistance(x,y) < .017 || Math.abs(roadDistance(x,y)) < .022 ||
          FARMS.some(([fx,fy]) => Math.hypot(x-fx,y-fy) < .035) ||
          Math.hypot((x - .765) / .165, (y - .65) / .115) < 1 ||
          trees.some((tree) => Math.hypot(x - tree.x, y - tree.y) < .0125)) continue;
      const species = random() < .66 ? family : Math.floor(random() * PAINT.length);
      const color = PAINT[species][Math.floor(random() * PAINT[species].length)];
      trees.push({ x, y, color, size: .59 + random() ** .85 * .73, spin: random() * 6.28 });
    }
  }
  return trees;
}

export class AutumnVegetation {
  constructor(scene, quality) {
    this.trees = groveDistribution(quality.detail);
    this.gusts = [];
    this.object = new Object3D();
    const crownMat = new ShaderMaterial({
      vertexShader: /* glsl */`
        attribute float tintShift;
        varying vec3 vPaint, vPosition;
        varying float vLight;
        void main(){
          vec4 p=instanceMatrix*vec4(position,1.0);
          vPosition=position;
          vec3 n=normalize(mat3(instanceMatrix)*normal);
          float light=dot(n,normalize(vec3(-.42,.75,-.42)));
          vLight=.67+.32*light+.13*smoothstep(.004,.026,position.y)+tintShift;
          vPaint=instanceColor;
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }
      `,
      fragmentShader: /* glsl */`
        varying vec3 vPaint, vPosition;
        varying float vLight;
        ${glslNoise}
        void main(){
          float fleck=valueNoise(vPosition.xz*1400.0+vPosition.y*643.0)-.5;
          float grain=hash21(floor(vPosition.xz*3200.0+vPosition.y*1021.0))-.5;
          vec3 paint=vPaint*(vLight+fleck*.24+grain*.13);
          paint+=vec3(.059,.034,.012)*max(0.0,vLight-.55);
          gl_FragColor=vec4(paint,1.0);
        }
      `
    });
    const shadowGeometry = new PlaneGeometry(.050, .047);
    shadowGeometry.rotateX(-Math.PI / 2);
    const shadowMat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        ${glslNoise}
        void main(){
          vec2 p=(vUv-.5)*2.0;
          float hour=atan(p.y+.00001,p.x);
          float edge=.57+.067*sin(hour*7.0)+.048*cos(hour*11.0);
          float crown=1.0-smoothstep(edge-.04,edge+.14,length(p));
          float trunk=gaussian((p.x-.81*p.y)/.072)*(1.0-smoothstep(.48,.92,length(p)));
          gl_FragColor=vec4(.077,.050,.035,max(crown*.44,trunk*.50));
        }
      `
    });
    this.canopies = new InstancedMesh(treeGeometry(), crownMat, this.trees.length);
    this.shadows = new InstancedMesh(shadowGeometry, shadowMat, this.trees.length);
    this.shadows.renderOrder = 2;
    for (const mesh of [this.canopies, this.shadows]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(mesh);
    }
    this.canopies.setColorAt(0, PAINT[0][0]);
    this.dragAt = -1;
  }

  nearby(x, y, radius = .027) {
    return this.trees.find((tree) => {
      const dy = wrap(tree.y - y + AUTUMN_PERIOD / 2, AUTUMN_PERIOD) - AUTUMN_PERIOD / 2;
      return Math.hypot(x - tree.x, dy) < radius * tree.size;
    });
  }

  gust(x, y, dx, time) {
    if (time < this.dragAt + .055 || !this.nearby(x, y, .057)) return false;
    this.dragAt = time;
    this.gusts.push(new Vector4(x, y, time, Math.sign(dx) || 1));
    if (this.gusts.length > 5) this.gusts.shift();
    return true;
  }

  update(time, scroll) {
    this.gusts = this.gusts.filter((gust) => time - gust.z < 1.4);
    const object = this.object;
    let i = 0;
    for (const tree of this.trees) {
      const { x, y, size, spin } = tree;
      const viewZ = groundZ(y, scroll);
      if (Math.abs(viewZ) > .59) continue;
      object.position.set(x - .5, .0009, viewZ);
      object.scale.setScalar(size);
      let wind = Math.sin(time * 1.76 + x * 18 + y * 9) * .11 + Math.sin(time * 2.9 + spin) * .033;
      for (const gust of this.gusts) {
        const age = time - gust.z;
        const dy = wrap(y - gust.y + AUTUMN_PERIOD / 2, AUTUMN_PERIOD) - AUTUMN_PERIOD / 2;
        const distance = Math.hypot(x - gust.x, dy);
        const wave = (distance - age * .105) / .037;
        wind += Math.exp(-wave * wave - age * 2.5) * gust.w * .55 * Math.sin(age * 13 - distance * 27);
      }
      object.rotation.set(wind * .61, spin, wind);
      object.updateMatrix();
      this.canopies.setMatrixAt(i, object.matrix);
      this.canopies.setColorAt(i, tree.color);
      object.position.x += size * (.010 + wind * .009);
      object.position.z += size * .012;
      object.rotation.set(0, .24 + spin * .20, 0);
      object.updateMatrix();
      this.shadows.setMatrixAt(i++, object.matrix);
    }
    this.canopies.count = this.shadows.count = i;
    this.canopies.instanceColor.needsUpdate = true;
    this.canopies.instanceMatrix.needsUpdate = this.shadows.instanceMatrix.needsUpdate = true;
  }
}
