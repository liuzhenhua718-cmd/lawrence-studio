import * as THREE from '../vendor/three.module.js';

/**
 * Generates crisp, vintage 1936 painted & chalked secret wall markings
 * for Mercer Alley (Act III). These textures are mapped directly onto the
 * 3D brick walls and revealed ONLY where the real-time 3D flashlight hits!
 */
function createCanvasTexture(drawFn, width = 1024, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createLeftAlleyClueTexture() {
  return createCanvasTexture((ctx, w, h) => {
    ctx.save();
    // Distressed crimson Art Deco Eye & Chevron Sigil + Mercer Alley marking
    const cx = w * 0.52;
    const cy = h * 0.48;

    ctx.strokeStyle = 'rgba(182, 56, 66, 0.92)';
    ctx.fillStyle = 'rgba(182, 56, 66, 0.85)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'square';

    // Stepped Art Deco diamond frame
    ctx.beginPath();
    ctx.moveTo(cx, cy - 135);
    ctx.lineTo(cx + 165, cy);
    ctx.lineTo(cx, cy + 135);
    ctx.lineTo(cx - 165, cy);
    ctx.closePath();
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 108);
    ctx.lineTo(cx + 132, cy);
    ctx.lineTo(cx, cy + 108);
    ctx.lineTo(cx - 132, cy);
    ctx.closePath();
    ctx.stroke();

    // Stylized Deco sunburst rays
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 0.22;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
      ctx.lineTo(cx + Math.cos(a) * 95, cy + Math.sin(a) * 95);
      ctx.stroke();
    }

    // Inner watching eye
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy);
    ctx.quadraticCurveTo(cx, cy - 48, cx + 72, cy);
    ctx.quadraticCurveTo(cx, cy + 48, cx - 72, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();

    // Aged pale chalk lettering beside the sigil
    ctx.fillStyle = 'rgba(232, 214, 178, 0.92)';
    ctx.font = '600 44px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MERCER ALLEY', cx, cy + 188);

    ctx.font = '300 28px "Josefin Sans", sans-serif';
    ctx.fillStyle = 'rgba(218, 195, 152, 0.85)';
    ctx.fillText('MIDNIGHT  ·  1936', cx, cy + 228);

    // Subtle rain-drip weathering across paint
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 180; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      const rw = 2 + Math.random() * 14;
      const rh = 2 + Math.random() * 5;
      ctx.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.35})`;
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.restore();
  });
}

export function createRightAlleyClueTexture() {
  return createCanvasTexture((ctx, w, h) => {
    ctx.save();
    const cx = w * 0.5;
    const cy = h * 0.46;

    // Warm ivory chalk scrawl pointing toward the crimson door
    ctx.fillStyle = 'rgba(235, 218, 184, 0.94)';
    ctx.strokeStyle = 'rgba(235, 218, 184, 0.90)';
    ctx.textAlign = 'center';

    ctx.font = '600 48px "Cinzel", Georgia, serif';
    ctx.fillText('ASK FOR LAZARUS', cx, cy - 35);

    ctx.font = '400 32px "Josefin Sans", sans-serif';
    ctx.fillStyle = 'rgba(198, 72, 82, 0.94)';
    ctx.fillText('FOLLOW THE CRIMSON DOOR', cx, cy + 26);

    // Geometric Art Deco directional arrow pointing deeper down the alley
    ctx.strokeStyle = 'rgba(214, 182, 128, 0.92)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + 150, cy + 88);
    ctx.lineTo(cx - 130, cy + 88);
    ctx.lineTo(cx - 92, cy + 62);
    ctx.moveTo(cx - 130, cy + 88);
    ctx.lineTo(cx - 92, cy + 114);
    ctx.stroke();

    // Small triple-chevron motif
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      const ox = cx + 95 + k * 24;
      ctx.beginPath();
      ctx.moveTo(ox, cy + 72);
      ctx.lineTo(ox - 16, cy + 88);
      ctx.lineTo(ox, cy + 104);
      ctx.stroke();
    }

    // Brick-grit weathering
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.32})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 16, 2 + Math.random() * 5);
    }
    ctx.restore();
  });
}
