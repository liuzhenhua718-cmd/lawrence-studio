import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  IcosahedronGeometry, InstancedMesh, Mesh, Object3D, PlaneGeometry,
  ShaderMaterial, Vector3, Vector4
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { groundZ, PERIOD } from '../worlds/BaseWorld.js';

export function softShadow(width, length, opacity = 0.40, tint = [0.075, 0.055, 0.042]) {
  const mesh = new Mesh(new PlaneGeometry(width, length), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: opacity }, uTint: { value: new Vector3(...tint) } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uOpacity;
      uniform vec3 uTint;
      void main() {
        vec2 p = abs(vUv - 0.5);
        float a = 1.0 - smoothstep(0.22, 0.495, max(p.x, p.y));
        gl_FragColor = vec4(uTint, a * uOpacity);
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

export function ovalShadow(width, length, opacity = 0.38, tint = [0.075, 0.055, 0.042]) {
  const mesh = new Mesh(new PlaneGeometry(width, length), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: opacity }, uTint: { value: new Vector3(...tint) } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uOpacity;
      uniform vec3 uTint;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float a = 1.0 - smoothstep(0.35, 0.98, length(p));
        gl_FragColor = vec4(uTint, a * uOpacity);
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

export function ridgeGeometry(peak = 0.62) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, peak, -0.5,
    -0.5, 0, 0.5, 0.5, 0, 0.5, 0, peak, 0.5
  ], 3));
  geometry.setIndex([0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 2, 5, 4, 2, 4, 1]);
  geometry.computeVertexNormals();
  return geometry;
}

function canopyGeometry(seed = 43, flatten = 1.04) {
  const rng = mulberry32(seed);
  const base = new IcosahedronGeometry(1, 1);
  const points = base.attributes.position;
  const positions = [];
  const normals = [];
  const grains = [];
  for (let i = 0; i < 13; i++) {
    const ring = i < 8;
    const spin = i * 2.39996;
    const distance = ring ? 0.0049 + rng() * 0.0038 : rng() * 0.0052;
    const size = ring ? 0.0037 + rng() * 0.0026 : 0.0037 + rng() * 0.0033;
    const center = new Vector3(
      Math.cos(spin) * distance,
      0.0155 - distance * 0.65 + rng() * 0.0058,
      Math.sin(spin) * distance
    );
    const tone = rng() * 0.27 - 0.15;
    for (let j = 0; j < points.count; j++) {
      const x = points.getX(j), y = points.getY(j), z = points.getZ(j);
      const ripple = 1 + 0.18 * Math.sin(x * 19.0 + z * 8.1 + y * 13 + i);
      positions.push(
        center.x + x * size * ripple,
        center.y + y * size * ripple * flatten,
        center.z + z * size * ripple
      );
      normals.push(x, y, z);
      grains.push(tone + 0.046 * Math.sin(x * 34 + y * 37));
    }
  }
  base.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('tintShift', new Float32BufferAttribute(grains, 1));
  return geometry;
}

export class FoliageSystem {
  constructor(scene, trees, {
    period = PERIOD,
    seed = 43,
    flatten = 1.04,
    warmLift = [0.048, 0.036, 0.016],
    shadowTint = [0.068, 0.056, 0.042],
    shadowOpacity = 0.42
  } = {}) {
    this.trees = trees;
    this.period = period;
    this.gusts = [];
    this.object = new Object3D();
    this.dragAt = -1;

    const crownMat = new ShaderMaterial({
      uniforms: { uWarm: { value: new Vector3(...warmLift) } },
      vertexShader: /* glsl */`
        attribute float tintShift;
        varying vec3 vPaint, vPosition;
        varying float vLight;
        void main() {
          vec4 p = instanceMatrix * vec4(position, 1.0);
          vPosition = position;
          vec3 n = normalize(mat3(instanceMatrix) * normal);
          float light = dot(n, normalize(vec3(-0.42, 0.75, -0.42)));
          vLight = 0.67 + 0.32 * light + 0.13 * smoothstep(0.004, 0.026, position.y) + tintShift;
          vPaint = instanceColor;
          gl_Position = projectionMatrix * modelViewMatrix * p;
        }
      `,
      fragmentShader: /* glsl */`
        varying vec3 vPaint, vPosition;
        varying float vLight;
        uniform vec3 uWarm;
        ${glslNoise}
        void main() {
          float fleck = valueNoise(vPosition.xz * 1400.0 + vPosition.y * 643.0) - 0.5;
          float grain = hash21(floor(vPosition.xz * 3200.0 + vPosition.y * 1021.0)) - 0.5;
          vec3 paint = vPaint * (vLight + fleck * 0.24 + grain * 0.13);
          paint += uWarm * max(0.0, vLight - 0.55);
          gl_FragColor = vec4(paint, 1.0);
        }
      `
    });

    const shadowGeo = new PlaneGeometry(0.050, 0.047);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uTint: { value: new Vector3(...shadowTint) },
        uOpacity: { value: shadowOpacity }
      },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        uniform vec3 uTint;
        uniform float uOpacity;
        ${glslNoise}
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float hour = atan(p.y + 0.00001, p.x);
          float edge = 0.57 + 0.067 * sin(hour * 7.0) + 0.048 * cos(hour * 11.0);
          float crown = 1.0 - smoothstep(edge - 0.04, edge + 0.14, length(p));
          float trunk = gaussian((p.x - 0.81 * p.y) / 0.072) * (1.0 - smoothstep(0.48, 0.92, length(p)));
          gl_FragColor = vec4(uTint, max(crown * uOpacity, trunk * (uOpacity + 0.06)));
        }
      `
    });

    const count = Math.max(1, trees.length);
    this.canopies = new InstancedMesh(canopyGeometry(seed, flatten), crownMat, count);
    this.shadows = new InstancedMesh(shadowGeo, shadowMat, count);
    this.shadows.renderOrder = 2;
    for (const mesh of [this.canopies, this.shadows]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(mesh);
    }
    if (trees.length > 0) this.canopies.setColorAt(0, trees[0].color);
  }

  nearby(x, y, radius = 0.030) {
    return this.trees.find((tree) => {
      const dy = wrap(tree.y - y + this.period / 2, this.period) - this.period / 2;
      return Math.hypot(x - tree.x, dy) < radius * tree.size;
    });
  }

  gust(x, y, dx, time) {
    if (time < this.dragAt + 0.055 || !this.nearby(x, y, 0.060)) return false;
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
      const { x, y, size, spin, yBase = 0.0009 } = tree;
      const viewZ = groundZ(y, scroll, this.period);
      if (Math.abs(viewZ) > 0.60) continue;
      object.position.set(x - 0.5, yBase, viewZ);
      object.scale.setScalar(size);
      let wind = Math.sin(time * 1.72 + x * 18 + y * 9) * 0.10 + Math.sin(time * 2.8 + spin) * 0.032;
      for (const gust of this.gusts) {
        const age = time - gust.z;
        const dy = wrap(y - gust.y + this.period / 2, this.period) - this.period / 2;
        const distance = Math.hypot(x - gust.x, dy);
        const wave = (distance - age * 0.105) / 0.037;
        wind += Math.exp(-wave * wave - age * 2.5) * gust.w * 0.55 * Math.sin(age * 13 - distance * 27);
      }
      object.rotation.set(wind * 0.60, spin, wind);
      object.updateMatrix();
      this.canopies.setMatrixAt(i, object.matrix);
      this.canopies.setColorAt(i, tree.color);

      object.position.x += size * (0.010 + wind * 0.009);
      object.position.y = 0.0012;
      object.position.z += size * 0.012;
      object.rotation.set(0, 0.24 + spin * 0.20, 0);
      object.updateMatrix();
      this.shadows.setMatrixAt(i++, object.matrix);
    }
    this.canopies.count = this.shadows.count = i;
    if (this.canopies.instanceColor) this.canopies.instanceColor.needsUpdate = true;
    this.canopies.instanceMatrix.needsUpdate = this.shadows.instanceMatrix.needsUpdate = true;
  }
}
