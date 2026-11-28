import {
  Box3, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DataTexture, DoubleSide, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, PlaneGeometry, RedFormat, ShaderMaterial, Uint8BufferAttribute, Vector3
} from 'three';
import { Brushwork } from './Brushwork.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';
import { CLOCK, PARK, STATION, block } from '../worlds/manhattanGeography.js';

const GOLD = 0xffca62;
const CHAMPAGNE = new Color(0xf0c56d);
const MIDNIGHT = new Color(0x0d1524);
const CLOCK_GOLD = 0xffe6a0;
// Capped strictly below aircraft cruise plane (y >= 0.335) while preserving towering Art Deco silhouette
const HEROES = new Map([
  ['3,2', [.098,.094,.245]], ['1,3', [.084,.088,.195]],
  ['5,2', [.088,.080,.218]], ['2,4', [.080,.082,.188]],
  ['5,4', [.086,.086,.210]], ['1,1', [.082,.084,.185]]
]);
const BRONZE = 0xa8824c;
const GRAVEL = [0x4c5664,0x45505e,0x525b68,0x3d4856,0x444e5c,0x555d69,0x394554];
const WALLS = [0x2a313d,0x343a46,0x2f3540,0x363e4b,0x443d3a,0x2d333e];
const STONE = [0x887d6c,0x6e7888,0x8a7e6e,0x74727a,0x8c8172,0x5e6c7c];
const TANK = new CylinderGeometry(.50,.50,1,11);
const CAP = new CylinderGeometry(0,.53,1,11);
const DISC = new CircleGeometry(1,48);
const AXIS = new Vector3(1,0,0);

const windowsVertex = /* glsl */`
  attribute vec2 paneUv;
  attribute vec2 address;
  varying vec2 vPane,vAddress;
  void main(){
    vPane=paneUv;
    vAddress=address;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;

const windowsFragment = /* glsl */`
  uniform sampler2D uBuildings;
  uniform float uWidth,uTime;
  uniform vec3 uGold,uIvory;
  varying vec2 vPane,vAddress;
  ${glslNoise}
  void main(){
    float state=texture2D(uBuildings,vec2((vAddress.x+.5)/uWidth,.5)).r;
    float seed=vAddress.y;
    // Per-building occupancy diversity so towers alternate between lively landmarks and moody midnight silhouettes
    float bOcc=hash21(vec2(vAddress.x, 7.13));
    float threshold=mix(.56, .22, bOcc);
    float phase=uTime*(.018+.030*seed)+seed*43.1+bOcc*17.0;
    float change=smoothstep(.18,.82,fract(phase));
    float lamp=mix(hash21(vec2(floor(phase),seed*351.0)),hash21(vec2(floor(phase)+1.0,seed*351.0)),change);
    float litMask=smoothstep(threshold, threshold+.26, lamp)*step(.16, seed);
    float dimGlow=smoothstep(.14, .46, lamp)*0.08;
    float light=state*(dimGlow + litMask*(.58 + .42*hash21(vec2(vAddress.x, seed*91.0))));
    float mullion=1.0-.24*(1.0-smoothstep(.03,.18,abs(vPane.x-.50)));
    float top=.72+.28*smoothstep(.14,.92,vPane.y);
    vec3 coolOffice=vec3(.58,.74,.96);
    vec3 tint=mix(uGold,uIvory,step(.58,seed)*.78);
    tint=mix(tint,coolOffice,step(.90,seed)*.55);
    gl_FragColor=vec4(mix(vec3(.014,.022,.038),tint*.96,light*mullion*top),1.0);
  }
`;

class WindowAtlas {
  constructor() {
    this.positions = [];
    this.addresses = [];
    this.coordinates = [];
  }

  pane(id,seed,x,y,z,ux,uy,uz,vx,vy,vz) {
    for (const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      this.positions.push(x+(a-.5)*ux+(b-.5)*vx,y+(a-.5)*uy+(b-.5)*vy,z+(a-.5)*uz+(b-.5)*vz);
      this.addresses.push(id,seed);
      this.coordinates.push(a,b);
    }
  }

  mesh(states) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('paneUv',new Uint8BufferAttribute(this.coordinates,2));
    geometry.setAttribute('address',new Float32BufferAttribute(this.addresses,2));
    const texture=new DataTexture(states,states.length,1,RedFormat);
    texture.needsUpdate=true;
    const uniforms={
      uBuildings:{value:texture},uWidth:{value:states.length},uTime:{value:0},uGold:{value:new Color(GOLD)},uIvory:{value:new Color(0xffe3a8)}
    };
    return { mesh:new Mesh(geometry,new ShaderMaterial({
      uniforms,vertexShader:windowsVertex,fragmentShader:windowsFragment,side:DoubleSide
    })),texture,uniforms };
  }
}

function vaultedRoof(x, y, z, width, depth, height, paint, windows, id, random) {
  const geometry=new BufferGeometry(), positions=[], indices=[];
  const steps=16;
  for (let i=0;i<=steps;i++) {
    const angle=Math.PI*i/steps;
    const px=Math.cos(angle)*.5, py=Math.sin(angle);
    positions.push(px,py,-.5,px,py,.5);
  }
  for (let i=0;i<steps;i++) {
    const j=i*2;
    indices.push(j,j+2,j+1,j+2,j+3,j+1);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  paint.stamp(geometry,0x58636a,x,y,z,width,height,depth);
  const along=depth/8, across=width/9;
  for (let col=-3;col<=3;col++) {
    const px=col*across;
    const rise=height*Math.sqrt(1-(2*px/width)**2);
    const tilt=-(4*px/(width*width))*height/Math.sqrt(1-(2*px/width)**2);
    paint.box(0x7a786d,x+px,y+rise+.00095,z,.0011,.0013,depth);
    for (let row=-3;row<=3;row++) {
      const pz=z+row*along;
      windows.pane(id,.57+random()*.41,x+px,y+rise+.0020,pz,
        across*.70,tilt*across*.70,0,0,0,along*.71);
    }
  }
  for (let row=-3;row<=3;row++) {
    paint.box(0x838176,x,y+height+.0012,z+row*along,width*.37,.0014,.00105);
  }
  geometry.dispose();
}

function castFootprint(positions, strengths, x,z,w,d,h) {
  const dx=h*.31, dz=h*.39;
  const x0=x-w*.50,x1=x+w*.50,z0=z-d*.50,z1=z+d*.50;
  const polygon=[
    [x0,z0,.80], [x1,z0,.80], [x1+dx,z0+dz,.31], [x1+dx,z1+dz,.07],
    [x0+dx,z1+dz,.15], [x0,z1,.80]
  ];
  for (let i=1;i<polygon.length-1;i++) {
    for (const [px,pz,alpha] of [polygon[0],polygon[i],polygon[i+1]]) {
      positions.push(px,.00086,pz);
      strengths.push(alpha);
    }
  }
}

function shadowSheet(positions,strengths) {
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('strength',new Float32BufferAttribute(strengths,1));
  const mesh=new Mesh(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    uniforms:{uIndigo:{value:MIDNIGHT}},
    vertexShader: /* glsl */`
      attribute float strength; varying float vStrength;
      void main(){vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
    `,
    fragmentShader: /* glsl */`
      varying float vStrength;
      uniform vec3 uIndigo;
      void main(){gl_FragColor=vec4(uIndigo,vStrength*.82);}
    `
  }));
  mesh.renderOrder=4;
  return mesh;
}

export class BuildingGenerator {
  constructor(parent) {
    this.random=mulberry32(0x1271933);
    this.paint=new Brushwork();
    this.atlas=new WindowAtlas();
    this.buildings=[];
    this.vents=[];
    this.shadows=[];
    this.shadowStrength=[];
    this.pickBox=new Box3();
    this.pickPoint=new Vector3();
    for (let row=-2;row<=7;row++) {
      for (let col=0;col<8;col++) this.buildBlock(col,row);
    }
    const states=new Uint8Array(this.buildings.length);
    states.fill(255);
    this.states=states;
    const {mesh,texture,uniforms}=this.atlas.mesh(states);
    this.texture=texture;
    this.windowUniforms=uniforms;
    parent.add(this.paint.mesh(),mesh,shadowSheet(this.shadows,this.shadowStrength),this.clock.root);
    this.paint=null;
    this.atlas=null;
    this.shadows=null;
    this.shadowStrength=null;
  }

  buildBlock(col,row) {
    const [x,z]=block(col,row);
    const random=this.random;
    if(col===PARK[0] && row===PARK[1]) return;
    if(col===CLOCK[0] && row===CLOCK[1]) {
      const b=this.building(x,z,.090,.087,.235,'clock');
      this.clock=this.clockCrown(b);
      return;
    }
    if(col===STATION[0] && row===STATION[1]) {
      this.station(x,z);
      return;
    }
    const tower = HEROES.get(`${col},${row}`);
    if (tower) {
      this.building(x,z,...tower,'hero');
      return;
    }
    if((col===1 && row===1)||(col===4 && row===4)||(col===3 && row===0)||(col===6 && row===2)||(col===0 && row===5)){
      this.courtyard(x,z,.093,.104,.026+random()*.010);
      return;
    }
    if((col+row*3)%7===0||((col===3||col===4)&&row===2)||(col===1&&row===0)||(col===6&&row===4)) {
      const w=.044+random()*.030,d=.052+random()*.026;
      this.building(x-.010,z-.012,w,d,.088+random()*.072,(col+row)%2===0?'spire':'setback');
      this.building(x+.012,z+.044,.068,.022,.024+random()*.015,'brick');
      return;
    }
    const angle=(col+row)%2===0;
    const density=random();
    if (angle) {
      this.building(x-.025,z-.004,.041,.090,.032+random()*.058,density>.55?'spire':'brick');
      this.building(x+.027,z-.026,.038,.046,.024+random()*.052,density>.72?'setback':'brick');
      if(density>.24) this.building(x+.027,z+.028,.038,.044,.022+random()*.032,'brick');
    } else {
      this.building(x-.010,z-.028,.062,.044,.028+random()*.064,density>.48?'setback':'brick');
      this.building(x+.016,z+.031,.062,.048,.026+random()*.048,'brick');
      if(density>.68) this.building(x-.040,z+.031,.026,.038,.020+random()*.022,'brick');
    }
  }

  record(x,z,w,d,h,type) {
    const b={ id:this.buildings.length,x,z,w,d,h,type,lit:true,volumes:[] };
    this.buildings.push(b);
    return b;
  }

  volume(b,x,z,w,d,y,h,roof,wall,stone,ornate=false) {
    const paint=this.paint;
    b.volumes.push({x,z,w,d,y,h});
    paint.box(wall,x,y+h*.5,z,w,h,d);
    paint.box(roof,x,y+h+.0004,z,w+.0019,.0017,d+.0019);
    // Crisp winter midnight-blue snow caps on rooftops & ledges
    const snowCol = (b.id % 3 === 0) ? 0x748aa8 : 0x627794;
    paint.box(snowCol,x,y+h+.0013,z,w*.86,.0011,d*.86);
    paint.box(0x9fb5d0,x-w*.04,y+h+.00185,z-d*.36,w*.76,.00065,d*.11,0,false);
    if(ornate){
      const hero=b.type==='hero'||b.type==='clock';
      // Sculpted Art Deco corner piers & stepped champagne-gold cornice bands
      const pierCol = hero ? 0x9b8c74 : stone;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          paint.box(pierCol, x + sx * w * .485, y + h * .50, z + sz * d * .485, .0034, h * 1.01, .0034);
        }
      }
      // Restrained Dark Deco champagne-bronze cornice trim (preserves deep midnight architectural contrast)
      const rim=hero?0xc9a05c:stone;
      const line=hero?.0022:.0016;
      paint.box(rim,x,y+h+.0018,z-d*.495,w+.0020,.0013,line,0,true);
      paint.box(rim,x-w*.495,y+h+.0018,z,line,.0013,d+.0020,0,true);
      paint.box(hero?0x8e7246:0x303a46,x,y+h+.0012,z+d*.495,w+.0020,.0012,.0022,0,true);
      paint.box(hero?0x8e7246:0x303a46,x+w*.495,y+h+.0012,z,.0022,.0012,d+.0020,0,true);
      // Horizontal Art Deco mid-belt molding on taller tiers for crisp miniature architectural scale
      if (h > .042) {
        paint.box(hero?0xb89660:stone, x, y + h * .52, z, w + .0024, .0016, d + .0024);
      }
      // Warm ground-floor holiday storefront windows + festive deep-crimson & gold Christmas banners
      if (y < .02) {
        for (const side of [-1, 1]) {
          this.atlas.pane(b.id, .92, x + side * w * .24, y + .0058, z + d * .504, w * .28, 0, 0, 0, .0072, 0);
        }
        if (hero || b.id % 3 === 0) {
          for (const side of [-1, 1]) {
            paint.box(0xc4252d,x+side*w*.22,y+Math.min(.018,h*.28),z+d*.508,.0072,Math.min(.028,h*.36),.0016,0,false);
            paint.box(0xffe088,x+side*w*.22,y+Math.min(.018,h*.28),z+d*.509,.0024,.0036,.0017,0,false);
          }
        }
      }
    }
    for (const face of [-1,1]) {
      paint.box(stone,x,y+h-.0016,z+face*d*.50,w,.0016,.0013);
      paint.box(stone,x+face*w*.50,y+h-.0016,z,.0013,.0016,d);
    }
    this.facade(b,x,z,w,d,y,h,ornate,stone);
  }

  facade(b,x,z,w,d,y,h,ornate,stone) {
    const rows=Math.max(1,Math.floor(h/(ornate?.0098:.0082))), random=this.random;
    for (const axis of [0,1]){
      const along=axis ? d : w;
      const other=axis ? w : d;
      const cols=Math.max(2,Math.floor(along/(ornate?.007:.0084)));
      const spacing=along/(cols+.55);
      for (const side of [-1,1]) {
        for (let col=0;col<cols;col++) {
          const across=(col-(cols-1)*.5)*spacing;
          const px=axis?x+side*(other*.50+.00026):x+across;
          const pz=axis?z+across:z+side*(other*.50+.00026);
          for(let row=0;row<rows;row++){
            const py=y+h*(.13+.74*(row+.5)/rows);
            const paneW=spacing*(ornate?.44:.37);
            const seed = random();
            const grouped=(row+Math.floor(col/3)+b.id)%5!==0;
            this.atlas.pane(b.id,grouped?.32+seed*.68:seed*.61,
              px,py,pz,axis?0:paneW,0,axis?paneW:0,0,ornate?.0049:.0040,0);
          }
          if(ornate && col%2===0) {
            const bias=(col<cols/2?-1:1)*spacing*.31;
            this.paint.box(stone,px+(axis?0:bias),y+h*.51,pz+(axis?bias:0),
              axis?.0011:.0015,h*.92,axis?.0015:.0011);
          }
        }
      }
    }
  }

  base(b,roof,stone) {
    const {x,z,w,d}=b;
    this.paint.box(roof,x,.0017,z,w+.010,.0031,d+.010);
    this.paint.box(stone,x,.0024,z+d*.51,w+.005,.0015,.003);
    castFootprint(this.shadows,this.shadowStrength,x,z,w,d,b.h+.008);
  }

  rooftop(b,x,z,w,d,y,roof,stone,waterTower) {
    const paint=this.paint, random=this.random;
    paint.box(0x39434b,x-w*.18,y+.0018,z+d*.18,w*.26,.0036,d*.32);
    for(const side of [-1,1]) {
      paint.box(stone,x+side*w*.47,y+.001,z,.0017,.002,d);
      paint.box(stone,x,y+.001,z+side*d*.47,w,.002,.0017);
      paint.box(0x2f3c47,x+side*w*.19,y+.002,z-d*.17,w*.19,.0035,d*.15);
      if(random()>.45) this.atlas.pane(b.id,random(),x+side*w*.19,y+.004,z-d*.17,
        w*.14,0,0,0,0,d*.10);
    }
    if(waterTower){
      this.waterTower(x+w*.23,y,z+d*.21,Math.min(.008,w*.19));
    } else {
      paint.box(roof,x+w*.16,y+.003,z+d*.16,w*.22,.006,d*.20);
      paint.box(0x777976,x+w*.16,y+.0065,z+d*.16,w*.24,.0016,d*.21);
    }
    if(b.id%4===1){
      paint.stamp(TANK,0x797c78,x-w*.17,y+.0065,z+d*.20,.0028,.013,.0028);
      this.vents.push([x-w*.17,y+.013,z+d*.20]);
    }
  }

  waterTower(x,y,z,diameter) {
    for(const i of [-1,1]) for(const j of [-1,1]){
      this.paint.box(0x353c40,x+i*diameter*.32,y+.003,z+j*diameter*.32,.0011,.006,.0011);
    }
    this.paint.stamp(TANK,0x776554,x,y+.009,z,diameter,.0068,diameter);
    this.paint.stamp(CAP,0xb6c7dc,x,y+.0135,z,diameter,.0032,diameter);
    this.paint.stamp(TANK,0x49494a,x,y+.0076,z,diameter*1.025,.00066,diameter*1.025);
  }

  building(x,z,w,d,h,type) {
    const b=this.record(x,z,w,d,h,type);
    const idx=b.id%GRAVEL.length, mod=b.id%WALLS.length;
    const roof=GRAVEL[idx], wall=WALLS[mod], stone=STONE[mod];
    this.base(b,0x454850,0x6e6b64);
    if(type==='brick'){
      this.volume(b,x,z,w,d,.003,h,roof,wall,stone);
      this.rooftop(b,x,z,w,d,h+.0043,roof,stone,b.id%3===1);
      return b;
    }

    let y=.003;
    const hero=type==='hero'||type==='clock';
    const tiers=type==='spire'?[.57,.25,.18]:[.51,.23,.16,.10];
    for(let i=0;i<tiers.length;i++){
      const height=h*tiers[i], ww=w*(1-i*(hero?.185:.207)), dd=d*(1-i*(hero?.179:.203));
      const metal=i===tiers.length-1;
      this.volume(b,x,z,ww,dd,y,height,metal?0x77756d:roof,wall,metal?0x8d806a:stone,true);
      y+=height;
      if(i<tiers.length-1){
        const ledge=height*.043+.001;
        const exposed=d*.075;
        for(const side of [-1,1]){
          for(let j=-2;j<=2;j++) this.atlas.pane(b.id,this.random(),x+j*ww*.12,y+.0023,
            z+side*(dd*.50-exposed*.55),ww*.049,0,0,0,0,Math.min(ledge,.0025));
        }
      }
    }
    if(type!=='clock'){
      const crown=w*.24;
      // Sculpted multi-tier Art Deco pinnacle crown + glowing golden lantern ring + beacon spire
      this.paint.box(0x6e7886,x,y+.004,z,crown*1.12,.008,crown*1.12);
      this.paint.stamp(TANK,0x7e8896,x,y+.010,z,crown*.92,.007,crown*.92);
      this.paint.stamp(CAP,b.id%2?BRONZE:0xc2b39c,x,y+.016,z,crown*.86,.008,crown*.86);
      this.paint.stamp(TANK,0xf0ce82,x,y+.025,z,.0014,hero?.025:.018,.0014,0,!hero);
      if (hero) {
        this.paint.stamp(TANK,0xffda80,x,y+.0095,z,crown*1.18,.0024,crown*1.18,0,false);
        this.paint.stamp(TANK,0xffeca8,x,y+.0150,z,crown*.74,.0020,crown*.74,0,false);
        this.paint.stamp(TANK,0xff6248,x,y+.0375,z,.0026,.0026,.0026,0,false);
      }
    }
    return b;
  }

  courtyard(x,z,w,d,h){
    const b=this.record(x,z,w,d,h,'courtyard');
    this.base(b,0x53605e,0x7f7968);
    this.paint.box(0x4b5754,x,.0034,z,w*.73,.0011,d*.72);
    for(const side of [-1,1]) {
      this.volume(b,x,z+side*d*.369,w,d*.260,.003,h,0x626264,0x585457,0x8c8171,true);
      this.volume(b,x+side*w*.380,z,w*.236,d*.48,.003,h*.84,0x535c63,0x53515a,0x7a756b);
      this.rooftop(b,x+side*w*.24,z+side*d*.366,w*.42,d*.26,h+.0045,0x59646a,0x80776a,side===1);
    }
    this.paint.stamp(TANK,0x766f61,x,.0051,z,.016,.0037,.016);
    this.paint.stamp(TANK,0x435f61,x,.0072,z,.011,.0011,.011);
  }

  station(x,z) {
    const b=this.record(x,z,.104,.112,.058,'station');
    this.base(b,0x494b52,0x857560);
    this.paint.box(0x5d5347,x,.0026,z+.039,.116,.0031,.061);
    this.paint.box(0x6d6150,x,.0041,z+.044,.099,.0015,.046);
    this.volume(b,x,z-.010,.100,.076,.003,.032,0x616973,0x645d54,0x948266,true);
    vaultedRoof(x,.036,z-.010,.082,.066,.022,this.paint,this.atlas,b.id,this.random);
    for(const side of [-1,1]){
      this.volume(b,x+side*.048,z-.010,.014,.074,.003,.040,0x68707a,0x686258,0x8f806c,true);
    }
    // Iconic Grand Central triple luminous arched golden facade windows facing the viewer
    for(const archX of [-.024, 0, .024]){
      this.atlas.pane(b.id, .96, x+archX, .019, z+.029, .016, 0, 0, 0, .024, 0);
      this.paint.box(0x4b4238, x+archX, .019, z+.030, .0014, .024, .0012);
    }
    for(let i=-3;i<=3;i++){
      const px=x+i*.012;
      this.paint.stamp(TANK,0xa89b82,px,.014,z+.031,.0026,.022,.0026);
      this.paint.box(0x5c4a35,px,.0064,z+.046,.0034,.0034,.0034);
      this.paint.box(GOLD,px,.0092,z+.046,.0022,.0020,.0022,0,false);
    }
    this.paint.box(0x948060,x,.033,z+.030,.084,.0030,.014);
  }

  clockCrown(b) {
    const root=new Group(), {x,z,h,w}=b, y=h+.004;
    root.position.set(x,y,z);
    const paint=new Brushwork(), radius=.0113;
    paint.box(0x7b766b,0,.005,0,.034,.011,.032);
    paint.box(BRONZE,0,.010,0,.028,.003,.027);
    paint.stamp(TANK,0x536273,0,.015,0,.022,.008,.022);
    paint.stamp(CAP,0x938470,0,.023,0,.023,.013,.023);
    paint.stamp(TANK,0xafa28a,0,.034,0,.0013,.013,.0013);
    const face=new Group(), hour=new Group(), minute=new Group();
    // Face rises out of a sloped pediment and remains legible from the gallery camera.
    face.position.set(-.004,.019,.0164);
    face.scale.setScalar(1.35);
    face.quaternion.setFromAxisAngle(AXIS,-Math.PI*.255);
    const goldMaterial=new MeshBasicMaterial({color:CLOCK_GOLD});
    const ring=new Mesh(DISC,new MeshBasicMaterial({color:0xa38656}));
    ring.scale.setScalar(radius*1.17);
    const dial=new Mesh(DISC,goldMaterial);
    dial.scale.setScalar(radius);
    dial.position.z=.0003;
    const marks=new Group();
    const tickPaint=new MeshBasicMaterial({color:0x6b513b});
    const tickGeometry=new PlaneGeometry(1,1);
    for(let n=0;n<12;n++){
      const angle=n*Math.PI/6;
      const tick=new Mesh(tickGeometry,tickPaint);
      tick.position.set(Math.sin(angle)*radius*.81,Math.cos(angle)*radius*.81,.00060);
      tick.scale.set(n%3===0?.00105:.00068,.0016,1);
      tick.rotation.z=-angle;
      marks.add(tick);
    }
    const makeHand=(group,length,width)=>{
      const hand=new Brushwork();
      hand.box(0x352b28,0,length*.31,.00094,width,length,.00048,0,false);
      group.add(hand.mesh());
    };
    makeHand(hour,.0064,.00117);
    makeHand(minute,.0094,.00095);
    face.add(ring,dial,marks,hour,minute);
    root.add(paint.mesh(),face);
    b.volumes.push({x,z,w:w*.42,d:.035,y,h:.038});
    return {root,face,hour,minute,goldMaterial,building:b,pulsedAt:-30};
  }

  update(time) {
    this.windowUniforms.uTime.value=time;
    this.clock.hour.rotation.z=-1.19-time*.010;
    this.clock.minute.rotation.z=-5.0-time*.12;
    const age=time-this.clock.pulsedAt;
    const chime=Math.max(0,1-age/2.1)**2;
    this.clock.goldMaterial.color.set(CLOCK_GOLD).lerp(CLOCK_FLASH,chime*(.60+.40*Math.cos(age*14)));
  }

  toggle(building) {
    building.lit=!building.lit;
    this.states[building.id]=building.lit?255:0;
    this.texture.needsUpdate=true;
  }

  hit(ray, offset) {
    let best=null, distance=Infinity;
    // Check individual setbacks so the closest facade or roof receives the click.
    const box=this.pickBox;
    for (const b of this.buildings) {
      for(const {x,z,w,d,y,h} of b.volumes){
        box.min.set(x-w*.53+offset.x,y+offset.y,z-d*.53+offset.z);
        box.max.set(x+w*.53+offset.x,y+h+.0015+offset.y,z+d*.53+offset.z);
        if (!ray.intersectBox(box,this.pickPoint)) continue;
        const depth=ray.origin.distanceToSquared(this.pickPoint);
        if(depth>=distance) continue;
        best=b;
        distance=depth;
      }
    }
    return best;
  }
}

const CLOCK_FLASH=new Color(0xffe4a3);
