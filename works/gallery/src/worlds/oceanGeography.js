import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { lerp, valueNoise2D, wrap } from '../utils/random.js';

export const PERIOD = 2.4;
const X_MIN = -.18;
const X_SPAN = 1.36;
const WIDTH = 640;
const HEIGHT = 1440;
const COAST_RANGE = .158;
const GREEN_RANGE = .081;

// Closed Bézier outlines in canvas coordinates. The far edge repeats at a place
// where the trench and both lagoons continue through the tile.
const SAND = [
  [[-.18,-.18], [.03,-.21,.16,-.33,.23,-.08], [.294,.074,.399,.056,.473,.111],
    [.591,.191,.501,.329,.580,.389], [.641,.437,.707,.393,.734,.445],
    [.78,.513,.649,.541,.612,.580], [.548,.654,.470,.684,.376,.705],
    [.296,.719,.249,.756,.201,.764], [.125,.777,.220,.677,.280,.634],
    [.342,.601,.389,.567,.422,.517], [.479,.455,.415,.397,.326,.374],
    [.238,.353,.181,.363,.133,.313], [.076,.271,.068,.215,-.005,.193],
    [-.105,.169,-.191,.184,-.25,.133], [-.321,.083,-.248,-.113,-.18,-.18]],
  [[.755,.855], [.695,.828,.721,.753,.752,.718], [.783,.681,.821,.678,.846,.637],
    [.887,.575,.931,.594,.928,.639], [.925,.695,.899,.708,.901,.742],
    [.906,.787,.869,.819,.849,.849], [.826,.882,.782,.878,.755,.855]],
  [[.083,.913], [.122,.880,.158,.895,.151,.925], [.140,.951,.098,.971,.071,.959],
    [.045,.946,.055,.930,.083,.913]],
  [[-.22,.99], [-.095,.972,-.026,.982,.019,1.024], [.096,1.092,.053,1.159,.116,1.204],
    [.169,1.242,.264,1.226,.317,1.288], [.395,1.379,.280,1.493,.168,1.469],
    [.099,1.456,.069,1.414,.002,1.438], [-.126,1.480,-.283,1.413,-.295,1.280],
    [-.302,1.178,-.291,1.036,-.22,.99]],
  [[.823,1.195], [.786,1.160,.812,1.095,.860,1.090], [.911,1.078,.938,1.144,.989,1.149],
    [1.063,1.151,1.114,1.098,1.154,1.145], [1.235,1.217,1.081,1.303,.985,1.298],
    [.921,1.296,.856,1.244,.823,1.195]],
  [[.445,1.792], [.355,1.753,.362,1.687,.403,1.622], [.436,1.567,.443,1.513,.479,1.504],
    [.543,1.497,.569,1.551,.556,1.599], [.547,1.637,.511,1.681,.559,1.733],
    [.598,1.777,.648,1.751,.651,1.770], [.658,1.803,.528,1.828,.445,1.792]],
  [[-.26,1.575],[-.11,1.485,.096,1.504,.196,1.557],[.288,1.613,.249,1.717,.284,1.763],
    [.305,1.803,.377,1.829,.350,1.887],[.326,1.958,.201,1.932,.150,1.986],
    [.105,2.030,.047,2.126,-.086,2.132],[-.264,2.135,-.318,2.064,-.319,1.887],
    [-.328,1.750,-.307,1.626,-.26,1.575]],
  [[.895,1.456],[.984,1.402,1.111,1.459,1.188,1.552],[1.259,1.655,1.166,1.814,1.067,1.824],
    [.959,1.831,.902,1.769,.923,1.713],[.950,1.636,.813,1.525,.895,1.456]],
  [[.749,2.043], [.774,1.975,.885,1.914,.959,1.981], [1.001,2.021,.975,2.073,.950,2.113],
    [.925,2.163,.881,2.215,.826,2.197], [.776,2.184,.724,2.107,.749,2.043]]
];

const GREEN = [
  [[-.233,-.132], [-.083,-.225,.076,-.216,.154,-.158], [.216,-.102,.164,-.022,.205,.052],
    [.231,.096,.303,.086,.304,.139], [.299,.175,.271,.180,.300,.194],
    [.337,.208,.367,.198,.384,.224], [.437,.306,.328,.328,.270,.306],
    [.205,.308,.159,.285,.150,.240], [.133,.190,.086,.192,.045,.158],
    [-.016,.122,-.129,.139,-.209,.105], [-.254,.072,-.301,-.067,-.233,-.132]],
  [[.773,.804],[.738,.769,.765,.730,.798,.710],[.838,.697,.847,.650,.880,.655],
    [.918,.664,.879,.710,.879,.749],[.880,.783,.820,.850,.773,.804]],
  [[-.233,1.058],[-.148,.986,-.021,1.035,-.013,1.128],[-.016,1.212,.031,1.250,.103,1.265],
    [.162,1.265,.248,1.272,.275,1.321],[.316,1.383,.228,1.438,.163,1.429],
    [.113,1.419,.076,1.361,-.008,1.389],[-.098,1.420,-.234,1.371,-.246,1.281],
    [-.273,1.206,-.267,1.112,-.233,1.058]],
  [[.862,1.175],[.820,1.111,.889,1.116,.925,1.159],[.971,1.209,1.025,1.182,1.077,1.166],
    [1.196,1.128,1.153,1.241,1.028,1.263],[.956,1.280,.893,1.222,.862,1.175]],
  [[.441,1.728],[.405,1.684,.441,1.642,.474,1.580],[.524,1.515,.552,1.561,.519,1.618],
    [.485,1.678,.497,1.704,.535,1.748],[.565,1.787,.468,1.758,.441,1.728]],
  [[-.217,1.581],[-.094,1.521,.060,1.542,.144,1.592],[.239,1.639,.178,1.735,.229,1.800],
    [.263,1.842,.309,1.839,.278,1.883],[.250,1.926,.164,1.906,.102,1.965],
    [.045,2.019,.018,2.053,-.081,2.057],[-.232,2.063,-.248,1.967,-.255,1.810],
    [-.260,1.724,-.254,1.629,-.217,1.581]],
  [[.933,1.489],[1.002,1.449,1.092,1.487,1.130,1.560],[1.192,1.674,1.111,1.766,1.049,1.776],
    [.984,1.790,.939,1.742,.962,1.692],[.988,1.625,.878,1.523,.933,1.489]],
  [[.810,2.059],[.818,2.009,.910,1.964,.945,2.025],[.964,2.086,.887,2.174,.845,2.147],
    [.809,2.119,.789,2.111,.810,2.059]]
];

const TRENCH = [
  .696,.754,.835,.895,.909,.869,.778,.702,.669,.689,.720,.747,
  .776,.809,.829,.786,.705,.635,.577,.543,.538,.578,.629,.664
];

function trenchCenter(y) {
  const phase = wrap(y, PERIOD) * TRENCH.length / PERIOD;
  const i = Math.floor(phase);
  const t = phase - i;
  const a = TRENCH[wrap(i - 1, TRENCH.length)];
  const b = TRENCH[i];
  const c = TRENCH[(i + 1) % TRENCH.length];
  const d = TRENCH[(i + 2) % TRENCH.length];
  return .5 * (2 * b + t * ((c - a) + t * ((2 * a - 5 * b + 4 * c - d) +
    t * (3 * (b - c) + d - a))));
}

function outlinePoints(outline, offset) {
  const points = [[outline[0][0], outline[0][1] + offset]];
  for (const [bx, by, cx, cy, dx, dy] of outline.slice(1)) {
    const [ax, ay] = points.at(-1);
    for (let j = 1; j <= 15; j++) {
      const t = j / 15, s = 1 - t;
      points.push([
        s ** 3 * ax + 3 * s ** 2 * t * bx + 3 * s * t ** 2 * cx + t ** 3 * dx,
        s ** 3 * ay + 3 * s ** 2 * t * (by + offset) + 3 * s * t ** 2 * (cy + offset) + t ** 3 * (dy + offset)
      ]);
    }
  }
  return points;
}

function shapeField(outlines, range) {
  const field = new Float32Array(WIDTH * HEIGHT).fill(range);
  const sx = X_SPAN / WIDTH, sy = PERIOD / HEIGHT;
  const crossed = Array.from({ length: HEIGHT }, () => []);
  for (const outline of outlines) {
    for (const offset of [-PERIOD, 0, PERIOD]) {
      const points = outlinePoints(outline, offset);
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1], [bx, by] = points[i];
        const vy = by - ay, vx = bx - ax;
        const lo = Math.min(ay, by), hi = Math.max(ay, by);
        if (hi + range < 0 || lo - range >= PERIOD) continue;

        if (vy) {
          const start = Math.max(0, Math.ceil(lo / sy - .5));
          const end = Math.min(HEIGHT, Math.ceil(hi / sy - .5));
          for (let y = start; y < end; y++) crossed[y].push(ax + ((y + .5) * sy - ay) * vx / vy);
        }
        const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - range - X_MIN) / sx));
        const x1 = Math.min(WIDTH, Math.ceil((Math.max(ax, bx) + range - X_MIN) / sx));
        const y0 = Math.max(0, Math.floor((lo - range) / sy));
        const y1 = Math.min(HEIGHT, Math.ceil((hi + range) / sy));
        const inv = 1 / (vx * vx + vy * vy);
        for (let y = y0; y < y1; y++) {
          const py = (y + .5) * sy - ay;
          for (let x = x0; x < x1; x++) {
            const px = X_MIN + (x + .5) * sx - ax;
            const t = Math.max(0, Math.min(1, (px * vx + py * vy) * inv));
            const dx = px - t * vx, dy = py - t * vy;
            const k = y * WIDTH + x;
            const squared = dx * dx + dy * dy;
            if (squared < field[k] * field[k]) field[k] = Math.sqrt(squared);
          }
        }
      }
    }
  }

  for (let y = 0; y < HEIGHT; y++) {
    const intersections = crossed[y].sort((a, b) => a - b);
    for (let i = 0; i < intersections.length; i += 2) {
      const lo = Math.max(0, Math.ceil((intersections[i] - X_MIN) / sx - .5));
      const hi = Math.min(WIDTH, Math.ceil((intersections[i + 1] - X_MIN) / sx - .5));
      for (let x = lo; x < hi; x++) field[y * WIDTH + x] *= -1;
    }
  }
  return field;
}

let cachedData;

export function oceanGeography() {
  if (!cachedData) {
    const coast = shapeField(SAND, COAST_RANGE);
    const green = shapeField(GREEN, GREEN_RANGE);
    cachedData = new Uint8Array(WIDTH * HEIGHT * 4);
    const byte = (distance, range) => Math.round(Math.min(1, Math.max(0, .5 + distance / (2 * range))) * 255);
    for (let j = 0; j < HEIGHT; j++) {
      const y = (j + .5) * PERIOD / HEIGHT;
      const channel = trenchCenter(y);
      for (let i = 0; i < WIDTH; i++) {
        const k = j * WIDTH + i;
        const x = X_MIN + (i + .5) * X_SPAN / WIDTH;
        const drift = (valueNoise2D(x * 13, y * 12.5, 91, 30) - .5);
        const fleck = (valueNoise2D(x * 46, y * 45, 33, 108) - .5);
        const beach = Math.min(.13, Math.max(0, green[k] - coast[k]));
        cachedData[k * 4] = byte(coast[k] + beach * .25 + drift * .010 + fleck * .002, COAST_RANGE);
        cachedData[k * 4 + 1] = byte(green[k] + drift * .014 + fleck * .004, GREEN_RANGE);
        const trough = (x - channel + drift * .018) / .187;
        cachedData[k * 4 + 2] = Math.round(255 * Math.exp(-trough * trough));
        cachedData[k * 4 + 3] = 255;
      }
    }
  }
  const texture = new DataTexture(cachedData, WIDTH, HEIGHT, RGBAFormat);
  texture.wrapT = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function sampleGeography(x, y, channel = 0) {
  const u = Math.min(WIDTH - 1.001, Math.max(0, (x - X_MIN) / X_SPAN * WIDTH - .5));
  const v = wrap(y / PERIOD * HEIGHT - .5, HEIGHT);
  const i = Math.floor(u), j = Math.floor(v), next = (j + 1) % HEIGHT;
  const first = (j * WIDTH + i) * 4 + channel, second = (next * WIDTH + i) * 4 + channel;
  const value = lerp(lerp(cachedData[first], cachedData[first + 4], u - i),
    lerp(cachedData[second], cachedData[second + 4], u - i), v - j) / 255;
  return channel === 2 ? value : (value - .5) * 2 * (channel === 0 ? COAST_RANGE : GREEN_RANGE);
}
