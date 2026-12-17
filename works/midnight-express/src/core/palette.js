export const PALETTE = Object.freeze({
  ink: '#070B12',
  midnight: '#10223D',
  steelBlue: '#34485C',
  walnut: '#342824',
  brass: '#C09B60',
  oxblood: '#62272E',
  ivory: '#D9D2BF',
});

export const MATERIALS = Object.freeze(Object.fromEntries(Object.entries({
  wood:   { baseColor: PALETTE.walnut,    tint: '#FFFFFF', specStrength: 0.28, shininess: 30,  diffuseStrength: 0.78, ink: 0.24, pattern: 1 },
  brass:  { baseColor: PALETTE.brass,     tint: '#FFF0D2', specStrength: 0.94, shininess: 82,  diffuseStrength: 0.48, ink: 0.08, pattern: 2 },
  carpet: { baseColor: PALETTE.oxblood,   tint: '#FFFFFF', specStrength: 0.05, shininess: 10,  diffuseStrength: 0.92, ink: 0.04, pattern: 3 },
  steel:  { baseColor: PALETTE.steelBlue, tint: '#EDF6FF', specStrength: 0.61, shininess: 58,  diffuseStrength: 0.62, ink: 0.25, pattern: 4 },
  velvet: { baseColor: PALETTE.oxblood,   tint: '#FFECEC', specStrength: 0.07, shininess: 13,  diffuseStrength: 0.76, ink: 0.10, pattern: 0 },
  coat:   { baseColor: '#394552',         tint: '#F1F5FF', specStrength: 0.32, shininess: 24,  diffuseStrength: 1.00, ink: 0.00, pattern: 0 },
}).map(([name, tuning]) => [name, Object.freeze(tuning)])));
