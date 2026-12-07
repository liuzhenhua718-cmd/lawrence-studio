import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3,
  CylinderGeometry, DoubleSide, EdgesGeometry, Float32BufferAttribute, Group,
  LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
  SphereGeometry, Sprite, SpriteMaterial, TubeGeometry, Vector3,
} from 'three';
import {
  createCanvas,
  paintAndonPaperCanvas,
  paintDarkCedarPlankCanvas,
  paintGableTriangleCanvas,
  paintKawaraTileCanvas,
  paintPureSnowBlanketCanvas,
  toTexture,
} from '../art-lab/painterlyCanvas.js';
import {
  PALETTE,
  createKoshiWindowMaterial,
  createMachiyaWallTexture,
  createStoneMasonryTexture,
  createSumiLineMaterial,
  createWoodblockMaterial,
} from './WoodblockMaterial.js';

export function createKyotoArchAssets() {
  const wallMap = createMachiyaWallTexture(1920);
  const stoneMap = createStoneMasonryTexture(1921);
  // Port Locked-Gold Art Lab Specimen 01 & 03 1024px hand-illustrated atlases!
  const kawaraMap = toTexture(paintKawaraTileCanvas(305), { clamp: true });
  const snowBlanketMap = toTexture(paintPureSnowBlanketCanvas(309), { clamp: true });
  const cedarPlankMap = toTexture(paintDarkCedarPlankCanvas(505), { repeatX: 1, repeatY: 1 });
  const gableMap = toTexture(paintGableTriangleCanvas(202), { clamp: true });
  const andonMap = toTexture(paintAndonPaperCanvas(true), { clamp: true });

  // Soft procedural warm amber-vermilion radial halo for Japanese red chōchin lanterns
  const [haloCanvas, haloCtx] = createCanvas(128, 128);
  const hg = haloCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hg.addColorStop(0.00, 'rgba(255, 224, 146, 0.56)');
  hg.addColorStop(0.32, 'rgba(244, 134, 58, 0.28)');
  hg.addColorStop(0.68, 'rgba(206, 74, 34, 0.09)');
  hg.addColorStop(1.00, 'rgba(180, 52, 22, 0.0)');
  haloCtx.fillStyle = hg;
  haloCtx.fillRect(0, 0, 128, 128);
  const lanternHaloTex = new CanvasTexture(haloCanvas);
  lanternHaloTex.colorSpace = SRGBColorSpace;

  // 256x256 Hand-Painted Japanese Aka-Chōchin (赤提灯) Ribbed Vermilion Paper Lantern Atlas
  const [chCanvas, chCtx] = createCanvas(256, 256);
  const cg = chCtx.createLinearGradient(0, 0, 0, 256);
  cg.addColorStop(0.00, '#8e1c14');
  cg.addColorStop(0.16, '#c43220');
  cg.addColorStop(0.38, '#eb6632');
  cg.addColorStop(0.52, '#ffce70');
  cg.addColorStop(0.68, '#ea6230');
  cg.addColorStop(0.86, '#bc2c1c');
  cg.addColorStop(1.00, '#7c1610');
  chCtx.fillStyle = cg;
  chCtx.fillRect(0, 0, 256, 256);
  // Glowing radial candlelight core right in the belly of the red chōchin
  const coreG = chCtx.createRadialGradient(128, 130, 8, 128, 130, 118);
  coreG.addColorStop(0.00, 'rgba(255, 246, 198, 0.82)');
  coreG.addColorStop(0.42, 'rgba(255, 178, 76, 0.42)');
  coreG.addColorStop(1.00, 'rgba(196, 46, 28, 0.0)');
  chCtx.fillStyle = coreG;
  chCtx.fillRect(0, 0, 256, 256);
  // Crisp horizontal bamboo rib hoops (竹ひご) defining classic Japanese chōchin silhouette
  for (let i = 1; i <= 7; i++) {
    const ry = Math.round((i / 8) * 256);
    chCtx.strokeStyle = 'rgba(42, 10, 8, 0.56)';
    chCtx.lineWidth = 3.0;
    chCtx.beginPath();
    chCtx.moveTo(0, ry);
    chCtx.lineTo(256, ry);
    chCtx.stroke();
    chCtx.strokeStyle = 'rgba(255, 218, 148, 0.22)';
    chCtx.lineWidth = 1.4;
    chCtx.beginPath();
    chCtx.moveTo(0, ry + 2.2);
    chCtx.lineTo(256, ry + 2.2);
    chCtx.stroke();
  }
  const redChochinMap = toTexture(chCanvas, { clamp: true });
  lanternHaloTex.needsUpdate = true;

  // Soft procedural rectangular ambient-occlusion contact shadow skirt beneath machiya plinths
  const [aoCanvas, aoCtx] = createCanvas(128, 128);
  const aog = aoCtx.createRadialGradient(64, 64, 18, 64, 64, 62);
  aog.addColorStop(0.00, 'rgba(12, 24, 34, 0.56)');
  aog.addColorStop(0.62, 'rgba(16, 30, 42, 0.30)');
  aog.addColorStop(1.00, 'rgba(16, 30, 42, 0.0)');
  aoCtx.fillStyle = aog;
  aoCtx.fillRect(0, 0, 128, 128);
  const groundAoTex = new CanvasTexture(aoCanvas);
  groundAoTex.colorSpace = SRGBColorSpace;
  groundAoTex.needsUpdate = true;

  const textures = [
    wallMap, stoneMap, kawaraMap, snowBlanketMap, cedarPlankMap, gableMap, andonMap, redChochinMap, lanternHaloTex, groundAoTex,
  ];

  const materials = {
    // Warm weathered Kyoto dark cedar (Hero Ref warmth without drifting cinnamon!)
    wall: createWoodblockMaterial(0x2c2e33, {
      inkHex: PALETTE.sumiInk,
      shadowHex: 0x131920,
      highlightHex: 0x4b5158,
      inkStrength: 0.24,
      paperStrength: 0.04,
      map: wallMap,
      mapWeight: 0.84,
      brushMode: 1,
      bokashiStrength: 0.14,
    }),
    cedarPlank: createWoodblockMaterial(0x292b30, {
      inkHex: 0x0b1218,
      shadowHex: 0x11171e,
      highlightHex: 0x464d54,
      inkStrength: 0.24,
      paperStrength: 0.04,
      map: cedarPlankMap,
      mapWeight: 0.90,
      brushMode: 1,
    }),
    timber: createWoodblockMaterial(0x212428, {
      inkHex: 0x0a1117,
      shadowHex: 0x0f151b,
      highlightHex: 0x3c434a,
      inkStrength: 0.25,
      paperStrength: 0.03,
      brushMode: 1,
      bokashiStrength: 0.12,
    }),
    plaster: createWoodblockMaterial(0x7c8a92, {
      inkHex: PALETTE.sumiInk,
      shadowHex: 0x425664,
      highlightHex: 0xb6c0c2,
      inkStrength: 0.22,
      paperStrength: 0.05,
      map: gableMap,
      mapWeight: 0.88,
      brushMode: 0,
    }),
    // Straight dark blue-slate ibushi-kawara ceramic tiles
    kawaraTiles: createWoodblockMaterial(0x2d3a46, {
      inkHex: 0x0b131a,
      shadowHex: 0x15202a,
      highlightHex: 0x566978,
      inkStrength: 0.22,
      paperStrength: 0.04,
      map: kawaraMap,
      mapWeight: 0.94,
      brushMode: 2,
      bokashiStrength: 0.10,
    }),
    // Warm vintage parchment-cream sculpted snow blanket (cool slate shadows, NEVER clipped flat white!)
    snowRoof: createWoodblockMaterial(0xe7dbc3, {
      inkHex: 0x223846,
      shadowHex: PALETTE.snowShadow,
      highlightHex: PALETTE.warmSnow,
      inkStrength: 0.18,
      paperStrength: 0.05,
      map: snowBlanketMap,
      mapWeight: 0.94,
      brushMode: 0,
      bokashiStrength: 0.11,
    }),
    snowCap: createWoodblockMaterial(0xe6dac2, {
      inkHex: 0x243b49,
      shadowHex: 0x7e96a8,
      highlightHex: 0xefe3cb,
      inkStrength: 0.17,
      paperStrength: 0.048,
      brushMode: 0,
      bokashiStrength: 0.10,
    }),
    stone: createWoodblockMaterial(0x3a4954, {
      inkHex: 0x0c151d,
      shadowHex: 0x182530,
      highlightHex: 0x677a86,
      inkStrength: 0.24,
      paperStrength: 0.04,
      map: stoneMap,
      mapWeight: 0.90,
      brushMode: 2,
    }),
    stoneLantern: createWoodblockMaterial(0x4c5c66, {
      inkHex: 0x101c24,
      shadowHex: 0x243540,
      highlightHex: 0x7c8e96,
      inkStrength: 0.26,
      paperStrength: 0.045,
      brushMode: 2,
    }),
    // Locked-Gold backlit candle-core painted shoji lantern paper with dark corner stiles!
    lanternGlow: createWoodblockMaterial(0xffffff, {
      inkHex: 0x482208,
      shadowHex: 0xd48b28,
      highlightHex: 0xfff4c2,
      inkStrength: 0.16,
      paperStrength: 0.02,
      map: andonMap,
      mapWeight: 0.98,
      emissiveHex: 0xfac85c,
      emissiveIntensity: 0.42,
    }),
    // Traditional Kyoto glowing ribbed vermilion-red Aka-Chōchin (赤提灯) paper lantern!
    redChochinGlow: createWoodblockMaterial(0xffffff, {
      inkHex: 0x3b0b08,
      shadowHex: 0xa42418,
      highlightHex: 0xffdf9c,
      inkStrength: 0.18,
      paperStrength: 0.02,
      map: redChochinMap,
      mapWeight: 0.98,
      emissiveHex: 0xf47a38,
      emissiveIntensity: 0.50,
    }),
    goldAccent: createWoodblockMaterial(0xc49c48, {
      inkHex: 0x241a08,
      shadowHex: 0x62481a,
      highlightHex: 0xf8df92,
      inkStrength: 0.30,
    }),
    torii: createWoodblockMaterial(PALETTE.vermilion, {
      inkHex: 0x260d0a,
      shadowHex: 0x621e17,
      highlightHex: 0xde604a,
      inkStrength: 0.30,
      paperStrength: 0.04,
      brushMode: 1,
    }),
    wire: createWoodblockMaterial(0x16222a, {
      inkHex: 0x0a1218,
      inkStrength: 0.14,
      paperStrength: 0.0,
    }),
    roofUnderside: createWoodblockMaterial(0x151e26, {
      inkHex: 0x091016,
      shadowHex: 0x0c131a,
      highlightHex: 0x2b3944,
      inkStrength: 0.20,
      paperStrength: 0.02,
      doubleSide: true,
      brushMode: 1,
    }),
    sumiLine: createSumiLineMaterial(0.46, 0x0e1820),
    sumiLineSoft: createSumiLineMaterial(0.30, 0x1a2a36),
    lanternHaloMat: new SpriteMaterial({
      map: lanternHaloTex,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      opacity: 0.72,
    }),
    groundAoMat: new MeshBasicMaterial({
      map: groundAoTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
    norenIndigo: createWoodblockMaterial(0x1f3648, {
      inkHex: 0x0b151d,
      shadowHex: 0x101e2b,
      highlightHex: 0x3b5c72,
      inkStrength: 0.24,
      paperStrength: 0.04,
      doubleSide: true,
    }),
    norenRust: createWoodblockMaterial(0x7c3426, {
      inkHex: 0x26100c,
      shadowHex: 0x451a12,
      highlightHex: 0xa84e38,
      inkStrength: 0.24,
      paperStrength: 0.04,
      doubleSide: true,
    }),
  };

  return { materials, textures };
}

function addInkEdges(mesh, thresholdAngle, lineMat) {
  const edges = new EdgesGeometry(mesh.geometry, thresholdAngle);
  const lines = new LineSegments(edges, lineMat);
  lines.position.copy(mesh.position);
  lines.rotation.copy(mesh.rotation);
  lines.scale.copy(mesh.scale);
  return lines;
}

/**
 * Gold-Standard Architectural Snow-Covered Roof (ported from Locked-Gold Art Lab Specimen 01 v3!):
 * - Layer A: 100% STRAIGHT concave terimukuri roof deck with dark blue-slate ibushi-kawara ceramic tiles
 *   and visible dark timber rafter tails (ZERO wavy bent tiles!)
 * - Layer B: ONE continuous, sealed thick sculpted snow blanket wrapping cleanly OVER the top ridge
 *   (ZERO ridge gaps!) whose overhanging edge ONLY scallops gently over the upper 78% of straight tiles!
 */
function buildSculptedSnowRoof(width, length, rise, {
  overhang = 0.013,
  snowThick = 0.0085,
  style = 'kirizuma',
  seed = 1,
  season = 'winter',
  materials,
  timberMat = materials.timber,
  roofUnderMat = materials.roofUnderside,
}) {
  const isSpring = season === 'spring';
  const effectiveSnow = isSpring ? 0 : snowThick;
  const group = new Group();
  const hw = width * 0.5 + overhang;
  const hl = length * 0.5 + overhang * 0.92;
  const ridgeHalfL = style === 'irimoya' ? hl * 0.60 : hl;

  // Layer A: Straight architectural kawara roof deck
  const makeStraightSlope = (signX, yOffset) => {
    const segU = 6, segV = 6;
    const pos = [], uvs = [], idx = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const zEave = (v - 0.5) * hl * 2;
      const zRidge = (v - 0.5) * ridgeHalfL * 2;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const z = zRidge + (zEave - zRidge) * Math.pow(u, 0.88);
        const x = hw * signX * u;
        const y = yOffset + rise * Math.pow(1 - u, 1.28);
        pos.push(x, y, z);
        uvs.push(v, 1.0 - u);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
        if (signX > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };

  group.add(
    new Mesh(makeStraightSlope(1, -0.0028), roofUnderMat),
    new Mesh(makeStraightSlope(-1, -0.0028), roofUnderMat),
    new Mesh(makeStraightSlope(1, 0), materials.kawaraTiles),
    new Mesh(makeStraightSlope(-1, 0), materials.kawaraTiles)
  );

  // Straight dark eave fascia + exposed wooden rafter teeth (軒垂木)
  const eaveDarkGeo = new BoxGeometry(0.0032, 0.0040, hl * 2.01);
  const rafterGeo = new BoxGeometry(0.0064, 0.0020, 0.0018);
  const rafterCount = Math.max(5, Math.round(length * 80));
  for (const sx of [-1, 1]) {
    const ed = new Mesh(eaveDarkGeo, timberMat);
    ed.position.set(sx * (hw - 0.001), -0.0020, 0);
    group.add(ed, addInkEdges(ed, 35, materials.sumiLine));
    for (let r = 0; r < rafterCount; r++) {
      const rz = ((r + 0.5) / rafterCount - 0.5) * hl * 1.92;
      const raf = new Mesh(rafterGeo, timberMat);
      raf.position.set(sx * (hw - 0.0028), -0.0040, rz);
      raf.rotation.z = -sx * 0.25;
      group.add(raf);
    }
  }

  // Layer B: ONE continuous sealed PLUSH sculpted snow blanket over both slopes (winter only!)
  if (!isSpring) {
    const segU = 20;
    const segV = 14;
    const pos = [], uvs = [], idx = [];
    const snowEdgeBase = 0.85;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const zEave = (v - 0.5) * (hl + 0.001) * 2;
      const zRidge = (v - 0.5) * ridgeHalfL * 2;
      // Smooth, broad, velvety pillowy snow-drift scallops (zero crinkled meringue ripples!)
      const scallopR = Math.sin(v * Math.PI * 3.0 + seed * 1.3) * 0.032 + Math.cos(v * Math.PI * 5.0 - seed) * 0.011;
      const scallopL = Math.sin(v * Math.PI * 3.0 + seed * 1.3 + 1.9) * 0.032 + Math.cos(v * Math.PI * 5.0 + seed) * 0.011;
      const drift = Math.sin(v * Math.PI * 2.0 + seed) * 0.0016;

      for (let iu = 0; iu <= segU; iu++) {
        const s = (iu / segU) * 2 - 1;
        const absS = Math.abs(s);
        const signX = s >= 0 ? 1 : -1;
        const maxU = snowEdgeBase + (signX > 0 ? scallopR : scallopL);

        let uRoof, thick;
        if (absS <= 0.86) {
          const f = absS / 0.86;
          uRoof = f * maxU;
          const ridgeRound = 1.0 + 0.20 * Math.exp(-f * f * 10.0);
          const lipPlump = 0.88 + 0.30 * Math.sin(f * Math.PI * 0.86);
          thick = snowThick * ridgeRound * lipPlump + drift * Math.sin(f * Math.PI);
        } else {
          const lipT = (absS - 0.86) / 0.14;
          const ang = lipT * Math.PI * 0.5;
          uRoof = maxU + Math.sin(ang) * 0.052;
          thick = snowThick * 0.94 * Math.cos(ang) + 0.0005;
        }
        const z = zRidge + (zEave - zRidge) * Math.pow(Math.min(uRoof, 1.04), 0.88);
        const x = signX * hw * uRoof;
        const y = rise * Math.pow(Math.max(0, 1 - Math.min(uRoof, 1.0)), 1.28) + thick;
        pos.push(x, y, z);
        uvs.push(v, 1.0 - Math.min(1, absS));
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const snowGeo = new BufferGeometry();
    snowGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    snowGeo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    snowGeo.setIndex(idx);
    snowGeo.computeVertexNormals();
    group.add(new Mesh(snowGeo, materials.snowRoof));
  }

  // Gable ends (irimoya hip skirt OR hand-illustrated kirizuma plaster truss gable)
  if (style === 'irimoya') {
    for (const sz of [-1, 1]) {
      const skirtGeo = new BufferGeometry();
      const yMid = rise * 0.54;
      // Seamless hip skirt (kawara tile in spring, snow blanket in winter)
      skirtGeo.setAttribute('position', new Float32BufferAttribute([
        -hw * 0.96, isSpring ? 0.0 : 0.005, sz * (hl - 0.001),
         hw * 0.96, isSpring ? 0.0 : 0.005, sz * (hl - 0.001),
         hw * 0.48, yMid + effectiveSnow * 1.10, sz * (ridgeHalfL + 0.001),
        -hw * 0.48, yMid + effectiveSnow * 1.10, sz * (ridgeHalfL + 0.001),
      ], 3));
      skirtGeo.setAttribute('uv', new Float32BufferAttribute([0, 0.90, 1, 0.90, 0.8, 0.16, 0.2, 0.16], 2));
      skirtGeo.setIndex(sz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
      skirtGeo.computeVertexNormals();
      group.add(new Mesh(skirtGeo, isSpring ? materials.kawaraTiles : materials.snowRoof));

      if (!isSpring) {
        const hipCap = new Mesh(new SphereGeometry(hw * 0.22, 8, 6), materials.snowCap);
        hipCap.scale.set(1.25, 0.48, 0.72);
        hipCap.position.set(0, rise * 0.78 + snowThick * 0.92, sz * (ridgeHalfL + 0.001));
        group.add(hipCap);
      }

      const skirtBar = new Mesh(new BoxGeometry(hw * 2.0, 0.0038, 0.0036), timberMat);
      skirtBar.position.set(0, -0.0018, sz * (hl + 0.0005));
      group.add(skirtBar);

      const miniGable = new BufferGeometry();
      miniGable.setAttribute('position', new Float32BufferAttribute([
        -hw * 0.36, yMid - 0.002, sz * (ridgeHalfL - 0.0042),
         hw * 0.36, yMid - 0.002, sz * (ridgeHalfL - 0.0042),
         0, rise - 0.003, sz * (ridgeHalfL - 0.0042),
      ], 3));
      miniGable.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      if (sz < 0) miniGable.setIndex([0, 2, 1]);
      miniGable.computeVertexNormals();
      group.add(new Mesh(miniGable, materials.plaster));
    }
  } else {
    const gableGeo = new BufferGeometry();
    gableGeo.setAttribute('position', new Float32BufferAttribute([
      -hw + 0.004, 0, 0,
       hw - 0.004, 0, 0,
       0, rise - 0.001, 0,
    ], 3));
    gableGeo.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    gableGeo.computeVertexNormals();

    const gF = new Mesh(gableGeo, materials.plaster);
    gF.position.z = length * 0.5 + 0.0006;
    const gB = new Mesh(gableGeo, materials.plaster);
    gB.position.z = -(length * 0.5 + 0.0006);
    gB.rotation.y = Math.PI;
    group.add(gF, gB);
  }

  // Dark carved kawara ridge beam (+ plush snow crest in winter, clean ibushi-gawara ridge cap in spring)
  const ridgeBase = new Mesh(new BoxGeometry(0.0074, 0.0058, (ridgeHalfL + 0.004) * 2), timberMat);
  ridgeBase.position.set(0, rise + effectiveSnow * 0.90 + (isSpring ? 0.0022 : 0), 0);
  group.add(ridgeBase, addInkEdges(ridgeBase, 35, materials.sumiLine));

  if (!isSpring) {
    const ridgeSnow = new Mesh(new CylinderGeometry(0.0046, 0.0056, (ridgeHalfL + 0.003) * 2, 10), materials.snowCap);
    ridgeSnow.rotation.x = Math.PI / 2;
    ridgeSnow.scale.set(1.15, 1.0, 0.82);
    ridgeSnow.position.set(0, rise + snowThick * 1.24, 0);
    group.add(ridgeSnow);
  } else {
    const ridgeCap = new Mesh(new CylinderGeometry(0.0036, 0.0042, (ridgeHalfL + 0.004) * 2, 8), materials.kawaraTiles);
    ridgeCap.rotation.x = Math.PI / 2;
    ridgeCap.scale.set(1.12, 1.0, 0.78);
    ridgeCap.position.set(0, rise + 0.0058, 0);
    group.add(ridgeCap);
  }

  for (const sz of [-1, 1]) {
    const oni = new Mesh(new BoxGeometry(0.0082, 0.0096, 0.0046), timberMat);
    oni.position.set(0, rise + effectiveSnow * 1.02 + (isSpring ? 0.0042 : 0.0022), sz * (ridgeHalfL + 0.0038));
    group.add(oni);
    if (!isSpring) {
      const oniSnow = new Mesh(new SphereGeometry(0.0046, 8, 6), materials.snowCap);
      oniSnow.scale.set(1.05, 0.65, 0.90);
      oniSnow.position.set(0, rise + snowThick * 1.02 + 0.0074, sz * (ridgeHalfL + 0.0038));
      group.add(oniSnow);
    }
  }

  // Dark bargeboard fascia tucked cleanly beneath the snow blanket (zero black shards piercing gable snow!)
  if (style !== 'irimoya') {
    const slopeLen = Math.hypot(hw + 0.001, rise);
    const slopeAng = Math.atan2(rise, hw + 0.001);
    const fasciaGeo = new BoxGeometry(slopeLen, 0.0030, 0.0030);
    for (const sz of [-1, 1]) {
      const fz = sz * (hl - 0.0012);
      for (const sx of [-1, 1]) {
        const f = new Mesh(fasciaGeo, timberMat);
        f.scale.x = 0.98;
        f.position.set(sx * hw * 0.49, rise * 0.51 - 0.0028, fz);
        f.rotation.z = -sx * slopeAng;
        group.add(f, addInkEdges(f, 35, materials.sumiLine));
      }
    }
  }

  return group;
}

/**
 * Gold-Standard Kyoto Machiya Compound (ported from Locked-Gold Art Lab Specimen 01 v3!)
 */
export function buildKyotoMachiya({
  width = 0.078,
  length = 0.112,
  height = 0.078,
  stories = 2,
  roofStyle = 'kirizuma',
  facingSide = 1,
  litPattern = [1, 1, 1, 1],
  hasLantern = false,
  hasVeranda = false,
  hasFence = false,
  hasAnnex = false,
  seed = 1,
  season = 'winter',
  materials,
}) {
  const isSpring = season === 'spring';
  const group = new Group();
  const windows = [];

  const houseWallMat = (roofStyle === 'kura' ? materials.plaster : materials.wall).clone();
  const houseTimberMat = materials.timber.clone();
  const houseUnderMat = materials.roofUnderside.clone();
  const houseSnowCapMat = materials.snowCap.clone();
  const warmBounceMats = [houseWallMat, houseTimberMat, houseUnderMat, houseSnowCapMat];

  // Soft painted grounding ambient-occlusion skirt so every machiya sits rooted into snow (never floating!)
  const aoSkirt = new Mesh(new PlaneGeometry(width * 1.48, length * 1.38), materials.groundAoMat);
  aoSkirt.rotation.x = -Math.PI / 2;
  aoSkirt.position.y = 0.0012;
  group.add(aoSkirt);

  // Gritty dark Kyoto stone foundation plinth
  const plinthH = 0.008;
  const plinth = new Mesh(new BoxGeometry(width + 0.005, plinthH, length + 0.005), materials.stone);
  plinth.position.y = plinthH * 0.5;
  group.add(plinth, addInkEdges(plinth, 40, materials.sumiLine));

  const body = new Mesh(new BoxGeometry(width, height, length), houseWallMat);
  body.position.y = plinthH + height * 0.5;
  group.add(body, addInkEdges(body, 38, materials.sumiLine));

  // Traditional kura storehouse dark wainscot skirt (腰壁) for crisp architectural variety
  if (roofStyle === 'kura') {
    const kuraSkirt = new Mesh(new BoxGeometry(width + 0.0025, height * 0.34, length + 0.0025), houseTimberMat);
    kuraSkirt.position.y = plinthH + height * 0.17;
    group.add(kuraSkirt, addInkEdges(kuraSkirt, 40, materials.sumiLine));
  }

  const postGeo = new BoxGeometry(0.0038, height + 0.002, 0.0038);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new Mesh(postGeo, houseTimberMat);
      post.position.set(sx * (width * 0.5 + 0.0005), plinthH + height * 0.5, sz * (length * 0.5 + 0.0005));
      group.add(post);
    }
  }
  if (stories >= 2) {
    const belt = new Mesh(new BoxGeometry(width + 0.004, 0.0036, length + 0.004), houseTimberMat);
    belt.position.y = plinthH + height * 0.50;
    group.add(belt);
  }

  // Main roof (straight kawara tiles + snow in winter OR crisp ibushi-gawara tiles in spring)
  const roofRise = Math.max(0.026, width * 0.37);
  const mainRoof = buildSculptedSnowRoof(width, length, roofRise, {
    overhang: 0.014,
    snowThick: 0.0126,
    style: roofStyle === 'irimoya' ? 'irimoya' : 'kirizuma',
    seed,
    season,
    materials,
    timberMat: houseTimberMat,
    roofUnderMat: houseUnderMat,
  });
  mainRoof.position.y = plinthH + height;
  mainRoof.traverse((o) => { if (o.isMesh) o.userData.kyotoRoof = true; });
  group.add(mainRoof);

  // Lower hisashi pent-roof
  const hisashiW = hasVeranda ? 0.025 : 0.018;
  const hisashiY = plinthH + (stories >= 2 ? height * 0.50 : height * 0.72);
  const hisashiLen = length + 0.010;
  const hWood = new Mesh(new BoxGeometry(hisashiW, 0.0032, hisashiLen), isSpring ? materials.kawaraTiles : houseTimberMat);
  hWood.position.set(facingSide * (width * 0.5 + hisashiW * 0.46), hisashiY - 0.0014, 0);
  hWood.rotation.z = -facingSide * 0.28;
  group.add(hWood, addInkEdges(hWood, 40, materials.sumiLine));

  if (!isSpring) {
    const hSnowGeo = new CylinderGeometry(hisashiW * 0.44, hisashiW * 0.48, hisashiLen + 0.003, 10);
    hSnowGeo.rotateX(Math.PI / 2);
    hSnowGeo.scale(1.02, 0.36, 1.0);
    const hSnow = new Mesh(hSnowGeo, houseSnowCapMat);
    hSnow.position.set(facingSide * (width * 0.5 + hisashiW * 0.44), hisashiY + 0.0026, 0);
    hSnow.rotation.z = -facingSide * 0.28;
    hSnow.userData.kyotoRoof = true;
    group.add(hSnow);
  }

  // Front (+Z) projecting hisashi canopy
  const fHisashiD = 0.015;
  const fHisashiY = plinthH + (stories >= 2 ? height * 0.48 : height * 0.70);
  const fWood = new Mesh(new BoxGeometry(width + 0.008, 0.0030, fHisashiD), isSpring ? materials.kawaraTiles : houseTimberMat);
  fWood.position.set(0, fHisashiY - 0.001, length * 0.5 + fHisashiD * 0.44);
  fWood.rotation.x = 0.28;
  group.add(fWood);
  if (!isSpring) {
    const fSnowGeo = new CylinderGeometry(fHisashiD * 0.44, fHisashiD * 0.48, width + 0.010, 10);
    fSnowGeo.rotateZ(Math.PI / 2);
    fSnowGeo.scale(1.0, 0.38, 1.02);
    const fSnow = new Mesh(fSnowGeo, houseSnowCapMat);
    fSnow.position.set(0, fHisashiY + 0.0026, length * 0.5 + fHisashiD * 0.42);
    fSnow.rotation.x = 0.28;
    fSnow.userData.kyotoRoof = true;
    group.add(fSnow);
  }

  // Hand-planked engawa veranda with FLUSH cedar pillars tucked cleanly under hisashi soffit!
  if (hasVeranda) {
    const vX = facingSide * (width * 0.5 + hisashiW * 0.44);
    const deck = new Mesh(new BoxGeometry(hisashiW * 0.92, 0.0045, length * 0.94), materials.cedarPlank);
    deck.position.set(vX, plinthH + 0.002, 0);
    group.add(deck, addInkEdges(deck, 40, materials.sumiLine));
    const pillarH = Math.max(0.010, hisashiY - plinthH - 0.008);
    for (const sz of [-0.44, -0.14, 0.14, 0.44]) {
      const vp = new Mesh(new BoxGeometry(0.0026, pillarH, 0.0026), houseTimberMat);
      vp.position.set(facingSide * (width * 0.5 + hisashiW * 0.80), plinthH + 0.002 + pillarH * 0.5, sz * length);
      group.add(vp);
    }
  }

  // Optional stepped side annex wing
  if (hasAnnex) {
    const aw = width * 0.58;
    const al = length * 0.56;
    const ah = height * 0.56;
    const ax = -facingSide * (width * 0.5 + aw * 0.36);
    const az = (seed % 2 === 0 ? 1 : -1) * length * 0.18;
    const annexBody = new Mesh(new BoxGeometry(aw, ah, al), houseWallMat);
    annexBody.position.set(ax, plinthH + ah * 0.5, az);
    group.add(annexBody, addInkEdges(annexBody, 38, materials.sumiLine));

    const annexRoof = buildSculptedSnowRoof(aw, al, Math.max(0.016, aw * 0.36), {
      overhang: 0.009,
      snowThick: 0.0072,
      style: 'kirizuma',
      seed: seed + 37,
      season,
      materials,
      timberMat: houseTimberMat,
      roofUnderMat: houseUnderMat,
    });
    annexRoof.position.set(ax, plinthH + ah, az);
    annexRoof.traverse((o) => { if (o.isMesh) o.userData.kyotoRoof = true; });
    group.add(annexRoof);
  }

  // Second-story balcony railing with wooden wall support corbels (持ち送り)
  if (stories >= 2 && roofStyle !== 'kura') {
    const railX = facingSide * (width * 0.5 + 0.0055);
    const railY = plinthH + height * 0.58;
    const topRail = new Mesh(new BoxGeometry(0.0024, 0.0024, length * 0.74), houseTimberMat);
    topRail.position.set(railX, railY + 0.007, 0);
    group.add(topRail);
    if (!isSpring) {
      const railSnow = new Mesh(new CylinderGeometry(0.0016, 0.0020, length * 0.74, 6), houseSnowCapMat);
      railSnow.rotation.x = Math.PI / 2;
      railSnow.scale.set(1.0, 1.0, 0.65);
      railSnow.position.set(railX, railY + 0.0090, 0);
      group.add(railSnow);
    }
    for (let i = -4; i <= 4; i++) {
      const bal = new Mesh(new BoxGeometry(0.0016, 0.013, 0.0016), houseTimberMat);
      bal.position.set(railX, railY + 0.0005, i * (length * 0.088));
      group.add(bal);
    }
    for (const bz of [-0.32, 0, 0.32]) {
      const corb = new Mesh(new BoxGeometry(0.0065, 0.0024, 0.0024), houseTimberMat);
      corb.position.set(facingSide * (width * 0.5 + 0.003), railY - 0.006, bz * length);
      group.add(corb);
    }
  }

  // Interactive Koshi / Shoji Lattice Windows
  const addWindow = (localX, localY, localZ, w, h, rotY, initialLit, cols, rows, reflectToCanal) => {
    const mat = createKoshiWindowMaterial(initialLit ? 1.0 : 0.0, cols, rows);
    const mesh = new Mesh(new PlaneGeometry(w, h), mat);
    mesh.position.set(localX, localY, localZ);
    mesh.rotation.y = rotY;
    group.add(mesh);

    const frameTop = new Mesh(new BoxGeometry(w + 0.004, 0.0024, 0.0028), houseTimberMat);
    frameTop.position.set(localX, localY + h * 0.5 + 0.001, localZ);
    frameTop.rotation.y = rotY;
    const frameBot = new Mesh(new BoxGeometry(w + 0.004, 0.0024, 0.0028), houseTimberMat);
    frameBot.position.set(localX, localY - h * 0.5 - 0.001, localZ);
    frameBot.rotation.y = rotY;
    group.add(frameTop, frameBot);

    const entry = {
      mesh,
      material: mat,
      lit: Boolean(initialLit),
      value: initialLit ? 1.0 : 0.0,
      reflectToCanal,
      worldPos: new Vector3(),
      houseMats: warmBounceMats,
      houseWindows: windows,
    };
    mesh.userData.kyotoWindow = entry;
    windows.push(entry);
  };

  const faceRot = facingSide > 0 ? Math.PI / 2 : -Math.PI / 2;
  const faceX = facingSide * (width * 0.5 + 0.0016);

  const gWinH = stories >= 2 ? height * 0.36 : height * 0.52;
  const gWinY = plinthH + gWinH * 0.56;
  if (length > 0.095) {
    addWindow(faceX, gWinY, -length * 0.24, length * 0.38, gWinH, faceRot, litPattern[0], 6, 3, true);
    addWindow(faceX, gWinY,  length * 0.24, length * 0.38, gWinH, faceRot, litPattern[1 % litPattern.length], 6, 3, true);
  } else {
    addWindow(faceX, gWinY, 0, length * 0.66, gWinH, faceRot, litPattern[0], 7, 3, true);
  }

  if (stories >= 2 && roofStyle !== 'kura') {
    const uWinH = height * 0.32;
    const uWinY = plinthH + height * 0.72;
    addWindow(faceX, uWinY, 0, length * 0.68, uWinH, faceRot, litPattern[2 % litPattern.length], 8, 3, true);
  }

  addWindow(
    0,
    plinthH + (stories >= 2 ? height * 0.24 : height * 0.42),
    length * 0.5 + 0.0016,
    width * 0.68,
    stories >= 2 ? height * 0.34 : height * 0.48,
    0,
    litPattern[3 % litPattern.length],
    6,
    3,
    false
  );
  if (stories >= 2 && roofStyle !== 'kura') {
    addWindow(
      0,
      plinthH + height * 0.72,
      length * 0.5 + 0.0016,
      width * 0.58,
      height * 0.28,
      0,
      litPattern[1 % litPattern.length],
      5,
      2,
      false
    );
  }

  const initLitRatio = windows.reduce((s, w) => s + w.value, 0) / Math.max(windows.length, 1);
  for (const hm of warmBounceMats) hm.uniforms.uWarmBounce.value = initLitRatio * 0.65;

  if (hasLantern) {
    // Traditional Kyoto hanging ribbed red Aka-Chōchin (祇園赤提灯) glowing softly under machiya eaves!
    const lanternG = new Group();
    const lx = facingSide * (width * 0.5 + hisashiW * 0.84);
    const ly = hisashiY - 0.009;
    const lz = length * 0.32;
    const cord = new Mesh(new CylinderGeometry(0.0005, 0.0005, 0.006, 4), houseTimberMat);
    cord.position.y = 0.0068;
    const capTop = new Mesh(new CylinderGeometry(0.0024, 0.0032, 0.0016, 8), houseTimberMat);
    capTop.position.y = 0.0046;
    const bodyL = new Mesh(new SphereGeometry(0.0044, 10, 8), materials.redChochinGlow);
    bodyL.scale.set(0.86, 1.22, 0.86);
    const capBot = new Mesh(new CylinderGeometry(0.0028, 0.0020, 0.0014, 8), houseTimberMat);
    capBot.position.y = -0.0048;
    const tassel = new Mesh(new CylinderGeometry(0.0005, 0.0009, 0.0028, 5), materials.goldAccent);
    tassel.position.y = -0.0068;
    lanternG.add(cord, capTop, bodyL, capBot, tassel);
    lanternG.position.set(lx, ly, lz);
    group.add(lanternG);
  }

  // Hand-dyed split Kyoto noren shop curtains tucked under selected 1F canal-facing eaves
  if (stories >= 2 && roofStyle !== 'kura' && hasLantern && (seed % 3 === 0)) {
    const norenMat = seed % 2 === 0 ? materials.norenIndigo : materials.norenRust;
    const nx = facingSide * (width * 0.5 + hisashiW * 0.66);
    const ny = hisashiY - 0.011;
    const panelW = 0.0085;
    const panelH = 0.0135;
    const rod = new Mesh(new CylinderGeometry(0.0008, 0.0008, panelW * 3.4, 5), houseTimberMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(nx, ny + panelH * 0.5 + 0.0006, -length * 0.14);
    group.add(rod);
    for (let k = -1; k <= 1; k++) {
      const cloth = new Mesh(new PlaneGeometry(panelW * 0.90, panelH), norenMat);
      cloth.rotation.y = facingSide > 0 ? Math.PI / 2 : -Math.PI / 2;
      cloth.position.set(nx, ny, -length * 0.14 + k * (panelW + 0.0014));
      group.add(cloth);
    }
  }

  // Planked timber courtyard fence
  if (hasFence) {
    const fLen = width * 0.72;
    const fx = facingSide * (width * 0.16);
    const fz = length * 0.5 + 0.019;
    const fenceWall = new Mesh(new BoxGeometry(fLen, 0.022, 0.0048), materials.cedarPlank);
    fenceWall.position.set(fx, 0.011, fz);
    const fenceCoping = new Mesh(new BoxGeometry(fLen + 0.004, 0.0028, 0.009), isSpring ? materials.kawaraTiles : houseTimberMat);
    fenceCoping.position.set(fx, 0.0225, fz);
    group.add(fenceWall, addInkEdges(fenceWall, 40, materials.sumiLine), fenceCoping);
    if (!isSpring) {
      const fenceSnow = new Mesh(new CylinderGeometry(0.0040, 0.0046, fLen + 0.002, 10), materials.snowCap);
      fenceSnow.rotation.z = Math.PI / 2;
      fenceSnow.scale.set(0.75, 1.0, 1.0);
      fenceSnow.position.set(fx, 0.0255, fz);
      for (const sx of [-1, 1]) {
        const capEnd = new Mesh(new SphereGeometry(0.0043, 8, 6), materials.snowCap);
        capEnd.scale.set(0.85, 0.72, 1.0);
        capEnd.position.set(fx + sx * (fLen * 0.5 + 0.001), 0.0255, fz);
        group.add(capEnd);
      }
      group.add(fenceSnow);
    }
  }

  return { group, windows, warmBounceMats };
}

/**
 * Museum-Grade Crafted Arched Stone-and-Timber Kyoto Canal Bridge (京都太鼓橋):
 * - Individual dressed stone voussoir arch ring + proud central keystone + cedar deck fascia & joist tails
 * - Transverse planked timber deck with plush dual snow-shoulder drifts & softly frosted center footpath
 * - Crafted Japanese kōran railings with sculpted bronze giboshi lotus-bud finials & pillowy handrail snow
 * - Beveled tiered stone wing-wall abutments, stepped snow-banked approach aprons, & corner lantern pedestals
 */
export function buildArchedWoodBridge({ span = 0.28, width = 0.058, archHeight = 0.044, materials, bridgeIndex = 0, season = 'winter' }) {
  const isSpring = season === 'spring';
  const group = new Group();
  const lanternWorldAnchors = [];
  const segs = 32;

  const giboshiMat = materials.giboshi ?? (materials.giboshi = createWoodblockMaterial(0xb8944a, {
    inkHex: 0x22190a,
    shadowHex: 0x5c441c,
    highlightHex: 0xf4d98c,
    inkStrength: 0.34,
  }));
  // Authentic Kawase Hasui Nikko Shinkyō vermilion lacquer (朱塗り高欄)
  const bridgeVermilionMat = materials.bridgeVermilion ?? (materials.bridgeVermilion = createWoodblockMaterial(0xb83a28, {
    inkHex: 0x240906,
    shadowHex: 0x5e160e,
    highlightHex: 0xe6654c,
    inkStrength: 0.36,
  }));

  const deckPos = [], deckUv = [], deckIdx = [];
  const underPos = [], underUv = [], underIdx = [];
  const pathFrostPos = [], pathFrostUv = [], pathFrostIdx = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = (t - 0.5) * span;
    const arch = Math.sin(t * Math.PI) * archHeight;
    const innerArch = Math.sin(t * Math.PI) * (archHeight * 0.86);
    for (let s = 0; s < 2; s++) {
      const z = (s === 0 ? -0.5 : 0.5) * width;
      deckPos.push(x, 0.0145 + arch, z);
      deckUv.push(t * 2.4, s);
      // Subtle center footpath snow dusting (leaves dark plank edges & snow shoulders clearly sculpted)
      pathFrostPos.push(x, 0.0172 + arch, z * 0.62);
      pathFrostUv.push(t, s);
      underPos.push(x, -0.002 + innerArch, z * 1.01);
      underUv.push(t * 2.0, s);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    deckIdx.push(a, b, c, b, d, c);
    pathFrostIdx.push(a, b, c, b, d, c);
    underIdx.push(a, c, b, b, c, d);
  }

  const makeMesh = (pos, uv, idx, mat) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new Mesh(g, mat);
  };
  group.add(
    makeMesh(deckPos, deckUv, deckIdx, materials.cedarPlank),
    makeMesh(underPos, underUv, underIdx, materials.roofUnderside)
  );
  if (!isSpring) {
    group.add(makeMesh(pathFrostPos, pathFrostUv, pathFrostIdx, materials.snowRoof));
  }

  // Sculpted transverse timber deck plank treads + underside joist beam ends along arch
  const plankCount = 15;
  for (let i = 1; i < plankCount; i++) {
    const t = i / plankCount;
    const x = (t - 0.5) * span * 0.94;
    const arch = Math.sin(t * Math.PI) * archHeight;
    const slope = Math.cos(t * Math.PI) * (Math.PI * archHeight / span);
    const rotZ = Math.atan(slope);

    const tread = new Mesh(new BoxGeometry(0.0046, 0.0018, width * 0.88), materials.cedarPlank);
    tread.position.set(x, 0.0168 + arch, 0);
    tread.rotation.z = rotZ;
    group.add(tread);

    if (i % 2 === 1) {
      const joist = new Mesh(new BoxGeometry(0.0042, 0.0044, width + 0.0084), materials.timber);
      joist.position.set(x, 0.0112 + arch, 0);
      joist.rotation.z = rotZ;
      group.add(joist);
    }
  }

  for (const sz of [-1, 1]) {
    const z = sz * (width * 0.5);

    // Dressed stone masonry spandrel wall
    const spPos = [], spUv = [], spIdx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = (t - 0.5) * span;
      const topY = 0.0155 + Math.sin(t * Math.PI) * archHeight;
      const botY = -0.006 + Math.sin(t * Math.PI) * (archHeight * 0.78);
      spPos.push(x, botY, z, x, topY, z);
      spUv.push(t * 2.8, 0, t * 2.8, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (sz > 0) spIdx.push(a, c, b, b, c, d);
      else spIdx.push(a, b, c, b, d, c);
    }
    group.add(makeMesh(spPos, spUv, spIdx, materials.stone));

    // Radial stone voussoir arch blocks + proud central keystone
    const voussoirs = 13;
    for (let i = 0; i < voussoirs; i++) {
      const t = (i + 0.5) / voussoirs;
      const x = (t - 0.5) * span * 0.92;
      const yArch = -0.003 + Math.sin(t * Math.PI) * (archHeight * 0.79);
      const slope = Math.cos(t * Math.PI) * (Math.PI * archHeight * 0.79 / span);
      const isKeystone = i === Math.floor(voussoirs / 2);
      const block = new Mesh(
        new BoxGeometry(isKeystone ? 0.0135 : 0.0115, isKeystone ? 0.0125 : 0.0088, 0.0052),
        materials.stone
      );
      block.position.set(x, yArch + (isKeystone ? 0.0018 : 0.0005), z + sz * 0.0020);
      block.rotation.z = Math.atan(slope);
      group.add(block, addInkEdges(block, 42, materials.sumiLine));
    }

    // Curved vermilion-lacquered fascia stringer, Japanese kōran triple rails, plush deck snow shoulder & handrail snow blanket
    const fasciaPts = [], curbPts = [], midRailPts = [], topRailPts = [], snowRailPts = [], shoulderSnowPts = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const x = (t - 0.5) * span;
      const arch = Math.sin(t * Math.PI) * archHeight;
      fasciaPts.push(new Vector3(x, 0.0145 + arch, z + sz * 0.0022));
      curbPts.push(new Vector3(x, 0.0185 + arch, z));
      midRailPts.push(new Vector3(x, 0.0285 + arch, z));
      topRailPts.push(new Vector3(x, 0.0392 + arch, z));
      snowRailPts.push(new Vector3(x, 0.0424 + arch, z));
      shoulderSnowPts.push(new Vector3(x, 0.0186 + arch, z - sz * (width * 0.14)));
    }
    group.add(
      new Mesh(new TubeGeometry(new CatmullRomCurve3(fasciaPts), 24, 0.0028, 6, false), bridgeVermilionMat),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(curbPts), 24, 0.0024, 5, false), bridgeVermilionMat),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(midRailPts), 24, 0.0021, 5, false), bridgeVermilionMat),
      new Mesh(new TubeGeometry(new CatmullRomCurve3(topRailPts), 24, 0.0032, 6, false), bridgeVermilionMat)
    );
    if (!isSpring) {
      group.add(
        new Mesh(new TubeGeometry(new CatmullRomCurve3(snowRailPts), 24, 0.0026, 7, false), materials.snowCap),
        new Mesh(new TubeGeometry(new CatmullRomCurve3(shoulderSnowPts), 24, 0.0044, 6, false), materials.snowCap)
      );
    }

    // Crafted vermilion-lacquered vertical balusters + stout hero newel posts with antique-gold giboshi (擬宝珠) finials!
    const postDivs = 16;
    for (let i = 0; i <= postDivs; i++) {
      const t = i / postDivs;
      const x = (t - 0.5) * span * 0.96;
      const arch = Math.sin(t * Math.PI) * archHeight;
      const isHeroPost = i === 0 || i === postDivs || i === postDivs / 2;
      const isQuarterPost = i === postDivs / 4 || i === (postDivs * 3) / 4;

      const post = new Mesh(
        new BoxGeometry(isHeroPost ? 0.0056 : (isQuarterPost ? 0.0038 : 0.0024), isHeroPost ? 0.032 : 0.0235, isHeroPost ? 0.0056 : (isQuarterPost ? 0.0038 : 0.0024)),
        bridgeVermilionMat
      );
      post.position.set(x, (isHeroPost ? 0.026 : 0.0255) + arch, z);
      group.add(post);

      if (isHeroPost) {
        const yTop = 0.0426 + arch;
        // Flared gold giboshi collar + sculpted lotus-bud dome + pointed bud tip + delicate snow cap
        const collar = new Mesh(new CylinderGeometry(0.0036, 0.0044, 0.0022, 8), giboshiMat);
        collar.position.set(x, yTop + 0.0008, z);
        const bulb = new Mesh(new SphereGeometry(0.0036, 9, 7), giboshiMat);
        bulb.scale.set(1.0, 1.20, 1.0);
        bulb.position.set(x, yTop + 0.0045, z);
        const tip = new Mesh(new CylinderGeometry(0.0004, 0.0022, 0.0036, 8), giboshiMat);
        tip.position.set(x, yTop + 0.0087, z);
        group.add(collar, bulb, tip);
        if (!isSpring) {
          const snowDot = new Mesh(new SphereGeometry(0.0022, 7, 5), materials.snowCap);
          snowDot.scale.set(1.15, 0.62, 1.15);
          snowDot.position.set(x, yTop + 0.0079, z);
          group.add(snowDot);
        }
      } else if (i % 2 === 1) {
        // Traditional vermilion carved spacer collar (斗束) along middle rail
        const collar = new Mesh(new BoxGeometry(0.0038, 0.0028, 0.0038), bridgeVermilionMat);
        collar.position.set(x, 0.0285 + arch, z);
        group.add(collar);
      }
    }
  }

  // Beveled tiered stone wing-wall abutments, snow-banked approach aprons, & corner lantern pedestals (NO boxy slabs!)
  for (const sx of [-1, 1]) {
    const endX = sx * (span * 0.50);
    // Lower masonry foundation + slightly stepped upper coping block
    const basePier = new Mesh(new BoxGeometry(0.032, 0.020, width + 0.022), materials.stone);
    basePier.position.set(endX, 0.002, 0);
    const upperCap = new Mesh(new BoxGeometry(0.024, 0.008, width + 0.014), materials.stone);
    upperCap.position.set(endX - sx * 0.003, 0.013, 0);
    group.add(basePier, addInkEdges(basePier, 40, materials.sumiLine), upperCap);

    // Stone / snow-dusted approach apron tying bridge deck cleanly into bank
    const apron = new Mesh(new BoxGeometry(0.026, 0.005, width * 0.96), isSpring ? materials.stone : materials.snowCap);
    apron.position.set(endX + sx * 0.012, 0.0145, 0);
    apron.rotation.z = -sx * 0.14;
    group.add(apron);

    // Flared low granite cheek wing-walls + corner stone pedestals flanking the bridge entrance
    for (const sz of [-1, 1]) {
      const wing = new Mesh(new BoxGeometry(0.024, 0.014, 0.009), materials.stone);
      wing.position.set(endX + sx * 0.008, 0.010, sz * (width * 0.56));
      wing.rotation.y = sx * sz * -0.26;
      const pedestal = new Mesh(new BoxGeometry(0.017, 0.011, 0.017), materials.stone);
      pedestal.position.set(endX + sx * 0.011, 0.009, sz * (width * 0.65));
      group.add(wing, pedestal, addInkEdges(pedestal, 42, materials.sumiLine));

      if (!isSpring) {
        const wingSnow = new Mesh(new SphereGeometry(0.0062, 8, 6), materials.snowCap);
        wingSnow.scale.set(1.85, 0.52, 0.95);
        wingSnow.position.set(endX + sx * 0.009, 0.0175, sz * (width * 0.56));
        wingSnow.rotation.y = wing.rotation.y;
        group.add(wingSnow);
      }

      const lantern = buildStreetLantern({ height: 0.052, materials, season });
      lantern.group.position.set(endX + sx * 0.011, 0.0145, sz * (width * 0.65));
      group.add(lantern.group);
      lanternWorldAnchors.push({ anchor: lantern.glowAnchor, state: lantern.state });
    }
  }

  group.traverse((obj) => {
    if (obj.isMesh && !obj.userData.kyotoLantern) {
      obj.userData.kyotoBridge = bridgeIndex;
    }
  });

  return { group, lanternWorldAnchors };
}

/**
 * Helper: Curved flared 4-sided Japanese Hogyo roof (宝形造笠) with upturned corner eaves!
 * Eliminates blocky flat-square lantern tops completely even under 3x macro zoom.
 */
function makeFlaredLanternRoofGeo(topR, botR, height, eaveUpturn = 0.0018) {
  const rings = 5;
  const sides = 4;
  const pos = [];
  const uvs = [];
  const idx = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings; // 0 = apex, 1 = flared eave rim
    // Concave sweeping pagoda/lantern roof curve + graceful corner eave flare
    const rad = topR + (botR - topR) * Math.pow(t, 0.86);
    const yBase = height * (1.0 - Math.pow(t, 0.78));
    for (let s = 0; s <= sides; s++) {
      const ang = (s / sides) * Math.PI * 2 + Math.PI / 4;
      const cornerLift = eaveUpturn * Math.pow(t, 2.4);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      pos.push(x, yBase + cornerLift, z);
      uvs.push(s / sides, t);
    }
  }
  const stride = sides + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Outward/upward-facing winding (CCW when viewed from +Y above) so snow hood & roof render solid!
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Museum-Grade Japanese Vermilion-Lacquered Kyoto Lantern (朱塗り和灯籠・祇園赤提灯):
 * - Tiered carved granite plinth (kiso) with rounded snow collar banked around the footing
 * - Vermilion-lacquered tapered pillar + antique gold collar ring + 4 vermilion hijiki brackets
 * - Open vermilion pavilion framing a plump glowing ribbed Japanese Aka-Chōchin red paper lantern
 * - Curved upturned flared hogyo roof (kasa) with vermilion trim + snow hood + gold hoju lotus finial!
 */
export function buildStreetLantern({ height = 0.052, materials, season = 'winter' }) {
  const isSpring = season === 'spring';
  const group = new Group();
  const vermMat = materials.torii;
  const goldMat = materials.goldAccent;

  // 1. Soft grounding shadow + tiered carved stone plinth (基礎)
  const ao = new Mesh(new PlaneGeometry(0.028, 0.028), materials.groundAoMat);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.0008;
  group.add(ao);

  const baseLow = new Mesh(new BoxGeometry(0.0155, 0.0036, 0.0155), materials.stoneLantern);
  baseLow.position.y = 0.0018;
  const baseTop = new Mesh(new CylinderGeometry(0.0056, 0.0076, 0.0034, 4), materials.stoneLantern);
  baseTop.rotation.y = Math.PI / 4;
  baseTop.position.y = 0.0052;
  group.add(baseLow, addInkEdges(baseLow, 40, materials.sumiLine), baseTop);
  if (!isSpring) {
    const baseSnow = new Mesh(new CylinderGeometry(0.0066, 0.0086, 0.0022, 8), materials.snowCap);
    baseSnow.position.y = 0.0040;
    group.add(baseSnow);
  }

  // 2. Vermilion-lacquered tapered shaft + antique gold neck ring + 4 flared vermilion brackets (肘木)
  const postH = height * 0.60;
  const post = new Mesh(new CylinderGeometry(0.0022, 0.0030, postH, 8), vermMat);
  post.position.y = 0.0068 + postH * 0.5;
  const collar = new Mesh(new CylinderGeometry(0.0036, 0.0038, 0.0020, 8), goldMat);
  collar.position.y = 0.0068 + postH * 0.88;

  const chudaiY = 0.0068 + postH;
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const br = new Mesh(new BoxGeometry(0.0016, 0.0020, 0.0074), vermMat);
    br.position.set(Math.cos(ang) * 0.0042, chudaiY - 0.0018, Math.sin(ang) * 0.0042);
    br.rotation.y = -ang + Math.PI / 2;
    br.rotation.x = 0.48;
    group.add(br);
  }

  // Stepped vermilion-lacquered firebox tray (中台) with dark lacquer trim
  const trayLow = new Mesh(new CylinderGeometry(0.0090, 0.0062, 0.0028, 4), vermMat);
  trayLow.rotation.y = Math.PI / 4;
  trayLow.position.y = chudaiY + 0.0008;
  const frameBot = new Mesh(new BoxGeometry(0.0148, 0.0020, 0.0148), materials.timber);
  frameBot.position.y = chudaiY + 0.0026;

  // 3. Plump glowing ribbed Japanese Aka-Chōchin (赤提灯) framed by slender vermilion corner stiles!
  const boxH = 0.0156;
  const boxY = chudaiY + 0.0036 + boxH * 0.5;
  const glowMat = materials.redChochinGlow.clone();
  const glow = new Mesh(new SphereGeometry(0.0068, 12, 10), glowMat);
  glow.scale.set(0.92, 1.16, 0.92);
  glow.position.y = boxY;

  const capTop = new Mesh(new CylinderGeometry(0.0036, 0.0046, 0.0018, 10), materials.timber);
  capTop.position.y = boxY + 0.0072;
  const capBot = new Mesh(new CylinderGeometry(0.0044, 0.0032, 0.0016, 10), materials.timber);
  capBot.position.y = boxY - 0.0072;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const stile = new Mesh(new BoxGeometry(0.0015, boxH + 0.0012, 0.0015), vermMat);
      stile.position.set(sx * 0.0064, boxY, sz * 0.0064);
      group.add(stile);
    }
  }
  const frameTop = new Mesh(new BoxGeometry(0.0160, 0.0022, 0.0160), vermMat);
  frameTop.position.y = boxY + boxH * 0.5 + 0.0010;

  // Soft atmospheric warm vermilion-amber glow halo around chōchin core
  const haloMat = materials.lanternHaloMat.clone();
  const halo = new Sprite(haloMat);
  halo.position.set(0, boxY, 0);
  halo.scale.set(0.060, 0.060, 1.0);
  group.add(halo);

  // 4. Curved upturned flared hogyo roof (笠) + vermilion eaves band + gold hoju finial
  const roofY = boxY + boxH * 0.5 + 0.0018;
  const roofDarkGeo = makeFlaredLanternRoofGeo(0.0016, 0.0196, 0.0088, 0.0024);
  const roofDark = new Mesh(roofDarkGeo, isSpring ? materials.kawaraTiles : materials.timber);
  roofDark.position.y = roofY;
  group.add(roofDark);

  const soffit = new Mesh(new BoxGeometry(0.023, 0.0016, 0.023), vermMat);
  soffit.position.y = roofY + 0.0005;

  if (!isSpring) {
    const snowHoodGeo = makeFlaredLanternRoofGeo(0.0022, 0.0182, 0.0082, 0.0015);
    const sPos = snowHoodGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i);
      const z = sPos.getZ(i);
      const dist = Math.hypot(x, z) / 0.0182;
      const pillow = Math.sin(Math.min(1, dist) * Math.PI) * 0.0028;
      sPos.setY(i, y + pillow);
    }
    snowHoodGeo.computeVertexNormals();
    const hood = new Mesh(snowHoodGeo, materials.snowCap);
    hood.position.y = roofY + 0.0024;
    group.add(hood);
  }

  // Carved antique-gold hoju lotus finial (金宝珠)
  const finialBase = new Mesh(new CylinderGeometry(0.0018, 0.0028, 0.0022, 8), goldMat);
  finialBase.position.y = roofY + (isSpring ? 0.0092 : 0.0108);
  const finialBud = new Mesh(new SphereGeometry(0.0023, 8, 6), goldMat);
  finialBud.scale.set(0.92, 1.28, 0.92);
  finialBud.position.y = roofY + (isSpring ? 0.0114 : 0.0128);
  group.add(post, collar, trayLow, frameBot, glow, capTop, capBot, frameTop, soffit, finialBase, finialBud);

  if (!isSpring) {
    const finialSnow = new Mesh(new SphereGeometry(0.0017, 7, 5), materials.snowCap);
    finialSnow.scale.set(1.05, 0.65, 1.05);
    finialSnow.position.y = roofY + 0.0146;
    group.add(finialSnow);
  }

  const state = { group, glowAnchor: glow, glowMat, haloMat, flare: 0 };
  group.traverse((o) => { if (o.isMesh) o.userData.kyotoLantern = state; });
  return { group, glowAnchor: glow, state };
}

/**
 * Traditional Kyoto Snow-Capped Tiled Courtyard Wall (築地塀 / 瓦葺塀):
 * Enriches outer right-bank alleys & garden courtyards with authentic architectural layering!
 */
export function buildGardenWall({ length = 0.072, height = 0.028, materials, season = 'winter' }) {
  const isSpring = season === 'spring';
  const group = new Group();
  const ao = new Mesh(new PlaneGeometry(length * 1.24, 0.022), materials.groundAoMat);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.0010;
  group.add(ao);

  const stoneBase = new Mesh(new BoxGeometry(length, 0.007, 0.009), materials.stone);
  stoneBase.position.y = 0.0035;
  const wainscot = new Mesh(new BoxGeometry(length - 0.002, height * 0.42, 0.0072), materials.cedarPlank);
  wainscot.position.y = 0.007 + height * 0.21;
  const plasterBand = new Mesh(new BoxGeometry(length - 0.003, height * 0.48, 0.0066), materials.plaster);
  plasterBand.position.y = 0.007 + height * 0.66;

  // Projecting dark kawara tile coping (+ snow cap in winter, kawara ridge tile in spring)
  const copingY = 0.007 + height * 0.92;
  const coping = new Mesh(new BoxGeometry(length + 0.008, 0.0036, 0.0145), materials.kawaraTiles);
  coping.position.y = copingY;

  group.add(
    stoneBase, addInkEdges(stoneBase, 40, materials.sumiLine),
    wainscot, plasterBand, addInkEdges(plasterBand, 40, materials.sumiLineSoft),
    coping, addInkEdges(coping, 38, materials.sumiLine)
  );

  if (!isSpring) {
    const snowGeo = new CylinderGeometry(0.0056, 0.0068, length + 0.006, 10);
    snowGeo.rotateZ(Math.PI / 2);
    snowGeo.scale(1.0, 0.66, 1.05);
    const snowCap = new Mesh(snowGeo, materials.snowCap);
    snowCap.position.y = copingY + 0.0036;
    group.add(snowCap);

    for (const sx of [-1, 1]) {
      const capEnd = new Mesh(new SphereGeometry(0.0056, 8, 6), materials.snowCap);
      capEnd.scale.set(0.75, 0.66, 1.05);
      capEnd.position.set(sx * (length * 0.5 + 0.0025), copingY + 0.0036, 0);
      group.add(capEnd);
    }
  } else {
    const ridge = new Mesh(new CylinderGeometry(0.0032, 0.0038, length + 0.006, 8), materials.kawaraTiles);
    ridge.rotation.z = Math.PI / 2;
    ridge.scale.set(0.75, 1.0, 1.0);
    ridge.position.y = copingY + 0.0028;
    group.add(ridge);
  }
  return group;
}

/**
 * Iconic Kyoto Spring Hanami Riverside Tea Spot (野点傘・赤い毛氈床几):
 * Vermilion ceremonial nodate-gasa parasol, scarlet felt bench, and tiny celadon matcha tea tray.
 */
export function buildHanamiTeaSpot({ materials, facingSide = 1 }) {
  const group = new Group();
  const vermMat = materials.torii;
  const feltMat = materials.hanamiFelt ?? (materials.hanamiFelt = createWoodblockMaterial(0xb42b24, {
    inkHex: 0x2a0b09,
    shadowHex: 0x621511,
    highlightHex: 0xdf5244,
    inkStrength: 0.24,
    paperStrength: 0.05,
  }));
  const bowlMat = materials.celadonBowl ?? (materials.celadonBowl = createWoodblockMaterial(0x7ca28a, {
    inkHex: 0x1b2d24,
    shadowHex: 0x42614f,
    highlightHex: 0xb8d4bf,
    inkStrength: 0.26,
  }));

  const ao = new Mesh(new PlaneGeometry(0.064, 0.056), materials.groundAoMat);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.0010;
  group.add(ao);

  // Wooden shogi bench draped in bright scarlet mōsen felt cloth
  const benchW = 0.022;
  const benchL = 0.044;
  const benchH = 0.011;
  const benchTop = new Mesh(new BoxGeometry(benchW, 0.0026, benchL), materials.cedarPlank);
  benchTop.position.set(0, benchH, 0);
  const feltTop = new Mesh(new BoxGeometry(benchW + 0.0018, 0.0016, benchL + 0.0018), feltMat);
  feltTop.position.set(0, benchH + 0.0018, 0);
  const feltSkirtF = new Mesh(new BoxGeometry(0.0012, 0.0072, benchL + 0.0016), feltMat);
  feltSkirtF.position.set(facingSide * (benchW * 0.5 + 0.0005), benchH - 0.0020, 0);
  const feltSkirtB = new Mesh(new BoxGeometry(0.0012, 0.0072, benchL + 0.0016), feltMat);
  feltSkirtB.position.set(-facingSide * (benchW * 0.5 + 0.0005), benchH - 0.0020, 0);
  group.add(benchTop, feltTop, feltSkirtF, feltSkirtB);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new Mesh(new BoxGeometry(0.0024, benchH, 0.0024), materials.timber);
      leg.position.set(sx * (benchW * 0.36), benchH * 0.5, sz * (benchL * 0.38));
      group.add(leg);
    }
  }

  // Tiny dark-lacquer tea tray + 2 celadon matcha bowls
  const tray = new Mesh(new BoxGeometry(0.0095, 0.0012, 0.0125), materials.timber);
  tray.position.set(0, benchH + 0.0031, 0.002);
  const bowl1 = new Mesh(new CylinderGeometry(0.0022, 0.0015, 0.0024, 8), bowlMat);
  bowl1.position.set(-0.0014, benchH + 0.0046, -0.0012);
  const bowl2 = new Mesh(new CylinderGeometry(0.0021, 0.0014, 0.0024, 8), bowlMat);
  bowl2.position.set(0.0016, benchH + 0.0046, 0.0048);
  group.add(tray, bowl1, bowl2);

  // Iconic tall red nodate-gasa (野点傘) bamboo parasol standing slightly behind bench
  const px = -facingSide * 0.015;
  const pz = -0.006;
  const stand = new Mesh(new CylinderGeometry(0.0052, 0.0062, 0.0048, 8), materials.stoneLantern);
  stand.position.set(px, 0.0024, pz);
  const pole = new Mesh(new CylinderGeometry(0.0013, 0.0016, 0.052, 6), materials.timber);
  pole.position.set(px, 0.028, pz);
  // Domed pleated vermilion parasol canopy (24 radial segments for crisp wagasa silhouette!)
  const canopyGeo = new CylinderGeometry(0.0026, 0.028, 0.0115, 24, 1, true);
  const canopy = new Mesh(canopyGeo, vermMat);
  canopy.position.set(px, 0.049, pz);
  const canopyInner = new Mesh(new CylinderGeometry(0.0025, 0.0272, 0.0110, 16, 1, true), materials.plaster);
  canopyInner.position.set(px, 0.0484, pz);
  const capRing = new Mesh(new CylinderGeometry(0.0046, 0.0058, 0.0020, 12), materials.timber);
  capRing.position.set(px, 0.0548, pz);
  const finial = new Mesh(new SphereGeometry(0.0022, 8, 6), materials.goldAccent);
  finial.position.set(px, 0.0566, pz);
  group.add(stand, pole, canopy, canopyInner, capRing, finial);

  return group;
}

export function buildUtilityPole({ height = 0.185, materials }) {
  const group = new Group();
  const pole = new Mesh(new CylinderGeometry(0.0024, 0.0045, height, 7), materials.timber);
  pole.position.y = height * 0.5;
  group.add(pole);

  // Classic retro wooden climbing pegs along upper shaft (Hero Ref detail!)
  const pegGeo = new BoxGeometry(0.0055, 0.0010, 0.0010);
  for (let i = 0; i < 6; i++) {
    const peg = new Mesh(pegGeo, materials.timber);
    peg.position.set((i % 2 === 0 ? 1 : -1) * 0.0038, height * (0.38 + i * 0.065), 0);
    group.add(peg);
  }

  const wireAnchors = [];
  const armHeights = [height * 0.90, height * 0.80];
  const armWidths = [0.036, 0.028];

  armHeights.forEach((ay, idx) => {
    const aw = armWidths[idx];
    // Dark weathered cedar crossarm + diagonal timber brace (never buried under chunky white blocks!)
    const arm = new Mesh(new BoxGeometry(aw, 0.0030, 0.0032), materials.timber);
    arm.position.y = ay;
    group.add(arm, addInkEdges(arm, 35, materials.sumiLine));

    // Razor-thin delicate frost strip resting only along the very top edge of the cedar crossarm
    const snowStrip = new Mesh(new BoxGeometry(aw * 0.90, 0.0011, 0.0024), materials.snowCap);
    snowStrip.position.y = ay + 0.0019;
    group.add(snowStrip);

    for (const sx of [-0.42, 0.42]) {
      const ins = new Mesh(new CylinderGeometry(0.0010, 0.0013, 0.0026, 6), materials.stoneLantern);
      ins.position.set(sx * aw, ay + 0.0026, 0);
      group.add(ins);
      wireAnchors.push(new Vector3(sx * aw, ay + 0.0030, 0));
    }
  });

  const topCap = new Mesh(new CylinderGeometry(0.0010, 0.0026, 0.0020, 6), materials.snowCap);
  topCap.position.y = height + 0.0010;
  group.add(topCap);

  group.rotation.z = 0.015;
  return { group, wireAnchors };
}

export function buildCatenaryWire(pA, pB, sag = 0.024, materials) {
  const pts = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new Vector3().lerpVectors(pA, pB, t);
    p.y -= sag * 4.0 * t * (1.0 - t);
    pts.push(p);
  }
  const curve = new CatmullRomCurve3(pts);
  return new Mesh(new TubeGeometry(curve, 14, 0.00052, 4, false), materials.wire);
}

export function buildSnowTorii({ scale = 1.0, materials }) {
  const group = new Group();
  const pillarGeo = new CylinderGeometry(0.0034, 0.0040, 0.060, 8);
  for (const sx of [-1, 1]) {
    const p = new Mesh(pillarGeo, materials.torii);
    p.position.set(sx * 0.022, 0.030, 0);
    p.rotation.z = -sx * 0.045;
    group.add(p);
    const base = new Mesh(new CylinderGeometry(0.0048, 0.0054, 0.008, 8), materials.timber);
    base.position.set(sx * 0.023, 0.004, 0);
    group.add(base);
  }
  const nuki = new Mesh(new BoxGeometry(0.062, 0.0044, 0.0044), materials.torii);
  nuki.position.y = 0.047;
  const kasagi = new Mesh(new BoxGeometry(0.072, 0.0054, 0.0064), materials.torii);
  kasagi.position.y = 0.059;
  const kasagiCap = new Mesh(new BoxGeometry(0.074, 0.0034, 0.0074), materials.timber);
  kasagiCap.position.y = 0.0625;
  const kasagiSnow = new Mesh(new BoxGeometry(0.075, 0.0048, 0.0086), materials.snowCap);
  kasagiSnow.position.y = 0.0660;
  group.add(nuki, kasagi, kasagiCap, kasagiSnow);

  group.scale.setScalar(scale);
  return group;
}
