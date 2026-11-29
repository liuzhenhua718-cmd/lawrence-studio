import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector4
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';

export const paperGrain = /* glsl */`
float grain(vec2 p) {
  float tooth = hash21(floor(p * 1260.0)) - .5;
  float fibers = valueNoise(p * vec2(370.0, 1880.0)) - .5;
  return tooth * .046 + fibers * .038;
}
`;

export function paperPlane(scene, uniforms, fragment, { size = 1.3, y = 0, transparent = false } = {}) {
  const mesh = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    uniforms,
    transparent,
    depthWrite: !transparent,
    vertexShader: /* glsl */`
      varying vec2 p;
      void main() {
        p = position.xy * vec2(1.0, -1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 p;
      ${glslNoise}
      ${paperGrain}
      ${fragment}
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  scene.add(mesh);
  return mesh;
}

export function ink(color, options = {}) {
  return new MeshBasicMaterial({ color, side: DoubleSide, ...options });
}

export function silhouette(points, material) {
  const shape = new Shape();
  points.forEach(([x, z], i) => i ? shape.lineTo(x, z) : shape.moveTo(x, z));
  const geometry = new ShapeGeometry(shape);
  geometry.rotateX(Math.PI / 2);
  return new Mesh(geometry, material);
}

export function triangles(coords, material) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(coords, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}

export function spots(count) {
  return Array.from({ length: count }, () => new Vector4(0, 0, -100, 0));
}

export function stampSpot(field, x, z, time, strength = 1) {
  field.push(field.shift().set(x, z, time, strength));
}

export function egret(scene, scale = 1) {
  const white = ink(0xfffdf0);
  const tips = ink(0xb6b8ac);
  const bill = ink(0x8c7862);
  const dark = ink(0x3c4c48, { transparent: true, opacity: .17, depthWrite: false });
  const bird = new Group();
  const shadow = new Group();
  const wings = [];
  const shadowWings = [];
  const parts = [
    silhouette([[-.005,.018],[-.004,.003],[-.002,-.012],[.003,-.022],[.007,-.024],[.006,-.019],[.003,-.011],[.005,.008],[.002,.02]], white),
    silhouette([[.005,-.023],[.014,-.027],[.007,-.020]], bill)
  ];
  for (const part of parts) {
    bird.add(part);
    shadow.add(new Mesh(part.geometry, dark));
  }
  for (const side of [-1, 1]) {
    const outline = [[0,.006],[.008,-.006],[.019,-.010],[.032,-.005],[.041,.008],[.034,.005],
      [.037,.013],[.029,.008],[.030,.015],[.021,.008],[.019,.012],[.011,.006],[0,.012]];
    const mirror = (points) => points.map(([x,z]) => [x * side,z]);
    const wing = silhouette(mirror(outline), white);
    const feather = silhouette(mirror([[.029,-.004],[.041,.008],[.034,.005],[.037,.013],[.029,.008],[.03,.015],[.024,.008]]), tips);
    feather.position.y = .0005;
    wing.add(feather);
    wing.position.y = -.001;
    bird.add(wing);
    wings.push(wing);
    const shadowWing = new Mesh(wing.geometry, dark);
    shadowWing.position.y = -.0002;
    shadow.add(shadowWing);
    shadowWings.push(shadowWing);
  }
  bird.scale.setScalar(scale);
  shadow.scale.set(scale, 1, scale);
  scene.add(bird, shadow);
  return (x, z, heading, time, height = .075) => {
    bird.position.set(x, height, z);
    shadow.position.set(x + .031, .001, z + .033);
    bird.rotation.y = shadow.rotation.y = heading;
    const lift = .10 + .28 * Math.pow(.5 + .5 * Math.sin(time * 2.4), 5);
    wings.forEach((wing, i) => {
      wing.rotation.z = (i * 2 - 1) * lift;
      shadowWings[i].scale.x = Math.cos(lift);
    });
  };
}

export function skiff(scene, covered) {
  const root = new Group();
  const deck = new Group();
  root.add(deck);
  scene.add(root);
  const hull = ink(0x392d27);
  const wood = ink(covered ? 0x806348 : 0xa37347);
  const roof = ink(0x272e2c);
  const rib = ink(0x515952);
  const lantern = ink(0xffd486);
  const outline = [[0,-.058],[.011,-.041],[.015,-.022],[.015,.033],[.010,.049],[0,.054],
    [-.010,.049],[-.015,.033],[-.015,-.022],[-.011,-.041]];
  const hullMesh = silhouette(outline, hull);
  deck.add(hullMesh);
  const floor = silhouette(outline.map(([x, z]) => [x * .78, z * .82]), wood);
  floor.position.y = .002;
  deck.add(floor);
  for (const z of [-.035, .030, .039]) {
    const seat = silhouette([[-.011,z],[.011,z],[.011,z+.005],[-.011,z+.005]], hull);
    seat.position.y = .003;
    deck.add(seat);
  }
  if (covered) {
    const canopy = [];
    const bands = [];
    const archY = (x) => .009 + .013 * Math.sqrt(Math.max(0, 1 - (x / .015) ** 2));
    for (let i = 0; i < 10; i++) {
      const x = -.015 + i * .003;
      const next = x + .003;
      const a = archY(x), b = archY(next);
      canopy.push(x,a,-.021, next,b,-.021, next,b,.026, x,a,-.021, next,b,.026, x,a,.026);
      for (const z of [-.020, -.006, .009, .024]) {
        bands.push(x,a+.0004,z, next,b+.0004,z, next,b+.0004,z+.001,
          x,a+.0004,z, next,b+.0004,z+.001, x,a+.0004,z+.001);
      }
    }
    deck.add(triangles(canopy, roof), triangles(bands, rib));
  }
  const light = silhouette([[0,-.005],[.004,-.002],[.004,.003],[0,.005],[-.004,.003],[-.004,-.002]], lantern);
  light.position.set(.004, .008, -.029);
  deck.add(light);
  return { root, deck, light, lantern, tapped: -100 };
}

export function boatAt(boats, raycaster) {
  let choice;
  let closest = Infinity;
  for (const boat of boats) {
    const distance = raycaster.ray.distanceSqToPoint(boat.root.position);
    if (distance < .034 ** 2 && distance < closest) {
      closest = distance;
      choice = boat;
    }
  }
  return choice;
}
