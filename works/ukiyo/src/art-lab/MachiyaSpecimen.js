import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide,
  EdgesGeometry, Float32BufferAttribute, FrontSide, Group, LineBasicMaterial, LineSegments,
  Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import {
  paintAndonPaperCanvas,
  paintDarkCedarPlankCanvas,
  paintGableTriangleCanvas,
  paintKawaraTileCanvas,
  paintMachiyaFacadeCanvas,
  paintMachiyaGroundCanvas,
  paintPureSnowBlanketCanvas,
  toTexture,
} from './painterlyCanvas.js';

const LAB_SUN = new Vector3(-0.48, 0.72, 0.50).normalize();

/**
 * Illustration-First 2.5D Painterly Material (V2):
 * - Preserves 100% of our 1024x1024 hand-illustrated Canvas artwork
 * - Adds subtle local-space woodblock washi/baren grain + delicate sumi dry-brush rim
 * - Supports real radial spatial warm hearth/lantern bounce from actual light positions (NOT uniform brown wash!)
 */
export function createIllustrationMaterial({
  map = null,
  baseHex = 0xffffff,
  shadowTint = 0x7290a6,
  sunTint = 0xfff8eb,
  shadeStrength = 0.44,
  inkRim = 0.24,
  paperGrain = 0.055,
  warmBounce = 0.0,
  doubleSide = false,
  transparent = false,
  opacity = 1.0,
  isEmissive = false,
} = {}) {
  const defines = map ? { USE_ILLUST_MAP: 1 } : {};
  return new ShaderMaterial({
    defines,
    transparent,
    side: doubleSide ? DoubleSide : FrontSide,
    uniforms: {
      uMap: { value: map },
      uBase: { value: new Color(baseHex) },
      uShadowTint: { value: new Color(shadowTint) },
      uSunTint: { value: new Color(sunTint) },
      uSun: { value: LAB_SUN.clone() },
      uShadeStrength: { value: shadeStrength },
      uInkRim: { value: inkRim },
      uPaperGrain: { value: paperGrain },
      uWarmBounce: { value: warmBounce },
      uWarmColor: { value: new Color(0xff9c38) },
      uOpacity: { value: opacity },
      uIsEmissive: { value: isEmissive ? 1.0 : 0.0 },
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
      #ifdef USE_ILLUST_MAP
      uniform sampler2D uMap;
      #endif
      uniform vec3 uBase, uShadowTint, uSunTint, uSun, uWarmColor;
      uniform float uShadeStrength, uInkRim, uPaperGrain, uWarmBounce, uOpacity, uIsEmissive;
      ${glslNoise}

      void main() {
        vec4 tex = vec4(1.0);
        #ifdef USE_ILLUST_MAP
        tex = texture2D(uMap, vUv);
        if (tex.a < 0.08) discard;
        #endif

        vec3 col = tex.rgb * uBase;

        if (uIsEmissive < 0.5) {
          vec3 n = normalize(vNormalW);
          if (!gl_FrontFacing) n = -n;
          float ndl = dot(n, normalize(uSun));
          float lit = smoothstep(-0.24, 0.56, ndl);
          vec3 lightTint = mix(uShadowTint, uSunTint, lit);
          col *= mix(vec3(1.0), lightTint, uShadeStrength);

          // Calibrated linear-space radial warm hearth & lantern bounce (tightly near glowing windows/lanterns;
          // preserves cool charcoal-cedar, slate-black kawara tiles, and dark ishigaki stonework!)
          if (uWarmBounce > 0.001) {
            float dLantern = length(vPosW - vec3(0.28, 0.12, 0.14));
            float dFrontWin = length(vPosW - vec3(0.02, 0.12, 0.22));
            float dSideWin = length(vPosW - vec3(0.18, 0.14, 0.0));
            float radWarm = exp(-dLantern * dLantern * 48.0)
                          + exp(-dFrontWin * dFrontWin * 42.0) * 0.80
                          + exp(-dSideWin * dSideWin * 38.0) * 0.80;
            float underBoost = 0.40 + 0.60 * smoothstep(0.45, -0.55, n.y);
            float wFactor = clamp(radWarm, 0.0, 1.0) * uWarmBounce * underBoost;
            col = col * mix(vec3(1.0), vec3(1.28, 1.04, 0.78), wFactor) + uWarmColor * wFactor * 0.068;
          }

          // Subtle hand-carved sumi dry-brush silhouette edge (zero thick CAD wireframes!)
          vec3 viewDir = isOrthographic
            ? normalize(vec3(0.0, 0.0, 1.0) * mat3(viewMatrix))
            : normalize(cameraPosition - vPosW);
          float rim = 1.0 - abs(dot(n, viewDir));
          vec2 bp = vLocal.xz * 12.0 + vLocal.y * vec2(7.0, 11.0);
          float dry = 0.65 + 0.35 * valueNoise(bp * 28.0);
          float edge = smoothstep(0.76, 0.96, rim) * dry * uInkRim;
          col = mix(col, vec3(0.015, 0.024, 0.032), edge);

          // Fine local-space woodblock washi & baren pigment mottling (eliminates CGI plastic!)
          float fiber = (valueNoise(bp * vec2(14.0, 88.0)) - 0.5) * 0.6
                      + (valueNoise(bp * vec2(74.0, 18.0)) - 0.5) * 0.4
                      + (fbm2(bp * 9.0, 2) - 0.25) * 0.7;
          col += vec3(fiber * uPaperGrain * 0.55);
        }

        gl_FragColor = vec4(max(col, 0.0), tex.a * uOpacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

function addFineInkEdges(mesh, threshold, opacity = 0.58) {
  const mat = new LineBasicMaterial({ color: 0x0a1118, transparent: true, opacity });
  const edges = new LineSegments(new EdgesGeometry(mesh.geometry, threshold), mat);
  edges.position.copy(mesh.position);
  edges.rotation.copy(mesh.rotation);
  edges.scale.copy(mesh.scale);
  return edges;
}

/**
 * V2 Architectural Snow-Covered Roof:
 * - LAYER A: 100% STRAIGHT architectural concave terimukuri roof deck with dark charcoal kawara ceramic tiles
 *   and straight exposed wooden rafters (taruki) — ZERO bent wavy tiles!
 * - LAYER B: ONE single continuous, sealed thick sculpted snow blanket wrapping cleanly OVER the top ridge
 *   (ZERO ridge gaps!) whose bottom overhanging edge ONLY gently scallops over the upper 78% of the straight tiles!
 */
function buildHeroSnowRoof(width, length, rise, {
  overhang = 0.056,
  snowThick = 0.034,
  seed = 1,
  mats,
}) {
  const group = new Group();
  const hw = width * 0.5 + overhang;
  const hl = length * 0.5 + overhang * 0.92;

  // === LAYER A: 100% STRAIGHT Architectural Kawara Roof Deck (ZERO wave wobble!) ===
  const makeStraightTileSlope = (signX, yOff) => {
    const segU = 12, segV = 8;
    const pos = [], uvs = [], idx = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const z = (v - 0.5) * hl * 2;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU; // 0 = ridge, 1 = eave
        const x = hw * signX * u;
        const y = yOff + rise * Math.pow(1 - u, 1.30);
        pos.push(x, y, z);
        uvs.push(v, 1.0 - u);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
        if (signX > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  group.add(
    new Mesh(makeStraightTileSlope(1, -0.011), mats.underRoof),
    new Mesh(makeStraightTileSlope(-1, -0.011), mats.underRoof),
    new Mesh(makeStraightTileSlope(1, 0), mats.kawaraTiles),
    new Mesh(makeStraightTileSlope(-1, 0), mats.kawaraTiles)
  );

  // Straight architectural eave fascia + carved dark timber rafter tails (軒垂木)
  const rafterCount = Math.max(9, Math.round(length * 38));
  const rafterGeo = new BoxGeometry(0.032, 0.0075, 0.0075);
  const fasciaGeo = new BoxGeometry(0.010, 0.014, hl * 2.01);
  for (const sx of [-1, 1]) {
    const fascia = new Mesh(fasciaGeo, mats.timber);
    fascia.position.set(sx * (hw - 0.005), -0.008, 0);
    group.add(fascia, addFineInkEdges(fascia, 35, 0.62));
    for (let r = 0; r < rafterCount; r++) {
      const rz = ((r + 0.5) / rafterCount - 0.5) * hl * 1.92;
      const raf = new Mesh(rafterGeo, mats.timber);
      raf.position.set(sx * (hw - 0.013), -0.015, rz);
      raf.rotation.z = -sx * 0.28;
      group.add(raf);
    }
  }

  // === LAYER B: ONE CONTINUOUS, SEALED THICK SCULPTED SNOW BLANKET OVER BOTH SLOPES ===
  // Spans continuously from left eave (u=-1) OVER the top ridge (u=0) to right eave (u=+1)
  // so there are ZERO black ridge slits! Includes rounded thickness skirt right down onto the tiles!
  {
    const segU = 28; // Even count: center iu = 14 is exact ridge crest!
    const segV = 24;
    const pos = [], uvs = [], idx = [];
    const snowEdgeBase = 0.80; // Leaves lower 20% of straight dark kawara tiles cleanly visible!

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const zBase = (v - 0.5) * (hl - 0.003) * 2;
      // Gentle organic scallop variation ONLY on the snow overhang edge (never on tiles!)
      const scallopR = Math.sin(v * Math.PI * 5.0 + seed * 1.3) * 0.032
                     + Math.cos(v * Math.PI * 9.0 - seed * 2.1) * 0.016;
      const scallopL = Math.sin(v * Math.PI * 5.0 + seed * 1.3 + 2.1) * 0.032
                     + Math.cos(v * Math.PI * 8.0 + seed * 1.7) * 0.016;
      // Gentle wind-drift undulation across roof body
      const drift = Math.sin(v * Math.PI * 3.0 + seed) * 0.0042 + Math.cos(v * Math.PI * 6.0 - seed) * 0.0024;

      for (let iu = 0; iu <= segU; iu++) {
        // Param s in [-1, +1]; outer two rings tuck smoothly down onto the tile surface to form real thick sculpted lip!
        const s = (iu / segU) * 2 - 1;
        const absS = Math.abs(s);
        const signX = s >= 0 ? 1 : -1;
        const maxU = snowEdgeBase + (signX > 0 ? scallopR : scallopL);

        let uRoof, thick;
        if (absS <= 0.90) {
          // Smooth continuous top snow surface from ridge across slope to rounded cornice crest
          const f = absS / 0.90;
          uRoof = f * maxU;
          // Thick pillowy snow blanket: gently rounded over ridge, subtly sculpted drifts, plump near lip
          const ridgeRound = 1.0 + 0.14 * Math.exp(-f * f * 14.0);
          const lipPlump = 0.84 + 0.24 * Math.sin(f * Math.PI * 0.88);
          thick = snowThick * ridgeRound * lipPlump + drift * Math.sin(f * Math.PI);
        } else {
          // Rounded overhanging snow cornice nose tucking cleanly down into the straight tiles!
          const lipT = (absS - 0.90) / 0.10; // 0 = cornice crest, 1 = seated tightly on tile
          const ang = lipT * Math.PI * 0.5;
          uRoof = maxU + Math.sin(ang) * 0.038;
          thick = snowThick * 0.88 * Math.cos(ang) + 0.001;
        }

        const x = signX * hw * uRoof;
        const y = rise * Math.pow(Math.max(0, 1 - uRoof), 1.30) + thick;
        // Slight organic end-edge rounding at gable ends
        const z = zBase * (1.0 - (absS > 0.95 ? 0.004 : 0));
        pos.push(x, y, z);
        uvs.push(v, 1.0 - Math.min(1, absS));
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const snowGeo = new BufferGeometry();
    snowGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    snowGeo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    snowGeo.setIndex(idx);
    snowGeo.computeVertexNormals();
    group.add(new Mesh(snowGeo, mats.snowBlanket));
  }

  // Hand-illustrated triangular gable ends (shikkui plaster + dark carpentry truss)
  const gableGeo = new BufferGeometry();
  gableGeo.setAttribute('position', new Float32BufferAttribute([
    -width * 0.5, 0, 0,
     width * 0.5, 0, 0,
     0, rise, 0,
  ], 3));
  gableGeo.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  gableGeo.computeVertexNormals();

  const gF = new Mesh(gableGeo, mats.gable);
  gF.position.z = length * 0.5 + 0.001;
  const gB = new Mesh(gableGeo, mats.gable);
  gB.position.z = -(length * 0.5 + 0.001);
  gB.rotation.y = Math.PI;
  group.add(gF, gB);

  // Dark carved kawara ridge beam (大棟) sitting cleanly atop the sealed snow crest + ornate onigawara caps!
  const ridgeBase = new Mesh(new BoxGeometry(0.024, 0.022, (hl + 0.012) * 2), mats.timber);
  ridgeBase.position.set(0, rise + snowThick * 0.96, 0);
  const ridgeSnow = new Mesh(new CylinderGeometry(0.011, 0.014, (hl + 0.002) * 2, 10), mats.snowCap);
  ridgeSnow.rotation.x = Math.PI / 2;
  ridgeSnow.position.set(0, rise + snowThick * 1.24, 0);
  group.add(ridgeBase, addFineInkEdges(ridgeBase, 35, 0.62), ridgeSnow);

  for (const sz of [-1, 1]) {
    const oni = new Mesh(new BoxGeometry(0.028, 0.036, 0.015), mats.timber);
    oni.position.set(0, rise + snowThick * 1.05 + 0.010, sz * (hl + 0.012));
    const oniCap = new Mesh(new SphereGeometry(0.011, 8, 6), mats.snowCap);
    oniCap.position.set(0, rise + snowThick * 1.05 + 0.029, sz * (hl + 0.012));
    oniCap.scale.set(1.1, 0.62, 0.85);
    group.add(oni, addFineInkEdges(oni, 35, 0.60), oniCap);
  }

  // Dark wood gable bargeboards (破風板) framing the straight roof gable profile
  const slopeLen = Math.hypot(hw + 0.004, rise);
  const slopeAng = Math.atan2(rise, hw + 0.004);
  const bargeGeo = new BoxGeometry(slopeLen, 0.013, 0.013);
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const f = new Mesh(bargeGeo, mats.timber);
      f.position.set(sx * hw * 0.5, rise * 0.5, sz * (hl - 0.002));
      f.rotation.z = -sx * slopeAng;
      group.add(f, addFineInkEdges(f, 35, 0.58));
    }
  }

  return group;
}

/**
 * Straight architectural hisashi pent-roof with straight kawara tile skirt + separate sculpted snow layer
 */
function buildHeroHisashi(wSpan, lSpan, drop, seed, mats) {
  const group = new Group();

  // Straight dark kawara tile pent-roof plane
  const tilePos = [], tileUv = [], tileIdx = [];
  const segU = 6, segV = 8;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const z = (v - 0.5) * lSpan;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      tilePos.push(u * wSpan, -drop * Math.pow(u, 1.15), z);
      tileUv.push(v, 1.0 - u);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu, b = a + 1, c = a + segU + 1, d = c + 1;
      tileIdx.push(a, c, b, b, c, d);
    }
  }
  const tileGeo = new BufferGeometry();
  tileGeo.setAttribute('position', new Float32BufferAttribute(tilePos, 3));
  tileGeo.setAttribute('uv', new Float32BufferAttribute(tileUv, 2));
  tileGeo.setIndex(tileIdx);
  tileGeo.computeVertexNormals();
  group.add(new Mesh(tileGeo, mats.kawaraTiles));

  // Separate sculpted smooth snow layer resting cleanly atop upper 78% of hisashi tiles!
  const sPos = [], sUv = [], sIdx = [];
  const sU = 10, sV = 16;
  for (let iv = 0; iv <= sV; iv++) {
    const v = iv / sV;
    const z = (v - 0.5) * (lSpan - 0.004);
    const scal = Math.sin(v * Math.PI * 5.0 + seed) * 0.036 + Math.cos(v * Math.PI * 9.0 - seed) * 0.016;
    const maxU = 0.78 + scal;
    for (let iu = 0; iu <= sU; iu++) {
      const f = iu / sU;
      let uRoof, thick;
      if (f <= 0.86) {
        const g = f / 0.86;
        uRoof = g * maxU;
        thick = 0.017 * (0.85 + 0.22 * Math.sin(g * Math.PI));
      } else {
        const lipT = (f - 0.86) / 0.14;
        const ang = lipT * Math.PI * 0.5;
        uRoof = maxU + Math.sin(ang) * 0.04;
        thick = 0.015 * Math.cos(ang) + 0.001;
      }
      sPos.push(uRoof * wSpan, -drop * Math.pow(uRoof, 1.15) + thick, z);
      sUv.push(v, 1.0 - f);
    }
  }
  for (let iv = 0; iv < sV; iv++) {
    for (let iu = 0; iu < sU; iu++) {
      const a = iv * (sU + 1) + iu, b = a + 1, c = a + sU + 1, d = c + 1;
      sIdx.push(a, c, b, b, c, d);
    }
  }
  const snowGeo = new BufferGeometry();
  snowGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3));
  snowGeo.setAttribute('uv', new Float32BufferAttribute(sUv, 2));
  snowGeo.setIndex(sIdx);
  snowGeo.computeVertexNormals();
  group.add(new Mesh(snowGeo, mats.snowBlanket));

  // Dark underside soffit + straight eave fascia + supporting timber rafter ends
  const under = new Mesh(new BoxGeometry(wSpan, 0.008, lSpan), mats.underRoof);
  under.position.set(wSpan * 0.49, -drop * 0.52 - 0.006, 0);
  under.rotation.z = -Math.atan2(drop, wSpan);
  group.add(under);

  return group;
}

/**
 * SPECIMEN 01 (V2) — Museum-Grade Hand-Illustrated Kyoto Machiya Compound
 */
export function buildMachiyaSpecimen() {
  const root = new Group();
  const textures = [];
  let lightsOn = true;

  const facadeLitTex = toTexture(paintMachiyaFacadeCanvas({ seed: 101, litUpper: true, litLowerLeft: true, litLowerRight: true, isGable: false }), { clamp: true });
  const facadeDimTex = toTexture(paintMachiyaFacadeCanvas({ seed: 101, litUpper: false, litLowerLeft: false, litLowerRight: false, isGable: false }), { clamp: true });
  const gableFaceLitTex = toTexture(paintMachiyaFacadeCanvas({ seed: 102, litUpper: true, litLowerLeft: true, litLowerRight: true, isGable: true }), { clamp: true });
  const gableFaceDimTex = toTexture(paintMachiyaFacadeCanvas({ seed: 102, litUpper: false, litLowerLeft: false, litLowerRight: false, isGable: true }), { clamp: true });
  const gableTriTex = toTexture(paintGableTriangleCanvas(202), { clamp: true });
  const kawaraTex = toTexture(paintKawaraTileCanvas(305), { clamp: true });
  const snowBlanketTex = toTexture(paintPureSnowBlanketCanvas(309), { clamp: true });
  const plankTex = toTexture(paintDarkCedarPlankCanvas(505), { repeatX: 1, repeatY: 1 });
  const andonLitTex = toTexture(paintAndonPaperCanvas(true), { clamp: true });
  const andonDimTex = toTexture(paintAndonPaperCanvas(false), { clamp: true });
  const groundLitTex = toTexture(paintMachiyaGroundCanvas({ seed: 404, lit: true }), { clamp: true });
  const groundDimTex = toTexture(paintMachiyaGroundCanvas({ seed: 404, lit: false }), { clamp: true });

  textures.push(
    facadeLitTex, facadeDimTex, gableFaceLitTex, gableFaceDimTex, gableTriTex,
    kawaraTex, snowBlanketTex, plankTex, andonLitTex, andonDimTex, groundLitTex, groundDimTex
  );

  const mats = {
    facadeMain: createIllustrationMaterial({ map: facadeLitTex, shadowTint: 0x6f89a0, sunTint: 0xf4f7fa, shadeStrength: 0.34, inkRim: 0.22, warmBounce: 0.22 }),
    facadeGable: createIllustrationMaterial({ map: gableFaceLitTex, shadowTint: 0x6f89a0, sunTint: 0xf4f7fa, shadeStrength: 0.34, inkRim: 0.22, warmBounce: 0.22 }),
    gable: createIllustrationMaterial({ map: gableTriTex, shadowTint: 0x6a859c, sunTint: 0xf6f8f8, shadeStrength: 0.42, inkRim: 0.20 }),
    kawaraTiles: createIllustrationMaterial({ map: kawaraTex, shadowTint: 0x5c758c, sunTint: 0xdce6ee, shadeStrength: 0.40, inkRim: 0.22, warmBounce: 0.05 }),
    snowBlanket: createIllustrationMaterial({ map: snowBlanketTex, shadowTint: 0x7692ac, sunTint: 0xfff8ea, shadeStrength: 0.56, inkRim: 0.16, paperGrain: 0.055, warmBounce: 0.16 }),
    snowCap: createIllustrationMaterial({ baseHex: 0xefe7d6, shadowTint: 0x7692ac, sunTint: 0xfff9ec, shadeStrength: 0.54, inkRim: 0.16, paperGrain: 0.055 }),
    cedarPlank: createIllustrationMaterial({ map: plankTex, shadowTint: 0x6a8298, sunTint: 0xe6edf2, shadeStrength: 0.38, inkRim: 0.24, warmBounce: 0.28 }),
    timber: createIllustrationMaterial({ baseHex: 0x1a212a, shadowTint: 0x0c131b, sunTint: 0x313e4b, shadeStrength: 0.40, inkRim: 0.24, warmBounce: 0.30 }),
    underRoof: createIllustrationMaterial({ baseHex: 0x121921, shadowTint: 0x080f16, sunTint: 0x25323e, shadeStrength: 0.35, inkRim: 0.18, warmBounce: 0.55, doubleSide: true }),
    andonPaper: createIllustrationMaterial({ map: andonLitTex, isEmissive: true }),
    eaveLanternGlow: createIllustrationMaterial({ map: andonLitTex, isEmissive: true }),
    ground: createIllustrationMaterial({ map: groundLitTex, shadowTint: 0x94aab8, sunTint: 0xfffaf0, shadeStrength: 0.14, inkRim: 0.0, paperGrain: 0.042 }),
  };

  // Snowy stone-flagged diorama ground
  const groundMesh = new Mesh(new PlaneGeometry(1.18, 1.18), mats.ground);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  root.add(groundMesh);

  // === 1. MAIN 2-STORY KYOTO MACHIYA ===
  const W = 0.30;
  const L = 0.42;
  const H = 0.28;

  const body = new Mesh(new BoxGeometry(W, H, L), [
    mats.facadeMain, mats.facadeMain, mats.timber, mats.timber, mats.facadeGable, mats.facadeGable,
  ]);
  body.position.y = H * 0.5;
  root.add(body, addFineInkEdges(body, 38, 0.55));

  // Corner & bay external carved timber posts
  const postGeo = new BoxGeometry(0.013, H + 0.004, 0.013);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new Mesh(postGeo, mats.timber);
      p.position.set(sx * (W * 0.5 + 0.002), H * 0.5, sz * (L * 0.5 + 0.002));
      root.add(p, addFineInkEdges(p, 35, 0.58));
    }
  }

  // Main upper architectural snow-over-kawara roof
  const mainRoof = buildHeroSnowRoof(W, L, 0.118, { overhang: 0.056, snowThick: 0.034, seed: 11, mats });
  mainRoof.position.y = H;
  root.add(mainRoof);

  // === 2. DEEP LOWER 1F HISASHI PENT-ROOF + DETAILED ENGAWA VERANDA + CORBELS ===
  const hisashiW = 0.096;
  const hisashiY = H * 0.51;
  const hisashiL = L + 0.044;

  const hisashiR = new Group();
  hisashiR.position.set(W * 0.5, hisashiY, 0);
  hisashiR.add(buildHeroHisashi(hisashiW, hisashiL, 0.032, 2.3, mats));

  // Hand-planked engawa wooden veranda deck (NO flat untextured navy slab!) + porch step + timber pillars
  const deck = new Mesh(new BoxGeometry(hisashiW * 0.88, 0.016, L * 0.96), mats.cedarPlank);
  deck.position.set(hisashiW * 0.43, -hisashiY + 0.014, 0);
  const deckTrim = new Mesh(new BoxGeometry(0.009, 0.018, L * 0.97), mats.timber);
  deckTrim.position.set(hisashiW * 0.86, -hisashiY + 0.014, 0);
  hisashiR.add(deck, addFineInkEdges(deck, 35, 0.60), deckTrim, addFineInkEdges(deckTrim, 35, 0.60));

  for (const sz of [-0.45, -0.15, 0.15, 0.45]) {
    const pillarH = hisashiY - 0.036;
    const vp = new Mesh(new BoxGeometry(0.010, pillarH, 0.010), mats.timber);
    vp.position.set(hisashiW * 0.78, -hisashiY + 0.010 + pillarH * 0.5, sz * L);
    // Stone pillar plinth footing (礎石)
    const foot = new Mesh(new BoxGeometry(0.015, 0.010, 0.015), mats.timber);
    foot.position.set(hisashiW * 0.78, -hisashiY + 0.005, sz * L);
    hisashiR.add(vp, addFineInkEdges(vp, 35, 0.58), foot);
  }

  // Hanging paper eave lantern (軒提灯) with painted warm glow & dark wood rims
  const eaveLantern = new Group();
  eaveLantern.position.set(hisashiW * 0.80, -0.045, L * 0.28);
  const lCord = new Mesh(new CylinderGeometry(0.0018, 0.0018, 0.018, 5), mats.timber);
  lCord.position.y = 0.018;
  const lTop = new Mesh(new CylinderGeometry(0.009, 0.011, 0.006, 10), mats.timber);
  lTop.position.y = 0.012;
  const lBody = new Mesh(new CylinderGeometry(0.012, 0.011, 0.024, 12), mats.eaveLanternGlow);
  const lBot = new Mesh(new CylinderGeometry(0.009, 0.007, 0.005, 10), mats.timber);
  lBot.position.y = -0.012;
  eaveLantern.add(lCord, lTop, lBody, lBot);
  hisashiR.add(eaveLantern);
  root.add(hisashiR);

  // Front (+Z) projecting lower hisashi pent-roof
  const hisashiF = new Group();
  hisashiF.position.set(0, hisashiY - 0.008, L * 0.5);
  hisashiF.rotation.y = -Math.PI / 2;
  hisashiF.add(buildHeroHisashi(0.072, W + 0.036, 0.026, 4.1, mats));
  root.add(hisashiF);

  // Second-story Kyoto cedar balcony balustrade (高欄) anchored with wooden wall support corbels (持ち送り)!
  const railX = W * 0.5 + 0.019;
  const railY = hisashiY + 0.035;
  const topRail = new Mesh(new BoxGeometry(0.009, 0.008, L * 0.78), mats.timber);
  topRail.position.set(railX, railY + 0.016, 0);
  const botRail = new Mesh(new BoxGeometry(0.011, 0.008, L * 0.78), mats.timber);
  botRail.position.set(railX, railY - 0.012, 0);
  root.add(topRail, addFineInkEdges(topRail, 35, 0.55), botRail, addFineInkEdges(botRail, 35, 0.55));
  for (let i = -6; i <= 6; i++) {
    const bal = new Mesh(new BoxGeometry(0.0055, 0.034, 0.0055), mats.timber);
    bal.position.set(railX, railY + 0.002, i * (L * 0.062));
    root.add(bal);
  }
  // Wooden support corbel brackets connecting balcony firmly into the 2F wall!
  for (const bz of [-0.36, -0.12, 0.12, 0.36]) {
    const corbel = new Mesh(new BoxGeometry(0.024, 0.008, 0.008), mats.timber);
    corbel.position.set(W * 0.5 + 0.011, railY - 0.014, bz * L);
    const strut = new Mesh(new BoxGeometry(0.022, 0.006, 0.006), mats.timber);
    strut.position.set(W * 0.5 + 0.009, railY - 0.022, bz * L);
    strut.rotation.z = 0.58;
    root.add(corbel, strut);
  }

  // === 3. STEPPED 1-STORY SIDE TEA-ROOM ANNEX WING (離れ) ===
  const aW = 0.17;
  const aL = 0.24;
  const aH = 0.155;
  const annex = new Group();
  annex.position.set(-(W * 0.5 + aW * 0.42), 0, 0.05);
  const aBody = new Mesh(new BoxGeometry(aW, aH, aL), [
    mats.facadeGable, mats.facadeGable, mats.timber, mats.timber, mats.facadeMain, mats.facadeMain,
  ]);
  aBody.position.y = aH * 0.5;
  annex.add(aBody, addFineInkEdges(aBody, 38, 0.55));
  const aRoof = buildHeroSnowRoof(aW, aL, 0.068, { overhang: 0.038, snowThick: 0.024, seed: 29, mats });
  aRoof.position.y = aH;
  annex.add(aRoof);
  root.add(annex);

  // === 4. DETAILED WOODEN GARDEN WALL (板塀 — cedar planks + dark kawara coping + rounded snow cap!) ===
  const fence = new Group();
  fence.position.set(-0.04, 0, L * 0.5 + 0.105);
  const fLen = 0.24;
  const fWall = new Mesh(new BoxGeometry(fLen, 0.076, 0.016), mats.cedarPlank);
  fWall.position.y = 0.038;
  // Dark timber top cap beam + tiny dark kawara coping eaves on both sides
  const fCoping = new Mesh(new BoxGeometry(fLen + 0.016, 0.009, 0.034), mats.timber);
  fCoping.position.y = 0.079;
  // Vertical end posts framing the fence cleanly
  for (const sx of [-1, 1]) {
    const ep = new Mesh(new BoxGeometry(0.014, 0.082, 0.020), mats.timber);
    ep.position.set(sx * (fLen * 0.5), 0.041, 0);
    fence.add(ep, addFineInkEdges(ep, 35, 0.60));
  }
  // Smooth capsule-rounded snow cap (cylinder + twin rounded hemisphere end-caps -> ZERO grey octagon end!)
  const fSnowMid = new Mesh(new CylinderGeometry(0.014, 0.016, fLen + 0.004, 12), mats.snowCap);
  fSnowMid.rotation.z = Math.PI / 2;
  fSnowMid.scale.set(0.75, 1.0, 1.0);
  fSnowMid.position.y = 0.089;
  for (const sx of [-1, 1]) {
    const endCap = new Mesh(new SphereGeometry(0.015, 10, 8), mats.snowCap);
    endCap.scale.set(0.85, 0.72, 1.0);
    endCap.position.set(sx * (fLen * 0.5 + 0.002), 0.089, 0);
    fence.add(endCap);
  }
  fence.add(fWall, addFineInkEdges(fWall, 35, 0.60), fCoping, addFineInkEdges(fCoping, 35, 0.60), fSnowMid);
  root.add(fence);

  // === 5. CRAFTED KYOTO WOODEN POST LANTERN (行灯 — painted candle core + corner wood muntins + snow hood!) ===
  const streetLantern = new Group();
  streetLantern.position.set(W * 0.5 + 0.145, 0, L * 0.5 + 0.055);
  const sBase = new Mesh(new BoxGeometry(0.044, 0.018, 0.044), mats.timber);
  sBase.position.y = 0.009;
  const sPost = new Mesh(new BoxGeometry(0.013, 0.105, 0.013), mats.timber);
  sPost.position.y = 0.070;
  const sTray = new Mesh(new BoxGeometry(0.044, 0.007, 0.044), mats.timber);
  sTray.position.y = 0.120;
  // Painted backlit candle-core shoji paper box with wooden frame muntins!
  const sPaper = new Mesh(new BoxGeometry(0.036, 0.044, 0.036), mats.andonPaper);
  sPaper.position.y = 0.144;
  // 4 physical dark wood corner muntin posts around the glowing paper box!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m = new Mesh(new BoxGeometry(0.0045, 0.048, 0.0045), mats.timber);
      m.position.set(sx * 0.0185, 0.144, sz * 0.0185);
      streetLantern.add(m);
    }
  }
  const sTopRim = new Mesh(new BoxGeometry(0.046, 0.007, 0.046), mats.timber);
  sTopRim.position.y = 0.168;
  // Dark overhanging pyramid lantern roof + smooth rounded snow cushion hood!
  const sRoofDark = new Mesh(new CylinderGeometry(0.005, 0.048, 0.022, 4), mats.timber);
  sRoofDark.rotation.y = Math.PI / 4;
  sRoofDark.position.y = 0.181;
  const sSnowHood = new Mesh(new CylinderGeometry(0.004, 0.045, 0.018, 4), mats.snowCap);
  sSnowHood.rotation.y = Math.PI / 4;
  sSnowHood.position.y = 0.189;
  const sSnowTip = new Mesh(new SphereGeometry(0.008, 8, 6), mats.snowCap);
  sSnowTip.position.y = 0.197;
  streetLantern.add(
    sBase, addFineInkEdges(sBase, 35, 0.62),
    sPost, addFineInkEdges(sPost, 35, 0.62),
    sTray, sPaper, sTopRim,
    sRoofDark, addFineInkEdges(sRoofDark, 35, 0.60),
    sSnowHood, sSnowTip
  );
  root.add(streetLantern);

  const setLights = (on) => {
    lightsOn = Boolean(on);
    mats.facadeMain.uniforms.uMap.value = lightsOn ? facadeLitTex : facadeDimTex;
    mats.facadeGable.uniforms.uMap.value = lightsOn ? gableFaceLitTex : gableFaceDimTex;
    mats.ground.uniforms.uMap.value = lightsOn ? groundLitTex : groundDimTex;
    mats.andonPaper.uniforms.uMap.value = lightsOn ? andonLitTex : andonDimTex;
    mats.eaveLanternGlow.uniforms.uMap.value = lightsOn ? andonLitTex : andonDimTex;
    mats.facadeMain.uniforms.uWarmBounce.value = lightsOn ? 0.22 : 0.0;
    mats.facadeGable.uniforms.uWarmBounce.value = lightsOn ? 0.22 : 0.0;
    mats.cedarPlank.uniforms.uWarmBounce.value = lightsOn ? 0.28 : 0.0;
    mats.timber.uniforms.uWarmBounce.value = lightsOn ? 0.30 : 0.0;
    mats.underRoof.uniforms.uWarmBounce.value = lightsOn ? 0.55 : 0.0;
    mats.kawaraTiles.uniforms.uWarmBounce.value = lightsOn ? 0.05 : 0.0;
    mats.snowBlanket.uniforms.uWarmBounce.value = lightsOn ? 0.16 : 0.0;
  };

  return {
    group: root,
    toggleLights: () => setLights(!lightsOn),
    setLights,
    dispose: () => {
      for (const t of textures) t.dispose();
    },
  };
}
