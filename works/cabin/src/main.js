import { WorldEngine } from './core/WorldEngine.js?v=7';
import { CabinWindowOverlay } from './systems/CabinWindowOverlay.js?v=7';
import { AutumnWorld } from './worlds/AutumnWorld.js';
import { AuroraWorld } from './worlds/AuroraWorld.js';
import { ManhattanWorld } from './worlds/ManhattanWorld.js';
import { OceanWorld } from './worlds/OceanWorld.js';

const WORLDS = {
  aurora: ['极光圣诞雪境', 'CHRISTMAS AURORA WONDERLAND', '在世界安静的另一端，极光与暖灯仍在流动。'],
  manhattan: ['圣诞午夜之城', 'CHRISTMAS MIDNIGHT CITY', '当冬雪落下，曼哈顿的暖灯与秩序悄然点亮。'],
  autumn: ['深秋秘境', 'AUTUMN REVERIE', '时间在金色的风里缓慢经过。'],
  ocean: ['瑰粉海境', 'ROSE WHISPERS', '海洋从不静止，却让一切归于平静。']
};

const SURVEY_META = {
  aurora:    { coords: "68°26'N 18°49'E", lens: 'SKIPLANE · 67° AERIAL', climate: '-12°C · POLAR AURORA', altBase: 1180 },
  manhattan: { coords: "40°45'N 73°58'W", lens: 'TWIN-PROP · 54° AERIAL', climate: '-2°C · SNOWFALL', altBase: 1640 },
  autumn:    { coords: "35°01'N 135°46'E", lens: 'BIPLANE · 90° ORTHO', climate: '14°C · CLEAR AUTUMN', altBase: 920 },
  ocean:     { coords: "24°20'N 124°09'E", lens: 'SEAPLANE · 90° ORTHO', climate: '26°C · ROSE LAGOON', altBase: 860 }
};

const gallery = document.querySelector('#gallery');
const worldBackdrop = document.querySelector('#world-backdrop');
const stage = document.querySelector('#stage');
const cabinCanvas = document.querySelector('#cabin-canvas');
const flightMeta = document.querySelector('#flight-meta');
const windowShade = document.querySelector('#window-shade');
const shadeLabel = document.querySelector('#shade-label');
const nextFlightBtn = document.querySelector('#next-flight-btn');
const dialCompass = document.querySelector('#dial-compass');
const dialHorizon = document.querySelector('#dial-horizon');
const vfCoords = document.querySelector('#vf-coords');
const vfLens = document.querySelector('#vf-lens');
const vfClimate = document.querySelector('#vf-climate');
const vfHdg = document.querySelector('#vf-hdg');
const vfAlt = document.querySelector('#vf-alt');
const vfBank = document.querySelector('#vf-bank');
const status = document.querySelector('#stage-status');
const caption = document.querySelector('#caption');
const links = [...document.querySelectorAll('[data-world]')];
const WORLD_ORDER = ['aurora', 'manhattan', 'autumn', 'ocean'];
const WORLD_TYPES = { aurora: AuroraWorld, manhattan: ManhattanWorld, autumn: AutumnWorld, ocean: OceanWorld };
const DEFAULT_WORLD = 'aurora';
const embedded = document.documentElement.dataset.embed === 'window';
const mobileQuery = '(max-width: 820px), (pointer: coarse)';
let mobileViewport = window.matchMedia(mobileQuery);
if (embedded && window.parent !== window) {
  try {
    // The desktop Hero iframe is also narrow. Use the host viewport when it is accessible.
    mobileViewport = window.parent.matchMedia(mobileQuery);
  } catch {}
}
const renderProfile = { embedded, mobileViewport };

let engine;
let captionTimer;
let cabin;
let shadeProgress = 0;
let targetShade = 0;
let draggingShade = false;
let armedNextWorld = false;
let lastHud = 0;

function showStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

function syncWindowLayout() {
  if (!cabin) return;
  cabin.resize();
  const rect = cabin.getApertureRect();
  // Size the 1:1 square WebGL stage to cover the tall oval aperture and clip hits to the visible glass oval
  const side = Math.ceil(Math.max(rect.width, rect.height) * 1.12);
  worldBackdrop.style.left = Math.round(rect.cx - side * 0.5) + 'px';
  worldBackdrop.style.top = Math.round(rect.cy - side * 0.5) + 'px';
  worldBackdrop.style.width = side + 'px';
  worldBackdrop.style.height = side + 'px';
  const insetX = Math.max(0, Math.round((side - rect.width) * 0.5));
  const insetY = Math.max(0, Math.round((side - rect.height) * 0.5));
  const roundR = Math.round(rect.width * 0.45);
  worldBackdrop.style.clipPath = `inset(${insetY}px ${insetX}px round ${roundR}px)`;
  syncShadeHitZone();
}

function syncShadeHitZone() {
  if (!cabin || !windowShade) return;
  const rect = cabin.getApertureRect();
  // Cover from the top arch down to the bottom of the pill handle (always inside the visible glass!)
  const minH = Math.max(82, rect.height * 0.22);
  const h = minH + shadeProgress * (rect.height - minH);
  windowShade.style.left = Math.round(rect.x) + 'px';
  windowShade.style.top = Math.round(rect.y) + 'px';
  windowShade.style.width = Math.round(rect.width) + 'px';
  windowShade.style.height = Math.round(h) + 'px';
  windowShade.dataset.closed = shadeProgress > 0.78 ? 'true' : 'false';
  windowShade.setAttribute('aria-valuenow', String(Math.round(shadeProgress * 100)));
}

function updateCaption(world, animate = false) {
  const id = world.id;
  const theme = (id === 'aurora' || id === 'manhattan') ? 'dark' : 'light';
  document.body.dataset.cabinTheme = theme;
  stage.dataset.world = id;
  if (gallery) gallery.dataset.world = id;
  if (flightMeta) flightMeta.dataset.world = id;
  cabin?.setWorld(id);
  clearTimeout(captionTimer);
  for (const link of links) {
    if (link.dataset.world === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const meta = SURVEY_META[id];
  if (meta && vfCoords && vfLens) {
    vfCoords.textContent = meta.coords;
    vfLens.textContent = meta.lens;
    if (vfClimate) vfClimate.textContent = meta.climate;
  }
  const updateText = () => {
    const [title, subtitle, description] = WORLDS[id];
    caption.querySelector('h1').textContent = title;
    caption.querySelector('.subtitle').textContent = subtitle;
    caption.querySelector('.description').textContent = description;
    document.title = title + ' · MICROCOSM';
    caption.removeAttribute('data-fading');
  };

  if (animate) {
    caption.setAttribute('data-fading', '');
    captionTimer = setTimeout(updateText, 225);
  } else updateText();
}

function select(id, updateURL = true) {
  if (!Object.hasOwn(WORLDS, id)) return false;
  if (!engine) updateCaption({ id });
  else engine.scenes.switchTo(id);
  if (updateURL && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
  return true;
}

function advanceToNextWorld() {
  const cur = engine?.scenes.id ?? DEFAULT_WORLD;
  const idx = WORLD_ORDER.indexOf(cur);
  const nextId = WORLD_ORDER[(idx + 1) % WORLD_ORDER.length];
  select(nextId);
  if (shadeLabel) shadeLabel.textContent = 'PULL UP · ' + WORLDS[nextId][1];
}

function renderCabin(now, frameScale) {
  if (!draggingShade) {
    const diff = targetShade - shadeProgress;
    if (Math.abs(diff) > 0.001) {
      shadeProgress += diff * (1 - 0.84 ** frameScale);
      if (Math.abs(targetShade - shadeProgress) <= 0.002) shadeProgress = targetShade;
      cabin.setShade(shadeProgress);
      syncShadeHitZone();
    }
  }
  engine.scenes.entryHold = shadeProgress > 0.25;
  cabin.render(now * 0.001, frameScale);

  if (embedded || now - lastHud < 80 || !engine.scenes.current) return;
  lastHud = now;
  const world = engine.scenes.current;
  const air = world.aircraft;
  const meta = SURVEY_META[world.id];
  if (air && meta && vfHdg && vfAlt && vfBank) {
    const deg = Math.round((((-air.root.rotation.y * 180 / Math.PI) % 360) + 360) % 360);
    vfHdg.textContent = 'HDG ' + String(deg).padStart(3, '0') + '°';
    const altM = Math.round(meta.altBase + (air.root.position.y - air.style.route.altBase) * 3200);
    vfAlt.textContent = altM.toLocaleString('en-US') + ' M';
    const bank = (-air.roll * 180 / Math.PI);
    vfBank.textContent = (bank >= 0 ? '+' : '') + bank.toFixed(1) + '°';
    if (dialCompass) dialCompass.style.transform = `rotate(${-deg}deg)`;
    if (dialHorizon) dialHorizon.style.transform = `rotate(${bank.toFixed(1)}deg)`;
  }
}

if (embedded && window.parent !== window) {
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return;
    if (event.data?.type !== 'microcosm-visibility' || typeof event.data.visible !== 'boolean') return;
    engine?.quality.setEmbedVisible(event.data.visible);
  });
}

try {
  cabin = new CabinWindowOverlay(cabinCanvas, renderProfile);
  syncWindowLayout();
  window.addEventListener('resize', syncWindowLayout);
  mobileViewport.addEventListener('change', syncWindowLayout);
  window.addEventListener('pointermove', (e) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    cabin?.setParallax(nx, -ny);
  }, { passive: true });

  engine = new WorldEngine(stage, updateCaption, (lost) => {
    showStatus(lost ? '正在恢复画面…' : '');
  }, renderProfile);
  for (const [id, World] of Object.entries(WORLD_TYPES)) {
    engine.scenes.register(id, () => new World(engine.quality));
  }
  if (!select(location.hash.slice(1), false)) select(DEFAULT_WORLD, false);
  engine.start(renderCabin);
} catch (error) {
  engine?.dispose();
  engine = undefined;
  console.error(error);
  showStatus('当前浏览器无法显示微观世界。请启用 WebGL 2 后刷新。');
}

for (const link of links) {
  link.addEventListener('click', (event) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(link.dataset.world);
  });
}
window.addEventListener('hashchange', () => {
  if (!select(location.hash.slice(1), false)) select(DEFAULT_WORLD, false);
});

// Unified single-source pending shade world-switch timer (prevents overlapping or stale switches)
let pendingAdvanceTimer = null;
let autoCycling = false;
function cancelPendingAdvance() {
  if (pendingAdvanceTimer !== null) {
    clearTimeout(pendingAdvanceTimer);
    pendingAdvanceTimer = null;
  }
}
function scheduleAdvance(delayMs = 0, onAfter) {
  cancelPendingAdvance();
  if (armedNextWorld) return;
  armedNextWorld = true;
  if (delayMs <= 0) {
    advanceToNextWorld();
    onAfter?.();
    return;
  }
  pendingAdvanceTimer = setTimeout(() => {
    pendingAdvanceTimer = null;
    advanceToNextWorld();
    onAfter?.();
  }, delayMs);
}

// Tactile 3D Shade Dragging: single primary pointer tracking + safe cancel rollback
if (windowShade) {
  let activePointerId = null;
  let startY = 0;
  let startProgress = 0;
  let moved = false;

  windowShade.addEventListener('pointerdown', (e) => {
    if (activePointerId !== null) return;
    cancelPendingAdvance();
    autoCycling = false;
    activePointerId = e.pointerId;
    draggingShade = true;
    moved = false;
    startY = e.clientY;
    startProgress = shadeProgress;
    windowShade.classList.add('is-dragging');
    windowShade.setPointerCapture(e.pointerId);
  });

  windowShade.addEventListener('pointermove', (e) => {
    if (!draggingShade || e.pointerId !== activePointerId || !cabin) return;
    const rect = cabin.getApertureRect();
    const travel = Math.max(180, rect.height * 0.78);
    const dy = e.clientY - startY;
    if (Math.abs(dy) > 5) moved = true;
    shadeProgress = Math.max(0, Math.min(1, startProgress + dy / travel));
    targetShade = shadeProgress;
    cabin.setShade(shadeProgress);
    syncShadeHitZone();
    if (shadeProgress >= 0.84 && !armedNextWorld) {
      scheduleAdvance(0);
    }
  });

  const finishDrag = (e, cancelled = false) => {
    if (!draggingShade || e.pointerId !== activePointerId) return;
    activePointerId = null;
    draggingShade = false;
    windowShade.classList.remove('is-dragging');
    if (cancelled) {
      cancelPendingAdvance();
      targetShade = startProgress >= 0.5 ? 1 : 0;
      return;
    }
    if (!moved) {
      if (shadeProgress < 0.5) {
        targetShade = 1;
        scheduleAdvance(240);
      } else {
        cancelPendingAdvance();
        armedNextWorld = false;
        targetShade = 0;
      }
      return;
    }
    if (shadeProgress >= 0.58) {
      targetShade = 1;
      scheduleAdvance(160);
    } else {
      cancelPendingAdvance();
      armedNextWorld = false;
      targetShade = 0;
    }
  };

  windowShade.addEventListener('pointerup', (e) => finishDrag(e, false));
  windowShade.addEventListener('pointercancel', (e) => finishDrag(e, true));
  windowShade.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (shadeProgress < 0.5) {
        targetShade = 1;
        scheduleAdvance(240);
      } else {
        cancelPendingAdvance();
        armedNextWorld = false;
        targetShade = 0;
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cancelPendingAdvance();
      armedNextWorld = false;
      targetShade = 0;
    }
  });
}

// Bottom Liquid Glass pill button: smoothly pulls shade down -> switches world -> pulls shade back up!
if (nextFlightBtn) {
  nextFlightBtn.addEventListener('click', () => {
    if (autoCycling || draggingShade) return;
    autoCycling = true;
    armedNextWorld = false;
    targetShade = 1;
    scheduleAdvance(520, () => {
      pendingAdvanceTimer = setTimeout(() => {
        pendingAdvanceTimer = null;
        armedNextWorld = false;
        targetShade = 0;
        autoCycling = false;
      }, 320);
    });
  });
}

window.__MICROCOSM__ = {
  get currentWorld() { return engine?.scenes.id ?? document.querySelector('[aria-current]').dataset.world; },
  get fps() { return engine?.quality.fps ?? 0; },
  get tier() { return engine?.quality.tier ?? null; },
  get pixelRatio() { return engine?.quality.pixelRatio ?? null; },
  get paused() { return engine?.quality.paused ?? true; },
  get transitioning() { return Boolean(engine?.scenes.previous); },
  get state() { return engine?.scenes.current?.debug?.() ?? null; },
  switchWorld: select
};
