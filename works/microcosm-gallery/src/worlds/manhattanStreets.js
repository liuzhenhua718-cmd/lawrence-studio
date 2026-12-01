import {
  AdditiveBlending, BoxGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
  DodecahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry,
  Quaternion, Vector3
} from 'three';
import { Brushwork } from '../systems/Brushwork.js';
import { mulberry32 } from '../utils/random.js';
import { BRIDGE_Z, PARK, RAIL_Z, avenue, block, shore, street } from './manhattanGeography.js';

const TUNGSTEN=0xffd27a;
const BRONZE=0x907247;
const TOWER=new CylinderGeometry(.46,.52,1,8);
const CONE=new ConeGeometry(1,1,10);
const FOLIAGE=new DodecahedronGeometry(1,1);
const BASIN=new CircleGeometry(1,24).rotateX(-Math.PI/2);
const INLAY=new SphereGeometry(1,10,5);
const UP=new Vector3(0,1,0);

function ironSpan(paint,tint,a,b,w,d){
  const start=new Vector3(...a), end=new Vector3(...b);
  const dir=end.clone().sub(start);
  const length=dir.length();
  const turn=new Quaternion().setFromUnitVectors(UP,dir.normalize());
  const bar=new BoxGeometry(w,length,d).applyQuaternion(turn);
  const center=start.add(end).multiplyScalar(.5);
  paint.stamp(bar,tint,center.x,center.y,center.z);
  bar.dispose();
}

function lamp(paint,x,z,y=0,size=1){
  paint.stamp(TOWER,0x555150,x,y+.0038*size,z,.00125*size,.0076*size,.00125*size);
  paint.stamp(INLAY,TUNGSTEN,x,y+.0082*size,z,.0012*size,.00115*size,.0012*size,0,false);
  paint.box(0x625848,x,y+.0092*size,z,.0019*size,.0007*size,.0019*size);
}

function tree(paint,x,z,size,seed){
  paint.stamp(BASIN,0x1d2636,x+size*.36,.0032,z+size*.67,size*.88,1,size*1.1,-.6,false);
  paint.stamp(TOWER,0x5a4c3e,x,size*.48,z,.0014,size*.96,.0014);
  for(let n=0;n<4;n++){
    const angle=seed+n*2.399;
    paint.stamp(FOLIAGE,[0x324b44,0x3c584e,0x2b423d,0xb2c5db][n],
      x+Math.cos(angle)*size*.36,size*(1.02+n*.09),z+Math.sin(angle)*size*.34,
      size*.65,size*.65,size*.60,angle);
  }
}

function goldenGlow(size, intensity, color = [1.0, .64, .20], coreCol = [1.0, .94, .70]) {
  const pool = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
      varying vec2 vUv;
      void main(){
        float r=length((vUv-.5)*2.0);
        if(r>=1.0) discard;
        float falloff=pow(clamp(1.0-r,0.0,1.0),2.2);
        float core=pow(clamp(1.0-r,0.0,1.0),4.2);
        vec3 col=mix(vec3(${color.join(',')}), vec3(${coreCol.join(',')}), core*.78);
        float a=(falloff*.82+core*.58)*${intensity.toFixed(2)};
        gl_FragColor=vec4(col*a, a);
      }
    `
  }));
  pool.rotation.x = -Math.PI / 2;
  pool.renderOrder = 6;
  return pool;
}

function park(paint,random,parent){
  const [x,z]=block(...PARK);
  // Crisp snowy Rockefeller-style Christmas Plaza at the glowing golden heart of Midnight Manhattan
  paint.box(0x52657e,x,.002,z,.112,.0036,.120);
  paint.box(0x889eb8,x,.0042,z,.102,.0018,.110);
  paint.box(0xaec2da,x,.0052,z,.016,.0007,.108,0,false);
  paint.box(0xaec2da,x,.0052,z,.100,.0007,.012,0,false);
  paint.stamp(BASIN,0xbcd0e6,x,.0060,z,.031,1,.031,0,false);
  paint.stamp(TOWER,0x6a5544,x,.0078,z,.015,.0044,.015);

  // Towering 7-tier Rockefeller Christmas Tree — radiant golden & crimson centerpiece
  const bulbs = new Brushwork();
  const tiers = [
    [.024,.035,.032], [.043,.030,.029], [.060,.025,.026],
    [.076,.020,.023], [.090,.015,.020], [.102,.010,.017], [.112,.0060,.014]
  ];
  for (const [ty, r, h] of tiers) {
    paint.stamp(CONE,0x14382c,x,ty,z,r,h,r,0);
    paint.stamp(CONE,0x1f4e3e,x,ty+.0015,z,r*.92,h*.85,r*.92,.5);
    paint.stamp(CONE,0xcbe0f5,x-.0012,ty+.0056,z-.0012,r*.70,h*.38,r*.70,0,false);
  }
  for (let i = 0; i < 62; i++) {
    const t = i / 61;
    const angle = i * 1.28;
    const radius = .033 * (1 - t * .80);
    const by = .016 + t * .100;
    const bx = x + Math.cos(angle) * radius;
    const bz = z + Math.sin(angle) * radius;
    if (i % 4 === 0) {
      paint.stamp(INLAY,0xd42c2c,bx,by,bz,.0024,.0024,.0024,0,false);
    } else {
      bulbs.stamp(INLAY,0xffea9c,bx,by,bz,.0022,.0022,.0022,0,false);
    }
  }
  // Radiant golden Christmas star atop the Manhattan tree
  bulbs.stamp(INLAY,0xfffbe0,x,.125,z,.0066,.0066,.0066,0,false);

  // Festive holiday gift stacks around tree base
  for (const [gx, gz, col, s] of [
    [-.020,.018,0xc82b2b,.0054], [.022,.016,0xf2c45e,.0048], [-.016,-.020,0x255e4c,.0046], [.018,-.018,0xc82b2b,.0045]
  ]) {
    paint.box(col,x+gx,.006+s*.5,z+gz,s,s,s,gx*22,false);
  }

  // Corner snowy planters, warm plaza lamps & miniature holiday trees
  for(const side of [-1,1]){
    for(const end of [-1,1]) {
      const bedX=x+side*.035, bedZ=z+end*.036;
      paint.box(0x6e839e,bedX,.0056,bedZ,.022,.0014,.024);
      for(let i=0;i<4;i++) tree(paint,bedX+(random()-.5)*.014,bedZ+(random()-.5)*.017,
        .0036+random()*.0018,random()*7);
      lamp(paint,x+side*.023,z+end*.039,.005,1.30);
      lamp(paint,x+side*.041,z+end*.015,.005,1.20);
    }
  }

  // Radiant golden additive light pools: Rockefeller plaza + Grand Central facade + Clock Tower base
  const pool = goldenGlow(.34, 1.05);
  pool.position.set(x, .0070, z);
  const [sx, sz] = block(2, 2);
  const stationPool = goldenGlow(.22, .72);
  stationPool.position.set(sx, .0072, sz + .035);
  const [cx, cz] = block(4, 3);
  const clockPool = goldenGlow(.20, .64);
  clockPool.position.set(cx, .0072, cz + .030);
  parent.add(bulbs.mesh(new MeshBasicMaterial({ color: 0xffecaa })), pool, stationPool, clockPool);
}

function waterfront(paint,random){
  for(let i=0;i<70;i++){
    const z=-.60+i*.0175, x=shore(z);
    const yaw=-Math.atan2(.0175,shore(z+.00875)-shore(z-.00875))+Math.PI/2;
    paint.box([0x56616a,0x4e595f,0x656b68][i%3],x,.00165,z,.006,.0033,.0188,yaw);
    if(i%2===0 && Math.abs(z-BRIDGE_Z)>.041) lamp(paint,x+.016,z,.002,.93);
    if(i%3===0 && Math.abs(z-BRIDGE_Z)>.041 && Math.abs(z-RAIL_Z)>.026){
      tree(paint,x+.034,z,.004+random()*.002,random()*7);
    }
  }
  for(const [z,l,w] of [[-.395,.078,.027],[-.293,.050,.020],[.278,.071,.034],[.417,.098,.029]]){
    const bank=shore(z);
    const x=bank-l*.50+.003;
    paint.box(0x2e3138,x+.006,.0018,z+.006,l+.012,.0034,w);
    paint.box(0x525255,x,.003,z,l,.0043,w);
    for(let i=0;i<l/.004;i++) {
      paint.box(i%2?0x696254:0x605b52,bank-i*.004,.0054,z,.00335,.001,w*.95);
    }
    for(const side of [-1,1]) {
      lamp(paint,bank-l+.007,z+side*w*.34,.005,.70);
      for(let i=0;i<4;i++) paint.box(0x454a49,bank-i*l*.25,.0071,z+side*w*.47,.002,.005,.002);
    }
  }
}

function roadBridge(paint){
  const end=-.171, start=-.637, z=BRIDGE_Z, d=.031;
  const center=(start+end)*.5;
  paint.box(0x283039,center+.011,.00072,z+.014,end-start,.0014,d*.86);
  paint.box(0x252f38,center,.009,z,end-start,.010,d);
  paint.box(0x454d50,center,.0144,z,end-start,.0015,d*.85);
  for(const [a,b] of [[-.604,-.434],[-.434,-.251]]){
    const n=14, span=b-a, rise=.043;
    const arch=(i)=>.016+rise*Math.sin(Math.PI*i/n);
    for(const side of [-1,1]){
      const pz=z+side*d*.49;
      for(let i=0;i<n;i++){
        const x=a+i*span/n, next=x+span/n;
        ironSpan(paint,0x79858b,[x,arch(i),pz],[next,arch(i+1),pz],.0030,.0030);
        if(i%2===0 && i>0){
          ironSpan(paint,0x485c67,[x,.015,pz],[x,arch(i),pz],.0014,.0019);
        }
        if(i%2===0) ironSpan(paint,0x596b74,[x,arch(i),z-d*.46],[x,arch(i),z+d*.46],.0020,.0017);
      }
      paint.box(0x5f737e,(a+b)*.5,.016,pz,span,.0021,.002);
    }
    paint.box(0x777573,b,.009,z,.010,.018,d+.012);
    lamp(paint,b,z+d*.49,.016,1.07);
    lamp(paint,b,z-d*.49,.016,1.07);
  }
  for(let i=0;i<19;i++){
    const x=start+.018+i*.023;
    paint.box(0x9b8d6f,x,.0154,z,.008,.00038,.0006);
  }
}

function elTrack(paint){
  const start=-.92,end=.92, z=RAIL_Z, width=.024;
  const center=(start+end)*.5;
  paint.box(0x2a3036,center,.0275,z,end-start,.0048,width);
  for (let i=0;i<240;i++){
    const x=start+.005+i*.0076;
    paint.box(i%3===0?0x66645d:0x514f47,x,.030,z,.0026,.0017,width*.94);
    if(i%7===0){
      for(const side of [-1,1]){
        paint.box(0x596169,x,.014,z+side*.0092,.0042,.028,.0036);
      }
      paint.box(0x43505a,x,.0225,z,.0052,.004,width*1.26);
    }
  }
  for(const side of [-1,1]){
    paint.box(0x8c8980,center,.031,z+side*.0056,end-start,.0010,.0012);
    paint.box(0x877653,center,.031,z+side*.0112,end-start,.00125,.0013);
    paint.box(0xb29a74,center,.0319,z+side*.0056,end-start,.00070,.00062,0,false);
  }
  const stationX=block(3,3)[0];
  paint.box(0x77715d,stationX,.0305,z-.016,.132,.0052,.009);
  paint.box(0xb39a73,stationX,.0337,z-.013,.132,.0014,.0014);
  for(let i=-3;i<=3;i++) lamp(paint,stationX+i*.016,z-.017,.033,1.08);
}

export function manhattanStreets(parent){
  const paint=new Brushwork(), random=mulberry32(39203);
  park(paint,random,parent);
  elTrack(paint);
  for(let i=0;i<8;i++){
    for(let j=-12;j<20;j++){
      const z=j*.042+.004, x=avenue(i);
      if(Math.abs(z-RAIL_Z)>.018) lamp(paint,x+(j%2===0?1:-1)*.017,z);
    }
  }
  for(let i=0;i<8;i++){
    for(let j=-14;j<18;j++){
      const x=j*.044;
      if(i!==4) lamp(paint,x,street(i)+(j%2===0?1:-1)*.013);
    }
  }
  parent.add(paint.mesh());
}
