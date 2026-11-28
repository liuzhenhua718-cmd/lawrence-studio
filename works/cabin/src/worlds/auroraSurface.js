import { CURTAIN_PHASES, curtainGLSL } from '../systems/AuroraCurtains.js';
import { PaintedSurface } from '../systems/PaintedSurface.js';
import { winterGeographyGLSL } from './auroraGeography.js';

const fragment = /* glsl */`
  uniform float uScroll;
  ${winterGeographyGLSL}
  ${curtainGLSL}

  float snowWash(vec2 p,float scale) {
    float angle=p.y*TAU/PERIOD;
    float loopRadius=PERIOD/TAU;
    return fbm3(vec3(p.x,cos(angle)*loopRadius,sin(angle)*loopRadius)*scale+vec3(3.7,1.8,8.4),3);
  }

  // Crisp procedural 3D micro-relief snow heightfield for directional moonlight shading
  float snowHeight(vec2 p) {
    float w1=snowWash(p,6.8);
    float w2=snowWash(p,22.0);
    float ridge=sin(p.x*14.5+sin(p.y*TAU/PERIOD*3.0)*1.9+w1*2.8);
    return w1*.52 + w2*.20 + ridge*.28;
  }

  // Soft curved snow footpath connecting eastern road to the Christmas Plaza [.215, .205]
  float plazaPathDistance(vec2 p) {
    vec2 q=vec2(p.x-.215,mod(p.y-.205+PERIOD*.5,PERIOD)-PERIOD*.5);
    float t=clamp(-q.y/.105, 0.0, 1.0);
    float curveX=.018*sin(t*3.14159);
    return length(vec2(q.x-curveX, q.y+t*.105));
  }

  void main() {
    vec2 p=vec2(vGround.x,mod(vGround.y-uScroll+.73,PERIOD)-.73);
    float mineral=hash21(floor(p*1760.0))-.5;
    float sparkle=pow(max(0.0,hash21(floor(p*1180.0))-.93)/.07,2.0);
    float wash=snowWash(p,8.4);
    float fine=snowWash(p,44.0);

    // Finite-difference micro-normal for crisp 3D Nordic twilight snow relief (never flat watercolor)
    float eps=.0042;
    float hC=snowHeight(p);
    float hX=snowHeight(p+vec2(eps,0.0));
    float hY=snowHeight(p+vec2(0.0,eps));
    vec3 n=normalize(vec3((hC-hX)*1.65, 1.0, (hC-hY)*1.65));
    vec3 moonDir=normalize(vec3(-.56, .74, -.38));
    float ndl=clamp(dot(n,moonDir),0.0,1.0);

    // Deep Polar Night snow palette: rich nocturnal indigo shadows -> moonlit silver-blue crests
    // Makes high-altitude aurora curtains & warm amber Christmas lights truly glow!
    vec3 snowShadow=vec3(.135,.208,.335);
    vec3 snowMid   =vec3(.285,.392,.545);
    vec3 snowLit   =vec3(.495,.605,.745);
    vec3 snow=mix(snowShadow,snowMid,smoothstep(.16,.62,ndl+wash*.16));
    snow=mix(snow,snowLit,smoothstep(.56,.95,ndl+fine*.12));
    snow+=mineral*.022+vec3(.18,.24,.32)*sparkle*.42;

    // Gentle high-altitude aurora emerald & violet reflection tint across northern snowfields
    ${CURTAIN_PHASES.map((phase,i) => `
      vec3 sky${i}=curtainField(vGround+vec2(.02,.04),uTime,${phase});
      snow=mix(snow,snow+curtainInk(sky${i},${phase})*.34,sky${i}.x*.26);`).join('\n')}

    // Circular packed-snow Christmas Tree Plaza at [.215, .205] (well clear of riverbank)
    vec2 plazaD=vec2(p.x-.215,mod(p.y-.205+PERIOD*.5,PERIOD)-PERIOD*.5);
    float plazaDist=length(plazaD);
    float plazaMask=1.0-smoothstep(.056,.082,plazaDist+fine*.005);
    snow=mix(snow,vec3(.34,.45,.60)+fine*.04+mineral*.02,plazaMask*.52);
    snow=mix(snow,vec3(.56,.67,.80),gaussian((plazaDist-.068)/.006)*.42);

    // Main winding snow road + soft village footpath to plaza
    float mainRoad=abs(roadDistance(p));
    float footpath=plazaPathDistance(p);
    float road=min(mainRoad, footpath*1.35);
    float powder=smoothstep(.003,.020,road+wash*.003);
    vec3 packed=vec3(.215,.295,.415)+fine*.045+mineral*.022;
    float tread=gaussian((mainRoad-.0042)/.0012);
    packed-=tread*vec3(.085,.092,.105)*(.62+.38*valueNoise(p*210.0));
    snow=mix(snow,packed,(1.0-powder)*.84);
    // Crisp moonlit snow berm along main road edges
    snow=mix(snow,vec3(.55,.66,.79),gaussian((mainRoad-.0132)/.0026)*.54);

    // Glacial river & frozen ponds with sharp frosted ice shelves
    float center=riverCenter(p.y), width=riverWidth(p.y);
    float across=p.x-center;
    float ripBank=snowWash(p,29.0)*.014+snowWash(p,91.0)*.003;
    float shelfWidth=.016+fine*.005+snowWash(p,21.0)*.008;
    float river=abs(across)-width+ripBank;
    float pond=pondDistance(p,ripBank+fine*.003);
    float shoreline=min(river,pond);
    float bank=gaussian((shoreline-.005)/.018);
    // Steep shaded riverbank bevel
    snow=mix(snow,vec3(.225,.332,.468),bank*(.62+fine*.30));
    vec3 shelf=mix(vec3(.42,.62,.76),vec3(.76,.85,.93),
      smoothstep(-shelfWidth,.003,shoreline));
    snow=mix(snow,shelf,gaussian((shoreline+.0015)/.0072)*.82);

    if(shoreline<.0035) {
      float ice=smoothstep(-shelfWidth*1.32,-.001,shoreline+fine*.003);
      float pondMix=1.0-smoothstep(-.003,.003,pond-river);
      ice=mix(ice,.70+fine*.20,pondMix);
      vec2 streak=vec2(across*166.0,p.y*31.0-uTime*.42);
      float current=fbm2(streak,3);
      float join=1.0-smoothstep(-.73,-.63,p.y);
      if(join>0.0) current=mix(current,fbm2(streak+vec2(0.,PERIOD*31.0),3),join);
      // Deep jewel-toned Nordic glacial teal-turquoise water
      vec3 deep=mix(vec3(.042,.175,.285),vec3(.095,.345,.455),.48+wash*.52);
      vec3 glaze=mix(vec3(.245,.485,.625),vec3(.485,.685,.805),.52+fine);
      vec3 water=mix(deep,glaze,ice);
      water+=vec3(.095,.185,.225)*current*(.78-.30*ice)+mineral*.022;
      float fracture=1.0-smoothstep(.022,.10,abs(simplex2(p*95.0+vec2(10.,4.))+fine*.40));
      water=mix(water,vec3(.72,.86,.94),fracture*ice*(.18+.28*smoothstep(-.24,.34,wash)));
      water=mix(water,shelf,ice*.72);
      float ripple=.0050*sin(p.y*146.0-uTime*.96+current*4.2);
      vec2 reflection=vGround+vec2(.008+current*.016,.058+ripple+current*.018);
      float reflectionWeight=(.85+.15*cos(p.y*118.0+current*7.))*mix(1.,.55,ice);
      ${CURTAIN_PHASES.map((phase,i) => `
        vec3 silk${i}=curtainField(reflection,uTime,${phase});
        water=mix(water,curtainInk(silk${i},${phase}),min(.58,silk${i}.x*.60)*reflectionWeight);`).join('\n')}
      water+=rippleHeight(p,PERIOD)*vec3(.20,.32,.36);
      snow=mix(snow,water,1.0-smoothstep(-.0015,.002,shoreline));
    }
    gl_FragColor=vec4(pigmentToLinear(snow),1.0);
  }
`;

export class AuroraSurface extends PaintedSurface {
  constructor() { super(fragment,{ uScroll: { value: 0 } }); }

  update(time, scroll) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = scroll;
  }
}
