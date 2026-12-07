import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace } from 'three';
import { mulberry32 } from '../utils/random.js';

/**
 * Illustration-First 2D Hand-Drawing Engine (V2 — Zero External Visual Assets).
 * Every wood plank, kawara ceramic tile, snow drift, stone block, shoji paper pane,
 * and lantern flame is hand-illustrated on high-res Canvas with organic sumi linework,
 * deep twilight Shin-Hanga contrast, and tactile Echizen washi / baren pigment grain.
 */

export function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(canvas, { repeatX = 1, repeatY = 1, clamp = false } = {}) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = clamp ? ClampToEdgeWrapping : RepeatWrapping;
  tex.wrapT = clamp ? ClampToEdgeWrapping : RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function inkLine(ctx, x0, y0, x1, y1, rnd, {
  color = 'rgba(9, 14, 20, 0.90)',
  width = 2.0,
  wobble = 1.3,
  steps = 8,
} = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const off = (rnd() - 0.5) * 2 * wobble * Math.sin(t * Math.PI);
    ctx.lineTo(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

/**
 * Rich tactile woodblock pigment stipple + handmade Echizen washi fiber tooth (ZERO circular stamps!)
 */
export function paintWashiTooth(ctx, w, h, rnd, strength = 0.075) {
  ctx.save();
  // Soft feathered anisotropic baren brush sweeps (never hard-edged circles!)
  for (let i = 0; i < 65; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const rw = 48 + rnd() * 110;
    const rh = 10 + rnd() * 24;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rw);
    const col = rnd() > 0.5
      ? `rgba(255, 248, 232, ${strength * 0.22})`
      : `rgba(12, 22, 34, ${strength * 0.24})`;
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, (rnd() - 0.5) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine kozo paper fibers + delicate mineral pigment stipple
  for (let i = 0; i < 900; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = 6 + rnd() * 28;
    const horiz = rnd() > 0.44;
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255, 248, 232, ${strength * (0.38 + rnd() * 0.55)})`
      : `rgba(10, 18, 28, ${strength * (0.42 + rnd() * 0.55)})`;
    ctx.fillRect(x, y, horiz ? len : 1.3, horiz ? 1.3 : len);
  }
  ctx.restore();
}

/**
 * Hand-illustrated Kyoto shoji/koshi glowing window with strong localized warm amber light bleed
 * wrapping organically onto surrounding deep twilight cedar posts, sills, and eaves!
 */
function paintIllustratedWindow(ctx, x, y, w, h, { cols = 6, rows = 3, lit = true, rnd }) {
  ctx.save();

  if (lit) {
    // Rich warm amber hearth spill wrapping directly onto dark charcoal timber around the window!
    const spill = ctx.createRadialGradient(
      x + w * 0.5, y + h * 0.54, Math.min(w, h) * 0.16,
      x + w * 0.5, y + h * 0.54, Math.max(w, h) * 1.18
    );
    spill.addColorStop(0.00, 'rgba(255, 186, 76, 0.72)');
    spill.addColorStop(0.36, 'rgba(232, 134, 42, 0.36)');
    spill.addColorStop(0.70, 'rgba(164, 82, 24, 0.14)');
    spill.addColorStop(1.00, 'rgba(92, 44, 14, 0.00)');
    ctx.fillStyle = spill;
    ctx.fillRect(x - w * 0.72, y - h * 0.72, w * 2.44, h * 2.44);
  }

  // Deep recessed aperture shadow
  ctx.fillStyle = '#090e13';
  ctx.fillRect(x - 7, y - 7, w + 14, h + 14);

  if (lit) {
    // Warm candlelit shoji interior glow (#FFF4C2 hearth center -> #F4A636 amber -> #B85A18 edge)
    const g = ctx.createRadialGradient(
      x + w * 0.48, y + h * 0.58, 6,
      x + w * 0.50, y + h * 0.50, Math.max(w, h) * 0.72
    );
    g.addColorStop(0.00, '#fff5c8');
    g.addColorStop(0.36, '#ffd26a');
    g.addColorStop(0.76, '#ea9530');
    g.addColorStop(1.00, '#ae5416');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Subtle interior ceiling shadow & soft Japanese shoji paper texture
    const topShade = ctx.createLinearGradient(x, y, x, y + h * 0.30);
    topShade.addColorStop(0, 'rgba(130, 56, 14, 0.36)');
    topShade.addColorStop(1, 'rgba(130, 56, 14, 0.0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(x, y, w, h * 0.30);

    for (let k = 0; k < 36; k++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,232,0.18)' : 'rgba(176,88,20,0.12)';
      ctx.fillRect(x + rnd() * w, y + rnd() * h, 12 + rnd() * 26, 2 + rnd() * 5);
    }
  } else {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#101d27');
    g.addColorStop(0.6, '#1a2d3b');
    g.addColorStop(1, '#0e1922');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  // Crisp slender dark cedar kumiko/shoji lattice bars
  const woodMain = lit ? '#28180e' : '#0d141a';
  const woodRim = lit ? '#7c4c22' : '#253540';
  const cw = w / cols;
  const ch = h / rows;

  for (let c = 1; c < cols; c++) {
    const mx = x + c * cw;
    const barW = (c === Math.floor(cols / 2)) ? 5.6 : 2.8;
    ctx.fillStyle = woodMain;
    ctx.fillRect(mx - barW * 0.5, y, barW, h);
    ctx.fillStyle = woodRim;
    ctx.fillRect(mx - barW * 0.5 - 1, y, 1.1, h);
  }
  for (let r = 1; r < rows; r++) {
    const my = y + r * ch;
    ctx.fillStyle = woodMain;
    ctx.fillRect(x, my - 1.5, w, 3.0);
    ctx.fillStyle = woodRim;
    ctx.fillRect(x, my + 1.5, w, 1.0);
  }

  // Hand-inked outer cedar window frame & protruding lower sill
  ctx.strokeStyle = woodMain;
  ctx.lineWidth = 7.5;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
  inkLine(ctx, x - 7, y - 5, x + w + 7, y - 5, rnd, { color: '#070c10', width: 3.2, wobble: 1.0 });

  ctx.fillStyle = lit ? '#462c18' : '#151f27';
  ctx.fillRect(x - 10, y + h + 2, w + 20, 11);
  inkLine(ctx, x - 10, y + h + 2, x + w + 10, y + h + 2, rnd, { color: '#070c10', width: 2.4, wobble: 0.9 });

  // Delicate snow powder resting on sill corners
  ctx.fillStyle = lit ? 'rgba(246, 220, 168, 0.58)' : 'rgba(216, 224, 228, 0.52)';
  ctx.fillRect(x - 8, y + h + 2, w * 0.22, 3.5);
  ctx.fillRect(x + w - w * 0.22, y + h + 2, w * 0.26, 3.5);

  ctx.restore();
}

/**
 * 1024x1024 Hand-Illustrated Kyoto Machiya Facade (V2 — Deep Nocturnal Charcoal-Cedar Key!)
 * Eliminates milk-chocolate brown daylight walls: base yakisugi is deep twilight charcoal-ink
 * (#1A2026 -> #28313A) with strong cool indigo recesses, dramatic localized warm amber window
 * spill, and dark gritty hand-inked Kyoto ishigaki stonework!
 */
export function paintMachiyaFacadeCanvas({
  seed = 101,
  litUpper = true,
  litLowerLeft = true,
  litLowerRight = true,
  isGable = false,
} = {}) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);

  // Deep twilight charcoal-cedar base (NOT light milk-chocolate brown!)
  const wallBg = ctx.createLinearGradient(0, 0, 0, 1024);
  wallBg.addColorStop(0.00, '#11181f');
  wallBg.addColorStop(0.35, '#1d252d');
  wallBg.addColorStop(0.72, '#1a2128');
  wallBg.addColorStop(1.00, '#10161c');
  ctx.fillStyle = wallBg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Hand-inked vertical yakisugi cedar siding planks (46 boards with dark woodblock grooves)
  const planks = 46;
  const pw = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const d = Math.floor((rnd() - 0.5) * 14);
    ctx.fillStyle = `rgb(${28 + d}, ${34 + d}, ${41 + d})`;
    ctx.fillRect(x, 0, pw, 912);

    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(6, 10, 14, 0.38)' : 'rgba(98, 118, 134, 0.10)';
      ctx.fillRect(x + 2 + rnd() * (pw - 4), rnd() * 140, 1.4, 280 + rnd() * 580);
    }
    inkLine(ctx, x, 0, x, 912, rnd, {
      color: 'rgba(6, 10, 14, 0.92)',
      width: 2.0 + rnd() * 0.9,
      wobble: 1.1,
      steps: 12,
    });
  }

  // Upper traditional shikkui twilight plaster frieze under main eave (dark cool slate-grey, not bright white!)
  const friezeY = 26;
  const friezeH = 88;
  const fGrad = ctx.createLinearGradient(0, friezeY, 0, friezeY + friezeH);
  fGrad.addColorStop(0, '#36454f');
  fGrad.addColorStop(0.6, '#4f606b');
  fGrad.addColorStop(1, '#34424c');
  ctx.fillStyle = fGrad;
  ctx.fillRect(0, friezeY, 1024, friezeH);

  for (let i = 0; i <= 8; i++) {
    const sx = i * 128;
    ctx.fillStyle = '#10171d';
    ctx.fillRect(sx - 9, 0, 18, friezeY + friezeH + 10);
    inkLine(ctx, sx - 9, 0, sx - 9, friezeY + friezeH + 10, rnd, { color: '#060a0e', width: 2.2, wobble: 0.8 });
    inkLine(ctx, sx + 9, 0, sx + 9, friezeY + friezeH + 10, rnd, { color: '#060a0e', width: 2.2, wobble: 0.8 });
  }

  // Deep nocturnal cool-indigo cast shadow beneath main eave and lower hisashi eave
  const eaveAO = ctx.createLinearGradient(0, 0, 0, 185);
  eaveAO.addColorStop(0.0, 'rgba(6, 11, 18, 0.90)');
  eaveAO.addColorStop(0.45, 'rgba(9, 16, 26, 0.48)');
  eaveAO.addColorStop(1.0, 'rgba(9, 16, 26, 0.00)');
  ctx.fillStyle = eaveAO;
  ctx.fillRect(0, 0, 1024, 185);

  const midAO = ctx.createLinearGradient(0, 502, 0, 640);
  midAO.addColorStop(0.0, 'rgba(6, 11, 18, 0.88)');
  midAO.addColorStop(0.48, 'rgba(9, 16, 26, 0.42)');
  midAO.addColorStop(1.0, 'rgba(9, 16, 26, 0.00)');
  ctx.fillStyle = midAO;
  ctx.fillRect(0, 502, 1024, 138);

  // Structural horizontal dark cedar beams (桁・胴差・土台)
  const beams = [
    { y: 0, h: 28 },
    { y: 114, h: 20 },
    { y: 492, h: 28 },
    { y: 896, h: 22 },
  ];
  for (const b of beams) {
    ctx.fillStyle = '#0f161c';
    ctx.fillRect(0, b.y, 1024, b.h);
    ctx.fillStyle = 'rgba(116, 138, 156, 0.22)'; // Subtle cool moonlight top rim on beam!
    ctx.fillRect(0, b.y + 1, 1024, 3);
    inkLine(ctx, 0, b.y, 1024, b.y, rnd, { color: '#05090d', width: 2.8, wobble: 1.2, steps: 14 });
    inkLine(ctx, 0, b.y + b.h, 1024, b.y + b.h, rnd, { color: '#05090d', width: 2.8, wobble: 1.2, steps: 14 });
  }

  // Structural vertical corner & bay posts (柱)
  const postXs = isGable ? [22, 340, 684, 1002] : [22, 260, 512, 764, 1002];
  for (const px of postXs) {
    ctx.fillStyle = '#11181f';
    ctx.fillRect(px - 14, 0, 28, 916);
    ctx.fillStyle = 'rgba(110, 132, 148, 0.14)';
    ctx.fillRect(px - 11, 0, 3.5, 916);
    inkLine(ctx, px - 14, 0, px - 14, 916, rnd, { color: '#05090d', width: 2.6, wobble: 1.1 });
    inkLine(ctx, px + 14, 0, px + 14, 916, rnd, { color: '#05090d', width: 2.6, wobble: 1.1 });
  }

  // Fine Kyoto vertical koshi wooden grille screens on 1F bays
  for (let gx = 48; gx < 980; gx += 15) {
    ctx.fillStyle = 'rgba(7, 11, 16, 0.72)';
    ctx.fillRect(gx, 538, 4.5, 348);
    ctx.fillStyle = 'rgba(86, 106, 120, 0.10)';
    ctx.fillRect(gx + 4.5, 538, 1.4, 348);
  }

  // Glowing Shoji Windows + Localized Warm Hearth Light Spill!
  if (isGable) {
    paintIllustratedWindow(ctx, 210, 185, 604, 255, { cols: 6, rows: 3, lit: litUpper, rnd });
    paintIllustratedWindow(ctx, 135, 578, 754, 288, { cols: 8, rows: 3, lit: litLowerLeft, rnd });
  } else {
    paintIllustratedWindow(ctx, 118, 178, 788, 272, { cols: 10, rows: 3, lit: litUpper, rnd });
    paintIllustratedWindow(ctx, 78, 578, 400, 290, { cols: 5, rows: 3, lit: litLowerLeft, rnd });
    paintIllustratedWindow(ctx, 548, 578, 400, 290, { cols: 5, rows: 3, lit: litLowerRight, rnd });
  }

  // === GRITTY HAND-INKED DARK KYOTO ISHIGAKI STONEWORK (NO clean vector rounded bricks!) ===
  ctx.fillStyle = '#0c1218'; // Deep dark mortar crevices
  ctx.fillRect(0, 916, 1024, 108);
  for (let r = 0; r < 2; r++) {
    let sx = r === 1 ? -40 : 0;
    while (sx < 1024) {
      const sw = 58 + Math.floor(rnd() * 68);
      const v = 34 + Math.floor(rnd() * 24);
      const y0 = 918 + r * 52;
      const h = 48 + (rnd() - 0.5) * 6;
      // Irregular hand-chiseled polygon river stone (NOT rounded vector rectangle!)
      ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 15})`;
      ctx.beginPath();
      ctx.moveTo(sx + 5 + rnd() * 5, y0 + 4 + rnd() * 4);
      ctx.lineTo(sx + sw - 5 - rnd() * 5, y0 + 3 + rnd() * 5);
      ctx.lineTo(sx + sw - 3 - rnd() * 4, y0 + h - 4 - rnd() * 4);
      ctx.lineTo(sx + 4 + rnd() * 5, y0 + h - 3 - rnd() * 4);
      ctx.closePath();
      ctx.fill();

      // Subtle mineral stipple & dark chiseled shadow along bottom face
      ctx.fillStyle = 'rgba(7, 12, 18, 0.45)';
      ctx.fillRect(sx + 6, y0 + h - 13, sw - 12, 8);
      ctx.strokeStyle = '#060b10';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      // Creamy snow tucked gently along top crevices of stones
      if (rnd() > 0.25) {
        ctx.fillStyle = `rgba(222, 224, 218, ${r === 0 ? 0.52 : 0.30})`;
        ctx.beginPath();
        ctx.ellipse(sx + sw * 0.5, y0 + 5, sw * 0.34, 4.2, (rnd() - 0.5) * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      sx += sw;
    }
  }

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.068);
  return canvas;
}

/**
 * 1024x512 Hand-Illustrated Triangular Gable Wall (妻壁) with twilight shikkui plaster & timber truss
 */
export function paintGableTriangleCanvas(seed = 202) {
  const [canvas, ctx] = createCanvas(1024, 512);
  const rnd = mulberry32(seed);

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0.0, '#465764');
  bg.addColorStop(0.5, '#647682');
  bg.addColorStop(1.0, '#3c4c57');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 75; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(218,220,214,0.08)' : 'rgba(16,28,38,0.12)';
    ctx.beginPath();
    ctx.ellipse(rnd() * 1024, rnd() * 512, 28 + rnd() * 76, 12 + rnd() * 34, rnd(), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#121a21';
  ctx.fillRect(0, 290, 1024, 28);
  ctx.fillRect(496, 0, 32, 512);
  ctx.fillRect(280, 160, 22, 352);
  ctx.fillRect(722, 160, 22, 352);
  ctx.fillRect(0, 480, 1024, 32);

  // Attic wooden louvre grille (虫籠窓)
  ctx.fillStyle = '#091016';
  ctx.fillRect(390, 345, 244, 100);
  for (let x = 406; x < 626; x += 18) {
    ctx.fillStyle = '#25323d';
    ctx.fillRect(x, 350, 6, 90);
  }

  inkLine(ctx, 0, 290, 1024, 290, rnd, { color: '#060b10', width: 3.2 });
  inkLine(ctx, 496, 0, 496, 512, rnd, { color: '#060b10', width: 3.2 });
  paintWashiTooth(ctx, 1024, 512, rnd, 0.068);
  return canvas;
}

/**
 * 1024x1024 Pure Straight Architectural Dark Charcoal Kawara Ceramic Tile Roof Painting!
 * Used on the 100% straight roof deck underneath our separate unified sculpted snow blanket —
 * ZERO wavy bent tiles! Includes crisp curved pan tiles, round cover ridges, & circular marugawara bosses!
 */
export function paintKawaraTileCanvas(seed = 305) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);

  ctx.fillStyle = '#131c24';
  ctx.fillRect(0, 0, 1024, 1024);

  const cols = 28;
  const rows = 9;
  const tw = 1024 / cols;
  const rh = 1024 / rows;

  for (let r = 0; r < rows; r++) {
    const yTop = r * rh;
    for (let c = 0; c < cols; c++) {
      const tx = c * tw;
      const shade = (rnd() - 0.5) * 10;
      // Curved concave dark ceramic pan tile (平瓦)
      const g = ctx.createLinearGradient(tx, yTop, tx + tw, yTop);
      g.addColorStop(0.00, '#0d141c');
      g.addColorStop(0.28, `rgb(${32 + shade}, ${44 + shade}, ${54 + shade})`);
      g.addColorStop(0.55, `rgb(${48 + shade}, ${64 + shade}, ${76 + shade})`);
      g.addColorStop(0.82, `rgb(${28 + shade}, ${38 + shade}, ${48 + shade})`);
      g.addColorStop(1.00, '#0b1218');
      ctx.fillStyle = g;
      ctx.fillRect(tx + 1, yTop, tw - 2, rh);

      // Raised round ceramic ridge rib (丸瓦)
      ctx.fillStyle = '#2c3d4a';
      ctx.fillRect(tx - 4, yTop, 8, rh);
      ctx.fillStyle = '#4e6372';
      ctx.fillRect(tx - 2, yTop, 2.4, rh);

      inkLine(ctx, tx + 3.5, yTop, tx + 3.5, yTop + rh, rnd, {
        color: 'rgba(6, 10, 14, 0.90)',
        width: 2.0,
        wobble: 0.5,
        steps: 4,
      });
    }
    // Crisp horizontal overlap shadow between tile courses
    ctx.fillStyle = 'rgba(5, 10, 15, 0.86)';
    ctx.fillRect(0, yTop + rh - 9, 1024, 10);
    // Subtle frost dust nestled into upper tile course laps
    if (r >= rows - 2) {
      for (let k = 0; k < 18; k++) {
        ctx.fillStyle = `rgba(222, 228, 224, ${0.22 + rnd() * 0.25})`;
        ctx.beginPath();
        ctx.ellipse(rnd() * 1024, yTop + 14 + rnd() * 34, 4 + rnd() * 9, 2 + rnd() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Traditional circular marugawara eave-end tile bosses right along bottom edge (y ~ 1004)
  for (let c = 0; c <= cols; c++) {
    const cx = c * tw;
    const cy = 1004;
    ctx.fillStyle = '#0e161e';
    ctx.beginPath();
    ctx.arc(cx, cy, tw * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#495f6e';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, tw * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#070d12';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Deep soft cast shadow where the thick snow blanket above meets the exposed lower 20% of tiles!
  const snowCast = ctx.createLinearGradient(0, 740, 0, 880);
  snowCast.addColorStop(0.0, 'rgba(6, 12, 20, 0.92)');
  snowCast.addColorStop(0.55, 'rgba(10, 18, 28, 0.55)');
  snowCast.addColorStop(1.0, 'rgba(10, 18, 28, 0.0)');
  ctx.fillStyle = snowCast;
  ctx.fillRect(0, 740, 1024, 140);

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.055);
  return canvas;
}

/**
 * 1024x1024 Unified Sculpted Snow Blanket Painting (applied to our separate thick sealed snow mesh!)
 * ZERO zigzag crease, ZERO floating snow ovals!
 * Luminous creamy ivory snow crests (#F4ECDC) + cool twilight slate-blue hollows (#A8BCCB) +
 * soft cool underside bevel near the scalloped eave lip + tactile baren/washi pigment grain!
 */
export function paintPureSnowBlanketCanvas(seed = 309) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);

  // Clean Shin-Hanga bokashi roof snow: warm parchment-ivory upper slope -> Kawase Hasui slate-blue eave slope
  // (ZERO blurry mottled polka-dot radial blobs!)
  const bg = ctx.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0.00, '#f3ead6');
  bg.addColorStop(0.36, '#ece2cc');
  bg.addColorStop(0.68, '#dfd7c6');
  bg.addColorStop(0.86, '#b5c6d2');
  bg.addColorStop(0.95, '#89a1b4');
  bg.addColorStop(1.00, '#6a8499');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Broad, smooth longitudinal wind-carved snow-drift bands (gentle horizontal tonal flow along roof length)
  for (let i = 0; i < 14; i++) {
    const y = 40 + (i / 14) * 860 + (rnd() - 0.5) * 32;
    const bandH = 38 + rnd() * 54;
    const isWarm = i < 8 ? rnd() > 0.35 : rnd() > 0.65;
    const g = ctx.createLinearGradient(0, y - bandH, 0, y + bandH);
    const col = isWarm ? 'rgba(255, 248, 232, 0.14)' : 'rgba(118, 146, 168, 0.11)';
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - bandH, 1024, bandH * 2);
  }

  // Crisp directional baren dry-brush woodblock strokes following roof pitch & eave contour
  ctx.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rnd() * 1024;
    const y = 16 + rnd() * 940;
    const len = 42 + rnd() * 135;
    const tilt = (rnd() - 0.5) * 0.14;
    const isCool = y > 620 ? rnd() > 0.32 : rnd() > 0.58;
    ctx.strokeStyle = isCool
      ? `rgba(112, 140, 162, ${0.045 + rnd() * 0.065})`
      : `rgba(255, 249, 234, ${0.065 + rnd() * 0.085})`;
    ctx.lineWidth = 1.4 + rnd() * 2.8;
    ctx.beginPath();
    ctx.moveTo(x - len * 0.5, y - Math.sin(tilt) * len * 0.5);
    ctx.quadraticCurveTo(x, y + (rnd() - 0.5) * 6, x + len * 0.5, y + Math.sin(tilt) * len * 0.5);
    ctx.stroke();
  }

  // Subtle ridge crest ambient highlight near y = 0..48
  const topHi = ctx.createLinearGradient(0, 0, 0, 56);
  topHi.addColorStop(0.0, 'rgba(255, 250, 236, 0.32)');
  topHi.addColorStop(1.0, 'rgba(255, 250, 236, 0.0)');
  ctx.fillStyle = topHi;
  ctx.fillRect(0, 0, 1024, 56);

  // Delicate subtle dry-brush sumi shadow line right at the overhanging snow underside (y = 964..1024)
  const botInk = ctx.createLinearGradient(0, 962, 0, 1024);
  botInk.addColorStop(0.0, 'rgba(20, 34, 48, 0.0)');
  botInk.addColorStop(0.72, 'rgba(24, 42, 58, 0.42)');
  botInk.addColorStop(1.0, 'rgba(14, 24, 36, 0.78)');
  ctx.fillStyle = botInk;
  ctx.fillRect(0, 962, 1024, 62);

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.075);
  return canvas;
}

/**
 * 512x512 Hand-Inked Dark Cedar Planks (for garden fence hei, engawa deck, & carved timber details)
 */
export function paintDarkCedarPlankCanvas(seed = 505) {
  const [canvas, ctx] = createCanvas(512, 512);
  const rnd = mulberry32(seed);

  ctx.fillStyle = '#182028';
  ctx.fillRect(0, 0, 512, 512);

  const count = 20;
  const pw = 512 / count;
  for (let i = 0; i < count; i++) {
    const x = i * pw;
    const d = Math.floor((rnd() - 0.5) * 14);
    ctx.fillStyle = `rgb(${26 + d}, ${33 + d}, ${40 + d})`;
    ctx.fillRect(x, 0, pw, 512);
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(6, 10, 14, 0.35)' : 'rgba(98, 118, 134, 0.10)';
      ctx.fillRect(x + 2 + rnd() * (pw - 4), 0, 1.4, 512);
    }
    inkLine(ctx, x, 0, x, 512, rnd, { color: 'rgba(6, 10, 14, 0.92)', width: 2.0, wobble: 0.9 });
  }

  // Horizontal framing rails on timber fence / deck edge
  ctx.fillStyle = '#0f161c';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 236, 512, 20);
  ctx.fillRect(0, 486, 512, 26);
  inkLine(ctx, 0, 26, 512, 26, rnd, { color: '#05090d', width: 2.4 });
  inkLine(ctx, 0, 236, 512, 236, rnd, { color: '#05090d', width: 2.2 });

  paintWashiTooth(ctx, 512, 512, rnd, 0.07);
  return canvas;
}

/**
 * 256x256 Hand-Painted Kyoto Andon Lantern Paper Panel (radial warm candle core + wooden muntins!)
 */
export function paintAndonPaperCanvas(lit = true) {
  const [canvas, ctx] = createCanvas(256, 256);
  const rnd = mulberry32(606);

  if (lit) {
    const g = ctx.createRadialGradient(128, 148, 8, 128, 128, 150);
    g.addColorStop(0.00, '#fffce6');
    g.addColorStop(0.28, '#ffe084');
    g.addColorStop(0.66, '#f29e32');
    g.addColorStop(0.92, '#c86218');
    g.addColorStop(1.00, '#8d3e0c');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#2a3d4a');
    g.addColorStop(1, '#1a2832');
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, 256, 256);

  // Warm backlit candle flame core hint inside shoji paper
  if (lit) {
    const flame = ctx.createRadialGradient(128, 156, 2, 128, 150, 44);
    flame.addColorStop(0.0, 'rgba(255, 255, 245, 0.85)');
    flame.addColorStop(0.5, 'rgba(255, 224, 124, 0.35)');
    flame.addColorStop(1.0, 'rgba(255, 190, 70, 0.0)');
    ctx.fillStyle = flame;
    ctx.fillRect(60, 80, 136, 136);
  }

  // Subtle washi fiber on lantern shoji paper
  paintWashiTooth(ctx, 256, 256, rnd, 0.05);

  // Fine crafted Kyoto shoji muntin lattice (3x3 delicate cedar bars + outer stiles)
  const frameCol = lit ? '#22140c' : '#0f1820';
  ctx.fillStyle = frameCol;
  ctx.fillRect(0, 0, 256, 15);
  ctx.fillRect(0, 241, 256, 15);
  ctx.fillRect(0, 0, 15, 256);
  ctx.fillRect(241, 0, 15, 256);

  // Crisp delicate 3x3 internal kumiko lattice muntins
  ctx.fillStyle = lit ? 'rgba(40, 22, 12, 0.88)' : 'rgba(15, 24, 32, 0.88)';
  for (const pos of [88, 166]) {
    ctx.fillRect(0, pos, 256, 6);
    ctx.fillRect(pos, 0, 6, 256);
  }

  return canvas;
}

/**
 * 1024x1024 Hand-Illustrated Snowy Courtyard Base Plinth (V2):
 * Rich creamy-to-slate twilight snow, crisper indented cool-blue snow hollows around stepping stones
 * & footprints, deep architectural shadow, warm golden hearth spill, and tactile washi pigment grain!
 */
export function paintMachiyaGroundCanvas({ seed = 404, lit = true } = {}) {
  const [canvas, ctx] = createCanvas(1024, 1024);
  const rnd = mulberry32(seed);

  const bg = ctx.createRadialGradient(512, 512, 110, 512, 512, 530);
  bg.addColorStop(0.00, '#ede5d2');
  bg.addColorStop(0.54, '#dcd8ca');
  bg.addColorStop(0.84, '#8fa6b4');
  bg.addColorStop(1.00, '#253d4b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 65; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 1024;
    const r = 42 + rnd() * 115;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, rnd() > 0.44 ? 'rgba(255,250,238,0.28)' : 'rgba(104,132,152,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-drawn irregular Kyoto granite stepping stones (with recessed cool-blue snow rims!)
  const stones = [
    [665, 360, 56, 36], [678, 438, 60, 38], [672, 518, 54, 36],
    [662, 598, 58, 38], [648, 678, 56, 34], [580, 718, 60, 34],
    [495, 728, 64, 36], [408, 722, 58, 34],
  ];
  for (const [sx, sy, sw, sh] of stones) {
    // Indented cool-slate snow depression around stone
    ctx.fillStyle = 'rgba(116, 138, 156, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, sw * 0.58, sh * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    // Irregular dark slate stone face peeking through snow
    ctx.fillStyle = '#3f505d';
    ctx.beginPath();
    ctx.moveTo(sx - sw * 0.46, sy - sh * 0.22);
    ctx.lineTo(sx - sw * 0.14, sy - sh * 0.48);
    ctx.lineTo(sx + sw * 0.44, sy - sh * 0.34);
    ctx.lineTo(sx + sw * 0.48, sy + sh * 0.28);
    ctx.lineTo(sx + sw * 0.08, sy + sh * 0.46);
    ctx.lineTo(sx - sw * 0.42, sy + sh * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(14, 24, 34, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Crisp creamy snow crust clinging to stone rim
    ctx.fillStyle = 'rgba(244, 238, 224, 0.68)';
    ctx.beginPath();
    ctx.ellipse(sx - sw * 0.12, sy - sh * 0.16, sw * 0.28, sh * 0.20, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep ambient shadow beneath machiya footprint
  const ao = ctx.createRadialGradient(485, 495, 80, 485, 495, 255);
  ao.addColorStop(0.0, 'rgba(12, 24, 36, 0.80)');
  ao.addColorStop(0.7, 'rgba(24, 44, 58, 0.42)');
  ao.addColorStop(1.0, 'rgba(24, 44, 58, 0.0)');
  ctx.fillStyle = ao;
  ctx.fillRect(170, 210, 640, 600);

  // Warm golden hearth & lantern light spilling warmly onto the snowy stone threshold
  if (lit) {
    const lightPools = [
      { x: 642, y: 465, r: 205, a: 0.66 },
      { x: 635, y: 615, r: 190, a: 0.64 },
      { x: 495, y: 690, r: 205, a: 0.60 },
    ];
    for (const lp of lightPools) {
      const g = ctx.createRadialGradient(lp.x, lp.y, 12, lp.x, lp.y, lp.r);
      g.addColorStop(0.00, `rgba(255, 194, 82, ${lp.a})`);
      g.addColorStop(0.40, `rgba(240, 152, 52, ${lp.a * 0.56})`);
      g.addColorStop(0.76, `rgba(208, 114, 34, ${lp.a * 0.16})`);
      g.addColorStop(1.00, 'rgba(208, 114, 34, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, lp.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp indented cool-blue snow footprints with tiny sunlit highlight rim!
  for (let k = 0; k < 11; k++) {
    const fx = 724 - k * 14 + (k % 2 ? 7 : -7);
    const fy = 776 - k * 24;
    ctx.fillStyle = 'rgba(248, 242, 228, 0.65)';
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy + 2, 9, 5.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(84, 108, 128, 0.72)';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 8, 4.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  paintWashiTooth(ctx, 1024, 1024, rnd, 0.068);
  return canvas;
}
