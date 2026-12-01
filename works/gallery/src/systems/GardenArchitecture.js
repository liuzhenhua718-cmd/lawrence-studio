import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry,
  ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, Path, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3
} from 'three';
import { createInkMaterial } from './InkWashMaterial.js';
import {
  buildStoneArchBridge, createCurvedRoofGeometry
} from './JiangnanArchitecture.js';
import { mulberry32 } from '../utils/random.js';

const TAU = Math.PI * 2;
export const GARDEN_GRADE = .012;
export const GARDEN_PAPER = 0xf4efe2;

export function createGardenInk(hex, { cutout = 0, ...options } = {}) {
  const material = createInkMaterial(hex, {
    paperHex: GARDEN_PAPER, fadeStrength: .08, bandedLight: 1.15, ...options
  });
  if (cutout) {
    // Keep the spaces between brush-painted leaves open in the depth buffer.
    material.uniforms.uCutout = { value: cutout };
    material.fragmentShader = 'uniform float uCutout;\n' + material.fragmentShader.replace(
      'col *= texture2D(uMap, vUv).rgb;',
      'vec4 pigment = texture2D(uMap, vUv); if (pigment.a < uCutout) discard; col *= pigment.rgb;'
    );
  }
  // Keep central courtyard & foliage vibrant while outer scroll margins gently dissolve into warm Xuan paper
  material.fragmentShader = material.fragmentShader.replace(
    'gl_FragColor = vec4(col, uOpacity);',
    `
      float depth = dot(vPosW.xz, vec2(.44, -.90));
      float side = abs(dot(vPosW.xz, vec2(.90, .44)));
      float paperEdge = max(smoothstep(.34, .76, side + wash * .20),
                            smoothstep(.28, .79, depth + wash * .24));
      float pocket = smoothstep(.34, .76, valueNoise(vPosW.xz * vec2(7.5, 10.5)));
      float foot = 1.0 - smoothstep(.008, .048 + pocket * .026, abs(vPosW.y));
      float veil = paperEdge * .66 + pocket * foot * .18;
      col = mix(col, uPaper, min(.86, veil));
      gl_FragColor = vec4(col, uOpacity);
    `
  );
  return material;
}

export function gardenTexture(textures, width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  textures.add(texture);
  return texture;
}

function fibers(ctx, rng, count) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rng() < .5 ? '#453f3020' : '#fff9dc42';
    ctx.fillRect(rng() * 512, rng() * 512, 1 + rng() * 12, .4 + rng());
  }
}

function paintedWall(textures, pattern) {
  return gardenTexture(textures, 512, 512, ctx => {
    const rng = mulberry32(183);
    const wash = ctx.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, '#f4efe2');
    wash.addColorStop(.42, '#fcf7ed');
    wash.addColorStop(.80, '#e7e0d1');
    wash.addColorStop(1, '#b4ae9e');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 68; i++) {
      const x = rng() * 512, y = rng() * 245 - 40;
      const width = 1.4 + rng() * 14, length = 28 + rng() * 138;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(width, length);
      const stain = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      stain.addColorStop(0, i % 3 ? '#706d5b3d' : '#9f806341');
      stain.addColorStop(.53, '#88867721');
      stain.addColorStop(1, '#88867700');
      ctx.fillStyle = stain;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (let y = 425, row = 0; y < 512; y += 29, row++) {
      for (let x = -(row % 2) * 50; x < 512; x += 100) {
        ctx.fillStyle = ['#a39f89', '#aca991', '#b4af96', '#969984'][Math.floor(rng() * 4)];
        ctx.fillRect(x + 1, y + 1, 98, 27);
        ctx.fillStyle = '#efe0ba49';
        ctx.fillRect(x + 2, y + 1, 96, 2);
      }
    }
    if (pattern) {
      const frame = new Path2D();
      if (pattern === 'hex') {
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6;
          frame.lineTo(256 + 86 * Math.cos(a), 226 + 79 * Math.sin(a));
        }
      } else if (pattern === 'flower') {
        frame.moveTo(256, 145);
        frame.bezierCurveTo(305, 109, 326, 155, 324, 179);
        frame.bezierCurveTo(376, 197, 364, 245, 326, 265);
        frame.bezierCurveTo(323, 311, 282, 312, 256, 293);
        frame.bezierCurveTo(228, 313, 185, 309, 185, 264);
        frame.bezierCurveTo(139, 242, 141, 198, 187, 179);
        frame.bezierCurveTo(185, 143, 222, 115, 256, 145);
      } else {
        frame.roundRect(176, 133, 160, 175, 10);
      }
      frame.closePath();
      ctx.fillStyle = '#535b4a';
      ctx.fill(frame);
      ctx.save();
      ctx.clip(frame);
      ctx.strokeStyle = '#d1b38a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      if (pattern === 'ice') {
        const lines = [
          [[161, 191], [217, 174], [270, 207], [269, 251], [214, 266], [169, 241]],
          [[205, 134], [217, 174], [223, 207], [269, 251], [294, 292], [295, 318]],
          [[291, 130], [280, 168], [270, 207], [309, 230], [342, 198]],
          [[214, 266], [220, 314]], [[269, 251], [309, 230], [337, 259]]
        ];
        for (const line of lines) line.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      } else {
        for (let j = -4; j <= 4; j++) {
          ctx.moveTo(150, 221 + j * 26);
          ctx.lineTo(360, 221 + j * 26);
          ctx.moveTo(151, 123 + j * 36);
          ctx.lineTo(362, 326 + j * 36);
          ctx.moveTo(151, 326 + j * 36);
          ctx.lineTo(362, 123 + j * 36);
        }
      }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#553a2e';
      ctx.lineWidth = 11;
      ctx.stroke(frame);
      ctx.strokeStyle = '#95775c';
      ctx.lineWidth = 3;
      ctx.stroke(frame);
    }
    fibers(ctx, rng, 2800);
  });
}

function paintedTiles(textures, columns, rows) {
  return gardenTexture(textures, 512, 512, ctx => {
    const rng = mulberry32(723 + columns);
    ctx.fillStyle = '#3c4947';
    ctx.fillRect(0, 0, 512, 512);
    const width = 512 / columns, height = 512 / rows;
    const pigments = ['#636e68', '#738078', '#818981', '#556565'];
    for (let i = 0; i < columns; i++) {
      const x = (i + .5) * width;
      const tilt = (rng() - .5) * width * .32;
      const tone = pigments[Math.floor(rng() * pigments.length)];
      for (let j = -1; j < rows; j++) {
        const y = (j + rng() * .19) * height;
        const offset = tilt * (y / 512) + (rng() - .5) * width * .16;
        ctx.beginPath();
        ctx.moveTo(x + offset - width * .36, y);
        ctx.quadraticCurveTo(x + offset, y - height * .18, x + offset + width * .37, y);
        ctx.lineTo(x + offset + width * .31, y + height * .87);
        ctx.quadraticCurveTo(x + offset, y + height * 1.18, x + offset - width * .34, y + height * .92);
        ctx.closePath();
        ctx.fillStyle = tone;
        ctx.fill();
        ctx.lineWidth = 1 + rng() * 2;
        ctx.strokeStyle = '#2e3d3c9c';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + offset - width * .14, y + height * .15);
        ctx.quadraticCurveTo(x + offset - width * .29, y + height * .39, x + offset - width * .15, y + height * (.53 + rng() * .39));
        ctx.strokeStyle = j % 3 ? '#cbd2bc54' : '#e4dcc28a';
        ctx.lineWidth = 1 + rng() * width * .18;
        ctx.stroke();
      }
    }
    fibers(ctx, rng, 4900);
  });
}

function paintedRock(textures, warm) {
  return gardenTexture(textures, 512, 512, ctx => {
    const rng = mulberry32(warm ? 352 : 231);
    ctx.fillStyle = warm ? '#c4b298' : '#b8bcb0';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 100; i++) {
      const x = rng() * 512, y = rng() * 512, r = 14 + rng() * 75;
      const wash = ctx.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, i % 3 ? '#525d5240' : '#fff0cc82');
      wash.addColorStop(1, '#81887500');
      ctx.fillStyle = wash;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 280; i++) {
      const x = rng() * 570 - 29, y = rng() * 550 - 19, s = 9 + rng() * 74;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + s * .35, y + s * .19, x + s * .05, y + s * .6, x + s * .37, y + s);
      ctx.strokeStyle = i % 4 ? '#3a413966' : '#242e25bd';
      ctx.lineWidth = .8 + rng() * (i % 4 ? 2.5 : 5.4);
      ctx.stroke();
      if (i % 4 === 0) {
        ctx.lineTo(x + s * .30, y + s * .72);
        ctx.lineTo(x - s * .05, y + s * .18);
        ctx.fillStyle = '#45514438';
        ctx.fill();
      }
    }
    fibers(ctx, rng, 3600);
  });
}

export function createGardenArchitecture(textures) {
  const ink = (hex, inkHex, inkStrength = .36, map = null) => createGardenInk(hex, {
    map, inkHex, inkStrength, doubleSide: true, paperStrength: .16
  });
  const stone = ink(0xc9c4b1, 0x6c7167);
  const trim = ink(0x818a7e, 0x404e45);
  const roof = ink(0xf9f8f1, 0x2d3e3e, .45, paintedTiles(textures, 22, 9));
  const pavilionRoof = ink(0xf9f8f1, 0x2d3e3e, .45, paintedTiles(textures, 10, 7));
  const rock = createGardenInk(0xf3f0e7, {
    map: paintedRock(textures, false), inkHex: 0x242b26, inkStrength: .74, contourScale: 1.3,
    doubleSide: true, paperStrength: .19
  });
  const perforatedRock = rock.clone();
  perforatedRock.uniforms.uMap.value = rock.uniforms.uMap.value;
  // The inward half of the tube lines the actual opening and collects dark ink.
  perforatedRock.fragmentShader = perforatedRock.fragmentShader.replace(
    'col += xuanPaper',
    'float cavity = smoothstep(0.22, 0.93, -cos(vUv.x * 6.283185)); col = mix(col, uInk, cavity * 0.76);\n        col += xuanPaper'
  );
  return {
    roof, pavilionRoof, ridge: ink(0x525e57, 0x29352f),
    walls: [null, 'ice', 'flower', 'hex'].map(pattern =>
      ink(0xfffffc, 0x948a7c, .18, paintedWall(textures, pattern))),
    plaster: ink(0xf2e7cf, 0xb9ac94, .15), soffit: ink(0x604d3b, 0x402f27),
    wood: ink(0x935e4b, 0x593e32), shadowWood: ink(0x65483b, 0x3f3028),
    lattice: ink(0xb38b65, 0x624b3a), stone, coping: stone, archStone: trim, trim,
    rock, perforatedRock, yellowRock: ink(0xfffdf1, 0x51483b, .65, paintedRock(textures, true)),
    deck: ink(0xd6ceb9, 0x868b7c), gold: ink(0xbda173, 0x796045),
    lantern: ink(0xf1c88c, 0xb97c50, .18)
  };
}

function add(group, geometry, mat, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function box(group, mat, w, h, d, x, y, z) {
  return add(group, new BoxGeometry(w, h, d), mat, x, y, z);
}

function cylinder(group, mat, top, bottom, h, x, y, z, sides = 8) {
  return add(group, new CylinderGeometry(top, bottom, h, sides), mat, x, y, z);
}

function molding(group, mat, points, r) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  add(group, new TubeGeometry(curve, Math.max(4, points.length * 2), r, 5), mat);
}

function grid(rows, columns, point) {
  const positions = [], uv = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      positions.push(...point(i / columns, j / rows));
      uv.push(i / columns, 1 - j / rows);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i, b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function beam(group, mat, width, height, a, b, y) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const mesh = box(group, mat, width, height, Math.hypot(dx, dz), (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
}

function balustrade(group, a, b, base, m, height = .013) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  beam(group, m.wood, .005, .0035, a, b, base + height);
  beam(group, m.shadowWood, .003, .0032, a, b, base + .0033);
  const n = Math.max(1, Math.ceil(l / .015));
  for (let i = 0; i <= n; i++) {
    const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
    const end = i === 0 || i === n;
    box(group, m.wood, end ? .0048 : .0028, height + .003, end ? .0048 : .0028, x, base + height / 2, z);
    if (end) box(group, m.lattice, .0054, .0022, .0054, x, base + height + .003, z);
  }
}

function column(group, m, x, z, base, top, radius) {
  cylinder(group, m.trim, radius * 1.45, radius * 1.65, .004, x, base + .002, z);
  cylinder(group, m.wood, radius * .86, radius, top - base, x, (base + top) * .5, z);
  box(group, m.shadowWood, radius * 2.65, .004, radius * 2.65, x, top - .001, z);
}

function lantern(group, m, x, y, z) {
  cylinder(group, m.shadowWood, .0008, .0008, .008, x, y, z, 5);
  const shade = add(group, new SphereGeometry(.0042, 8, 6), m.lantern, x, y - .007, z);
  shade.scale.y = 1.32;
  cylinder(group, m.gold, .0015, .0005, .005, x, y - .014, z, 5);
}

function polygonRoof(g, m, radius, height, peak, count, phase) {
  const corner = i => [Math.cos(phase + i * TAU / count), Math.sin(phase + i * TAU / count)];
  for (let k = 0; k < count; k++) {
    const a = corner(k), b = corner(k + 1);
    const point = (u, t) => {
      const lift = Math.abs(2 * u - 1) ** 5;
      const spread = radius * (.045 + .955 * t);
      return [(a[0] + (b[0] - a[0]) * u) * spread,
        height + peak * (.36 * (1 - t) + .64 * (1 - t) ** 2) + radius * .17 * lift * t ** 4,
        (a[1] + (b[1] - a[1]) * u) * spread];
    };
    add(g, grid(8, 14, point), m.pavilionRoof);
    molding(g, m.ridge, [0, .22, .52, .79, 1].map(t => point(0, t)), .00155);
    molding(g, m.soffit, [0, .2, .5, .8, 1].map(u => point(u, 1)), .0016);
  }
}

export function buildOctagonalPavilion(m, radius = .082) {
  const g = new Group();
  const phase = Math.PI / 8, base = .014;
  cylinder(g, m.trim, radius * .96, radius, .010, 0, .005, 0);
  cylinder(g, m.deck, radius * .93, radius * .96, .005, 0, .012, 0);
  const points = Array.from({ length: 8 }, (_, i) =>
    [Math.cos(phase + i * TAU / 8) * radius * .73, Math.sin(phase + i * TAU / 8) * radius * .73]);
  points.forEach(([x, z], i) => {
    const b = points[(i + 1) % 8];
    column(g, m, x, z, base, .073, .0035);
    beam(g, m.soffit, .006, .007, [x, z], b, .069);
    if (i % 4 !== 1) {
      balustrade(g, [x, z], b, base, m);
      beam(g, m.lattice, .009, .0026, [x, z], b, .021);
    }
    if (i % 2 === 0) lantern(g, m, (x + b[0]) / 2, .063, (z + b[1]) / 2);
  });
  for (const sign of [-1, 1]) {
    box(g, m.stone, .048, .006, .025, 0, .003, sign * radius * .88);
    box(g, m.deck, .045, .006, .018, 0, .008, sign * radius * .79);
  }
  polygonRoof(g, m, radius * 1.12, .074, .024, 8, phase);
  cylinder(g, m.shadowWood, radius * .53, radius * .53, .027, 0, .100, 0);
  polygonRoof(g, m, radius * .73, .108, .028, 8, phase);
  add(g, new SphereGeometry(.0073, 10, 8), m.gold, 0, .14, 0).scale.y = 1.10;
  add(g, new SphereGeometry(.0047, 10, 8), m.gold, 0, .15, 0);
  cylinder(g, m.gold, .0005, .0027, .009, 0, .157, 0);
  return g;
}

function gabledRoof(g, m, w, d, y, h) {
  add(g, createCurvedRoofGeometry(w, h, d), m.roof, 0, y, 0);
  const ext = d / 2 + .007;
  molding(g, m.ridge, [[0, y + h + .005, -ext], [0, y + h, -d * .37],
    [0, y + h, d * .37], [0, y + h + .005, ext]], .0025);
  for (const side of [-1, 1]) {
    const edge = side * (w / 2 + .005);
    molding(g, m.soffit, [[edge, y + .005, -ext - .003], [edge, y, -d * .36],
      [edge, y, d * .36], [edge, y + .005, ext + .003]], .0018);
    for (const end of [-1, 1]) {
      const points = [0, .28, .55, .8, 1].map(t => [edge * t,
        y + h * (.43 * (1 - t) + .57 * (1 - t) ** 2) + .004 * t ** 3, end * (ext + .003 * t ** 2)]);
      molding(g, m.ridge, points, .00165);
    }
  }
}

export function buildGardenHall(m, w, d, { open = false } = {}) {
  // The veranda faces local -X. The two ends remain accessible from paths or corridors.
  const g = new Group();
  const floor = .016, top = open ? .069 : .078;
  const front = -w / 2 - .018;
  box(g, m.trim, w + .036, .011, d + .025, -.009, .0055, 0);
  box(g, m.deck, w + .037, .007, d + .026, -.009, .0125, 0);
  if (!open) {
    box(g, m.walls[0], .0048, top - floor, d, w / 2 - .003, (top + floor) / 2, 0);
    for (const sign of [-1, 1]) {
      box(g, m.plaster, w * .84, top - floor, .0045, .010, (top + floor) / 2, sign * d / 2);
      const shape = new Shape().moveTo(-w * .42, 0);
      shape.quadraticCurveTo(-w * .22, .013, 0, .034);
      shape.quadraticCurveTo(w * .22, .013, w * .42, 0);
      shape.closePath();
      add(g, new ExtrudeGeometry(shape, { depth: .004, bevelEnabled: false }), m.plaster, 0, top, sign * (d / 2 - .003));
    }
  }
  const bays = Math.max(3, Math.round(d / .052));
  for (let i = 0; i <= bays; i++) {
    const z = d * (i / bays - .5);
    column(g, m, front + .004, z, floor, top, .00315);
    if (open || i === 0 || i === bays) column(g, m, w / 2 - .006, z, floor, top, .00315);
    if (i === bays) break;
    const next = z + d / bays, a = z + .003, b = next - .003;
    balustrade(g, [front + .004, z], [front + .004, next], floor, m);
    if (!open) {
      box(g, m.shadowWood, .0038, .012, b - a, -w * .29, floor + .006, (a + b) / 2);
      for (const y of [.034, .044, .061, .072]) beam(g, m.lattice, .0027, .0028,
        [-w * .29, a], [-w * .29, b], y);
      for (let j = 0; j <= 8; j++) {
        const at = a + (b - a) * j / 8;
        box(g, m.wood, .003, .044, .0018, -w * .29, .05, at);
        if (j % 2 === 0) box(g, m.gold, .0025, .005, .005, -w * .29, .044, at).rotation.x = Math.PI / 4;
      }
    }
    if (i % 2 === 0) lantern(g, m, front + .005, top - .005, (z + next) / 2);
  }
  box(g, m.soffit, w + .035, .006, d + .008, -.008, top - .002, 0);
  gabledRoof(g, m, w + .05, d + .020, top + .002, open ? .033 : .045);
  for (const sign of [-1, 1]) {
    box(g, m.stone, .043, .006, .018, front + .011, .003, sign * (d / 2 + .017));
    box(g, m.deck, .043, .006, .014, front + .011, .009, sign * (d / 2 + .011));
  }
  return g;
}

export function buildCorridorSegment(m, length, { reverse = false } = {}) {
  const g = new Group();
  const w = .059, top = .052;
  const side = reverse ? -1 : 1;
  box(g, m.trim, w, .009, length, 0, .0045, 0);
  box(g, m.deck, w + .003, .004, length, 0, .0105, 0);
  const bays = Math.max(1, Math.round(length / .049));
  for (let i = 0; i < bays; i++) {
    const step = length / bays, z = -length / 2 + step * i;
    box(g, m.walls[1 + i % 3], .0045, .042, step + .0003, side * .025, .032, z + step / 2);
    column(g, m, -side * .024, z, .012, top, .00285);
    balustrade(g, [-side * .024, z], [-side * .024, z + step], .012, m, .010);
  }
  column(g, m, -side * .024, length / 2, .012, top, .00285);
  box(g, m.soffit, w + .007, .004, length, 0, top, 0);
  gabledRoof(g, m, w + .003, length - .007, top, .020);
  return g;
}

export function buildCloudWallAndMoonGate(m, length, { gate = true, height = .080, phase = 0 } = {}) {
  const g = new Group();
  const radius = .032, center = .034;
  const crest = t => height + (gate ? .020 * Math.sin(Math.PI * t) ** 2 : 0) + .009 * Math.sin(2 * TAU * t + phase) + .003 * Math.sin(TAU * t + phase);
  const shape = new Shape().moveTo(-length / 2, -.001).lineTo(length / 2, -.001);
  for (let i = 32; i >= 0; i--) shape.lineTo(length * (i / 32 - .5), crest(i / 32));
  shape.closePath();
  if (gate) {
    const hole = new Path();
    hole.absarc(0, center, radius, 0, TAU, true);
    shape.holes.push(hole);
  }
  const geometry = new ExtrudeGeometry(shape, { depth: .007, bevelEnabled: false, curveSegments: 36 });
  geometry.translate(0, 0, -.0035);
  const pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / length + .5, pos.getY(i) / height);
  add(g, geometry, m.walls[0]);
  if (gate) {
    for (const face of [-1, 1]) {
      add(g, new TorusGeometry(radius + .0017, .0028, 8, 48), m.stone, 0, center, face * .0040);
      add(g, new TorusGeometry(radius + .0045, .0008, 6, 48), m.trim, 0, center, face * .0043);
    }
    box(g, m.deck, .058, .0034, .017, 0, .0018, 0);
  }
  for (const side of [-1, 1]) {
    const roofPoint = (t, q) => [length * (t - .5), crest(t) + .0053 * (1 - q) ** 1.55, side * .008 * q];
    add(g, grid(5, 36, (t, q) => roofPoint(side > 0 ? t : 1 - t, q)), m.roof);
    molding(g, m.ridge, Array.from({ length: 26 }, (_, i) => roofPoint(i / 25, 1)), .00125);
  }
  molding(g, m.ridge, Array.from({ length: 26 }, (_, i) => roofPointRidge(i / 25)), .00175);
  function roofPointRidge(t) { return [length * (t - .5), crest(t) + .0054, 0]; }
  return g;
}

export function buildWallPier(m, height = .072) {
  const g = new Group();
  const top = height + .003;
  box(g, m.stone, .016, .011, .016, 0, .0055, 0);
  box(g, m.walls[0], .0135, top - .008, .0135, 0, .008 + (top - .008) / 2, 0);
  box(g, m.roof, .021, .0042, .021, 0, top + .002, 0);
  box(g, m.ridge, .014, .0034, .014, 0, top + .0054, 0);
  return g;
}

export function buildZigzagBridge(m, points, width = .043) {
  const g = new Group();
  const elevation = .027;
  const edges = points.map(([x, z], i) => {
    const normal = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
    };
    const a = normal(points[Math.max(0, i - 1)], points[i || 1]);
    const b = i === points.length - 1 ? a : normal(points[i], points[i + 1]);
    const dot = 1 + a[0] * b[0] + a[1] * b[1];
    return [-1, 1].map(s => [x + s * width / 2 * (a[0] + b[0]) / dot, z + s * width / 2 * (a[1] + b[1]) / dot]);
  });
  for (let i = 1; i < points.length; i++) {
    const [a, b] = edges[i - 1], [c, d] = edges[i];
    const count = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / .020);
    const lerp = (a, b, t) => a + (b - a) * t;
    for (let k = 0; k < count; k++) {
      add(g, grid(1, 1, (u, t) => {
        const q = (k + .015 + t * .970) / count;
        return [lerp(lerp(a[0], c[0], q), lerp(b[0], d[0], q), u), elevation,
          lerp(lerp(a[1], c[1], q), lerp(b[1], d[1], q), u)];
      }), m.deck);
    }
    beam(g, m.trim, width * .90, .007, points[i - 1], points[i], elevation - .004);
    balustrade(g, a, c, elevation, m, .013);
    balustrade(g, b, d, elevation, m, .013);
  }
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    if (i === 0 || i === points.length - 1) {
      box(g, m.stone, .046, .018, width * 1.12, x, .009, z);
      box(g, m.deck, .031, .007, width, x, .019, z);
    } else {
      for (const side of [-1, 1]) {
        box(g, m.trim, .012, .027, .012, x, .011, z + side * .010);
        box(g, m.stone, .016, .005, .016, x, .021, z + side * .010);
      }
    }
  }
  return g;
}

export function buildGardenArchBridge(m, span, width) {
  return buildStoneArchBridge(span, width, .027, m);
}

function erodedStone(g, m, center, size, seed) {
  const rng = mulberry32(seed), phase = rng() * TAU;
  const [w, h, d] = size;
  const geo = grid(12, 18, (u, v) => {
    const a = u * TAU, t = v * Math.PI;
    const folds = 1 + .20 * Math.sin(5 * a + 4 * t + phase) + .13 * Math.cos(3 * a - 7 * t);
    return [(Math.sin(t) * Math.cos(a) * folds + .29 * Math.cos(t) ** 3) * w,
      (Math.cos(t) + .11 * Math.sin(4 * a + phase) * Math.sin(t) ** 2) * h,
      Math.sin(t) * Math.sin(a) * folds * d];
  });
  add(g, geo, m, ...center).rotation.y = phase;
}

function perforatedPeak(g, m, x, z, height, width, seed) {
  const f = seed * 1.77;
  const geo = grid(36, 14, (u, t) => {
    const a = t * TAU, b = -u * TAU;
    const wave = Math.sin(a * 3 + f), crag = Math.sin(a * 7 + f);
    const sx = Math.cos(a) * width * (.73 + .18 * wave);
    const sy = height * (.46 + .36 * Math.sin(a) + .07 * crag);
    const r = (.16 + .07 * Math.sin(a * 4 + f) + .04 * Math.cos(b * 5 + 3 * a)) * width;
    return [sx + r * Math.cos(b) * Math.cos(a) + .16 * width * Math.sin(a),
      sy + r * Math.cos(b) * Math.sin(a), .012 * Math.sin(a * 2 + f) + r * Math.sin(b) * 1.65];
  });
  add(g, geo, m, x, 0, z);
}

export function buildTaihuRockCluster(m, size, seed) {
  const g = new Group();
  const rng = mulberry32(seed);
  perforatedPeak(g, m.perforatedRock, 0, 0, size, size * .39, seed);
  perforatedPeak(g, m.perforatedRock, size * .31, -.010, size * .69, size * .30, seed + 2);
  erodedStone(g, m.rock, [-size * .20, size * .53, -.009], [size * .22, size * .46, size * .16], seed + 1);
  erodedStone(g, m.rock, [.013, size * .80, .006], [size * .16, size * .30, size * .13], seed + 3);
  for (let i = 0; i < 8; i++) {
    const x = (rng() - .5) * size * 1.33, z = (rng() - .5) * size * .64;
    const h = size * (.07 + rng() * .15);
    erodedStone(g, i % 3 === 0 ? m.yellowRock : m.rock, [x, h * .64, z],
      [h * 1.42, h, h * (.7 + rng() * .5)], seed + i + 10);
  }
  return g;
}

export function buildPondRockBank(m, points, seed) {
  const g = new Group();
  const rng = mulberry32(seed);
  for (const [x, z, size] of points) {
    const h = size * (.34 + rng() * .48);
    erodedStone(g, rng() < .64 ? m.rock : m.yellowRock, [x, .007, z], [size, h, size * .64], rng() * 1000);
    if (rng() > .48) {
      erodedStone(g, m.yellowRock, [x + .006 * (rng() - .5), .012 + h * .53, z + .005],
        [size * .70, h * .49, size * .53], rng() * 1000);
    }
  }
  return g;
}
