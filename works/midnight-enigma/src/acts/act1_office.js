import * as THREE from '../../vendor/three.module.js';
import {
  createLampGlowMaterial,
  createSearchlightMaterial,
  createSteamMaterial,
  createDustMotesMaterial,
  createNoirPropMaterial,
  createRainMaterial,
  createLightningBoltMaterial,
} from '../shaders.js?v=67';
import { createSpatialRelightMaterial } from '../spatial_reconstruct.js?v=68';

/**
 * ACT I — THE CITY ABOVE (1936 Penthouse Skyscraper Detective Office)
 * V4 Spatial Edition:
 * - Real DA3 + PlayBanana3 3D reconstructed Manhattan skyline (foreground Art Deco spires
 *   separate cleanly from mid-distance suspension bridge & distant twilight sky!)
 * - Crisp hand-painted 2D anime gouache `office_frame.png` (96.9% transparent panoramic window
 *   with fluted obsidian-brass columns, mahogany desk, banker's lamp & crimson-sealed letter)
 * - Grounded full-body V4 detective silhouette, scroll-driven Venetian blinds & dust motes
 */
export function buildAct1Scene({ textures, act1SpatialPack = null, createDetectiveRig }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070D1B');

  const spatialMats = [];

  // 1. 1936 Manhattan Skyline — V4 DA3 3D Spatial Mesh (or fallback plane)
  const skyGroup = new THREE.Group();
  skyGroup.position.set(0, 1.68, -2.5);
  if (act1SpatialPack) {
    const { gridSize, fGrid, eyeOffsetY, textures: stex, meshCFront, meshCBgFill } = act1SpatialPack;
    const sharedOpts = {
      normalTex: stex.normalTex,
      segTex: stex.segTex,
      materialMaskTex: stex.materialMaskTex,
      depthFloatTex: stex.depthFloatTex,
      depthSize: gridSize,
      fx: fGrid[0],
      fy: fGrid[1],
      eyeOffsetY,
      useNormals: false,
      sceneMode: 1,
      ambientDarken: 0.0,
      fogColor: new THREE.Color('#0B1830'),
    };
    const matFront = createSpatialRelightMaterial({ ...sharedOpts, colorTex: stex.colorTex, isBackgroundFill: false });
    const frontMesh = new THREE.Mesh(meshCFront.geometry, matFront);
    frontMesh.frustumCulled = false;
    skyGroup.add(frontMesh);
    spatialMats.push(matFront);
    if (meshCBgFill) {
      const matBg = createSpatialRelightMaterial({ ...sharedOpts, colorTex: stex.bgColorTex, isBackgroundFill: true });
      const bgMesh = new THREE.Mesh(meshCBgFill.geometry, matBg);
      bgMesh.frustumCulled = false;
      skyGroup.add(bgMesh);
      spatialMats.push(matBg);
    }
  } else {
    const skyGeo = new THREE.PlaneGeometry(54, 30.4);
    const skyMat = new THREE.MeshBasicMaterial({
      map: textures.act1Skyline,
      color: new THREE.Color('#DCE4F0'),
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(0, 0.5, -24.0);
    skyGroup.add(skyMesh);
  }
  scene.add(skyGroup);

  // 2. Dynamic Sweeping 1936 Manhattan Searchlight Beams + 3D Depth-Occluded Midnight Lightning Bolt!
  const lightningGlowMat = createLampGlowMaterial('#9CC4F8', 0.0);
  const lightningCloud = new THREE.Mesh(new THREE.PlaneGeometry(54, 24), lightningGlowMat);
  lightningCloud.position.set(2.0, 9.5, -45.5);
  lightningCloud.renderOrder = 2;
  scene.add(lightningCloud);

  const lightningBoltMat = createLightningBoltMaterial();
  lightningBoltMat.uniforms.uAspect.value = 36 / 22;
  lightningBoltMat.uniforms.uThickness.value = 0.92;
  lightningBoltMat.uniforms.uIntensity.value = 1.42;
  const lightningBolt = new THREE.Mesh(new THREE.PlaneGeometry(36, 22), lightningBoltMat);
  lightningBolt.position.set(2.4, 9.4, -46.5);
  lightningBolt.renderOrder = 3;
  scene.add(lightningBolt);

  const searchlights = [];
  [
    [-8.2, -3.5, -27.5, 0.26],
    [9.4, -3.8, -28.0, -0.34],
    [2.6, -4.5, -29.0, 0.14],
  ].forEach(([sx, sy, sz, baseRot]) => {
    const slMat = createSearchlightMaterial();
    slMat.uniforms.uOpacity.value = 0.24;
    const geo = new THREE.PlaneGeometry(4.8, 26);
    geo.translate(0, 13, 0);
    const mesh = new THREE.Mesh(geo, slMat);
    mesh.position.set(sx, sy, sz);
    mesh.rotation.z = baseRot;
    mesh.userData.baseRot = baseRot;
    scene.add(mesh);
    searchlights.push(mesh);
  });

  // 3. High-Altitude Misty Cloud Drift Outside the Window (mid-depth between office & skyline)
  const mistMat = createSteamMaterial('#3D5672', 0.18);
  const mistMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.5), mistMat);
  mistMesh.position.set(0, -1.35, -15.5);
  scene.add(mistMesh);

  // 4. Grounded Full-Body Indoor Detective (crisp hand-inked tilted-fedora silhouette, angled naturally!)
  const detective = createDetectiveRig(textures.detective, {
    fogColor: new THREE.Color('#091222'),
    fogDensity: 0.006,
    reflectionOpacity: 0.0,
    aspect: 391 / 1028,
  });
  detective.group.scale.setScalar(1.48);
  detective.group.position.set(0.36, -0.78, -4.65);
  detective.group.rotation.y = -0.18;
  detective.mesh.renderOrder = 7;
  detective.mat.uniforms.uRimColor.value.set('#E6C17B');
  detective.mat.uniforms.uRimStrength.value = 0.56;
  detective.reflMat.uniforms.uRippleAmp.value = 0.0;
  scene.add(detective.group);

  // 5. High-Res Gouache Penthouse Office Aperture (`office_frame.png` — fluted columns, mullions, mahogany desk, lamp & sealed letter!)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(0, 1.66, -5.55);

  const frameW = 10.6;
  const frameH = frameW * (9 / 16);
  const obsidianMat = new THREE.MeshBasicMaterial({ color: '#050810' });

  let officeFrameMat = null;
  if (textures.officeFrameV4) {
    officeFrameMat = createNoirPropMaterial(textures.officeFrameV4, {
      tint: '#F5EFE4',
      fogColor: new THREE.Color('#070D1B'),
      fogDensity: 0.004,
      rimColor: '#E8C27C',
      rimStrength: 0.28,
      groundBounce: 0.0,
      bottomAo: 0.0,
      brassGlint: 0.35,
    });
    const frameMesh = new THREE.Mesh(new THREE.PlaneGeometry(frameW, frameH), officeFrameMat);
    frameMesh.renderOrder = 4;
    windowGroup.add(frameMesh);

    // Seamless dark obsidian surround wings so ultrawide monitors & strong parallax never reveal edges
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(8, frameH + 6), obsidianMat);
    wingL.position.set(-frameW * 0.5 - 3.95, 0, -0.02);
    const wingR = new THREE.Mesh(new THREE.PlaneGeometry(8, frameH + 6), obsidianMat);
    wingR.position.set(frameW * 0.5 + 3.95, 0, -0.02);
    const wingTop = new THREE.Mesh(new THREE.PlaneGeometry(frameW + 16, 4.5), obsidianMat);
    wingTop.position.set(0, frameH * 0.5 + 2.2, -0.02);
    const wingBot = new THREE.Mesh(new THREE.PlaneGeometry(frameW + 16, 4.5), obsidianMat);
    wingBot.position.set(0, -frameH * 0.5 - 2.2, -0.02);
    windowGroup.add(wingL, wingR, wingTop, wingBot);
  }

  // Partially lowered Venetian Blind Slats along upper window header (diegetic scroll progress indicator)
  const darkIron = new THREE.MeshBasicMaterial({ color: '#0C121D' });
  const blindSlats = [];
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.042, 0.09), darkIron);
    slat.position.set(0, frameH * 0.44 - i * 0.135, -0.10);
    slat.rotation.x = 0.30;
    windowGroup.add(slat);
    blindSlats.push(slat);
  }

  // Warm pulsing halo & clickable toggle hitbox over the painted brass banker's lamp (lower-right of office_frame)
  const deskLampGlowMat = createLampGlowMaterial('#ECC478', 0.46);
  const deskLampGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), deskLampGlowMat);
  deskLampGlow.position.set(frameW * 0.41, -frameH * 0.25, 0.06);
  deskLampGlow.renderOrder = 8;
  windowGroup.add(deskLampGlow);

  const deskLampHit = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.45),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  deskLampHit.position.set(frameW * 0.41, -frameH * 0.22, 0.09);
  deskLampHit.name = 'desk-lamp';
  windowGroup.add(deskLampHit);

  // Hidden Skyline Morse Beacon (visible when the penthouse desk lamp is switched OFF!)
  const morseBeaconMat = createLampGlowMaterial('#F5D28C', 0.0);
  const morseBeacon = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), morseBeaconMat);
  morseBeacon.position.set(-4.2, 2.8, -16.5);
  morseBeacon.renderOrder = 5;
  scene.add(morseBeacon);

  // Interactive Crimson-Sealed Letter Hitbox & Wax Glow aligned to painted envelope on desk (u=0.869, v=0.924)
  const sealX = (0.869 - 0.5) * frameW;
  const sealY = (0.5 - 0.924) * frameH;
  const letterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#E8DEC8'),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const letterMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.95), letterMat);
  letterMesh.position.set(sealX - 0.18, sealY + 0.12, 0.08);
  letterMesh.name = 'crimson-letter';
  windowGroup.add(letterMesh);

  const waxGlowMat = createLampGlowMaterial('#C4303C', 0.42);
  const waxGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), waxGlowMat);
  waxGlow.position.set(sealX, sealY + 0.06, 0.07);
  waxGlow.renderOrder = 8;
  windowGroup.add(waxGlow);

  scene.add(windowGroup);

  // 5B. Ultra-Near Lens Foreground Penthouse Cornice & Brass Beam (z-near rushes offscreen 2.6x faster on window dive!)
  const nearCornice = new THREE.Group();
  nearCornice.position.set(0, 3.35, -1.75);
  const corniceBar = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.42, 0.24),
    new THREE.MeshBasicMaterial({ color: '#060A14' })
  );
  const corniceBrass = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.032, 0.26),
    new THREE.MeshBasicMaterial({ color: '#A5834B' })
  );
  corniceBrass.position.y = -0.21;
  nearCornice.add(corniceBar, corniceBrass);
  scene.add(nearCornice);

  // 6. Slow-Drifting Golden Dust Motes + Exterior Glass Rain Streaks + Curling Noir Smoke Wisp!
  const smokeMat = createSteamMaterial('#7D90A8', 0.20);
  const smokeWisp = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.2), smokeMat);
  smokeWisp.position.set(0.08, 1.32, -4.58);
  smokeWisp.renderOrder = 8;
  scene.add(smokeWisp);

  // Soft tapered volumetric rain streaks falling diagonally outside the panoramic penthouse glass!
  const rCount = 240;
  const rPos = new Float32Array(rCount * 4 * 3);
  const rQuadUv = new Float32Array(rCount * 4 * 2);
  const rPhase = new Float32Array(rCount * 4);
  const rLen = new Float32Array(rCount * 4);
  const rWidth = new Float32Array(rCount * 4);
  const rSpeed = new Float32Array(rCount * 4);
  const rIdx = new Uint32Array(rCount * 6);
  const qUvs = [[0, 0], [1, 0], [0, 1], [1, 1]];
  for (let i = 0; i < rCount; i++) {
    const rx = (Math.random() - 0.5) * 13.5;
    const rz = -6.2 - Math.random() * 5.2;
    const ph = Math.random();
    const ln = 0.34 + Math.random() * 0.48;
    const wd = 0.0052 + Math.random() * 0.0042;
    const sp = 0.85 + Math.random() * 0.40;
    for (let k = 0; k < 4; k++) {
      const vi = i * 4 + k;
      rPos[vi * 3 + 0] = rx; rPos[vi * 3 + 1] = 0; rPos[vi * 3 + 2] = rz;
      rQuadUv[vi * 2 + 0] = qUvs[k][0]; rQuadUv[vi * 2 + 1] = qUvs[k][1];
      rPhase[vi] = ph; rLen[vi] = ln; rWidth[vi] = wd; rSpeed[vi] = sp;
    }
    const b = i * 4;
    rIdx[i * 6 + 0] = b; rIdx[i * 6 + 1] = b + 2; rIdx[i * 6 + 2] = b + 1;
    rIdx[i * 6 + 3] = b + 1; rIdx[i * 6 + 4] = b + 2; rIdx[i * 6 + 5] = b + 3;
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rGeo.setAttribute('aQuadUv', new THREE.BufferAttribute(rQuadUv, 2));
  rGeo.setAttribute('aPhase', new THREE.BufferAttribute(rPhase, 1));
  rGeo.setAttribute('aLen', new THREE.BufferAttribute(rLen, 1));
  rGeo.setAttribute('aWidth', new THREE.BufferAttribute(rWidth, 1));
  rGeo.setAttribute('aSpeedScale', new THREE.BufferAttribute(rSpeed, 1));
  rGeo.setIndex(new THREE.BufferAttribute(rIdx, 1));
  const windowRainMat = createRainMaterial();
  windowRainMat.uniforms.uOpacity.value = 0.16;
  windowRainMat.uniforms.uSpeed.value = 16.5;
  windowRainMat.uniforms.uHeightSpan.value = 8.5;
  windowRainMat.uniforms.uLampPos1.value.set(3.8, 0.2, -5.8);
  windowRainMat.uniforms.uLampPos2.value.set(-4.2, 2.5, -9.0);
  const windowRain = new THREE.Mesh(rGeo, windowRainMat);
  windowRain.frustumCulled = false;
  windowRain.renderOrder = 3;
  scene.add(windowRain);

  const moteCount = 135;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3 + 0] = (Math.random() - 0.5) * 9.0;
    motePos[i * 3 + 1] = -0.2 + Math.random() * 4.2;
    motePos[i * 3 + 2] = -2.0 - Math.random() * 7.5;
    moteSeed[i] = Math.random();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  const moteMat = createDustMotesMaterial();
  moteMat.uniforms.uOpacity.value = 0.42;
  scene.add(new THREE.Points(moteGeo, moteMat));

  return {
    scene,
    isSpatialV4: Boolean(act1SpatialPack),
    spatialMats,
    skyGroup,
    searchlights,
    mistMat,
    windowGroup,
    blindSlats,
    detective,
    letterMesh,
    letterMat,
    deskLampGlowMat,
    deskLampHit,
    morseBeaconMat,
    waxGlowMat,
    moteMat,
    smokeMat,
    windowRain,
    windowRainMat,
    officeFrameMat,
    lightningGlowMat,
    lightningBolt,
    lightningBoltMat,
    nearCornice,
  };
}
