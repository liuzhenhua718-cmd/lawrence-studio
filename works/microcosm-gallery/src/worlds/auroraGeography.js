import { wrap } from '../utils/random.js';

export const WINTER_PERIOD = 2.7;
export const WINTER_ROAD_INTERVAL = .9;
const TAU = 2*Math.PI;
const PONDS = [
  [-.387,-.229,.058,.034], [.338,.280,.059,.087],
  [.290,.765,.067,.044], [-.355,1.440,.081,.047], [.340,1.801,.065,.094]
];

export function riverCenter(z) {
  return -.043 + .158*Math.sin(TAU*(z+.024)/1.35) + .043*Math.sin(TAU*(z-.16)/WINTER_PERIOD);
}

export function riverWidth(z) {
  return .056 + .009*Math.sin(TAU*(z+.09)/.9) + .011*Math.cos(TAU*z/WINTER_PERIOD)
    + .004*Math.sin(TAU*z/WINTER_PERIOD*7+.8);
}

export function roadZ(x, row) {
  return .079 + WINTER_ROAD_INTERVAL*row + .070*Math.sin(TAU*(x+.15)) - .020*Math.cos(2*TAU*x);
}

export function roadDistance(x, z) {
  return wrap(z-roadZ(x,0)+.45,.9)-.45;
}

export function winterZ(z, scroll) {
  return wrap(z+scroll+.73,WINTER_PERIOD)-.73;
}

export function waterAt(x, z) {
  return Math.abs(x-riverCenter(z)) < riverWidth(z) || PONDS.some(([px,pz,w,d]) => {
    const dz=wrap(z-pz+WINTER_PERIOD*.5,WINTER_PERIOD)-WINTER_PERIOD*.5;
    return ((x-px)/w)**2 + (dz/d)**2 < 1;
  });
}

export const winterGeographyGLSL = /* glsl */`
  const float PERIOD=2.7;
  const float TAU=6.283185307;
  float riverCenter(float z) {
    return -.043+.158*sin(TAU*(z+.024)/1.35)+.043*sin(TAU*(z-.16)/PERIOD);
  }
  float riverWidth(float z) {
    return .056+.009*sin(TAU*(z+.09)/.9)+.011*cos(TAU*z/PERIOD)+.004*sin(TAU*z/PERIOD*7.0+.8);
  }
  float roadDistance(vec2 p) {
    float z=.079+.070*sin(TAU*(p.x+.15))-.020*cos(2.0*TAU*p.x);
    return mod(p.y-z+.45,.9)-.45;
  }
  float pond(vec2 p,vec4 basin,float tooth) {
    p-=basin.xy;
    p.y=mod(p.y+PERIOD*.5,PERIOD)-PERIOD*.5;
    return (length(p/basin.zw)-1.0)*min(basin.z,basin.w)+tooth;
  }
  float pondDistance(vec2 p,float tooth) {
    float d=1.0;
    ${PONDS.map((args) => `d=min(d,pond(p,vec4(${args.join(',')}),tooth));`).join('\n')}
    return d;
  }
`;
