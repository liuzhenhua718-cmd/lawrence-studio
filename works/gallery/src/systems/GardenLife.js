import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshBasicMaterial, Object3D, PlaneGeometry, ShaderMaterial, SphereGeometry
} from 'three';
import { createGardenInk, gardenTexture } from './GardenArchitecture.js';
import { GARDEN_VISIBLE_Z, gardenZ, ponds, streamX, waterSDF } from './GardenLandscape.js';
import { mulberry32, wrap } from '../utils/random.js';

const TAU = Math.PI * 2;

function lotusMap(textures) {
  return gardenTexture(textures, 512, 512, ctx => {
    const rng = mulberry32(182);
    const wash = ctx.createRadialGradient(256, 256, 0, 256, 256, 259);
    wash.addColorStop(0, '#9b9e71');
    wash.addColorStop(.49, '#798865');
    wash.addColorStop(.83, '#536b58');
    wash.addColorStop(.96, '#65795b');
    wash.addColorStop(1, '#384d3f');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8400; i++) {
      ctx.fillStyle = rng() < .56 ? '#20432d22' : '#dfd19a28';
      ctx.fillRect(rng() * 512, rng() * 512, 1 + rng() * 6, 1 + rng());
    }
    for (let i = 0; i < 15; i++) {
      const a = i * TAU / 15, dx = Math.cos(a), dy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(256, 256);
      ctx.quadraticCurveTo(256 + dx * 118 - dy * 12, 256 + dy * 118 + dx * 12, 256 + dx * 251, 256 + dy * 251);
      ctx.strokeStyle = '#d8d39976';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(256 + dx * 103, 256 + dy * 103);
      ctx.quadraticCurveTo(256 + dx * 173 + dy * 4, 256 + dy * 173 - dx * 4, 256 + dx * 204 + dy * 24, 256 + dy * 204 - dx * 24);
      ctx.strokeStyle = '#d8d39946';
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }
  });
}

function radialSurface(rings, sides, point) {
  const pos = [], uv = [], indices = [];
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= sides; i++) {
      const [x, y, z] = point(i / sides, j / rings);
      pos.push(x, y, z);
      uv.push(.5 + x * .5, .5 - z * .5);
      if (j === rings || i === sides) continue;
      const a = j * (sides + 1) + i, b = a + sides + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function lotusPad() {
  return radialSurface(5, 32, (u, r) => {
    const a = .15 + u * (TAU - .47);
    const edge = r * (.943 + .032 * Math.sin(7 * a) + .022 * Math.cos(13 * a));
    return [Math.cos(a) * edge, .12 * r ** 4 + .072 * Math.sin(a * 5) * r ** 3 + .16 * Math.cos(a - .8) ** 8 * r ** 4, Math.sin(a) * edge];
  });
}

function petalGeometry() {
  const pos = [], uv = [], indices = [];
  for (let j = 0; j <= 6; j++) {
    const t = j / 6;
    for (let i = 0; i <= 4; i++) {
      const u = i / 4, side = (u * 2 - 1);
      const w = (Math.sin(Math.PI * t) ** .88 + .015) * .33;
      pos.push(side * w, t * (.20 + .36 * t) + side * side * w * .72, t * (1.35 - .40 * t));
      uv.push(u, t);
      if (j === 6 || i === 4) continue;
      const a = j * 5 + i;
      indices.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function paintedPetals(textures) {
  return gardenTexture(textures, 512, 512, ctx => {
    const wash = ctx.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, '#cc7d83');
    wash.addColorStop(.19, '#e9aeb0');
    wash.addColorStop(.47, '#f8dfce');
    wash.addColorStop(.78, '#fff0d5');
    wash.addColorStop(1, '#d5a568');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#c5947a52';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(256, 512);
      ctx.quadraticCurveTo(i * 64, 242, i * 62, 39);
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  });
}

function ink(hex, inkHex, map = null) {
  return createGardenInk(hex, { inkHex, map, inkStrength: .28, doubleSide: true, paperStrength: .13 });
}

function instanceInk(material) {
  // The shared ink vertex shader uses one model matrix per mesh.
  material.vertexShader = material.vertexShader.replace(
    'vec4 wp = modelMatrix * vec4(position, 1.0);',
    'mat4 model = modelMatrix * instanceMatrix; vec4 wp = model * vec4(position, 1.0);'
  ).replace(
    'vNormalW = (normalMatrix * normal) * mat3(viewMatrix);',
    `mat3 instance = mat3(instanceMatrix);
        vec3 axisLengthSq = vec3(dot(instance[0], instance[0]), dot(instance[1], instance[1]), dot(instance[2], instance[2]));
        vec3 instanceNormal = instance * (normal / max(axisLengthSq, vec3(1e-8)));
        vNormalW = (normalMatrix * instanceNormal) * mat3(viewMatrix);`
  );
  return material;
}

function koiMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = modelMatrix[3].x * 422.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vec2 p = vUv * 2. - 1.;
        p.x += .35 * sin(uTime * 11. + vPhase + p.y * 4.8) * smoothstep(-.16, .92, p.y);
        float body = 1. - smoothstep(.88, 1.02, length(vec2(p.x * (1.65 + .84 * p.y), (p.y + .25) * 1.57)));
        float tail = smoothstep(.20, .47, p.y) * (1. - smoothstep(.73, .99, p.y))
          * (1. - smoothstep(.07 + .48 * (p.y - .25), .19 + .59 * (p.y - .25), abs(p.x)));
        float fin = (1. - smoothstep(.73, 1., length(vec2((abs(p.x) - .40) * 3.7, (p.y + .012 - abs(p.x) * .25) * 8.))));
        float mask = max(body, max(tail * .57, fin * .52));
        if (mask < .08) discard;
        vec3 pearl = vec3(.86, .76, .60);
        vec3 vermilion = vec3(.54, .22, .15);
        float patches = sin(p.y * 10.8 + p.x * 2.3 + .56 * sin(vPhase)) - cos(p.x * 5.2 - p.y * 8.2) * .28;
        vec3 col = mix(pearl, vermilion, smoothstep(.03, .24, patches));
        col = mix(col * .68, col, 1. - smoothstep(.17, .60, abs(p.x)));
        gl_FragColor = vec4(col, mask * .87);
      }
    `
  });
}

function cup(m) {
  const g = new Group();
  const base = radialSurface(7, 22, (u, r) => {
    const a = u * TAU;
    return [Math.cos(a) * r * .0074, .0012 + .004 * r ** 3, Math.sin(a) * r * .0045];
  });
  g.add(new Mesh(base, m.bowl));
  const wine = new Mesh(radialSurface(1, 18, (u, r) =>
    [Math.cos(u * TAU) * r * .0059, .0037, Math.sin(u * TAU) * r * .0035]), m.wine);
  g.add(wine);
  for (const side of [-1, 1]) {
    const ear = new Mesh(new SphereGeometry(1, 8, 4), m.bowl);
    ear.scale.set(.0030, .0009, .0023);
    ear.position.set(0, .0044, side * .0058);
    g.add(ear);
  }
  return g;
}

function leafFall(scene, textures, quality, sources, rng) {
  const map = gardenTexture(textures, 128, 128, ctx => {
    ctx.scale(2, 2);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(31, 56);
    ctx.quadraticCurveTo(28, 39, 15, 35);
    ctx.lineTo(6, 15);
    ctx.lineTo(23, 22);
    ctx.lineTo(33, 5);
    ctx.lineTo(40, 21);
    ctx.lineTo(58, 12);
    ctx.lineTo(51, 32);
    ctx.quadraticCurveTo(43, 39, 31, 56);
    ctx.fill();
  });
  const count = quality.tier === 'high' ? 52 : 36;
  const leaves = new InstancedMesh(new PlaneGeometry(.011, .012).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map, alphaTest: .38, side: DoubleSide }), count);
  leaves.frustumCulled = false;
  const drift = Array.from({ length: count }, (_, i) => {
    const [x, y, style] = sources[i % sources.length];
    leaves.setColorAt(i, new Color(style === 'peach' ? 0xd3a8a4 : i % 2 ? 0x9c6351 : 0xb48467));
    return { x: x + (rng() - .5) * .115, y: y + (rng() - .5) * .151, phase: rng(), speed: .115 + rng() * .12 };
  });
  scene.add(leaves);
  const pose = new Object3D();
  return (elapsed, scroll) => {
    drift.forEach((p, i) => {
      const t = (elapsed * p.speed + p.phase) % 1;
      const z = gardenZ(p.y + t * .100, scroll);
      pose.position.set(p.x - .5 + Math.sin(t * TAU + i) * .032, .014 + (1 - t) * .157, z);
      pose.scale.setScalar(Math.abs(z) < GARDEN_VISIBLE_Z ? Math.min(1, t * 8, (1 - t) * 9) : 0);
      pose.rotation.set(t * 5.1, t * 3.1 + i, t * 4.6);
      pose.updateMatrix();
      leaves.setMatrixAt(i, pose.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  };
}

export class GardenLife {
  constructor(scene, textures, quality, petalSources, crossings) {
    const rng = mulberry32(1920);
    const lotus = ink(0xfffdf1, 0x254c33, lotusMap(textures));
    const blossom = ink(0xfff4e5, 0x9d6964, paintedPetals(textures));
    const pollen = ink(0xd4aa52, 0x927544);
    const padGeo = lotusPad(), petalGeo = petalGeometry();
    const heart = new SphereGeometry(1, 8, 5);
    const nearCrossing = (x, y) => crossings.some(([a, b]) => Math.hypot(x - a, y - b) < .035);

    this.lotuses = [];
    const colonies = [
      [.32, .30, 34], [.54, .33, 24], [.33, .61, 24], [.56, .655, 18], [.63, .47, 12],
      [.415, 1.86, 28], [.66, 1.77, 25], [.55, 2.08, 36], [.70, 2.03, 17]
    ];
    const populate = (pose, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      pose.position.set(x, y, z);
      pose.scale.set(sx, sy, sz);
      pose.rotation.set(rx, ry, rz, 'YXZ');
      pose.updateMatrix();
      return pose.matrix;
    };
    const padPose = new Object3D(), bloomPart = new Object3D();
    let flowers = 0;
    for (const [cx, cy, n] of colonies) {
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996, r = .073 * Math.sqrt(i / n) * (.72 + .4 * rng());
        const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a) * .75;
        const size = .010 + rng() * .014;
        if (waterSDF(x, y) > -size * .54 || nearCrossing(x, y)) continue;
        const pad = populate(padPose, 0, .001 + rng() * .0032, 0, size, size, size * (.86 + rng() * .24),
          0, rng() * TAU, (rng() - .5) * .20).clone();
        const flower = i % 6 === 0 ? {
          index: flowers++,
          x: .004 + rng() * .006,
          y: .012 + rng() * .006,
          size: .006 + rng() * .004
        } : null;
        this.lotuses.push({ pad, flower, x, y, phase: rng() * TAU });
      }
    }
    const batch = (geometry, material, count) => {
      const mesh = new InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    };
    const lotusInk = instanceInk(lotus);
    this.pads = batch(padGeo, lotusInk, this.lotuses.length);
    this.stems = batch(heart, lotusInk, flowers);
    this.petals = batch(petalGeo, instanceInk(blossom), flowers * 13);
    this.centers = batch(heart, instanceInk(pollen), flowers);
    this.lotusPose = new Object3D();
    this.lotusMatrix = this.lotusPose.matrix.clone();
    this.lotuses.forEach(({ flower }) => {
      if (!flower) return;
      const { x, y, size } = flower;
      flower.stem = populate(bloomPart, x, .006, .003, .0014, .007, .0014, 0, 0, .24).clone();
      flower.center = populate(bloomPart, x + .002, y + .003, .003, .0026, .0019, .0026).clone();
      flower.petals = Array.from({ length: 13 }, (_, j) => {
        const outer = j < 8, scale = size * (outer ? 1.18 : .84);
        return populate(bloomPart, x + .002, y, .003, scale, scale, scale,
          outer ? -.10 : -.56, outer ? TAU * j / 8 : TAU * (j - 8) / 5 + .3).clone();
      });
    });

    const fishGeo = new PlaneGeometry(.024, .068).rotateX(-Math.PI / 2);
    this.fishInk = koiMaterial();
    this.kois = Array.from({ length: 8 }, (_, i) => {
      const mesh = new Mesh(fishGeo, this.fishInk);
      mesh.scale.setScalar(.63 + rng() * .33);
      scene.add(mesh);
      const pond = ponds[i >> 2];
      return { mesh, pond, angle: rng() * TAU, radius: .057 + rng() * .080,
        speed: (.48 + rng() * .32) * (i % 2 ? 1 : -1), dart: 0, offset: (rng() - .5) * .066 };
    });

    const cupColors = { bowl: ink(0xc9c59d, 0x54726a), wine: ink(0xb48249, 0x93633b) };
    this.cups = Array.from({ length: 4 }, (_, i) => {
      const group = cup(cupColors);
      scene.add(group);
      return { group, phase: i / 4 + .12 };
    });
    this.updateLeaves = leafFall(scene, textures, quality, petalSources, rng);
  }

  scatter(ground) {
    for (const koi of this.kois) {
      if (!koi.mesh.visible || Math.hypot(koi.mesh.position.x - ground.x, koi.mesh.position.z - ground.z) > .29) continue;
      if (koi.dart < .25) koi.speed *= -1;
      koi.dart = 1;
    }
  }

  update(dt, elapsed, scroll) {
    const pose = this.lotusPose, matrix = this.lotusMatrix;
    this.lotuses.forEach(({ pad, flower, x, y, phase }, i) => {
      const z = gardenZ(y, scroll);
      const visible = Math.abs(z) < GARDEN_VISIBLE_Z;
      pose.position.set(x - .5, .001 + .0012 * Math.sin(elapsed * 1.3 + phase), visible ? z : 5);
      pose.rotation.x = .034 * Math.sin(elapsed * 1.6 + phase);
      pose.updateMatrix();
      this.pads.setMatrixAt(i, matrix.multiplyMatrices(pose.matrix, pad));
      if (!flower) return;
      const { index } = flower;
      this.stems.setMatrixAt(index, matrix.multiplyMatrices(pose.matrix, flower.stem));
      this.centers.setMatrixAt(index, matrix.multiplyMatrices(pose.matrix, flower.center));
      flower.petals.forEach((petal, j) => this.petals.setMatrixAt(index * 13 + j, matrix.multiplyMatrices(pose.matrix, petal)));
    });
    for (const mesh of [this.pads, this.stems, this.centers, this.petals]) mesh.instanceMatrix.needsUpdate = true;

    this.fishInk.uniforms.uTime.value = elapsed;
    for (const koi of this.kois) {
      const { mesh, pond, radius, offset } = koi;
      koi.dart = Math.max(0, koi.dart - dt * .62);
      const speed = koi.speed * (1 + koi.dart * 2.6);
      koi.angle = wrap(koi.angle + dt * speed, TAU);
      const x = pond.x + Math.cos(koi.angle) * radius + offset;
      const y = pond.y + Math.sin(koi.angle) * radius * 1.14;
      const z = gardenZ(y, scroll);
      mesh.visible = Math.abs(z) < GARDEN_VISIBLE_Z;
      mesh.position.set(x - .5, .0009, z);
      mesh.rotation.y = Math.atan2(-Math.sin(koi.angle), Math.cos(koi.angle) * 1.14) + (speed < 0 ? Math.PI : 0);
    }

    for (const { group, phase } of this.cups) {
      const t = (phase + elapsed * .025) % 1;
      const y = .845 + t * .73;
      const z = gardenZ(y, scroll);
      group.visible = Math.abs(z) < GARDEN_VISIBLE_Z;
      group.scale.setScalar(Math.min(1, t * 22, (1 - t) * 22));
      group.position.set(streamX(y) - .5 + Math.sin(elapsed * 1.5 + phase * 5) * .0055, .0014, z);
      group.rotation.set(.08 * Math.sin(elapsed * 2 + phase * 5), Math.sin(t * 25 + elapsed * .46) * .9, 0);
    }
    this.updateLeaves(elapsed, scroll);
  }
}
