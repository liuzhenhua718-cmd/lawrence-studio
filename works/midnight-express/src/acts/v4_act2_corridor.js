import { throughDoor } from '../core/cuts.js';
import * as THREE from '../../vendor/three.module.js';
import {
  createDetectiveMaterial, createDoorwayDustField, createFlashlightConeMaterial,
  createFlashlightDustField, createLampGlowMaterial, createNoirPropMaterial, createWalnutGrainTextures,
} from '../core/fx_v4.js';
import {
  canvasTexture, clamp, createSpatialSurfaces, damp, groundHeight, ink, lerp, makeCityExterior, viaductPostZ, mod, plateDepth,
  pickProps, placePlane, pointOnPlate, smoothstep,
} from './v4_shared.js';

const SWING = 1.83;

export async function buildAct2Corridor({ spatialPack: pack, textures }) {
  const imprint=(tex,number)=>canvasTexture(512,512,(ctx,s)=>{
    ctx.drawImage(tex.image,0,0,s,s);
    ctx.clearRect(0,360,s,152);
    ctx.fillStyle='#ae3e36';ctx.textAlign='center';ctx.font='bold 86px Georgia';
    ctx.fillText('—  '+number+'  —',256,451);
  });
  const finalClue = canvasTexture(512, 512, (ctx, size) => {
    ctx.drawImage(textures.clue3.image, 0, 0, size, size);
    ctx.clearRect(0, size * 0.716, size, size * 0.284);
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillStyle = '#B13640';
    ctx.textAlign = 'center';
    ctx.fillText("DON’T SLEEP", size * 0.5, size * 0.84);
  });
  const surfaces = createSpatialSurfaces(pack, 1, {
    cutoutPortal: true, ambientDarken: 0.22,
    clue1Tex: imprint(textures.clue1,0), clue3Tex: imprint(finalClue,2),
  });
  const { scene, camera, front, fill } = surfaces;
  scene.background = ink;
  const props = new THREE.Group();
  scene.add(props);
  const exterior = makeCityExterior(scene, textures, { corridor: true });

  // Position 2K Google Flow Detective near the right-side train windows & brass handrail (opens left-center aisle!)
  const detTex = textures.detectiveCorridor || textures.detective;
  const detH = 1.84;
  const detW = detH * (detTex.image.width / detTex.image.height);
  const foot = new THREE.Vector3(0.42, groundHeight(pack, 0.42, -5.35), -5.35);
  const detective = placePlane(props, createDetectiveMaterial(detTex, {
    rimColor: '#DFB674', rimStrength: 0.44, fogDensity: 0.008,
  }), detW, detH, foot.x, foot.y + detH * 0.5, foot.z);
  detective.renderOrder = 3;
  // Crisp grounded dual-boot contact shadow right beneath both soles on the oxblood carpet
  const bootShadowTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(4,2,3,0.92)');
    g.addColorStop(0.55, 'rgba(6,3,5,0.52)');
    g.addColorStop(1, 'rgba(6,3,5,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const bootShadow = placePlane(props, new THREE.MeshBasicMaterial({
    map: bootShadowTex, transparent: true, depthWrite: false,
  }), 0.86, 0.58, foot.x, foot.y + 0.015, foot.z + 0.04);
  bootShadow.rotation.x = -Math.PI / 2;
  bootShadow.renderOrder = 2;

  // DemoLab nano-banana-parallax L0 Independent Foreground Art Deco Vestibule Archway (物体作为遮挡掠过!)
  // Clean bottom floor strip & outer 8px border, and KEEP depthWrite=true so CinemaPostV4 renders real 35mm foreground bokeh!
  let fgArch = null;
  if (textures.corridorFgArch) {
    const srcImg = textures.corridorFgArch.image;
    const cleanArchMap = canvasTexture(srcImg.width, srcImg.height, (ctx, w, h) => {
      ctx.drawImage(srcImg, 0, 0);
      // Erase outer 8px rim (prevents 1px white sliver on right viewport border)
      ctx.clearRect(0, 0, w, 8);
      ctx.clearRect(0, h - 8, w, 8);
      ctx.clearRect(0, 0, 8, h);
      ctx.clearRect(w - 8, 0, 8, h);
      // Smoothly dissolve bottom 22% dark floor bar so crimson carpet runs uninterrupted!
      ctx.globalCompositeOperation = 'destination-in';
      const grad = ctx.createLinearGradient(0, h * 0.72, 0, h * 0.90);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    const fgMat = createNoirPropMaterial(cleanArchMap, {
      tint: '#E0D2BC', rimStrength: 0.22, fogDensity: 0.002,
    });
    fgArch = placePlane(props, fgMat, 3.16, 3.16 * (9 / 16), 0, pack.eyeOffsetY - 0.12, -1.58);
    fgArch.renderOrder = 6;
  }

  const sideWidth = 0.96;
  const sideHeight = 2.13;
  const sideLeafWidth = sideWidth - 0.036;

  const sideX = -pack.aisleHalfWidth + 0.016;
  const sideFloor = groundHeight(pack, sideX, -8.5) + 0.10;
  const sideHinge = new THREE.Group();
  // Recessed cleanly behind the walnut jamb so the swinging slab NEVER clips the jamb or corridor wall!
  sideHinge.position.set(sideX - 0.042, sideFloor, -8.5 + sideWidth * 0.5 - 0.016);
  props.add(sideHinge);

  // Flashlight-aware Dark Deco Walnut Door Shader (matches real corridor wall darkness + dynamic 3D spotlight & cabin edge bounce!)
  const sideDoorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: textures.compartmentDoor },
      uOpacity: { value: 0.0 },
      uCeiling: { value: 0.08 },
      uFlashOn: { value: 0.0 },
      uRedLens: { value: 0.0 },
      uFlashPos: { value: new THREE.Vector3() },
      uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
      uCabinGlow: { value: 0.0 },
      uLightning: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity, uCeiling, uFlashOn, uRedLens, uCabinGlow, uLightning;
      uniform vec3 uFlashPos, uFlashDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.1) discard;
        // Deepen contrast & cool shadows so 2K walnut blends physically into the obsidian corridor wall
        vec3 base = pow(max(tex.rgb, vec3(0.0)), vec3(1.24)) * vec3(0.84, 0.78, 0.72);
        // Realistic architectural top cornice + bottom carpet shadow AO + recessed side edge darkening
        float vAo = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float hAo = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
        float ao = mix(0.36, 1.0, vAo * hAo);
        vec3 col = base * (0.11 + uCeiling * 0.56) * ao;
        // Cool ambient midnight shadow lift matching corridor walls
        col += base * vec3(0.16, 0.24, 0.38) * (0.12 + uLightning * 0.45);
        // REAL 3D Corridor Flashlight Spotlight (crisp radial falloff + metallic rim & walnut bevel specular!)
        vec3 toFrag = vWorldPos - uFlashPos;
        float fDist = length(toFrag);
        vec3 fDir = toFrag / max(fDist, 0.001);
        float cone = smoothstep(0.885, 0.985, dot(fDir, normalize(uFlashDir)));
        float atten = 1.0 / (1.0 + fDist * fDist * 0.11);
        vec3 beamTint = mix(vec3(1.05, 0.88, 0.62), vec3(1.18, 0.24, 0.26), uRedLens);
        float luma = dot(base, vec3(0.299, 0.587, 0.114));
        float brass = smoothstep(0.20, 0.56, luma) * smoothstep(0.015, 0.15, base.r - base.b);
        // Micro-bevel normal perturbation from painted wood molding & brass plaque/handle edges
        vec2 grad = vec2(dFdx(luma), dFdy(luma));
        float bevelEdge = clamp(length(grad) * 24.0, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = -fDir;
        vec3 N = normalize(vWorldNormal + vec3(0.0, -grad.y * 5.0, grad.x * 5.0));
        float ndh = max(dot(N, normalize(L + V)), 0.0);
        float brassSpec = pow(ndh, mix(26.0, 74.0, brass)) * (0.14 + brass * 0.72 + bevelEdge * 0.38);
        float woodBevelSpec = pow(ndh, 18.0) * bevelEdge * 0.24;
        // Highlight zones around brass plaque "0" (upper center) & lock/handle (mid-right)
        float plaqueZone = exp(-dot((vUv - vec2(0.50, 0.72)) * vec2(4.2, 5.2), (vUv - vec2(0.50, 0.72)) * vec2(4.2, 5.2)));
        float handleZone = exp(-dot((vUv - vec2(0.83, 0.45)) * vec2(5.2, 4.5), (vUv - vec2(0.83, 0.45)) * vec2(5.2, 4.5)));
        float hardwareBoost = 1.0 + (plaqueZone + handleZone) * (0.65 + brass * 0.85);
        float beam = cone * atten * uFlashOn;
        col += base * beamTint * beam * (0.92 + brass * 0.55);
        col += beamTint * beam * (brassSpec * hardwareBoost + woodBevelSpec) * 0.65;
        // Warm amber bounce light wrapping softly onto the latch edge as the door opens into the lit compartment!
        float latchEdge = smoothstep(0.55, 1.0, vUv.x);
        col += base * vec3(1.18, 0.78, 0.36) * (0.18 + latchEdge * 0.82) * uCabinGlow;
        gl_FragColor = vec4(col, tex.a * uOpacity);
      }
    `,
  });
  // Procedural deep dark-walnut vertical grain + recessed bevel bump textures (zero flat solid plastic!)
  const walnutTex = createWalnutGrainTextures();
  // REAL 5.6cm THICK 3D SOLID WALNUT DOOR SLAB sized strictly inside the jamb clearance (ZERO wall/jamb clipping!)
  const doorThick = 0.056;
  const doorEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x24160F, map: walnutTex.map, bumpMap: walnutTex.bumpMap, bumpScale: 0.012,
    roughnessMap: walnutTex.bumpMap, metalness: 0.12, roughness: 0.68, emissive: 0x050302, transparent: true, opacity: 0,
  });
  const doorBackMat = new THREE.MeshStandardMaterial({
    color: 0x160D09, map: walnutTex.map, bumpMap: walnutTex.bumpMap, bumpScale: 0.010,
    roughnessMap: walnutTex.bumpMap, metalness: 0.10, roughness: 0.74, emissive: 0x030201, transparent: true, opacity: 0,
  });
  const sideDoor = new THREE.Mesh(
    new THREE.BoxGeometry(doorThick, sideHeight - 0.012, sideLeafWidth),
    [sideDoorMat, doorBackMat, doorEdgeMat, doorEdgeMat, doorEdgeMat, doorEdgeMat]
  );
  sideDoor.position.set(-doorThick * 0.5, sideHeight * 0.5, -sideLeafWidth * 0.5);
  sideDoor.renderOrder = 4;
  sideDoor.userData.action = 'compartment';
  sideHinge.add(sideDoor);
  // Recessed Brushed-Brass Strike Faceplate & Latch Tongue flush on the door strike edge (visible when door swings open!)
  const brassEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xC89F55, metalness: 0.82, roughness: 0.28, emissive: 0x2E1F08, emissiveIntensity: 0.45,
  });
  const strikePlate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.19, 0.006), brassEdgeMat);
  strikePlate.position.set(-doorThick * 0.5, 0.96, -sideLeafWidth - 0.002);
  const latchBolt = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.030, 0.016), brassEdgeMat);
  latchBolt.position.set(-doorThick * 0.5, 0.97, -sideLeafWidth - 0.010);
  sideHinge.add(strikePlate, latchBolt);

  // Subtle warm keyhole glow + brass latch gleam aligned right over the 2K painted handle (zero double-handle geometry!)
  const keyholeGlow = placePlane(sideHinge, createLampGlowMaterial('#FFCA70', 0.0), 0.075, 0.10,
    0.008, 0.90, -sideLeafWidth + 0.14);
  keyholeGlow.rotation.y = Math.PI / 2;
  keyholeGlow.renderOrder = 6;
  keyholeGlow.visible = false;
  const latchGleam = placePlane(sideHinge, createLampGlowMaterial('#FFE4A8', 0.0), 0.14, 0.08,
    0.010, 0.99, -sideLeafWidth + 0.19);
  latchGleam.rotation.y = Math.PI / 2;
  latchGleam.renderOrder = 6;
  latchGleam.visible = false;

  // Real 3D Dark-Walnut Doorframe Jambs + Depth-Shaded Recessed Pullman Threshold Alcove (1.16m deep, procedural wood grain!)
  const jambGroup = new THREE.Group();
  const doorHemiLight = new THREE.HemisphereLight(0x182030, 0x080503, 0.16);
  const doorWarmLight = new THREE.PointLight(0xF2B560, 0.55, 3.0, 2.0);
  doorWarmLight.position.set(sideX - 0.65, sideFloor + 1.42, -8.5);
  props.add(doorHemiLight, doorWarmLight);
  const jamb = new THREE.MeshStandardMaterial({
    color: 0x342016, map: walnutTex.map, bumpMap: walnutTex.bumpMap, bumpScale: 0.014,
    roughnessMap: walnutTex.bumpMap, metalness: 0.12, roughness: 0.72, emissive: 0x050302,
  });
  const bead = new THREE.MeshStandardMaterial({
    color: 0x4A3320, map: walnutTex.map, bumpMap: walnutTex.bumpMap, bumpScale: 0.009,
    metalness: 0.36, roughness: 0.50, emissive: 0x070402,
  });
  const alcoveMat = new THREE.MeshBasicMaterial({ color: 0x020305, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    for (const [mat, width, offset] of [[jamb, 0.054, -0.01], [bead, 0.006, 0.016]]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.052, sideHeight + 0.05, width), mat);
      rib.position.set(sideX + offset, sideFloor + sideHeight * 0.5, -8.5 + s * (sideWidth * 0.5 + 0.008));
      jambGroup.add(rib);
    }
  }
  const sideLintel = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.064, sideWidth + 0.12), jamb);
  sideLintel.position.set(sideX - 0.006, sideFloor + sideHeight + 0.028, -8.5);
  const sideBrassSill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, sideWidth + 0.06), bead);
  sideBrassSill.position.set(sideX - 0.02, sideFloor + 0.011, -8.5);
  jambGroup.add(sideLintel, sideBrassSill);
  // 4 interior walls of the 1.28m dark-walnut doorway recess — deep enough to house the full 79-deg door swing with ZERO clipping!
  const alcoveDepth = 1.28;
  const alcoveGroup = new THREE.Group();
  const alcLeft = new THREE.Mesh(new THREE.PlaneGeometry(alcoveDepth, sideHeight + 0.08), alcoveMat);
  alcLeft.position.set(sideX - alcoveDepth * 0.5, sideFloor + sideHeight * 0.5, -8.5 - sideWidth * 0.5 - 0.012);
  const alcRight = new THREE.Mesh(new THREE.PlaneGeometry(alcoveDepth, sideHeight + 0.08), alcoveMat);
  alcRight.position.set(sideX - alcoveDepth * 0.5, sideFloor + sideHeight * 0.5, -8.5 + sideWidth * 0.5 + 0.012);
  const alcTop = new THREE.Mesh(new THREE.PlaneGeometry(alcoveDepth, sideWidth + 0.08), alcoveMat);
  alcTop.rotation.x = Math.PI / 2;
  alcTop.position.set(sideX - alcoveDepth * 0.5, sideFloor + sideHeight + 0.018, -8.5);
  const alcFloor = new THREE.Mesh(new THREE.PlaneGeometry(alcoveDepth, sideWidth + 0.08), alcoveMat);
  alcFloor.rotation.x = -Math.PI / 2;
  alcFloor.position.set(sideX - alcoveDepth * 0.5, sideFloor + 0.006, -8.5);
  alcoveGroup.add(alcLeft, alcRight, alcTop, alcFloor);
  alcoveGroup.visible = false;
  jambGroup.visible = false;
  props.add(jambGroup, alcoveGroup);

  // Subtle warm floor-sill light leak under closed door ONLY (zero fake vertical neon bar!)
  const goldSlitTex = canvasTexture(64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,178,76,0)');
    g.addColorStop(0.5, 'rgba(255,210,126,0.92)');
    g.addColorStop(1, 'rgba(255,178,76,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sideFloorSlitMat = new THREE.MeshBasicMaterial({
    map: goldSlitTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
  });
  const sideFloorSlit = placePlane(props, sideFloorSlitMat, 0.22, sideWidth * 0.94,
    sideX + 0.09, sideFloor + 0.018, -8.5);
  sideFloorSlit.rotation.x = -Math.PI / 2;
  sideFloorSlit.renderOrder = 7;
  sideFloorSlit.visible = false;

  // Chapter I Signature 3D Volumetric Flashlight Dust Cone (sweeps physically through dark corridor air!)
  const coneLen = 7.8;
  const coneGeo = new THREE.ConeGeometry(1.18, coneLen, 24, 1, true);
  coneGeo.translate(0, -coneLen * 0.5, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const flashConeMat = createFlashlightConeMaterial('#F2D59B', 0.11);
  const flashCone = new THREE.Mesh(coneGeo, flashConeMat);
  flashCone.renderOrder = 7;
  flashCone.visible = false;
  props.add(flashCone);

  // 3D Corridor Suspended Dust Motes illuminated STRICTLY inside the 3D Flashlight Cone (invisible in darkness!)
  const flashDust = createFlashlightDustField({
    count: 420, width: pack.aisleHalfWidth * 1.9, height: 2.35, yMin: sideFloor + 0.18, depthStart: -1.4, depthEnd: -14.8, seed: 2028,
  });
  flashDust.mesh.visible = false;
  props.add(flashDust.mesh);

  // Restrained Golden Doorway Dust Motes (strictly inside Compartment No. 0 warm spill during Beat 2, zero milky fog!)
  const doorwayDust = createDoorwayDustField({
    origin: new THREE.Vector3(sideX, sideFloor, -8.5), widthZ: sideWidth, heightY: sideHeight, spillX: 1.55, count: 110, seed: 19360,
  });
  doorwayDust.mesh.visible = false;
  props.add(doorwayDust.mesh);

  // Chapter I Signature 3 Crisp Volumetric Golden God-Ray Shafts slicing out when Compartment No. 0 cracks open!
  const sideDoorRays = [-0.18, 0.0, 0.18].map((ang, idx) => {
    const rayGeo = new THREE.ConeGeometry(0.46 + idx * 0.06, 3.8, 18, 1, true);
    rayGeo.translate(0, -1.9, 0);
    rayGeo.rotateZ(Math.PI / 2);
    const rm = createFlashlightConeMaterial('#F5CC7E', 0.0);
    const rayMesh = new THREE.Mesh(rayGeo, rm);
    rayMesh.position.set(sideX - 0.02, sideFloor + sideHeight * 0.50, -8.5 - 0.12 + ang * 0.7);
    rayMesh.rotation.y = ang * 0.72;
    rayMesh.rotation.z = -0.10;
    rayMesh.renderOrder = 7;
    props.add(rayMesh);
    return rm;
  });
  const labelMaterial = createNoirPropMaterial(imprint(textures.clue2,1), { tint: '#BD8370', rimStrength: 0, fogDensity: 0 });
  labelMaterial.depthWrite = false;
  const compartmentLabel = placePlane(sideHinge, labelMaterial, 0.68, 0.72,
    0.008, 1.03, -sideWidth / 2);
  compartmentLabel.rotation.y = Math.PI / 2;
  compartmentLabel.renderOrder = 3;
  const sideBacking = placePlane(props, new THREE.MeshBasicMaterial({ color: '#120C08', side: THREE.DoubleSide }),
    sideWidth + 0.22, sideHeight + 0.22, sideX - 1.24, sideFloor + sideHeight / 2, -8.5);
  sideBacking.rotation.y = Math.PI / 2;
  sideBacking.visible = false;
  const sidePortalGlow = placePlane(props, createLampGlowMaterial('#FFD286', 0.0),
    sideWidth * 1.45, sideHeight * 1.15, sideX - 0.06, sideFloor + sideHeight * 0.52, -8.5);
  sidePortalGlow.rotation.y = Math.PI / 2;
  sidePortalGlow.renderOrder = 6;
  const sideDoorPos = new THREE.Vector3(sideX, sideFloor, -8.5);
  const sideDoorMid = new THREE.Vector3(sideX, sideFloor + 1.16, -8.5);

  const doorway = pack.camMeta.doorway_3d;
  // Crop tight non-transparent bounding box of final_red_door so ZERO black margin gaps float around it!
  const redSrc = textures.redDoor.image;
  const croppedRedDoor = canvasTexture(redSrc.width, redSrc.height, (ctx, w, h) => {
    ctx.drawImage(redSrc, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (data[(y * w + x) * 4 + 3] > 32) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 > x0 + 20 && y1 > y0 + 20) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(redSrc, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, w, h);
    }
  });
  // Seat red door cleanly inside the real painted mahogany archway (z=-16.1m):
  // door & dark-walnut jambs sit at z=-16.22m, wide sealing bulkhead sits behind at z=-16.48m
  // so 100% of the corridor's real painted mahogany molding stays visible with ZERO seams or leaks!
  const doorCenterX = 0.02;
  const doorW = 2.02;
  const doorH = 3.16;
  const doorZ = -16.22;
  const doorFloorY = -0.14;
  const endHinge = new THREE.Group();
  endHinge.position.set(doorCenterX - doorW / 2, doorFloorY, doorZ);
  props.add(endHinge);
  const endMaterial = createNoirPropMaterial(croppedRedDoor, { tint: '#BD786E', rimStrength: 0.24, fogDensity: 0.002 });
  const redDoor = placePlane(endHinge, endMaterial, doorW, doorH, doorW / 2, doorH / 2);
  redDoor.userData.action = 'crimson';
  // Solid 3D Dark Mahogany Bulkhead Seal (behind painted arch) + Architectural Casing + Brass Sill
  const endFrameGroup = new THREE.Group();
  const bulkheadMat = new THREE.MeshBasicMaterial({ color: '#180D0B' });
  const jambMat = new THREE.MeshBasicMaterial({ color: '#271310' });
  const brassSillMat = new THREE.MeshBasicMaterial({ color: '#7A5B31' });
  const jambW = 0.24;
  // Wide opaque bulkhead wings seated BEHIND the painted arch (z=-16.48m) so exterior never leaks
  const wingW = 3.8;
  const leftBulk = new THREE.Mesh(new THREE.BoxGeometry(wingW, 7.2, 0.20), bulkheadMat);
  leftBulk.position.set(doorCenterX - doorW / 2 - wingW * 0.5 + 0.04, 2.2, doorZ - 0.26);
  const rightBulk = new THREE.Mesh(new THREE.BoxGeometry(wingW, 7.2, 0.20), bulkheadMat);
  rightBulk.position.set(doorCenterX + doorW / 2 + wingW * 0.5 - 0.04, 2.2, doorZ - 0.26);
  const topBulk = new THREE.Mesh(new THREE.BoxGeometry(doorW + wingW * 2, 3.0, 0.20), bulkheadMat);
  topBulk.position.set(doorCenterX, doorFloorY + doorH + 1.48, doorZ - 0.26);
  const floorApron = new THREE.Mesh(new THREE.BoxGeometry(doorW + wingW * 2, 1.8, 0.30), bulkheadMat);
  floorApron.position.set(doorCenterX, doorFloorY - 0.90, doorZ - 0.16);
  // Crisp Art Deco mahogany jambs, lintel & brass sill flush inside the arch and onto the carpet
  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, doorH + 0.24, 0.24), jambMat);
  leftJamb.position.set(doorCenterX - doorW / 2 - jambW * 0.42, doorFloorY + doorH * 0.5 + 0.06, doorZ - 0.04);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, doorH + 0.24, 0.24), jambMat);
  rightJamb.position.set(doorCenterX + doorW / 2 + jambW * 0.42, doorFloorY + doorH * 0.5 + 0.06, doorZ - 0.04);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + jambW * 2.1, 0.28, 0.26), jambMat);
  lintel.position.set(doorCenterX, doorFloorY + doorH + 0.10, doorZ - 0.04);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + jambW * 1.6, 0.08, 0.36), brassSillMat);
  sill.position.set(doorCenterX, doorFloorY + 0.03, doorZ + 0.05);
  endFrameGroup.add(leftBulk, rightBulk, topBulk, floorApron, leftJamb, rightJamb, lintel, sill);
  props.add(endFrameGroup);
  // Warm crimson-amber threshold & vertical door-seam light slits (Chapter I P0-4 standard!)
  const seamTex = canvasTexture(64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(215,62,72,0)');
    g.addColorStop(0.5, 'rgba(255,148,96,0.95)');
    g.addColorStop(1, 'rgba(215,62,72,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const endSeamMat = new THREE.MeshBasicMaterial({
    map: seamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45,
  });
  const endSeam = placePlane(props, endSeamMat, 0.18, doorH * 0.96, doorCenterX + doorW * 0.49, doorFloorY + doorH * 0.5, doorZ + 0.05);
  endSeam.renderOrder = 5;
  const endFloorSlit = placePlane(props, endSeamMat.clone(), doorW * 1.02, 0.22, doorCenterX, doorFloorY + 0.07, doorZ + 0.14);
  endFloorSlit.rotation.x = -Math.PI / 2;
  endFloorSlit.renderOrder = 5;
  // ACT II Darkness Easter Egg: faint amber Watcher eyes down the dark corridor when torch is turned OFF!
  const eyesTex = canvasTexture(256, 64, (ctx, w, h) => {
    for (const ex of [w * 0.38, w * 0.62]) {
      const g = ctx.createRadialGradient(ex, h * 0.5, 1, ex, h * 0.5, 16);
      g.addColorStop(0, 'rgba(255,214,132,0.95)');
      g.addColorStop(0.45, 'rgba(218,128,58,0.45)');
      g.addColorStop(1, 'rgba(218,128,58,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ex, h * 0.5, 16, 0, Math.PI * 2); ctx.fill();
    }
  });
  const watcherEyesMat = new THREE.MeshBasicMaterial({
    map: eyesTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
  });
  const watcherEyes = placePlane(props, watcherEyesMat, 0.40, 0.095, doorCenterX, pack.eyeOffsetY - 0.16, doorZ + 3.2);
  watcherEyes.renderOrder = 5;
  // Tightened recess UV rect paired with vDepth > 17.5 guard in spatial_v4.js so carpet & side walls NEVER clip!
  const doorUv = new THREE.Vector4(0.468, 0.428, 0.536, 0.610);
  const darkness = new THREE.MeshBasicMaterial({ color: '#010102', side: THREE.DoubleSide });
  const endBacking = placePlane(props, darkness, 8.8, 7.6, doorCenterX, 1.9, doorZ - 0.22);
  const beacon = placePlane(props, createLampGlowMaterial('#C13144', 0.44),
    1.12, 0.48, doorCenterX, doorFloorY + doorH + 0.14, doorZ + 0.14);
  const sconceHalos = [0.055, 0.14, 0.21, 0.27, 0.32].map((v, idx) => {
    const d = Math.max(2.2, plateDepth(pack, 0.50, v) - 0.14);
    const pos = pointOnPlate(pack, 0.50, v, d);
    const sz = lerp(0.95, 0.48, idx / 4);
    const mat = createLampGlowMaterial('#E5B567', 0.22);
    const halo = placePlane(props, mat, sz, sz * 0.62, pos.x, pos.y - 0.05, pos.z);
    halo.renderOrder = 2;
    halo.userData.action = 'sconce';
    return { halo, mat, z: pos.z, phase: idx * 0.9 };
  });
  const sideBounds = new THREE.Vector4(sideFloor, sideFloor + sideHeight, -8.5 - sideWidth / 2, -8.5 + sideWidth / 2);
  const beaconPosition = new THREE.Vector3(doorCenterX, doorFloorY + doorH * 0.52, doorZ + 0.12);

  const aimRay = new THREE.Raycaster();
  const aimDir = new THREE.Vector3(0, 0, -1);
  const flashPos = new THREE.Vector3();
  const viewRight = new THREE.Vector3();
  const desiredAim = new THREE.Vector3();
  const aimToDoor = new THREE.Vector3();
  const targetDirection = new THREE.Vector3();
  let aimAge = Infinity;
  let mode = 'act2';
  let blackout = false;
  let manualLightsOff = false;
  let enterAge = 0;
  let blackoutAge = 0;
  let flashlight = false;
  const discoveredClues = new Set();
  const cluePositions = [
    new THREE.Vector3(sideX, 1.38, -7.1),
    new THREE.Vector3(sideX, 1.38, -8.9),
    new THREE.Vector3(sideX, 1.38, -12.8),
  ];
  let flashLevel = 0;
  let redLens = false;
  let redLevel = 0;
  let tunnel = 0;
  let opening = null;
  let swing = 0;
  let doorProgress = 0;
  let preview = 0;
  let initialSwing = 0;
  let context;
  let debug = 0;
  let darkStareAge = 0;
  let watcherLogged = false;
  let compartmentUnlocked = false;
  let latchSoundFired = false;
  let hingeSoundFired = false;

  function setMode(next) {
    mode = next;
    compartmentUnlocked = false;
    opening = null;
    swing = 0;
    doorProgress = preview = initialSwing = 0;
    blackout = next === 'act4';
    manualLightsOff = false;
    enterAge = 0;
    blackoutAge = 0;
    flashlight = false;
    discoveredClues.clear();
    flashLevel = 0;
    redLens = false;
    redLevel = 0;
    tunnel = next === 'act4' ? 0.85 : 0;
    sideHinge.rotation.y = 0;
    endHinge.rotation.y = 0;
    aimAge = Infinity;
    darkStareAge = 0;
    watcherLogged = false;
  }

  function startOpening(door) {
    if (opening || door !== (mode === 'act4' ? 'crimson' : 'compartment')) return false;
    opening = door;
    initialSwing = doorProgress;
    swing = 0;
    context?.onDoorHinge();
    return true;
  }

  function previewCrimsonDoor(amount) {
    if (mode === 'act4' && !opening) preview = clamp(amount, 0, 0.81);
  }

  function getInteractiveHits(raycaster) {
    if (debug || opening) return [];
    const sconceMeshes = mode === 'act2' ? sconceHalos.map((s) => s.halo) : [];
    const targets = mode === 'act4' ? [redDoor] : [sideDoor, ...sconceMeshes];
    const hits = pickProps(raycaster, targets);
    if (!hits.length) return [];
    if (hits[0].id === 'sconce') return [hits[0]];
    // Reject hits on the opposite side of an opaque wall (intersect front mesh only for silky 60fps picking!)
    const wall = raycaster.intersectObjects([front])[0];
    return wall && wall.distance + 0.29 < hits[0].distance ? [] : hits;
  }

  return {
    threshold:throughDoor(sideBacking,sideHinge,1.50,new THREE.Vector3(1,0,0),on=>{
      latchSoundFired = false;
      hingeSoundFired = false;
      surfaces.setUniforms({
        uSideDoorCutout: on ? 1 : 0,
        uSideDoorBounds: sideBounds,
        uSideDoorOpen: 0,
      });
      sideDoor.visible = true;
      sideDoorMat.uniforms.uOpacity.value = on ? 1 : 0;
      doorEdgeMat.opacity = on ? 1 : 0;
      doorBackMat.opacity = on ? 1 : 0;
      sideDoorMat.uniforms.uCabinGlow.value = 0;
      strikePlate.visible = on;
      latchBolt.visible = on;
      latchBolt.position.z = -sideLeafWidth - 0.010;
      latchGleam.visible = on;
      latchGleam.material.uniforms.uOpacity.value = 0;
      jambGroup.visible = on;
      alcoveGroup.visible = on;
      sideBacking.visible = on;
      compartmentLabel.visible = false;
      sidePortalGlow.visible = false;
      sideFloorSlit.visible = on;
      sideFloorSlitMat.opacity = 0;
      keyholeGlow.visible = on;
      keyholeGlow.material.uniforms.uOpacity.value = on ? 0.34 : 0;
      doorwayDust.mesh.visible = on;
      doorwayDust.material.uniforms.uOpenAmount.value = 0;
      sideDoorRays.forEach((rm) => { rm.uniforms.uStrength.value = 0; });
    }, {
      swingStart: 0.06,
      swingEnd: 0.72,
      pushStart: 0.16,
      pushEnd: 1.00,
      alignEnd: 0.85,
      stageDist: 1.88,
      stageShift: new THREE.Vector3(0, 0.02, 0.0),
      targetOffset: 1.24,
      noirDissolve: true,
      portalAspect: (sideWidth + 0.16) / (sideHeight + 0.16),
      renderOrder: 2,
      onStep(t, turnAmount, push) {
        if (!latchSoundFired && t >= 0.04) {
          latchSoundFired = true;
          context?.onLatchClick?.();
        }
        if (!hingeSoundFired && t >= 0.10) {
          hingeSoundFired = true;
          context?.onDoorHinge?.();
        }
        // Beat 1 (0.02..0.16): Brass latch gleam pulses & physical brass bolt retracts flush inside the door strike edge!
        const leverDip = Math.sin(clamp((t - 0.02) / 0.15, 0, 1) * Math.PI);
        latchGleam.material.uniforms.uOpacity.value = leverDip * 0.55;
        latchBolt.position.z = -sideLeafWidth - lerp(0.010, 0.001, smoothstep(t, 0.03, 0.15));
        sideFloorSlitMat.opacity = 0.22 * (1 - smoothstep(t, 0.28, 0.50));
        keyholeGlow.material.uniforms.uOpacity.value = (0.28 + leverDip * 0.32) * (1 - smoothstep(t, 0.16, 0.30));
        // Beat 2 (0.10..0.60): Clean warm amber spill + doorway dust motes (ZERO clipping cone rays!)
        const rayEnvelope = smoothstep(turnAmount, 0.04, 0.45) * (1 - smoothstep(t, 0.54, 0.78));
        const spill = smoothstep(turnAmount, 0.02, 0.58) * (1 - smoothstep(push, 0.72, 0.96));
        const fadeFlash = flashLevel * (1 - smoothstep(t, 0.12, 0.46));
        surfaces.setUniforms({
          uSideDoorOpen: spill * 1.05,
          uFlashOn: fadeFlash,
        });
        flashConeMat.uniforms.uStrength.value = clamp(fadeFlash * 0.58, 0, 1.15);
        flashDust.material.uniforms.uFlashOn.value = fadeFlash;
        doorwayDust.mesh.visible = rayEnvelope > 0.01;
        doorwayDust.material.uniforms.uTime.value = t * 2.4;
        doorwayDust.material.uniforms.uOpenAmount.value = rayEnvelope * 0.88;
        const doorFade = 1 - smoothstep(t, 0.72, 0.96);
        sideDoorMat.uniforms.uOpacity.value = doorFade;
        doorEdgeMat.opacity = doorFade;
        doorBackMat.opacity = doorFade;
        strikePlate.visible = doorFade > 0.05;
        latchBolt.visible = doorFade > 0.05;
        sideDoorMat.uniforms.uFlashOn.value = fadeFlash;
        sideDoorMat.uniforms.uCabinGlow.value = smoothstep(turnAmount, 0.02, 0.55) * 0.42;
        doorWarmLight.intensity = (0.45 + spill * 0.85) * doorFade;
      },
    }),
    ...surfaces, setMode, getInteractiveHits, previewCrimsonDoor,
    doorwayCenter() { return (mode === 'act4' ? endBacking : sidePortalGlow).getWorldPosition(new THREE.Vector3()); },
    get metrics() {
      return {
        mode, blackout, flashlight, redLens, opening, compartmentUnlocked,
        doorAngle: doorProgress * SWING, tunnel, cluesFound: discoveredClues.size,
      };
    },
    setDebugMode(value) { debug = value; surfaces.setDebugMode(value); props.visible = !value; exterior.world.visible = !value; },
    unlockCompartmentDoor() {
      compartmentUnlocked = true; context?.onEnterCompartment(); return true;
    },
    openCompartmentDoor() { return startOpening('compartment'); },
    openCrimsonEndDoor() { return startOpening('crimson'); },
    handleClick(hit) {
      if (hit?.id === 'sconce' && mode === 'act2') {
        manualLightsOff = !manualLightsOff;
        if (blackout !== manualLightsOff) flashlight = true;
        context?.onLamp(blackout === manualLightsOff);
        return true;
      }
      if (hit?.id === 'compartment' && mode === 'act2' && !compartmentUnlocked && context?.onRequestCompartmentLock) {
        return context.onRequestCompartmentLock();
      }
      if (!hit && mode === 'act2' && flashLevel > 0.45 && context?.onCorridorPhoto) {
        return context.onCorridorPhoto(discoveredClues.size, redLens);
      }
      if (hit?.id === 'compartment') { context?.onEnterCompartment(); return true; }
      return hit && startOpening(hit.id);
    },
    getHotspots() {
      if (mode === 'act4') return [{ id: 'crimson', label: 'Terminus Door', pos: beaconPosition }];
      return [
        { id: 'sconce', label: 'Carriage Lights', pos: sconceHalos[1].halo.position },
        { id: 'compartment', label: 'Pullman Lock No. 0', pos: new THREE.Vector3(sideX + 0.06, sideFloor + 1.15, -8.5) },
      ];
    },
    toggleFlashlight() { flashlight = !flashlight; return flashlight; },
    toggleRedLens() { redLens = !redLens; return redLens; },
    update(dt, ctx) {
      context = ctx;
      const { pAct: p, pointer, worldTime: time, storm } = ctx;
      const end = mode === 'act4';
      enterAge += dt;
      // Dramatic Noir Entry Beat: warm carriage lamps glow for 1.5s upon arrival, then flicker & suddenly die out!
      const timedOut = !ctx.isScreenshot && enterAge >= 2.25;
      const shouldBlackout = !end && (p >= 0.24 || timedOut);
      if (!end && !blackout && shouldBlackout) {
        blackout = true;
        manualLightsOff = false;
        blackoutAge = 0;
        flashlight = true;
        ctx.onBlackout();
      }
      if (!end && blackout && p < 0.05 && ctx.isScreenshot) {
        blackout = false;
        flashlight = false;
      }
      blackoutAge += dt;

      const shoulder = smoothstep(p, 0.13, 0.49);
      const shoulderPass = Math.sin(shoulder * Math.PI);
      const approach = smoothstep(p, 0.25, 0.88);
      const portalPush = opening ? smoothstep(swing, 0.18, 0.96) : 0;
      const advance = end
        ? lerp(3.8, -doorZ - 5.2, p) + portalPush * 5.2
        : lerp(0.56, 6.28, smoothstep(p, 0, 0.43)) + smoothstep(p, 0.43, 1) * 1.48 + portalPush * 0.43;
      // Weave past the detective's left shoulder, then step slightly right near handrail to frame Compartment No. 0 cleanly!
      const weave = -smoothstep(p, 0.14, 0.32) * (0.47 - 0.68 * smoothstep(p, 0.44, 0.84)) - (opening === 'compartment' ? portalPush * 0.78 : 0);
      const y = end
        ? lerp(pack.eyeOffsetY - 0.04, pack.eyeOffsetY - 0.22, p)
        : lerp(pack.eyeOffsetY - 0.075, pack.eyeOffsetY - 0.11, shoulder);
      camera.position.set((end ? 0 : weave) + pointer.x * 0.085, y + pointer.y * 0.038, -advance);
      const lookToDoor = end ? 0 : Math.min(1, smoothstep(p, 0.54, 0.89) + (opening === 'compartment' ? portalPush * 0.6 : 0));
      const doorYaw = -lookToDoor * (opening === 'compartment' ? 3.5 : 2.8);
      camera.lookAt(pointer.x * (end ? 0.14 : 0.16) + doorYaw, y - 0.04 + pointer.y * 0.055,
        camera.position.z - (end ? 5.8 : lerp(5.2, 2.2, lookToDoor)));
      if (!end) {
        const target = new THREE.Vector3(sideX, sideFloor + 1.24, -8.5);
        target.z -= pointer.x * 0.12;
        target.y += pointer.y * 0.065;
        const rot = camera.quaternion.clone();
        camera.lookAt(target);
        camera.quaternion.slerp(rot, 1 - lookToDoor);
      }
      camera.updateMatrixWorld();

      if (opening) {
        const previous = swing;
        swing = Math.min(swing + dt, 1.05);
        doorProgress = lerp(initialSwing, 1, smoothstep(swing, 0, 0.86));
        if (previous < 0.94 && swing >= 0.94) {
          if (end) ctx.onEnterLoop();
          else ctx.onEnterCompartment();
        }
      } else doorProgress = damp(doorProgress, preview, 14, dt);
      sideHinge.rotation.y = end ? 0 : -SWING * doorProgress;
      endHinge.rotation.y = end ? SWING * doorProgress * (1 - ctx.sealClosure) : 0;

      if (flashlight || flashLevel > 0.02) {
        aimAge += dt;
        aimRay.setFromCamera(pointer, camera);
        flashPos.copy(camera.position).addScaledVector(aimRay.ray.direction, 0.24);
        viewRight.setFromMatrixColumn(camera.matrixWorld, 0);
        flashPos.addScaledVector(viewRight, 0.14);
        flashPos.y -= 0.12;
        if (aimAge >= 1 / 28) {
          aimAge = 0;
          const hit = aimRay.intersectObjects([front, fill])[0];
          if (hit) desiredAim.copy(hit.point);
          else aimRay.ray.at(12, desiredAim);
        }
        aimDir.lerp(targetDirection.subVectors(desiredAim, flashPos).normalize(), 1 - Math.exp(-13 * dt)).normalize();
      }
      flashLevel = damp(flashLevel, flashlight ? 1.9 : 0, 13, dt);
      redLevel = damp(redLevel, redLens ? 1 : 0, 11, dt);
      tunnel = damp(tunnel, end ? smoothstep(p, -0.12, 0.34) : 0, 4.2, dt);
      exterior.world.visible = !debug && !(end && tunnel > 0.70);
      exterior.update(ctx, tunnel);
      // Pre-outage electrical sputter (1.45s..2.25s: lights flicker on/off before dying!) + post-outage dying filament
      let preSputter = 1.0;
      if (!end && !blackout && !ctx.isScreenshot && enterAge > 1.45 && enterAge < 2.25) {
        const f = enterAge - 1.45;
        preSputter = (f > 0.06 && f < 0.16) || (f > 0.28 && f < 0.36) || (f > 0.50 && f < 0.64) || (f > 0.72) ? 0.12 : 0.86;
      }
      const flicker = blackoutAge < 0.52 ? (Math.sin(blackoutAge * 68) > 0.08 ? 0.68 : 0.10) *
        (1 - smoothstep(blackoutAge, 0.14, 0.52)) : 0;
      const lightsOut = blackout !== manualLightsOff;
      const ceiling = end ? 0.82 : (lightsOut ? 0.075 + flicker : 0.82 * preSputter);
      // Track hidden oxblood clue discovery when flashlight sweeps across each compartment door
      if (!end && flashLevel > 0.45) {
        cluePositions.forEach((cp, idx) => {
          if (discoveredClues.has(idx)) return;
          aimToDoor.copy(cp).sub(flashPos);
          const dist = aimToDoor.length();
          if (dist < 10.5 && aimDir.dot(aimToDoor.normalize()) > 0.993) {
            discoveredClues.add(idx);
            context?.onClueFound(idx + 1, discoveredClues.size);
          }
        });
      }
      const sweep = viaductPostZ(time);
      const coatDistance = mod(foot.z - sweep + 6.5, 13) - 6.5;
      const coatPillarCut = 1 - 0.68 * Math.exp(-Math.pow((coatDistance - 1.15) * 2.4, 2));
      detective.visible = !end && advance < 5.18;
      bootShadow.visible = !end;
      detective.position.y = foot.y + detH * 0.5 + Math.sin(time * 1.38) * 0.005;
      detective.material.uniforms.uLightLevel.value = ceiling * 0.42 + 0.06;
      detective.material.uniforms.uLightning.value = storm.bounce;
      detective.material.uniforms.uSweepGlow.value = Math.exp(-coatDistance * coatDistance * 0.62) * coatPillarCut * (1 - tunnel) * 0.92;
      if (fgArch) {
        const archFade = 1 - smoothstep(advance, 0.85, 1.85);
        fgArch.visible = !end && archFade > 0.02;
        // Pronounced Chapter I L0 stereo foreground archway counter-shift!
        fgArch.position.x = pointer.x * -0.26;
        fgArch.position.y = pack.eyeOffsetY - 0.12 - pointer.y * 0.07;
        fgArch.material.uniforms.uOpacity.value = archFade;
        fgArch.material.uniforms.uLightLevel.value = 0.28 + ceiling * 0.60;
        fgArch.material.uniforms.uLightning.value = storm.bounce;
      }
      // Update 3D Volumetric Flashlight Dust Cone + Cone-Lit Suspended Dust Motes (tracks aimDir & Red Lens!)
      const coneVis = !end && flashLevel > 0.04;
      flashCone.visible = coneVis;
      flashDust.mesh.visible = coneVis;
      if (coneVis) {
        flashCone.position.copy(flashPos);
        flashCone.lookAt(flashPos.clone().add(aimDir));
        flashConeMat.uniforms.uTime.value = time;
        flashConeMat.uniforms.uStrength.value = clamp(flashLevel * 0.58, 0, 1.15);
        flashConeMat.uniforms.uColor.value.setRGB(
          lerp(0.95, 1.0, redLevel),
          lerp(0.84, 0.24, redLevel),
          lerp(0.61, 0.29, redLevel),
        );
        flashDust.material.uniforms.uTime.value = time;
        flashDust.material.uniforms.uFlashOn.value = flashLevel;
        flashDust.material.uniforms.uRedLens.value = redLevel;
        flashDust.material.uniforms.uFlashPos.value.copy(flashPos);
        flashDust.material.uniforms.uFlashDir.value.copy(aimDir);
      }
      redDoor.visible = end;
      endFrameGroup.visible = end;
      endSeam.visible = end;
      endFloorSlit.visible = end;
      const seamPulse = 0.42 + 0.14 * Math.sin(time * 2.2) + doorProgress * 0.55;
      endSeamMat.opacity = end ? seamPulse * (1 - ctx.sealClosure) : 0;
      endFloorSlit.material.opacity = end ? seamPulse * 0.72 * (1 - ctx.sealClosure) : 0;
      // Dark Corridor Watcher Eyes Easter Egg (when blackout & flashlight is switched OFF!)
      const darkWithoutTorch = !end && lightsOut && !flashlight;
      if (darkWithoutTorch) {
        darkStareAge += dt;
        if (darkStareAge > 1.65 && !watcherLogged) {
          watcherLogged = true;
          context?.onWatcherSeen?.();
        }
      } else {
        darkStareAge = 0;
      }
      const blink = (time % 4.1) > 3.96 ? 0.10 : 1.0;
      watcherEyesMat.opacity = damp(watcherEyesMat.opacity, darkWithoutTorch ? 0.92 * blink : 0, 7, dt);
      watcherEyes.visible = watcherEyesMat.opacity > 0.02;
      const sideOpenAmt = opening === 'compartment' ? smoothstep(doorProgress, 0.02, 0.65) : 0;
      const doorApproachFade = !end ? smoothstep(p, 0.50, 0.74) : 0;
      const showSide3D = !end && (opening === 'compartment' || doorProgress > 0.01 || doorApproachFade > 0.02);
      sideDoor.visible = !end && showSide3D;
      strikePlate.visible = !end && sideOpenAmt > 0.01;
      latchBolt.visible = !end && sideOpenAmt > 0.01;
      // Seamless painted corridor at entry (p < 0.50), fading smoothly into flashlight-lit 3D thick walnut "0" door!
      const doorOp = opening === 'compartment' ? 1 : doorApproachFade;
      sideDoorMat.uniforms.uOpacity.value = doorOp;
      doorEdgeMat.opacity = doorOp;
      doorBackMat.opacity = doorOp;
      sideDoorMat.uniforms.uCeiling.value = ceiling;
      sideDoorMat.uniforms.uFlashOn.value = flashLevel;
      sideDoorMat.uniforms.uRedLens.value = redLevel;
      sideDoorMat.uniforms.uFlashPos.value.copy(flashPos);
      sideDoorMat.uniforms.uFlashDir.value.copy(aimDir);
      sideDoorMat.uniforms.uCabinGlow.value = sideOpenAmt * 0.82;
      sideDoorMat.uniforms.uLightning.value = storm.bounce * (1 - tunnel);
      latchGleam.visible = false;
      jambGroup.visible = !end && (opening === 'compartment' || doorApproachFade > 0.25);
      alcoveGroup.visible = !end && sideOpenAmt > 0.01;
      compartmentLabel.getWorldPosition(aimToDoor).sub(flashPos);
      const beamAlignment = aimDir.dot(aimToDoor.normalize());
      const beamOnDoor = flashLevel * smoothstep(beamAlignment, 0.925, 0.990);
      // Restrained golden keyhole & under-door sill teaser before opening (zero neon bars!)
      const teaserPulse = 0.72 + 0.28 * Math.sin(time * 2.4);
      keyholeGlow.visible = !end && doorApproachFade > 0.25;
      keyholeGlow.material.uniforms.uTime.value = time;
      keyholeGlow.material.uniforms.uOpacity.value = doorApproachFade * 0.34 * teaserPulse;
      sideFloorSlit.visible = !end && doorApproachFade > 0.20;
      sideFloorSlitMat.opacity = doorApproachFade * 0.24 * teaserPulse;
      compartmentLabel.visible = !end && beamOnDoor > 0.10;
      labelMaterial.uniforms.uOpacity.value = smoothstep(beamOnDoor, 0.10, 1.46);
      labelMaterial.uniforms.uLightLevel.value = 0.83 + redLevel * 0.32;
      sideBacking.visible = sideOpenAmt > 0.01;
      sidePortalGlow.visible = false;
      sideDoorRays.forEach((rm, idx) => {
        rm.uniforms.uTime.value = time + idx * 0.9;
        rm.uniforms.uBaseAlpha.value = idx === 1 ? 0.08 : 0.05;
        rm.uniforms.uStrength.value = sideOpenAmt * 0.75;
      });
      doorwayDust.mesh.visible = !end && sideOpenAmt > 0.02;
      if (doorwayDust.mesh.visible) {
        doorwayDust.material.uniforms.uTime.value = time;
        doorwayDust.material.uniforms.uOpenAmount.value = sideOpenAmt * 0.92;
      }
      endBacking.visible = end;
      beacon.visible = end;
      beacon.material.uniforms.uTime.value = time;
      beacon.material.uniforms.uOpacity.value = (0.28 + 0.09 * Math.sin(time * 2.1)) * (1 - smoothstep(swing, 0, 0.7));
      const blackoutZ = end ? lerp(1.2, doorZ - 0.5, smoothstep(p, 0.03, 0.98)) : 2;
      sconceHalos.forEach(({ halo, mat, z, phase }) => {
        const alive = end ? (1 - smoothstep(z, blackoutZ - 1.6, blackoutZ + 1.0)) : ceiling;
        halo.visible = alive > 0.03;
        mat.uniforms.uTime.value = time + phase;
        mat.uniforms.uOpacity.value = 0.22 * alive;
      });
      endMaterial.uniforms.uLightLevel.value = 0.44 + 0.34 * smoothstep(p, 0.12, 0.88);
      surfaces.setUniforms({
        uTime: time, uWorldTime: time, uCeilingLights: ceiling, uLightning: storm.bounce * (1 - tunnel),
        uBlackoutZ: blackoutZ,
        uRedBeacon: end ? 0.96 * (1 - smoothstep(doorProgress, 0.1, 0.9)) : 0, uRedBeaconPos: beaconPosition,
        uDoorUvRect: doorUv, uDoorCutout: end ? 1 : 0,
        uSideDoorBounds: sideBounds, uSideDoorCutout: sideBacking.visible ? 1 : 0,
        uSideDoorOpen: sideOpenAmt, uSideDoorPos: sideDoorPos,
        uSweepZ: sweep, uSweepStrength: lerp(0.62, 0.12, tunnel),
        uDetectivePos: foot, uDetectiveVisible: end ? 0 : 1,
        uFlashOn: flashLevel, uRedLens: redLevel, uFlashPos: flashPos, uFlashDir: aimDir,
      });
      const doorFocusDist = Math.max(1.15, camera.position.distanceTo(sideDoorMid));
      return end
        ? { focusDist: lerp(6.8, Math.max(2.6, camera.position.z - doorZ), smoothstep(p, 0.08, 0.72)),
            focusRange: lerp(4.8, 3.0, approach), strength: 0.78, bokehRadius: 9.2, opticBlur: portalPush * 0.45 }
        : { // Razor-sharp focus on 1.84m detective at entry (5.05m), smoothly racks to aisle during shoulder-pass,
            // then locks directly onto Compartment No. 0 door plaque & brass lever so close approach stays tack-sharp!
            focusDist: lerp(5.05, lerp(10.5, doorFocusDist, lookToDoor), smoothstep(p, 0.06, 0.34)),
            focusRange: lerp(5.4, lerp(2.8, 4.6, lookToDoor), shoulderPass + lookToDoor * 0.5),
            strength: lerp(0.42 + shoulderPass * 0.32, 0.18, lookToDoor),
            bokehRadius: lerp(5.0 + shoulderPass * 5.0, 3.2, lookToDoor),
            opticBlur: portalPush * 0.38 };
    },
  };
}
