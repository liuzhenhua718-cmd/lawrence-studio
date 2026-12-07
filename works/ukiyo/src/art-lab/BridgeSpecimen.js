import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, EdgesGeometry,
  Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, PlaneGeometry,
  SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { mulberry32 } from '../utils/random.js';
import { createIllustrationMaterial } from './MachiyaSpecimen.js';
import {
  createCanvas, inkLine, paintAndonPaperCanvas, paintDarkCedarPlankCanvas,
  paintPureSnowBlanketCanvas, paintWashiTooth, toTexture,
} from './painterlyCanvas.js';

/**
 * 1024x512 Hand-Inked Curved Kyoto Stone Arch Masonry Canvas (拱橋石積):
 * Wedge-shaped arch ring voussoirs along the bottom curve + irregular chiseled dark granite
 * spandrel stones in cool Kyoto twilight slate (#26323C -> #465562) with deep sumi crevices
 * and delicate snow ledges!
 */
function paintBridgeStoneArchCanvas(seed = 801) {
  const [canvas, ctx] = createCanvas(1024, 512);
  const rnd = mulberry32(seed);

  ctx.fillStyle = '#0c131a';
  ctx.fillRect(0, 0, 1024, 512);

  // Upper irregular granite spandrel courses (y = 0..380)
  const rows = 5;
  const rh = 385 / rows;
  for (let r = 0; r < rows; r++) {
    let sx = (r % 2) * -38;
    while (sx < 1024) {
      const sw = 62 + Math.floor(rnd() * 68);
      const v = 40 + Math.floor(rnd() * 28);
      const y0 = r * rh;
      ctx.fillStyle = `rgb(${v}, ${v + 10}, ${v + 17})`;
      ctx.beginPath();
      ctx.moveTo(sx + 5, y0 + 5);
      ctx.lineTo(sx + sw - 4, y0 + 4 + (rnd() - 0.5) * 4);
      ctx.lineTo(sx + sw - 3, y0 + rh - 4);
      ctx.lineTo(sx + 4, y0 + rh - 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(218, 228, 232, 0.14)';
      ctx.fillRect(sx + 7, y0 + 6, sw - 14, 5);
      ctx.strokeStyle = '#060c12';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      if (r <= 1 && rnd() > 0.3) {
        ctx.fillStyle = 'rgba(232, 230, 220, 0.45)';
        ctx.beginPath();
        ctx.ellipse(sx + sw * 0.5, y0 + 7, sw * 0.34, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      sx += sw;
    }
  }

  // Prominent curved stone arch voussoir ring band along bottom (y = 385..512)!
  const voussoirs = 22;
  const vw = 1024 / voussoirs;
  for (let i = 0; i < voussoirs; i++) {
    const vx = i * vw;
    const v = 50 + Math.floor(rnd() * 26);
    ctx.fillStyle = `rgb(${v}, ${v + 11}, ${v + 18})`;
    ctx.fillRect(vx + 3, 390, vw - 6, 118);
    // Chiseled arch stone bevel + dark sumi radial joint
    ctx.fillStyle = 'rgba(225, 232, 236, 0.20)';
    ctx.fillRect(vx + 5, 393, vw - 10, 7);
    ctx.strokeStyle = '#060b10';
    ctx.lineWidth = 3.8;
    ctx.strokeRect(vx + 3, 390, vw - 6, 118);
  }
  inkLine(ctx, 0, 388, 1024, 388, rnd, { color: '#05090e', width: 4.5, wobble: 1.4, steps: 16 });
  paintWashiTooth(ctx, 1024, 512, rnd, 0.065);
  return canvas;
}

/**
 * 1024x1024 Canal Water + Snowy Stone Bank Base beneath Bridge Specimen
 */
function paintBridgeBaseCanvas({ seed = 810, lit = true } = {}) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);

  // Left & right snowy riverbanks (x < 260 and x > 764) + deep Prussian-indigo canal center
  const snowL = ctx.createLinearGradient(0, 0, 270, 0);
  snowL.addColorStop(0, '#728c9c');
  snowL.addColorStop(0.55, '#dcd8ca');
  snowL.addColorStop(1, '#ede5d2');
  ctx.fillStyle = snowL;
  ctx.fillRect(0, 0, 270, 1024);

  const snowR = ctx.createLinearGradient(754, 0, 1024, 0);
  snowR.addColorStop(0, '#ede5d2');
  snowR.addColorStop(0.45, '#dcd8ca');
  snowR.addColorStop(1, '#728c9c');
  ctx.fillStyle = snowR;
  ctx.fillRect(754, 0, 270, 1024);

  // Deep Shin-Hanga Prussian-indigo & twilight-teal canal water
  const waterG = ctx.createLinearGradient(260, 0, 764, 0);
  waterG.addColorStop(0.00, '#1f4452');
  waterG.addColorStop(0.25, '#193b4b');
  waterG.addColorStop(0.50, '#122c38');
  waterG.addColorStop(0.75, '#193b4b');
  waterG.addColorStop(1.00, '#1f4452');
  ctx.fillStyle = waterG;
  ctx.fillRect(260, 0, 504, 1024);

  // Fine horizontal painterly water brush ripples (#64898B)
  for (let i = 0; i < 240; i++) {
    const x = 270 + rnd() * 484;
    const y = rnd() * 1024;
    const w = 18 + rnd() * 68;
    ctx.fillStyle = `rgba(100, 137, 139, ${0.10 + rnd() * 0.16})`;
    ctx.fillRect(x - w * 0.5, y, w, 2.0 + rnd() * 2.2);
  }

  // Deep dark arch reflection silhouette directly under bridge center (y = 390..630)
  const archSh = ctx.createLinearGradient(0, 380, 0, 650);
  archSh.addColorStop(0.0, 'rgba(7, 16, 24, 0.0)');
  archSh.addColorStop(0.45, 'rgba(7, 16, 24, 0.72)');
  archSh.addColorStop(1.0, 'rgba(7, 16, 24, 0.0)');
  ctx.fillStyle = archSh;
  ctx.fillRect(260, 380, 504, 270);

  // Warm amber-gold broken brushstroke reflections dropping beneath the 4 bridgehead lanterns!
  if (lit) {
    // Snow glow at bridge approaches
    for (const [lx, ly] of [[242, 430], [242, 594], [782, 430], [782, 594]]) {
      const g = ctx.createRadialGradient(lx, ly, 8, lx, ly, 125);
      g.addColorStop(0.0, 'rgba(255, 194, 82, 0.62)');
      g.addColorStop(0.5, 'rgba(232, 146, 46, 0.25)');
      g.addColorStop(1.0, 'rgba(232, 146, 46, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 125, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fractured warm amber-gold water reflections inside the dark canal
    for (const colX of [325, 695]) {
      for (let r = 0; r < 26; r++) {
        if (rnd() < 0.22) continue;
        const ry = 540 + r * 11 + (rnd() - 0.5) * 4;
        const fade = Math.exp(-r * 0.085);
        const rw = (22 + rnd() * 44) * (0.65 + 0.35 * fade);
        const rx = colX + (rnd() - 0.5) * 26;
        ctx.fillStyle = r < 9
          ? `rgba(244, 178, 72, ${0.72 * fade})`
          : `rgba(212, 124, 38, ${0.65 * fade})`;
        ctx.beginPath();
        ctx.roundRect(rx - rw * 0.5, ry, rw, 3.2 + rnd() * 2.5, 2);
        ctx.fill();
      }
    }
  }

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.06);
  return canvas;
}

function addFineInkEdges(mesh, threshold, opacity = 0.58) {
  const mat = new LineBasicMaterial({ color: 0x0a1118, transparent: true, opacity });
  const edges = new LineSegments(new EdgesGeometry(mesh.geometry, threshold), mat);
  edges.position.copy(mesh.position);
  edges.rotation.copy(mesh.rotation);
  edges.scale.copy(mesh.scale);
  return edges;
}

/**
 * SPECIMEN 03 — Hand-Illustrated Kyoto Arched Stone-and-Timber Bridge (木石拱橋)
 */
export function buildBridgeSpecimen() {
  const root = new Group();
  const textures = [];
  let lightsOn = true;

  const stoneTex = toTexture(paintBridgeStoneArchCanvas(801), { clamp: true });
  const snowTex = toTexture(paintPureSnowBlanketCanvas(802), { clamp: true });
  const cedarTex = toTexture(paintDarkCedarPlankCanvas(803), { repeatX: 2, repeatY: 1 });
  const andonLitTex = toTexture(paintAndonPaperCanvas(true), { clamp: true });
  const andonDimTex = toTexture(paintAndonPaperCanvas(false), { clamp: true });
  const baseLitTex = toTexture(paintBridgeBaseCanvas({ seed: 810, lit: true }), { clamp: true });
  const baseDimTex = toTexture(paintBridgeBaseCanvas({ seed: 810, lit: false }), { clamp: true });
  textures.push(stoneTex, snowTex, cedarTex, andonLitTex, andonDimTex, baseLitTex, baseDimTex);

  const mats = {
    stone: createIllustrationMaterial({ map: stoneTex, shadowTint: 0x5c758a, sunTint: 0xe6edf2, shadeStrength: 0.42, inkRim: 0.24, warmBounce: 0.14 }),
    snow: createIllustrationMaterial({ map: snowTex, shadowTint: 0x7692ac, sunTint: 0xfff8ea, shadeStrength: 0.54, inkRim: 0.14, warmBounce: 0.18 }),
    snowCap: createIllustrationMaterial({ baseHex: 0xefe7d6, shadowTint: 0x7692ac, sunTint: 0xfff9ec, shadeStrength: 0.52, inkRim: 0.14 }),
    timber: createIllustrationMaterial({ map: cedarTex, shadowTint: 0x60788c, sunTint: 0xdce4ea, shadeStrength: 0.40, inkRim: 0.24, warmBounce: 0.24 }),
    darkWood: createIllustrationMaterial({ baseHex: 0x1a222b, shadowTint: 0x0c131b, sunTint: 0x313e4b, shadeStrength: 0.40, inkRim: 0.24, warmBounce: 0.26 }),
    andon: createIllustrationMaterial({ map: andonLitTex, isEmissive: true }),
    base: createIllustrationMaterial({ map: baseLitTex, shadowTint: 0x92a8b8, sunTint: 0xfffaf0, shadeStrength: 0.12, inkRim: 0.0 }),
  };

  // Canal water & snowy riverbanks diorama base
  const ground = new Mesh(new PlaneGeometry(1.18, 1.18), mats.base);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // Stone canal embankment walls along both banks (x = ±0.29)
  for (const sx of [-1, 1]) {
    const bankWall = new Mesh(new BoxGeometry(0.036, 0.064, 1.16), mats.stone);
    bankWall.position.set(sx * 0.305, 0.024, 0);
    const bankSnow = new Mesh(new BoxGeometry(0.058, 0.016, 1.16), mats.snowCap);
    bankSnow.position.set(sx * 0.312, 0.060, 0);
    root.add(bankWall, addFineInkEdges(bankWall, 35, 0.55), bankSnow);
  }

  // === HERO ARCHED STONE & TIMBER BRIDGE ===
  const span = 0.64;
  const width = 0.185;
  const archH = 0.118;
  const segs = 32;

  // Curved stone arch spandrel side walls + vaulted dark stone soffit underneath
  const makeArchStrip = (yTopFn, yBotFn, zPos, flip) => {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = (t - 0.5) * span;
      pos.push(x, yBotFn(t), zPos, x, yTopFn(t), zPos);
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (!flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const deckY = (t) => 0.056 + Math.sin(t * Math.PI) * archH;
  const soffitY = (t) => 0.008 + Math.sin(t * Math.PI) * (archH * 0.88);

  for (const sz of [-1, 1]) {
    const z = sz * width * 0.5;
    root.add(new Mesh(makeArchStrip(deckY, soffitY, z, sz < 0), mats.stone));

    // Curved carved stone arch ring moulding + overhanging dark timber stringer + double cedar handrails!
    const ringPts = [], stringerPts = [], midRailPts = [], topRailPts = [], snowRailPts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = (t - 0.5) * span;
      const dy = deckY(t);
      ringPts.push(new Vector3(x, soffitY(t) + 0.008, z + sz * 0.006));
      stringerPts.push(new Vector3(x, dy + 0.004, z + sz * 0.006));
      midRailPts.push(new Vector3(x, dy + 0.044, z));
      topRailPts.push(new Vector3(x, dy + 0.076, z));
      snowRailPts.push(new Vector3(x, dy + 0.085, z));
    }
    root.add(
      new Mesh(new TubeGeometry(new CatmullRomCurve3(ringPts), 28, 0.0085, 7, false), mats.stone),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(stringerPts), 28, 0.0095, 7, false), mats.darkWood),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(midRailPts), 26, 0.0052, 6, false), mats.darkWood),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(topRailPts), 26, 0.0076, 7, false), mats.darkWood),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(snowRailPts), 26, 0.0068, 7, false), mats.snowCap)
    );

    // Turned cedar balusters + taller square corner newel posts with bronze giboshi finial & snow cap!
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = (t - 0.5) * span * 0.96;
      const dy = deckY(t);
      const isEnd = i === 0 || i === 14 || i === 7;
      const postH = isEnd ? 0.092 : 0.074;
      const pw = isEnd ? 0.014 : 0.008;
      const post = new Mesh(new BoxGeometry(pw, postH, pw), mats.darkWood);
      post.position.set(x, dy + postH * 0.5, z);
      root.add(post, addFineInkEdges(post, 35, 0.58));
      if (isEnd) {
        const finial = new Mesh(new SphereGeometry(0.0095, 8, 6), mats.snowCap);
        finial.scale.set(1.1, 0.72, 1.1);
        finial.position.set(x, dy + postH + 0.006, z);
        root.add(finial);
      }
    }
  }

  // Vaulted underside arch soffit + sculpted snowy walkway deck
  const deckPos = [], deckUv = [], deckIdx = [];
  const snowPos = [], snowUv = [], snowIdx = [];
  const vaultPos = [], vaultUv = [], vaultIdx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = (t - 0.5) * span;
    const dy = deckY(t);
    const sy = soffitY(t);
    for (let s = 0; s < 2; s++) {
      const z = (s === 0 ? -0.5 : 0.5) * width;
      deckPos.push(x, dy + 0.004, z);
      deckUv.push(t * 2, s);
      snowPos.push(x, dy + 0.015, z * 0.90);
      snowUv.push(t, s);
      vaultPos.push(x, sy, z);
      vaultUv.push(t * 2, s);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    deckIdx.push(a, b, c, b, d, c);
    snowIdx.push(a, b, c, b, d, c);
    vaultIdx.push(a, c, b, b, c, d);
  }
  const toMesh = (pos, uv, idx, mat) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new Mesh(g, mat);
  };
  root.add(
    toMesh(deckPos, deckUv, deckIdx, mats.timber),
    toMesh(vaultPos, vaultUv, vaultIdx, mats.darkWood),
    toMesh(snowPos, snowUv, snowIdx, mats.snow)
  );

  // 4 Crafted Bridgehead Wooden Post Lanterns (matching Specimen 01 v3 gold standard!)
  const makeLantern = (x, z) => {
    const g = new Group();
    g.position.set(x, 0.058, z);
    const base = new Mesh(new BoxGeometry(0.036, 0.014, 0.036), mats.darkWood);
    base.position.y = 0.007;
    const post = new Mesh(new BoxGeometry(0.011, 0.088, 0.011), mats.darkWood);
    post.position.y = 0.056;
    const paper = new Mesh(new BoxGeometry(0.030, 0.038, 0.030), mats.andon);
    paper.position.y = 0.118;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const m = new Mesh(new BoxGeometry(0.0038, 0.042, 0.0038), mats.darkWood);
        m.position.set(sx * 0.0155, 0.118, sz * 0.0155);
        g.add(m);
      }
    }
    const roofDark = new Mesh(new CylinderGeometry(0.004, 0.040, 0.018, 4), mats.darkWood);
    roofDark.rotation.y = Math.PI / 4;
    roofDark.position.y = 0.148;
    const roofSnow = new Mesh(new CylinderGeometry(0.003, 0.037, 0.015, 4), mats.snowCap);
    roofSnow.rotation.y = Math.PI / 4;
    roofSnow.position.y = 0.155;
    g.add(base, post, paper, roofDark, roofSnow);
    return g;
  };

  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    root.add(makeLantern(sx * 0.345, sz * 0.125));
  }

  const setLights = (on) => {
    lightsOn = Boolean(on);
    mats.andon.uniforms.uMap.value = lightsOn ? andonLitTex : andonDimTex;
    mats.base.uniforms.uMap.value = lightsOn ? baseLitTex : baseDimTex;
  };

  return {
    group: root,
    toggleLights: () => setLights(!lightsOn),
    setLights,
    dispose: () => { for (const t of textures) t.dispose(); },
  };
}
