import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  Float32BufferAttribute, FrontSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  ShaderMaterial, SRGBColorSpace, Vector3
} from 'three';
import { createInkMaterial, inkWashGLSL } from './InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function paintedSurface(color, options = {}) {
  const material = createInkMaterial(color, { paperHex: 0xf2ead9, ...options, doubleSide: true });
  material.fragmentShader = material.fragmentShader.replace(
    'gl_FragColor = vec4(col, uOpacity);',
    `
      float depth = dot(vPosW.xz, vec2(.43, -.90));
      float side = abs(dot(vPosW.xz, vec2(.90, .43)));
      float paperEdge = max(smoothstep(.48, .84, side + wash * .14),
                            smoothstep(.44, .85, depth + wash * .16));
      float valleyMist = (1.0 - smoothstep(.006, .042, abs(vPosW.y)))
                       * smoothstep(.42, .80, valueNoise(vPosW.xz * vec2(6.5, 9.0)));
      col = mix(col, uPaper, min(.52, paperEdge * .28 + valleyMist * .08));
      gl_FragColor = vec4(col, uOpacity);
      #include <colorspace_fragment>
    `
  );
  if (!options.doubleSide) material.side = FrontSide;
  return material;
}

export function shanlanTexture(textures, size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  textures.add(texture);
  return texture;
}

export function createQinglvMountainTexture(textures, seed = 335, axe = false) {
  return shanlanTexture(textures, 1024, (ctx, size) => {
    const rng = mulberry32(seed);
    const wash = ctx.createLinearGradient(0, 0, 0, size);
    for (const [h, hex] of [
      [0, '#a48764'], [.026, '#b4976b'], [.065, '#8f9970'],
      [.15, '#5e9b77'], [.40, '#3d7e64'], [.65, '#407f74'],
      [.84, '#2e6c84'], [1, '#1e5273']
    ]) wash.addColorStop(1 - h, hex);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, size, size);

    // Broad mineral washes and smaller brushes share the downhill direction in UV space.
    for (let i = 0; i < 82; i++) {
      const x = rng() * size, y = rng() * size;
      const w = 16 + rng() * 65, l = 60 + rng() * 250;
      const shade = ctx.createLinearGradient(x, y, x + w, y + l * .18);
      shade.addColorStop(0, 'rgba(16,49,53,0)');
      shade.addColorStop(.52, i % 3 ? 'rgba(25,63,56,.17)' : 'rgba(173,203,152,.25)');
      shade.addColorStop(1, 'rgba(23,59,54,0)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x+w*.82,y+l*.12,x+w,y+l*.41);
      ctx.quadraticCurveTo(x+w*.66,y+l*.88,x+w*.30,y+l);
      ctx.quadraticCurveTo(x+w*.45,y+l*.44,x,y);
      ctx.fill();
    }

    ctx.lineCap = 'round';
    for (let i = 0; i < 580; i++) {
      const x = rng() * size, y = rng() * size;
      const len = 18 + rng() ** 1.35 * (axe ? 153 : 210);
      const drift = (rng() - .3) * len * .58;
      const dark = i % 6 !== 0;
      const ink = ctx.createLinearGradient(x,y,x+drift,y+len);
      ink.addColorStop(0,dark ? 'rgba(16,45,43,.04)' : 'rgba(224,225,163,0)');
      ink.addColorStop(.25,dark ? 'rgba(16,45,43,.58)' : 'rgba(224,225,163,.45)');
      ink.addColorStop(1,dark ? 'rgba(16,45,43,.02)' : 'rgba(224,225,163,.03)');
      ctx.strokeStyle = ink;
      ctx.lineWidth = .9 + rng() ** 2 * (axe ? 5.4 : 3.3);
      ctx.beginPath();
      ctx.moveTo(x,y);
      if (axe && i % 3 !== 0) {
        ctx.lineTo(x+drift*.34-len*.10,y+len*.34);
        ctx.lineTo(x+drift,y+len);
        ctx.lineTo(x+drift-2-rng()*6,y+len*.83);
      } else {
        ctx.bezierCurveTo(x-len*.11,y+len*.32,x+drift*.61,y+len*.77,x+drift,y+len);
      }
      ctx.stroke();
    }

    // 米点墨苔聚在石肩，露出其余矿彩底色。
    for (let i = 0; i < 95; i++) {
      const x = rng() * size, y = 125 + rng() * 770;
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = j % 4 ? 'rgba(19,57,43,.65)' : 'rgba(158,188,116,.53)';
        ctx.beginPath();
        ctx.ellipse(x+rng()*26,y+rng()*9,1+rng()*4,.7+rng()*1.5,-.23,0,Math.PI*2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 13500; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(218,228,187,.12)' : 'rgba(24,57,48,.13)';
      ctx.fillRect(rng()*size,rng()*size,1+rng()*1.9,1+rng()*.95);
    }
  });
}

function geometryFrom(position, uv, index) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(position, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  if (index) geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function mountainMaterial(map, haze) {
  const mat = paintedSurface(0xf6f6ec, {
    map, highlightHex: 0xffffff, inkHex: 0x1c3839,
    inkStrength: mix(.61,.25,haze), paperStrength: .18,
    bandedLight: 1.65, contourScale: .78
  });
  mat.uniforms.uHaze = { value: haze };
  mat.uniforms.uVisibility = { value: 1 };
  mat.uniforms.uSilk = { value: new Color(0xece4cd) };
  mat.fragmentShader = mat.fragmentShader
    .replace('void main()', 'uniform float uHaze, uVisibility; uniform vec3 uSilk; void main()')
    .replace('col *= texture2D(uMap, vUv).rgb;', `
      vec3 pigment = texture2D(uMap,vUv).rgb;
      col = pigment * mix(vec3(.48,.56,.65),vec3(.98,1.00,1.00),midtone);
      col = mix(col,pigment*vec3(1.20,1.14,1.05),sunlight*.7);
    `)
    .replace('gl_FragColor = vec4(col, uOpacity);', `
      float foot = 1.0-smoothstep(0.0,.020,vLocal.y);
      float silk = uHaze * (.80+.20*foot) + (1.0-uHaze)*foot*.49;
      col = mix(col,uSilk,silk);
      gl_FragColor = vec4(col,uVisibility);
    `);
  return mat;
}

// Each control section is [longitudinal position, ridge X, elevation, left width, right width].
// Two shoulders per section break the faces into a primary crest and subsidiary buttresses.
export function buildRidgePeakModule({ ridge, map, resolution = 72, haze = 0, shapeBank, seed = 1, steep = false, terrace }) {
  const minY = ridge[0][0], maxY = ridge.at(-1)[0], centerY = (minY + maxY) / 2;
  const minX = Math.min(...ridge.map(([, x, , left]) => x - left)) - .022;
  const maxX = Math.max(...ridge.map(([, x, , , right]) => x + right)) + .022;
  const peak = Math.max(...ridge.map(([, , h]) => h));
  const columns = resolution, rows = resolution + 20;
  const stride = columns + 1;
  const dx = (maxX - minX) / columns, dy = (maxY - minY) / rows;
  const position = [], uv = [], index = [];
  const heights = new Float32Array(stride * (rows + 1));
  const sampleRidge = (y) => {
    const found = ridge.findIndex((p) => p[0] >= y);
    const i = found < 0 ? ridge.length - 1 : Math.max(1, found);
    const a = ridge[i - 1], b = ridge[i];
    const t = clamp((y - a[0]) / (b[0] - a[0]));
    const s = mix(t, t * t * (3 - 2 * t), .58);
    return [mix(a[1], b[1], s), mix(a[2], b[2], s), mix(a[3], b[3], s), mix(a[4], b[4], s)];
  };
  for (let j = 0; j <= rows; j++) {
    const y = j === rows ? maxY : minY + j * dy;
    const t = j / rows;
    const [crest, height, left, right] = sampleRidge(y);
    for (let i = 0; i <= columns; i++) {
      const x = minX + i * dx;
      const flank = x < crest ? -1 : 1;
      const d = Math.abs(x - crest) / (flank < 0 ? left : right);
      const rib = .53 + .14 * Math.sin(t * 15 + seed + flank);
      const shoulder = Math.max(0, 1 - Math.abs(d - rib) / .24);
      const edge = Math.max(0, 1 - d);
      const cut = d * (.89 + .11 * Math.cos(t * 25 + seed + d * 5));
      const profile = clamp((1 - cut) * edge ** (steep ? .36 : .61)
        + shoulder * (.17 + .09 * Math.sin(t * 23 + flank * 3 + seed)) * edge);
      let relief = d < 1 ? height * profile : 0;
      if (terrace) {
        const [tx, ty, elevation] = terrace;
        const distance = Math.hypot(x - tx, y - ty);
        relief = mix(relief, elevation, 1 - smooth(.030, .067, distance));
      }
      relief = shapeBank?.(x,y,relief) ?? relief;
      const h = relief - .006 * (1 - smooth(0, .012, relief));
      heights[j * stride + i] = h;
      position.push(x, h, y - centerY);
      uv.push(.12 + t * .76 + Math.min(1,d) * .1 * flank, clamp(h / peak));
      if (i && j) {
        const a = (j - 1) * stride + i - 1, b = a + 1, c = a + stride, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
  }
  const mesh = new Mesh(geometryFrom(position, uv, index), mountainMaterial(map, haze));
  const group = new Group();
  group.add(mesh);

  // The query follows the rendered triangles, including the mesh diagonal and shore cut.
  function getPeakHeightAt(x, y) {
    if (x < minX || x > maxX || y < minY || y > maxY) return 0;
    const u = (x - minX) / dx, v = (y - minY) / dy;
    const i = Math.min(Math.floor(u), columns - 1), j = Math.min(Math.floor(v), rows - 1);
    const a = j * stride + i;
    const fx = u - i, fy = v - j;
    const b = heights[a + 1], c = heights[a + stride];
    if (fx + fy <= 1) return heights[a] * (1 - fx - fy) + b * fx + c * fy;
    return b * (1 - fy) + c * (1 - fx) + heights[a + stride + 1] * (fx + fy - 1);
  }
  let outline;
  if (haze < .45) {
    const lines = [], lineUV = [];
    const rng = mulberry32(seed);
    for (const flank of [-1, 1]) {
      for (const fraction of [0, .43, .72]) {
        for (let j = 2; j < rows - 3; j++) {
          if (rng() < (fraction ? .24 : .08) || (!fraction && flank < 0)) continue;
          const points = [j, j + 1].map((row) => {
            const y = minY + row * dy;
            const [x, h, l, r] = sampleRidge(y);
            const spread = fraction * (.91 + .09 * Math.sin(row * .23 + seed));
            return [x + flank * spread * (flank < 0 ? l : r), y, h];
          });
          if (points.some(([x, y, h]) => getPeakHeightAt(x, y) < h * .09 || h < .031)) continue;
          const w = (fraction ? .00055 : .0011) * (.45 + rng() * .75);
          const verts = points.flatMap(([x, y]) => [-w, w].map((shift) =>
            [x + shift, getPeakHeightAt(x + shift, y) + .00095, y - centerY]));
          for (const k of [0, 2, 1, 1, 2, 3]) {
            lines.push(...verts[k]);
            lineUV.push(0, 0);
          }
        }
      }
    }
    outline = new Mesh(geometryFrom(lines, lineUV), new MeshBasicMaterial({
      color: 0x173634, transparent: true, opacity: .65, depthWrite: false, side: DoubleSide
    }));
    group.add(outline);
  }
  return { group, mesh, outline, y: centerY, getPeakHeightAt };
}

const worldVertex = /* glsl */`
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position,1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

function transparentBrush(uniforms, fragmentShader) {
  return new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false,
    uniforms, vertexShader: worldVertex, fragmentShader
  });
}

export function buildSlopeWaterfall({ points, getPeakHeightAt, width }) {
  const group = new Group();
  const position = [], uv = [], index = [];
  const start = points[0], end = points.at(-1);
  const uniforms = { uTime: { value: 0 }, uBurst: { value: 0 } };
  const silk = transparentBrush(uniforms, /* glsl */`
    varying vec2 vUv;
    uniform float uTime;
    ${glslNoise}
    void main() {
      float t = vUv.y;
      float x = vUv.x + .025 * sin(t * 15.0);
      float channel = exp(-pow((x-.39)*5.4,2.0)) * .94 + exp(-pow((x-.72)*11.0,2.0)) * .67;
      float thread = .66 + .34 * valueNoise(vec2(x*36.0,t*30.0-uTime*5.8));
      float edge = smoothstep(.03,.18,x)*(1.0-smoothstep(.83,.99,x));
      float alpha = edge * channel * thread * smoothstep(.0,.10,t) * (1.0-smoothstep(.90,1.0,t));
      gl_FragColor = vec4(mix(vec3(.63,.78,.74),vec3(.99,.97,.87),thread),alpha);
      #include <colorspace_fragment>
    }
  `);
  const centerline = [];
  for (let j = 0; j <= 96; j++) {
    const t = j / 96, p = t * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(p));
    const x = mix(points[i][0], points[i + 1][0], p - i);
    const y = mix(points[i][1], points[i + 1][1], p - i);
    const spread = width * (.66 + .55 * t + .24 * Math.sin(t * 22));
    const crossX = -(points[i + 1][1] - points[i][1]);
    const crossY = points[i + 1][0] - points[i][0];
    const length = Math.hypot(crossX, crossY);
    centerline.push(new Vector3(x - start[0], getPeakHeightAt(x, y) + .004, y - start[1]));
    for (let k = 0; k <= 8; k++) {
      const w = (k / 8 - .5) * spread;
      const sx = x + w * crossX / length, sy = y + w * crossY / length;
      position.push(sx - start[0], getPeakHeightAt(sx, sy) + .0039, sy - start[1]);
      uv.push(k / 8, t);
      if (j && k) {
        const a = (j - 1) * 9 + k - 1;
        index.push(a, a + 9, a + 1, a + 1, a + 9, a + 10);
      }
    }
  }
  const fall = new Mesh(geometryFrom(position, uv, index), silk);
  fall.renderOrder = 11;
  group.add(fall);

  const foam = new Mesh(new PlaneGeometry(.105, .078), transparentBrush(uniforms, /* glsl */`
    varying vec2 vUv;
    uniform float uTime,uBurst;
    ${glslNoise}
    void main() {
      vec2 p = (vUv-.5)*2.0;
      float r = length(p * vec2(1.1,1.35));
      float spread = .38 + .54*uBurst;
      float broken = valueNoise(p*7.6 + vec2(uTime*.62,-uTime*.2));
      float froth = (1.0-smoothstep(.05,spread,r+broken*.18)) * (.48+broken*.43);
      float spray = smoothstep(.73,.98,hash21(floor(p*21.0))) *
        (1.0-smoothstep(.12,.88,r)) * uBurst;
      gl_FragColor = vec4(.94,.97,.90,froth+spray*.44);
      #include <colorspace_fragment>
    }
  `));
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(end[0] - start[0], getPeakHeightAt(...end) + .0048, end[1] - start[1]);
  foam.renderOrder = 12;
  group.add(foam);
  const spray = new Mesh(new PlaneGeometry(.098,.075), transparentBrush(uniforms, /* glsl */`
    varying vec2 vUv;
    uniform float uTime,uBurst;
    ${glslNoise}
    void main() {
      vec2 p = (vUv-.5)*2.0;
      vec2 glints = p*vec2(18.0,13.0) + vec2(0.0,-uTime*2.2);
      float dots = smoothstep(.52,.88,hash21(floor(glints))) *
        (1.0-smoothstep(.15,.61,length(fract(glints)-.5)));
      float mask = 1.0-smoothstep(.14,.94,length(p*vec2(1.18,1.0)));
      float air = valueNoise(p*5.0+vec2(uTime*.34,-uTime*.63));
      gl_FragColor = vec4(.95,.98,.94,mask*uBurst*(dots*.68+air*.19));
      #include <colorspace_fragment>
    }
  `));
  spray.position.copy(foam.position);
  spray.position.y += .022;
  spray.renderOrder = 14;
  spray.visible = false;
  group.add(spray);
  return { group, x: start[0], y: start[1], centerline, uniforms, spray, burst: 0 };
}

// Bake static brush-painted details by material so roof ridges and masonry stay inexpensive.
function bake(group) {
  group.updateMatrixWorld(true);
  const batches = new Map();
  for (const mesh of group.children) {
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const positions = source.getAttribute('position'), uvs = source.getAttribute('uv');
    if (!batches.has(mesh.material)) batches.set(mesh.material, { p: [], uv: [] });
    const batch = batches.get(mesh.material);
    const v = new Vector3();
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      batch.p.push(v.x, v.y, v.z);
      batch.uv.push(uvs.getX(i), uvs.getY(i));
    }
    source.dispose();
    if (source !== mesh.geometry) mesh.geometry.dispose();
  }
  group.clear();
  for (const [material, { p, uv }] of batches) group.add(new Mesh(geometryFrom(p, uv), material));
}

function box(group, mat, x, y, z, w, h, d) {
  const obj = new Mesh(new BoxGeometry(w, h, d), mat);
  obj.position.set(x, y, z);
  group.add(obj);
  return obj;
}

function beam(group, mat, start, end, radius, sides = 5, tip = radius) {
  const a = new Vector3(...start), b = new Vector3(...end);
  const delta = b.clone().sub(a);
  const mesh = new Mesh(new CylinderGeometry(tip, radius, delta.length(), sides), mat);
  mesh.position.copy(a).lerp(b, .5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize());
  group.add(mesh);
}

function roofTexture(textures) {
  return shanlanTexture(textures, 512, (ctx, size) => {
    ctx.fillStyle = '#597477';
    ctx.fillRect(0, 0, size, size);
    const rng = mulberry32(71);
    const pitch = 32;
    for (let x = 0; x < size; x += pitch) {
      const roll = ctx.createLinearGradient(x, 0, x + pitch, 0);
      for (const [t, color] of [[0,'#23373a'],[.19,'#435b61'],[.39,'#8ba1a1'],[.60,'#5c777c'],[1,'#263c42']]) {
        roll.addColorStop(t, color);
      }
      ctx.fillStyle = roll;
      ctx.fillRect(x, 0, pitch, size);
      for (let y = 23 + rng() * 8; y < size; y += 34) {
        ctx.fillStyle = 'rgba(23,39,42,.60)';
        ctx.fillRect(x, y, pitch, 2);
        ctx.fillStyle = 'rgba(208,211,176,.26)';
        ctx.fillRect(x + 4, y + 2, pitch - 8, 2);
      }
    }
  });
}

export function shanlanArchitectureMaterials(textures) {
  return {
    stone: paintedSurface(0xb2aa94, { inkHex: 0x514d41, inkStrength: .51 }),
    seam: paintedSurface(0x696754, { inkHex: 0x333d35 }),
    wood: paintedSurface(0x76553a, { inkHex: 0x442c22 }),
    red: paintedSurface(0xad5038, { inkHex: 0x462b25, highlightHex: 0xe3a45e }),
    gild: paintedSurface(0xd0aa67, { inkHex: 0x544634 }),
    roof: paintedSurface(0xe8e8da, { map: roofTexture(textures), inkHex: 0x26393c, doubleSide: true }),
    roofRidge: paintedSurface(0x395352, { inkHex: 0x263434, highlightHex: 0xb4b497 })
  };
}

function pavilionRoof(group, mats, base, radius, rise) {
  const position = [], uv = [], index = [];
  const detail = 16, radial = 12;
  const section = (side, u, v) => {
    const a = side * Math.PI / 3, b = a + Math.PI / 3;
    return [
      mix(Math.cos(a), Math.cos(b), u) * radius * v,
      base + rise * (1 - v ** .59) + radius * .25 * v ** 6 * Math.abs(u * 2 - 1) ** 3,
      mix(Math.sin(a), Math.sin(b), u) * radius * v
    ];
  };
  for (let side = 0; side < 6; side++) {
    const offset = position.length / 3;
    for (let j = 0; j <= radial; j++) {
      for (let i = 0; i <= detail; i++) {
        position.push(...section(side, i / detail, .04 + j / radial * .96));
        uv.push(i / detail, j / radial);
        if (i && j) {
          const a = offset + (j - 1) * (detail + 1) + i - 1;
          index.push(a, a + 1, a + detail + 1, a + 1, a + detail + 2, a + detail + 1);
        }
      }
    }
    let last = section(side, 0, .04);
    for (const v of [.25, .52, .75, .89, 1, 1.07]) {
      const next = section(side, 0, v);
      beam(group, mats.roofRidge, last, next, radius * .045, 5, radius * (v > 1 ? .015 : .045));
      last = next;
    }
    for (let i = 0; i < 8; i++) beam(group, mats.roofRidge, section(side, i / 8, 1), section(side, (i + 1) / 8, 1), radius * .028);
  }
  group.add(new Mesh(geometryFrom(position, uv, index), mats.roof));
}

export function buildMountainPavilion({ mats, x, y, getPeakHeightAt, scale = 1, lodge = false }) {
  const group = new Group();
  const s = scale, r = .015 * s;
  const corners = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]);
  const footing = [getPeakHeightAt(x, y), ...corners.map(([a, b]) =>
    getPeakHeightAt(x + a * .025 * s, y + b * .025 * s))];
  const deck = Math.max(...footing) + .004;
  const depth = deck - Math.min(...footing) + .007;
  const base = new Mesh(new CylinderGeometry(.023 * s, .026 * s, depth, 6), mats.stone);
  base.position.y = -depth / 2;
  group.add(base);
  for (let i = 0; i < corners.length; i++) {
    const [a,b] = corners[i], [c,d] = corners[(i+1)%corners.length];
    const layers = Math.ceil(depth/.0054);
    for (let j=1;j<layers;j++) {
      const v = j/layers, edge = mix(.023,.026,v)*s + .00046;
      const h = -v*depth;
      beam(group,mats.seam,[a*edge,h,b*edge],[c*edge,h,d*edge],.00043*s,4);
      const stagger = (i+j)%2 ? .36 : .65;
      const nx = mix(a,c,stagger), nz = mix(b,d,stagger);
      const above = mix(.023,.026,(j-1)/layers)*s+.00046;
      beam(group,mats.seam,[nx*edge,h,nz*edge],[nx*above,h+depth/layers,nz*above],.0004*s,4);
    }
  }
  const curb = new Mesh(new CylinderGeometry(.024 * s, .024 * s, .0028 * s, 6), mats.seam);
  curb.position.y = -.0009;
  group.add(curb);

  for (let i = 0; i < 6; i++) {
    const [a, b] = corners[i], [c, d] = corners[(i + 1) % 6];
    beam(group, mats.red, [a*r,0,b*r], [a*r,.025*s,b*r], .00175*s, 7, .0015*s);
    beam(group, mats.red, [a*r,.021*s,b*r], [c*r,.021*s,d*r], .0012*s);
    if (i === 0 || i === 5) continue;
    for (const h of [.004,.009]) beam(group, mats.red, [a*r,h*s,b*r], [c*r,h*s,d*r], .00083*s);
    for (const t of [.25,.5,.75]) {
      const px = mix(a,c,t)*r, pz = mix(b,d,t)*r;
      beam(group, mats.red, [px,.003*s,pz], [px,.009*s,pz], .00056*s, 4);
    }
    beam(group, mats.gild, [a*r,.0088*s,b*r], [c*r,.0088*s,d*r], .00056*s);
  }
  pavilionRoof(group, mats, .024*s, .029*s, .010*s);
  const drum = new Mesh(new CylinderGeometry(.011*s, .012*s, .007*s, 6), mats.red);
  drum.position.y = .033*s;
  group.add(drum);
  pavilionRoof(group, mats, .035*s, .019*s, .012*s);
  beam(group, mats.gild, [0,.046*s,0], [0,.051*s,0], .0025*s, 6, .00045*s);
  if (lodge) {
    box(group,mats.wood,0,.010*s,-.009*s,.022*s,.020*s,.0025*s);
    for (const a of [-.007,0,.007]) {
      box(group,mats.gild,a*s,.012*s,-.0074*s,.0043*s,.007*s,.0014*s);
      box(group,mats.wood,a*s,.012*s,-.0064*s,.0008*s,.007*s,.001*s);
    }
    group.scale.x = 1.14;
  }
  bake(group);

  const glowMat = new MeshBasicMaterial({ color: 0xc77e39 });
  const lantern = new Mesh(new CylinderGeometry(.0026*s,.0022*s,.0052*s,8), glowMat);
  lantern.position.y = .017*s;
  group.add(lantern);
  const halo = new Mesh(new PlaneGeometry(.057*s,.057*s), transparentBrush(
    { uGlow: { value: 0 } }, /* glsl */`
    uniform float uGlow;
    varying vec2 vUv;
    void main(){
      float d = length((vUv-.5)*2.0);
      float a = pow(1.0-smoothstep(.0,.95,d),2.0)*uGlow*.63;
      gl_FragColor = vec4(1.0,.47,.092,a);
      #include <colorspace_fragment>
    }`
  ));
  halo.position.copy(lantern.position);
  halo.renderOrder = 13;
  group.add(halo);
  return { group, x, y, deck, lantern, halo, glow: 0 };
}

export function buildCliffWalkway({ mats, points, getPeakHeightAt }) {
  const group = new Group();
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i];
    const angle = Math.atan2(b[1]-a[1], b[0]-a[0]);
    const count = Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]) / .006);
    const width = .013;
    const walkPoint = (t) => {
      const x = mix(a[0], b[0], t), z = mix(a[1], b[1], t);
      return [x, Math.max(mix(a[2],b[2],t), getPeakHeightAt(x,z)+.004), z];
    };
    for (let j = 0; j <= count; j++) {
      const [x,h,z] = walkPoint(j/count);
      const nx = -Math.sin(angle), nz = Math.cos(angle);
      const board = box(group, j%5 ? mats.wood : mats.gild, x,h,z,.0065,.002,width);
      board.rotation.y = -angle;
      if (j % 3 !== 0 && j !== count) continue;
      for (const side of [-1,1]) {
        const w = side*width*.44, px = x+nx*w, pz = z+nz*w;
        beam(group,mats.wood,[px,h,pz],[px,h+.006,pz],.0008,4);
        if (j < count) {
          const [qx,qh,qz] = walkPoint(Math.min(j+3,count)/count);
          beam(group,mats.wood,[px,h+.0055,pz],[qx+nx*w,qh+.0055,qz+nz*w],.00065,4);
        }
      }
      const baseX = x - nx*.013, baseZ = z - nz*.013;
      const baseH = getPeakHeightAt(baseX,baseZ)-.002;
      if (h-baseH > .003) {
        beam(group,mats.red,[baseX,baseH,baseZ],[x+nx*.004,h-.001,z+nz*.004],.0011,4);
      }
    }
  }
  bake(group);
  return group;
}

export function buildRiverArchBridge({ mats, span, width, rise, approaches }) {
  const group = new Group();
  const radius = span/2-.027, spring = -.003;
  const top = (x) => .009 + rise * (1 - (Math.abs(x)/(span/2)) ** 1.62);
  const hole = (angle) => [radius * Math.cos(angle), spring + rise * .78 * Math.sin(angle)];
  const steps = 28;
  const quads = (p, uv, a,b,c,d) => {
    p.push(...a,...b,...c,...a,...c,...d);
    uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
  };
  const p = [], uv = [];
  for (let i = 0; i < steps; i++) {
    const a = Math.PI*(1-i/steps), b = Math.PI*(1-(i+1)/steps);
    const [x,h] = hole(a), [nx,nh] = hole(b);
    for (const z of [-width/2,width/2]) {
      const face = [[x,h,z],[nx,nh,z],[nx,top(nx),z],[x,top(x),z]];
      quads(p,uv,...(z>0 ? face : face.reverse()));
      if (i % 2 === 0) {
        beam(group,mats.seam,[x,h+.002,z*1.025],[x,h+.007,z*1.025],.00053,4);
      }
      beam(group,mats.stone,[x,h+.002,z*1.025],[nx,nh+.002,z*1.025],.00175,5);
    }
    quads(p,uv,[x,h,-width/2],[nx,nh,-width/2],[nx,nh,width/2],[x,h,width/2]);
  }
  // The top is a stairway; the curved soffit is the actual underside of the arch.
  for (const sign of [-1,1]) {
    const length = span/2-radius, blocks = Math.ceil(length/.014);
    for (let i=0;i<blocks;i++) {
      const x0=sign*(radius+length*i/blocks), x1=sign*(radius+length*(i+1)/blocks);
      const x=(x0+x1)/2;
      const column=box(group,mats.stone,x,(top(x)-.012)/2,0,
        Math.abs(x1-x0)+.0006,top(x)+.012,width);
      for (const z of [-width/2-.0002,width/2+.0002]) {
        for (let h = .010+(i%2)*.003; h < top(x)-.003; h += .0075) {
          beam(group,mats.seam,[x0,h,z],[x1,h,z],.00042,4);
        }
      }
      if (!i) column.scale.z=1.08;
    }
  }
  group.add(new Mesh(geometryFrom(p,uv), mats.stone));
  const stride = span / 34;
  for (let i = 0; i <= 34; i++) {
    const x = i/34*span-span/2, h = top(x);
    box(group,i%6 ? mats.stone : mats.seam,x,h+.001,0,stride+.0007,.004,width+.0018);
    if (i%2) continue;
    for (const z of [-width*.44,width*.44]) {
      box(group,mats.seam,x,h+.007,z,.0027,.011,.0027);
      box(group,mats.stone,x,h+.013,z,.0036,.0024,.0036);
      if (i < 34) beam(group,mats.stone,[x,h+.0085,z],[x+2*stride,top(x+2*stride)+.0085,z],.00135,4);
    }
  }
  for (const { sign, steps } of approaches) {
    for (const [i, { x: a, end: b, h: deck, bottom }] of steps.entries()) {
      const length = Math.abs(b-a);
      const pierWidth = width + (i < 2 ? .008 : .003);
      box(group,mats.stone,(a+b)/2,(deck+bottom)/2,0,length+.001,deck-bottom,pierWidth);
      box(group,mats.stone,(a+b)/2,deck-.0005,0,length+.0018,.003,pierWidth+.001);
      for (const side of [-1,1]) {
        const face = side*(pierWidth/2+.0002);
        for (let h = deck-.005; h > bottom+.004; h -= .005) {
          beam(group,mats.seam,[a,h,face],[b,h,face],.00036,4);
          const joint = mix(a,b,(Math.round(h/.005)%2) ? .31 : .68);
          beam(group,mats.seam,[joint,h,face],[joint,h+.0046,face],.00032,4);
        }
      }
      if (i === 0) {
        for (const side of [-1,1]) box(group,mats.stone,a+sign*length*.35,deck+.005,side*width*.47,.005,.011,.004);
      }
    }
  }
  bake(group);
  return group;
}

function pineTexture(textures, seed) {
  return shanlanTexture(textures, 512, (ctx, size) => {
    const rng = mulberry32(seed);
    const clusters = Array.from({ length: 21 }, (_, i) => {
      const a = i * 2.39996, r = Math.sqrt((i+.5)/21);
      return [256+Math.cos(a)*r*174, 256+Math.sin(a)*r*165, 27+rng()*37];
    });
    for (const [x,y,r] of clusters) {
      const wash = ctx.createRadialGradient(x,y,1,x,y,r*1.12);
      wash.addColorStop(0,'rgba(28,62,50,.98)');
      wash.addColorStop(.66,'rgba(44,83,56,.92)');
      wash.addColorStop(1,'rgba(39,67,48,0)');
      ctx.fillStyle = wash;
      ctx.fillRect(x-r*1.2,y-r*1.2,r*2.4,r*2.4);
      for (let j = 0; j < 110; j++) {
        const a = rng()*Math.PI*2, base = Math.sqrt(rng())*r*.90;
        const tx=x+Math.cos(a)*base, ty=y+Math.sin(a)*base, l=4+rng()*15;
        ctx.strokeStyle = ['#15382f','#284e38','#517853','#70965e','#a0aa6c'][Math.floor(rng()*5)];
        ctx.globalAlpha = .48+rng()*.39;
        ctx.lineWidth = .5+rng()*1.35;
        ctx.beginPath();
        ctx.moveTo(tx,ty);
        ctx.quadraticCurveTo(tx+Math.cos(a+.25)*l*.55,ty+Math.sin(a+.25)*l*.55,
          tx+Math.cos(a)*l,ty+Math.sin(a)*l);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  });
}

export class ShanlanPineSystem {
  constructor(scene, textures, specs, getPeakHeightAt) {
    const bark = paintedSurface(0x4d392c,{ inkHex: 0x272a22, highlightHex: 0xa58a57 });
    const leaves = [59,128].map(seed => new MeshBasicMaterial({
      map: pineTexture(textures,seed), color: 0xe7e7c2, side: DoubleSide, alphaTest: .25
    }));
    const rng = mulberry32(317);
    this.trees = specs.map(({ x,y,size }) => {
      const group = new Group();
      const a = rng()*Math.PI*2, s = size;
      const bend = (r,h) => [Math.cos(a)*r*s,h*s,Math.sin(a)*r*s];
      const trunk = [bend(0,-.003),bend(.004,.015),bend(-.002,.029),bend(.009,.044),bend(.012,.051)];
      for (let i=1;i<trunk.length;i++) {
        beam(group,bark,trunk[i-1],trunk[i],(.0023-i*.00033)*s,7,(.0020-i*.00033)*s);
      }
      for (let i=0;i<6;i++) {
        const angle = a+i*2.43, length = (.011+rng()*.013)*s*(i > 3 ? .72 : 1);
        const start = trunk[1+Math.floor(i*.52)];
        const tx = start[0]+Math.cos(angle)*length, tz = start[2]+Math.sin(angle)*length;
        const ty = start[1]+(.003+rng()*.009)*s;
        beam(group,bark,start,[tx,ty,tz],.00089*s,5,.00028*s);
        for (let j=0;j<2;j++) {
          const crown = new Mesh(new PlaneGeometry((.023+rng()*.010)*s,(.018+rng()*.010)*s),leaves[(i+j)%2]);
          crown.rotation.set(-Math.PI/2+.19*(j?1:-1),.14*Math.sin(angle),angle);
          crown.position.set(tx,ty+.0016+j*.003*s,tz);
          group.add(crown);
        }
      }
      bake(group);
      scene.add(group);
      return {group,x,y,size:s,h:getPeakHeightAt(x,y)-.0016,phase:rng()*Math.PI*2, impulse:0, gustAt:-100};
    });
  }

  gust(x, z, dx, time, cameraPosition) {
    const invY = Math.abs(cameraPosition?.y ?? 0) > .0001 ? 1 / cameraPosition.y : 0;
    const slopeX = (cameraPosition?.x ?? 0) * invY;
    const slopeZ = (cameraPosition?.z ?? 0) * invY;
    for (const tree of this.trees) {
      if (!tree.group.visible) continue;
      // Compare the pointer and canopy on the same ground projection of the orthographic ray.
      const height = tree.h + .032 * tree.size;
      const d = Math.hypot(x-tree.x+height*slopeX,z-tree.group.position.z+height*slopeZ);
      if (d > .16) continue;
      tree.impulse = clamp(tree.impulse*.42 + dx*(1-d/.16)*9,-.37,.37);
      tree.gustAt = time;
    }
  }

  update(time, zAt, displayLimit) {
    for (const tree of this.trees) {
      const z = zAt(tree.y);
      tree.group.visible = Math.abs(z)<displayLimit;
      tree.group.position.set(tree.x,tree.h,z);
      const age = time-tree.gustAt;
      tree.group.rotation.z = Math.sin(time*1.7+tree.phase)*.023
        - tree.impulse*Math.exp(-age*1.85)*Math.cos(age*5.6);
      tree.group.rotation.x = Math.cos(time*1.4+tree.phase)*.018;
    }
  }
}
