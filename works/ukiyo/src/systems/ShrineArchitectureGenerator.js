import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, ConeGeometry,
  CylinderGeometry, DoubleSide, EdgesGeometry, Float32BufferAttribute, Group, InstancedMesh,
  LineSegments, Matrix4, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, RepeatWrapping,
  SRGBColorSpace, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, TubeGeometry,
  Vector3,
} from 'three';
import { createSumiLineMaterial } from './WoodblockMaterial.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';

const MAX_LANTERNS = 8;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(canvas, { repeatX = 1, repeatY = 1, anisotropy = 4 } = {}) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function addInkEdges(mesh, thresh, mat) {
  const ls = new LineSegments(new EdgesGeometry(mesh.geometry, thresh), mat);
  ls.position.copy(mesh.position);
  ls.rotation.copy(mesh.rotation);
  ls.scale.copy(mesh.scale);
  return ls;
}

// ============================================================================
// PROCEDURAL HAND-PAINTED ARCHITECTURAL TEXTURES (ZERO EXTERNAL ASSETS)
// ============================================================================

/**
 * 1024x1024 Deep Charcoal-Indigo Japanese Hon-Kawara (本瓦葺き) Roof Tile Atlas:
 * Layered semicircular cylindrical ribs, overlapping flat pan tiles, moonlight ridge sheen,
 * dark course under-shadows, and subtle mountain lichen patina.
 */
function paintShrineKawaraTexture(seed = 7101) {
  const rng = mulberry32(seed);
  const [c, ctx] = makeCanvas(1024, 1024);

  const bg = ctx.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0.0, '#2a3748');
  bg.addColorStop(0.45, '#1b2636');
  bg.addColorStop(1.0, '#101824');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  const cols = 32;
  const rows = 26;
  const colW = 1024 / cols;
  const rowH = 1024 / rows;

  // Overlapping flat pan tiles (平瓦) with subtle hand-painted tone variation per tile
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    for (let col = 0; col < cols; col++) {
      const x0 = col * colW;
      const v = (rng() - 0.5) * 16;
      const rC = Math.max(12, Math.min(68, 28 + v));
      const gC = Math.max(18, Math.min(82, 39 + v));
      const bC = Math.max(26, Math.min(102, 54 + v));
      ctx.fillStyle = `rgb(${rC | 0},${gC | 0},${bC | 0})`;
      ctx.fillRect(x0 + 1, y0 + 1, colW - 2, rowH - 2);

      // Subtle moonlit silver-blue top glaze catch on each individual tile course
      const tg = ctx.createLinearGradient(x0, y0, x0, y0 + rowH);
      tg.addColorStop(0.0, 'rgba(176, 198, 224, 0.22)');
      tg.addColorStop(0.28, 'rgba(110, 134, 162, 0.06)');
      tg.addColorStop(0.78, 'rgba(6, 10, 18, 0.16)');
      tg.addColorStop(1.0, 'rgba(4, 7, 14, 0.72)');
      ctx.fillStyle = tg;
      ctx.fillRect(x0, y0, colW, rowH);
    }
    // Crisp horizontal overlap shadow lip
    ctx.fillStyle = 'rgba(5, 8, 15, 0.78)';
    ctx.fillRect(0, y0 + rowH - 3, 1024, 3);
    ctx.fillStyle = 'rgba(192, 212, 236, 0.16)';
    ctx.fillRect(0, y0, 1024, 1.5);
  }

  // Raised vertical cylindrical cover-tile ribs (丸瓦) with dark ink trough & silver-moon crest
  for (let col = 0; col <= cols; col++) {
    const cx = col * colW;
    const ribW = colW * 0.34;
    const rg = ctx.createLinearGradient(cx - ribW, 0, cx + ribW, 0);
    rg.addColorStop(0.0, 'rgba(4, 7, 13, 0.85)');
    rg.addColorStop(0.26, 'rgba(34, 48, 66, 0.92)');
    rg.addColorStop(0.50, 'rgba(148, 174, 204, 0.52)');
    rg.addColorStop(0.76, 'rgba(20, 29, 42, 0.90)');
    rg.addColorStop(1.0, 'rgba(4, 7, 13, 0.88)');
    ctx.fillStyle = rg;
    ctx.fillRect(cx - ribW, 0, ribW * 2, 1024);

    // Individual rib joints per row
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = 'rgba(5, 8, 14, 0.72)';
      ctx.fillRect(cx - ribW, r * rowH + rowH - 3.5, ribW * 2, 2.5);
    }
  }

  // Hand-painted subtle mountain moss/weathering dust along upper eaves & crevices
  for (let i = 0; i < 45; i++) {
    const x = rng() * 1024;
    const y = rng() * 1024;
    const rad = 14 + rng() * 34;
    ctx.fillStyle = rng() > 0.4 ? 'rgba(22, 42, 40, 0.18)' : 'rgba(6, 10, 18, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 0.45, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 512x512 Aged Deep Cinnabar-Vermilion Lacquered Hinoki Wood (深朱砂红漆木 — ZERO bright orange plastic!).
 */
function paintWeatheredCinnabarTexture(seed = 7102) {
  const rng = mulberry32(seed);
  const [c, ctx] = makeCanvas(512, 512);

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#741e19');
  g.addColorStop(0.22, '#9a2a21');
  g.addColorStop(0.65, '#86231c');
  g.addColorStop(1.0, '#4f1512');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Fine vertical cedar wood grain fibers
  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const w = 0.8 + rng() * 2.4;
    ctx.strokeStyle = i % 4 === 0
      ? 'rgba(176, 66, 44, 0.18)'
      : i % 3 === 0
        ? 'rgba(28, 8, 8, 0.42)'
        : 'rgba(54, 15, 13, 0.30)';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 8, 170, x + (rng() - 0.5) * 8, 340, x + (rng() - 0.5) * 6, 512);
    ctx.stroke();
  }

  // Subtle horizontal joint weathering & aged lacquer wear patches
  for (let i = 0; i < 24; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rw = 8 + rng() * 26;
    const rh = 24 + rng() * 72;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(34, 12, 12, 0.24)' : 'rgba(138, 54, 38, 0.16)';
    ctx.fillRect(x, y, rw, rh);
  }

  // Darkened moisture patina at base & top beam shadow line
  const topShadow = ctx.createLinearGradient(0, 0, 0, 74);
  topShadow.addColorStop(0, 'rgba(14, 6, 8, 0.56)');
  topShadow.addColorStop(1, 'rgba(14, 6, 8, 0.0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, 512, 74);

  const botShadow = ctx.createLinearGradient(0, 420, 0, 512);
  botShadow.addColorStop(0, 'rgba(16, 10, 12, 0.0)');
  botShadow.addColorStop(1, 'rgba(14, 10, 14, 0.62)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(0, 420, 512, 92);

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 512x512 Aged Hinoki Cypress Timber & Veranda Decking Texture (古桧木结构与木廊).
 */
function paintAgedHinokiTexture(seed = 7103) {
  const rng = mulberry32(seed);
  const [c, ctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#3c2b23';
  ctx.fillRect(0, 0, 512, 512);

  const planks = 12;
  const pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const x0 = i * pw;
    const tone = (rng() - 0.5) * 14;
    ctx.fillStyle = `rgb(${(62 + tone) | 0}, ${(44 + tone * 0.8) | 0}, ${(36 + tone * 0.7) | 0})`;
    ctx.fillRect(x0, 0, pw, 512);

    // Individual grain lines inside each plank
    for (let k = 0; k < 14; k++) {
      const gx = x0 + rng() * pw;
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(96, 74, 58, 0.20)' : 'rgba(18, 12, 10, 0.42)';
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + (rng() - 0.5) * 4, 512);
      ctx.stroke();
    }
    // Crisp dark ink plank seam
    ctx.fillStyle = 'rgba(10, 8, 9, 0.78)';
    ctx.fillRect(x0, 0, 2.2, 512);
    ctx.fillStyle = 'rgba(128, 108, 92, 0.12)';
    ctx.fillRect(x0 + 2.2, 0, 1.2, 512);
  }

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 512x512 Irregular Polygonal Mountain Ishigaki Granite Masonry (古朴石垣台基).
 */
function paintIshigakiMasonryTexture(seed = 7104) {
  const rng = mulberry32(seed);
  const [c, ctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#0d141e';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 9;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -18 + (r % 2) * 22;
    const y = r * rowH;
    while (x < 520) {
      const w = 44 + rng() * 58;
      const h = rowH - 3.5;
      const shade = (rng() - 0.5) * 24;
      const cr = Math.max(24, Math.min(115, 58 + shade));
      const cg = Math.max(32, Math.min(130, 72 + shade));
      const cb = Math.max(44, Math.min(148, 88 + shade));

      ctx.beginPath();
      ctx.moveTo(x + 3, y + 3 + (rng() - 0.5) * 4);
      ctx.lineTo(x + w - 3, y + 2 + (rng() - 0.5) * 4);
      ctx.lineTo(x + w - 1, y + h + (rng() - 0.5) * 3);
      ctx.lineTo(x + 1, y + h + (rng() - 0.5) * 3);
      ctx.closePath();

      const sg = ctx.createLinearGradient(x, y, x, y + h);
      sg.addColorStop(0.0, `rgb(${(cr + 16) | 0}, ${(cg + 18) | 0}, ${(cb + 20) | 0})`);
      sg.addColorStop(0.55, `rgb(${cr | 0}, ${cg | 0}, ${cb | 0})`);
      sg.addColorStop(1.0, `rgb(${(cr * 0.62) | 0}, ${(cg * 0.64) | 0}, ${(cb * 0.68) | 0})`);
      ctx.fillStyle = sg;
      ctx.fill();

      ctx.strokeStyle = 'rgba(6, 9, 15, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Micro cracks inside stone face
      if (rng() > 0.45) {
        ctx.strokeStyle = 'rgba(10, 14, 22, 0.48)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(x + w * (0.2 + rng() * 0.5), y + h * 0.2);
        ctx.lineTo(x + w * (0.25 + rng() * 0.5), y + h * 0.8);
        ctx.stroke();
      }

      // Damp dark forest moss tucked in mortar joints
      if (rng() > 0.42) {
        ctx.fillStyle = 'rgba(26, 52, 44, 0.52)';
        ctx.beginPath();
        ctx.ellipse(x + w * rng(), y + h, 8 + rng() * 14, 4 + rng() * 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      x += w + 1;
    }
  }

  // Deep eave/cap overhang ambient occlusion shadow along top edge
  const topAO = ctx.createLinearGradient(0, 0, 0, 68);
  topAO.addColorStop(0, 'rgba(6, 10, 18, 0.68)');
  topAO.addColorStop(1, 'rgba(6, 10, 18, 0.0)');
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, 512, 68);

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 512x512 Weathered Temple Lime Plaster & Cedar Paneling Wall Texture (漆喰壁 — ZERO flat white!).
 */
function paintShrinePlasterTexture(seed = 7105) {
  const rng = mulberry32(seed);
  const [c, ctx] = makeCanvas(512, 512);

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#4f5a67'); // Darkened under deep eaves
  g.addColorStop(0.28, '#8a949c');
  g.addColorStop(0.75, '#7e8891');
  g.addColorStop(1.0, '#5a636d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle hand-troweled painterly washes
  for (let i = 0; i < 65; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 18 + rng() * 56;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(182, 192, 198, 0.08)' : 'rgba(26, 36, 48, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine horizontal dark cedar wainscot panel lines along lower third
  ctx.fillStyle = '#33241d';
  ctx.fillRect(0, 360, 512, 152);
  for (let x = 0; x < 512; x += 28) {
    ctx.fillStyle = 'rgba(12, 8, 9, 0.65)';
    ctx.fillRect(x, 360, 2, 152);
  }
  ctx.fillStyle = '#241814';
  ctx.fillRect(0, 354, 512, 10);

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 512x512 Restrained Warm Shoji Paper with Internal Silhouette Depth & Fine Kumiko Lattice Shadow
 * (NO flat glowing yellow rectangle!).
 */
function paintShrineShojiTexture() {
  const [c, ctx] = makeCanvas(512, 512);

  // Deep muted warm shadow frame around edges, soft warm amber-candle core inside
  ctx.fillStyle = '#3a2214';
  ctx.fillRect(0, 0, 512, 512);

  const core = ctx.createRadialGradient(256, 286, 18, 256, 266, 270);
  core.addColorStop(0.00, '#f3bf6e');
  core.addColorStop(0.28, '#cf7d34');
  core.addColorStop(0.62, '#7d3f1d');
  core.addColorStop(1.00, '#2e1912');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle internal altar silhouette & hanging sacred mirror hint behind washi paper
  ctx.fillStyle = 'rgba(42, 18, 12, 0.34)';
  ctx.beginPath();
  ctx.arc(256, 224, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(210, 276, 92, 180);

  // Fine handmade washi fibers
  const rng = mulberry32(7106);
  for (let i = 0; i < 120; i++) {
    ctx.strokeStyle = 'rgba(255, 225, 170, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const x = rng() * 512;
    const y = rng() * 512;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 44, y + (rng() - 0.5) * 16);
    ctx.stroke();
  }

  // Crisp traditional Japanese Kumiko wooden mullion grid painted directly + reinforced by 3D bars
  ctx.fillStyle = '#211410';
  const vBars = 6;
  const hBars = 8;
  for (let i = 0; i <= vBars; i++) {
    const x = (i / vBars) * 512;
    ctx.fillRect(x - 5, 0, 10, 512);
  }
  for (let j = 0; j <= hBars; j++) {
    const y = (j / hBars) * 512;
    ctx.fillRect(0, y - 4, 512, 8);
  }
  // Heavier central door stile & lower kick panel (腰板)
  ctx.fillRect(246, 0, 20, 512);
  ctx.fillStyle = '#281915';
  ctx.fillRect(0, 412, 512, 100);
  ctx.fillStyle = '#150d0b';
  ctx.fillRect(0, 408, 512, 6);

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 512x512 Weathered Mountain Granite Flagstone Texture for Stone Steps (裂纹、苔藓、磨损边缘).
 */
function paintGraniteStepTexture(seed = 7107) {
  const rng = mulberry32(seed);
  const [c, ctx] = makeCanvas(512, 512);

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#5a6b7d');
  g.addColorStop(0.18, '#465667');
  g.addColorStop(0.82, '#344252');
  g.addColorStop(1.0, '#1f2936');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Granite mineral speckles & brush strokes
  for (let i = 0; i < 360; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 1.5 + rng() * 6.0;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(170, 190, 212, 0.14)' : 'rgba(10, 16, 24, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.7, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-drawn stone cracks & weathered chisel marks
  for (let i = 0; i < 18; i++) {
    const x0 = rng() * 512;
    const y0 = rng() * 512;
    ctx.strokeStyle = 'rgba(8, 12, 20, 0.65)';
    ctx.lineWidth = 1.2 + rng() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (rng() - 0.5) * 90, y0 + (rng() - 0.5) * 60);
    ctx.lineTo(x0 + (rng() - 0.5) * 140, y0 + (rng() - 0.5) * 90);
    ctx.stroke();
  }

  // Mossy corners & edges along step sides
  for (let i = 0; i < 24; i++) {
    const side = rng() > 0.5 ? rng() * 95 : 417 + rng() * 95;
    const y = rng() * 512;
    ctx.fillStyle = 'rgba(26, 56, 46, 0.50)';
    ctx.beginPath();
    ctx.ellipse(side, y, 10 + rng() * 22, 6 + rng() * 12, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Worn pale moonlit tread nose highlight + riser shadow
  ctx.fillStyle = 'rgba(195, 212, 232, 0.20)';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillStyle = 'rgba(6, 10, 16, 0.68)';
  ctx.fillRect(0, 492, 512, 20);

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 256x256 Dark Lacquer Shrine Plaque (扁額) with Muted Gold Trim & Calligraphic Brushwork.
 */
function paintToriiPlaqueTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#151214';
  ctx.fillRect(0, 0, 256, 256);

  // Weathered muted gold lacquer frame
  ctx.strokeStyle = '#a88648';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = '#5c4522';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 200, 200);

  // Stylized sacred kanji brushwork (楓月) in muted antique gold leaf
  ctx.strokeStyle = '#cba45c';
  // Authentic antique-gold leaf shrine calligraphy 「秋月」 (Autumn Moon)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 84px "Songti SC", "STSong", "Hiragino Mincho ProN", "Noto Serif JP", Georgia, serif';
  ctx.fillStyle = 'rgba(12, 8, 6, 0.72)';
  ctx.fillText('秋', 130, 96);
  ctx.fillText('月', 130, 186);
  ctx.fillStyle = '#e4c274';
  ctx.fillText('秋', 128, 94);
  ctx.fillText('月', 128, 184);

  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * 256x256 Aged Antique Gold / Bronze Architectural Craft Metalwork Texture (錺金具).
 */
function paintAntiqueGoldTexture() {
  const rng = mulberry32(7108);
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0.0, '#c8a45c');
  g.addColorStop(0.45, '#9d7a3d');
  g.addColorStop(1.0, '#5a4320');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(244, 218, 152, 0.16)' : 'rgba(32, 22, 10, 0.25)';
    ctx.fillRect(rng() * 256, rng() * 256, 8 + rng() * 28, 3 + rng() * 12);
  }
  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * Soft Ambient Occlusion Contact Shadow Texture for Plinths, Columns & Steps.
 */
function paintContactAOTexture() {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(4, 8, 16, 0.72)');
  g.addColorStop(0.58, 'rgba(5, 9, 18, 0.36)');
  g.addColorStop(1.0, 'rgba(5, 9, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return toTex(c, { repeatX: 1, repeatY: 1 });
}

/**
 * Restrained Warm Amber Lantern Halo (tight falloff — ZERO cyberpunk neon bloom!).
 */
function paintRestrainedLanternHalo() {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0.00, 'rgba(255, 226, 156, 0.68)');
  g.addColorStop(0.24, 'rgba(242, 154, 64, 0.32)');
  g.addColorStop(0.58, 'rgba(204, 92, 32, 0.09)');
  g.addColorStop(1.00, 'rgba(160, 56, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// ============================================================================
// THREE-LAYER CINEMATIC MOONLIT SHADER (Midnight Blue + Silver Moon + Local Warm Lantern)
// ============================================================================

export function createShrineMoonlitMaterial(baseHex, sharedUniforms, {
  map = null,
  moonRim = 0.28,
  lanternGain = 1.0,
  emissiveHex = 0x000000,
  emissiveStrength = 0.0,
  doubleSide = false,
  alphaTest = 0.0,
  aoTopDarken = 0.0,
} = {}) {
  const baseCol = new Vector3(
    ((baseHex >> 16) & 255) / 255,
    ((baseHex >> 8) & 255) / 255,
    (baseHex & 255) / 255
  );
  const emCol = new Vector3(
    ((emissiveHex >> 16) & 255) / 255,
    ((emissiveHex >> 8) & 255) / 255,
    (emissiveHex & 255) / 255
  );
  return new ShaderMaterial({
    side: doubleSide ? DoubleSide : undefined,
    alphaTest,
    uniforms: {
      uBase: { value: baseCol },
      uEmissive: { value: emCol },
      uEmissiveStrength: { value: emissiveStrength },
      uMap: { value: map },
      uHasMap: { value: map ? 1.0 : 0.0 },
      uMoonRim: { value: moonRim },
      uLanternGain: { value: lanternGain },
      uAoTopDarken: { value: aoTopDarken },
      uLanterns: sharedUniforms.uLanterns,
      uMoonDir: sharedUniforms.uMoonDir,
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorld, vNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uBase, uEmissive, uMoonDir;
      uniform float uHasMap, uMoonRim, uLanternGain, uEmissiveStrength, uAoTopDarken;
      uniform sampler2D uMap;
      uniform vec4 uLanterns[${MAX_LANTERNS}];
      varying vec2 vUv;
      varying vec3 vWorld, vNormal;
      ${glslNoise}

      void main() {
        vec4 tex = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(1.0);
        if (tex.a < ${alphaTest > 0 ? alphaTest.toFixed(2) : '0.01'}) discard;
        vec3 albedo = uBase * tex.rgb;
        vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);

        // Layer 1: Unified deep midnight-blue ambient shadow preserving mountain forest depth
        float ndl = dot(n, normalize(uMoonDir));
        float lit = smoothstep(-0.28, 0.80, ndl);
        vec3 deepMidnight = albedo * vec3(0.28, 0.37, 0.56) + vec3(0.008, 0.016, 0.032);
        vec3 moonLit      = albedo * vec3(1.02, 1.07, 1.18);
        vec3 col = mix(deepMidnight, moonLit, lit);

        // Optional under-eave top darkening occlusion for recessed walls/pillars
        if (uAoTopDarken > 0.01) {
          col *= mix(1.0, 0.52, smoothstep(0.62, 1.0, vUv.y) * uAoTopDarken);
        }

        // Layer 2: Crisp cool silver-white directional moonlight rim on roof crests, stone edges & eaves
        float topCatch = smoothstep(0.40, 0.94, n.y) * smoothstep(0.02, 0.82, ndl);
        float fresnel = 1.0 - max(0.0, dot(n, normalize(cameraPosition - vWorld)));
        float rim = pow(fresnel, 1.65) * smoothstep(0.08, 0.85, ndl);
        col += vec3(0.76, 0.86, 0.98) * (topCatch * 0.46 + rim * 0.62) * uMoonRim;

        // Layer 3: Strictly localized warm golden lantern light (tight falloff — ZERO wide yellow wash!)
        for (int i = 0; i < ${MAX_LANTERNS}; i++) {
          vec4 L = uLanterns[i];
          if (L.w <= 0.01) continue;
          vec3 toL = vec3(L.x, L.z, L.y) - vWorld;
          float d2 = dot(toL, toL);
          float facing = 0.36 + 0.64 * max(0.0, dot(n, normalize(toL + 1e-4)));
          float glow = exp(-d2 / 0.013) * facing * L.w * uLanternGain;
          col += (albedo * vec3(1.38, 0.72, 0.24) + vec3(0.18, 0.08, 0.02)) * glow;
        }

        col += uEmissive * tex.rgb * uEmissiveStrength;
        col *= 1.0 + (hash21(floor(vWorld.xz * 780.0)) - 0.5) * 0.04;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createShrineArchMaterials(sharedUniforms, rockTex, singleLeafTex) {
  const kawaraTex = paintShrineKawaraTexture(7101);
  const cinnabarTex = paintWeatheredCinnabarTexture(7102);
  const hinokiTex = paintAgedHinokiTexture(7103);
  const ishigakiTex = paintIshigakiMasonryTexture(7104);
  const plasterTex = paintShrinePlasterTexture(7105);
  const shojiTex = paintShrineShojiTexture();
  const stepTex = paintGraniteStepTexture(7107);
  const plaqueTex = paintToriiPlaqueTexture();
  const goldTex = paintAntiqueGoldTexture();
  const aoTex = paintContactAOTexture();
  const haloTex = paintRestrainedLanternHalo();

  const textures = [
    kawaraTex, cinnabarTex, hinokiTex, ishigakiTex, plasterTex,
    shojiTex, stepTex, plaqueTex, goldTex, aoTex, haloTex,
  ];

  const aoMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uMap: { value: aoTex } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; void main() { gl_FragColor = texture2D(uMap, vUv); }`,
  });

  const materials = {
    kawara: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: kawaraTex, moonRim: 0.54, lanternGain: 0.45, doubleSide: true }),
    ridgeDark: createShrineMoonlitMaterial(0x1b2432, sharedUniforms, { map: kawaraTex, moonRim: 0.62, lanternGain: 0.40 }),
    cinnabar: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: cinnabarTex, moonRim: 0.28, lanternGain: 1.35, aoTopDarken: 0.35 }),
    cinnabarDark: createShrineMoonlitMaterial(0xc8b4ae, sharedUniforms, { map: cinnabarTex, moonRim: 0.22, lanternGain: 1.15 }),
    hinoki: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: hinokiTex, moonRim: 0.24, lanternGain: 1.15 }),
    hinokiDark: createShrineMoonlitMaterial(0x786862, sharedUniforms, { map: hinokiTex, moonRim: 0.20, lanternGain: 0.95 }),
    ishigaki: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: ishigakiTex, moonRim: 0.36, lanternGain: 1.05 }),
    plaster: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: plasterTex, moonRim: 0.22, lanternGain: 0.85, aoTopDarken: 0.72 }),
    shoji: createShrineMoonlitMaterial(0xc88a4a, sharedUniforms, {
      map: shojiTex, moonRim: 0.06, lanternGain: 0.45, emissiveHex: 0xd67c2c, emissiveStrength: 0.52,
    }),
    lanternPaperLit: createShrineMoonlitMaterial(0xffd284, sharedUniforms, {
      map: shojiTex, moonRim: 0.05, lanternGain: 0.2, emissiveHex: 0xf4a03c, emissiveStrength: 0.82,
    }),
    lanternPaperOff: createShrineMoonlitMaterial(0x3a4858, sharedUniforms, {
      map: shojiTex, moonRim: 0.16, lanternGain: 0.5,
    }),
    goldCraft: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: goldTex, moonRim: 0.58, lanternGain: 1.25 }),
    stepStone: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: stepTex, moonRim: 0.44, lanternGain: 1.40 }),
    stepStoneDark: createShrineMoonlitMaterial(0x7a8896, sharedUniforms, { map: stepTex, moonRim: 0.36, lanternGain: 1.35 }),
    rock: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: rockTex, moonRim: 0.38, lanternGain: 0.95 }),
    plaque: createShrineMoonlitMaterial(0xffffff, sharedUniforms, { map: plaqueTex, moonRim: 0.34, lanternGain: 1.10 }),
    shideWhite: createShrineMoonlitMaterial(0xdbe3ee, sharedUniforms, { moonRim: 0.45, lanternGain: 1.15, doubleSide: true }),
    ropeStraw: createShrineMoonlitMaterial(0x7c6848, sharedUniforms, { map: hinokiTex, moonRim: 0.22, lanternGain: 1.0 }),
    fallenLeaf: createShrineMoonlitMaterial(0xffffff, sharedUniforms, {
      map: singleLeafTex, moonRim: 0.16, lanternGain: 1.05, doubleSide: true, alphaTest: 0.38,
    }),
    inkLine: createSumiLineMaterial(0.46, 0x070c14),
    aoMat,
    haloTex,
    textures,
  };
  return materials;
}

// ============================================================================
// SCULPTED CURVED IRIMOYA / NAGARE-ZUKURI JAPANESE ROOF BUILDER
// ============================================================================

/**
 * Evaluates true Japanese shrine roof curvature (反り Sori):
 * Concave sweeping fall from main ridge down to gently upturned eaves corners.
 */
function shrineRoofHeight(uX, uZ, ridgeHalfU, height) {
  // uX in [-1, 1] along width, uZ in [-1, 1] along depth
  const az = Math.abs(uZ);
  const ax = Math.abs(uX);
  // Concave slope profile along Z (steep near ridge, flaring gracefully outward at eaves)
  const slopeZ = Math.pow(1.0 - Math.min(1.0, az), 1.48);
  // Irimoya hip taper outside the upper gable ridge span
  const hipExcess = Math.max(0, (ax - ridgeHalfU) / Math.max(0.001, 1.0 - ridgeHalfU));
  const hipDrop = Math.pow(hipExcess, 1.55) * (0.34 + 0.66 * (1.0 - az));
  const baseY = Math.max(0, slopeZ - hipDrop * 0.72) * height;
  // Classic Japanese upturned corner sweep (隅反り Sumi-zori)
  const cornerCurl = Math.pow(ax, 2.6) * Math.pow(az, 1.8) * height * 0.24
    + Math.pow(ax, 3.0) * height * 0.085;
  return baseY + cornerCurl;
}

function makeCurvedJapaneseRoofGeo(width, depth, height, thick, ridgeRatio = 0.56, segX = 32, segZ = 18) {
  const geo = new BoxGeometry(width, thick, depth, segX, 1, segZ);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const uX = x / hw;
    const uZ = z / hd;
    const dy = shrineRoofHeight(uX, uZ, ridgeRatio, height);
    pos.setY(i, y + dy);
    // Clean tile-aligned UVs running parallel to roof slope so kawara courses follow the slope
    uv.setXY(i, (uX * 0.5 + 0.5) * 1.45, Math.abs(uZ) * 1.10);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved projecting front shrine portico canopy (向拝 Kohai — signature Japanese Nagare-zukuri feature!).
 */
function makeKohaiCanopyGeo(width, depth, dropH, thick = 0.0045, segX = 18, segZ = 10) {
  const geo = new BoxGeometry(width, thick, depth, segX, 1, segZ);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const uX = x / hw;
    const tZ = (z + hd) / depth; // 0 at back (attaches to main eave), 1 at front projecting edge
    const curveDrop = Math.pow(tZ, 1.32) * dropH;
    const eaveLift = Math.pow(Math.abs(uX), 2.6) * tZ * 0.009 + Math.pow(tZ, 3.0) * 0.004;
    pos.setY(i, y - curveDrop + eaveLift);
    uv.setXY(i, (uX * 0.5 + 0.5) * 0.72, tZ * 0.55);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Folded Zigzag Sacred Shinto Paper Streamer (紙垂 Shide).
 */
function makeShideGroup(materials, scale = 1.0) {
  const g = new Group();
  const segs = [
    [0, -0.003, 0, 0.0032, 0.0042],
    [0.0012, -0.0065, 0.14, 0.0036, 0.0046],
    [-0.0010, -0.0102, -0.16, 0.0040, 0.0050],
    [0.0012, -0.0142, 0.12, 0.0034, 0.0046],
  ];
  for (const [x, y, rot, w, h] of segs) {
    const p = new Mesh(new PlaneGeometry(w * scale, h * scale), materials.shideWhite);
    p.position.set(x * scale, y * scale, 0);
    p.rotation.z = rot;
    g.add(p);
  }
  return g;
}

// ============================================================================
// 1. HIGH-PRECISION TRADITIONAL JAPANESE MOUNTAIN SHRINE (山間本殿 / 拝殿)
// ============================================================================

export function buildMountainShrine(materials, sharedUniforms) {
  const shrine = new Group();
  const shideList = [];
  const dummy = new Object3D();

  // --- A. Ground Contact Occlusion Shadow ---
  const aoPlinth = new Mesh(new PlaneGeometry(0.42, 0.30), materials.aoMat);
  aoPlinth.rotation.x = -Math.PI / 2;
  aoPlinth.position.set(0, 0.002, 0.01);
  shrine.add(aoPlinth);

  // --- B. Battered Stone Ishigaki Foundation Terrace (古朴石質台基) ---
  const plinthGeo = new BoxGeometry(0.320, 0.036, 0.205, 6, 2, 4);
  const pp = plinthGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const py = pp.getY(i);
    if (py > 0) {
      pp.setX(i, pp.getX(i) * 0.93);
      pp.setZ(i, pp.getZ(i) * 0.93);
    }
  }
  plinthGeo.computeVertexNormals();
  const plinth = new Mesh(plinthGeo, materials.ishigaki);
  plinth.position.y = 0.018;
  shrine.add(plinth, addInkEdges(plinth, 32, materials.inkLine));

  // Dressed cap stones (葛石) overhanging plinth rim
  const capStone = new Mesh(new BoxGeometry(0.306, 0.007, 0.194), materials.stepStone);
  capStone.position.y = 0.0385;
  shrine.add(capStone, addInkEdges(capStone, 32, materials.inkLine));

  // --- C. Raised Hinoki Veranda Deck (縁側) + Front Wooden Stairway (木階) ---
  const deckY = 0.048;
  const deck = new Mesh(new BoxGeometry(0.278, 0.011, 0.174), materials.hinoki);
  deck.position.y = deckY;
  shrine.add(deck, addInkEdges(deck, 34, materials.inkLine));

  // Under-veranda dark wooden support joists (床束)
  for (const jx of [-0.118, -0.060, 0.0, 0.060, 0.118]) {
    const post = new Mesh(new BoxGeometry(0.007, 0.012, 0.007), materials.hinokiDark);
    post.position.set(jx, 0.041, 0.078);
    shrine.add(post);
  }

  // Front wooden sanctuary entrance steps (木階, 4 steps + flanking stringers + gold-capped newels)
  const stairW = 0.078;
  for (let s = 0; s < 4; s++) {
    const t = s / 3;
    const tread = new Mesh(new BoxGeometry(stairW, 0.006, 0.013), materials.hinoki);
    tread.position.set(0, 0.013 + t * 0.032, 0.126 - t * 0.034);
    shrine.add(tread, addInkEdges(tread, 34, materials.inkLine));
  }
  for (const side of [-1, 1]) {
    const stringer = new Mesh(new BoxGeometry(0.008, 0.012, 0.056), materials.cinnabarDark);
    stringer.position.set(side * (stairW * 0.5 + 0.004), 0.032, 0.106);
    stringer.rotation.x = 0.56;
    shrine.add(stringer);
    // Stair-foot bronze giboshi post
    const newel = new Mesh(new CylinderGeometry(0.0032, 0.0038, 0.028, 8), materials.cinnabar);
    newel.position.set(side * (stairW * 0.5 + 0.006), 0.025, 0.130);
    const gib = new Mesh(new SphereGeometry(0.0044, 8, 6), materials.goldCraft);
    gib.scale.set(1, 1.35, 1);
    gib.position.set(side * (stairW * 0.5 + 0.006), 0.041, 0.130);
    shrine.add(newel, gib);
  }

  // --- D. Traditional Shinto Veranda Balustrade (高欄 Koran + 擬宝珠 Giboshi) ---
  const railH = 0.021;
  const railZFront = 0.083;
  const railZBack = -0.083;
  const railXSide = 0.135;
  // Front left & right railings leaving central stairway open
  for (const side of [-1, 1]) {
    const spanW = 0.094;
    const cx = side * (stairW * 0.5 + 0.006 + spanW * 0.5);
    for (const ry of [deckY + 0.010, deckY + railH]) {
      const bar = new Mesh(new BoxGeometry(spanW, 0.0036, 0.0042), materials.cinnabar);
      bar.position.set(cx, ry, railZFront);
      shrine.add(bar);
    }
    // Corner & stair-top giboshi posts
    for (const px of [side * (stairW * 0.5 + 0.006), side * railXSide]) {
      const p = new Mesh(new CylinderGeometry(0.0028, 0.0032, railH + 0.004, 7), materials.cinnabar);
      p.position.set(px, deckY + railH * 0.5 + 0.002, railZFront);
      const finial = new Mesh(new SphereGeometry(0.0038, 7, 6), materials.goldCraft);
      finial.scale.set(1, 1.32, 1);
      finial.position.set(px, deckY + railH + 0.0055, railZFront);
      shrine.add(p, finial);
    }
    // Side railings along left & right veranda edges
    for (const ry of [deckY + 0.010, deckY + railH]) {
      const sBar = new Mesh(new BoxGeometry(0.0042, 0.0036, 0.166), materials.cinnabar);
      sBar.position.set(side * railXSide, ry, 0);
      shrine.add(sBar);
    }
    const backCorner = new Mesh(new CylinderGeometry(0.0028, 0.0032, railH + 0.004, 7), materials.cinnabar);
    backCorner.position.set(side * railXSide, deckY + railH * 0.5 + 0.002, railZBack);
    const backFinial = new Mesh(new SphereGeometry(0.0038, 7, 6), materials.goldCraft);
    backFinial.scale.set(1, 1.32, 1);
    backFinial.position.set(side * railXSide, deckY + railH + 0.0055, railZBack);
    shrine.add(backCorner, backFinial);
  }

  // --- E. Layered Sanctuary Hall Walls (漆喰壁 + 深木长押), Kumiko Lattice Doors (格子戸) & Pillars (朱柱) ---
  const hallW = 0.214;
  const hallH = 0.072;
  const hallD = 0.118;
  const hallCenterY = deckY + 0.005 + hallH * 0.5;

  const hall = new Mesh(new BoxGeometry(hallW, hallH, hallD), materials.plaster);
  hall.position.y = hallCenterY;
  shrine.add(hall, addInkEdges(hall, 34, materials.inkLine));

  // Horizontal dark-cedar structural tie beams (長押 Nageshi & 頭貫 Kashiranuki) wrapping the hall
  for (const ny of [deckY + 0.014, deckY + 0.056, deckY + hallH + 0.002]) {
    const beam = new Mesh(new BoxGeometry(hallW + 0.008, 0.0052, hallD + 0.008), materials.hinokiDark);
    beam.position.y = ny;
    shrine.add(beam);
  }

  // Recessed central sanctuary Kumiko wooden-lattice shoji doors (3 bays — warm restrained glow, ZERO flat yellow slab!)
  const doorH = 0.048;
  const doorY = deckY + 0.006 + doorH * 0.5;
  const centerDoorW = 0.072;
  const doorFrame = new Mesh(new BoxGeometry(centerDoorW + 0.010, doorH + 0.006, 0.007), materials.hinokiDark);
  doorFrame.position.set(0, doorY, hallD * 0.5 + 0.001);
  shrine.add(doorFrame);

  const shojiPanel = new Mesh(new PlaneGeometry(centerDoorW, doorH), materials.shoji);
  shojiPanel.position.set(0, doorY, hallD * 0.5 + 0.0048);
  shrine.add(shojiPanel);

  // Real 3D Kumiko wooden lattice mullion bars over the shoji panel for sharp architectural close-up relief!
  for (let vx = -3; vx <= 3; vx++) {
    const bar = new Mesh(new BoxGeometry(vx === 0 ? 0.0034 : 0.0016, doorH, 0.0026), materials.hinokiDark);
    bar.position.set((vx / 6) * centerDoorW, doorY, hallD * 0.5 + 0.0056);
    shrine.add(bar);
  }
  for (let hy = -2; hy <= 2; hy++) {
    const bar = new Mesh(new BoxGeometry(centerDoorW, 0.0016, 0.0026), materials.hinokiDark);
    bar.position.set(0, doorY + (hy / 5) * doorH, hallD * 0.5 + 0.0056);
    shrine.add(bar);
  }

  // Flanking recessed lattice side-windows (連子窓 Renji-mado) with muted interior depth
  for (const side of [-1, 1]) {
    const wx = side * 0.072;
    const winFrame = new Mesh(new BoxGeometry(0.036, 0.026, 0.006), materials.hinokiDark);
    winFrame.position.set(wx, doorY + 0.007, hallD * 0.5 + 0.001);
    const winPaper = new Mesh(new PlaneGeometry(0.030, 0.020), materials.shoji);
    winPaper.position.set(wx, doorY + 0.007, hallD * 0.5 + 0.0044);
    shrine.add(winFrame, winPaper);
    for (let s = -2; s <= 2; s++) {
      const slat = new Mesh(new BoxGeometry(0.0015, 0.022, 0.0022), materials.hinokiDark);
      slat.position.set(wx + s * 0.0054, doorY + 0.007, hallD * 0.5 + 0.0052);
      shrine.add(slat);
    }
  }

  // Deep Cinnabar-Vermilion Columns (朱柱), Carved Granite Bases (礎石), Gold Collars (金具) & Masugumi Brackets (組物)
  const colPositions = [
    [-0.108,  0.062], [-0.044,  0.062], [ 0.044,  0.062], [ 0.108,  0.062],
    [-0.108, -0.062], [ 0.108, -0.062],
    [-0.108,  0.000], [ 0.108,  0.000],
  ];
  for (const [cx, cz] of colPositions) {
    // Granite column foundation stone (礎石)
    const soseki = new Mesh(new CylinderGeometry(0.0068, 0.0082, 0.006, 8), materials.stepStoneDark);
    soseki.position.set(cx, deckY + 0.007, cz);
    shrine.add(soseki);

    // Vermilion pillar shaft
    const col = new Mesh(new CylinderGeometry(0.0048, 0.0054, hallH + 0.004, 10), materials.cinnabar);
    col.position.set(cx, hallCenterY + 0.002, cz);
    shrine.add(col);

    // Antique gold base & capital decorative collars (根巻金具 & 頭貫金具)
    const botBand = new Mesh(new CylinderGeometry(0.0056, 0.0058, 0.004, 10), materials.goldCraft);
    botBand.position.set(cx, deckY + 0.012, cz);
    const topBand = new Mesh(new CylinderGeometry(0.0052, 0.0052, 0.0038, 10), materials.goldCraft);
    topBand.position.set(cx, deckY + hallH + 0.001, cz);
    shrine.add(botBand, topBand);

    // Layered wooden bracket capital (斗拱 Masugumi) supporting upper eave purlin
    const daito = new Mesh(new BoxGeometry(0.013, 0.006, 0.013), materials.cinnabarDark);
    daito.position.set(cx, deckY + hallH + 0.007, cz);
    const hijiki = new Mesh(new BoxGeometry(0.022, 0.005, 0.016), materials.hinokiDark);
    hijiki.position.set(cx, deckY + hallH + 0.012, cz);
    shrine.add(daito, hijiki);
  }

  // Front Portico (向拝 Kohai) Columns flanking the stairway + Rainbow Tie-Beam (虹梁 Koryo)
  const kohaiZ = 0.114;
  for (const side of [-1, 1]) {
    const kx = side * 0.048;
    const kBase = new Mesh(new CylinderGeometry(0.0072, 0.0092, 0.010, 8), materials.stepStoneDark);
    kBase.position.set(kx, 0.024, kohaiZ);
    const kCol = new Mesh(new CylinderGeometry(0.0050, 0.0056, 0.072, 10), materials.cinnabar);
    kCol.position.set(kx, 0.064, kohaiZ);
    const kGold = new Mesh(new CylinderGeometry(0.0055, 0.0055, 0.004, 10), materials.goldCraft);
    kGold.position.set(kx, 0.097, kohaiZ);
    const kBrack = new Mesh(new BoxGeometry(0.015, 0.007, 0.015), materials.hinokiDark);
    kBrack.position.set(kx, 0.102, kohaiZ);
    // Connecting eave beam (海老虹梁) linking portico column back to main hall
    const tie = new Mesh(new BoxGeometry(0.007, 0.007, 0.056), materials.cinnabarDark);
    tie.position.set(kx, 0.099, 0.088);
    shrine.add(kBase, kCol, kGold, kBrack, tie);
  }

  // Curved Carved Rainbow Beam (向拝虹梁) + Decorative Kaerumata Frog-Leg Strut (蟇股)
  const koryo = new Mesh(new BoxGeometry(0.116, 0.009, 0.010), materials.cinnabarDark);
  koryo.position.set(0, 0.098, kohaiZ);
  const kaerumata = new Mesh(new BoxGeometry(0.022, 0.011, 0.008), materials.goldCraft);
  kaerumata.position.set(0, 0.105, kohaiZ);
  shrine.add(koryo, kaerumata);

  // --- F. Sacred Shimenawa Straw Rope (注連縄) + Gently Swaying Paper Shide (紙垂) ---
  const ropeCurve = new CatmullRomCurve3([
    new Vector3(-0.044, 0.093, kohaiZ + 0.006),
    new Vector3(-0.020, 0.087, kohaiZ + 0.007),
    new Vector3(0.0, 0.085, kohaiZ + 0.008),
    new Vector3(0.020, 0.087, kohaiZ + 0.007),
    new Vector3(0.044, 0.093, kohaiZ + 0.006),
  ]);
  const rope = new Mesh(new TubeGeometry(ropeCurve, 14, 0.0038, 6, false), materials.ropeStraw);
  shrine.add(rope);

  for (let i = 0; i < 5; i++) {
    const u = 0.18 + (i / 4) * 0.64;
    const pt = ropeCurve.getPoint(u);
    const shide = makeShideGroup(materials, 0.92);
    shide.position.copy(pt);
    shrine.add(shide);
    shideList.push({ node: shide, phase: i * 1.1 + 0.3 });
  }

  // Two small warm hanging shrine paper lanterns (吊り灯籠) flanking the portico eaves
  for (const side of [-1, 1]) {
    const lx = side * 0.036;
    const ly = 0.081;
    const lz = kohaiZ + 0.003;
    const cord = new Mesh(new CylinderGeometry(0.0008, 0.0008, 0.014, 4), materials.hinokiDark);
    cord.position.set(lx, ly + 0.011, lz);
    const capT = new Mesh(new ConeGeometry(0.0065, 0.0045, 6), materials.goldCraft);
    capT.position.set(lx, ly + 0.005, lz);
    const body = new Mesh(new CylinderGeometry(0.0044, 0.0040, 0.010, 6), materials.lanternPaperLit);
    body.position.set(lx, ly - 0.001, lz);
    const capB = new Mesh(new CylinderGeometry(0.0045, 0.0030, 0.0025, 6), materials.hinokiDark);
    capB.position.set(lx, ly - 0.007, lz);
    const halo = new Sprite(new SpriteMaterial({
      map: materials.haloTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: AdditiveBlending,
    }));
    halo.position.set(lx, ly - 0.001, lz + 0.004);
    halo.scale.set(0.042, 0.042, 1);
    halo.renderOrder = 22;
    shrine.add(cord, capT, body, capB, halo);
  }

  // --- G. Sculpted Curved Japanese Irimoya Roof (曲率屋顶 + 细密墨瓦 + 实例化丸瓦 + 檐下椽木) ---
  const roofBaseY = deckY + hallH + 0.015; // ~0.135
  const roofW = 0.355;
  const roofD = 0.235;
  const roofH = 0.072;
  const ridgeRatio = 0.58;

  const mainRoofGeo = makeCurvedJapaneseRoofGeo(roofW, roofD, roofH, 0.0085, ridgeRatio, 36, 20);
  const mainRoof = new Mesh(mainRoofGeo, materials.kawara);
  mainRoof.position.y = roofBaseY;
  shrine.add(mainRoof, addInkEdges(mainRoof, 28, materials.inkLine));

  // Secondary lower eave fascia trim (茅負 Kayaoi) framing under-eave depth
  const fascia = new Mesh(new BoxGeometry(roofW * 0.94, 0.0045, roofD * 0.94), materials.hinokiDark);
  fascia.position.y = roofBaseY - 0.003;
  shrine.add(fascia);

  // Exposed Wooden Under-Eave Rafters (垂木 Taruki — InstancedMesh along front & back eaves!)
  const rafterCountPerSide = 22;
  const rafterGeo = new BoxGeometry(0.0032, 0.0038, 0.046);
  const rafterInst = new InstancedMesh(rafterGeo, materials.hinoki, rafterCountPerSide * 2);
  let rIdx = 0;
  for (const dirZ of [-1, 1]) {
    for (let i = 0; i < rafterCountPerSide; i++) {
      const uX = -0.90 + (i / (rafterCountPerSide - 1)) * 1.80;
      const rx = uX * (roofW * 0.5);
      const lift = Math.pow(Math.abs(uX), 2.6) * roofH * 0.22;
      dummy.position.set(rx, roofBaseY + 0.001 + lift, dirZ * (roofD * 0.5 - 0.022));
      dummy.rotation.set(dirZ * 0.32, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rafterInst.setMatrixAt(rIdx++, dummy.matrix);
    }
  }
  rafterInst.instanceMatrix.needsUpdate = true;
  shrine.add(rafterInst);

  // Instanced 3D Kawara Cylindrical Roof Tile Ribs (丸瓦) + Antique Gold Eave-End Bosses (軒丸瓦)
  const ribCols = 21;
  const ribSegs = 6;
  const ribGeo = new CylinderGeometry(0.0020, 0.0022, (roofD * 0.5) / ribSegs * 1.06, 5);
  const ribInst = new InstancedMesh(ribGeo, materials.ridgeDark, ribCols * ribSegs * 2);
  const bossGeo = new CylinderGeometry(0.0028, 0.0028, 0.0022, 6);
  const bossInst = new InstancedMesh(bossGeo, materials.goldCraft, ribCols * 2);
  let ribIdx = 0;
  let bossIdx = 0;

  for (const sideZ of [-1, 1]) {
    for (let c = 0; c < ribCols; c++) {
      const uX = -0.92 + (c / (ribCols - 1)) * 1.84;
      const rx = uX * (roofW * 0.5);
      for (let s = 0; s < ribSegs; s++) {
        const uZ0 = (s / ribSegs) * 0.96 * sideZ;
        const uZ1 = ((s + 1) / ribSegs) * 0.96 * sideZ;
        const uZm = (uZ0 + uZ1) * 0.5;
        const y0 = roofBaseY + 0.0055 + shrineRoofHeight(uX, uZ0, ridgeRatio, roofH);
        const y1 = roofBaseY + 0.0055 + shrineRoofHeight(uX, uZ1, ridgeRatio, roofH);
        const z0 = uZ0 * (roofD * 0.5);
        const z1 = uZ1 * (roofD * 0.5);
        const pitch = Math.atan2(y1 - y0, Math.abs(z1 - z0));

        dummy.position.set(rx, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        dummy.rotation.set(Math.PI * 0.5 - sideZ * pitch, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        ribInst.setMatrixAt(ribIdx++, dummy.matrix);
      }

      // Eave-end circular crest tile boss (軒丸瓦) with muted gold highlight
      const eaveY = roofBaseY + 0.003 + shrineRoofHeight(uX, sideZ * 0.98, ridgeRatio, roofH);
      dummy.position.set(rx, eaveY, sideZ * (roofD * 0.5 + 0.001));
      dummy.rotation.set(Math.PI * 0.5, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bossInst.setMatrixAt(bossIdx++, dummy.matrix);
    }
  }
  ribInst.instanceMatrix.needsUpdate = true;
  bossInst.instanceMatrix.needsUpdate = true;
  shrine.add(ribInst, bossInst);

  // Projecting Curved Front Portico Roof (向拝屋根 Kohai) with solid thickness, side trim & exposed rafters!
  const kohaiRoof = new Mesh(makeKohaiCanopyGeo(0.144, 0.074, 0.025, 0.0115, 16, 8), materials.kawara);
  kohaiRoof.position.set(0, roofBaseY + 0.016, 0.098);
  shrine.add(kohaiRoof);

  // Under-eave Kohai wooden rafters (向拝垂木) + dark fascia side boards grounding the canopy solidly
  for (let kr = -3; kr <= 3; kr++) {
    const kRafter = new Mesh(new BoxGeometry(0.0034, 0.0044, 0.054), materials.hinoki);
    kRafter.position.set(kr * 0.019, roofBaseY + 0.012, 0.106);
    kRafter.rotation.x = 0.24;
    shrine.add(kRafter);
  }
  for (const side of [-1, 1]) {
    const kSideBoard = new Mesh(new BoxGeometry(0.0055, 0.011, 0.068), materials.ridgeDark);
    kSideBoard.position.set(side * 0.070, roofBaseY + 0.018, 0.098);
    kSideBoard.rotation.x = 0.24;
    shrine.add(kSideBoard);
  }
  // Carved hanging gilded Gegyo pendant under front Kohai beam
  const gegyo = new Mesh(new ConeGeometry(0.0062, 0.014, 4), materials.goldCraft);
  gegyo.position.set(0, roofBaseY + 0.010, 0.128);
  gegyo.rotation.z = Math.PI;
  gegyo.rotation.y = Math.PI * 0.25;
  shrine.add(gegyo);

  // Side Irimoya Carved Gold Gable Pendants (no redundant double bargeboards beside hip ridges!)
  for (const side of [-1, 1]) {
    const gx = side * (roofW * 0.5 * ridgeRatio);
    const sideGegyo = new Mesh(new ConeGeometry(0.0055, 0.014, 4), materials.goldCraft);
    sideGegyo.position.set(gx + side * 0.005, roofBaseY + roofH - 0.005, 0);
    sideGegyo.rotation.z = Math.PI;
    shrine.add(sideGegyo);
  }

  // Heavy Layered Main Ridge (大棟 Omune) + Sculpted Onigawara End-Tiles + Gold Trim + Elevated Chigi & Katsuogi
  const ridgeW = roofW * ridgeRatio;
  const ridgeY = roofBaseY + roofH + 0.007;
  const mainRidge = new Mesh(new BoxGeometry(ridgeW + 0.014, 0.014, 0.018), materials.ridgeDark);
  mainRidge.position.y = ridgeY;
  const ridgeCap = new Mesh(new BoxGeometry(ridgeW + 0.022, 0.0055, 0.022), materials.ridgeDark);
  ridgeCap.position.y = ridgeY + 0.009;
  const ridgeGoldTrim = new Mesh(new BoxGeometry(ridgeW + 0.008, 0.0024, 0.0195), materials.goldCraft);
  ridgeGoldTrim.position.y = ridgeY + 0.002;
  shrine.add(mainRidge, ridgeCap, ridgeGoldTrim, addInkEdges(mainRidge, 30, materials.inkLine));

  // Onigawara demon-crest end tiles & traditional Shinto Chigi finials (cleanly elevated above ridge!)
  for (const side of [-1, 1]) {
    const ox = side * (ridgeW * 0.5 + 0.009);
    const oni = new Mesh(new BoxGeometry(0.010, 0.022, 0.024), materials.ridgeDark);
    oni.position.set(ox, ridgeY + 0.007, 0);
    const oniCrest = new Mesh(new SphereGeometry(0.0052, 8, 6), materials.goldCraft);
    oniCrest.position.set(ox + side * 0.004, ridgeY + 0.010, 0);
    shrine.add(oni, oniCrest);

    // Traditional crossed forked Shinto Chigi (千木) neatly seated at ridge shoulders
    const chigi = new Mesh(new BoxGeometry(0.0044, 0.036, 0.0068), materials.hinokiDark);
    chigi.position.set(side * (ridgeW * 0.42), ridgeY + 0.016, 0);
    chigi.rotation.z = -side * 0.36;
    const chigiCap = new Mesh(new BoxGeometry(0.0050, 0.0065, 0.0074), materials.goldCraft);
    chigiCap.position.set(side * (ridgeW * 0.42 + 0.006), ridgeY + 0.031, 0);
    chigiCap.rotation.z = -side * 0.36;
    shrine.add(chigi, chigiCap);
  }

  // 5 Horizontal Shinto Katsuogi (鰹木) properly mounted on saddles strictly ABOVE ridgeCap (ZERO clipping!)
  for (let k = -2; k <= 2; k++) {
    const kx = k * 0.028;
    const kats = new Mesh(new CylinderGeometry(0.0036, 0.0046, 0.026, 8), materials.hinokiDark);
    kats.rotation.x = Math.PI * 0.5;
    kats.position.set(kx, ridgeY + 0.0155, 0);
    const band = new Mesh(new CylinderGeometry(0.0044, 0.0044, 0.0045, 8), materials.goldCraft);
    band.rotation.x = Math.PI * 0.5;
    band.position.set(kx, ridgeY + 0.0155, 0);
    shrine.add(kats, band);
  }

  // Single clean Diagonal Hip Ridges (降り棟 Kudarimune) seated flush on all 4 roof corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pts = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const uX = sx * (ridgeRatio + (0.99 - ridgeRatio) * t);
        const uZ = sz * (0.04 + 0.95 * t);
        const py = roofBaseY + 0.0042 + shrineRoofHeight(uX, uZ, ridgeRatio, roofH);
        pts.push(new Vector3(uX * roofW * 0.5, py, uZ * roofD * 0.5));
      }
      const hipCurve = new CatmullRomCurve3(pts);
      const hipRidge = new Mesh(new TubeGeometry(hipCurve, 10, 0.0038, 5, false), materials.ridgeDark);
      shrine.add(hipRidge);
      const tipPt = pts[pts.length - 1];
      const cornerGold = new Mesh(new SphereGeometry(0.0036, 7, 5), materials.goldCraft);
      cornerGold.position.set(tipPt.x, tipPt.y + 0.0025, tipPt.z);
      shrine.add(cornerGold);
    }
  }

  return { group: shrine, shideList };
}

// ============================================================================
// 2. MONUMENTAL WEATHERED DEEP-CINNABAR MYOJIN TORII (明神鳥居)
// ============================================================================

export function buildMyojinTorii(materials) {
  const torii = new Group();
  const shideList = [];

  for (const side of [-1, 1]) {
    // Wide stance (±0.114) straddling stone step curbs cleanly with ZERO right-pedestal clipping!
    const px = side * 0.114;

    // Ground AO contact shadow under each granite pedestal
    const ao = new Mesh(new PlaneGeometry(0.056, 0.056), materials.aoMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(px, 0.0015, 0);
    torii.add(ao);

    // Carved 2-step octagonal granite pedestal (台石 + 亀腹)
    const daiishi = new Mesh(new BoxGeometry(0.036, 0.016, 0.036), materials.stepStoneDark);
    daiishi.position.set(px, 0.008, 0);
    const kamebara = new Mesh(new CylinderGeometry(0.0135, 0.0175, 0.020, 10), materials.stepStone);
    kamebara.position.set(px, 0.023, 0);
    // Dark charred-timber / iron protective base collar (根巻 Nemaki)
    const nemaki = new Mesh(new CylinderGeometry(0.0124, 0.0132, 0.024, 12), materials.ridgeDark);
    nemaki.position.set(px, 0.043, 0);
    torii.add(daiishi, kamebara, nemaki, addInkEdges(daiishi, 32, materials.inkLine));

    // Gently inward-battered tapered deep-cinnabar lacquered pillar (柱 Hashira)
    const pillar = new Mesh(new CylinderGeometry(0.0098, 0.0122, 0.172, 14), materials.cinnabar);
    pillar.position.set(side * 0.109, 0.126, 0);
    pillar.rotation.z = side * 0.044;
    // Upper column head ring (台輪 Daiwa)
    const daiwa = new Mesh(new CylinderGeometry(0.0114, 0.0108, 0.0085, 12), materials.ridgeDark);
    daiwa.position.set(side * 0.1055, 0.205, 0);
    torii.add(pillar, daiwa, addInkEdges(pillar, 40, materials.inkLine));
  }

  // Piercing horizontal lower tie beam (貫 Nuki) with protruding wooden wedges (楔 Kusabi) & gold caps
  const nuki = new Mesh(new BoxGeometry(0.296, 0.0155, 0.0165), materials.cinnabar);
  nuki.position.y = 0.168;
  torii.add(nuki, addInkEdges(nuki, 32, materials.inkLine));

  for (const side of [-1, 1]) {
    // Wedge blocks locking Nuki into pillars (楔)
    const kusabi = new Mesh(new BoxGeometry(0.032, 0.0075, 0.021), materials.ridgeDark);
    kusabi.position.set(side * 0.107, 0.168, 0);
    // End gold-bronze cap bands on Nuki tips
    const nukiEnd = new Mesh(new BoxGeometry(0.006, 0.0165, 0.0175), materials.goldCraft);
    nukiEnd.position.set(side * 0.147, 0.168, 0);
    torii.add(kusabi, nukiEnd);
  }

  // Central strut (額束) + Lacquered Shrine Name Plaque (扁額 Hengaku — 「秋月」)
  const gakuzuka = new Mesh(new BoxGeometry(0.014, 0.032, 0.014), materials.cinnabarDark);
  gakuzuka.position.set(0, 0.188, 0);
  const plaque = new Mesh(new BoxGeometry(0.026, 0.036, 0.009), materials.plaque);
  plaque.position.set(0, 0.188, 0.007);
  torii.add(gakuzuka, plaque, addInkEdges(plaque, 32, materials.inkLine));

  // Sweeping Double-Layer Curved Upper Lintel: Shimaki (島木, cinnabar) + Overhanging Kasagi (笠木, dark-ink tiled)
  const makeCurvedBeam = (w, h, d, curveLift, mat, yPos) => {
    const geo = new BoxGeometry(w, h, d, 28, 1, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const u = Math.abs(lx) / (w * 0.5);
      pos.setY(i, pos.getY(i) + Math.pow(u, 2.55) * curveLift);
    }
    geo.computeVertexNormals();
    const m = new Mesh(geo, mat);
    m.position.y = yPos;
    return m;
  };

  const shimaki = makeCurvedBeam(0.328, 0.013, 0.024, 0.025, materials.cinnabar, 0.207);
  const kasagi = makeCurvedBeam(0.354, 0.013, 0.032, 0.029, materials.ridgeDark, 0.219);
  torii.add(shimaki, kasagi, addInkEdges(shimaki, 32, materials.inkLine), addInkEdges(kasagi, 30, materials.inkLine));

  // Subtle weathered antique-gold fittings at Kasagi upturned tips
  for (const side of [-1, 1]) {
    const tip = new Mesh(new BoxGeometry(0.008, 0.013, 0.033), materials.goldCraft);
    tip.position.set(side * 0.175, 0.246, 0);
    tip.rotation.z = side * 0.34;
    torii.add(tip);
  }

  // Delicate small shimenawa + 3 swaying shide beneath Nuki tie beam
  const tRopeCurve = new CatmullRomCurve3([
    new Vector3(-0.068, 0.160, 0.004),
    new Vector3(-0.032, 0.153, 0.006),
    new Vector3(0.0, 0.151, 0.007),
    new Vector3(0.032, 0.153, 0.006),
    new Vector3(0.068, 0.160, 0.004),
  ]);
  torii.add(new Mesh(new TubeGeometry(tRopeCurve, 12, 0.0028, 5, false), materials.ropeStraw));
  for (let i = 0; i < 3; i++) {
    const pt = tRopeCurve.getPoint(0.28 + i * 0.22);
    const sh = makeShideGroup(materials, 0.85);
    sh.position.copy(pt);
    torii.add(sh);
    shideList.push({ node: sh, phase: i * 1.4 + 2.2 });
  }

  return { group: torii, shideList };
}

// ============================================================================
// 3. ORGANIC WEATHERED MOUNTAIN STONE STEPS (山道石段 + 裂纹苔藓 + 真实五裂落叶)
// ============================================================================

export function buildMountainStoneSteps(materials, heightFn, rng) {
  const group = new Group();
  const stepCount = 19;
  const leafGeo = new PlaneGeometry(0.0135, 0.0135);
  leafGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const z = -0.255 + t * 0.425;
    // Slight natural winding mountain path offset (NOT a rigid modern straight staircase!)
    const pathX = Math.sin(t * Math.PI * 1.15 - 0.3) * 0.012;
    const totalW = 0.146 + t * 0.048 + (rng() - 0.5) * 0.008;
    const stepD = 0.025 + (rng() - 0.5) * 0.003;
    const stepH = 0.0155;
    const yBase = heightFn(pathX, z);

    // Subtle dark contact AO shadow beneath step riser
    const riserAO = new Mesh(new PlaneGeometry(totalW + 0.032, stepD * 1.25), materials.aoMat);
    riserAO.rotation.x = -Math.PI / 2;
    riserAO.position.set(pathX, yBase + 0.001, z + 0.006);
    group.add(riserAO);

    // Split each step cleanly into 2 or 3 balanced granite flagstones (never degenerate slivers/wedges!)
    const splits = i % 2 === 0 ? 3 : 2;
    const weights = Array.from({ length: splits }, () => 0.80 + rng() * 0.40);
    const wSum = weights.reduce((a, b) => a + b, 0);
    const gap = 0.0024;
    const usableW = totalW - gap * (splits - 1);
    let cursorX = -totalW * 0.5;
    for (let s = 0; s < splits; s++) {
      const slabW = (weights[s] / wSum) * usableW;
      const cx = pathX + cursorX + slabW * 0.5;
      const mat = (i + s) % 3 === 0 ? materials.stepStoneDark : materials.stepStone;

      // Slightly chamfered worn stone slab geometry
      const slabGeo = new BoxGeometry(slabW, stepH, stepD, 2, 1, 2);
      const sp = slabGeo.attributes.position;
      for (let k = 0; k < sp.count; k++) {
        const sy = sp.getY(k);
        if (sy > 0) {
          sp.setX(k, sp.getX(k) * 0.96);
          sp.setZ(k, sp.getZ(k) * 0.95);
        }
      }
      slabGeo.computeVertexNormals();
      const slab = new Mesh(slabGeo, mat);
      slab.position.set(cx, yBase + stepH * 0.34 + (rng() - 0.5) * 0.0018, z + (rng() - 0.5) * 0.0020);
      slab.rotation.set((rng() - 0.5) * 0.024, (rng() - 0.5) * 0.028, (rng() - 0.5) * 0.020);
      group.add(slab, addInkEdges(slab, 36, materials.inkLine));
      cursorX += slabW + gap;
    }

    // Irregular mossy natural stone curbs flanking left & right edges
    for (const side of [-1, 1]) {
      const curbW = 0.017 + rng() * 0.009;
      const curbH = stepH + 0.006 + rng() * 0.006;
      const curb = new Mesh(new BoxGeometry(curbW, curbH, stepD * 1.12), materials.rock);
      curb.position.set(
        pathX + side * (totalW * 0.5 + curbW * 0.45 + (rng() - 0.5) * 0.004),
        yBase + curbH * 0.38,
        z + (rng() - 0.5) * 0.003
      );
      curb.rotation.set((rng() - 0.5) * 0.06, (rng() - 0.5) * 0.18, (rng() - 0.5) * 0.06);
      group.add(curb, addInkEdges(curb, 36, materials.inkLine));
    }

    // Authentic 5-lobed fallen red Momiji maple leaves tucked into step corners & treads
    const leafN = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < leafN; k++) {
      const lf = new Mesh(leafGeo, materials.fallenLeaf);
      const sc = 0.72 + rng() * 0.62;
      // Cluster leaves slightly more naturally toward step edges & corners
      const biasSide = rng() > 0.35 ? (rng() > 0.5 ? 1 : -1) * (0.24 + rng() * 0.24) : (rng() - 0.5) * 0.42;
      lf.scale.set(sc, 1, sc);
      lf.position.set(
        pathX + biasSide * totalW,
        yBase + stepH * 0.85 + 0.0012,
        z + (rng() - 0.5) * (stepD * 0.68)
      );
      lf.rotation.y = rng() * Math.PI * 2;
      group.add(lf);
    }
  }

  return { group };
}

// ============================================================================
// 4. HIGH-DETAIL JAPANESE SHRINE LANTERNS (木格灯笼 & 雕刻石灯笼 — 3D 格栅窗!)
// ============================================================================

export function buildTraditionalShrineLantern(style, lit, materials) {
  const lg = new Group();
  const isWood = style === 'wood';
  const structMat = isWood ? materials.hinokiDark : materials.stepStoneDark;
  const roofMat = isWood ? materials.ridgeDark : materials.stepStone;

  // Ground contact AO shadow
  const ao = new Mesh(new PlaneGeometry(0.048, 0.048), materials.aoMat);
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.0012;
  lg.add(ao);

  // Stepped carved granite foundation (基礎 Kiso)
  const base1 = new Mesh(new BoxGeometry(0.028, 0.008, 0.028), materials.stepStoneDark);
  base1.position.y = 0.004;
  const base2 = new Mesh(new BoxGeometry(0.021, 0.007, 0.021), materials.stepStone);
  base2.position.y = 0.011;
  lg.add(base1, base2, addInkEdges(base1, 34, materials.inkLine));

  // Tapered shaft (竿 Sao) + carved mid platform (中台 Chudai)
  const postH = isWood ? 0.078 : 0.048;
  const post = isWood
    ? new Mesh(new BoxGeometry(0.0088, postH, 0.0088), materials.hinokiDark)
    : new Mesh(new CylinderGeometry(0.0062, 0.0085, postH, 8), materials.stepStoneDark);
  post.position.y = 0.014 + postH * 0.5;
  lg.add(post, addInkEdges(post, 36, materials.inkLine));

  const chudaiY = 0.014 + postH + 0.004;
  const chudai = new Mesh(new BoxGeometry(0.028, 0.0065, 0.028), structMat);
  chudai.position.y = chudaiY;
  lg.add(chudai, addInkEdges(chudai, 34, materials.inkLine));

  // Authentic 3D Mullion-Lattice Firebox (火袋 Hibukuro — warm shaded paper BEHIND dark wooden bars!)
  const fireY = chudaiY + 0.0165;
  const fireSize = 0.022;
  const fireH = 0.025;
  const fireMat = (lit ? materials.lanternPaperLit : materials.lanternPaperOff).clone();
  const firebox = new Mesh(new BoxGeometry(fireSize, fireH, fireSize), fireMat);
  firebox.position.y = fireY;
  lg.add(firebox);

  // 3D Corner Posts & Cross-Lattice Kumiko Mullions framing the warm glowing paper!
  const hs = fireSize * 0.5 + 0.0008;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const corner = new Mesh(new BoxGeometry(0.0026, fireH + 0.002, 0.0026), structMat);
      corner.position.set(sx * hs, fireY, sz * hs);
      lg.add(corner);
    }
  }
  // Mid vertical & horizontal mullions on all 4 faces
  for (const face of [-1, 1]) {
    const vMidZ = new Mesh(new BoxGeometry(0.0016, fireH, 0.0018), structMat);
    vMidZ.position.set(0, fireY, face * hs);
    const vMidX = new Mesh(new BoxGeometry(0.0018, fireH, 0.0016), structMat);
    vMidX.position.set(face * hs, fireY, 0);
    lg.add(vMidZ, vMidX);
    for (const hy of [-0.0045, 0.0045]) {
      const hBarZ = new Mesh(new BoxGeometry(fireSize + 0.002, 0.0016, 0.0018), structMat);
      hBarZ.position.set(0, fireY + hy, face * hs);
      const hBarX = new Mesh(new BoxGeometry(0.0018, 0.0016, fireSize + 0.002), structMat);
      hBarX.position.set(face * hs, fireY + hy, 0);
      lg.add(hBarZ, hBarX);
    }
  }

  // Sweeping Flared Curved Roof (笠 Kasa) + Carved Jewel Finial (宝珠 Hoju)
  const kasaGeo = new BoxGeometry(0.044, 0.005, 0.044, 8, 1, 8);
  const kp = kasaGeo.attributes.position;
  for (let i = 0; i < kp.count; i++) {
    const kx = kp.getX(i) / 0.022;
    const kz = kp.getZ(i) / 0.022;
    const r = Math.max(Math.abs(kx), Math.abs(kz));
    const peak = Math.pow(Math.max(0, 1.0 - r), 1.35) * 0.017;
    const curl = Math.pow(Math.abs(kx) * Math.abs(kz), 1.4) * 0.005;
    kp.setY(i, kp.getY(i) + peak + curl);
  }
  kasaGeo.computeVertexNormals();
  const kasa = new Mesh(kasaGeo, roofMat);
  kasa.position.y = fireY + fireH * 0.5 + 0.002;
  lg.add(kasa, addInkEdges(kasa, 30, materials.inkLine));

  const hoju = new Mesh(new SphereGeometry(0.0042, 8, 6), isWood ? materials.goldCraft : materials.stepStone);
  hoju.scale.set(1, 1.45, 1);
  hoju.position.y = fireY + fireH * 0.5 + 0.022;
  lg.add(hoju);

  // Restrained tight localized warm halo sprite (ZERO neon glare!)
  const haloMat = new SpriteMaterial({
    map: materials.haloTex,
    transparent: true,
    opacity: lit ? 0.58 : 0.0,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const halo = new Sprite(haloMat);
  halo.position.set(0, fireY, 0);
  halo.scale.set(0.082, 0.082, 1);
  halo.renderOrder = 22;
  lg.add(halo);

  return { group: lg, fireMat, haloMat, fireY };
}

// ============================================================================
// 5. SMALL MOSSY MOUNTAIN WAYSIDE HOKORA (奥山小祠 — For Non-Repeating Forest Scroll)
// ============================================================================

export function buildWaysideHokora(materials) {
  const g = new Group();
  const base = new Mesh(new BoxGeometry(0.068, 0.018, 0.056), materials.ishigaki);
  base.position.y = 0.009;
  const body = new Mesh(new BoxGeometry(0.044, 0.032, 0.036), materials.hinokiDark);
  body.position.y = 0.034;
  const door = new Mesh(new PlaneGeometry(0.020, 0.020), materials.shoji);
  door.position.set(0, 0.033, 0.0185);
  const roof = new Mesh(makeCurvedJapaneseRoofGeo(0.084, 0.062, 0.020, 0.0045, 0.55, 12, 8), materials.kawara);
  roof.position.y = 0.050;
  g.add(base, body, door, roof, addInkEdges(base, 34, materials.inkLine), addInkEdges(roof, 30, materials.inkLine));
  return g;
}
