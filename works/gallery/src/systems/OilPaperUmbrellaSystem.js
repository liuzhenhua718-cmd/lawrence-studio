import {
  BufferGeometry, CanvasTexture, CylinderGeometry, Float32BufferAttribute,
  Group, Mesh, SphereGeometry, SRGBColorSpace, Vector3
} from 'three';
import { BANK_TOP, createJiangnanInk } from './JiangnanArchitecture.js';
import { ovalShadow } from './FoliageSystem.js';
import { scrollZ } from './JiangnanFoliage.js';
import { PERIOD } from '../worlds/BaseWorld.js';
import { mulberry32, wrap } from '../utils/random.js';

const PALETTES = [
  { name: 'cream', base: '#e6d3ab', tint: '#cbb185', rim: '#8d5b3e', rib: '#6e523a', robe: 0x4b636b },
  { name: 'ochre', base: '#c89b6e', tint: '#a8754c', rim: '#78462f', rib: '#5e402b', robe: 0x3f5059 },
  { name: 'celadon', base: '#9eb5ac', tint: '#7f9a90', rim: '#4f6d64', rib: '#3f574f', robe: 0x52645a },
  { name: 'vermilion', base: '#ad4330', tint: '#903626', rim: '#6b291d', rib: '#5b2a20', robe: 0x3b4952 }
];

function createUmbrellaTexture(textures, palette, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);
  const cx = 128, cy = 128, maxR = 122;

  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, maxR);
  grad.addColorStop(0, palette.tint);
  grad.addColorStop(0.22, palette.base);
  grad.addColorStop(0.84, palette.base);
  grad.addColorStop(0.95, palette.rim);
  grad.addColorStop(1, palette.rim);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate concentric oil-paper bands
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.28)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = palette.rim;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Fine radial bamboo ribs (24 spokes)
  ctx.strokeStyle = palette.rib;
  ctx.globalAlpha = 0.56;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7);
    ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
    ctx.stroke();
  }

  // Subtle oiled-paper fiber & hand-painted ink wash speckling
  ctx.globalAlpha = 1;
  for (let i = 0; i < 220; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * maxR * 0.94;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,240,0.09)' : 'rgba(65,52,40,0.06)';
    ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2 + rng() * 4, 1.2);
  }

  // Dark lacquered wooden cap at apex
  ctx.fillStyle = '#3b281e';
  ctx.beginPath();
  ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
  ctx.fill();

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  textures.add(map);
  return map;
}

/**
 * Parametric dome surface for an oiled-paper umbrella:
 * natural gently arched ribs with subtle scalloped eaves.
 */
function createCanopyGeometry(radius = 0.0086, height = 0.0040, radialSegs = 24, rings = 6) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rings; r++) {
    const v = r / rings; // 0 = apex, 1 = rim
    const ringRadius = radius * Math.pow(v, 0.92);
    // Natural arched dome: flattish crown, steeper graceful droop toward rim
    const baseY = height * (1 - Math.pow(v, 1.55));
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      // Subtle scallop between bamboo ribs near the rim
      const scallop = Math.abs(Math.sin(theta * 12)) * 0.00028 * v * v;
      const x = Math.cos(theta) * ringRadius;
      const z = Math.sin(theta) * ringRadius;
      const y = baseY + scallop;
      positions.push(x, y, z);
      uvs.push(0.5 + Math.cos(theta) * 0.48 * v, 0.5 + Math.sin(theta) * 0.48 * v);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class OilPaperUmbrellaSystem {
  constructor(scene, reflection, textures, atmosphere, config) {
    this.scene = scene;
    this.reflection = reflection;
    this.bankX = config.bankX;
    this.bridges = config.bridges; // array of { y, center, span, height, shift, angle }
    this.lanes = config.lanes;     // array of [side, y, reach]

    const canopyGeo = createCanopyGeometry();
    const robeGeo = new CylinderGeometry(0.0018, 0.0038, 0.0138, 8);
    const headGeo = new SphereGeometry(0.0018, 7, 6);
    const handleGeo = new CylinderGeometry(0.00028, 0.00028, 0.0092, 5);
    const woodMat = createJiangnanInk(0x4b3326, { inkStrength: 0.28, inkHex: 0x2b1d15 }, atmosphere);

    this.materials = PALETTES.map((p, idx) => ({
      canopy: createJiangnanInk(0xffffff, {
        map: createUmbrellaTexture(textures, p, 910 + idx * 17),
        inkStrength: 0.22,
        inkHex: 0x3b332c,
        doubleSide: true
      }, atmosphere),
      robe: createJiangnanInk(p.robe, { inkStrength: 0.28, inkHex: 0x222c30 }, atmosphere)
    }));
    this.geometries = { canopyGeo, robeGeo, headGeo, handleGeo };
    this.woodMat = woodMat;

    this.walkers = [];
    // Sparse, poetic choreography (5 ambient figures, independent phases & slow paces)
    this._createWalker({ kind: 'bridge', bridgeIdx: 0, paletteIdx: 0, phase: 0.35, speed: 0.042, uDir: 1, u: -0.18 });
    this._createWalker({ kind: 'bank', side: -1, y: 0.68, dir: 1, setback: 0.023, paletteIdx: 1, phase: 1.7, speed: 0.0105 });
    this._createWalker({ kind: 'bank', side: 1, y: 1.56, dir: -1, setback: 0.024, paletteIdx: 2, phase: 3.2, speed: 0.0098 });
    this._createWalker({ kind: 'lane', laneIdx: 0, paletteIdx: 3, phase: 2.1, speed: 0.028, progress: 0.14, dir: 1 });
    this._createWalker({ kind: 'bank', side: -1, y: 2.02, dir: 1, setback: 0.022, paletteIdx: 0, phase: 4.5, speed: 0.0112 });

    // One-shot walker pool triggered when the user taps an ancient bridge
    this.summoned = [];
    this.windTilt = new Vector3();
  }

  _createWalker(spec) {
    const { canopy, robe } = this.materials[spec.paletteIdx % this.materials.length];
    const root = new Group();

    const body = new Mesh(this.geometries.robeGeo, robe);
    body.position.y = 0.0069;
    const head = new Mesh(this.geometries.headGeo, this.woodMat);
    head.position.y = 0.0144;

    const umbrella = new Group();
    umbrella.position.set(0.0009, 0.0164, 0.0006);
    const canopyMesh = new Mesh(this.geometries.canopyGeo, canopy);
    canopyMesh.position.y = 0.0002;
    const handle = new Mesh(this.geometries.handleGeo, this.woodMat);
    handle.position.y = -0.0038;
    umbrella.add(canopyMesh, handle);

    const shadow = ovalShadow(0.0155, 0.0135, 0.28, [0.11, 0.14, 0.13]);
    shadow.position.set(0.0018, 0.0005, 0.0022);

    root.add(body, head, umbrella, shadow);
    this.scene.add(root);
    this.reflection.add(root, mesh => !mesh.material.transparent);

    const entry = { ...spec, root, umbrella, body };
    this.walkers.push(entry);
    return entry;
  }

  /**
   * Called when user taps a stone arch bridge: sends a quiet umbrella walker
   * gliding across that bridge (max 2 summoned active at once to avoid crowds).
   */
  triggerBridgeWalker(bridgeIdx, elapsed) {
    const activeOnBridge = this.summoned.filter(w => w.bridgeIdx === bridgeIdx && w.active);
    if (activeOnBridge.length >= 1) return false;
    let walker = this.summoned.find(w => !w.active);
    if (!walker) {
      if (this.summoned.length >= 2) return false;
      const paletteIdx = (this.summoned.length + 3) % PALETTES.length;
      walker = this._createWalker({
        kind: 'summonedBridge',
        bridgeIdx,
        paletteIdx,
        phase: elapsed * 1.3 + this.summoned.length * 1.9,
        speed: 0.072,
        u: -0.48,
        uDir: 1,
        active: true
      });
      this.summoned.push(walker);
    } else {
      walker.bridgeIdx = bridgeIdx;
      walker.u = -0.48;
      walker.uDir = Math.random() > 0.5 ? 1 : -1;
      if (walker.uDir < 0) walker.u = 0.48;
      walker.active = true;
      walker.root.visible = true;
    }
    return true;
  }

  update(dt, elapsed, scroll, windX = 0) {
    const windLean = Math.max(-0.22, Math.min(0.22, windX * 0.45));

    for (const w of this.walkers) {
      if (w.kind === 'summonedBridge' && !w.active) {
        w.root.visible = false;
        continue;
      }

      if (w.kind === 'bridge' || w.kind === 'summonedBridge') {
        const b = this.bridges[w.bridgeIdx] || this.bridges[0];
        if (!b) continue;
        const zBase = scrollZ(b.y, scroll);
        w.root.visible = Math.abs(zBase) < 1.18;
        if (!w.root.visible) continue;

        let u;
        if (w.kind === 'bridge') {
          u = Math.sin(elapsed * w.speed + w.phase) * 0.39;
        } else {
          w.u += dt * w.speed * w.uDir;
          if (Math.abs(w.u) > 0.50) {
            w.active = false;
            w.root.visible = false;
            continue;
          }
          u = w.u;
        }

        const localX = u * b.span;
        const deckY = BANK_TOP + (b.height + 0.012 - BANK_TOP) * Math.max(0, Math.cos(Math.PI * localX / b.span)) ** 1.24;
        const ox = (localX + b.shift) * Math.cos(b.angle);
        const oz = -(localX + b.shift) * Math.sin(b.angle);
        const stepBob = Math.abs(Math.sin(elapsed * 3.8 + w.phase)) * 0.00055;
        w.root.position.set(b.center - 0.5 + ox, deckY + stepBob, zBase + oz);
        w.umbrella.rotation.z = Math.sin(elapsed * 1.35 + w.phase) * 0.065 + windLean;
        w.umbrella.rotation.x = 0.055 + Math.cos(elapsed * 1.05 + w.phase) * 0.045;
        w.umbrella.rotation.y = elapsed * 0.14 + w.phase;
      } else if (w.kind === 'bank') {
        w.y = wrap(w.y + dt * w.speed * w.dir, PERIOD);
        const z = scrollZ(w.y, scroll);
        w.root.visible = Math.abs(z) < 1.18;
        if (!w.root.visible) continue;
        const x = this.bankX(w.y, w.side, w.setback) - 0.5;
        const stepBob = Math.abs(Math.sin(elapsed * 3.6 + w.phase)) * 0.0005;
        w.root.position.set(x, BANK_TOP + stepBob, z);
        w.umbrella.rotation.z = Math.sin(elapsed * 1.25 + w.phase) * 0.06 + windLean;
        w.umbrella.rotation.x = -0.045 + Math.cos(elapsed * 1.1 + w.phase) * 0.045;
      } else if (w.kind === 'lane') {
        const lane = this.lanes[w.laneIdx];
        if (!lane) continue;
        const [side, laneY, reach] = lane;
        w.progress += dt * w.speed * w.dir;
        if (w.progress > 0.56) { w.progress = 0.56; w.dir = -1; }
        if (w.progress < 0.06) { w.progress = 0.06; w.dir = 1; }
        const setback = 0.028 + w.progress * (reach - 0.14);
        const yCur = wrap(laneY + (setback - 0.053) * 0.20, PERIOD);
        const z = scrollZ(yCur, scroll);
        w.root.visible = Math.abs(z) < 1.18;
        if (!w.root.visible) continue;
        const x = this.bankX(yCur, side, setback) - 0.5;
        const stepBob = Math.abs(Math.sin(elapsed * 3.5 + w.phase)) * 0.00045;
        w.root.position.set(x, BANK_TOP + stepBob, z);
        w.umbrella.rotation.z = Math.sin(elapsed * 1.2 + w.phase) * 0.055 + windLean * 0.6;
        w.umbrella.rotation.x = Math.cos(elapsed * 0.95 + w.phase) * 0.04;
      }
    }
  }
}
