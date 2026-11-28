import {
  BufferGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage,
  Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, ShaderMaterial, Vector2, Vector3
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { lerp, mulberry32, wrap } from '../utils/random.js';
import { PERIOD, sampleGeography } from './oceanGeography.js';

const LANTERN = [.881,.648];

function sculpture(positions, indices, material) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}

function vessel(scene, x, y, heading, tint) {
  const root = new Group();
  const hull = sculpture([
    0,.003,-.013, -.0045,.003,-.0028, -.0037,.003,.009, .0037,.003,.009,
    .0045,.003,-.0028, 0,-.0007,-.010, -.0022,-.0009,.006, .0022,-.0009,.006,
    0,.0032,0
  ], [
    0,1,8,1,2,8,2,3,8,3,4,8,4,0,8,0,5,1,1,5,6,1,6,2,
    2,6,7,2,7,3,3,7,4,4,7,5,4,5,0
  ], new MeshStandardMaterial({ color: tint, roughness: .86, side: DoubleSide }));
  const sailMat = new MeshStandardMaterial({
    color: 0xfffcf7, emissive: 0xfff8ee, emissiveIntensity: .52, roughness: .83, side: DoubleSide
  });
  const main = sculpture([
    0,.028,-.011, .009,.019,-.001, .0147,.006,.008, -.0015,.005,.007,
    .0058,.012,.0058, .0028,.019,-.004
  ], [0,5,1,1,5,4,1,4,2,2,4,3,3,4,5,3,5,0], sailMat);
  const jib = sculpture([
    0,.018,-.0102, -.0067,.006,-.0154, .0003,.005,-.0061
  ], [0,1,2], new MeshStandardMaterial({ color: 0xffefe4, emissive: 0xffe6db, emissiveIntensity: .14, roughness: .9, side: DoubleSide }));
  const mast = new Mesh(new CylinderGeometry(.00032, .00044, .025, 6),
    new MeshStandardMaterial({ color: 0x6c5742 }));
  mast.position.set(0, .015, -.0084);
  const model = new Group();
  model.scale.setScalar(1.4);
  model.add(hull, mast, main, jib);
  root.add(model);

  const hullShadow = new Mesh(new PlaneGeometry(.038,.056), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv; void main(){
      vec2 p=(vUv-.5)*2.;
      float a=exp(-dot(p,p)*4.5)*(1.-smoothstep(.66,1.,length(p)));
      gl_FragColor=vec4(.175,.117,.129,a*.24);
    }`
  }));
  hullShadow.rotation.x = -Math.PI / 2;
  hullShadow.position.set(.006,.0015,.004);
  hullShadow.renderOrder = 4;
  root.add(hullShadow);

  const wake = new Mesh(new PlaneGeometry(.080, .105), new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBend: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime,uBend;
      varying vec2 vUv;
      ${glslNoise}
      void main(){
        float t=1.-vUv.y;
        float x=(vUv.x-.5) - t*t*uBend*.23;
        float arm=.055+.32*pow(t,1.20);
        float wave=.012*sin(t*19.-uTime*1.5)*t;
        float crest=gaussian((abs(x)-arm+wave)/(.010+.017*t));
        float echo=gaussian((abs(x)-arm*.65+wave)/(.012+.023*t));
        float arcs=pow(.5+.5*cos((t-.92*x*x)*31.-uTime*2.3),13.);
        float spray=gaussian(x/(.029+.074*t));
        float opacity=(crest*.45+echo*.16+arcs*spray*.18)*(1.-smoothstep(.10,1.,t))*smoothstep(0.,.04,t);
        gl_FragColor=vec4(pigmentToLinear(vec3(1.,.974,.937)),opacity);
      }
    `
  }));
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, .002, .059);
  wake.renderOrder = 5;
  root.add(wake);
  scene.add(root);
  return { root, wake, x, y, heading, bend: 0, targetBend: 0, screened: new Vector2() };
}

function lighthouse(scene) {
  const root = new Group();
  root.scale.setScalar(1.18);
  const tower = new Group();
  // A slight model tilt keeps the miniature's alternating bands visible from overhead.
  tower.rotation.set(-.13,0,.29);
  root.add(tower);
  const white = new MeshStandardMaterial({ color: 0xfff4de, emissive: 0xf4e9d5, emissiveIntensity: .22, roughness: .91 });
  const red = new MeshStandardMaterial({ color: 0xb9503c, emissive: 0xa33c2c, emissiveIntensity: .18, roughness: .84 });
  const glass = new MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xfff4d6, emissiveIntensity: .52 });
  const dark = new MeshStandardMaterial({ color: 0x56453d, roughness: .8 });
  const rings = [
    [.0074,.008,.0025,.0011,0], [.0058,.0067,.009,.007,1],
    [.0051,.0059,.007,.015,2], [.0045,.0052,.007,.022,1],
    [.006,.0046,.0016,.0256,3], [.0043,.0043,.0056,.0291,4],
    [.005,.0054,.0012,.0323,1], [.0011,.0056,.0053,.0354,2]
  ];
  const colors = [new MeshStandardMaterial({ color: 0xaaa18e }), white, red, dark, glass];
  const plinth = new Mesh(new CylinderGeometry(.011,.014,.0034,9), new MeshStandardMaterial({ color: 0xc7ae95 }));
  plinth.position.y = .0015;
  root.add(plinth);
  for (const [top, base, length, height, material] of rings) {
    const mesh = new Mesh(new CylinderGeometry(top, base, length, 20), colors[material]);
    mesh.position.y = height;
    tower.add(mesh);
  }
  const shadow = new Mesh(new PlaneGeometry(.074, .092), new ShaderMaterial({
    vertexShader: /* glsl */`varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`varying vec2 vUv;
      void main(){
        vec2 p=vUv-.5;
        p=mat2(.707,.707,-.707,.707)*p;
        float a=exp(-pow(abs(p.y)/.086,2.)-pow(abs(p.x+.12)/.32,4.));
        gl_FragColor=vec4(.075,.055,.058,a*.47);
      }`,
    transparent: true, depthWrite: false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(.021, .001, .023);
  shadow.renderOrder = 2;
  root.add(shadow);
  const beam = new Mesh(new PlaneGeometry(.25, .25), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAngle: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uAngle;
      void main(){
        vec2 p=(vUv-.5)*2.;
        float r=length(p);
        float turn=abs(atan(sin(atan(p.y,p.x)-uAngle),cos(atan(p.y,p.x)-uAngle)));
        float glow=exp(-pow(turn/.113,2.))*(1.-smoothstep(.08,.94,r))*smoothstep(.008,.075,r);
        float corona=exp(-r*r*210.0);
        gl_FragColor=vec4(1.0,.905,.672,(glow*.31+corona*.28));
      }
    `
  }));
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(-.009,.038,-.004);
  beam.renderOrder = 6;
  root.add(beam);
  scene.add(root);
  return { root, beam };
}

function fishGeometry() {
  const positions = [0,0,-.0042, -.0016,0,-.0016, -.0012,0,.0014, 0,0,.0030,
    .0012,0,.0014, .0016,0,-.0016, -.0016,0,.0048, .0016,0,.0048, 0,0,.0040, 0,0,0];
  return sculpture(positions, [0,1,9,1,2,9,2,3,9,3,4,9,4,5,9,5,0,9,3,6,8,3,8,7], null).geometry;
}

function makeFish(scene, quality) {
  const count = quality.tier === 'high' ? 25 : 15;
  const mesh = new InstancedMesh(fishGeometry(),
    new MeshBasicMaterial({ color: 0x644359, opacity: .26, transparent: true, side: DoubleSide, depthWrite: false }),
    count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const rng = mulberry32(92752);
  const details = Array.from({ length: count }, (_, i) => ({
    school: i % 3, offset: rng() * 6.283, distance: rng() ** .70 * .043,
    scale: .42 + rng() * .54, dart: rng() * .006
  }));
  scene.add(mesh);
  return { mesh, details };
}

function makeBirds(scene) {
  const white = new MeshStandardMaterial({ color: 0xfff3e4, roughness: 1, side: DoubleSide });
  const birds = [];
  for (let i = 0; i < 3; i++) {
    const root = new Group();
    const wings = [-1, 1].map((d) => sculpture([
      0,0,.001, d*.0032,0,-.0023, d*.0091,-.0009,-.0004,
      d*.0079,-.001,.0009, d*.003,0,.0015, 0,0,.0030
    ], [0,1,4,1,2,4,2,3,4,0,4,5], white));
    root.add(...wings);
    scene.add(root);
    birds.push({ root, wings });
  }
  return birds;
}

const turnAngle = (now, goal, strength) => {
  const angle = Math.atan2(Math.sin(goal - now), Math.cos(goal - now));
  return now + angle * strength;
};

export class OceanLife {
  constructor(scene, quality) {
    this.boats = [
      vessel(scene, .842, .278, .23, 0x7e4f3e),
      vessel(scene, .318, .824, -.24, 0x6c4d62)
    ];
    this.beacon = lighthouse(scene);
    this.fish = makeFish(scene, quality);
    this.birds = makeBirds(scene);
    this.transform = new Object3D();
    this.projection = new Vector3();
  }

  update(time, dt, scroll, camera) {
    this.beacon.root.position.set(LANTERN[0] - .5, 0, wrap(LANTERN[1] + scroll + .40, PERIOD) - .90);
    this.beacon.beam.material.uniforms.uAngle.value = time * .34 + .85;

    for (const [i, boat] of this.boats.entries()) {
      const screenY = wrap(boat.y + scroll + .40, PERIOD) - .40;
      if (screenY > 1.18) {
        const y = -.10 - scroll;
        const lane = i === 0 ? .83 : .26;
        let best = -Infinity;
        for (let x = .12; x < .93; x += .028) {
          const score = Math.min(sampleGeography(x, y), sampleGeography(x, y - .039)) -
            Math.abs(lane - x) * .10;
          if (score > best) {
            best = score;
            boat.x = x;
          }
        }
        boat.y = y;
        boat.heading = 0;
      }
      const preferred = .43 * Math.sin(time * .29 + i * 3.4) + boat.targetBend;
      let bestScore = -Infinity, heading = preferred;
      for (const offset of [0,-.51,.51,-1.03,1.03,-1.57,1.57,Math.PI]) {
        const candidate = preferred + offset;
        const dx = -Math.sin(candidate), dy = -Math.cos(candidate);
        const close = sampleGeography(boat.x + dx * .030, boat.y + dy * .030);
        const far = sampleGeography(boat.x + dx * .072, boat.y + dy * .072);
        const score = Math.min(close, far, .095) * 17 - Math.abs(offset) * .21 -
          Math.abs(Math.sin((candidate - boat.heading) * .5)) * .46;
        if (score > bestScore) {
          bestScore = score;
          heading = candidate;
        }
      }
      const last = boat.heading;
      boat.heading = turnAngle(last, heading, 1 - Math.exp(-2.1 * dt));
      boat.bend = lerp(boat.bend, -5 * (boat.heading - last) / Math.max(dt * 60, 1), .1);
      boat.targetBend *= Math.exp(-dt * .53);
      const speed = .024 + i * .003;
      const newX = boat.x - Math.sin(boat.heading) * speed * dt;
      const newY = boat.y - Math.cos(boat.heading) * speed * dt;
      if (sampleGeography(newX, newY) > .016) {
        boat.x = Math.max(.092, Math.min(.931, newX));
        boat.y = newY;
      }
      const z = wrap(boat.y + scroll + .40, PERIOD) - .90;
      boat.root.position.set(boat.x - .5, 0, z);
      boat.root.rotation.y = boat.heading;
      boat.wake.material.uniforms.uTime.value = time;
      boat.wake.material.uniforms.uBend.value = boat.bend;
      this.projection.set(boat.x - .5, .01, z).project(camera);
      boat.screened.set((1 + this.projection.x) * .5, (1 - this.projection.y) * .5);
    }

    const { mesh, details } = this.fish;
    const groups = [[.345,.474],[.694,.652],[.289,.826]];
    for (const [i, f] of details.entries()) {
      const [startX,startY] = groups[f.school];
      const phase = time * .37 + f.school * 1.73;
      const x = startX + .057 * Math.sin(phase) + Math.cos(f.offset) * f.distance;
      const y = startY - .065 * Math.sin(phase * .71) + Math.sin(f.offset) * f.distance * .61 +
        Math.sin(time * 1.8 + f.offset) * f.dart;
      const depth = sampleGeography(x, y);
      const show = Math.min(1, Math.max(0, (depth - .022) * 31));
      const viewY = wrap(y + scroll + .4, PERIOD) - .9;
      this.transform.position.set(x - .5, .0013, viewY);
      this.transform.rotation.set(0, -1.0 + .74 * Math.sin(phase + .3) + f.offset * .026, 0);
      this.transform.scale.setScalar(f.scale * show);
      this.transform.updateMatrix();
      mesh.setMatrixAt(i, this.transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;

    const flight = wrap(time + 4.9, 17.5);
    for (const [i, bird] of this.birds.entries()) {
      bird.root.visible = flight < 8 && (i < 2 || Math.floor((time + 4.9) / 17.5) % 2 === 1);
      bird.root.position.set(.61 - flight * .134 + i * .029, .071, -.42 + flight * .076 + i * .027);
      bird.root.rotation.y = .96;
      const flap = .52 * Math.sin(time * 7.2 - i * 1.6) + .23;
      bird.wings[0].rotation.z = flap;
      bird.wings[1].rotation.z = -flap;
    }
  }

  hit(screen, raycaster) {
    return this.boats.find(({ root, screened, wake }) => screen.distanceToSquared(screened) < .026 ** 2 &&
      (raycaster.intersectObjects(root.children.filter((child) => child !== wake), true).length > 0 ||
      screen.distanceToSquared(screened) < .017 ** 2));
  }

  steer(boat, screen) {
    boat.targetBend = (screen.x < boat.screened.x ? -1 : 1) * .92;
  }
}
