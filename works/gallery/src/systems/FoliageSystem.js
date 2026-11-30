import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector3, Vector4
} from 'three';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import { groundZ, PERIOD } from '../worlds/BaseWorld.js';

export function softShadow(width, length, opacity = 0.34, tint = [0.10, 0.11, 0.10]) {
  const mesh = new Mesh(new PlaneGeometry(width, length), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: opacity }, uTint: { value: new Vector3(...tint) } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uOpacity;
      uniform vec3 uTint;
      void main() {
        vec2 p = abs(vUv - 0.5);
        float a = 1.0 - smoothstep(0.20, 0.49, max(p.x, p.y));
        gl_FragColor = vec4(uTint, a * uOpacity);
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

export function ovalShadow(width, length, opacity = 0.32, tint = [0.10, 0.11, 0.10]) {
  const mesh = new Mesh(new PlaneGeometry(width, length), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: opacity }, uTint: { value: new Vector3(...tint) } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uOpacity;
      uniform vec3 uTint;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float a = 1.0 - smoothstep(0.32, 0.98, length(p));
        gl_FragColor = vec4(uTint, a * uOpacity);
      }
    `
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  return mesh;
}

export function ridgeGeometry(peak = 0.62) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, peak, -0.5,
    -0.5, 0, 0.5, 0.5, 0, 0.5, 0, peak, 0.5
  ], 3));
  geometry.setIndex([0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 2, 5, 4, 2, 4, 1]);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 东方水墨植被笔触片几何体（彻底移除球体堆叠！）
 * 根据树种构建不同形态的多层笔触片 + 枝干：
 * - 'pine'    写意松柏：苍劲曲干 + 多层水平扇形松针笔触片
 * - 'willow'  水墨垂柳：细弯枝干 + 下垂长丝状柳条笔触群
 * - 'bamboo'  文人画竹林：数竿细直竹竿 + 锐利“介/个”字形撇叶群
 * - 'dotTree' 点苔杂木/桃花/红枫：传统国画米点/点叶薄片群（非球体）
 */
function buildOrientalFoliageGeometry(style = 'pine', seed = 43) {
  const rng = mulberry32(seed);
  const pos = [];
  const uvs = [];
  const types = []; // 0 = 枝干, 1 = 叶片/针叶笔触
  const tones = [];

  const addQuad = (cx, cy, cz, w, h, rotY, tiltX, tiltZ, typeVal, toneVal) => {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const cyR = Math.cos(rotY), syR = Math.sin(rotY);
    const corners = [
      [-hw, 0, -hh], [hw, 0, -hh], [hw, 0, hh],
      [-hw, 0, -hh], [hw, 0, hh], [-hw, 0, hh]
    ];
    const qUvs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    for (let k = 0; k < 6; k++) {
      let [x, y, z] = corners[k];
      // 倾斜
      const y1 = y * Math.cos(tiltX) - z * Math.sin(tiltX);
      const z1 = y * Math.sin(tiltX) + z * Math.cos(tiltX);
      const x2 = x * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      const y2 = x * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
      // 绕 Y 旋转
      const rx = x2 * cyR - z1 * syR;
      const rz = x2 * syR + z1 * cyR;
      pos.push(cx + rx, cy + y2, cz + rz);
      uvs.push(qUvs[k][0], qUvs[k][1]);
      types.push(typeVal);
      tones.push(toneVal);
    }
  };

  if (style === 'pine') {
    // 弯曲松干（2 段交叉竖片，高位视角下显苍劲枝影）
    addQuad(0.001, 0.011, 0.001, 0.0042, 0.024, 0.3, Math.PI * 0.45, 0.18, 0, -0.15);
    addQuad(-0.002, 0.014, -0.001, 0.0034, 0.018, 1.8, Math.PI * 0.42, -0.22, 0, -0.12);
    // 6 层水平错落扇形松针笔触团
    const tiers = [
      [0.000, 0.026, 0.000, 0.022, 0.018, 0.12],
      [-0.007, 0.022, 0.004, 0.020, 0.016, -0.04],
      [0.008, 0.020, -0.005, 0.021, 0.016, -0.08],
      [-0.005, 0.016, -0.007, 0.018, 0.015, -0.14],
      [0.006, 0.015, 0.007, 0.019, 0.015, -0.16],
      [0.001, 0.029, -0.002, 0.015, 0.013, 0.18]
    ];
    for (const [tx, ty, tz, tw, th, tone] of tiers) {
      addQuad(
        tx + (rng() - 0.5) * 0.003, ty, tz + (rng() - 0.5) * 0.003,
        tw, th, rng() * Math.PI * 2, (rng() - 0.5) * 0.25, (rng() - 0.5) * 0.25, 1, tone
      );
    }
  } else if (style === 'willow') {
    // 垂柳细干
    addQuad(0, 0.012, 0, 0.0036, 0.022, 0.4, Math.PI * 0.46, 0.14, 0, -0.1);
    // 8 簇放射状下垂柳丝笔触片
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rng() * 0.35;
      const r = 0.006 + rng() * 0.005;
      addQuad(
        Math.cos(a) * r, 0.017 + (i % 3) * 0.0035, Math.sin(a) * r,
        0.018 + rng() * 0.006, 0.024 + rng() * 0.007,
        a + Math.PI * 0.5, 0.38 + rng() * 0.22, 0, 1, (rng() - 0.5) * 0.22
      );
    }
  } else if (style === 'bamboo') {
    // 3 竿错落青竹（带节竖片）+ 锐利“个/介”字撇叶
    for (let c = 0; c < 3; c++) {
      const ox = (c - 1) * 0.006 + (rng() - 0.5) * 0.003;
      const oz = (rng() - 0.5) * 0.008;
      const h = 0.028 + rng() * 0.010;
      addQuad(ox, h * 0.5, oz, 0.0022, h, rng() * 3.14, Math.PI * 0.47, (rng() - 0.5) * 0.14, 0, -0.05);
      // 每竿顶部 3 组竹叶笔触
      for (let l = 0; l < 3; l++) {
        const la = rng() * Math.PI * 2;
        addQuad(
          ox + Math.cos(la) * 0.005, h * (0.62 + l * 0.16), oz + Math.sin(la) * 0.005,
          0.017 + rng() * 0.006, 0.016 + rng() * 0.005,
          la, (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.35, 1, (l - 1) * 0.10
        );
      }
    }
  } else {
    // dotTree：传统国画米点 / 点苔 / 桃花 / 红枫笔触群（扁平错落笔触片）
    addQuad(0, 0.009, 0, 0.0032, 0.018, 0.2, Math.PI * 0.46, 0.1, 0, -0.12);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996 + rng() * 0.4;
      const r = i < 3 ? rng() * 0.004 : 0.005 + rng() * 0.007;
      addQuad(
        Math.cos(a) * r, 0.013 + (rng() * 0.011), Math.sin(a) * r,
        0.014 + rng() * 0.007, 0.011 + rng() * 0.005,
        a + rng() * 0.8, (rng() - 0.5) * 0.30, (rng() - 0.5) * 0.30, 1, (rng() - 0.5) * 0.26
      );
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aType', new Float32BufferAttribute(types, 1));
  geometry.setAttribute('aTone', new Float32BufferAttribute(tones, 1));
  return geometry;
}

const STYLE_CODE = { pine: 0, willow: 1, bamboo: 2, dotTree: 3 };

export class FoliageSystem {
  constructor(scene, trees, {
    style = 'pine',
    period = PERIOD,
    seed = 43,
    trunkHex = [0.22, 0.19, 0.16],
    inkHex = [0.14, 0.17, 0.16],
    shadowTint = [0.09, 0.11, 0.10],
    shadowOpacity = 0.26
  } = {}) {
    this.trees = trees;
    this.period = period;
    this.gusts = [];
    this.object = new Object3D();
    this.dragAt = -1;

    const styleId = STYLE_CODE[style] ?? 0;
    const crownMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uStyle: { value: styleId },
        uTrunk: { value: new Vector3(...trunkHex) },
        uInk: { value: new Vector3(...inkHex) }
      },
      vertexShader: /* glsl */`
        attribute float aType;
        attribute float aTone;
        varying vec2 vUv;
        varying vec3 vPaint;
        varying float vType;
        varying float vTone;
        varying vec3 vPosW;
        void main() {
          vUv = uv;
          vType = aType;
          vTone = aTone;
          vPaint = instanceColor;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vPosW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uStyle;
        uniform vec3 uTrunk;
        uniform vec3 uInk;
        varying vec2 vUv;
        varying vec3 vPaint;
        varying float vType;
        varying float vTone;
        varying vec3 vPosW;
        ${glslNoise}

        void main() {
          vec2 p = vUv * 2.0 - 1.0;

          // 枝干 / 竹竿
          if (vType < 0.5) {
            float stem = 1.0 - smoothstep(0.18, 0.42, abs(p.x + sin(p.y * 4.5) * 0.12));
            if (stem < 0.15) discard;
            float node = uStyle > 1.5 && uStyle < 2.5 ? smoothstep(0.88, 0.98, abs(sin(vUv.y * 16.0))) * 0.35 : 0.0;
            vec3 col = mix(uTrunk, uInk, 0.25 + node);
            gl_FragColor = vec4(col, stem * 0.92);
            return;
          }

          float alpha = 0.0;
          float rimDark = 0.0;

          if (uStyle < 0.5) {
            // 写意松柏：放射状扇形松针笔触（马尾松 / 蟹爪针）
            vec2 q = p + vec2(0.0, 0.18);
            float r = length(q);
            float ang = atan(q.y, q.x);
            float needles = 0.5 + 0.5 * sin(ang * 15.0 + valueNoise(vUv * 18.0) * 2.2);
            float fan = smoothstep(-0.35, 0.25, q.y + 0.32);
            float outer = 0.68 + needles * 0.26;
            alpha = (1.0 - smoothstep(outer - 0.18, outer, r)) * fan;
            // 干笔飞白与针簇纹理
            alpha *= smoothstep(0.20, 0.72, needles * 0.65 + valueNoise(vUv * 28.0) * 0.55);
            rimDark = smoothstep(outer - 0.25, outer - 0.04, r) * 0.38;

          } else if (uStyle < 1.5) {
            // 水墨垂柳：细长下垂柳丝与点叶
            float sway = sin(vUv.y * 5.0 + vPosW.x * 24.0) * 0.08;
            float strand = sin((p.x + sway) * 22.0 + valueNoise(vUv * 14.0) * 2.5);
            float strands = smoothstep(0.18, 0.82, abs(strand));
            float taper = (1.0 - smoothstep(0.35, 0.98, abs(p.x))) * smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
            alpha = strands * taper * 0.95;
            rimDark = (1.0 - strands) * 0.25;

          } else if (uStyle < 2.5) {
            // 文人画竹林：“个/介”字形锐利撇叶
            float leaf = 0.0;
            for (int k = 0; k < 3; k++) {
              float ang = -0.68 + float(k) * 0.68;
              mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
              vec2 lp = rot * (p - vec2(0.0, -0.35));
              // 尖叶椭圆：宽窄比 4.6
              float d = length(vec2(lp.x * 4.4, (lp.y - 0.38) * 1.15));
              leaf = max(leaf, 1.0 - smoothstep(0.42, 0.74, d));
            }
            alpha = leaf;
            rimDark = smoothstep(0.25, 0.65, leaf) * 0.26;

          } else {
            // 点苔杂木 / 桃花 / 红枫：传统国画不规则点叶笔触（带墨缘沉积与飞白）
            float n = fbm2(vUv * 7.5 + vPosW.xz * 22.0, 2);
            float r = length(vec2(p.x * 0.85, p.y * 1.15)) + n * 0.26;
            alpha = 1.0 - smoothstep(0.56, 0.88, r);
            float dry = valueNoise(vUv * 36.0 + vPosW.xz * 30.0);
            alpha *= smoothstep(0.18, 0.56, dry + (1.0 - r) * 0.5);
            rimDark = smoothstep(0.46, 0.78, r) * 0.42;
          }

          if (alpha < 0.08) discard;

          float paper = (hash21(floor(vPosW.xz * 1500.0)) - 0.5) * 0.07;
          vec3 col = vPaint * (0.94 + vTone + paper);
          col = mix(col, uInk, rimDark);
          gl_FragColor = vec4(col, alpha * 0.94);
        }
      `
    });

    const shadowGeo = new PlaneGeometry(0.044, 0.040);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uTint: { value: new Vector3(...shadowTint) },
        uOpacity: { value: shadowOpacity }
      },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        uniform vec3 uTint;
        uniform float uOpacity;
        ${glslNoise}
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float n = fbm2(p * 3.5, 2) * 0.18;
          float a = 1.0 - smoothstep(0.42, 0.92, length(p) + n);
          gl_FragColor = vec4(uTint, a * uOpacity);
        }
      `
    });

    const count = Math.max(1, trees.length);
    this.canopies = new InstancedMesh(buildOrientalFoliageGeometry(style, seed), crownMat, count);
    this.shadows = new InstancedMesh(shadowGeo, shadowMat, count);
    this.canopies.renderOrder = 8;
    this.shadows.renderOrder = 2;
    for (const mesh of [this.canopies, this.shadows]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(mesh);
    }
    if (trees.length > 0) this.canopies.setColorAt(0, trees[0].color);
  }

  nearby(x, y, radius = 0.036) {
    return this.trees.find((tree) => {
      const dy = wrap(tree.y - y + this.period / 2, this.period) - this.period / 2;
      return Math.hypot(x - tree.x, dy) < radius * tree.size;
    });
  }

  gust(x, y, dx, time) {
    if (time < this.dragAt + 0.055 || !this.nearby(x, y, 0.068)) return false;
    this.dragAt = time;
    this.gusts.push(new Vector4(x, y, time, Math.sign(dx) || 1));
    if (this.gusts.length > 5) this.gusts.shift();
    return true;
  }

  update(time, scroll) {
    this.gusts = this.gusts.filter((gust) => time - gust.z < 1.5);
    const object = this.object;
    let i = 0;
    for (const tree of this.trees) {
      const { x, y, size, spin, yBase = 0.001 } = tree;
      const viewZ = groundZ(y, scroll, this.period);
      if (Math.abs(viewZ) > 0.62) continue;
      object.position.set(x - 0.5, yBase, viewZ);
      object.scale.setScalar(size);
      let wind = Math.sin(time * 1.65 + x * 16 + y * 8) * 0.085 + Math.sin(time * 2.5 + spin) * 0.028;
      for (const gust of this.gusts) {
        const age = time - gust.z;
        const dy = wrap(y - gust.y + this.period / 2, this.period) - this.period / 2;
        const distance = Math.hypot(x - gust.x, dy);
        const wave = (distance - age * 0.11) / 0.042;
        wind += Math.exp(-wave * wave - age * 2.2) * gust.w * 0.58 * Math.sin(age * 12 - distance * 25);
      }
      object.rotation.set(wind * 0.45, spin, wind * 0.85);
      object.updateMatrix();
      this.canopies.setMatrixAt(i, object.matrix);
      this.canopies.setColorAt(i, tree.color);

      object.position.x += size * (0.009 + wind * 0.007);
      object.position.y = Math.max(0.0012, yBase - 0.002);
      object.position.z += size * 0.011;
      object.rotation.set(0, 0.24 + spin * 0.20, 0);
      object.updateMatrix();
      this.shadows.setMatrixAt(i++, object.matrix);
    }
    this.canopies.count = this.shadows.count = i;
    if (this.canopies.instanceColor) this.canopies.instanceColor.needsUpdate = true;
    this.canopies.instanceMatrix.needsUpdate = this.shadows.instanceMatrix.needsUpdate = true;
  }
}
