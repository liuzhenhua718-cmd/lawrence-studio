import { wrap } from '../utils/random.js';

export const AUTUMN_PERIOD = 2.4;
export const ROAD_INTERVAL = .8;
const ROAD_START = .267;
export const FARMS = [
  [.206,.409,.20,1.04], [.249,.432,-.12,.72], [.843,.336,-.39,.87], [.893,.354,-.39,.62],
  [.768,1.383,.16,1.04], [.801,1.351,-.34,.71], [.213,1.982,.24,.91], [.257,2.018,.24,.63]
];
const TAU = Math.PI * 2;

export function riverCenter(y) {
  return .52 - .345 * Math.sin(TAU * (y - .492) / AUTUMN_PERIOD)
    + .037 * Math.sin(2 * TAU * (y - .05) / AUTUMN_PERIOD);
}

export function riverWidth(y) {
  return .053 + .012 * Math.sin(TAU * y / ROAD_INTERVAL + .87)
    + .009 * Math.cos(TAU * y / AUTUMN_PERIOD - .91);
}

export function roadHeight(x, row = 0) {
  const t = Math.min(1, Math.max(0, (x - .02) / .76));
  return ROAD_START + ROAD_INTERVAL * row + .32 * (1 - t*t*(3-2*t))
    + .041 * Math.sin(TAU * (x - .115)) + .018 * Math.sin(2 * TAU * (x - .005));
}

export function riverDistance(x, y) {
  return Math.abs(x - riverCenter(y)) - riverWidth(y);
}

export function roadDistance(x, y) {
  return wrap(y - roadHeight(x) + ROAD_INTERVAL / 2, ROAD_INTERVAL) - ROAD_INTERVAL / 2;
}

export function groundZ(y, scroll) {
  return wrap(y + scroll + .27, AUTUMN_PERIOD) - .77;
}

export function bridgeSpan(row) {
  let start = null, end = null;
  for (let x = .04; x <= .96; x += .001) {
    if (riverDistance(x, roadHeight(x, row)) < .016) {
      start ??= x;
      end = x;
    }
  }
  return [start, end];
}

// The roads, riverbanks, and all ground objects share these cartographic curves.
export const autumnGeographyGLSL = /* glsl */`
  const float A_PERIOD=${AUTUMN_PERIOD};
  const float A_ROAD=${ROAD_INTERVAL};
  const float A_TAU=6.283185307;
  float riverCenter(float y) {
    return .52-.345*sin(A_TAU*(y-.492)/A_PERIOD)+.037*sin(2.0*A_TAU*(y-.05)/A_PERIOD);
  }
  float riverWidth(float y) {
    return .053+.012*sin(A_TAU*y/A_ROAD+.87)+.009*cos(A_TAU*y/A_PERIOD-.91);
  }
  float roadHeight(float x) {
    return ${ROAD_START}+.32*(1.0-smoothstep(.02,.78,x))+.041*sin(A_TAU*(x-.115))+.018*sin(2.0*A_TAU*(x-.005));
  }
  float roadDistance(vec2 p) {
    return mod(p.y-roadHeight(p.x)+A_ROAD*.5,A_ROAD)-A_ROAD*.5;
  }
`;
