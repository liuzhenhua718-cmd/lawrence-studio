import { Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { autumnGeographyGLSL } from './autumnGeography.js';

const vertexShader = /* glsl */`
  varying vec2 vGround;
  void main() {
    vec4 world=modelMatrix*vec4(position,1.0);
    vGround=world.xz+.5;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`;

const fragmentShader = /* glsl */`
  varying vec2 vGround;
  uniform float uTime, uScroll;
  uniform vec3 uRipples[6];
  ${glslNoise}
  ${autumnGeographyGLSL}

  vec3 meadow(vec2 p,float mottle,float dither) {
    float bands=p.y/.20+.19*sin(p.x*12.0)+.08*sin(p.x*30.0+p.y*A_TAU/A_PERIOD);
    float row=floor(bands);
    float column=p.x*(4.60+.35*sin(row*1.7))+.43*hash21(vec2(row,19.))
      +.11*sin(p.y*A_TAU/A_PERIOD*5.0+p.x*4.0);
    float parcel=hash21(vec2(floor(column),row)+vec2(9.0,18.0));
    vec3 amber=vec3(.816,.541,.251);
    vec3 harvest=vec3(.839,.706,.357);
    vec3 olive=vec3(.482,.514,.314);
    vec3 red=vec3(.694,.369,.241);
    vec3 soil=mix(amber,harvest,smoothstep(.15,.46,parcel));
    soil=mix(soil,olive,smoothstep(.52,.74,parcel));
    soil=mix(soil,red,smoothstep(.82,.96,parcel)*.72);
    float tractorField=1.0-smoothstep(.80,1.03,length((p-vec2(.766,.650))/vec2(.132,.076)));
    soil=mix(soil,harvest,tractorField*.92);

    float horizon=p.x*(.35+hash21(vec2(floor(column),row))*.84)+p.y
      +.019*sin(p.x*19.0+p.y*5.0)+mottle*.002;
    float furrow=sin(horizon*740.0);
    float ridges=mix(furrow,sin(p.y*665.0+p.x*37.0+mottle*.9),tractorField);
    float detail=1.0-smoothstep(.7,2.1,fwidth(horizon)*123.0);
    float stripe=(pow(.5+.5*ridges,5.0)*.078-.035)*detail;
    stripe*=.64+.36*valueNoise(p*132.0);
    soil+=vec3(1.0,.80,.47)*stripe;

    vec2 edges=.5-abs(fract(vec2(column,bands))-.5);
    float edge=min(edges.x,edges.y)+mottle*.035;
    float hedge=1.0-smoothstep(.0046,.0312,edge);
    float shade=1.0-smoothstep(.023,.051,edge);
    float broken=valueNoise(p*222.0);
    vec3 hedgeColor=vec3(.4196,.3529,.2431)+vec3(.035,.034,.017)*(broken-.5);
    soil=mix(soil,soil*vec3(.88,.84,.77),shade*.38*(1.0-tractorField));
    soil=mix(soil,hedgeColor,hedge*(.29+.16*broken)*(1.0-tractorField));
    float wash=fbm2(p*28.0+vec2(6.1,19.3),3);
    float leaves=smoothstep(.47,.75,valueNoise(p*376.0)+wash*.41);
    soil=mix(soil,vec3(.731,.399,.201),leaves*.18*(1.0-tractorField));
    return soil+vec3(.12,.09,.046)*(mottle+wash*.55)+dither*.026;
  }

  vec3 river(vec2 p,float center,float width,float d,float mottle,float grain) {
    float across=p.x-center;
    float edge=smoothstep(.23,1.01,abs(across)/width);
    vec3 ink=mix(vec3(.380,.534,.575),vec3(.4392,.60,.6392),.61+mottle*.67);
    ink=mix(ink,vec3(.643,.695,.637),edge*.75);
    vec2 stream=vec2(across*258.0, (p.y-uTime*.020)*46.0);
    float wash=fbm2(stream*.33,3);
    float light=smoothstep(.19,.58,simplex2(stream+vec2(wash*1.9,0.0)));
    float broken=smoothstep(.23,.72,valueNoise(vec2(across*480.0,p.y*50.0-uTime*1.1)));
    ink+=light*broken*vec3(.165,.158,.131)*(.50+edge*.28);
    float reflections=smoothstep(.20,.63,simplex2(vec2(across*272.0,p.y*72.0+uTime*.18)));
    ink=mix(ink,vec3(.7882,.6039,.3569),edge*(.15+.16*reflections));
    float lining=gaussian((d+.0015)/.0020)*(.18+.46*valueNoise(p*182.0));
    ink=mix(ink,vec3(.863,.798,.618),lining);
    for(int i=0;i<6;i++){
      float age=uTime-uRipples[i].z;
      if(age<0.0||age>2.4)continue;
      float dy=mod(p.y-uRipples[i].y+A_PERIOD*.5,A_PERIOD)-A_PERIOD*.5;
      float r=length(vec2(p.x-uRipples[i].x,dy))-.054*age;
      float ring=cos(r*990.0)*gaussian(r/.008);
      ink+=ring*vec3(.23,.25,.21)*smoothstep(0.0,.16,age)*(1.0-smoothstep(.18,2.4,age))*.61;
    }
    return ink+grain*.019+wash*.036;
  }

  void main() {
    vec2 p=vec2(vGround.x,mod(vGround.y-uScroll+ .20,A_PERIOD)-.20);
    // Crossfade the organic pigment at the tile join, outside the geometry equations.
    vec2 q=p;
    q.y+=A_PERIOD;
    float join=1.0-smoothstep(-.20,-.12,p.y);
    float grain=hash21(floor(p*1610.0))-.5;
    float mottle=fbm2(p*10.0+vec2(14.2,7.1),3);
    vec3 earth=meadow(p,mottle,grain);
    if(join>0.0) {
      float g2=hash21(floor(q*1610.0))-.5;
      float m2=fbm2(q*10.0+vec2(14.2,7.1),3);
      earth=mix(earth,meadow(q,m2,g2),join);
      grain=mix(grain,g2,join);
      mottle=mix(mottle,m2,join);
    }

    float center=riverCenter(p.y);
    float width=riverWidth(p.y);
    float rag=sin(p.y*A_TAU/A_PERIOD*48.0)*.00065+sin(p.y*A_TAU/A_PERIOD*71.0)*.00042;
    float d=abs(p.x-center)-width+rag;
    float bank=1.0-smoothstep(.001,.019,d+mottle*.010);
    vec3 sand=mix(vec3(.677,.544,.368),vec3(.868,.759,.558),.69+mottle*.69);
    earth=mix(earth,sand+grain*.053,bank);
    earth=mix(earth,vec3(.412,.396,.265),gaussian((d-.019)/.006)*smoothstep(-.08,.19,mottle)*.47);

    float road=roadDistance(p);
    float verge=abs(road)+mottle*.0030;
    vec3 cream=mix(vec3(.761,.633,.442),vec3(.914,.875,.773),.67+mottle*.83);
    float tracks=gaussian((abs(road)-.0036)/.0011)*(.55+.45*valueNoise(p*130.));
    cream-=tracks*vec3(.094,.096,.087);
    earth=mix(earth,earth*vec3(.88,.82,.67),(1.0-smoothstep(.009,.019,verge))*.71);
    earth=mix(earth,cream+grain*.051,1.0-smoothstep(.0073,.0117,verge));

    if(d<.003) {
      vec3 pigment=river(p,center,width,d,mottle,grain);
      if (join>0.0) pigment=mix(pigment,river(q,center,width,d,mottle,grain),join);
      earth=mix(earth,pigment,1.0-smoothstep(-.0012,.0015,d));
    }
    gl_FragColor=vec4(pigmentToLinear(earth),1.0);
  }
`;

export class AutumnSurface extends Mesh {
  constructor() {
    const ripples = Array.from({ length: 6 }, () => new Vector3(-5, -5, -10));
    super(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: { uTime: { value: 0 }, uScroll: { value: 0 }, uRipples: { value: ripples } }
    }));
    this.rotation.x = -Math.PI / 2;
    this.ripples = ripples;
    this.nextRipple = 0;
  }

  update(time, scroll) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = scroll;
  }

  ripple(x, y, time) {
    this.ripples[this.nextRipple].set(x, y, time);
    this.nextRipple = (this.nextRipple + 1) % this.ripples.length;
  }
}
