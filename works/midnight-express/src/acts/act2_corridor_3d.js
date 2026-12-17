import * as THREE from '../../vendor/three.module.js';
import { PALETTE } from '../core/palette.js';
import { createCorridorSurfaceMaterial, createHiddenClueMaterial, WINDOW_BAY } from '../core/relight_shader.js';
import {
  CityParallaxWorld, TRACK_LAMP_X, TRACK_LAMP_Y, TRACK_LAMP_SPEED,
  TRACK_LAMP_SPACING, TRACK_LAMP_ORIGIN_Z,
} from './city_parallax_3d.js';

const SEGMENTS = 7;
const SEG = WINDOW_BAY.segLength;
const HALF = WINDOW_BAY.planeX;
const HEIGHT = 2.38;
const END_Z = -SEG * SEGMENTS;
const END_DOOR_Z = END_Z + 0.08;
const DOLLY = 14.2;
const LEAD_IN = 0.7;
const DETECTIVE_WORLD_X = 0.21;
const DETECTIVE_WORLD_Z = -3.45;
const EYE_Y = 1.32;
const DETECTIVE_HEIGHT = 1.66;
const ROOM_Z = END_Z + SEG / 2;
const DOOR_WIDTH = 0.78;
const DOOR_HEIGHT = 1.938;
const OPEN_ANGLE = 95 * Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const mod = THREE.MathUtils.euclideanModulo;
const X_NORMAL = Math.PI / 2;
const PLAQUE_Y = 1.83;

// Monoline relief lettering. Coordinates are within a one-unit capital height.
const GLYPHS = {
  N: ['00 04 30 34'],
  o: ['10 02 03 13 23 32 31 20 10'],
  '.': ['10 20'],
  0: ['10 01 03 14 24 33 31 20 10'],
  1: ['02 14 10', '00 30'],
  2: ['03 14 24 33 32 00 30'],
  3: ['04 34 22 32 31 20 00'],
  4: ['24 01 31', '24 20'],
  5: ['34 04 02 22 32 31 20 00'],
  6: ['34 14 03 01 10 20 31 32 02'],
};

function group(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function putMesh(parent, geometry, material, x, y, z, ry = 0, rx = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  parent.add(mesh);
  return mesh;
}

// Merge static primitives per bay and material. Doors and hit surfaces stay independent.
class BayGeometry {
  constructor(owner, parent) {
    this.owner = owner;
    this.parent = parent;
    this.parts = new Map();
    this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    this.transform = new THREE.Matrix4();
    this.normalMatrix = new THREE.Matrix3();
    this.rotation = new THREE.Quaternion();
    this.euler = new THREE.Euler();
    this.position = new THREE.Vector3();
    this.scale = new THREE.Vector3();
    this.vertex = new THREE.Vector3();
  }

  add(material, geometry, x = 0, y = 0, z = 0, width = 1, height = 1, length = 1, rx = 0, ry = 0, rz = 0) {
    let part = this.parts.get(material);
    if (!part) {
      part = { points: [], normals: [], uvs: [], indices: [] };
      this.parts.set(material, part);
    }
    this.position.set(x, y, z);
    this.scale.set(width, height, length);
    this.rotation.setFromEuler(this.euler.set(rx, ry, rz));
    this.transform.compose(this.position, this.rotation, this.scale);
    this.normalMatrix.getNormalMatrix(this.transform);
    const { position, normal, uv } = geometry.attributes;
    const base = part.points.length / 3;
    for (let i = 0; i < position.count; ++i) {
      const point = this.vertex.fromBufferAttribute(position, i).applyMatrix4(this.transform);
      part.points.push(point.x, point.y, point.z);
      point.fromBufferAttribute(normal, i).applyNormalMatrix(this.normalMatrix);
      part.normals.push(point.x, point.y, point.z);
      part.uvs.push(uv.getX(i), uv.getY(i));
    }
    const index = geometry.getIndex();
    for (let i = 0; i < (index?.count ?? position.count); ++i) {
      part.indices.push(base + (index ? index.getX(i) : i));
    }
  }

  box(material, w, h, d, x, y, z, rz = 0, rx = 0) {
    this.add(material, this.boxGeometry, x, y, z, w, h, d, rx, 0, rz);
  }

  flush() {
    for (const [material, part] of this.parts) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.points, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(part.normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(part.uvs, 2));
      geometry.setIndex(part.indices);
      const mesh = new THREE.Mesh(geometry, material);
      this.parent.add(mesh);
      this.owner.occluders.push(mesh);
    }
    this.boxGeometry.dispose();
  }
}

function openingShape(chamfer) {
  const { openWidth, bottom, top } = WINDOW_BAY;
  const side = openWidth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-side, bottom);
  shape.lineTo(side, bottom);
  shape.lineTo(side, top - chamfer);
  shape.lineTo(side - chamfer, top);
  shape.lineTo(-side + chamfer, top);
  shape.lineTo(-side, top - chamfer);
  shape.closePath();
  return shape;
}

function roofHeight(x) {
  return HEIGHT - 0.319 * (x / HALF) ** 2;
}

function calloutTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.scale(1, 0.78);
  const frost = ctx.createRadialGradient(260, 256, 18, 260, 256, 260);
  frost.addColorStop(0, 'rgba(177, 194, 207, 0.28)');
  frost.addColorStop(0.52, 'rgba(169, 187, 200, 0.17)');
  frost.addColorStop(1, 'rgba(143, 173, 195, 0)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, 512, 492);
  ctx.font = '500 39px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(30, 46, 63, 0.92)';
  ctx.fillText("DON’T SLEEP", 258, 253);
  ctx.strokeStyle = 'rgba(204, 220, 224, 0.47)';
  ctx.lineWidth = 0.8;
  ctx.strokeText("DON’T SLEEP", 258, 254);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Act2CorridorScene {
  constructor(renderer, timeSystem, assets = {}) {
    this.renderer = renderer;
    this.timeSystem = timeSystem;
    this.assets = assets;
    this.scene = new THREE.Scene();
    this.scene.name = 'ACT II · Sleeper corridor';
    this.scene.background = new THREE.Color(PALETTE.ink);
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.025, 125);
    this.dimensions = Object.freeze({ segLength: SEG, width: HALF * 2, height: HEIGHT,
      segmentCount: SEGMENTS, depth: -END_Z, dollyTravel: DOLLY + LEAD_IN });
    this.ownedTextures = new Set();
    this.pendingAssets = [];
    this.surfaceMaterials = new Set();
    this.occluders = [];
    this.targets = [];
    this.glass = [];
    this.jambs = [];
    this.disposed = false;
    this.lightPos = Array.from({ length: 4 }, () => new THREE.Vector3());
    this.lightColor = ['#FFD08A', '#FFE0A3', '#FFC277', '#FFDFA9'].map(color => new THREE.Color(color));
    this.lightIntensity = new Float32Array(4);
    this.compartmentPos = new THREE.Vector3(-1.25, 1.24, ROOM_Z);
    // Real 3D World-Space Alley-Style Detective Flashlight
    this.flashPos = new THREE.Vector3(0.22, 1.18, 0);
    this.flashDir = new THREE.Vector3(0, -0.02, -1);
    this.flashTargetDir = new THREE.Vector3(0, -0.02, -1);
    this.flashlightOn = false;
    this.flashLevel = 0;
    this.blackoutTriggered = false;
    this.autoBlackoutEnabled = true;
    this.clues = [];
    this.clueMaterials = [];
    this.onBlackout = null;
    this.onClueFound = null;
    this.debugMode = 0;
    this.overheadLights = true;
    this.overheadLevel = 1;
    this.flicker = null;
    this.doorNo0Open = false;
    this.doorPosition = 0;
    this.endDoorOpen = false;
    this.endDoorPosition = 0;
    this.glassFocus = { index: -1, x: 0, y: 0, elapsed: 0 };
    this.viewport = new THREE.Vector2(1, 1);
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.aim = new THREE.Vector3();
    this.city = new CityParallaxWorld(timeSystem, assets);
    this.scene.add(this.city.group);
    this.architecture = group(this.scene, 'Sleeper carriage');
    this.materials = this.createMaterials();
    this.frostMap = calloutTexture();
    this.ownedTextures.add(this.frostMap);
    for (let index = 0; index < SEGMENTS; ++index) this.buildBay(index);
    this.buildEnd();
    this.buildEntrance();
    this.buildDetective();
    this.buildHiddenClues();
    this.ready = Promise.all([this.city.ready, ...this.pendingAssets]);
    this.update(0, 0);
  }

  surface(surface, params = {}) {
    const material = createCorridorSurfaceMaterial({
      surface, extLightPos: this.lightPos, extLightColor: this.lightColor,
      extLightIntensity: this.lightIntensity, compartmentPos: this.compartmentPos,
      flashPos: this.flashPos, flashDir: this.flashDir, ...params,
    });
    this.surfaceMaterials.add(material);
    return material;
  }

  createMaterials() {
    const materials = {
      wood: this.surface('wood', { name: 'Obsidian walnut stiles', baseColor: '#0D131E', tint: '#5A6C88', specStrength: 0.42, shininess: 34 }),
      woodInset: this.surface('wood', { name: 'Obsidian recessed panels', baseColor: '#090E18', tint: '#4E607C', specStrength: 0.28 }),
      walnutLip: this.surface('wood', { name: 'Stepped obsidian molding', baseColor: '#162030', specStrength: 0.62, shininess: 46, tint: '#7A90B2' }),
      steel: this.surface('steel', { name: 'Blue-black frame steel', baseColor: '#0A111D', specStrength: 0.72 }),
      steelLip: this.surface('steel', { name: 'Raised steel-blue edges', baseColor: '#1E344F', specStrength: 0.85, shininess: 52 }),
      brass: this.surface('brass', { name: 'Satin-brass trim', baseColor: '#A87D40', specStrength: 1.55, shininess: 68, emission: '#523412', emissionStrength: 0.16 }),
      gold: this.surface('brass', { name: 'Brass relief', baseColor: '#D6A454', shininess: 78, specStrength: 1.75, emission: '#6E4516', emissionStrength: 0.24 }),
      plaque: this.surface('brass', { name: 'Patinated plaque face', baseColor: '#1C1614' }),
      carpet: this.surface('carpet', { name: 'Oxblood runner', mapRepeat: new THREE.Vector2(1, 2), tint: '#6E6D82' }),
      doorArt: this.surface('wood', { name: 'Compartment door painted face', mirrorMap: true, tint: '#5E6E8A', specStrength: 0.36 }),
      amber: this.surface('brass', { name: 'Stepped amber ceiling glass', pattern: 0, baseColor: '#503014',
        specStrength: 0.31, emission: '#FFB35B', emissionStrength: 0.018, lampEmission: 69 }),
      amberEdge: this.surface('brass', { name: 'Amber lamp fluting', baseColor: '#805027',
        emission: '#FFCE84', emissionStrength: 0.023, lampEmission: 30 }),
      endBulb: this.surface('brass', { name: 'Bulkhead night bulb', baseColor: '#704016',
        emission: '#FFB15F', emissionStrength: 1.05 }),
      roomBulb: this.surface('brass', { name: 'Compartment reading lamp', baseColor: '#B76427',
        emission: '#FFBE68', emissionStrength: 1.1 }),
      room: this.surface('wood', { name: 'Compartment warm walnut', baseColor: '#664025',
        emission: '#DB7334', emissionStrength: 0.075 }),
      red: this.surface('velvet', { name: 'Crimson lacquer', baseColor: '#702A32', specStrength: 0.41, shininess: 36 }),
      redInset: this.surface('velvet', { name: 'Recessed crimson panels', baseColor: '#491B27', specStrength: 0.32 }),
      redArt: this.surface('velvet', { name: 'Crimson door painted face', specStrength: 0.42, shininess: 42 }),
    };
    this.loadMap('carpet_tile', 'scenes/act2_corridor/modular/carpet_tile.png', materials.carpet, {
      repeat: true,
    });
    this.loadMap('wall_handdrawn', 'scenes/act2_corridor/modular/wall_handdrawn.png', materials.wood, {
      repeat: true,
    });
    this.loadMap('ceiling_handdrawn', 'scenes/act2_corridor/modular/ceiling_handdrawn.png', materials.woodInset, {
      repeat: true,
    });
    this.loadMap('compartment_door', 'props/compartment_door.png', materials.doorArt, {
      uncropped: [184, 84, 496, 984],
    });
    this.loadMap('final_red_door', 'props/final_red_door.png', materials.redArt);
    return materials;
  }

  buildHiddenClues() {
    // 3 secret oxblood detective markings etched onto dark compartment panels (revealed ONLY by 3D flashlight)
    const specs = [
      {
        id: 'clue_1',
        title: '00:00 · NO NEXT STATION',
        file: 'props/clue_mark_1.png',
        z: -(2 + 0.5) * SEG + 0.68, // Left panel beside Compartment No. 4
        y: 1.24,
        size: 0.62,
      },
      {
        id: 'clue_2',
        title: 'STOP THE WATCH · CABIN NO. 0',
        file: 'props/clue_mark_2.png',
        z: -(4 + 0.5) * SEG + 0.68, // Left panel beside Compartment No. 2
        y: 1.28,
        size: 0.64,
      },
      {
        id: 'clue_3',
        title: 'THE DOOR AT THE END LEADS BACK',
        file: 'props/clue_mark_3.png',
        z: -(6 + 0.5) * SEG + 0.72, // Left panel beside Compartment No. 0
        y: 1.26,
        size: 0.62,
      },
    ];
    for (const s of specs) {
      const dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      dummy.needsUpdate = true;
      const mat = createHiddenClueMaterial(dummy, this.flashPos, this.flashDir);
      const mesh = putMesh(this.architecture, new THREE.PlaneGeometry(s.size, s.size), mat, -0.922, s.y, s.z, X_NORMAL);
      mesh.renderOrder = 4;
      this.clueMaterials.push(mat);
      this.clues.push({
        ...s,
        mesh,
        material: mat,
        worldPos: new THREE.Vector3(-0.922, s.y, s.z),
        exposure: 0,
        discovered: false,
      });
      const url = new URL(`../../assets/${s.file}`, import.meta.url).href;
      this.pendingAssets.push(
        new THREE.TextureLoader().loadAsync(url).then((tex) => {
          if (this.disposed) { tex.dispose(); return; }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          this.ownedTextures.add(tex);
          mat.uniforms.uMap.value = tex;
          dummy.dispose();
        }).catch(() => {})
      );
    }
  }

  loadMap(key, file, material, { repeat = false, uncropped, onLoad } = {}) {
    const path = `assets/${file}`;
    const source = this.assets[key] ?? this.assets[path] ?? new URL(`../../${path}`, import.meta.url).href;
    const pending = Promise.resolve(source).then(async input => {
      const owned = !input?.isTexture;
      const texture = owned ? await new THREE.TextureLoader().loadAsync(String(input)) : input;
      if (this.disposed) {
        if (owned) texture.dispose();
        return;
      }
      const map = owned || !repeat ? texture : texture.clone();
      if (owned || map !== texture) this.ownedTextures.add(map);
      map.colorSpace = THREE.SRGBColorSpace;
      if (repeat) map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      map.needsUpdate = true;
      const region = material.uniforms.uMapRegion.value;
      const { width, height } = map.image;
      if (uncropped && width / height > 0.64) {
        const [x, y, w, h] = uncropped;
        region.set(x / 864, 1 - (y + h) / 1152, w / 864, h / 1152);
      }
      material.uniforms.uMap.value = map;
      material.uniforms.uHasMap.value = true;
      onLoad?.(width * region.z / (height * region.w));
    }).catch(error => {
      if (this.assets[key] != null || this.assets[path] != null) {
        console.warn(`Corridor asset ${key} fell back to procedural geometry.`, error);
      }
    });
    this.pendingAssets.push(pending);
  }

  buildBay(index) {
    const number = SEGMENTS - 1 - index;
    const z = -(index + 0.5) * SEG;
    const bay = group(this.architecture, `Carriage bay ${index + 1}`, 0, 0, z);
    const batch = new BayGeometry(this, bay);
    this.buildFloor(batch);
    this.buildLeftWall(batch, bay, number, z);
    this.buildWindow(batch, bay, index);
    this.buildRoof(batch, bay);
    batch.flush();
  }

  buildFloor(batch, length = SEG) {
    const m = this.materials;
    batch.box(m.carpet, 1.31, 0.022, length, 0, -0.011, 0);
    for (const side of [-1, 1]) {
      batch.box(m.wood, 0.302, 0.028, length, side * 0.808, -0.014, 0);
      batch.box(m.brass, 0.012, 0.006, length, side * 0.659, -0.003, 0);
      batch.box(m.walnutLip, 0.026, 0.032, length, side * 0.947, 0.014, 0);
    }
  }

  buildLeftWall(batch, bay, number, z) {
    const m = this.materials;
    const halfDoor = DOOR_WIDTH / 2;
    const wing = (SEG - DOOR_WIDTH) / 2;
    const seam = -SEG / 2 + 0.04;
    batch.box(m.woodInset, 0.105, 2.04, 0.080, -0.963, 1.02, seam);
    batch.box(m.walnutLip, 0.034, 2.04, 0.028, -0.910, 1.02, seam);
    this.jambs.push(new THREE.Vector3(-0.893, EYE_Y, z + seam));
    batch.box(m.wood, 0.12, 0.39, SEG, -1.009, 2.127, 0);
    batch.box(m.walnutLip, 0.035, 0.032, SEG, -0.944, 2.073, 0);
    batch.box(m.woodInset, 0.11, 0.031, DOOR_WIDTH, -1.008, 0.015, 0);
    for (const side of [-1, 1]) {
      const panelZ = side * (halfDoor + wing / 2);
      batch.box(m.wood, 0.11, 1.955, wing, -1.009, 0.9775, panelZ);
      batch.box(m.woodInset, 0.022, 0.67, wing - 0.10, -0.949, 0.401, panelZ);
      batch.box(m.walnutLip, 0.043, 0.034, wing, -0.944, 0.77, panelZ);
      batch.box(m.brass, 0.012, 0.007, wing, -0.920, 0.788, panelZ);
      batch.box(m.woodInset, 0.018, 1.04, wing - 0.165, -0.945, 1.375, panelZ);
      for (let tier = 0; tier < 3; ++tier) {
        const width = 0.113 - 0.028 * tier;
        const jambZ = side * (halfDoor + width / 2 - 0.008);
        batch.box(tier === 1 ? m.woodInset : m.walnutLip, 0.048 + 0.024 * tier,
          1.995 + 0.025 * tier, width, -0.965 + 0.009 * tier, 1.002, jambZ);
      }
      this.jambs.push(new THREE.Vector3(-0.899, EYE_Y, z + side * (halfDoor + 0.012)));
    }
    for (let tier = 0; tier < 3; ++tier) {
      batch.box(tier === 1 ? m.woodInset : m.walnutLip, 0.065 + 0.025 * tier,
        0.060 - 0.013 * tier, DOOR_WIDTH + 0.226 - 0.05 * tier, -0.952 + 0.014 * tier,
        2.015 - 0.016 * tier, 0);
    }
    batch.box(m.brass, 0.021, 0.009, DOOR_WIDTH + 0.07, -0.886, 1.985, 0);
    this.buildPlaque(batch, number, 0.642);
    if (number === 0) this.buildCompartment(batch);
    else batch.box(m.woodInset, 0.06, DOOR_HEIGHT, DOOR_WIDTH, -1.071, 0.984, 0);

    // Place the hinge axis just behind the slab so the leaf clears the jamb at 95°.
    const hinge = group(bay, `Compartment No.${number} hinge`, -1.015, 0, -halfDoor + 0.018);
    const leaf = group(hinge, 'Compartment door leaf', 0.043);
    const door = new BayGeometry(this, leaf);
    const leafZ = halfDoor - 0.018;
    door.box(m.woodInset, 0.048, DOOR_HEIGHT, DOOR_WIDTH - 0.039, -0.016, 0.997, leafZ);
    const face = putMesh(leaf, new THREE.PlaneGeometry(DOOR_WIDTH - 0.045, DOOR_HEIGHT - 0.021),
      m.doorArt, 0.010, 0.997, leafZ, X_NORMAL);
    this.occluders.push(face);
    for (const y of [0.20, 1.73]) {
      door.box(m.brass, 0.018, 0.096, 0.033, 0.010, y, -0.002);
    }
    const handleZ = DOOR_WIDTH - 0.122;
    door.box(m.brass, 0.020, 0.106, 0.058, 0.025, 1.018, handleZ);
    door.box(m.gold, 0.043, 0.027, 0.038, 0.047, 1.042, handleZ);
    door.box(m.gold, 0.021, 0.022, 0.109, 0.068, 1.041, handleZ - 0.048);
    door.box(m.brass, 0.017, 0.032, 0.024, 0.064, 1.034, handleZ - 0.105);
    door.flush();
    if (number === 0) {
      this.no0Hinge = hinge;
      this.registerTarget(face, 'door_no0', 'OPEN NO.0');
      this.registerTarget(putMesh(bay, new THREE.BoxGeometry(0.035, 0.15, 0.26), m.gold,
        -0.901, PLAQUE_Y, 0.642), 'door_no0', 'OPEN NO.0', null, true);
      this.registerTarget(putMesh(leaf, new THREE.BoxGeometry(0.091, 0.13, 0.158), m.brass,
        0.045, 1.024, handleZ - 0.042), 'door_no0', 'OPEN NO.0', null, true);
    }
  }

  buildPlaque(batch, number, centerZ) {
    const m = this.materials;
    batch.box(m.brass, 0.028, 0.148, 0.239, -0.932, PLAQUE_Y, centerZ);
    batch.box(m.gold, 0.021, 0.123, 0.260, -0.918, PLAQUE_Y, centerZ);
    batch.box(m.plaque, 0.010, 0.101, 0.222, -0.907, PLAQUE_Y, centerZ);
    batch.box(m.gold, 0.004, 0.006, 0.152, -0.900, PLAQUE_Y - 0.039, centerZ);
    const label = `No.${number}`;
    let offset = -0.076;
    for (const glyph of label) {
      const size = glyph === 'o' ? 0.012 : 0.015;
      for (const stroke of GLYPHS[glyph]) {
        const points = stroke.split(' ').map(([x, y]) => [
          centerZ - offset - Number(x) * size, PLAQUE_Y - 0.024 + Number(y) * size,
        ]);
        for (let i = 1; i < points.length; ++i) {
          const [a, y] = points[i - 1];
          const [b, v] = points[i];
          batch.box(m.gold, 0.008, 0.0062, Math.hypot(b - a, v - y) + 0.004,
            -0.897, (y + v) / 2, (a + b) / 2, 0, -Math.atan2(v - y, b - a));
        }
      }
      offset += glyph === '.' ? 0.027 : 0.052;
    }
  }

  buildCompartment(batch) {
    const m = this.materials;
    batch.box(m.room, 0.10, 2.04, 0.98, -1.97, 1.02, 0);
    batch.box(m.room, 1.04, 0.065, 1.01, -1.455, -0.014, 0);
    batch.box(m.room, 1.03, 0.068, 1.01, -1.45, 2.012, 0);
    for (const side of [-1, 1]) batch.box(m.room, 1.00, 2.04, 0.071, -1.45, 1.02, side * 0.52);
    batch.box(m.redInset, 0.32, 0.46, 0.65, -1.75, 0.27, 0);
    batch.box(m.red, 0.32, 0.08, 0.65, -1.72, 0.52, 0);
    batch.box(m.brass, 0.29, 0.24, 0.05, -1.27, 1.61, -0.47);
    batch.box(m.roomBulb, 0.22, 0.11, 0.07, -1.27, 1.64, -0.424);
  }

  buildWindow(batch, bay, index) {
    const m = this.materials;
    const { bottom, top, openWidth, verticalWidth, mullionY, mullionWidth,
      railY, railWidth, chamfer } = WINDOW_BAY;
    const halfOpen = openWidth / 2;
    batch.box(m.wood, 0.11, bottom, SEG, 1.013, bottom / 2, 0);
    batch.box(m.woodInset, 0.018, 0.61, SEG - 0.13, 0.953, 0.39, 0);
    batch.box(m.walnutLip, 0.054, 0.041, SEG, 0.961, bottom - 0.021, 0);
    batch.box(m.brass, 0.019, 0.007, SEG, 0.927, bottom - 0.043, 0);
    batch.box(m.steel, 0.11, HEIGHT - top, SEG, 1.013, (HEIGHT + top) / 2, 0);
    const pier = (SEG - openWidth) / 2;
    for (const side of [-1, 1]) {
      const pierZ = side * (halfOpen + pier / 2);
      batch.box(m.steel, 0.11, top - bottom, pier, 1.013, (bottom + top) / 2, pierZ);
      batch.box(m.walnutLip, 0.051, top - bottom, pier - 0.041, 0.975, (bottom + top) / 2, pierZ);
      batch.box(m.steelLip, 0.055, top - bottom, 0.028, 0.968, (bottom + top) / 2, side * (halfOpen + 0.014));

      const gusset = new THREE.Shape();
      gusset.moveTo(side * halfOpen, top - chamfer);
      gusset.lineTo(side * halfOpen, top);
      gusset.lineTo(side * (halfOpen - chamfer), top);
      gusset.closePath();
      const cut = new THREE.ExtrudeGeometry(gusset, { depth: 0.048, bevelEnabled: false });
      batch.add(m.steel, cut, 0.944, 0, 0, 1, 1, 1, 0, X_NORMAL);
      cut.dispose();
      const y = top - chamfer / 2 + 0.007;
      batch.box(m.steelLip, 0.025, 0.012, chamfer * Math.SQRT2, 0.940, y,
        side * (halfOpen - chamfer / 2) * -1, 0, -side * Math.PI / 4);
      batch.box(m.brass, 0.061, 0.063, 0.048, 0.948, railY, side * (halfOpen + 0.047));
    }
    batch.box(m.steelLip, 0.067, 0.019, openWidth, 0.959, top + 0.0095, 0);
    batch.box(m.steelLip, 0.075, top - bottom, verticalWidth, HALF, (top + bottom) / 2, 0);
    batch.box(m.steel, 0.083, mullionWidth, openWidth, HALF, mullionY, 0);
    batch.box(m.brass, 0.042, railWidth, SEG, HALF, railY, 0);
    batch.box(m.gold, 0.006, 0.006, SEG, 0.936, railY + 0.007, 0);

    const glass = putMesh(bay, new THREE.ShapeGeometry(openingShape(chamfer)), m.steel,
      1.018, 0, 0, -X_NORMAL);
    this.registerTarget(glass, 'glass', 'GLASS', index, true);
    const frostMaterial = new THREE.MeshBasicMaterial({
      map: this.frostMap, color: '#BDD1DD', transparent: true, opacity: 0,
      depthWrite: false, toneMapped: false,
    });
    // Etched lettering sits behind the grab rail and within one pane.
    const frost = putMesh(bay, new THREE.PlaneGeometry(0.74, 0.51),
      frostMaterial, 1.002, 1.348, -0.428, -X_NORMAL);
    frost.visible = false;
    frost.renderOrder = 12;
    this.glass.push(frost);
  }

  buildRoof(batch, bay) {
    const m = this.materials;
    const panelCount = 12;
    for (let index = 0; index < panelCount; ++index) {
      const left = -HALF + index * 2 * HALF / panelCount;
      const right = -HALF + (index + 1) * 2 * HALF / panelCount;
      const y0 = roofHeight(left);
      const y1 = roofHeight(right);
      const x = (left + right) / 2;
      const y = (y0 + y1) / 2;
      const angle = Math.atan2(y1 - y0, right - left);
      const span = Math.hypot(right - left, y1 - y0);
      const beam = index < 2 || index > 9 || index === 5 || index === 6;
      batch.box(beam ? m.steel : m.woodInset, span + 0.009, 0.075, SEG, x, y + 0.0375, 0, angle);
      if (!beam) {
        batch.box(m.wood, span - 0.016, 0.024, SEG - 0.23, x, y - 0.007, 0, angle);
        batch.box(m.walnutLip, 0.018, 0.022, SEG - 0.20, x + span * 0.42, y + 0.003, 0, angle);
      }
      batch.box(m.steel, span + 0.021, 0.061, 0.118, x, y - 0.016, SEG / 2 - 0.059, angle);
      batch.box(m.steelLip, span + 0.018, 0.022, 0.062, x, y - 0.049, SEG / 2 - 0.059, angle);
      batch.box(m.brass, span + 0.008, 0.005, 0.009, x, y - 0.059, SEG / 2 - 0.059, angle);
    }
    batch.box(m.steel, 0.51, 0.045, 0.61, 0, HEIGHT - 0.0225, 0);
    batch.box(m.brass, 0.44, 0.038, 0.54, 0, HEIGHT - 0.058, 0);
    batch.box(m.steelLip, 0.40, 0.029, 0.51, 0, HEIGHT - 0.092, 0);
    batch.box(m.amberEdge, 0.345, 0.032, 0.44, 0, HEIGHT - 0.117, 0);
    batch.box(m.amber, 0.295, 0.044, 0.37, 0, HEIGHT - 0.151, 0);
    batch.box(m.amber, 0.253, 0.025, 0.306, 0, HEIGHT - 0.177, 0);
    for (const x of [-0.125, -0.071, 0, 0.071, 0.125]) {
      batch.box(m.amberEdge, 0.0045, 0.008, 0.301, x, HEIGHT - 0.192, 0);
    }
    this.registerTarget(putMesh(bay, new THREE.BoxGeometry(0.51, 0.20, 0.61), m.amber,
      0, HEIGHT - 0.10, 0), 'ceiling_lamp', 'LAMP', null, true);
  }

  buildEnd() {
    const m = this.materials;
    const end = group(this.architecture, 'Crimson bulkhead', 0, 0, END_Z);
    const bulkhead = new BayGeometry(this, end);
    bulkhead.box(m.steel, 2.0, 0.49, 0.16, 0, 2.135, -0.02);
    for (const side of [-1, 1]) {
      bulkhead.box(m.steel, 0.575, 1.94, 0.16, side * 0.713, 0.97, -0.02);
      bulkhead.box(m.wood, 0.51, 0.874, 0.055, side * 0.697, 0.477, 0.055);
      bulkhead.box(m.walnutLip, 0.045, 1.955, 0.087, side * 0.448, 0.987, 0.064);
      bulkhead.box(m.brass, 0.012, 1.967, 0.023, side * 0.42, 0.992, 0.107);
      bulkhead.box(m.brass, 0.51, 0.013, 0.021, side * 0.723, 0.932, 0.079);
    }
    bulkhead.box(m.walnutLip, 0.971, 0.072, 0.11, 0, 1.963, 0.061);
    bulkhead.box(m.brass, 0.858, 0.010, 0.021, 0, 1.928, 0.109);
    bulkhead.box(m.steelLip, 0.30, 0.15, 0.09, 0, 2.149, 0.095);
    bulkhead.box(m.brass, 0.214, 0.089, 0.085, 0, 2.149, 0.136);
    bulkhead.box(m.endBulb, 0.165, 0.056, 0.064, 0, 2.149, 0.185);
    bulkhead.box(m.wood, 1.14, 0.09, 1.01, 0, -0.049, -0.55);
    bulkhead.box(m.steel, 1.16, 2.13, 0.11, 0, 1.05, -1.05);
    bulkhead.flush();

    this.endHinge = group(end, 'Crimson door hinge', -0.409, 0, 0.076);
    const door = new BayGeometry(this, this.endHinge);
    const leaf = putMesh(this.endHinge, new THREE.BoxGeometry(0.801, 1.902, 0.047), m.red,
      0.402, 0.963, -0.018);
    this.occluders.push(leaf);
    this.registerTarget(leaf, 'end_red_door', 'CRIMSON DOOR');

    putMesh(this.endHinge, new THREE.PlaneGeometry(0.795, 1.892), m.redArt,
      0.402, 0.963, 0.007);
    const decor = group(this.endHinge, 'Crimson door fallback relief');
    const fallback = new BayGeometry(this, decor);
    for (const y of [0.44, 1.35]) {
      fallback.box(m.redInset, 0.61, 0.62, 0.016, 0.4, y, 0.009);
      for (const side of [-1, 1]) fallback.box(m.red, 0.018, 0.62, 0.012, 0.4 + 0.295 * side, y, 0.022);
    }
    for (let index = 0; index < 3; ++index) {
      const size = 0.152 - index * 0.031;
      fallback.box(m.brass, size, size, 0.005, 0.4, 1.33, 0.020 + index * 0.006, Math.PI / 4);
      fallback.box(m.red, size - 0.013, size - 0.013, 0.005, 0.4, 1.33, 0.023 + index * 0.006, Math.PI / 4);
    }
    const firstFallbackOccluder = this.occluders.length;
    fallback.flush();
    this.occluders.splice(firstFallbackOccluder);
    this.redFallback = decor;
    door.box(m.brass, 0.059, 0.142, 0.018, 0.714, 1.006, 0.017);
    door.box(m.gold, 0.041, 0.035, 0.046, 0.714, 1.035, 0.038);
    door.box(m.gold, 0.117, 0.024, 0.021, 0.672, 1.035, 0.066);
    door.flush();
    this.registerTarget(putMesh(this.endHinge, new THREE.BoxGeometry(0.15, 0.13, 0.091), m.brass,
      0.677, 1.031, 0.04), 'end_red_door', 'CRIMSON DOOR', null, true);
  }

  buildEntrance() {
    const m = this.materials;
    const entrance = group(this.architecture, 'Entrance threshold', 0, 0, LEAD_IN / 2);
    const batch = new BayGeometry(this, entrance);
    this.buildFloor(batch, LEAD_IN);
    for (const side of [-1, 1]) {
      batch.box(m.woodInset, 0.11, 2.09, LEAD_IN, side * 1.012, 1.045, 0);
      batch.box(m.steelLip, 0.075, 2.10, 0.089, side * 0.968, 1.05, -0.275);
    }
    batch.box(m.steel, 1.98, 0.14, LEAD_IN, 0, 2.255, 0);
    batch.flush();
  }

  buildDetective() {
    this.detective = group(this.scene, 'Detective foot anchor');
    const silhouette = this.surface('coat', { name: 'Detective exterior-light matte', alphaCutoff: 0.42 });
    const height = DETECTIVE_HEIGHT;
    this.detectiveFigure = putMesh(this.detective, new THREE.PlaneGeometry(1, 1, 8, 12), silhouette,
      0, height / 2, 0);
    this.detectiveFigure.scale.set(0.645, height, 1);
    this.detectiveFigure.visible = false;
    this.loadMap('detective_back', 'props/detective_back.png', silhouette, {
      uncropped: [240, 39, 384, 1079],
      onLoad: aspect => {
        this.detectiveFigure.visible = true;
        this.detectiveFigure.scale.x = height * aspect;
      },
    });

    const shadowMaterial = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vec2 p = 2.0 * vUv - 1.0;
          float dist = dot(p, p);
          float alpha = 0.57 * exp(-4.7 * dist) * (1.0 - smoothstep(0.44, 1.0, dist));
          gl_FragColor = vec4(0.015, 0.012, 0.015, alpha);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      toneMapped: false,
    });
    this.contact = putMesh(this.detective, new THREE.PlaneGeometry(0.92, 0.59), shadowMaterial,
      0, 0.0015, 0.055, 0, -X_NORMAL);
    this.contact.renderOrder = 3;
  }

  registerTarget(mesh, id, label, index = null, proxy = false) {
    mesh.userData.hit = { id, label, index };
    if (proxy) mesh.visible = false;
    this.targets.push(mesh);
  }

  positionCamera(camera, z, px, py, height) {
    const farDistance = z - END_DOOR_Z;
    // Converge near the bulkhead while preserving a small measurable far-plane response.
    const farOffset = farDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 5.8 / height;
    // Gentle over-the-shoulder lateral weave past the stationary detective (-3.45m)
    const passShoulder = Math.exp(-Math.pow((z - DETECTIVE_WORLD_Z) / 1.45, 2));
    const weaveX = -0.15 * passShoulder;
    camera.position.set(weaveX + 0.218 * px, EYE_Y + 0.046 * py, z);
    this.aim.set(weaveX * 0.22 + farOffset * px, EYE_Y + 0.034 * py, END_DOOR_Z);
    camera.lookAt(this.aim);
    camera.updateMatrixWorld();
  }

  // scrollP 0..1 is the story dolly. -1..0 provides the 0.70 m entrance lead-in.
  // Tick the shared WorldTimeSystem once in the host frame loop before this call.
  update(dt, scrollP, pointerNorm = null) {
    const seconds = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const progress = clamp(Number.isFinite(scrollP) ? scrollP : 0, -1, 1);
    const pointerX = pointerNorm?.x ?? pointerNorm?.[0];
    const pointerY = pointerNorm?.y ?? pointerNorm?.[1];
    const px = Number.isFinite(pointerX) ? clamp(pointerX, -1, 1) : 0;
    const py = Number.isFinite(pointerY) ? clamp(pointerY, -1, 1) : 0;
    this.renderer.getSize(this.viewport);
    const width = Math.max(1, this.viewport.x);
    const height = Math.max(1, this.viewport.y);
    if (this.camera.aspect !== width / height) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }
    const z = -progress * (progress < 0 ? LEAD_IN : DOLLY);
    this.positionCamera(this.camera, z, px, py, height);

    const worldT = this.timeSystem.t;
    const cycle = mod(worldT + 3, 33);
    const tunnel = smooth(cycle, 21.4, 22.8) * (1 - smooth(cycle, 27.1, 29.1));
    this.city.update(tunnel);
    for (let i = 0; i < this.lightPos.length; ++i) {
      const phase = mod(worldT * TRACK_LAMP_SPEED + i * TRACK_LAMP_SPACING + 5,
        TRACK_LAMP_SPACING * this.lightPos.length);
      this.lightPos[i].set(TRACK_LAMP_X, TRACK_LAMP_Y, TRACK_LAMP_ORIGIN_Z + 5 - phase);
      this.lightIntensity[i] = 1.75 * smooth(phase, 0.0, 2.5) * (1 - smooth(phase, 29.5, 32.0));
    }

    // Sudden carriage blackout right as camera passes over the detective's shoulder into 1st-person mode
    if (this.autoBlackoutEnabled && !this.blackoutTriggered && progress >= 0.27) {
      this.blackoutTriggered = true;
      this.overheadLights = false;
      this.flicker = 0;
      this.flashlightOn = true;
      this.onBlackout?.();
    }

    this.updateFlicker(seconds);
    const flashTarget = this.flashlightOn ? 1 : 0;
    this.flashLevel = seconds > 0
      ? THREE.MathUtils.lerp(this.flashLevel, flashTarget, 1 - Math.exp(-12 * seconds))
      : flashTarget;

    // Position real 3D flashlight at 1st-person right hand & aim along pointer ray into world space
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.flashPos.copy(this.camera.position)
      .addScaledVector(camRight, 0.22)
      .addScaledVector(camUp, -0.17)
      .addScaledVector(camFwd, 0.08);
    this.ndc.set(px, py);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const aimHit = this.raycaster.intersectObjects(this.occluders, false)[0];
    const targetPt = aimHit
      ? aimHit.point
      : this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, 6.5);
    this.flashTargetDir.subVectors(targetPt, this.flashPos).normalize();
    if (seconds > 0) {
      this.flashDir.lerp(this.flashTargetDir, 1 - Math.exp(-16 * seconds)).normalize();
    } else {
      this.flashDir.copy(this.flashTargetDir);
    }

    const ease = 1 - Math.exp(-6.2 * seconds);
    this.doorPosition = THREE.MathUtils.lerp(this.doorPosition, Number(this.doorNo0Open), ease);
    this.endDoorPosition = THREE.MathUtils.lerp(this.endDoorPosition, Number(this.endDoorOpen), ease);
    if (Math.abs(Number(this.doorNo0Open) - this.doorPosition) < 0.0001) {
      this.doorPosition = Number(this.doorNo0Open);
    }
    if (Math.abs(Number(this.endDoorOpen) - this.endDoorPosition) < 0.0001) {
      this.endDoorPosition = Number(this.endDoorOpen);
    }
    this.no0Hinge.rotation.y = -OPEN_ANGLE * this.doorPosition;
    this.endHinge.rotation.y = OPEN_ANGLE * this.endDoorPosition;
    this.redFallback.visible = !this.materials.redArt.uniforms.uHasMap.value;

    // Detective stays strictly planted at real world coordinates (no sliding/bobbing).
    // Camera dollies past his left shoulder into first-person corridor exploration.
    this.detective.position.set(DETECTIVE_WORLD_X, 0, DETECTIVE_WORLD_Z);
    this.detectiveFigure.scale.y = DETECTIVE_HEIGHT;
    this.detectiveFigure.position.y = DETECTIVE_HEIGHT / 2;
    this.detective.visible = z > DETECTIVE_WORLD_Z + 0.18;

    const inkPulse = 0.12 * Math.sin(worldT * 1.45) + 0.22 * Math.abs(px);
    for (const material of this.surfaceMaterials) {
      const u = material.uniforms;
      u.uInkPulse.value = inkPulse;
      u.uOverheadLights.value = this.overheadLevel;
      u.uTunnelFactor.value = tunnel;
      u.uCompartmentGlow.value = smooth(this.doorPosition, 0.045, 0.67);
      u.uFlashOn.value = this.flashLevel;
    }

    // Update hidden oxblood markings & check if 3D flashlight is actively revealing one
    let discoveredCount = 0;
    for (const c of this.clues) {
      if (c.discovered) discoveredCount++;
    }
    for (const clue of this.clues) {
      const u = clue.material.uniforms;
      u.uFlashOn.value = this.flashLevel;
      u.uOverheadLights.value = this.overheadLevel;
      u.uDiscovered.value = clue.discovered ? 1 : 0;
      if (this.flashLevel > 0.35 && !clue.discovered) {
        const toClue = clue.worldPos.clone().sub(this.flashPos);
        const dist = toClue.length();
        if (dist < 6.5) {
          const alignment = toClue.normalize().dot(this.flashDir);
          if (alignment > Math.cos(0.24)) {
            clue.exposure += seconds;
            if (clue.exposure >= 0.28) {
              clue.discovered = true;
              discoveredCount++;
              u.uDiscovered.value = 1;
              this.onClueFound?.(clue, discoveredCount, this.clues.length);
            }
          }
        }
      }
    }
    this.scene.updateMatrixWorld(true);
    this.updateGlass(seconds, px, py, pointerNorm !== null);
  }

  toggleFlashlight(force) {
    this.flashlightOn = typeof force === 'boolean' ? force : !this.flashlightOn;
    return this.flashlightOn;
  }

  updateFlicker(dt) {
    if (this.flicker === null) return;
    this.flicker += dt;
    const desired = Number(this.overheadLights);
    // Alternating tall/short pulses mimic three re-strikes of a hot filament.
    const time = this.flicker;
    const pulse = (at, rise, fall) => smooth(time, at, at + rise) * (1 - smooth(time, at + rise, at + rise + fall));
    const retrigger = 0.86 * pulse(0.014, 0.022, 0.055)
                    + 0.62 * pulse(0.112, 0.014, 0.049)
                    + 0.40 * pulse(0.193, 0.017, 0.072);
    const settle = smooth(time, 0.245, 0.355);
    this.overheadLevel = this.overheadLights ? THREE.MathUtils.lerp(0.08 + retrigger, 1, settle)
      : 0.07 * (1 - settle) + retrigger * (1 - settle);
    if (time >= 0.355) {
      this.flicker = null;
      this.overheadLevel = desired;
    }
  }

  updateGlass(dt, px, py, pointerActive) {
    const state = this.glassFocus;
    if (pointerActive && px > 0.12) {
      const hit = this.hitTest(px, py);
      if (hit?.object.userData.hit.id === 'glass') {
        const index = hit.object.userData.hit.index;
        if (index !== state.index || Math.hypot(px - state.x, py - state.y) > 0.072) {
          Object.assign(state, { index, x: px, y: py, elapsed: 0 });
        }
        state.elapsed += dt;
      } else {
        state.index = -1;
        state.elapsed = 0;
      }
    } else {
      state.index = -1;
      state.elapsed = 0;
    }

    const ease = 1 - Math.exp(-3.2 * dt);
    this.glass.forEach((mesh, index) => {
      const target = index === state.index ? 0.74 * smooth(state.elapsed, 0.8, 1.65) : 0;
      mesh.material.opacity = THREE.MathUtils.lerp(mesh.material.opacity, target, ease);
      mesh.visible = mesh.material.opacity > 0.005;
    });
  }

  toggleOverheadLights() {
    this.overheadLights = !this.overheadLights;
    this.flicker = 0;
    return this.overheadLights;
  }

  toggleDoorNo0() {
    this.doorNo0Open = !this.doorNo0Open;
    return this.doorNo0Open;
  }

  toggleEndDoor() {
    this.endDoorOpen = !this.endDoorOpen;
    return this.endDoorOpen;
  }

  setDebugMode(mode) {
    this.debugMode = clamp(Math.trunc(Number.isFinite(mode) ? mode : 0), 0, 5);
    for (const material of this.surfaceMaterials) {
      material.uniforms.uDebugMode.value = this.debugMode === 5 ? 0 : this.debugMode;
      material.wireframe = this.debugMode === 5;
    }
    this.city.group.visible = this.debugMode === 0;
    return this.debugMode;
  }

  hitTest(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1 || Math.abs(y) > 1) return null;
    this.ndc.set(x, y);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const candidates = this.raycaster.intersectObjects(this.targets, false);
    if (!candidates.length) return null;
    const blocker = this.raycaster.intersectObjects(this.occluders, false)[0];
    const hit = candidates[0];
    return !blocker || hit.distance <= blocker.distance + 0.014 ? hit : null;
  }

  raycast(ndcX, ndcY) {
    this.scene.updateMatrixWorld(true);
    const hit = this.hitTest(ndcX, ndcY);
    if (!hit) return null;
    const { id, label } = hit.object.userData.hit;
    return { id, label, point: hit.point };
  }

  getDepthMetrics() {
    const camera = this.camera;
    const z = camera.position.z;
    const { x: width, y: height } = this.viewport;
    const testCam = camera.clone();
    const far = new THREE.Vector3(0, 0.96, END_DOOR_Z);
    const scratch = new THREE.Vector3();
    const projectX = (point, cam) => (scratch.copy(point).project(cam).x + 1) * width / 2;
    this.positionCamera(testCam, z, 0, 0, height);
    const ahead = this.jambs.filter(point => point.z < z - 0.06).sort((a, b) => b.z - a.z);
    const visible = ahead.find(point => projectX(point, testCam) >= 0);
    const near = visible ?? ahead[0];
    this.positionCamera(testCam, z, -1, 0, height);
    const nearLeft = projectX(near, testCam);
    const farLeft = projectX(far, testCam);
    this.positionCamera(testCam, z, 1, 0, height);
    const nearShiftPx = Math.abs(projectX(near, testCam) - nearLeft);
    const farShiftPx = Math.abs(projectX(far, testCam) - farLeft);
    return {
      nearJambX: projectX(near, camera), farDoorX: projectX(far, camera),
      nearJambZ: near.z, farDoorZ: far.z, nearShiftPx, farShiftPx,
      ratio: nearShiftPx / Math.max(0.0001, farShiftPx),
      depthRatio: (z - far.z) / (z - near.z),
      units: 'CSS pixels',
    };
  }

  dispose() {
    this.disposed = true;
    this.city.dispose();
    const geometries = new Set();
    const materials = new Set(this.surfaceMaterials);
    this.scene.traverse(object => {
      if (!object.isMesh) return;
      geometries.add(object.geometry);
      materials.add(object.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of this.ownedTextures) texture.dispose();
    this.ownedTextures.clear();
    this.scene.clear();
  }
}
