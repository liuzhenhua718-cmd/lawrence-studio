import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, ShaderMaterial
} from 'three';
import { mulberry32, wrap } from '../utils/random.js';
import { PERIOD, sampleGeography } from './oceanGeography.js';

const FEATURE_PALMS = [
  [.098,.032,1.08], [.253,.093,1.08], [.167,.174,.86], [.281,.217,.87], [.404,.600,1.02],
  [.851,.674,1.12], [.825,.735,.76], [.787,.799,.74], [.087,1.250,1.01], [.219,1.355,1.18],
  [.039,1.355,.90], [.884,1.146,.85], [.984,1.202,1.10], [.470,1.640,1.08], [.499,1.559,.82],
  [.489,1.725,.86], [.875,2.031,.95], [.848,2.118,1.14], [.926,2.074,.79],
  [.074,1.601,1.04], [.154,1.681,.85], [.112,1.818,1.12], [.246,1.862,.94], [.062,1.959,.88],
  [.960,1.512,.89], [.975,1.720,.78]
];

const BEACH_SHRUBS = [
  [.427,.346,1.13], [.459,.409,.85], [.482,.472,.83], [.472,.527,.52], [.449,.561,.64],
  [.377,.652,.58], [.361,.329,.39], [.510,.248,.45], [.339,.172,.49], [.917,.615,.62], [.930,.659,.52]
];

function palmCrown() {
  const position = [], colors = [], indices = [];
  const rng = mulberry32(37);
  const palette = [0x3d7d59, 0x5ca86b, 0x86cc7e, 0x70ba76, 0x4c8f62].map((value) => new Color(value));
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.39996 + (rng() - .5) * .32;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const length = i < 8 ? .019 + rng() * .006 : .011 + rng() * .0064;
    const girth = .00225 + rng() * .0011;
    const curl = (rng() - .5) * .010;
    const height = i < 8 ? .0048 + rng() * .0048 : .0095 + rng() * .006;
    const color = palette[i % palette.length];
    const start = position.length / 3;
    const segments = 11;
    for (let j = 0; j <= segments; j++) {
      const t = j / segments;
      const width = Math.pow(Math.sin(Math.PI * t), .8) * girth * (j % 2 === 0 ? 1 : .69) + .00003;
      const offset = t * t * curl;
      const y = height * Math.sin(t * 2.60) - t * t * .0038;
      for (const side of [-1, 0, 1]) {
        position.push(dx * length * t - dz * (offset + side * width),
          y - Math.abs(side) * width * .55, dz * length * t + dx * (offset + side * width));
        const factor = side === 0 ? 1.20 : side === 1 ? .95 : .79;
        colors.push(color.r * factor, color.g * factor, color.b * factor);
      }
      if (j === 0) continue;
      for (let side = 0; side <= 1; side++) {
        const a = start + (j - 1) * 3 + side;
        indices.push(a, a + 1, a + 3, a + 3, a + 1, a + 4);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function shrubCrown() {
  const rng = mulberry32(723);
  const base = new IcosahedronGeometry(1, 1);
  const vertices = base.attributes.position;
  const position = [], normals = [], colors = [];
  const palette = [0x42825b, 0x5fa86e, 0x7ac47b, 0x96d687, 0x519465].map((value) => new Color(value));
  for (let j = 0; j < 17; j++) {
    const angle = j * 2.39996;
    const radius = j < 11 ? .0053 + rng() * .0049 : rng() * .007;
    const scale = .0031 + rng() * .0035;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const height = .0042 + (.011 - radius) * .69 + rng() * .005;
    const color = palette[j % palette.length];
    for (let i = 0; i < vertices.count; i++) {
      const nx = vertices.getX(i), ny = vertices.getY(i), nz = vertices.getZ(i);
      position.push(x + nx * scale, height + ny * scale * .86, z + nz * scale);
      normals.push(nx, ny, nz);
      const tone = .87 + Math.max(0, ny) * .21;
      colors.push(color.r * tone, color.g * tone, color.b * tone);
    }
  }
  base.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

function shadowMaterial(color, opacity) {
  return new ShaderMaterial({
    uniforms: { uTint: { value: new Color(color) }, uOpacity: { value: opacity } },
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: /* glsl */`
      void main() {
        vec4 p = modelMatrix*instanceMatrix*vec4(position,1.0);
        p.xz+=p.y*vec2(.70,.78);
        p.y=.0016;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTint;
      uniform float uOpacity;
      void main() { gl_FragColor=vec4(uTint,uOpacity); }
    `
  });
}

function instances(scene, geometry, material, count, order = 0) {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function distribution(detail) {
  const rng = mulberry32(10864);
  const item = ([x, y, size]) => ({ x, y, size, spin: rng() * Math.PI * 2, bend: rng() * 6 });
  const palms = FEATURE_PALMS.map(item);
  const shrubs = BEACH_SHRUBS.filter(([x,y]) => sampleGeography(x,y) < -.014).map(item);
  const rocks = [];
  for (let i = 0; i < 6100; i++) {
    const x = -.04 + rng() * 1.12, y = rng() * PERIOD;
    const coast = sampleGeography(x, y);
    const grass = sampleGeography(x, y, 1);
    if (coast < -.016 && grass > -.034 && grass < -.004 && rng() < .68) {
      if (shrubs.length >= Math.round(172 * detail)) continue;
      const segregate = shrubs.every((s) => Math.hypot(s.x - x, s.y - y) > .012);
      if (segregate) shrubs.push(item([x, y, .44 + rng() ** 2 * .49]));
    } else if (coast > -.020 && coast < .008 && rng() < .10 && rocks.length < 76 * detail) {
      rocks.push(item([x, y, .18 + rng() ** 2 * .69]));
    }
  }
  for (const location of [[.586,.245,1.12],[.732,.841,1.22],[.751,.863,.69],[.924,.679,.39],[.486,.383,.51]]) {
    rocks.push(item(location));
  }
  return { palms, shrubs, rocks };
}

export class OceanVegetation {
  constructor(scene, quality) {
    this.plants = distribution(quality.detail);
    this.transform = new Object3D();
    const foliage = new MeshStandardMaterial({ vertexColors: true, roughness: .95, side: DoubleSide });
    const palm = palmCrown();
    const shrub = shrubCrown();
    const trunk = new CylinderGeometry(.00073, .00135, .025, 8, 1);
    trunk.translate(0, .0125, 0);
    const stone = new IcosahedronGeometry(1, 1);
    const { palms, shrubs, rocks } = this.plants;

    this.canopies = instances(scene, palm, foliage, palms.length);
    this.trunks = instances(scene, trunk, new MeshStandardMaterial({ color: 0x76653e, roughness: 1 }), palms.length);
    this.palmShadows = instances(scene, palm, shadowMaterial(0x566b54, .46), palms.length, 3);
    this.trunkShadows = instances(scene, trunk, shadowMaterial(0x625051, .42), palms.length, 2);
    this.shrubs = instances(scene, shrub, foliage, shrubs.length);
    this.shrubShadows = instances(scene, shrub, shadowMaterial(0x5f5759, .21), shrubs.length, 2);
    this.rocks = instances(scene, stone, new MeshStandardMaterial({ color: 0xd9cab3, roughness: .96 }), rocks.length);
    this.rockShadows = instances(scene, stone, shadowMaterial(0x706260, .24), rocks.length, 2);

    const rng = mulberry32(81);
    for (let i = 0; i < rocks.length; i++) {
      this.rocks.setColorAt(i, new Color().lerpColors(new Color(0xa5a49a), new Color(0xf4dac1), rng()));
    }
  }

  update(time, scroll) {
    const obj = this.transform;
    const project = (mesh, shadow, placements, getTransform) => {
      let i = 0;
      for (const plant of placements) {
        const y = wrap(plant.y + scroll + .40, PERIOD) - .40;
        getTransform(plant, y);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
        shadow.setMatrixAt(i++, obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      shadow.instanceMatrix.needsUpdate = true;
    };
    project(this.trunks, this.trunkShadows, this.plants.palms, ({ x, size, spin, bend }, y) => {
      obj.position.set(x - .5, -.001, y - .5);
      obj.rotation.set(.15 * Math.sin(bend), spin, -.18 * Math.cos(bend));
      obj.scale.setScalar(size);
    });
    project(this.canopies, this.palmShadows, this.plants.palms, ({ x, size, spin, bend }, y) => {
      const wind = .11 * Math.sin(time * 1.56 + bend) + .033 * Math.sin(time * 2.8 + spin);
      obj.position.set(x - .5 + size * .003 * Math.cos(bend), .024 * size,
        y - .5 + size * .003 * Math.sin(bend));
      obj.rotation.set(wind * .9, spin + wind * .28, -.09 + wind);
      obj.scale.setScalar(size);
    });
    project(this.shrubs, this.shrubShadows, this.plants.shrubs, ({ x, size, spin }, y) => {
      obj.position.set(x - .5, 0, y - .5);
      obj.rotation.set(0, spin, 0);
      obj.scale.setScalar(size);
    });
    project(this.rocks, this.rockShadows, this.plants.rocks, ({ x, size, spin, bend }, y) => {
      obj.position.set(x - .5, .0031 * size, y - .5);
      obj.rotation.set(.32, spin, bend * .22);
      obj.scale.set(.0080 * size, .0051 * size, .0064 * size);
    });
  }
}
