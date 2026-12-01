import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry,
  ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, Shape, SRGBColorSpace,
  TubeGeometry, Vector3
} from 'three';
import { createInkMaterial } from './InkWashMaterial.js';
import { softShadow } from './FoliageSystem.js';
import { mulberry32 } from '../utils/random.js';
import { PERIOD } from '../worlds/BaseWorld.js';

const SIZE = 512;
export const BANK_TOP = 0.014;
const WOOD = '#483124';
export const JIANGNAN_INK = { paperHex: 0xf3f0e6, fadeStrength: 0 };

export function createJiangnanInk(hex, options, atmosphere) {
  const material = createInkMaterial(hex, { ...JIANGNAN_INK, ...options });
  material.uniforms.uJiangnanMist = atmosphere.mist;
  material.uniforms.uJiangnanTime = atmosphere.time;
  material.fragmentShader = material.fragmentShader
    .replace('varying vec3 vNormalW;', 'uniform float uJiangnanMist, uJiangnanTime;\n varying vec3 vNormalW;')
    .replace('gl_FragColor = vec4(col, uOpacity);', `
      float depth = dot(vPosW.xz, vec2(.44, -.90));
      float edgeDistance = abs(dot(vPosW.xz, vec2(.90, .44)));
      float paperEdge = max(smoothstep(.34, .76, edgeDistance + wash * .20),
                            smoothstep(.26, .78, depth + wash * .26));
      float pocket = smoothstep(.34, .78, valueNoise(vec2(vPosW.x * 7.2 + uJiangnanTime * .014, vPosW.z * 11.4 - uJiangnanTime * .038)));
      float foot = 1.0 - smoothstep(.006, .042 + pocket * .026, abs(vPosW.y));
      float veil = uJiangnanMist * (paperEdge * .70 + pocket * foot * .22);
      col = mix(col, uPaper, min(.90, veil));
      gl_FragColor = vec4(col, uOpacity);
      #include <colorspace_fragment>
    `);
  return material;
}

function texture(textures, seed, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  draw(canvas.getContext('2d'), mulberry32(seed));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  textures.add(map);
  return map;
}

function fibers(ctx, rng, count, alpha) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rng() > .5 ? `rgba(50,55,48,${rng() * alpha})` : `rgba(255,250,228,${rng() * alpha})`;
    ctx.fillRect(rng() * SIZE, rng() * SIZE, 1 + rng() * 8, .4 + rng());
  }
}

function wash(ctx, x, y, w, h, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, `rgba(${color},${alpha})`);
  gradient.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function createRoofTileTexture(textures) {
  return texture(textures, 84, (ctx, rng) => {
    ctx.fillStyle = '#293b40';
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (let y = -18, row = 0; y < SIZE; y += 18 + rng() * 13, row++) {
      for (let x = -32 + (row % 2) * 12; x < SIZE;) {
        const w = 14 + rng() * 16;
        const h = 18 + rng() * 12;
        const tone = 32 + Math.round(rng() * 37);
        const drift = (rng() - .5) * 6;
        ctx.fillStyle = `rgba(${tone},${tone + 11},${tone + 12},${.31 + rng() * .51})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w * .6, y - 5, x + w, y + drift);
        ctx.lineTo(x + w - 2, y + h);
        ctx.quadraticCurveTo(x + w * .55, y + h + 5, x - 2, y + h - drift);
        ctx.fill();
        if (rng() > .13) {
          ctx.strokeStyle = `rgba(22,34,37,${.19 + rng() * .45})`;
          ctx.lineWidth = 1 + rng() * 2;
          ctx.beginPath();
          ctx.moveTo(x + 1, y + h - drift);
          ctx.quadraticCurveTo(x + w * .54, y + h + 5, x + w * (.74 + rng() * .31), y + h);
          ctx.stroke();
        }
        if (rng() > .32) wash(ctx, x + w * .5, y + h * .51, w * .51, h * .72, '152,172,179', .08 + rng() * .22);
        x += w;
      }
    }
    for (let i = 0; i < 46; i++) wash(ctx, rng() * SIZE, rng() * SIZE, 14 + rng() * 79,
      12 + rng() * 65, i % 6 ? '25,43,47' : '100,123,116', .10 + rng() * .26);
    for (let x = 9; x < SIZE; x += 16 + rng() * 7) {
      const drift = (rng() - .5) * 8;
      for (let y = 3; y < SIZE; y += 11 + rng() * 27) {
        ctx.strokeStyle = rng() < .28 ? '#b1bdba55' : '#15272e88';
        ctx.lineWidth = .7 + rng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x + drift * y / SIZE, y);
        ctx.quadraticCurveTo(x + 2 + drift * y / SIZE, y + 9, x + drift * y / SIZE, y + 18);
        ctx.stroke();
      }
    }
    fibers(ctx, rng, 4200, .20);
  });
}

function masonry(ctx, rng, top, rowHeight, columns) {
  const width = SIZE / columns;
  for (let row = 0; top + row * rowHeight < SIZE; row++) {
    for (let i = -1; i < columns; i++) {
      const x = (i + (row % 2) * .5) * width;
      const y = top + row * rowHeight;
      const gray = Math.round(102 + rng() * 34);
      ctx.fillStyle = `rgb(${gray - 2},${gray + 5},${gray + 4})`;
      ctx.fillRect(x + 1, y + 2, width - 2, rowHeight - 3);
      ctx.fillStyle = 'rgba(218,224,218,.24)';
      ctx.fillRect(x + 2, y + 2, width - 4, 2);
    }
  }
}

function lattice(ctx, x, y, w, h, cracked = false) {
  ctx.fillStyle = '#3d2e26';
  ctx.fillRect(x - 7, y - 7, w + 14, h + 16);
  ctx.fillStyle = '#a88d6e';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#4c3529';
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (cracked) {
    for (const [a, b, c, d] of [
      [0, .38, .31, .22], [.31, .22, .42, 0], [.31, .22, .61, .42],
      [.61, .42, 1, .32], [.66, 0, .61, .42], [.61, .42, .72, .77],
      [.72, .77, 1, .63], [.72, .77, .90, 1], [.72, .77, .39, .82],
      [.39, .82, .48, 1], [.39, .82, .22, .57], [.22, .57, 0, .68],
      [.22, .57, .31, .22], [.39, .82, .10, 1]
    ]) {
      ctx.moveTo(x + w * a, y + h * b);
      ctx.lineTo(x + w * c, y + h * d);
    }
  } else {
    for (let i = 1; i <= 4; i++) {
      ctx.moveTo(x + w * i / 5, y);
      ctx.lineTo(x + w * i / 5, y + h);
    }
    for (const f of [.32, .66]) {
      ctx.moveTo(x, y + h * f);
      ctx.lineTo(x + w, y + h * f);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(228,202,159,.65)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 5 && !cracked; i++) {
    const px = x + w * i / 5 + 2;
    ctx.beginPath();
    ctx.moveTo(px, y + 5);
    ctx.lineTo(px + 1, y + h - 6);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c8ad85';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = '#59443a';
  ctx.fillRect(x - 11, y + h + 7, w + 22, 8);
}

function plankDoor(ctx, x, y, w, h) {
  ctx.fillStyle = '#837c6e';
  ctx.fillRect(x - 8, y - 9, w + 16, h + 11);
  ctx.fillStyle = '#36291f';
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#78543d' : '#64442f';
    ctx.fillRect(x + 5 + i * (w - 9) / 6, y + 5, (w - 9) / 6 - 1.8, h - 10);
  }
  ctx.fillStyle = '#473124';
  ctx.fillRect(x + w / 2 - 3, y, 6, h);
  ctx.fillRect(x + 1, y + h * .19, w - 2, 6);
  ctx.fillRect(x + 1, y + h * .82, w - 2, 6);
  ctx.fillStyle = '#c7a173';
  ctx.fillRect(x + w * .40, y + h * .53, 4, 8);
  ctx.fillRect(x + w * .57, y + h * .53, 4, 8);
}

export function createWallFacadeTexture(textures, variant) {
  return texture(textures, { house: 51, shop: 52, wall: 53, gable: 54 }[variant], (ctx, rng) => {
    ctx.fillStyle = '#f4f0e5';
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 49; i++) wash(ctx, rng() * SIZE, rng() * 430,
      22 + rng() * 103, 22 + rng() * 117, i % 3 ? '107,130,123' : '151,113,83', .04 + rng() * .10);
    for (let i = 0; i < 25; i++) wash(ctx, rng() * SIZE, 10 + rng() * 78,
      1 + rng() * 13, 42 + rng() * 103, '81,97,88', .07 + rng() * .24);
    ctx.fillStyle = '#62695e';
    ctx.fillRect(0, 454, SIZE, 58);
    masonry(ctx, rng, 454, 23, 6);
    for (let i = 0; i < 65; i++) wash(ctx, rng() * SIZE, 355 + rng() * 143, 14 + rng() * 47,
      8 + rng() * 48, '64,97,74', .12 + rng() * .12);
    const eaves = ctx.createLinearGradient(0, 0, 0, 115);
    eaves.addColorStop(0, '#293b40ae');
    eaves.addColorStop(1, '#5f584500');
    ctx.fillStyle = eaves;
    ctx.fillRect(0, 0, SIZE, 115);
    if (variant === 'house' || variant === 'shop') {
      ctx.fillStyle = WOOD;
      ctx.fillRect(0, 0, SIZE, 35);
      for (const x of [5, 178, 319, 490]) {
        ctx.fillRect(x, 0, 14, 417);
        ctx.fillStyle = '#89715a';
        ctx.fillRect(x + 2, 22, 2.5, 387);
        ctx.fillStyle = WOOD;
      }
      ctx.fillRect(0, 405, SIZE, 12);
      ctx.fillStyle = '#b99d79';
      ctx.fillRect(0, 36, SIZE, 4);
    }
    if (variant === 'house') {
      lattice(ctx, 52, 132, 98, 127, true);
      lattice(ctx, 358, 130, 101, 127);
      plankDoor(ctx, 211, 153, 90, 292);
    }
    if (variant === 'shop') {
      for (const x of [36, 134, 234, 335, 431]) lattice(ctx, x, 77, 51, 84, x === 234);
      ctx.fillStyle = WOOD;
      ctx.fillRect(0, 191, SIZE, 26);
      ctx.fillRect(0, 244, SIZE, 10);
      for (const x of [27, 120, 335, 427]) lattice(ctx, x, 285, 55, 102);
      plankDoor(ctx, 213, 277, 86, 166);
      ctx.fillStyle = '#554033';
      ctx.fillRect(5, 387, 178, 10);
      ctx.fillRect(329, 387, 178, 10);
    }
    if (variant === 'gable') lattice(ctx, 205, 197, 102, 103, true);
    fibers(ctx, rng, 5200, .11);
  });
}

export function createStoneTexture(textures, surfaceType = 'wall') {
  return texture(textures, 61, (ctx, rng) => {
    const wet = surfaceType === 'waterline';
    const paving = surfaceType === 'paving';
    const bands = wet ? [0, 137, 242, 360, 512] : paving ? [0, 251, 512] : [0, 91, 192, 322, 425, 512];
    ctx.fillStyle = wet ? '#536459' : '#69736b';
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (let row = 0; row < bands.length - 1; row++) {
      const y = bands[row];
      const h = bands[row + 1] - y;
      for (let x = -28 - (row % 2) * 45; x < SIZE;) {
        const w = (paving ? 147 : 57) + rng() * 98;
        const gray = Math.round((wet ? 117 : 151) + rng() * 41);
        const tilt = rng() * 13 - 6;
        const ochre = rng() < .27;
        ctx.fillStyle = ochre
          ? `rgb(${gray + 9},${gray + 6},${gray - 2})`
          : `rgb(${gray - 2},${gray + 7},${gray + 4})`;
        ctx.strokeStyle = 'rgba(46,59,54,.40)';
        ctx.lineWidth = 1.5 + rng() * 3;
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 8);
        ctx.lineTo(x + w - 10, y + 3 + tilt);
        ctx.quadraticCurveTo(x + w, y + 9, x + w - 1, y + h - 12);
        ctx.lineTo(x + w - 11, y + h - 3);
        ctx.lineTo(x + 6, y + h - 4 + tilt);
        ctx.quadraticCurveTo(x - 2, y + h - 9, x + 4, y + 8);
        ctx.fill();
        ctx.stroke();
        wash(ctx, x + w * .53, y + h * .25, w * .57, h * .23, '239,231,204', .43);
        wash(ctx, x + w * .44, y + h * .77, w * .51, h * .34, '55,75,68', .21 + rng() * .29);
        x += w;
      }
    }
    for (let i = 0; i < 130; i++) {
      const y = wet ? 250 + rng() * 273 : rng() * SIZE;
      wash(ctx, rng() * SIZE, y, 9 + rng() * 39, 3 + rng() * 27,
        i % 3 ? '63,88,65' : '114,126,64', .07 + rng() * (wet ? .43 : .20));
    }
    if (wet) {
      const stain = ctx.createLinearGradient(0, 333, 0, 512);
      stain.addColorStop(0, 'rgba(29,58,51,0)');
      stain.addColorStop(.65, 'rgba(29,58,51,.38)');
      stain.addColorStop(1, 'rgba(28,47,43,.69)');
      ctx.fillStyle = stain;
      ctx.fillRect(0, 333, SIZE, 179);
    }
    fibers(ctx, rng, 6200, .23);
  });
}

export function createArchitectureAssets(textures, atmosphere) {
  const ink = (hex, settings) => createJiangnanInk(hex, settings, atmosphere);
  const mapped = (map, strength, inkHex) => ink(0xffffff, {
    map, inkStrength: strength, inkHex, doubleSide: true
  });
  const roof = mapped(createRoofTileTexture(textures), .40, 0x293536);
  const assets = {
    roof,
    house: mapped(createWallFacadeTexture(textures, 'house'), .31, 0x716d60),
    shop: mapped(createWallFacadeTexture(textures, 'shop'), .32, 0x716d60),
    wall: mapped(createWallFacadeTexture(textures, 'wall'), .26, 0x8d887a),
    gable: mapped(createWallFacadeTexture(textures, 'gable'), .29, 0x81756a),
    stone: mapped(createStoneTexture(textures), .25, 0x53615d),
    dampStone: mapped(createStoneTexture(textures, 'waterline'), .29, 0x3f554a),
    paving: mapped(createStoneTexture(textures, 'paving'), .20, 0x626e63),
    plaster: ink(0xf5efe2, { inkStrength: .23, inkHex: 0x938779 }),
    coping: ink(0xb5b9ae, { inkStrength: .25, inkHex: 0x596761, doubleSide: true }),
    archStone: ink(0xa3a89e, { inkStrength: .35, inkHex: 0x485953, doubleSide: true }),
    stoneInk: ink(0x53685d, { inkStrength: .30, inkHex: 0x344d43, doubleSide: true }),
    ridge: ink(0x223338, { inkStrength: .44, inkHex: 0x1a272a }),
    wood: ink(0x594033, { inkStrength: .31, inkHex: 0x3f2b24 }),
    bambooPole: ink(0x889968, { inkStrength: .22, inkHex: 0x4c5d3c }),
    pot: ink(0x9a5c44, { inkStrength: .26, inkHex: 0x5c3426 }),
    lantern: ink(0xb94c35, { inkStrength: .28, inkHex: 0x743728 }),
    flag: ink(0x36515c, { inkStrength: .26, inkHex: 0x1e2f36, doubleSide: true }),
    vine: ink(0x42664e, { inkStrength: .22, inkHex: 0x253e2f, doubleSide: true }),
    moss: ink(0x4f7254, { inkStrength: .18, inkHex: 0x2e4a34 }),
    warmGlow: ink(0xf2c874, { inkStrength: .08, inkHex: 0xa67432 }),
    atmosphere
  };
  const soften = (material, color, amount) => {
    const copy = material.clone();
    copy.uniforms.uJiangnanMist = atmosphere.mist;
    copy.uniforms.uJiangnanTime = atmosphere.time;
    copy.uniforms.uMap.value = material.uniforms.uMap.value;
    copy.uniforms.uBase.value.lerp(copy.uniforms.uHi.value.setHex(color), amount);
    copy.uniforms.uInkStrength.value *= .72;
    copy.fragmentShader = copy.fragmentShader.replace(
      'gl_FragColor = vec4(col, uOpacity);',
      'gl_FragColor = vec4(mix(col, uPaper, .10 + uJiangnanMist * .20), uOpacity);'
    );
    return copy;
  };
  assets.distant = {
    ...assets,
    roof: soften(roof, 0xd3dccd, .13),
    house: soften(assets.house, 0xe6e3d3, .18),
    gable: soften(assets.gable, 0xe6e3d3, .18),
    ridge: soften(assets.ridge, 0x75827c, .36)
  };
  return assets;
}

function box(group, mat, w, h, d, x, y, z) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function molding(group, mat, points, radius) {
  const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)));
  group.add(new Mesh(new TubeGeometry(curve, points.length * 3, radius, 5, false), mat));
}

function surface(positions, uvs, indices) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function roofRise(t, h) {
  return h * (.43 * (1 - t) + .57 * (1 - t) ** 2);
}

function roofPoint(w, h, d, side, slope, along, tip = .004) {
  const curl = Math.abs(along) ** 8;
  return [side * (w / 2 + .005) * slope, roofRise(slope, h) + tip * curl * slope ** 3,
    along * (d / 2 + .006 + .004 * slope ** 2)];
}

export function createCurvedRoofGeometry(w, h, d, tip) {
  const positions = [], uvs = [], indices = [];
  const alongCount = 12;
  for (const side of [-1, 1]) {
    const start = positions.length / 3;
    for (let slope = 0; slope <= 6; slope++) {
      for (let i = 0; i <= alongCount; i++) {
        positions.push(...roofPoint(w, h, d, side, slope / 6, i / 6 - 1, tip));
        uvs.push(i / alongCount, 1 - slope / 6);
        if (slope === 6 || i === alongCount) continue;
        const a = start + slope * (alongCount + 1) + i;
        const b = a + alongCount + 1;
        indices.push(...(side < 0 ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]));
      }
    }
  }
  return surface(positions, uvs, indices);
}

function gableRoof(group, w, h, d, y, assets, tip) {
  const roof = new Mesh(createCurvedRoofGeometry(w, h, d, tip), assets.roof);
  roof.position.y = y;
  group.add(roof);
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + .0044);
    box(group, assets.ridge, .0031, .0036, d + .016, x, y + .0006, 0);
  }
  const ridgeEnd = d / 2 + .008;
  molding(group, assets.ridge, [[0, y + h + .003, -ridgeEnd], [0, y + h, -d / 3],
    [0, y + h, d / 3], [0, y + h + .003, ridgeEnd]], .0019);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const points = [0, .25, .5, .75, 1].map(t => {
        const p = roofPoint(w, h, d, side, t, end, tip);
        p[1] += y;
        return p;
      });
      molding(group, assets.ridge, points, .00132);
    }
  }
}

function cap(group, width, depth, y, z, assets) {
  box(group, assets.roof, width + .003, .0022, depth, 0, y, z);
  const end = width / 2 + .0025;
  molding(group, assets.ridge, [[-end, y + .0018, z], [-end * .78, y + .001, z],
    [end * .78, y + .001, z], [end, y + .0018, z]], .0009);
}

function horseHead(group, w, d, h, rise, tiers, assets) {
  for (const side of [-1, 1]) {
    const z = side * (d / 2 + .0024);
    for (let i = 0; i < tiers; i++) {
      const width = w * (1.10 - .86 * i / (tiers - 1));
      const low = i === 0 ? h * .67 : h + rise * ((i - 1) / (tiers - 1));
      const high = h + rise * (i / (tiers - 1)) + .0041;
      box(group, assets.plaster, width, high - low, .003, 0, (low + high) / 2, z);
      cap(group, width, .006, high, z, assets);
    }
  }
}

function shadow(group, w, d, opacity, y = .0004) {
  const wash = softShadow(w, d, opacity);
  wash.position.set(.008, y, .010);
  group.add(wash);
}

function building(w, d, h, opts, assets, shop) {
  const group = new Group();
  const base = .005;
  if (opts.waterfront) {
    box(group, assets.dampStone, w + .004, BANK_TOP + .004, d + .005, 0, -BANK_TOP / 2, 0);
  }
  const rise = w * (shop ? .46 : .40);
  const facade = shop ? assets.shop : assets.house;
  box(group, assets.stone, w + .007, base, d + .009, 0, base / 2, 0);
  box(group, [facade, facade, assets.plaster, assets.stone, assets.gable, assets.gable],
    w, h, d, 0, base + h / 2, 0);
  gableRoof(group, w, rise, d - .020, base + h, assets);
  horseHead(group, w, d, base + h, rise, opts.tiers ?? 3, assets);

  const side = opts.front ?? -1;
  const front = side * (w / 2 + (shop ? .0064 : .004));
  if (shop) {
    box(group, assets.wood, .014, .0024, d * .94, front, base + h * .45, 0);
    box(group, assets.ridge, .0024, .0042, d * .95, front + side * .006, base + h * .44, 0);
    box(group, assets.stone, .016, .003, d * .94, front, .003, 0);
    if (opts.teahouse) {
      const veranda = front + side * .010;
      const floor = box(group, assets.wood, .020, .0026, d * .87, veranda, .006, 0);
      floor.rotation.z = side * .012;
      box(group, assets.dampStone, .018, BANK_TOP + .012, d * .84, veranda, -.004, 0);
      const awning = box(group, assets.roof, .026, .0026, d * .98, veranda, base + h * .48, 0);
      awning.rotation.z = -side * .19;
      for (const z of [-d * .36, d * .35]) {
        box(group, assets.wood, .0025, h * .45, .0025, veranda + side * .009, base + h * .24, z);
        // Miniature tea table & celadon teacup on veranda
        box(group, assets.wood, .0078, .0012, .0088, veranda, .014, z * .66);
        box(group, assets.wood, .0015, .006, .0015, veranda, .010, z * .66);
        box(group, assets.plaster, .0018, .0017, .0018, veranda, .0153, z * .66);
        // Tiny stool beside tea table
        box(group, assets.wood, .0030, .0036, .0030, veranda - side * .005, .0098, z * .54);
      }
      // Rolled bamboo blind (竹帘) under veranda eave
      box(group, assets.bambooPole, .0020, .0022, d * .78, veranda + side * .007, base + h * .42, 0);
    }
    // Half-open wooden casement window (轩窗) + interactive warm tea-lamp pane on waterside shops
    if (opts.teahouse || opts.waterfront || opts.lantern) {
      const winZ = opts.teahouse ? 0 : d * .14;
      const winY = base + h * (opts.teahouse ? .26 : .30);
      const winW = opts.teahouse ? d * .44 : d * .26;
      const winH = h * .20;
      const wallX = side * (w / 2 + .0009);
      const litDefault = Boolean(opts.teahouse || opts.waterfront);
      const glowMat = createJiangnanInk(litDefault ? 0xe8b862 : 0x3a2f26, { inkStrength: .08, inkHex: 0x8f642c }, assets.atmosphere);
      const pane = new Mesh(new BoxGeometry(.0018, winH, winW), glowMat);
      pane.position.set(wallX, winY, winZ);
      pane.userData.dynamic = true;
      pane.userData.teaWindow = {
        mat: glowMat,
        lit: litDefault,
        current: litDefault ? 1 : 0,
        target: litDefault ? 1 : 0
      };
      group.add(pane);
      // Half-open wooden lattice casement sash swung outward
      const sash = box(group, assets.wood, .0009, winH * .96, winW * .44,
        wallX + side * .0032, winY, winZ + winW * .48);
      sash.rotation.y = -side * .56;
      // Rolled bamboo blind above window
      box(group, assets.bambooPole, .0018, .0018, winW * 1.06, wallX + side * .0014, winY + winH * .56, winZ);
      // Tiny clay flowerpot with green sprig beside the shop doorstep
      if (!opts.teahouse) {
        const potX = front + side * .0045;
        const potZ = -d * .34;
        const pot = new Mesh(new CylinderGeometry(.0020, .0014, .0036, 7), assets.pot);
        pot.position.set(potX, .0062, potZ);
        group.add(pot);
        box(group, assets.moss, .0034, .0030, .0034, potX, .0092, potZ);
      }
    }
    if (opts.chimney) {
      const anchor = new Group();
      anchor.position.set(-side * w * .14, base + h + rise + .003, -d * .18);
      anchor.userData.smokeAnchor = true;
      group.add(anchor);
    }
    if (opts.teahouse || opts.lantern) {
      // Bamboo pole + gently fluttering Jiangnan cloth tea/wine pennant (酒幌/茶旗)
      const pole = new Group();
      pole.position.set(front + side * (opts.teahouse ? .018 : .0075), base + h * .46, d * .30);
      const shaft = box(pole, assets.wood, .012, .0008, .0008, side * .005, .003, 0);
      shaft.rotation.z = side * .32;
      const banner = new Group();
      banner.position.set(side * .0095, .0045, 0);
      banner.userData.flag = true;
      box(banner, assets.flag, .0006, .0135, .0056, 0, -.007, 0);
      box(banner, assets.plaster, .0008, .0078, .0034, 0, -.0066, 0);
      pole.add(banner);
      group.add(pole);
    }
    for (let i = 0; i < 5; i++) {
      const z = d * (.21 * i - .42);
      box(group, assets.wood, .0027, h * .48, .0027, front + side * .0057, base + h * .24, z);
      if (i === 2) continue;
      box(group, assets.wood, .0035, .0031, d * .16, front + side * .0063, base + h * .17, z + d * .075);
      for (let bar = 1; bar <= 4; bar++) {
        box(group, assets.wood, .0016, h * .15, .0016, front + side * .0063,
          base + h * .075, z + d * (.012 + .035 * bar));
      }
      if (opts.lantern && (i === 0 || i === 3)) {
        const lamp = new Mesh(new CylinderGeometry(.0022, .0018, .0046, 10), assets.lantern);
        const hanger = new Group();
        hanger.position.set(front + side * .0073, base + h * .40 + .0054, z + d * .062);
        hanger.userData.lantern = true;
        lamp.position.y = -.0054;
        box(hanger, assets.wood, .00055, .0034, .00055, 0, -.0016, 0);
        hanger.add(lamp);
        group.add(hanger);
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      box(group, assets.coping, .0045, .0017, d * .24,
        front + side * i * .003, .0045 - i * .0015, 0);
    }
  }
  shadow(group, w + .038, d + .026, .14);
  return group;
}

export function buildRiversideShop(w, d, h, opts, assets) {
  return building(w, d, h, opts, assets, true);
}

export function buildJiangnanHouse(w, d, h, opts, assets) {
  return building(w, d, h, opts, assets, false);
}

export function buildRiversideLoft(w, d, h, side, assets) {
  const group = new Group();
  const front = -side;
  const lower = h * .49;
  const balcony = front * (w / 2 + .006);
  box(group, assets.dampStone, w * .91, BANK_TOP + .009, d * .97, side * w * .04, -.004, 0);
  box(group, assets.wood, w + .025, .003, d + .005, front * .006, .008, 0);
  box(group, assets.wood, w + .021, .004, d + .004, front * .006, lower, 0);
  box(group, [assets.house, assets.house, assets.plaster, assets.wood, assets.gable, assets.gable],
    w * .79, h - lower, d * .94, side * .003, (h + lower) / 2, 0);
  for (const z of [-d * .44, -d * .15, d * .17, d * .44]) {
    box(group, assets.wood, .0035, lower + .013, .0037, balcony, (lower - .010) / 2, z);
    box(group, assets.wood, .0026, .008, .0026, balcony, lower + .004, z);
  }
  box(group, assets.ridge, .0024, .002, d * .93, balcony, lower + .008, 0);
  gableRoof(group, w + .010, w * .36, d, h, assets, .010);
  gableRoof(group, w + .021, .009, d * .92, lower + .003, assets, .006);
  return group;
}

export function buildAlleyGate(width, assets) {
  const gate = new Group();
  const h = .033;
  for (const side of [-1, 1]) {
    const z = side * width * .38;
    box(gate, assets.stone, .011, .008, .010, 0, .004, z);
    box(gate, assets.wood, .0036, h, .004, 0, h * .53, z);
    molding(gate, assets.wood, [[0, .016, z], [0, .023, z * .88], [0, .028, z * .61]], .0013);
  }
  box(gate, assets.wood, .005, .004, width * .98, 0, .027, 0);
  box(gate, assets.plaster, .0058, .007, width * .38, 0, .032, 0);
  gableRoof(gate, .012, .009, width, .037, assets, .010);
  for (const side of [-1, 1]) {
    const roof = new Group();
    roof.position.z = side * width * .43;
    gableRoof(roof, .014, .005, width * .34, .030, assets, .006);
    gate.add(roof);
  }
  return gate;
}

export function buildElbowCourtyard(side, length, assets) {
  const group = new Group();
  const hall = buildJiangnanHouse(.054, length, .043, { front: -side, tiers: 3 }, assets);
  hall.position.set(side * .079, 0, -.006);
  const elbow = buildJiangnanHouse(.037, .073, .028, { front: side, tiers: 3 }, assets);
  elbow.rotation.y = Math.PI / 2;
  elbow.position.set(side * .035, 0, length * .43);
  const screen = buildCourtyardWall(.104, .021, false, assets);
  screen.rotation.y = Math.PI / 2;
  screen.position.set(-side * .009, 0, -.012);
  const moonGate = buildCourtyardWall(.068, .031, true, assets);
  moonGate.position.set(side * .026, 0, -length * .54);
  group.add(hall, elbow, screen, moonGate);
  group.add(buildGardenPavers([[0, -.047], [.012 * side, -.030], [.028 * side, -.017],
    [.043 * side, -.006]], assets));
  const stone = buildGardenRock(.017, 654, assets);
  stone.position.set(side * .033, 0, .018);
  group.add(stone);
  return group;
}

export function buildWatersidePavilion(size, h, assets) {
  const group = new Group();
  const half = size / 2;
  box(group, assets.stone, size + .013, .006, size + .013, 0, .003, 0);
  for (const x of [-half, half]) {
    for (const z of [-half, half]) box(group, assets.wood, .0035, h, .0035, x, h / 2 + .006, z);
    box(group, assets.wood, .003, .005, size, x, h + .003, 0);
    box(group, assets.wood, .002, .0026, size, x, .014, 0);
    for (let i = 1; i < 5; i++) box(group, assets.wood, .0015, .008, .0015, x, .010, size * (i / 5 - .5));
  }
  box(group, assets.wood, size, .004, .0035, 0, h + .003, half);
  box(group, assets.wood, size, .004, .0035, 0, h + .003, -half);
  const positions = [], uvs = [], indices = [];
  const peak = h + .006 + size * .44;
  const point = (t, u) => [
    u * (.002 + (half + .007) * t),
    peak - size * .44 + roofRise(t, size * .44) + .006 * Math.abs(u) ** 6 * t ** 3,
    .002 + (half + .007) * t
  ];
  for (let side = 0; side < 4; side++) {
    const start = positions.length / 3;
    const theta = side * Math.PI / 2;
    const rotate = ([x, y, z]) => [x * Math.cos(theta) + z * Math.sin(theta), y, z * Math.cos(theta) - x * Math.sin(theta)];
    for (let row = 0; row <= 6; row++) {
      for (let col = 0; col <= 8; col++) {
        positions.push(...rotate(point(row / 6, col / 4 - 1)));
        uvs.push(col / 8, 1 - row / 6);
        if (row < 6 && col < 8) {
          const a = start + row * 9 + col;
          indices.push(a, a + 9, a + 1, a + 9, a + 10, a + 1);
        }
      }
    }
    molding(group, assets.ridge, [0, .25, .5, .75, 1].map(t => rotate(point(t, 1))), .0014);
  }
  group.add(new Mesh(surface(positions, uvs, indices), assets.roof));
  const finial = new Mesh(new CylinderGeometry(.0007, .003, .008, 8), assets.ridge);
  finial.position.y = peak + .003;
  group.add(finial);
  shadow(group, size + .035, size + .033, .26);
  return group;
}

export function buildRoofedWalk(length, alongBank, assets) {
  const walk = new Group();
  const w = .022;
  const h = .022;
  box(walk, assets.coping, w, .0024, length, 0, .0012, 0);
  const bays = Math.max(1, Math.round(length / .027));
  for (const side of [-1, 1]) {
    const x = side * .009;
    box(walk, assets.wood, .0026, .0028, length, x, h, 0);
    box(walk, assets.wood, .0019, .0020, length, x, .009, 0);
    for (let i = 0; i <= bays; i++) {
      box(walk, assets.wood, .0027, h, .0027, x, .012, (i / bays - .5) * (length - .004));
    }
  }
  gableRoof(walk, w, .009, length - .009, h + .002, assets);
  if (!alongBank) walk.rotation.y = Math.PI / 2;
  const group = new Group();
  group.add(walk);
  return group;
}

export function buildGardenPavers(points, assets) {
  const group = new Group();
  for (const [i, [x, z]] of points.entries()) {
    const tread = box(group, assets.coping, .019 - (i % 3) * .002, .0021, .013, x, .00105, z);
    tread.rotation.y = (i % 3 - 1) * .10;
  }
  return group;
}

export function buildGardenRock(size, seed, assets) {
  const group = new Group();
  const rng = mulberry32(seed);
  for (let i = 0; i < 4; i++) {
    const geometry = new IcosahedronGeometry(size * (.22 + rng() * .20), 0);
    const stone = new Mesh(geometry, i === 0 ? assets.coping : assets.archStone);
    stone.scale.set(.59 + rng() * .42, 1.02 + rng() * .44, .61 + rng() * .45);
    stone.rotation.set(rng() * 2, rng() * 3, rng() * 1.3);
    stone.position.set(size * (rng() - .5), size * (.17 + rng() * .33), size * (rng() - .5));
    group.add(stone);
  }
  shadow(group, size * 1.8, size * 1.5, .19);
  return group;
}

function extrude(shape, depth, mat) {
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 });
  geometry.translate(0, 0, -depth / 2);
  return new Mesh(geometry, mat);
}

export function buildCourtyardWall(len, h, hasGate, assets) {
  const group = new Group();
  if (hasGate) {
    const wall = new Shape();
    wall.moveTo(-len / 2, 0);
    wall.lineTo(len / 2, 0);
    wall.lineTo(len / 2, h);
    wall.lineTo(-len / 2, h);
    wall.closePath();
    const opening = new Shape();
    opening.absarc(0, h * .48, h * .39, 0, Math.PI * 2, true);
    wall.holes.push(opening);
    group.add(extrude(wall, .005, assets.plaster));
    for (const z of [-.003, .003]) {
      const rim = Array.from({ length: 25 }, (_, i) => {
        const angle = Math.PI * 2 * i / 24;
        return [Math.cos(angle) * h * .403, h * (.48 + Math.sin(angle) * .403), z];
      });
      molding(group, assets.archStone, rim, .00165);
    }
    const gateRoof = new Group();
    gableRoof(gateRoof, .014, .007, .029, h, assets);
    gateRoof.rotation.y = Math.PI / 2;
    group.add(gateRoof);
  } else {
    box(group, assets.wall, len, h, .004, 0, h / 2, 0);
  }
  cap(group, len, .009, h, 0, assets);
  return group;
}

export function buildStoneArchBridge(span, width, archH, assets, opening) {
  const group = new Group();
  const half = span / 2;
  const radius = opening ?? span * .355;
  const spring = opening === undefined ? .004 : 0;
  const footing = opening === undefined ? .001 : -.003;
  const deck = x => BANK_TOP + (archH + .012 - BANK_TOP) * Math.max(0, Math.cos(Math.PI * x / span)) ** 1.24;
  const shape = new Shape();
  shape.moveTo(-half, footing);
  shape.lineTo(-radius, footing);
  shape.lineTo(-radius, spring);
  shape.absellipse(0, spring, radius, archH - spring, Math.PI, 0, true);
  shape.lineTo(radius, footing);
  shape.lineTo(half, footing);
  for (let i = 32; i >= 0; i--) {
    const x = span * (i / 32 - .5);
    shape.lineTo(x, deck(x));
  }
  shape.closePath();
  const body = extrude(shape, width, assets.stone);
  const carved = Boolean(assets.stoneInk);
  const pos = body.geometry.getAttribute('position');
  const uv = body.geometry.getAttribute('uv');
  // Stone courses run horizontally on the spandrels.
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / span + .5, pos.getY(i) / .081);
  group.add(body);

  const ring = (angle, outer, z) => [
    Math.cos(angle) * (radius + outer), spring + Math.sin(angle) * (archH - spring + outer), z
  ];
  for (const side of [-1, 1]) {
    const z = side * (width / 2 + .0004);
    if (carved) {
      const outline = Array.from({ length: 30 }, (_, i) => ring(Math.PI * i / 29, .0004, z));
      molding(group, assets.stoneInk, outline, .00055);
    }
    for (let i = 0; i < 23; i++) {
      const a = Math.PI * i / 23 + (carved ? .012 : .006);
      const b = Math.PI * (i + 1) / 23 - (carved ? .012 : .006);
      const verts = [ring(a, 0, z), ring(b, 0, z), ring(a, .005, z), ring(b, .005, z)];
      const ink = carved && (i % 7 === 2 || i === 22) ? assets.archStone : assets.coping;
      group.add(new Mesh(surface(verts.flat(), [0, 0, 1, 0, 0, 1, 1, 1], [0, 1, 2, 1, 3, 2]), ink));
      if (carved) {
        const seam = b + .011;
        const from = ring(seam, .0008, z + side * .00035);
        const to = ring(seam, .0051, z + side * .00035);
        molding(group, assets.stoneInk, [from, to], .00036);
      }
    }
    if (carved && assets.vine) {
      // Delicate moss-green vines & stone moss tufts draping from the weathered arch spandrel
      const vineAngles = side > 0 ? [.58, .79, 2.24, 2.48] : [.88, 2.34];
      for (const va of vineAngles) {
        const [vx, vy] = ring(va, .0042, z);
        const len = .013 + (va % .7) * .020;
        molding(group, assets.vine, [
          [vx, vy + .0012, z + side * .0006],
          [vx + .0016 * side, vy - len * .48, z + side * .0013],
          [vx - .0011 * side, vy - len, z + side * .0009]
        ], .00078);
      }
      if (assets.moss) {
        for (const ma of [.36, .66, 2.45, 2.74]) {
          const [mx, my] = ring(ma, .0055, z);
          box(group, assets.moss, .0052, .0026, .0018, mx, my, z + side * .0005);
        }
      }
    }
    const rail = (height, depth, mat, offset) => {
      const positions = [], uvs = [], indices = [];
      for (let i = 0; i <= 24; i++) {
        const x = span * (i / 24 - .5);
        for (const [dy, dz] of [[0, -1], [0, 1], [height, 1], [height, -1]]) {
          positions.push(x, deck(x) + offset + dy, side * width * .47 + dz * depth / 2);
          uvs.push(i / 24, dy / height);
        }
        if (i === 24) continue;
        for (let j = 0; j < 4; j++) {
          const a = 4 * i + j;
          const b = 4 * i + (j + 1) % 4;
          indices.push(a, b, a + 4, b, b + 4, a + 4);
        }
      }
      group.add(new Mesh(surface(positions, uvs, indices), mat));
    };
    if (carved) {
      const posts = [-.49, -.365, -.24, -.115, 0, .115, .24, .365, .49];
      for (const [i, t] of posts.entries()) {
        const x = span * t;
        const y = deck(x);
        const z = side * width * .47;
        box(group, assets.archStone, .0051, .012, .0057, x, y + .0065, z);
        box(group, assets.stoneInk, .0047, .00125, .0061, x, y + .0109, z);
        box(group, assets.coping, .0056, .002, .0061, x, y + .0133, z);
        if (i === posts.length - 1) continue;
        const end = span * posts[i + 1];
        const railY = deck(end);
        const panel = box(group, assets.paving, Math.hypot(end - x, railY - y) - .0049, .0072, .0037,
          (x + end) / 2, (y + railY) / 2 + .0053, z);
        panel.rotation.z = Math.atan2(railY - y, end - x);
      }
      rail(.0017, .0049, assets.coping, .0092);
    } else {
      rail(.007, .0036, assets.archStone, .001);
      rail(.002, .0051, assets.coping, .008);
      for (const t of [-.47, -.28, 0, .28, .47]) {
        const x = span * t;
        box(group, assets.coping, .0047, .014, .0056, x, deck(x) + .0065, side * width * .47);
      }
    }
  }
  for (let i = 0; i < 25; i++) {
    const x = span * ((i + .5) / 25 - .5);
    const y = deck(x);
    const edge = x - Math.sign(x) * span / 50;
    const tread = deck(edge) + .0016;
    box(group, carved ? assets.paving : assets.coping, span / 25 * .97, tread - y + .002,
      width * .89, x, (tread + y - .002) / 2, 0);
    if (carved) {
      const nose = x + Math.sign(x || 1) * span / 54;
      box(group, assets.stoneInk, .00085, .0011, width * .87, nose, tread - .0004, 0);
    }
  }
  if (carved) {
    for (const end of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const landing = box(group, assets.paving, .009, .0025, width * (1.04 + i * .04),
          end * (half + i * .008), BANK_TOP + (opening === undefined ? .0012 * (1 - i / 3) : .0011 - .0008 * i / 3), 0);
        landing.rotation.y = end * i * .022;
      }
    }
  }
  shadow(group, span * .88, width * 2.4, .18, .0007);
  return group;
}

// Vertices are relative to the segment midpoint so the whole section can wrap.
export function buildCanalEmbankmentSegment(shore, basin, yStart, yEnd, docks, assets) {
  const group = new Group();
  const midpoint = (yStart + yEnd) / 2;
  const split = Math.ceil((yEnd - yStart) / .0025);
  for (const side of [-1, 1]) {
    const bands = [
      { mat: assets.dampStone, a: [-.0008, -.001], b: [.0014, BANK_TOP - .002], width: PERIOD / 15 },
      { mat: assets.archStone, a: [.0014, BANK_TOP - .002], b: [-.0012, BANK_TOP], width: PERIOD / 15 },
      { mat: assets.paving, a: [-.0012, BANK_TOP], b: [.0105, BANK_TOP], width: PERIOD / 13 },
      { mat: assets.land, a: [.0105, BANK_TOP], b: [2.10, BANK_TOP], width: 1 }
    ];
    for (const { mat, a, b, width } of bands) {
      const pos = [], uv = [], indices = [];
      for (let i = 0; i <= split; i++) {
        const y = yStart + (yEnd - yStart) * i / split;
        const ripple = .00065 * Math.sin(y * Math.PI * 2 / PERIOD * 133 + side) + .00041 * Math.sin(y * Math.PI * 2 / PERIOD * 211);
        const x = shore(y, side) - .5 + side * ripple * .48;
        pos.push(x + side * a[0], a[1] + (a[1] > 0 ? ripple : 0), y - midpoint,
          x + side * b[0], b[1] + (mat !== assets.land ? ripple : 0), y - midpoint);
        uv.push(y / width, 0, y / width, 1);
        if (i === split) continue;
        const j = 2 * i;
        indices.push(...(side > 0
          ? [j, j + 2, j + 1, j + 2, j + 3, j + 1]
          : [j, j + 1, j + 2, j + 2, j + 1, j + 3]));
      }
      group.add(new Mesh(surface(pos, uv, indices), mat));
    }
  }
  for (const { y, side, width, inset } of docks) {
    if (y < yStart || y >= yEnd) continue;
    const landing = new Group();
    landing.position.set(basin(y, side) - .5, 0, y - midpoint);
    landing.rotation.y = Math.atan2(basin(y + .006, side) - basin(y - .006, side), .012);
    group.add(landing);

    const treads = 7;
    for (let i = 0; i < treads; i++) {
      const progress = i / (treads - 1);
      const top = -.0022 + (BANK_TOP + .0022) * progress;
      const tread = inset / (treads - 1);
      const length = width * (1 - progress * .05);
      const x = side * (inset * progress - .002);
      box(landing, i < 2 ? assets.dampStone : assets.paving, tread * 1.09, top + .005, length,
        x, (top - .005) / 2, 0);
      box(landing, assets.stoneInk, .0011, .0010, length * .98,
        x - side * tread * .48, top - .00045, 0);
    }
    for (const s of [-1, 1]) {
      const z = s * width * .51;
      const cheek = box(landing, assets.paving, inset * .80, .004, .0045,
        side * inset * .54, .0105, z);
      cheek.rotation.z = side * .17;
    }
    const mooring = new Mesh(new CylinderGeometry(.0026, .0034, .011, 7), assets.archStone);
    mooring.position.set(side * .002, .0058, width * .43);
    mooring.rotation.z = -.09;
    landing.add(mooring);
    const top = new Mesh(new CylinderGeometry(.0030, .0028, .002, 7), assets.coping);
    top.position.set(side * .002, .012, width * .43);
    landing.add(top);
    // Leaning bamboo boat-pole (竹篙) resting beside the stone dock steps
    if (assets.bambooPole) {
      const pole = new Mesh(new CylinderGeometry(.00065, .0008, .042, 5), assets.bambooPole);
      pole.position.set(side * inset * .44, .018, -width * .46);
      pole.rotation.set(.12, 0, -side * .42);
      landing.add(pole);
    }
  }
  return group;
}

/**
 * Faint distant Song-style timber/brick pagoda silhouette for far misty margins.
 */
export function buildDistantPagoda(assets) {
  const group = new Group();
  const baseMat = assets.distant.house;
  const roofMat = assets.distant.roof;
  let y = 0;
  const tiers = [
    { w: .028, h: .018, eave: .038 },
    { w: .023, h: .015, eave: .032 },
    { w: .019, h: .013, eave: .027 },
    { w: .015, h: .011, eave: .022 },
    { w: .011, h: .009, eave: .017 }
  ];
  for (const t of tiers) {
    const body = new Mesh(new CylinderGeometry(t.w * .48, t.w * .52, t.h, 6), baseMat);
    body.position.y = y + t.h / 2;
    group.add(body);
    const roof = new Mesh(new CylinderGeometry(t.w * .42, t.eave * .56, .0055, 6), roofMat);
    roof.position.y = y + t.h + .0024;
    group.add(roof);
    y += t.h + .0048;
  }
  const spire = new Mesh(new CylinderGeometry(.0005, .0016, .014, 5), assets.distant.ridge);
  spire.position.y = y + .006;
  group.add(spire);
  return group;
}

// This static geometry shares one draw per opaque material in each moving group.
export function batchArchitecture(group) {
  const batches = new Map();
  const isDynamic = mesh =>
    mesh.userData.dynamic || mesh.parent?.userData.dynamic
    || mesh.parent?.userData.lantern || mesh.parent?.userData.flag;
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh || isDynamic(mesh) || [mesh.material].flat().some(mat => mat === undefined || mat.transparent)) return;
    const source = mesh.geometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    const { position, normal, uv } = geometry.attributes;
    const regions = Array.isArray(mesh.material) ? geometry.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
    for (const { start, count, materialIndex } of regions) {
      const mat = [mesh.material].flat()[materialIndex];
      if (!batches.has(mat)) batches.set(mat, { pos: [], norm: [], uv: [] });
      const out = batches.get(mat);
      for (let i = start; i < start + count; i++) {
        out.pos.push(position.getX(i), position.getY(i), position.getZ(i));
        out.norm.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        out.uv.push(uv.getX(i), uv.getY(i));
      }
    }
    geometry.dispose();
  });
  const old = [];
  group.traverse(mesh => {
    if (mesh.isMesh && !isDynamic(mesh) && [mesh.material].flat().every(material => batches.has(material))) old.push(mesh);
  });
  for (const mesh of old) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  for (const [material, out] of batches) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(out.pos, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(out.norm, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(out.uv, 2));
    group.add(new Mesh(geo, material));
  }
  return group;
}
