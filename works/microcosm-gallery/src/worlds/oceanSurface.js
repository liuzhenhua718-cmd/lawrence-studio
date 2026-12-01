import { Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from 'three';
import { glslNoise } from '../utils/glslNoise.js';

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
  uniform sampler2D uGeography;
  uniform float uTime, uScroll;
  uniform int uOctaves;
  uniform vec4 uRipples[6];
  ${glslNoise}

  vec3 sandPigment(vec2 p, float coast, float mottle, float grain) {
    float dry=smoothstep(.001,.038,-coast+(mottle*.0015));
    vec3 wet=vec3(.992,.968,.952);
    vec3 drySand=mix(vec3(.976,.938,.902),vec3(.996,.968,.936),.45+mottle*.55);
    float wash=fbm2(p*35.0+vec2(22.1,2),3);
    float berm=gaussian((coast+.018+wash*.011)/.013);
    float deposit=gaussian((coast+.004+wash*.003)/.0043);
    return mix(wet,drySand,dry)+berm*vec3(.018,.014,.010)-deposit*vec3(.012,.016,.016)
      +vec3(.022,.020,.016)*wash+grain*.020;
  }

  vec3 gardens(vec2 p, float green, float mottle, float grain) {
    float daub=fbm2(p*95.0+vec2(5.4,71),3);
    float canopy=valueNoise(p*149.0+vec2(1.3,4.0))-.5;
    float edgeShade=gaussian((green+.002)/.009);
    float verdure=clamp(.66+mottle*.90+daub*.54+canopy*.14-edgeShade*.30,0.0,1.0);
    // Fresh sunlit mint-tropical island foliage (breezy & luminous against crystal rose water)
    vec3 base=mix(vec3(.265,.545,.405),vec3(.445,.755,.515),verdure);
    base=mix(base,vec3(.635,.865,.545),smoothstep(.42,.90,verdure)*(.74+.28*daub));
    return base+grain*.024+canopy*.034;
  }

  vec3 waterPigment(vec2 p, float coast, float depthCoast, float trench, float mottle, float grain) {
    vec2 washP=domainWarp(p*14.0+vec2(7.6,1.3),.62,uOctaves);
    float mineral=fbm2(washP,3);
    float stipple=fbm2(p*132.0+vec2(7.3,8.3),2);
    float floorSand=smoothstep(.001,.086,coast+mineral*.005);
    float undertow=smoothstep(.04,.98,trench+mineral*.12);
    float depth=smoothstep(.014,.172,depthCoast)*(.36+.64*undertow);
    // Broad, silky macro-scale color flow (eliminates confetti/speckling, preserves pure translucent jelly depth)
    float softFlow=smoothstep(.15,.85,.52+mottle*.82+mineral*.24);
    float bars=simplex2(vec2(p.x*12.0,p.y*7.2)+vec2(.35,9.2));
    float barShade=smoothstep(.16,.76,bars+mineral*.35)*(1.0-smoothstep(.06,.38,trench));

    // Luscious Rose-Sakura Crystal Jelly Sea (梦幻粉色果冻海):
    // Shallow & mid lagoon = glowing translucent sakura-rose jelly pink, transitioning gracefully into crystal sky-periwinkle deep sea!
    vec3 shoal=vec3(.998,.948,.946);
    vec3 glassShallow=mix(vec3(.998,.858,.906),vec3(.996,.782,.856),softFlow);
    vec3 jellyLagoon=mix(vec3(.992,.735,.838),vec3(.972,.648,.788),softFlow);
    jellyLagoon=mix(jellyLagoon,vec3(.998,.878,.918),barShade*.36);
    vec3 crystalMid=mix(vec3(.945,.665,.815),vec3(.785,.745,.905),smoothstep(.24,.88,depth)*(.65+.35*(1.0-softFlow)));
    vec3 deepJelly=mix(vec3(.725,.705,.895),vec3(.565,.695,.890),smoothstep(.42,1.0,depth));

    vec3 base=mix(shoal,glassShallow,floorSand);
    base=mix(base,jellyLagoon,smoothstep(.04,.44,depth));
    base=mix(base,crystalMid,smoothstep(.30,.78,depth));
    base=mix(base,deepJelly,smoothstep(.58,1.0,depth));
    base=mix(shoal,base,smoothstep(-.002,.018,coast+mineral*.0015));

    // Subtle sunlit seabed sand ripples refracted gently under shallow glass water
    float period=dot(p,vec2(178.,-138.))+mineral*5.6;
    float sandRipple=sin(period)*.55+sin(period*1.78+1.1)*.22;
    float ripplePatch=smoothstep(-.18,.36,mineral);
    base+=sandRipple*ripplePatch*.022*(1.0-depth*.85)*smoothstep(.010,.056,coast)*vec3(.98,.99,1.0);

    // Smooth, continuous silky pearl-white caustic light webs (纯净连贯水下折射光网)
    vec2 flowA=washP*3.6+vec2(uTime*.18,-uTime*.22);
    vec2 flowB=washP*5.4+vec2(-uTime*.14,uTime*.19);
    float rA=sin(flowA.x+sin(flowA.y*1.08)*1.16)+sin(dot(flowA,vec2(.80,-1.02))+sin(flowA.x*.88+uTime*.26));
    float rB=sin(flowB.y+sin(flowB.x*1.05)*1.10)+sin(dot(flowB,vec2(-.76,1.04))+sin(flowB.y*.90-uTime*.22));
    float webA=pow(clamp(1.0-abs(rA)*.64,0.0,1.0),5.2);
    float webB=pow(clamp(1.0-abs(rB)*.70,0.0,1.0),6.4);
    float caustic=(webA*.72+webB*.36)*(.68+.32*smoothstep(-.25,.35,mineral));
    float jellyClarity=smoothstep(.006,.032,coast)*(1.0-smoothstep(.38,.92,depth));
    base=mix(base,vec3(1.0,.992,.976),clamp(caustic*jellyClarity*.28,0.0,.30));

    // Soft translucent rose-pearl jelly rim glow along shallow sandbars
    float subGlow=gaussian((coast-.024)/.024)*(1.0-depth);
    base+=subGlow*vec3(.048,.024,.038);

    // Dual rhythmic lacy white surf foam ribbons
    float wavePhase=uTime*1.50+mineral*4.2;
    float crest1=.0052+sin(wavePhase)*.0022;
    float crest2=.0152+sin(wavePhase-1.35)*.0025;
    float foam1=gaussian((coast-crest1-stipple*.0010)/.0018);
    float foam2=gaussian((coast-crest2-stipple*.0018)/.0026);
    float lacy=smoothstep(-.22,.34,stipple+mineral*.75);
    base=mix(base,vec3(1.0,.996,.992),foam1*(.32+.48*lacy));
    base=mix(base,vec3(.99,.995,1.0),foam2*.30*lacy);

    // Delicate diamond sunlight specular glints on glossy jelly waves
    vec2 glitterP=vec2(p.x*306.0+p.y*62.0,p.y*374.0-p.x*74.0);
    float filament=smoothstep(.18,.60,simplex2(glitterP*vec2(.32,1.45)));
    float flash=smoothstep(.18,.36,valueNoise(glitterP*.46+vec2(0,uTime*.82))-.5);
    base+=filament*flash*smoothstep(.010,.046,coast)*(.075+.038*depth)*vec3(1.0,.988,.990);
    base+=grain*.008*smoothstep(.005,.060,coast);
    return base;
  }

  void main() {
    vec2 location=vec2(vGround.x,vGround.y-uScroll);
    vec2 tex=vec2((location.x+.18)/1.36,location.y/2.4);
    vec3 profile=texture2D(uGeography,tex).rgb;
    float coast=(profile.r-.5)*.316;
    // Filter the bathymetry independently so neighboring shores do not stamp a crease into open water.
    vec2 brush=vec2(.026/1.36,.031/2.4);
    float wash=(texture2D(uGeography,tex+brush).r+texture2D(uGeography,tex-brush).r
      +texture2D(uGeography,tex+vec2(-brush.x,brush.y)).r
      +texture2D(uGeography,tex+vec2(brush.x,-brush.y)).r)*.25;
    float depthCoast=(mix(profile.r,wash,.78)-.5)*.316;
    float green=(profile.g-.5)*.162;
    float mottle=fbm2(location*9.0+vec2(5.8,9.5),uOctaves);
    float grain=(hash21(floor(location*1900.0))-.5)*.71+
      (valueNoise(location*680.0)-.5)*.46;
    float edgeAA=max(fwidth(coast)*.82,.0008);
    vec3 pigment;

    if (coast>.002) {
      pigment=waterPigment(location,coast,depthCoast,profile.b,mottle,grain);
    } else {
      pigment=sandPigment(location,coast,mottle,grain);
      if (green<.016) {
        float berm=gaussian((green-.006)/.0079)*.27;
        pigment=mix(pigment,vec3(.5647,.6059,.4706),berm);
        pigment=mix(pigment,gardens(location,green,mottle,grain),
          1.0-smoothstep(-.004,.0028,green+grain*.0006));
      }
      if (coast>=-.004) {
        vec3 water=waterPigment(location,coast,depthCoast,profile.b,mottle,grain);
        pigment=mix(pigment,water,smoothstep(-edgeAA,.002,coast));
      }
    }

    if(coast>.001) {
      for(int i=0;i<6;i++) {
        float age=uTime-uRipples[i].z;
        if(age<0.0 || age>2.4) continue;
        float dist=length(location-uRipples[i].xy);
        float radius=.061*age;
        if(dist>radius+.024) continue;
        float ring=sin((dist-radius)*685.0)*gaussian((dist-radius)/.011);
        float a=smoothstep(0.0,.13,age)*(1.0-smoothstep(.22,2.4,age));
        pigment+=ring*a*.105*vec3(.98,.78,.72)*smoothstep(.001,.017,coast);
      }
    }
    gl_FragColor=vec4(pigmentToLinear(pigment),1.0);
  }
`;

export class OceanSurface extends Mesh {
  constructor(texture, quality) {
    const ripples = Array.from({ length: 6 }, () => new Vector4(-5, -5, -10, 0));
    super(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({
      vertexShader, fragmentShader,
      uniforms: {
        uGeography: { value: texture }, uTime: { value: 0 }, uScroll: { value: 0 },
        uOctaves: { value: quality.tier === 'high' ? 4 : 3 },
        uRipples: { value: ripples }
      }
    }));
    this.rotation.x = -Math.PI / 2;
    this.ripples = ripples;
    this.rippleWrite = 0;
  }

  update(time, scroll) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = scroll;
  }

  ripple(x, y, time) {
    this.ripples[this.rippleWrite].set(x, y, time, 1);
    this.rippleWrite = (this.rippleWrite + 1) % this.ripples.length;
  }
}
