import {
  Color, DoubleSide, Mesh, PlaneGeometry, Raycaster, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import {
  buildDragSpray, buildJapaneseOshiokuriBoat, buildMeotoIwaReef, buildPineIslet,
  buildWaveCrestModule, createUkiyoeAssets,
} from '../systems/KanagawaWaveAssets.js';
import { SeagullSystem } from '../systems/SeagullSystem.js';
import { wrap } from '../utils/random.js';
import { BaseWorld, PERIOD, SCROLL_SPEED } from './BaseWorld.js';

const TAU = Math.PI * 2;
const K = TAU / PERIOD;
const SPEED = SCROLL_SPEED * 1.05;
const EDGE = 1.24;
const SPRAY_DURATION = 1.38;
const BOAT_SCALE = 0.78;
const UP = new Vector3(0, 1, 0);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function spots(count) {
  return Array.from({ length: count }, () => new Vector4(0, 0, -100, 0));
}

function stampSpot(field, x, z, time, strength = 1) {
  field.push(field.shift().set(x, z, time, strength));
}

function gullTrack(bird, time) {
  const a = time * (0.67 + bird.index * 0.019) + bird.index * 1.67;
  const w = 1.7 * a + bird.phase;
  return {
    x: 0.056 + 0.34 * Math.sin(a) + 0.047 * Math.sin(2 * a + 0.4) + bird.offsetX * 0.48,
    z: 0.027 + 0.36 * Math.cos(a) + 0.044 * Math.sin(2 * a) + bird.offsetZ * 0.48,
    lift: (0.5 + 0.5 * Math.sin(w)) ** 1.6,
  };
}

// Each harmonic is [height, x frequency, number of curls per scroll, rate, phase].
const SEA_BASE = 0.039;
const SEA_HARMONICS = [
  [0.034, 10.4, -4, -1.8, 0.1],
  [0.008, 20.8, -8, -3.6, 1.9],
  [0.006, 10.4, 4, -1.1, 0.7],
];
const glFloat = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const stamps = `
  uniform float uScroll, uTime;
  uniform vec4 uSwells[5];
`;
const waterDisplacement = /* glsl */`
  ${stamps}

  vec4 seaField(vec2 ground, float time) {
    vec2 p = ground - vec2(0.0, uScroll);
    vec4 field = vec4(${SEA_BASE}, 0.0, 0.0, 0.0);
    ${SEA_HARMONICS.map(([amplitude, x, z, rate, phase]) => /* glsl */`{
      vec2 k = vec2(${glFloat(x)}, ${glFloat(z * K)});
      float a = dot(k, p) + time * ${glFloat(rate)} + ${glFloat(phase)};
      float h = ${amplitude} * sin(a);
      field += vec4(h, ${amplitude} * cos(a) * k, -h * dot(k, k));
    }`).join('')}
    return field;
  }

  float seaHeight(vec2 ground, float time) {
    float height = seaField(ground, time).x;
    for (int i = 0; i < 5; i++) {
      vec4 swell = uSwells[i];
      float t = (time - swell.z) / ${SPRAY_DURATION};
      if (t < 0.0 || t >= 1.0) continue;
      float d = length(ground - swell.xy);
      float mound = max(0.0, 1.0 - d / (.065 + .073 * t));
      height += mound * mound * sin(${Math.PI} * t) * .037;
    }
    return height;
  }
`;

export function seaHeightJS(x, z, elapsed, scroll = 0, swells = []) {
  let height = SEA_BASE;
  for (const [amplitude, kx, kz, rate, phase] of SEA_HARMONICS) {
    height += amplitude * Math.sin(kx * x + kz * K * (z - scroll) + rate * elapsed + phase);
  }
  for (const swell of swells) {
    const age = (elapsed - swell.z) / SPRAY_DURATION;
    if (age < 0 || age >= 1) continue;
    const distance = Math.hypot(x - swell.x, z - swell.y);
    const mound = Math.max(0, 1 - distance / (0.065 + 0.073 * age));
    height += mound * mound * Math.sin(Math.PI * age) * 0.037;
  }
  return height;
}

// Staggered layered Ukiyo-e woodblock diorama waves surging dynamically across left & right corridors.
const WAVES = [
  ['hero', -0.20, -0.34, -0.38, 1, 81, 0.98],
  ['mid', 0.28, 0.26, -0.28, -1, 82, 0.88],
  ['swell', -0.45, -0.04, -0.38, 1, 84, 0.86],
  ['swell', -0.24, 0.46, -0.44, 1, 83, 0.86],
  ['mid', -0.40, -0.48, -0.34, 1, 85, 0.84],
  ['hero', 0.08, -1.12, -0.34, -1, 91, 0.98],
  ['mid', -0.26, -0.66, -0.46, 1, 92, 0.90],
  ['swell', 0.30, -0.52, -0.30, -1, 93, 0.88],
  ['hero', -0.18, 0.74, -0.40, 1, 101, 0.96],
  ['mid', 0.20, 1.06, -0.32, -1, 102, 0.88],
];

const ISLETS = [
  { x: 0.34, z: -0.24, scale: 1.02, angle: 0.09, seed: 601, torii: true },
  { x: -0.37, z: 0.14, scale: 0.96, angle: -0.28, seed: 605, meoto: true },
  { x: -0.42, z: 0.48, scale: 0.90, angle: -0.37, seed: 602, torii: false },
  { x: -0.36, z: -0.84, scale: 1.06, angle: 0.33, seed: 603, torii: true },
  { x: 0.36, z: 0.80, scale: 0.94, angle: -0.26, seed: 604, meoto: true },
];

function loopZ(z, scroll) {
  return wrap(z + scroll + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
}

function edgeGain(z) {
  const t = Math.max(0, Math.min(1, (EDGE - Math.abs(z)) / 0.28));
  return t * t * (3 - 2 * t);
}

function seaUniforms(ripples, swells) {
  return {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uRipples: { value: ripples },
    uSwells: { value: swells },
    uInk: { value: new Color('#091e38') },
    uPrussian: { value: new Color('#16416c') },
    uBlue: { value: new Color('#558bad') },
    uLight: { value: new Color('#bdd6d4') },
    uPaper: { value: new Color('#f6efe0') },
  };
}

function crestMaterial(uniforms, map, foam = false) {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uWoodblock: { value: map } },
    vertexShader: /* glsl */`
      ${waterDisplacement}
      attribute vec3 aCrest;
      varying vec2 vWaveUV;
      varying vec3 vWorld, vNormal, vTint;
      void main() {
        vec3 p = position;
        vec3 n = normal;
        vTint = vec3(1.0);
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          mat3 shape = mat3(instanceMatrix);
          n = shape * (n / vec3(dot(shape[0], shape[0]), dot(shape[1], shape[1]), dot(shape[2], shape[2])));
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #endif
        float waveRoll = sin(uTime * 1.35 + aCrest.y - uv.x * 2.5) * 0.75
                       + sin(uTime * 2.20 + aCrest.y * 1.3 - uv.x * 4.2) * 0.25;
        float curl = aCrest.x * waveRoll;
        p += curl * vec3(aCrest.z, -.016, .042);
        p = (modelMatrix * vec4(p, 1.0)).xyz;
        p.y += seaHeight(p.xz, uTime);
        vWorld = p;
        vNormal = normalize(transpose(inverse(mat3(modelMatrix))) * n);
        vWaveUV = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      ${waterDisplacement}
      uniform sampler2D uWoodblock;
      uniform vec3 uInk, uPrussian, uBlue, uLight, uPaper;
      varying vec2 vWaveUV;
      varying vec3 vWorld, vNormal, vTint;
      void main() {
        vec3 light = normalize(vec3(-.38, .88, .54));
        ${foam ? `
          vec3 n = normalize(vNormal);
          float exposure = dot(n, light) * .82 + .40 * n.y - .21;
          float rim = 1.0 - max(0.0, dot(n, normalize(cameraPosition - vWorld)));
          vec3 col = mix(mix(uInk, uBlue, .57), mix(uBlue, uLight, .68), smoothstep(-.78, -.13, exposure));
          col = mix(col, uPaper * vTint, smoothstep(-.12, .43, exposure));
          col = mix(col, mix(uInk, uBlue, .27), smoothstep(.67, 1.0, rim) * (1.0 - smoothstep(-.48, .1, exposure)) * .66);
          col *= 1.0 + .033 * sin(dot(vWorld, vec3(1450.0, 297.0, 971.0)));
        ` : `
          vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
          float exposure = dot(n, light);
          float clearance = vWorld.y - seaHeight(vWorld.xz, uTime);
          float hollow = smoothstep(.11, .24, vWaveUV.y) * (1.0 - smoothstep(.40, .55, vWaveUV.y));
          float register = .045 * sin(15.0 * vWaveUV.x + 3.0 * vWaveUV.y)
            + .026 * sin(37.0 * vWaveUV.x - 13.0 * vWaveUV.y);
          float slope = exposure + register;
          float outer = smoothstep(.51, .64, vWaveUV.y);
          vec3 col = mix(uInk, uPrussian, smoothstep(-.51, .33, slope) * (1.0 - .76 * hollow));
          col = mix(col, mix(uBlue, uLight, .28), smoothstep(.61, .96, slope) * (1.0 - hollow));
          col *= (1.0 - .16 * outer * (1.0 - smoothstep(.68, .90, slope)))
            * texture2D(uWoodblock, vWaveUV).rgb;
          vec4 sea = seaField(vWorld.xz, uTime);
          float level = (sea.x - .039) / .040;
          vec3 apron = mix(uInk, uPrussian, smoothstep(-.95, -.25, level));
          apron = mix(apron, uBlue, .74 * smoothstep(.24, .98, level));
          col = mix(apron, col, smoothstep(.000, .038, clearance));
        `}
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function seaMaterial(uniforms) {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      ${waterDisplacement}
      varying vec2 vGround;
      void main() {
        vec3 p = position;
        vGround = p.xz;
        p.y = seaHeight(vGround, uTime);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      ${waterDisplacement}
      uniform vec3 uInk, uPrussian, uBlue, uLight, uPaper;
      uniform vec4 uRipples[6];
      varying vec2 vGround;

      float cut(float f, float radius) {
        float d = abs(f);
        float aa = max(fwidth(f) * .65, .0001);
        return (1.0 - smoothstep(max(0.0, radius - aa), radius + aa, d))
          * min(1.0, radius / aa);
      }

      float grain(vec2 cell) {
        vec3 p = fract(vec3(cell.xyx) * .1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      vec3 paintSea() {
        float x = vGround.x;
        float z = (vGround.y - uScroll) * ${K};
        float phase = 10.4 * x - 4.0 * z - 1.8 * uTime + .1;
        float crossPhase = 10.4 * x + 4.0 * z - 1.1 * uTime + .7;
        float level = sin(phase + .18 * sin(crossPhase));
        vec3 col = mix(uInk, uPrussian, smoothstep(-.95, -.25, level));
        col = mix(col, uBlue, .74 * smoothstep(.24, .98, level));

        float flow = phase + .34 * sin(phase + .38 * sin(crossPhase))
          + .19 * sin(crossPhase) + .062 * sin(2.7 * crossPhase + .55 * phase);
        float trough = 1.0 - smoothstep(-.65, .08, level);
        float shoulder = smoothstep(-.49, .90, level);
        float taper = smoothstep(-.65, .88, sin(1.43 * crossPhase + 1.12 * flow));
        float incision = 8.0 * flow + .37 * sin(2.1 * crossPhase + .8 * flow);
        float threads = cut(sin(incision), .05 + .12 * taper);
        float counterprint = cut(sin(incision + .72 + .42 * sin(1.24 * crossPhase)), .078);
        col = mix(col, uBlue, threads * (.36 * trough + .19 * shoulder) * taper);
        col = mix(col, mix(uPrussian, uLight, .39), counterprint * (.35 * trough + .16 * shoulder)
          * smoothstep(-.55, .66, cos(crossPhase * 2.2 - flow * 1.55)));

        float broken = smoothstep(.04, .74, sin(4.8 * crossPhase + flow)
          * sin(2.35 * crossPhase - .5 * flow));
        float ridge = cut(sin(10.0 * flow + .38 * sin(2.9 * crossPhase)), .12)
          * smoothstep(.36, .92, level) * broken;
        col = mix(col, uLight, ridge * .54);
        // Fine Hokusai round woodblock foam-spume beads drifting across open wave shoulders (never square!)
        vec2 spCell = (vGround - vec2(0.0, uScroll)) * 46.0;
        vec2 spId = floor(spCell);
        float spH = grain(spId);
        if (spH > 0.87) {
          vec2 spOff = vec2(grain(spId + 13.7), grain(spId + 29.3)) - 0.5;
          float spRad = 0.10 + 0.14 * grain(spId + 41.1);
          float spD = length(fract(spCell) - 0.5 - spOff * 0.42);
          float spBead = (1.0 - smoothstep(spRad * 0.55, spRad, spD))
            * smoothstep(.24, .88, level) * (.45 + .55 * broken);
          col = mix(col, uPaper, spBead * .64);
        }

        for (int i = 0; i < 6; i++) {
          vec4 rp = uRipples[i];
          float age = uTime - rp.z;
          if (age < 0.0 || age >= 2.5) continue;
          vec2 offset = (vGround - rp.xy) * vec2(1.0, 1.13);
          float d = length(offset);
          float radius = age * .103;
          float envelope = 1.0 - smoothstep(.36, 2.5, age);
          float angle = atan(offset.y, offset.x);
          float chipped = .62 + .38 * sin(angle * 23.0 + age * 9.0) * sin(angle * 9.0 - age * 2.0);
          d += .0016 * sin(angle * 13.0 + age * 4.0);
          float ring = cut(d - radius, .0022);
          float inner = cut(d - max(0.0, radius - .006), .0016);
          float echo = cut(d - max(0.0, radius - .015), .0009);
          col = mix(col, uInk, ring * envelope * .84);
          col = mix(col, uPaper, (inner * .89 + echo * .42) * chipped * envelope);
        }

        for (int i = 0; i < 5; i++) {
          vec4 sw = uSwells[i];
          float age = (uTime - sw.z) / ${SPRAY_DURATION};
          if (age < 0.0 || age >= 1.0) continue;
          float d = length(vGround - sw.xy);
          float ring = .025 + age * .103;
          float fade = (1.0 - age) * min(1.0, age * 15.0);
          col = mix(col, uBlue, (1.0 - smoothstep(.012, ring, d)) * fade * .24);
          col = mix(col, uInk, cut(d - ring, .0035) * fade * .78);
          col = mix(col, uPaper, cut(d - ring + .007, .0024) * fade * .83);
        }

        vec2 sheet = vGround;
        vec2 pulp = floor(sheet * vec2(485.0, 690.0));
        vec2 fiber = floor(vec2(sheet.x + .23 * sheet.y, sheet.y - .12 * sheet.x) * vec2(114.0, 780.0));
        vec2 washCell = sheet * vec2(29.0, 43.0);
        vec2 lo = floor(washCell), blend = smoothstep(vec2(0.0), vec2(1.0), fract(washCell));
        float blot = mix(mix(grain(lo), grain(lo + vec2(1, 0)), blend.x),
          mix(grain(lo + vec2(0, 1)), grain(lo + vec2(1, 1)), blend.x), blend.y);
        float pulpMask = 1.0 - smoothstep(.48, 1.85, length(fwidth(sheet * vec2(485.0, 690.0))));
        float fiberMask = 1.0 - smoothstep(.48, 1.85, length(fwidth(sheet * vec2(114.0, 780.0))));
        col *= 1.0 + (grain(pulp) - .5) * .11 * pulpMask
          + (grain(fiber) - .5) * .082 * fiberMask + (blot - .5) * .20;
        col = mix(col, uPaper, .012 + .017 * blot);

        // Silky quintic Ukiyo-e horizon bokashi gradation harmonizing seamlessly with Suyari-Gasumi mist
        float dRaw = clamp((dot(vGround, vec2(.44, -.90)) - .32) / .56, 0.0, 1.0);
        float depthBokashi = dRaw * dRaw * dRaw * (dRaw * (dRaw * 6.0 - 15.0) + 10.0);
        float sRaw = clamp((abs(dot(vGround, vec2(.90, .44))) - .42) / .48, 0.0, 1.0);
        float sideBokashi = sRaw * sRaw * (3.0 - 2.0 * sRaw);
        vec3 bokashiTint = mix(uLight, uPaper, .62);
        col = mix(col, bokashiTint, max(depthBokashi * .44, sideBokashi * .26));
        return col;
      }

      void main() {
        gl_FragColor = vec4(paintSea(), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function surfacePrint(uniforms, map, style) {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uPrint: { value: map } },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      ${waterDisplacement}
      varying vec2 vPrint;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        p.y = seaHeight(p.xz, uTime) + .0023;
        vPrint = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uPrint;
      uniform float uTime;
      varying vec2 vPrint;
      void main() {
        vec2 plate = vPrint;
        float breath = sin(uTime * 4.8 + vPrint.x * 8.0 + vPrint.y * 4.0);
        ${style === 'wake' ? `
          plate.x += .035 * sin(uTime * 3.7 - vPrint.x * 11.0);
          plate.y += .055 * breath * vPrint.x;
        ` : `
          plate = .5 + (plate - .5) * (1.0 + .12 * breath);
        `}
        vec4 ink = texture2D(uPrint, plate);
        ink.a *= (.79 + .21 * breath) * smoothstep(0.0, .055, plate.x)
          * (1.0 - smoothstep(.94, 1.0, plate.x));
        if (ink.a < .025) discard;
        gl_FragColor = ink;
        #include <colorspace_fragment>
      }
    `,
  });
}

export class KanagawaWaveWorld extends BaseWorld {
  constructor(audio = null, onLightRatioChange = null) {
    super('wave', 0xf2ead7);
    this.audio = audio;
    this.onLightRatioChange = onLightRatioChange;
    // Match gallery's monumental 44°/26° woodblock diorama framing (zoom 1.24 brings viewHalf 0.62 -> 0.50)
    this.cameraConfig = { elevationDeg: 44, azimuthDeg: 26, radius: 2.8, zoom: 1.24 };
    this.compositeConfig = {
      bokashiTint: [0.95, 0.91, 0.84],
      bokashiStrength: 0.03,
    };

    this.scroll = 0;
    this.effectTime = 0;
    this.ripples = spots(6);
    this.swells = spots(5);
    this.lastDrag = new Vector2(-10, -10);
    this.dragSlot = 0;
    this.boatRay = new Raycaster();
    this.oarTip = new Vector3();
    this.oarDirection = new Vector3();
    this.shoulder = new Vector3();
    this.sampleHeight = (x, z, time = this.effectTime, pastScroll = 0) =>
      seaHeightJS(x, z, time, this.scroll - pastScroll, this.swells);
    this.boatRay.params.Line.threshold = 0.0015;

    const water = seaUniforms(this.ripples, this.swells);
    const assets = createUkiyoeAssets(
      this.textures,
      (map, foam) => crestMaterial(water, map, foam),
      (map, style) => surfacePrint(water, map, style)
    );
    const sea = new PlaneGeometry(3.6, 3.6, 139, 139);
    sea.rotateX(-Math.PI / 2);
    this.seaMat = seaMaterial(water);
    this.scene.add(new Mesh(sea, this.seaMat));

    this.waves = WAVES.map(([kind, x, z, yaw, slant, seed, size]) => {
      const crest = buildWaveCrestModule({ kind, seed, slant }, assets);
      crest.root.rotation.y = yaw;
      this.scene.add(crest.root);
      return { ...crest, x, z, yaw, size };
    });

    this.islets = ISLETS.map((spec) => {
      const root = spec.meoto ? buildMeotoIwaReef(spec, assets) : buildPineIslet(spec, assets);
      const foam = root.getObjectByName('Reef wash');
      root.rotation.y = spec.angle;
      const entry = { ...spec, root, foam, surgeBoost: 0 };
      root.traverse((o) => { if (o.isMesh) o.userData.waveIsle = entry; });
      this.scene.add(root);
      return entry;
    });

    this.boats = [
      { x: -0.14, z: -0.02, yaw: -0.50, size: 0.94, dir: 1 },
      { x: 0.04, z: 0.19, yaw: -0.38, size: 0.84, dir: 1 },
      { x: -0.08, z: -0.56, yaw: 0.26, size: 0.84, dir: -1 },
      { x: 0.04, z: -0.98, yaw: -0.42, size: 0.86, dir: 1 },
    ].map((spec) => {
      const boat = buildJapaneseOshiokuriBoat(assets);
      this.scene.add(boat.root);
      return { ...boat, ...spec, heading: spec.yaw + (spec.dir < 0 ? Math.PI : 0), turn: 0 };
    });

    this.spray = this.swells.map((_, i) => {
      const puff = buildDragSpray(721 + i, assets);
      this.scene.add(puff.root);
      return { ...puff, born: -100 };
    });

    this.seagulls = new SeagullSystem(this.scene, {
      count: 6,
      seed: 630,
      scale: 0.9,
      altitude: 0.31,
      shadowTint: 0x0c2238,
      shadowOpacity: 0.13,
      pathFn: (b, time) => {
        const { x, z, lift } = gullTrack(b, time);
        const altitude = this.gullClearance(x, z) + 0.205 * lift + 0.013 * Math.sin(time * 3.7 + b.phase);
        return { x, y: altitude, z };
      },
    });

    this.update(0);
  }

  splash(ground) {
    if (!ground || Math.abs(ground.z) >= EDGE) return;
    if ((ground.x - this.lastDrag.x) ** 2 + (ground.z - this.lastDrag.y) ** 2 < 0.037 ** 2) return;
    this.lastDrag.set(ground.x, ground.z);
    stampSpot(this.swells, ground.x, ground.z, this.effectTime);
    const puff = this.spray[this.dragSlot];
    this.dragSlot = (this.dragSlot + 1) % this.spray.length;
    puff.root.position.set(ground.x, this.sampleHeight(ground.x, ground.z), ground.z);
    puff.born = this.effectTime;
    this.audio?.playWaterRipple?.(0.76);
  }

  onDragStart(ground) {
    this.lastDrag.set(-10, -10);
    this.splash(ground);
  }

  onDrag(ground) {
    this.splash(ground);
  }

  onTap(ground, raycaster) {
    if (!ground || !raycaster) return;
    this.boatRay.ray.copy(raycaster.ray);
    const boats = this.boats.filter(({ root }) => root.visible);
    const hit = this.boatRay.intersectObjects(boats.map(({ deck }) => deck), true)[0];
    let part = hit?.object;
    while (part?.parent && !boats.some(({ deck }) => deck === part)) part = part.parent;
    const boat = boats.find(({ deck }) => deck === part);
    const hitsGull = !boat || this.seagulls.birds.some(({ group, scale }) =>
      raycaster.ray.distanceSqToPoint(group.position) < (0.029 * scale) ** 2
      && raycaster.ray.origin.distanceTo(group.position) < hit.distance);
    if (hitsGull && this.seagulls.onTap(ground, raycaster)) {
      this.audio?.playSoftBell?.(932);
      return;
    }
    if (boat) {
      boat.dir *= -1;
      boat.turn = 0.24;
      this.splash(new Vector3(boat.root.position.x, 0, boat.root.position.z));
      this.audio?.playWaveSurge?.(0.72);
      return;
    }
    const isleHit = this.boatRay.intersectObjects(this.islets.filter(({ root }) => root.visible).map(({ root }) => root), true)[0];
    if (isleHit?.object?.userData?.waveIsle) {
      const isle = isleHit.object.userData.waveIsle;
      isle.surgeBoost = 1.0;
      const iz = isle.root.position.z;
      stampSpot(this.swells, isle.x, iz, this.effectTime);
      stampSpot(this.ripples, isle.x, iz, this.effectTime);
      for (const b of this.seagulls.birds) b.scatterTimer = Math.max(b.scatterTimer, 1.3);
      this.audio?.playTempleBell?.(0.86);
      this.audio?.playWaveSurge?.(0.82);
      return;
    }
    stampSpot(this.ripples, ground.x, ground.z, this.effectTime);
    this.audio?.playWaterRipple?.(1.05);
  }

  onHold(ground, holdSec) {
    if (!ground || Math.abs(ground.z) >= EDGE) return;
    // Build a rising localized ocean surge + sea-spray puff while holding
    const ang = holdSec * 5.2;
    const ox = ground.x + Math.cos(ang) * 0.032;
    const oz = ground.z + Math.sin(ang) * 0.032;
    stampSpot(this.swells, ox, oz, this.effectTime);
    const puff = this.spray[this.dragSlot];
    this.dragSlot = (this.dragSlot + 1) % this.spray.length;
    puff.root.position.set(ox, this.sampleHeight(ox, oz), oz);
    puff.born = this.effectTime;
    if (holdSec < 0.42) this.audio?.playWaveSurge?.(0.9);
  }

  onHoldRelease(ground) {
    if (!ground || Math.abs(ground.z) >= EDGE) return;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      const sx = ground.x + Math.cos(a) * 0.065;
      const sz = ground.z + Math.sin(a) * 0.065;
      stampSpot(this.swells, sx, sz, this.effectTime);
      stampSpot(this.ripples, sx, sz, this.effectTime);
    }
    this.audio?.playWaveSurge?.(1.25);
  }

  triggerWindGust(strength = 1.0) {
    for (const [gx, gz] of [[-0.22, -0.10], [0.06, 0.14], [-0.08, 0.28]]) {
      stampSpot(this.swells, gx, gz, this.effectTime);
      const puff = this.spray[this.dragSlot];
      this.dragSlot = (this.dragSlot + 1) % this.spray.length;
      puff.root.position.set(gx, this.sampleHeight(gx, gz), gz);
      puff.born = this.effectTime;
    }
    for (const boat of this.boats) boat.turn += 0.24 * strength;
    for (const b of this.seagulls.birds) b.scatterTimer = Math.max(b.scatterTimer, 1.4);
  }

  onHover() {
    return true;
  }

  gullClearance(x, z) {
    let floor = this.sampleHeight(x, z) + 0.074;
    for (const wave of this.waves) {
      if (!wave.root.visible) continue;
      const dx = x - wave.x, dz = z - wave.root.position.z;
      const along = dx * Math.cos(wave.yaw) - dz * Math.sin(wave.yaw);
      const across = dx * Math.sin(wave.yaw) + dz * Math.cos(wave.yaw);
      const clearance = Math.exp(-((along / 0.30) ** 4) - ((across / 0.225) ** 4));
      floor = Math.max(floor, 0.08 + clearance * wave.shell.scale.y * wave.clearance);
    }
    for (const isle of this.islets) {
      if (!isle.root.visible) continue;
      const d = Math.hypot(x - isle.x, (z - isle.root.position.z) * 1.3);
      floor = Math.max(floor, 0.08 + 0.24 * Math.exp(-((d / 0.20) ** 4)));
    }
    return floor;
  }

  rowBoat(boat, phase) {
    boat.deck.updateWorldMatrix(true, false);
    for (const { pivot, rower, sleeve, hand, side, length, phase: offset } of boat.oars) {
      const cycle = phase + offset + (side > 0 ? 0 : 0.23);
      const reach = 0.33 * Math.sin(cycle);
      const recovery = Math.cos(cycle);
      const lift = recovery > 0 ? 0.012 * Math.sin(recovery * Math.PI / 2) : 0.005 * recovery;
      this.oarDirection.set(length * reach, 0, side * length * Math.sqrt(1 - reach ** 2));
      this.oarTip.copy(pivot.position).add(this.oarDirection).applyMatrix4(boat.deck.matrixWorld);
      this.oarTip.y = this.sampleHeight(this.oarTip.x, this.oarTip.z) + lift;
      boat.deck.worldToLocal(this.oarTip);
      this.oarDirection.y = clamp(this.oarTip.y - pivot.position.y, -length * 0.79, length * 0.66);
      pivot.rotation.set(
        -Math.atan2(this.oarDirection.y, length),
        Math.atan2(this.oarDirection.x, this.oarDirection.z),
        0,
        'YXZ'
      );
      rower.rotation.z = -0.19 + 0.16 * Math.sin(cycle - 0.42);
      rower.rotation.x = side * (0.12 + 0.13 * recovery);
      hand.position.set(0, 0, -0.017).applyQuaternion(pivot.quaternion).add(pivot.position);
      this.shoulder.set(0.007, 0.014, side * 0.005).applyQuaternion(rower.quaternion).add(rower.position);
      this.oarDirection.subVectors(hand.position, this.shoulder);
      sleeve.position.copy(this.shoulder).lerp(hand.position, 0.5);
      sleeve.scale.set(0.0044, this.oarDirection.length() * 0.62, 0.0044);
      sleeve.quaternion.setFromUnitVectors(UP, this.oarDirection.normalize());
    }
  }

  flyGulls(dt) {
    const time = this.effectTime;
    this.seagulls.update(time, dt);
    for (const bird of this.seagulls.birds) {
      const before = gullTrack(bird, time - 0.065);
      const here = gullTrack(bird, time);
      const after = gullTrack(bird, time + 0.065);
      const ax = here.x - before.x, az = here.z - before.z;
      const bx = after.x - here.x, bz = after.z - here.z;
      const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
      const vx = bird.pos.x - bird.prevPos.x, vz = bird.pos.z - bird.prevPos.z;
      const dy = bird.pos.y - bird.prevPos.y;
      const bank = clamp(turn * 13 + 0.18 * Math.sin(time * 1.8 + bird.phase), -0.78, 0.78);
      const pitch = dt ? clamp(Math.atan2(dy, Math.max(0.0004, Math.hypot(vx, vz))), -0.56, 0.58) : 0;
      const glide = clamp(
        0.47 - pitch * 0.89 + 0.39 * Math.sin(time * 1.22 + bird.glideOffset) - bird.scatterTimer * 0.19,
        0.04,
        0.97
      );
      bird.roll = bank;
      bird.pitch = pitch;
      bird.wingPhase = time * (bird.flapRate + 3) + bird.phase + 0.39 * Math.sin(time * 2.1 + bird.phase);
      bird.group.position.y = Math.max(bird.pos.y, this.gullClearance(bird.pos.x, bird.pos.z));
      bird.group.rotation.set(bird.pitch, bird.heading, bird.roll, 'YXZ');
      for (const { uniforms } of [bird.mat, bird.shadowMat]) {
        uniforms.uFlap.value = bird.wingPhase;
        uniforms.uGlide.value = glide;
      }
      const { x, z } = bird.shadow.position;
      bird.shadow.position.y = this.sampleHeight(x, z) + 0.0025;
    }
  }

  update(dt) {
    super.update(dt);
    const motionDt = dt;
    this.effectTime += motionDt;
    if (this.scrollEnabled) {
      this.scroll = wrap(this.scroll + dt * SPEED, PERIOD);
    }
    const beat = this.scroll * K;
    this.seaMat.uniforms.uTime.value = this.effectTime;
    this.seaMat.uniforms.uScroll.value = this.scroll;

    for (const wave of this.waves) {
      const z = loopZ(wave.z, this.scroll), gain = edgeGain(z);
      wave.root.visible = Math.abs(z) < EDGE;
      if (!wave.root.visible) continue;
      wave.root.position.set(wave.x, 0, z);
      wave.update(
        this.effectTime,
        wave.size,
        gain,
        this.sampleHeight,
        motionDt > 0 && this.scrollEnabled ? SPEED : 0
      );
    }

    for (const isle of this.islets) {
      const z = loopZ(isle.z, this.scroll), gain = edgeGain(z);
      isle.root.visible = Math.abs(z) < EDGE;
      isle.surgeBoost = Math.max(0, (isle.surgeBoost ?? 0) - motionDt * 1.15);
      const pulse = Math.sin(this.effectTime * 4.1 + isle.seed);
      const surge = 1 + isle.surgeBoost * 0.34;
      isle.foam.scale.set(gain * surge * (1 + 0.066 * pulse), 1, gain * surge * (1 - 0.077 * pulse));
      isle.root.position.set(isle.x, 0.014 - (1 - gain) * 0.16, z);
    }

    for (const [i, boat] of this.boats.entries()) {
      const a = beat * 3 + this.effectTime * 0.77 + i * 2;
      const z = loopZ(boat.z + 0.018 * Math.sin(a), this.scroll);
      const x = boat.x + 0.063 * Math.sin(beat + i * 2);
      const targetHeading = boat.yaw + (boat.dir < 0 ? Math.PI : 0) + 0.15 * Math.sin(a);
      const headingDelta = wrap(targetHeading - boat.heading + Math.PI, TAU) - Math.PI;
      boat.heading += headingDelta * (1 - Math.exp(-motionDt * 4.5));
      boat.turn *= Math.exp(-motionDt * 2.3);
      const heading = boat.heading;
      const pitchArm = 0.061 * boat.size * BOAT_SCALE;
      const pitchX = pitchArm * Math.cos(heading), pitchZ = -pitchArm * Math.sin(heading);
      const heave = this.sampleHeight(x, z);
      const fore = this.sampleHeight(x + pitchX, z + pitchZ);
      const aft = this.sampleHeight(x - pitchX, z - pitchZ);
      const port = this.sampleHeight(x - pitchZ / 2, z + pitchX / 2);
      const starboard = this.sampleHeight(x + pitchZ / 2, z - pitchX / 2);
      const gain = edgeGain(z);
      boat.root.visible = Math.abs(z) < EDGE;
      boat.root.scale.setScalar(boat.size * BOAT_SCALE * Math.max(gain, 0.001));
      boat.root.position.set(x, heave + 0.013, z);
      boat.root.rotation.y = heading;
      boat.deck.rotation.set(
        clamp(Math.atan2(port - starboard, pitchArm) + boat.turn, -0.58, 0.58),
        0,
        clamp(Math.atan2(fore - aft, 2 * pitchArm), -0.56, 0.56)
      );
      boat.bow.scale.set(1 + 0.15 * Math.sin(a), 1, 1 + 0.19 * Math.cos(a));
      if (boat.root.visible) this.rowBoat(boat, this.effectTime * 5.6 + i * 1.7);
    }

    for (const puff of this.spray) {
      const age = (this.effectTime - puff.born) / SPRAY_DURATION;
      puff.root.visible = age >= 0 && age < 1;
      if (puff.root.visible) puff.update(age * 4, (1 - age) ** 0.7, age);
    }

    this.flyGulls(motionDt);
  }
}
