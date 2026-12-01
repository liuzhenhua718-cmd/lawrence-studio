import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, Scene, SphereGeometry,
  Matrix4, RepeatWrapping, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget
} from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import {
  BANK_TOP, batchArchitecture, buildAlleyGate, buildCanalEmbankmentSegment, buildCourtyardWall, buildDistantPagoda, buildElbowCourtyard,
  buildGardenPavers, buildGardenRock, buildJiangnanHouse, buildRiversideLoft, buildRiversideShop, buildRoofedWalk, buildStoneArchBridge, buildWatersidePavilion,
  createArchitectureAssets, createJiangnanInk
} from '../systems/JiangnanArchitecture.js';
import { JiangnanFoliage, scrollZ } from '../systems/JiangnanFoliage.js';
import { OilPaperUmbrellaSystem } from '../systems/OilPaperUmbrellaSystem.js';
import { inkWashGLSL } from '../systems/InkWashMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { BaseWorld, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { boatAt, skiff, spots, stampSpot } from './painting.js';

const SPEED = SCROLL_SPEED * .92;
const TURN = Math.PI * 2 / PERIOD;
const CANAL = { center: .52, bend: .112, meander: .043, halfWidth: .116, widening: .034 };
const INLET = { y: .705, halfLength: .094, reach: .092 };

function bankRelief(y, side) {
  const a = y * TURN;
  const d = Math.min(1, Math.abs(cyclicDistance(y, INLET.y)) / INLET.halfLength);
  const inlet = side > 0 ? INLET.reach * (1 - d * d) ** 2 : 0;
  return inlet + .008 * Math.sin(a * 5 + side) + .004 * Math.cos(a * 11 - side);
}

function canalX(y) {
  const a = y * TURN;
  return CANAL.center + CANAL.bend * Math.sin(a) + CANAL.meander * Math.cos(a * 2 + .7) + .013 * Math.sin(a * 3 - .8);
}

function canalHalfW(y) {
  const a = y * TURN;
  return CANAL.halfWidth + CANAL.widening * Math.sin(a * 2 - .4) + .016 * Math.cos(a * 3 + .7);
}

function bankX(y, side, setback) {
  return canalX(y) + side * (canalHalfW(y) + bankRelief(y, side) + setback);
}

const BRIDGES = [
  { y: .32, width: .041 },
  { y: 2.06, width: .033 }
];
const DOCKS = [
  { y: .400, side: 1, width: .045, inset: .053 },
  { y: .252, side: -1, width: .044, inset: .050 },
  { y: 1.380, side: -1, width: .056, inset: .058 },
  { y: 1.551, side: 1, width: .037, inset: .044 },
  { y: 2.142, side: 1, width: .046, inset: .052 }
];

function basinX(y, side) {
  return bankX(y, side, .0013 * Math.sin(y * TURN * 31 + side)
    + .0006 * Math.cos(y * TURN * 59 + side));
}

function cyclicDistance(y, anchor) {
  return wrap(y - anchor + PERIOD / 2, PERIOD) - PERIOD / 2;
}

function shoreX(y, side) {
  let x = basinX(y, side);
  for (const dock of DOCKS) {
    if (dock.side !== side) continue;
    const distance = Math.abs(cyclicDistance(y, dock.y));
    const t = Math.max(0, Math.min(1, (distance - dock.width * .48) / .004));
    x += side * dock.inset * (1 - t * t * (3 - 2 * t));
  }
  return x;
}

const LANES = [
  [-1, .275, .317], [-1, .398, .293], [-1, .605, .280], [-1, .963, .287],
  [-1, 1.348, .209], [-1, 1.602, .302], [-1, 1.973, .310],
  [1, .328, .290], [1, .568, .259], [1, .865, .292], [1, 1.205, .309],
  [1, 1.542, .180], [1, 1.735, .282], [1, 2.107, .279], [1, 2.330, .276]
];

const SHOP_ROWS = [
  // Side, chainage, setback, width, length, wall height, gable tiers, lanterns, yaw.
  [-1, .049, .107, .056, .083, .040, 3, false, -.25],
  [-1, .168, .023, .067, .083, .055, 5, true, .23],
  [-1, .439, .117, .080, .108, .051, 3, true, -.21],
  [-1, .572, .060, .052, .075, .030, 3, false, .11],
  [1, .095, .091, .061, .080, .046, 3, false, .24],
  [1, .254, .108, .066, .104, .052, 5, true, .36],
  [1, .476, .027, .067, .082, .060, 5, true, -.22],
  [1, .651, .059, .059, .067, .033, 3, false, .29]
];
const LOFTS = [
  [1, .153, .018, .053, .075, .064, .17],
  [-1, .539, .014, .051, .071, .058, -.18],
  [1, 1.670, .017, .050, .087, .055, .18],
  [-1, 2.210, .018, .061, .106, .078, -.02]
];
const GATES = [
  [-1, .398, .044, .034, -.24], [1, .563, .097, .032, .26],
  [-1, 1.340, .115, .038, -.20], [1, 1.735, .062, .032, .29],
  [1, 2.107, .078, .037, -.28]
];
const COURTS = [
  // Side, chainage, setback, main hall length, hall count, yaw. A single hall is an elbow courtyard.
  [-1, .704, .114, .108, 1, -.16], [-1, .871, .073, .122, 2, .11],
  [-1, 1.048, .105, .127, 2, -.16], [-1, 1.182, .070, .080, 1, .17],
  [1, .819, .067, .098, 2, .22], [1, .951, .113, .109, 1, -.23],
  [1, 1.139, .067, .107, 2, -.10],
  [-1, 1.878, .111, .104, 1, .14], [1, 1.903, .089, .125, 3, -.24],
  [-1, 2.372, .089, .090, 2, .16], [1, 2.223, .113, .105, 1, .16],
  [1, 2.361, .068, .094, 2, -.14]
];
const BACK_HOUSES = [
  // side, chainage, setback, width, length, height, transverse ridge
  [-1, .061, .199, .068, .112, .036, false],
  [-1, .166, .183, .055, .078, .032, true],
  [-1, .209, .285, .051, .095, .028, false],
  [-1, .315, .218, .065, .115, .042, true],
  [-1, .359, .304, .051, .093, .027, false],
  [-1, .465, .198, .062, .121, .036, false],
  [-1, .529, .297, .057, .099, .033, true],
  [-1, .621, .316, .048, .081, .030, false],
  [-1, .756, .222, .053, .087, .030, true],
  [-1, .883, .337, .053, .088, .027, false],
  [-1, .978, .285, .051, .087, .027, true],
  [-1, 1.093, .308, .057, .104, .033, false],
  [-1, 1.249, .208, .059, .106, .037, false],
  [-1, 1.287, .306, .049, .096, .027, true],
  [-1, 1.686, .171, .052, .086, .035, true],
  [-1, 1.741, .282, .055, .110, .033, false],
  [-1, 1.886, .318, .054, .092, .028, true],
  [-1, 2.013, .191, .063, .118, .039, false],
  [-1, 2.073, .316, .054, .085, .028, true],
  [-1, 2.219, .304, .054, .080, .028, false],
  [-1, 2.368, .298, .050, .082, .027, true],
  [1, .119, .185, .060, .114, .036, false],
  [1, .215, .235, .052, .092, .033, true],
  [1, .288, .344, .048, .093, .025, false],
  [1, .394, .191, .058, .095, .038, true],
  [1, .477, .280, .053, .101, .030, false],
  [1, .633, .171, .055, .093, .038, true],
  [1, .662, .320, .052, .103, .031, false],
  [1, .815, .288, .055, .099, .029, true],
  [1, .966, .347, .049, .084, .026, false],
  [1, 1.095, .281, .049, .096, .031, true],
  [1, 1.233, .203, .058, .103, .034, false],
  [1, 1.348, .195, .050, .120, .039, true],
  [1, 1.410, .315, .048, .097, .030, false],
  [1, 1.610, .179, .057, .111, .038, false],
  [1, 1.657, .291, .058, .117, .034, true],
  [1, 1.710, .106, .054, .087, .038, true],
  [1, 1.800, .240, .048, .102, .032, false],
  [1, 1.973, .334, .052, .088, .025, true],
  [1, 2.086, .187, .063, .121, .036, false],
  [1, 2.192, .301, .053, .103, .028, true],
  [1, 2.328, .330, .056, .087, .027, false]
];

const PAVILIONS = [
  { side: -1, y: 1.465, setback: .092, size: .072, height: .039 },
  { side: 1, y: 1.457, setback: .089, size: .061, height: .033 }
];
const GARDEN_HOMES = [
  [1, 1.312, .086, .051, .076, .036, false],
  [1, 1.630, .086, .052, .092, .041, false],
  [-1, 1.770, .115, .050, .074, .031, false]
];

const MIST = [
  { x: .225, y: .18, w: .43, h: .13, seed: 3.1, strength: .66, drift: .017, tilt: .18 },
  { x: .855, y: .35, w: .40, h: .12, seed: 8.7, strength: .61, drift: .015, tilt: -.19 },
  { x: .103, y: .71, w: .36, h: .10, seed: 13.4, strength: .50, drift: .019, tilt: .17 }
];

const TREES = [
  [-1, .021, .167, .091, 'peach'], [1, .042, .039, .080, 'willow'],
  // Bridgehead willows draping gracefully over the main stone arch bridge
  [-1, .282, .026, .096, 'willow'], [1, .358, .028, .092, 'willow'],
  [-1, .320, .151, .104, 'tree'], [1, .324, .137, .095, 'tree'],
  // Sparse Chinese plantains (芭蕉) nestled beside eaves and courtyard walls
  [-1, .412, .062, .052, 'plantain'], [1, .498, .058, .050, 'plantain'],
  [-1, .508, .178, .087, 'bamboo'], [1, .570, .160, .084, 'peach'],
  [1, .534, .034, .089, 'willow'],
  [-1, .747, .159, .080, 'tree'], [1, .843, .162, .085, 'bamboo'],
  [-1, .932, .152, .088, 'bamboo'], [1, 1.048, .177, .091, 'tree'],
  [-1, 1.158, .085, .048, 'plantain'],
  [-1, 1.235, .036, .095, 'willow'], [-1, 1.344, .033, .109, 'willow'],
  [-1, 1.432, .076, .054, 'plantain'], [1, 1.418, .072, .050, 'plantain'],
  [-1, 1.575, .025, .110, 'willow'], [-1, 1.677, .030, .091, 'willow'],
  [-1, 1.783, .039, .098, 'willow'], [-1, 1.698, .241, .075, 'bamboo'],
  [-1, 1.514, .155, .071, 'bamboo'], [-1, 1.242, .337, .064, 'tree'],
  [1, 1.265, .158, .077, 'bamboo'], [1, 1.386, .116, .076, 'tree'],
  [1, 1.502, .145, .074, 'peach'], [1, 1.570, .029, .095, 'willow'],
  [1, 1.511, .274, .088, 'bamboo'], [1, 1.523, .344, .079, 'bamboo'],
  [1, 1.582, .325, .074, 'bamboo'], [1, 1.743, .187, .077, 'bamboo'],
  [-1, 1.964, .159, .093, 'peach'], [1, 1.989, .143, .094, 'tree'],
  [1, 2.042, .064, .050, 'plantain'],
  [-1, 2.111, .043, .082, 'willow'], [1, 2.170, .135, .101, 'peach'],
  [-1, 2.279, .151, .087, 'tree'], [1, 2.323, .040, .104, 'willow']
];

function plantings() {
  const rng = mulberry32(688);
  const trees = [...TREES];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const y = (i + rng() * .87) * PERIOD / 11;
      const setback = .33 + rng() * .15;
      trees.push([side, y, setback, .044 + rng() * .036, i % 3 ? 'bamboo' : 'tree']);
    }
  }
  trees.push(
    [-1, .124, .313, .075, 'tree'], [-1, .397, .288, .081, 'bamboo'],
    [-1, .631, .230, .071, 'peach'], [-1, .936, .328, .072, 'bamboo'],
    [-1, 1.126, .222, .068, 'tree'], [-1, 1.321, .353, .072, 'bamboo'],
    [-1, 1.602, .290, .074, 'tree'], [-1, 1.719, .218, .070, 'bamboo'],
    [-1, 2.142, .242, .074, 'bamboo'], [1, .172, .295, .081, 'peach'],
    [1, .537, .213, .074, 'bamboo'], [1, .904, .306, .077, 'tree'],
    [1, 1.159, .347, .076, 'bamboo'], [1, 1.489, .223, .065, 'tree'],
    [1, 1.769, .302, .078, 'bamboo'], [1, 2.151, .224, .072, 'tree'],
    [-1, .486, .422, .066, 'tree'], [-1, .551, .440, .056, 'bamboo'],
    [-1, .597, .410, .060, 'bamboo'], [-1, .728, .438, .060, 'tree'],
    [-1, 1.403, .438, .058, 'bamboo'], [-1, 2.054, .408, .062, 'tree'],
    [1, 1.315, .442, .054, 'tree'], [1, 1.618, .418, .066, 'bamboo'],
    [1, 1.925, .416, .062, 'tree'], [1, 2.010, .423, .054, 'bamboo']
  );
  const buildingFootprints = [
    [-1, 1.502, .231, .062, .131], [-1, 1.544, .306, .052, .082],
    ...[...SHOP_ROWS, ...LOFTS].map(([side, y, setback, w, d]) => [side, y, setback, w, d]),
    ...[...BACK_HOUSES, ...GARDEN_HOMES].map(([side, y, setback, w, d, , transverse]) =>
      [side, y, setback, transverse ? d : w, transverse ? w : d]),
    ...COURTS.flatMap(([side, y, setback, d, count]) => count === 1
      ? [[side, y, setback + .078, .055, d], [side, y + d * .43, setback + .035, .073, .037]]
      : Array.from({ length: count }, (_, i) => [side, y - i * .005, setback + i * .091, .061, d * (i ? .82 : 1)])),
    ...PAVILIONS.map(({ side, y, setback, size }) => [side, y, setback, size, size])
  ];
  return trees.map(([side, y, setback, size, style]) => {
    if (style === 'willow') return { side, y, setback, x: bankX(y, side, setback), size, style };
    const options = [[0, 0], [.037, 0], [0, -.032], [0, .032], [.046, -.024], [.038, .027]];
    for (const [ds, dy] of options) {
      const depth = setback + ds;
      const chainage = wrap(y + dy, PERIOD);
      const x = bankX(chainage, side, depth);
      const inside = buildingFootprints.some(([bankSide, mid, distance, w, d]) => bankSide === side
        && Math.abs(wrap(chainage - mid + PERIOD / 2, PERIOD) - PERIOD / 2) < d / 2 + .008
        && Math.abs(x - bankX(mid, side, distance)) < w / 2 + .009);
      if (!inside) return { side, y: chainage, setback: depth, x, size, style };
    }
    return null;
  }).filter(Boolean);
}

// Render the actual silhouettes mirrored across the water plane. A separate
// scene excludes the bank, open water, rain, birds and screen-space overlays.
class CanalReflection {
  constructor(quality) {
    const resolution = quality.tier === 'high' ? 640 : 448;
    this.target = new WebGLRenderTarget(resolution, resolution);
    this.scene = new Scene();
    this.surface = new Group();
    this.surface.scale.y = -1;
    this.scene.add(this.surface);
    this.pairs = [];
    this.clearColor = new Color();
    this.cameraPosition = new Vector3();
    this.projection = new Matrix4();
    this.elapsed = -Infinity;
  }

  add(root, include = mesh => !mesh.material.transparent) {
    const copy = new Group();
    const pair = (source, target) => {
      this.pairs.push([source, target]);
      for (const child of source.children) {
        if (child.isMesh && !include(child)) continue;
        const node = child.isMesh ? new Mesh(child.geometry, child.material) : new Group();
        node.renderOrder = child.renderOrder;
        target.add(node);
        if (child.isMesh) {
          this.pairs.push([child, node]);
        } else {
          pair(child, node);
        }
      }
    };
    pair(root, copy);
    this.surface.add(copy);
  }

  render(renderer, camera, elapsed, scroll) {
    if (elapsed === this.elapsed && scroll === this.scroll
        && camera.position.equals(this.cameraPosition) && camera.projectionMatrix.equals(this.projection)
        && renderer === this.renderer) return;
    this.elapsed = elapsed;
    this.scroll = scroll;
    this.renderer = renderer;
    this.cameraPosition.copy(camera.position);
    this.projection.copy(camera.projectionMatrix);
    for (const [source, copy] of this.pairs) {
      copy.visible = source.visible;
      copy.position.copy(source.position);
      copy.quaternion.copy(source.quaternion);
      copy.scale.copy(source.scale);
    }
    const target = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    try {
      renderer.render(this.scene, camera);
    } finally {
      renderer.setRenderTarget(target);
      renderer.setClearColor(this.clearColor, alpha);
    }
  }
}

function bridgeAngle(y) {
  return Math.atan2(canalX(y + .008) - canalX(y - .008), .016);
}

function groundMaterial(ripples, reflection, atmosphere) {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uJiangnanMist: atmosphere.mist,
      uRipples: { value: ripples },
      uReflection: { value: reflection },
      uLanes: { value: LANES.map(lane => new Vector3(...lane)) },
      uDocks: { value: DOCKS.map(({ y, side, width, inset }) => new Vector4(y, side, width, inset)) },
      uBoats: { value: [new Vector4(-2, -2, 0, 1), new Vector4(-2, -2, 0, -1)] },
      // Up to 4 interactive waterside warm tea-lamp positions (x, z, intensity, side)
      uWarmLights: { value: Array.from({ length: 4 }, () => new Vector4(-5, -5, 0, 1)) }
    },
    vertexShader: /* glsl */`
      varying vec3 vPosW;
      varying vec3 vScreenPosition;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        vScreenPosition = gl_Position.xyw;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uScroll, uJiangnanMist;
      uniform vec4 uRipples[6], uBoats[2], uWarmLights[4], uDocks[${DOCKS.length}];
      uniform vec3 uLanes[${LANES.length}];
      uniform sampler2D uReflection;
      varying vec3 vPosW;
      varying vec3 vScreenPosition;
      ${glslNoise}
      ${inkWashGLSL}

      vec2 canal(float y) {
        float a = y * ${TURN.toFixed(10)};
        return vec2(
          ${CANAL.center} + ${CANAL.bend} * sin(a) + ${CANAL.meander} * cos(a * 2.0 + .7) + .013 * sin(a * 3.0 - .8),
          ${CANAL.halfWidth} + ${CANAL.widening} * sin(a * 2.0 - .4) + .016 * cos(a * 3.0 + .7)
        );
      }

      float flagstones(vec2 uv, float rows) {
        float row = floor(uv.y);
        vec2 staggered = vec2(uv.x + mod(row, 2.0) * .5, uv.y);
        vec2 tile = fract(staggered);
        vec2 edge = min(tile, 1.0 - tile);
        vec2 feather = max(fwidth(uv), vec2(.002));
        float seam = 1.0 - min(smoothstep(.014, .014 + feather.x, edge.x),
                              smoothstep(.018, .018 + feather.y, edge.y));
        return (hash21(vec2(mod(floor(staggered.x), rows), row)) - .5) * .12 - seam * .18;
      }

      float cyclicDistance(float y, float anchor) {
        return mod(y - anchor + ${PERIOD / 2}, ${PERIOD}) - ${PERIOD / 2};
      }

      void main() {
        float x = vPosW.x + .5;
        float y = mod(vPosW.z + .5 - uScroll, ${PERIOD});
        float a = y * ${TURN.toFixed(10)};
        vec2 river = canal(y);
        float crossRiver = x - river.x;
        float side = sign(crossRiver);
        float inletDist = min(1.0, abs(cyclicDistance(y, ${INLET.y})) / ${INLET.halfLength});
        float inlet = side > 0.0 ? ${INLET.reach} * pow(1.0 - inletDist * inletDist, 2.0) : 0.0;
        float relief = inlet + .008 * sin(a * 5.0 + side) + .004 * cos(a * 11.0 - side);
        float bank = abs(crossRiver) - river.y - relief;
        float edge = bank - .0013 * sin(a * 31.0 + side) - .0006 * cos(a * 59.0 + side);
        for (int i = 0; i < ${DOCKS.length}; i++) {
          vec4 dock = uDocks[i];
          float distance = abs(cyclicDistance(y, dock.x));
          if (side == dock.y) edge -= dock.w * (1.0 - smoothstep(dock.z * .48, dock.z * .48 + .004, distance));
        }
        vec2 cyc = vec2(cos(a), sin(a));
        float paper = xuanPaper(vec2(x, vPosW.z) * 1.4);
        vec3 ivory = pigmentToLinear(vec3(.953, .941, .902));
        vec3 stone = pigmentToLinear(vec3(.535, .568, .558));
        vec3 deep = pigmentToLinear(vec3(.175, .232, .225));
        vec3 col;

        if (vPosW.y < .007 && edge < .0008) {
          float depth = clamp(-bank / river.y, 0.0, 1.0);
          float landingDepth = clamp(-edge / .092, 0.0, 1.0);
          depth = max(depth, landingDepth * smoothstep(-.008, .014, bank) * .28);

          vec3 midWater = pigmentToLinear(vec3(.512, .678, .646));
          vec3 deepWater = pigmentToLinear(vec3(.382, .558, .534));
          vec3 shallows = pigmentToLinear(vec3(.565, .695, .642));
          vec3 skyMist = pigmentToLinear(vec3(.922, .936, .896));

          float channelMask = smoothstep(.08, .82, depth);
          col = mix(shallows, midWater, smoothstep(0.0, .38, depth));
          col = mix(col, deepWater, channelMask * .48);

          float mistDrift = fbm2(cyc * 2.0 + vec2(x * 6.0 + uTime * .018, x * 4.0 - uTime * .032), 3);
          float skyReflect = smoothstep(.18, .80, mistDrift) * (.26 + .32 * smoothstep(.15, .78, depth));
          col = mix(col, skyMist, skyReflect * (.26 + uJiangnanMist * .48));

          float flow = sin(a) * .63 + cos(a * 2.0 + x) * .23;
          float flowing = flow * 16.0 - uTime * .32;
          float broken = valueNoise(vec2(depth * 38.0 + sin(a * 5.0) * .8, flowing));
          float current = fbm2(vec2(crossRiver * 22.0, flow * 18.0 - uTime * .28), 2);
          float wave = valueNoise(vec2(flow * 92.0 - uTime * .54, crossRiver * 24.0));
          float fines = valueNoise(vec2(flow * 210.0 + uTime * .26, crossRiver * 48.0));
          float shimmer = (smoothstep(.58, .92, wave) - .26) * .016
                        + (smoothstep(.52, .86, fines) - .24) * .010;
          col = mix(col, skyMist, smoothstep(.46, .84, current) * .14);

          vec2 uv = vScreenPosition.xy / vScreenPosition.z * .5 + .5;
          float shear = valueNoise(vec2(uv.y * 210.0 - uTime * .48, uv.x * 14.0));
          float grain = valueNoise(vec2(uv.y * 74.0 + uTime * .24, uv.x * 4.5));
          uv.x += (shear - .5) * (.0022 + depth * .0068) + (grain - .5) * .0038;
          uv.y += (wave - .5) * .0032;
          vec2 feather = vec2(.0024 + depth * .0034, 0.0);
          vec2 spread = vec2(0.0, .0024 + depth * .0022);
          vec4 pigment = texture2D(uReflection, uv) * .36
                       + texture2D(uReflection, uv - feather) * .20
                       + texture2D(uReflection, uv + feather) * .20
                       + texture2D(uReflection, uv - spread) * .12
                       + texture2D(uReflection, uv + spread) * .12;
          float reflectedStrength = (.92 - channelMask * .16) * (.84 + .16 * wave);
          vec3 reflectedColor = pigment.rgb / max(pigment.a, .001);
          reflectedColor = mix(reflectedColor, midWater * .88, .12 + depth * .12);
          col = mix(col, reflectedColor, clamp(pigment.a * reflectedStrength, 0.0, .88));

          float bankAO = (1.0 - smoothstep(.0, .044, -edge)) * (.22 + broken * .14);
          float wetCrease = (1.0 - smoothstep(.0, .006, -edge)) * .22;
          col = mix(col, deep, bankAO + wetCrease);
          col += shimmer * (.45 + broken * .55);

          float rippleLine = sin(flow * 317.0 - uTime * .77 + current * 3.3);
          col = mix(col, deep, smoothstep(.93, 1.0, rippleLine) * smoothstep(.48, .83, broken) * .10);

          // Sparse, delicate calligraphic raindrop rings (no mechanical uniform grid)
          if (uJiangnanMist > 0.0) {
            float rainRingTotal = 0.0;
            for (int layer = 0; layer < 3; layer++) {
              float scale = layer == 0 ? 27.0 : layer == 1 ? 43.0 : 64.0;
              vec2 ruv = vec2(x, vPosW.z) * scale + vec2(float(layer) * 17.3, float(layer) * 29.1);
              vec2 cell = floor(ruv);
              float seed = hash21(cell + float(layer) * 41.0);
              if (seed < .56) continue;
              vec2 center = .22 + .56 * vec2(seed, hash21(cell + 19.7 + float(layer) * 7.0));
              float rate = .28 + hash21(cell + 53.1) * .32;
              float age = fract(seed * 3.7 + uTime * rate);
              float maxR = .17 + hash21(cell + 89.3) * .20;
              float ring = gaussian((length(fract(ruv) - center) - age * maxR) / (.020 + age * .014));
              float env = (1.0 - age) * (1.0 - age) * smoothstep(.0, .14, age);
              rainRingTotal += ring * env * (layer == 0 ? .16 : layer == 1 ? .12 : .09);
            }
            col = mix(col, skyMist, min(.24, rainRingTotal * uJiangnanMist));
          }

          // Subtle, restrained warm tea-lamp shimmer on the celadon water
          vec3 warmGold = pigmentToLinear(vec3(.909804, .721569, .384314));
          for (int i = 0; i < 4; i++) {
            vec4 wl = uWarmLights[i];
            if (wl.z <= .01) continue;
            vec2 d = vPosW.xz - wl.xy;
            float reach = dot(d, vec2(-wl.w, 0.0));
            if (reach > -.020 && reach < .135 && abs(d.y) < .052) {
              float falloff = exp(-max(0.0, reach) * 18.0) * exp(-abs(d.y) * 34.0);
              float shatter = smoothstep(.38, .84, valueNoise(vec2(d.y * 185.0 - uTime * .90, reach * 68.0 + uTime * .32)));
              col = mix(col, warmGold, clamp(falloff * (.14 + shatter * .22) * wl.z, 0.0, .34));
            }
          }

          for (int i = 0; i < 6; i++) {
            vec4 rp = uRipples[i];
            float age = uTime - rp.z;
            if (age < 0.0 || age > 2.8) continue;
            float distance = length(vPosW.xz - rp.xy);
            float fade = 1.0 - smoothstep(.12, 2.8, age);
            float ring = gaussian((distance - age * .072) / (.0032 + age * .0022));
            float echo = gaussian((distance - age * .066 + .005) / .0044);
            col = mix(col, deep, ring * fade * .24);
            col = mix(col, skyMist, echo * fade * .16);
          }

          // Layer C: Shallow V-shaped Kelvin wake (人字形尾波) dissolving gently with distance
          for (int i = 0; i < 2; i++) {
            vec4 boat = uBoats[i];
            vec2 rel = vPosW.xz - boat.xy;
            vec2 heading = boat.zw;
            float behind = -dot(rel, heading);
            float across = dot(rel, vec2(heading.y, -heading.x));
            if (behind > .012 && behind < .185 && abs(across) < .078) {
              float tDist = clamp((behind - .012) / .173, 0.0, 1.0);
              float vSpread = .006 + behind * .34;
              float armDist = abs(abs(across) - vSpread);
              float armRipple = sin(behind * 195.0 - uTime * 3.8 + float(i) * 2.1) * .5 + .5;
              float vArm = gaussian(armDist / (.0022 + tDist * .0048)) * (.68 + .32 * armRipple);
              float vInk = gaussian((armDist - .0022) / (.0026 + tDist * .0045));
              float vFade = smoothstep(0.0, .14, tDist) * pow(1.0 - tDist, 1.45) * (.55 + .45 * broken);
              col = mix(col, deep, vInk * vFade * .14);
              col = mix(col, skyMist, vArm * vFade * .24);

              // Subtle feathered stern waves inside the V-wake
              for (int ring = 0; ring < 3; ring++) {
                float age = (float(ring) + fract(uTime * 1.25 + float(i) * .39)) / 3.0;
                float radius = .006 + age * .034;
                float center = .018 + age * .082;
                float arc = length(vec2((behind - center) * 2.15, across));
                float crest = gaussian((arc - radius) / (.0020 + age * .0028));
                float angle = smoothstep(-.18, .48, (behind - center) / (radius * .52));
                float fade = smoothstep(0.0, .18, age) * (1.0 - age) * angle * (.45 + .55 * broken);
                col = mix(col, skyMist, crest * fade * .14);
              }
            }
          }
          col += paper * .05;
        } else {
          float wash = fbm2(cyc * 4.5 + vec2(x * 9.2, x * 3.2), 3);
          float grain = pimaCun(vec2(x + .032 * cos(a), .35 * sin(a)), normalize(vec2(.54, .84)), 151.0);
          float yard = (1.0 - smoothstep(.08, .48, bank)) * (.40 + .32 * wash);
          float moss = smoothstep(-.19, .42, wash) * (.45 + .23 * grain);
          float hillLine = .325 + .078 * sin(a * 4.0 + side) + wash * .23;
          float rise = gaussian((bank - hillLine) / (.106 + .022 * cos(a * 3.0)));
          float foothill = gaussian((bank - hillLine - .103) / .128);
          float ridgeInk = gaussian((bank - hillLine - .026 * sin(a * 9.0)) / .047);
          float speck = smoothstep(.66, .88, valueNoise(vec2(x * 227.0 + 13.0 * cos(a), 72.0 * sin(a))));
          float sparseGrass = speck * smoothstep(-.02, .39, wash) * (rise * .65 + yard * .35);
          vec3 silt = pigmentToLinear(vec3(.855, .832, .740));
          vec3 celadon = pigmentToLinear(vec3(.697, .733, .627));
          vec3 farHill = pigmentToLinear(vec3(.705, .762, .685));
          col = mix(ivory, silt, yard);
          col = mix(col, celadon, (rise * .32 + yard * .50) * moss * 1.65);
          col = mix(col, farHill, clamp(foothill * .38 + ridgeInk * (.19 + grain * .23) + rise * .19, 0.0, .63));
          col = mix(col, celadon, sparseGrass * .38);

          float street = 1.0 - smoothstep(.039 + wash * .017 + .007 * sin(a * 9.0 + side),
                                           .052 + wash * .017 + .007 * sin(a * 9.0 + side), bank);
          float lane = 0.0;
          float laneOffset = 0.0;
          for (int i = 0; i < ${LANES.length}; i++) {
            vec3 path = uLanes[i];
            float gap = cyclicDistance(y, path.y) - (bank - .053) * .20;
            float corridor = (1.0 - smoothstep(.007, .013, abs(gap)))
                           * (1.0 - smoothstep(path.z - .027, path.z, bank));
            if (path.x == side && corridor > lane) {
              lane = corridor;
              laneOffset = gap;
            }
          }
          vec2 uneven = vec2(y * 120.0 / ${PERIOD}, bank / .010)
                       + vec2(wash * .40, grain * .14);
          float streetFlags = flagstones(uneven, 120.0);
          float laneFlags = flagstones(vec2(bank / .024, laneOffset / .008), 16.0);
          col = mix(col, stone * (1.0 + laneFlags * .59 + wash * .084), lane * .78);
          col = mix(col, stone * (1.0 + streetFlags * .68 + wash * .077), street * .94);
          float mistDepth = smoothstep(.19, .53, bank + wash * .043);
          col = mix(col, ivory, mistDepth * (.18 + uJiangnanMist * .44));
          col += paper * .38;
        }

        float depthFade = smoothstep(.27, .78, dot(vPosW.xz, vec2(.44, -.90)));
        float sideFade = smoothstep(.33, .76, abs(dot(vPosW.xz, vec2(.90, .44))));
        float vapor = fbm2(vec2(x * 7.8 + uTime * .028, vPosW.z * 12.6 - uTime * .018), 2);
        float lowVeil = smoothstep(.46, .80, vapor) * .22;
        col = mix(col, ivory, uJiangnanMist * (max(depthFade, sideFade) * .68 + lowVeil));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
}

function addCourt(group, side, length, count, assets) {
  const main = buildJiangnanHouse(.059, length, .035 + (count - 2) * .009, { front: -side, tiers: count === 3 ? 5 : 3 }, assets);
  group.add(main);
  for (let i = 1; i < count; i++) {
    const hall = buildJiangnanHouse(.049, length * (.76 + i * .045), .033 + i * .004, { front: -side, tiers: 3 }, assets);
    hall.position.set(i * .091 * side, 0, i * -.005);
    group.add(hall);
    const wing = buildJiangnanHouse(.031, .073, .024, { front: side, tiers: 3 }, assets);
    wing.rotation.y = Math.PI / 2;
    wing.position.set((i - .5) * .091 * side, 0, -length * .43 + i * .005);
    group.add(wing);
    const wall = buildCourtyardWall(.064, .019, false, assets);
    wall.position.set((i - .5) * .091 * side, 0, length * .41);
    group.add(wall);
  }
}

function gardenPlot(side, assets) {
  const plot = new Group();
  return {
    plot,
    house(w, d, h, setback, z) {
      const hall = buildJiangnanHouse(w, d, h, { front: -side, tiers: 3 }, assets);
      hall.position.set(side * setback, 0, z);
      plot.add(hall);
    },
    wall(len, h, setback, z, alongBank, gate = false) {
      const wall = buildCourtyardWall(len, h, gate, assets);
      wall.position.set(side * setback, 0, z);
      if (alongBank) wall.rotation.y = Math.PI / 2;
      plot.add(wall);
    },
    walk(len, setback, z, alongBank) {
      const walk = buildRoofedWalk(len, alongBank, assets);
      walk.position.set(side * setback, 0, z);
      plot.add(walk);
    },
    pavers(points) {
      plot.add(buildGardenPavers(points.map(([setback, z]) => [side * setback, z]), assets));
    },
    rock(size, setback, z, seed) {
      const rock = buildGardenRock(size, seed, assets);
      rock.position.set(side * setback, 0, z);
      plot.add(rock);
    }
  };
}

function buildWestGarden(assets) {
  const garden = gardenPlot(-1, assets);
  garden.house(.062, .131, .044, .231, .037);
  garden.house(.052, .082, .038, .306, .079);
  garden.walk(.074, .153, -.020, false);
  garden.walk(.049, .186, .001, true);
  garden.walk(.046, .198, .025, false);
  garden.walk(.041, .279, .069, false);

  garden.wall(.116, .028, .128, -.060, false);
  garden.wall(.053, .027, .211, -.060, false);
  garden.wall(.116, .029, .294, -.060, false);
  garden.wall(.184, .027, .350, .032, true);
  garden.wall(.084, .026, .309, .124, false);
  garden.wall(.108, .054, .215, .124, false, true);
  garden.wall(.083, .026, .122, .124, false);
  garden.wall(.128, .023, .081, .060, true);
  garden.pavers([[.215, .142], [.214, .125], [.213, .108], [.207, .093], [.195, .078], [.186, .063]]);
  garden.rock(.022, .129, .057, 14);
  garden.rock(.017, .145, .034, 42);
  garden.rock(.013, .281, .017, 91);
  return garden.plot;
}

function buildEastGarden(assets) {
  const garden = gardenPlot(1, assets);
  garden.wall(.082, .021, .139, -.056, false);
  garden.wall(.090, .034, .210, -.010, true, true);
  garden.wall(.078, .019, .174, .040, false);
  garden.pavers([[.059, .083], [.083, .078], [.104, .072], [.126, .065], [.143, .055], [.154, .039]]);
  garden.rock(.027, .157, .012, 237);
  garden.rock(.015, .129, .026, 220);
  garden.rock(.017, .237, .048, 246);
  return garden.plot;
}

function addSculler(deck, atmosphere) {
  const ink = createJiangnanInk(0x293b40, { inkStrength: .23 }, atmosphere);
  const straw = createJiangnanInk(0xb29975, { inkStrength: .27 }, atmosphere);
  const torso = new Group();
  torso.position.set(0, .006, -.035);
  const body = new Mesh(new SphereGeometry(1, 8, 5), ink);
  body.scale.set(.0041, .0080, .0034);
  body.position.set(0, .005, 0);
  torso.add(body);
  const hat = new Mesh(new SphereGeometry(1, 10, 4), straw);
  hat.scale.set(.0055, .0016, .0050);
  hat.position.set(0, .017, -.001);
  torso.add(hat);
  deck.add(torso);
  const pivot = new Group();
  pivot.position.set(.003, .014, -.037);
  const shaft = new Mesh(new BoxGeometry(.0011, .0011, .047), straw);
  shaft.position.z = -.014;
  const blade = new Mesh(new BoxGeometry(.0033, .001, .008), ink);
  blade.position.z = -.038;
  pivot.add(shaft, blade);
  deck.add(pivot);
  return { oar: pivot, torso };
}

/**
 * Procedural wispy cooking smoke (炊烟) rising gently from a roof ridge
 * and curling into the rain mist.
 */
function createSmokeRibbon(atmosphere, seed) {
  const geo = new PlaneGeometry(.032, .112, 1, 16);
  geo.translate(0, .056, 0);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: {
      uTime: atmosphere.time,
      uMist: atmosphere.mist,
      uWind: { value: 0 },
      uSeed: { value: seed }
    },
    vertexShader: /* glsl */`
      uniform float uTime, uWind, uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = uv.y;
        float curl = sin(h * 7.5 - uTime * .85 + uSeed) * .0055 * h
                   + cos(h * 13.0 - uTime * 1.2 + uSeed * 1.7) * .0025 * h * h;
        p.x += curl + (uWind * .028 + .008) * h * h;
        p.z += cos(h * 5.2 - uTime * .65 + uSeed) * .0035 * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uMist, uSeed;
      varying vec2 vUv;
      ${glslNoise}
      void main() {
        float h = vUv.y;
        float x = (vUv.x - .5) * 2.0;
        float spread = .22 + h * .76;
        float core = exp(-(x * x) / (spread * spread));
        float n = fbm2(vec2(vUv.x * 3.5 + uSeed, h * 4.8 - uTime * .32), 2);
        float wisp = smoothstep(.18, .82, core * (.65 + .55 * n));
        float env = smoothstep(0.0, .16, h) * (1.0 - smoothstep(.42, 1.0, h));
        float alpha = wisp * env * (.38 + uMist * .20);
        if (alpha < .005) discard;
        vec3 col = mix(pigmentToLinear(vec3(.56, .54, .49)), pigmentToLinear(vec3(.94, .91, .85)), smoothstep(.14, .85, h));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = 22;
  mesh.rotation.y = .45;
  return { mesh, mat };
}

/**
 * Layer 2: Water-hugging low mist veil hovering softly above the canal & outer banks,
 * keeping the central stone arch bridge crisp.
 */
function createWaterMistLayer(atmosphere) {
  const geo = new PlaneGeometry(1.45, 1.45);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: atmosphere.time,
      uMist: atmosphere.mist,
      uWind: { value: 0 }
    },
    vertexShader: /* glsl */`
      varying vec3 vPosW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uMist, uWind;
      varying vec3 vPosW;
      ${glslNoise}
      void main() {
        if (uMist <= .01) discard;
        vec2 p = vPosW.xz;
        float centerClear = smoothstep(.14, .44, length(p * vec2(1.15, .95)));
        vec2 uv = p * vec2(3.6, 4.4) + vec2(uTime * .018 + uWind * .12, -uTime * .012);
        float n1 = fbm2(uv, 3);
        float n2 = fbm2(uv * 1.9 + vec2(4.2, -2.7), 2);
        float wisp = smoothstep(.34, .82, n1 * .65 + n2 * .35);
        float alpha = wisp * centerClear * uMist * .16;
        if (alpha < .004) discard;
        vec3 col = pigmentToLinear(vec3(.953, .941, .902));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new Mesh(geo, mat);
  mesh.position.y = .012;
  mesh.renderOrder = 18;
  return { mesh, mat };
}

function waterLife(peachTrees) {
  const geometry = new PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vPigment;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vPigment = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vPigment;
      void main() {
        float r = length(vUv);
        float dab = 1.0 - smoothstep(.73, 1.0, r + sin(vUv.x * 17.0) * .035);
        float leaf = step(vPigment.r, vPigment.g);
        float notch = smoothstep(.03, .29, vUv.y) * (1.0 - smoothstep(.07, .28, abs(vUv.x)));
        vec3 pigment = vPigment * (.91 + .16 * vUv.y);
        gl_FragColor = vec4(pigment, dab * (1.0 - leaf * notch) * mix(.81, .92, leaf));
        #include <colorspace_fragment>
      }
    `
  });
  const rng = mulberry32(312);
  const entries = Array.from({ length: 46 }, (_, i) => {
    const kind = i < 22 ? 'petal' : i < 28 ? 'falling' : i < 39 ? 'lotus' : i < 42 ? 'leaf' : 'koi';
    const host = peachTrees.length ? peachTrees[i % peachTrees.length] : null;
    return {
      kind,
      phase: rng() * Math.PI * 2,
      y: kind === 'petal' || kind === 'leaf' ? rng() * PERIOD
        : kind === 'falling' && host ? host.y
        : kind === 'lotus' ? INLET.y + (rng() - .5) * .102
        : .405 + (rng() - .5) * .032,
      drift: (rng() - .5) * .85,
      lateralOffset: 0,
      speed: .0045 + rng() * .0045,
      size: .65 + rng() * .65,
      host
    };
  });
  const mesh = new InstancedMesh(geometry, material, entries.length);
  mesh.frustumCulled = false;
  entries.forEach(({ kind }, i) => mesh.setColorAt(i,
    new Color(
      kind === 'petal' || kind === 'falling' ? (i % 3 ? 0xe4bbae : 0xd6988a)
      : kind === 'leaf' ? 0x8fa370
      : kind === 'lotus' ? 0x729164
      : i % 2 ? 0xd27a61 : 0xe5b897
    )));
  return { mesh, entries };
}

export class JiangnanWorld extends BaseWorld {
  constructor(quality) {
    super('jiangnan', 1, 0xf3f0e6);
    const mist = new URLSearchParams(location.search).get('mist');
    this.mist = mist === '0' ? 0 : mist === '1' ? .45 : 1;
    const atmosphere = { mist: { value: this.mist }, time: { value: 0 } };
    this.cameraConfig = { elevationDeg: 46, azimuthDeg: 26, radius: 2.8 };
    this.light(0xf6f3ea, 0xe8ece8, 0x6f7f77);
    this.scroll = 0;
    this.ripples = spots(6);
    this.lastDrag = new Vector2(-10, -10);
    this.cloudPointer = new Vector2();
    this.projectedGround = new Vector3();
    this.windX = 0;
    this.audio = null;
    const trees = plantings();
    this.reflection = new CanalReflection(quality);
    this.scene.onBeforeRender = (renderer, _scene, camera) => {
      this.reflection.render(renderer, camera, this.elapsed, this.scroll);
    };
    this.groundMat = groundMaterial(this.ripples, this.reflection.target.texture, atmosphere);
    const ground = new PlaneGeometry(3.6, 3.6);
    ground.rotateX(-Math.PI / 2);
    this.scene.add(new Mesh(ground, this.groundMat));

    const assets = createArchitectureAssets(this.textures, atmosphere);
    for (const material of [assets.stone, assets.dampStone, assets.paving]) {
      material.uniforms.uMap.value.wrapS = RepeatWrapping;
    }
    assets.land = this.groundMat;
    this.scenery = [];
    this.lanterns = [];
    this.flags = [];
    this.teaWindows = [];
    this.smokeRibbons = [];
    this.bridgeMeshes = [];
    this.bridgeRecords = [];
    this.eaveTargets = [];
    this._tmpVec = new Vector3();
    this._dimColor = new Color(0x3a2f26);
    this._litColor = new Color(0xe8b862);

    const place = (mesh, x, y, height = BANK_TOP, reflects = true, meta = null) => {
      batchArchitecture(mesh);
      this.scene.add(mesh);
      mesh.traverse(node => {
        if (node.userData.lantern) this.lanterns.push({ node, phase: this.lanterns.length * 2.39996 });
        if (node.userData.flag) this.flags.push({ node, phase: this.flags.length * 1.91 });
        if (node.userData.teaWindow) {
          this.teaWindows.push({ node, state: node.userData.teaWindow, side: meta?.side ?? 1 });
        }
        if (node.userData.smokeAnchor) {
          const ribbon = createSmokeRibbon(atmosphere, this.smokeRibbons.length * 4.7 + 1.3);
          node.add(ribbon.mesh);
          this.smokeRibbons.push(ribbon);
        }
      });
      this.scenery.push({ mesh, x, y, height });
      if (meta?.eave) this.eaveTargets.push(mesh);
      if (reflects) this.reflection.add(mesh);
    };

    const sections = 30;
    for (let i = 0; i < sections; i++) {
      const start = PERIOD * i / sections;
      const end = PERIOD * (i + 1) / sections;
      place(buildCanalEmbankmentSegment(shoreX, basinX, start, end, DOCKS, assets), .5, (start + end) / 2, 0, false);
    }
    const placeTurned = (model, side, y, setback, yaw, meta = null) => {
      const plot = new Group();
      model.rotation.y = yaw;
      plot.add(model);
      place(plot, bankX(y, side, setback), y, BANK_TOP, true, { side, ...meta });
    };
    for (const [side, y, setback, w, d, h, tiers, lantern, yaw] of SHOP_ROWS) {
      const shop = buildRiversideShop(w, d, h, {
        front: -side, tiers, lantern,
        waterfront: setback < .035,
        teahouse: y === .476,
        chimney: y === .476 || y === .168
      }, assets);
      placeTurned(shop, side, y, setback, yaw, { eave: true });
    }
    for (const [side, y, setback, w, d, h, yaw] of LOFTS) {
      placeTurned(buildRiversideLoft(w, d, h, side, assets), side, y, setback, yaw, { eave: true });
    }
    for (const [side, y, setback, width, yaw] of GATES) {
      placeTurned(buildAlleyGate(width, assets), side, y, setback, yaw);
    }
    for (const [side, y, setback, length, count, yaw] of COURTS) {
      const compound = count === 1 ? buildElbowCourtyard(side, length, assets) : new Group();
      if (count > 1) addCourt(compound, side, length, count, assets);
      placeTurned(compound, side, y, setback, yaw);
    }

    for (const [side, y, setback, width, length, height, transverse] of [...BACK_HOUSES, ...GARDEN_HOMES]) {
      const palette = setback > .256 ? assets.distant : assets;
      const house = buildJiangnanHouse(width, length, height, { front: -side, tiers: height > .036 ? 5 : 3 }, palette);
      if (transverse) house.rotation.y = Math.PI / 2;
      // Keep the root untransformed until its wrapped world position is assigned.
      const plot = new Group();
      plot.add(house);
      place(plot, bankX(y, side, setback), y);
    }

    for (const { side, y, setback, size, height } of PAVILIONS) {
      place(buildWatersidePavilion(size, height, assets), bankX(y, side, setback), y);
    }
    place(buildWestGarden(assets), bankX(1.465, -1, 0), 1.465);
    place(buildEastGarden(assets), bankX(1.457, 1, 0), 1.457);

    for (const { y, width } of BRIDGES) {
      const angle = bridgeAngle(y) * .48;
      const center = canalX(y);
      const reachLand = (side, extra) => {
        let distance = .05;
        for (; distance < .29; distance += .001) {
          const x = center + side * distance * Math.cos(angle);
          const z = y - side * distance * Math.sin(angle);
          const dx = Math.sin(angle) * width / 2;
          const dz = Math.cos(angle) * width / 2;
          if (side * (x - dx - shoreX(z - dz, side)) >= extra
           && side * (x + dx - shoreX(z + dz, side)) >= extra) break;
        }
        return distance;
      };
      const land = [-1, 1].map(side => reachLand(side, .014));
      const opening = [-1, 1].map(side => reachLand(side, -.009));
      const shift = (land[1] - land[0]) / 2;
      const span = land[0] + land[1];
      const radius = Math.min(...opening) - Math.abs(shift) - .006;
      const projectedWidth = Math.hypot(Math.cos(angle + Math.PI * 26 / 180),
        Math.sin(angle + Math.PI * 26 / 180) * Math.sin(Math.PI * 46 / 180));
      const height = radius * projectedWidth / Math.cos(Math.PI * 46 / 180) * .92;
      const bridge = new Group();
      const deck = buildStoneArchBridge(span, width, height, assets, radius);
      deck.position.set(shift * Math.cos(angle), 0, -shift * Math.sin(angle));
      deck.rotation.y = angle;
      bridge.add(deck);
      place(bridge, canalX(y), y, 0);
      const bridgeIdx = this.bridgeRecords.length;
      bridge.userData.bridgeIdx = bridgeIdx;
      this.bridgeMeshes.push(bridge);
      this.bridgeRecords.push({ y, center, span, height, shift, angle });
      if (y === BRIDGES[0].y) {
        this.mainBridge = this.bridgeRecords[bridgeIdx];
      }
    }

    // Faint distant Song pagoda silhouette dissolving into the outer misty bank
    place(buildDistantPagoda(assets), bankX(.62, -1, .41), .62, BANK_TOP, false);

    placeTurned(buildRoofedWalk(.081, true, assets), 1, .738, .024, bridgeAngle(.738));

    // Weathered timber mooring posts beside each stone landing
    for (const dock of DOCKS) {
      for (const end of [-1, 1]) {
        const py = wrap(dock.y + end * dock.width * .42, PERIOD);
        const px = basinX(py, dock.side) - dock.side * .009;
        const post = new Mesh(new CylinderGeometry(.0016, .0019, .022, 6), assets.wood);
        post.position.y = .008;
        const holder = new Group();
        holder.add(post);
        place(holder, px, py, 0);
      }
    }

    // Quiet moored wupeng skiffs bobbing gently beside selected stone landings
    this.mooredBoats = [DOCKS[0], DOCKS[2], DOCKS[4]].map((dock, idx) => {
      const b = skiff(this.scene, true);
      b.root.scale.setScalar(.56);
      this.reflection.add(b.root);
      return {
        boat: b,
        y: dock.y,
        side: dock.side,
        x: basinX(dock.y, dock.side) - dock.side * .018,
        angle: bridgeAngle(dock.y) + (idx % 2 ? .08 : -.06),
        phase: idx * 2.1 + .5
      };
    });

    // Parametric OilPaperUmbrellaSystem (bridges, riverside lanes, and narrow alleys)
    this.umbrellas = new OilPaperUmbrellaSystem(this.scene, this.reflection, this.textures, atmosphere, {
      bankX,
      bridges: this.bridgeRecords,
      lanes: LANES
    });

    this.atmosphere = atmosphere;
    this.foliage = new JiangnanFoliage(this.scene, trees, this.textures, atmosphere);
    for (const { root } of this.foliage.trees) {
      this.reflection.add(root, mesh => !mesh.material.transparent || mesh.material.alphaTest > 0);
    }

    // 两艘乌篷船在不同航道交会。
    this.boats = [0.42, 1.48].map((by, idx) => {
      const b = skiff(this.scene, true);
      b.root.scale.setScalar(0.68);
      const sculler = addSculler(b.deck, atmosphere);
      b.oar = sculler.oar;
      b.torso = sculler.torso;
      b.y = by;
      b.dir = idx === 0 ? 1 : -1;
      b.lane = idx === 0 ? -0.028 : 0.032;
      return b;
    });

    const peachTrees = trees.filter(t => t.style === 'peach');
    this.waterLife = waterLife(peachTrees);
    this.scene.add(this.waterLife.mesh);

    // 6. 细雨斜丝（轻盈淡墨微雨 + 点击屋檐触发局部滴雨）
    const rng = mulberry32(419);
    const rainCount = this.mist === 0 ? 0 : this.mist < 1 ? 32 : quality.tier === 'high' ? 95 : 60;
    const rainGeo = new PlaneGeometry(0.00048, 0.027);
    const rainMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.77, 0.75, 0.68, 0.25); }'
    });
    const drips = this.mist > 0 ? this.lanterns : [];
    const burstSlots = 16;
    this.rain = new InstancedMesh(rainGeo, rainMat, rainCount + drips.length + burstSlots);
    this.rain.renderOrder = 36;
    this.rain.frustumCulled = false;
    this.rainDrops = Array.from({ length: rainCount }, () => ({
      x: (rng() - 0.5) * 1.1,
      z: (rng() - 0.5) * 1.1,
      phase: rng(),
      speed: 0.72 + rng() * 0.44
    }));
    for (const { node } of drips) {
      this.rainDrops.push({ eave: node, phase: rng(), speed: .48 + rng() * .34 });
    }
    this.eaveBursts = [];
    for (let i = 0; i < burstSlots; i++) {
      const slot = { burst: true, active: false, x: 0, y: 0, z: 0, start: -10, delay: 0, speed: .85 };
      this.eaveBursts.push(slot);
      this.rainDrops.push(slot);
    }
    this.rainObj = new Object3D();
    this.scene.add(this.rain);

    // 7. 分层烟雨：Layer 1 高空烟岚 + Layer 2 贴水薄雾
    this.waterMist = createWaterMistLayer(atmosphere);
    this.scene.add(this.waterMist.mesh);
    this.clouds = this.mist > 0 ? new CloudSystem(this.scene, quality, 'jiangnan', {
      clouds: MIST, opacity: .42 * this.mist, lit: 0xf7f5ec, shade: 0xebe9de, shadow: [1, 1, 1]
    }) : null;

    // 8. 4 只水墨白鹭（沿河道缓慢盘旋并偶尔掠水）
    this.egrets = new BirdSystem(this.scene, 'egret', {
      count: 4,
      seed: 420,
      scale: 0.56,
      altitude: 0.16,
      shadowTint: 0x5c7a78,
      shadowOpacity: 0.065,
      pathFn: (b, t) => {
        const z = Math.sin(t * .24 + b.index * .95) * .36;
        const yTrack = wrap(z + .5 - this.scroll, PERIOD);
        const cx = canalX(yTrack) - 0.5;
        const sway = Math.sin(t * 0.55 + b.phase) * 0.095 + (b.index - 1.5) * 0.032;
        // 偶尔优雅下降掠过水面
        const skim = Math.max(0, Math.sin(t * 0.42 + b.phase * 1.7) - 0.65) * 0.18;
        const alt = Math.max(0.045, b.baseAlt - skim);
        return { x: cx + sway, y: alt, z };
      }
    });
  }

  dispose() {
    this.scene.onBeforeRender = () => {};
    this.reflection.target.dispose();
    this.reflection.scene.clear();
    this.reflection.pairs.length = 0;
    super.dispose();
  }

  cloudScreenPoint(ground) {
    const p = this.projectedGround.copy(ground).project(this.camera);
    return this.cloudPointer.set(p.x * .5 + .5, .5 - p.y * .5);
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x, ground.z);
  }

  onDrag(ground) {
    const dx = ground.x - this.lastDrag.x;
    this.lastDrag.set(ground.x, ground.z);
    const wy = wrap(ground.z + 0.5 - this.scroll, PERIOD);
    if (Math.abs(dx) > .0001) {
      this.foliage.gust(ground.x + .5, wy, dx, this.elapsed);
      this.windX = Math.max(-0.55, Math.min(0.55, this.windX + dx * 6.5));
      this.audio?.pulseWind(dx * 12);
    }
    this.clouds?.pulse(this.cloudScreenPoint(ground), this.elapsed);
  }

  _triggerEaveDrips(point) {
    for (let i = 0; i < this.eaveBursts.length; i++) {
      const slot = this.eaveBursts[i];
      slot.active = true;
      slot.x = point.x + (Math.random() - .5) * .042;
      slot.y = Math.max(.048, point.y + .004);
      slot.z = point.z + (Math.random() - .5) * .042;
      slot.start = this.elapsed;
      slot.delay = i * .045 + Math.random() * .06;
      slot.speed = .78 + Math.random() * .36;
    }
    this.audio?.playDrop(1.18);
  }

  onTap(ground, raycaster) {
    const hitBoat = boatAt(this.boats.filter(boat => boat.root.visible), raycaster);
    const boatDistance = hitBoat
      ? raycaster.ray.distanceSqToPoint(hitBoat.root.position)
      : Infinity;
    const nearerBird = this.egrets.birds.some(bird =>
      raycaster.ray.distanceSqToPoint(bird.group.position) < boatDistance);
    if (nearerBird && this.egrets.onTap(ground, raycaster)) return;
    if (hitBoat) {
      hitBoat.dir *= -1;
      hitBoat.tapped = this.elapsed;
      return;
    }

    // 1. Tap waterside lattice window -> toggle warm tea lamp & shattered-gold river reflection
    const visibleWinNodes = this.teaWindows.filter(w => w.node.parent?.parent?.visible !== false).map(w => w.node);
    const winHits = raycaster.intersectObjects(visibleWinNodes, false);
    if (winHits.length) {
      const tw = this.teaWindows.find(w => w.node === winHits[0].object);
      if (tw) {
        tw.state.lit = !tw.state.lit;
        tw.state.target = tw.state.lit ? 1 : 0;
        this.audio?.playLanternGlow();
        return;
      }
    }

    // 2. Tap stone arch bridge -> send a quiet oil-paper umbrella walker across
    const visibleBridges = this.bridgeMeshes.filter(b => b.visible);
    const bridgeHits = raycaster.intersectObjects(visibleBridges, true);
    if (bridgeHits.length) {
      let cur = bridgeHits[0].object;
      while (cur && cur.userData.bridgeIdx === undefined) cur = cur.parent;
      if (cur && cur.userData.bridgeIdx !== undefined) {
        this.umbrellas.triggerBridgeWalker(cur.userData.bridgeIdx, this.elapsed);
        return;
      }
    }

    // 3. Tap building eaves -> localized eave rain-drip burst
    const visibleEaves = this.eaveTargets.filter(e => e.visible);
    const eaveHits = raycaster.intersectObjects(visibleEaves, true);
    if (eaveHits.length) {
      const pt = eaveHits[0].point;
      let nearestWin = null, minD = .024;
      for (const tw of this.teaWindows) {
        tw.node.getWorldPosition(this._tmpVec);
        const d = this._tmpVec.distanceTo(pt);
        if (d < minD) { minD = d; nearestWin = tw; }
      }
      if (nearestWin) {
        nearestWin.state.lit = !nearestWin.state.lit;
        nearestWin.state.target = nearestWin.state.lit ? 1 : 0;
        this.audio?.playLanternGlow();
      } else {
        this._triggerEaveDrips(pt);
      }
      return;
    }

    this.clouds?.pulse(this.cloudScreenPoint(ground), this.elapsed);
    const y = wrap(ground.z + .5 - this.scroll, PERIOD);
    if (ground.x + .5 > shoreX(y, -1) && ground.x + .5 < shoreX(y, 1)) {
      stampSpot(this.ripples, ground.x, ground.z, this.elapsed, 1);
      this.audio?.playDrop(0.88);
    }
  }

  onHover(ground, raycaster) {
    if (this.egrets.onHover(ground, raycaster)
      || Boolean(boatAt(this.boats.filter(boat => boat.root.visible), raycaster))
      || (this.clouds?.sampleDensity(this.cloudScreenPoint(ground)) ?? 0) > .08) return true;
    const visibleBridges = this.bridgeMeshes.filter(b => b.visible);
    if (raycaster.intersectObjects(visibleBridges, true).length) return true;
    const visibleWinNodes = this.teaWindows.filter(w => w.node.parent?.parent?.visible !== false).map(w => w.node);
    return raycaster.intersectObjects(visibleWinNodes, false).length > 0;
  }

  update(dt, camera) {
    super.update(dt);
    this.camera = camera;
    this.scroll = (this.scroll + dt * SPEED) % PERIOD;
    this.windX *= Math.exp(-dt * 1.35);
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.atmosphere.time.value = this.elapsed;
    this.waterMist.mat.uniforms.uWind.value = this.windX;

    for (const { node, phase } of this.lanterns) {
      node.rotation.z = Math.sin(this.elapsed * 1.65 + phase) * .13 + this.windX * .22;
      node.rotation.x = Math.cos(this.elapsed * 1.31 + phase) * .07;
    }
    for (const { node, phase } of this.flags) {
      node.rotation.z = Math.sin(this.elapsed * 2.1 + phase) * .16 + .06 + this.windX * .28;
      node.rotation.y = Math.cos(this.elapsed * 1.7 + phase) * .12;
    }
    for (const ribbon of this.smokeRibbons) {
      ribbon.mat.uniforms.uWind.value = this.windX;
    }
    this.groundMat.uniforms.uScroll.value = this.scroll;

    for (const { mesh, x, y, height } of this.scenery) {
      const z = scrollZ(y, this.scroll);
      mesh.visible = Math.abs(z) < 1.18;
      mesh.position.set(x - .5, height, z);
    }

    // Update interactive warm tea-lamp windows & pass up to 4 lit lights to water shader for shattered-gold reflections
    const warmSlots = this.groundMat.uniforms.uWarmLights.value;
    let slotIdx = 0;
    for (const tw of this.teaWindows) {
      const s = tw.state;
      s.current += (s.target - s.current) * Math.min(1, dt * 2.6);
      const breath = s.current * (.93 + .07 * Math.sin(this.elapsed * 2.1 + slotIdx * 1.7));
      s.mat.uniforms.uBase.value.copy(this._dimColor).lerp(this._litColor, breath);
      if (breath > .02 && slotIdx < 4) {
        tw.node.getWorldPosition(this._tmpVec);
        if (Math.abs(this._tmpVec.z) < .85) {
          warmSlots[slotIdx].set(this._tmpVec.x, this._tmpVec.z, breath, tw.side);
          slotIdx++;
        }
      }
    }
    for (let i = slotIdx; i < 4; i++) warmSlots[i].set(-5, -5, 0, 1);

    for (const m of this.mooredBoats) {
      const z = scrollZ(m.y, this.scroll);
      m.boat.root.visible = Math.abs(z) < 1.18;
      m.boat.root.position.set(m.x - .5, .0020 + Math.sin(this.elapsed * 1.35 + m.phase) * .0006, z);
      m.boat.root.rotation.y = m.angle + Math.sin(this.elapsed * .62 + m.phase) * .035;
      m.boat.deck.rotation.z = Math.sin(this.elapsed * 1.7 + m.phase) * .028;
    }

    this.umbrellas.update(dt, this.elapsed, this.scroll, this.windX);

    this.boats.forEach((b, idx) => {
      b.y = wrap(b.y + dt * 0.024 * b.dir, PERIOD);
      const z = scrollZ(b.y, this.scroll);
      const x = canalX(b.y) - 0.5 + b.lane + Math.sin(this.elapsed * 0.7 + idx * 2) * 0.008;
      b.root.visible = Math.abs(z) < 1.18;
      b.root.position.set(x, 0.0025, z);
      const dx = canalX(b.y + 0.02 * b.dir) - canalX(b.y);
      const heading = Math.atan2(dx, .02 * b.dir);
      const turn = Math.min(1, (this.elapsed - b.tapped) / .72);
      const angle = heading + Math.PI * (1 - turn) ** 2;
      b.root.rotation.y = angle;
      b.deck.rotation.z = Math.sin(this.elapsed * 2.1 + idx) * .022;
      const stroke = this.elapsed * 1.42 + idx * 2.4;
      b.oar.rotation.set(-.36 + Math.cos(stroke) * .18, -.40 + Math.sin(stroke) * .31, 0);
      if (b.torso) {
        b.torso.rotation.x = Math.sin(stroke) * .12;
        b.torso.rotation.z = Math.cos(stroke) * .06;
      }
      const wake = this.groundMat.uniforms.uBoats.value[idx];
      wake.set(b.root.visible ? x : -2, b.root.visible ? z : -2, Math.sin(angle), Math.cos(angle));
    });

    this.foliage.update(this.elapsed, this.scroll);

    // 细雨斜丝下落（联动微风风场 + 屋檐触发滴雨）
    const ro = this.rainObj;
    const windSlant = this.windX * .16;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      if (d.burst) {
        if (!d.active) {
          ro.scale.setScalar(0);
        } else {
          const age = (this.elapsed - d.start - d.delay) * d.speed;
          if (age < 0 || age > 1) {
            if (age > 1) d.active = false;
            ro.scale.setScalar(0);
          } else {
            ro.position.set(d.x + windSlant * age * .12, d.y - .055 * age * age, d.z);
            ro.rotation.set(0, 0, -windSlant * .6);
            ro.scale.set(1.1, .20, 1);
          }
        }
      } else {
        const t = (d.phase + this.elapsed * d.speed) % 1;
        if (d.eave) {
          d.eave.getWorldPosition(ro.position);
          ro.position.y -= .046 * t * t;
          ro.rotation.set(0, 0, 0);
          ro.scale.set(t < .84 ? 1 : 0, .17, 1);
        } else {
          ro.position.set(d.x - t * (.04 - windSlant), .22 - t * .20, d.z + t * .08);
          ro.rotation.set(-Math.PI * .42, 0, -.14 + windSlant * 1.4);
          ro.scale.setScalar(1);
        }
      }
      ro.updateMatrix();
      this.rain.setMatrixAt(i, ro.matrix);
    }
    this.rain.instanceMatrix.needsUpdate = true;

    // Layer E: Flow-field, local wind, and boat-wake driven drifting petals, falling blossoms, leaves & lotus
    const { mesh, entries } = this.waterLife;
    const boatUniforms = this.groundMat.uniforms.uBoats.value;
    entries.forEach((entry, i) => {
      const { kind, phase, size } = entry;
      const t = this.elapsed;
      if (kind === 'falling' && entry.host) {
        const cycle = (t * .16 + phase * .25) % 1;
        const hostZ = scrollZ(entry.host.y, this.scroll);
        if (cycle < .65) {
          const f = cycle / .65;
          const swayX = Math.sin(f * 6.0 + phase) * .014 + this.windX * .055 * f;
          const targetX = canalX(entry.host.y) - .5 + (entry.drift * .06);
          const startX = entry.host.x - .5;
          const px = startX + (targetX - startX) * f + swayX;
          const py = (1 - f) * entry.host.size * .72 + .001;
          ro.position.set(px, py, hostZ + Math.cos(f * 5.0 + phase) * .012);
          ro.rotation.set(f * 2.2, phase + t * .9, Math.sin(t * 2 + phase) * .6);
          ro.scale.set(size * .0036, 1, size * .0020);
        } else {
          const d = (cycle - .65) / .35;
          const cy = wrap(entry.host.y + d * .08, PERIOD);
          const px = canalX(cy) - .5 + entry.drift * .06 + this.windX * .03;
          ro.position.set(px, .0008, scrollZ(cy, this.scroll));
          ro.rotation.set(0, phase + t * .35, 0);
          ro.scale.set(size * .0034 * (1 - d * .4), 1, size * .0019 * (1 - d * .4));
        }
      } else if (kind === 'petal' || kind === 'leaf') {
        entry.y = wrap(entry.y + dt * entry.speed, PERIOD);
        const z = scrollZ(entry.y, this.scroll);
        const swirl = Math.sin(entry.y * TURN * 2.0 + phase) * .012;
        let px = canalX(entry.y) - .5 + entry.drift * canalHalfW(entry.y) * 1.42 + swirl + entry.lateralOffset;
        entry.lateralOffset += (this.windX * .018 - entry.lateralOffset * .45) * dt;
        for (let bi = 0; bi < 2; bi++) {
          const b = boatUniforms[bi];
          const dx = px - b.x;
          const dz = z - b.y;
          const dist2 = dx * dx + dz * dz;
          if (dist2 < .0045 && dist2 > 1e-6) {
            entry.lateralOffset += Math.sign(dx || 1) * .012 * dt;
          }
        }
        entry.lateralOffset = Math.max(-.035, Math.min(.035, entry.lateralOffset));
        ro.position.set(px, .0008, z);
        ro.rotation.set(0, phase + t * .32 + this.windX * .8, 0);
        const isLeaf = kind === 'leaf';
        ro.scale.set(size * (isLeaf ? .0046 : .0035), 1, size * (isLeaf ? .0024 : .0019));
      } else {
        const lotus = kind === 'lotus';
        const chainage = lotus ? entry.y : entry.y + Math.sin(t * .55 + phase) * .014;
        const x = shoreX(chainage, 1) - (lotus ? .028 : .036) + Math.sin(t * .36 + phase) * (lotus ? .002 : .012);
        ro.position.set(x - .5, lotus ? .0014 : .0007, scrollZ(chainage, this.scroll));
        ro.rotation.set(0, phase + Math.sin(t * .55 + phase) * .46, 0);
        ro.scale.set(size * (lotus ? .010 : .0037), 1, size * (lotus ? .010 : .0105));
      }
      ro.updateMatrix();
      mesh.setMatrixAt(i, ro.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;

    this.clouds?.update(this.elapsed);
    this.egrets.update(this.elapsed, dt);
  }
}
