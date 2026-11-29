import {
  Color, DataTexture, DirectionalLight, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  LinearFilter, Mesh, MeshLambertMaterial, Object3D, RedFormat, UnsignedByteType, Vector2
} from 'three';
import { BaseWorld } from './BaseWorld.js';
import { ink, paperPlane, silhouette } from './painting.js';
import { fbm2D, mulberry32 } from '../utils/random.js';

const SIZE = 512;
const SPAN = 1.16;
const STONES = [
  [-.183,-.132,.078,.060,.065],
  [-.040,-.068,.053,.041,.046],
  [.172,.146,.087,.066,.044]
];
const clamp = (x) => Math.max(0, Math.min(1, x));

function rakedHeightfield() {
  const heights = new Uint8Array(SIZE * SIZE);
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const x = (i / (SIZE - 1) - .5) * SPAN;
      const z = (j / (SIZE - 1) - .5) * SPAN;
      const phase = z + .021 * Math.sin(x * 7.8 + z * 3) + .008 * Math.sin(x * 18 - z * 8);
      let lines = Math.cos(phase * 570);
      let cover = 0;
      for (const [a,b,rx,rz] of STONES) {
        const radius = Math.hypot((x-a)*.90,(z-b)*1.10) - (rx + rz) * .34;
        const mask = 1 - clamp((radius - .049) / .039);
        const fade = mask * mask * (3 - 2 * mask) * (1 - cover);
        lines += (Math.cos(radius * 570) - lines) * fade;
        cover += fade;
      }
      heights[j * SIZE + i] = 171 - 53 * Math.pow(.5 + .5 * lines, 1.7);
    }
  }
  return heights;
}

function basalt(scene, random) {
  const moss = new Color(0x697341);
  const olive = new Color(0x3a5035);
  const slate = new Color(0x3a3c38);
  const fleck = new Color(0x686659);
  const color = new Color();
  for (const [x,z,rx,rz,h] of STONES) {
    const seed = Math.floor(random() * 10000);
    const g = new IcosahedronGeometry(1, 4);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i);
      const noise = fbm2D(a * 3.8 + b, c * 3.8 - b, { seed });
      const mossMap = fbm2D(a * 2.6 + b * .7, c * 2.4 + b, { seed: seed + 250 });
      const r = .79 + noise * .37;
      pos.setXYZ(i, (a * r + b * .12) * rx, Math.max(-.009, (b * r + .14) * h), c * r * rz);
      color.copy(slate).lerp(fleck, clamp(noise * 1.4 - .28));
      const growth = clamp((mossMap + b * .10 - .58) * 7.5);
      color.lerp(olive, growth).lerp(moss, growth * clamp(noise * 2.0 - .48));
      color.toArray(colors, i * 3);
    }
    g.computeVertexNormals();
    g.setAttribute('color', new pos.constructor(colors, 3));
    const rock = new Mesh(g, new MeshLambertMaterial({ vertexColors: true, flatShading: false }));
    rock.position.set(x,.009,z);
    rock.rotation.y = (random() - .5) * .8;
    scene.add(rock);
  }
}

function maples(scene, random) {
  const shape = [[0,.010],[-.001,.002],[-.005,.008],[-.003,.002],[-.011,.002],[-.005,-.001],
    [-.009,-.005],[-.003,-.004],[0,-.011],[.002,-.004],[.008,-.006],[.005,-.001],
    [.011,.001],[.004,.003],[.006,.008],[.001,.003],[.001,.011]];
  const material = ink(0xffffff);
  const leaves = new InstancedMesh(silhouette(shape, material).geometry, material, 34);
  leaves.frustumCulled = false;
  const colors = [0xa74635,0x8f312c,0xb76342,0xc67a4c,0x702e2c];
  const seeds = Array.from({ length: leaves.count }, (_,i) => {
    leaves.setColorAt(i,new Color(colors[i % colors.length]));
    return [random(),random(),random(),random()];
  });
  scene.add(leaves);
  return { leaves, seeds };
}

export class ZenGardenWorld extends BaseWorld {
  constructor() {
    super('zen', .82);
    this.original = rakedHeightfield();
    this.heights = this.original.slice();
    const height = new DataTexture(this.heights, SIZE, SIZE, RedFormat, UnsignedByteType);
    height.minFilter = height.magFilter = LinearFilter;
    height.needsUpdate = true;
    this.texture = height;
    this.textures.add(height);
    this.saved = new Uint8Array(SIZE * SIZE);
    this.stamped = new Uint32Array(SIZE * SIZE);
    this.clearance = new Float32Array(SIZE * SIZE);
    this.furrow = new Float32Array(SIZE * SIZE);
    this.stroke = 0;
    this.last = new Vector2();
    this.actionTime = 0;
    this.gust = { x: 0, z: 0, start: -100 };
    paperPlane(this.scene, { uHeight: { value: height } }, /* glsl */`
      uniform sampler2D uHeight;
      float shade(vec2 q, vec2 center, vec2 radius, float h) {
        vec2 local = q-center;
        float contact = 1.0-smoothstep(.65,1.06,length(local/radius));
        vec2 castOff = (local-vec2(h*.52,h*.87))/(radius+vec2(.017,h*.22));
        float penumbra = 1.0-smoothstep(.72,1.21,length(castOff));
        return max(contact*.65,penumbra*.43);
      }
      void main() {
        vec2 uv = p/1.16+.5;
        float texel = 1.0/512.0;
        vec2 e = vec2(texel,0.);
        float h = texture2D(uHeight,uv).r;
        float dx = texture2D(uHeight,uv+e).r-texture2D(uHeight,uv-e).r;
        float dz = texture2D(uHeight,uv+e.yx).r-texture2D(uHeight,uv-e.yx).r;
        vec3 normal = normalize(vec3(-dx*1.14,1.0,-dz*1.14));
        float diffuse = dot(normal, normalize(vec3(-.54,.70,-.47)));
        float shadow = max(shade(p,vec2(-.183,-.132),vec2(.078,.060),.065),
          max(shade(p,vec2(-.040,-.068),vec2(.053,.041),.046),
              shade(p,vec2(.172,.146),vec2(.087,.066),.044)));
        float speck = hash21(floor(p*970.0));
        vec3 sand = vec3(.953,.937,.910) + (diffuse-.700)*.232 + (h-.66)*.104
          + grain(p)*.81 + fbm2(p*21.,2)*.023 - smoothstep(.91,1.,speck)*.06;
        sand = mix(sand,vec3(.46,.43,.35),shadow);
        gl_FragColor = vec4(pigmentToLinear(sand),1.);
      }
    `);
    const sun = new DirectionalLight(0xffedd1, 1.9);
    sun.position.set(-.54,.70,-.47);
    this.scene.add(sun, new HemisphereLight(0xe6e9df,0x66644b,1.25));
    const random = mulberry32(30497);
    basalt(this.scene, random);
    Object.assign(this, maples(this.scene, random));
    this.dummy = new Object3D();
    this.leafTargets = [];
    this.update(0);
  }

  update(dt, camera, interactionDt = dt) {
    super.update(dt);
    if (this.reset && interactionDt > 0) {
      this.reset.progress = Math.min(1, this.reset.progress + interactionDt / .52);
      const a = this.reset.progress ** 2 * (3 - 2 * this.reset.progress);
      for (let i = 0; i < this.heights.length; i++) {
        this.heights[i] = Math.round(this.reset.from[i] * (1 - a) + this.original[i] * a);
      }
      if (this.reset.progress === 1) this.reset = null;
      this.texture.needsUpdate = true;
    }
    const t = this.elapsed;
    this.actionTime += interactionDt;
    const gust = this.actionTime - this.gust.start;
    this.seeds.forEach(([a,b,c,d], i) => {
      const drifting = i < 17;
      const scattered = i >= 23;
      const phase = (b + t * (.022 + d * .022)) % 1;
      const lift = .025 + .038 * Math.sin(Math.PI * phase);
      let x = -.52 + a * 1.04 + .044 * Math.sin(t * .68 + i);
      let z = drifting ? phase * 1.14 - .57 : b * .80 - .40;
      let y = drifting ? lift : .002;
      let scale = .53 + c * .83;
      if (scattered) {
        const drift = .04 + Math.min(gust, 2.7) * (.039 + c * .043);
        x = this.gust.x + Math.cos(a * 6.28) * drift + gust * .022;
        z = this.gust.z + Math.sin(a * 6.28) * drift;
        y = .004 + .07 * Math.sin(Math.PI * clamp(gust / 2.7));
        scale *= gust < 3.25 ? Math.min(1, (3.25 - gust) * 3) : 0;
      }
      this.dummy.position.set(x,y,z);
      this.dummy.rotation.set(drifting || scattered ? Math.sin(t * 1.8 + i)*.65 : 0, d*6.28+t*(drifting ? .70 : .08), 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.leaves.setMatrixAt(i,this.dummy.matrix);
      this.leafTargets[i] = this.leafTargets[i] ?? this.dummy.position.clone();
      this.leafTargets[i].copy(this.dummy.position);
    });
    this.leaves.instanceMatrix.needsUpdate = true;
  }

  onHover(p) { return Math.max(Math.abs(p.x), Math.abs(p.z)) < .51; }

  onDragStart(p) {
    this.reset = null;
    ++this.stroke;
    this.last.set(p.x,p.z);
  }

  onDrag(p) {
    const unit = (SIZE - 1) / SPAN;
    const ax = this.last.x * unit + (SIZE - 1) / 2;
    const az = this.last.y * unit + (SIZE - 1) / 2;
    const bx = p.x * unit + (SIZE - 1) / 2;
    const bz = p.z * unit + (SIZE - 1) / 2;
    this.last.set(p.x, p.z);
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx,dz);
    if (len < .35) return;
    const nx = -dz / len, nz = dx / len;
    const spacing = 4.9, margin = 14;
    const minX = Math.max(0,Math.floor(Math.min(ax,bx)-margin));
    const minZ = Math.max(0,Math.floor(Math.min(az,bz)-margin));
    const maxX = Math.min(SIZE-1,Math.ceil(Math.max(ax,bx)+margin));
    const maxZ = Math.min(SIZE-1,Math.ceil(Math.max(az,bz)+margin));
    for (let j = minZ; j <= maxZ; j++) {
      for (let i = minX; i <= maxX; i++) {
        const along = ((i-ax)*dx + (j-az)*dz) / len;
        const lateral = (i-ax)*nx + (j-az)*nz;
        const end = Math.max(-along, along-len, 0);
        const clearing = clamp((margin-Math.hypot(end,lateral)) / 2.5);
        if (!clearing) continue;
        const tine = Math.max(-2,Math.min(2,Math.round(lateral/spacing))) * spacing;
        const cut = Math.hypot(end,lateral-tine);
        const groove = clamp(1 - cut / 2.2) ** 1.4;
        const index = j * SIZE + i;
        if (this.stamped[index] !== this.stroke) {
          this.stamped[index] = this.stroke;
          this.saved[index] = this.heights[index];
          this.clearance[index] = 0;
          this.furrow[index] = 0;
        }
        const a = this.clearance[index] = Math.max(clearing,this.clearance[index]);
        const b = this.furrow[index] = Math.max(groove,this.furrow[index]);
        this.heights[index] = Math.round(this.saved[index] * (1-a) + a * 177 - b * 109);
      }
    }
    this.texture.needsUpdate = true;
  }

  onDoubleTap() { this.reset = { from: this.heights.slice(), progress: 0 }; }

  onTap(p, raycaster) {
    const stone = STONES.some(([x,z,rx,rz,h]) => Math.hypot(
      (p.x-x)/rx, (p.z-z-h*.12)/rz) < 1.05);
    const leaf = this.leafTargets.slice(0,23).some((target) => raycaster.ray.distanceSqToPoint(target) < .018 ** 2);
    if (stone || leaf) this.gust = { x: p.x, z: p.z, start: this.actionTime };
  }
}
