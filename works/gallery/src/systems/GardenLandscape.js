import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { GARDEN_GRADE, GARDEN_PAPER, gardenTexture } from './GardenArchitecture.js';
import { inkWashGLSL } from './InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { PERIOD } from '../worlds/BaseWorld.js';

const TAU = Math.PI * 2;
const origin = .48;
export const GARDEN_VISIBLE_Z = 1.18;

export const ponds = [
  { x: .44, y: .48, rx: .251, ry: .282, phase: .6 },
  { x: .56, y: 1.92, rx: .243, ry: .264, phase: 2.5 }
];

// A short, independent watercourse joins the basins at their narrow ends.
const channel = [
  [.457, .689, .030], [.462, .793, .022], [.408, .897, .023], [.454, 1.007, .027],
  [.514, 1.113, .024], [.460, 1.232, .025], [.441, 1.338, .026], [.519, 1.448, .024],
  [.561, 1.537, .023], [.535, 1.627, .023], [.572, 1.748, .035]
];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = v => Math.max(0, Math.min(1, v));
const deltaY = y => wrap(y + PERIOD * .5, PERIOD) - PERIOD * .5;

export const gardenZ = (y, scroll) => deltaY(y + scroll - origin);
export const gardenY = (z, scroll) => wrap(z - scroll + origin, PERIOD);

function pondDistance(x, y, pond) {
  const u = (x - pond.x) / pond.rx, v = deltaY(y - pond.y) / pond.ry;
  const a = Math.hypot(u, v) < 1e-8 ? 0 : Math.atan2(v, u);
  const bank = .98 + .103 * Math.sin(3 * a + pond.phase) + .081 * Math.cos(5 * a - pond.phase)
    + .052 * Math.sin(8 * a + 2 * pond.phase);
  return (Math.hypot(u, v) - bank) * Math.min(pond.rx, pond.ry);
}

function channelDistance(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const px = x - a[0], py = deltaY(y - a[1]);
  const t = clamp((px * dx + py * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - t * dx, py - t * dy) - lerp(a[2], b[2], t);
}

function union(a, b, radius) {
  const h = Math.max(radius - Math.abs(a - b), 0) / radius;
  return Math.min(a, b) - h * h * radius * .25;
}

export function waterSDF(x, y) {
  let stream = 1e3;
  for (let i = 1; i < channel.length; i++) stream = union(stream, channelDistance(x, y, channel[i - 1], channel[i]), .015);
  return union(union(pondDistance(x, y, ponds[0]), pondDistance(x, y, ponds[1]), .012), stream, .021);
}

export function streamX(y) {
  const i = channel.findIndex(p => p[1] >= y);
  if (i <= 0) return channel[i === 0 ? 0 : channel.length - 1][0];
  const a = channel[i - 1], b = channel[i];
  return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
}

const f = n => n.toFixed(6);
const vec = a => 'vec' + a.length + '(' + a.map(f).join(',') + ')';
export const waterSDFGLSL = /* glsl */`
  float gardenDelta(float y) {
    return mod(y + ${f(PERIOD / 2)}, ${f(PERIOD)}) - ${f(PERIOD / 2)};
  }
  float gardenPond(vec2 p, vec2 center, vec2 axes, float phase) {
    vec2 q = vec2(p.x - center.x, gardenDelta(p.y - center.y)) / axes;
    float a = length(q) < 1e-8 ? 0. : atan(q.y, q.x);
    float bank = .98 + .103 * sin(3. * a + phase) + .081 * cos(5. * a - phase) + .052 * sin(8. * a + 2. * phase);
    return (length(q) - bank) * min(axes.x, axes.y);
  }
  float gardenChannel(vec2 p, vec3 a, vec3 b) {
    vec2 d = b.xy - a.xy;
    vec2 q = vec2(p.x - a.x, gardenDelta(p.y - a.y));
    float t = clamp(dot(d, q) / dot(d, d), 0., 1.);
    return length(q - d * t) - mix(a.z, b.z, t);
  }
  float gardenUnion(float a, float b, float radius) {
    float h = max(radius - abs(a - b), 0.) / radius;
    return min(a, b) - h * h * radius * .25;
  }
  float waterSDF(vec2 p) {
    float stream = 1e3;
    ${channel.slice(1).map((b, i) => `stream = gardenUnion(stream, gardenChannel(p, ${vec(channel[i])}, ${vec(b)}), .015);`).join('\n')}
    ${ponds.map(({ x, y, rx, ry, phase }, i) => `float p${i} = gardenPond(p, ${vec([x, y])}, ${vec([rx, ry])}, ${f(phase)});`).join('\n')}
    return gardenUnion(gardenUnion(p0, p1, .012), stream, .021);
  }
`;

function boundary(x, y, dx, dy, limit) {
  let low = 0, high = limit;
  for (let i = 0; i < 12; i++) {
    const t = (low + high) / 2;
    if (waterSDF(x + dx * t, y + dy * t) < 0) low = t;
    else high = t;
  }
  return [x + dx * high, y + dy * high];
}

export function shoreline() {
  const pts = [], rng = mulberry32(842);
  const append = ([x, y], size) => {
    if (pts.some(([a, b]) => Math.hypot(x - a, y - b) < .013)) return;
    pts.push([x, y, size]);
  };
  for (const p of ponds) {
    for (let i = 0; i < 89; i++) {
      const a = (i + rng() * .7) * TAU / 89;
      const point = boundary(p.x, p.y, Math.cos(a), Math.sin(a), .36);
      if (Math.abs(waterSDF(...point)) > .002) continue;
      append(point, .010 + .011 * rng() + .008 * Math.max(0, Math.cos(a * 5 + p.phase)));
    }
  }
  for (let i = 0; i < 45; i++) {
    const y = .737 + i * .0206;
    for (const side of [-1, 1]) {
      const yy = y + (rng() - .5) * .012;
      const point = boundary(streamX(yy), yy, side, 0, .065);
      if (Math.abs(waterSDF(...point)) < .002) append(point, .008 + rng() * .014);
    }
  }
  return pts;
}

const MAP_LEFT = -.30, MAP_WIDTH = 1.60;
function trace(ctx, route, yShift) {
  const p = route.map(([x, y]) => [x, y + yShift]);
  ctx.beginPath();
  ctx.moveTo(...p[0]);
  ctx.lineTo(lerp(p[0][0], p[1][0], .5), lerp(p[0][1], p[1][1], .5));
  for (let j = 1; j < p.length - 1; j++) {
    const [x, y] = p[j], [endX, endY] = p[j + 1];
    const t = j === p.length - 2 ? 1 : .5;
    ctx.quadraticCurveTo(x, y, lerp(x, endX, t), lerp(y, endY, t));
  }
  if (p.length === 2) ctx.lineTo(...p[1]);
}

function planTexture(textures, routes, shadeMarks, reflection) {
  return gardenTexture(textures, 1024, 2048, ctx => {
    ctx.scale(1024 / MAP_WIDTH, 2048 / PERIOD);
    ctx.translate(-MAP_LEFT, 0);
    for (const shift of [-PERIOD, 0, PERIOD]) {
      for (const [index, mark] of shadeMarks.entries()) {
        const rng = mulberry32(78 + index);
        const [x, y, w, h, a, kind] = mark;
        ctx.save();
        ctx.translate(x + (reflection && kind !== 'bridge' ? -.047 : .010), y + shift + .012);
        ctx.rotate(a);
        ctx.scale(w * (reflection && kind !== 'bridge' ? 1.37 : 1), h);
        const wash = ctx.createRadialGradient(0, 0, .05, 0, 0, 1);
        const color = reflection ? (kind === 'tree' ? '48,76,50' : '36,58,56') : '62,68,41';
        const alpha = reflection ? (kind === 'bridge' ? .83 : .68) : .51;
        wash.addColorStop(0, `rgba(${color},${alpha})`);
        wash.addColorStop(.61, `rgba(${color},${alpha * .66})`);
        wash.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = wash;
        ctx.fillRect(-1, -1, 2, 2);
        if (reflection && kind === 'hall') {
          ctx.fillStyle = '#344f5270';
          ctx.beginPath();
          ctx.moveTo(-.94, 0);
          ctx.quadraticCurveTo(-.61, -.57, .27, -.74);
          ctx.lineTo(.43, .78);
          ctx.quadraticCurveTo(-.45, .63, -.94, 0);
          ctx.fill();
          ctx.fillStyle = '#e1d2ab65';
          ctx.fillRect(-.64, -.65, .065, 1.3);
          for (let i = 0; i < 13; i++) ctx.fillRect(-.58 - rng() * .23, -.62 + i * .1, .25, .011);
        }
        ctx.restore();
      }
      if (reflection) continue;
      for (const [index, { path, width, mosaic }] of routes.entries()) {
        const rng = mulberry32(735 + index);
        trace(ctx, path, shift);
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.lineWidth = width + .007;
        ctx.strokeStyle = '#786f53b8';
        ctx.stroke();
        ctx.lineWidth = width;
        ctx.strokeStyle = '#b9af92';
        ctx.stroke();
        // Create a corridor-shaped mask, then paint individual joints and inlays into it.
        const mask = new Path2D();
        const samples = [];
        for (let i = 0; i < path.length - 1; i++) {
          const a = path[i], b = path[i + 1];
          const c = i === 0 ? a : [lerp(path[i - 1][0], a[0], .5), lerp(path[i - 1][1], a[1], .5)];
          const d = i === path.length - 2 ? b : [lerp(a[0], b[0], .5), lerp(a[1], b[1], .5)];
          if (i === 0) {
            const count = Math.max(1, Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / .004));
            for (let j = 0; j < count; j++) samples.push([lerp(a[0], d[0], j / count), lerp(a[1], d[1], j / count) + shift]);
          } else {
            const count = Math.max(1, Math.ceil(Math.hypot(d[0] - c[0], d[1] - c[1]) / .004));
            for (let j = 0; j < count; j++) {
              const t = j / count;
              samples.push([lerp(lerp(c[0], a[0], t), lerp(a[0], d[0], t), t),
                lerp(lerp(c[1], a[1], t), lerp(a[1], d[1], t), t) + shift]);
            }
          }
          if (i === path.length - 2) samples.push([b[0], b[1] + shift]);
        }
        for (const [x, y] of samples) {
          mask.moveTo(x + width / 2, y);
          mask.arc(x, y, width / 2, 0, TAU);
        }
        ctx.save();
        ctx.clip(mask);
        let walked = .03;
        for (let i = 1; i < samples.length; i++) {
          const [ax, ay] = samples[i - 1], [x, y] = samples[i];
          walked += Math.hypot(x - ax, y - ay);
          if (walked < (mosaic ? .010 : .023)) continue;
          walked = 0;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(y - ay, x - ax));
          if (mosaic) {
            for (let j = -3; j <= 3; j++) {
              const s = width / 8, px = rng() * .004, py = j * s;
              ctx.beginPath();
              ctx.ellipse(px, py, .0026 + rng() * .0012, s * .40, .6 * Math.sin(j), 0, TAU);
              ctx.fillStyle = j === 0 || Math.abs(j) === 3 ? '#728171' : ['#d8c4a0', '#e1d2ae', '#8a9380'][Math.floor(rng() * 3)];
              ctx.fill();
            }
          } else {
            const division = (rng() - .5) * width * .36;
            for (const side of [-1, 1]) {
              const top = side < 0 ? -.5 * width : division + .0007;
              const bottom = side < 0 ? division - .0007 : .5 * width;
              const stagger = side * (rng() - .5) * .006;
              ctx.fillStyle = ['#c5c5ac', '#abb5a4', '#d7cbb0', '#b9c0aa', '#c2bda6'][Math.floor(rng() * 5)];
              ctx.beginPath();
              ctx.roundRect(-.011 + stagger, top, .018 + rng() * .006, bottom - top, .0019);
              ctx.fill();
              ctx.strokeStyle = '#756f576b';
              ctx.lineWidth = .0008;
              ctx.stroke();
              ctx.fillStyle = '#f9ead479';
              ctx.fillRect(-.009 + stagger, top + .0014, .014, .0010);
            }
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }
  });
}

export function buildGardenGround(scene, textures, ripples, routes, shades) {
  const map = planTexture(textures, routes, shades, false);
  const reflections = planTexture(textures, [], shades, true);
  const geom = new PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2);
  const vertexShader = /* glsl */`
    varying vec2 vFloor;
    void main() {
      vFloor = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
  `;
  const shared = { uTime: { value: 0 }, uScroll: { value: 0 }, uRipples: { value: ripples },
    uPlan: { value: map }, uReflections: { value: reflections }, uPaper: { value: new Color(GARDEN_PAPER) } };
  const fragmentShader = /* glsl */`
    uniform float uTime, uScroll;
    uniform vec4 uRipples[6];
    uniform sampler2D uPlan, uReflections;
    uniform vec3 uPaper;
    varying vec2 vFloor;
    ${glslNoise}
    ${inkWashGLSL}
    ${waterSDFGLSL}
    vec3 pigment(vec3 v) { return pigmentToLinear(v); }
    vec2 atlas(vec2 p) {
      return vec2((p.x - ${f(MAP_LEFT)}) / ${f(MAP_WIDTH)}, 1. - mod(p.y, ${f(PERIOD)}) / ${f(PERIOD)});
    }

    float periodicWash(vec2 p, float scale, vec2 shift) {
      vec2 cell = p * scale + shift;
      float wash = fbm2(cell, 3);
      if (p.y > 2.04) {
        float next = fbm2(cell - vec2(0., ${f(PERIOD)} * scale), 3);
        wash = mix(wash, next, smoothstep(2.04, ${f(PERIOD)}, p.y));
      }
      return wash;
    }

    void main() {
      vec2 p = vec2(vFloor.x + .5, mod(vFloor.y - uScroll + ${f(origin)}, ${f(PERIOD)}));
      float sdf = waterSDF(p);
      #ifdef WATER
        if (sdf >= .015) discard;
      #else
        if (sdf < 0.) discard;
      #endif
      float q = p.y * ${f(TAU / PERIOD)};
      float wash = periodicWash(p, 7.3, vec2(4.1, 1.9));
      float paper = xuanPaper(vFloor * 1.35);
      vec3 col;
      #ifdef WATER
        vec3 deep = pigment(vec3(.20, .44, .41));
        vec3 jade = pigment(vec3(.36, .63, .57));
        vec3 bank = pigment(vec3(.62, .76, .66));
        col = mix(deep, jade, .29 + .43 * smoothstep(-.1, .71, wash));
        col = mix(col, bank, exp(sdf * 29.) * .89);
        float warp = sin(p.y * 193. + uTime * 1.02 + sin(p.x * 61.) * 2.8);
        vec4 reflected = texture2D(uReflections, atlas(p + vec2(warp * .011, warp * .0028)));
        col = mix(col, reflected.rgb * .86, reflected.a * .64);
        float mistDrift = periodicWash(p, 4.2, vec2(uTime * .016, -uTime * .024));
        col = mix(col, pigment(vec3(.89, .92, .87)), smoothstep(.32, .82, mistDrift) * .22);
        float threads = sin(p.y * 325. + sin(p.x * 47. + q * 5.) * .74 + uTime * 1.6);
        float glint = smoothstep(.77, .985, threads) * smoothstep(.16, .73, simplex2(vec2(p.x * 51., q * 15.)));
        col = mix(col, pigment(vec3(.88, .88, .78)), glint * .17);
        col = mix(col, deep * .67, exp(-pow((sdf + .002) / .0019, 2.)) * .45);
        for (int i = 0; i < 6; i++) {
          vec4 ripple = uRipples[i];
          float age = uTime - ripple.z;
          if (age < 0. || age > 2.8) continue;
          float r = length(vec2(p.x - ripple.x, gardenDelta(p.y - ripple.y)));
          float fade = (1. - smoothstep(.22, 2.8, age)) * ripple.w;
          float ring = exp(-pow((r - age * .088) / .0040, 2.));
          float lip = exp(-pow((r - age * .084 - .006) / .0028, 2.));
          col = mix(col, deep * .58, ring * fade * .65);
          col = mix(col, bank * 1.12, lip * fade * .71);
        }
      #else
        vec3 vellum = pigment(vec3(.94, .90, .82));
        vec3 ochre = pigment(vec3(.81, .73, .63));
        vec3 moss = pigment(vec3(.44, .58, .38));
        vec3 celadon = pigment(vec3(.68, .77, .58));
        col = mix(vellum, ochre, .29 + wash * .28);
        float gardenBeds = periodicWash(p, 10.4, vec2(18.0, 4.3));
        float poolVerge = exp(-pow((sdf - .032) / .05, 2.)) * .27;
        float greenWash = smoothstep(-.38, .51, gardenBeds + poolVerge + .13 * wash);
        col = mix(col, mix(celadon, moss, smoothstep(-.05, .66, gardenBeds)), greenWash * .75);
        float grass = periodicWash(p, 161., vec2(30.6, 7.9));
        col = mix(col, moss * .86, smoothstep(.18, .63, grass) * greenWash * .27);
        col = mix(col, ochre, smoothstep(.24, .67, -grass) * greenWash * .22);
        col = mix(col, moss * .71, exp(-sdf * 73.) * .45);
        vec4 plan = texture2D(uPlan, atlas(p));
        col = mix(col, plan.rgb, plan.a * .94);
        float margins = smoothstep(.43, .70, abs(p.x - .50) + wash * .072);
        float mist = smoothstep(.07, .68, periodicWash(p, 6.2, vec2(uTime * .014, 8.)));
        col = mix(col, uPaper, margins * (.77 + mist * .23));
      #endif
      float depthFade = smoothstep(.27, .77, dot(vFloor, vec2(.44, -.90)) + wash * .08);
      float sideFade = smoothstep(.33, .75, abs(dot(vFloor, vec2(.90, .44))) + wash * .07);
      float lowVeil = smoothstep(.42, .78, periodicWash(p, 5.4, vec2(uTime * .022, 3.1))) * .18;
      col = mix(col, uPaper, max(depthFade, sideFade) * .64 + lowVeil);
      col += paper * .51 + mineralGrain(vFloor) * .018;
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }
  `;
  const land = new Mesh(geom, new ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared }));
  land.position.y = GARDEN_GRADE;
  const water = new Mesh(geom, new ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared, defines: { WATER: 1 } }));
  const mist = new Mesh(geom, new ShaderMaterial({
    vertexShader,
    transparent: true,
    depthWrite: false,
    uniforms: shared,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uPaper;
      varying vec2 vFloor;
      ${glslNoise}

      void main() {
        float edge = smoothstep(.445, .64, abs(vFloor.x));
        if (edge < .002) discard;
        vec2 p = vFloor * vec2(10., 6.);
        p.y -= uTime * .063;
        float veil = smoothstep(.08, .63, fbm2(p, 3));
        float silk = smoothstep(.19, .64, fbm2(p * vec2(2.5, .62) + vec2(.9, uTime * .021), 2));
        gl_FragColor = vec4(uPaper, edge * (.105 * veil + .064 * silk));
        #include <colorspace_fragment>
      }
    `
  }));
  mist.position.y = .032;
  mist.renderOrder = 38;
  scene.add(land, water, mist);
  return land.material;
}
