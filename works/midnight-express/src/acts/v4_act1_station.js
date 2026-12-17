import * as THREE from '../../vendor/three.module.js';
import {
  createDetectiveMaterial, createFlashlightConeMaterial, createWetReflectionMaterial, createSteamMaterial,
  createLampGlowMaterial, createRainField, createRainSplashField, createNoirPropMaterial,
} from '../core/fx_v4.js';
import {
  addBolt, addSearchlights, canvasTexture, clamp, createSpatialSurfaces, damp, groundHeight, ink,
  lerp, mod, pickProps, placePlane, plateDepth, pointOnPlate, smoothstep,
} from './v4_shared.js';

export async function buildAct1Station({ spatialPack: pack, textures }) {
  const surfaces = createSpatialSurfaces(pack, 0, { ambientDarken: 0.045 });
  const { scene, camera, front, fill } = surfaces;
  scene.background = ink;
  const props = new THREE.Group();
  scene.add(props);

  // Dark rain-soaked PURE BACK-VIEW 2K Detective positioned CLOSE in left foreground so camera physically glides past his shoulder!
  const detTex = textures.detectiveRain || textures.detective || textures.detectiveCorridor;
  const detH = 1.72;
  const detW = detH * (detTex.image.width / detTex.image.height);
  const detectivePosition = new THREE.Vector3(-0.76, 0, -3.75);
  detectivePosition.y = groundHeight(pack, detectivePosition.x, detectivePosition.z);
  const detective = placePlane(props, createDetectiveMaterial(detTex, {
    rimColor: '#98BCE6', rimStrength: 0.58, fogDensity: 0.009,
  }), detW, detH, detectivePosition.x, detectivePosition.y + detH * 0.5, detectivePosition.z);
  detective.renderOrder = 4;

  const reflection = placePlane(props, createWetReflectionMaterial(detTex, 0.48),
    detW * 1.04, detH * 1.04, detectivePosition.x, detectivePosition.y + 0.08, detectivePosition.z + 0.52);
  reflection.rotation.x = -Math.PI / 2 + Math.atan(pack.camMeta.camera.ground_plane_world.b_z);
  reflection.rotateZ(Math.PI);

  const footprintMap = canvasTexture(192, 640, (ctx, w, h) => {
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(w * (i % 2 ? 0.66 : 0.36), h * (0.12 + i * 0.145));
      ctx.rotate(i % 2 ? 0.14 : -0.16);
      ctx.fillStyle = 'rgba(27,26,24,.65)';
      ctx.beginPath();
      ctx.ellipse(0, -10, 13, 24, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 21, 9, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
  const prints = placePlane(props, new THREE.MeshBasicMaterial({
    map: footprintMap, transparent: true, opacity: 0.6, depthWrite: false,
  }), 0.58, 2.35, detectivePosition.x, detectivePosition.y + 0.24, -10.1);
  prints.rotation.x = reflection.rotation.x;

  const widePlate = pack.camMeta.master.width >= 2700;
  const [clockU, clockV] = widePlate ? [0.6157, 0.2846] : [0.6645, 0.229];
  const clockPoint = pointOnPlate(pack, clockU, clockV, plateDepth(pack, clockU, clockV) - 0.065);
  const clock = new THREE.Group();
  clock.position.copy(clockPoint);
  props.add(clock);
  // The relit plate supplies the bezel and numerals. A small opal insert covers the baked hands.
  const opal = canvasTexture(256, 256, (ctx) => {
    const glow = ctx.createRadialGradient(128, 126, 15, 128, 128, 128);
    glow.addColorStop(0, '#FFF1C0');
    glow.addColorStop(0.78, '#E6C88F');
    glow.addColorStop(1, 'rgba(225,193,136,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
  });
  placePlane(clock, new THREE.MeshBasicMaterial({ map: opal, transparent: true, depthWrite: false }), 0.36, 0.36);
  const hands = [0.083, 0.135, 0.158].map((length, i) => {
    const pivot = new THREE.Group();
    const shape = new THREE.Shape();
    const width = [0.012, 0.008, 0.0035][i];
    shape.moveTo(-width, -0.021);
    shape.lineTo(width, -0.021);
    shape.lineTo(width * 0.65, length * 0.75);
    shape.lineTo(0, length);
    shape.lineTo(-width * 0.65, length * 0.75);
    shape.closePath();
    const hand = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
      depth: 0.002, bevelEnabled: false,
    }), new THREE.MeshBasicMaterial({ color: i === 2 ? '#7B4232' : '#2E2119' }));
    pivot.position.z = 0.007 + i * 0.004;
    pivot.add(hand);
    clock.add(pivot);
    return pivot;
  });
  const clockHub = new THREE.Mesh(new THREE.CircleGeometry(0.014, 24), new THREE.MeshBasicMaterial({ color: '#523721' }));
  clockHub.position.z = 0.027;
  clock.add(clockHub);
  const clockHit = placePlane(clock, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0.65, 0.65, 0, 0, 0.04);
  clockHit.userData.action = 'clock';

  const sourceTicket = textures.ticket.image;
  const ticketMap = canvasTexture(sourceTicket.width, sourceTicket.height, (ctx, w, h) => {
    ctx.drawImage(sourceTicket, 0, 0);
    if (ctx.getImageData(Math.floor(w * 0.988), Math.floor(h * 0.5), 1, 1).data[3] < 128) {
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sourceTicket, 0, h * 0.36, w * 0.065, h * 0.28, 0, h * 0.36, w * 0.065, h * 0.28);
      ctx.restore();
    }
  });
  const punchedMap = canvasTexture(sourceTicket.width, sourceTicket.height, (ctx, w, h) => {
    ctx.drawImage(ticketMap.image, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(w * 0.998, h * 0.50, h * 0.10, 0, Math.PI * 2);
    ctx.fill();
  });
  const ticketMaterial = createNoirPropMaterial(ticketMap, { fogDensity: 0.004, rimStrength: 0.16 });
  const ticketDepth = plateDepth(pack, 0.624, 0.906);
  const ticketPoint = pointOnPlate(pack, 0.624, 0.906, ticketDepth);
  const ticket = placePlane(props, ticketMaterial, 0.57, 0.27,
    ticketPoint.x, ticketPoint.y + 0.07, ticketPoint.z + 0.07);
  ticket.rotation.set(-1.18, 0.04, -0.15);
  ticket.userData.action = 'ticket';

  const archU = widePlate ? 0.453 : 0.54;
  const boltCenter = pointOnPlate(pack, archU, widePlate ? 0.515 : 0.56, widePlate ? 63 : 44);
  const bolt = addBolt(props, boltCenter, widePlate ? 24 : 18, widePlate ? 16 : 12);
  const beamOrigins = [
    [...pointOnPlate(pack, archU - 0.042, 0.60, 39), 0.58],
    [...pointOnPlate(pack, archU + 0.034, 0.61, 42), -0.56],
  ];
  const beams = addSearchlights(props, beamOrigins, 3.0, 10);
  // Heavy 3-layer 35mm Noir Midnight Downpour (bold diagonal silver-blue storm rain + thick near-lens rain + splashes!)
  const rain = createRainField({ count: 1650, seed: 1936, depthStart: -1.8, depthEnd: -25, width: 22, heightSpan: 13, widthScale: 1.95, lenScale: 1.55 });
  rain.mesh.renderOrder = 7;
  props.add(rain.mesh);
  const nearRain = createRainField({ count: 560, seed: 1941, depthStart: -0.55, depthEnd: -6.4, width: 8.6, heightSpan: 7.0, widthScale: 2.55, lenScale: 1.80 });
  nearRain.mesh.renderOrder = 8;
  props.add(nearRain.mesh);
  // Crisp wet-stone raindrop ricochet splashes sparkling right around the detective's shoes & midnight platform!
  const splashes = createRainSplashField({
    count: 780, width: 9.5, depthStart: -1.6, depthEnd: -16.5,
    groundY: (x, z) => groundHeight(pack, x, z), seed: 1937,
  });
  splashes.material.uniforms.uOpacity.value = 0.74;
  splashes.mesh.renderOrder = 5;
  props.add(splashes.mesh);
  // Warm upper locomotive boiler steam + low-lying cool/warm rail & under-wheel laminar drift ribbons
  const steamSpecs = [
    [2.48, 2.42, -4.9, 1.48, 1.05, '#D0C4AE', 0.14, 1.0],
    [2.15, 1.25, -5.05, 2.35, 0.88, '#D4C2A6', 0.15, 1.0],
    [2.15, 1.98, -6.3, 2.1, 1.22, '#C8BCA8', 0.14, 1.0],
    [1.85, groundHeight(pack, 1.85, -4.4) + 0.42, -4.4, 3.10, 0.72, '#9CB2CA', 0.13, 0.55],
    [1.52, groundHeight(pack, 1.52, -7.8) + 0.46, -7.8, 3.80, 0.84, '#CDB898', 0.14, 0.62],
    [1.20, groundHeight(pack, 1.20, -11.6) + 0.50, -11.6, 4.20, 0.92, '#8FA6C4', 0.12, 0.50],
  ];
  const steam = steamSpecs.map(([x, y, z, w, h, tint, baseOp, speed], index) => {
    const mesh = placePlane(props, createSteamMaterial(tint, baseOp), w, h, x, y, z + index * 0.06);
    mesh.userData.steamMeta = { baseOp, speed };
    return mesh;
  });
  const [lightU, lightV] = widePlate ? [0.865, 0.552] : [0.846, 0.619];
  const headlightPoint = pointOnPlate(pack, lightU, lightV, plateDepth(pack, lightU, lightV) - 0.12);
  const flare = placePlane(props, createLampGlowMaterial('#FFE1A0', 0.24), 1.32, 0.86, ...headlightPoint);
  const whistleHit = placePlane(props, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 1.45, 1.15, ...headlightPoint);
  whistleHit.userData.action = 'locomotive';

  // Layered Tyndall Volumetric 3D Locomotive Headlight Beam (bright tight core + soft rain-scattered outer envelope)
  const headConeGeo = new THREE.ConeGeometry(1.45, 7.6, 22, 1, true);
  headConeGeo.translate(0, -3.8, 0);
  headConeGeo.rotateX(Math.PI / 2);
  const headConeMat = createFlashlightConeMaterial('#F5CE82', 0.16);
  const headCone = new THREE.Mesh(headConeGeo, headConeMat);
  headCone.position.copy(headlightPoint).add(new THREE.Vector3(-0.08, -0.05, 0.15));
  headCone.rotation.y = -0.32;
  headCone.rotation.x = -0.10;
  headCone.renderOrder = 6;
  props.add(headCone);
  const headCoreGeo = new THREE.ConeGeometry(0.62, 6.2, 20, 1, true);
  headCoreGeo.translate(0, -3.1, 0);
  headCoreGeo.rotateX(Math.PI / 2);
  const headCoreMat = createFlashlightConeMaterial('#FFE7B2', 0.14);
  const headCore = new THREE.Mesh(headCoreGeo, headCoreMat);
  headCore.position.copy(headCone.position);
  headCore.rotation.copy(headCone.rotation);
  headCore.renderOrder = 6;
  props.add(headCore);

  // Dual-layer Tyndall Overhead Platform Lamp Cones catching rain mist
  const platformCones = [
    [-2.85, 4.35, -7.2, 1.65, 4.4, 0.105, '#E8BE72'],
    [-2.85, 4.35, -7.2, 0.72, 3.6, 0.085, '#FFE0A4'],
    [0.95, 4.45, -13.4, 1.85, 4.6, 0.10, '#E8BE72'],
    [0.95, 4.45, -13.4, 0.82, 3.8, 0.08, '#FFE0A4'],
  ].map(([lx, ly, lz, r, h, alpha, colHex]) => {
    const geo = new THREE.ConeGeometry(r, h, 20, 1, true);
    geo.translate(0, -h * 0.5, 0);
    const mat = createFlashlightConeMaterial(colHex, alpha);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(lx, ly, lz);
    mesh.renderOrder = 6;
    props.add(mesh);
    return mat;
  });

  const nearCols = [];
  let fgPillar = null;
  let whistleAge = 0;
  let ticketHover = 0;
  let clockHover = 0;
  let locoHover = 0;

  let context;
  let loopCount = 0;
  let punched = false;
  let punchAge = 0;
  let introAge = 0;
  let clockPulse = 0;
  const ripplePos = new THREE.Vector3(0, 0, -7.5);
  let rippleStrength = 0;
  const rippleRay = new THREE.Raycaster();
  let lastPointerX = 0;
  let lastPointerY = 0;

  function setLoopState(count) {
    loopCount = count;
    punched = false;
    punchAge = 0;
    introAge = 0;
    ticketMaterial.uniforms.uMap.value = loopCount ? punchedMap : ticketMap;
  }

  function punchTicket() {
    if (punched) return false;
    punched = true;
    ticketMaterial.uniforms.uMap.value = punchedMap;
    context?.onTicketPunch();
    return true;
  }

  return {
    ...surfaces, setLoopState, punchTicket,
    sweepPillar(closure) {
      if (!fgPillar) return lerp(1.04, -0.04, closure);
      // The opaque shaft starts one quarter of the way across the sprite.
      const edge = fgPillar.localToWorld(new THREE.Vector3(-1.85 * 0.25, 0, 0));
      const projected = edge.clone().project(camera);
      projected.x = lerp(projected.x, -1.10, closure);
      const jamb = projected.x * 0.5 + 0.5;
      fgPillar.position.add(projected.unproject(camera).sub(edge));
      fgPillar.visible = true;
      return jamb;
    },
    get metrics() { return { punched, loopCount, detectiveVisible: detective.visible }; },
    setDebugMode(mode) { surfaces.setDebugMode(mode); props.visible = mode === 0; },
    getInteractiveHits(raycaster) {
      if (!props.visible) return [];
      const hits = pickProps(raycaster, [ticket, clockHit, whistleHit]);
      if (hits.length) return hits;
      const surface = raycaster.intersectObjects([front, fill])[0];
      if (!surface) return [];
      const { x, y } = surface.uv;
      if ((x - archU) ** 2 / 0.12 ** 2 + (y - 0.43) ** 2 / 0.15 ** 2 < 1 && surface.point.z < -29) {
        return [{ id: 'sky', point: surface.point }];
      }
      if (y < 0.34 && surface.point.z > -22) {
        return [{ id: 'puddle', point: surface.point }];
      }
      return [];
    },
    handleClick(hit) {
      if (hit?.id === 'ticket') {
        if (context?.onInspectTicket && !punched) return context.onInspectTicket();
        return punchTicket();
      }
      if (hit?.id === 'clock') {
        clockPulse = 1.65;
        context?.onClockChime();
        return true;
      }
      if (hit?.id === 'puddle' && hit.point) {
        ripplePos.copy(hit.point);
        rippleStrength = 1.0;
        context?.onPuddleSplash?.();
        return true;
      }
      if (hit?.id === 'locomotive') {
        whistleAge = 1.9;
        context?.onLocomotiveWhistle?.();
        return true;
      }
      if (hit?.id === 'sky') return context?.onTriggerLightning();
      return false;
    },
    getHotspots() {
      return [
        { id: 'ticket', label: '午夜车票', pos: ticket.position },
        { id: 'clock', label: '00:00 挂钟', pos: clock.position },
        { id: 'locomotive', label: '鸣响汽笛', pos: headlightPoint },
      ];
    },
    update(dt, ctx) {
      context = ctx;
      const { worldTime: time, pAct: p, pointer, storm } = ctx;
      if (punched) punchAge += dt;
      if (clockPulse > 0) clockPulse = Math.max(0, clockPulse - dt);
      if (whistleAge > 0) whistleAge = Math.max(0, whistleAge - dt);
      const ptrSpeed = Math.hypot(pointer.x - lastPointerX, pointer.y - lastPointerY);
      lastPointerX = pointer.x; lastPointerY = pointer.y;
      if (ptrSpeed > 0.015 && pointer.y < -0.15) {
        rippleRay.setFromCamera(pointer, camera);
        const hitFloor = rippleRay.intersectObjects([front, fill])[0];
        if (hitFloor && hitFloor.point.z > -20) {
          ripplePos.lerp(hitFloor.point, 0.35);
          rippleStrength = Math.min(0.85, rippleStrength + ptrSpeed * 3.8);
        }
      }
      rippleStrength = Math.max(0, rippleStrength - dt * 0.72);
      const clockHold = clockPulse > 0.05;
      const power = smoothstep(punchAge, 0, 0.64);
      const dolly = smoothstep(p, 0, 1);

      // The escapement tries to tick but cannot leave midnight.
      hands[0].rotation.z = 0;
      hands[1].rotation.z = 0;
      hands[2].rotation.z = (punched || clockHold) ? 0 : -Math.sin(Math.PI*mod(time,1))*.035;
      detective.visible = reflection.visible = loopCount === 0;
      prints.visible = loopCount > 0;
      detective.position.y = detectivePosition.y + detH * 0.5 + Math.sin(time * 1.45) * 0.004;
      detective.material.uniforms.uLightLevel.value = 0.26 + 0.24 * power;
      detective.material.uniforms.uLightning.value = storm.bounce;
      detective.material.uniforms.uSweepGlow.value = 0.14 + power * 0.45;
      reflection.material.uniforms.uTime.value = time;
      reflection.material.uniforms.uLightning.value = storm.bounce;
      const hoverId = ctx.hoveredId || '';
      ticketHover = damp(ticketHover, hoverId === 'ticket' ? 1 : 0, 10, dt);
      clockHover = damp(clockHover, hoverId === 'clock' ? 1 : 0, 10, dt);
      locoHover = damp(locoHover, hoverId === 'locomotive' ? 1 : 0, 10, dt);
      surfaces.setUniforms({
        uTime: time, uWorldTime: time, uLightning: storm.bounce,
        uCoachLights: 0.23 + power * 1.78 + (clockHold ? 0.45 : 0) + locoHover * 0.25, uDetectivePos: detectivePosition,
        uDetectiveVisible: loopCount ? 0 : 1, uRipplePos: ripplePos, uRippleStrength: rippleStrength,
      });
      bolt(storm);
      beams(time);
      const rainTime = clockHold ? Math.floor(time * 2) * 0.5 : time;
      rain.material.uniforms.uTime.value = rainTime;
      rain.material.uniforms.uOpacity.value = clockHold ? 0.74 : 0.64;
      rain.material.uniforms.uLightning.value = storm.bounce;
      nearRain.material.uniforms.uTime.value = rainTime * 1.30;
      nearRain.material.uniforms.uOpacity.value = clockHold ? 0.68 : 0.58;
      nearRain.material.uniforms.uLightning.value = storm.bounce;
      splashes.material.uniforms.uTime.value = rainTime;
      splashes.material.uniforms.uOpacity.value = clockHold ? 0.84 : 0.74;
      splashes.material.uniforms.uLightning.value = storm.bounce;
      const blast = smoothstep(whistleAge, 0, 0.35) * smoothstep(whistleAge, 1.9, 0.55);
      const headStrength = 0.65 + power * 0.85 + blast * 0.75 + locoHover * 0.35;
      headConeMat.uniforms.uTime.value = time;
      headConeMat.uniforms.uStrength.value = headStrength;
      headCoreMat.uniforms.uTime.value = time * 1.15;
      headCoreMat.uniforms.uStrength.value = headStrength * 0.92;
      platformCones.forEach((m, idx) => {
        m.uniforms.uTime.value = time + idx * 1.7;
        m.uniforms.uStrength.value = 0.62 + power * 0.28 + clockHover * 0.22 + storm.bounce * 0.14;
      });
      const surge = smoothstep(punchAge, 0.08, 0.86);
      nearCols.forEach(({ mesh, baseX, baseZ, sign }) => {
        // Chapter I L0 stereo foreground parallax: counter-shifts with pointer & parts outward on scroll!
        const aspectSpread = Math.max(0.88, Math.min(1.22, (innerWidth / innerHeight) / 1.777));
        mesh.position.x = baseX * aspectSpread + sign * (dolly * 0.72 + surge * 1.15) - pointer.x * 0.34;
        mesh.position.z = baseZ + dolly * 0.55;
        mesh.material.uniforms.uLightLevel.value = 0.42 + power * 0.32;
        mesh.material.uniforms.uLightning.value = storm.bounce;
      });
      steam.forEach((mesh, i) => {
        const meta = mesh.userData.steamMeta || { baseOp: 0.13, speed: 1.0 };
        mesh.material.uniforms.uTime.value = time * meta.speed + i * 2.6;
        mesh.material.uniforms.uOpacity.value = meta.baseOp + power * 0.22 + blast * 0.28;
        mesh.material.uniforms.uLightning.value = storm.bounce;
        mesh.scale.setScalar(1 + power * 0.22 + blast * 0.34);
      });
      flare.material.uniforms.uTime.value = time;
      flare.material.uniforms.uOpacity.value = 0.20 + power * 0.85 + blast * 0.72 + locoHover * 0.28;
      // Tactile 3D Ticket Hover Lift & Warm Glint + Smooth cinema boarding dolly
      ticket.position.y = ticketPoint.y + (innerWidth<innerHeight ? .22 : .17) + Math.max(0,1-1.65*innerHeight/innerWidth)*Math.abs(ticketPoint.y-pack.eyeOffsetY)*.92 + ticketHover * 0.045;
      ticket.position.x = ticketPoint.x * Math.min(1, innerWidth / innerHeight * 1.15);
      ticket.rotation.set(-1.18 + ticketHover * 0.22, 0.04, -0.15 + ticketHover * 0.08);
      ticketMaterial.uniforms.uLightLevel.value = 0.82 + ticketHover * 0.34 + power * 0.25;
      ticketMaterial.uniforms.uLightning.value = storm.bounce;
      clock.scale.setScalar(1 + clockHover * 0.065 + (clockHold ? 0.04 : 0));
      // Chapter I signature opening breath-in + shoulder-pass camera dolly past foreground detective (z=-3.75m)!
      introAge = ctx.isScreenshot ? 1 : Math.min(1, introAge + dt / 2.45);
      const introEase = 1 - Math.pow(1 - introAge, 3);
      const introPull = (1 - introEase) * 0.46;
      const shoulderPass = smoothstep(dolly, 0.25, 0.88);
      const passPeak = Math.sin(clamp((dolly - 0.18) / 0.68, 0, 1) * Math.PI);
      const camZ = -dolly * 4.55 - surge * 2.45 + introPull;
      const camX = pointer.x * 0.095 + dolly * 0.68 + passPeak * 0.18 + surge * 0.55;
      const camY = pack.eyeOffsetY + pointer.y * 0.032 - dolly * 0.06 - surge * 0.05 + (1 - introEase) * 0.04;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(pointer.x * 0.20 + dolly * 1.65 + surge * 2.1, pack.eyeOffsetY - 0.03 - surge * 0.04, -20);
      // Hide detective cleanly right after camera passes completely behind his plane to prevent near-plane pop
      detective.visible = loopCount === 0 && camZ > detectivePosition.z - 0.18;
      // Rich 35mm shallow depth of field: breathes smoothly into crisp focus on foreground detective at p=0,
      // then racks focus cleanly onto the black locomotive as the detective melts into foreground bokeh past the left edge!
      const detDist = Math.max(1.4, camera.position.distanceTo(detective.position));
      return {
        focusDist: lerp(detDist, 9.6, Math.max(shoulderPass, surge)),
        focusRange: lerp(2.9, 4.2, Math.max(shoulderPass, surge)),
        strength: lerp(0.64, 0.78, Math.max(passPeak * 0.85, surge)),
        bokehRadius: lerp(8.4, 11.4, Math.max(passPeak, surge)),
        opticBlur: surge * 0.34 + passPeak * 0.08 + (1 - introEase) * 0.30,
      };
    },
  };
}
