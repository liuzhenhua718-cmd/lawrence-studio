import { createNegative } from './core/negative.js';
import { CinemaCuts } from './core/cuts.js';
import * as THREE from '../vendor/three.module.js';
import { loadSpatialActPack } from './core/spatial_v4.js';
import { CinemaPostV4 } from './core/post_v4.js';
import { WorldTimeSystem } from './core/time_system.js';
import { CorridorAudioEngine } from './core/corridor_audio.js';
import { SunburstReticleCursor } from './core/cursor.js?v=22.1';
import { createNoirInteractions } from './core/noir_interactions.js';
import { buildAct1Station } from './acts/v4_act1_station.js';
import { buildAct2Corridor } from './acts/v4_act2_corridor.js';
import { buildAct3Compartment } from './acts/v4_act3_compartment.js';
import { buildAct4Terminus } from './acts/v4_act4_terminus.js';
import { canvasTexture, clamp, damp, mod, smoothstep } from './acts/v4_shared.js';
import { dialArt, ticketArt } from './acts/prop_art.js';

const params = new URLSearchParams(location.search);
const screenshot = params.get('screenshot') === '1';
const debug = params.get('debug') === '1';
const reducedMotion = params.get('reducedMotion') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const starts = [0, 0.25, 0.56, 0.80, 1];
const element = (id) => document.getElementById(id);
const canvas = element('express-stage');
const veil = element('door-veil');
const header = element('hud-header');
const openingTitle = element('opening-title');
const openingCue = element('opening-cue');
const openingAudioBtn = element('opening-audio-btn');
const finale = element('finale-title');
const whisper = element('diegetic-whisper');
const sound = element('sound-toggle');
const debugBar = element('debug-bar');
const chapterRail = element('chapter-rail');
const watchDock = element('watch-dock');
const actToolBtn = element('act-tool-btn');
const switchLight = element('light-switch');
switchLight.onclick=()=>{
  if(state.act===1) corridor.toggleFlashlight();
  if(state.act===2) compartment.toggleLamp();
};
const expressWatch = element('express-watch');
const hotspotLayer = element('hotspot-layer');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
renderer.setSize(innerWidth, innerHeight, false);
const post = new CinemaPostV4(renderer, { isReducedMotion: reducedMotion });
const timeSystem = new WorldTimeSystem();
const audio = new CorridorAudioEngine(timeSystem);
audio.setMuted(true);
const cursor = new SunburstReticleCursor({ disabled: screenshot || reducedMotion });
const textureLoader = new THREE.TextureLoader();

const ASSET_VER = '49';
async function loadTexture(path) {
  const sep = path.includes('?') ? '&' : '?';
  const texture = await textureLoader.loadAsync(`${path}${sep}v=${ASSET_VER}`);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

async function optionalTexture(path, fallback) {
  try { return await loadTexture(path); }
  catch { return fallback(); }
}

async function optionalPack(path, opts = {}) {
  try { return await loadSpatialActPack(path, renderer, opts); }
  catch { return null; }
}

async function loadTextures() {
  const files = {
    detective: 'props/detective_station.png', detectiveCorridor: 'props/detective_corridor.png',
    compartmentDoor: 'props/compartment_door.png',
    redDoor: 'props/final_red_door.png', frame: 'props/compartment_frame.png',
    clue1: 'props/clue_mark_1.png', clue2: 'props/clue_mark_2.png', clue3: 'props/clue_mark_3.png',
    panorama: 'city/manhattan_panorama.png', cityMid: 'city/city_mid.png', cityNear: 'city/city_near.png',
  };
  const required = Object.entries(files).map(async ([key, file]) => [key, await loadTexture(`assets/${file}`)]);
  const ticket = optionalTexture('assets/props/midnight_ticket.png', () =>
    canvasTexture(1024, 466, (ctx, w, h) => ticketArt(ctx, w, h, false)));
  const watchPlate = optionalTexture('assets/props/pocket_watch_hero.png', () => null);
  const watchDialDirect = optionalTexture('assets/props/watch_dial_v5.png', () => null);
  const watchLid = optionalTexture('assets/props/pocket_watch_lid.png', () => null);
  const corridorFgArch = optionalTexture('assets/props/corridor_fg_arch.png', () => null);
  const stationFgPillar = optionalTexture('assets/props/station_fg_pillar.png', () => null);
  const viaductFg = optionalTexture('assets/city/viaduct_fg_v6.png', () => null);
  const cityNearV6 = optionalTexture('assets/city/city_near_v6.png', () => null);
  const terminusDoor = optionalTexture('assets/props/terminus_door_v6.png', () => null);
  const bankersLamp = optionalTexture('assets/props/bankers_lamp_v7.png', () => null);
  const wirelessRadio = optionalTexture('assets/props/wireless_radio_v7.png', () => null);
  const detectiveRain = optionalTexture('assets/props/detective_rain_v7.png', () => null);
  const [ready, ticketMap, watchPhoto, watchDialImg, watchLidMap, corridorFgArchMap, stationFgPillarMap, viaductFgMap, cityNearV6Map, terminusDoorMap, bankersLampMap, wirelessRadioMap, detectiveRainMap] = await Promise.all([
    Promise.all(required), ticket, watchPlate, watchDialDirect, watchLid, corridorFgArch, stationFgPillar, viaductFg, cityNearV6, terminusDoor, bankersLamp, wirelessRadio, detectiveRain,
  ]);
  const watchDial = canvasTexture(1024, 1024, (ctx, size) => {
    if (watchDialImg) {
      ctx.drawImage(watchDialImg.image, 0, 0, size, size);
      return;
    }
    if (!watchPhoto) {
      dialArt(ctx, size);
      return;
    }
    // The hero artwork is an open hunter watch. Project only its enamel dial
    // onto the 3D dial, leaving the brass case, lid and hands free to move.
    const { width, height } = watchPhoto.image;
    ctx.drawImage(watchPhoto.image, width * 0.539, height * 0.345, width * 0.392, height * 0.551, 0, 0, size, size);
  });
  watchPhoto?.dispose();
  watchDialImg?.dispose();
  return {
    ...Object.fromEntries(ready), ticket: ticketMap, watchDial, watchLid: watchLidMap,
    corridorFgArch: corridorFgArchMap, stationFgPillar: stationFgPillarMap,
    viaductFg: viaductFgMap, cityNearV6: cityNearV6Map, terminusDoor: terminusDoorMap,
    bankersLamp: bankersLampMap, wirelessRadio: wirelessRadioMap, detectiveRain: detectiveRainMap,
  };
}

let assets;
try {
  assets = await Promise.all([
    loadTextures(), loadSpatialActPack('spatial/act1_station', renderer),
    loadSpatialActPack('spatial/act2_corridor', renderer, { cutoutPortal: true }),
    loadSpatialActPack('spatial/act3_compartment', renderer, { cutoutPortal: true }),
    optionalPack('spatial/act3_city'),
    optionalPack('spatial/act4_terminus', { cutoutPortal: false }),
  ]);
} catch (error) {
  element('stage-loader').innerHTML = '<p class="loader-mark">The film could not load. Reload to retry.</p>';
  throw error;
}
const [textures, stationPack, corridorPack, compartmentPack, citySpatialPack, terminusPack] = assets;
const [station, corridor, compartment, terminus] = await Promise.all([
  buildAct1Station({ renderer, textures, spatialPack: stationPack }),
  buildAct2Corridor({ renderer, textures, spatialPack: corridorPack }),
  buildAct3Compartment({ renderer, textures, spatialPack: compartmentPack, citySpatialPack }),
  terminusPack ? buildAct4Terminus({ renderer, textures, spatialPack: terminusPack }) : null,
]);
const cuts = new CinemaCuts(post,textures);
const act4Scene = terminus || corridor;
const acts = [station, corridor, compartment, act4Scene];
const pointer = new THREE.Vector2();
const aim = new THREE.Vector2();
// Chapter I camera rig: heavy pointer smoothing, orbit around a mid-depth pivot,
// horizon roll and scroll-velocity lens breathing. Per act: [lateral m, vertical m, pivot min, pivot max].
const rigPointer = new THREE.Vector2();
const RIG = [[0.48, 0.18, 6, 14], [0.28, 0.12, 3, 8], [0.16, 0.06, 1.6, 3.5], [0.32, 0.13, 2.5, 7]];
const rigFwd = new THREE.Vector3(), rigRight = new THREE.Vector3(), rigUp = new THREE.Vector3(), rigPivot = new THREE.Vector3();
let rigAmount = 0, rigVelocity = 0, rigLastP = 0;
const pickRay = new THREE.Raycaster();
const state = {
  act: 0, p: 0, pTarget: 0, loops: 0, transition: null, departure: null, debug: 0,
  dragPointer: null, doorDragX: null, wheelDragX: null, fogDrag: false, fogOriginX: 0, fogOriginY: 0, fogMoved: false,
  bulletDrag: false, bulletDragTargetX: 0, bulletDragTargetY: 0, bulletDragX: 0, bulletDragY: 0,
  hoverDirty: false, hoverTimer: 0, hoveredId: '',
  frozenGlow: 0, wasFrozen: false, focus: null, lastHint: '', hintUntil: 0,
  minScale: 1.0, maxScale: 1.0,
};

const interactions = createNoirInteractions({
  audio,
  cursor,
  onHint: hint,
  onPunchTicket() { station.punchTicket(); },
  onUnlockCompartment() { corridor.unlockCompartmentDoor(); },
  onReplayLoop() {
    clearFinale();
    station.punchTicket();
  },
  getTelemetry() {
    return {
      lightningCount: storm.count,
      minScale: state.minScale,
      maxScale: state.maxScale,
      loops: state.loops,
    };
  },
  isScreenshot: screenshot,
});

const negative = createNegative({audio,interactions,canvas,hint,reducedMotion});
const storm = { flash: 0, bounce: 0, afterglow: 0, progress: 0, seed: 1.7, age: Infinity, remaining: 12, count: 0 };
function sampleLightning() {
  const age = storm.age;
  const pulse = (at, decay) => age >= at ? Math.exp(-(age - at) / decay) : 0;
  const leader = smoothstep(age, 0, 0.052);
  const stroke = (pulse(0.051, 0.043) + pulse(0.211, 0.062) * 0.73);
  storm.afterglow = 0.31 * pulse(0.064, 0.37);
  storm.flash = (0.12 * leader * (1 - smoothstep(age, 0.037, 0.075)) + stroke + storm.afterglow) *
    (reducedMotion ? 0.29 : 1);
  storm.bounce = (stroke * 0.63 + storm.afterglow * 0.68) * (reducedMotion ? 0.25 : 1);
  storm.progress = leader;
}
function triggerLightning() {
  if (timeSystem.frozen || (state.act === 3 && !debug)) return false;
  storm.count++;
  storm.seed = 1.7 + mod(storm.count * 2.137, 17);
  storm.age = 0.055;
  storm.remaining = (state.act === 2 ? 5.5 : 8.5) + mod(storm.count * 4.33 + 1, 4.5);
  sampleLightning();
  audio.playThunder();
  return true;
}
function updateStorm(dt) {
  if (timeSystem.frozen) return;
  const worldDelta = dt * Math.abs(timeSystem.timeScale);
  storm.age += worldDelta;
  if (!screenshot && state.act !== 3) {
    storm.remaining -= worldDelta;
    if (storm.remaining <= 0) triggerLightning();
  }
  sampleLightning();
}

function section(p) {
  return p < starts[1] ? 0 : p < starts[2] ? 1 : p < starts[3] ? 2 : 3;
}
function localProgress() {
  return clamp((state.p - starts[state.act]) / (starts[state.act + 1] - starts[state.act]), 0, 1);
}
function scrollProgress() {
  return clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1);
}
function setScroll(p) {
  state.pTarget = p;
  window.scrollTo({ top: p * Math.max(1, document.documentElement.scrollHeight - innerHeight), behavior: 'instant' });
}

function hint(text, duration = 2.75) {
  if (screenshot) return;
  if (state.lastHint !== text) whisper.textContent = text;
  state.lastHint = text;
  state.hintUntil = performance.now() + duration * 1000;
}

function activateAct(index) {
  if (state.act === 2 && index !== 2) {
    compartment.reset();
    timeSystem.setImmediate(timeSystem.t, 1.0);
    cancelDrag();
  }
  state.act = index;
  cursor.setState('default');
  if (index === 1) corridor.setMode('act2');
  if (index === 3) {
    if (terminus) terminus.reset();
    else corridor.setMode('act4');
  }
  if (index===2) compartment.reset();
  if (index === 0) station.setLoopState(state.loops);
  if(!state.transition) interactions.triggerActStinger(index);
  if (index === 2) storm.remaining = Math.min(storm.remaining, 2.0);
  if (index === 0) hint(state.loops ? '站台空了。翻开卷宗。' : (innerWidth<innerHeight?'检查车票　·　向上滑动登车':'检查车票　·　向下滚动登车'), 5.5);
  if (index === 1) hint('跟紧前面的人。熄灯后，查看左侧门板。', 4.8);
  if (index === 2) hint('电台里有杂音。试着让怀表停在零点。', 5.2);
  if (index === 3) hint('先点击两侧黄铜气压阀泄压，再转动中央手轮退栓。', 5.2);
}

let finaleTimer;
function clearFinale() {
  clearTimeout(finaleTimer);
  finale.classList.remove('is-visible');
  finale.hidden = true;
}

function transitionTo(act, { progress, loop = false } = {}) {
  if (state.transition || act === state.act && !loop) return false;
  interactions.setFolderOpen(false);
  clearFinale();
  state.departure = null;
  const boundary = Math.min(state.act, act);
  const portalMode = loop || (boundary === 0 && Math.max(state.act, act) === 3) ? 3
    : Math.abs(state.act - act) === 1 ? [1, 2, 4][boundary] : 4;
  const portalCenter = portalMode === 2 ? [0.36, 0.50] : portalMode === 1 ? [0.58, 0.52] : [0.50, 0.50];
  // Zero out retrograde blue tint before cutting away from ACT III so transitions remain pure obsidian!
  if (state.act === 2 && act !== 2) timeSystem.setImmediate(timeSystem.t, 1.0);
  const reverse=act<state.act && !loop;
  const mode=portalMode;
  if(!reverse && mode===1) audio.playSteamWhistle();
  if(mode===4) audio.playTick(.45);
  cuts.begin(acts[state.act],mode,reverse);
  state.transition={act,progress,loop,reverse,age:0,switched:false,portalMode:mode,portalCenter,warp:0,
    duration:reducedMotion ? .38 : [0,1.28,1.88,1.58,1.22,0.95][mode]};
  document.body.classList.add('travelling');
  cancelDrag();
  return true;
}
function advanceTransition(dt) {
  const transition = state.transition;
  if (!transition || transition.preview) return;
  transition.age += dt;
  transition.warp=clamp(transition.age/transition.duration,0,1);
  if (!transition.switched) {
    transition.switched = true;
    if (transition.loop) {
      state.loops++;
      timeSystem.setImmediate(0, 1);
      state.frozenGlow = 0;
      storm.age = Infinity;
      storm.remaining = 11.4;
      sampleLightning();
      compartment.reset();
      const {clues,radioLocked}=interactions.state;
      finale.querySelector('.cover-title').textContent=clues.includes('negative')?'THE MISSING PASSENGER':radioLocked?'THE LAST SIGNAL':'THE MIDNIGHT EXPRESS';
      finale.querySelector('.cover-subtitle').textContent=clues.includes('negative')?'失踪乘客　·　底片背面，是我的笔迹。':radioLocked?'未破的密电　·　窗灯仍在等待回音。':'悬案　·　脚印停在了我脚下。';
      finale.hidden = false;
      finale.classList.remove('is-visible');
    }
    const forceEntry = !transition.reverse && transition.act === 1 && transition.progress === undefined;
    const landP = transition.progress ?? (forceEntry ? starts[1] + 0.002 : (transition.reverse ?
      clamp(state.pTarget, starts[transition.act+1]-.025, starts[transition.act+1]-1e-6) :
      clamp(state.pTarget, starts[transition.act], starts[transition.act]+.009)));
    if (transition.progress !== undefined || forceEntry) setScroll(landP);
    state.p = landP;
    activateAct(transition.act);
    state.focus = null;
  }
  if (transition.warp >= 1) {
    cuts.close();
    state.transition=null;
    document.body.classList.remove('travelling');
    interactions.triggerActStinger(state.act);
    if(transition.loop) finale.classList.add('is-visible');
  }
}

const callbacks = {
  onInspectTicket() {
    return interactions.openTicketDialog();
  },
  onPuddleSplash() {
    audio.playWaterDrop();
  },
  onLocomotiveWhistle() {
    audio.playSteamWhistle();
    hint('汽笛响了。列车仍停在零点。', 3.6);
  },
  onVaultValve(count) {
    audio.playSteamWhistle();
    hint(count < 2 ? `液压阀已泄压　${count} / 2　·　点击另一侧气压阀` : '气压已归零　·　点击或拖动转动中央黄铜手轮（0 / 3）', 3.8);
  },
  onVaultLocked(valvesVented) {
    audio.playBrassClick(0.62);
    hint(`高压锁死　·　请先点击门框两侧黄铜气压阀泄压（${valvesVented} / 2）`, 3.4);
  },
  onVaultBolt(step) {
    audio.playHeavyBolt(step);
    hint(step < 3 ? `锁舌已退　${step} / 3　·　继续转动黄铜手轮` : '三道锁舌全部退回 · 点击亮起的彩绘玻璃破封', 3.8);
  },
  onVaultBreach() {
    audio.playVaultBreach();
  },
  onTicketPunch() {
    audio.playTick(0.72);
    state.departure = { age: 0, from: state.act };
  },
  onClockChime() {
    audio.playTick(0.95);
    hint('表针没动。上车。', 3.4);
  },
  onRequestCompartmentLock() {
    return interactions.openLockDialog();
  },
  onCorridorPhoto(cluesFound, redLens) {
    if (cluesFound > 0 || redLens) {
      interactions.fireLeicaShutter();
      return true;
    }
    return false;
  },
  onWatcherSeen() {
    audio.playHeartbeat();
    interactions.addClue('shadow_watcher', '有人在黑暗里看着你。');
  },
  onClueFound(index, total) {
    audio.playClueChime();
    interactions.addClue('corridor_mark');
    hint('门板拓印　'+interactions.traceDigit(index-1)+'　·　点击菱形开锁',4.2);
  },
  onGlassClink() {
    audio.playBrassClick(1.25);
    interactions.openRadioDialog();
  },
  onRetrogradeDiscovery() {
    interactions.addClue('retrograde_echo', '河灯逆行　·　已存入案件手记');
  },
  onTriggerLightning: triggerLightning,
  onBlackout() {
    audio.playLampToggle(false);
    hint(innerWidth<innerHeight?'横向扫过左墙，寻找三枚数字。':'扫过左墙，寻找三枚数字　·　F 手电　R 红镜', 6);
  },
  onLatchClick() { audio.playBrassClick(0.92); },
  onDoorHinge() { audio.playDoorHinge(); },
  onEnterCompartment() { transitionTo(2, { progress: starts[2] + 0.002 }); },
  onExitCompartment() { transitionTo(3, { progress: starts[3] + 0.002 }); },
  onEnterLoop() { transitionTo(0, { progress: 0, loop: true }); },
  onWatchTick() { audio.playTick(0.34); },
  onLamp(on) {
    audio.playLampToggle(on);
    if(!on&&state.act===2)hint('桌上的隐形墨水显出了字迹　·　1200 kHz',4);
  },
};

function tick(dt, { jumpFocus = false } = {}) {
  if (state.departure) {
    state.departure.age += dt;
    if (state.departure.age >= 0.86 && state.act === state.departure.from) {
      transitionTo(1, { progress: starts[1] + 0.003 });
    }
  }
  if (!state.transition && !state.departure && !corridorIsOpening()) {
    const target = state.act+Math.sign(section(state.pTarget)-state.act);
    if (target !== state.act) {
      // Even a full trackpad fling must pass the shoulder and reach the door.
      const reachingDoor=state.act===1 && target===2 && localProgress()<.84;
      // Match the aperture to a settled watch face, even after fast scrolling.
      const reachingWatch=state.act===2 && target===3 && compartment.metrics.focusAmount<.965;
      if(!reachingDoor && !reachingWatch) transitionTo(target);
    }
  }
  advanceTransition(dt);
  if (!state.transition && !state.departure && !corridorIsOpening()) {
    const next=damp(state.p,state.pTarget,9,dt);
    state.p+=clamp(next-state.p,-.34*dt,.34*dt);
  }
  if (Math.abs(state.p - state.pTarget) < 0.000015 && !state.transition) state.p = state.pTarget;

  const trackRate = (state.act === 2 && (timeSystem.frozen || compartment.metrics.bulletTime > 0.2)) ? 24 : 11;
  aim.lerp(pointer, reducedMotion || jumpFocus ? 1 : 1 - Math.exp(-trackRate * dt));
  if (!state.bulletDrag) {
    state.bulletDragTargetX = damp(state.bulletDragTargetX, 0, 6.5, dt);
    state.bulletDragTargetY = damp(state.bulletDragTargetY, 0, 6.5, dt);
  }
  state.bulletDragX = damp(state.bulletDragX, state.bulletDragTargetX, 24, dt);
  state.bulletDragY = damp(state.bulletDragY, state.bulletDragTargetY, 24, dt);
  if (!screenshot) timeSystem.update(dt);
  state.minScale = Math.min(state.minScale, timeSystem.timeScale);
  state.maxScale = Math.max(state.maxScale, timeSystem.timeScale);
  if (!screenshot) updateStorm(dt);
  audio.update(dt);
  interactions.update(dt, state.act, Boolean(state.transition) || (state.act === 2 && compartment.metrics.focusAmount > 0.08));
  state.frozenGlow = damp(state.frozenGlow, timeSystem.frozen ? 1 : 0, 7, dt);
  if (state.act === 2 && timeSystem.frozen && !state.wasFrozen) {
    audio.playTick(0.88);
    if(!interactions.state.radioLocked) hint('时间静止了。打开电台，寻找 1200 kHz。', 5.5);
  }
  state.wasFrozen = Boolean(timeSystem.frozen);

  const rewind = state.act === 2 ? clamp(-timeSystem.timeScale / 1.5, 0, 1) : 0;
  const act = acts[state.act];
  const exposure = act.update(dt, {
    frameDial:state.act===2 && state.pTarget>=starts[3] && !state.transition,
    pAct: localProgress(), pointer: aim, worldTime: timeSystem.t, timeScale: timeSystem.timeScale,
    sealClosure: state.transition?.portalMode === 3 ? Math.min(1, 2 * state.transition.warp) : 0,
    hoveredId: state.hoveredId, isScreenshot: screenshot,
    reflection:negative.reflection, rewind, timeSystem, storm, frozenGlow: state.frozenGlow,
    bulletDragX: state.bulletDragX, bulletDragY: state.bulletDragY, ...callbacks,
  });
  if (!state.focus || jumpFocus) state.focus = { ...exposure };
  else {
    for (const key of ['focusDist', 'focusRange', 'strength', 'opticBlur', 'bokehRadius']) {
      const neutral = key === 'bokehRadius' ? 6.5 : 0;
      state.focus[key] = damp(state.focus[key] ?? neutral, exposure[key] ?? neutral, key === 'focusDist' && state.act === 2 ? 14 : 8, dt);
    }
  }
  const { camera } = act;
  camera.aspect = innerWidth / innerHeight;
  // Preserve natural full-bleed cinema framing on both widescreen desktop and portrait mobile.
  const vfov = (state.act === 0 ? stationPack : state.act === 2 ? compartmentPack : (state.act === 3 && terminusPack ? terminusPack : corridorPack)).camMeta.camera.vfov_deg;
  const nativeHalf = Math.tan(THREE.MathUtils.degToRad(vfov / 2));
  // The master is a finite frustum. Use cover, never expand its shorter axis.
  const safety=[.925,.949,.913,.888][state.act];
  const macro=state.act===2 ? compartment.metrics.focusAmount : 0;
  const framing=THREE.MathUtils.lerp(safety * Math.min(1,(16/9)/camera.aspect),1,macro);
  camera.fov = Math.min(82, THREE.MathUtils.radToDeg(2 * Math.atan(nativeHalf * framing)));
  applyCameraRig(camera, dt, jumpFocus);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const transition = state.transition;
  post.setDOF(state.debug ? { focusDist: 5, strength: 0 } : state.focus);
  const rainLens = state.act === 0 && !state.transition && !state.debug ? 0.92 : 0;
  if (rainLens > 0.01) {
    post.mat.uniforms.uLensDrops.value.forEach((drop, i) => {
      const cycle = mod(timeSystem.t * (0.048 + i * 0.011) + i * 0.174, 1);
      drop.set(0.08 + mod(i * 0.187, 0.85), 1.08 - cycle * 1.18, 0.019 + (i % 3) * 0.006,
        Math.sin(cycle * Math.PI) * 0.78);
    });
  }
  const bounce = state.act === 3 ? 0 : storm.bounce;
  cuts.draw(act,transition,{
    time: timeSystem.t, lightning: bounce, rainLens, bypassGrade: state.debug > 0,
    portalWarp: transition?.preview ? transition.warp : 0,
    portalMode: transition?.preview ? transition.portalMode : 0,
    portalCenter: state.transition ? state.transition.portalCenter : [0.5, 0.5],
    rewind, frozenGlow: state.frozenGlow,
  });
  const evidence=interactions.state;
  negative.update(dt,!screenshot && !state.debug && !state.transition && state.act===2 &&
    timeSystem.frozen && compartment.metrics.bulletTime>.72 && evidence.radioLocked &&
    !interactions.isAnyDialogOpen && !evidence.folderOpen, compartment.metrics.reflection>.94);
  updateHUD();
  updateHotspots(act, camera);
  // rAF-throttled hover picking (~30Hz max) keeps high-Hz mice silky 60/120fps without redundant 115k-tri raycasts!
  state.hoverTimer += dt;
  if (state.hoverDirty && (state.act===2 || state.hoverTimer >= 0.032) && state.dragPointer === null && !state.transition && !interactions.isAnyDialogOpen) {
    state.hoverDirty = false;
    state.hoverTimer = 0;
    pickRay.setFromCamera(pointer, camera);
    const hit = act.getInteractiveHits(pickRay)[0];
    state.hoveredId = hit ? hit.id : '';
    cursor.setState(hit ? 'action' : 'default', hit ? labels[hit.id] : '');
  }
}

function applyCameraRig(camera, dt, jump) {
  const instant = screenshot || jump || reducedMotion;
  rigPointer.lerp(reducedMotion ? rigFwd.set(0, 0, 0) : pointer, instant ? 1 : 1 - Math.exp(-3.8 * dt));
  const busy = state.transition || state.departure || state.dragPointer !== null || interactions.isAnyDialogOpen ||
    (state.act === 2 && compartment.metrics.focusAmount > 0.05) || corridorIsOpening();
  const target = reducedMotion || busy ? 0 : 1 - (state.act === 2 ? compartment.metrics.focusAmount : 0);
  rigAmount = instant ? target : damp(rigAmount, target, 4, dt);
  const vel = dt > 0 ? Math.min(1, Math.abs(state.p - rigLastP) / dt * 4.5) : 0;
  rigLastP = state.p;
  rigVelocity = instant ? 0 : damp(rigVelocity, vel, 5.5, dt);
  if (rigAmount < 0.001 && rigVelocity < 0.001) return;
  const [ax, ay, dMin, dMax] = RIG[state.act];
  const sx = rigPointer.x * rigAmount, sy = rigPointer.y * rigAmount;
  const t = timeSystem.t;
  camera.updateMatrixWorld();
  camera.getWorldDirection(rigFwd);
  rigRight.setFromMatrixColumn(camera.matrixWorld, 0);
  rigUp.setFromMatrixColumn(camera.matrixWorld, 1);
  rigPivot.copy(camera.position).addScaledVector(rigFwd, clamp(state.focus?.focusDist ?? dMin, dMin, dMax));
  const breath = instant ? 0 : rigAmount;
  camera.position
    .addScaledVector(rigRight, sx * ax + Math.sin(t * 0.61) * 0.006 * breath)
    .addScaledVector(rigUp, sy * ay + Math.sin(t * 0.93 + 1.3) * 0.005 * breath);
  camera.lookAt(rigPivot);
  camera.rotateZ(-sx * 0.013);
  camera.fov += Math.min(2.6, rigVelocity * 16);
}

const REPEATABLE_HOTSPOTS = new Set(['wheel', 'lamp', 'sconce', 'watch','compartment','glass','ticket']);
const usedHotspots = new Set();
const hotspotNodes = new Map();
const projVec = new THREE.Vector3();
function updateHotspots(act, camera) {
  if (!hotspotLayer) return;
  const show = !screenshot && !state.debug && !state.transition && !interactions.isAnyDialogOpen && !state.departure;
  if (!show || !act.getHotspots) {
    hotspotLayer.style.display = 'none';
    return;
  }
  hotspotLayer.style.display = '';
  const list = act.getHotspots().filter((h) => (state.act || state.p>.004 || h.id==="ticket") && !usedHotspots.has(`${state.act}:${h.id}`));
  const activeKeys = new Set();
  for (const h of list) {
    const key = `${state.act}:${h.id}`;
    activeKeys.add(key);
    projVec.copy(h.pos).project(camera);
    const onScreen = projVec.z > -1 && projVec.z < 1 && Math.abs(projVec.x) < 0.92 && Math.abs(projVec.y) < 0.88;
    let btn = hotspotNodes.get(key);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diegetic-pin';
      btn.dataset.label = h.label;
      btn.setAttribute('aria-label', h.label);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!REPEATABLE_HOTSPOTS.has(h.id)) usedHotspots.add(key);
        if (state.act === 2) compartment.handlePointerDown({ id: h.id }, pickRay);
        else act.handleClick({ id: h.id });
      });
      hotspotLayer.appendChild(btn);
      hotspotNodes.set(key, btn);
    }
    if(btn.dataset.label!==h.label){btn.dataset.label=h.label;btn.setAttribute("aria-label",h.label);}
    btn.style.display = onScreen ? '' : 'none';
    if (onScreen) {
      const sx = (projVec.x * 0.5 + 0.5) * innerWidth;
      const sy = (-projVec.y * 0.5 + 0.5) * innerHeight;
      btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    }
  }
  for (const [k, node] of hotspotNodes.entries()) {
    if (!activeKeys.has(k)) {
      node.remove();
      hotspotNodes.delete(k);
    }
  }
}

function corridorIsOpening() {
  return (state.act === 1 && Boolean(corridor.metrics.opening)) || (state.act === 3 && Boolean(act4Scene.metrics.opening));
}

function updateHUD() {
  const reveal = state.p > .025 || state.loops > 0 || interactions.state.cluesFound > 0;
  header.inert = !reveal;
  header.classList.toggle('is-visible', reveal);
  interactions.setVisible(reveal && !screenshot && !state.debug);
  const extraLight=innerWidth<innerHeight && (state.act===1 || state.act===2);
  switchLight.hidden=!extraLight;
  if(extraLight){
    const name=state.act===1?'手电':'台灯';
    if(switchLight.textContent!==name) switchLight.textContent=name;
    switchLight.setAttribute('aria-pressed',String(state.act===1?corridor.metrics.flashlight:compartment.metrics.lampOn));
  }
  if (actToolBtn) {
    const toolLabel = state.act === 0 ? '查票'
      : state.act === 1 ? (corridor.metrics.redLens ? '红镜开' : '红镜')
      : state.act === 2 ? '电台'
      : '卷宗';
    const label=actToolBtn.querySelector('.ctrl-label');
    if(label.textContent!==toolLabel) label.textContent=toolLabel;
    actToolBtn.setAttribute('aria-pressed', String(state.act === 1 && corridor.metrics.redLens));
  }
  if (expressWatch) {
    const sc = timeSystem.timeScale;
    const displayTime = timeSystem.frozen ? '00:00 · FROZEN'
      : sc < -0.05 ? `00:00 · ${sc.toFixed(1)}×`
      : sc > 1.25 ? `00:00 · +${sc.toFixed(1)}×`
      : '00:00';
    if(expressWatch.textContent!==displayTime) expressWatch.textContent=displayTime;
    expressWatch.classList.toggle('is-frozen', Boolean(timeSystem.frozen));
    expressWatch.classList.toggle('is-rewind', sc < -0.05);
  }
  if (chapterRail) {
    chapterRail.inert = !reveal || screenshot || (state.act===2 && compartment.metrics.focusAmount>.5);
    chapterRail.classList.toggle('is-visible', !chapterRail.inert && !state.debug);
    for (const pip of chapterRail.querySelectorAll('.chapter-pip')) {
      pip.classList.toggle('is-active', Number(pip.dataset.act) === state.act);
    }
  }
  if (watchDock) {
    const showWatch = !screenshot && !state.debug && state.act === 2 &&
      (compartment.metrics.focusAmount > 0.55 || timeSystem.frozen || compartment.metrics.bulletTime > 0.25);
    watchDock.hidden = !showWatch;
    if (showWatch) {
      for (const btn of watchDock.querySelectorAll('[data-watch-deg]')) {
        const d = Number(btn.dataset.watchDeg);
        const cur = compartment.metrics.dialAngle;
        btn.classList.toggle('is-active', cur !== null && Math.abs(cur - d) < 16);
      }
      const macroBtn = element('watch-macro-btn');
      if (macroBtn) macroBtn.classList.toggle('is-active', compartment.metrics.focusAmount > 0.6);
    }
  }
  const titleOpacity = state.act === 0 && state.loops === 0 && !state.debug
    ? 1 - smoothstep(localProgress(), 0, 0.38) : 0;
  openingTitle.hidden = titleOpacity <= 0.005;
  openingTitle.style.opacity = String(titleOpacity);
  openingTitle.inert = titleOpacity <= 0.01;
  if (!openingTitle.hidden && !reducedMotion) {
    openingTitle.style.transform = `translateX(-50%) translate3d(${(-rigPointer.x * 16).toFixed(1)}px, ${(-rigPointer.y * 8).toFixed(1)}px, 0)`;
  }
  if (openingCue) {
    const cueOpacity = state.act === 0 && state.loops === 0 && !state.debug && !screenshot
      ? 1 - smoothstep(localProgress(), 0, 0.14) : 0;
    openingCue.hidden = cueOpacity <= 0.01;
    openingCue.style.opacity = String(cueOpacity);
    openingCue.inert = cueOpacity <= 0.02;
  }
  whisper.classList.toggle('is-visible', performance.now() < state.hintUntil && !state.transition && !state.debug);
  canvas.classList.toggle('is-dial-active', state.act === 2 && compartment.metrics.watchMode);
  if (debug) {
    element('dbg-metrics').textContent = `ACT ${state.act + 1} · ${state.p.toFixed(3)} · ${timeSystem.timeScale.toFixed(2)}×`;
  }
}

const labels = {
  get sky(){return state.act===2 ? '横拖显出电码 · 点击触发闪电' : '点击触发闪电'}, ticket: '检视午夜车票', clock: '零点站台挂钟',
  locomotive: '鸣响 00:00 蒸汽汽笛', puddle: '轻触湿润积水',
  sconce: '切换车厢壁灯', compartment: '0 号包厢黄铜门锁',
  valve_l: '泄压左侧黄铜气阀', valve_r: '泄压右侧黄铜气阀', seal: '破开彩色玻璃封印',
  wheel: '转动中央压力手轮', crimson: '推开终点密门',
  watch: '打开黄铜怀表', dial: '旋转分针掌控时间',
  lamp: '开关银行家台灯 · UV 暗记', glass: '1936 车载无线电台', exit: '步入终点站密室',
};
function updatePointer(event) {
  const box = canvas.getBoundingClientRect();
  pointer.set((event.clientX - box.left) * 2 / box.width - 1, 1 - (event.clientY - box.top) * 2 / box.height);
  pickRay.setFromCamera(pointer, acts[state.act].camera);
}
function cancelDrag() {
  const id = state.dragPointer;
  state.dragPointer = null;
  state.fogDrag = false;
  state.bulletDrag = false;
  state.fogMoved = false;
  state.wheelDragX = null;
  if (state.doorDragX !== null) {
    state.doorDragX = null;
    act4Scene.previewCrimsonDoor(0);
  }
  compartment.handlePointerUp();
  if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}
canvas.addEventListener('pointerleave',()=>{state.hoverDirty=false;});
canvas.addEventListener('pointermove', (event) => {
  updatePointer(event);
  if (state.transition || interactions.isAnyDialogOpen) return;
  if (state.dragPointer === event.pointerId) {
    if (state.wheelDragX !== null && terminus) {
      const delta = Math.abs(event.clientX - state.wheelDragX);
      if (delta >= 58) {
        state.wheelDragX = event.clientX;
        terminus.advanceBolt();
      }
    } else if (state.doorDragX !== null) act4Scene.previewCrimsonDoor(Math.abs(event.clientX - state.doorDragX) / (innerWidth * 0.22));
    else if (state.bulletDrag) {
      if (Math.hypot(event.clientX - state.fogOriginX, event.clientY - state.fogOriginY) > 10) state.fogMoved = true;
      state.bulletDragTargetX = clamp((event.clientX - state.fogOriginX) / Math.max(180, innerWidth * 0.32), -0.95, 0.95);
      state.bulletDragTargetY = clamp(-(event.clientY - state.fogOriginY) / Math.max(140, innerHeight * 0.32), -0.65, 0.65);
    } else if (state.fogDrag) {
      if (Math.hypot(event.clientX - state.fogOriginX, event.clientY - state.fogOriginY) > 18) state.fogMoved = true;
      if (state.fogMoved) interactions.paintBreathFog(event.clientX, event.clientY);
    } else if (state.act === 2) compartment.handlePointerMove(pickRay);
    return;
  }
  state.hoverDirty = true;
});
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || state.transition || state.debug || interactions.isAnyDialogOpen) return;
  updatePointer(event);
  const act = acts[state.act];
  const hit = act.getInteractiveHits(pickRay)[0];
  if (state.act === 3 && terminus && hit) {
    if (hit.id === 'valve_l' || hit.id === 'valve_r' || hit.id === 'seal') {
      terminus.handleClick(hit);
      return;
    }
    if (hit.id === 'wheel' || hit.id === 'crimson') {
      terminus.advanceBolt();
      if (terminus.metrics.valvesVented >= 2) {
        state.wheelDragX = event.clientX;
        state.dragPointer = event.pointerId;
        canvas.setPointerCapture(event.pointerId);
      }
      return;
    }
  }
  if (hit?.id === 'crimson' && !terminus) {
    state.doorDragX = event.clientX;
    state.dragPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  if (hit && !REPEATABLE_HOTSPOTS.has(hit.id)) usedHotspots.add(`${state.act}:${hit.id}`);
  if (state.act !== 2) {
    act.handleClick(hit);
    return;
  }
  if (hit?.id === 'sky' && !compartment.metrics.watchMode) {
    state.fogOriginX = event.clientX;
    state.fogOriginY = event.clientY;
    state.fogMoved = false;
    if (timeSystem.frozen || compartment.metrics.bulletTime > 0.25) state.bulletDrag = true;
    else state.fogDrag = true;
    state.dragPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  act.handlePointerDown(hit, pickRay);
  if (compartment.metrics.dragging) {
    state.dragPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
  }
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, (e) => {
    if (state.dragPointer !== e.pointerId) return;
    if (event === 'pointerup' && state.doorDragX !== null) act4Scene.openCrimsonEndDoor();
    if (event === 'pointerup' && state.fogDrag && !state.fogMoved) triggerLightning();
    cancelDrag();
  });
}
canvas.addEventListener('contextmenu', (event) => {
  if (state.act === 0) return;
  event.preventDefault();
  if (state.transition) return;
  if (state.act === 2) {
    compartment.resumeFlow(timeSystem);
    cancelDrag();
  } else if(state.act===1) corridor.toggleFlashlight();
});
window.addEventListener('keydown', (event) => {
  if (interactions.isAnyDialogOpen || event.repeat || event.metaKey || event.ctrlKey || state.transition) return;
  const key = event.key.toLowerCase();
  if (key === 'escape' && state.act === 2) {
    compartment.resumeFlow(timeSystem);
    cancelDrag();
  }
  if (state.act === 1) {
    if (key === 'f') corridor.toggleFlashlight();
    if (key === 'r') corridor.toggleRedLens();
  }
  if (state.act === 2 && key === 'w') interactions.openRadioDialog();
  if (key === 'c') interactions.setFolderOpen(!interactions.state.folderOpen);
});

window.addEventListener('scroll', () => {
  if (state.transition || interactions.isAnyDialogOpen || (state.act === 2 && compartment.metrics.dragging)) {
    setScroll(state.pTarget);
    return;
  }
  const p = scrollProgress();
  // Ignore subpixel scroll quantization after an API-directed jump.
  if (Math.abs(p - state.pTarget) > 0.00018) state.pTarget = p;
}, { passive: true });
window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  post.resize(innerWidth, innerHeight);
  setScroll(state.pTarget);
});

function setAudioEnabled(enabled) {
  audio.setMuted(!enabled);
  if (enabled) audio.unlock();
  sound.querySelector('span').textContent = enabled ? '有声' : '声音';
  sound.setAttribute('aria-pressed', String(enabled));
  if (openingAudioBtn) {
    openingAudioBtn.classList.toggle('is-active', enabled);
    openingAudioBtn.querySelector('span:last-child').textContent = enabled ? '电影音轨已开启' : '开启电影音轨';
  }
}
sound.addEventListener('click', () => setAudioEnabled(audio.muted));
openingAudioBtn?.addEventListener('click', () => {
  setAudioEnabled(audio.muted);
  if (!audio.muted) audio.playSteamWhistle();
});

function setDebugMode(mode) {
  state.debug = clamp(Math.round(Number(mode) || 0), 0, 6);
  new Set(acts).forEach((act) => {
    act.setDebugMode(state.debug);
    act.setWireframe(state.debug === 6);
  });
  for (const button of debugBar.querySelectorAll('[data-debug-mode]')) {
    button.classList.toggle('is-active', Number(button.dataset.debugMode) === state.debug);
  }
}
debugBar.hidden = !debug;
if (debug) {
  debugBar.addEventListener('click', (event) => {
    const mode = event.target.dataset.debugMode;
    if (mode !== undefined) setDebugMode(mode);
  });
  for (const [id, scale] of [['rev', -1.5], ['freeze', 0], ['norm', 1], ['fast', 3]]) {
    element(`dbg-time-${id}`).addEventListener('click', () => timeSystem.setImmediate(timeSystem.t, scale));
  }
  element('dbg-lightning').addEventListener('click', triggerLightning);
}

function jumpProgress(value) {
  const p = clamp(Number(value) || 0, 0, 1);
  cancelDrag();
  cuts.close();
  document.body.classList.remove('travelling');
  state.transition = null;
  state.departure = null;
  veil.classList.remove('is-closed');
  clearFinale();
  setScroll(p);
  state.p = p;
  const selected = section(p);
  if (selected !== state.act || corridorIsOpening()) activateAct(selected);
  state.focus = null;
  tick(1 / 60, { jumpFocus: true });
  return getMetrics();
}

function reset() {
  state.loops = 0;
  state.minScale = 1.0;
  state.maxScale = 1.0;
  station.setLoopState(0);
  corridor.setMode('act2');
  terminus?.reset();
  compartment.reset();
  negative.reset();
  interactions.reset();
  usedHotspots.clear();
  timeSystem.setImmediate(0, 1);
  state.frozenGlow = 0;
  Object.assign(storm, { age: Infinity, remaining: 12, count: 0, seed: 1.7 });
  sampleLightning();
  setDebugMode(0);
  pointer.set(0, 0);
  jumpProgress(0);
}
element('reset-journey').addEventListener('click', reset);
element('brand-home').addEventListener('click', reset);
actToolBtn?.addEventListener('click', () => {
  if (state.act === 0) interactions.openTicketDialog();
  else if (state.act === 1) {
    const on = corridor.toggleRedLens();
    audio.playBrassClick(on ? 1.15 : 0.85);
    hint(on ? '红镜已装上。照亮门板上的暗记。' : '红镜已取下。', 3.2);
  } else if (state.act === 2) interactions.openRadioDialog();
  else interactions.openDossierDialog();
});
chapterRail?.addEventListener('click', (event) => {
  const actIdx = event.target.dataset?.act;
  if (actIdx !== undefined && !state.transition) {
    const index=Number(actIdx),progress=starts[index]+(index ? .005 : 0);
    if(index===state.act)setScroll(progress);
    else transitionTo(index,{progress});
  }
});
watchDock?.addEventListener('click', (event) => {
  const deg = event.target.dataset?.watchDeg;
  if (deg !== undefined) {
    const angle = Number(deg);
    if (angle === 0) {
      compartment.focusWatch(false);
      compartment.setDialAngle(0, timeSystem);
      audio.playTick(0.88);
      if(!interactions.state.radioLocked) hint('时间静止了。打开电台，寻找 1200 kHz。', 5.5);
    } else {
      compartment.focusWatch(true);
      compartment.setDialAngle(angle, timeSystem);
      audio.playTick(0.45);
    }
  } else if (event.target.id === 'watch-macro-btn') {
    compartment.focusWatch(true);
    audio.playTick(0.36);
  } else if (event.target.id === 'watch-close') {
    compartment.resumeFlow(timeSystem);
    cancelDrag();
  }
});

function getMetrics() {
  const act = acts[state.act];
  return {
    act: state.act + 1, progress: state.p, actProgress: localProgress(), loopCount: state.loops,
    transitioning: Boolean(state.transition), debugMode: state.debug,
    worldTime: timeSystem.t, timeScale: timeSystem.timeScale, targetTimeScale: timeSystem.targetTimeScale,
    frozen: timeSystem.frozen, frozenGlow: state.frozenGlow, lightning: storm.flash,
    lightningCount: storm.count, focusDistance: state.focus?.focusDist, camera: act.camera.position.toArray(),
    station: station.metrics, corridor: corridor.metrics, compartment: compartment.metrics, terminus: terminus?.metrics || null,
    interactions: interactions.state,
  };
}
window.__EXPRESS__ = {
  setProgress: jumpProgress,
  setAct(act) { return jumpProgress(starts[clamp(Math.round(Number(act) || 1), 1, 4) - 1]); },
  transitionToAct(act) {
    const idx = clamp(Math.round(Number(act) || 1), 1, 4) - 1;
    return transitionTo(idx, { progress: starts[idx] + (idx ? 0.004 : 0) });
  },
  advanceVaultBolt() { return terminus?.advanceBolt?.({ bypassValves: true }) || false; },
  ventVaultValve(i) { return terminus?.ventValve?.(i) || false; },
  toggleCompartmentLamp() { return compartment.toggleLamp(); },
  flipCompartmentTicket() { return compartment.flipTicket(); },
  resumeCompartmentFlow() { return compartment.resumeFlow(timeSystem); },
  toggleCorridorRedLens() { return corridor.toggleRedLens(); },
  setScrollTarget(p) {
    setScroll(clamp(Number(p) || 0, 0, 1));
    return state.pTarget;
  },
  projectHotspot(id) {
    const act = acts[state.act];
    const list = act.getHotspots?.() || [];
    const h = list.find((item) => item.id === id);
    if (!h?.pos) return null;
    const p = h.pos.clone().project(act.camera);
    return [(p.x + 1) * innerWidth * 0.5, (1 - p.y) * innerHeight * 0.5];
  },
  projectAct3Anchor(name) {
    const anchors = compartment.getAnchors?.();
    const pt = anchors?.[name];
    if (!pt) return null;
    const p = pt.clone().project(acts[2].camera);
    return [(p.x + 1) * innerWidth * 0.5, (1 - p.y) * innerHeight * 0.5];
  },
  projectAct3Dial(angleDeg, radiusFrac = 0.72) {
    const pt = compartment.getDialWorldPoint?.(angleDeg, radiusFrac);
    if (!pt) return null;
    const p = pt.clone().project(acts[2].camera);
    return [(p.x + 1) * innerWidth * 0.5, (1 - p.y) * innerHeight * 0.5];
  },
  setTransitionPreview(portalMode, warp = 0.5) {
    if (!portalMode || warp <= 0) { state.transition = null; return getMetrics(); }
    state.transition = {
      act: state.act, progress: state.p, loop: false, age: 0, switched: warp > 0.5, preview: true,
      portalMode: Number(portalMode), portalCenter: portalMode === 2 ? [0.36, 0.50] : [0.50, 0.50], warp: clamp(Number(warp), 0, 1),
    };
    tick(1 / 60, { jumpFocus: true });
    return getMetrics();
  },
  openTicket() { return interactions.openTicketDialog(); },
  revealTicketWatermark() { return interactions.revealTicketWatermark(); },
  openLock() { return interactions.openLockDialog(); },
  solveLock() { return interactions.solveLock(); },
  openRadio() { return interactions.openRadioDialog(); },
  tuneRadio(khz) { interactions.tuneRadio(khz, true); return interactions.state; },
  toggleCaseFolder(open) { interactions.setFolderOpen(open); return interactions.state; },
  tieClues(a, b) { return interactions.tieClues(a, b); },
  stampDeduction() { return interactions.stampDeduction(); },
  openDossier() { return interactions.openDossierDialog(); },
  fireShutter() { interactions.fireLeicaShutter(); return interactions.state; },
  paintFog() {
    for (let i = 0; i < 10; i++) interactions.paintBreathFog(innerWidth * (0.36 + i * 0.03), innerHeight * 0.36);
    return interactions.state;
  },
  focusWatch(on) {
    if (state.act !== 2 && on) jumpProgress(starts[2]);
    compartment.focusWatch(on);
    if (!on) cancelDrag();
    return getMetrics();
  },
  setDialAngle(degrees) {
    compartment.setDialAngle(degrees, timeSystem);
    if (screenshot) {
      timeSystem.setImmediate(timeSystem.t, timeSystem.targetTimeScale);
      state.frozenGlow = timeSystem.frozen ? 1 : 0;
    }
    return getMetrics();
  },
  setPointer(x, y = 0) {
    pointer.set(clamp(Number(x) || 0, -1, 1), clamp(Number(y) || 0, -1, 1));
    if (screenshot) aim.copy(pointer);
    return pointer.toArray();
  },
  triggerLightning,
  clearLightning() {
    storm.age = Infinity;
    sampleLightning();
    return getMetrics();
  },
  setLoop(count) {
    state.loops = Math.max(0, Math.floor(Number(count) || 0));
    station.setLoopState(state.loops);
    clearFinale();
    const showFinale = state.loops > 0 && state.act === 0;
    finale.hidden = !showFinale;
    finale.classList.toggle('is-visible', showFinale);
    return getMetrics();
  },
  setDebugMode,
  getMetrics,
};

// Pre-compile all 4 acts' WebGL shaders & upload GPU textures once during boot loader
// so entering Compartment No. 0 (ACT II -> ACT III) and all cuts run at rock-solid 60fps with ZERO stutter!
for (const sceneAct of new Set(acts)) {
  try {
    renderer.compile(sceneAct.scene, sceneAct.camera);
    renderer.setRenderTarget(post.rt);
    renderer.clear();
    renderer.render(sceneAct.scene, sceneAct.camera);
  } catch {}
}
renderer.setRenderTarget(null);

history.scrollRestoration = 'manual';
const startAct = clamp(Number.parseInt(params.get('act') || '1', 10) || 1, 1, 4);
jumpProgress(params.has('p') ? Number(params.get('p')) : starts[startAct - 1]);
if (state.act === 0) activateAct(0);
element('stage-loader').classList.add('is-ready');
document.body.classList.add('is-loaded');
if (!screenshot && startAct === 1) {
  setTimeout(() => { if (state.act === 0 && !state.transition) triggerLightning(); }, 620);
}
if (screenshot) document.body.id = 'screenshot-ready';
let lastTime = performance.now();
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0.001, 0.05);
  lastTime = now;
  tick(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
