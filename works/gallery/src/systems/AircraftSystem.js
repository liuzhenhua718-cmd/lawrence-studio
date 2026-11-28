import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, ShaderMaterial,
  Vector2, Vector3, Vector4
} from 'three';

import { screenVertex } from '../utils/glslNoise.js';

export const WINGSPAN = .052;
export const WAKE_SECONDS = 3.2;
export const WAKE_SAMPLES = 32;
const SAMPLE_INTERVAL = WAKE_SECONDS / (WAKE_SAMPLES - 2);
const RIBBON_SECONDS = 1.45;
const RIBBON_POINTS = 44;
const FORWARD_AIRSPEED = .088;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

const FLIGHT_STYLES = {
  ocean: {
    archetype: 'seaplane',
    body: 0xfffdf9, accent: 0xf28fa6, canopy: 0x6c8ca0, floatColor: 0xf6eef0,
    silk: 0xffffff, silkShade: 0xdcb8c9, shadow: 0x6f748d, shadowOpacity: .26,
    route: { ampX: .255, freqX: .34, ampX2: .052, freqX2: .71, baseZ: -.02, ampZ: .072, freqZ: .27, altBase: .160, altAmp: .022, seed: .4 }
  },
  autumn: {
    archetype: 'biplane',
    body: 0xfbf2e1, accent: 0xc95537, canopy: 0x69594b,
    silk: 0xfff5e6, silkShade: 0xb2967a, shadow: 0x524035, shadowOpacity: .30,
    route: { ampX: .235, freqX: .38, ampX2: .064, freqX2: .83, baseZ: .01, ampZ: .065, freqZ: .31, altBase: .158, altAmp: .024, seed: 1.9 }
  },
  aurora: {
    archetype: 'skiplane',
    body: 0xf8fbff, accent: 0xd94141, canopy: 0x4f6d88, skiColor: 0x3b4e63,
    silk: 0xe8f4ff, silkShade: 0x7b9cc0, shadow: 0x1a2d4a, shadowOpacity: .46,
    navigationLights: true,
    route: { ampX: .225, freqX: .30, ampX2: .048, freqX2: .67, baseZ: -.11, ampZ: .068, freqZ: .23, altBase: .168, altAmp: .022, seed: .75 }
  },
  manhattan: {
    archetype: 'twinprop',
    body: 0xf4f7fc, accent: 0xd13838, canopy: 0x4d5d6e, metalness: .30, roughness: .32,
    silk: 0xdce9fa, silkShade: 0x7b92b2, shadow: 0x0a111c, shadowOpacity: .42,
    navigationLights: true,
    route: { ampX: .215, freqX: .30, ampX2: .048, freqX2: .66, baseZ: .00, ampZ: .052, freqZ: .24, altBase: .355, altAmp: .016, seed: .85 }
  }
};

function fuselageGeometry(scaleX = 1, scaleZ = 1) {
  const sections = [
    [-0.0275, .00065, .0007], [-0.0257, .0020, .0021], [-0.0210, .0028, .00255],
    [-0.0100, .00255, .00245], [0.002, .00225, .0020], [0.012, .00133, .00132],
    [0.0205, .00065, .00073], [0.0231, .00004, .00004]
  ];
  const positions = [], indices = [];
  const sides = 16;
  for (const [z, rx, ry] of sections) {
    for (let i = 0; i < sides; i++) {
      const angle = i * Math.PI * 2 / sides;
      positions.push(rx * scaleX * Math.cos(angle), ry * Math.sin(angle), z * scaleZ);
    }
  }
  for (let section = 1; section < sections.length; section++) {
    for (let i = 0; i < sides; i++) {
      const a = (section - 1) * sides + i;
      const b = (section - 1) * sides + (i + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function foil(sections) {
  const positions = [], indices = [];
  for (const [x, front, back, y, thickness] of sections) {
    positions.push(x, y, front, x, y + thickness, front * .68 + back * .32,
      x, y, back, x, y - thickness * .56, front * .65 + back * .35);
  }
  for (let j = 1; j < sections.length; j++) {
    for (let i = 0; i < 4; i++) {
      const a = (j - 1) * 4 + i;
      const b = (j - 1) * 4 + (i + 1) % 4;
      indices.push(a, b, a + 4, b, b + 4, a + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeProp(radius = .0076) {
  return new Mesh(foil([
    [-radius, -.0005, .0006, 0, .0002], [0, -.0008, .0008, 0, .0003],
    [radius, -.0006, .0005, 0, .0002]
  ]), new MeshBasicMaterial({ color: new Color(0x666861), transparent: true, opacity: .54, depthWrite: false }));
}

function wingtipLights(span = .0265, z = -.0087, includeTail = true) {
  const geometry = new BufferGeometry();
  const pts = [-span, .002, z, span, .002, z];
  const red = new Color(0xff514e), green = new Color(0x6ef0a8), warm = new Color(0xffe6ad);
  const cols = [red.r, red.g, red.b, green.r, green.g, green.b];
  if (includeTail) {
    pts.push(0, .0045, .0215);
    cols.push(warm.r, warm.g, warm.b);
  }
  geometry.setAttribute('position', new Float32BufferAttribute(pts, 3));
  geometry.setAttribute('ink', new Float32BufferAttribute(cols, 3));
  const material = new ShaderMaterial({
    uniforms: { uDpr: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 ink; uniform float uDpr; varying vec3 vInk;
      void main(){vInk=ink;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=5.2*uDpr;}
    `,
    fragmentShader: `
      varying vec3 vInk;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float core=1.-smoothstep(.24,.47,d);
        float halo=exp(-d*d*5.8)*(1.-smoothstep(.61,1.,d));
        gl_FragColor=vec4(mix(vInk,vec3(1.),core*.24),max(core,halo*.52));
      }
    `
  });
  const lights = new Points(geometry, material);
  lights.renderOrder = 33;
  lights.raycast = () => {};
  lights.onBeforeRender = (renderer) => { material.uniforms.uDpr.value = renderer.getPixelRatio(); };
  return lights;
}

function makePlane(style) {
  const root = new Group();
  const mainMat = new MeshStandardMaterial({
    color: style.body, emissive: style.body, emissiveIntensity: .08,
    metalness: style.metalness ?? .10, roughness: style.roughness ?? .62
  });
  const accentMat = new MeshStandardMaterial({
    color: style.accent, emissive: style.accent, emissiveIntensity: .06,
    metalness: .14, roughness: .54
  });
  const canopyMat = new MeshStandardMaterial({ color: style.canopy, roughness: .42, metalness: .28 });
  const edgeMat = new MeshBasicMaterial({ color: 0x626c78, opacity: .34, depthWrite: false });
  const materials = [mainMat, accentMat, canopyMat, edgeMat];
  const props = [];
  let wingtipOffset = [.026, .00145, -.0064];

  const tail = new Mesh(foil([
    [-.0092, .0162, .0206, .00123, .00023], [0, .0128, .0222, .00135, .00065],
    [.0092, .0162, .0206, .00123, .00023]
  ]), mainMat);
  const fin = new Mesh(foil([
    [0, .0126, .0222, 0, .00062], [.0045, .0160, .0208, 0, .00020],
    [.0058, .0179, .0202, 0, .00008]
  ]), accentMat);
  fin.rotation.z = Math.PI / 2;

  const canopy = new Mesh(foil([
    [-.0024, -.0185, -.0104, .0018, .00033], [0, -.0205, -.0102, .0023, .00112],
    [.0024, -.0185, -.0104, .0018, .00033]
  ]), canopyMat);

  if (style.archetype === 'biplane') {
    // Classic golden-age double-wing biplane (Autumn)
    const body = new Mesh(fuselageGeometry(.96, .95), mainMat);
    const noseCap = new Mesh(new CylinderGeometry(.0016, .0024, .0045, 12), accentMat);
    noseCap.rotation.x = Math.PI / 2;
    noseCap.position.z = -.024;

    const topWingSec = [
      [-.0245, -.0128, -.0058, .0028, .00028], [-.0215, -.0136, -.0055, .0028, .00066],
      [0, -.0139, -.0054, .0029, .00082], [.0215, -.0136, -.0055, .0028, .00066],
      [.0245, -.0128, -.0058, .0028, .00028]
    ];
    const botWingSec = [
      [-.0210, -.0092, -.0032, -.0005, .00024], [0, -.0096, -.0030, -.0005, .00068],
      [.0210, -.0092, -.0032, -.0005, .00024]
    ];
    const topWing = new Mesh(foil(topWingSec), mainMat);
    const botWing = new Mesh(foil(botWingSec), accentMat);
    const leadingEdge = new Mesh(foil(topWingSec.map(([x, f, b, y, th]) =>
      [x, f, f + (b - f) * .22, y + .00024, th * .52])), edgeMat);

    const strutMat = new MeshStandardMaterial({ color: 0x7c5a43, roughness: .7 });
    materials.push(strutMat);
    for (const sx of [-.0145, .0145]) {
      const strut = new Mesh(new CylinderGeometry(.00038, .00038, .0036, 6), strutMat);
      strut.position.set(sx, .0012, -.0082);
      root.add(strut);
    }
    const prop = makeProp(.0076);
    prop.position.z = -.0268;
    props.push(prop);
    wingtipOffset = [.0245, .0028, -.0085];
    root.add(body, noseCap, topWing, botWing, leadingEdge, tail, fin, canopy, prop);
  } else if (style.archetype === 'seaplane') {
    // Sleek coastal floatplane with twin pontoons and rose-coral wingtip accents (Ocean)
    const body = new Mesh(fuselageGeometry(1.02, 1.0), mainMat);
    const wingSec = [
      [-.0268, -.0098, -.0058, .0018, .00025], [-.0235, -.0118, -.0056, .0016, .00068],
      [-.006, -.0136, -.0048, .0012, .00115], [.006, -.0136, -.0048, .0012, .00115],
      [.0235, -.0118, -.0056, .0016, .00068], [.0268, -.0098, -.0058, .0018, .00025]
    ];
    const wing = new Mesh(foil(wingSec), mainMat);
    const leadingEdge = new Mesh(foil(wingSec.map(([x, f, b, y, th]) =>
      [x, f, f + (b - f) * .22, y + .00024, th * .50])), edgeMat);

    // Coral-pink wingtip bands
    for (const side of [-1, 1]) {
      const tipBand = new Mesh(foil([
        [side * .0185, -.0122, -.0056, .0018, .00072],
        [side * .0255, -.0104, -.0057, .0019, .00042]
      ].sort((a, b) => a[0] - b[0])), accentMat);
      root.add(tipBand);
    }

    // Twin sleek pontoons below wings
    const floatMat = new MeshStandardMaterial({ color: style.floatColor, roughness: .55, metalness: .12 });
    materials.push(floatMat);
    const pontoonGeo = fuselageGeometry(.52, .68);
    for (const sx of [-.0082, .0082]) {
      const pontoon = new Mesh(pontoonGeo, floatMat);
      pontoon.position.set(sx, -.0036, -.0055);
      root.add(pontoon);
    }
    const prop = makeProp(.0078);
    prop.position.z = -.0278;
    props.push(prop);
    wingtipOffset = [.0268, .0018, -.0074];
    root.add(body, wing, leadingEdge, tail, fin, canopy, prop);
  } else if (style.archetype === 'skiplane') {
    // High-wing Nordic arctic ski-plane with crimson livery & twin skis (Aurora)
    const body = new Mesh(fuselageGeometry(1.04, 1.0), mainMat);
    const wingSec = [
      [-.0262, -.0116, -.0062, .0023, .00026], [-.0210, -.0128, -.0058, .0022, .00070],
      [0, -.0132, -.0056, .0022, .00110], [.0210, -.0128, -.0058, .0022, .00070],
      [.0262, -.0116, -.0062, .0023, .00026]
    ];
    const wing = new Mesh(foil(wingSec), mainMat);
    const leadingEdge = new Mesh(foil(wingSec.map(([x, f, b, y, th]) =>
      [x, f, f + (b - f) * .24, y + .00024, th * .52])), edgeMat);

    // Nordic red stripe along wingtips
    for (const side of [-1, 1]) {
      const stripe = new Mesh(foil([
        [side * .0175, -.0129, -.0059, .0024, .00074],
        [side * .0252, -.0118, -.0062, .0024, .00038]
      ].sort((a, b) => a[0] - b[0])), accentMat);
      root.add(stripe);
    }

    const skiMat = new MeshStandardMaterial({ color: style.skiColor, roughness: .58, metalness: .2 });
    materials.push(skiMat);
    for (const sx of [-.0068, .0068]) {
      const ski = new Mesh(foil([
        [-.0012, -.014, .006, -.0036, .00035], [.0012, -.014, .006, -.0036, .00035]
      ]), skiMat);
      ski.position.x = sx;
      root.add(ski);
    }
    const prop = makeProp(.0078);
    prop.position.z = -.0278;
    props.push(prop);
    wingtipOffset = [.0262, .0023, -.0082];
    root.add(body, wing, leadingEdge, tail, fin, canopy, prop);
  } else {
    // 1930s Art Deco Streamline Twin-Prop (DC-3 / Electra) for Midnight Manhattan
    const body = new Mesh(fuselageGeometry(1.16, 1.08), mainMat);
    const wingSec = [
      [-.0285, -.0085, -.0046, .0012, .00022], [-.0230, -.0116, -.0048, .0010, .00066],
      [-.007, -.0148, -.0036, .0006, .00124], [.007, -.0148, -.0036, .0006, .00124],
      [.0230, -.0116, -.0048, .0010, .00066], [.0285, -.0085, -.0046, .0012, .00022]
    ];
    const wing = new Mesh(foil(wingSec), mainMat);
    const leadingEdge = new Mesh(foil(wingSec.map(([x, f, b, y, th]) =>
      [x, f, f + (b - f) * .20, y + .00025, th * .52])), edgeMat);

    // Dual wing-mounted engine nacelles + twin propellers
    const nacelleGeo = new CylinderGeometry(.0016, .0019, .0095, 10);
    nacelleGeo.rotateX(Math.PI / 2);
    for (const sx of [-.0098, .0098]) {
      const nacelle = new Mesh(nacelleGeo, accentMat);
      nacelle.position.set(sx, .0007, -.0128);
      const p = makeProp(.0056);
      p.position.set(sx, .0007, -.0180);
      props.push(p);
      root.add(nacelle, p);
    }
    wingtipOffset = [.0285, .0012, -.0066];
    root.add(body, wing, leadingEdge, tail, fin, canopy);
  }

  if (style.navigationLights) root.add(wingtipLights(wingtipOffset[0], wingtipOffset[2], true));
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.material.transparent = true;
    mesh.renderOrder = props.includes(mesh) || mesh.material === edgeMat ? 32 : 31;
  });
  return { root, props, materials, wingtipOffset };
}

function ribbon(color, shade) {
  const geometry = new BufferGeometry();
  for (const [attribute, size] of [['position', 3], ['thread', 2]]) {
    geometry.setAttribute(attribute, new Float32BufferAttribute(
      new Float32Array(RIBBON_POINTS * 2 * size), size
    ).setUsage(DynamicDrawUsage));
  }
  const indices = [];
  for (let i = 0; i < (RIBBON_POINTS - 1) * 2; i += 2) {
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { uSilk: { value: new Color(color) }, uShade: { value: new Color(shade) }, uBoost: { value: 1 } },
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */`
      attribute vec2 thread;
      varying vec2 vThread;
      void main() {
        vThread=thread;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uSilk, uShade;
      uniform float uBoost;
      varying vec2 vThread;
      void main() {
        float age=vThread.y;
        float silk=exp(-3.0*vThread.x*vThread.x)*(1.0-smoothstep(.66,1.0,abs(vThread.x)));
        float fade=smoothstep(.0,.06,age)*(1.0-smoothstep(.16,1.0,age));
        float fibers=.90+.10*sin(age*34.0+vThread.x*3.2);
        vec3 ink=mix(uSilk,uShade,smoothstep(-.16,.76,vThread.x)*.58);
        gl_FragColor=vec4(ink,min(.78,silk*fade*fibers*.54*uBoost));
      }
    `
  }));
  mesh.renderOrder = 19;
  mesh.frustumCulled = false;
  return mesh;
}

const FLOURISH_TYPES = ['barrelRoll', 'orbitLoop', 'swoopWave', 'wingWaggle'];

export class AircraftSystem {
  constructor(scene, world = 'ocean', options = {}) {
    this.world = world;
    const style = { ...FLIGHT_STYLES[world], ...options };
    this.style = style;
    const { root, props, materials, wingtipOffset } = makePlane(style);
    this.root = root;
    this.props = props;
    this.wingtipOffset = wingtipOffset;
    this.paint = materials.map((material) => ({ material, base: material.color.clone(), opacity: material.opacity }));
    this.screen = new Vector2();
    this.tangent = new Vector2(0, -1);
    this.velocity = new Vector3();
    this.airVelocity = new Vector3();
    this.projected = new Vector3();
    this.look = new Vector3();
    this.before = new Vector3();
    this.after = new Vector3();
    this.position = new Vector3();
    this.turn = new Vector2();
    this.hovered = false;
    this.hoverLift = 0;
    this.time = 0;
    this.roll = 0;
    this.extraRoll = 0;
    this.maneuver = null;

    // Autonomous aerobatic flourish scheduler (triggers every ~7-10s without requiring user clicks)
    const routeSeed = style.route.seed;
    this.flourish = null;
    this.flourishIndex = Math.floor(routeSeed) % FLOURISH_TYPES.length;
    this.nextFlourishAt = 4.6 + (routeSeed % 2.4);

    this.trail = Array.from({ length: WAKE_SAMPLES }, () => new Vector4(-4, -4, -30, 0));
    this.trailFlight = Array.from({ length: WAKE_SAMPLES }, () => new Vector4(0, -1, 0, 0));
    this.trailWrite = 0;
    this.lastSample = -Infinity;
    this.lastRibbon = -Infinity;
    this.ribbonWrite = 0;
    this.ribbonCount = 0;
    this.ribbons = [-1, 1].map((side) => ({
      side, mesh: ribbon(style.silk, style.silkShade), tip: new Vector3(),
      history: Array.from({ length: RIBBON_POINTS }, () => ({
        tip: new Vector3(), tangent: new Vector2(), time: 0
      }))
    }));

    this.shadow = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uPlane: { value: this.screen }, uTangent: { value: this.tangent },
        uAltitude: { value: 0 }, uScale: { value: 1 }, uBank: { value: 0 },
        uTint: { value: new Color(style.shadow) }, uOpacity: { value: style.shadowOpacity ?? .30 },
        uBiplane: { value: style.archetype === 'biplane' ? 1 : 0 }
      },
      vertexShader: screenVertex,
      fragmentShader: /* glsl */`
        varying vec2 vScreen;
        uniform vec2 uPlane, uTangent;
        uniform float uAltitude, uScale, uBank, uOpacity, uBiplane;
        uniform vec3 uTint;
        float bar(vec2 p, vec2 radius, float penumbra) {
          return 1.0-smoothstep(0.0,penumbra,length(max(abs(p)-radius,0.0)));
        }
        void main() {
          vec2 p=vScreen-uPlane-vec2(.072,.082)*mix(.76,1.24,uAltitude);
          if (dot(p,p)>.0030) discard;
          vec2 across=vec2(-uTangent.y,uTangent.x);
          p=vec2(dot(p,across),-dot(p,uTangent))/uScale;
          float soft=mix(.0028,.0082,uAltitude);
          float span=.024*max(.28,abs(cos(uBank)));
          float wing=bar(p+vec2(0,.0085),vec2(span,.0016),soft*.83);
          if (uBiplane>.5) wing=max(wing,bar(p+vec2(0,.0045),vec2(span*.86,.0014),soft*.83));
          float shape=max(bar(p,vec2(.0015,.022),soft),
            max(wing, bar(p-vec2(0,.016),vec2(.0072,.0014),soft*.64)));
          gl_FragColor=vec4(uTint,shape*uOpacity*mix(1.08,.88,uAltitude));
        }
      `
    }));
    this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 11;
    scene.add(root, this.shadow, ...this.ribbons.map(({ mesh }) => mesh));
  }

  scheduleFlourish(time) {
    if (this.flourish && time < this.flourish.end) return;
    if (this.flourish && time >= this.flourish.end) this.flourish = null;
    if (time < Math.max(10.5, this.nextFlourishAt)) return;
    if (this.maneuver && time < this.maneuver.end) {
      this.nextFlourishAt = this.maneuver.end + 3.2;
      return;
    }
    const type = FLOURISH_TYPES[this.flourishIndex % FLOURISH_TYPES.length];
    this.flourishIndex++;
    const dir = (this.flourishIndex % 2 === 0 ? 1 : -1);
    const durations = { barrelRoll: 2.5, orbitLoop: 3.7, swoopWave: 3.2, wingWaggle: 2.1 };
    const duration = durations[type];
    this.flourish = { type, start: time, end: time + duration, duration, dir };
    this.nextFlourishAt = time + duration + 5.8 + ((this.flourishIndex * 1.73 + this.style.route.seed) % 3.4);
  }

  flightAt(time, out) {
    const r = this.style.route;
    // Unified cinematic choreography for ALL 4 worlds:
    // Phase 1 (0 -> 4.2s): Enter smoothly from bottom (cz + 0.62) and settle dead-center in the cabin window.
    // Phase 2 (4.2s+): Cruise smoothly right at the center of the window while the camera slowly magnifies.
    const t = time + r.seed * 2.5;
    const cx = this.centerX ?? 0;
    const cz = this.centerZ ?? 0;
    const enterT = clamp(time / 4.2, 0, 1);
    const enterEase = 1 - (1 - enterT) ** 3;
    const settleT = clamp((time - 3.6) / 2.2, 0, 1);
    const settleEase = settleT * settleT * (3 - 2 * settleT);

    const cruiseX = r.ampX * .22 * Math.sin(t * r.freqX) + r.ampX2 * .20 * Math.sin(t * r.freqX2 + r.seed);
    const cruiseZ = r.ampZ * .28 * Math.sin(t * r.freqZ + r.seed * 1.4) + .008 * Math.cos(t * r.freqX * 1.3);

    const climbZ = (cz + .62) * (1 - enterEase) + cz * enterEase;
    const climbSway = .028 * Math.sin(enterT * Math.PI * 1.2) * (1 - settleEase);

    const x = cx + climbSway + cruiseX * settleEase;
    const z = climbZ * (1 - settleEase) + (cz + cruiseZ) * settleEase;
    const altitude = r.altBase + .016 * Math.sin(enterT * Math.PI) * (1 - settleEase)
      + r.altAmp * Math.sin(t * .41 + r.seed) + .004 * Math.sin(t * .89);
    out.set(x, altitude, z);

    // Autonomous aerobatic flourishes (only after centered entry + slow magnification complete)
    const fl = this.flourish;
    if (fl && time >= fl.start && time <= fl.end && time > 13.0) {
      const u = clamp((time - fl.start) / fl.duration, 0, 1);
      const env = Math.sin(Math.PI * u);
      const smooth = env * env;
      if (fl.type === 'orbitLoop') {
        const angle = u * Math.PI * 2;
        const radius = .058 * smooth;
        out.x += fl.dir * radius * (1 - Math.cos(angle));
        out.z -= radius * Math.sin(angle);
        out.y += .016 * Math.sin(Math.PI * u);
      } else if (fl.type === 'barrelRoll') {
        out.x += fl.dir * .030 * Math.sin(Math.PI * u) * Math.sin(Math.PI * u);
        out.y += .014 * Math.sin(Math.PI * u);
      } else if (fl.type === 'swoopWave') {
        out.y += -.016 * Math.sin(Math.PI * 2 * u) * env;
        out.z += -.022 * Math.sin(Math.PI * u);
      }
    }

    // Manual interactive maneuver (click / hover preserved!)
    const arc = this.maneuver;
    if (arc) {
      const u = clamp((time - arc.start) / arc.duration, 0, 1);
      const envelope = Math.sin(Math.PI * u) ** 3;
      out.x += arc.lateral.x * envelope * arc.width;
      out.z += arc.lateral.y * envelope * arc.width;
      out.y += envelope * arc.lift;
    }
    if (arc?.boostAt !== undefined) {
      const u = clamp((time - arc.boostAt) / 2.3, 0, 1);
      const accent = Math.sin(Math.PI * u) ** 3;
      out.x += arc.lateral.x * accent * .026;
      out.z += arc.lateral.y * accent * .026;
      out.y += accent * .018;
    }
    return out;
  }

  update(time, dt, camera) {
    this.time = time;
    if (camera && camera.position.y > 0.1) {
      const alt = this.style.route.altBase;
      this.centerX = (camera.position.x / camera.position.y) * alt;
      this.centerZ = (camera.position.z / camera.position.y) * alt;
    }
    this.scheduleFlourish(time);

    const step = .016;
    const p = this.flightAt(time, this.position);
    const a = this.flightAt(time - step, this.before);
    const b = this.flightAt(time + step, this.after);
    this.velocity.subVectors(b, a).multiplyScalar(.5 / step);

    // Combine local motion with forward (-Z) airspeed so heading always flies gracefully forward along S-curves,
    // while orbitLoop briefly curves into a true full 360° airborne circle!
    const fl = this.flourish;
    let airForward = FORWARD_AIRSPEED;
    let flourishRoll = 0;
    let ribbonBoost = 1;
    if (fl && time >= fl.start && time <= fl.end) {
      const u = clamp((time - fl.start) / fl.duration, 0, 1);
      const smooth = u * u * (3 - 2 * u);
      if (fl.type === 'orbitLoop') {
        // Reduce forward bias at the middle of the loop so the aircraft truly orbits 360°
        airForward = FORWARD_AIRSPEED * (1 - .82 * Math.sin(Math.PI * u) ** 2);
        ribbonBoost = 1 + .32 * Math.sin(Math.PI * u);
      } else if (fl.type === 'barrelRoll') {
        flourishRoll = fl.dir * Math.PI * 2 * smooth;
        ribbonBoost = 1 + .40 * Math.sin(Math.PI * u);
      } else if (fl.type === 'wingWaggle') {
        flourishRoll = fl.dir * .44 * Math.sin(u * Math.PI * 4) * Math.sin(Math.PI * u);
      } else if (fl.type === 'swoopWave') {
        ribbonBoost = 1 + .28 * Math.sin(Math.PI * u);
      }
    }

    this.airVelocity.set(this.velocity.x, this.velocity.y, this.velocity.z - airForward);
    const ax = (a.x + b.x - 2 * p.x) / (step * step);
    const az = (a.z + b.z - 2 * p.z) / (step * step);
    const speed = Math.hypot(this.airVelocity.x, this.airVelocity.z);
    const turnRate = (this.airVelocity.z * ax - this.airVelocity.x * az) / Math.max(.00012, speed ** 2);
    const yaw = Math.atan2(-this.airVelocity.x, -this.airVelocity.z);
    const bank = clamp(Math.atan(turnRate * speed * 5.4), -.62, .62);
    this.roll += (bank - this.roll) * (time === 0 ? 1 : 1 - Math.exp(-dt * 7.2));
    this.extraRoll = flourishRoll;
    const totalRoll = this.roll + this.extraRoll;

    this.hoverLift += ((this.hovered ? .005 : 0) - this.hoverLift) * (1 - Math.exp(-dt * 4.8));
    const altitude = clamp((p.y + this.hoverLift - (this.style.route.altBase - .026)) / .056, 0, 1);
    const scale = .95 + altitude * .14;
    this.root.position.set(p.x, p.y + this.hoverLift, p.z);
    this.root.scale.setScalar(scale);
    this.root.rotation.set(clamp(Math.atan2(this.velocity.y, speed) * 1.05, -.30, .30),
      yaw, totalRoll, 'YXZ');
    for (let i = 0; i < this.props.length; i++) {
      this.props[i].rotation.z = time * (86 + i * 7) * (i % 2 === 0 ? 1 : -1);
    }
    this.root.updateMatrixWorld(true);

    this.projected.copy(this.root.position).project(camera);
    this.look.copy(this.root.position).addScaledVector(this.airVelocity, .1).project(camera);
    this.screen.set((1 + this.projected.x) * .5, (1 - this.projected.y) * .5);
    this.tangent.set(this.look.x - this.projected.x, this.projected.y - this.look.y).normalize();

    const shadow = this.shadow.material.uniforms;
    shadow.uAltitude.value = altitude;
    shadow.uScale.value = scale;
    shadow.uBank.value = totalRoll;

    if (time - this.lastSample >= SAMPLE_INTERVAL) {
      this.lastSample = time;
      this.trail[this.trailWrite].set(this.screen.x, this.screen.y, time, this.root.position.y);
      this.trailFlight[this.trailWrite].set(this.tangent.x, this.tangent.y, speed, turnRate);
      this.trailWrite = (this.trailWrite + 1) % this.trail.length;
    }
    this.updateRibbons(time, ribbonBoost);
  }

  updateRibbons(time, boost = 1) {
    const record = time - this.lastRibbon >= .042;
    const [wx, wy, wz] = this.wingtipOffset;
    for (const { side, mesh, tip, history } of this.ribbons) {
      mesh.material.uniforms.uBoost.value = boost;
      tip.set(side * wx, wy, wz).applyMatrix4(this.root.matrixWorld);
      if (record) {
        const point = history[this.ribbonWrite];
        point.tip.copy(tip);
        point.tangent.copy(this.tangent);
        point.time = time;
      }
      const position = mesh.geometry.attributes.position;
      const thread = mesh.geometry.attributes.thread;
      const available = Math.min(RIBBON_POINTS - 1, this.ribbonCount + Number(record));
      let rows = 0;
      for (let i = 0; i <= available; i++) {
        const point = i === 0 ? null : history[(this.ribbonWrite + RIBBON_POINTS + Number(record) - i) % RIBBON_POINTS];
        const age = point ? (time - point.time) / RIBBON_SECONDS : 0;
        if (age > 1) break;
        const p = point?.tip ?? tip;
        const t = point?.tangent ?? this.tangent;
        const curl = side * (.0048 * age + Math.sin(7.8 * age + time * .72) * .0042 * age ** 1.2);
        const width = .00075 + .0030 * age ** .82;
        // Trail drifts gently backward (+Z) with the passing air/ground scroll so contrails flow naturally behind a forward-flying plane!
        const driftZ = .052 * age;
        for (const edge of [-1, 1]) {
          const offset = curl + width * edge;
          const index = rows * 2 + (edge === 1 ? 1 : 0);
          position.setXYZ(index, p.x - t.y * offset + .008 * age,
            p.y - .018 * age + .004 * age * Math.cos(age * 8), p.z + t.x * offset + driftZ);
          thread.setXY(index, edge, age);
        }
        rows++;
      }
      position.needsUpdate = thread.needsUpdate = true;
      mesh.geometry.setDrawRange(0, Math.max(0, rows - 1) * 6);
    }
    if (record) {
      this.ribbonWrite = (this.ribbonWrite + 1) % RIBBON_POINTS;
      this.ribbonCount = Math.min(RIBBON_POINTS - 1, this.ribbonCount + 1);
      this.lastRibbon = time;
    }
  }

  veil({ density, tint }) {
    for (const { material, base, opacity } of this.paint) {
      material.color.copy(base).lerp(tint, density * .26);
      material.opacity = opacity * (1 - density * .38);
    }
  }

  hit(screen, raycaster) {
    if (screen.distanceToSquared(this.screen) > .044 ** 2) return false;
    return raycaster.intersectObject(this.root, true).length > 0 ||
      screen.distanceToSquared(this.screen) < .027 ** 2;
  }

  hover(active) {
    if (active && !this.hovered && (!this.maneuver || this.time >= this.maneuver.end)) {
      this.steer(this.screen, true);
    }
    this.hovered = active;
  }

  steer(screen, gentle = false) {
    if (this.maneuver && this.time < this.maneuver.end && !this.maneuver.gentle) return;
    const dx = this.airVelocity.x, dz = this.airVelocity.z;
    this.turn.set(-dz, dx).normalize();
    const side = (screen.x - this.screen.x) * this.turn.x + (screen.y - this.screen.y) * this.turn.y;
    if (side > 0 || this.turn.x * (this.screen.x - .5) + this.turn.y * (this.screen.y - .5) > .17) this.turn.negate();
    const continuing = this.maneuver && this.time < this.maneuver.end;
    if (continuing && !gentle) {
      this.maneuver.boostAt = this.time;
      this.maneuver.end = this.time + 2.3;
      this.maneuver.gentle = false;
      return;
    }
    this.maneuver = {
      end: this.time + (gentle ? 2.1 : 2.85), start: this.time, lateral: this.turn.clone(), gentle,
      duration: gentle ? 2.1 : 2.85, width: gentle ? .028 : .060, lift: gentle ? .012 : .026
    };
    // Click also sparks a playful barrel roll if no flourish is currently running!
    if (!gentle && (!this.flourish || this.time >= this.flourish.end)) {
      const dir = this.turn.x >= 0 ? 1 : -1;
      this.flourish = { type: 'barrelRoll', start: this.time, end: this.time + 2.2, duration: 2.2, dir };
      this.nextFlourishAt = this.time + 8.5;
    }
  }
}
