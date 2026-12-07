import {
  BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, PlaneGeometry, SphereGeometry,
} from 'three';
import { mulberry32 } from '../utils/random.js';
import { createIllustrationMaterial } from './MachiyaSpecimen.js';
import {
  createCanvas, inkLine, paintAndonPaperCanvas, paintDarkCedarPlankCanvas, paintWashiTooth, toTexture,
} from './painterlyCanvas.js';

/**
 * 512x512 Cone-UV Mapped Hand-Painted 28-Rib Vermilion Japanese Wagasa (和傘)!
 * ConeGeometry maps u = angle around circumference (x: 0..512) and v = rim(y=512) -> apex(y=0).
 * Vertical ribs in UV space radiate crisply from the central wooden finial with ZERO seam hole!
 */
export function paintHeroWagasaCanvas(seed = 950) {
  const [canvas, ctx] = createCanvas(512, 512);
  const rnd = mulberry32(seed);

  // Vertical gradient in cone UV: dark lacquered apex (y=0) -> rich vermilion oil paper -> dark outer rim (y=512)
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.00, '#2a0d0a');
  grad.addColorStop(0.11, '#8c1e16');
  grad.addColorStop(0.32, '#c63424');
  grad.addColorStop(0.76, '#d94c36');
  grad.addColorStop(0.93, '#9a2218');
  grad.addColorStop(1.00, '#3a0d0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Traditional delicate off-white janome snake-eye band (蛇の目) cleanly wrapped around mid-cone
  ctx.fillStyle = 'rgba(244, 228, 204, 0.34)';
  ctx.fillRect(0, 174, 512, 22);

  // Subtle horizontal oiled-paper segment shading + 28 crisp RADIAL bamboo ribs (vertical in ConeGeometry UV!)
  const ribs = 28;
  const rw = 512 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    // Slight warm/cool pleat highlight between adjacent bamboo ribs
    const pg = ctx.createLinearGradient(x, 0, x + rw, 0);
    pg.addColorStop(0.0, 'rgba(32, 8, 6, 0.28)');
    pg.addColorStop(0.45, 'rgba(255, 192, 150, 0.10)');
    pg.addColorStop(1.0, 'rgba(32, 8, 6, 0.28)');
    ctx.fillStyle = pg;
    ctx.fillRect(x, 42, rw, 470);

    // Crisp dark bamboo rib line radiating straight from apex to rim
    ctx.fillStyle = 'rgba(36, 9, 7, 0.78)';
    ctx.fillRect(x - 1.0, 28, 2.2, 484);
  }

  // Soft snow dusting resting naturally on one side of the conical umbrella slope (wraps cleanly without seam!)
  const sg = ctx.createRadialGradient(180, 210, 10, 180, 210, 135);
  sg.addColorStop(0.0, 'rgba(246, 240, 226, 0.82)');
  sg.addColorStop(0.55, 'rgba(238, 232, 218, 0.34)');
  sg.addColorStop(1.0, 'rgba(238, 232, 218, 0.0)');
  ctx.fillStyle = sg;
  ctx.fillRect(30, 60, 310, 310);

  // Dark lacquered apex cap & gold collar ring
  ctx.fillStyle = '#1c100d';
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillStyle = '#d6ac6a';
  ctx.fillRect(0, 44, 512, 6);

  paintWashiTooth(ctx, 512, 512, rnd, 0.045);
  return canvas;
}

/**
 * 512x512 Hand-Painted Indigo Kyoto Winter Kimono Fabric (with subtle asanoha/washi weave & golden obi)
 */
function paintKimonoCanvas(seed = 955) {
  const [canvas, ctx] = createCanvas(512, 512);
  const rnd = mulberry32(seed);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#183244');
  g.addColorStop(0.5, '#122838');
  g.addColorStop(1.0, '#0d1d29');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle folded vertical drapery pleats + tiny snow-blossom pattern
  for (let x = 24; x < 512; x += 48) {
    inkLine(ctx, x, 0, x, 512, rnd, { color: 'rgba(6, 12, 18, 0.55)', width: 2.5, wobble: 2.2 });
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(220, 228, 232, 0.16)';
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 512, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  paintWashiTooth(ctx, 512, 512, rnd, 0.05);
  return canvas;
}

/**
 * 1024x1024 Hand-Illustrated Snowy Night Promenade Ground:
 * Flagstone walkway peeking through thick ivory snow, crisp trail of footprints behind walker
 * & tiny cat paw prints, deep cool twilight shadows, and warm amber lantern light pools!
 */
function paintStreetGroundCanvas({ seed = 960, lit = true } = {}) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);

  // Snowy riverside promenade + dark canal edge sliver on left (x < 220)
  const bg = ctx.createLinearGradient(220, 0, 1024, 0);
  bg.addColorStop(0.00, '#efe7d4');
  bg.addColorStop(0.55, '#e2dccb');
  bg.addColorStop(0.85, '#9ab0bc');
  bg.addColorStop(1.00, '#304a58');
  ctx.fillStyle = bg;
  ctx.fillRect(220, 0, 804, 1024);

  // Dark canal water strip on left edge
  const wG = ctx.createLinearGradient(0, 0, 220, 0);
  wG.addColorStop(0, '#132d39');
  wG.addColorStop(1, '#204556');
  ctx.fillStyle = wG;
  ctx.fillRect(0, 0, 220, 1024);

  // Organic weathered Kyoto granite flagstones softly peeking through encroaching snow (ZERO vector outlines!)
  for (let row = 0; row < 12; row++) {
    const sy = 60 + row * 82 + (rnd() - 0.5) * 10;
    const sx = 490 + (row % 2 ? 32 : -28) + (rnd() - 0.5) * 18;
    const sw = 74 + rnd() * 40;
    const sh = 42 + rnd() * 20;
    const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, sw * 0.62);
    sg.addColorStop(0.0, 'rgba(72, 92, 108, 0.52)');
    sg.addColorStop(0.68, 'rgba(84, 104, 120, 0.36)');
    sg.addColorStop(1.0, 'rgba(84, 104, 120, 0.0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw * 0.58, sh * 0.56, (rnd() - 0.5) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm golden lantern snow pools around both street lanterns!
  if (lit) {
    for (const [lx, ly] of [[340, 290], [340, 740]]) {
      const g = ctx.createRadialGradient(lx, ly, 12, lx, ly, 240);
      g.addColorStop(0.00, 'rgba(255, 196, 84, 0.68)');
      g.addColorStop(0.42, 'rgba(238, 150, 48, 0.34)');
      g.addColorStop(0.78, 'rgba(202, 110, 32, 0.10)');
      g.addColorStop(1.00, 'rgba(202, 110, 32, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 240, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soft warm golden shimmer strokes in canal strip on left
    for (let r = 0; r < 24; r++) {
      if (rnd() < 0.25) continue;
      const ry = 320 + r * 24 + (rnd() - 0.5) * 8;
      const rw = 26 + rnd() * 48;
      ctx.fillStyle = `rgba(236, 162, 58, ${0.42 + rnd() * 0.30})`;
      ctx.beginPath();
      ctx.roundRect(110 - rw * 0.5 + (rnd() - 0.5) * 28, ry, rw, 3.5, 2);
      ctx.fill();
    }
  }

  // Crisp indented footsteps trailing behind the walker (y = 560..920)
  for (let k = 0; k < 13; k++) {
    const fx = 516 + (k % 2 ? 15 : -15) + Math.sin(k * 0.4) * 6;
    const fy = 560 + k * 30;
    ctx.fillStyle = 'rgba(250, 244, 232, 0.65)';
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy + 2, 11, 6.5, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(78, 102, 122, 0.78)';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 9.5, 5.5, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny delicate cat paw prints trailing behind the alley cat!
  for (let k = 0; k < 10; k++) {
    const px = 635 + (k % 2 ? 6 : -6) + k * 2;
    const py = 655 + k * 22;
    ctx.fillStyle = 'rgba(78, 102, 122, 0.68)';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft cast shadows beneath walker & cat
  const wSh = ctx.createRadialGradient(512, 512, 8, 512, 512, 72);
  wSh.addColorStop(0, 'rgba(18, 34, 48, 0.55)');
  wSh.addColorStop(1, 'rgba(18, 34, 48, 0)');
  ctx.fillStyle = wSh;
  ctx.beginPath();
  ctx.ellipse(512, 520, 68, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.065);
  return canvas;
}

/**
 * SPECIMEN 05 — Snowy Night Kyoto Street Vignette (Street Lanterns, Footprints, Vermilion Wagasa Walker & Alley Cat)
 */
export function buildStreetSpecimen() {
  const root = new Group();
  const textures = [];
  let lightsOn = true;

  const groundLitTex = toTexture(paintStreetGroundCanvas({ seed: 960, lit: true }), { clamp: true });
  const groundDimTex = toTexture(paintStreetGroundCanvas({ seed: 960, lit: false }), { clamp: true });
  const wagasaTex = toTexture(paintHeroWagasaCanvas(950), { clamp: true });
  const kimonoTex = toTexture(paintKimonoCanvas(955), { clamp: true });
  const andonLitTex = toTexture(paintAndonPaperCanvas(true), { clamp: true });
  const andonDimTex = toTexture(paintAndonPaperCanvas(false), { clamp: true });
  const cedarTex = toTexture(paintDarkCedarPlankCanvas(965), { repeatX: 1, repeatY: 1 });
  textures.push(groundLitTex, groundDimTex, wagasaTex, kimonoTex, andonLitTex, andonDimTex, cedarTex);

  const mats = {
    ground: createIllustrationMaterial({ map: groundLitTex, shadowTint: 0x92a8b8, sunTint: 0xfffaf0, shadeStrength: 0.12, inkRim: 0.0 }),
    wagasa: createIllustrationMaterial({ map: wagasaTex, shadowTint: 0x824442, sunTint: 0xfff4ea, shadeStrength: 0.36, inkRim: 0.22, doubleSide: true }),
    kimono: createIllustrationMaterial({ map: kimonoTex, shadowTint: 0x486278, sunTint: 0xd8e4ee, shadeStrength: 0.38, inkRim: 0.26 }),
    obi: createIllustrationMaterial({ baseHex: 0xd8a248, shadowTint: 0x7c541a, sunTint: 0xffdf96, shadeStrength: 0.38, inkRim: 0.24 }),
    skin: createIllustrationMaterial({ baseHex: 0xead8c6, shadowTint: 0x9ca4ac, sunTint: 0xfff6ec, shadeStrength: 0.32, inkRim: 0.16 }),
    hair: createIllustrationMaterial({ baseHex: 0x14181e, shadowTint: 0x080c10, sunTint: 0x2c3640, shadeStrength: 0.35, inkRim: 0.24 }),
    cat: createIllustrationMaterial({ baseHex: 0x161b22, shadowTint: 0x080c12, sunTint: 0x343f4c, shadeStrength: 0.38, inkRim: 0.28 }),
    darkWood: createIllustrationMaterial({ map: cedarTex, shadowTint: 0x546c80, sunTint: 0xd4dde4, shadeStrength: 0.38, inkRim: 0.24 }),
    stone: createIllustrationMaterial({ baseHex: 0x33404b, shadowTint: 0x18242e, sunTint: 0x627684, shadeStrength: 0.44, inkRim: 0.26 }),
    snowCap: createIllustrationMaterial({ baseHex: 0xefe7d6, shadowTint: 0x7692ac, sunTint: 0xfff9ec, shadeStrength: 0.52, inkRim: 0.14 }),
    andon: createIllustrationMaterial({ map: andonLitTex, isEmissive: true }),
  };

  const ground = new Mesh(new PlaneGeometry(1.18, 1.18), mats.ground);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // Low snow-capped stone riverside wall along the left canal edge + stone embankment drop
  const curbWall = new Mesh(new BoxGeometry(0.044, 0.048, 1.16), mats.stone);
  curbWall.position.set(-0.32, 0.024, 0);
  const curbSnow = new Mesh(new BoxGeometry(0.056, 0.018, 1.16), mats.snowCap);
  curbSnow.position.set(-0.32, 0.054, 0);
  root.add(curbWall, curbSnow);

  // Two Crafted Kyoto Wooden Post Lanterns framing the snowy promenade
  const makeLantern = (x, z) => {
    const g = new Group();
    g.position.set(x, 0, z);
    const base = new Mesh(new BoxGeometry(0.046, 0.018, 0.046), mats.stone);
    base.position.y = 0.009;
    const post = new Mesh(new BoxGeometry(0.015, 0.125, 0.015), mats.darkWood);
    post.position.y = 0.078;
    const tray = new Mesh(new BoxGeometry(0.050, 0.008, 0.050), mats.darkWood);
    tray.position.y = 0.140;
    const paper = new Mesh(new BoxGeometry(0.040, 0.050, 0.040), mats.andon);
    paper.position.y = 0.168;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const m = new Mesh(new BoxGeometry(0.005, 0.054, 0.005), mats.darkWood);
        m.position.set(sx * 0.0205, 0.168, sz * 0.0205);
        g.add(m);
      }
    }
    const roofDark = new Mesh(new CylinderGeometry(0.005, 0.056, 0.024, 4), mats.darkWood);
    roofDark.rotation.y = Math.PI / 4;
    roofDark.position.y = 0.208;
    const roofSnow = new Mesh(new CylinderGeometry(0.004, 0.052, 0.020, 4), mats.snowCap);
    roofSnow.rotation.y = Math.PI / 4;
    roofSnow.position.y = 0.217;
    g.add(base, post, tray, paper, roofDark, roofSnow);
    return g;
  };
  root.add(makeLantern(-0.20, -0.25), makeLantern(-0.20, 0.25));

  // === HERO VERMILION WAGASA WALKER (Graceful Kyoto Kimono Silhouette + 32-Rib Oiled-Paper Umbrella!) ===
  const walker = new Group();
  walker.position.set(0.00, 0.00, 0.00);
  // Subtle wooden geta clogs + tabi socks
  for (const sx of [-0.012, 0.012]) {
    const geta = new Mesh(new BoxGeometry(0.012, 0.010, 0.024), mats.darkWood);
    geta.position.set(sx, 0.005, sx > 0 ? -0.010 : 0.010);
    walker.add(geta);
  }
  // Softly rounded tapered kimono skirt, draped shoulders, rounded sleeves & otaiko obi bow!
  const skirt = new Mesh(new CylinderGeometry(0.022, 0.032, 0.108, 14), mats.kimono);
  skirt.position.y = 0.062;
  const torso = new Mesh(new CylinderGeometry(0.021, 0.023, 0.060, 14), mats.kimono);
  torso.position.y = 0.136;
  const shoulders = new Mesh(new SphereGeometry(0.024, 12, 10), mats.kimono);
  shoulders.scale.set(1.22, 0.62, 0.92);
  shoulders.position.y = 0.160;
  const obi = new Mesh(new CylinderGeometry(0.026, 0.0275, 0.026, 14), mats.obi);
  obi.position.y = 0.114;
  const obiKnot = new Mesh(new SphereGeometry(0.018, 12, 10), mats.obi);
  obiKnot.scale.set(1.05, 0.96, 0.65);
  obiKnot.position.set(0, 0.118, 0.026);
  const sleeveL = new Mesh(new SphereGeometry(0.015, 10, 8), mats.kimono);
  sleeveL.scale.set(0.75, 1.85, 0.95);
  sleeveL.position.set(-0.025, 0.132, 0.002);
  sleeveL.rotation.z = 0.18;
  const sleeveR = sleeveL.clone();
  sleeveR.position.x = 0.025;
  sleeveR.rotation.z = -0.18;

  // Neck, graceful head & traditional Japanese chignon hair bun (日本髪)
  const neck = new Mesh(new CylinderGeometry(0.008, 0.010, 0.016, 8), mats.skin);
  neck.position.y = 0.172;
  const head = new Mesh(new SphereGeometry(0.018, 12, 10), mats.hair);
  head.position.y = 0.192;
  const bun = new Mesh(new SphereGeometry(0.011, 10, 8), mats.hair);
  bun.position.set(0, 0.196, 0.016);

  // Tilted 28-ribbed vermilion oiled-paper wagasa umbrella (seamless ConeGeometry UV radial ribs!)
  const umbrella = new Group();
  umbrella.position.set(0.010, 0.176, -0.006);
  umbrella.rotation.set(0.22, 0.15, -0.20);
  const handle = new Mesh(new CylinderGeometry(0.0028, 0.0032, 0.105, 7), mats.darkWood);
  handle.position.y = 0.026;
  const canopy = new Mesh(new ConeGeometry(0.098, 0.044, 28, 1, true), mats.wagasa);
  canopy.position.y = 0.068;
  const finial = new Mesh(new CylinderGeometry(0.0035, 0.0055, 0.012, 8), mats.darkWood);
  finial.position.y = 0.092;
  umbrella.add(handle, canopy, finial);

  walker.add(skirt, torso, shoulders, obi, obiKnot, sleeveL, sleeveR, neck, head, bun, umbrella);
  root.add(walker);

  // === CHARMING LITTLE KYOTO ALLEY CAT TROTTING BESIDE FOOTPRINTS ===
  const cat = new Group();
  cat.position.set(0.14, 0, 0.14);
  cat.rotation.y = -0.45;
  const catBody = new Mesh(new SphereGeometry(0.024, 10, 8), mats.cat);
  catBody.scale.set(0.85, 0.85, 1.55);
  catBody.position.set(0, 0.026, 0);
  const catHead = new Mesh(new SphereGeometry(0.018, 10, 8), mats.cat);
  catHead.position.set(0, 0.042, -0.032);
  for (const sx of [-0.009, 0.009]) {
    const ear = new Mesh(new ConeGeometry(0.0065, 0.014, 4), mats.cat);
    ear.position.set(sx, 0.058, -0.032);
    cat.add(ear);
  }
  for (const [lx, lz] of [[-0.011, -0.020], [0.011, -0.020], [-0.011, 0.020], [0.011, 0.020]]) {
    const leg = new Mesh(new CylinderGeometry(0.0045, 0.004, 0.024, 6), mats.cat);
    leg.position.set(lx, 0.012, lz);
    cat.add(leg);
  }
  const catTail = new Mesh(new CylinderGeometry(0.0035, 0.005, 0.052, 6), mats.cat);
  catTail.position.set(0, 0.046, 0.038);
  catTail.rotation.x = 0.62;
  cat.add(catBody, catHead, catTail);
  root.add(cat);

  const setLights = (on) => {
    lightsOn = Boolean(on);
    mats.ground.uniforms.uMap.value = lightsOn ? groundLitTex : groundDimTex;
    mats.andon.uniforms.uMap.value = lightsOn ? andonLitTex : andonDimTex;
  };

  return {
    group: root,
    toggleLights: () => setLights(!lightsOn),
    setLights,
    dispose: () => { for (const t of textures) t.dispose(); },
  };
}
