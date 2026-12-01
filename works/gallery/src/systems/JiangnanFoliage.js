import {
  CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, Mesh,
  PlaneGeometry, SRGBColorSpace, TubeGeometry, Vector3
} from 'three';
import { BANK_TOP, batchArchitecture, createJiangnanInk } from './JiangnanArchitecture.js';
import { ovalShadow } from './FoliageSystem.js';
import { PERIOD } from '../worlds/BaseWorld.js';
import { mulberry32, wrap } from '../utils/random.js';

export function scrollZ(chainage, scroll) {
  return wrap(chainage + scroll - .5 + PERIOD / 2, PERIOD) - PERIOD / 2;
}

function paintedTexture(textures, seed, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  draw(canvas.getContext('2d'), mulberry32(seed));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  textures.add(map);
  return map;
}

function brushLeaf(ctx, x, y, length, width, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length * .29, -width, length * .72, -width * .66, length, 0);
  ctx.bezierCurveTo(length * .65, width * .35, length * .22, width * .67, 0, 0);
  ctx.fill();
  ctx.restore();
}

export function createWillowCurtainTexture(textures) {
  return paintedTexture(textures, 613, (ctx, rng) => {
    const colors = ['38,66,54', '53,89,77', '72,106,88', '98,126,104', '46,78,64'];
    for (let i = 0; i < 24; i++) {
      const x = 58 + i * 17 + rng() * 16;
      const y = 88 + rng() * 118;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(22 + rng() * 36, 76 + rng() * 68);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, 'rgba(53,89,77,.28)');
      gradient.addColorStop(1, 'rgba(53,89,77,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (let i = 0; i < 56; i++) {
      const origin = 44 + i * 7.2 + rng() * 16;
      const top = 18 + rng() * 68 + Math.abs(i - 28) * 1.8;
      const height = 250 + rng() * 155 - Math.abs(i - 28) * 2.8;
      const reach = 26 + rng() * 48;
      const x = t => origin + reach * (1 - (1 - t) ** 2)
        + Math.sin(t * 3 + i * .55) * 7 * t;
      ctx.lineWidth = 1.4 + rng() * 1.5;
      ctx.strokeStyle = `rgba(45,77,58,${.48 + rng() * .28})`;
      ctx.beginPath();
      ctx.moveTo(x(0), top);
      for (let j = 1; j <= 24; j++) ctx.lineTo(x(j / 24), top + height * j / 24);
      ctx.stroke();
      for (let j = 0; j < 34; j++) {
        const t = (j + rng()) / 35;
        if (rng() < .05 + t * .12) continue;
        const direction = j % 2 ? 1 : -1;
        const color = colors[(i * 3 + j) % colors.length];
        brushLeaf(ctx, x(t), top + t * height, (18 + rng() * 26) * (1 - t * .30), 3.2 + rng() * 4.4,
          Math.PI / 2 + direction * (.24 + rng() * .68),
          `rgba(${color},${(.82 + rng() * .18) * (1 - t * .18)})`);
      }
    }
  });
}

export function createBambooLeafTexture(textures) {
  return paintedTexture(textures, 614, (ctx, rng) => {
    for (let i = 0; i < 46; i++) {
      const x = 250 + (rng() - .5) * 410;
      const y = 78 + rng() * 347;
      if (Math.hypot((x - 256) / 220, (y - 236) / 194) > 1) continue;
      const lean = x < 256 ? -1 : 1;
      ctx.strokeStyle = 'rgba(55,94,62,.47)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(252, 465);
      ctx.quadraticCurveTo(250 + (x - 252) * .34, y + 49, x, y);
      ctx.stroke();
      for (let j = 0; j < 7; j++) {
        brushLeaf(ctx, x + lean * j * 4, y + j * 2, 25 + rng() * 47, 6 + rng() * 8,
          -Math.PI / 2 + lean * (j * .32 + rng() * .24),
          `rgba(${['31,61,50', '53,89,77', '96,122,90'][j % 3]},${.72 + rng() * .27})`);
      }
    }
  });
}

export function createPlantainTexture(textures) {
  return paintedTexture(textures, 619, (ctx, rng) => {
    const drawBroadLeaf = (ox, oy, len, wid, angle, tone) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, `rgba(${tone[0]},.96)`);
      grad.addColorStop(.55, `rgba(${tone[1]},.94)`);
      grad.addColorStop(1, `rgba(${tone[2]},.88)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * .22, -wid * .95, len * .72, -wid * .88, len, 0);
      ctx.bezierCurveTo(len * .74, wid * .86, len * .22, wid * .92, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(31,56,42,.52)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(182,202,162,.76)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(len * .5, -2, len * .94, 0);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(148,176,136,.34)';
      ctx.lineWidth = 1.3;
      for (let i = 1; i <= 16; i++) {
        const t = i / 17;
        const x = t * len * .90;
        const half = Math.sin(t * Math.PI) * wid * .66;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 12, -half);
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 12, half);
        ctx.stroke();
      }
      ctx.restore();
    };
    const tones = [
      ['41,78,56', '64,104,74', '92,128,88'],
      ['33,66,49', '54,92,66', '80,116,78'],
      ['48,86,62', '74,114,80', '104,136,94']
    ];
    const blades = [
      [256, 420, 235, 58, -Math.PI / 2 - .62, 0],
      [256, 420, 255, 62, -Math.PI / 2 - .24, 1],
      [256, 420, 265, 64, -Math.PI / 2 + .18, 2],
      [256, 420, 232, 56, -Math.PI / 2 + .58, 0],
      [256, 412, 188, 48, -Math.PI / 2 - .02, 1]
    ];
    for (const [ox, oy, l, w, a, ti] of blades) {
      drawBroadLeaf(ox + (rng() - .5) * 14, oy, l, w, a + (rng() - .5) * .08, tones[ti]);
    }
  });
}

export function createTreeCanopyTexture(textures, style) {
  const peach = style === 'peach';
  return paintedTexture(textures, peach ? 616 : 615, (ctx, rng) => {
    const colors = peach ? ['143,92,83', '178,122,115', '203,164,156', '225,186,174', '239,216,203']
      : ['42,64,48', '58,82,56', '78,98,64', '102,114,74', '120,128,86'];
    const clusters = [[110, 250, 75], [168, 145, 85], [260, 122, 82], [339, 165, 101],
      [389, 247, 72], [275, 266, 98], [175, 311, 74], [311, 333, 66]];
    for (const [cx, cy, radius] of clusters) {
      if (peach) {
        const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.05);
        halo.addColorStop(0, 'rgba(203,164,156,.42)');
        halo.addColorStop(.55, 'rgba(225,186,174,.26)');
        halo.addColorStop(1, 'rgba(225,186,174,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(cx - radius * 1.1, cy - radius * 1.1, 2.2 * radius, 2.2 * radius);
        ctx.strokeStyle = '#322926cc';
        ctx.lineWidth = 3.2 + rng() * 2.8;
        ctx.beginPath();
        ctx.moveTo(253, 465);
        ctx.quadraticCurveTo((cx + 250) / 2, cy + 90, cx, cy);
        ctx.stroke();
        for (let i = 0; i < 82; i++) {
          const t = rng();
          const x = cx + (rng() - .5) * radius * 1.45;
          const y = cy + (rng() - .48) * radius * 1.05;
          brushLeaf(ctx, x, y, 10 + rng() * 22, 6 + rng() * 11, t * 6.28, `rgba(${colors[i % 5]},${.78 + rng() * .20})`);
        }
        continue;
      }
      const underpaint = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      underpaint.addColorStop(0, `rgba(${colors[1]},.45)`);
      underpaint.addColorStop(.50, `rgba(${colors[2]},.34)`);
      underpaint.addColorStop(1, `rgba(${colors[2]},0)`);
      ctx.fillStyle = underpaint;
      ctx.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius);
      for (let i = 0; i < 103; i++) {
        const t = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * radius;
        const x = cx + Math.cos(t) * r;
        const y = cy + Math.sin(t) * r * .74;
        brushLeaf(ctx, x, y, 8 + rng() * 25, 7 + rng() * 15, (rng() - .5) * 2.6,
          `rgba(${colors[i % colors.length]},${.64 + rng() * .34})`);
      }
    }
  });
}

function branch(group, material, points, radius) {
  const segments = 12;
  const sides = 6;
  const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const geometry = new TubeGeometry(path, segments, radius, sides, false);
  const pos = geometry.getAttribute('position');
  const centers = path.getSpacedPoints(segments);
  const vertex = new Vector3();
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j;
      vertex.fromBufferAttribute(pos, index).lerp(centers[i], .82 * i / segments);
      pos.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
  }
  geometry.computeVertexNormals();
  group.add(new Mesh(geometry, material));
}

function cardGeometry(willow) {
  const geometry = new PlaneGeometry(1, 1, 8, 10);
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = .5 - pos.getY(i);
    if (willow) pos.setXYZ(i, x * (.75 + t * .27), -t * (.62 + .38 * t), .72 * t - .30 * t * t + .15 * x * x);
    else pos.setXYZ(i, x, -.53 * t + .15 * (1 - 4 * x * x), t * .82);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class JiangnanFoliage {
  constructor(scene, trees, textures, atmosphere) {
    const makeMaterial = (map, far = false) => {
      const material = createJiangnanInk(0xffffff, {
        map, doubleSide: true, inkHex: 0x53664e,
        inkStrength: .12, paperStrength: .05, opacity: far ? .82 : .97
      }, atmosphere);
      material.depthWrite = false;
      material.forceSinglePass = true;
      material.alphaTest = .065;
      material.fragmentShader = material.fragmentShader
        .replace('col *= texture2D(uMap, vUv).rgb;', `
          vec4 leaf = texture2D(uMap, vUv);
          if (leaf.a < .065) discard;
          col *= leaf.rgb;
        `)
        .replace('vec4(col, uOpacity)', 'vec4(col, uOpacity * leaf.a)');
      if (far) material.uniforms.uBase.value.lerp(material.uniforms.uPaper.value, .25);
      return material;
    };
    const leaf = {
      willow: makeMaterial(createWillowCurtainTexture(textures)),
      bamboo: makeMaterial(createBambooLeafTexture(textures)),
      plantain: makeMaterial(createPlantainTexture(textures)),
      tree: makeMaterial(createTreeCanopyTexture(textures, 'tree')),
      peach: makeMaterial(createTreeCanopyTexture(textures, 'peach'))
    };
    const distant = Object.fromEntries(Object.entries(leaf).map(([style, material]) => [style, makeMaterial(material.uniforms.uMap.value, true)]));
    const bark = createJiangnanInk(0x4a4136, { inkHex: 0x302e2a, inkStrength: .24 }, atmosphere);
    const cane = createJiangnanInk(0x426657, { inkHex: 0x2b493c, inkStrength: .22 }, atmosphere);
    const curtains = cardGeometry(true);
    const crowns = cardGeometry(false);
    const rng = mulberry32(617);
    this.trees = trees.map(tree => {
      const { style, size, side, setback } = tree;
      const root = new Group();
      const h = size;
      const lean = -side * h * (style === 'willow' ? .36 : style === 'plantain' ? .06 : .13);
      const willow = style === 'willow';
      const bamboo = style === 'bamboo';
      const plantain = style === 'plantain';
      const far = setback >= .358;
      const count = willow ? 10 : plantain ? 4 : far ? 3 : style === 'peach' ? 6 : 5;
      const trunk = new Group();
      root.add(trunk);
      if (!bamboo && !plantain) branch(trunk, bark, [[0, 0, 0], [-lean * .28, h * .27, .003],
        [lean * .41, h * .61, -.003], [lean, h, 0]], h * .027);
      if (plantain) {
        const stem = new Mesh(new CylinderGeometry(h * .045, h * .072, h * .34, 6), cane);
        stem.position.y = h * .17;
        trunk.add(stem);
      }

      const strokes = [];
      const branchCount = willow ? 6 : plantain ? 0 : bamboo ? count - 1 : count - 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count + (rng() - .5) * .12) * Math.PI * 2;
        const outer = i < branchCount;
        const radius = willow ? (outer ? .41 : .16) : plantain ? .05 : bamboo ? (outer ? .23 : .10) : (outer ? .29 : .07);
        const x = Math.sin(a) * h * radius + lean * .70;
        const z = Math.cos(a) * h * radius;
        const top = plantain ? h * (.30 + rng() * .16) : h * (outer ? .77 + rng() * .19 : .96 + rng() * .15);
        const startX = bamboo ? x * .22 : lean * .40;
        const startZ = bamboo ? z * .2 : -.003;
        if (outer) branch(trunk, bamboo ? cane : bark, [[startX, bamboo ? 0 : h * .48, startZ],
          [x * .58, top * .76, z * .41], [x * .91, top * .98, z * .84], [x, top, z]], h * (bamboo ? .011 : .012));
        if (bamboo && outer) {
          for (const t of [.26, .46, .66, .82]) {
            const node = new Mesh(new CylinderGeometry(h * .013, h * .013, .00085, 5), bark);
            node.position.set(x * (.22 + t * .42), top * t, z * (.20 + t * .29));
            trunk.add(node);
          }
        }
        const mesh = new Mesh(willow ? curtains : crowns, (far ? distant : leaf)[style]);
        const spin = willow
          ? -side * (Math.PI / 2 - .28) + Math.sin(a) * .68 + (rng() - .5) * .28
          : a + (rng() - .5) * .44;
        const center = willow ? (outer ? .045 : .20) : plantain ? .02 : .29;
        mesh.position.set(x - Math.sin(spin) * h * center, top + h * (plantain ? .18 : .08),
          z - Math.cos(spin) * h * center);
        mesh.scale.set(h * (willow ? 1.08 : plantain ? 1.15 : bamboo ? 1.08 : 1.19),
          h * (willow ? (outer ? 1.07 : .71) : plantain ? .82 : .77), h * (bamboo ? .90 : .79));
        mesh.rotation.y = spin;
        mesh.renderOrder = 5;
        root.add(mesh);
        strokes.push({ mesh, spin });
      }
      batchArchitecture(trunk);
      const shadow = ovalShadow(h * (plantain ? 1.15 : 1.52), h * (plantain ? 1.05 : 1.32), far ? .10 : .18, [.27, .30, .24]);
      shadow.position.set(lean * .62 + .007, .00055, .012);
      root.add(shadow);
      scene.add(root);
      return { ...tree, root, strokes, phase: rng() * Math.PI * 2, gustAt: -10, impulse: 0 };
    });
  }

  update(elapsed, scroll) {
    for (const tree of this.trees) {
      const z = scrollZ(tree.y, scroll);
      tree.root.visible = Math.abs(z) < 1.18;
      if (!tree.root.visible) continue;
      tree.root.position.set(tree.x - .5, BANK_TOP, z);
      const age = elapsed - tree.gustAt;
      const gust = tree.impulse * Math.exp(-age * 1.95) * Math.cos(age * 8);
      for (const [i, { mesh, spin }] of tree.strokes.entries()) {
        const breeze = Math.sin(elapsed * 1.15 + tree.phase) * .043;
        const flutter = Math.sin(elapsed * 1.8 + i * .53 + tree.phase) * .015;
        const sway = breeze + flutter;
        mesh.rotation.set(sway * .45, spin + sway * .78, sway + gust);
      }
    }
  }

  gust(x, y, dx, time) {
    for (const tree of this.trees) {
      const dy = wrap(tree.y - y + PERIOD / 2, PERIOD) - PERIOD / 2;
      const distance = Math.hypot(tree.x - x, dy);
      if (distance > .17) continue;
      tree.impulse = Math.max(-.48, Math.min(.48, dx * 15)) * (1 - distance / .17);
      tree.gustAt = time;
    }
  }
}
