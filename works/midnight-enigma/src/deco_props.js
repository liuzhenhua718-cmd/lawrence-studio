import * as THREE from '../vendor/three.module.js';
import { createLampGlowMaterial } from './shaders.js';

/**
 * High-Craft 1936 Dark Deco 3D Architectural Prop Library
 * Brings unmistakable Chrysler / Metropolis / Gatsby Dark Deco richness to every Act:
 * - Vertical Illuminated Art Deco Blade Signs ("HOTEL METROPOLIS", "CLUB NOIR")
 * - Overhead Stepped Art Deco Elevated Train Bridge + Moving Illuminated 1936 Streamlined Train
 * - Sculpted Gilded Art Deco Sunburst Arches & Transoms
 * - Multi-Tiered Art Deco Waterfall Chandeliers
 * - Grand Stage Piano Silhouette & 1936 Chrome Ribbon Microphone
 */

function makeBladeSignTexture(lines, { bg = '#120E14', accent = '#8A222C', gold = '#E4C078' } = {}) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 768;
  const ctx = c.getContext('2d');

  // Deep obsidian-crimson enamel backing
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 768);

  // Stepped Art Deco gilded border frame
  ctx.strokeStyle = gold;
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 224, 736);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 200, 712);

  // Top & Bottom Art Deco Chevron Crown Ornament
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  for (let k = 0; k < 3; k++) {
    const y = 52 + k * 16;
    ctx.beginPath();
    ctx.moveTo(48 + k * 14, y + 18);
    ctx.lineTo(128, y);
    ctx.lineTo(208 - k * 14, y + 18);
    ctx.stroke();
  }

  // Stacked vertical glowing 1936 Art Deco letters
  const chars = lines.split('');
  const startY = 135;
  const stepY = Math.min(54, (570) / Math.max(chars.length, 1));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "Cinzel", Georgia, serif';

  chars.forEach((ch, idx) => {
    const cy = startY + idx * stepY;
    // Soft warm inner glow behind each letter
    ctx.fillStyle = 'rgba(228, 184, 102, 0.28)';
    ctx.fillText(ch, 128, cy + 2);
    ctx.fillStyle = '#F6E2B3';
    ctx.fillText(ch, 128, cy);
  });

  // Bottom crimson diamond emblem
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(128, 692);
  ctx.lineTo(154, 714);
  ctx.lineTo(128, 736);
  ctx.lineTo(102, 714);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Vertical Illuminated 1936 Art Deco Blade Sign protruding from Manhattan skyscrapers
 */
export function createArtDecoBladeSign(title, {
  side = 'right', // 'left' | 'right'
  accent = '#8A222C',
  glowColor = '#E2B464',
  height = 5.4,
} = {}) {
  const group = new THREE.Group();
  const width = height * 0.28;
  const tex = makeBladeSignTexture(title, { accent });

  const ironMat = new THREE.MeshBasicMaterial({ color: '#0B0F18' });
  const brassMat = new THREE.MeshBasicMaterial({ color: '#5E4B2C' });
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color('#BFA984') });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.18), [
    ironMat,
    ironMat,
    ironMat,
    ironMat,
    faceMat,
    faceMat,
  ]);
  group.add(body);

  // Sleek Dark Deco Spire Finial on Top & Bottom of Blade Sign
  const spireTop = new THREE.Mesh(new THREE.ConeGeometry(width * 0.24, 0.58, 4), brassMat);
  spireTop.position.y = height * 0.5 + 0.28;
  spireTop.rotation.y = Math.PI / 4;
  const spireBot = new THREE.Mesh(new THREE.ConeGeometry(width * 0.20, 0.48, 4), brassMat);
  spireBot.position.y = -height * 0.5 - 0.22;
  spireBot.rotation.z = Math.PI;
  spireBot.rotation.y = Math.PI / 4;
  group.add(spireTop, spireBot);

  // Iron mounting struts into the building wall
  const dir = side === 'right' ? 1 : -1;
  [-height * 0.32, height * 0.32].forEach((sy) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), ironMat);
    strut.position.set(dir * (width * 0.5 + 0.5), sy, 0);
    group.add(strut);
  });

  // Restrained warm tungsten/crimson sign halo
  const haloMat = createLampGlowMaterial(glowColor, 0.24);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(width * 2.4, height * 1.1), haloMat);
  halo.position.z = 0.14;
  halo.renderOrder = 6;
  group.add(halo);

  return { group, faceMat, haloMat };
}

/**
 * Iconic Dark Deco Overhead Stepped Art Deco Elevated Train Bridge + Moving 1936 Streamlined Train!
 */
export function createElevatedDecoBridge({ span = 12.2 } = {}) {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshBasicMaterial({ color: '#0A101C' });
  const steelShade = new THREE.MeshBasicMaterial({ color: '#121B2B' });
  const brassMat = new THREE.MeshBasicMaterial({ color: '#645132' });
  const crimsonMat = new THREE.MeshBasicMaterial({ color: '#6E1E26' });

  // Sleek Riveted Dark Steel Bridge Deck Girder (No bright beige bottom!)
  const girder = new THREE.Mesh(new THREE.BoxGeometry(span, 0.88, 1.1), steelMat);
  group.add(girder);

  // Thin Restrained Gilded Deco Pinstripes
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(span, 0.045, 1.16), brassMat);
  trimTop.position.y = 0.44;
  const trimBot = new THREE.Mesh(new THREE.BoxGeometry(span, 0.045, 1.16), brassMat);
  trimBot.position.y = -0.44;
  group.add(trimTop, trimBot);

  // Stepped Art Deco Center Keystone Medallion Clock
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, 1.24), steelMat);
  const keyBrass = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.08, 1.28), brassMat);
  const keyCore = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.92, 1.32), steelShade);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshBasicMaterial({ color: '#D4AF6A' })
  );
  clockFace.position.set(0, 0, 0.68);
  const clockRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 24), crimsonMat);
  clockRing.position.set(0, 0, 0.69);
  group.add(keystone, keyBrass, keyCore, clockFace, clockRing);

  // Subtle Dark Steel Stepped Arch Brackets anchoring to Skyscrapers
  [-span * 0.42, span * 0.42].forEach((bx) => {
    const dir = bx < 0 ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.15 - k * 0.28, 0.42, 1.0), steelMat);
      step.position.set(bx + dir * k * 0.18, -0.62 - k * 0.38, 0);
      group.add(step);
    }
  });

  // Glowing Illuminated 1936 Art Deco Elevated Train gliding silently across the bridge!
  const trainGroup = new THREE.Group();
  trainGroup.position.set(0, 0.84, 0);
  const carCount = 3;
  for (let c = 0; c < carCount; c++) {
    const cx = (c - 1) * 3.35;
    const carBody = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.86, 0.78), new THREE.MeshBasicMaterial({ color: '#0E1522' }));
    carBody.position.x = cx;
    trainGroup.add(carBody);

    for (let w = -3; w <= 3; w++) {
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(0.26, 0.30),
        new THREE.MeshBasicMaterial({ color: '#E8C276' })
      );
      win.position.set(cx + w * 0.38, 0.06, 0.40);
      trainGroup.add(win);
    }
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 0.05), crimsonMat);
    stripe.position.set(cx, -0.18, 0.40);
    trainGroup.add(stripe);
  }
  group.add(trainGroup);

  const clockGlowMat = createLampGlowMaterial('#DFB468', 0.30);
  const clockGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), clockGlowMat);
  clockGlow.position.set(0, 0, 0.78);
  clockGlow.renderOrder = 6;
  group.add(clockGlow);

  return { group, trainGroup, clockGlowMat };
}

/**
 * Multi-Tiered Gilded Art Deco Waterfall Chandelier (Act IV Cathedral Opulence)
 */
export function createDecoChandelier({ scale = 1.0, pbr = true } = {}) {
  const group = new THREE.Group();
  const brass = pbr
    ? new THREE.MeshStandardMaterial({ color: '#D8B36D', metalness: 0.90, roughness: 0.22 })
    : new THREE.MeshBasicMaterial({ color: '#C5A36C' });
  const crystal = new THREE.MeshBasicMaterial({ color: '#F5DEA8', transparent: true, opacity: 0.78 });

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 10), brass);
  rod.position.y = 0.95;
  group.add(rod);

  // 4 Stepped Concentric Crystal & Brass Waterfall Tiers
  const tiers = [
    [1.65, 0.34, 0.0, 20],
    [1.22, 0.42, -0.34, 16],
    [0.82, 0.48, -0.72, 12],
    [0.42, 0.44, -1.08, 8],
  ];
  tiers.forEach(([rad, h, yPos, fins]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.034, 10, 32), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = yPos;
    group.add(ring);

    for (let i = 0; i < fins; i++) {
      const a = (i / fins) * Math.PI * 2;
      const rodFin = new THREE.Mesh(new THREE.BoxGeometry(0.038, h, 0.038), i % 2 === 0 ? crystal : brass);
      rodFin.position.set(Math.cos(a) * rad, yPos - h * 0.45, Math.sin(a) * rad);
      group.add(rodFin);
    }
  });

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 6), brass);
  finial.position.y = -1.52;
  finial.rotation.x = Math.PI;
  group.add(finial);

  const glowMat = createLampGlowMaterial('#F0C87A', 0.68);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.8), glowMat);
  glow.position.y = -0.55;
  glow.renderOrder = 6;
  group.add(glow);

  group.scale.setScalar(scale);
  return { group, glowMat };
}

/**
 * Iconic 1936 Jazz Stage Silhouette Props: Lacquered Grand Piano + Chrome Ribbon Microphone
 */
export function createStageJazzProps() {
  const group = new THREE.Group();
  const obsidian = new THREE.MeshStandardMaterial({ color: '#0C101A', metalness: 0.42, roughness: 0.16 });
  const brass = new THREE.MeshStandardMaterial({ color: '#D2AC68', metalness: 0.90, roughness: 0.22 });
  const ivory = new THREE.MeshStandardMaterial({ color: '#E8DEC8', roughness: 0.4 });

  // Sculpted 1936 Grand Piano on Stage Left
  const piano = new THREE.Group();
  piano.position.set(-2.95, 0, -0.35);
  piano.rotation.y = 0.42;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 1.35), obsidian);
  body.position.y = 0.88;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.04, 1.30), obsidian);
  lid.position.set(0, 1.34, -0.18);
  lid.rotation.x = 0.44;
  const lidProp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 8), brass);
  lidProp.position.set(0.55, 1.24, 0.28);
  lidProp.rotation.x = -0.25;
  const keys = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.24), ivory);
  keys.position.set(0, 0.82, 0.68);
  [[-0.72, 0.52], [0.72, 0.52], [0, -0.52]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.028, 0.74, 10), obsidian);
    leg.position.set(lx, 0.37, lz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.08, 10), brass);
    foot.position.set(lx, 0.04, lz);
    piano.add(leg, foot);
  });
  piano.add(body, lid, lidProp, keys);
  group.add(piano);

  // Vintage 1936 Art Deco Chrome & Brass Ribbon Microphone Stand on Stage Right
  const mic = new THREE.Group();
  mic.position.set(2.35, 0, 0.65);
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.04, 20), brass);
  micBase.position.y = 0.02;
  const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.48, 10), brass);
  micPole.position.y = 0.76;
  const micHead = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16), brass);
  micHead.position.y = 1.54;
  const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 20), brass);
  micRing.position.y = 1.54;
  mic.add(micBase, micPole, micHead, micRing);
  group.add(mic);

  return group;
}

/**
 * Art Deco Sunburst Fan Archway (used in Act I Window Transom & Act III Crimson Door Portal)
 */
export function createSunburstTransom({ width = 4.0, height = 0.9, rays = 9, color = '#B89252' } = {}) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color });

  const baseBar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.08), mat);
  group.add(baseBar);

  for (let i = 0; i < rays; i++) {
    const t = rays === 1 ? 0 : (i / (rays - 1)) * 2 - 1;
    const ang = t * 1.18;
    const len = height * (1.0 - Math.abs(t) * 0.22);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.032, len, 0.06), mat);
    bar.position.set(Math.sin(ang) * (len * 0.5), Math.cos(ang) * (len * 0.5), 0);
    bar.rotation.z = -ang;
    group.add(bar);
  }

  // Concentric stepped half-ring binding the sunburst rays
  const ring = new THREE.Mesh(new THREE.TorusGeometry(height * 0.56, 0.026, 8, 24, Math.PI), mat);
  group.add(ring);

  return group;
}
