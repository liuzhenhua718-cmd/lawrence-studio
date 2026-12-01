import {
  AdditiveBlending, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
  DodecahedronGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  ShaderMaterial, SphereGeometry, Vector2, Vector3
} from 'three';
import { Brushwork, projectPoint } from '../systems/Brushwork.js';
import { Headlight } from '../systems/Headlight.js';
import { mulberry32, wrap } from '../utils/random.js';
import { riverCenter, riverWidth, roadDistance, roadZ, waterAt, winterZ, WINTER_PERIOD } from './auroraGeography.js';

// 6 cozy Nordic Christmas cabin clusters (verified clear of river, bridges & main road!)
const CABINS = [
  // Cluster 1: Central Christmas Tree Plaza village encircling [.215, .205]
  [.278, .135, .45, 1.24], [.298, .248, -.32, 1.04], [.142, .268, .38, .98],
  // Cluster 2: Lower-left & mid-left riverside hamlets
  [-.245, .248, -.42, 1.18], [-.302, .298, -.22, .88], [-.258, .028, .28, 1.02],
  // Cluster 3: Upper-left snowy pine hamlet (well north of bridge!)
  [-.282, -.168, -.35, 1.12], [-.348, -.118, -.52, .86],
  // Cluster 4: Upper-east aurora ridge hamlet & lower-east pine cottage
  [.172, -.345, -.28, 1.06], [.238, -.388, .36, .88], [.362, .358, -.44, 1.02],
  // Cluster 5: Lower & far-loop Nordic hamlets
  [-.328, .835, -.36, 1.08], [-.278, .795, -.28, .78],
  [.285, 1.922, .34, 1.14], [.340, 1.952, .18, .86]
];

const PLAZA_CENTER = [.215, .205];
const GOLD = 0xffe08a;
const SPILL = new Color(0xffb44c);
const ROCK = new DodecahedronGeometry(1,0);
const DISC = new CircleGeometry(1,14).rotateX(-Math.PI/2);
const PINE_POLE = new CylinderGeometry(.29,.48,1,7);
const CONE = new ConeGeometry(1,1,9);
const BALL = new SphereGeometry(1,8,6);
const WINDOW_LIT = new Color(GOLD);
const WINDOW_DARK = new Color(0x41494a);
const FLASH = new Color(0xfff4d6);

function roofGeometry(indices) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([
    -.5,0,-.5, .5,0,-.5, 0,1,-.5, -.5,0,.5, .5,0,.5, 0,1,.5
  ],3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const ROOF = roofGeometry([0,2,1,3,4,5,0,3,5,0,5,2,2,5,4,2,4,1]);
const ROOF_LIGHT = roofGeometry([0,2,1,3,4,5,0,3,5,0,5,2]);
const ROOF_SHADE = roofGeometry([2,5,4,2,4,1]);

function softShadow(w, d, opacity = .46) {
  const mesh = new Mesh(new PlaneGeometry(w, d), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
      varying vec2 vUv;
      void main(){
        float r=length((vUv-.5)*2.0);
        float a=pow(clamp(1.0-r,0.0,1.0),1.85)*${opacity.toFixed(2)};
        if(a<.004) discard;
        gl_FragColor=vec4(.055,.102,.205,a);
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

function glowPool(size, intensity = .52, color = SPILL) {
  const pool = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    uniforms: { uPulse: { value: 1 }, uGold: { value: color } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
      varying vec2 vUv; uniform float uPulse; uniform vec3 uGold;
      void main(){
        float r=length((vUv-.5)*2.0);
        if(r>=1.0) discard;
        float falloff=pow(clamp(1.0-r,0.0,1.0),2.7);
        float core=pow(clamp(1.0-r,0.0,1.0),5.5);
        vec3 col=mix(vec3(1.0,.56,.18), uGold, clamp(1.0-r*1.1,0.0,1.0));
        col=mix(col, vec3(1.0,.95,.78), core*.55);
        float a=(falloff*.72+core*.42)*${intensity.toFixed(2)}*uPulse;
        gl_FragColor=vec4(col*a, a);
      }
    `
  }));
  pool.rotation.x = -Math.PI/2;
  pool.renderOrder = 5;
  return pool;
}

function cabin(parent,x,z,yaw,size,index) {
  const anchor = new Group(), root = new Group(), paint = new Brushwork();
  root.scale.setScalar(size);
  root.rotation.y = yaw;
  paint.box(0x5a3e2e,0,.0085,0,.034,.017,.025);
  paint.box(0x8e6144,0,.0135,0,.033,.005,.0255);
  paint.box(0x755946,0,.0035,0,.036,.004,.0265);
  for (let row = 0; row < 4; row++) {
    paint.box(0x422f26,0,.0052+row*.0028,0,.035,.0006,.026);
  }
  paint.stamp(ROOF,0x49413c,0,.0165,0,.042,.014,.030);
  paint.stamp(ROOF_LIGHT,0xe6eff8,0,.0188,-.0003,.042,.0165,.0305,0,false);
  paint.stamp(ROOF_SHADE,0x8aa4c4,0,.0188,-.0003,.042,.0165,.0305,0,false);
  paint.box(0xe8f0f7,0,.0352,0,.0030,.0018,.029);
  paint.box(0x635554,.008,.027,-.006,.0040,.018,.0042);
  paint.box(0xb6c4d1,.008,.036,-.006,.0052,.0018,.0054);
  // Door + restrained Nordic crimson Christmas wreath dot
  paint.box(0x3c2b22,0,.0075,.0130,.0065,.011,.0012);
  paint.stamp(BALL,0x274d3d,0,.0092,.0138,.0020,.0020,.0009,0,false);
  paint.stamp(BALL,0xc23535,0,.0092,.0141,.0010,.0010,.0007,0,false);
  paint.box(0x8e806a,0,.0016,.017,.011,.0030,.009);

  // Outdoor mini Christmas tree & tiny restrained gift boxes beside cabin
  paint.stamp(CONE,0x244943,-.022,.008,.011,.0055,.014,.0055,0);
  paint.stamp(CONE,0xdeebf2,-.022,.0115,.011,.0038,.0075,.0038,0,false);
  paint.box(0xb53434,-.017,.0016,.016,.0024,.0024,.0024,.3);
  paint.box(0xe2b75b,-.014,.0014,.0175,.0020,.0020,.0020,-.2);

  // Cute miniature snowman beside alternating cabins
  if (index % 3 === 0) {
    paint.stamp(BALL,0xf2f6fa,.021,.0026,.014,.0028,.0028,.0028,0,false);
    paint.stamp(BALL,0xf8fbff,.021,.0062,.014,.0020,.0020,.0020,0,false);
    paint.box(0xb53434,.021,.0046,.014,.0038,.0008,.0038,.2); // tiny crimson scarf
    paint.box(0x282d34,.021,.0084,.014,.0026,.0016,.0026,0); // tiny dark hat
  }

  const windows = new Brushwork();
  for (const side of [-1,1]) {
    for (const wx of [-.010,.010]) {
      paint.box(0x3c2e24,wx,.0095,side*.0129,.0080,.0082,.0012);
      windows.box(0xffffff,wx,.0095,side*.0138,.0062,.0060,.0012,0,false);
      paint.box(0x6e513e,wx,.0095,side*.0145,.00075,.0060,.0006);
      paint.box(0x6e513e,wx,.0095,side*.0145,.0062,.00075,.0006);
    }
  }
  // Warm gable-end attic window so cabins glow from every viewing angle
  for (const gx of [-1, 1]) {
    windows.box(0xffffff,gx*.0175,.0115,0,.0012,.0058,.0058,0,false);
  }
  // Warm fairy-light garland beads along porch eave & outdoor mini-tree
  for (const fx of [-.015, -.009, -.003, .003, .009, .015]) {
    windows.stamp(BALL,0xffe49c,fx,.0152,.0142,.0010,.0010,.0010,0,false);
  }
  windows.stamp(BALL,0xffe49c,-.022,.0158,.011,.0014,.0014,.0014,0,false);
  windows.stamp(BALL,0xffd073,-.020,.0085,.014,.0011,.0011,.0011,0,false);
  paint.stamp(BALL,0xc83030,-.024,.0105,.012,.0011,.0011,.0011,0,false);

  const windowMaterial = new MeshBasicMaterial({ color: GOLD });
  root.add(paint.mesh(),windows.mesh(windowMaterial));
  // Soft feathered twilight shadow cast cleanly to SE (never opaque brown disc!)
  const shade = softShadow(.068*size, .052*size, .46);
  shade.position.set(.016*size, .0013, .020*size);
  shade.rotation.z = -.45;
  anchor.add(shade, root);
  const pool = glowPool(.155, .48);
  pool.position.set(0,.0018,.014);
  root.add(pool);
  parent.add(anchor);
  return { anchor, x, z, size, windowMaterial, pool, target: 1, glow: 1, screen: new Vector2(),
    chimney: [x+size*(.008*Math.cos(yaw)-.006*Math.sin(yaw)),.038*size,
      z+size*(-.008*Math.sin(yaw)-.006*Math.cos(yaw))] };
}

function heroChristmasPlaza(parent) {
  const root = new Group();
  const paint = new Brushwork();
  const bulbs = new Brushwork();

  // Soft feathered twilight shadow cast cleanly to SE (never opaque disc!)
  const treeShade = softShadow(.088, .072, .48);
  treeShade.position.set(.026, .0014, .034);
  treeShade.rotation.z = -.45;

  // Tall 6-tier sculpted snow-frosted Nordic spruce spire
  const tiers = [
    [0,.025,.038,.038], [0,.048,.032,.034], [0,.069,.026,.030],
    [0,.088,.020,.026], [0,.105,.014,.022], [0,.119,.0085,.018]
  ];
  for (const [tx, ty, r, h] of tiers) {
    paint.stamp(CONE,0x183c34,tx,ty,0,r,h,r,0);
    paint.stamp(CONE,0x245244,tx,ty+.002,0,r*.92,h*.85,r*.92,.5);
    paint.stamp(CONE,0xd6e6f5,tx-.0018,ty+.0068,-.0018,r*.74,h*.42,r*.74,0,false);
  }

  // Spiral warm-gold fairy lights + festive deep-crimson ornaments
  for (let i = 0; i < 48; i++) {
    const t = i / 47;
    const angle = i * 1.32;
    const radius = .036 * (1 - t * .78);
    const y = .018 + t * .108;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    if (i % 4 === 0) {
      paint.stamp(BALL,0xd22e2e,bx,y,bz,.0027,.0027,.0027,0,false);
    } else {
      bulbs.stamp(BALL,0xffea9c,bx,y,bz,.0025,.0025,.0025,0,false);
    }
  }
  // Radiant golden star topper
  bulbs.stamp(BALL,0xfffbe0,0,.134,0,.0066,.0066,.0066,0,false);

  // Miniature gift boxes tucked around the tree base
  const gifts = [
    [-.022,.020,0xc82d2d,.0058], [.024,.018,0xf0c258,.0052], [-.018,-.022,0x2a6656,.0050],
    [.020,-.020,0xc82d2d,.0048], [.002,.028,0xf2e4cc,.0050], [-.028,-.004,0xf0c258,.0046],
    [.028,.002,0xc82d2d,.0046], [-.008,.025,0x2a6656,.0044]
  ];
  for (const [gx, gz, col, s] of gifts) {
    paint.box(col,gx,s*.55,gz,s,s,s,gx*18);
  }

  // Charming Nordic red postbox & miniature snowman at the plaza entrance
  paint.box(0xc42c2c,.056,.0075,.038,.0058,.015,.0058,.2);
  paint.box(0xe6f0fa,.056,.0155,.038,.0065,.0022,.0065,.2);
  paint.stamp(BALL,0xedf4fb,-.046,.0040,.042,.0042,.0042,.0042,0,false);
  paint.stamp(BALL,0xf6fbff,-.046,.0092,.042,.0030,.0030,.0030,0,false);
  paint.box(0xc42c2c,-.046,.0070,.042,.0054,.0012,.0054,.2);

  // Circular Nordic wooden fence posts, warm perimeter lantern ring & radiating fairy-light catenary garlands
  const posts = 18;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    if (Math.abs(a - Math.PI * .5) < .42) continue;
    const px = Math.cos(a) * .066, pz = Math.sin(a) * .066;
    paint.stamp(PINE_POLE,0x6a4e3b,px,.006,pz,.0022,.012,.0022,0);
    if (i % 3 === 0) {
      bulbs.stamp(BALL,0xffe492,px,.0135,pz,.0022,.0022,.0022,0,false);
      // Catenary fairy-light string from upper tree down to perimeter lantern post
      for (let s = 1; s <= 4; s++) {
        const u = s / 5;
        const sag = Math.sin(u * Math.PI) * .014;
        bulbs.stamp(BALL,0xffe69c,px*u,.092*(1-u)+.014*u-sag,pz*u,.0013,.0013,.0013,0,false);
      }
    }
  }

  const bulbMaterial = new MeshBasicMaterial({ color: 0xffecaa });
  const pool = glowPool(.275, .64, new Color(0xffb84e));
  pool.position.set(0,.0020,0);
  root.add(treeShade, paint.mesh(), bulbs.mesh(bulbMaterial), pool);
  parent.add(root);
  return { root, x: PLAZA_CENTER[0], z: PLAZA_CENTER[1], bulbMaterial, pool, twinkleAt: -10, screen: new Vector2() };
}

function bridge(parent,row) {
  const paint = new Brushwork();
  const lamps = new Brushwork();
  let start = null, end = null;
  for (let x = -.35; x <= .36; x+=.001) {
    const z=roadZ(x,row);
    if (Math.abs(x-riverCenter(z))<riverWidth(z)+.016) {
      start ??= x;
      end=x;
    }
  }
  const x0=(start+end)*.5, z0=roadZ(x0,row);
  const span=end-start, count=Math.ceil(span/.0030);
  const lampPositions = [];
  for (let i=0;i<count;i++) {
    const x=start+(i+.5)*span/count, z=roadZ(x,row)-z0;
    const yaw=-Math.atan2(roadZ(x+.001,row)-roadZ(x-.001,row),.002);
    paint.box(0x6b819b,x-x0+.006,.00125,z+.009,span/count*1.10,.0016,.024,yaw);
    paint.box([0x7f6755,0x927c67,0xa28c76,0x96826e][i%4],x-x0,.004,z,
      span/count*1.22,.005,.023,yaw);
    for (const side of [-1,1]) {
      paint.box(0x554439,x-x0,.0108,z+side*.011,span/count*1.16,.002,.0022,yaw);
      paint.box(0xd4dfe8,x-x0,.012,z+side*.011,span/count*1.19,.0008,.0021,yaw);
      if (i%7===0) paint.box(0x735b4c,x-x0,.0056,z+side*.011,.0021,.009,.0023,yaw);
    }
    // Add warm golden bridge lanterns + festive golden railing string lights
    if (i === Math.floor(count * .25) || i === Math.floor(count * .75)) {
      for (const side of [-1, 1]) {
        paint.stamp(PINE_POLE,0x383e46,x-x0,.012,z+side*.0115,.0014,.014,.0014,0);
        lamps.stamp(BALL,0xffe49c,x-x0,.0195,z+side*.0115,.0019,.0019,.0019,0,false);
      }
      lampPositions.push([x - x0, z]);
    } else if (i % 4 === 0) {
      for (const side of [-1, 1]) {
        lamps.stamp(BALL,0xffdc82,x-x0,.0125,z+side*.0114,.0010,.0010,.0010,0,false);
      }
    }
  }
  // Tiny wooden village signpost at the eastern bridgehead
  paint.stamp(PINE_POLE,0x6c513e,end-x0+.014,.007,roadZ(end+.014,row)-z0+.016,.0015,.014,.0015,0);
  paint.box(0xd8c7aa,end-x0+.017,.012,roadZ(end+.014,row)-z0+.016,.009,.0026,.0014,.25);

  const group = new Group();
  group.add(paint.mesh(), lamps.mesh(new MeshBasicMaterial({ color: 0xffe49c })));
  for (const [lx, lz] of lampPositions) {
    const p = glowPool(.076, .58, new Color(0xffbe5c));
    p.position.set(lx, .0068, lz);
    group.add(p);
  }
  parent.add(group);
  return { mesh: group, x: x0, z: z0, start, end, row };
}

function roadLamps(parent) {
  const paint = new Brushwork();
  const bulbs = new Brushwork();
  const group = new Group();
  for (const row of [0, 1, 2]) {
    for (const x of [-.38, -.22, .16, .34]) {
      const z = roadZ(x, row);
      if (waterAt(x, z)) continue;
      const side = (x > 0 ? 1 : -1) * .017;
      paint.stamp(PINE_POLE,0x3c444f,x,.0085,z+side,.0012,.017,.0012,0);
      bulbs.stamp(BALL,0xffe396,x,.0175,z+side,.0016,.0016,.0016,0,false);
      const p = glowPool(.064, .46, new Color(0xffbc58));
      p.position.set(x, .0017, z + side);
      group.add(p);
    }
  }
  group.add(paint.mesh(), bulbs.mesh(new MeshBasicMaterial({ color: 0xffe396 })));
  parent.add(group);
  return { mesh: group, x: 0, z: 0 };
}

function snowCar(parent,row) {
  const root = new Group(), paint = new Brushwork(), bulb = new Brushwork(), tail = new Brushwork();
  paint.box(0x2e3b4a,0,.0041,0,.0098,.0052,.020);
  paint.box(0xe2e8ec,0,.0066,-.0057,.0096,.003,.009);
  paint.box(0x3a5468,0,.0083,.0014,.0087,.0048,.008);
  paint.box(0xe6edf2,0,.0108,.002,.0086,.0017,.0061);
  paint.box(0x222b38,0,.0042,-.010,.0078,.0014,.002);
  for (const side of [-1,1]) {
    for (const z of [-.0065,.0065]) paint.box(0x2d353d,side*.0049,.0031,z,.0024,.0048,.0038);
    bulb.box(0xffffff,side*.0037,.0061,-.0101,.0019,.0015,.0013);
    tail.box(0xff4242,side*.0036,.0058,.0102,.0018,.0014,.0012);
  }
  const glass = new MeshBasicMaterial({ color: GOLD });
  const tailMat = new MeshBasicMaterial({ color: 0xe63939 });
  const beam = new Headlight({color:0xffedc4});
  beam.position.y = .0022;
  beam.position.z -= .009;
  root.add(paint.mesh(),bulb.mesh(glass),tail.mesh(tailMat),beam);
  parent.add(root);
  return { root, row, glass, beam, screen: new Vector2() };
}

function deer(parent) {
  const paint = new Brushwork();
  const random = mulberry32(217);
  const baseX=-.302, baseZ=.308;
  for (let i=0;i<3;i++) {
    const x=-i*.013, z=(i%2)*.012-i*.008;
    paint.stamp(ROCK,0x655c57,x,.006,z,.0022,.0021,.0045,.36);
    paint.stamp(ROCK,0x78685c,x-.0012,.0084,z-.0032,.0013,.0028,.0026,.31);
    paint.stamp(ROCK,0x655950,x-.0017,.0105,z-.0052,.0011,.0012,.0015);
    for(const side of [-1,1]){
      for(const leg of [-1,1]) paint.box(0x564b48,x+side*.00125,.0025,z+leg*.0027,.00065,.005,.00068);
      paint.box(0x6d6158,x-.0013+side*.0006,.0115,z-.0049,.0013,.0008,.00083,side*.50);
    }
  }
  for(let i=0;i<34;i++){
    const t=i/33;
    paint.stamp(DISC,0x7e94ac,.009-t*.079+(i%2)*.0035,.0011,
      -.006+t*.037+t*t*.020+(random()-.5)*.004,.0012,1,.0017,.59,false);
  }
  const mesh=paint.mesh();
  parent.add(mesh);
  return { mesh,x:baseX,z:baseZ };
}

function scree(parent) {
  const random=mulberry32(7331);
  const patches=[];
  for (let section=0; section<18;section++) {
    const paint=new Brushwork();
    const z=-.64+section*.15;
    for (let i=0;i<13;i++){
      const pz=z+(random()-.5)*.14;
      const side=i%2===0?1:-1;
      const x=riverCenter(pz)+side*(riverWidth(pz)+.008+random()**2*.14);
      if (waterAt(x,pz) || Math.abs(roadDistance(x,pz))<.026 ||
          Math.hypot(x-PLAZA_CENTER[0], pz-PLAZA_CENTER[1]) < .07 ||
          CABINS.some(([cx,cz]) => Math.hypot(x-cx,pz-cz)<.038)) continue;
      const size=.0015+random()**1.9*.0054, yaw=random()*6.3;
      paint.stamp(ROCK,[0x5b6e7d,0x738492,0x4c6070][i%3],x,size*.33,pz-z,size,size*.70,size*.81,yaw);
      paint.stamp(ROCK,0xc2d3df,x-size*.11,size*.70,pz-z-size*.14,size*.67,size*.37,size*.64,yaw);
    }
    const mesh=paint.mesh();
    parent.add(mesh);
    patches.push({ mesh,x:0,z });
  }
  return patches;
}

function floeGeometry(seed) {
  const random=mulberry32(seed), vertices=[], indices=[];
  const n=5+seed%3, perimeter=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2;
    const radius=.75+random()*.25;
    perimeter.push([Math.cos(a)*radius,Math.sin(a)*radius]);
  }
  for(const level of [-.41,.5]){
    for(const [x,z] of perimeter) vertices.push(x,level,z);
  }
  vertices.push(.06,.68,-.08);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    indices.push(i,i+n,j,j,i+n,j+n,2*n,j+n,i+n);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function iceFloes(parent, quality) {
  const random=mulberry32(82037);
  return Array.from({length:Math.round(72*quality.detail)},(_,i)=>{
    const z=random()*WINTER_PERIOD, x=(random()-.5)*1.50;
    const paint=new Brushwork(), yaw=random()*6.283;
    const size=.0024+random()**2*.012;
    const shape=floeGeometry(i+8);
    paint.stamp(shape,0x648aa3,0,0,0,size,.0017,size*.69,0);
    paint.stamp(shape,[0xb2cde0,0xd0e2ed,0x9ec1d6][i%3],0,.0009,0,size*.87,.0012,size*.60,0);
    shape.dispose();
    const mesh=paint.mesh();
    parent.add(mesh);
    return { mesh,x,z,yaw,phase:random()*6.283,speed:.003+random()*.005 };
  });
}

export class AuroraDetails {
  constructor(scene, quality) {
    this.homes = CABINS.map((args, i)=>cabin(scene,...args, i));
    this.plaza = heroChristmasPlaza(scene);
    this.bridges=[0,1,2].map((row)=>bridge(scene,row));
    this.cars=[0,1,2].map((row)=>snowCar(scene,row));
    this.fixed=[...this.bridges, roadLamps(scene), ...scree(scene), deer(scene)];
    this.floes=iceFloes(scene,quality);
    this.point=new Vector3();
    const posts = new Brushwork();
    for (const side of [-1,1]) {
      posts.stamp(PINE_POLE,0x936c56,-.002*side,.003,.017,.0022,.006,.0022,0);
    }
    this.homes.forEach(({ anchor })=>anchor.children[1].add(posts.mesh()));
  }

  update(time, dt, scroll, camera) {
    for (const {mesh,x,z} of this.fixed) mesh.position.set(x,0,winterZ(z,scroll));

    // Update Hero Central Christmas Tree Plaza with subtle breathing twinkle + click shimmer
    const pz = winterZ(this.plaza.z, scroll);
    this.plaza.root.position.set(this.plaza.x, 0, pz);
    this.plaza.root.visible = Math.abs(pz) < .62;
    const age = time - this.plaza.twinkleAt;
    const boost = age >= 0 && age < 2.4 ? Math.sin((age / 2.4) * Math.PI) * .55 : 0;
    const pulse = .92 + .08 * Math.sin(time * 2.6) + boost;
    this.plaza.pool.material.uniforms.uPulse.value = pulse;
    this.plaza.bulbMaterial.color.setHex(0xffe08a).lerp(FLASH, Math.min(1, boost * 1.4));
    projectPoint(this.point.set(this.plaza.x, .035, pz), camera, this.plaza.screen);

    for (const home of this.homes) {
      const z=winterZ(home.z,scroll);
      home.anchor.position.set(home.x,0,z);
      home.anchor.visible=Math.abs(z)<.60;
      home.glow+=(home.target-home.glow)*(dt===0 ? 1 : 1-Math.exp(-dt*8.5));
      home.windowMaterial.color.copy(WINDOW_DARK).lerp(WINDOW_LIT,home.glow);
      home.pool.material.uniforms.uPulse.value=home.glow;
      projectPoint(this.point.set(home.x,.019*home.size,z),camera,home.screen);
    }
    for (const {mesh,x,z,yaw,phase,speed} of this.floes) {
      const from=z+time*speed;
      const y=winterZ(from,scroll);
      const offset=(x+.055*Math.sin(time*.32+phase))*riverWidth(from);
      mesh.position.set(riverCenter(from)+offset,.002,y);
      mesh.rotation.y=yaw+.25*Math.sin(time*.26+phase);
      mesh.visible=Math.abs(y)<.59;
    }
    for (const car of this.cars) {
      const direction=car.row%2 ? -1 : 1;
      const x=(wrap(.35+time*.040+car.row*.37,1.20)-.60)*direction;
      const z=winterZ(roadZ(x,car.row),scroll);
      const {start,end}=this.bridges[car.row];
      const y=x>start && x<end ? .0066 : .0008;
      const slope=(roadZ(x+.002,car.row)-roadZ(x-.002,car.row))/.004;
      car.root.position.set(x,y,z);
      car.root.rotation.y=Math.atan2(-direction,-slope*direction);
      car.root.visible=Math.abs(z)<.57 && Math.abs(x)<.55;
      const pulse=car.beam.update(time,.07);
      car.glass.color.copy(WINDOW_LIT).lerp(FLASH,pulse);
      projectPoint(this.point.set(x,y+.008,z),camera,car.screen);
    }
  }

  hit(screen) {
    if (this.plaza.root.visible && this.plaza.screen.distanceToSquared(screen) < .032 ** 2) return this.plaza;
    return this.cars.find((car)=>car.root.visible && car.screen.distanceToSquared(screen)<.018**2) ??
      this.homes.find((home)=>home.anchor.visible && home.screen.distanceToSquared(screen)<(.020*home.size)**2);
  }
}
