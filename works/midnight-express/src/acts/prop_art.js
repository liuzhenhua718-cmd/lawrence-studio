import { PALETTE } from '../core/palette.js';

const TAU = 2 * Math.PI;

export function paperGrain(ctx, w, h, seed) {
  const pixels = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = (seed >>> 27) - 15;
    pixels.data[i] += grain * 0.64;
    pixels.data[i + 1] += grain * 0.59;
    pixels.data[i + 2] += grain * 0.52;
  }
  ctx.putImageData(pixels, 0, 0);
}

export function dialArt(ctx, size) {
  const c = size / 2;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillRect(0, 0, size, size);
  const aging = ctx.createRadialGradient(c * 0.87, c * 0.88, c * 0.18, c, c, c);
  aging.addColorStop(0, 'rgba(255,248,216,.29)');
  aging.addColorStop(0.78, 'rgba(145,111,66,0)');
  aging.addColorStop(1, 'rgba(105,69,37,.40)');
  ctx.fillStyle = aging;
  ctx.fillRect(0, 0, size, size);
  paperGrain(ctx, size, size, 1936);

  ctx.strokeStyle = '#292520';
  for (const r of [0.902, 0.981]) {
    ctx.lineWidth = r < 0.95 ? 3 : 5;
    ctx.beginPath();
    ctx.arc(c, c, r * c, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const a = TAU * i / 60;
    const x = Math.sin(a) * c;
    const y = -Math.cos(a) * c;
    ctx.lineWidth = i % 5 === 0 ? 7 : 2.5;
    ctx.beginPath();
    ctx.moveTo(c + 0.903 * x, c + 0.903 * y);
    ctx.lineTo(c + 0.980 * x, c + 0.980 * y);
    ctx.stroke();
  }

  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#211D1A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(size * 0.092)}px Georgia, serif`;
  numerals.forEach((roman, i) => {
    const a = TAU * i / 12;
    ctx.fillText(roman, c + Math.sin(a) * c * 0.76, c - Math.cos(a) * c * 0.76, c * 0.34);
  });
  ctx.font = `600 ${size * 0.027}px Georgia, serif`;
  ctx.fillText('MIDNIGHT EXPRESS', c, c * 0.70);
  ctx.font = `${size * 0.023}px Georgia, serif`;
  ctx.fillText('1936', c, c * 1.35);
}

export function ticketArt(ctx, w, h, back, inscription = 'The door at the end leads back.') {
  ctx.fillStyle = back ? '#C9BDA9' : PALETTE.ivory;
  ctx.fillRect(0, 0, w, h);
  paperGrain(ctx, w, h, back ? 426 : 617);
  ctx.strokeStyle = PALETTE.oxblood;
  for (const pad of [30, 48]) {
    ctx.lineWidth = pad === 30 ? 6 : 2.5;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  }
  const oak = ctx.createLinearGradient(0, 0, w, h);
  oak.addColorStop(0, 'rgba(103,51,25,.14)');
  oak.addColorStop(0.35, 'rgba(103,51,25,0)');
  oak.addColorStop(0.80, 'rgba(103,51,25,0)');
  oak.addColorStop(1, 'rgba(103,51,25,.24)');
  ctx.fillStyle = oak;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#492329';
  if (!back) {
    ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText('THE MIDNIGHT EXPRESS', w / 2, h * 0.28, w * 0.78);
    ctx.font = 'bold 110px Georgia, serif';
    ctx.fillText('00:00', w / 2, h * 0.53);
    ctx.font = '600 42px Georgia, serif';
    ctx.fillText('N O   D E S T I N A T I O N', w / 2, h * 0.77, w * 0.72);
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const center = w * 0.5 + direction * w * 0.25;
        ctx.fillRect(center - 65 + 14 * i, h * 0.54 + 10 * i, 130 - 28 * i, 4);
      }
    }
  } else {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.39);
    ctx.fillStyle = '#783A40';
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = TAU * i / 72;
      const r = 83 + 4 * Math.sin(a * 9) + 3 * Math.cos(a * 4);
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.fill();
    ctx.strokeStyle = '#B06B62';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#CB9A83';
    ctx.font = 'bold 50px Georgia, serif';
    ctx.fillText('ME', 0, 1);
    ctx.restore();
    ctx.fillStyle = '#40292C';
    ctx.font = 'italic 68px "Snell Roundhand", "Apple Chancery", Georgia, serif';
    ctx.fillText(inscription, w * 0.5, h * 0.68, w * 0.80);
  }
}

