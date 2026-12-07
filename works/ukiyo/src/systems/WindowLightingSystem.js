// Dynamic environmental lighting profiles coupling each exterior world to the interior
// washitsu jurakukabe wall, hinoki circular frame, sliding shoji washi, and seasonal botanical branch.
// Note: Wall base pigments stay within a cohesive warm-neutral matte jurakukabe tea-room plaster
// so seasonal mood is driven by authentic directional local lighting, rim tinting, and shoji shadows
// rather than swapping global flat background colors.

const WORLD_ORDER = ['kyoto', 'sakura', 'autumn', 'wave'];

export const WORLD_LIGHTING = {
  kyoto: {
    id: 'kyoto',
    seal: '雪',
    title: '雪落京都',
    subtitle: 'KYOTO IN SNOW',
    poetic: '雪落无声，灯火有人。',
    hint: '轻点暗窗点亮暖灯 · 拖动雪地留痕 · 轻点松枝落雪 · 拖动两侧木格开窗',
    audioLabel: '听雪',
    // Unified refined warm-umber matte jurakukabe plaster (cool snowlight enters locally via window!)
    wallBase: [0.215, 0.168, 0.130],
    wallMid: [0.348, 0.274, 0.212],
    wallHi: [0.495, 0.395, 0.308],
    woodLight: [0.895, 0.748, 0.535],
    woodDark: [0.618, 0.458, 0.288],
    washiTint: [0.86, 0.91, 0.98],
    spillCool: [0.24, 0.44, 0.62],
    spillWarm: [0.95, 0.72, 0.34],
    spillStrength: 0.42,
    warmBalance: 0.26,
    rimGlow: [0.62, 0.79, 0.94],
    lightDir: [-0.38, 0.76],
    causticStrength: 0.0,
    shojiShadowTint: [0.16, 0.22, 0.31],
    windStrength: 0.34,
    steamAlpha: 0.68,
    paperHex: 0x162930,
    themeColor: '#2d251d',
  },
  sakura: {
    id: 'sakura',
    seal: '桜',
    title: '樱吹雪',
    subtitle: 'SAKURA IN THE WIND',
    poetic: '风过千枝，花落一川。',
    hint: '轻拂樱枝生落花 · 轻点水面散锦鲤 · 拖动两侧木格开窗',
    audioLabel: '听风',
    wallBase: [0.238, 0.188, 0.152],
    wallMid: [0.388, 0.312, 0.252],
    wallHi: [0.545, 0.452, 0.376],
    woodLight: [0.915, 0.812, 0.665],
    woodDark: [0.652, 0.518, 0.372],
    washiTint: [0.98, 0.91, 0.90],
    spillCool: [0.94, 0.77, 0.80],
    spillWarm: [0.98, 0.92, 0.84],
    spillStrength: 0.48,
    warmBalance: 0.54,
    rimGlow: [0.98, 0.86, 0.87],
    lightDir: [-0.56, 0.68],
    causticStrength: 0.08,
    shojiShadowTint: [0.46, 0.30, 0.33],
    windStrength: 0.56,
    steamAlpha: 0.38,
    paperHex: 0xefe4cb,
    themeColor: '#362b23',
  },
  autumn: {
    id: 'autumn',
    seal: '月',
    title: '枫月物语',
    subtitle: 'AUTUMN MOON',
    poetic: '枫红入夜，月照归途。',
    hint: '轻点月影一触碎月 · 轻点石灯笼逐盏点亮 · 拖动两侧木格开窗',
    audioLabel: '听秋',
    // Dark restrained nocturnal washitsu wall; silver moonlight + crimson maple shadow couple locally!
    wallBase: [0.195, 0.155, 0.132],
    wallMid: [0.315, 0.248, 0.205],
    wallHi: [0.452, 0.362, 0.302],
    woodLight: [0.835, 0.708, 0.558],
    woodDark: [0.548, 0.408, 0.292],
    washiTint: [0.84, 0.88, 0.96],
    spillCool: [0.56, 0.66, 0.84],
    spillWarm: [0.76, 0.22, 0.20],
    spillStrength: 0.46,
    warmBalance: 0.36,
    rimGlow: [0.88, 0.91, 0.98],
    lightDir: [0.34, 0.82],
    causticStrength: 0.24,
    shojiShadowTint: [0.44, 0.10, 0.12],
    windStrength: 0.42,
    steamAlpha: 0.55,
    paperHex: 0x101e30,
    themeColor: '#221f22',
  },
  wave: {
    id: 'wave',
    seal: '浪',
    title: '神奈川潮生',
    subtitle: 'THE LIVING WAVE',
    poetic: '潮起浮世，浪卷千年。',
    hint: '拖动海面指尖起浪 · 轻点渔船转向 · 拖动两侧木格开窗',
    audioLabel: '听潮',
    wallBase: [0.212, 0.172, 0.140],
    wallMid: [0.352, 0.285, 0.228],
    wallHi: [0.502, 0.415, 0.335],
    woodLight: [0.885, 0.778, 0.625],
    woodDark: [0.618, 0.478, 0.335],
    washiTint: [0.82, 0.90, 0.95],
    spillCool: [0.16, 0.42, 0.68],
    spillWarm: [0.78, 0.84, 0.88],
    spillStrength: 0.46,
    warmBalance: 0.22,
    rimGlow: [0.48, 0.72, 0.92],
    lightDir: [-0.42, 0.54],
    causticStrength: 0.78,
    shojiShadowTint: [0.10, 0.26, 0.44],
    windStrength: 0.76,
    steamAlpha: 0.46,
    paperHex: 0xd9be8e,
    themeColor: '#2a241e',
  },
};

function lerp2(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
}

function lerp3(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

function worldWeightsFor(id) {
  return WORLD_ORDER.map((w) => (w === id ? 1 : 0));
}

export class WindowLightingSystem {
  constructor(initialId = 'kyoto') {
    const start = WORLD_LIGHTING[initialId] ?? WORLD_LIGHTING.kyoto;
    this.target = start;
    this.current = {
      wallBase: [...start.wallBase],
      wallMid: [...start.wallMid],
      wallHi: [...start.wallHi],
      woodLight: [...start.woodLight],
      woodDark: [...start.woodDark],
      washiTint: [...start.washiTint],
      spillCool: [...start.spillCool],
      spillWarm: [...start.spillWarm],
      rimGlow: [...start.rimGlow],
      lightDir: [...start.lightDir],
      shojiShadowTint: [...start.shojiShadowTint],
      worldWeights: worldWeightsFor(start.id),
      spillStrength: start.spillStrength,
      warmBalance: start.warmBalance,
      causticStrength: start.causticStrength,
      windStrength: start.windStrength,
      steamAlpha: start.steamAlpha,
    };
    this.extraWarm = 0; // Boosted dynamically when Kyoto windows / lanterns are lit
  }

  setWorld(id, immediate = false) {
    const next = WORLD_LIGHTING[id];
    if (!next) return;
    this.target = next;
    if (immediate) {
      const c = this.current;
      lerp3(c.wallBase, next.wallBase, next.wallBase, 1);
      lerp3(c.wallMid, next.wallMid, next.wallMid, 1);
      lerp3(c.wallHi, next.wallHi, next.wallHi, 1);
      lerp3(c.woodLight, next.woodLight, next.woodLight, 1);
      lerp3(c.woodDark, next.woodDark, next.woodDark, 1);
      lerp3(c.washiTint, next.washiTint, next.washiTint, 1);
      lerp3(c.spillCool, next.spillCool, next.spillCool, 1);
      lerp3(c.spillWarm, next.spillWarm, next.spillWarm, 1);
      lerp3(c.rimGlow, next.rimGlow, next.rimGlow, 1);
      lerp2(c.lightDir, next.lightDir, next.lightDir, 1);
      lerp3(c.shojiShadowTint, next.shojiShadowTint, next.shojiShadowTint, 1);
      const w = worldWeightsFor(next.id);
      for (let i = 0; i < 4; i++) c.worldWeights[i] = w[i];
      c.spillStrength = next.spillStrength;
      c.warmBalance = next.warmBalance;
      c.causticStrength = next.causticStrength;
      c.windStrength = next.windStrength;
      c.steamAlpha = next.steamAlpha;
    }
  }

  setWarmBoost(amount) {
    this.extraWarm = Math.max(0, Math.min(1, amount));
  }

  update(dt) {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);
    const c = this.current;
    const t = this.target;
    lerp3(c.wallBase, c.wallBase, t.wallBase, k);
    lerp3(c.wallMid, c.wallMid, t.wallMid, k);
    lerp3(c.wallHi, c.wallHi, t.wallHi, k);
    lerp3(c.woodLight, c.woodLight, t.woodLight, k);
    lerp3(c.woodDark, c.woodDark, t.woodDark, k);
    lerp3(c.washiTint, c.washiTint, t.washiTint, k);
    lerp3(c.spillCool, c.spillCool, t.spillCool, k);
    lerp3(c.spillWarm, c.spillWarm, t.spillWarm, k);
    lerp3(c.rimGlow, c.rimGlow, t.rimGlow, k);
    lerp2(c.lightDir, c.lightDir, t.lightDir, k);
    lerp3(c.shojiShadowTint, c.shojiShadowTint, t.shojiShadowTint, k);
    const tw = worldWeightsFor(t.id);
    for (let i = 0; i < 4; i++) {
      c.worldWeights[i] += (tw[i] - c.worldWeights[i]) * k;
    }
    c.spillStrength += (t.spillStrength - c.spillStrength) * k;
    const targetWarm = Math.min(0.85, t.warmBalance + this.extraWarm * 0.28);
    c.warmBalance += (targetWarm - c.warmBalance) * k;
    c.causticStrength += (t.causticStrength - c.causticStrength) * k;
    c.windStrength += (t.windStrength - c.windStrength) * k;
    c.steamAlpha += (t.steamAlpha - c.steamAlpha) * k;
    return c;
  }
}
