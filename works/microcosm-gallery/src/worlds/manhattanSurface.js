import { PaintedSurface } from '../systems/PaintedSurface.js';
import { CITY_PERIOD, manhattanGeographyGLSL, RAIL_Z } from './manhattanGeography.js';

const fragment = /* glsl */`
  uniform float uScroll;
  ${manhattanGeographyGLSL}
  void main() {
    vec2 p=vec2(vGround.x, vGround.y - uScroll);
    vec2 axes=roadAxes(p);
    vec2 side=abs(axes);
    float rough=fbm2(p*34.0+1.9,3);
    float wash=fbm2(p*7.5+vec2(3.2,19.7),3);
    float grain=hash21(floor(p*1740.0))-.5;

    // Deep atmospheric winter snow-dusted slate sidewalks & obsidian midnight asphalt canyons
    vec3 sidewalk=mix(vec3(.185,.235,.310),vec3(.305,.365,.455),.38+wash*.54);
    vec3 street=mix(vec3(.036,.050,.078),vec3(.064,.084,.120),.42+rough*.48);
    float roadX=1.0-smoothstep(.012,.018,side.x);
    float roadY=1.0-smoothstep(.010,.015,side.y);
    float road=max(roadX, roadY);
    vec3 cityInk=mix(sidewalk,street,road);
    cityInk+=vec3(.024,.026,.032)*rough+.016*grain;

    // Subtle center lane dashes
    float avDash=gaussian(axes.x/.00075)*smoothstep(.10,.44,abs(fract(p.y*82.0)-.5))*smoothstep(.016,.024,side.y);
    float stDash=gaussian(axes.y/.00075)*smoothstep(.10,.44,abs(fract(p.x*82.0)-.5))*smoothstep(.018,.026,side.x);
    cityInk=mix(cityInk,vec3(.42,.36,.26),.22*max(avDash,stDash));

    // Warm golden Dark Deco streetlamp ribbons & wet-asphalt amber reflections flowing down the avenues
    float lampA=abs(fract((p.y+.014)/.042)-.5)*.042;
    float lampB=abs(fract((p.x+.022)/.044)-.5)*.044;
    float glowA=gaussian(axes.x/.0125)*(.58+.42*gaussian(lampA/.016));
    float glowB=gaussian(axes.y/.0110)*(.58+.42*gaussian(lampB/.017));
    float broken=.60+.40*valueNoise(p*185.0);
    vec3 amber=vec3(1.0,.68,.26);
    cityInk=mix(cityInk,amber,clamp((glowA*.64+glowB*.56)*broken*.62,0.0,.72));
    // Radiant warm crossing pools at intersections
    float crossGlow=gaussian(axes.x/.016)*gaussian(axes.y/.016);
    cityInk+=vec3(.52,.32,.11)*crossGlow*.50;

    // Deep canyon shadow beneath periodic elevated train viaduct
    float railDelta=mod(p.y-(${RAIL_Z.toFixed(4)})+.5*${CITY_PERIOD.toFixed(4)}, ${CITY_PERIOD.toFixed(4)})-.5*${CITY_PERIOD.toFixed(4)};
    float railShadow=gaussian((railDelta-.016)/.011);
    cityInk=mix(cityInk,vec3(.028,.040,.068),railShadow*.60);

    gl_FragColor=vec4(pigmentToLinear(cityInk),1.0);
  }
`;

export class ManhattanSurface extends PaintedSurface {
  constructor() { super(fragment, { uScroll: { value: 0 } }); }

  update(time, scroll = 0) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = scroll;
  }
}
