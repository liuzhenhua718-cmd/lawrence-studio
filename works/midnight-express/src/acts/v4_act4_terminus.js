import { throughDoor } from '../core/cuts.js';
import * as THREE from '../../vendor/three.module.js';
import { createFlashlightConeMaterial, createLampGlowMaterial, createNoirPropMaterial, createSparkBurstField, createSteamMaterial, createTimeMotesField } from '../core/fx_v4.js';
import {
  canvasTexture, clamp, createSpatialSurfaces, damp, ink, lerp, pickProps, placePlane, smoothstep,
} from './v4_shared.js';

const SWING = 1.82;

/**
 * ACT IV — THE TERMINUS VAULT (Dedicated 2K Google Flow Dark Deco Climax + Real Metric Depth!)
 * Features:
 *  - Monumental 2K fluted mahogany & blackened-bronze vestibule (zero primitive box seams!)
 *  - Hyper-detailed 2K crimson-lacquer & blackened-bronze swinging vault door seated flush in aperture
 *  - Interactive 3D Mechanical Brass Pressure Wheel + 3 Heavy Art Deco Deadbolts (click/drag to unseal!)
 *  - Volumetric drifting steam, pulsing crimson alarm sconce, blazing door-seam light & temporal breach rush!
 */
export async function buildAct4Terminus({ spatialPack: pack, textures }) {
  // cutoutPortal: false keeps 100% of the 2K fluted mahogany & bronze arch intact (zero SegFormer holes!).
  // Only the exact rectangular vault aperture (uDoorUvRect + uDoorCutout = 2.0) opens cleanly behind the door!
  const surfaces = createSpatialSurfaces(pack, 1, { cutoutPortal: false, useNormals: false, ambientDarken: 0.04 });
  // Continuous 2K terminus vault mesh needs no duplicate bg-fill layer (eliminates fluted-wall Z-fighting!)
  surfaces.fill.visible = false;
  const { scene, camera } = surfaces;
  scene.background = ink;
  const props = new THREE.Group();
  scene.add(props);

  const dw = pack.camMeta.doorway_3d || { center_x_m: 0, z_m: -6.8, width_m: 1.9, height_m: 3.1, floor_y_m: 0.0 };
  const uvArr = dw.uv_rect || [0.437, 0.332, 0.563, 0.754];
  const doorUv = new THREE.Vector4(uvArr[0] + 0.002, uvArr[1] + 0.002, uvArr[2] - 0.002, uvArr[3] - 0.002);
  const doorW = dw.width_m * 1.04;
  const doorH = dw.height_m * 1.03;
  const doorZ = dw.z_m - 0.04;
  const doorFloorY = dw.floor_y_m - 0.02;

  // Tight-crop the 2K crimson-bronze terminus vault door panel so it sits 100% flush inside the bronze archway!
  const srcImg = (textures.terminusDoor || textures.redDoor).image;
  const croppedDoorTex = canvasTexture(srcImg.width, srcImg.height, (ctx, w, h) => {
    ctx.drawImage(srcImg, 0, 0);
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
      ctx.drawImage(srcImg, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, w, h);
    }
  });

  // Real 3D Hinge Pivot + Hyper-Detailed 2K Terminus Vault Door Panel
  const doorHinge = new THREE.Group();
  doorHinge.position.set(dw.center_x_m - doorW * 0.5, doorFloorY, doorZ);
  props.add(doorHinge);

  const doorMat = createNoirPropMaterial(croppedDoorTex, { tint: '#E2CBC0', rimStrength: 0.34, fogDensity: 0.002 });
  const doorMesh = placePlane(doorHinge, doorMat, doorW, doorH, doorW * 0.5, doorH * 0.5, 0);
  doorMesh.userData.action = 'crimson';
  doorMesh.renderOrder = 2;

  // Real 3D Mechanical Brushed-Brass Bulkhead Pressure Wheel & 3 Heavy Deadbolt Locks mounted directly on the door!
  const brassMat = new THREE.MeshStandardMaterial({ color: '#C8A05B', metalness: 0.86, roughness: 0.28 });
  const darkBronzeMat = new THREE.MeshStandardMaterial({ color: '#3F2A1A', metalness: 0.72, roughness: 0.42 });
  const boltGlowMat = new THREE.MeshBasicMaterial({ color: '#E84A54' });
  const boltLitMat = new THREE.MeshBasicMaterial({ color: '#FFD992' });

  const keyLight = new THREE.PointLight('#FF5A48', 3.2, 9.5, 1.7);
  keyLight.position.set(dw.center_x_m, doorFloorY + doorH + 0.55, doorZ + 1.45);
  const rimLight = new THREE.PointLight('#FFCE88', 2.0, 5.8, 1.9);
  rimLight.position.set(dw.center_x_m + 0.7, doorFloorY + doorH * 0.55, doorZ + 1.2);
  props.add(keyLight, rimLight, new THREE.AmbientLight('#241216', 0.42));

  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(doorW * 0.5, doorH * 0.43, 0.052);
  wheelGroup.scale.setScalar(0.84);
  doorHinge.add(wheelGroup);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 16, 48), brassMat);
  wheelRim.userData.action = 'wheel';
  wheelGroup.add(wheelRim);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.06, 24), darkBronzeMat);
  wheelHub.rotation.x = Math.PI / 2;
  wheelHub.userData.action = 'wheel';
  wheelGroup.add(wheelHub);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.46, 12), brassMat);
    spoke.rotation.z = a;
    spoke.userData.action = 'wheel';
    wheelGroup.add(spoke);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 12), brassMat);
    grip.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.04);
    grip.rotation.x = Math.PI / 2;
    grip.userData.action = 'wheel';
    wheelGroup.add(grip);
  }
  const wheelHit = placePlane(wheelGroup, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0.78, 0.78, 0, 0, 0.08);
  wheelHit.userData.action = 'wheel';

  // Exposed Art Deco Clockwork Gear Train (3 meshing planetary brass cogs counter-rotating behind/around the wheel!)
  function makeGearMesh(radius, teeth, mat) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, radius * 0.16, 10, 24), mat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.026, 16), darkBronzeMat);
    hub.rotation.x = Math.PI / 2;
    g.add(ring, hub);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.24, radius * 0.20, 0.022), mat);
      tooth.position.set(Math.cos(a) * radius * 0.96, Math.sin(a) * radius * 0.96, 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }
    return g;
  }
  const gearSpecs = [
    { x: doorW * 0.5 - 0.28, y: doorH * 0.43 + 0.22, r: 0.095, teeth: 10, ratio: -1.65 },
    { x: doorW * 0.5 + 0.28, y: doorH * 0.43 + 0.22, r: 0.095, teeth: 10, ratio: -1.65 },
    { x: doorW * 0.5, y: doorH * 0.43 - 0.31, r: 0.11, teeth: 12, ratio: 1.42 },
  ];
  const gears = gearSpecs.map((gs) => {
    const mesh = makeGearMesh(gs.r, gs.teeth, brassMat);
    mesh.position.set(gs.x, gs.y, 0.030);
    doorHinge.add(mesh);
    return { mesh, ratio: gs.ratio };
  });

  // 2 Heavy Articulated Hydraulic Brass Cross-Pistons flanking the wheel (retract inward on each turn!)
  const pistons = [-1, 1].map((side) => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.24, 12), darkBronzeMat);
    housing.rotation.z = Math.PI / 2;
    housing.position.set(doorW * 0.5 + side * 0.36, doorH * 0.26, 0.038);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 12), brassMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(doorW * 0.5 + side * 0.50, doorH * 0.26, 0.038);
    doorHinge.add(housing, rod);
    return { rod, baseX: doorW * 0.5 + side * 0.50, side };
  });

  // 3 Art Deco Mechanical Pressure Gauges with rotating needles + jewel lamps mounted on the vault frame!
  const gaugeDialTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, '#F5E6C4');
    g.addColorStop(0.82, '#C8A974');
    g.addColorStop(1, '#4A321A');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2B1B10'; ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
      ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
      ctx.stroke();
    }
  });
  const gaugeCoords = [
    [dw.center_x_m - doorW * 0.56, doorFloorY + doorH * 0.62, doorZ + 0.08],
    [dw.center_x_m + doorW * 0.56, doorFloorY + doorH * 0.62, doorZ + 0.08],
    [dw.center_x_m, doorFloorY + doorH * 0.96, doorZ + 0.08],
  ];
  const gauges = gaugeCoords.map(([gx, gy, gz], idx) => {
    const grp = new THREE.Group();
    grp.position.set(gx, gy, gz);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.015, 12, 24), brassMat);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.072, 24), new THREE.MeshBasicMaterial({ map: gaugeDialTex }));
    const needlePivot = new THREE.Group();
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.058, 0.006), new THREE.MeshBasicMaterial({ color: '#9E1B24' }));
    needle.position.y = 0.022;
    needlePivot.position.z = 0.008;
    needlePivot.add(needle);
    const lampMat = createLampGlowMaterial('#E84A54', 0.25);
    const lampGlow = placePlane(grp, lampMat, 0.26, 0.26, 0, 0, 0.015);
    lampGlow.renderOrder = 5;
    // Interactive 3D Brass Valve Wheel below Left & Right pressure gauges (Stage 1: Vent Pressure!)
    let valveWheel = null;
    let hitMesh = null;
    if (idx < 2) {
      valveWheel = new THREE.Group();
      valveWheel.position.set(0, -0.15, 0.02);
      const vRim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.010, 10, 20), brassMat);
      const vSpoke1 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8), brassMat);
      const vSpoke2 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8), brassMat);
      vSpoke2.rotation.z = Math.PI / 2;
      valveWheel.add(vRim, vSpoke1, vSpoke2);
      grp.add(valveWheel);
      hitMesh = placePlane(grp, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0.36, 0.44, 0, -0.06, 0.06);
      hitMesh.userData.action = idx === 0 ? 'valve_l' : 'valve_r';
    }
    grp.add(bezel, face, needlePivot);
    props.add(grp);
    return { group: grp, needlePivot, lampMat, valveWheel, hitMesh, val: 0, spin: 0, hover: 0 };
  });

  // Stained-Glass Centerpiece Cathedral Backlight + Stage 3 Final Breach Hitbox!
  const stainedGlowMat = createLampGlowMaterial('#FFCA70', 0.0);
  const stainedGlow = placePlane(doorHinge, stainedGlowMat, doorW * 0.44, doorH * 0.34, doorW * 0.5, doorH * 0.67, 0.022);
  stainedGlow.renderOrder = 3;
  const sealHit = placePlane(doorHinge, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), doorW * 0.46, doorH * 0.36, doorW * 0.5, doorH * 0.67, 0.06);
  sealHit.userData.action = 'seal';

  // Dual Synchronized Side-Valve Pressurized Steam Jets on the vault jambs!
  const valveSteams = [-1, 1].map((side) => {
    const m = createSteamMaterial('#EED4C0', 0.0);
    const mesh = placePlane(props, m, 1.35, 0.72, dw.center_x_m + side * (doorW * 0.54), doorFloorY + doorH * 0.46, doorZ + 0.24);
    mesh.rotation.z = side * -0.28;
    mesh.renderOrder = 6;
    return { mesh, mat: m };
  });

  // 3 Heavy Sliding Brass Deadbolt Bars (Top, Left, Right) that visibly retract with each bolt unlock!
  const boltSpecs = [
    { x: doorW * 0.5, y: doorH * 0.80, rot: Math.PI / 2, dir: [0, -0.14], id: 'bolt1' },
    { x: doorW * 0.14, y: doorH * 0.44, rot: 0, dir: [0.14, 0], id: 'bolt2' },
    { x: doorW * 0.86, y: doorH * 0.44, rot: 0, dir: [-0.14, 0], id: 'bolt3' },
  ];
  const bolts = boltSpecs.map((spec) => {
    const g = new THREE.Group();
    g.position.set(spec.x, spec.y, 0.042);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.03), darkBronzeMat);
    plate.rotation.z = spec.rot;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 14), brassMat);
    bar.rotation.z = spec.rot + Math.PI / 2;
    const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), boltGlowMat.clone());
    pip.position.z = 0.026;
    g.add(plate, bar, pip);
    const hit = placePlane(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0.36, 0.36, 0, 0, 0.05);
    hit.userData.action = 'wheel';
    doorHinge.add(g);
    return { group: g, bar, pip, dir: spec.dir, open: 0 };
  });

  // Pitch-black temporal void + blazing crimson-gold breach glow fitted strictly to the vault doorway aperture!
  const voidMat = new THREE.MeshBasicMaterial({ color: '#010102', side: THREE.DoubleSide });
  const voidPlane = placePlane(props, voidMat, doorW * 1.01, doorH * 1.01, dw.center_x_m, doorFloorY + doorH * 0.5, doorZ - 0.09);
  const breachGlowMat = createLampGlowMaterial('#FFD28A', 0.0);
  const breachGlow = placePlane(props, breachGlowMat, doorW * 1.02, doorH * 1.02, dw.center_x_m, doorFloorY + doorH * 0.52, doorZ - 0.07);
  breachGlow.renderOrder = 1;

  // Blazing vertical seam & floor threshold slit that intensify as each deadbolt snaps open!
  const seamTex = canvasTexture(64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(220,56,64,0)');
    g.addColorStop(0.5, 'rgba(255,172,110,0.96)');
    g.addColorStop(1, 'rgba(220,56,64,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const seamMat = new THREE.MeshBasicMaterial({
    map: seamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35,
  });
  const seamRight = placePlane(props, seamMat, 0.16, doorH * 0.96, dw.center_x_m + doorW * 0.5, doorFloorY + doorH * 0.5, doorZ + 0.05);
  seamRight.renderOrder = 4;
  const seamFloor = placePlane(props, seamMat.clone(), doorW * 1.04, 0.24, dw.center_x_m, doorFloorY + 0.04, doorZ + 0.14);
  seamFloor.rotation.x = -Math.PI / 2;
  seamFloor.renderOrder = 4;

  // Overhead crimson alarm beacon halo + Volumetric 3D Crimson Spotlight Cone + Golden Breach God-Ray Shafts!
  const beaconPos = new THREE.Vector3(dw.center_x_m, doorFloorY + doorH + 0.22, doorZ + 0.20);
  const beaconHalo = placePlane(props, createLampGlowMaterial('#D83444', 0.45), 1.45, 0.62, ...beaconPos);
  beaconHalo.renderOrder = 4;

  const beaconConeGeo = new THREE.ConeGeometry(1.42, 3.6, 22, 1, true);
  beaconConeGeo.translate(0, -1.8, 0);
  const beaconConeMat = createFlashlightConeMaterial('#DF424E', 0.15);
  const beaconCone = new THREE.Mesh(beaconConeGeo, beaconConeMat);
  beaconCone.position.set(dw.center_x_m, doorFloorY + doorH + 0.18, doorZ + 0.45);
  beaconCone.rotation.x = 0.14;
  beaconCone.renderOrder = 5;
  props.add(beaconCone);

  const breachRays = [-0.20, 0.0, 0.20].map((ang, idx) => {
    const rayGeo = new THREE.ConeGeometry(1.05 + idx * 0.14, 5.4, 18, 1, true);
    rayGeo.translate(0, -2.7, 0);
    rayGeo.rotateX(Math.PI / 2);
    const rm = createFlashlightConeMaterial('#F5CE82', 0.0);
    const mesh = new THREE.Mesh(rayGeo, rm);
    mesh.position.set(dw.center_x_m + ang * 0.9, doorFloorY + doorH * 0.52, doorZ - 0.08);
    mesh.rotation.y = ang;
    mesh.rotation.x = -0.06;
    mesh.renderOrder = 6;
    props.add(mesh);
    return rm;
  });

  const steamPlanes = [
    [dw.center_x_m - 0.55, doorFloorY + 0.65, doorZ + 0.65, 2.4, 1.3],
    [dw.center_x_m + 0.45, doorFloorY + 0.45, doorZ + 1.25, 2.6, 1.1],
  ].map(([x, y, z, w, h]) => placePlane(props, createSteamMaterial('#D4A6A0', 0.16), w, h, x, y, z));

  // Metallic friction micro-sparks & pressurized steam release puff on each deadbolt unlock
  const boltSparks = createSparkBurstField({ count: 72, seed: 19364 });
  doorHinge.add(boltSparks.mesh);
  const boltPuffMat = createSteamMaterial('#E8C6B4', 0.0);
  const boltPuff = placePlane(doorHinge, boltPuffMat, 0.92, 0.62, doorW * 0.5, doorH * 0.43, 0.12);
  boltPuff.renderOrder = 6;

  const breachMotes = createTimeMotesField({ count: 160, width: 3.6, height: 3.2, depthStart: doorZ + 3.2, depthEnd: doorZ - 0.2, seed: 1939 });
  props.add(breachMotes.mesh);

  const valves = [false, false]; // Stage 1: Vent Left & Right brass pressure valves first!
  const valvePuffAge = [99, 99];
  let boltsUnlocked = 0; // Stage 2: 0 -> 1 -> 2 -> 3 heavy deadbolts; Stage 3: Breach & swing open!
  let wheelAngle = 0;
  let wheelTarget = 0;
  let wheelHover = 0;
  let wheelRecoil = 0;
  let opening = false;
  let swing = 0;
  let doorProgress = 0;
  let preview = 0;
  let shakeAge = 0;
  let sparkAge = 99;
  let puffAge = 99;
  let debug = 0;
  let context;

  function reset() {
    valves[0] = valves[1] = false;
    valvePuffAge[0] = valvePuffAge[1] = 99;
    boltsUnlocked = 0;
    wheelAngle = wheelTarget = wheelRecoil = 0;
    opening = false;
    swing = doorProgress = preview = shakeAge = 0;
    sparkAge = puffAge = 99;
    boltSparks.material.uniforms.uAge.value = 99;
    boltPuffMat.uniforms.uOpacity.value = 0;
    doorHinge.rotation.y = 0;
    bolts.forEach((b) => { b.open = 0; b.pip.material.color.set('#E84A54'); });
    gauges.forEach((g) => { g.val = 0; g.spin = 0; });
  }

  function ventValve(idx) {
    if (opening || idx < 0 || idx > 1 || valves[idx]) return false;
    valves[idx] = true;
    valvePuffAge[idx] = 0;
    shakeAge = 0.38;
    sparkAge = 0;
    boltSparks.material.uniforms.uOrigin.value.set(idx === 0 ? 0.04 : doorW - 0.04, doorH * 0.56, 0.08);
    boltSparks.material.uniforms.uAge.value = 0;
    const count = (valves[0] ? 1 : 0) + (valves[1] ? 1 : 0);
    context?.onVaultValve?.(count, idx);
    return true;
  }

  function advanceBolt({ bypassValves = false } = {}) {
    if (opening) return false;
    const ventedCount = (valves[0] ? 1 : 0) + (valves[1] ? 1 : 0);
    if (ventedCount < 2) {
      if (bypassValves) {
        return ventValve(valves[0] ? 1 : 0);
      }
      // Pressure-locked feedback: wheel shudders & emits small lock spark!
      wheelRecoil = 1.0;
      shakeAge = 0.24;
      sparkAge = 0;
      boltSparks.material.uniforms.uOrigin.value.set(doorW * 0.5, doorH * 0.43, 0.08);
      boltSparks.material.uniforms.uAge.value = 0;
      context?.onVaultLocked?.(ventedCount);
      return false;
    }
    if (boltsUnlocked < 3) {
      const spec = boltSpecs[boltsUnlocked];
      boltsUnlocked++;
      wheelTarget -= Math.PI * 0.667;
      shakeAge = 0.48;
      sparkAge = 0;
      puffAge = 0;
      boltSparks.material.uniforms.uOrigin.value.set(spec.x, spec.y, 0.07);
      boltSparks.material.uniforms.uAge.value = 0;
      boltPuff.position.set(spec.x, spec.y, 0.12);
      bolts[boltsUnlocked - 1].pip.material.color.set('#FFD992');
      if (boltsUnlocked === 3) {
        valvePuffAge[0] = valvePuffAge[1] = 0;
      }
      context?.onVaultBolt?.(boltsUnlocked);
      return true;
    }
    return startOpening();
  }

  function startOpening() {
    if (opening) return false;
    valves[0] = valves[1] = true;
    boltsUnlocked = 3;
    bolts.forEach((b) => { b.pip.material.color.set('#FFD992'); });
    opening = true;
    swing = 0;
    shakeAge = 0.78;
    valvePuffAge[0] = valvePuffAge[1] = 0;
    context?.onVaultBreach?.();
    context?.onEnterLoop();
    return true;
  }

  return {
    threshold:throughDoor(voidPlane,doorHinge,1.68,new THREE.Vector3(0,0,1),on=>{
      breachGlow.visible=seamRight.visible=seamFloor.visible=!on;
      breachMotes.mesh.visible=!on;
    }),
    ...surfaces,
    reset,
    openCrimsonEndDoor: startOpening,
    advanceBolt,
    ventValve,
    previewCrimsonDoor(amount) {
      if (!opening) {
        preview = clamp(amount, 0, 0.72);
        wheelTarget = -preview * Math.PI * 2.0;
      }
    },
    doorwayCenter() { return voidPlane.getWorldPosition(new THREE.Vector3()); },
    setDebugMode(val) { debug = val; surfaces.setDebugMode(val); surfaces.fill.visible = false; props.visible = !val; },
    get metrics() {
      return {
        mode: 'act4_terminus',
        valvesVented: (valves[0] ? 1 : 0) + (valves[1] ? 1 : 0),
        boltsUnlocked, opening, doorAngle: doorProgress * SWING,
      };
    },
    getInteractiveHits(raycaster) {
      if (debug || opening) return [];
      const valveHits = [gauges[0].hitMesh, gauges[1].hitMesh].filter(Boolean);
      const targets = [...valveHits, wheelHit, wheelRim, ...(boltsUnlocked >= 3 ? [sealHit] : []), doorMesh, ...bolts.map((b) => b.group.children[3])];
      return pickProps(raycaster, targets);
    },
    getHotspots() {
      if (opening) return [];
      const list = [];
      if (!valves[0]) list.push({ id: 'valve_l', label: 'Vent Left Pressure Valve', pos: gauges[0].group.position });
      if (!valves[1]) list.push({ id: 'valve_r', label: 'Vent Right Pressure Valve', pos: gauges[1].group.position });
      if (valves[0] && valves[1]) {
        if (boltsUnlocked < 3) {
          list.push({ id: 'wheel', label: `Turn Wheel (${boltsUnlocked}/3 Bolts)`, pos: wheelGroup.getWorldPosition(new THREE.Vector3()) });
        } else {
          list.push({ id: 'seal', label: 'Breach Temporal Seal', pos: stainedGlow.getWorldPosition(new THREE.Vector3()) });
        }
      }
      return list;
    },
    handleClick(hit) {
      if (!hit) return false;
      if (hit.id === 'valve_l') return ventValve(0);
      if (hit.id === 'valve_r') return ventValve(1);
      if (hit.id === 'seal' && boltsUnlocked >= 3) return startOpening();
      if (hit.id === 'wheel' || hit.id === 'crimson') return advanceBolt();
      return false;
    },
    update(dt, ctx) {
      context = ctx;
      const { pAct: p, pointer, worldTime: time } = ctx;
      if (shakeAge > 0) shakeAge = Math.max(0, shakeAge - dt);

      const hoverId = ctx.hoveredId || '';
      if (wheelRecoil > 0) wheelRecoil = Math.max(0, wheelRecoil - dt * 4.5);
      const wheelKick = Math.sin(wheelRecoil * Math.PI * 3) * 0.09 * wheelRecoil;
      wheelHover = damp(wheelHover, (hoverId === 'wheel' || hoverId === 'crimson' || hoverId === 'seal') && !opening ? 1 : 0, 10, dt);
      wheelAngle = damp(wheelAngle, wheelTarget - wheelHover * 0.12, 10, dt);
      wheelGroup.rotation.z = wheelAngle + wheelKick;
      wheelGroup.scale.setScalar(0.84 + wheelHover * 0.045);

      // Drive interlocking 3D brass planetary gears, independent hydraulic pistons, 3-stage pressure gauges & stained-glass backlight!
      gears.forEach((g) => { g.mesh.rotation.z = (wheelAngle + wheelKick) * g.ratio; });
      const valvesCount = (valves[0] ? 1 : 0) + (valves[1] ? 1 : 0);
      const energy = (valvesCount * 0.16) + (boltsUnlocked / 3) * 0.68;
      pistons.forEach((pItem, idx) => {
        const retracted = valves[idx] ? 1 : 0;
        pItem.rod.position.x = damp(pItem.rod.position.x, pItem.baseX - pItem.side * (retracted * 0.09 + (boltsUnlocked / 3) * 0.06), 11, dt);
      });
      gauges.forEach((g, idx) => {
        const isTop = idx === 2;
        const active = isTop ? (boltsUnlocked >= 3 ? 1 : 0) : (valves[idx] ? 1 : 0);
        const hMatch = (idx === 0 && hoverId === 'valve_l') || (idx === 1 && hoverId === 'valve_r');
        g.hover = damp(g.hover, hMatch && !active ? 1 : 0, 10, dt);
        g.val = damp(g.val, active, 9, dt);
        if (g.valveWheel) {
          g.spin = damp(g.spin, active ? Math.PI * 2.5 : g.hover * 0.35, 8, dt);
          g.valveWheel.rotation.z = g.spin;
          g.valveWheel.scale.setScalar(1 + g.hover * 0.12);
        }
        g.needlePivot.rotation.z = lerp(2.25, -2.0, g.val) + Math.sin(time * 18 + idx) * 0.03 * active;
        g.lampMat.uniforms.uTime.value = time + idx * 1.3;
        g.lampMat.uniforms.uColor.value.set(active ? '#FFD684' : '#E84A54');
        const pulse = 0.72 + 0.28 * Math.sin(time * 4.5 + idx);
        g.lampMat.uniforms.uOpacity.value = (active ? 0.62 : (0.28 * pulse + g.hover * 0.38)) * (1 - doorProgress * 0.8);
      });
      stainedGlowMat.uniforms.uTime.value = time;
      const sealHover = hoverId === 'seal' && boltsUnlocked >= 3 ? 0.25 : 0;
      stainedGlowMat.uniforms.uOpacity.value = (energy * 0.68 + sealHover + doorProgress * 0.85) * (1 - (ctx.sealClosure || 0));
      valveSteams.forEach((vs, idx) => {
        if (valvePuffAge[idx] < 1.5) valvePuffAge[idx] += dt;
        const vent = valvePuffAge[idx] < 1.35 ? smoothstep(valvePuffAge[idx], 0, 0.06) * (1 - smoothstep(valvePuffAge[idx], 0.24, 1.25)) : 0;
        vs.mat.uniforms.uTime.value = time * 2.6 + idx * 1.9;
        vs.mat.uniforms.uOpacity.value = (vent * 0.54 + (boltsUnlocked >= 3 ? 0.20 : 0)) * (1 - doorProgress * 0.7);
        vs.mesh.scale.setScalar(0.85 + vent * 0.65);
      });

      bolts.forEach((b, idx) => {
        b.open = damp(b.open, idx < boltsUnlocked ? 1 : 0, 12, dt);
        b.bar.position.set(b.dir[0] * b.open, b.dir[1] * b.open, 0);
      });

      if (opening) {
        const prev = swing;
        swing = Math.min(swing + dt, 1.15);
        doorProgress = smoothstep(swing, 0, 0.90);
        if (prev < 1.02 && swing >= 1.02) ctx.onEnterLoop();
      } else {
        doorProgress = damp(doorProgress, preview * 0.25, 10, dt);
      }
      doorHinge.rotation.y = SWING * doorProgress * (1 - (ctx.sealClosure || 0));

      const portalPush = opening ? smoothstep(swing, 0.16, 1.05) : 0;
      const startZ = -0.53;
      const endApproachZ = Math.min(-0.6, doorZ + 4.45);
      const camZ = lerp(startZ, endApproachZ, smoothstep(p, 0, 0.92)) - portalPush * 3.6;
      const tremor = shakeAge > 0 ? Math.sin(time * 58) * 0.018 * (shakeAge / 0.75) : 0;
      camera.position.set(pointer.x * 0.072 + tremor, pack.eyeOffsetY + pointer.y * 0.035 + tremor * 0.5, camZ);
      camera.lookAt(dw.center_x_m + pointer.x * 0.22, doorFloorY + doorH * 0.50 + pointer.y * 0.065, doorZ);
      camera.updateMatrixWorld();

      if (sparkAge < 1.5) {
        sparkAge += dt;
        boltSparks.material.uniforms.uAge.value = sparkAge;
      }
      if (puffAge < 1.2) {
        puffAge += dt;
        const puffEnv = smoothstep(puffAge, 0, 0.08) * (1 - smoothstep(puffAge, 0.22, 0.95));
        boltPuffMat.uniforms.uTime.value = time * 2.4;
        boltPuffMat.uniforms.uOpacity.value = puffEnv * 0.42;
        boltPuff.scale.setScalar(0.65 + puffAge * 1.35);
      } else {
        boltPuffMat.uniforms.uOpacity.value = 0;
      }

      const alarmPulse = 0.55 + 0.45 * Math.sin(time * (2.6 + energy * 3.8));
      const alarmSweep = Math.sin(time * 2.15);
      beaconHalo.material.uniforms.uTime.value = time;
      beaconHalo.material.uniforms.uOpacity.value = (0.34 + alarmPulse * 0.26 + energy * 0.28) * (1 - doorProgress * 0.7);
      beaconCone.rotation.z = alarmSweep * 0.24;
      beaconConeMat.uniforms.uTime.value = time;
      beaconConeMat.uniforms.uStrength.value = (0.70 + alarmPulse * 0.35 + energy * 0.45 + wheelHover * 0.25) * (1 - doorProgress * 0.75);
      breachRays.forEach((rm, idx) => {
        rm.uniforms.uTime.value = time + idx * 0.8;
        rm.uniforms.uBaseAlpha.value = idx === 1 ? 0.24 : 0.16;
        rm.uniforms.uStrength.value = (energy * 0.22 + doorProgress * 1.15) * (1 - (ctx.sealClosure || 0));
      });
      breachGlowMat.uniforms.uTime.value = time;
      breachGlowMat.uniforms.uOpacity.value = (energy * 0.25 + doorProgress * 1.15) * (1 - (ctx.sealClosure || 0));
      seamMat.opacity = (0.28 + energy * 0.55 + doorProgress * 0.75) * (1 - (ctx.sealClosure || 0));
      seamFloor.material.opacity = seamMat.opacity * 0.85;
      keyLight.position.x = dw.center_x_m + alarmSweep * 0.88;
      keyLight.intensity = 2.6 + alarmPulse * 1.4 + energy * 2.2 + wheelHover * 1.1;
      rimLight.intensity = 2.2 + wheelHover * 1.4 + energy * 0.9 + (sparkAge < 0.25 ? (1 - sparkAge * 4) * 2.4 : 0);
      doorMat.uniforms.uLightLevel.value = 0.72 + energy * 0.24 + alarmPulse * 0.08 + Math.abs(alarmSweep) * 0.06 + wheelHover * 0.08;

      steamPlanes.forEach((s, i) => {
        s.material.uniforms.uTime.value = time * (1.2 + energy * 0.8) + i * 2.1;
        s.material.uniforms.uOpacity.value = 0.12 + energy * 0.16 + doorProgress * 0.28;
      });
      breachMotes.material.uniforms.uWorldTime.value = time * (1 + energy * 2.2);
      breachMotes.material.uniforms.uFrozen.value = energy * 0.5 + doorProgress * 0.8;
      breachMotes.material.uniforms.uOpacity.value = 0.14 + energy * 0.28 + doorProgress * 0.55;

      surfaces.setUniforms({
        uTime: time, uWorldTime: time,
        uCeilingLights: lerp(0.82, 0.56, smoothstep(p, 0.05, 0.88)),
        uBlackoutZ: 6.0,
        uRedBeacon: 0.40 + alarmPulse * 0.16 + energy * 0.24,
        uRedBeaconPos: beaconPos,
        uDoorUvRect: doorUv,
        uDoorCutout: 2.0,
        uSweepStrength: 0.0,
        uLightning: 0.0,
        uDetectiveVisible: 0,
        uFlashOn: 0,
      });

      const distToDoor = Math.max(1.8, camera.position.z - doorZ);
      return {
        focusDist: distToDoor,
        focusRange: lerp(4.2, 2.6, smoothstep(p, 0.2, 0.9)),
        strength: 0.72,
        bokehRadius: 8.6,
        opticBlur: portalPush * 0.52,
      };
    },
  };
}
