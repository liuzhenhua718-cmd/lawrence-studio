import {
  CatmullRomCurve3, Group, Mesh, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { mulberry32 } from '../utils/random.js';
import { createIllustrationMaterial } from './MachiyaSpecimen.js';
import { createCanvas, inkLine, paintWashiTooth, toTexture } from './painterlyCanvas.js';

/**
 * 512x512 Hand-Inked Japanese Black Pine (黒松) Scaly Bark Canvas
 */
export function paintPineBarkCanvas(seed = 711) {
  const [canvas, ctx] = createCanvas(512, 512);
  const rnd = mulberry32(seed);

  ctx.fillStyle = '#2d241f';
  ctx.fillRect(0, 0, 512, 512);

  // Overlapping vertical scaly kuromatsu bark plates (weathered warm dark cedar-brown, never flat black)
  for (let i = 0; i < 180; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const w = 12 + rnd() * 22;
    const h = 34 + rnd() * 64;
    const v = 46 + Math.floor(rnd() * 30);
    ctx.fillStyle = `rgb(${v + 12}, ${v + 4}, ${v - 2})`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 14, 12, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  paintWashiTooth(ctx, 512, 512, rnd, 0.06);
  return canvas;
}

/**
 * 1024x1024 Hand-Painted Shin-Hanga Snow-Pine Bough Cloud (松枝雪冠):
 * - Traditional woodblock Japanese pine-needle rosette clusters (松葉 — hand-painted radial fan tufts
 *   in deep ink-pine #0C2122 -> #183A35 -> #285146, NEVER flat pancakes or caterpillar hair!)
 * - ONE unified, thick, billowy scalloped creamy-ivory snow cushion resting over the crown with
 *   cool twilight blue-slate shadow folds and soft snow flecks dusting lower pine fronds!
 */
export function paintPineBoughCloudCanvas(seed = 701) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);
  ctx.clearRect(0, 0, 1024, 1024);

  // Fine ukiyo-e radiating pine-needle rosette (松葉扇) — crisp slender needles, NEVER blocky chunks!
  const drawNeedleFan = (cx, cy, radius, baseAngle, spread, tone, weightMul = 1.0) => {
    const needles = 13 + Math.floor(rnd() * 7);
    ctx.strokeStyle = tone;
    ctx.lineCap = 'round';
    for (let i = 0; i < needles; i++) {
      const f = i / Math.max(needles - 1, 1) - 0.5;
      const a = baseAngle + f * spread + (rnd() - 0.5) * 0.05;
      const len = radius * (0.76 + rnd() * 0.34);
      ctx.lineWidth = (1.45 + rnd() * 1.15) * weightMul;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }
  };

  const drawCloudContour = (cx, cy, rx, ry, lobes, amp, phase) => {
    ctx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const w = 1.0
        + amp * Math.sin(a * lobes + phase)
        + amp * 0.42 * Math.cos(a * (lobes * 2 - 1) - phase * 1.3)
        + amp * 0.18 * Math.sin(a * 3.0 + phase * 0.7);
      const x = cx + Math.cos(a) * rx * w;
      const y = cy + Math.sin(a) * ry * w;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Lush multi-tuft Japanese black pine cluster layout (rich niwaki cloud breadth, zero scrawny gaps!)
  const clusters = [
    { x: 512, y: 562, rx: 242, ry: 138, l: 7, sRx: 194, sRy: 102, syOff: -34 },
    { x: 256, y: 594, rx: 184, ry: 112, l: 6, sRx: 142, sRy: 78,  syOff: -28 },
    { x: 768, y: 588, rx: 186, ry: 110, l: 6, sRx: 144, sRy: 78,  syOff: -28 },
    { x: 368, y: 454, rx: 192, ry: 114, l: 6, sRx: 154, sRy: 84,  syOff: -30 },
    { x: 656, y: 460, rx: 190, ry: 112, l: 6, sRx: 152, sRy: 82,  syOff: -30 },
    { x: 514, y: 402, rx: 174, ry: 104, l: 6, sRx: 140, sRy: 76,  syOff: -28 },
    { x: 512, y: 642, rx: 180, ry: 98,  l: 6, sRx: 134, sRy: 68,  syOff: -24 },
  ];

  // Pass 1: Deep layered indigo-pine shadow & midtone foliage sub-beds
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    drawCloudContour(c.x, c.y + 18, c.rx * 1.03, c.ry * 1.03, c.l, 0.11, seed + i * 1.7);
    ctx.fillStyle = '#08181c';
    ctx.fill();
    drawCloudContour(c.x, c.y + 4, c.rx * 0.95, c.ry * 0.93, c.l + 1, 0.09, seed + i * 2.4);
    ctx.fillStyle = i % 2 === 0 ? '#112c2c' : '#183d38';
    ctx.fill();
  }

  // Pass 2: Dense outer & underside feathery pine-needle fan rosettes (松葉) for delicate woodblock silhouette
  const deepTones = ['#0b1d20', '#133031', '#1c423c', '#29584d', '#3b6d5d'];
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    const rimCount = 38;
    for (let j = 0; j < rimCount; j++) {
      const a = (j / rimCount) * Math.PI * 2 + (rnd() - 0.5) * 0.16;
      const rr = 0.72 + rnd() * 0.34;
      const fx = c.x + Math.cos(a) * c.rx * rr;
      const fy = c.y + Math.sin(a) * c.ry * rr;
      const tone = deepTones[Math.floor(rnd() * deepTones.length)];
      drawNeedleFan(fx, fy, 28 + rnd() * 24, a + (rnd() - 0.5) * 0.42, 1.05 + rnd() * 0.55, tone, 1.0);
    }
  }
  // Extra rich dark interior needle texture peeking beneath snow gaps
  for (let i = 0; i < 115; i++) {
    const a = rnd() * Math.PI * 2;
    const fx = 512 + Math.cos(a) * (50 + rnd() * 340);
    const fy = 530 + Math.sin(a) * (35 + rnd() * 185);
    drawNeedleFan(fx, fy, 20 + rnd() * 22, a + (rnd() - 0.5) * 0.85, 1.15, deepTones[Math.floor(rnd() * 4)], 0.92);
  }

  // Pass 3: Soft sculpted Shin-Hanga snow pillows (NO hard cartoon outline stroke — feathered underside shadow only!)
  const drawSnowCushion = (cx, cy, rx, ry, lobes, phase) => {
    // Soft grounding cast shadow directly under this snow pillow onto pine needles
    drawCloudContour(cx, cy + 16, rx * 1.02, ry * 0.99, lobes, 0.10, phase);
    ctx.fillStyle = 'rgba(6, 17, 23, 0.46)';
    ctx.fill();

    ctx.save();
    drawCloudContour(cx, cy, rx, ry, lobes, 0.10, phase);
    ctx.clip();

    const sg = ctx.createLinearGradient(cx, cy - ry * 1.1, cx, cy + ry * 1.15);
    sg.addColorStop(0.00, '#f8f2e2');
    sg.addColorStop(0.46, '#ede4d0');
    sg.addColorStop(0.80, '#c2d3de');
    sg.addColorStop(1.00, '#8ba4b6');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);

    // Soft sunlit cream crest on upper crown + subtle painterly baren grain
    const hi = ctx.createRadialGradient(cx - rx * 0.12, cy - ry * 0.34, 4, cx, cy - ry * 0.22, rx * 0.88);
    hi.addColorStop(0, 'rgba(255, 252, 242, 0.62)');
    hi.addColorStop(1, 'rgba(255, 252, 242, 0.0)');
    ctx.fillStyle = hi;
    ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);

    for (let s = 0; s < 14; s++) {
      const sy = cy - ry * 0.7 + rnd() * ry * 1.4;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255, 251, 240, 0.16)' : 'rgba(122, 152, 172, 0.13)';
      ctx.lineWidth = 2.0 + rnd() * 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.8, sy);
      ctx.quadraticCurveTo(cx, sy - 5 + rnd() * 10, cx + rx * 0.8, sy + (rnd() - 0.5) * 7);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Paint back/side cushions first, center/top cushions last, interleaving crisp dark pine-needle tufts between!
  const order = [6, 1, 2, 3, 4, 0, 5];
  for (let k = 0; k < order.length; k++) {
    const idx = order[k];
    const c = clusters[idx];
    drawSnowCushion(c.x, c.y + c.syOff, c.sRx, c.sRy, c.l, seed + idx * 1.9 + 0.5);
    if (k < 5) {
      for (let n = 0; n < 8; n++) {
        const a = Math.PI * (0.10 + rnd() * 0.80);
        const fx = c.x + Math.cos(a) * c.sRx * (0.64 + rnd() * 0.34);
        const fy = c.y + c.syOff + c.sRy * (0.62 + rnd() * 0.34);
        drawNeedleFan(fx, fy, 18 + rnd() * 16, a, 1.0, deepTones[1 + Math.floor(rnd() * 4)], 0.88);
      }
    }
  }

  // Pass 4: Delicate powdered snow flecks dusted along outer protruding needle fans
  for (let k = 0; k < 56; k++) {
    const c = clusters[k % clusters.length];
    const a = rnd() * Math.PI * 2;
    const sx = c.x + Math.cos(a) * (c.sRx * 0.90 + rnd() * 40);
    const sy = c.y + c.syOff * 0.4 + Math.sin(a) * (c.sRy * 0.88 + rnd() * 28);
    ctx.fillStyle = `rgba(246, 240, 226, ${0.55 + rnd() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3.2 + rnd() * 6.0, 1.8 + rnd() * 3.4, (rnd() - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function paintPineGroundCanvas(seed = 720) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);
  const bg = ctx.createRadialGradient(512, 512, 90, 512, 512, 530);
  bg.addColorStop(0.00, '#ece4d2');
  bg.addColorStop(0.56, '#d9d6ca');
  bg.addColorStop(0.84, '#8ea6b4');
  bg.addColorStop(1.00, '#223a48');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Soft cool-indigo cast shadow beneath sweeping pine crown
  const sh = ctx.createRadialGradient(545, 515, 50, 545, 515, 290);
  sh.addColorStop(0.0, 'rgba(18, 36, 50, 0.58)');
  sh.addColorStop(0.65, 'rgba(34, 58, 76, 0.28)');
  sh.addColorStop(1.0, 'rgba(34, 58, 76, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(545, 515, 295, 225, -0.2, 0, Math.PI * 2);
  ctx.fill();

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.065);
  return canvas;
}

function makeDomedBoughGeo(w, d) {
  const geo = new PlaneGeometry(w, d, 8, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w * 0.5);
    const z = pos.getZ(i) / (d * 0.5);
    const dome = Math.max(0, 1 - (x * x + z * z) * 0.62);
    pos.setY(i, dome * Math.min(w, d) * 0.22);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * SPECIMEN 02 — Hand-Painted Japanese Snow Pine (雪松 / 黒松)
 */
export function buildPineSpecimen() {
  const root = new Group();
  const textures = [];

  const barkTex = toTexture(paintPineBarkCanvas(711), { repeatX: 2, repeatY: 6 });
  const boughTexA = toTexture(paintPineBoughCloudCanvas(701), { clamp: true });
  const boughTexB = toTexture(paintPineBoughCloudCanvas(702), { clamp: true });
  const boughTexC = toTexture(paintPineBoughCloudCanvas(703), { clamp: true });
  const groundTex = toTexture(paintPineGroundCanvas(720), { clamp: true });
  textures.push(barkTex, boughTexA, boughTexB, boughTexC, groundTex);

  const barkMat = createIllustrationMaterial({ map: barkTex, shadowTint: 0x526474, sunTint: 0xd8d2c6, shadeStrength: 0.42, inkRim: 0.28 });
  const snowMat = createIllustrationMaterial({ baseHex: 0xefe7d6, shadowTint: 0x7692ac, sunTint: 0xfff9ec, shadeStrength: 0.52, inkRim: 0.14 });
  const rockMat = createIllustrationMaterial({ baseHex: 0x32404b, shadowTint: 0x16222c, sunTint: 0x5d7280, shadeStrength: 0.48, inkRim: 0.30 });
  const groundMat = createIllustrationMaterial({ map: groundTex, shadowTint: 0x92a8b8, sunTint: 0xfffaf0, shadeStrength: 0.14, inkRim: 0.0 });
  const boughMats = [boughTexA, boughTexB, boughTexC].map((tex) => createIllustrationMaterial({
    map: tex,
    shadowTint: 0x7a96ac,
    sunTint: 0xfff9ee,
    shadeStrength: 0.34,
    inkRim: 0.04,
    doubleSide: true,
    transparent: true,
  }));

  const ground = new Mesh(new PlaneGeometry(1.18, 1.18), groundMat);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // Smooth organic Kyoto garden granite boulder + sculpted rounded snow pillow cap (ZERO faceted pancake!)
  const rockGeo = new SphereGeometry(0.064, 18, 14);
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i), y = rPos.getY(i), z = rPos.getZ(i);
    const n = 1.0 + 0.14 * Math.sin(x * 38.0 + z * 24.0) + 0.08 * Math.cos(y * 42.0 - x * 19.0);
    rPos.setXYZ(i, x * 1.32 * n, y * 0.68 * n, z * 1.04 * n);
  }
  rockGeo.computeVertexNormals();
  const rock = new Mesh(rockGeo, rockMat);
  rock.position.set(-0.085, 0.024, 0.065);

  const rockSnowGeo = new SphereGeometry(0.056, 18, 12);
  const rsPos = rockSnowGeo.attributes.position;
  for (let i = 0; i < rsPos.count; i++) {
    const x = rsPos.getX(i), y = rsPos.getY(i), z = rsPos.getZ(i);
    const n = 1.0 + 0.10 * Math.sin(x * 40.0 + z * 30.0);
    rsPos.setXYZ(i, x * 1.24 * n, (y > 0 ? y * 0.44 : y * 0.18) * n, z * 0.96 * n);
  }
  rockSnowGeo.computeVertexNormals();
  const rockSnow = new Mesh(rockSnowGeo, snowMat);
  rockSnow.position.set(-0.085, 0.056, 0.065);
  root.add(rock, rockSnow);

  // Sculptural leaning gnarled kuromatsu trunk with sweeping S-curve
  const trunkPts = [
    new Vector3(-0.04, 0.00,  0.02),
    new Vector3(-0.01, 0.10,  0.03),
    new Vector3( 0.07, 0.21,  0.01),
    new Vector3( 0.04, 0.33, -0.02),
    new Vector3( 0.01, 0.42, -0.01),
  ];
  const trunkCurve = new CatmullRomCurve3(trunkPts);
  root.add(new Mesh(new TubeGeometry(trunkCurve, 24, 0.025, 9, false), barkMat));

  // Exposed surface roots gripping the snowy ground
  for (let r = 0; r < 4; r++) {
    const ang = r * 1.55 + 0.4;
    const rc = new CatmullRomCurve3([
      new Vector3(-0.04, 0.03, 0.02),
      new Vector3(-0.04 + Math.cos(ang) * 0.055, 0.015, 0.02 + Math.sin(ang) * 0.055),
      new Vector3(-0.04 + Math.cos(ang) * 0.095, -0.005, 0.02 + Math.sin(ang) * 0.095),
    ]);
    root.add(new Mesh(new TubeGeometry(rc, 8, 0.011, 6, false), barkMat));
  }

  // 10 lush, overlapping, varied sculptural bonsai cloud tiers (~1.35x fuller canopy,
  // with branches terminating cleanly BENEATH/INSIDE every foliage pad — ZERO poking blunt stubs!)
  const tiers = [
    { t: 0.34, padPos: new Vector3( 0.21, 0.17,  0.09), w: 0.36, d: 0.29, yaw:  0.22, mat: 0 },
    { t: 0.42, padPos: new Vector3( 0.11, 0.19,  0.14), w: 0.30, d: 0.24, yaw:  0.85, mat: 2 },
    { t: 0.48, padPos: new Vector3(-0.15, 0.22,  0.11), w: 0.34, d: 0.27, yaw: -0.35, mat: 1 },
    { t: 0.56, padPos: new Vector3(-0.04, 0.25,  0.15), w: 0.29, d: 0.24, yaw:  0.40, mat: 0 },
    { t: 0.62, padPos: new Vector3( 0.18, 0.28, -0.10), w: 0.34, d: 0.27, yaw:  0.65, mat: 2 },
    { t: 0.70, padPos: new Vector3( 0.07, 0.31, -0.13), w: 0.28, d: 0.23, yaw: -0.18, mat: 1 },
    { t: 0.76, padPos: new Vector3(-0.13, 0.34, -0.07), w: 0.31, d: 0.25, yaw: -0.42, mat: 0 },
    { t: 0.84, padPos: new Vector3( 0.10, 0.38,  0.06), w: 0.30, d: 0.24, yaw:  0.18, mat: 1 },
    { t: 0.92, padPos: new Vector3(-0.06, 0.40,  0.04), w: 0.28, d: 0.22, yaw: -0.25, mat: 2 },
  ];

  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const origin = trunkCurve.getPoint(tier.t);
    // Terminate branch cleanly UNDERNEATH the inner 76% of the foliage cloud so zero blunt tips protrude!
    const branchEnd = new Vector3().lerpVectors(origin, tier.padPos, 0.78);
    branchEnd.y = tier.padPos.y - 0.012;
    const mid = new Vector3().lerpVectors(origin, branchEnd, 0.52);
    mid.y += 0.016;
    const branchCurve = new CatmullRomCurve3([origin, mid, branchEnd]);
    root.add(new Mesh(new TubeGeometry(branchCurve, 12, 0.0105 * (1.2 - tier.t * 0.42), 7, false), barkMat));

    // Delicate snow frost ribbon resting along the exposed middle span of the curving limb
    if (i % 2 === 0) {
      const snowEnd = new Vector3().lerpVectors(origin, branchEnd, 0.74);
      const snowPts = [
        origin.clone().add(new Vector3(0, 0.009, 0)),
        mid.clone().add(new Vector3(0, 0.010, 0)),
        snowEnd.clone().add(new Vector3(0, 0.008, 0)),
      ];
      root.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(snowPts), 8, 0.0055, 6, false), snowMat));
    }

    // Domed hand-painted pine needle + sculpted snow cloud canopy
    const pad = new Mesh(makeDomedBoughGeo(tier.w, tier.d), boughMats[tier.mat]);
    pad.position.copy(tier.padPos);
    pad.rotation.set(0.14, tier.yaw, (tier.padPos.x > 0 ? -0.05 : 0.05));
    root.add(pad);
  }

  // Sweeping crown apex twin overlapping canopies
  const apexPos = trunkCurve.getPoint(1.0);
  const apexA = new Mesh(makeDomedBoughGeo(0.34, 0.27), boughMats[2]);
  apexA.position.copy(apexPos).add(new Vector3(0.02, 0.010, 0.0));
  apexA.rotation.set(0.15, 0.14, -0.03);
  const apexB = new Mesh(makeDomedBoughGeo(0.26, 0.21), boughMats[0]);
  apexB.position.copy(apexPos).add(new Vector3(-0.02, 0.032, -0.01));
  apexB.rotation.set(0.14, -0.65, 0.03);
  root.add(apexA, apexB);

  return {
    group: root,
    toggleLights: () => {},
    setLights: () => {},
    dispose: () => { for (const t of textures) t.dispose(); },
  };
}
