export const AVENUE_START = -.54;
export const AVENUE_STEP = .142;
export const STREET_START = -.52;
export const STREET_STEP = .148;
export const CITY_PERIOD = STREET_STEP * 10;
export const RAIL_Z = street(4);
export const BRIDGE_Z = street(2);
export const PARK = [3, 3];
export const CLOCK = [4, 3];
export const STATION = [2, 2];

export function avenue(index) { return AVENUE_START + AVENUE_STEP * index; }
export function street(index) { return STREET_START + STREET_STEP * index; }
export function block(col, row) { return [avenue(col + .5), street(row + .5)]; }

// Push river west of frame so Midnight Manhattan fills the canvas with dense 1930s Art Deco skyscrapers!
export function shore() { return -1.35; }

export const manhattanGeographyGLSL = /* glsl */`
  float shore(float z) { return -1.35; }
  vec2 roadAxes(vec2 p) {
    return mod(p - vec2(${AVENUE_START}, ${STREET_START}) + vec2(.5 * ${AVENUE_STEP}, .5 * ${STREET_STEP}),
      vec2(${AVENUE_STEP}, ${STREET_STEP})) - vec2(.5 * ${AVENUE_STEP}, .5 * ${STREET_STEP});
  }
`;
