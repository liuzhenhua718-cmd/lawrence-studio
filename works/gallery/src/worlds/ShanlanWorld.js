import {
  BoxGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4
} from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { inkWashGLSL } from '../systems/InkWashMaterial.js';
import {
  buildCliffWalkway, buildMountainPavilion, buildRidgePeakModule, buildRiverArchBridge,
  buildSlopeWaterfall, createQinglvMountainTexture, shanlanArchitectureMaterials,
  ShanlanPineSystem, shanlanTexture
} from '../systems/ShanlanLandscape.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, PERIOD, SCROLL_SPEED, SUN } from './BaseWorld.js';
import { paperPlane, skiff, spots, stampSpot } from './painting.js';

const SILK = 0xefe6cc;
const ORIGIN = .38;
const TAU = Math.PI * 2;
const SPEED = SCROLL_SPEED * .82;
const WATER_Y = .00035;
const DISPLAY_LIMIT = 1.18;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = (lo, hi, value) => {
  const t = clamp((value-lo)/(hi-lo), 0, 1);
  return t*t*(3-2*t);
};
const phaseAngle = (y) => y * TAU / PERIOD;

function riverX(y) {
  const a = phaseAngle(y);
  return .102*Math.sin(a+.10) + .062*Math.cos(2*a+.50) + .025*Math.sin(3*a-.24);
}

function riverHalfWidth(y) {
  const a = phaseAngle(y - 1.91);
  return .085 + .043*Math.cos(a) + .013*Math.cos(2*a-.22);
}

const TRIBUTARIES = [
  // start, end, bank side, reach, half-width
  [.81,1.17,-1,.305,.017],
  [1.72,2.10,1,.342,.028]
];

function tributaryX(y, [start,end,side,length]) {
  const t = clamp((y-start)/(end-start),0,1);
  return riverX(y) + side*(riverHalfWidth(y) - .010 + length*(1-t)**1.3 + .021*Math.sin(t*TAU) - .031*smooth(.78,1,t));
}

function waterDistance(x, y) {
  let d = Math.abs(x-riverX(y))-riverHalfWidth(y);
  const fy = wrap(y,PERIOD);
  for (const branch of TRIBUTARIES) {
    const [start,end,,,w] = branch;
    if (fy < start || fy > end) continue;
    const t = (fy-start)/(end-start);
    d = Math.min(d,Math.abs(x-tributaryX(fy,branch))-w*Math.min(1,t*4));
  }
  return d;
}

const WAYPOINTS = /* glsl */`
  const float period = ${PERIOD.toFixed(2)};
  float angle(float p){return p*${(TAU/PERIOD).toFixed(9)};}
  float river(float y){
    float a=angle(y);
    return .102*sin(a+.10)+.062*cos(2.0*a+.50)+.025*sin(3.0*a-.24);
  }
  float bank(float y){
    float a=angle(y-1.91);
    return .085+.043*cos(a)+.013*cos(2.0*a-.22);
  }
  float branch(vec2 q,float a,float b,float side,float reach,float w){
    if(q.y<a || q.y>b) return 1.0;
    float t=(q.y-a)/(b-a);
    float x=river(q.y)+side*(bank(q.y)-.010+reach*pow(1.0-t,1.3)+.021*sin(t*6.2831853)-.031*smoothstep(.78,1.0,t));
    return abs(q.x-x)-w*min(1.0,t*4.0);
  }
`;

// These authored sections span three connected landscapes. Section order is
// longitudinal position, crest x, crest height, flank widths on either side.
const RIDGES = [
  // The left-hand massif, its river face, and the pine hill facing it.
  { axe:true, steep:true, terrace:[-.235,.435,.155], ridge:[
    [-.10,-.51,0,.12,.14],[.03,-.465,.127,.18,.15],[.15,-.405,.255,.165,.16],
    [.25,-.352,.404,.186,.199],[.34,-.374,.328,.172,.212],[.47,-.286,.223,.135,.19],
    [.58,-.24,.097,.16,.143],[.71,-.26,0,.10,.12]
  ]},
  { ridge:[
    [-.04,-.15,0,.081,.087],[.07,-.201,.075,.14,.093],[.15,-.258,.16,.12,.15],
    [.23,-.232,.216,.115,.155],[.34,-.175,.155,.105,.124],[.43,-.16,.056,.112,.106],
    [.52,-.175,0,.08,.07]
  ]},
  { haze:.18, ridge:[
    [.15,-.625,0,.16,.12],[.26,-.578,.212,.165,.15],[.41,-.52,.308,.174,.16],
    [.52,-.457,.166,.15,.14],[.64,-.482,.099,.15,.18],[.79,-.42,0,.16,.17]
  ]},
  { ridge:[
    [-.02,.255,0,.07,.125],[.12,.27,.047,.095,.135],[.27,.306,.098,.142,.148],
    [.39,.25,.111,.113,.165],[.50,.22,.064,.09,.134],[.66,.30,0,.104,.11]
  ]},
  { haze:.57, ridge:[
    [-.06,.61,0,.10,.17],[.16,.606,.090,.174,.22],[.30,.574,.132,.17,.22],
    [.47,.552,.071,.14,.19],[.71,.56,0,.12,.19]
  ]},
  // Stepped cliffs on the right compress the river. The western branch stays in the valley.
  { axe:true, terrace:[.201,1.189,.126], ridge:[
    [.57,.31,0,.17,.13],[.72,.32,.124,.159,.196],[.86,.305,.229,.186,.182],
    [1.00,.275,.382,.186,.225],[1.11,.281,.331,.205,.226],
    [1.22,.319,.228,.206,.18],[1.35,.338,.095,.185,.142],[1.54,.30,0,.13,.18]
  ]},
  { steep:true, ridge:[
    [.73,.59,0,.12,.13],[.89,.548,.155,.164,.16],[1.02,.476,.310,.148,.188],
    [1.14,.432,.229,.188,.185],[1.29,.471,.277,.168,.146],[1.45,.425,.162,.179,.178],[1.63,.46,0,.11,.13]
  ]},
  { haze:.57, ridge:[
    [.71,.82,0,.20,.17],[.88,.746,.124,.19,.18],[1.03,.71,.171,.21,.24],
    [1.23,.664,.126,.22,.24],[1.48,.72,.092,.21,.18],[1.67,.68,0,.13,.20]
  ]},
  { haze:.19, ridge:[
    [.46,-.34,0,.14,.12],[.63,-.32,.078,.163,.139],[.77,-.271,.158,.161,.151],
    [.87,-.227,.134,.16,.126],[1.00,-.191,.098,.164,.12],[1.15,-.218,.069,.188,.13],[1.30,-.31,0,.13,.131]
  ]},
  { haze:.08, ridge:[
    [.94,-.186,0,.091,.075],[1.032,-.166,.067,.10,.093],
    [1.108,-.137,.116,.112,.102],[1.175,-.143,.092,.104,.091],
    [1.25,-.156,.043,.095,.091],[1.33,-.19,0,.087,.080]
  ]},
  { haze:.56, ridge:[
    [.59,-.60,0,.15,.155],[.77,-.60,.117,.18,.133],[.96,-.53,.164,.166,.139],
    [1.08,-.52,.108,.2,.17],[1.25,-.61,.078,.17,.15],[1.43,-.57,0,.17,.16]
  ]},
  // The estuary opens. Low shores frame the winding tributary and an open reach of silk.
  { ridge:[
    [1.15,-.39,0,.14,.115],[1.32,-.39,.142,.182,.192],[1.48,-.340,.297,.182,.200],
    [1.62,-.367,.229,.185,.185],[1.80,-.385,.178,.185,.188],[2.01,-.408,.084,.18,.157],[2.20,-.377,0,.13,.133]
  ]},
  { haze:.32, ridge:[
    [1.50,-.64,0,.16,.136],[1.70,-.60,.087,.173,.173],[1.86,-.57,.259,.20,.169],
    [2.04,-.556,.112,.173,.14],[2.20,-.571,.161,.189,.16],[2.39,-.54,0,.172,.14]
  ]},
  { ridge:[
    [1.43,.277,0,.12,.12],[1.55,.232,.072,.139,.161],[1.67,.22,.126,.141,.179],
    [1.79,.219,.073,.142,.188],[1.91,.191,.049,.167,.185],[2.07,.205,.059,.152,.147],[2.21,.238,0,.141,.13]
  ]},
  { haze:.49, ridge:[
    [1.56,.59,0,.15,.195],[1.73,.529,.12,.176,.189],[1.91,.515,.16,.195,.18],
    [2.07,.478,.09,.204,.18],[2.26,.534,.126,.189,.19],[2.47,.52,0,.218,.16]
  ]},
  { ridge:[
    [2.03,.27,0,.12,.10],[2.17,.34,.043,.123,.16],[2.30,.362,.079,.142,.164],
    [2.44,.338,.084,.146,.152],[2.58,.35,.051,.13,.153],[2.71,.42,0,.12,.18]
  ]},
  { haze:.66, ridge:[
    [1.98,-.79,0,.16,.14],[2.18,-.74,.064,.17,.16],[2.41,-.63,.222,.19,.19],
    [2.62,-.71,.084,.17,.16],[2.78,-.73,0,.14,.17]
  ]}
];

const BRIDGE_SITES = [.565,2.03];

// Low river cliffs buttress the bigger masses and leave small recesses between headlands.
const BANK_CLIFFS = [
  [-1,-.22,.53,.088], [1,-.07,.58,.128], [-1,.37,.79,.114],
  [1,.45,.91,.086], [-1,1.12,1.65,.159], [1,1.25,1.81,.138],
  [-1,1.63,2.35,.150], [1,1.95,2.46,.123]
].map(([side,start,end,crest]) => ({
  axe:true, steep:true,
  ridge:Array.from({length:9},(_,i) => {
    const t=i/8, y=mix(start,end,t);
    const shelteredBay=.010*(1+Math.cos(t*TAU));
    const x=riverX(y)+side*(riverHalfWidth(y)+.053+shelteredBay);
    const height=i===0 || i===8 ? 0 : crest*Math.sin(Math.PI*t)**.68*(.83+.17*Math.cos(t*TAU*1.65));
    return [y,x,height,side<0 ? .141 : .087,side<0 ? .087 : .141];
  })
}));

function shapeBank(x,y,relief) {
  const shore=smooth(-.001,.014,waterDistance(x,y));
  for (const site of BRIDGE_SITES) {
    const along=Math.abs(wrap(y-site+PERIOD/2,PERIOD)-PERIOD/2);
    if (along>.044) continue;
    const fromBank=Math.abs(x-riverX(site))-riverHalfWidth(site);
    const pass=.007+Math.max(0,fromBank-.014)*.94;
    relief=mix(Math.min(relief,pass),relief,
      Math.max(smooth(.016,.042,along),smooth(.085,.13,fromBank)));
  }
  return relief*shore;
}

function bridgeApproaches(x,y,span,width,heightAt) {
  return [-1,1].map(sign => {
    const foot=span/2;
    // Stop at the bank crest. Extending past it into the hollow exposes
    // the entire flank of the staircase above the falling terrain.
    const edges=y===BRIDGE_SITES[1] && sign<0
      ? [-.003,.004,.013,.022,.030]
      : [-.003,.004,.013,.022,.031,.040,.045];
    let deck=.012;
    const steps=edges.slice(0,-1).map((offset,i) => {
      const end=edges[i+1];
      const edgeWidth=width/2+(i<2 ? .0045 : .002);
      const samples=[offset,(offset+end)/2,end].flatMap(distance =>
        [-edgeWidth,0,edgeWidth].map(z => heightAt(x+sign*(foot+distance),y+z)));
      const crest=i===edges.length-2;
      deck=Math.max(deck,Math.max(...(crest ? samples.slice(0,3) : samples))+.0015);
      const bottom=Math.min(...samples,deck-.004)-.010;
      return {x:sign*(foot+offset),end:sign*(foot+end),h:deck,bottom:i===0 ? Math.min(bottom,-.012) : bottom};
    });
    // Preserve the existing walkway endpoint at the bank beyond the stairs.
    const landingX=sign*(foot+.045);
    const landingHeight=Math.max(...[-width*.46,0,width*.46].map(z =>
      heightAt(x+sign*(foot+.036),y+z)))+.002;
    return {sign,steps,landing:{x:landingX,h:landingHeight}};
  });
}

const WATERFALL_SITES = [
  {width:.034,points:[[-.347,.290],[-.307,.308],[-.266,.323],[-.229,.343],[-.206,.357],
    [-.193,.380],[-.168,.411],[-.132,.422],[-.091,.430],[-.014,.435]]},
  {width:.036,points:[[.271,1.031],[.239,1.045],[.213,1.065],[.182,1.077],
    [.161,1.097],[.136,1.109],[.114,1.122]]}
];

function reflectionTexture(textures, heightAt) {
  return shanlanTexture(textures,512,(ctx,size) => {
    const image = ctx.createImageData(size,size);
    const ink = [[107,141,109],[71,125,106],[37,89,111]];
    for (let j=0;j<size;j++) {
      const y = (j+.5)/size*PERIOD;
      const center = riverX(y), width = riverHalfWidth(y);
      for (let i=0;i<size;i++) {
        const x = (i+.5)/size*1.8-.9, d = x-center;
        if (Math.abs(d) > width+.006) continue;
        // Mirror both banks and project the sampled relief as tinted wet ink.
        const edge = width-Math.abs(d);
        const direction = Math.sign(d);
        const a = heightAt(center+direction*(width+edge*2.25),y+edge*.46);
        const b = heightAt(center+direction*(width+.02+edge*.9),y+edge*.79);
        const h = a*.70+b*.30;
        const tint = ink[h>.14 ? 2 : h>.067 ? 1 : 0];
        const k = (j*size+i)*4;
        image.data[k] = tint[0];
        image.data[k+1] = tint[1];
        image.data[k+2] = tint[2];
        image.data[k+3] = Math.round(230*smooth(.005,.14,h)*(1-smooth(width*.21,width*1.03,edge)));
      }
    }
    ctx.putImageData(image,0,0);
  });
}

function buildSilkRiver(scene, ripples, reflection, boatWake) {
  return paperPlane(scene,{
    uOrigin:{value:ORIGIN},uTime:{value:0},uRipples:{value:ripples},
    uWake:{value:boatWake},uReflections:{value:reflection},
    uSilk:{value:new Color(SILK)}
  },/* glsl */`
    uniform float uOrigin,uTime;
    uniform vec4 uRipples[6],uWake;
    uniform vec3 uSilk;
    uniform sampler2D uReflections;
    ${inkWashGLSL}
    ${WAYPOINTS}
    void main(){
      vec2 q=vec2(p.x,mod(p.y+uOrigin,period));
      float rx=river(q.y), width=bank(q.y);
      float d0=abs(q.x-rx)-width;
      float d1=${TRIBUTARIES.map(v=>`branch(q,${v.map(n=>n.toFixed(4)).join(',')})`).join(';\n      float d2=')};
      float shore=min(d0,min(d1,d2));
      vec2 cont=vec2(q.x, cos(angle(q.y))*.68+sin(angle(q.y))*.44);
      float deposit=valueNoise(cont*33.6)+.5*valueNoise(cont*108.0)-.67;
      float edge=shore+deposit*.004;
      float wet=1.0-smoothstep(-.0023,.0023,edge);
      float bar=exp(-pow(max(0.0,edge)/.010,1.6));
      float shallows=exp(-pow(max(0.0,-edge)/.016,1.4));
      vec3 ochre=pigmentToLinear(vec3(.63,.52,.36));
      vec3 sand=pigmentToLinear(vec3(.75,.68,.53));
      vec3 water=pigmentToLinear(vec3(.505,.635,.592));
      vec3 pearl=pigmentToLinear(vec3(.805,.835,.760));
      vec3 ink=pigmentToLinear(vec3(.225,.398,.368));
      float stains=valueNoise(cont*vec2(17.0,27.0));
      float meadow=fbm2(cont*vec2(9.5,14.0),3);
      vec3 moss=pigmentToLinear(vec3(.45,.59,.47));
      float skirt=exp(-pow(max(0.0,edge)/.22,1.15));
      vec3 land=mix(uSilk,moss,skirt*(.34+.22*stains) + smoothstep(.28,.82,meadow)*.18);
      land=mix(land,mix(sand,ochre,.45+deposit*.26),bar*.58);
      float lip=exp(-pow(edge/.0042,2.0))*.32;
      land=mix(land,ink,lip*.52);
      water=mix(water,pearl,shallows*.62+deposit*.12);
      float crossflow=q.y+(q.x-rx)*.27;
      float line=sin(angle(crossflow)*108.0-uTime*.82 +
        valueNoise(cont*vec2(54.0,32.0))*2.4);
      float dashes=smoothstep(.30,.74,valueNoise(cont*vec2(26.0,88.0)));
      water=mix(water,pearl,smoothstep(.84,.995,line)*dashes*.16);
      water=mix(water,ink,smoothstep(.92,.999,-line)*dashes*.085);

      float wobble=sin(angle(q.y)*149.0-uTime*.78)*.0042 +
        sin(angle(q.y)*281.0+uTime*.44)*.0017;
      vec4 echo=texture2D(uReflections,vec2((q.x+wobble+.9)/1.8,
        1.0-mod(q.y+wobble*.46,period)/period));
      water=mix(water,echo.rgb,echo.a*(.82+dashes*.18));

      // Deposited silt below the estuary shallows and pooled ink below the falls.
      float silt=0.0;
      for(int i=0;i<2;i++){
        float side=i==0 ? -1.0 : 1.0;
        float y=i==0 ? 1.80 : 1.945;
        vec2 shoal=vec2((q.x-rx-side*width*.88-(q.y-y)*.26)/.026,(q.y-y)/.069);
        silt=max(silt,(1.0-smoothstep(.35,1.11,length(shoal)+deposit*.26))*.57);
      }
      water=mix(water,mix(pearl,sand,.45),silt);
      float pool=0.0;
      ${WATERFALL_SITES.map(({points},i)=>{
        const [x,y]=points.at(-1);
        return `vec2 fall${i}=(q-vec2(${x.toFixed(3)},${y.toFixed(3)}))*vec2(29.0,34.0);
                pool=max(pool,exp(-dot(fall${i},fall${i})));`;
      }).join('\n      ')}
      water=mix(water,ink,pool*.34);
      float bridgeShadow=0.0;
      ${BRIDGE_SITES.map((y)=>`bridgeShadow=max(bridgeShadow,exp(-pow((q.y-${y.toFixed(3)}-.012+(.052-d0)*.14)/.027,2.0)));`).join('\n      ')}
      water=mix(water,ink,bridgeShadow*.46);

      vec2 boat=p-uWake.xy;
      vec2 dir=vec2(sin(uWake.z),cos(uWake.z));
      float downstream=dot(boat,dir)-.018;
      float cross=abs(dot(boat,vec2(dir.y,-dir.x)));
      float feather=smoothstep(.0,.013,downstream)*(1.0-smoothstep(.035,.153,downstream));
      float arm=cross-downstream*.30;
      float fan=exp(-pow(arm/.00165,2.0))*.80+exp(-pow((arm-.0055)/.0024,2.0))*.38;
      fan*=feather*(.65+.35*cos(downstream*218.0-uTime*5.0));
      float boatShade=exp(-dot(boat*vec2(46.0,31.0),boat*vec2(46.0,31.0)))*.29;
      water=mix(water,ink,boatShade*uWake.w);
      water=mix(water,pearl,fan*uWake.w);
      for(int i=0;i<6;i++){
        vec4 spot=uRipples[i];
        float age=uTime-spot.z;
        if(age<0.0 || age>2.8) continue;
        float along=mod(q.y-spot.y+period*.5,period)-period*.5;
        float delta=length(vec2(p.x-spot.x,along*1.15))-age*.076-.006;
        float ring=exp(-pow(delta/.0031,2.0))+.42*exp(-pow((delta+.012)/.0036,2.0));
        water=mix(water,ink,ring*(1.0-smoothstep(.31,2.8,age))*.38*spot.w);
      }
      vec3 color=mix(land,water,wet);
      float depthFade=smoothstep(.44,.84,dot(p,vec2(.43,-.90))+stains*.06);
      float sideFade=smoothstep(.48,.82,abs(dot(p,vec2(.90,.43)))+stains*.06);
      float riverMist=smoothstep(.42,.82,fbm2(p*vec2(5.5,7.5)+vec2(uTime*.018,-uTime*.025),2))*.10;
      color=mix(color,uSilk,max(depthFade,sideFade)*.34+riverMist);
      color+=xuanPaper(p)*.42+mineralGrain(cont)*.024;
      gl_FragColor=vec4(color,1.0);
      #include <colorspace_fragment>
    }
  `,{size:3.6,y:WATER_Y});
}

const CRANE_FORMATIONS = [
  [.060,.041,.038,.016,.008,-.018],
  [-.032,.048,-.035,.055,-.047,.035],
  [-.025,-.067,-.014,.035,.078,.061]
];

const MIST_BANDS = [
  [-.27,.30,.089,.51,.14,.49,.22],
  [-.21,.41,.142,.39,.12,.32,-.18],
  [.23,.78,.077,.47,.14,.38,-.23],
  [.066,1.04,.100,.61,.17,.54,.13],
  [.26,1.30,.127,.46,.16,.42,-.30],
  [-.36,1.55,.105,.51,.16,.52,.19],
  [.16,1.92,.059,.61,.19,.40,.28],
  [-.47,2.20,.084,.47,.15,.34,.48]
];

function createCraneShadow(scene) {
  const geometry = new PlaneGeometry(2,2,8,8);
  const material = new ShaderMaterial({
    side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{ uOpacity:{value:.25},uWing:{value:1},uSoftness:{value:.12} },
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=(uv-.5)*2.0;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float uOpacity,uWing,uSoftness;
      void main(){
        float x=abs(vUv.x);
        float wing=length(vec2(x/uWing,(vUv.y-.26*x+.12*x*x)*5.8));
        float body=length(vUv*vec2(8.0,1.35));
        float d=min(body,wing);
        float alpha=(1.0-smoothstep(.35,1.0+uSoftness,d))*uOpacity;
        gl_FragColor=vec4(.022,.069,.057,alpha);
        #include <colorspace_fragment>
      }`
  });
  const shadow=new Mesh(geometry,material);
  shadow.frustumCulled=false;
  shadow.renderOrder=6;
  scene.add(shadow);
  return shadow;
}

function valleyMist(scene, impulses) {
  return MIST_BANDS.map(([x,y,h,w,d,opacity,rotation],i) => {
    const mat = new ShaderMaterial({
      side:DoubleSide, transparent:true,depthWrite:false,
      uniforms:{
        uTime:{value:0},uSeed:{value:2.48+i*3.62},uOpacity:{value:opacity},
        uPulses:{value:impulses},uSilk:{value:new Color(SILK)}
      },
      vertexShader:/* glsl */`
        varying vec2 vUv,vGround;
        void main(){
          vUv=uv;
          vec4 world=modelMatrix*vec4(position,1.0);
          vGround=world.xz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }
      `,
      fragmentShader:/* glsl */`
        varying vec2 vUv,vGround;
        uniform float uTime,uSeed,uOpacity;
        uniform vec3 uSilk;
        uniform vec4 uPulses[6];
        ${glslNoise}
        void main(){
          vec2 p=(vUv-.5)*2.0;
          float twist=.21*sin(p.x*4.4+uSeed+uTime*.12)+.10*cos(p.x*8.0-uTime*.24);
          float ribbon=abs(p.y+twist);
          float curl=length(vec2((p.x-.57)*2.8,(p.y+twist-.11)*1.9));
          float curlEdge=exp(-pow((curl-.34)/.15,2.0))*.26;
          float silkEdge=exp(-pow((ribbon-.20)/.18,2.0))*.40;
          float boxFade=1.0-smoothstep(.65,.98,abs(p.y));
          float env=(1.0-smoothstep(.12,.96,abs(p.x)))*(1.0-smoothstep(.10,.73,ribbon));
          float fine=valueNoise(vec2(p.x*4.0-uTime*.16+uSeed,p.y*9.0+uSeed));
          float fiber=valueNoise(vec2(p.x*12.0-uTime*.29,p.y*25.0+uSeed));
          float clear=0.0;
          for(int i=0;i<6;i++){
            vec4 imp=uPulses[i];
            float age=uTime-imp.z;
            if(age<0.0 || age>3.4) continue;
            float d=distance(vGround,imp.xy+vec2(age*imp.w*.04,0.0));
            clear=max(clear,(1.0-smoothstep(.037,.106+age*.012,d))*(1.0-smoothstep(.75,3.4,age)));
          }
          float density=(env*(.20+fine*.43+silkEdge)+curlEdge*.40)*boxFade*(1.0-clear*.98);
          gl_FragColor=vec4(mix(uSilk,vec3(.85,.87,.79),fine*.52),density*uOpacity);
          #include <colorspace_fragment>
        }
      `
    });
    const mesh = new Mesh(new PlaneGeometry(w,d),mat);
    mesh.rotation.set(-Math.PI/2,0,rotation);
    mesh.renderOrder = 8;
    scene.add(mesh);
    return {mesh,x,y,h};
  });
}

const PINE_GROVES = [
  [-.38,.15,4,.12,.125],[-.33,.33,4,.12,.13],[-.275,.49,4,.09,.14],
  [.236,.26,7,.14,.2],[.34,.45,6,.20,.22],
  [-.23,.81,5,.14,.16],[.31,.99,6,.21,.19],[.368,1.29,6,.18,.17],
  [-.394,1.42,5,.15,.16],[-.42,1.72,7,.18,.18],
  [.23,1.72,7,.17,.20],[.17,2.10,6,.20,.19],[.35,2.28,6,.21,.19]
];

function pineSites(heightAt) {
  const rng = mulberry32(1387);
  const trees = [
    {x:-.36,y:.257,size:1.18},{x:-.222,y:.29,size:1.02},
    {x:.237,y:.34,size:1.04},{x:.30,y:1.10,size:1.11},{x:.146,y:1.91,size:.97},
    {x:-.145,y:1.108,size:.83},{x:-.171,y:1.145,size:.62}
  ];
  for (const [cx,cy,count,w,d] of PINE_GROVES) {
    for (let i=0;i<count;i++) {
      const x=cx+(rng()-.5)*w, y=cy+(rng()-.5)*d;
      const height=heightAt(x,y);
      if (height < .010 || waterDistance(x,y)<.014) continue;
      if (trees.some(t=>Math.hypot(t.x-x,t.y-y)<.022)) continue;
      trees.push({x,y,size:.53+rng()*.48});
    }
  }
  return trees;
}

export class ShanlanWorld extends BaseWorld {
  constructor(quality) {
    super('shanlan',1,SILK);
    this.cameraConfig = { elevationDeg: 45, azimuthDeg: 26, radius: 2.8 };
    this.scroll = 0;
    this.motion = quality.motion;
    this.ripples = spots(6);
    this.mistPulses = spots(6);
    this.wake = new Vector4();
    this.lastDrag = new Vector2();
    this.screen = new Vector3();
    this.cloudPoint = new Vector2();
    this.pickPoint = new Vector3();
    this.zAt = y => wrap(y-ORIGIN-this.scroll+PERIOD/2,PERIOD)-PERIOD/2;

    const qinglv = createQinglvMountainTexture(this.textures);
    const cliffs = createQinglvMountainTexture(this.textures,714,true);
    const precision = quality.tier === 'high' ? 88 : quality.tier === 'medium' ? 72 : 60;
    this.peaks = [...RIDGES,...BANK_CLIFFS].map((spec,i) => {
      const peak = buildRidgePeakModule({
        ...spec, map:spec.axe ? cliffs : qinglv, resolution:spec.haze > .4 ? 48 : precision, seed:18+i*7,
        shapeBank
      });
      this.scene.add(peak.group);
      return peak;
    });
    this.getPeakHeightAt = (x,y) => {
      const py=wrap(y,PERIOD);
      let h=0;
      for (const peak of this.peaks) {
        h=Math.max(h,peak.getPeakHeightAt(x,py),peak.getPeakHeightAt(x,py-PERIOD),peak.getPeakHeightAt(x,py+PERIOD));
      }
      return h;
    };
    const getPeakHeightAt = this.getPeakHeightAt;
    this.river = buildSilkRiver(this.scene,this.ripples,reflectionTexture(this.textures,getPeakHeightAt),this.wake);
    const mats = shanlanArchitectureMaterials(this.textures);

    this.pavilions = [
      [-.235,.435,1.20],[.201,1.189,1.10],[.158,1.790,.95],[-.280,1.552,.85,true]
    ].map(([x,y,scale,lodge]) => {
      const pavilion=buildMountainPavilion({mats,x,y,getPeakHeightAt,scale,lodge});
      this.scene.add(pavilion.group);
      return pavilion;
    });
    this.bridges = BRIDGE_SITES.map((y,i) => {
      const x=riverX(y), half=riverHalfWidth(y), span=2*half+.046;
      const width=i ? .027 : .023;
      const approaches=bridgeApproaches(x,y,span,width,getPeakHeightAt);
      const group=buildRiverArchBridge({mats,span,width,rise:i ? .070 : .059,approaches});
      this.scene.add(group);
      return {group,x,y,approaches};
    });
    const west=this.pavilions[0], north=this.bridges[0];
    const east=this.pavilions[2], south=this.bridges[1];
    const landing=(bridge,side) => {
      const {x,h}=bridge.approaches[side].landing;
      return [bridge.x+x,bridge.y,h];
    };
    this.walkways = [
      [west,[[west.x+.014,west.y,west.deck],[-.192,.463,west.deck-.020],
        [-.171,.503,.057],[-.161,.535,.036],landing(north,0)]],
      [east,[[east.x,east.y+.014,east.deck],[.136,1.830,.044],
        [.150,1.899,.028],[.150,1.960,.014],landing(south,1)]]
    ].map(([site,points]) => {
      const group=new Group();
      const walk=buildCliffWalkway({mats,points,getPeakHeightAt});
      walk.position.z=-site.y;
      group.add(walk);
      this.scene.add(group);
      return {group,y:site.y};
    });

    this.waterfalls = WATERFALL_SITES.map(spec=>{
      const fall=buildSlopeWaterfall({...spec,getPeakHeightAt});
      this.scene.add(fall.group);
      return fall;
    });

    this.features = [...this.peaks,...this.pavilions,...this.bridges,...this.waterfalls,...this.walkways];
    this.pines = new ShanlanPineSystem(this.scene,this.textures,pineSites(getPeakHeightAt),getPeakHeightAt);
    this.mist = valleyMist(this.scene,this.mistPulses);
    this.clouds = new CloudSystem(this.scene,quality,'shanlan',{
      opacity:.105,shadow:[.99,.994,.99],clouds:[
        {x:.23,y:.54,w:.47,h:.135,seed:4.3,strength:.51,drift:.012,tilt:.13},
        {x:.70,y:.70,w:.50,h:.15,seed:8.2,strength:.63,drift:.009,tilt:-.19}
      ]
    });
    this.boat = skiff(this.scene,false);
    this.boat.root.scale.setScalar(.63);
    const oar=new Group();
    oar.position.set(.003,.014,.039);
    const timber=new MeshBasicMaterial({color:0x674b35});
    const shaft=new Mesh(new BoxGeometry(.003,.003,.081),timber);
    shaft.position.z=.026;
    const blade=new Mesh(new BoxGeometry(.008,.0023,.025),timber);
    blade.position.z=.070;
    oar.add(shaft,blade);
    this.boat.deck.add(oar);
    this.boat.oar=oar;
    this.boat.offset = .254;
    this.boat.dir = 1;
    this.boat.heading = null;
    this.craneFormation = 0;
    this.cranes = new BirdSystem(this.scene,'crane',{
      count:6,seed:812,scale:.80,altitude:.25,shadowOpacity:0,
      pathFn:(bird,time)=>this.cranePath(bird,time)
    });
    for (const bird of this.cranes.birds) {
      bird.shadow.visible=false;
      bird.terrainShadow=createCraneShadow(this.scene);
      bird.group.rotation.order='YXZ';
      bird.bank=0;
    }
  }

  cranePath(bird,time) {
    const rank=bird.index-2.5;
    const turn=time*.34+rank*.25-.42;
    const formation=CRANE_FORMATIONS[this.craneFormation];
    const z=.040+Math.sin(turn)*.30+formation[bird.index];
    const low=.5+.5*Math.cos(turn+.09);
    const y=ORIGIN+this.scroll+z;
    const cross=clamp(rank*.020+Math.sin(turn*1.9)*.025,-riverHalfWidth(y)*.77,riverHalfWidth(y)*.77);
    const x=riverX(y)+cross+(.16*Math.sin(turn*.91)+rank*.022)*(1-low)**2;
    const floor=this.getPeakHeightAt(x,y);
    return {
      x,z,
      y:Math.max(floor+.041,mix(.032,bird.baseAlt+.134,1-low)+Math.sin(time*.71+bird.phase)*.009)
    };
  }

  updateCranes(dt) {
    this.cranes.update(this.elapsed,dt);
    for (const bird of this.cranes.birds) {
      const previous=this.cranePath(bird,this.elapsed-.055);
      const next=this.cranePath(bird,this.elapsed+.055);
      const heading=Math.atan2(previous.x-next.x,previous.z-next.z);
      if (dt===0) bird.heading=heading;
      const delta=wrap(heading-bird.heading+Math.PI,TAU)-Math.PI;
      const pitch=clamp(Math.atan2(next.y-previous.y,Math.hypot(next.x-previous.x,next.z-previous.z)),-.29,.29);
      const desiredBank=clamp(-delta*1.8,-.54,.54);
      bird.bank=mix(bird.bank,desiredBank,1-Math.exp(-dt*5));
      bird.group.rotation.set(pitch*.73,bird.heading,bird.bank);
      const cycle=wrap(this.elapsed+bird.glideOffset,10.5);
      const glide=smooth(2.6,4.1,cycle)*(1-smooth(9.2,10.5,cycle));
      bird.mat.uniforms.uGlide.value=glide;
      bird.mat.uniforms.uFlap.value=this.elapsed*(bird.flapRate+1.7)+bird.phase;
      this.updateCraneShadow(bird);
    }
  }

  updateCraneShadow(bird) {
    const shadow=bird.terrainShadow;
    const {x,y,z}=bird.pos;
    const along=z+ORIGIN+this.scroll;
    let drop=y-this.getPeakHeightAt(x,along);
    for (let i=0;i<3;i++) {
      drop=Math.max(0,y-this.getPeakHeightAt(x-drop*SUN.x/SUN.y,along-drop*SUN.z/SUN.y));
    }
    const cx=x-drop*SUN.x/SUN.y, cz=z-drop*SUN.z/SUN.y;
    const c=Math.cos(bird.heading), s=Math.sin(bird.heading);
    const width=bird.scale*.047+drop*.028, length=bird.scale*.050+drop*.016;
    const positions=shadow.geometry.attributes.position;
    const uv=shadow.geometry.attributes.uv;
    for (let i=0;i<positions.count;i++) {
      const dx=(uv.getX(i)*2-1)*width, dz=(uv.getY(i)*2-1)*length;
      const px=cx+c*dx+s*dz, pz=cz+c*dz-s*dx;
      const surface=this.getPeakHeightAt(px,pz+ORIGIN+this.scroll);
      positions.setXYZ(i,px,Math.max(WATER_Y,surface)+.0017,pz);
    }
    positions.needsUpdate=true;
    const uniforms=shadow.material.uniforms;
    uniforms.uOpacity.value=mix(.35,.18,smooth(.02,.38,drop));
    uniforms.uSoftness.value=mix(.04,.35,smooth(.02,.34,drop));
    uniforms.uWing.value=.85+.14*bird.mat.uniforms.uGlide.value+.07*Math.sin(bird.mat.uniforms.uFlap.value);
  }

  pulseMist(ground, dx = 0) {
    if (!this.camera) return;
    const zSlope=this.camera.position.z/this.camera.position.y;
    const xSlope=this.camera.position.x/this.camera.position.y;
    for (const band of this.mist) {
      if (!band.mesh.visible) continue;
      const x=ground.x+band.h*xSlope, z=ground.z+band.h*zSlope;
      const {width,height}=band.mesh.geometry.parameters;
      if (Math.abs(x-band.mesh.position.x)>width*.56 || Math.abs(z-band.mesh.position.z)>height*.88) continue;
      stampSpot(this.mistPulses,x,z,this.elapsed,clamp(dx*24,-1,1));
    }
    this.screen.copy(ground).project(this.camera);
    this.cloudPoint.set(this.screen.x*.5+.5,.5-this.screen.y*.5);
    this.clouds.pulse(this.cloudPoint,this.elapsed);
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x,ground.z);
    this.pulseMist(ground);
  }

  onDrag(ground) {
    const dx=ground.x-this.lastDrag.x, dz=ground.z-this.lastDrag.y;
    if (dx*dx+dz*dz < .000001) return;
    this.lastDrag.set(ground.x,ground.z);
    this.pulseMist(ground,dx);
    this.pines.gust(ground.x,ground.z,dx,this.elapsed,this.camera?.position);
  }

  targetAt(raycaster) {
    const distance = (point) => raycaster.ray.distanceSqToPoint(point);
    let best = Infinity, target;
    const hit = (object,point,radius) => {
      const d=distance(point)/radius**2;
      if (d>=1 || d>=best) return;
      best=d;
      target=object;
    };
    for (const pavilion of this.pavilions) {
      if (!pavilion.group.visible) continue;
      this.pickPoint.copy(pavilion.group.position).y+=.027;
      hit(pavilion,this.pickPoint,.028);
    }
    for (const fall of this.waterfalls) {
      if (!fall.group.visible) continue;
      for (let i=8;i<fall.centerline.length;i+=5) {
        this.pickPoint.copy(fall.centerline[i]).add(fall.group.position);
        hit(fall,this.pickPoint,.015);
      }
    }
    if (this.boat.root.visible) hit(this.boat,this.boat.root.position,.023);
    return target;
  }

  onTap(ground,raycaster) {
    const target=this.targetAt(raycaster);
    if (!target && this.cranes.onTap(ground,raycaster)) {
      this.craneFormation = (this.craneFormation+1) % CRANE_FORMATIONS.length;
      if (this.motion?.matches) {
        for (const bird of this.cranes.birds) bird.seeded=false;
      }
      return;
    }
    if (target===this.boat) {
      this.boat.dir*=-1;
      if (this.motion?.matches) this.boat.heading=null;
    } else if (target?.halo) {
      target.glow=1;
    } else if (target?.centerline) {
      target.burst=1;
    } else if (waterDistance(ground.x,ground.z+ORIGIN+this.scroll)<.004) {
      stampSpot(this.ripples,ground.x,wrap(ground.z+ORIGIN+this.scroll,PERIOD),this.elapsed);
    }
  }

  onHover(ground,raycaster) {
    return this.cranes.onHover(ground,raycaster) || Boolean(this.targetAt(raycaster))
      || waterDistance(ground.x,ground.z+ORIGIN+this.scroll)<.004;
  }

  update(dt,camera) {
    super.update(dt);
    this.camera=camera;
    this.scroll=wrap(this.scroll+dt*SPEED,PERIOD);
    const river=this.river.material.uniforms;
    river.uTime.value=this.elapsed;
    river.uOrigin.value=ORIGIN+this.scroll;
    for (const object of this.features) {
      const z=this.zAt(object.y);
      object.group.visible=Math.abs(z)<DISPLAY_LIMIT;
      object.group.position.set(object.x??0,object.deck??0,z);
    }
    // A ridge can still reach into the frame while its anchor approaches the cull boundary.
    for (const {group,mesh,outline} of this.peaks) {
      const fade=1-smooth(.99,DISPLAY_LIMIT,Math.abs(group.position.z));
      const mat=mesh.material;
      mat.uniforms.uVisibility.value=fade;
      if (mat.transparent !== (fade<1)) {
        mat.transparent=fade<1;
        mat.depthWrite=fade===1;
        mat.needsUpdate=true;
      }
      if (outline) outline.material.opacity=.65*fade;
    }
    this.pines.update(this.elapsed,this.zAt,DISPLAY_LIMIT);

    for (const item of this.pavilions) {
      item.glow=Math.max(0,item.glow-dt*.34);
      item.halo.material.uniforms.uGlow.value=item.glow;
      item.lantern.material.color.setHex(item.glow>.02 ? 0xffdc80 : 0xc77e39);
      if (camera) item.halo.quaternion.copy(camera.quaternion);
    }
    for (const fall of this.waterfalls) {
      fall.burst=Math.max(0,fall.burst-dt*.52);
      fall.uniforms.uTime.value=this.elapsed;
      fall.uniforms.uBurst.value=fall.burst;
      fall.spray.visible=fall.burst>.004;
      if (camera) fall.spray.quaternion.copy(camera.quaternion);
    }
    for (const [i,band] of this.mist.entries()) {
      const z=this.zAt(band.y);
      band.mesh.visible=Math.abs(z)<DISPLAY_LIMIT;
      band.mesh.position.set(band.x+.062*Math.sin(this.elapsed*.24+i),band.h+.009*Math.sin(this.elapsed*.41+i),z+.020*Math.sin(this.elapsed*.16+i));
      band.mesh.material.uniforms.uTime.value=this.elapsed;
    }
    this.updateBoat(dt);
    this.clouds.update(this.elapsed);
    this.updateCranes(dt);
  }

  updateBoat(dt) {
    const boat=this.boat;
    boat.offset+=dt*.038*boat.dir;
    if (Math.abs(boat.offset)>.39) {
      boat.offset=clamp(boat.offset,-.39,.39);
      boat.dir*=-1;
    }
    const y=ORIGIN+this.scroll+boat.offset;
    const heading=Math.atan2(riverX(y-.013)-riverX(y+.013),-.026)+(boat.dir<0 ? Math.PI : 0);
    if (boat.heading===null) boat.heading=heading;
    const change=wrap(heading-boat.heading+Math.PI,TAU)-Math.PI;
    boat.heading+=change*(1-Math.exp(-dt*6));
    const x=riverX(y)+Math.sin(this.elapsed*.41)*riverHalfWidth(y)*.18;
    boat.root.position.set(x,.0045+Math.sin(this.elapsed*2.2)*.0018,boat.offset);
    boat.root.rotation.y=boat.heading;
    boat.deck.rotation.set(Math.sin(this.elapsed*1.85+.6)*.043,0,Math.sin(this.elapsed*2.3)*.083);
    boat.oar.rotation.set(.17+Math.cos(this.elapsed*3.5)*.11,.30*Math.sin(this.elapsed*3.5),.04);
    this.wake.set(x,boat.offset,boat.heading,1);
  }
}
