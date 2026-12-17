import * as THREE from '../../vendor/three.module.js';
import { createSpatialRelightMaterial } from '../core/spatial_v4.js';
import { createLampGlowMaterial, createLightningBoltMaterial, createRainField, createSearchlightMaterial, createTimeMotesField } from '../core/fx_v4.js';
import { PALETTE } from '../core/palette.js';

export const { clamp, damp, lerp, smoothstep, euclideanModulo: mod } = THREE.MathUtils;

export function createSpatialSurfaces(pack, sceneMode, options = {}) {
  const [fx, fy] = pack.fGrid;
  const { bgColorTex, ...textures } = pack.textures;
  const params = { ...textures, depthSize: pack.gridSize, fx, fy, eyeOffsetY: pack.eyeOffsetY, sceneMode, ...options };
  const scene = new THREE.Scene();
  const front = new THREE.Mesh(pack.meshCFront.geometry, createSpatialRelightMaterial(params));
  const fill = new THREE.Mesh(pack.meshCBgFill.geometry, createSpatialRelightMaterial({
    ...params, colorTex: bgColorTex, isBackgroundFill: true,
  }));
  const camera = new THREE.PerspectiveCamera(pack.camMeta.camera.vfov_deg, 16 / 9, 0.06, 180);
  scene.add(fill, front);

  return {
    scene, camera, front, fill,
    setUniforms(values) {
      for (const material of [front.material, fill.material]) {
        for (const [key, value] of Object.entries(values)) material.uniforms[key].value = value;
      }
    },
    setDebugMode(mode) {
      front.material.uniforms.uDebugMode.value = fill.material.uniforms.uDebugMode.value = mode;
    },
    setWireframe(on) {
      front.material.wireframe = fill.material.wireframe = on;
      // Show the foreground topology without the second, superimposed grid.
      fill.visible = !on;
    },
  };
}

export function placePlane(parent, material, width, height, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function groundHeight(pack, x, z) {
  const plane = pack.camMeta.camera.ground_plane_world;
  return plane.a_x * x + plane.b_z * z + plane.c_offset;
}

export function pointOnPlate(pack, u, v, depth) {
  const { camera, master } = pack.camMeta;
  return new THREE.Vector3(
    (u * master.width - camera.cx) * depth / camera.fx,
    pack.eyeOffsetY - (v * master.height - camera.cy) * depth / camera.fy,
    -depth,
  );
}

export function plateDepth(pack, u, v) {
  const [w, h] = pack.gridSize;
  const x = clamp(Math.floor(u * w), 0, w - 1);
  const y = clamp(Math.floor((1 - v) * h), 0, h - 1);
  return pack.textures.depthFloatTex.image.data[y * w + x];
}

export function pickProps(raycaster, props) {
  return raycaster.intersectObjects(props, false).map((hit) => ({ ...hit, id: hit.object.userData.action }));
}

export function addBolt(parent, position, width, height, yaw = 0, { intensity = 1.65, thickness = 1.05, renderOrder = 2 } = {}) {
  const material = createLightningBoltMaterial();
  material.uniforms.uIntensity.value = intensity;
  material.uniforms.uThickness.value = thickness;
  const bolt = placePlane(parent, material, width, height, ...position);
  bolt.rotation.y = yaw;
  bolt.renderOrder = renderOrder;
  material.uniforms.uAspect.value = width / height;
  return (storm, amount = 1) => {
    bolt.visible = storm.flash * amount > 0.004;
    material.uniforms.uFlash.value = storm.flash * amount;
    material.uniforms.uProgress.value = storm.progress;
    material.uniforms.uAfterglow.value = storm.afterglow;
    material.uniforms.uSeed.value = storm.seed;
  };
}

export function addSearchlights(parent, origins, width, height) {
  const beams = origins.map(([x, y, z, tilt]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    const beam = placePlane(pivot, createSearchlightMaterial(0.19), width, height, 0, height / 2);
    beam.renderOrder = -5;
    return { pivot, tilt };
  });
  return (time) => beams.forEach(({ pivot, tilt }, i) => {
    pivot.rotation.z = tilt + Math.sin(time * (0.15 + i * 0.03) + i) * 0.19;
  });
}

// The exterior layers are curved photographic planes with alpha-tested silhouettes,
// so steelwork and rooflines occlude the lightning and carry depth into the optical pass.
export function viaductPostZ(time, index = 0) {
  return 3 - mod(time * 8.3 + index * 13, 65);
}

export function makeCityExterior(parent, textures, { corridor = false, citySpatialPack = null } = {}) {
  const world = new THREE.Group();
  parent.add(world);
  const layerSpecs = citySpatialPack
    ? [[textures.panorama, 108, 52, 2.2, 2.0, 0.0025, 0.14, 0.56]]
    : [
        [textures.panorama, 68, 32, 2.5, corridor ? 1.8 : 2.0, 0.003, corridor ? 0.59 : 0.14, 0.68],
        [textures.cityMid, 36, 15, -1.8, 3.2, 0.009, 0.28, 0.58],
        [textures.cityNear, 18, 9, -3.7, 3.4, 0.025, 0.36, 0.44],
      ];
  const layers = layerSpecs.map(([texture, radius, height, y, repeat, speed, offset, gain], i) => {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uMap: { value: texture }, uRepeat: { value: repeat }, uOffset: { value: offset },
        uGain: { value: corridor ? gain * 1.75 : gain }, uCorridor: { value: corridor }, uPostZ: { value: 0 }, uTunnel: { value: 0 }, uFlash: { value: 0 },
        uFrozen: { value: 0 }, uSky: { value: i === 0 },
      },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        varying vec3 vPosition;
        void main() {
          vUv = uv;
          vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        varying vec3 vPosition;
        uniform sampler2D uMap;
        uniform float uRepeat, uOffset, uGain, uTunnel, uFlash, uFrozen;
        uniform bool uSky, uCorridor;
        uniform float uPostZ;
        void main() {
          float x = vUv.x * uRepeat + uOffset;
          float u = 1.0 - abs(mod(x, 2.0) - 1.0);
          vec2 grad = vec2(x, vUv.y);
          vec4 pixel = textureGrad(uMap, vec2(u,vUv.y), dFdx(grad), dFdy(grad));
          if (!uSky && pixel.a < 0.44) discard;
          vec3 color = pixel.rgb * uGain;
          float horizon = exp(-pow((vUv.y - 0.46) * 4.0, 2.0));
          color += vec3(0.014,0.025,0.048) * horizon * (uSky ? 1.0 : 0.34);
          float amber = smoothstep(0.06,0.32,pixel.r - pixel.b);
          if (uCorridor) {
            color += pixel.rgb * vec3(0.56, 0.39, 0.18) * amber;
            vec3 ray = vPosition - cameraPosition;
            float glassZ = cameraPosition.z + ray.z * (1.45 - cameraPosition.x) / max(0.01, ray.x);
            float glintZ = mod(glassZ - uPostZ + 6.5, 13.0) - 6.5;
            color += vec3(0.12, 0.063, 0.019) * exp(-glintZ * glintZ * 4.0) * horizon;
          }
          color += vec3(0.48,0.23,0.05) * amber * uFrozen * 0.23;
          color += vec3(0.12,0.22,0.36) * uFlash * (uSky ? 0.58 : 0.18);
          gl_FragColor = vec4(color * mix(1.0,0.012,uTunnel),1.0);
        }`,
    });
    const arc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 96, 1, true), material);
    arc.position.set(0, y, corridor ? -10 : 0);
    if (!corridor) arc.rotation.y = -1.15;
    world.add(arc);
    return { material, speed, offset };
  });

  let city = null;
  if (citySpatialPack) {
    city = createSpatialSurfaces(citySpatialPack, 3, { ambientDarken: 0.03 });
    // Native crisp 1.18x framing (avoids blurry 1.48x zoom!) positioned cleanly behind Plane 1 viaduct & Plane 2 near towers!
    city.scene.position.set(0, 1.32 - citySpatialPack.eyeOffsetY, -14.0);
    city.scene.scale.set(1.18, 1.12, 1);
    world.add(city.scene);
  }
  // Plane 2 (z=-13.2m): 2K Google Flow brooding near-midground 1936 Dark Deco skyscrapers (true 3D depth separation!)
  const nearSkyMat = (!corridor && textures.cityNearV6) ? new THREE.MeshBasicMaterial({
    map: textures.cityNearV6, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide,
  }) : null;
  const nearSkyTiles = nearSkyMat ? Array.from({ length: 3 }, (_, i) => {
    const m = placePlane(world, nearSkyMat, 22.0, 12.4, (i - 1) * 22.0, -0.35, -13.2);
    m.renderOrder = -2;
    return m;
  }) : [];

  const exteriorRain = !corridor ? createRainField({
    count: 240, width: 13, depthStart: -6.2, depthEnd: -15.5, heightSpan: 10.5, seed: 303,
  }) : null;
  if (exteriorRain) {
    exteriorRain.material.uniforms.uOpacity.value = 0.14;
    world.add(exteriorRain.mesh);
  }
  const exteriorMotes = !corridor ? createTimeMotesField({
    count: 140, width: 14, height: 8, depthStart: -6.5, depthEnd: -22, seed: 1938,
  }) : null;
  if (exteriorMotes) world.add(exteriorMotes.mesh);

  // Real 3D Depth-Occluded Forked Lightning in Manhattan Storm Sky:
  // sky_depth_m=67.2 -> opaque sky mesh sits at z=-81.2m; skyscrapers sit at z=-30..-64m.
  // Placing bolts at z=-69.5m puts lightning IN FRONT of sky clouds and BEHIND skyscraper spires in real 3D depth!
  const boltPosition = corridor ? [25, 10, -23] : citySpatialPack ? [-2.5, 11.4, -69.5] : [5, 9, -49];
  const bolt = addBolt(world, boltPosition, citySpatialPack ? 46 : 33, citySpatialPack ? 25 : 21, corridor ? -0.65 : 0, {
    intensity: citySpatialPack ? 2.05 : 1.65,
    thickness: citySpatialPack ? 1.18 : 1.0,
    renderOrder: 2,
  });
  const boltSecondary = (!corridor && citySpatialPack)
    ? addBolt(world, [15.5, 12.2, -68.2], 38, 22, 0, { intensity: 1.85, thickness: 1.08, renderOrder: 2 })
    : null;
  const stormCloudMat = (!corridor && citySpatialPack) ? createLampGlowMaterial('#B4D8FF', 0.0) : null;
  if (stormCloudMat) {
    const cloudFlash = placePlane(world, stormCloudMat, 68, 30, 4.0, 14.5, -70.5);
    cloudFlash.renderOrder = 1;
  }
  const beams = (corridor || citySpatialPack) ? null : addSearchlights(world, [
    [-9, -0.2, -38, -0.63], [1, 0, -40, 0.44], [12, -0.4, -39, 0.68],
  ], 4.5, 13);

  // Plane 1 (z=-5.6m): Real 2K Google Flow wet riveted steel railway viaduct & amber signal lantern!
  const useFlowViaduct = !corridor && Boolean(textures.viaductFg);
  const steel = new THREE.MeshBasicMaterial({
    map: useFlowViaduct ? textures.viaductFg : canvasTexture(512, 512, (ctx) => {
      ctx.fillStyle = '#20242a';
      ctx.fillRect(60, 0, 26, 512);
      ctx.fillRect(0, 390, 512, 22);
    }),
    transparent: true, alphaTest: 0.32, side: THREE.DoubleSide,
  });
  const posts = useFlowViaduct
    ? Array.from({ length: 2 }, (_, i) => {
        const post = placePlane(world, steel, 12.2, 6.8, (i - 0.5) * 24.0, -0.42, -5.8);
        post.renderOrder = -1;
        return { post, signal: { visible: false }, isNear: true };
      })
    : Array.from({ length: 5 }, () => {
        const post = placePlane(world, steel, 5, 6.8, 4.2, 2.0, -10);
        post.rotation.y = -Math.PI / 2;
        const signal = new THREE.Mesh(new THREE.CircleGeometry(0.072, 18), new THREE.MeshBasicMaterial({ color: '#F6B25E' }));
        signal.position.set(-1.8, 0.45, 0.015);
        post.add(signal);
        return { post, signal, isNear: true };
      });

  return {
    world, city,
    update({ worldTime, frozenGlow, storm, rewind = 0, pointer, bulletTime = 0 }, tunnel = 0) {
      const px = pointer?.x || 0;
      const py = pointer?.y || 0;
      const bt = bulletTime;
      layers.forEach(({ material, speed, offset }) => {
        const u = material.uniforms;
        u.uOffset.value = mod(worldTime * speed + offset + px * 0.09 * bt, 2);
        u.uTunnel.value = tunnel;
        u.uPostZ.value = viaductPostZ(worldTime);
        u.uFlash.value = storm.bounce * (1 - tunnel);
        u.uFrozen.value = frozenGlow;
      });
      steel.color.setRGB(lerp(0.64, 0.08, tunnel), lerp(0.68, 0.09, tunnel), lerp(0.76, 0.12, tunnel));
      posts.forEach(({ post, signal }, i) => {
        if (corridor) {
          post.position.z = viaductPostZ(worldTime, i);
          signal.visible = i % 2 === 0;
        } else {
          // Generously spaced dark riveted steel viaduct spans sweeping cleanly past at z=-5.8m (strong 3D stereo parallax!)
          const span = 24.0;
          post.position.x = mod(worldTime * 4.8 + i * span + 8.5, span * 2) - span - px * (1.85 + bt * 3.85);
          post.position.y = -0.42 - py * (0.28 + bt * 0.55);
          post.position.z = -5.8;
        }
      });
      if (nearSkyMat) {
        nearSkyMat.color.setRGB(lerp(0.76, 0.08, tunnel), lerp(0.80, 0.09, tunnel), lerp(0.88, 0.12, tunnel));
        nearSkyTiles.forEach((tile, i) => {
          const span = 22.0;
          tile.position.x = mod(worldTime * 1.65 + i * span, span * 3) - span * 1.5 - px * (1.05 + bt * 2.75);
          tile.position.y = -0.35 - py * (0.18 + bt * 0.42);
        });
      }
      const altStrike = Math.floor(storm.seed) % 2 === 1;
      bolt(storm, (1 - tunnel) * (boltSecondary && altStrike ? 0.35 : 1.0));
      if (boltSecondary) boltSecondary(storm, (1 - tunnel) * (altStrike ? 1.0 : 0.25));
      if (stormCloudMat) {
        stormCloudMat.uniforms.uTime.value = worldTime;
        stormCloudMat.uniforms.uOpacity.value = storm.flash * 0.58 * (1 - tunnel);
      }
      beams?.(worldTime);
      if (exteriorRain) {
        exteriorRain.mesh.visible = tunnel < 0.92;
        exteriorRain.mesh.position.set(-px * (0.85 + bt * 2.15), -py * (0.20 + bt * 0.48), 0);
        exteriorRain.material.uniforms.uTime.value = worldTime * 0.85;
        exteriorRain.material.uniforms.uOpacity.value = (0.20 + rewind * 0.24 + frozenGlow * 0.32) * (1 - tunnel);
        exteriorRain.material.uniforms.uLightning.value = storm.bounce * (1 - tunnel);
        exteriorRain.material.uniforms.uRewind.value = rewind;
        exteriorRain.material.uniforms.uFrozen.value = frozenGlow;
      }
      if (exteriorMotes) {
        exteriorMotes.mesh.visible = tunnel < 0.92;
        exteriorMotes.mesh.position.set(-px * (0.95 + bt * 2.95), -py * (0.22 + bt * 0.54), 0);
        exteriorMotes.material.uniforms.uWorldTime.value = worldTime;
        exteriorMotes.material.uniforms.uRewind.value = rewind;
        exteriorMotes.material.uniforms.uFrozen.value = frozenGlow;
        exteriorMotes.material.uniforms.uOpacity.value = (0.12 + rewind * 0.42 + frozenGlow * 0.24) * (1 - tunnel);
      }
      if (city) {
        city.scene.position.x = Math.sin(worldTime * 0.14) * 1.25 - px * (0.42 + bt * 2.15);
        city.scene.position.y = 1.32 - citySpatialPack.eyeOffsetY - py * (0.10 + bt * 0.42);
        city.scene.rotation.y = px * (0.016 + bt * 0.068);
        city.setUniforms({ uTime: worldTime, uWorldTime: worldTime, uLightning: storm.bounce, uFrozenGlow: frozenGlow, uRewind: rewind });
      }
    },
  };
}

export const ink = new THREE.Color('#020305');
