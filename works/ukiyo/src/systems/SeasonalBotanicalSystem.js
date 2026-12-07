// Seasonal Botanical Decoration System V17 (池坊花道 × 琳派三层景深四季花艺系统)
// High-DPI 960x720 offscreen Canvas 2D Nihonga / Sumi-e / Rinpa renderer for the washitsu lower-left alcove:
//   - kyoto  : Ancient gnarled winter Ume plum (紅梅古木), lichen moss dots, snow ridges, 24+ ruby blossoms (front, 3/4 cupped, buds) & fallen petals
//   - sakura : Weeping Sumizome cherry (枝垂れ墨染桜), lenticel bark, bronze-russet young leaves, 30+ shell-pink notched blossoms & fallen petals
//   - autumn : Takao Momiji maple (高雄古紅葉), tiered Rinpa sprays, 28+ 7-lobed palmate leaves in 4 Nihonga mineral palettes & fallen leaves
//   - wave   : Kano-school coastal black pine (狩野派磯馴黒松), scaly tortoiseshell bark, 18 razor-sharp malachite needle fans, cones & fallen needles
// Renders 3 depth planes (far misty spray, mid structural bough, near hero focal blooms) + dual wall shadows + static fallen petals.

const WORLD_IDS = ['kyoto', 'sakura', 'autumn', 'wave'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return [
    uu * u * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + tt * t * p3[0],
    uu * u * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + tt * t * p3[1],
  ];
}

function cubicTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

// Calligraphic woody bough with gnarl knots, bark dry-brush feibai, celadon moss dots, snow ridges & raking sun rim
function strokeCalligraphicBranch(ctx, pts, w0, w1, opts, rng) {
  const {
    darkCol = '#1e1613',
    midCol = '#47362b',
    hiCol = '#8a7360',
    sunRimCol = 'rgba(232, 198, 152, 0.28)',
    gnarl = 2.0,
    snow = false,
    lenticels = false,
    pineScales = false,
    moss = false,
    dryBrush = false,
    steps = 46,
  } = opts;

  const [p0, p1, p2, p3] = pts;
  const left = [];
  const right = [];
  const spine = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [cx, cy] = cubicPoint(p0, p1, p2, p3, t);
    const [tx, ty] = cubicTangent(p0, p1, p2, p3, t);
    const nx = -ty;
    const ny = tx;
    const knot = Math.sin(t * Math.PI * 5.6 + rng() * 0.45) * gnarl * (1 - t * 0.62);
    const swell = (Math.abs(t - 0.34) < 0.08 || Math.abs(t - 0.68) < 0.07) ? gnarl * 0.55 : 0;
    const jitter = (rng() - 0.5) * gnarl * 0.5;
    const halfW = Math.max(0.65, (w0 + (w1 - w0) * Math.pow(t, 0.82)) * 0.5 + knot * 0.26 + swell);
    const ox = cx + nx * (knot * 0.42 + jitter);
    const oy = cy + ny * (knot * 0.42 + jitter);
    spine.push([ox, oy, nx, ny, halfW, t]);
    left.push([ox + nx * halfW, oy + ny * halfW]);
    right.push([ox - nx * halfW, oy - ny * halfW]);
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();

  const grad = ctx.createLinearGradient(p0[0], p0[1], p3[0], p3[1]);
  grad.addColorStop(0, darkCol);
  grad.addColorStop(0.48, midCol);
  grad.addColorStop(1, darkCol);
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner bark dry-brush / sumi-e grain strokes
  ctx.lineCap = 'round';
  for (let pass = 0; pass < (dryBrush ? 4 : 2); pass++) {
    ctx.beginPath();
    const offsetFrac = pass === 0 ? -0.38 : pass === 1 ? 0.26 : pass === 2 ? -0.12 : 0.42;
    let started = false;
    for (let i = 0; i < spine.length; i++) {
      const [ox, oy, nx, ny, hw, t] = spine[i];
      if (dryBrush && rng() < 0.20) {
        started = false;
        continue;
      }
      const bx = ox + nx * hw * offsetFrac;
      const by = oy + ny * hw * offsetFrac;
      if (!started) {
        ctx.moveTo(bx, by);
        started = true;
      } else {
        ctx.lineTo(bx, by);
      }
      if (t > 0.95) break;
    }
    ctx.strokeStyle = (pass === 0 || pass === 2) ? hiCol : darkCol;
    ctx.globalAlpha = pass === 0 ? 0.44 : pass === 2 ? 0.26 : 0.48;
    ctx.lineWidth = Math.max(0.9, (w0 + w1) * (pass === 0 ? 0.11 : 0.13));
    ctx.stroke();
  }

  // Raking 38-deg upper-right sunlight rim along upper/right-facing bark edge
  ctx.beginPath();
  let rimStarted = false;
  for (let i = 1; i < spine.length - 3; i++) {
    const [ox, oy, nx, ny, hw] = spine[i];
    const sign = (nx * 0.62 - ny * 0.78) >= 0 ? 1 : -1;
    const rx = ox + nx * sign * hw * 0.74;
    const ry = oy + ny * sign * hw * 0.74;
    if (!rimStarted) { ctx.moveTo(rx, ry); rimStarted = true; }
    else ctx.lineTo(rx, ry);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = sunRimCol;
  ctx.lineWidth = Math.max(0.85, w0 * 0.065);
  ctx.stroke();

  // Cherry bark horizontal lenticels (皮目)
  if (lenticels) {
    ctx.globalAlpha = 0.42;
    ctx.strokeStyle = '#241a13';
    for (let i = 3; i < spine.length - 4; i += 3) {
      const [ox, oy, nx, ny, hw] = spine[i];
      if (hw < 2.2) continue;
      ctx.beginPath();
      ctx.moveTo(ox - nx * hw * 0.56, oy - ny * hw * 0.56);
      ctx.lineTo(ox + nx * hw * 0.50, oy + ny * hw * 0.50);
      ctx.lineWidth = 1.0 + rng() * 0.8;
      ctx.stroke();
    }
  }

  // Tortoiseshell scaly bark fissures for old coastal black pine (亀甲樹皮)
  if (pineScales) {
    for (let i = 2; i < spine.length - 5; i += 2) {
      const [ox, oy, nx, ny, hw] = spine[i];
      if (hw < 3.5) continue;
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = '#1b1612';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(ox + (rng() - 0.5) * hw * 0.4, oy + (rng() - 0.5) * hw * 0.4, hw * 0.48, hw * 0.28, Math.atan2(ny, nx), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Celadon-sage old-bark lichen moss flecks (苔点)
  if (moss) {
    for (let i = 2; i < spine.length - 8; i += 3) {
      const [ox, oy, nx, ny, hw] = spine[i];
      if (hw < 2.8 || rng() > 0.58) continue;
      const side = (rng() - 0.35) * hw * 0.72;
      const mx = ox + nx * side;
      const my = oy + ny * side;
      const mr = 1.4 + rng() * Math.min(3.8, hw * 0.28);
      ctx.globalAlpha = 0.46 + rng() * 0.28;
      ctx.fillStyle = rng() > 0.45 ? '#738562' : '#96a680';
      ctx.beginPath();
      ctx.ellipse(mx, my, mr * 1.25, mr * 0.85, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft winter snow patches along upper-facing gnarled plum boughs
  if (snow) {
    for (let i = 3; i < spine.length - 5; i++) {
      const [ox, oy, nx, ny, hw, t] = spine[i];
      const sign = ny < 0 ? 1 : -1;
      if (Math.abs(ny) < 0.28) continue;
      const patch = Math.sin(t * 12.0 + 0.8) * 0.5 + 0.5;
      if (patch < 0.48) continue;
      const sx = ox + nx * sign * hw * 0.64;
      const sy = oy + ny * sign * hw * 0.64 - 0.6;
      const r = Math.max(1.4, hw * (0.36 + 0.38 * patch));
      const sg = ctx.createRadialGradient(sx, sy - r * 0.18, 0.2, sx, sy, r * 1.6);
      sg.addColorStop(0, 'rgba(245, 248, 253, 0.80)');
      sg.addColorStop(0.55, 'rgba(220, 230, 242, 0.44)');
      sg.addColorStop(1, 'rgba(198, 214, 230, 0)');
      ctx.fillStyle = sg;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 1.5, r * 0.74, Math.atan2(nx, -ny), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  return spine;
}

// === 01 KYOTO: Winter Red Plum (紅梅古木) ===
function paintUmeBlossom(ctx, x, y, radius, rot, openAmt, tiltY, withSnow, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, tiltY);

  // Dark burgundy calyx cup visible on tilted blossoms
  ctx.fillStyle = '#361519';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.12 * (1 - tiltY + 0.2), radius * 0.36, radius * 0.30, 0, 0, Math.PI * 2);
  ctx.fill();

  const petals = 5;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    const pr = radius * (0.58 + rng() * 0.07) * openAmt;
    const px = Math.cos(a) * radius * 0.52 * openAmt;
    const py = Math.sin(a) * radius * 0.52 * openAmt;

    const grad = ctx.createRadialGradient(px * 0.30, py * 0.30, pr * 0.10, px, py, pr * 1.15);
    grad.addColorStop(0.0, '#520d16');
    grad.addColorStop(0.42, '#9e1e29');
    grad.addColorStop(0.80, '#cf434d');
    grad.addColorStop(1.0, '#eb8388');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 0.96, pr * 0.88, a, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(252, 210, 206, 0.38)';
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  // Deep ruby heart + radiating gold-filament stamens (金蕊)
  ctx.fillStyle = '#3d0a11';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(252, 236, 204, 0.90)';
  ctx.lineWidth = 0.85;
  const stamenCount = 14;
  for (let i = 0; i < stamenCount; i++) {
    const a = (i / stamenCount) * Math.PI * 2 + rng() * 0.22;
    const len = radius * (0.38 + rng() * 0.24);
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.fillStyle = '#fbe8b0';
    ctx.beginPath();
    ctx.arc(ex, ey, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  if (withSnow) {
    const sg = ctx.createRadialGradient(0, -radius * 0.68, 0.5, 0, -radius * 0.62, radius * 0.46);
    sg.addColorStop(0, 'rgba(248, 251, 255, 0.84)');
    sg.addColorStop(1, 'rgba(222, 234, 246, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.64, radius * 0.44, radius * 0.20, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function paintUmeBud(ctx, x, y, scale, rot, pale = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.fillStyle = '#321618';
  ctx.beginPath();
  ctx.moveTo(-4.0 * scale, 1.8 * scale);
  ctx.quadraticCurveTo(0, -4.0 * scale, 4.0 * scale, 1.8 * scale);
  ctx.quadraticCurveTo(0, 4.2 * scale, -4.0 * scale, 1.8 * scale);
  ctx.fill();

  const bg = ctx.createRadialGradient(-1.4 * scale, -5.2 * scale, 0.4, 0, -3.8 * scale, 6.2 * scale);
  bg.addColorStop(0, pale ? '#f7b4b6' : '#ef8d8b');
  bg.addColorStop(0.52, pale ? '#cf4c56' : '#b22631');
  bg.addColorStop(1, '#581018');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, -4.2 * scale, 4.0 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintKyotoPlum(farCtx, midCtx, nearCtx, fallenCtx, W, H) {
  const rng = mulberry32(1017);
  // 1) Far atmospheric plum twigs
  farCtx.save();
  farCtx.globalAlpha = 0.52;
  strokeCalligraphicBranch(farCtx, [[20, H - 60], [120, H - 210], [210, H - 350], [310, H - 510]], 14, 2.2, { darkCol: '#241c19', midCol: '#42352e', hiCol: '#6e5c50', gnarl: 1.8 }, rng);
  strokeCalligraphicBranch(farCtx, [[210, H - 180], [350, H - 240], [480, H - 280], [600, H - 320]], 11, 2.0, { darkCol: '#241c19', midCol: '#42352e', hiCol: '#6e5c50', gnarl: 1.5 }, rng);
  for (const [bx, by, r, rot] of [[186, H - 318, 17, 0.4], [278, H - 462, 15, -0.3], [438, H - 266, 16, 0.7], [552, H - 304, 14, -0.5]]) {
    paintUmeBlossom(farCtx, bx, by, r, rot, 0.88, 0.78, false, rng);
  }
  farCtx.restore();

  // 2) Mid Hero gnarled Ume trunk & Ikenobo Shin-Soe-Hikae triad
  strokeCalligraphicBranch(midCtx, [[-28, H + 18], [112, H - 128], [268, H - 218], [568, H - 425]], 42, 4.8, {
    darkCol: '#281f1b', midCol: '#58463a', hiCol: '#9e8a7a', gnarl: 4.2, snow: true, moss: true, dryBrush: true,
  }, rng);
  // Upright Hikae angular fork
  strokeCalligraphicBranch(midCtx, [[146, H - 165], [174, H - 312], [238, H - 448], [326, H - 575]], 21, 3.0, {
    darkCol: '#281f1b', midCol: '#554438', hiCol: '#988474', gnarl: 3.1, snow: true, moss: true, dryBrush: true,
  }, rng);
  // Sweeping horizontal Soe shoot skimming along the lower rail
  strokeCalligraphicBranch(midCtx, [[296, H - 248], [442, H - 210], [618, H - 214], [798, H - 246]], 17.5, 2.5, {
    darkCol: '#2a201c', midCol: '#564539', hiCol: '#948070', gnarl: 2.4, snow: true, moss: true,
  }, rng);
  // Crisp angular plum spurs (梅枝の折れ)
  strokeCalligraphicBranch(midCtx, [[202, H - 360], [156, H - 432], [126, H - 498], [98, H - 568]], 8.2, 1.6, { darkCol: '#2d231e', midCol: '#59473b', hiCol: '#8f7b6c', gnarl: 1.5, snow: true }, rng);
  strokeCalligraphicBranch(midCtx, [[388, H - 306], [438, H - 386], [492, H - 452], [552, H - 512]], 8.5, 1.6, { darkCol: '#2d231e', midCol: '#59473b', hiCol: '#8f7b6c', gnarl: 1.4, snow: true }, rng);
  strokeCalligraphicBranch(midCtx, [[508, H - 218], [568, H - 162], [642, H - 138], [724, H - 144]], 7.2, 1.5, { darkCol: '#2d231e', midCol: '#59473b', hiCol: '#8f7b6c', gnarl: 1.3 }, rng);
  strokeCalligraphicBranch(midCtx, [[242, H - 210], [292, H - 142], [358, H - 108], [428, H - 96]], 7.4, 1.5, { darkCol: '#2d231e', midCol: '#59473b', hiCol: '#8f7b6c', gnarl: 1.2 }, rng);

  const midBlossoms = [
    [136, H - 486, 22, -0.3, 0.96, 0.92, true],
    [186, H - 392, 24, 0.4, 1.0, 0.98, true],
    [224, H - 434, 19, 1.1, 0.90, 0.72, false],
    [282, H - 512, 21, -0.5, 0.95, 0.88, true],
    [256, H - 268, 25, 0.2, 1.0, 0.96, true],
    [322, H - 246, 20, -0.8, 0.92, 0.76, false],
    [396, H - 298, 24, 0.35, 1.0, 0.95, true],
    [452, H - 396, 21, -0.4, 0.94, 0.85, false],
    [514, H - 468, 19, 0.6, 0.90, 0.80, true],
    [496, H - 352, 23, -0.25, 0.98, 0.94, false],
    [556, H - 418, 20, 0.45, 0.92, 0.82, true],
    [468, H - 216, 24, 0.15, 1.0, 0.96, true],
    [528, H - 208, 19, -0.65, 0.88, 0.74, false],
    [618, H - 218, 23, 0.38, 0.96, 0.92, true],
    [694, H - 232, 20, -0.42, 0.92, 0.84, false],
    [632, H - 142, 19, 0.55, 0.90, 0.86, false],
    [354, H - 116, 21, -0.35, 0.94, 0.90, false],
    [142, H - 236, 20, 0.72, 0.90, 0.78, true],
  ];
  for (const [x, y, r, rot, op, ty, sn] of midBlossoms) paintUmeBlossom(midCtx, x, y, r, rot, op, ty, sn, rng);

  const buds = [
    [104, H - 556, 1.25, -0.36, false], [122, H - 522, 1.10, -0.52, true],
    [314, H - 562, 1.20, 0.48, false],  [296, H - 538, 1.05, 0.65, true],
    [544, H - 504, 1.18, 0.62, false],  [568, H - 432, 1.12, 0.78, true],
    [758, H - 242, 1.22, 0.95, false],  [792, H - 248, 1.04, 1.12, true],
    [714, H - 144, 1.12, 1.18, false],  [586, H - 156, 1.15, 0.85, true],
    [418, H - 98, 1.14, 1.22, false],   [292, H - 150, 1.18, 0.92, false],
    [168, H - 324, 1.22, -0.48, true],  [358, H - 266, 1.18, 0.54, false],
  ];
  for (const [x, y, s, rot, p] of buds) paintUmeBud(midCtx, x, y, s, rot, p);

  // 3) Near Hero focal blossoms (1.35x scale, crisp sunlit foreground focus)
  const nearBlossoms = [
    [214, H - 332, 31, -0.18, 1.0, 0.98, true],
    [352, H - 278, 33, 0.24, 1.0, 1.0, true],
    [432, H - 224, 29, -0.42, 0.98, 0.94, false],
    [578, H - 212, 28, 0.32, 0.98, 0.96, true],
  ];
  for (const [x, y, r, rot, op, ty, sn] of nearBlossoms) paintUmeBlossom(nearCtx, x, y, r, rot, op, ty, sn, rng);

  // 4) Fallen ruby Ume petals resting quietly near the koshi-mikiri rail (もののあはれ)
  for (const [fx, fy, fr, frot] of [[310, H - 62, 9.5, 0.35], [468, H - 44, 8.5, -0.48], [592, H - 56, 9.0, 0.82], [238, H - 38, 7.8, -0.22]]) {
    fallenCtx.save();
    fallenCtx.translate(fx, fy);
    fallenCtx.rotate(frot);
    fallenCtx.fillStyle = 'rgba(12, 6, 5, 0.42)';
    fallenCtx.beginPath();
    fallenCtx.ellipse(1.8, 2.4, fr * 1.05, fr * 0.58, 0, 0, Math.PI * 2);
    fallenCtx.fill();
    const pg = fallenCtx.createRadialGradient(-fr * 0.2, -fr * 0.1, 1, 0, 0, fr);
    pg.addColorStop(0, '#e6787e');
    pg.addColorStop(0.65, '#b62833');
    pg.addColorStop(1, '#6e141c');
    fallenCtx.fillStyle = pg;
    fallenCtx.beginPath();
    fallenCtx.ellipse(0, 0, fr, fr * 0.56, 0, 0, Math.PI * 2);
    fallenCtx.fill();
    fallenCtx.restore();
  }
}

// === 02 SAKURA: Weeping Sumizome Cherry (枝垂れ墨染桜) ===
function paintSakuraLeaf(ctx, x, y, len, wid, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const grad = ctx.createLinearGradient(0, 0, len, 0);
  grad.addColorStop(0, '#68482c');
  grad.addColorStop(0.55, '#9d7446');
  grad.addColorStop(1, '#c79c64');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.28, -wid, len * 0.72, -wid * 0.72, len, 0);
  ctx.bezierCurveTo(len * 0.72, wid * 0.72, len * 0.28, wid, 0, 0);
  ctx.fill();

  ctx.strokeStyle = 'rgba(66, 42, 24, 0.56)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(len * 0.92, 0);
  ctx.stroke();

  ctx.lineWidth = 0.62;
  for (let i = 1; i <= 5; i++) {
    const f = i / 6.2;
    const vx = len * f;
    const vw = wid * Math.sin(f * Math.PI) * 0.68;
    ctx.beginPath();
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx + len * 0.11, -vw);
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx + len * 0.11, vw);
    ctx.stroke();
  }
  ctx.restore();
}

function paintSakuraBlossom(ctx, x, y, radius, rot, tiltY, blushBoost, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, tiltY);

  if (tiltY < 0.82) {
    // Visible crimson-green cherry calyx tube on 3/4 side-facing blossoms
    ctx.fillStyle = '#6d3e42';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.24, radius * 0.22, radius * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + (rng() - 0.5) * 0.10;
    ctx.save();
    ctx.rotate(a);

    const grad = ctx.createLinearGradient(0, 0, 0, -radius * 1.12);
    grad.addColorStop(0.0, blushBoost ? 'rgba(226, 148, 164, 0.96)' : 'rgba(228, 168, 178, 0.95)');
    grad.addColorStop(0.32, 'rgba(252, 222, 229, 0.96)');
    grad.addColorStop(0.76, 'rgba(255, 246, 247, 0.97)');
    grad.addColorStop(1.0, 'rgba(255, 252, 250, 0.90)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.08);
    ctx.bezierCurveTo(-radius * 0.48, -radius * 0.34, -radius * 0.54, -radius * 0.94, -radius * 0.15, -radius * 1.07);
    ctx.lineTo(0, -radius * 0.87);
    ctx.lineTo(radius * 0.15, -radius * 1.07);
    ctx.bezierCurveTo(radius * 0.54, -radius * 0.94, radius * 0.48, -radius * 0.34, 0, -radius * 0.08);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(218, 166, 176, 0.36)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.restore();
  }

  // Soft crimson star throat + delicate golden-tipped stamens
  ctx.fillStyle = 'rgba(196, 98, 116, 0.42)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(208, 122, 136, 0.76)';
  ctx.lineWidth = 0.78;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + rng() * 0.24;
    const l = radius * (0.34 + rng() * 0.18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l);
    ctx.stroke();
    ctx.fillStyle = '#ebd082';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * l, Math.sin(a) * l, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function paintSakuraBranch(farCtx, midCtx, nearCtx, fallenCtx, W, H) {
  const rng = mulberry32(2029);
  // 1) Far soft weeping cherry sprays
  farCtx.save();
  farCtx.globalAlpha = 0.54;
  strokeCalligraphicBranch(farCtx, [[30, H - 80], [150, H - 250], [260, H - 410], [360, H - 540]], 13, 2.0, { darkCol: '#342a1f', midCol: '#5b4b38', hiCol: '#85735c', gnarl: 1.4 }, rng);
  strokeCalligraphicBranch(farCtx, [[260, H - 220], [420, H - 280], [560, H - 300], [690, H - 260]], 10, 1.6, { darkCol: '#342a1f', midCol: '#5b4b38', hiCol: '#85735c', gnarl: 1.2 }, rng);
  for (const [x, y, r] of [[218, H - 356, 22], [326, H - 498, 20], [492, H - 292, 23], [634, H - 278, 20], [164, H - 278, 21]]) {
    paintSakuraBlossom(farCtx, x, y, r, rng() * 3, 0.88, false, rng);
  }
  farCtx.restore();

  // 2) Mid Hero gnarled cherry bough + weeping cascading twigs
  strokeCalligraphicBranch(midCtx, [[-26, H + 18], [124, H - 122], [292, H - 212], [588, H - 398]], 38, 4.4, {
    darkCol: '#3a2e22', midCol: '#6b5942', hiCol: '#a28e72', gnarl: 3.0, lenticels: true, moss: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[168, H - 166], [208, H - 318], [284, H - 446], [376, H - 558]], 18.5, 2.6, {
    darkCol: '#3d3124', midCol: '#6e5c45', hiCol: '#a69174', gnarl: 2.2, lenticels: true, moss: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[318, H - 238], [468, H - 196], [642, H - 208], [812, H - 242]], 15.0, 2.2, {
    darkCol: '#3f3326', midCol: '#705e47', hiCol: '#a89376', gnarl: 1.8, lenticels: true,
  }, rng);
  // Graceful weeping cherry shoots (枝垂れ)
  strokeCalligraphicBranch(midCtx, [[238, H - 362], [192, H - 422], [150, H - 438], [116, H - 386]], 6.8, 1.3, { darkCol: '#433628', midCol: '#736048', hiCol: '#a28d71', gnarl: 1.0 }, rng);
  strokeCalligraphicBranch(midCtx, [[442, H - 314], [506, H - 378], [568, H - 392], [622, H - 338]], 7.0, 1.3, { darkCol: '#433628', midCol: '#736048', hiCol: '#a28d71', gnarl: 1.0 }, rng);
  strokeCalligraphicBranch(midCtx, [[556, H - 206], [628, H - 158], [704, H - 134], [768, H - 108]], 6.2, 1.2, { darkCol: '#433628', midCol: '#736048', hiCol: '#a28d71', gnarl: 0.9 }, rng);
  strokeCalligraphicBranch(midCtx, [[274, H - 204], [336, H - 138], [404, H - 104], [472, H - 86]], 6.4, 1.2, { darkCol: '#433628', midCol: '#736048', hiCol: '#a28d71', gnarl: 0.9 }, rng);

  // Bronze-russet young cherry leaves (若葉)
  const leaves = [
    [224, H - 332, 62, 19, -2.30], [268, H - 396, 66, 20, -0.82], [332, H - 488, 56, 17, -1.35],
    [386, H - 274, 64, 19, 0.52],  [468, H - 228, 58, 18, 0.88],  [518, H - 356, 56, 17, -0.48],
    [618, H - 224, 58, 18, 0.34],  [698, H - 236, 52, 16, 0.68],  [188, H - 228, 56, 17, -2.52],
    [402, H - 122, 50, 15, 0.95],  [668, H - 152, 50, 15, 0.42],  [146, H - 418, 52, 16, 2.45],
  ];
  for (const [lx, ly, len, wid, rot] of leaves) paintSakuraLeaf(midCtx, lx, ly, len, wid, rot);

  // Drooping crimson pedicels & pink cherry buds
  midCtx.save();
  midCtx.strokeStyle = 'rgba(124, 78, 62, 0.78)';
  midCtx.lineWidth = 1.35;
  const buds = [
    [136, H - 416, 112, H - 384], [358, H - 536, 384, H - 568], [596, H - 368, 628, H - 334],
    [778, H - 238, 816, H - 246], [734, H - 126, 770, H - 104], [438, H - 98, 476, H - 82],
    [206, H - 430, 182, H - 462], [546, H - 386, 574, H - 414], [656, H - 212, 686, H - 184],
  ];
  for (const [x0, y0, x1, y1] of buds) {
    midCtx.beginPath();
    midCtx.moveTo(x0, y0);
    midCtx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 6, x1, y1);
    midCtx.stroke();
    midCtx.fillStyle = '#6e4238';
    midCtx.beginPath();
    midCtx.arc(x1, y1, 3.2, 0, Math.PI * 2);
    midCtx.fill();
    const bg = midCtx.createRadialGradient(x1, y1 - 4, 0.5, x1, y1 - 3, 7.8);
    bg.addColorStop(0, '#fff5f7');
    bg.addColorStop(0.60, '#f4b8c6');
    bg.addColorStop(1, '#c86c84');
    midCtx.fillStyle = bg;
    midCtx.beginPath();
    midCtx.ellipse(x1 + 2.0, y1 - 4.4, 4.8, 7.2, 0.42, 0, Math.PI * 2);
    midCtx.fill();
  }
  midCtx.restore();

  // Lush clustered Sumizome Sakura blossoms (24 mid-layer blooms)
  const midBlossoms = [
    [156, H - 428, 25, -0.3, 0.90, true], [198, H - 398, 27, 0.4, 0.96, false],
    [244, H - 352, 26, -0.5, 0.94, true], [286, H - 436, 28, 0.2, 0.98, false],
    [324, H - 476, 24, -0.6, 0.84, true], [358, H - 524, 22, 0.5, 0.78, false],
    [274, H - 252, 28, 0.15, 0.96, true], [338, H - 232, 25, -0.45, 0.88, false],
    [412, H - 294, 27, 0.35, 0.95, true], [468, H - 342, 26, -0.25, 0.92, false],
    [522, H - 376, 24, 0.55, 0.86, true], [574, H - 362, 23, -0.4, 0.76, false],
    [548, H - 384, 26, 0.18, 0.94, false], [572, H - 392, 22, -0.5, 0.82, true],
    [478, H - 208, 27, 0.28, 0.96, false], [542, H - 202, 25, -0.38, 0.90, true],
    [618, H - 214, 27, 0.42, 0.95, false], [684, H - 226, 24, -0.32, 0.88, true],
    [746, H - 236, 22, 0.52, 0.80, false], [652, H - 154, 24, -0.22, 0.90, true],
    [712, H - 134, 21, 0.48, 0.82, false], [356, H - 128, 25, -0.36, 0.92, true],
    [412, H - 106, 22, 0.32, 0.84, false], [174, H - 246, 24, 0.62, 0.86, true],
  ];
  for (const [bx, by, r, rot, ty, bl] of midBlossoms) paintSakuraBlossom(midCtx, bx, by, r, rot, ty, bl, rng);

  // 3) Near Hero focal blossoms catching spring komorebi sunlight
  const nearBlossoms = [
    [228, H - 308, 34, -0.16, 0.98, true],
    [374, H - 266, 36, 0.22, 1.0, false],
    [496, H - 220, 33, -0.34, 0.96, true],
    [594, H - 206, 31, 0.28, 0.96, false],
    [306, H - 404, 32, -0.24, 0.95, true],
  ];
  for (const [bx, by, r, rot, ty, bl] of nearBlossoms) paintSakuraBlossom(nearCtx, bx, by, r, rot, ty, bl, rng);

  // 4) Fallen notched sakura petals resting quietly below
  for (const [fx, fy, fr, frot] of [[292, H - 58, 12.0, 0.28], [446, H - 42, 11.0, -0.52], [584, H - 54, 11.5, 0.74], [692, H - 36, 10.0, -0.18]]) {
    fallenCtx.save();
    fallenCtx.translate(fx, fy);
    fallenCtx.rotate(frot);
    fallenCtx.fillStyle = 'rgba(14, 8, 6, 0.38)';
    fallenCtx.beginPath();
    fallenCtx.ellipse(1.6, 2.2, fr * 0.95, fr * 0.55, 0, 0, Math.PI * 2);
    fallenCtx.fill();
    const pg = fallenCtx.createLinearGradient(-fr, 0, fr, 0);
    pg.addColorStop(0, '#f2bcc8');
    pg.addColorStop(1, '#fff8f8');
    fallenCtx.fillStyle = pg;
    fallenCtx.beginPath();
    fallenCtx.moveTo(-fr, 0);
    fallenCtx.quadraticCurveTo(0, -fr * 0.65, fr, -fr * 0.18);
    fallenCtx.lineTo(fr * 0.78, 0);
    fallenCtx.lineTo(fr, fr * 0.18);
    fallenCtx.quadraticCurveTo(0, fr * 0.65, -fr, 0);
    fallenCtx.fill();
    fallenCtx.restore();
  }
}

// === 03 AUTUMN: Takao Momiji Red Maple (高雄古紅葉) ===
function paintMomijiLeaf(ctx, x, y, radius, rot, tiltY, palette, rng) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, tiltY);

  ctx.strokeStyle = 'rgba(78, 34, 32, 0.82)';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(0, radius * 0.46);
  ctx.quadraticCurveTo(radius * 0.10, radius * 0.20, 0, 0);
  ctx.stroke();

  const lobeAngles = [-2.24, -1.52, -0.78, 0.0, 0.78, 1.52, 2.24];
  const lobeLens = [0.46, 0.76, 0.94, 1.10, 0.94, 0.76, 0.46];
  const lobeWids = [0.16, 0.22, 0.26, 0.28, 0.26, 0.22, 0.16];

  const [cBase, cMid, cTip] = palette;
  const grad = ctx.createRadialGradient(0, -radius * 0.14, radius * 0.05, 0, -radius * 0.34, radius * 1.16);
  grad.addColorStop(0, cBase);
  grad.addColorStop(0.56, cMid);
  grad.addColorStop(1, cTip);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, radius * 0.08);
  for (let i = 0; i < lobeAngles.length; i++) {
    const a = lobeAngles[i] - Math.PI * 0.5;
    const len = radius * lobeLens[i] * (0.94 + rng() * 0.12);
    const w = radius * lobeWids[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const py = ca;
    ctx.quadraticCurveTo(ca * len * 0.55 + px * w * 0.56, sa * len * 0.55 + py * w * 0.56, ca * len, sa * len);
    ctx.quadraticCurveTo(ca * len * 0.55 - px * w * 0.56, sa * len * 0.55 - py * w * 0.56, ca * radius * 0.16 - px * w * 0.24, sa * radius * 0.16 - py * w * 0.24);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(226, 232, 246, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(252, 212, 162, 0.44)';
  ctx.lineWidth = 0.76;
  for (let i = 1; i < lobeAngles.length - 1; i++) {
    const a = lobeAngles[i] - Math.PI * 0.5;
    const len = radius * lobeLens[i] * 0.84;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function paintAutumnMaple(farCtx, midCtx, nearCtx, fallenCtx, W, H) {
  const rng = mulberry32(3041);
  const deepPal = ['#561620', '#862129', '#b6302d'];
  const winePal = ['#741e26', '#b22a2a', '#dc462e'];
  const crimsonPal = ['#8c2529', '#c93b2b', '#e65e30'];
  const moonTipPal = ['#b43129', '#e0622c', '#eab048'];

  // 1) Far shadow-layer maple sprays
  farCtx.save();
  farCtx.globalAlpha = 0.58;
  strokeCalligraphicBranch(farCtx, [[24, H - 70], [148, H - 236], [254, H - 392], [352, H - 522]], 13, 2.0, { darkCol: '#281a17', midCol: '#4f352d', hiCol: '#7a594c', gnarl: 1.4 }, rng);
  strokeCalligraphicBranch(farCtx, [[248, H - 208], [418, H - 266], [568, H - 284], [692, H - 252]], 10, 1.8, { darkCol: '#281a17', midCol: '#4f352d', hiCol: '#7a594c', gnarl: 1.2 }, rng);
  for (const [x, y, r, rot] of [[194, H - 326, 42, -0.5], [298, H - 468, 38, 0.3], [456, H - 274, 44, 0.6], [612, H - 268, 40, -0.4], [154, H - 248, 38, -0.8], [358, H - 344, 42, 0.2]]) {
    paintMomijiLeaf(farCtx, x, y, r, rot, 0.84, deepPal, rng);
  }
  farCtx.restore();

  // 2) Mid Hero sinuous Momiji bough + tiered Rinpa horizontal foliage planes
  strokeCalligraphicBranch(midCtx, [[-26, H + 18], [116, H - 122], [284, H - 216], [576, H - 408]], 36, 4.2, {
    darkCol: '#32201b', midCol: '#69483b', hiCol: '#a27a67', sunRimCol: 'rgba(196, 212, 240, 0.26)', gnarl: 2.8, moss: true, dryBrush: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[162, H - 166], [204, H - 314], [278, H - 442], [368, H - 548]], 17.5, 2.6, {
    darkCol: '#34221d', midCol: '#6c4a3d', hiCol: '#a47c69', sunRimCol: 'rgba(196, 212, 240, 0.24)', gnarl: 2.0, moss: true, dryBrush: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[312, H - 238], [462, H - 196], [638, H - 208], [806, H - 244]], 14.5, 2.2, {
    darkCol: '#36241e', midCol: '#6e4d40', hiCol: '#a67e6b', sunRimCol: 'rgba(196, 212, 240, 0.22)', gnarl: 1.7,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[226, H - 352], [176, H - 424], [142, H - 478], [112, H - 534]], 6.8, 1.4, { darkCol: '#382620', midCol: '#6d4c3f', hiCol: '#9c7564', gnarl: 1.1 }, rng);
  strokeCalligraphicBranch(midCtx, [[428, H - 312], [496, H - 384], [558, H - 434], [622, H - 468]], 7.0, 1.4, { darkCol: '#382620', midCol: '#6d4c3f', hiCol: '#9c7564', gnarl: 1.1 }, rng);
  strokeCalligraphicBranch(midCtx, [[542, H - 206], [618, H - 156], [696, H - 132], [764, H - 138]], 6.4, 1.3, { darkCol: '#382620', midCol: '#6d4c3f', hiCol: '#9c7564', gnarl: 1.0 }, rng);

  const midLeaves = [
    [126, H - 504, 38, -0.58, 0.86, winePal],    [168, H - 442, 44, -0.22, 0.94, crimsonPal],
    [224, H - 386, 46, 0.18, 0.96, crimsonPal],  [288, H - 458, 42, 0.36, 0.90, winePal],
    [348, H - 524, 36, 0.14, 0.84, moonTipPal],  [184, H - 268, 44, -0.76, 0.88, deepPal],
    [252, H - 284, 48, -0.28, 0.96, crimsonPal], [318, H - 322, 45, 0.25, 0.92, winePal],
    [386, H - 296, 48, 0.42, 0.96, crimsonPal],  [452, H - 356, 44, -0.18, 0.90, crimsonPal],
    [518, H - 414, 40, 0.38, 0.88, moonTipPal],  [588, H - 452, 35, 0.62, 0.82, crimsonPal],
    [548, H - 392, 42, -0.32, 0.92, winePal],    [442, H - 216, 46, 0.16, 0.94, winePal],
    [516, H - 208, 48, 0.52, 0.96, crimsonPal],  [598, H - 218, 44, -0.24, 0.90, crimsonPal],
    [678, H - 232, 42, 0.68, 0.88, moonTipPal],  [758, H - 242, 36, 0.92, 0.82, crimsonPal],
    [634, H - 152, 40, 0.82, 0.86, winePal],     [718, H - 138, 35, 1.08, 0.80, moonTipPal],
    [348, H - 186, 42, 0.94, 0.88, deepPal],     [296, H - 224, 44, -0.46, 0.92, winePal],
  ];
  for (const [x, y, r, rot, ty, pal] of midLeaves) paintMomijiLeaf(midCtx, x, y, r, rot, ty, pal, rng);

  // 3) Near Hero focal Momiji leaves (lush illuminated crimson -> vermilion -> gold-tip canopy)
  const nearLeaves = [
    [228, H - 328, 56, -0.16, 0.98, crimsonPal],
    [364, H - 266, 58, 0.24, 1.0, moonTipPal],
    [486, H - 224, 54, 0.44, 0.96, crimsonPal],
    [564, H - 356, 50, 0.28, 0.95, moonTipPal],
    [282, H - 182, 48, -0.52, 0.94, crimsonPal],
    [642, H - 228, 46, 0.62, 0.92, moonTipPal],
  ];
  for (const [x, y, r, rot, ty, pal] of nearLeaves) paintMomijiLeaf(nearCtx, x, y, r, rot, ty, pal, rng);

  // 4) Fallen crimson Momiji leaves resting quietly near the lower wood sill
  for (const [fx, fy, fr, frot, pal] of [[318, H - 52, 22, 0.62, crimsonPal], [488, H - 38, 20, -0.84, winePal], [638, H - 48, 21, 1.18, moonTipPal]]) {
    fallenCtx.save();
    fallenCtx.fillStyle = 'rgba(10, 5, 6, 0.44)';
    fallenCtx.beginPath();
    fallenCtx.ellipse(fx + 2, fy + 3, fr * 0.85, fr * 0.42, 0, 0, Math.PI * 2);
    fallenCtx.fill();
    fallenCtx.restore();
    paintMomijiLeaf(fallenCtx, fx, fy, fr, frot, 0.56, pal, rng);
  }
}

// === 04 WAVE: Kano-School Coastal Black Pine (狩野派磯馴黒松) ===
function paintPineNeedleFan(ctx, x, y, radius, startAngle, spanAngle, count, toneBoost, rng) {
  ctx.save();
  ctx.translate(x, y);

  const n = Math.max(16, Math.min(28, count));
  // Deep Prussian-malachite shadow needles
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(n - 1, 1);
    const a = startAngle + f * spanAngle + (rng() - 0.5) * 0.045;
    const len = radius * (0.76 + 0.28 * Math.sin(f * Math.PI) + (rng() - 0.5) * 0.11);
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);

    ctx.fillStyle = '#244538';
    ctx.beginPath();
    ctx.moveTo(nx * 1.35, ny * 1.35);
    ctx.lineTo(ex, ey);
    ctx.lineTo(-nx * 1.35, -ny * 1.35);
    ctx.closePath();
    ctx.fill();
  }
  // Crisp sunlit mineral stone-green & verdigris front needles
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(n - 1, 1);
    const a = startAngle + (f + 0.022) * spanAngle + (rng() - 0.5) * 0.038;
    const len = radius * (0.72 + 0.30 * Math.sin(f * Math.PI) + (rng() - 0.5) * 0.09);
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);

    const grad = ctx.createLinearGradient(0, 0, ex, ey);
    grad.addColorStop(0.0, toneBoost ? '#44725e' : '#3a6452');
    grad.addColorStop(0.56, toneBoost ? '#72a68c' : '#61927a');
    grad.addColorStop(1.0, toneBoost ? '#a8d4bc' : '#92bfa8');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(nx * 1.08, ny * 1.08);
    ctx.lineTo(ex, ey);
    ctx.lineTo(-nx * 1.08, -ny * 1.08);
    ctx.closePath();
    ctx.fill();
  }

  // Woody ochre fascicle sheath (葉鞘)
  ctx.fillStyle = '#5c4938';
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a48d72';
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.restore();
}

function paintPineCone(ctx, x, y, scale, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let row = 0; row < 6; row++) {
    const ry = -row * 5.2 * scale;
    const cols = row === 0 || row === 5 ? 2 : 3;
    const rowW = (row === 5 ? 0.52 : row === 0 ? 0.65 : 1.0) * 8.4 * scale;
    for (let c = 0; c < cols; c++) {
      const f = cols === 1 ? 0 : (c / (cols - 1) - 0.5) * 2;
      const sx = f * rowW * 0.62;
      ctx.fillStyle = (row + c) % 2 === 0 ? '#4a3b30' : '#6e5a48';
      ctx.beginPath();
      ctx.ellipse(sx, ry, 4.6 * scale, 3.4 * scale, f * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 210, 184, 0.62)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintWavePine(farCtx, midCtx, nearCtx, fallenCtx, W, H) {
  const rng = mulberry32(4093);
  // 1) Far misty ink-pine limb
  farCtx.save();
  farCtx.globalAlpha = 0.54;
  strokeCalligraphicBranch(farCtx, [[20, H - 60], [140, H - 240], [250, H - 380], [350, H - 500]], 16, 2.8, { darkCol: '#24201c', midCol: '#4a4037', hiCol: '#786a5c', gnarl: 2.2 }, rng);
  for (const [fx, fy, r] of [[190, H - 320, 68], [320, H - 475, 64], [470, H - 275, 70], [610, H - 265, 64]]) {
    paintPineNeedleFan(farCtx, fx, fy, r, -Math.PI * 0.94, Math.PI * 1.08, 18, false, rng);
  }
  farCtx.restore();

  // 2) Mid Hero twisted coastal black pine trunk (磯馴松)
  strokeCalligraphicBranch(midCtx, [[-28, H + 20], [128, H - 102], [258, H - 248], [556, H - 398]], 46, 6.2, {
    darkCol: '#302822', midCol: '#69584a', hiCol: '#aa9782', gnarl: 4.6, pineScales: true, moss: true, dryBrush: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[174, H - 168], [198, H - 324], [286, H - 434], [382, H - 538]], 23, 3.6, {
    darkCol: '#322a24', midCol: '#6c5b4c', hiCol: '#ac9984', gnarl: 3.4, pineScales: true, moss: true, dryBrush: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[308, H - 252], [462, H - 188], [634, H - 216], [798, H - 252]], 19, 3.0, {
    darkCol: '#322a24', midCol: '#6b5a4b', hiCol: '#a89580', gnarl: 2.8, pineScales: true, dryBrush: true,
  }, rng);
  strokeCalligraphicBranch(midCtx, [[226, H - 348], [164, H - 404], [126, H - 456], [102, H - 504]], 9.0, 2.0, { darkCol: '#352d26', midCol: '#6d5c4d', hiCol: '#a08e7a', gnarl: 1.8, dryBrush: true }, rng);
  strokeCalligraphicBranch(midCtx, [[432, H - 318], [504, H - 392], [568, H - 432], [628, H - 452]], 8.8, 1.9, { darkCol: '#352d26', midCol: '#6d5c4d', hiCol: '#a08e7a', gnarl: 1.8, dryBrush: true }, rng);

  const midFans = [
    [112, H - 488, 74, -Math.PI * 0.94, Math.PI * 1.08, 22, false],
    [186, H - 406, 80, -Math.PI * 0.98, Math.PI * 1.12, 24, false],
    [278, H - 438, 78, -Math.PI * 0.92, Math.PI * 1.10, 22, true],
    [368, H - 524, 76, -Math.PI * 0.94, Math.PI * 1.08, 22, true],
    [248, H - 266, 84, -Math.PI * 0.90, Math.PI * 1.12, 24, false],
    [348, H - 304, 82, -Math.PI * 0.96, Math.PI * 1.14, 24, false],
    [438, H - 348, 80, -Math.PI * 0.92, Math.PI * 1.12, 24, true],
    [548, H - 396, 84, -Math.PI * 0.94, Math.PI * 1.14, 24, true],
    [618, H - 442, 72, -Math.PI * 0.90, Math.PI * 1.06, 20, true],
    [468, H - 202, 82, -Math.PI * 0.86, Math.PI * 1.10, 24, false],
    [588, H - 216, 84, -Math.PI * 0.88, Math.PI * 1.12, 24, true],
    [694, H - 236, 78, -Math.PI * 0.86, Math.PI * 1.08, 22, true],
    [784, H - 248, 70, -Math.PI * 0.84, Math.PI * 1.04, 20, false],
  ];
  for (const [fx, fy, r, sa, sp, cnt, tb] of midFans) paintPineNeedleFan(midCtx, fx, fy, r, sa, sp, cnt, tb, rng);

  paintPineCone(midCtx, 218, H - 286, 1.32, -0.34);
  paintPineCone(midCtx, 456, H - 214, 1.26, 0.28);
  paintPineCone(midCtx, 536, H - 382, 1.18, -0.22);
  paintPineCone(midCtx, 668, H - 224, 1.14, 0.36);

  // 3) Near Hero focal sunlit malachite needle fans
  const nearFans = [
    [296, H - 328, 92, -Math.PI * 0.94, Math.PI * 1.14, 26, true],
    [496, H - 294, 94, -Math.PI * 0.92, Math.PI * 1.14, 26, true],
    [632, H - 222, 88, -Math.PI * 0.86, Math.PI * 1.10, 24, true],
  ];
  for (const [fx, fy, r, sa, sp, cnt, tb] of nearFans) paintPineNeedleFan(nearCtx, fx, fy, r, sa, sp, cnt, tb, rng);

  // 4) Fallen V-shaped twin pine needles (松葉) resting quietly below
  for (const [fx, fy, rot] of [[336, H - 48, 0.24], [522, H - 38, -0.46], [648, H - 52, 0.72]]) {
    fallenCtx.save();
    fallenCtx.translate(fx, fy);
    fallenCtx.rotate(rot);
    fallenCtx.strokeStyle = 'rgba(12, 8, 6, 0.42)';
    fallenCtx.lineWidth = 2.0;
    fallenCtx.beginPath();
    fallenCtx.moveTo(2, 2); fallenCtx.lineTo(38, -6);
    fallenCtx.moveTo(2, 2); fallenCtx.lineTo(36, 8);
    fallenCtx.stroke();
    fallenCtx.strokeStyle = '#74a48c';
    fallenCtx.lineWidth = 1.6;
    fallenCtx.beginPath();
    fallenCtx.moveTo(0, 0); fallenCtx.lineTo(36, -8);
    fallenCtx.moveTo(0, 0); fallenCtx.lineTo(34, 6);
    fallenCtx.stroke();
    fallenCtx.fillStyle = '#5c4938';
    fallenCtx.beginPath();
    fallenCtx.arc(0, 0, 2.4, 0, Math.PI * 2);
    fallenCtx.fill();
    fallenCtx.restore();
  }
}

function mkCanvas(W, H) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

function buildSeasonAssets(worldId, W, H) {
  const far = mkCanvas(W, H);
  const main = mkCanvas(W, H);
  const near = mkCanvas(W, H);
  const fallen = mkCanvas(W, H);

  const farCtx = far.getContext('2d');
  const midCtx = main.getContext('2d');
  const nearCtx = near.getContext('2d');
  const fallenCtx = fallen.getContext('2d');

  if (worldId === 'kyoto') paintKyotoPlum(farCtx, midCtx, nearCtx, fallenCtx, W, H);
  else if (worldId === 'sakura') paintSakuraBranch(farCtx, midCtx, nearCtx, fallenCtx, W, H);
  else if (worldId === 'autumn') paintAutumnMaple(farCtx, midCtx, nearCtx, fallenCtx, W, H);
  else paintWavePine(farCtx, midCtx, nearCtx, fallenCtx, W, H);

  // Merge near focal blooms onto main swaying canvas after mid layer, keeping far separate for parallax sway!
  midCtx.drawImage(near, 0, 0);

  // Composite full silhouette for dual-layer wall cast shadows (soft ambient + crisp raking sunbeam shadow)
  const sil = mkCanvas(W, H);
  const silCtx = sil.getContext('2d');
  silCtx.drawImage(far, 0, 0);
  silCtx.drawImage(main, 0, 0);

  const makeShadow = (blurPx, hex) => {
    const sh = mkCanvas(W, H);
    const sctx = sh.getContext('2d');
    sctx.save();
    sctx.filter = `blur(${blurPx}px)`;
    sctx.drawImage(sil, 0, 0);
    sctx.filter = 'none';
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = hex;
    sctx.fillRect(0, 0, W, H);
    sctx.restore();
    return sh;
  };

  const softShadow = makeShadow(15, '#0b0705');
  const crispShadow = makeShadow(5, '#090604');

  return { far, main, fallen, softShadow, crispShadow };
}

export class SeasonalBotanicalSystem {
  constructor(canvas, initialWorld = 'kyoto') {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cssWidth = 480;
    this.cssHeight = 340;
    this.artWidth = 960;
    this.artHeight = 720;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.assets = {};
    for (const id of WORLD_IDS) {
      this.assets[id] = buildSeasonAssets(id, this.artWidth, this.artHeight);
    }

    this.targetWorld = WORLD_IDS.includes(initialWorld) ? initialWorld : 'kyoto';
    this.weights = { kyoto: 0, sakura: 0, autumn: 0, wave: 0 };
    this.weights[this.targetWorld] = 1;
    this.rimBuffer = mkCanvas(this.artWidth, this.artHeight);
    this.rimCtx = this.rimBuffer.getContext('2d');

    this.resize();
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.cssWidth = Math.max(240, Math.round(rect.width || 480));
    this.cssHeight = Math.max(180, Math.round(rect.height || 340));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(this.cssWidth * this.dpr);
    const ph = Math.round(this.cssHeight * this.dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  }

  setWorld(worldId, immediate = false) {
    if (!WORLD_IDS.includes(worldId)) return;
    this.targetWorld = worldId;
    if (immediate) {
      for (const id of WORLD_IDS) this.weights[id] = id === worldId ? 1 : 0;
    }
  }

  render(timeSec, dt, env, shojiOpen = 0) {
    const ctx = this.ctx;
    if (!ctx) return;

    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3.4);
    for (const id of WORLD_IDS) {
      const target = id === this.targetWorld ? 1 : 0;
      this.weights[id] += (target - this.weights[id]) * k;
      if (Math.abs(target - this.weights[id]) < 0.002) this.weights[id] = target;
    }

    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const wind = env?.windStrength ?? 0.4;
    const sway = (Math.sin(timeSec * 1.08) * 0.010 + Math.cos(timeSec * 0.54 + 0.8) * 0.0052) * (0.55 + wind * 0.85);
    const farSway = (Math.sin(timeSec * 0.86 - 0.5) * 0.0068) * (0.50 + wind * 0.75);

    // Dual wall shadows: close ambient occlusion + crisp raking 38-deg sunlight wall cast shadow
    const shojiBoost = 1.0 + shojiOpen * 0.24;
    const softOffX = -8.0 * this.dpr;
    const softOffY = 10.0 * this.dpr;
    const crispOffX = -19.5 * this.dpr * shojiBoost;
    const crispOffY = 23.0 * this.dpr * shojiBoost;

    const rim = env?.rimGlow ?? [0.85, 0.86, 0.90];
    const r255 = Math.round(Math.min(1, rim[0]) * 255);
    const g255 = Math.round(Math.min(1, rim[1]) * 255);
    const b255 = Math.round(Math.min(1, rim[2]) * 255);
    const rimStrength = (0.15 + (env?.spillStrength ?? 0.35) * 0.25) * (0.85 + shojiOpen * 0.35);

    for (const id of WORLD_IDS) {
      const w = this.weights[id];
      if (w <= 0.004) continue;
      const { far, main, fallen, softShadow, crispShadow } = this.assets[id];

      // 1A) Soft close wall ambient shadow
      ctx.save();
      ctx.globalAlpha = w * 0.34;
      ctx.translate(softOffX, ch + softOffY);
      ctx.rotate(sway * 0.85);
      ctx.drawImage(softShadow, 0, -ch, cw, ch);
      ctx.restore();

      // 1B) Crisp raking diagonal sunlight cast shadow on jurakukabe wall & koshi-ita wainscot
      ctx.save();
      ctx.globalAlpha = w * (id === 'autumn' ? 0.24 : 0.32 + shojiOpen * 0.08);
      ctx.translate(crispOffX, ch + crispOffY);
      ctx.rotate(sway * 1.12);
      ctx.scale(1.02, 0.985);
      ctx.drawImage(crispShadow, 0, -ch, cw, ch);
      ctx.restore();

      // 2) Static fallen petals/leaves resting along the lower sill
      ctx.save();
      ctx.globalAlpha = w * 0.94;
      ctx.drawImage(fallen, 0, 0, cw, ch);
      ctx.restore();

      // 3) Far misty background spray (slower parallax sway)
      ctx.save();
      ctx.globalAlpha = w * 0.92;
      ctx.translate(0, ch);
      ctx.rotate(farSway);
      ctx.drawImage(far, 0, -ch, cw, ch);
      ctx.restore();

      // 4) Main structural bough + foreground hero focal blooms
      ctx.save();
      ctx.globalAlpha = w * 0.98;
      ctx.translate(0, ch);
      ctx.rotate(sway);
      ctx.drawImage(main, 0, -ch, cw, ch);

      if (rimStrength > 0.02) {
        const rctx = this.rimCtx;
        rctx.setTransform(1, 0, 0, 1, 0, 0);
        rctx.clearRect(0, 0, this.artWidth, this.artHeight);
        rctx.globalCompositeOperation = 'source-over';
        rctx.drawImage(main, 0, 0);
        rctx.globalCompositeOperation = 'source-in';
        const rg = rctx.createLinearGradient(this.artWidth * 0.16, this.artHeight * 0.86, this.artWidth * 0.92, this.artHeight * 0.08);
        rg.addColorStop(0, `rgba(${r255},${g255},${b255},0)`);
        rg.addColorStop(0.52, `rgba(${r255},${g255},${b255},${(rimStrength * 0.42).toFixed(3)})`);
        rg.addColorStop(1, `rgba(${r255},${g255},${b255},${rimStrength.toFixed(3)})`);
        rctx.fillStyle = rg;
        rctx.fillRect(0, 0, this.artWidth, this.artHeight);

        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = w * 0.86;
        ctx.drawImage(this.rimBuffer, 0, -ch, cw, ch);
      }
      ctx.restore();
    }
  }
}
