import * as THREE from '../../vendor/three.module.js';
import {
  createLampGlowMaterial,
  createFlashlightConeMaterial,
  createDustMotesMaterial,
  createSteamMaterial,
  createNoirPropMaterial,
  createSonicRingMaterial,
  createVelvetCurtainMaterial,
} from '../shaders.js?v=67';
import { createSpatialRelightMaterial } from '../spatial_reconstruct.js?v=67';

function createSoftShadow(width = 1.15, depth = 0.72) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  g.addColorStop(0.65, 'rgba(0, 0, 0, 0.34)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 3;
  return m;
}

/**
 * ACT IV — THE MIDNIGHT CLUB (V4 Spatial Reconstruction Edition)
 * - Built on DA3METRIC-LARGE + PlayBanana3 Screened Poisson + Continuous Background Fill
 * - Real 3-tier sequential blackout lighting + dramatic toon-ramped overhead stage spotlight
 * - Zero-green-fringe hand-painted 2D anime gouache Brass Gramophone on pedestal
 * - Grounded full-body Detective silhouette revealed during finale pullback + clickable Stage Dossier
 */
export function buildAct4Scene({ textures, act4SpatialPack = null, createDetectiveRig }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060A14');

  const gp = act4SpatialPack?.camMeta?.camera?.ground_plane_world;
  const eyeOffsetY = act4SpatialPack ? act4SpatialPack.eyeOffsetY : 1.55;
  const groundY = (x, z) => (gp ? gp.a_x * x + gp.b_z * z + gp.c_offset : 0.0);

  const spatialMats = [];

  if (act4SpatialPack) {
    const { gridSize, fGrid, textures: stex, meshCFront, meshCBgFill } = act4SpatialPack;
    const sharedOpts = {
      normalTex: stex.normalTex,
      segTex: stex.segTex,
      materialMaskTex: stex.materialMaskTex,
      depthFloatTex: stex.depthFloatTex,
      depthSize: gridSize,
      fx: fGrid[0],
      fy: fGrid[1],
      eyeOffsetY,
      useNormals: true,
      sceneMode: 3,
      ambientDarken: 0.02,
      fogColor: new THREE.Color('#070C18'),
    };
    const matFront = createSpatialRelightMaterial({ ...sharedOpts, colorTex: stex.colorTex, isBackgroundFill: false });
    const frontMesh = new THREE.Mesh(meshCFront.geometry, matFront);
    frontMesh.frustumCulled = false;
    scene.add(frontMesh);
    spatialMats.push(matFront);
    if (meshCBgFill) {
      const matBg = createSpatialRelightMaterial({ ...sharedOpts, colorTex: stex.bgColorTex, isBackgroundFill: true });
      const bgMesh = new THREE.Mesh(meshCBgFill.geometry, matBg);
      bgMesh.frustumCulled = false;
      scene.add(bgMesh);
      spatialMats.push(matBg);
    }
  }

  // Stage Focal Coordinates (calibrated to DA3 spatial/act4 depth ~9.6m)
  const stageZ = -9.4;
  const stageY = groundY(0, stageZ);

  // Dramatic Volumetric Overhead Tungsten Spotlight Cone on the Center Jazz Stage!
  const spotConeGeo = new THREE.ConeGeometry(2.35, 7.6, 28, 1, true);
  spotConeGeo.translate(0, -3.8, 0);
  const spotConeMat = createFlashlightConeMaterial('#F2D28E', 0.24);
  const spotCone = new THREE.Mesh(spotConeGeo, spotConeMat);
  spotCone.position.set(0, stageY + 6.9, stageZ + 0.3);
  spotCone.renderOrder = 8;
  scene.add(spotCone);

  const stageHaloMat = createLampGlowMaterial('#F2CA82', 0.34);
  const stageHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1), stageHaloMat);
  stageHalo.position.set(0, stageY + 1.35, stageZ + 0.45);
  stageHalo.renderOrder = 7;
  scene.add(stageHalo);

  // Swirling warm cigar-smoke haze drifting softly through the golden overhead spotlight!
  const smokeMat = createSteamMaterial('#D4A662', 0.22);
  const stageSmoke = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6), smokeMat);
  stageSmoke.position.set(0, stageY + 2.35, stageZ + 0.9);
  stageSmoke.renderOrder = 7;
  scene.add(stageSmoke);

  // Warm Flickering Art Deco Table-Lamp Bokeh Orbs across the 3 blackout tiers!
  const tableOrbs = [];
  [
    [-2.45, -7.8, 0],
    [2.45, -7.8, 0],
    [-2.55, -5.6, 1],
    [2.55, -5.6, 1],
    [-2.35, -3.5, 2],
    [2.35, -3.5, 2],
  ].forEach(([ox, oz, tier]) => {
    const om = createLampGlowMaterial('#F2C676', 0.44);
    const orb = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), om);
    orb.position.set(ox, groundY(ox, oz) + 1.05, oz);
    orb.renderOrder = 7;
    scene.add(orb);
    tableOrbs.push({ mat: om, tier, baseOpacity: 0.44 });
  });

  // Interactive Stage Dossier Hitbox (clean invisible raycast target on the spotlighted center stage — zero floating primitive box!)
  const dossierGroup = new THREE.Group();
  dossierGroup.position.set(0, stageY + 1.05, stageZ + 0.55);
  const dossierFolder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.85),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  dossierFolder.name = 'stage-dossier';
  dossierGroup.add(dossierFolder);
  scene.add(dossierGroup);

  // Interactive Grand Piano Hitbox on Stage Left (plays live 1936 noir Dm9 jazz arpeggio!)
  const pianoHit = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 1.85),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  pianoHit.position.set(-1.65, stageY + 1.0, stageZ + 0.72);
  pianoHit.name = 'stage-piano';
  scene.add(pianoHit);

  // Interactive High-Res Zero-Fringe Brass Gramophone with Dynamic Brass Glint & 3-Tier Lighting!
  const gramZ = -3.35;
  const gramX = 1.18;
  const gramBaseY = groundY(gramX, gramZ);
  const gramGroup = new THREE.Group();
  gramGroup.position.set(gramX, gramBaseY, gramZ);

  const gramH = 1.68;
  const gramW = gramH * (401 / 1112);
  const gramSpriteMat = createNoirPropMaterial(textures.gramophoneV4, {
    tint: '#F5E8D2',
    fogColor: new THREE.Color('#070C18'),
    fogDensity: 0.016,
    rimColor: '#F3CB80',
    rimStrength: 0.68,
    groundBounce: 0.34,
    bottomAo: 0.52,
    brassGlint: 0.95,
  });
  const gramGeo = new THREE.PlaneGeometry(gramW, gramH);
  gramGeo.translate(0, gramH * 0.5, 0);
  const gramSprite = new THREE.Mesh(gramGeo, gramSpriteMat);
  gramSprite.renderOrder = 6;
  gramGroup.add(gramSprite);

  // Expanding Golden / Crimson Acoustic Sonic Rings radiating from the brass horn!
  const sonicMat = createSonicRingMaterial('#E8C074');
  const sonicPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), sonicMat);
  sonicPlane.position.set(-0.26, gramH * 0.80, 0.08);
  sonicPlane.rotation.y = 0.28;
  sonicPlane.renderOrder = 8;
  gramGroup.add(sonicPlane);

  // Grounded contact shadow beneath pedestal
  const gramShadow = createSoftShadow(0.95, 0.65);
  gramShadow.position.set(0, 0.015, 0.04);
  gramGroup.add(gramShadow);

  // Subtle spinning 78 RPM brass glint indicator at turntable height
  const recordGroup = new THREE.Group();
  recordGroup.position.set(0.02, gramH * 0.56, 0.05);
  const spinRing = new THREE.Mesh(
    new THREE.RingGeometry(0.09, 0.125, 24),
    new THREE.MeshBasicMaterial({ color: '#E5BD74', transparent: true, opacity: 0.26, side: THREE.DoubleSide })
  );
  spinRing.rotation.x = -Math.PI / 2.6;
  const spinNotch = new THREE.Mesh(
    new THREE.PlaneGeometry(0.07, 0.018),
    new THREE.MeshBasicMaterial({ color: '#FFE3A8', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  spinNotch.position.set(0.08, 0.005, 0);
  spinNotch.rotation.x = -Math.PI / 2.6;
  recordGroup.add(spinRing, spinNotch);
  gramGroup.add(recordGroup);

  const hornGlowMat = createLampGlowMaterial('#E6BC72', 0.44);
  const hornGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), hornGlowMat);
  hornGlow.position.set(-0.08, gramH * 0.76, 0.08);
  hornGlow.renderOrder = 8;
  gramGroup.add(hornGlow);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.95, 0.75),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = gramH * 0.5;
  hitBox.name = 'gramophone-hit';
  gramGroup.add(hitBox);
  scene.add(gramGroup);

  // Grounded Full-Body Indoor Detective (3/4 rear fedora-tipping & dossier stance looking toward jazz stage!)
  const detX = -0.88;
  const detZ = -4.45;
  const useClubPose = Boolean(textures.detectiveClub);
  const detective = createDetectiveRig(useClubPose ? textures.detectiveClub : textures.detective, {
    fogColor: new THREE.Color('#070C17'),
    fogDensity: 0.010,
    reflectionOpacity: 0.28,
    aspect: useClubPose ? 425 / 1080 : 391 / 1028,
  });
  detective.group.scale.setScalar(1.0);
  detective.group.position.set(detX, groundY(detX, detZ) + 0.02, detZ);
  detective.group.rotation.y = useClubPose ? 0.08 : 0.20;
  detective.mat.uniforms.uAmbientTint.value.set(useClubPose ? '#868C9B' : '#C0CEDF');
  detective.mat.uniforms.uRimColor.value.set('#E8BE72');
  detective.mat.uniforms.uRimStrength.value = 0.56;
  detective.reflMat.uniforms.uRippleAmp.value = 0.0;
  scene.add(detective.group);

  // Floating Golden Dust Motes Caught in the Club Chandeliers & Stage Spotlight
  const moteCount = 165;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const inSpot = i < 75;
    motePos[i * 3 + 0] = inSpot ? (Math.random() - 0.5) * 3.2 : (Math.random() - 0.5) * 6.8;
    motePos[i * 3 + 1] = 0.3 + Math.random() * 4.8;
    motePos[i * 3 + 2] = inSpot ? stageZ + 0.4 + (Math.random() - 0.5) * 2.8 : -2.2 - Math.random() * 8.2;
    moteSeed[i] = Math.random();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  const moteMat = createDustMotesMaterial();
  moteMat.uniforms.uOpacity.value = 0.55;
  scene.add(new THREE.Points(moteGeo, moteMat));

  // Ultra-Near Flanking Crimson Velvet Theatre Curtain Swags (z-near framing rushes apart on entry!)
  const nearCurtainMat = createVelvetCurtainMaterial();
  const nearCurtainL = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 4.8, 14, 6), nearCurtainMat);
  nearCurtainL.position.set(-2.35, eyeOffsetY + 0.15, -0.85);
  nearCurtainL.rotation.y = 0.22;
  nearCurtainL.renderOrder = 9;
  const nearCurtainR = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 4.8, 14, 6), nearCurtainMat);
  nearCurtainR.position.set(2.35, eyeOffsetY + 0.15, -0.85);
  nearCurtainR.rotation.y = -0.22;
  nearCurtainR.renderOrder = 9;
  scene.add(nearCurtainL, nearCurtainR);

  return {
    scene,
    isSpatialV4: Boolean(act4SpatialPack),
    spatialMats,
    groundY,
    eyeOffsetY,
    stageZ,
    spotConeMat,
    stageHaloMat,
    gramophone: {
      group: gramGroup,
      recordGroup,
      spriteMat: gramSpriteMat,
      hornGlowMat,
      sonicMat,
      hitBox,
    },
    dossierFolder,
    pianoHit,
    detective,
    moteMat,
    smokeMat,
    tableOrbs,
    nearCurtainMat,
    nearCurtainL,
    nearCurtainR,
  };
}
