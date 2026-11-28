export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (value, period) => ((value % period) + period) % period;

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x, y, seed) {
  let h = Math.imul(x, 0x1B873593) ^ Math.imul(y, 0x85EBCA6B) ^ seed;
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D);
  h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise2D(x, y, seed = 0, periodY = 0) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = x - i;
  const b = y - j;
  const u = a * a * (3 - 2 * a);
  const v = b * b * (3 - 2 * b);
  const low = periodY ? wrap(j, periodY) : j;
  const high = periodY ? wrap(j + 1, periodY) : j + 1;
  return lerp(
    lerp(lattice(i, low, seed), lattice(i + 1, low, seed), u),
    lerp(lattice(i, high, seed), lattice(i + 1, high, seed), u),
    v
  );
}

const F2 = (Math.sqrt(3) - 1) / 2;
const G2 = (3 - Math.sqrt(3)) / 6;

function gradientDot(i, j, x, y, seed) {
  const falloff = 0.5 - x * x - y * y;
  if (falloff <= 0) return 0;
  const angle = lattice(i, j, seed) * Math.PI * 2;
  return falloff ** 4 * (Math.cos(angle) * x + Math.sin(angle) * y);
}

export function simplex2D(x, y, seed = 0) {
  const skew = (x + y) * F2;
  const i = Math.floor(x + skew);
  const j = Math.floor(y + skew);
  const unskew = (i + j) * G2;
  const a = x - i + unskew;
  const b = y - j + unskew;
  const stepX = Number(a > b);
  const stepY = 1 - stepX;
  return 70 * (
    gradientDot(i, j, a, b, seed) +
    gradientDot(i + stepX, j + stepY, a - stepX + G2, b - stepY + G2, seed) +
    gradientDot(i + 1, j + 1, a - 1 + 2 * G2, b - 1 + 2 * G2, seed)
  );
}

export function fbm2D(x, y, { octaves = 4, seed = 0, periodY = 0 } = {}) {
  let amplitude = 0.5;
  let total = 0;
  let weight = 0;
  for (let i = 0; i < octaves; i++) {
    total += amplitude * valueNoise2D(x, y, seed + 17 * i, periodY);
    weight += amplitude;
    x *= 2;
    y *= 2;
    periodY *= 2;
    amplitude *= 0.5;
  }
  return total / weight;
}
