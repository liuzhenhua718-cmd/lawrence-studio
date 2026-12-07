import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  ShaderMaterial, Vector2, Vector3,
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32 } from '../utils/random.js';

function pushTri(pos, col, span, side, feat, a, b, c, rgb, sa, sb, sc, sd, fa, fb, fc) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  col.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2]);
  span.push(sa, sb, sc);
  side.push(sd, sd, sd);
  feat.push(fa, fb, fc);
}

function pushQuad(pos, col, span, side, feat, a, b, c, d, rgb, sa, sb, sc, sd, sideVal, fa = 0.5, fb = 0.5, fc = 0.5, fd = 0.5) {
  pushTri(pos, col, span, side, feat, a, b, c, rgb, sa, sb, sc, sideVal, fa, fb, fc);
  pushTri(pos, col, span, side, feat, a, c, d, rgb, sa, sc, sd, sideVal, fa, fc, fd);
}

function hexRGB(hex) {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

function createSeagullGeometry() {
  const pos = [], col = [], span = [], side = [], feat = [];
  const ivory = hexRGB(0xf4eedc);
  const paleBlue = hexRGB(0xc8d5d7);
  const prussian = hexRGB(0x16344f);
  const beak = hexRGB(0xc98a42);

  const spine = [
    [0.015, 0.0032, 0.0008],
    [0.006, 0.0042, 0.0014],
    [-0.005, 0.0040, 0.0015],
    [-0.014, 0.0024, 0.0013],
    [-0.020, 0.0004, 0.0011],
  ];
  for (let i = 0; i < spine.length - 1; i++) {
    const [z0, w0, y0] = spine[i];
    const [z1, w1, y1] = spine[i + 1];
    const rgb = i / (spine.length - 1) > 0.8 ? beak : ivory;
    pushQuad(pos, col, span, side, feat, [-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1], rgb, 0, 0, 0, 0, 0, 0.1, 0.1, 0.1, 0.1);
  }
  pushTri(pos, col, span, side, feat, [-0.0048, 0.0007, 0.017], [0.0048, 0.0007, 0.017], [0, 0.0010, 0.009], ivory, 0, 0, 0, 0, 0.2, 0.2, 0.2);

  const leadFn = (t) => -0.0045 - Math.sin(t * Math.PI * 0.65) * 0.0042 + t * t * 0.0115;
  const trailFn = (t) => 0.0042 + Math.sin(t * Math.PI * 0.75) * 0.0028 + t * t * 0.0035;
  const archFn = (t) => 0.0013 + Math.sin(t * Math.PI * 0.72) * 0.0034 - Math.max(0, t - 0.65) * 0.004;
  const segs = 12;
  for (const s of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const x0 = 0.0026 + t0 * 0.028, x1 = 0.0026 + t1 * 0.028;
      const lead0 = leadFn(t0), lead1 = leadFn(t1);
      const trail0 = trailFn(t0), trail1 = trailFn(t1);
      const y0 = archFn(t0), y1 = archFn(t1);
      const mid0 = lead0 + (trail0 - lead0) * 0.60;
      const mid1 = lead1 + (trail1 - lead1) * 0.60;
      const cFront = t0 > 0.74 ? prussian : (t0 > 0.35 ? paleBlue : ivory);
      const cBack = t0 > 0.66 ? prussian : ivory;
      if (i === segs - 1) {
        const tipX = s * (x1 + 0.0034);
        const tipZ = (lead1 + trail1) * 0.5 + 0.0040;
        pushTri(pos, col, span, side, feat, [s * x0, y0, lead0], [tipX, y1, tipZ], [s * x0, y0 - 0.0005, mid0], cFront, t0, 1.0, t0, s, t0, 1.0, t0 + 0.2);
        pushTri(pos, col, span, side, feat, [s * x0, y0 - 0.0005, mid0], [tipX, y1, tipZ], [s * x0, y0 - 0.0009, trail0], cBack, t0, 1.0, t0, s, t0 + 0.2, 1.0, 0.95);
        continue;
      }
      pushQuad(pos, col, span, side, feat, [s * x0, y0, lead0], [s * x1, y1, lead1], [s * x1, y1 - 0.0004, mid1], [s * x0, y0 - 0.0004, mid0], cFront, t0, t1, t1, t0, s, t0, t1, t1 + 0.14, t0 + 0.14);
      const notch = i >= segs - 4 ? 0.0006 * Math.sin((i - segs + 4) * 1.9) : 0;
      pushQuad(pos, col, span, side, feat, [s * x0, y0 - 0.0004, mid0], [s * x1, y1 - 0.0004, mid1], [s * x1, y1 - 0.0009, trail1 + notch], [s * x0, y0 - 0.0009, trail0], cBack, t0, t1, t1, t0, s, t0 + 0.24, t1 + 0.24, 0.96, 0.90);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setAttribute('aSpan', new Float32BufferAttribute(span, 1));
  geo.setAttribute('aSide', new Float32BufferAttribute(side, 1));
  geo.setAttribute('aFeather', new Float32BufferAttribute(feat, 1));
  geo.computeVertexNormals();
  return geo;
}

function createSeagullMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      uFlap: { value: 0 },
      uGlide: { value: 0 },
      uOutline: { value: new Color(0x12324e) },
    },
    vertexShader: /* glsl */`
      attribute vec3 color;
      attribute float aSpan, aSide, aFeather;
      uniform float uFlap, uGlide;
      varying vec3 vColor, vPos;
      varying float vSpan, vFeather;
      void main() {
        vec3 p = position;
        if (abs(aSide) > 0.5) {
          float phase = uFlap - aSpan * 1.15;
          float amp = mix(0.0115, 0.0022, uGlide);
          float bend = sin(phase) * amp * pow(aSpan, 1.35);
          float glideArch = uGlide * (sin(aSpan * 2.55) * 0.0042 - aSpan * aSpan * 0.0025);
          p.y += bend + glideArch;
          p.x *= 1.0 - abs(bend) * 6.5 * aSpan;
          p.z += cos(phase) * 0.0018 * aSpan * (1.0 - uGlide * 0.7);
        }
        vColor = color;
        vSpan = aSpan;
        vFeather = aFeather;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uOutline;
      varying vec3 vColor, vPos;
      varying float vSpan, vFeather;
      ${glslNoise}
      void main() {
        float barb = sin(vPos.x * 520.0 + vPos.z * 180.0 + valueNoise(vPos.xz * 240.0) * 3.0);
        float stroke = smoothstep(0.45, 0.96, abs(barb)) * vSpan * 0.075;
        vec3 col = vColor - stroke * vec3(0.75, 0.78, 0.80);
        col += (hash21(floor(vPos.xz * 1800.0)) - 0.5) * 0.035;
        col = mix(col, uOutline, smoothstep(0.84, 0.99, vFeather) * 0.48);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createShadowMaterial(tintHex = 0x0c2238, opacity = 0.13) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTint: { value: new Color(tintHex) },
      uOpacity: { value: opacity },
      uFlap: { value: 0 },
      uGlide: { value: 0 },
    },
    vertexShader: /* glsl */`
      attribute float aSpan, aSide;
      uniform float uFlap, uGlide;
      void main() {
        vec3 p = position;
        if (abs(aSide) > 0.5) {
          float phase = uFlap - aSpan * 1.15;
          float amp = mix(0.0115, 0.0022, uGlide);
          float bend = sin(phase) * amp * pow(aSpan, 1.35);
          p.x *= 1.0 - abs(bend) * 9.0 * aSpan;
        }
        p.y = 0.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTint;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(uTint, uOpacity);
      }
    `,
  });
}

export class SeagullSystem {
  constructor(scene, {
    count = 4,
    seed = 630,
    scale = 0.9,
    altitude = 0.31,
    shadowTint = 0x0c2238,
    shadowOpacity = 0.13,
    pathFn = null,
  } = {}) {
    this.scene = scene;
    this.pathFn = pathFn;
    const rng = mulberry32(seed);
    const geo = createSeagullGeometry();
    this.birds = [];

    for (let i = 0; i < count; i++) {
      const mat = createSeagullMaterial();
      const shadowMat = createShadowMaterial(shadowTint, shadowOpacity);
      const mesh = new Mesh(geo, mat);
      const shadow = new Mesh(geo, shadowMat);
      mesh.renderOrder = 42;
      shadow.renderOrder = 6;
      const s = scale * (0.88 + rng() * 0.24);
      mesh.scale.setScalar(s);
      shadow.scale.set(s * 0.94, 1, s * 0.94);

      const group = new Group();
      group.add(mesh);
      scene.add(group, shadow);

      this.birds.push({
        index: i,
        count,
        group,
        mesh,
        shadow,
        mat,
        shadowMat,
        scale: s,
        baseAlt: altitude + (i - (count - 1) * 0.5) * 0.012 + (rng() - 0.5) * 0.010,
        phase: rng() * Math.PI * 2,
        flapRate: 3.8 + rng() * 0.7,
        glideOffset: rng() * 10,
        offsetX: (rng() - 0.5) * 0.14,
        offsetZ: (rng() - 0.5) * 0.14,
        heading: 0,
        pos: new Vector3(),
        prevPos: new Vector3(),
        scatterVec: new Vector2(),
        scatterTimer: 0,
        seeded: false,
      });
    }
  }

  onTap(ground, raycaster) {
    let hit = null;
    let best = Infinity;
    for (const b of this.birds) {
      const d = raycaster.ray.distanceSqToPoint(b.group.position);
      const r = 0.068 * b.scale;
      if (d < r * r && d < best) {
        best = d;
        hit = b;
      }
    }
    if (!hit) return false;
    for (const b of this.birds) {
      const dx = b.pos.x - ground.x;
      const dz = b.pos.z - ground.z;
      const len = Math.hypot(dx, dz) || 0.001;
      b.scatterVec.set((dx / len) * 0.095 + (b.index % 2 ? 0.03 : -0.03), (dz / len) * 0.095);
      b.scatterTimer = 2.6;
    }
    return true;
  }

  update(time, dt) {
    for (const b of this.birds) {
      if (b.scatterTimer > 0) b.scatterTimer = Math.max(0, b.scatterTimer - dt);
      const scatterEase = Math.sin(Math.min(1, b.scatterTimer / 2.6) * Math.PI);
      const p = this.pathFn ? this.pathFn(b, time) : { x: 0, y: b.baseAlt, z: 0 };
      const tx = p.x + b.scatterVec.x * scatterEase;
      const ty = p.y;
      const tz = p.z + b.scatterVec.y * scatterEase;

      if (!b.seeded) {
        b.pos.set(tx, ty, tz);
        b.prevPos.set(tx, ty, tz + 0.001);
        b.seeded = true;
      } else {
        b.prevPos.copy(b.pos);
        const lerpK = 1 - Math.exp(-dt * 4.5);
        b.pos.x += (tx - b.pos.x) * lerpK;
        b.pos.y += (ty - b.pos.y) * lerpK;
        b.pos.z += (tz - b.pos.z) * lerpK;
      }

      const vx = b.pos.x - b.prevPos.x;
      const vz = b.pos.z - b.prevPos.z;
      if (vx * vx + vz * vz > 1e-10) {
        const targetHeading = Math.atan2(-vx, -vz);
        let diff = targetHeading - b.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        b.heading += diff * Math.min(1, dt * 6.5);
      }

      const glide = Math.max(0, Math.min(1, 0.55 + 0.45 * Math.sin(time * 0.65 + b.glideOffset)));
      const flapPhase = time * b.flapRate + b.phase;
      b.mat.uniforms.uFlap.value = flapPhase;
      b.mat.uniforms.uGlide.value = glide;
      b.shadowMat.uniforms.uFlap.value = flapPhase;
      b.shadowMat.uniforms.uGlide.value = glide;

      b.group.position.copy(b.pos);
      b.group.rotation.set(0, b.heading, Math.max(-0.24, Math.min(0.24, vx * 18)));

      const shadowOff = 0.018 + b.pos.y * 0.22;
      b.shadow.position.set(b.pos.x + shadowOff, 0.0022, b.pos.z + shadowOff * 1.05);
      b.shadow.rotation.set(0, b.heading, 0);
    }
  }
}
