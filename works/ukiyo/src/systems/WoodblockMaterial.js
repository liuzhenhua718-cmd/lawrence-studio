import {
  CanvasTexture, Color, DoubleSide, FrontSide, LineBasicMaterial, RepeatWrapping,
  SRGBColorSpace, ShaderMaterial, Vector3,
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';

// Unified Kyoto winter twilight key light (soft oblique illumination bringing out roof relief & facades)
export const KYOTO_SUN = new Vector3(-0.46, 0.72, 0.52).normalize();

// Strict Shin-Hanga Winter Twilight Palette (calibrated directly to Hero Reference)
export const PALETTE = {
  deepIndigo: 0x0f2834,      // Canal deep center (#0F2834)
  twilightTeal: 0x1d475a,    // Canal twilight teal (#1D475A)
  canalShadow: 0x224e59,     // Canal shadow tone (#224E59)
  canalSheen: 0x5c848a,      // Canal delicate highlight (#5C848A)
  snowShadow: 0x7d95a6,      // Cool blue-slate twilight snow shadow
  warmSnow: 0xebdcb8,        // Warm vintage parchment-cream snow crest (never clipped white!)
  lanternGold: 0xf7b948,     // Warm glowing shoji / lantern gold
  vermilion: 0xc23828,       // Wagasa vermilion crimson
  sumiInk: 0x121b22,         // Fine cherrywood keyblock sumi ink
  yakisugi: 0x2e2724,        // Warm weathered Kyoto dark cedar
  timberDark: 0x241f1c,      // Warm dark cedar beams & posts
  plasterTwilight: 0x98a09c, // Upper shikkui lime plaster
};

export const woodblockGLSL = /* glsl */`
float washiFiber(vec2 p) {
  float longF = valueNoise(p * vec2(26.0, 175.0)) - 0.5;
  float crossF = valueNoise(p * vec2(145.0, 28.0)) - 0.5;
  float pulp = valueNoise(p * 18.0) - 0.5;
  return longF * 0.012 + crossF * 0.006 + pulp * 0.010;
}

float barenGrain(vec2 p, vec2 dir, float scale) {
  vec2 perp = vec2(-dir.y, dir.x);
  float u = dot(p, dir) * scale * 0.24;
  float v = dot(p, perp) * scale;
  return valueNoise(vec2(u, v)) * 0.65 + valueNoise(vec2(u * 2.15, v * 2.35)) * 0.35;
}

float printStep(float v, float edge, float width) {
  float w = max(width, max(0.002, fwidth(v) * 0.85));
  return smoothstep(edge - w, edge + w, v);
}
`;

/**
 * V3 Japanese Shin-Hanga Painterly 2.5D NPR Material.
 * - Uses LOCAL object-space brush coordinates (strokes stick firmly to roofs/walls during scrolling!)
 * - Clean layered Shin-Hanga pigment lighting with soft bokashi transitions
 * - Built-in spatial warm hearth bounce (`uWarmBounce`) so lit windows illuminate adjacent timber/eaves
 * - Distinct brush grain per surface: 0=snow, 1=wood, 2=stone, 3=foliage/cutout
 */
export function createWoodblockMaterial(hex, {
  inkHex = PALETTE.sumiInk,
  shadowHex = null,
  highlightHex = null,
  inkStrength = 0.28,
  paperStrength = 0.045,
  doubleSide = false,
  map = null,
  alphaTest = 0.0,
  opacity = 1.0,
  bokashiStrength = 0.14,
  brushMode = 0,
  mapWeight = 0.88,
  emissiveHex = null,
  emissiveIntensity = 0.0,
  warmBounce = 0.0,
  sunDir = KYOTO_SUN,
} = {}) {
  const base = new Color(hex);
  const ink = new Color(inkHex);
  const shadow = shadowHex !== null
    ? new Color(shadowHex)
    : base.clone().multiplyScalar(0.56).lerp(new Color(PALETTE.deepIndigo), 0.30);
  const hi = highlightHex !== null
    ? new Color(highlightHex)
    : base.clone().lerp(new Color(PALETTE.warmSnow), 0.16);
  const emissive = new Color(emissiveHex ?? 0x000000);
  const warmCol = new Color(0xf5a93e);

  const defines = {};
  if (map) defines.USE_WB_MAP = 1;
  if (alphaTest > 0) defines.USE_WB_ALPHA = 1;

  return new ShaderMaterial({
    defines,
    transparent: opacity < 1 && alphaTest <= 0,
    side: doubleSide ? DoubleSide : FrontSide,
    uniforms: {
      uMap: { value: map },
      uBase: { value: base },
      uShadow: { value: shadow },
      uHi: { value: hi },
      uInk: { value: ink },
      uSun: { value: sunDir.clone() },
      uInkStrength: { value: inkStrength },
      uPaperStrength: { value: paperStrength },
      uBokashi: { value: bokashiStrength },
      uBrushMode: { value: brushMode },
      uMapWeight: { value: mapWeight },
      uAlphaTest: { value: alphaTest },
      uOpacity: { value: opacity },
      uEmissive: { value: emissive },
      uEmissiveIntensity: { value: emissiveIntensity },
      uWarmBounce: { value: warmBounce },
      uWarmColor: { value: warmCol },
    },
    vertexShader: /* glsl */`
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vLocal = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize((normalMatrix * normal) * mat3(viewMatrix));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocal;
      varying vec2 vUv;
      #ifdef USE_WB_MAP
      uniform sampler2D uMap;
      #endif
      uniform vec3 uBase, uShadow, uHi, uInk, uSun, uEmissive, uWarmColor;
      uniform float uInkStrength, uPaperStrength, uBokashi, uBrushMode, uMapWeight;
      uniform float uAlphaTest, uOpacity, uEmissiveIntensity, uWarmBounce;
      ${glslNoise}
      ${woodblockGLSL}

      void main() {
        #ifdef USE_WB_MAP
        vec4 tex = texture2D(uMap, vUv);
        #ifdef USE_WB_ALPHA
        if (tex.a < uAlphaTest) discard;
        #endif
        #endif

        vec3 n = normalize(vNormalW);
        if (!gl_FrontFacing) n = -n;
        float ndl = dot(n, normalize(uSun));

        // LOCAL object-space painterly brush coordinates (ZERO texture swimming when world scrolls!)
        vec2 bp = vLocal.xz * 7.5 + vLocal.y * vec2(4.1, 5.7);
        float grain = 0.0;
        if (uBrushMode < 0.5) {
          // Snow: ultra-fine powdery pigment tooth (NEVER noisy marble stripes!)
          grain = (valueNoise(bp * 22.0) - 0.5) * 0.07 + (valueNoise(bp * 68.0) - 0.5) * 0.035;
        } else if (uBrushMode < 1.5) {
          // Wood: fine carved cedar grain
          grain = (barenGrain(bp, vec2(0.12, 0.99), 65.0) - 0.5) * 0.12;
        } else if (uBrushMode < 2.5) {
          // Stone: subtle mineral stipple
          grain = (valueNoise(bp * 54.0) - 0.5) * 0.14;
        } else {
          // Foliage: soft dry-brush needle texture
          grain = (barenGrain(bp, vec2(0.84, 0.54), 80.0) - 0.5) * 0.10;
        }

        float tone = ndl + grain;
        float mid = printStep(tone, -0.06, 0.22);
        float hi  = printStep(tone,  0.46, 0.24);
        vec3 shadeCol = mix(mix(uShadow, uBase, mid), uHi, hi * 0.52);

        // Gentle vertical bokashi twilight wash
        float bokashi = smoothstep(-0.005, 0.13, vPosW.y);
        shadeCol = mix(shadeCol * (1.0 - uBokashi), shadeCol * (1.0 + uBokashi * 0.16), bokashi);

        vec3 col = shadeCol;
        #ifdef USE_WB_MAP
        #ifdef USE_WB_ALPHA
        // Cutout painted foliage/wagasa: texture carries full rich illustration detail!
        col = tex.rgb * mix(vec3(0.76, 0.84, 0.88), vec3(1.06, 1.03, 0.97), 0.35 + 0.65 * mid);
        #else
        if (uBrushMode < 0.5) {
          // Warm Shin-Hanga 2-tone snow: cool misty blue-slate shadow slope vs warm parchment-cream lit slope
          // Kept strictly below linear 1.0 so painted snow drifts & woodblock tooth NEVER clip to flat #FFFFFF!
          vec3 snowLight = mix(vec3(0.42, 0.56, 0.70), vec3(0.90, 0.84, 0.73), smoothstep(0.14, 0.84, mid));
          snowLight = mix(snowLight, vec3(0.97, 0.91, 0.80), hi * 0.44);
          col = mix(shadeCol, tex.rgb * snowLight, uMapWeight);
        } else {
          col = mix(shadeCol, shadeCol * tex.rgb * 1.45, uMapWeight);
        }
        #endif
        #endif

        // Calibrated linear-space warm hearth light bounce (gently warms timber, eaves & lower snow lips!)
        if (uWarmBounce > 0.001) {
          float lowWrap = 1.0 - smoothstep(0.012, 0.135, vPosW.y);
          float sideFacing = 1.0 - max(0.0, n.y * 0.72);
          float bounceMask = clamp((0.38 + 0.62 * lowWrap) * (0.48 + 0.52 * sideFacing), 0.0, 1.0);
          float wf = uWarmBounce * bounceMask;
          if (uBrushMode < 0.5) {
            // Subtle warm apricot lantern kiss on lower snow eaves near glowing shoji windows
            col = mix(col, col * vec3(1.06, 0.94, 0.76) + uWarmColor * 0.06, wf * 0.45);
          } else {
            col = col * mix(vec3(1.0), vec3(1.28, 1.06, 0.80), wf) + uWarmColor * wf * 0.062;
          }
        }

        // Delicate thin cherrywood sumi-ink rim (never heavy black cartoon borders!)
        vec3 viewDir = isOrthographic
          ? normalize(vec3(0.0, 0.0, 1.0) * mat3(viewMatrix))
          : normalize(cameraPosition - vPosW);
        float rim = 1.0 - abs(dot(n, viewDir));
        float dry = barenGrain(bp, vec2(0.7, 0.7), 95.0);
        float edge = smoothstep(0.76 + grain * 0.30, 0.96, rim);
        float line = clamp(edge * (0.55 + 0.45 * dry) * uInkStrength, 0.0, 0.62);
        col = mix(col, uInk, line);

        // Subtle handmade washi paper grain
        col += vec3(washiFiber(bp * 1.8) * uPaperStrength * 0.32);

        if (uEmissiveIntensity > 0.001) {
          col = mix(col, uEmissive, clamp(uEmissiveIntensity, 0.0, 1.0));
        }

        gl_FragColor = vec4(max(col, 0.0), uOpacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createSumiLineMaterial(opacity = 0.48, hex = 0x121d24) {
  return new LineBasicMaterial({
    color: hex,
    transparent: opacity < 1,
    opacity,
  });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finishTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 512x512 Hand-Painted Kyoto Machiya Cedar Facade Texture:
 * Warm dark weathered cedar planks, fine woodblock board seams, upper cream-slate shikkui
 * plaster frieze with vertical struts, structural horizontal nuki beams, fine lower koshi
 * lattice slats, dark under-eave shadow, and irregular stone foundation plinth.
 */
export function createMachiyaWallTexture(seed = 1920) {
  const [canvas, ctx] = makeCanvas(512, 512);
  const rnd = mulberry32(seed);

  // Warm weathered cedar multiplier base (keeps rich readable timber warmth under twilight lighting!)
  ctx.fillStyle = '#8b7e72';
  ctx.fillRect(0, 0, 512, 512);

  // Fine vertical Kyoto cedar board siding (板張り)
  const plankCount = 34;
  const pw = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const x = i * pw;
    const v = 112 + Math.floor(rnd() * 38);
    ctx.fillStyle = `rgb(${v + 12}, ${v + 4}, ${v - 4})`;
    ctx.fillRect(x, 0, pw, 512);

    // Delicate carved woodgrain lines
    for (let s = 0; s < 3; s++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(32,24,18,0.22)' : 'rgba(218,205,186,0.12)';
      ctx.fillRect(x + rnd() * (pw - 2), 0, 1.0, 512);
    }
    // Fine dark sumi board groove
    ctx.fillStyle = 'rgba(18,16,18,0.72)';
    ctx.fillRect(x, 0, 1.5, 512);
  }

  // Deep soft ambient occlusion shadow right beneath the overhanging roof eave!
  const eaveAO = ctx.createLinearGradient(0, 0, 0, 86);
  eaveAO.addColorStop(0, 'rgba(14, 18, 24, 0.72)');
  eaveAO.addColorStop(0.55, 'rgba(18, 22, 28, 0.25)');
  eaveAO.addColorStop(1, 'rgba(18, 22, 28, 0.0)');
  ctx.fillStyle = eaveAO;
  ctx.fillRect(0, 0, 512, 86);

  // Traditional upper plastered frieze band (漆喰) with vertical dark timber studs
  ctx.fillStyle = 'rgba(212, 208, 198, 0.52)';
  ctx.fillRect(0, 16, 512, 62);
  for (let i = 0; i <= 8; i++) {
    ctx.fillStyle = 'rgba(22, 20, 22, 0.88)';
    ctx.fillRect(i * 64 - 3.5, 0, 7, 84);
  }

  // Structural horizontal dark cedar beams (桁・貫・胴差)
  ctx.fillStyle = 'rgba(22, 18, 18, 0.90)';
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 76, 512, 12);
  ctx.fillRect(0, 244, 512, 16);
  ctx.fillRect(0, 444, 512, 11);

  // Fine Kyoto vertical koshi wooden grille bars on lower ground-floor facade
  for (let x = 0; x < 512; x += 9) {
    ctx.fillStyle = 'rgba(18, 16, 18, 0.36)';
    ctx.fillRect(x, 262, 2.2, 180);
  }
  ctx.fillStyle = 'rgba(24, 20, 18, 0.48)';
  ctx.fillRect(0, 322, 512, 4);
  ctx.fillRect(0, 384, 512, 4);

  // Lower stone masonry plinth (石積基礎) with snow-dusted joints
  ctx.fillStyle = '#5e6b72';
  ctx.fillRect(0, 455, 512, 57);
  let sx = 0;
  while (sx < 512) {
    const sw = 38 + Math.floor(rnd() * 34);
    const v = 74 + Math.floor(rnd() * 32);
    ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 12})`;
    ctx.fillRect(sx + 2, 459, sw - 4, 23);
    ctx.fillRect(sx + 12, 485, sw - 4, 23);
    ctx.strokeStyle = 'rgba(232,226,210,0.48)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sx + 2, 459, sw - 4, 23);
    sx += sw;
  }

  return finishTexture(canvas, 1, 1);
}

/**
 * 512x512 Luminous Hand-Painted Sculpted Snow Roof Texture (ZERO dirty woodgrain stripes!):
 * Creamy warm-ivory sunlit snow crest -> soft cool twilight lower slope -> plump scalloped
 * snow overhangs -> crisp dark charcoal kawara roof tiles peeking cleanly along the eave edge!
 */
export function createSnowRoofTexture(seed = 1922) {
  const [canvas, ctx] = makeCanvas(512, 512);
  const rnd = mulberry32(seed);

  // Clean, bright Shin-Hanga snow bokashi gradient (ridge v=0 -> eave v=512)
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.00, '#f4eddb');
  grad.addColorStop(0.42, '#ede5d2');
  grad.addColorStop(0.76, '#ddd8c9');
  grad.addColorStop(0.88, '#c0cdcf');
  grad.addColorStop(0.95, '#8da4aa');
  grad.addColorStop(1.00, '#22313b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Ultra-subtle powdery snow drift undulations (bright creamy clouds, NEVER dark streaks!)
  for (let i = 0; i < 42; i++) {
    const x = rnd() * 512;
    const y = rnd() * 410;
    const rw = 44 + rnd() * 96;
    const rh = 18 + rnd() * 34;
    ctx.fillStyle = rnd() > 0.35
      ? `rgba(255, 250, 238, ${0.14 + rnd() * 0.14})`
      : `rgba(166, 186, 192, ${0.06 + rnd() * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, (rnd() - 0.5) * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate powdery paint stipple (tiny soft snow flecks)
  for (let i = 0; i < 180; i++) {
    const x = rnd() * 512;
    const y = rnd() * 430;
    ctx.fillStyle = rnd() > 0.4 ? 'rgba(255,252,244,0.22)' : 'rgba(130,154,162,0.10)';
    ctx.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 2);
  }

  // Crisp dark charcoal kawara roof tile eave band clearly peeking beneath sculpted overhanging snow!
  const tiles = 24;
  const tw = 512 / tiles;
  ctx.fillStyle = '#19242d';
  ctx.fillRect(0, 444, 512, 68);

  for (let i = 0; i < tiles; i++) {
    const tx = i * tw;
    const snowDip = 428 + Math.sin(i * 1.35 + seed) * 10 + (rnd() - 0.5) * 10;

    // Dark sculpted kawara tile channels & crisp rib highlights
    ctx.fillStyle = '#293944';
    ctx.fillRect(tx + 3, snowDip + 8, tw - 6, 512 - snowDip - 8);
    ctx.fillStyle = '#0d161d';
    ctx.fillRect(tx, snowDip + 4, 2.8, 512 - snowDip);

    // Traditional circular marugawara eave-end tile bosses along bottom rim
    ctx.fillStyle = '#3b4e5a';
    ctx.beginPath();
    ctx.arc(tx + tw * 0.5, 498, tw * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c151c';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Soft slate-blue cast shadow directly underneath overhanging snow cornice
    ctx.fillStyle = 'rgba(20, 36, 48, 0.62)';
    ctx.beginPath();
    ctx.ellipse(tx + tw * 0.5, snowDip + 10, tw * 0.64, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Plump creamy warm-ivory overhanging snow pillow lip above each tile
    const lg = ctx.createLinearGradient(0, snowDip - 14, 0, snowDip + 12);
    lg.addColorStop(0, '#f3ecda');
    lg.addColorStop(0.62, '#e4dcc8');
    lg.addColorStop(1, '#9ab2ba');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(tx + tw * 0.5, snowDip + 1, tw * 0.64, 12 + rnd() * 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(24, 42, 54, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tx + tw * 0.5, snowDip + 2, tw * 0.52, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.stroke();
  }

  // Subtle dark tile hint right beneath the ridge cap at top edge (v=0)
  ctx.fillStyle = 'rgba(30, 46, 56, 0.22)';
  ctx.fillRect(0, 0, 512, 7);

  return finishTexture(canvas, 1, 1);
}

/**
 * 512x256 Hand-Inked Irregular Kyoto Ishigaki Canal Stone Masonry
 * Varied river stones with deep sumi crevices + warm mineral tones + snow-dusted top ledges!
 */
export function createStoneMasonryTexture(seed = 1921) {
  const [canvas, ctx] = makeCanvas(512, 256);
  const rnd = mulberry32(seed);

  // Deep slate-indigo mortar crevices
  ctx.fillStyle = '#15222a';
  ctx.fillRect(0, 0, 512, 256);

  const rows = 5;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -32;
    while (x < 512) {
      const bw = 46 + Math.floor(rnd() * 48);
      const base = 76 + Math.floor(rnd() * 44);
      const warm = (rnd() - 0.4) * 16;
      const rCol = Math.min(255, Math.max(0, Math.round(base + warm)));
      const gCol = Math.min(255, Math.max(0, Math.round(base + 8 + warm * 0.4)));
      const bCol = Math.min(255, Math.max(0, Math.round(base + 16)));
      const px = 3.2;
      const py = 3.2;

      // Irregular polygonal hand-drawn stone block
      const x0 = x + px;
      const y0 = r * rh + py;
      const w = bw - px * 1.8;
      const h = rh - py * 1.8;

      ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, 7);
      ctx.fill();

      // Subtle upper highlight + lower stone shadow for carved 3D relief
      ctx.fillStyle = 'rgba(234, 228, 214, 0.26)';
      ctx.fillRect(x0 + 4, y0 + 2, w - 8, 5);
      ctx.fillStyle = 'rgba(14, 22, 28, 0.34)';
      ctx.fillRect(x0 + 3, y0 + h - 7, w - 6, 5);

      // Crisp sumi stone outline
      ctx.strokeStyle = 'rgba(12, 20, 26, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Snow dust resting on upper stone ledges (heavier on top courses)
      if (r <= 2 || rnd() > 0.45) {
        const snowA = r === 0 ? 0.86 : 0.46 + rnd() * 0.30;
        ctx.fillStyle = `rgba(238, 231, 212, ${snowA})`;
        ctx.beginPath();
        ctx.ellipse(x0 + w * 0.5, y0 + 2.5, w * 0.44, r === 0 ? 5.2 : 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      x += bw;
    }
  }
  return finishTexture(canvas, 6, 1);
}

/**
 * 512x512 Cone-UV Mapped Hand-Painted 28-Rib Vermilion / Ivory Japanese Wagasa (和傘)!
 * ConeGeometry UV: x = angle around circumference, y = apex(0) -> rim(512).
 * Vertical ribs in UV space radiate crisply from center finial with ZERO seam hole!
 */
export function createWagasaTexture(isCrimson = true) {
  const [canvas, ctx] = makeCanvas(512, 512);

  // Rich traditional oiled-paper wagasa palette:
  // Hero = vivid vermilion-crimson (#C92D1E), Secondary = Kyoto indigo-teal (#204860) — NEVER a featureless white saucer!
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isCrimson) {
    grad.addColorStop(0.00, '#240a07');
    grad.addColorStop(0.11, '#8c1c14');
    grad.addColorStop(0.32, '#c83020');
    grad.addColorStop(0.76, '#dc4b34');
    grad.addColorStop(0.92, '#992016');
    grad.addColorStop(1.00, '#360c09');
  } else {
    grad.addColorStop(0.00, '#101d28');
    grad.addColorStop(0.12, '#1d3c52');
    grad.addColorStop(0.38, '#2b5770');
    grad.addColorStop(0.78, '#386b84');
    grad.addColorStop(0.93, '#1e3e52');
    grad.addColorStop(1.00, '#0f1e29');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Traditional janome snake-eye concentric white/cream ring + delicate gold thread band
  ctx.fillStyle = isCrimson ? 'rgba(248, 232, 206, 0.54)' : 'rgba(242, 232, 208, 0.62)';
  ctx.fillRect(0, 168, 512, 28);
  ctx.fillStyle = isCrimson ? 'rgba(66, 16, 12, 0.42)' : 'rgba(18, 36, 48, 0.48)';
  ctx.fillRect(0, 164, 512, 5);
  ctx.fillRect(0, 195, 512, 5);

  // Outer woven kagari-ito concentric thread line
  ctx.fillStyle = isCrimson ? 'rgba(246, 206, 148, 0.42)' : 'rgba(232, 212, 168, 0.45)';
  ctx.fillRect(0, 444, 512, 5);

  // 36 crisp dark lacquered bamboo ribs (vertical lines in ConeGeometry UV -> zero seam!)
  const ribs = 36;
  const rw = 512 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    ctx.fillStyle = isCrimson ? 'rgba(34, 8, 6, 0.84)' : 'rgba(12, 24, 34, 0.82)';
    ctx.fillRect(x - 1.1, 24, 2.3, 488);
    // Subtle sunlit bevel along one side of each bamboo rib
    ctx.fillStyle = isCrimson ? 'rgba(255, 196, 168, 0.18)' : 'rgba(196, 224, 238, 0.16)';
    ctx.fillRect(x + 1.2, 32, 1.1, 476);
  }

  // Delicate asymmetrical snow dusting on ONLY one shoulder of the oiled paper (never obscures color/ribs!)
  const sg = ctx.createRadialGradient(168, 238, 8, 168, 238, 92);
  sg.addColorStop(0.0, 'rgba(246, 238, 222, 0.66)');
  sg.addColorStop(0.55, 'rgba(238, 230, 214, 0.24)');
  sg.addColorStop(1.0, 'rgba(238, 230, 214, 0.0)');
  ctx.fillStyle = sg;
  ctx.fillRect(60, 120, 220, 220);

  // Lacquered central wooden finial cap (轆轤) + brass collar ring
  ctx.fillStyle = '#180e0b';
  ctx.fillRect(0, 0, 512, 48);
  ctx.fillStyle = '#d9b06a';
  ctx.fillRect(0, 46, 512, 7);

  return finishTexture(canvas, 1, 1);
}

/**
 * Luminous Shin-Hanga Glowing / Dark Kyoto Shoji & Koshi Lattice Window Material
 * Rich warm hearth gold (#FFF0AC -> #F4AE3C -> #CE7422) with razor-sharp thin dark cedar muntins.
 */
export function createKoshiWindowMaterial(initialLit = 0.85, cols = 6, rows = 3) {
  return new ShaderMaterial({
    uniforms: {
      uLit: { value: initialLit },
      uCols: { value: cols },
      uRows: { value: rows },
      uTime: { value: 0 },
      uSeed: { value: Math.random() * 100 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uLit, uCols, uRows, uTime, uSeed;
      ${glslNoise}

      void main() {
        vec2 c = vUv - vec2(0.5, 0.42);
        float glow = 1.0 - smoothstep(0.04, 0.86, length(c * vec2(0.95, 1.15)));
        float breathe = 0.96 + 0.04 * sin(uTime * 1.4 + uSeed);
        float grain = (valueNoise(vUv * 56.0) - 0.5) * 0.04;

        // Warm cozy hearth shoji glow (luminous golden center, amber paper edges)
        vec3 litSrgb = mix(vec3(0.86, 0.52, 0.17), vec3(1.00, 0.92, 0.60), glow) * breathe + grain;
        vec3 darkSrgb = mix(vec3(0.11, 0.18, 0.24), vec3(0.20, 0.30, 0.36), vUv.y) + grain * 0.3;
        vec3 pane = mix(pigmentToLinear(darkSrgb), pigmentToLinear(litSrgb), uLit);

        // Crisp slender dark cedar koshi/shoji lattice bars
        float fx = fract(vUv.x * uCols);
        float fy = fract(vUv.y * uRows);
        float vBar = step(fx, 0.11) + step(0.89, fx);
        float hBar = step(fy, 0.11) + step(0.89, fy);
        float border = step(vUv.x, 0.055) + step(0.945, vUv.x) + step(vUv.y, 0.065) + step(0.935, vUv.y);
        float wood = clamp(max(max(vBar, hBar), border), 0.0, 1.0);

        vec3 woodSrgb = mix(vec3(0.11, 0.14, 0.17), vec3(0.28, 0.18, 0.10), uLit * 0.72);
        vec3 col = mix(pane, pigmentToLinear(woodSrgb), wood);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
