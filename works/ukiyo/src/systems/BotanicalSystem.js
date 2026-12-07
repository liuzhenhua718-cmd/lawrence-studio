import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { paintPineBarkCanvas, paintPineBoughCloudCanvas } from '../art-lab/PineSpecimen.js';
import { PALETTE, createWoodblockMaterial } from './WoodblockMaterial.js';
import { mulberry32 } from '../utils/random.js';

export function createKyotoBotanicalMaterials() {
  const mkTex = (seed) => {
    const tex = new CanvasTexture(paintPineBoughCloudCanvas(seed));
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const fanTexA = mkTex(701);
  const fanTexB = mkTex(702);
  const fanTexC = mkTex(703);

  const barkTex = new CanvasTexture(paintPineBarkCanvas(711));
  barkTex.colorSpace = SRGBColorSpace;
  barkTex.wrapS = RepeatWrapping;
  barkTex.wrapT = RepeatWrapping;
  barkTex.repeat.set(1, 3);
  barkTex.needsUpdate = true;

  return {
    textures: [fanTexA, fanTexB, fanTexC, barkTex],
    bark: createWoodblockMaterial(0x3a2f29, {
      inkHex: 0x11151a,
      shadowHex: 0x1a1715,
      highlightHex: 0x625348,
      inkStrength: 0.24,
      paperStrength: 0.035,
      map: barkTex,
      mapWeight: 0.88,
      brushMode: 1,
    }),
    pineFans: [fanTexA, fanTexB, fanTexC].map((tex) => createWoodblockMaterial(0xffffff, {
      inkHex: PALETTE.sumiInk,
      shadowHex: 0x708b9d,
      highlightHex: 0xf4ead4,
      inkStrength: 0.02,
      paperStrength: 0.035,
      map: tex,
      alphaTest: 0.28,
      doubleSide: true,
      brushMode: 3,
      bokashiStrength: 0.07,
    })),
    twigSnow: createWoodblockMaterial(0xede3cf, {
      inkHex: 0x2a4252,
      shadowHex: 0x869fb0,
      highlightHex: 0xf6ecd8,
      inkStrength: 0.10,
      paperStrength: 0.04,
      brushMode: 0,
    }),
  };
}

/**
 * Smooth tapered organic branch/trunk tube along any CatmullRomCurve3!
 * Eliminates uniform thick black pipe trunks and blunt severed branch stubs completely.
 */
export function makeTaperedBranchGeo(curve, rStart, rEnd, tubularSegs = 12, radialSegs = 7) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const pos = [];
  const uvs = [];
  const idx = [];
  const p = new Vector3();
  const n = new Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    // Natural root flare near u=0, gentle organic taper toward tip
    const flare = u < 0.14 ? 1.0 + 0.24 * Math.pow(1.0 - u / 0.14, 2.0) : 1.0;
    const rad = (rStart + (rEnd - rStart) * Math.pow(u, 0.82)) * flare;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const ang = v * Math.PI * 2;
      const sin = Math.sin(ang);
      const cos = -Math.cos(ang);
      n.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();
      pos.push(p.x + rad * n.x, p.y + rad * n.y, p.z + rad * n.z);
      uvs.push(v, u);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function makeArchedFanGeo(w, d, domeMul = 0.27) {
  const geo = new PlaneGeometry(w, d, 8, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w * 0.5);
    const z = pos.getZ(i) / (d * 0.5);
    const r2 = x * x + z * z;
    const dome = Math.max(0, 1 - r2 * 0.68);
    pos.setY(i, Math.pow(dome, 1.12) * Math.min(w, d) * domeMul - r2 * Math.min(w, d) * 0.032);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Museum-Grade Japanese Garden Niwaki Snow Pine (雪吊黒松 — Hero Reference fullness!):
 * - Slender gracefully tapered gnarled trunk & structural boughs with snow frost on upper bark
 * - 8 richly overlapping lush terraced snow-pine bough clouds (ZERO blunt protruding branch stubs, ZERO bare gaps!)
 * - Soft rounded snow mound nestled around the root collar so the tree sits organically in deep winter snow
 */
export function buildSnowPine({ scale = 1.0, seed = 401, materials, leanDirX = 0 }) {
  const rnd = mulberry32(seed);
  const group = new Group();
  const crown = new Group();
  group.add(crown);

  // Subtle snow pillow hugging trunk base so root seats seamlessly into the snow ground
  const rootSnow = new Mesh(new SphereGeometry(0.011, 8, 6), materials.twigSnow);
  rootSnow.scale.set(1.35, 0.34, 1.25);
  rootSnow.position.y = 0.0018;
  group.add(rootSnow);

  // Graceful sinuous slender tapered trunk (0.0046 root -> 0.0018 apex — NEVER a thick black sausage pipe!)
  const leanX = leanDirX !== 0 ? leanDirX * (0.020 + rnd() * 0.008) : (rnd() - 0.5) * 0.020;
  const leanZ = (rnd() - 0.5) * 0.016;
  const trunkH = 0.094 + rnd() * 0.014;
  const trunkCurve = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(leanX * 0.40, trunkH * 0.28, leanZ * 0.30),
    new Vector3(leanX * 1.02, trunkH * 0.64, leanZ * 0.72),
    new Vector3(leanX * 0.80, trunkH, leanZ * 0.84),
  ]);
  crown.add(new Mesh(makeTaperedBranchGeo(trunkCurve, 0.0046, 0.0017, 16, 8), materials.bark));

  // 7 densely overlapping spreading & cascading bough tiers wrapping the trunk into a lush Hero-Ref niwaki canopy!
  const tiers = [
    { t: 0.34, ang: 0.25 + rnd() * 0.35, reach: 0.042, size: 0.096 },
    { t: 0.44, ang: 2.35 + rnd() * 0.35, reach: 0.038, size: 0.092 },
    { t: 0.54, ang: 4.35 + rnd() * 0.35, reach: 0.036, size: 0.088 },
    { t: 0.63, ang: 1.28 + rnd() * 0.35, reach: 0.033, size: 0.084 },
    { t: 0.72, ang: 3.35 + rnd() * 0.35, reach: 0.030, size: 0.080 },
    { t: 0.81, ang: 5.35 + rnd() * 0.35, reach: 0.025, size: 0.074 },
    { t: 0.90, ang: 0.85 + rnd() * 0.45, reach: 0.018, size: 0.070 },
  ];

  const addLayeredBoughCloud = (center, size, yaw, matIdx) => {
    const mainPad = new Mesh(
      makeArchedFanGeo(size, size * 0.82, 0.26),
      materials.pineFans[matIdx % materials.pineFans.length]
    );
    mainPad.position.copy(center);
    mainPad.rotation.set(0.13 + (rnd() - 0.5) * 0.05, yaw, (rnd() - 0.5) * 0.06);
    crown.add(mainPad);

    const subA = new Mesh(
      makeArchedFanGeo(size * 0.72, size * 0.62, 0.30),
      materials.pineFans[(matIdx + 1) % materials.pineFans.length]
    );
    const offAng = yaw + 0.95;
    subA.position.set(
      center.x + Math.cos(offAng) * size * 0.14,
      center.y + 0.0058,
      center.z + Math.sin(offAng) * size * 0.12
    );
    subA.rotation.set(0.10 + (rnd() - 0.5) * 0.05, yaw + 1.25, (rnd() - 0.5) * 0.05);
    crown.add(subA);
  };

  tiers.forEach((tier, i) => {
    const origin = trunkCurve.getPoint(tier.t);
    const padPos = new Vector3(
      origin.x + Math.cos(tier.ang) * tier.reach,
      origin.y + 0.002 + rnd() * 0.003,
      origin.z + Math.sin(tier.ang) * tier.reach
    );
    // Slender tapered bough terminates strictly INSIDE/BENEATH foliage center (0.58 reach -> ZERO protruding stubs!)
    const branchEnd = new Vector3().lerpVectors(origin, padPos, 0.58);
    branchEnd.y = padPos.y - 0.0045;
    const mid = new Vector3().lerpVectors(origin, branchEnd, 0.50);
    mid.y += 0.0022;
    const r0 = 0.0024 * (1.15 - tier.t * 0.42);
    const r1 = r0 * 0.42;
    const bCurve = new CatmullRomCurve3([origin, mid, branchEnd]);
    crown.add(new Mesh(makeTaperedBranchGeo(bCurve, r0, r1, 8, 6), materials.bark));

    // Delicate snow frost ribbon clinging along upper side of visible lower boughs
    if (i < 3) {
      const snowPts = [
        origin.clone().lerp(mid, 0.25).add(new Vector3(0, r0 * 0.80, 0)),
        mid.clone().add(new Vector3(0, r0 * 0.78, 0)),
        mid.clone().lerp(branchEnd, 0.65).add(new Vector3(0, r1 * 0.85, 0)),
      ];
      crown.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(snowPts), 5, r0 * 0.45, 4, false), materials.twigSnow));
    }

    addLayeredBoughCloud(padPos, tier.size, tier.ang * 0.6 + rnd() * 0.5, seed + i);
  });

  // Lush overlapping domed apex crown sealing the top naturally
  const topPt = trunkCurve.getPoint(1.0);
  addLayeredBoughCloud(topPt.clone().add(new Vector3(0.002, 0.002, 0)), 0.086, rnd() * 1.4, seed + 5);
  const crownCap = new Mesh(makeArchedFanGeo(0.064, 0.056, 0.32), materials.pineFans[(seed + 2) % materials.pineFans.length]);
  crownCap.position.copy(topPt).add(new Vector3(-0.003, 0.011, -0.002));
  crownCap.rotation.set(0.13, rnd() * 2.1, -0.02);
  crown.add(crownCap);

  group.scale.setScalar(scale);
  const state = { group, crown, shakeEnergy: 0, worldPos: new Vector3() };
  group.traverse((obj) => { if (obj.isMesh) obj.userData.kyotoTree = state; });
  return state;
}

/**
 * Graceful Calligraphic Bare Winter Plum/Maple Tree (冬枯枝 — Hero Ref lower-left elegance!):
 * - Sinuous S-curved tapered trunk with grounded snow root collar (NEVER a rigid vertical black stick!)
 * - 5-level feathery tapering dark sumi branches & delicate hairline twig tracery
 * - Wispy hugging snow frost resting softly ONLY on upper faces of gently curved boughs
 */
export function buildWinterBareTree({ scale = 1.0, seed = 505, materials }) {
  const rnd = mulberry32(seed);
  const group = new Group();
  const crown = new Group();
  group.add(crown);

  // Soft snow mound anchoring tree root cleanly into winter ground
  const rootSnow = new Mesh(new SphereGeometry(0.0085, 8, 5), materials.twigSnow);
  rootSnow.scale.set(1.3, 0.32, 1.2);
  rootSnow.position.y = 0.0014;
  group.add(rootSnow);

  const growBranch = (start, dir, length, rStart, depth) => {
    const end = start.clone().addScaledVector(dir, length);
    const swayA = (rnd() - 0.5) * length * 0.28;
    const swayB = (rnd() - 0.5) * length * 0.28;
    const p1 = new Vector3().lerpVectors(start, end, 0.36);
    p1.x += swayA;
    p1.z += swayB;
    p1.y += length * 0.06;
    const p2 = new Vector3().lerpVectors(start, end, 0.72);
    p2.x -= swayA * 0.55;
    p2.z -= swayB * 0.55;
    p2.y += length * 0.09;

    const curve = new CatmullRomCurve3([start, p1, p2, end]);
    const rEnd = Math.max(0.00032, rStart * (depth === 0 ? 0.56 : 0.58));
    crown.add(new Mesh(
      makeTaperedBranchGeo(curve, rStart, rEnd, depth === 0 ? 11 : 7, depth <= 1 ? 6 : 4),
      materials.bark
    ));

    // Delicate clinging snow frost along upper surface of gently angled primary/secondary boughs
    const horizSlope = Math.hypot(dir.x, dir.z);
    if (depth >= 1 && depth <= 3 && horizSlope > 0.34 && rnd() > 0.20) {
      const lift0 = rStart * 0.68;
      const lift1 = rEnd * 0.75;
      const snowPts = [
        curve.getPoint(0.12).add(new Vector3(0, lift0, 0)),
        curve.getPoint(0.50).add(new Vector3(0, (lift0 + lift1) * 0.52, 0)),
        curve.getPoint(0.84).add(new Vector3(0, lift1, 0)),
      ];
      crown.add(new Mesh(
        new TubeGeometry(new CatmullRomCurve3(snowPts), 5, Math.max(0.00036, (rStart + rEnd) * 0.28), 4, false),
        materials.twigSnow
      ));
    }

    if (depth >= 4) return;
    const forks = depth === 0 ? 3 : depth === 1 ? 3 : depth === 2 ? 2 : 2;
    for (let i = 0; i < forks; i++) {
      const az = (i / forks) * Math.PI * 2 + rnd() * 0.72 + depth * 0.75;
      const spread = (depth === 0 ? 0.62 : 0.54) + rnd() * 0.22;
      const childDir = new Vector3(
        dir.x * 0.44 + Math.cos(az) * spread,
        Math.max(0.12, dir.y * 0.56 + (rnd() - 0.30) * 0.16),
        dir.z * 0.44 + Math.sin(az) * spread
      ).normalize();
      const originPt = (depth <= 1 && i === 0) ? curve.getPoint(0.62) : end;
      growBranch(
        originPt,
        childDir,
        length * (0.62 + rnd() * 0.14),
        Math.max(0.00038, rEnd * (depth <= 1 && i === 0 ? 0.92 : 0.96)),
        depth + 1
      );
    }
  };

  // Graceful leaning trunk (never a rigid vertical post!)
  growBranch(
    new Vector3(0, 0, 0),
    new Vector3(0.36, 0.86, -0.22).normalize(),
    0.052,
    0.0038,
    0
  );

  group.scale.setScalar(scale);
  const state = { group, crown, shakeEnergy: 0, worldPos: new Vector3() };
  group.traverse((obj) => { if (obj.isMesh) obj.userData.kyotoTree = state; });
  return state;
}
