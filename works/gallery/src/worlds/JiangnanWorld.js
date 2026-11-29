import {
  BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments,
  Mesh, Points, PointsMaterial, Vector4
} from 'three';
import { BaseWorld } from './BaseWorld.js';
import { boatAt, egret, ink, paperPlane, silhouette, skiff, spots, stampSpot, triangles } from './painting.js';
import { mulberry32 } from '../utils/random.js';

const river = (z) => -.42 * z + .115 * Math.sin(z * 7.5 + .32) + .021 * Math.sin(z * 18);
const width = (z) => .145 + .021 * Math.cos(z * 7 - .4);
const slope = (z) => (river(z + .002) - river(z - .002)) / .004;

function village(scene, random) {
  const wall = ink(0xe7e5d7);
  const sash = ink(0x6f6a57);
  const roof = ink(0x374542);
  const glaze = new LineBasicMaterial({ color: 0x68716a, transparent: true, opacity: .62 });
  const amber = ink(0xe2a45a);
  const plaster = ink(0xc0c2af);
  const roofLines = [];
  const rooftops = [];
  const walls = [];
  const trim = [];
  const lights = [];
  for (const [z, side, count] of [[-.39,-1,4],[-.20,1,4],[-.11,-1,5],[.16,1,5],[.35,-1,4],[.42,1,3]]) {
    for (let i = 0; i < count; i++) {
      const zz = z + (i % 2) * .052 + (random() - .5) * .027;
      const xx = river(zz) + side * (width(zz) + .042 + Math.floor(i / 2) * .067);
      if (Math.abs(xx) > .50) continue;
      const house = new Group();
      const w = .035 + random() * .020;
      const l = .027 + random() * .017;
      const h = .032 + random() * .023;
      const heading = -.14 + random() * .28 + (i === 3 ? Math.PI / 2 : 0);
      house.position.set(xx, 0, zz);
      house.rotation.y = heading;
      const base = new Mesh(new BoxGeometry(w, h, l), [plaster, wall, wall, plaster, wall, plaster]);
      base.position.y = h / 2;
      house.add(base);
      scene.add(house);
      // Curved roof surfaces and closely spaced tile ribs share the same profile.
      const W = w * .62, L = l * .68;
      const xyz = (x, y, t) => [xx + x * Math.cos(heading) + t * Math.sin(heading), y,
        zz - x * Math.sin(heading) + t * Math.cos(heading)];
      const profile = (x, t) => h - .004 + .015 * Math.max(0, 1 - Math.abs(t / L)) ** 1.50 + .005 * Math.abs(x / W) ** 5;
      for (let k = 0; k < 5; k++) {
        const a = -W + 2 * W * k / 5, b = a + 2 * W / 5;
        for (let j = 0; j < 6; j++) {
          const c = -L + 2 * L * j / 6, d = c + 2 * L / 6;
          const A = xyz(a, profile(a,c), c), B = xyz(b, profile(b,c), c);
          const C = xyz(b, profile(b,d), d), D = xyz(a, profile(a,d), d);
          rooftops.push(...A,...B,...C,...A,...C,...D);
        }
      }
      for (let tile = 0; tile <= 12; tile++) {
        const x = W * (tile / 6 - 1);
        for (let j = 0; j < 6; j++) {
          const a = L * (j / 3 - 1), b = a + L / 3;
          roofLines.push(...xyz(x,profile(x,a)+.0005,a),...xyz(x,profile(x,b)+.0005,b));
        }
      }
      const quad = (list, a, b, c, d) => list.push(...xyz(...a), ...xyz(...b), ...xyz(...c), ...xyz(...a), ...xyz(...c), ...xyz(...d));
      for (const x of [-w*.51, w*.51]) {
        quad(walls, [x,h-.002,-L], [x,h-.002,L], [x,h+.012,0], [x,h+.009,-L*.2]);
      }
      const front = l * .507;
      quad(trim, [-.007,0,front],[.006,0,front],[.006,h*.66,front],[-.007,h*.66,front]);
      for (const x of [-w*.29, w*.29]) {
        quad(lights, [x-.0027,h*.56,front+.001],[x+.0027,h*.56,front+.001],
          [x+.0032,h*.72,front+.001],[x-.0032,h*.72,front+.001]);
      }
      const shadow = silhouette([[-w*.54,-l*.6],[w*.8,-l*.38],[w*.96,l*.72],[-w*.50,l*.7]],
        ink(0x6a7765, { transparent: true, depthWrite: false, opacity: .26 }));
      shadow.position.set(xx + .013,.0008,zz+.018);
      shadow.rotation.y = heading;
      scene.add(shadow);
    }
  }
  const tiles = new BufferGeometry();
  tiles.setAttribute('position', new Float32BufferAttribute(roofLines, 3));
  scene.add(triangles(walls,wall), triangles(rooftops,roof), triangles(trim,sash), triangles(lights,amber),
    new LineSegments(tiles,glaze));
}

function bridge(scene) {
  const z = .065;
  const group = new Group();
  group.position.set(river(z),.0004,z);
  const span = width(z) + .035;
  const deck = [], faces = [[], []], joints = [];
  const walk = (x) => .053 * Math.max(0, 1 - (x / span) ** 2) + .013;
  const opening = (x) => .048 * Math.sqrt(Math.max(0, 1 - (x / (span * .78)) ** 2));
  const segments = 38;
  for (let i = 0; i < segments; i++) {
    const a = span * (i / segments * 2 - 1), b = a + 2 * span / segments;
    const y = walk(a), w = walk(b);
    deck.push(a,y,-.019, b,w,-.019, b,w,.019, a,y,-.019, b,w,.019, a,y,.019);
    const rail = i % 3 === 0 ? .009 : .005;
    for (const side of [-1, 1]) {
      const at = side * .020;
      faces[i % 2].push(a,opening(a),at, b,opening(b),at, b,w+rail,at,
        a,opening(a),at, b,w+rail,at, a,y+rail,at);
    }
    joints.push(a,y+.0007,-.019, a,y+.0007,.019);
  }
  const seams = new BufferGeometry();
  seams.setAttribute('position', new Float32BufferAttribute(joints, 3));
  group.add(triangles(deck,ink(0xbbaf95)), triangles(faces[0],ink(0x838874)),
    triangles(faces[1],ink(0x9a9881)), new LineSegments(seams,new LineBasicMaterial({color:0x938d77})));
  scene.add(group);
}

function willows(scene, random, detail) {
  const trees = [];
  const bark = new LineBasicMaterial({ color: 0x536657, transparent: true, opacity: .75 });
  const leaves = new PointsMaterial({ color: 0x647d57, size: .0028, sizeAttenuation: false,
    transparent: true, opacity: .46, depthWrite: false });
  // Orthographic point sizes are pixels, so use translucent flecks built from brush-shaped triangles.
  const wash = ink(0x778e64, { transparent: true, opacity: .35, depthWrite: false });
  const darkWash = ink(0x496c54, { transparent: true, opacity: .24, depthWrite: false });
  for (const [z,side] of [[-.44,1],[-.28,-1],[-.09,1],[.01,-1],[.20,-1],[.30,1],[.44,-1]]) {
    const tree = new Group();
    const x = river(z) + side * (width(z) + .019);
    tree.position.set(x,.004,z);
    const branch = [], flecks = [[], []], buds = [];
    for (let b = 0; b < Math.round(24 * detail); b++) {
      const angle = random() * Math.PI * 2;
      const r = .024 + random() * .030, h = .037 + random() * .033;
      const startX = Math.cos(angle) * r * .38 - side * .011;
      const startZ = Math.sin(angle) * r * .42;
      let prev = [0,.013,0];
      for (let k = 0; k < 10; k++) {
        const t = k / 9;
        const a = startX + Math.cos(angle) * r * t * .66 - side * .010 * t;
        const c = startZ + Math.sin(angle) * r * t * .66;
        const y = h - t * t * .034;
        branch.push(...prev,a,y,c);
        prev = [a,y,c];
        for (let m = 0; m < 4; m++) {
          const u = a + (random()-.5)*.019, v = c + (random()-.5)*.021;
          const s = .0014 + random() * .0055;
          flecks[m % 2].push(u-s,y,v, u+s,y+.001,v-s*.55, u+s*.4,y,v+s);
          buds.push(u,y,v);
        }
      }
    }
    const branches = new BufferGeometry();
    branches.setAttribute('position', new Float32BufferAttribute(branch, 3));
    const dots = new BufferGeometry();
    dots.setAttribute('position', new Float32BufferAttribute(buds, 3));
    tree.add(new LineSegments(branches,bark), triangles(flecks[0],wash), triangles(flecks[1],darkWash),
      new Points(dots,leaves));
    scene.add(tree);
    trees.push(tree);
  }
  return trees;
}

export class JiangnanWorld extends BaseWorld {
  constructor(quality) {
    super('jiangnan', .88);
    const random = mulberry32(1010);
    this.drops = spots(8);
    this.actionTime = 0;
    this.trails = [new Vector4(), new Vector4()];
    this.surface = paperPlane(this.scene, {
      uTime: { value: 0 }, uAction: { value: 0 }, uDrops: { value: this.drops }, uBoats: { value: this.trails }
    }, /* glsl */`
      uniform float uTime, uAction;
      uniform vec4 uDrops[8], uBoats[2];
      float river(float z) { return -.42*z + .115*sin(z*7.5+.32)+.021*sin(z*18.0); }
      float ring(vec2 rel, float age, float s) {
        float r = length(rel);
        float envelope = exp(-abs(r-age*.075)*95.0)*max(0.0,1.0-age*.58);
        return envelope*sin((r-age*.075)*340.0)*s*step(0.0,age);
      }
      void main() {
        float wash = fbm2(p*8.0, 3);
        float fine = fbm2(p*47.0, 2);
        float channel = abs(p.x-river(p.y)) - (.145+.021*cos(p.y*7.0-.4));
        float d = channel + fine*.008 + wash*.008;
        float water = 1.0 - smoothstep(-.004, .003, d);
        vec3 sand = mix(vec3(.89,.88,.80),vec3(.78,.82,.70),smoothstep(-.26,.32,wash));
        float paths = abs(abs(p.x-river(p.y))-(.193+.012*cos(p.y*9.5)));
        sand = mix(sand, vec3(.91,.87,.77), (1.0-smoothstep(.005,.022,paths))*.57);
        sand -= .12*exp(-abs(d-.003)*67.0)*smoothstep(.01,.09,abs(p.y-.065));
        float horizon = fbm2(vec2(p.x*26.0, p.y*7.0) + vec2(0.,uTime*.055), 3);
        vec3 celadon = mix(vec3(.43,.61,.57), vec3(.72,.80,.70),
          smoothstep(-.36,.42,.55*wash+horizon*.85+exp(d*14.0)*.24));
        float current = sin(p.y*255.0+p.x*16.0+fine*5.0-uTime*.54);
        celadon += .046*pow(max(0.0,current),9.0)*smoothstep(.05,.35,horizon);
        celadon += .145*exp(-abs(d+.014)*145.0)*smoothstep(-.25,.25,fine);
        vec2 cell = floor(p*28.0);
        vec2 rainCenter = (cell+vec2(hash21(cell),hash21(cell+8.2))*.78+.1)/28.0;
        float age = fract(uTime*.51+hash21(cell+4.1))*1.52;
        celadon += .085*ring(p-rainCenter,age*.16,1.0)*smoothstep(.1,.9,hash21(cell+1.0));
        for (int i=0; i<8; i++) {
          vec4 drop = uDrops[i];
          float t = uAction-drop.z;
          if(t < 1.75) celadon += .22*ring(p-drop.xy,t,drop.w);
        }
        for (int i=0; i<2; i++) {
          vec4 boat = uBoats[i];
          vec2 q = p-boat.xy;
          float tail = q.y*boat.z;
          float across = abs(q.x - q.y*boat.w);
          float vShape = exp(-abs(across - (.010+tail*.245))*320.0);
          float split = exp(-abs(across - (.004+tail*.10))*340.0);
          celadon += (vShape+.5*split)*.32*smoothstep(.024,.053,tail)*exp(-max(0.,tail)*14.0)
             *smoothstep(.05,.92,.6+.4*sin(tail*308.0-uTime*2.4+fine*3.0));
        }
        vec3 color = mix(sand, celadon, water);
        color = mix(color, vec3(.87,.89,.83), .34*smoothstep(.05,.45,horizon+.12*wash));
        gl_FragColor = vec4(pigmentToLinear(color + grain(p)), 1.0);
      }
    `);
    village(this.scene, random);
    bridge(this.scene);
    this.trees = willows(this.scene, random, quality.detail);
    this.boats = [skiff(this.scene, true), skiff(this.scene, true)];
    this.birds = [egret(this.scene,.80), egret(this.scene,.66)];
    this.rain = paperPlane(this.scene, { uTime: this.surface.material.uniforms.uTime }, /* glsl */`
      uniform float uTime;
      void main() {
        vec2 q = vec2(p.x - p.y*.42, p.y+uTime*.115)*vec2(183.,26.);
        vec2 cell = floor(q);
        float h = hash21(cell);
        vec2 f = fract(q);
        float thread = (1.0-smoothstep(.018,.165,abs(f.x-h)))*
          smoothstep(.05,.28,f.y)*(1.0-smoothstep(.38,.76,f.y));
        gl_FragColor = vec4(vec3(.9,.94,.91), thread*.30*step(.77,h));
      }
    `, { y: .18, size: 1.6, transparent: true });
    this.rain.renderOrder = 80;
    this.update(0);
  }

  update(dt, camera, interactionDt = dt) {
    super.update(dt);
    this.actionTime += interactionDt;
    this.surface.material.uniforms.uAction.value = this.actionTime;
    const t = this.elapsed;
    this.surface.material.uniforms.uTime.value = t;
    for (const [i, boat] of this.boats.entries()) {
      const z = i === 0 ? -.225 + .098 * Math.sin(t * .23) : .278 - .085 * Math.sin(t * .26);
      const dir = (i === 0 ? -1 : 1) * Math.sign(Math.cos(t * (i === 0 ? .23 : .26)));
      const x = river(z) + (i === 0 ? -.036 : .052);
      const tap = this.actionTime - boat.tapped;
      const sway = Math.sin(tap*8) * Math.exp(-tap*1.9);
      boat.root.position.set(x,.007+.001*Math.sin(t*2+i),z);
      const desired = Math.atan(slope(z)) + (dir < 0 ? Math.PI : 0);
      const turn = Math.atan2(Math.sin(desired - boat.root.rotation.y), Math.cos(desired - boat.root.rotation.y));
      boat.root.rotation.y += dt ? turn * (1 - Math.exp(-dt * 2.2)) : turn;
      boat.deck.rotation.z = sway*.35;
      boat.deck.rotation.y = sway*.19;
      this.trails[i].set(x,z,Math.cos(boat.root.rotation.y),Math.tan(boat.root.rotation.y));
    }
    this.trees.forEach((tree,i) => {
      tree.rotation.z = Math.sin(t*.78+i*1.9)*.092;
      tree.rotation.x = Math.cos(t*.65+i)*.054;
    });
    this.birds.forEach((bird, i) => {
      const a = t*.17+i*.47;
      bird(.02+.34*Math.sin(a),-.24+i*.061+.145*Math.cos(a),
        Math.atan2(-.34*Math.cos(a), .145*Math.sin(a)),t+i,.106+i*.011);
    });
  }

  onHover(p, ray) { return boatAt(this.boats, ray) || Math.abs(p.x - river(p.z)) < width(p.z); }

  onTap(p, ray) {
    const boat = boatAt(this.boats, ray);
    if (boat) {
      boat.tapped = this.actionTime;
      stampSpot(this.drops, boat.root.position.x, boat.root.position.z, this.actionTime - .21, 1.6);
    } else if (Math.abs(p.x - river(p.z)) < width(p.z)) {
      stampSpot(this.drops, p.x, p.z, this.actionTime);
    }
  }
}
