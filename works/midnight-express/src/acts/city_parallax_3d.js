import * as THREE from '../../vendor/three.module.js';

// Public exterior lamp timing constants (synced with corridor window-louver sweep)
export const TRACK_LAMP_X = 1.95;
export const TRACK_LAMP_SPEED = 11.5;
export const TRACK_LAMP_SPACING = 18; // Sparser exterior bridge-lamp sweeps for moody darkness
export const TRACK_LAMP_ORIGIN_Z = 2;
export const TRACK_LAMP_Y = 1.65;

const panoramicVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const panoramicFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRepeat;
  uniform float uOffset;
  uniform float uTime;
  uniform float uTunnel;
  uniform float uFogAmount;
  uniform vec3 uFogColor;
  uniform bool uIsSkyBase;
  uniform bool uMirror;
  uniform float uDarken;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float searchBeam(vec2 uv, float origin, float tilt) {
    float h = max(0.0, uv.y - 0.36);
    float d = abs(fract(uv.x - origin - tilt * h + 0.5) - 0.5);
    float core = 1.0 - smoothstep(0.002, 0.012 + h * 0.038, d);
    return core * smoothstep(0.36, 0.52, uv.y) * (1.0 - smoothstep(0.78, 0.99, uv.y));
  }

  void main() {
    float h = vUv.x * uRepeat + uOffset;
    float u = uMirror ? (1.0 - abs(mod(h, 2.0) - 1.0)) : fract(h);
    vec2 gradCoord = vec2(h, vUv.y);
    vec4 tex = textureGrad(uMap, vec2(u, vUv.y), dFdx(gradCoord), dFdy(gradCoord));

    if (!uIsSkyBase && tex.a < 0.04) discard;

    vec3 col = tex.rgb * uDarken;

    // Preserve glittering golden Manhattan windows (like Chapter I ?v=68)
    float warmMask = smoothstep(0.18, 0.55, col.r - col.b * 0.72) * smoothstep(0.14, 0.55, max(col.r, col.g));
    float sparkle = 0.90 + 0.14 * sin(uTime * 1.9 + u * 85.0 + vUv.y * 24.0);
    col += vec3(0.14, 0.095, 0.04) * warmMask * sparkle;

    if (uIsSkyBase) {
      // Subtle slow 1936 searchlight cones sweeping behind the Empire & Chrysler silhouettes
      float b1 = searchBeam(vec2(u, vUv.y), 0.22, 0.18 * sin(uTime * 0.12) + 0.16);
      float b2 = searchBeam(vec2(u, vUv.y), 0.74, -0.18 * cos(uTime * 0.10) - 0.14);
      col += vec3(0.055, 0.082, 0.125) * (b1 + b2) * 0.65;
    }

    // Natural Dark Deco royal-midnight atmospheric perspective separating near/mid/far artwork planes
    float lowMist = smoothstep(0.26, 0.02, vUv.y) * 0.34;
    col = mix(col, uFogColor, clamp(uFogAmount + lowMist * uFogAmount, 0.0, 0.78));

    // Tunnel passage blackout
    col *= mix(1.0, 0.025, uTunnel);

    float alpha = uIsSkyBase ? 1.0 : tex.a * (1.0 - smoothstep(0.92, 1.0, vUv.y));
    gl_FragColor = vec4(col, alpha);
  }
`;

function createLampHaloTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 228, 168, 0.95)');
  g.addColorStop(0.22, 'rgba(208, 146, 62, 0.55)');
  g.addColorStop(0.55, 'rgba(130, 78, 28, 0.12)');
  g.addColorStop(1, 'rgba(130, 78, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Curved Macroscopic 1936 Hand-Drawn Dark Deco Manhattan Panorama
 * - ZERO procedural low-poly block buildings!
 * - 3 large-radius concentric curved panoramic shells carrying high-res hand-drawn
 *   1936 Dark Deco artwork (Chapter I + II Manhattan skyline panorama, mid Art Deco
 *   setback towers, and near suspension-bridge stone towers / tenements).
 * - Curved cylinder geometry eliminates flat-cardboard distortion from oblique corridor angles.
 * - Strictly driven by WorldTimeSystem (forward, accelerate, reverse, freeze at 00:00).
 */
export class CityParallaxWorld {
  constructor(timeSystem, assets = {}) {
    this.timeSystem = timeSystem;
    this.group = new THREE.Group();
    this.group.name = '1936 Hand-Drawn Dark Deco Manhattan Panorama';
    this.layers = [];
    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.ownedTextures = [];
    this.disposed = false;

    this._buildDarkSkyBackdrop();

    // 3 concentric curved panoramic shells facing inward (-X toward the right train windows)
    // Using large cylinder radii so oblique window sightlines feel vast, deep, and genuinely curved.
    const specs = [
      {
        name: 'L4/L5 Hand-Drawn Manhattan Panorama',
        key: 'manhattan_panorama',
        file: 'assets/city/manhattan_panorama.png',
        radius: 68,
        height: 46,
        y: 6.5,
        repeat: 2.2,
        speed: 0.0042, // Majestic slow distant Manhattan drift
        fogAmount: 0.06,
        darken: 1.02,
        isSkyBase: true,
        mirror: false,
        renderOrder: -25,
      },
      {
        name: 'L3 Hand-Drawn Deco Setback Skyline',
        key: 'city_mid',
        file: 'assets/city/city_mid.png',
        radius: 38,
        height: 21.5,
        y: 1.2,
        repeat: 4.5,
        speed: 0.0155, // Clear mid-ground parallax against Empire/Chrysler panorama
        fogAmount: 0.24,
        darken: 0.78,
        isSkyBase: false,
        mirror: true,
        renderOrder: -20,
      },
      {
        name: 'L2 Hand-Drawn Bridge Towers & Tenements',
        key: 'city_near',
        file: 'assets/city/city_near.png',
        radius: 17.5,
        height: 11.2,
        y: 0.65,
        repeat: 4.0,
        speed: 0.044, // Dramatic near-passing bridge & building silhouettes
        fogAmount: 0.14,
        darken: 0.62,
        isSkyBase: false,
        mirror: false,
        renderOrder: -15,
      },
    ];

    this._buildTracksideLights();
    this.ready = Promise.all(specs.map((spec) => this._buildCurvedLayer(spec, assets)));
    this.update(0);
  }

  _buildDarkSkyBackdrop() {
    // Deep midnight-blue zenith backing behind everything so no seam or void ever shows
    const geo = new THREE.CylinderGeometry(84, 84, 120, 48, 1, true, 0, Math.PI);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: { uTunnel: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTunnel;
        varying vec2 vUv;
        void main() {
          vec3 col = mix(vec3(0.012, 0.022, 0.046), vec3(0.036, 0.068, 0.132), smoothstep(0.15, 0.52, vUv.y));
          col = mix(col, vec3(0.008, 0.014, 0.030), smoothstep(0.55, 0.92, vUv.y));
          col *= mix(1.0, 0.02, uTunnel);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(geo, mat);
    dome.position.set(0, 8, -10);
    dome.renderOrder = -30;
    this.group.add(dome);
    this.skyMat = mat;
    this.ownedGeometries.push(geo);
    this.ownedMaterials.push(mat);
  }

  _buildTracksideLights() {
    // Subtle passing silhouette stanchions + soft amber bridge-lamp haloes sweeping occasionally past glass
    this.haloTex = createLampHaloTexture();
    this.ownedTextures.push(this.haloTex);
    this.haloMat = new THREE.SpriteMaterial({
      map: this.haloTex,
      color: 0xffcf82,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.72,
    });
    this.ownedMaterials.push(this.haloMat);

    this.postGeo = new THREE.BoxGeometry(0.11, 5.2, 0.14);
    this.postMat = new THREE.MeshBasicMaterial({ color: 0x050912, toneMapped: false });
    this.ownedGeometries.push(this.postGeo);
    this.ownedMaterials.push(this.postMat);

    this.trackPosts = [];
    for (let i = 0; i < 4; i++) {
      const holder = new THREE.Group();
      const post = new THREE.Mesh(this.postGeo, this.postMat);
      post.position.set(2.55, 0.9, 0);
      holder.add(post);

      const halo = new THREE.Sprite(this.haloMat);
      halo.position.set(TRACK_LAMP_X, TRACK_LAMP_Y, 0);
      halo.scale.set(1.35, 1.35, 1);
      holder.add(halo);

      this.group.add(holder);
      this.trackPosts.push(holder);
    }
  }

  async _buildCurvedLayer(spec, assets) {
    const src = assets[spec.key] ?? assets[spec.file] ?? new URL(`../../${spec.file}`, import.meta.url).href;
    let texture = null;
    try {
      const resolved = await src;
      texture = resolved?.isTexture ? resolved : await new THREE.TextureLoader().loadAsync(String(resolved));
      if (this.disposed) {
        if (!resolved?.isTexture) texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      this.ownedTextures.push(texture);
    } catch (err) {
      console.warn(`City layer ${spec.key} failed to load`, err);
      return;
    }

    // Arc spans 180 deg centered along +X (theta from 0 to PI on Three.js CylinderGeometry covers +Z -> +X -> -Z)
    const geo = new THREE.CylinderGeometry(spec.radius, spec.radius, spec.height, 64, 1, true, 0, Math.PI);
    const mat = new THREE.ShaderMaterial({
      vertexShader: panoramicVertex,
      fragmentShader: panoramicFragment,
      uniforms: {
        uMap: { value: texture },
        uRepeat: { value: spec.repeat },
        uOffset: { value: 0 },
        uTime: { value: 0 },
        uTunnel: { value: 0 },
        uFogAmount: { value: spec.fogAmount },
        uFogColor: { value: new THREE.Color('#0B182E') },
        uIsSkyBase: { value: spec.isSkyBase },
        uMirror: { value: spec.mirror },
        uDarken: { value: spec.darken },
      },
      side: THREE.BackSide,
      transparent: !spec.isSkyBase,
      depthWrite: spec.isSkyBase,
      toneMapped: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = spec.name;
    mesh.position.set(0, spec.y, -10);
    mesh.renderOrder = spec.renderOrder;
    this.group.add(mesh);

    this.ownedGeometries.push(geo);
    this.ownedMaterials.push(mat);
    this.layers.push({ ...spec, mesh, material: mat });
  }

  update(tunnelFactor = 0) {
    const t = this.timeSystem.t;
    const tunnel = THREE.MathUtils.clamp(tunnelFactor, 0, 1);

    if (this.skyMat) this.skyMat.uniforms.uTunnel.value = tunnel;
    if (this.haloMat) this.haloMat.opacity = THREE.MathUtils.lerp(0.76, 0.02, tunnel);

    for (const layer of this.layers) {
      const u = layer.material.uniforms;
      u.uOffset.value = THREE.MathUtils.euclideanModulo(t * layer.speed, 2.0);
      u.uTime.value = t;
      u.uTunnel.value = tunnel;
    }

    // Move sparse silhouette trackside lamp posts strictly in sync with exterior lights
    const span = TRACK_LAMP_SPACING * this.trackPosts.length;
    for (let i = 0; i < this.trackPosts.length; i++) {
      const phase = THREE.MathUtils.euclideanModulo(t * TRACK_LAMP_SPEED + i * TRACK_LAMP_SPACING + 8, span);
      this.trackPosts[i].position.z = TRACK_LAMP_ORIGIN_Z + 8 - phase;
    }
  }

  dispose() {
    this.disposed = true;
    this.group.removeFromParent();
    for (const g of this.ownedGeometries) g.dispose();
    for (const m of this.ownedMaterials) m.dispose();
    for (const t of this.ownedTextures) t.dispose();
    this.ownedGeometries.length = 0;
    this.ownedMaterials.length = 0;
    this.ownedTextures.length = 0;
  }
}
