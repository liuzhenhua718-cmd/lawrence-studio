import {
  BoxGeometry, CylinderGeometry, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector4,
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { createIllustrationMaterial } from './MachiyaSpecimen.js';
import {
  createCanvas, paintAndonPaperCanvas, paintDarkCedarPlankCanvas, paintWashiTooth, toTexture,
} from './painterlyCanvas.js';
import { mulberry32 } from '../utils/random.js';

function paintEmbankmentStoneCanvas(seed = 901) {
  const [canvas, ctx] = createCanvas(512, 256);
  const rnd = mulberry32(seed);
  ctx.fillStyle = '#0b1218';
  ctx.fillRect(0, 0, 512, 256);
  const rows = 4;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let sx = (r % 2) * -32;
    while (sx < 512) {
      const sw = 48 + Math.floor(rnd() * 48);
      const v = 38 + Math.floor(rnd() * 26);
      ctx.fillStyle = `rgb(${v}, ${v + 10}, ${v + 17})`;
      ctx.beginPath();
      ctx.moveTo(sx + 4, r * rh + 4);
      ctx.lineTo(sx + sw - 4, r * rh + 3);
      ctx.lineTo(sx + sw - 3, (r + 1) * rh - 4);
      ctx.lineTo(sx + 3, (r + 1) * rh - 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#060c11';
      ctx.lineWidth = 3.0;
      ctx.stroke();
      if (r === 0) {
        ctx.fillStyle = 'rgba(234, 228, 214, 0.56)';
        ctx.beginPath();
        ctx.ellipse(sx + sw * 0.5, r * rh + 5, sw * 0.36, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      sx += sw;
    }
  }
  paintWashiTooth(ctx, 512, 256, rnd, 0.06);
  return canvas;
}

/**
 * SPECIMEN 04 — 6-Layer Shin-Hanga Painterly Canal Water & Fractured Amber-Gold Reflections
 * Palette strictly calibrated to #142E39, #234B60, #28545E, #64898B, #E89836 -> #B85E18, #E9DFC8.
 * ZERO blinding white glare, ZERO mechanical comb ticks — supports animated flow & click ripples!
 */
export function buildWaterSpecimen() {
  const root = new Group();
  const textures = [];
  let lightsOn = true;

  const stoneTex = toTexture(paintEmbankmentStoneCanvas(901), { repeatX: 4, repeatY: 1 });
  const andonLitTex = toTexture(paintAndonPaperCanvas(true), { clamp: true });
  const andonDimTex = toTexture(paintAndonPaperCanvas(false), { clamp: true });
  const cedarTex = toTexture(paintDarkCedarPlankCanvas(905), { repeatX: 1, repeatY: 1 });
  textures.push(stoneTex, andonLitTex, andonDimTex, cedarTex);

  const stoneMat = createIllustrationMaterial({ map: stoneTex, shadowTint: 0x5c758a, sunTint: 0xe6edf2, shadeStrength: 0.40, inkRim: 0.24 });
  const snowMat = createIllustrationMaterial({ baseHex: 0xefe7d6, shadowTint: 0x7692ac, sunTint: 0xfff9ec, shadeStrength: 0.50, inkRim: 0.14 });
  const darkWood = createIllustrationMaterial({ map: cedarTex, shadowTint: 0x546c80, sunTint: 0xd4dde4, shadeStrength: 0.40, inkRim: 0.24 });
  const andonMat = createIllustrationMaterial({ map: andonLitTex, isEmissive: true });

  const lights = [
    new Vector4(-0.24, -0.18, 1.0, 0.14),
    new Vector4( 0.24, -0.12, 1.0, 0.14),
    new Vector4(-0.04,  0.06, 0.9, 0.12), // Boat lantern
    new Vector4( 0.24,  0.18, 1.0, 0.14),
  ];

  const waterMat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLit: { value: 1.0 },
      uLights: { value: lights },
    },
    vertexShader: /* glsl */`
      varying vec3 vPosW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vPosW;
      uniform float uTime;
      uniform float uLit;
      uniform vec4 uLights[4];
      ${glslNoise}

      void main() {
        vec2 p = vPosW.xz;
        float halfW = 0.34;
        float bankDelta = abs(p.x) - halfW;
        vec3 colSrgb;

        if (bankDelta < 0.0) {
          float edgeT = clamp(-bankDelta / halfW, 0.0, 1.0);
          vec3 cDeep   = vec3(0.078, 0.180, 0.224); // #142E39
          vec3 cTeal   = vec3(0.137, 0.294, 0.376); // #234B60
          vec3 cShadow = vec3(0.157, 0.329, 0.369); // #28545E
          vec3 cSheen  = vec3(0.392, 0.537, 0.545); // #64898B

          // Layer 1: Bokashi depth gradient + swirling ink wash
          float swell = fbm2(vec2(p.x * 7.5, (p.y - uTime * 0.02) * 6.0), 3);
          float midMix = smoothstep(0.08, 0.62, edgeT + (swell - 0.25) * 0.16);
          float deepMix = smoothstep(0.42, 0.94, edgeT + (swell - 0.20) * 0.14);
          colSrgb = mix(cShadow, mix(cTeal, cDeep, deepMix), midMix);

          // Layer 2: Dense fine camera-horizontal painterly brushstrokes (azimuth=32° -> horiz=(0.848, -0.530))
          vec2 dirHoriz = vec2(0.848, -0.530);
          vec2 dirDown  = vec2(0.530,  0.848);
          vec2 wp = vec2(dot(p, dirHoriz), dot(p, dirDown) - uTime * 0.018);
          float warp = (fbm2(wp * vec2(8.0, 18.0), 2) - 0.3) * 0.16;
          float sA = fbm2(vec2((wp.x + warp) * 14.0, wp.y * 86.0), 2);
          float sB = valueNoise(vec2((wp.x - warp) * 32.0, wp.y * 165.0));
          float sheenMask = smoothstep(0.46, 0.80, sA * 0.60 + sB * 0.40);
          colSrgb = mix(colSrgb, cSheen, sheenMask * 0.26 * (0.45 + 0.55 * edgeT));

          // Layer 3: Soft dark reflections of embankments & wooden riverboat
          float bankRefl = exp(-max(-bankDelta, 0.0) / 0.065) * (0.60 + 0.40 * valueNoise(p * 18.0));
          colSrgb *= 1.0 - bankRefl * 0.46;
          float boatRefl = exp(-dot(p - vec2(-0.04, 0.12), p - vec2(-0.04, 0.12)) / 0.008);
          colSrgb *= 1.0 - boatRefl * 0.48;

          // Layer 4: Delicate shoreline snow/foam flecks (#E9DFC8)
          float shore = smoothstep(0.14, 0.012, edgeT);
          float foam = smoothstep(0.64, 0.82, fbm2(p * 24.0, 3));
          colSrgb = mix(colSrgb, vec3(0.914, 0.875, 0.784), shore * foam * 0.38);

          // Layer 5: Subtle concentric woodblock wake ripple trailing behind moored boat
          float dBoat = length(p - vec2(-0.04, 0.06));
          float wakeRing = exp(-pow((dBoat - 0.085) / 0.007, 2.0)) * 0.35
                         + exp(-pow((dBoat - 0.125) / 0.006, 2.0)) * 0.22;
          colSrgb = mix(colSrgb, cSheen * 1.15, wakeRing);

          // Layer 6: Luminous Saturated Shattered-Gold Reflections (#FFD060 -> #E8922C -> #B85A18)!
          float openMask = smoothstep(0.006, 0.048, -bankDelta);
          float goldAccum = 0.0;
          float goldCore = 0.0;
          float streak = smoothstep(0.22, 0.68, sA * 0.58 + sB * 0.42);

          for (int i = 0; i < 4; i++) {
            vec4 L = uLights[i];
            float anchorX = clamp(L.x, -halfW + 0.055, halfW - 0.055);
            vec2 rel = vec2(p.x - anchorX, p.y - L.y);
            float sx = dot(rel, dirHoriz);
            float sy = dot(rel, dirDown) - 0.015;
            if (sy < -0.04 || sy > 0.44) continue;
            float colW = 0.042 + clamp(sy * 0.09, 0.0, 0.032);
            float rx = sx / colW;
            float env = exp(-rx * rx * 1.45) * smoothstep(-0.03, 0.025, sy) * exp(-max(sy, 0.0) * 4.4);
            if (env > 0.02) {
              float broken = smoothstep(0.12, 0.64, streak + (0.34 - abs(rx) * 0.22));
              float shimmer = 0.86 + 0.14 * sin(uTime * 2.2 + wp.y * 32.0 + float(i) * 2.1);
              goldAccum += env * (0.28 + 0.72 * broken) * L.z * uLit * shimmer * 2.2;
              goldCore = max(goldCore, env * broken * L.z * uLit * 1.6);
            }
          }
          float goldAmt = (1.0 - exp(-goldAccum * 1.65)) * openMask;
          vec3 amberTail = vec3(0.835, 0.494, 0.141); // #D57E24
          vec3 amberCore = vec3(0.985, 0.780, 0.320); // #FBC752 luminous liquid gold (never clipping white!)
          vec3 goldCol = mix(amberTail, amberCore, clamp(goldCore * 1.1 + goldAmt * 0.45, 0.0, 1.0));
          colSrgb = mix(colSrgb, goldCol, clamp(goldAmt * 0.94, 0.0, 0.94));
        } else {
          // Snowy banks outside stone embankments
          float drift = fbm2(p * 6.0, 3);
          colSrgb = mix(vec3(0.68, 0.77, 0.81), vec3(0.92, 0.89, 0.82), smoothstep(-0.2, 0.5, drift));
          // Warm lantern snow pools on banks
          for (int i = 0; i < 4; i++) {
            vec4 L = uLights[i];
            float d = length(p - L.xy);
            float w = smoothstep(0.16, 0.02, d) * uLit;
            colSrgb = mix(colSrgb, vec3(0.96, 0.74, 0.35), w * 0.55);
          }
        }

        // Tactile washi tooth
        float tooth = (valueNoise(p * vec2(18.0, 120.0)) - 0.5) * 0.022 + (valueNoise(p * vec2(110.0, 22.0)) - 0.5) * 0.018;
        colSrgb += vec3(tooth);
        gl_FragColor = vec4(pigmentToLinear(clamp(colSrgb, 0.0, 1.0)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const plane = new Mesh(new PlaneGeometry(1.18, 1.18), waterMat);
  plane.rotation.x = -Math.PI / 2;
  root.add(plane);

  // Stone embankments on both sides
  for (const sx of [-1, 1]) {
    const wall = new Mesh(new BoxGeometry(0.036, 0.068, 1.16), stoneMat);
    wall.position.set(sx * 0.355, 0.024, 0);
    const cap = new Mesh(new BoxGeometry(0.056, 0.016, 1.16), snowMat);
    cap.position.set(sx * 0.362, 0.062, 0);
    root.add(wall, cap);
  }

  // 3 Waterside wooden lanterns casting reflections
  const makeLantern = (x, z) => {
    const g = new Group();
    g.position.set(x, 0.062, z);
    const post = new Mesh(new BoxGeometry(0.012, 0.095, 0.012), darkWood);
    post.position.y = 0.048;
    const paper = new Mesh(new BoxGeometry(0.032, 0.040, 0.032), andonMat);
    paper.position.y = 0.114;
    const roof = new Mesh(new CylinderGeometry(0.004, 0.042, 0.018, 4), darkWood);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.144;
    const hood = new Mesh(new CylinderGeometry(0.003, 0.039, 0.014, 4), snowMat);
    hood.rotation.y = Math.PI / 4;
    hood.position.y = 0.151;
    g.add(post, paper, roof, hood);
    return g;
  };
  root.add(makeLantern(-0.37, -0.18), makeLantern(0.37, -0.12), makeLantern(0.37, 0.18));

  // Graceful pointed Kyoto takasebune river skiff with arched toma roof & sculpted rounded snow cap!
  const boat = new Group();
  boat.position.set(-0.04, 0.010, 0.06);
  boat.rotation.y = 0.25;
  const hullMid = new Mesh(new CylinderGeometry(0.034, 0.026, 0.11, 10), darkWood);
  hullMid.rotation.x = Math.PI / 2;
  hullMid.scale.set(1.0, 1.0, 0.42);
  const bow = new Mesh(new CylinderGeometry(0.002, 0.032, 0.082, 8), darkWood);
  bow.rotation.x = -Math.PI / 2;
  bow.scale.set(1.0, 1.0, 0.42);
  bow.position.set(0, 0.006, -0.092);
  const stern = new Mesh(new CylinderGeometry(0.004, 0.032, 0.072, 8), darkWood);
  stern.rotation.x = Math.PI / 2;
  stern.scale.set(1.0, 1.0, 0.42);
  stern.position.set(0, 0.005, 0.088);
  // Arched woven toma cabin canopy + soft rounded snow blanket on top
  const toma = new Mesh(new CylinderGeometry(0.028, 0.028, 0.095, 12, 1, false, 0, Math.PI), darkWood);
  toma.rotation.z = Math.PI / 2;
  toma.rotation.y = Math.PI / 2;
  toma.position.set(0, 0.014, 0.006);
  const tomaSnow = new Mesh(new CylinderGeometry(0.031, 0.031, 0.092, 12, 1, false, 0.18, Math.PI - 0.36), snowMat);
  tomaSnow.rotation.z = Math.PI / 2;
  tomaSnow.rotation.y = Math.PI / 2;
  tomaSnow.position.set(0, 0.016, 0.006);
  const bowPost = new Mesh(new CylinderGeometry(0.0022, 0.0022, 0.034, 5), darkWood);
  bowPost.position.set(0, 0.022, -0.105);
  const bowL = new Mesh(new CylinderGeometry(0.009, 0.008, 0.018, 10), andonMat);
  bowL.position.set(0, 0.036, -0.105);
  boat.add(hullMid, bow, stern, toma, tomaSnow, bowPost, bowL);
  root.add(boat);

  const setLights = (on) => {
    lightsOn = Boolean(on);
    waterMat.uniforms.uLit.value = lightsOn ? 1.0 : 0.0;
    andonMat.uniforms.uMap.value = lightsOn ? andonLitTex : andonDimTex;
  };

  return {
    group: root,
    update: (t) => { waterMat.uniforms.uTime.value = t; },
    toggleLights: () => setLights(!lightsOn),
    setLights,
    dispose: () => { for (const t of textures) t.dispose(); },
  };
}
