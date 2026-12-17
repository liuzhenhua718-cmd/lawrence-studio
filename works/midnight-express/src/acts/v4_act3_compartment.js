import * as THREE from '../../vendor/three.module.js';
import { createFlashlightConeMaterial, createLampDustField, createLampGlowMaterial, createNoirPropMaterial, createTimeMotesField, createWindowRainGlassMaterial } from '../core/fx_v4.js';
import { PALETTE } from '../core/palette.js';
import { ticketArt } from './prop_art.js';
import {
  canvasTexture, clamp, createSpatialSurfaces, damp, ink, lerp, makeCityExterior, mod,
  pickProps, placePlane, plateDepth, pointOnPlate, smoothstep,
} from './v4_shared.js';

const TAU = 2 * Math.PI;
const OPEN_ANGLE = THREE.MathUtils.degToRad(112);
const DIAL_Y = 0.060;

function buildWatch(parent, dialMap, position, lidMap = null) {
  const group = new THREE.Group();
  group.name = 'Satin brass hunter watch';
  group.position.copy(position);
  parent.add(group);
  const brass = new THREE.MeshPhysicalMaterial({ color: '#9D7F4C', metalness: 0.80, roughness: 0.36, anisotropy: 0.46 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: '#583C23', metalness: 0.62, roughness: 0.48 });
  const steel = new THREE.MeshStandardMaterial({ color: '#1F364E', metalness: 0.84, roughness: 0.24 });
  const add = (holder, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    holder.add(mesh);
    return mesh;
  };
  const turn = (holder, profile, material) => add(holder,
    new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96), material);
  const ring = (holder, radius, wire, y, material = brass) => {
    const mesh = add(holder, new THREE.TorusGeometry(radius, wire, 10, 100), material, 0, y);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  };
  const caseMesh = turn(group, [[0, 0], [0.148, 0], [0.164, 0.004], [0.174, 0.014], [0.177, 0.023],
    [0.177, 0.038], [0.173, 0.048], [0.165, 0.054], [0.157, 0.062], [0.150, 0.066], [0.147, 0.052], [0, 0.052]], brass);
  caseMesh.userData.action = 'watch';
  ring(group, 0.176, 0.00165, 0.024, darkBrass);
  ring(group, 0.173, 0.0011, 0.047);
  ring(group, 0.151, 0.00115, 0.063, darkBrass);

  const dial = add(group, new THREE.CircleGeometry(0.150, 112),
    new THREE.MeshStandardMaterial({ map: dialMap, roughness: 0.84, metalness: 0.08 }), 0, DIAL_Y);
  dial.rotation.x = -Math.PI / 2;
  dial.userData.action = 'dial';

  // Precision 3D gilded-brass inner chapter ring & 12 raised Art Deco hour indices
  ring(group, 0.144, 0.0014, DIAL_Y + 0.0014, brass);
  ring(group, 0.112, 0.00075, DIAL_Y + 0.0010, darkBrass);
  const indexBar = new THREE.BoxGeometry(0.0034, 0.0015, 0.011);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU;
    const isCardinal = i % 3 === 0;
    const pip = add(group, indexBar, isCardinal ? brass : darkBrass,
      Math.sin(ang) * 0.135, DIAL_Y + 0.0013, -Math.cos(ang) * 0.135);
    pip.rotation.y = -ang;
    if (isCardinal) pip.scale.set(1.5, 1.3, 1.35);
  }

  // Skeletonized 6 o'clock recessed mechanical escapement aligned dead-center inside painted bronze subdial (z=+0.072)!
  const ESC_Z = 0.072;
  const escWell = add(group, new THREE.CircleGeometry(0.0275, 48),
    new THREE.MeshStandardMaterial({ color: '#110D0A', metalness: 0.35, roughness: 0.72 }), 0, DIAL_Y + 0.0008, ESC_Z);
  escWell.rotation.x = -Math.PI / 2;
  ring(group, 0.0285, 0.0012, DIAL_Y + 0.0016, brass).position.set(0, DIAL_Y + 0.0016, ESC_Z);

  const makeGear = (radius, teeth, mat, x, y, z) => {
    const shape = new THREE.Shape();
    const innerR = radius * 0.78;
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = (i / (teeth * 2)) * TAU;
      const a1 = ((i + 0.45) / (teeth * 2)) * TAU;
      const r = i % 2 === 0 ? radius : innerR;
      if (i === 0) shape.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
      else shape.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      shape.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, radius * 0.42, 0, TAU, true);
    shape.holes.push(hole);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const gearMesh = add(pivot, new THREE.ExtrudeGeometry(shape, { depth: 0.0016, bevelEnabled: false }), mat);
    gearMesh.rotation.x = -Math.PI / 2;
    for (let s = 0; s < 3; s++) {
      const spoke = add(pivot, new THREE.BoxGeometry(radius * 1.4, 0.0014, 0.0016), mat);
      spoke.rotation.y = (s * Math.PI) / 3;
    }
    group.add(pivot);
    return pivot;
  };
  const goldGearMat = new THREE.MeshStandardMaterial({ color: '#DFB66A', metalness: 0.84, roughness: 0.24 });
  const gearMain = makeGear(0.016, 16, goldGearMat, -0.008, DIAL_Y + 0.0022, ESC_Z);
  const gearPinion = makeGear(0.010, 10, brass, 0.0153, DIAL_Y + 0.0022, ESC_Z);
  const rubyJewel = add(group, new THREE.CylinderGeometry(0.0032, 0.0032, 0.0024, 18),
    new THREE.MeshStandardMaterial({ color: '#B51F33', emissive: '#4D0B14', metalness: 0.2, roughness: 0.14 }),
    -0.008, DIAL_Y + 0.0042, ESC_Z);
  rubyJewel.userData.action = 'dial';

  const hands = [[0.083, 0.010, 0.0645], [0.128, 0.0061, 0.0675], [0.139, 0.0019, 0.0705]].map(([len, w, y]) => {
    const pivot = new THREE.Group();
    pivot.position.y = y;
    group.add(pivot);
    const shape = new THREE.Shape();
    shape.moveTo(-w * 0.44, -len * 0.21);
    shape.lineTo(w * 0.44, -len * 0.21);
    shape.lineTo(w * 0.53, len * 0.38);
    shape.lineTo(w, len * 0.51);
    shape.lineTo(0, len);
    shape.lineTo(-w, len * 0.51);
    shape.lineTo(-w * 0.53, len * 0.38);
    shape.closePath();
    const mesh = add(pivot, new THREE.ExtrudeGeometry(shape, {
      depth: 0.0013, bevelThickness: 0.00035, bevelSize: Math.min(w * 0.16, 0.0007), bevelSegments: 2,
    }), steel);
    mesh.rotation.x = -Math.PI / 2;
    return pivot;
  });
  turn(group, [[0, 0.070], [0.010, 0.070], [0.008, 0.075], [0, 0.076]], brass);
  // Subtle domed sapphire watch crystal glass
  const crystal = add(group, new THREE.SphereGeometry(0.28, 48, 16, 0, TAU, 0, 0.56),
    new THREE.MeshPhysicalMaterial({
      color: '#DFE9F2', ior: 1.76, specularIntensity: 0.85, transparent: true,
      opacity: 0.068, roughness: 0.10, metalness: 0, depthWrite: false,
    }), 0, DIAL_Y - 0.228, 0);
  crystal.raycast = () => {};

  const crown = new THREE.Group();
  crown.position.set(0, 0.028, -0.166);
  crown.rotation.x = -Math.PI / 2;
  group.add(crown);
  const crownMesh = turn(crown, [[0, 0], [0.012, 0], [0.012, 0.016], [0.022, 0.020],
    [0.024, 0.024], [0.024, 0.042], [0.019, 0.046], [0, 0.046]], brass);
  crownMesh.userData.action = 'watch';
  const flute = new THREE.CylinderGeometry(0.0013, 0.0013, 0.015, 8);
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * TAU;
    add(crown, flute, darkBrass, Math.cos(a) * 0.0238, 0.033, Math.sin(a) * 0.0238);
  }
  const bow = add(group, new THREE.TorusGeometry(0.028, 0.004, 10, 48), brass, 0, 0.030, -0.229);
  bow.rotation.x = -1.05;
  bow.scale.x = 1.23;

  const hinge = new THREE.Group();
  hinge.position.set(-0.169, 0.072, 0);
  group.add(hinge);
  const pin = add(group, new THREE.CylinderGeometry(0.0068, 0.0068, 0.058, 24), darkBrass, -0.169, 0.072);
  pin.rotation.x = Math.PI / 2;
  const lid = new THREE.Group();
  lid.position.x = 0.169;
  hinge.add(lid);
  const lidMesh = turn(lid, [[0, 0], [0.150, 0], [0.165, 0.002], [0.175, 0.005],
    [0.177, 0.010], [0.173, 0.016], [0.161, 0.020], [0.145, 0.024], [0, 0.024]], brass);
  lidMesh.userData.action = 'watch';
  ring(lid, 0.152, 0.0014, 0.021, darkBrass);
  ring(lid, 0.144, 0.0010, 0.023);
  ring(lid, 0.142, 0.0009, -0.0009, darkBrass);

  const engraving = canvasTexture(768, 768, (ctx, size) => {
    const c = size / 2;
    ctx.translate(c, c);
    for (const face of [0, 1]) {
      ctx.strokeStyle = face ? 'rgba(255,213,144,.72)' : 'rgba(70,43,25,.85)';
      ctx.lineWidth = face ? 1.5 : 2.8;
      for (let i = 0; i < 24; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 24);
        ctx.beginPath();
        ctx.moveTo(-7, 64 + face * 2);
        ctx.lineTo(-16, 187 + face * 2);
        ctx.lineTo(0, (i % 2 ? 294 : 331) + face * 2);
        ctx.lineTo(16, 187 + face * 2);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.strokeStyle = 'rgba(80,49,28,.80)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-35, -35, 70, 70);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-35, -35, 70, 70);
  });
  const etch = new THREE.MeshBasicMaterial({ map: engraving, transparent: true, depthWrite: false, color: '#BE975E' });
  const innerLidMat = lidMap
    ? new THREE.MeshStandardMaterial({ map: lidMap, transparent: true, metalness: 0.72, roughness: 0.34 })
    : etch;
  add(lid, new THREE.PlaneGeometry(0.284, 0.284), etch, 0, 0.0242).rotation.x = -Math.PI / 2;
  add(lid, new THREE.PlaneGeometry(0.286, 0.286), innerLidMat, 0, -0.0005).rotation.x = Math.PI / 2;
  return { group, hinge, hands, gears: [gearMain, gearPinion], dial, brassMat: brass, hits: [dial, lidMesh, caseMesh, crownMesh] };
}

function apertureTexture(texture) {
  // Use the native alpha edge within a narrow band around the registered aperture.
  // The sculpted DA3 plate supplies the remaining woodwork, lamp and tabletop.
  const { width: w, height: h } = texture.image;
  let bounds;
  const map = canvasTexture(w, h, (ctx) => {
    ctx.drawImage(texture.image, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h);
    let top = h, left = w, bottom = 0, right = 0;
    for (let y = 2; y < h - 2; y += 2) {
      for (let x = 2; x < w - 2; x += 2) {
        if (pixels.data[(y * w + x) * 4 + 3] < 128) {
          top = Math.min(top, y);
          left = Math.min(left, x);
          bottom = Math.max(bottom, y);
          right = Math.max(right, x);
        }
      }
    }
    bounds = [left / w, top / h, right / w, bottom / h];
    // Distance to the real transparent contour, including the lamp silhouette
    // and rounded corners. A rectangular mask would cut those corners off.
    const band = Math.ceil(h * 0.024);
    const x0 = Math.max(1, left - band - 1);
    const x1 = Math.min(w - 2, right + band + 1);
    const y0 = Math.max(1, top - band - 1);
    const y1 = Math.min(h - 2, bottom + band + 1);
    const distance = new Uint8Array(w * h).fill(255);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        distance[i] = pixels.data[i * 4 + 3] < 128 ? 0 :
          Math.min(255, distance[i - 1] + 1, distance[i - w] + 1, distance[i - w - 1] + 2, distance[i - w + 1] + 2);
      }
    }
    for (let y = y1; y >= y0; y--) {
      for (let x = x1; x >= x0; x--) {
        const i = y * w + x;
        distance[i] = Math.min(distance[i], distance[i + 1] + 1, distance[i + w] + 1,
          distance[i + w + 1] + 2, distance[i + w - 1] + 2);
      }
    }
    for (let i = 0; i < distance.length; i++) {
      pixels.data[i * 4 + 3] *= 1 - smoothstep(distance[i], band * 0.38, band);
    }
    ctx.putImageData(pixels, 0, 0);
  });
  return { map, bounds };
}

export async function buildAct3Compartment({ spatialPack: pack, textures, citySpatialPack }) {
  const surfaces = createSpatialSurfaces(pack, 2, { cutoutPortal: true });
  const { scene, camera } = surfaces;
  scene.background = ink;
  const props = new THREE.Group();
  scene.add(props);
  const city = makeCityExterior(scene, textures, { citySpatialPack });
  const aperture = apertureTexture(textures.frame);
  const [left, top, right, bottom] = aperture.bounds;
  const trimDepths = [
    plateDepth(pack, left - 0.018, 0.43), plateDepth(pack, right + 0.018, 0.43),
    plateDepth(pack, 0.50, top - 0.024), plateDepth(pack, 0.50, bottom + 0.032),
  ].filter((d) => d > 0.5).sort((a, b) => a - b);
  const frameDepth = trimDepths.length
    ? (trimDepths[Math.floor((trimDepths.length - 1) / 2)] + trimDepths[Math.floor(trimDepths.length / 2)]) / 2 - 0.12
    : 2.12;
  const frameMaterial = createNoirPropMaterial(aperture.map, { tint: '#FFFFFF', rimStrength: 0, fogDensity: 0 });
  const backingMaterial = createNoirPropMaterial(textures.frame, { tint: '#FFFFFF', rimStrength: 0, fogDensity: 0 });
  const { master, camera: intrinsics } = pack.camMeta;
  const plateAt = (depth, material) => placePlane(props, material,
    master.width * depth / intrinsics.fx, master.height * depth / intrinsics.fy,
    ...pointOnPlate(pack, 0.5, 0.5, depth));
  const frame = plateAt(frameDepth, frameMaterial);
  const backingDepth = Math.max(frameDepth + 0.28, pack.camMeta.depth_encoding.z_max_non_sky_m + 0.53);
  plateAt(backingDepth, backingMaterial).renderOrder = -9;

  // Plane 0: Real 3D Panoramic Window Glass Pane with live sliding/freezing/reversing raindrop trails!
  const glassRainMat = createWindowRainGlassMaterial();
  const winCenter = pointOnPlate(pack, (left + right) * 0.5, (top + bottom) * 0.5, frameDepth + 0.06);
  const winW = (right - left) * master.width * (frameDepth + 0.06) / intrinsics.fx * 1.04;
  const winH = (bottom - top) * master.height * (frameDepth + 0.06) / intrinsics.fy * 1.04;
  const glassPane = placePlane(props, glassRainMat, winW, winH, ...winCenter);
  glassPane.renderOrder = -3;
  // A reflection on the inside of the pane, clipped by the same stencil as the city.
  const ghostTex = textures.detectiveCorridor;
  const ghostMat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, stencilWrite:true, stencilWriteMask:0,
    stencilFunc:THREE.EqualStencilFunc, stencilRef:1,
    uniforms:{portrait:{value:ghostTex}, weight:{value:0}},
    vertexShader:`varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D portrait; uniform float weight; varying vec2 st;
      void main(){
        vec4 c=texture2D(portrait,vec2(1.-st.x,st.y));
        float falloff=smoothstep(.46,.87,st.y);
        gl_FragColor=vec4(c.rgb*vec3(.45,.69,1.)+vec3(.004,.009,.022),c.a*falloff*weight*.91);
      }`
  });
  const ghostH=winH*1.76;
  const ghost=placePlane(props,ghostMat,ghostH*ghostTex.image.width/ghostTex.image.height,ghostH,
    winCenter.x, winCenter.y-winH*.47,winCenter.z+.085);
  ghost.renderOrder=2;

  // Keep the exterior inside the native alpha aperture even where foreground
  // DA3 triangles separate during the watch dolly. Inside the aperture the
  // real skyline depth still goes to CinemaPost's optical gather.
  const portal = plateAt(frameDepth, new THREE.ShaderMaterial({
    uniforms: { uFrame: { value: textures.frame } },
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uFrame;
      varying vec2 vUv;
      void main() {
        if (texture2D(uFrame, vUv).a >= 0.5) discard;
        gl_FragColor = vec4(0.0);
      }`,
  }));
  portal.renderOrder = -100;
  city.world.traverse((object) => {
    if (!object.isMesh) return;
    object.material.stencilWrite = true;
    object.material.stencilRef = 1;
    object.material.stencilFunc = THREE.EqualStencilFunc;
    object.material.stencilWriteMask = 0;
  });

  const base = pointOnPlate(pack, 0.49, 0.862, plateDepth(pack, 0.49, 0.862));
  base.y += 0.016;
  base.z += 0.025;
  // Replace stretched desk texels at macro distance with a close-grained walnut inlay.
  const wood = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{amount:{value:0},light:{value:1},uLightning:{value:0}},
    vertexShader:`varying vec2 q; void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q; uniform float amount,light,uLightning;
    float hash(vec2 p){return fract(sin(dot(p,vec2(73.49,287.11)))*43758.53);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 p=mat2(.992,-.126,.126,.992)*q;
      p.y+=.028*noise(p*vec2(4.,8.))+.004*noise(p*vec2(14.,50.));
      float grain=.36*noise(p*vec2(10.,93.))+.31*noise(p*vec2(30.,460.))+.33*noise(p*vec2(83.,1600.));
      vec3 c=mix(vec3(.009,.004,.003),vec3(.110,.038,.018),grain*grain);
      float d=length(q-vec2(-.29,.13));
      float band=abs(q.x+.46*q.y+.22);
      c*=.32+1.65*exp(-d*d*9.)*light;
      c+=vec3(.016,.030,.056)*exp(-band*band*65.)*grain;
      // Transient cold-blue Manhattan lightning grazing reflection across lacquered walnut edge
      c+=vec3(.11,.19,.32)*uLightning*(.28+.72*grain)*smoothstep(-.35,.42,q.y);
      c*=.18+.82*smoothstep(.114,.184,length(q-vec2(.009,-.008)));
      gl_FragColor=vec4(c,amount*(1.-smoothstep(.16+amount*.29,.26+amount*.46,q.y)));
    }`
  });
  const inlay=placePlane(props,wood,4.8,3.6,base.x,base.y-.002,base.z);
  inlay.rotation.x=-Math.PI/2;
  inlay.renderOrder=-1;
  // Bit 0 belongs to the window portal. Bit 1 protects the watch during
  // the macro pass where reconstructed table relief crosses the inlay.
  Object.assign(wood,{depthTest:false,stencilWrite:true,stencilWriteMask:0,
    stencilFuncMask:2,stencilFunc:THREE.NotEqualStencilFunc,stencilRef:2});
  const deskShadow = canvasTexture(128, 128, (ctx) => {
    const falloff = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
    falloff.addColorStop(0, 'rgba(10,6,3,.76)');
    falloff.addColorStop(0.65, 'rgba(10,6,3,.34)');
    falloff.addColorStop(1, 'rgba(10,6,3,0)');
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 128, 128);
  });
  const contactShadow = placePlane(props, new THREE.MeshBasicMaterial({
    map: deskShadow, transparent: true, depthWrite: false,
  }), 0.33, 0.30, base.x, base.y - 0.004, base.z + 0.008);
  contactShadow.rotation.x = -Math.PI / 2;
  const watch = buildWatch(props, textures.watchDial, base, textures.watchLid);
  watch.group.traverse(obj=>{
    if(obj.isMesh && !obj.material.transparent) Object.assign(obj.material,{
      stencilWrite:true,stencilRef:2,stencilWriteMask:2,
      stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp
    });
  });
  watch.group.scale.setScalar(0.76);
  const dialCenter = base.clone().add(new THREE.Vector3(0, DIAL_Y * 0.76, 0));
  const overview = new THREE.Vector3(0, pack.eyeOffsetY, -0.042);
  const overviewAim = new THREE.Vector3(0, pack.eyeOffsetY - 0.057, -3.1);
  // 00:00 Bullet-Time Panoramic Stage: stays inside DA3 zero-stretch interior sweet spot
  // so gunmetal window frame & glassware stay razor-sharp while 5 exterior/foreground 3D layers swing in full depth!
  const bulletStage = new THREE.Vector3(0, pack.eyeOffsetY, -0.23);
  const bulletStageAim = new THREE.Vector3(0, pack.eyeOffsetY - 0.012, -3.1);
  // High-angle 58-degree hero macro close-up scaled for 0.76x heirloom watch (fills ~52% of viewport, tack-sharp!)
  const macroOffset = new THREE.Vector3(0.012, 0.45, 0.28).normalize().multiplyScalar(0.43);
  const macroAim = dialCenter.clone().add(new THREE.Vector3(-0.016, 0.012, 0.004));
  // Independent 2K Google Flow Banker's Lamp seated naturally on bare left walnut tabletop (ZERO old baked lamp!)
  const lampFoot = pointOnPlate(pack, 0.172, 0.858, plateDepth(pack, 0.172, 0.858));
  lampFoot.y += 0.008;
  lampFoot.z += 0.036;
  const lampShadow = placePlane(props, new THREE.MeshBasicMaterial({
    map: deskShadow, transparent: true, depthWrite: false,
  }), 0.30, 0.19, lampFoot.x, lampFoot.y - 0.003, lampFoot.z + 0.004);
  lampShadow.rotation.x = -Math.PI / 2;
  lampShadow.renderOrder = 1;
  let lampProp = null;
  const lampPropH = 0.41;
  const lampPos = lampFoot.clone().add(new THREE.Vector3(0.01, lampPropH * 0.72, 0.01));
  if (textures.bankersLamp) {
    const lampW = lampPropH * (textures.bankersLamp.image.width / textures.bankersLamp.image.height);
    const lampPropMat = createNoirPropMaterial(textures.bankersLamp, {
      tint: '#F5E8D4', rimColor: '#FFCF82', rimStrength: 0.28, fogDensity: 0,
    });
    lampProp = placePlane(props, lampPropMat, lampW, lampPropH, lampFoot.x, lampFoot.y + lampPropH * 0.49, lampFoot.z);
    lampProp.userData.action = 'lamp';
    lampProp.renderOrder = 3;
  }
  const lamp = placePlane(props, createLampGlowMaterial('#FFBD63', 0.34), 0.38, 0.26, lampPos.x, lampPos.y - 0.02, lampPos.z + 0.018);
  lamp.userData.action = 'lamp';
  lamp.renderOrder = 4;
  // Subtle warm light cone flowing strictly from UNDER the banker's lamp shade onto the walnut desktop
  const lampConeGeo = new THREE.ConeGeometry(0.28, 0.34, 20, 1, true);
  lampConeGeo.translate(0, -0.17, 0);
  const lampConeMat = createFlashlightConeMaterial('#F2C272', 0.10);
  const lampCone = new THREE.Mesh(lampConeGeo, lampConeMat);
  lampCone.position.set(lampFoot.x + 0.02, lampFoot.y + lampPropH * 0.64, lampFoot.z - 0.01);
  lampCone.rotation.z = 0.14;
  lampCone.renderOrder = 2;
  props.add(lampCone);
  // Restrained warm dust specks drifting strictly beneath the banker's lamp green-glass shade
  const lampDust = createLampDustField({
    center: new THREE.Vector3(lampFoot.x + 0.02, lampFoot.y + lampPropH * 0.62, lampFoot.z),
    radius: 0.25, height: 0.30, count: 48, seed: 19363,
  });
  props.add(lampDust.mesh);
  const cabinMotes = createTimeMotesField({ count: 110, width: 3.4, height: 2.2, depthStart: -0.7, depthEnd: -2.6, seed: 1937 });
  props.add(cabinMotes.mesh);

  const key = new THREE.PointLight('#FFD18A', 2.4, 3.4, 2);
  key.position.copy(lampPos).add(new THREE.Vector3(0.14, 0.12, 0.28));
  surfaces.setUniforms({
    uLampPos: key.position,
    uWindowPos: pointOnPlate(pack, (left + right) / 2, (top + bottom) / 2, frameDepth + 0.22),
  });
  const fill = new THREE.HemisphereLight('#B8CCE8', '#523424', 0.82);
  const edge = new THREE.DirectionalLight('#FFCA84', 0.72);
  edge.position.set(1.2, 2.5, -2.3);
  // Dedicated transient cold-blue lightning rim directional light striking brass watch bezel & walnut desk from the window
  const lightningRim = new THREE.DirectionalLight('#8CC4FF', 0.0);
  lightningRim.position.set(-0.2, 1.4, -4.5);
  const macroKey = new THREE.PointLight('#FFE2B0', 0.82, 1.8, 2);
  macroKey.position.copy(dialCenter).add(new THREE.Vector3(-0.33, 0.21, 0.18));
  props.add(key, fill, edge, lightningRim, macroKey);

  const ticketRoot = new THREE.Group();
  ticketRoot.position.copy(pointOnPlate(pack, 0.642, 0.892, plateDepth(pack, 0.642, 0.892) - 0.02));
  ticketRoot.position.y += 0.020;
  // Lie cleanly flat on the walnut tabletop (all 4 corners 100% above desk, generous gap from both watch & radio!)
  ticketRoot.rotation.set(-Math.PI / 2 + 0.035, 0, -0.11);
  props.add(ticketRoot);
  const ticketShadow = placePlane(ticketRoot, new THREE.MeshBasicMaterial({
    map: deskShadow, transparent: true, depthWrite: false, opacity: 0.72,
  }), 0.25, 0.13, 0.004, -0.004, -0.006);
  ticketShadow.renderOrder = 2;
  const card = new THREE.Group();
  ticketRoot.add(card);
  const backMap = canvasTexture(1024, 466, (ctx, w, h) => ticketArt(ctx, w, h, true, 'THE DOOR AT THE END LEADS BACK.'));
  const frontMaterial = createNoirPropMaterial(textures.ticket, { fogDensity: 0, rimStrength: 0.045 });
  const backMaterial = createNoirPropMaterial(backMap, { fogDensity: 0, rimStrength: 0.055 });
  frontMaterial.side = backMaterial.side = THREE.FrontSide;
  const face = placePlane(card, frontMaterial, 0.215, 0.098, 0, 0, 0.0014);
  const reverse = placePlane(card, backMaterial, 0.215, 0.098, 0, 0, -0.0014);
  face.renderOrder = reverse.renderOrder = 3;
  reverse.rotation.y = Math.PI;
  for (const mesh of [face, reverse]) mesh.userData.action = 'ticket';

  // Hidden Phosphor Ink Clue on the dark desktop: visible ONLY when the Banker's Lamp is turned OFF!
  const uvInkTex = canvasTexture(512, 160, (ctx, w, h) => {
    ctx.font = '600 32px Cinzel, Georgia, serif';
    ctx.fillStyle = 'rgba(130, 224, 180, 0.92)';
    ctx.textAlign = 'center';
    ctx.fillText('TUNE WIRELESS · 1200 kHz', w * 0.5, h * 0.58);
  });
  const uvInkMat = new THREE.MeshBasicMaterial({
    map: uvInkTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
  });
  const uvInk = placePlane(props, uvInkMat, 0.36, 0.115, base.x - 0.355, base.y + 0.015, base.z - 0.14);
  uvInk.rotation.set(-Math.PI / 2, 0, -0.05);
  uvInk.renderOrder = 4;

  const exit = placePlane(props, new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false,
  }), 0.34, 0.88, ...pointOnPlate(pack, 0.94, 0.52, 1.74));
  exit.userData.action = 'exit';
  // Independent 2K Google Flow 1936 Pullman Tabletop Wireless Radio seated cleanly on far-right walnut desk (zero overlap with ticket!)
  const radioFoot = pointOnPlate(pack, 0.838, 0.862, plateDepth(pack, 0.838, 0.862));
  radioFoot.y += 0.006;
  radioFoot.z += 0.044;
  const radioShadow = placePlane(props, new THREE.MeshBasicMaterial({
    map: deskShadow, transparent: true, depthWrite: false,
  }), 0.32, 0.19, radioFoot.x, radioFoot.y - 0.003, radioFoot.z + 0.004);
  radioShadow.rotation.x = -Math.PI / 2;
  radioShadow.renderOrder = 1;
  let radioProp = null;
  let radioEyeGlow = null;
  const radioPropH = 0.205;
  const radioCenter = radioFoot.clone().add(new THREE.Vector3(0, radioPropH * 0.48, 0));
  if (textures.wirelessRadio) {
    const radioW = radioPropH * (textures.wirelessRadio.image.width / textures.wirelessRadio.image.height);
    const radioMat = createNoirPropMaterial(textures.wirelessRadio, {
      tint: '#F4EBDD', rimColor: '#DFB66E', rimStrength: 0.30, fogDensity: 0,
    });
    radioProp = placePlane(props, radioMat, radioW, radioPropH, radioCenter.x, radioCenter.y, radioCenter.z);
    radioProp.userData.action = 'glass';
    radioProp.renderOrder = 3;
    // Aligned dead-center onto the emerald Magic Eye tuning tube on the right lower face of the radio!
    radioEyeGlow = placePlane(props, createLampGlowMaterial('#62E8A2', 0.34), 0.056, 0.056,
      radioCenter.x + radioW * 0.245, radioCenter.y - radioPropH * 0.115, radioCenter.z + 0.014);
    radioEyeGlow.renderOrder = 4;
  }
  const glassHit = placePlane(props, new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false,
  }), 0.38, 0.30, radioCenter.x, radioCenter.y, radioCenter.z + 0.02);
  glassHit.userData.action = 'glass';
  const windowHit = placePlane(props, new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false,
  }), 2.0, 0.95, ...pointOnPlate(pack, 0.50, 0.45, frameDepth + 0.05));
  windowHit.userData.action = 'sky';

  const dialPlane = new THREE.Plane();
  const contact = new THREE.Vector3();
  let context;
  let debug = 0;
  let watchMode = false;
  let focus = 0;
  let lid = 0;
  let velocity = 0;
  let dialAngle = null;
  let drag = false;
  let lampOn = true;
  let lampAmount = 1;
  let entrySettle = 1;
  let ticketFlipped = false;
  let flip = 0;
  let manualWatch = false;
  let macroOverride = false;
  let bulletTime = 0;
  let manualTime = false;
  let lastScrollPhase = -1;
  let rewindHoldAge = 0;
  let rewindLogged = false;
  let watchHover = 0;
  let ticketHover = 0;
  let lampHover = 0;
  let radioHover = 0;

  function focusWatch(on) {
    watchMode = Boolean(on);
    manualWatch = watchMode;
    macroOverride = watchMode;
    if (!on) drag = false;
    return watchMode;
  }

  function resumeFlow(timeSystem = context?.timeSystem) {
    watchMode = manualWatch = macroOverride = drag = false;
    manualTime = true;
    dialAngle = null;
    if (timeSystem) timeSystem.targetTimeScale = 1.0;
    return true;
  }

  function setDialAngle(degrees, timeSystem = context?.timeSystem) {
    if (!Number.isFinite(degrees)) throw new TypeError('Dial angle must be finite.');
    manualTime = true;
    let angle = mod(degrees + 180, 360) - 180;
    if (angle === -180 && degrees > 0) angle = 180;
    dialAngle = Math.abs(angle) <= 4 ? 0 : angle;
    timeSystem?.setDialAngle(dialAngle);
    // Turning the minute hand to 12:00 (00:00) outside an active hand drag releases into
    // the Panoramic Bullet-Time 3D Depth Stage so sliding the screen showcases frozen depth!
    if (dialAngle === 0 && !drag) {
      macroOverride = false;
      watchMode = false;
      manualWatch = false;
    }
    return dialAngle;
  }

  function getInteractiveHits(raycaster) {
    if (debug) return [];
    const hits = pickProps(raycaster, watchMode ? watch.hits : [...watch.hits, ...(lampProp ? [lampProp] : []), lamp, face, reverse, ...(radioProp ? [radioProp] : []), glassHit, exit, windowHit]);
    return hits.map((hit) => hit.id === 'dial' && (!watchMode || lid < 0.95) ? { ...hit, id: 'watch' } : hit);
  }

  function handlePointerMove(raycaster) {
    if (!drag || !watchMode) return false;
    dialPlane.setComponents(0, 1, 0, -DIAL_Y).applyMatrix4(watch.group.matrixWorld);
    if (!raycaster.ray.intersectPlane(dialPlane, contact)) return false;
    watch.group.worldToLocal(contact);
    if (Math.hypot(contact.x, contact.z) < 0.021) return false;
    const previous = dialAngle;
    setDialAngle(THREE.MathUtils.radToDeg(Math.atan2(contact.x, -contact.z)));
    if (previous === null || Math.round(dialAngle / 6) !== Math.round(previous / 6)) context?.onWatchTick();
    return true;
  }

  function toggleLamp() {
    lampOn = !lampOn;
    context?.onLamp(lampOn);
    return lampOn;
  }
  function flipTicket() { ticketFlipped = !ticketFlipped; return ticketFlipped; }

  return {
    ...surfaces, dialAnchor:dialCenter, focusWatch, resumeFlow, setDialAngle, toggleLamp, flipTicket, getInteractiveHits, handlePointerMove,
    getAnchors() {
      return {
        watch: dialCenter.clone(),
        lamp: lampPos.clone(),
        ticket: ticketRoot.position.clone(),
        radio: radioCenter.clone(),
        sky: winCenter.clone().add(new THREE.Vector3(0.08, 0.14, 0)),
      };
    },
    getDialWorldPoint(angleDeg, radiusFrac = 0.72) {
      const rad = THREE.MathUtils.degToRad(angleDeg);
      const r = 0.072 * radiusFrac;
      const local = new THREE.Vector3(Math.sin(rad) * r, DIAL_Y, -Math.cos(rad) * r);
      watch.group.updateWorldMatrix(true, false);
      return watch.group.localToWorld(local);
    },
    getHotspots() {
      if (watchMode || focus>.2 || bulletTime>.4) return [];
      return [
        { id: 'watch', label: '黄铜怀表', pos: dialCenter },
        { id: 'lamp', label: '银行家台灯', pos: lampPos },
        { id: 'ticket', label: '翻转车票', pos: ticketRoot.position },
        { id: 'glass', label: '车载电台', pos: glassHit.position },
      ];
    },
    get metrics() { return { reflection:ghostMat.uniforms.weight.value, watchMode, focusAmount: focus, bulletTime, lidAngle: lid, dialAngle, dragging: drag, lampOn, ticketFlipped, spatialCity: Boolean(city.city) }; },
    setDebugMode(mode) {
      debug = mode;
      surfaces.setDebugMode(mode);
      city.city?.setDebugMode(mode);
      props.visible = !mode;
      city.world.visible = !mode;
    },
    reset() {
      focusWatch(false);
      rewindLogged=false; rewindHoldAge=0;
      focus = lid = velocity = flip = bulletTime = 0;
      dialAngle = null;
      manualWatch = false;
      macroOverride = false;
      manualTime = false;
      lastScrollPhase = -1;
      ticketFlipped = false;
      lampOn = true;
      lampAmount = 1;
      entrySettle = 0;
    },
    handlePointerDown(hit, raycaster) {
      if (watchMode && !hit) return focusWatch(false);
      if (hit?.id === 'watch') return focusWatch(true);
      if (hit?.id === 'dial') {
        drag = true;
        handlePointerMove(raycaster);
        return true;
      }
      if (hit?.id === 'lamp') return toggleLamp();
      if (hit?.id === 'ticket') return flipTicket();
      if (hit?.id === 'glass') { context?.onGlassClink(); return true; }
      if (hit?.id === 'sky') return context?.onTriggerLightning();
      if (hit?.id === 'exit') return context?.onExitCompartment();
      return false;
    },
    handlePointerUp() {
      const wasDragging = drag;
      drag = false;
      if (wasDragging && dialAngle === 0) {
        macroOverride = false;
        watchMode = false;
        manualWatch = false;
      }
    },
    update(dt, ctx) {
      context = ctx;
      const { worldTime: time, pointer, pAct: p, frozenGlow, storm, timeSystem, rewind = 0 } = ctx;
      // Scroll-choreographed Hero Watch Macro Close-Up (特写) + 00:00 Bullet-Time Freeze + Time Reversal (倒流)!
      // Clicking or dragging the watch immediately overrides with 100% manual control.
      const scrollMacro = manualTime ? 0 : smoothstep(p, 0.30, 0.53);
      if (!manualTime && timeSystem) {
        let phase = 0;
        if (p >= 0.44 && p < 0.62) phase = 1;      // Accelerate forward
        else if (p >= 0.62 && p < 0.72) phase = 2; // 00:00 Bullet-Time Freeze
        else if (p >= 0.72 && p < 0.88) phase = 3; // -1.5x Reverse Time (倒流!)
        if (phase !== lastScrollPhase) {
          lastScrollPhase = phase;
          if (phase === 0) { dialAngle = null; timeSystem.targetTimeScale = 1.0; }
          else if (phase === 1) { dialAngle = 82; timeSystem.setDialAngle(82); context?.onWatchTick(); }
          else if (phase === 2) { dialAngle = 0; timeSystem.setDialAngle(0); context?.onWatchTick(); }
          else if (phase === 3) { dialAngle = -180; timeSystem.setDialAngle(-180); context?.onWatchTick(); }
        }
      }
      const hoverId = ctx.hoveredId || '';
      watchHover = damp(watchHover, (hoverId === 'watch' || hoverId === 'dial') && !watchMode ? 1 : 0, 10, dt);
      ticketHover = damp(ticketHover, hoverId === 'ticket' ? 1 : 0, 10, dt);
      lampHover = damp(lampHover, hoverId === 'lamp' ? 1 : 0, 10, dt);
      radioHover = damp(radioHover, hoverId === 'glass' ? 1 : 0, 10, dt);
      const isFrozenStage = !ctx.frameDial && (frozenGlow > 0.16 || Boolean(timeSystem?.frozen)) && !drag && !macroOverride;
      bulletTime = damp(bulletTime, isFrozenStage ? 1 : 0, 5.4, dt);
      const effectiveFocusTarget = (macroOverride || ctx.frameDial) ? 1 : (isFrozenStage ? 0 : scrollMacro);
      // Close lid neatly during Panoramic Bullet-Time; subtly crack open 0.10 rad invitingly on 3D hover!
      const lidOpenTarget = (ctx.frameDial || manualWatch || (scrollMacro > 0.25 && !isFrozenStage))
        ? OPEN_ANGLE
        : (watchHover * 0.11);

      ghostMat.uniforms.weight.value=damp(ghostMat.uniforms.weight.value,ctx.reflection?1:0,4.6,dt);
      ghost.visible=ghostMat.uniforms.weight.value>.002;
      ghost.position.x=winCenter.x+pointer.x*winW*.055;
      city.update({ ...ctx, bulletTime });
      surfaces.setUniforms({
        uTime: time, uWorldTime: time, uLampOn: lampAmount, uLightning: storm.bounce,
        uFrozenGlow: frozenGlow, uRewind: rewind,
      });
      const steps = Math.max(1, Math.ceil(dt * 180));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        velocity += ((lidOpenTarget - lid) * 300 - velocity * 22) * h;
        lid += velocity * h;
        if (lid < 0) lid = velocity = 0;
      }
      watch.hinge.rotation.z = lid;
      focus = damp(focus, effectiveFocusTarget, 5.7, dt);
      inlay.visible=focus>.12;
      wood.uniforms.amount.value=smoothstep(focus,.12,.47);
      wood.uniforms.light.value=.32+.68*lampAmount;
      wood.uniforms.uLightning.value=storm.bounce;
      watch.hands[0].rotation.y = -(dialAngle === null ? 0.17 : dialAngle / 12 * Math.PI / 180);
      watch.hands[1].rotation.y = -(dialAngle === null ? 0.49 : dialAngle * Math.PI / 180);
      watch.hands[2].rotation.y = -mod(time, 60) / 60 * TAU;
      // Meshing 3D escapement gears spin forward, lock dead at 00:00, and whip backward in reverse time!
      watch.gears[0].rotation.y = -time * 1.45;
      watch.gears[1].rotation.y = time * (1.45 * 1.6) + Math.PI / 10;
      watch.dial.material.emissive.set(rewind > 0.05 ? '#8DB8F6' : '#FFE5AE');
      watch.dial.material.emissiveIntensity = frozenGlow * 0.16 + rewind * 0.12;
      // Multi-material lightning glint on brass watch bezel & case rim
      watch.brassMat.emissive.set('#4A7CC2');
      watch.brassMat.emissiveIntensity = storm.bounce * 0.24;
      cabinMotes.material.uniforms.uWorldTime.value = time;
      cabinMotes.material.uniforms.uRewind.value = rewind;
      cabinMotes.material.uniforms.uFrozen.value = frozenGlow;
      cabinMotes.mesh.position.set(-pointer.x * 0.34 * bulletTime, -pointer.y * 0.12 * bulletTime, 0);
      cabinMotes.material.uniforms.uOpacity.value = 0.18 + focus * 0.14 + bulletTime * 0.24;
      lampAmount = damp(lampAmount, lampOn ? 1 : 0, 12, dt);
      lamp.material.uniforms.uTime.value = time;
      lamp.material.uniforms.uOpacity.value = lampAmount * (0.48 + lampHover * 0.22);
      lampDust.mesh.visible = lampAmount > 0.04 && focus < 0.78;
      if (lampDust.mesh.visible) {
        lampDust.material.uniforms.uWorldTime.value = time;
        lampDust.material.uniforms.uStrength.value = lampAmount * (1 - focus * 0.85);
      }
      if (lampProp) {
        lampProp.material.uniforms.uLightLevel.value = lerp(0.14, 0.94, lampAmount) + lampHover * 0.16;
        lampProp.material.uniforms.uLightning.value = storm.bounce * 0.86;
      }
      if (radioProp) {
        radioProp.material.uniforms.uLightLevel.value = lerp(0.16, 0.54, lampAmount) + radioHover * 0.20;
        radioProp.material.uniforms.uLightning.value = storm.bounce * 0.72;
        radioProp.position.y = radioCenter.y + radioHover * 0.008;
      }
      if (radioEyeGlow) {
        // Delicate dual-harmonic emerald vacuum-tube breathing glow
        const eyeBreath = 0.78 + 0.15 * Math.sin(time * 1.85) + 0.07 * Math.sin(time * 4.3 + 0.8);
        radioEyeGlow.material.uniforms.uTime.value = time * 1.4;
        radioEyeGlow.material.uniforms.uOpacity.value = (0.34 + radioHover * 0.36 + (lampOn ? 0 : 0.30)) * eyeBreath;
        radioEyeGlow.scale.setScalar(0.94 + eyeBreath * 0.12);
      }
      lampConeMat.uniforms.uTime.value = time;
      lampConeMat.uniforms.uStrength.value = lampAmount * (0.92 + lampHover * 0.35) * (1 - focus * 0.65);
      uvInkMat.opacity = damp(uvInkMat.opacity, lampOn ? 0 : 0.86, 8, dt);
      glassRainMat.uniforms.uWorldTime.value = time;
      glassRainMat.uniforms.uLightning.value = storm.bounce;
      glassRainMat.uniforms.uFrozen.value = frozenGlow;
      glassRainMat.uniforms.uRewind.value = rewind;
      frame.material.uniforms.uLightLevel.value = backingMaterial.uniforms.uLightLevel.value = lerp(0.13, 0.44, lampAmount);
      frame.material.uniforms.uLightning.value = storm.bounce * 0.96;
      key.intensity = lampAmount * (2.25 + lampHover * 0.55);
      macroKey.intensity = (0.30 + focus * 0.42 + bulletTime * 0.32 + watchHover * 0.42) * (0.48 + lampAmount * 0.52);
      fill.intensity = 0.24 + lampAmount * 0.32;
      edge.intensity = 0.72 + storm.bounce * 2.8 + rewind * 0.78 + bulletTime * 0.48;
      lightningRim.intensity = storm.bounce * 4.8;
      frontMaterial.uniforms.uLightLevel.value = backMaterial.uniforms.uLightLevel.value = lerp(0.20, 0.68, lampAmount) + ticketHover * 0.22;
      flip = damp(flip, ticketFlipped ? Math.PI : 0, 9.5, dt);
      card.rotation.y = flip;
      // Local +Z is world +Y (UP) since ticketRoot is rotated -PI/2 around X: lifts cleanly above desk during hover & 180° flip!
      card.position.z = ticketHover * 0.020 + Math.sin(flip) * 0.095;
      card.rotation.x = ticketHover * 0.08;
      ticketShadow.material.opacity = lerp(0.72, 0.32, clamp(ticketHover * 0.5 + Math.sin(flip), 0, 1));

      // Balanced Cinema 00:00 Bullet-Time orbital head-shift parallax (strong 3D depth without over-swinging window frame)
      const orbX = clamp(pointer.x + (ctx.bulletDragX || 0), -1.15, 1.15);
      const orbY = clamp(pointer.y + (ctx.bulletDragY || 0), -0.85, 0.85);
      const latAmp = lerp(0.18, 0.36, bulletTime);
      const vertAmp = lerp(0.056, 0.105, bulletTime);
      const basePos = overview.clone().lerp(bulletStage, bulletTime);
      const baseAim = overviewAim.clone().lerp(bulletStageAim, bulletTime);
      const wide=Math.min(.38,Math.max(0,innerWidth/innerHeight-1.8));
      baseAim.y-=wide*.56*(1-bulletTime);
      // Inertial step-in arrival glide (1.15s cubic ease-out) so stepping through Compartment No. 0 door never stops dead!
      entrySettle = ctx.isScreenshot ? 1 : Math.min(1, entrySettle + dt / 1.15);
      const settleEase = 1 - Math.pow(1 - entrySettle, 3);
      const arrivalBackZ = (1 - settleEase) * 0.30 * (1 - focus);
      const arrivalLiftY = (1 - settleEase) * 0.028 * (1 - focus);
      camera.position.copy(basePos).add(new THREE.Vector3(
        orbX * latAmp + p * 0.05 * (1 - bulletTime),
        orbY * vertAmp + arrivalLiftY,
        -p * 0.14 * (1 - bulletTime) + arrivalBackZ,
      ));
      const portrait = clamp((0.96 - innerWidth/innerHeight)/0.54, 0, 1);
      camera.position.lerp(dialCenter.clone().addScaledVector(macroOffset, Math.max(1,.89*innerHeight/innerWidth)), focus);
      // Restrained counter-aim orbital pivot in 00:00 Bullet-Time keeps window framing rock-solid while layers separate cleanly!
      const aimX = orbX * lerp(0.02, -0.052, bulletTime);
      const aimY = orbY * lerp(0.015, -0.022, bulletTime);
      const aim = baseAim.add(new THREE.Vector3(aimX, aimY, 0));
      // Keep the watch inside the frame during the entire rack, including
      // the halfway position where interpolating look-at points lost the dial.
      const sight=aim.sub(basePos).normalize();
      const goal=macroAim.clone().add(new THREE.Vector3(.014*portrait,0,0)).sub(camera.position).normalize();
      camera.lookAt(camera.position.clone().add(sight.lerp(goal,focus).normalize()));
      if (bulletTime > 0.05 && focus < 0.25) {
        camera.rotateZ(-orbX * 0.016 * bulletTime * (1 - focus * 4));
      }
      if (rewind > 0.94) {
        rewindHoldAge += dt;
        if (rewindHoldAge > 2.0 && !rewindLogged) {
          rewindLogged = true;
          context?.onRetrogradeDiscovery?.();
        }
      } else {
        rewindHoldAge = 0;
      }
      // Razor-crisp optical focus discipline:
      // - Gazing out window / 00:00 Bullet-Time: Manhattan skyline & Brooklyn Bridge (24..60m) are 100% TACK SHARP,
      //   while foreground velvet curtains, watch & close viaduct steel (-5.6m) separate cleanly into 35mm cinema bokeh!
      // - Gazing down at desk: watch, ticket & mahogany desk tack sharp; exterior softens gently!
      const gazeOut = smoothstep(pointer.y, -0.42, -0.02);
      const overviewFocus = lerp(1.9, 38.0, gazeOut);
      const overviewRange = lerp(1.6, 34.0, gazeOut);
      const cityFocus = 40.0;
      // Lock optical focal plane onto exact camera-to-dial distance during Watch Macro so numerals & gears stay razor-sharp!
      const watchDist = Math.max(0.28, camera.position.distanceTo(dialCenter));
      return {
        focusDist: lerp(lerp(overviewFocus, cityFocus, bulletTime), watchDist, focus),
        focusRange: lerp(lerp(overviewRange, 36.0, bulletTime), 0.92, focus),
        strength: lerp(lerp(0.39, 0.61, bulletTime), 0.42, focus),
        bokehRadius: lerp(lerp(8.2, 10.2, bulletTime), 7.4, focus),
        opticBlur: Math.sin(focus * Math.PI) * 0.22,
      };
    },
  };
}
