import {
  BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector2, Vector3
} from 'three';
import { wrap } from '../utils/random.js';
import { bridgeSpan, FARMS, groundZ, roadHeight } from './autumnGeography.js';

function shadow(width, length, opacity = .43) {
  const mesh = new Mesh(new PlaneGeometry(width, length), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uOpacity: { value: opacity } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uOpacity;
      void main(){
        vec2 p=abs(vUv-.5);
        float a=1.0-smoothstep(.25,.495,max(p.x,p.y));
        gl_FragColor=vec4(.075,.045,.030,a*uOpacity);
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

function ridgeGeometry() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    -.5,0,-.5, .5,0,-.5, 0,.62,-.5,
    -.5,0,.5, .5,0,.5, 0,.62,.5
  ], 3));
  geometry.setIndex([0,2,1,3,4,5,0,3,5,0,5,2,2,5,4,2,4,1]);
  geometry.computeVertexNormals();
  return geometry;
}

export class AutumnLife {
  constructor(scene) {
    this.box = new BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.farms = FARMS.map(([x,y,yaw,size]) => this.farm(scene,x,y,yaw,size * 1.2));
    this.bridges = [0,1,2].map((row) => this.bridge(scene, row));
    this.cars = [0,1,2].map((row) => this.car(scene, row));
    this.tractor = this.makeTractor(scene);
    this.projection = new Vector3();
    this.chimneys = this.farms.filter((farm) => farm.size > .8).map(({ x,y,yaw,size }) =>
      [x + .007 * Math.cos(yaw) * size, y - .007 * Math.sin(yaw) * size, .030 * size]);
    this.birds = this.makeBirds(scene);
  }

  material(tint) {
    if (!this.materials.has(tint)) {
      this.materials.set(tint, new MeshStandardMaterial({ color: tint, roughness: .88 }));
    }
    return this.materials.get(tint);
  }

  piece(root, tint, x, y, z, w, h, l) {
    const mesh = new Mesh(this.box, this.material(tint));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, l);
    root.add(mesh);
    return mesh;
  }

  farm(scene, x, y, yaw, size) {
    const anchor = new Group();
    const root = new Group();
    const shade = shadow(.053 * size, .044 * size);
    shade.position.set(.008 * size, .0013, .010 * size);
    anchor.add(shade, root);
    root.scale.setScalar(size);
    root.rotation.y = yaw;
    this.piece(root,0xe9dfc5, 0,.007,0, .033,.014,.022);
    this.piece(root,0x9c7860, 0,.0013,0, .034,.0026,.023);
    const roofGeometry = ridgeGeometry();
    roofGeometry.computeVertexNormals();
    const roof = new Mesh(roofGeometry, this.material(size > .95 ? 0xa64b38 : 0x93503c));
    roof.material.side = DoubleSide;
    roof.position.y = .014;
    roof.scale.set(.037,.015,.027);
    root.add(roof);

    // Folded ridge flashing and alternating raised tile seams in the clay.
    this.piece(root,0xd39863, 0,.0236,0, .0016,.0012,.027);
    for (let j = -4; j <= 4; j++) {
      for (const side of [-1, 1]) {
        const seam = this.piece(root,j % 3 ? 0xae6546 : 0x945137,
          side*.009,.0191,j*.00285,.019,.00066,.00055);
        seam.rotation.z = -side*.46;
      }
    }
    this.piece(root,0x774b39,.007,.023,0,.0037,.013,.004);
    this.piece(root,0xb88c67,.007,.030,0,.0045,.0016,.0048);
    for (const wx of [-.011,.010]) {
      this.piece(root,0x69483a,wx,.008,.01125,.0047,.0047,.00064);
      this.piece(root,0xe8b677,wx,.008,.01168,.0030,.0032,.0003);
    }
    this.piece(root,0x657055,0,.004,.01125,.0045,.007,.0008);

    const yard = shadow(.071*size,.057*size,.27);
    yard.material.fragmentShader = yard.material.fragmentShader.replace('vec4(.075,.045,.030,a*uOpacity)',
      'vec4(.72,.43,.24,a*uOpacity)');
    yard.position.set(.005,.0011,.013*size);
    yard.rotation.z = yaw;
    this.piece(root,0xba8f69,0,.0014,.019,.014,.0014,.014);
    yard.renderOrder = 1;
    anchor.add(yard);
    scene.add(anchor);
    return { anchor, x, y, yaw, size };
  }

  bridge(scene, row) {
    const root = new Group();
    const [start, end] = bridgeSpan(row);
    const center = (start + end) / 2;
    const y = roadHeight(center,row);
    const length = end - start;
    const shade = shadow(length * 1.26, .042,.40);
    shade.position.set(.006,.00125,.011);
    root.add(shade);
    const planks = Math.ceil(length / .004);
    for (let i=0;i<planks;i++) {
      const dx=length/planks;
      const x=start+(i+.5)*dx;
      const deck = new Group();
      const slope=(roadHeight(x+.001,row)-roadHeight(x-.001,row))/.002;
      const span=dx*Math.hypot(1,slope);
      deck.position.set(x-center,0,roadHeight(x,row)-y);
      deck.rotation.y=-Math.atan(slope);
      this.piece(deck,0x715141,0,.0039,0,span*1.18,.006,.023);
      this.piece(deck,[0xa67e56,0xbe976c,0xb48b60,0xc19d76][(i*7+i%3)%4],
        0,.0071,0,span*.93,.0018,.0225);
      for (const side of [-1,1]) {
        this.piece(deck,0x704e3c,0,.012,side*.0105,span*1.18,.002,.0019);
        if (i%5===0) this.piece(deck,0xb28a63,0,.009,side*.0106,.0025,.008,.0022);
      }
      root.add(deck);
    }
    scene.add(root);
    return { root, center, y, length };
  }

  car(scene, row) {
    const root = new Group();
    const shade = shadow(.021,.027,.44);
    shade.position.set(.004,.0015,.004);
    root.add(shade);
    const paint = [0x466361,0x9b4f3b,0x534d5a][row];
    this.piece(root,paint,0,.004,0,.010,.006,.022);
    this.piece(root,paint,0,.008,.002,.008,.0047,.011);
    this.piece(root,0x405259,0,.008,-.0038,.0068,.0029,.0011);
    this.piece(root,0x516267,0,.0075,.0078,.0066,.0022,.0011);
    this.piece(root,0xc2ac87,0,.004,-.0114,.007,.0013,.001);
    for (const side of [-1,1]) {
      for (const z of [-.0068,.0074]) this.piece(root,0x383731,side*.005,.003,z,.0028,.0047,.0042);
    }
    const lights = [-1,1].map((side) => {
      const bulb = new Mesh(this.box, new MeshBasicMaterial({ color: 0xeace9f }));
      bulb.position.set(side*.0038,.0051,-.0113);
      bulb.scale.set(.0020,.0018,.0015);
      root.add(bulb);
      return bulb;
    });
    const beam = new Mesh(new PlaneGeometry(.045,.069), new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uFlash: { value: 0 } },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        uniform float uFlash;
        void main(){
          float t=vUv.y,x=vUv.x-.5;
          float width=.036+.18*t;
          float a=exp(-pow((abs(x)-.084)/width,2.))*(1.0-smoothstep(.0,.95,t));
          gl_FragColor=vec4(1.0,.86,.57,a*uFlash*.79);
        }
      `
    }));
    beam.rotation.x=-Math.PI/2;
    beam.position.set(0,.0085,-.045);
    beam.renderOrder=7;
    beam.visible=false;
    root.add(beam);
    scene.add(root);
    return { root, lights, beam, shade, row, flashedAt: -10, screen: new Vector2(-1,-1) };
  }

  makeTractor(scene) {
    const root = new Group();
    const shade = shadow(.026,.027,.44);
    shade.position.set(.005,.0015,.005);
    root.add(shade);
    this.piece(root,0x9b4d35,0,.006,-.002,.0075,.006,.017);
    this.piece(root,0x614733,0,.005,.009,.013,.0035,.003);
    this.piece(root,0xe2ceaa,0,.012,.003,.009,.002,.008);
    this.piece(root,0x574a3b,0,.009,.003,.006,.005,.006);
    this.piece(root,0x554a3b,-.0023,.012,-.006,.0013,.008,.0012);
    for (const side of [-1,1]) {
      this.piece(root,0x493a32,side*.0058,.0043,.0035,.0043,.0084,.0074);
      this.piece(root,0x5f5140,side*.0046,.0025,-.008,.0029,.0048,.0042);
    }
    scene.add(root);
    return root;
  }

  makeBirds(scene) {
    const birds = [];
    const material = new MeshStandardMaterial({ color: 0x5c493c, roughness: 1, side: DoubleSide });
    for (let i=0;i<4;i++) {
      const root = new Group();
      const wings = [-1,1].map((side) => {
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute([
          0,0,-.0022, .0031*side,.0006,-.003, .0072*side,0,-.0019,
          .0056*side,-.0002,.0003, .0014*side,0,.0018, 0,0,.003
        ],3));
        geometry.setIndex([0,1,4,1,2,3,1,3,4,0,4,5]);
        geometry.computeVertexNormals();
        const mesh = new Mesh(geometry,material);
        root.add(mesh);
        return mesh;
      });
      scene.add(root);
      birds.push({ root, wings });
    }
    return birds;
  }

  update(time, scroll, camera) {
    for (const { anchor,x,y } of this.farms) {
      const z = groundZ(y,scroll);
      anchor.position.set(x-.5,0,z);
      anchor.visible = z > -.57 && z < .57;
    }
    for (const { root,center,y } of this.bridges) {
      const z = groundZ(y,scroll);
      root.position.set(center-.5,0,z);
      root.visible = z > -.56 && z < .56;
    }

    for (const car of this.cars) {
      const direction = car.row % 2 ? -1 : 1;
      const lane = wrap(.34 + time * .036 + car.row * .39,1.18)-.09;
      const x = direction > 0 ? lane : 1-lane;
      const y = roadHeight(x,car.row);
      const z = groundZ(y,scroll);
      const slope = (roadHeight(x+.005,car.row)-roadHeight(x-.005,car.row))/.010;
      const onBridge = Math.abs(x-this.bridges[car.row].center) < this.bridges[car.row].length / 2;
      car.root.position.set(x-.5,onBridge ? .0087 : 0,z);
      car.root.rotation.y=Math.atan2(-direction,-slope*direction);
      car.root.visible = z > -.55 && z < .55 && x > -.04 && x < 1.04;
      car.shade.visible=!onBridge;
      const age=time-car.flashedAt;
      const flash=Math.max(0,1-age/1.9)**2;
      car.beam.visible=flash > .003;
      car.beam.material.uniforms.uFlash.value=flash;
      for (const light of car.lights) light.material.color.set(0xeace9f).lerp(FLASH_TINT,flash);
      this.projection.set(x-.5,.011+car.root.position.y,z).project(camera);
      car.screen.set((this.projection.x+1)*.5,(1-this.projection.y)*.5);
    }
    const t=time*.23+1.14;
    const tractorY=.650+.039*Math.sin(t)+.006*Math.sin(t*2);
    const tractorX=.766+.092*Math.cos(t);
    const tractorZ=groundZ(tractorY,scroll);
    this.tractor.position.set(tractorX-.5,0,tractorZ);
    this.tractor.rotation.y=Math.atan2(.092*Math.sin(t),-.039*Math.cos(t)-.012*Math.cos(t*2));
    this.tractor.visible=tractorZ > -.54 && tractorZ < .54;

    const flight=wrap(time+5.7,24);
    for (const [i,{root,wings}] of this.birds.entries()) {
      const phase=flight-i*.34;
      const y=.275+phase*.055;
      const z=y-.5;
      root.visible=phase>0 && phase<13;
      root.position.set(.77-(phase*.065)+.038*Math.sin(phase*.52)-i*.020,.056+i*.003,z);
      root.rotation.y=2.3+.18*Math.cos(phase*.52);
      const glide=.19*Math.sin(phase*2.0);
      const flap=Math.max(0,Math.sin(phase*.91))*.51*Math.sin(phase*8.2);
      wings[0].rotation.z=glide+flap;
      wings[1].rotation.z=glide-flap;
    }
  }

  hit(screen) {
    return this.cars.find(({root,screen: point}) => root.visible && point.distanceToSquared(screen) < .019 ** 2);
  }
}

const FLASH_TINT = new Color(0xfff5c6);
