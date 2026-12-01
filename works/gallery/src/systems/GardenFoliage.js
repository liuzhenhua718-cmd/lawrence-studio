import {
  BufferGeometry, Float32BufferAttribute, Group, Mesh
} from 'three';
import { batchArchitecture } from './JiangnanArchitecture.js';
import { createGardenInk, GARDEN_GRADE, gardenTexture } from './GardenArchitecture.js';
import { GARDEN_VISIBLE_Z } from './GardenLandscape.js';
import { mulberry32, wrap } from '../utils/random.js';
import { PERIOD } from '../worlds/BaseWorld.js';

const TAU = Math.PI * 2;
const palette = {
  bamboo: ['#225b3a', '#357a4c', '#529b5e', '#7ebc6e'],
  pine: ['#1e4b36', '#2e6847', '#448456', '#6ca46c'],
  maple: ['#99261c', '#c83b26', '#df5834', '#f08248'],
  peach: ['#c8566d', '#e47c8e', '#f4a8b4', '#fce0e2']
};
const crownInks = { bamboo: 0x1b442d, pine: 0x183c2a, maple: 0x6e1a12, peach: 0x9c3e52 };

function strokeLeaf(ctx, x, y, length, width, a, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * .38, -width, length, -width * .27);
  ctx.quadraticCurveTo(length * .51, width * .73, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function crownTexture(textures, style, shade) {
  return gardenTexture(textures, 512, 512, ctx => {
    const rng = mulberry32(119 + shade * 41);
    const colors = palette[style];
    if (style === 'bamboo') {
      for (let i = 0; i < 23; i++) {
        const a = i * 2.39996, r = Math.sqrt((i + .4) / 23);
        const x = 256 + Math.cos(a) * r * 153, y = 257 + Math.sin(a) * r * 151;
        const tilt = Math.sin(i * 1.7) * 1.02 - 1.4;
        ctx.beginPath();
        ctx.moveTo(254, 316);
        ctx.quadraticCurveTo((254 + x) / 2, y + 44, x, y);
        ctx.strokeStyle = shade ? '#6e7b6499' : '#414f43b8';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        for (let j = 0; j < 5; j++) {
          const color = colors[(shade + Math.floor(rng() * 3)) % colors.length];
          strokeLeaf(ctx, x, y, 39 + rng() * 75, 5 + rng() * 12, tilt + (j - 2) * .62, color);
        }
      }
      return;
    }

    const clusters = style === 'pine' ?
      [[133, 285, 76], [198, 189, 76], [254, 248, 103], [321, 168, 65], [374, 265, 73], [295, 325, 66]] :
      [[146, 181, 71], [213, 128, 55], [315, 151, 66], [368, 238, 76], [275, 234, 63], [134, 294, 64], [237, 353, 57], [326, 334, 70]];
    for (const [cx, cy, radius] of clusters) {
      const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      wash.addColorStop(0, colors[1] + 'd9');
      wash.addColorStop(.59, colors[1] + '7e');
      wash.addColorStop(1, colors[0] + '00');
      ctx.fillStyle = wash;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      for (let i = 0; i < 110; i++) {
        const a = rng() * TAU, r = radius * Math.sqrt(rng());
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        const tone = Math.min(3, Math.floor(rng() * 4 + (cy - y) / 110));
        const color = colors[Math.max(0, tone)];
        if (style === 'pine') {
          for (let k = 0; k < 4; k++) {
            strokeLeaf(ctx, x, y, 7 + rng() * 16, 1.5 + rng() * 2.3, -.4 + k * .68 + a, color);
          }
        } else {
          for (let k = 0; k < (style === 'maple' ? 5 : 3); k++) {
            strokeLeaf(ctx, x, y, 5 + rng() * 10, style === 'maple' ? 3.5 : 6, a + k * .9, color);
          }
        }
      }
    }
  });
}

function stalk(group, points, radii, material) {
  const positions = [], uv = [], indices = [];
  const sides = 7;
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j <= sides; j++) {
      const a = j * TAU / sides;
      positions.push(points[i][0] + Math.cos(a) * radii[i], points[i][1], points[i][2] + Math.sin(a) * radii[i]);
      uv.push(j / sides, i / (points.length - 1));
      if (i === points.length - 1 || j === sides) continue;
      const p = i * (sides + 1) + j, q = p + sides + 1;
      indices.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  group.add(new Mesh(geometry, material));
}

function crownGeometry() {
  const positions = [-.5, -.10, -.46, 0, .03, -.50, .5, -.10, -.46,
    -.5, -.06, 0, 0, .15, 0, .5, -.06, 0,
    -.5, -.11, .46, 0, .01, .50, .5, -.11, .46];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 1, .5, 1, 1, 1, 0, .5, .5, .5, 1, .5, 0, 0, .5, 0, 1, 0], 2));
  geometry.setIndex([0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 3, 6, 4, 4, 6, 7, 4, 7, 5, 5, 7, 8]);
  geometry.computeVertexNormals();
  return geometry;
}

export class GardenFoliage {
  constructor(scene, placements, textures, scrollZ) {
    this.scrollZ = scrollZ;
    const rng = mulberry32(582);
    const painted = {};
    for (const style of Object.keys(palette)) {
      painted[style] = Array.from({ length: style === 'bamboo' ? 2 : 1 }, (_, i) =>
        createGardenInk(0xf9f8f3, {
          map: crownTexture(textures, style, i), cutout: .32, doubleSide: true,
          inkHex: crownInks[style], inkStrength: .25, paperStrength: .15
        }));
    }
    const ink = (hex, inkHex) => createGardenInk(hex, { inkHex, inkStrength: .39 });
    const bamboo = [ink(0x5c7057, 0x34463a), ink(0x858973, 0x4d5949), ink(0x536b5c, 0x35453e)];
    const wood = ink(0x635446, 0x38312b);
    const card = crownGeometry();

    this.trees = placements.map(([style, x, y, size], index) => {
      const root = new Group(), branches = new Group(), leaves = new Group();
      root.scale.setScalar(size);
      root.add(branches, leaves);
      scene.add(root);
      const crown = (px, py, pz, w, d, turn, tone = 0) => {
        const leaf = new Mesh(card.clone(), painted[style][tone]);
        leaf.position.set(px, py, pz);
        leaf.scale.set(w, w, d);
        leaf.rotation.set((rng() - .5) * .36, turn, (rng() - .5) * .32);
        leaves.add(leaf);
      };
      if (style === 'bamboo') {
        for (let i = 0; i < 10; i++) {
          const a = i * 2.4, rr = Math.sqrt(rng()) * .037;
          const bx = Math.cos(a) * rr, bz = Math.sin(a) * rr;
          const lx = Math.cos(a + .4) * .025, lz = Math.sin(a + .4) * .025;
          const h = .078 + rng() * .063, r = .0011 + rng() * .00072;
          const at = t => [bx + lx * t ** 1.65, h * t, bz + lz * t ** 1.65];
          const points = [], radii = [];
          for (let j = 0; j <= 7; j++) {
            const t = j / 7, radius = r * (1 - .58 * t);
            if (j) { points.push(at(t - .012)); radii.push(radius); }
            points.push(at(t)); radii.push(radius * (j === 7 ? .24 : 1.40));
            if (j < 7) { points.push(at(t + .012)); radii.push(radius * 1.04); }
            if (j > 3 && (j + i) % 2 === 0) {
              const start = at(t - .13), end = at(t);
              end[0] += Math.cos(a + j) * .017;
              end[2] += Math.sin(a + j) * .019;
              stalk(branches, [start, end], [.00061, .00018], bamboo[i % 3]);
              crown(end[0], end[1], end[2], .039 + rng() * .022, .041 + rng() * .016, a + j, (j + index) % 2);
            }
          }
          stalk(branches, points, radii, bamboo[i % 3]);
        }
      } else {
        const pine = style === 'pine';
        const spine = [[0, 0, 0], [-.014, .027, .004], [-.005, .052, .004], [.018, .079, -.008], [.031, .113, .005]];
        stalk(branches, spine, [.009, .007, .0058, .0035, .001], wood);
        for (let j = 0; j < 6; j++) {
          const a = j * 2.38 + index;
          const from = spine[j < 3 ? 2 : 3], length = .024 + rng() * .042;
          const dx = Math.cos(a), dz = Math.sin(a);
          const end = [from[0] + dx * length, from[1] + .018 + rng() * .026, from[2] + dz * length];
          const bend = [(from[0] + end[0]) / 2, from[1] + .009, (from[2] + end[2]) / 2 - .007];
          stalk(branches, [from, bend, end], [.0037, .0025, .00085], wood);
          stalk(branches, [bend, [end[0] + dz * .02, end[1] + .006, end[2] - dx * .02]], [.0018, .00035], wood);
          crown(end[0], end[1], end[2], pine ? .104 : .077, pine ? .064 : .072, a);
          if (pine || j % 2 === 0) crown(end[0] + dz * .014, end[1] + .012, end[2] - dx * .014, .064, .048, a + .55);
        }
        crown(.033, .120, .004, .082, .062, .4);
      }
      // Each moving crown and fixed root use their own small material batches.
      batchArchitecture(branches);
      batchArchitecture(leaves);
      return { root, leaves, x, y, style, impulse: 0, touched: -100, phase: rng() * TAU };
    });
    card.dispose();
  }

  gust(x, y, dx, time) {
    for (const tree of this.trees) {
      const dy = wrap(tree.y - y + PERIOD / 2, PERIOD) - PERIOD / 2;
      const dist = Math.hypot(x - tree.x, dy);
      if (dist >= .16 || tree.style === 'pine') continue;
      const impulse = Math.sign(dx) * Math.min(.32, Math.abs(dx) * 9) * (1 - dist / .16);
      tree.impulse = Math.max(-.48, Math.min(.48, tree.impulse * Math.exp(-(time - tree.touched) * 2) + impulse));
      tree.touched = time;
    }
  }

  update(elapsed, scroll) {
    for (const tree of this.trees) {
      const z = this.scrollZ(tree.y, scroll);
      tree.root.visible = Math.abs(z) < GARDEN_VISIBLE_Z;
      tree.root.position.set(tree.x - .5, GARDEN_GRADE - .001, z);
      const age = elapsed - tree.touched;
      const bend = tree.impulse * Math.exp(-age * 2.2) * Math.cos(age * 10);
      const wind = Math.sin(elapsed * 1.8 + tree.phase);
      tree.root.rotation.z = -bend * .53 + wind * (tree.style === 'bamboo' ? .022 : .006);
      tree.leaves.rotation.z = -bend * .37 + wind * .025;
    }
  }
}
