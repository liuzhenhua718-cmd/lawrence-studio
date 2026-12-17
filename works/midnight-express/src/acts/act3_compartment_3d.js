import { dialArt, paperGrain, ticketArt } from './prop_art.js';
import * as THREE from '../../vendor/three.module.js';
import { MATERIALS, PALETTE } from '../core/palette.js';
import {
  CityParallaxWorld, TRACK_LAMP_ORIGIN_Z, TRACK_LAMP_SPACING, TRACK_LAMP_SPEED, TRACK_LAMP_X, TRACK_LAMP_Y,
} from './city_parallax_3d.js';

const { clamp, damp, degToRad, euclideanModulo, lerp, radToDeg } = THREE.MathUtils;
const TAU = 2 * Math.PI;
const WALL_Z = -0.88;
const TABLE_Y = 0.87;
const WATCH_RADIUS = 0.177;
const DIAL_Y = 0.057;
const OPEN_ANGLE = degToRad(112);
const WINDOW = { x: -0.73, y: 1.83, w: 2.76, h: 1.50, r: 0.14 };
const LABELS = {
  watch_crown: ['OPEN POCKET WATCH', 'LEAVE WATCH'],
  watch_dial: ['TURN THE MINUTE HAND'],
  lamp_chain: ['PULL TABLE LAMP'],
  ticket: ['TURN OVER TICKET'],
  coffee: ['ESPRESSO'],
  exit_corridor: ['RETURN TO CORRIDOR'],
};

const worldVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = (normalMatrix * normal) * mat3(viewMatrix);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Same linear-output convention and material tuning as the corridor relight pass.
const surfaceFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uTint;
  uniform vec4 uFinish;
  uniform int uPattern;
  uniform int uDebug;
  uniform sampler2D uMap;
  uniform bool uHasMap;
  uniform float uLamp;
  uniform vec3 uLampPos;
  uniform vec2 uTrackDepth;
  uniform float uTrackX[4];
  uniform vec3 uEmission;
  uniform float uLampEmission;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;

  float filteredBand(float phase, float low, float high) {
    return smoothstep(low, high, sin(phase)) * (1.0 - smoothstep(0.5, 2.8, fwidth(phase)));
  }

  vec3 finishColor(vec3 n) {
    vec3 base = uColor;
    if (uPattern == 1) {
      vec2 grain = mix(vWorld.yx, vWorld.zx, smoothstep(0.34, 0.75, abs(n.y)));
      float bend = 1.8 * sin(grain.y * 5.0 + grain.x * 6.0)
                 + 0.75 * sin(grain.y * 19.0 + grain.x * 12.0);
      float fibers = filteredBand(grain.x * 233.0 + bend, 0.36, 0.92);
      float pores = filteredBand(grain.x * 605.0 + bend * 2.8, 0.63, 0.94);
      base *= 1.04 + 0.15 * sin(grain.x * 41.0 + bend) - 0.27 * fibers - 0.14 * pores;
    } else if (uPattern == 2 || uPattern == 4) {
      float brush = (vWorld.y + vWorld.x * 0.11 + vWorld.z * 0.41) * 725.0;
      base *= 1.0 - 0.14 * filteredBand(brush, 0.15, 0.92);
    } else if (uPattern == 3 || uPattern == 5) {
      float warp = filteredBand(vWorld.y * 590.0 + vWorld.z * 190.0, 0.15, 0.9);
      float weft = filteredBand(vWorld.x * 630.0, 0.15, 0.9);
      base *= 0.96 + 0.11 * warp - 0.14 * weft;
    }
    if (uHasMap) base *= texture2D(uMap, vUv).rgb;
    return base * uTint;
  }

  void main() {
    vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 eye = cameraPosition - vWorld;
    vec3 v = normalize(eye);
    vec3 base = finishColor(n);
    vec3 lampRay = uLampPos - vWorld + vec3(0.0, 0.001, 0.0);
    vec3 l = normalize(lampRay);
    float key = max(dot(n, l), 0.0);
    float glint = pow(max(dot(n, normalize(v + l + vec3(0.0, 0.001, 0.0))), 0.0), uFinish.y);
    vec3 warm = vec3(1.0, 0.57, 0.31) * uLamp / (0.34 + 1.18 * dot(lampRay, lampRay));
    vec3 lamp = warm * (base * (0.18 + key * uFinish.z * 0.92)
                        + uFinish.x * glint * 0.27 * smoothstep(0.0, 0.25, key));
    vec3 fillDir = normalize(vec3(-0.34, 0.78, 0.65));
    float fill = max(dot(n, fillDir), 0.0);
    float studioGlint = pow(max(dot(n, normalize(fillDir + v)), 0.0), max(5.0, uFinish.y * 0.24));
    vec3 rimDir = normalize(vec3(0.12, 0.37, -0.92));
    float rim = max(dot(n, rimDir), 0.0);
    vec3 ambient = base * (0.18 + fill * 0.10 + rim * vec3(0.06, 0.17, 0.36))
                  + vec3(0.004, 0.009, 0.020)
                  + vec3(0.18, 0.28, 0.46) * studioGlint * uFinish.x * 0.22;
    if (uPattern == 5) ambient += base * 0.18 * pow(1.0 - abs(dot(n, v)), 2.0);

    // Each exterior lamp projects through the chamfered window aperture. The
    // moving girder masks are evaluated in the same reversible world time.
    vec3 travel = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec3 ray = vec3(uTrackX[i], uTrackDepth.x, uTrackDepth.y) - vWorld;
      float crossing = (${WALL_Z} - vWorld.z) / min(-0.0001, ray.z);
      vec2 pane = vWorld.xy + ray.xy * crossing - vec2(${WINDOW.x}, ${WINDOW.y});
      vec2 edge = vec2(${WINDOW.w / 2}, ${WINDOW.h / 2}) - abs(pane);
      float aperture = smoothstep(-0.035, 0.025, min(min(edge.x, edge.y), edge.x + edge.y - 0.09));
      float girder = smoothstep(0.06, 0.22, abs(pane.x + 0.78 * pane.y + uTrackX[i] * 0.32));
      float beam = aperture * mix(0.16, 1.0, girder) * step(0.0, crossing) * step(crossing, 1.0);
      float incidence = max(dot(n, normalize(ray)), 0.0);
      travel += vec3(0.31, 0.44, 0.69) * beam * incidence
                * (base + 0.026) / (0.78 + dot(ray, ray) * 0.49);
    }
    vec3 light = lamp + travel * mix(1.5, 0.84, uLamp);
    float edgeInk = pow(1.0 - abs(dot(n, v)), 2.0) * uFinish.w * 0.65;
    vec3 color = (ambient + light) * (1.0 - edgeInk) + uEmission * (1.0 + uLampEmission * uLamp);
    if (uDebug == 1) color = base;
    if (uDebug == 2) color = vec3(clamp(length(eye) / 8.0, 0.0, 1.0));
    if (uDebug == 3) color = n * 0.5 + 0.5;
    if (uDebug == 4) color = light;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const coffeeFragment = /* glsl */ `
  uniform float uPhase;
  uniform float uSpeed;
  uniform float uLamp;
  uniform int uDebug;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float radius = length(p);
    float frequency = 24.0 + uSpeed * 6.5;
    float wave = radius * frequency - uPhase;
    float amplitude = 0.029 * uSpeed * smoothstep(0.0, 0.17, radius)
                          * (1.0 - smoothstep(0.81, 1.0, radius));
    vec2 slope = amplitude * cos(wave) * p / max(radius, 0.001);
    vec3 n = normalize(vNormal + vec3(slope.x, 0.0, -slope.y));
    vec3 eye = cameraPosition - vWorld;
    vec3 reflected = reflect(-normalize(eye), n);
    vec2 highlight = p - vec2(-0.23, 0.27)
                     + vec2(reflected.x, -reflected.z - 0.39) * 0.54;
    float oval = exp(-dot(highlight * vec2(2.6, 4.7), highlight * vec2(2.6, 4.7)));
    float ripple = sin(wave) * amplitude * (0.5 + 0.5 * oval);
    vec3 base = vec3(0.044, 0.020, 0.012);
    vec3 light = vec3(0.77, 0.40, 0.16) * oval * uLamp * 0.46;
    vec3 color = base + light + ripple * vec3(0.25, 0.17, 0.10);
    color += vec3(0.13, 0.065, 0.026) * smoothstep(0.82, 1.0, radius);
    if (uDebug == 1) color = base;
    if (uDebug == 2) color = vec3(clamp(length(eye) / 8.0, 0.0, 1.0));
    if (uDebug == 3) color = n * 0.5 + 0.5;
    if (uDebug == 4) color = light;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const glassFragment = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - vec2(0.60, 0.37)) * vec2(9.7, 12.6);
    float shade = exp(-dot(p, p));
    float shelf = exp(-pow((vUv.y - 0.12 + vUv.x * 0.046) * 36.0, 2.0));
    float edge = smoothstep(0.39, 0.50, abs(vUv.x - 0.5)) * 0.15;
    gl_FragColor = vec4(0.72, 0.45, 0.24, uOpacity * min(1.0, shade * 0.79 + shelf * 0.26 + edge));
    #include <colorspace_fragment>
  }
`;

const skylineFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRepeat;
  uniform float uOffset;
  varying vec2 vUv;
  void main() {
    float horizontal = vUv.x * uRepeat + uOffset;
    vec2 footprint = vec2(horizontal, vUv.y);
    float u = 1.0 - abs(mod(horizontal, 2.0) - 1.0);
    vec4 texel = textureGrad(uMap, vec2(u, vUv.y), dFdx(footprint), dFdy(footprint));
    gl_FragColor = vec4(texel.rgb * 0.78, texel.a * 0.78);
    #include <colorspace_fragment>
  }
`;

function roundedRect(path, x, y, w, h, r) {
  const right = x + w;
  const top = y + h;
  path.moveTo(x + r, y);
  path.lineTo(right - r, y);
  path.quadraticCurveTo(right, y, right, y + r);
  path.lineTo(right, top - r);
  path.quadraticCurveTo(right, top, right - r, top);
  path.lineTo(x + r, top);
  path.quadraticCurveTo(x, top, x, top - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  path.closePath();
  return path;
}

function frameGeometry(w, h, radius, rim, depth) {
  const shape = roundedRect(new THREE.Shape(), -w / 2, -h / 2, w, h, radius);
  shape.holes.push(roundedRect(new THREE.Path(), rim - w / 2, rim - h / 2,
    w - rim * 2, h - rim * 2, Math.max(0.012, radius - rim)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
}

function surfaceUV(geometry, w, h) {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  }
  return geometry;
}

const NUMBER_WINDOWS = [
  '.#..###', '##....#', '.#....#', '.#..###', '.#..#..', '###.###',
];

function towerArt(ctx, w, h, frozen) {
  const tiers = [[0, 0.30, 1], [0.12, 0.22, 0.76], [0.26, 0.15, 0.48], [0.39, 0.10, 0.22]];
  for (const [left, top, width] of tiers) {
    const facade = ctx.createLinearGradient(w * left, 0, w * (left + width), 0);
    facade.addColorStop(0, '#26384B');
    facade.addColorStop(0.25, '#344960');
    facade.addColorStop(0.68, '#1D2C40');
    facade.addColorStop(1, '#142236');
    ctx.fillStyle = facade;
    ctx.fillRect(w * left, h * top, w * width, h * (1 - top));
    ctx.fillStyle = '#44536A';
    ctx.fillRect(w * left, h * top, w * width, 2);
  }
  ctx.fillStyle = '#506176';
  ctx.fillRect(w * 0.495, h * 0.027, w * 0.014, h * 0.073);
  for (let rail = 1; rail < 8; rail++) {
    ctx.fillStyle = rail % 2 ? '#2F4159' : '#1B2B40';
    ctx.fillRect(w * (0.07 + rail * 0.106), h * 0.30, 2, h * 0.70);
  }
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 7; col++) {
      const lit = frozen && NUMBER_WINDOWS[row]?.[col] === '#';
      const ordinary = (row * 11 + col * 19 + row * col * 3) % 23;
      ctx.fillStyle = lit ? '#F3BC69' : ordinary < 4 && (!frozen || row >= 6) ? '#BD8A58' : '#4B5B67';
      const x = w * (0.145 + col * 0.108);
      const y = h * (0.342 + row * 0.048);
      if (lit) {
        ctx.shadowColor = '#E0A456';
        ctx.shadowBlur = 3;
      }
      ctx.fillRect(x, y, w * 0.052, h * 0.024);
      ctx.shadowBlur = 0;
    }
  }
}

function signedAngle(deg) {
  return euclideanModulo(deg + 180, 360) - 180;
}

export class Act3CompartmentScene {
  constructor(renderer, timeSystem, assets = {}) {
    this.renderer = renderer;
    this.timeSystem = timeSystem;
    this.scene = new THREE.Scene();
    this.scene.name = 'The City Beyond the Glass';
    this.scene.background = new THREE.Color(PALETTE.midnight);
    this.camera = new THREE.PerspectiveCamera(39, 1, 0.018, 110);
    this.interior = new THREE.Group();
    this.scene.add(this.interior);
    this.city = new CityParallaxWorld(timeSystem, assets);
    // Align the curved hand-drawn Dark Deco Manhattan panorama cleanly outside the -Z window
    this.city.group.rotation.y = Math.PI / 2;
    this.city.group.scale.set(1, 1, 1);
    this.city.group.position.set(9.4, -2.4, WALL_Z - 0.5);
    this.scene.add(this.city.group);
    this.textures = new Set();
    this.materials = new Set();
    this.targets = [];
    this.blockers = [];
    this.workSize = new THREE.Vector2(1280, 720);
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.dialPlane = new THREE.Plane();
    this.dialPoint = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.overviewEye = new THREE.Vector3();
    this.overviewAim = new THREE.Vector3();
    this.pointer = new THREE.Vector2();
    this.cameraSide = new THREE.Vector3();

    this.lidOpen = false;
    this.focusMode = 'overview';
    this.focusAmount = 0;
    this.lidAngle = 0;
    this.lidVelocity = 0;
    this.watchDrag = null;
    this.selectedAngle = null;
    this.selectedAt = 0;
    this.nudge = 0;
    this.lampOn = true;
    this.lampLevel = 1;
    this.lampTarget = 1;
    this.lampMemory = 1;
    this.chainPull = 0;
    this.chainVelocity = 0;
    this.lampDrag = null;
    this.ticketFlipped = false;
    this.ticketProgress = 0;
    this.debugMode = 0;
    this.elapsed = 0;
    this.disposed = false;

    this.light = {
      uLamp: { value: 1 },
      uLampPos: { value: new THREE.Vector3() },
      uTrackX: { value: new Float32Array(4) },
      uTrackDepth: { value: new THREE.Vector2() },
    };
    this.configureCity(assets);
    this.buildRoom();
    this.buildTower();
    this.buildWatch();
    this.buildCoffee();
    this.buildLamp();
    this.buildTicket();
    this.update(0);
  }

  texture(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, this.renderer?.capabilities?.getMaxAnisotropy?.() ?? 1);
    this.textures.add(texture);
    return texture;
  }

  shader(options) {
    const material = new THREE.ShaderMaterial({ vertexShader: worldVertex, toneMapped: false, ...options });
    this.materials.add(material);
    return material;
  }

  surface(type, options = {}) {
    const tuning = { ...MATERIALS[type], ...options };
    return this.shader({
      name: options.name ?? type,
      fragmentShader: surfaceFragment,
      side: options.side ?? THREE.FrontSide,
      uniforms: {
        ...this.light,
        uColor: { value: new THREE.Color(tuning.baseColor) },
        uTint: { value: new THREE.Color(tuning.tint) },
        uFinish: { value: new THREE.Vector4(tuning.specStrength, tuning.shininess,
          tuning.diffuseStrength, tuning.ink) },
        uPattern: { value: tuning.pattern },
        uDebug: { value: 0 },
        uMap: { value: options.map ?? null },
        uHasMap: { value: Boolean(options.map) },
        uEmission: { value: new THREE.Color(options.emission ?? '#000000')
          .multiplyScalar(options.emissionStrength ?? 1) },
        uLampEmission: { value: options.lampEmission ?? 0 },
      },
    });
  }

  mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  box(parent, material, x, y, z, w, h, d) {
    return this.mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  }

  turned(parent, material, profile, x = 0, y = 0, z = 0, segments = 96) {
    const points = profile.map(([r, height]) => new THREE.Vector2(r, height));
    return this.mesh(parent, new THREE.LatheGeometry(points, segments), material, x, y, z);
  }

  ring(parent, material, radius, gauge, x, y, z, horizontal = true) {
    const mesh = this.mesh(parent, new THREE.TorusGeometry(radius, gauge, 12, 96), material, x, y, z);
    if (horizontal) mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  configureCity() {
    this.skylineBands = [];
    this.cityRail = null;
    this.ready = this.city.ready;
    this.light.uTrackDepth.value.set(1.65, WALL_Z - 2.4);
  }

  async loadSkylineBand(assets, file, x, height, tile, speed, order) {
    const path = `assets/city/${file}.png`;
    let texture;
    let owned;
    try {
      const source = await (assets[file] ?? assets[path] ?? new URL(`../../${path}`, import.meta.url).href);
      owned = !source?.isTexture;
      texture = owned ? await new THREE.TextureLoader().loadAsync(String(source)) : source;
    } catch {
      return;
    }
    if (this.disposed) {
      if (owned) texture.dispose();
      return;
    }
    if (owned) this.textures.add(texture);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    const span = 210;
    const material = this.shader({
      name: file,
      fragmentShader: skylineFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uMap: { value: texture }, uRepeat: { value: span / tile }, uOffset: { value: 0 } },
    });
    const band = this.mesh(this.city.group, new THREE.PlaneGeometry(span, height), material, x, 3.4, -10);
    band.rotation.y = -Math.PI / 2;
    band.renderOrder = order;
    this.city.ownedGeometries.push(band.geometry);
    this.skylineBands.push({ material, tile, speed });
    material.uniforms.uOffset.value = euclideanModulo(-this.timeSystem.t * speed / tile, 2);
  }

  hit(mesh, id) {
    mesh.userData.hit = id;
    this.targets.push(mesh);
    return mesh;
  }

  buildRoom() {
    const room = this.interior;
    this.wood = this.surface('wood', { baseColor: '#51382F' });
    const insetWood = this.surface('wood', { baseColor: '#45302C' });
    const railWood = this.surface('wood', { baseColor: '#68463A' });
    const panel = this.surface('wood', { baseColor: '#3B2A29' });
    const fabric = this.surface('velvet', { baseColor: '#682E38', pattern: 5, side: THREE.DoubleSide });
    const piping = this.surface('velvet', { baseColor: '#8B4850', pattern: 5 });
    this.brass = this.surface('brass');
    this.darkBrass = this.surface('brass', { baseColor: '#7D5937', specStrength: 0.64 });
    const nickel = this.surface('steel', { baseColor: '#65717B' });
    const gasket = this.surface('steel', { baseColor: '#232B35', specStrength: 0.15 });
    const carpet = this.surface('carpet', { baseColor: '#39262D' });

    // The wall and nested trim are actual open meshes. Off-axis views expose the reveal.
    const wall = roundedRect(new THREE.Shape(), -4.5, -0.15, 9, 3.85, 0.09);
    wall.holes.push(roundedRect(new THREE.Path(), WINDOW.x - 1.47, WINDOW.y - 0.84, 2.94, 1.68, 0.20));
    const wallMesh = this.mesh(room, new THREE.ExtrudeGeometry(wall,
      { depth: 0.15, bevelEnabled: false, curveSegments: 12 }), panel, 0, 0, WALL_Z - 0.075);
    this.blockers.push(wallMesh);
    const rebates = [
      [2.99, 1.73, 0.22, 0.064, 0.19, -0.145, railWood],
      [2.89, 1.63, 0.19, 0.047, 0.12, -0.171, nickel],
      [2.81, 1.55, 0.16, 0.027, 0.11, -0.217, gasket],
    ];
    for (const [w, h, r, rim, d, z, material] of rebates) {
      this.blockers.push(this.mesh(room, frameGeometry(w, h, r, rim, d), material,
        WINDOW.x, WINDOW.y, WALL_Z + z));
    }
    this.box(room, railWood, WINDOW.x, 1.045, WALL_Z + 0.083, 3.02, 0.065, 0.26);
    this.box(room, this.darkBrass, WINDOW.x, 1.066, WALL_Z + 0.215, 2.92, 0.011, 0.015);
    this.box(room, insetWood, -0.60, 0.44, WALL_Z + 0.06, 3.62, 0.81, 0.065);
    this.box(room, railWood, -0.60, 0.93, WALL_Z + 0.073, 3.62, 0.055, 0.11);
    for (const x of [-2.02, -0.85, 0.32]) {
      this.mesh(room, frameGeometry(1.02, 0.65, 0.045, 0.018, 0.016),
        this.wood, x, 0.48, WALL_Z + 0.103);
    }
    this.box(room, carpet, 0, -0.025, 1.78, 8.8, 0.05, 5.3);
    this.box(room, insetWood, 0, 2.77, WALL_Z + 0.10, 8.6, 0.065, 0.30);
    this.box(room, this.darkBrass, -0.73, 2.737, WALL_Z + 0.248, 3.05, 0.010, 0.014);

    const glassShape = roundedRect(new THREE.Shape(), -WINDOW.w / 2, -WINDOW.h / 2, WINDOW.w, WINDOW.h, WINDOW.r);
    const glass = this.shader({
      name: 'Slight lamp reflection on observation glass',
      fragmentShader: glassFragment,
      transparent: true,
      depthWrite: false,
      uniforms: { uOpacity: { value: 0.065 } },
    });
    this.glass = this.mesh(room, surfaceUV(new THREE.ShapeGeometry(glassShape, 16), WINDOW.w, WINDOW.h),
      glass, WINDOW.x, WINDOW.y, WALL_Z - 0.158);
    this.glass.renderOrder = 6;

    // Folded oxblood curtain gathered away from the glass.
    const curtain = new THREE.PlaneGeometry(0.62, 1.88, 64, 24);
    const vertices = curtain.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i);
      const y = vertices.getY(i);
      const tie = Math.exp(-Math.pow((y + 0.23) / 0.37, 2));
      const folded = x * (1.0 - 0.47 * tie) - 0.047 * tie;
      vertices.setXYZ(i, folded, y + 0.018 * Math.cos(14 * x),
        (0.039 - 0.016 * tie) * Math.sin(x * 71 + y * 0.9));
    }
    curtain.computeVertexNormals();
    this.mesh(room, curtain, fabric, -2.25, 1.90, WALL_Z + 0.257);
    const tie = this.box(room, this.darkBrass, -2.298, 1.66, WALL_Z + 0.277, 0.35, 0.032, 0.080);
    tie.rotation.z = -0.066;

    const seatShape = roundedRect(new THREE.Shape(), -0.67, -0.39, 1.34, 0.78, 0.16);
    const seat = this.mesh(room, new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.098, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.045, bevelThickness: 0.04,
    }), fabric, -1.52, 0.36, 0.12);
    seat.rotation.x = -Math.PI / 2;
    const seatBack = this.mesh(room, new THREE.ExtrudeGeometry(
      roundedRect(new THREE.Shape(), -0.73, -0.27, 1.46, 0.54, 0.16), {
        depth: 0.08, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.04, bevelSegments: 4,
      }), fabric, -1.56, 0.69, -0.47);
    seatBack.rotation.x = -0.13;
    this.mesh(room, frameGeometry(1.40, 0.49, 0.14, 0.009, 0.009),
      piping, -1.56, 0.70, -0.348).rotation.x = -0.13;

    const deskShape = roundedRect(new THREE.Shape(), -1.04, -0.55, 2.08, 1.10, 0.16);
    const slab = this.mesh(room, new THREE.ExtrudeGeometry(deskShape, {
      depth: 0.063, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.024, bevelThickness: 0.018,
    }), this.wood, 0.38, TABLE_Y - 0.081, 0.03);
    slab.rotation.x = -Math.PI / 2;
    this.blockers.push(slab);
    this.mesh(room, frameGeometry(2.045, 1.065, 0.142, 0.007, 0.0014),
      this.darkBrass, 0.38, TABLE_Y + 0.001, 0.03).rotation.x = -Math.PI / 2;
    this.box(room, insetWood, 0.38, TABLE_Y - 0.152, 0.443, 1.84, 0.14, 0.14);
    this.box(room, railWood, 0.38, TABLE_Y - 0.087, 0.527, 1.87, 0.018, 0.018);
    for (const x of [-0.35, 1.11]) this.box(room, panel, x, 0.38, 0.35, 0.14, 0.76, 0.20);

    const door = new THREE.Group();
    door.name = 'Return to corridor';
    door.position.set(1.71, 1.16, WALL_Z + 0.14);
    door.rotation.y = -0.16;
    room.add(door);
    this.mesh(door, frameGeometry(1.05, 2.36, 0.10, 0.076, 0.13), railWood, 0, 0, -0.015);
    this.box(door, insetWood, 0, 0, 0.019, 0.89, 2.20, 0.068);
    for (const y of [-0.51, 0.49]) {
      this.mesh(door, frameGeometry(0.70, 0.88, 0.071, 0.020, 0.014), this.wood, 0, y, 0.06);
    }
    const plate = roundedRect(new THREE.Shape(), -0.032, -0.105, 0.064, 0.21, 0.022);
    this.hit(this.mesh(door, new THREE.ExtrudeGeometry(plate, {
      depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003,
    }), this.darkBrass, -0.31, -0.07, 0.065), 'exit_corridor');
    this.hit(this.box(door, this.brass, -0.249, -0.034, 0.115, 0.148, 0.027, 0.044), 'exit_corridor');
    this.box(door, gasket, -0.31, -0.129, 0.079, 0.012, 0.025, 0.006);
  }

  buildTower() {
    const normal = this.texture(256, 512, (ctx, w, h) => towerArt(ctx, w, h, false));
    const frozen = this.texture(256, 512, (ctx, w, h) => towerArt(ctx, w, h, true));
    const material = new THREE.MeshBasicMaterial({
      map: normal, transparent: true, depthWrite: false, toneMapped: false, color: '#DCE6F4',
    });
    this.materials.add(material);
    this.towerMaps = { normal, frozen };
    const distance = this.cityRail ? 11 : 23.94;
    const scale = this.cityRail ? 0.72 : 1;
    this.tower = this.mesh(this.scene, new THREE.PlaneGeometry(1.50 * scale, 3.70 * scale),
      material, 0, 2.00, WALL_Z - 0.44 * distance - 0.06);
    // Blend after the distant skyline and before the midground tower layer.
    this.tower.renderOrder = -18.5;
    this.tower.name = 'Setback tower · 12';
  }

  buildWatch() {
    const watch = new THREE.Group();
    watch.name = 'Brass hunter pocket watch';
    watch.position.set(0.34, TABLE_Y + 0.005, 0.235);
    this.interior.add(watch);
    this.watch = watch;
    const brass = this.brass;
    const dark = this.darkBrass;
    const turnedBrass = this.surface('brass', { baseColor: '#AD8150', shininess: 48, specStrength: 0.71 });
    const engraved = this.surface('brass', { baseColor: '#67472E', specStrength: 0.31 });
    const blued = this.surface('steel', { baseColor: '#172630', specStrength: 0.8 });
    this.hit(this.turned(watch, turnedBrass, [[0, 0], [0.144, 0], [0.164, 0.006],
      [0.174, 0.014], [WATCH_RADIUS, 0.021], [WATCH_RADIUS, 0.038], [0.174, 0.047],
      [0.166, 0.051], [0.152, 0.052], [0, 0.052]]), 'watch_crown');
    this.ring(watch, dark, 0.1745, 0.0025, 0, 0.018, 0);
    this.ring(watch, brass, 0.176, 0.0015, 0, 0.039, 0);
    this.turned(watch, brass, [[0.148, 0.046], [0.174, 0.046], [0.174, 0.051],
      [0.166, 0.054], [0.163, 0.059], [0.155, 0.062], [0.150, 0.058], [0.148, 0.052], [0.148, 0.046]]);
    this.ring(watch, dark, 0.151, 0.0016, 0, 0.059, 0);

    const dialMap = this.texture(1536, 1536, dialArt);
    const dialMaterial = this.surface('wood', {
      baseColor: '#FFFFFF', map: dialMap, pattern: 0, specStrength: 0.08, ink: 0.04, diffuseStrength: 0.52,
    });
    this.dial = this.hit(this.mesh(watch, new THREE.CircleGeometry(0.1505, 128), dialMaterial, 0, DIAL_Y, 0), 'watch_dial');
    this.dial.rotation.x = -Math.PI / 2;
    this.hourHand = this.makeHand(watch, blued, 0.078, 0.0094, 0.0614);
    this.minuteHand = this.makeHand(watch, blued, 0.126, 0.0066, 0.064);
    this.sweepHand = this.makeHand(watch, brass, 0.137, 0.0021, 0.0665);
    this.turned(watch, dark, [[0, 0.060], [0.008, 0.060], [0.008, 0.067], [0.005, 0.070], [0, 0.070]]);
    this.turned(watch, brass, [[0, 0.069], [0.0046, 0.069], [0.0046, 0.072], [0, 0.073]]);
    this.box(watch, engraved, 0, 0.0733, 0, 0.006, 0.00055, 0.0012).rotation.y = 0.38;

    const stem = this.turned(watch, dark, [[0, 0], [0.011, 0], [0.011, 0.025], [0, 0.025]],
      0, 0.034, -0.165, 48);
    stem.rotation.x = -Math.PI / 2;
    const crown = new THREE.Group();
    crown.position.set(0, 0.034, -0.185);
    crown.rotation.x = -Math.PI / 2;
    watch.add(crown);
    this.hit(this.turned(crown, brass, [[0, 0], [0.015, 0], [0.022, 0.006], [0.023, 0.019],
      [0.018, 0.025], [0, 0.025]], 0, 0, 0, 80), 'watch_crown');
    for (let i = 0; i < 28; i++) {
      const a = i * TAU / 28;
      const flute = this.mesh(crown, new THREE.CylinderGeometry(0.0013, 0.0013, 0.014, 6),
        dark, Math.cos(a) * 0.0225, 0.0125, Math.sin(a) * 0.0225);
      this.hit(flute, 'watch_crown');
    }
    const bow = this.hit(this.ring(watch, brass, 0.034, 0.0043, 0, 0.026, -0.227), 'watch_crown');
    bow.scale.x = 1.21;
    bow.rotation.set(-1.27, 0, 0);

    this.hinge = new THREE.Group();
    this.hinge.name = 'Hunter case hinge · nine o’clock';
    this.hinge.position.set(-0.170, 0.074, 0);
    watch.add(this.hinge);
    for (const [z, length, parent] of [[-0.023, 0.016, watch], [0, 0.024, this.hinge], [0.023, 0.016, watch]]) {
      this.mesh(parent, new THREE.CylinderGeometry(0.0084, 0.0084, length, 24),
        dark, parent === watch ? -0.170 : 0, parent === watch ? 0.074 : 0, z).rotation.x = Math.PI / 2;
    }
    this.mesh(watch, new THREE.CylinderGeometry(0.0032, 0.0032, 0.067, 24), brass,
      -0.170, 0.074, 0).rotation.x = Math.PI / 2;

    const lid = new THREE.Group();
    lid.position.x = 0.170;
    this.hinge.add(lid);
    this.hit(this.turned(lid, turnedBrass, [[0, 0.002], [0.153, 0.002], [0.169, 0.001],
      [0.175, 0.004], [0.178, 0.009], [0.173, 0.016], [0.164, 0.020],
      [0.143, 0.023], [0, 0.023]]), 'watch_crown');
    this.ring(lid, brass, 0.1695, 0.0016, 0, 0.0168, 0);
    this.ring(lid, dark, 0.150, 0.0011, 0, 0.0214, 0);
    this.ring(lid, brass, 0.143, 0.0008, 0, 0.0231, 0);
    this.ring(lid, brass, 0.149, 0.00105, 0, 0.0008, 0);
    this.ring(lid, engraved, 0.137, 0.00065, 0, 0.0011, 0);
    const relief = new THREE.Group();
    lid.add(relief);
    const rayShape = new THREE.Shape();
    rayShape.moveTo(-0.0017, 0.020);
    rayShape.lineTo(0.0017, 0.020);
    rayShape.lineTo(0.0022, 0.060);
    rayShape.lineTo(0.0033, 0.060);
    rayShape.lineTo(0.0058, 0.124);
    rayShape.lineTo(0, 0.136);
    rayShape.lineTo(-0.0058, 0.124);
    rayShape.lineTo(-0.0033, 0.060);
    rayShape.lineTo(-0.0022, 0.060);
    rayShape.closePath();
    const rays = new THREE.ExtrudeGeometry(rayShape, { depth: 0.00065, bevelEnabled: false });
    for (let i = 0; i < 20; i++) {
      const ray = this.mesh(relief, rays, i % 2 ? dark : engraved, 0, 0.0231, 0);
      ray.rotation.set(-Math.PI / 2, 0, i * TAU / 20);
      ray.scale.y = i % 2 ? 0.91 : 1;
    }
    this.ring(lid, dark, 0.018, 0.0015, 0, 0.0239, 0);
  }

  makeHand(parent, material, length, width, height) {
    const hand = new THREE.Group();
    hand.position.y = height;
    parent.add(hand);
    const shape = new THREE.Shape();
    shape.moveTo(-width * 0.52, -length * 0.23);
    shape.lineTo(width * 0.52, -length * 0.23);
    shape.lineTo(width * 0.69, length * 0.32);
    shape.lineTo(width, length * 0.47);
    shape.lineTo(width * 0.39, length * 0.85);
    shape.lineTo(0, length);
    shape.lineTo(-width * 0.39, length * 0.85);
    shape.lineTo(-width, length * 0.47);
    shape.lineTo(-width * 0.69, length * 0.32);
    shape.closePath();
    const bevel = Math.min(width * 0.16, 0.001);
    this.mesh(hand, new THREE.ExtrudeGeometry(shape, {
      depth: 0.0013, bevelThickness: 0.00038, bevelSize: bevel, bevelSegments: 2,
    }), material).rotation.x = -Math.PI / 2;
    return hand;
  }

  buildCoffee() {
    const cup = new THREE.Group();
    cup.name = 'Glazed porcelain and espresso';
    cup.position.set(1.015, TABLE_Y + 0.002, -0.055);
    this.interior.add(cup);
    const porcelain = this.surface('steel', {
      baseColor: '#252E3C', pattern: 0, shininess: 57, specStrength: 0.85, ink: 0.09,
    });
    const glaze = this.surface('steel', {
      baseColor: '#475261', pattern: 0, shininess: 43, specStrength: 0.67, ink: 0.07,
    });
    this.hit(this.turned(cup, porcelain, [[0, 0.002], [0.070, 0.002], [0.083, 0.005],
      [0.121, 0.012], [0.148, 0.021], [0.153, 0.027], [0.150, 0.031],
      [0.136, 0.033], [0.105, 0.023], [0.074, 0.018], [0, 0.018]]), 'coffee');
    this.ring(cup, glaze, 0.146, 0.0015, 0, 0.0312, 0);
    this.hit(this.turned(cup, porcelain, [[0, 0.018], [0.052, 0.018], [0.059, 0.024],
      [0.060, 0.033], [0.075, 0.052], [0.091, 0.087], [0.098, 0.125],
      [0.098, 0.135], [0.095, 0.139], [0.090, 0.138], [0.088, 0.132],
      [0.084, 0.101], [0.069, 0.058], [0.045, 0.042], [0, 0.042]]), 'coffee');
    this.ring(cup, glaze, 0.094, 0.0014, 0, 0.138, 0);
    const handle = this.hit(this.ring(cup, porcelain, 0.039, 0.0082, 0.106, 0.083, 0.003, false), 'coffee');
    handle.scale.set(0.97, 0.88, 1);
    const liquid = this.shader({
      name: 'Reversible espresso ripples',
      fragmentShader: coffeeFragment,
      uniforms: {
        uPhase: { value: 0 }, uSpeed: { value: 1 }, uLamp: this.light.uLamp, uDebug: { value: 0 },
      },
    });
    this.coffee = this.hit(this.mesh(cup, new THREE.CircleGeometry(0.0872, 112), liquid, 0, 0.122, 0), 'coffee');
    this.coffee.rotation.x = -Math.PI / 2;
  }

  buildLamp() {
    const lamp = new THREE.Group();
    lamp.name = 'Stepped frosted-glass table lamp';
    lamp.position.set(-0.406, TABLE_Y + 0.003, -0.274);
    this.interior.add(lamp);
    const brass = this.brass;
    this.turned(lamp, this.darkBrass, [[0, 0], [0.118, 0], [0.132, 0.008], [0.132, 0.020],
      [0.124, 0.027], [0.105, 0.028], [0.105, 0.043], [0.091, 0.049],
      [0.070, 0.049], [0.063, 0.064], [0, 0.064]]);
    this.ring(lamp, brass, 0.119, 0.0024, 0, 0.028, 0);
    this.ring(lamp, brass, 0.093, 0.0020, 0, 0.046, 0);
    this.turned(lamp, brass, [[0, 0.047], [0.035, 0.047], [0.037, 0.066], [0.025, 0.082],
      [0.019, 0.103], [0.017, 0.357], [0.028, 0.380], [0.037, 0.391], [0, 0.391]]);
    for (const y of [0.095, 0.110, 0.351, 0.368]) this.ring(lamp, this.darkBrass, 0.021, 0.0024, 0, y, 0);

    const milkGlass = this.surface('brass', {
      baseColor: '#9F8064', tint: '#FFF9EA', specStrength: 0.22, shininess: 25, pattern: 0,
      emission: '#FFB96A', emissionStrength: 0.025, lampEmission: 23,
    });
    this.turned(lamp, milkGlass, [[0.207, 0.382], [0.226, 0.387], [0.226, 0.404],
      [0.220, 0.419], [0.186, 0.425], [0.186, 0.450], [0.153, 0.459], [0.153, 0.490],
      [0.114, 0.500], [0.114, 0.523], [0.077, 0.537], [0.041, 0.543], [0, 0.543]]);
    this.ring(lamp, brass, 0.220, 0.0064, 0, 0.388, 0);
    this.ring(lamp, brass, 0.186, 0.0019, 0, 0.451, 0);
    this.ring(lamp, brass, 0.1515, 0.0019, 0, 0.489, 0);
    this.turned(lamp, this.darkBrass, [[0, 0.535], [0.058, 0.535], [0.056, 0.546],
      [0.030, 0.551], [0.020, 0.564], [0, 0.569]]);

    this.chain = new THREE.Group();
    this.chain.position.set(0.145, 0.393, 0.138);
    lamp.add(this.chain);
    this.chainBeads = [];
    this.chainLinks = [];
    const bead = new THREE.SphereGeometry(0.0042, 10, 8);
    const link = new THREE.CylinderGeometry(0.0011, 0.0011, 1, 6);
    for (let i = 0; i < 14; i++) {
      this.chainBeads.push(this.hit(this.mesh(this.chain, bead, brass), 'lamp_chain'));
      if (i < 13) this.chainLinks.push(this.mesh(this.chain, link, this.darkBrass));
    }
    this.chainGrip = this.hit(this.turned(this.chain, brass, [[0, -0.014], [0.009, -0.013],
      [0.012, -0.006], [0.011, 0.006], [0.006, 0.012], [0, 0.013]], 0, 0, 0, 32), 'lamp_chain');
    // A slightly larger hit volume keeps the slender hanging chain usable.
    this.chainTarget = this.hit(this.mesh(this.chain, new THREE.CylinderGeometry(0.019, 0.022, 1, 16),
      new THREE.MeshBasicMaterial({ visible: false, toneMapped: false })), 'lamp_chain');
    this.materials.add(this.chainTarget.material);
    this.light.uLampPos.value.copy(lamp.position).add(new THREE.Vector3(0.055, 0.383, 0.075));
    const lampShade = lamp.children.find((child) => child.material === milkGlass);
    this.blockers.push(lampShade);
  }

  buildTicket() {
    const w = 0.38;
    const h = 0.184;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + 0.006, -h / 2);
    shape.lineTo(w / 2 - 0.006, -h / 2);
    shape.lineTo(w / 2, -h / 2 + 0.006);
    shape.lineTo(w / 2, -0.024);
    shape.lineTo(w / 2 - 0.013, -0.014);
    shape.lineTo(w / 2 - 0.016, -0.005);
    shape.lineTo(w / 2 - 0.019, 0);
    shape.lineTo(w / 2 - 0.016, 0.005);
    shape.lineTo(w / 2 - 0.013, 0.014);
    shape.lineTo(w / 2, 0.024);
    shape.lineTo(w / 2, h / 2 - 0.006);
    shape.lineTo(w / 2 - 0.006, h / 2);
    shape.lineTo(-w / 2 + 0.006, h / 2);
    shape.lineTo(-w / 2, h / 2 - 0.006);
    shape.lineTo(-w / 2, -h / 2 + 0.006);
    shape.closePath();
    const punch = new THREE.Path();
    punch.moveTo(-0.159, 0.000);
    punch.lineTo(-0.171, 0.008);
    punch.quadraticCurveTo(-0.175, 0.000, -0.171, -0.008);
    punch.closePath();
    shape.holes.push(punch);

    this.ticket = new THREE.Group();
    this.ticket.name = 'Midnight Express ticket · 00:00';
    this.ticket.position.set(0.924, TABLE_Y + 0.004, 0.369);
    this.ticket.rotation.y = -0.18;
    this.interior.add(this.ticket);
    this.ticketPivot = new THREE.Group();
    this.ticket.add(this.ticketPivot);

    const stock = this.surface('wood', { baseColor: '#A39176', pattern: 0 });
    const edge = this.mesh(this.ticketPivot,
      new THREE.ExtrudeGeometry(shape, { depth: 0.0038, bevelEnabled: false, curveSegments: 8 }),
      stock, 0, -0.0019, 0);
    edge.rotation.x = -Math.PI / 2;
    this.hit(edge, 'ticket');

    const art = surfaceUV(new THREE.ShapeGeometry(shape, 8), w, h);
    for (const [y, back] of [[0.00205, false], [-0.00205, true]]) {
      const map = this.texture(1600, 776, (ctx, tw, th) => ticketArt(ctx, tw, th, back));
      const print = this.surface('wood', {
        name: back ? 'Handwriting and wax seal' : 'Midnight Express ticket face',
        baseColor: '#FFFFFF', pattern: 0, map, ink: 0, specStrength: 0.025,
      });
      const face = this.hit(this.mesh(this.ticketPivot, art, print, 0, y, 0), 'ticket');
      face.rotation.x = back ? Math.PI / 2 : -Math.PI / 2;
    }
  }

  update(dt, pointerNorm = null) {
    if (this.disposed) return;
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.20) : 0;
    const { t, timeScale, frozen } = this.timeSystem;
    this.elapsed += dt;
    this.city.update();
    if (this.cityRail) {
      if (this.city.farMat) this.city.farMat.uniforms.uOffset.value = euclideanModulo(-t * 0.4 * 3 / 210, 2);
      // The dome's cloud coordinate is 7.5 repeats across a 240-unit plane.
      this.city.skyMat.uniforms.uTime.value = -t * (0.05 * 7.5 / (240 * 0.004));
      for (const { material, tile, speed } of this.skylineBands) {
        material.uniforms.uOffset.value = euclideanModulo(-t * speed / tile, 2);
      }
    }

    const nearStill = frozen || Math.abs(timeScale) < 0.04;
    this.tower.material.map = nearStill ? this.towerMaps.frozen : this.towerMaps.normal;
    // Same horizontal velocity as L4 Manhattan, with the tower staying in the window's sightline.
    const towerSpan = this.cityRail ? 1.72 : 2.88;
    const towerTravel = euclideanModulo(t * 0.4 + towerSpan / 2, towerSpan) - towerSpan / 2;
    this.tower.position.x = this.cityRail ? -1.72 + towerTravel : -2.74 - towerTravel;
    const travel = this.light.uTrackX.value;
    const nearLamp = this.cityRail
      ? this.city.group.position.x + this.cityRail.units[0].position.z
        - this.cityRail.length / 2 + TRACK_LAMP_SPACING / 2
      : -TRACK_LAMP_ORIGIN_Z - t * TRACK_LAMP_SPEED;
    for (let i = 0; i < 4; i++) {
      travel[i] = euclideanModulo(nearLamp + 4, TRACK_LAMP_SPACING) - 4 + (i - 1) * TRACK_LAMP_SPACING;
    }

    const lidTarget = this.lidOpen ? OPEN_ANGLE : 0;
    const pullTarget = this.lampDrag?.pull ?? 0;
    // Substeps keep both springs stable after a frame hitch.
    const steps = Math.ceil(dt * 180);
    const step = steps ? dt / steps : 0;
    for (let i = 0; i < steps; i++) {
      this.lidVelocity += ((lidTarget - this.lidAngle) * 327 - this.lidVelocity * 23) * step;
      this.lidAngle += this.lidVelocity * step;
      if (this.lidAngle < 0) {
        this.lidAngle = 0;
        this.lidVelocity = 0;
      }
      this.chainVelocity += ((pullTarget - this.chainPull) * 255 - this.chainVelocity * 16) * step;
      this.chainPull = clamp(this.chainPull + this.chainVelocity * step, -0.014, 0.092);
    }
    this.hinge.rotation.z = this.lidAngle;
    this.focusAmount = damp(this.focusAmount, this.focusMode === 'watch' ? 1 : 0, 7.5, dt);

    let minute = t * 0.60;
    if (this.selectedAngle !== null) minute = this.selectedAngle + (t - this.selectedAt) * 0.60;
    if (this.watchDrag) minute = this.watchDrag.angle;
    this.minuteHand.rotation.y = -degToRad(euclideanModulo(minute, 360));
    this.hourHand.rotation.y = -degToRad(euclideanModulo(minute / 12, 360));
    this.sweepHand.rotation.y = -degToRad(euclideanModulo(t * 6, 360));

    this.lampLevel = damp(this.lampLevel, this.lampTarget, 15, dt);
    if (Math.abs(this.lampTarget - this.lampLevel) < 0.0005) this.lampLevel = this.lampTarget;
    const flicker = 0.989 + 0.007 * Math.sin(this.elapsed * 17.0) + 0.004 * Math.cos(this.elapsed * 23.7);
    this.light.uLamp.value = this.lampLevel * flicker;
    this.glass.material.uniforms.uOpacity.value = 0.075 * this.light.uLamp.value;
    this.glass.visible = this.debugMode === 0 && this.lampLevel > 0;
    this.updateChain();

    const speed = Math.abs(timeScale);
    this.coffee.material.uniforms.uPhase.value = euclideanModulo(t * 7.2, TAU);
    this.coffee.material.uniforms.uSpeed.value = speed;

    const flipTarget = this.ticketFlipped ? 1 : 0;
    this.ticketProgress += clamp(flipTarget - this.ticketProgress, -dt * 1.65, dt * 1.65);
    const easedFlip = this.ticketProgress ** 2 * (3 - 2 * this.ticketProgress);
    this.ticketPivot.rotation.x = Math.PI * easedFlip;
    this.ticketPivot.position.y = 0.139 * Math.sin(Math.PI * easedFlip);

    this.updateCamera(dt, pointerNorm);
  }

  updateChain() {
    const spacing = 0.009 + this.chainPull / 14;
    const recoil = clamp(this.chainVelocity * 0.04, -0.018, 0.018);
    for (let i = 0; i < this.chainBeads.length; i++) {
      const distance = i / 13;
      const bead = this.chainBeads[i];
      bead.position.set(recoil * distance ** 2, -(i + 1) * spacing, 0);
      if (!i) continue;
      const previous = this.chainBeads[i - 1].position;
      const link = this.chainLinks[i - 1];
      link.position.copy(previous).lerp(bead.position, 0.5);
      link.scale.y = previous.distanceTo(bead.position);
      link.rotation.z = Math.atan2(bead.position.x - previous.x, spacing);
    }
    this.chainGrip.position.set(recoil, -15 * spacing, 0);
    this.chainTarget.position.set(recoil * 0.5, -8 * spacing, 0);
    this.chainTarget.scale.y = 16 * spacing;
  }

  updateCamera(dt, pointerNorm) {
    const size = this.renderer?.getSize?.(this.workSize) ?? this.workSize;
    const aspect = Math.max(0.33, size.x / Math.max(1, size.y));
    const px = clamp(pointerNorm?.x || 0, -1, 1);
    const py = clamp(pointerNorm?.y || 0, -1, 1);
    this.pointer.set(damp(this.pointer.x, px, 7, dt), damp(this.pointer.y, py, 7, dt));
    const f = this.focusAmount;
    const wide = Math.min(1, aspect / 1.55);
    const overviewZ = 3.25 + (1 / wide - 1) * 4.0;
    this.overviewEye.set(0.015 + this.pointer.x * 0.10, 1.91 + this.pointer.y * 0.043, overviewZ);
    this.overviewAim.set(-0.057, 1.37, WALL_Z + 0.12);
    const macroDistance = Math.max(1, 0.82 / aspect);
    const watch = this.watch.position;
    this.camera.position.set(watch.x - 0.025, watch.y + 0.635 * macroDistance, watch.z + 0.463 * macroDistance)
      .lerp(this.overviewEye, 1 - f);
    this.aim.set(watch.x - 0.045, watch.y + 0.091, watch.z - 0.030).lerp(this.overviewAim, 1 - f);
    this.camera.fov = lerp(39, 38, f);
    this.camera.aspect = aspect;
    this.nudge = damp(this.nudge, 0, 24, dt);
    if (Math.abs(this.nudge) > 0.01 && size.y > 0) {
      const span = 2 * Math.tan(degToRad(this.camera.fov * 0.5)) * this.camera.position.distanceTo(this.aim);
      this.cameraSide.subVectors(this.aim, this.camera.position).cross(this.camera.up).normalize()
        .multiplyScalar(span * this.nudge / size.y);
      this.camera.position.add(this.cameraSide);
      this.aim.add(this.cameraSide);
    }
    this.camera.lookAt(this.aim);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
  }

  setPointerRay(ndcX, ndcY) {
    if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY)) return false;
    this.ndc.set(ndcX, ndcY);
    this.scene.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return true;
  }

  raycast(ndcX, ndcY) {
    if (Math.abs(ndcX) > 1 || Math.abs(ndcY) > 1 || !this.setPointerRay(ndcX, ndcY)) return null;
    const hit = this.raycaster.intersectObjects(this.targets, false)[0];
    if (!hit) return null;
    const blocker = this.raycaster.intersectObjects(this.blockers, false)[0];
    if (blocker && blocker.distance + 0.002 < hit.distance) return null;
    const id = hit.object.userData.hit;
    if (id === 'watch_dial' && (!this.lidOpen || this.lidAngle < Math.PI * 0.46)) {
      return { id: 'watch_crown', label: LABELS.watch_crown[0], point: hit.point };
    }
    return { id, label: LABELS[id][id === 'watch_crown' && this.lidOpen ? 1 : 0], point: hit.point };
  }

  toggleWatchFocus(force) {
    const focus = typeof force === 'boolean' ? force : this.focusMode !== 'watch';
    if (!focus) return this.exitWatchFocus();
    this.focusMode = 'watch';
    this.lidOpen = true;
    return true;
  }

  exitWatchFocus() {
    this.endWatchDrag();
    this.lidOpen = false;
    this.focusMode = 'overview';
    return false;
  }

  pointerAngle(ndcX, ndcY, mustBeOnDial = false) {
    if (!this.setPointerRay(ndcX, ndcY)) return null;
    // The dial is horizontal in watch-local space. Transform its actual plane so
    // camera animation and perspective cannot skew the pointer's polar angle.
    this.dialPlane.setComponents(0, 1, 0, -DIAL_Y).applyMatrix4(this.watch.matrixWorld);
    const intersection = this.raycaster.ray.intersectPlane(this.dialPlane, this.dialPoint);
    if (!intersection) return null;
    this.watch.worldToLocal(intersection);
    const { x, z } = intersection;
    const radius = Math.hypot(x, z);
    if (radius < 0.011 || (mustBeOnDial && radius > 0.151)) return null;
    return radToDeg(Math.atan2(x, -z));
  }

  watchResult(ticked = false, angleDeg = this.watchDrag?.angle ?? this.selectedAngle ?? 0) {
    return { ticked, frozen: this.timeSystem.frozen, angleDeg, timeScale: this.timeSystem.timeScale };
  }

  beginWatchDrag(ndcX, ndcY) {
    if (this.focusMode !== 'watch' || this.raycast(ndcX, ndcY)?.id !== 'watch_dial') return this.watchResult();
    const angle = this.pointerAngle(ndcX, ndcY, true);
    if (angle === null) return this.watchResult();
    const pointer = Math.abs(angle) <= 4 ? 0 : angle;
    this.watchDrag = { previous: angle, travel: angle, angle: pointer, tick: this.minuteTick(angle) };
    return this.watchResult(false, pointer);
  }

  dragWatch(ndcX, ndcY) {
    const drag = this.watchDrag;
    if (!drag) return this.watchResult();
    const raw = this.pointerAngle(ndcX, ndcY);
    if (raw === null) return this.watchResult();
    drag.travel += signedAngle(raw - drag.previous);
    drag.previous = raw;
    const atTwelve = Math.abs(raw) <= 4;
    if (atTwelve) drag.travel = raw;
    const stop = Math.abs(drag.travel) > 180 - 1e-7;
    const angle = atTwelve ? 0 : stop ? Math.sign(drag.travel) * 180 : drag.travel;
    const tick = this.minuteTick(atTwelve ? 0 : drag.travel);
    const ticked = drag.tick !== tick || (atTwelve && drag.angle !== 0);
    drag.tick = tick;
    drag.angle = atTwelve ? 0 : Math.abs(Math.abs(raw) - 180) < 1e-7 ? angle : raw;
    this.selectedAngle = drag.angle;
    this.selectedAt = this.timeSystem.t;
    this.timeSystem.setDialAngle(angle);
    if (ticked) this.nudge = 2 * (angle < 0 ? -1 : 1);
    return this.watchResult(ticked, drag.angle);
  }

  dragWatchTo(ndcX, ndcY) {
    return this.dragWatch(ndcX, ndcY);
  }

  minuteTick(angle) {
    return Math.sign(angle) * Math.floor(Math.abs(angle) / 6 + 1e-7);
  }

  endWatchDrag() {
    this.watchDrag = null;
    return this.watchResult();
  }

  toggleLamp() {
    if (this.lampOn) {
      this.lampMemory = Math.max(0.12, this.lampTarget);
      this.lampTarget = 0;
    } else {
      this.lampTarget = this.lampMemory;
    }
    this.lampOn = !this.lampOn;
    this.chainVelocity += 0.90;
    return this.lampOn;
  }

  chainPointerY(ndcX, ndcY) {
    if (!this.setPointerRay(ndcX, ndcY)) return null;
    const front = this.chain.getWorldPosition(this.dialPoint).z;
    this.dialPlane.setComponents(0, 0, 1, -front);
    return this.raycaster.ray.intersectPlane(this.dialPlane, this.dialPoint)?.y ?? null;
  }

  beginLampDrag(ndcX, ndcY) {
    if (this.raycast(ndcX, ndcY)?.id !== 'lamp_chain') return false;
    const y = this.chainPointerY(ndcX, ndcY);
    if (y === null) return false;
    this.lampDrag = { y, level: this.lampTarget, on: this.lampOn, moved: false, pull: 0 };
    return true;
  }

  dragLamp(ndcX, ndcY) {
    const drag = this.lampDrag;
    if (!drag) return this.lampLevel;
    const y = this.chainPointerY(ndcX, ndcY);
    if (y === null) return this.lampLevel;
    const distance = drag.y - y;
    if (Math.abs(distance) >= 0.009) drag.moved = true;
    if (drag.moved) {
      drag.pull = clamp(distance, -0.014, 0.090);
      this.lampTarget = clamp(drag.level + distance * (drag.on ? -7.4 : 7.4), 0, 1);
      if (this.lampTarget < 0.025) this.lampTarget = 0;
      this.lampOn = this.lampTarget > 0;
      if (this.lampOn) this.lampMemory = this.lampTarget;
    }
    return this.lampLevel;
  }

  endLampDrag(cancel = false) {
    const drag = this.lampDrag;
    this.lampDrag = null;
    if (!drag) return this.lampOn;
    if (!cancel && !drag.moved) return this.toggleLamp();
    return this.lampOn;
  }

  flipTicket() {
    this.ticketFlipped = !this.ticketFlipped;
    return this.ticketFlipped;
  }

  // Optional host dispatchers. Pass NDC coordinates from the canvas, capture the
  // pointer while dragging, and suppress the native context menu during focus.
  // The host consumes ticked for audio and exit_corridor for scene navigation.
  handlePointerDown(ndcX, ndcY, button = 0) {
    if (button === 2 && this.focusMode === 'watch') {
      this.exitWatchFocus();
      return null;
    }
    if (button !== 0) return null;
    const hit = this.raycast(ndcX, ndcY);
    if (this.focusMode === 'watch' && !hit?.id.startsWith('watch_')) {
      this.exitWatchFocus();
      return null;
    }
    if (hit?.id === 'watch_crown') this.toggleWatchFocus();
    if (hit?.id === 'watch_dial') this.beginWatchDrag(ndcX, ndcY);
    if (hit?.id === 'lamp_chain') this.beginLampDrag(ndcX, ndcY);
    if (hit?.id === 'ticket') this.flipTicket();
    return hit;
  }

  handlePointerMove(ndcX, ndcY) {
    if (this.watchDrag) return this.dragWatch(ndcX, ndcY);
    if (this.lampDrag) this.dragLamp(ndcX, ndcY);
    return null;
  }

  handlePointerUp(cancel = false) {
    if (this.watchDrag) return this.endWatchDrag();
    if (this.lampDrag) this.endLampDrag(cancel);
    return null;
  }

  setDebugMode(mode) {
    this.debugMode = clamp(Math.trunc(Number.isFinite(mode) ? mode : 0), 0, 5);
    for (const material of this.materials) {
      if (material.uniforms?.uDebug) material.uniforms.uDebug.value = this.debugMode % 5;
      material.wireframe = this.debugMode === 5;
    }
    this.city.group.visible = this.debugMode === 0;
    this.tower.visible = this.debugMode === 0;
    this.glass.visible = this.debugMode === 0 && this.lampLevel > 0;
    return this.debugMode;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.city.dispose();
    const geometries = new Set();
    this.scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.scene.clear();
    this.targets.length = 0;
    this.blockers.length = 0;
    this.materials.clear();
    this.textures.clear();
  }
}
