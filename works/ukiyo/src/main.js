import { WorldEngine } from './core/WorldEngine.js';
import { FurinChimeSystem } from './systems/FurinChimeSystem.js';
import { MoonWindowOverlay } from './systems/MoonWindowOverlay.js';
import { SeasonalBotanicalSystem } from './systems/SeasonalBotanicalSystem.js';
import { SnowAudioSystem } from './systems/SnowAudioSystem.js';
import { WORLD_LIGHTING, WindowLightingSystem } from './systems/WindowLightingSystem.js';
import { AutumnMoonWorld } from './worlds/AutumnMoonWorld.js';
import { KanagawaWaveWorld } from './worlds/KanagawaWaveWorld.js';
import { KyotoSnowWorld } from './worlds/KyotoSnowWorld.js';
import { SakuraWindWorld } from './worlds/SakuraWindWorld.js';

const stage = document.querySelector('#stage');
const worldBackdrop = document.querySelector('#world-backdrop');
const windowCanvas = document.querySelector('#window-canvas');
const botanicalCanvas = document.querySelector('#botanical-canvas');
const furinCanvas = document.querySelector('#furin-canvas');
const shojiLeft = document.querySelector('#shoji-left');
const shojiRight = document.querySelector('#shoji-right');
const worldSeal = document.querySelector('#world-seal');
const audioToggle = document.querySelector('#audio-toggle');
const enterToggle = document.querySelector('#enter-toggle');
const returnBtn = document.querySelector('#return-btn');
const stateButtons = [...document.querySelectorAll('[data-state-btn]')];
const navButtons = [...document.querySelectorAll('.nav-item[data-world]')];
const statusToast = document.querySelector('#status-toast');
const icTitle = document.querySelector('#ic-title');
const icPoetic = document.querySelector('#ic-poetic');
const immersionHint = document.querySelector('#immersion-hint');
const scrollToggle = document.querySelector('#scroll-toggle');
const gustBtn = document.querySelector('#gust-btn');
const resetCamBtn = document.querySelector('#reset-cam-btn');

const WORLD_HINTS = {
  kyoto:  '轻点町家窗灯、松枝与河面放流灯 · 拖曳雪径涟漪 · 滚轮细赏',
  sakura: '轻点五重塔、茶屋、樱树与锦鲤池 · 长按蓄花吹雪 · 滚轮细赏',
  autumn: '轻点石灯笼、朱桥与月池放流灯 · 长按召流萤 · 滚轮细赏',
  wave:   '轻点押送船、鸟居与海鸥 · 划海起涌 · 长按蓄大浪 · 滚轮细赏',
};

const urlParams = new URLSearchParams(location.search);
const initialStateParam = urlParams.get('state'); // 'window' | 'open' | 'enter'
const initialWorldParam = urlParams.get('world'); // 'kyoto' | 'sakura' | 'autumn' | 'wave'

let engine = null;
let moonWindow = null;
let botanical = null;
let furin = null;
const lighting = new WindowLightingSystem('kyoto');
const audio = new SnowAudioSystem();

// Smooth viewing state springs (continuous world across STATE 01 观窗 / STATE 02 开窗 / STATE 03 入画)
let viewState = 'window';
let shojiOpen = 0;
let shojiTarget = 0;
let immersion = 0;
let immersionTarget = 0;
let draggingShoji = null; // { side: -1|1, startX, startOpen, moved }
const pointerNorm = [0, 0];
const parallaxSmooth = [0, 0];
let toastTimer = null;

function showToast(msg, duration = 2200) {
  if (!statusToast) return;
  statusToast.textContent = msg;
  statusToast.hidden = false;
  clearTimeout(toastTimer);
  if (duration > 0) {
    toastTimer = setTimeout(() => { statusToast.hidden = true; }, duration);
  }
}

function setViewState(next, immediate = false) {
  viewState = next;
  document.body.dataset.state = next;
  if (next === 'window') {
    shojiTarget = 0;
    immersionTarget = 0;
  } else if (next === 'open') {
    shojiTarget = 1;
    immersionTarget = 0;
  } else if (next === 'enter') {
    shojiTarget = 1;
    immersionTarget = 1;
  }
  if (immediate) {
    shojiOpen = shojiTarget;
    immersion = immersionTarget;
  }
  for (const btn of stateButtons) {
    btn.setAttribute('aria-pressed', String(btn.dataset.stateBtn === next));
  }
  syncBackdropAndHitZones();
}

let backdropSide = 0;

function syncBackdropSize() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const nextSide = Math.max(320, Math.floor(Math.min(vw * 0.88, vh * 0.80)));
  if (nextSide !== backdropSide) {
    backdropSide = nextSide;
    worldBackdrop.style.width = `${nextSide}px`;
    worldBackdrop.style.height = `${nextSide}px`;
  }
}

function syncBackdropAndHitZones() {
  if (!moonWindow) return;
  syncBackdropSize();
  const rect = moonWindow.getApertureRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Pure GPU transform scaling (ZERO canvas resize during 观窗 <-> 入画 -> ZERO black flash!)
  const immEase = immersion * immersion * immersion * (immersion * (immersion * 6 - 15) + 10);
  const windowSide = Math.ceil(rect.width * 1.04);
  const scale = (windowSide + (backdropSide - windowSide) * immEase) / Math.max(backdropSide, 1);

  const cx = rect.cx + (vw * 0.5 - rect.cx) * immEase;
  const cy = rect.cy + (vh * 0.468 - rect.cy) * immEase;

  worldBackdrop.style.transform = `translate3d(${(cx - backdropSide * 0.5).toFixed(2)}px, ${(cy - backdropSide * 0.5).toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;

  // Smoothly relax circular moon-window aperture into the mounted museum scroll rectangle (zero snap!)
  const radiusT = Math.max(0, Math.min(1, (immEase - 0.46) / 0.50));
  const radiusEase = radiusT * radiusT * (3 - 2 * radiusT);
  const radPct = (50 * (1 - radiusEase)).toFixed(2);
  worldBackdrop.style.borderRadius = radiusEase >= 0.995 ? '2px' : `${radPct}%`;
  worldBackdrop.style.clipPath = 'none';

  // Position left & right sliding shoji hit-zones accurately over the rendered kumiko screens
  const r = rect.radius;
  const slide = shojiOpen * shojiOpen * (3 - 2 * shojiOpen);
  const innerOffset = (0.785 + (1.045 - 0.785) * slide) * r;
  // Keep a slim grabbable rim strip even when fully open so user can always pull shoji shut!
  const visibleW = Math.max(28, r - innerOffset + 12);
  const hitH = Math.round(r * 1.56);
  const hitTop = Math.round(rect.cy - hitH * 0.5);

  shojiLeft.style.left = `${Math.round(rect.cx - r - 6)}px`;
  shojiLeft.style.top = `${hitTop}px`;
  shojiLeft.style.width = `${Math.round(visibleW)}px`;
  shojiLeft.style.height = `${hitH}px`;
  shojiLeft.setAttribute('aria-valuenow', String(Math.round(shojiOpen * 100)));

  shojiRight.style.left = `${Math.round(rect.cx + r + 6 - visibleW)}px`;
  shojiRight.style.top = `${hitTop}px`;
  shojiRight.style.width = `${Math.round(visibleW)}px`;
  shojiRight.style.height = `${hitH}px`;
  shojiRight.setAttribute('aria-valuenow', String(Math.round(shojiOpen * 100)));

  // Anchor hand-blown Edo glass furin wind chime cleanly under the upper-right nageshi lintel
  furin?.setPositionFromWindow(rect);
}

function bindShojiDrag(el, side) {
  el.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || viewState === 'enter') return;
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    draggingShoji = { side, startX: e.clientX, startOpen: shojiOpen, moved: false };
  });

  el.addEventListener('pointermove', (e) => {
    if (!draggingShoji || draggingShoji.side !== side) return;
    const dx = e.clientX - draggingShoji.startX;
    if (Math.abs(dx) > 5) draggingShoji.moved = true;
    const r = moonWindow?.getApertureRect().radius ?? 320;
    // Outward drag opens shoji (left panel dragged left, right panel dragged right)
    const outwardDelta = (dx * side) / (r * 0.30);
    const prev = shojiOpen;
    shojiOpen = Math.max(0, Math.min(1, draggingShoji.startOpen + outwardDelta));
    shojiTarget = shojiOpen;
    if (Math.abs(shojiOpen - prev) > 0.015) {
      audio.playShojiSlide(Math.abs(shojiOpen - prev) * 14);
    }
    syncBackdropAndHitZones();
  });

  const endDrag = () => {
    if (!draggingShoji || draggingShoji.side !== side) return;
    const wasTap = !draggingShoji.moved;
    draggingShoji = null;
    if (wasTap) {
      // Single click/tap on either shoji panel toggles smoothly between 观窗 and 开窗!
      const next = shojiTarget < 0.5 ? 'open' : 'window';
      audio.playShojiSlide(0.75);
      setViewState(next);
    } else {
      const snap = shojiOpen > 0.45 ? 'open' : 'window';
      setViewState(snap);
    }
  };

  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      audio.playShojiSlide(0.7);
      setViewState(shojiTarget < 0.5 ? 'open' : 'window');
    }
  });
}

function onFrame(timeSec, dt) {
  // Smooth damped shoji sliding & choreographed 3-act Step-Through-Window immersion spring
  const stepDt = Math.min(dt, 0.05);
  const shojiRate = viewState === 'enter' ? 9.5 : 6.5;
  const damp = 1 - Math.exp(-stepDt * shojiRate);
  let layoutDirty = false;
  if (!draggingShoji && Math.abs(shojiTarget - shojiOpen) > 0.0008) {
    shojiOpen += (shojiTarget - shojiOpen) * damp;
    if (Math.abs(shojiTarget - shojiOpen) <= 0.001) shojiOpen = shojiTarget;
    layoutDirty = true;
  }
  // When entering from closed shoji, give shoji a brief 0.25 head-start so doors part before stepping through!
  const canStepThrough = immersionTarget < immersion || shojiOpen > 0.22;
  const immRate = immersionTarget > immersion ? 3.2 : 3.8;
  const immDamp = 1 - Math.exp(-stepDt * immRate);
  if (canStepThrough && Math.abs(immersionTarget - immersion) > 0.0006) {
    immersion += (immersionTarget - immersion) * immDamp;
    if (Math.abs(immersionTarget - immersion) <= 0.0008) immersion = immersionTarget;
    layoutDirty = true;
  }
  if (layoutDirty) {
    // Pure GPU transform update — NEVER call engine.resize() mid-transition (eliminates black flash 100%)!
    syncBackdropAndHitZones();
  }

  // Subtle non-dizzying pointer parallax
  const pDamp = 1 - Math.exp(-Math.min(dt, 0.05) * 4.5);
  parallaxSmooth[0] += (pointerNorm[0] - parallaxSmooth[0]) * pDamp;
  parallaxSmooth[1] += (pointerNorm[1] - parallaxSmooth[1]) * pDamp;

  // Update dynamic interior environmental lighting + audio
  const env = lighting.update(dt);
  audio.update(timeSec);

  engine?.scenes.setImmersion(immersion);

  if (moonWindow) {
    moonWindow.shojiOpen = shojiOpen;
    moonWindow.immersion = immersion;
    moonWindow.parallax[0] = parallaxSmooth[0];
    moonWindow.parallax[1] = parallaxSmooth[1];
    moonWindow.render(timeSec, env);
  }
  if (botanical && immersion < 0.96) {
    botanical.render(timeSec, dt, env, shojiOpen);
  }
  if (furin && immersion < 0.96) {
    furin.render(timeSec, env, dt);
  }
}

function init() {
  // 1. Initialize WebGL2 Japanese Moon Window Overlay
  try {
    moonWindow = new MoonWindowOverlay(windowCanvas);
  } catch (err) {
    showToast('当前浏览器不支持 WebGL2 圆窗渲染', 0);
    return;
  }

  // 2. Initialize Three.js World Engine on #stage
  const worldCanvas = document.createElement('canvas');
  const context = worldCanvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  if (!context) {
    showToast('无法初始化 WebGL2 画卷渲染器', 0);
    return;
  }

  const initWorld = (initialWorldParam && WORLD_LIGHTING[initialWorldParam]) ? initialWorldParam : 'kyoto';
  if (botanicalCanvas) {
    botanical = new SeasonalBotanicalSystem(botanicalCanvas, initWorld);
  }
  if (furinCanvas) {
    furin = new FurinChimeSystem(furinCanvas, initWorld);
  }
  lighting.setWorld(initWorld, true);

  let isFirstWorldSwitch = true;
  engine = new WorldEngine(
    stage,
    (world) => {
      const meta = WORLD_LIGHTING[world.id];
      if (!meta) return;
      lighting.setWorld(world.id, isFirstWorldSwitch);
      botanical?.setWorld(world.id, isFirstWorldSwitch);
      furin?.setWorld(world.id);
      isFirstWorldSwitch = false;
      audio.setWorld(world.id);
      document.body.dataset.world = world.id;
      stage.dataset.world = world.id;
      if (worldSeal) worldSeal.textContent = meta.seal;
      if (icTitle) icTitle.textContent = meta.title;
      if (icPoetic) icPoetic.textContent = meta.poetic;
      if (immersionHint) {
        immersionHint.textContent = WORLD_HINTS[world.id] ?? WORLD_HINTS.kyoto;
        immersionHint.classList.remove('is-faded');
      }
      for (const btn of navButtons) {
        if (btn.dataset.world === world.id) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      }
    },
    (lost) => {
      if (lost) showToast('WebGL 上下文暂停，正在恢复画卷…', 0);
      else statusToast.hidden = true;
    },
    onFrame,
    {
      canvas: worldCanvas,
      context,
      onInteract: () => {
        if (viewState === 'enter') immersionHint?.classList.add('is-faded');
      },
    }
  );

  // Register All Four Independent Ukiyo Worlds (01 雪落京都 / 02 樱吹雪 / 03 枫月物语 / 04 神奈川潮生)
  engine.scenes.register('kyoto', () => new KyotoSnowWorld(audio, (ratio) => {
    lighting.setWarmBoost(ratio);
  }));
  engine.scenes.register('sakura', () => new SakuraWindWorld(audio, (ratio) => {
    lighting.setWarmBoost(ratio);
  }));
  engine.scenes.register('autumn', () => new AutumnMoonWorld(audio, (ratio) => {
    lighting.setWarmBoost(ratio);
  }));
  engine.scenes.register('wave', () => new KanagawaWaveWorld(audio, (ratio) => {
    lighting.setWarmBoost(ratio);
  }));
  const startWorld = engine.scenes.registry.has(initialWorldParam) ? initialWorldParam : 'kyoto';
  engine.scenes.switchTo(startWorld, true);

  // Bind Shoji Drag & UI Controls
  bindShojiDrag(shojiLeft, -1);
  bindShojiDrag(shojiRight, 1);

  for (const btn of stateButtons) {
    btn.addEventListener('click', () => {
      const target = btn.dataset.stateBtn;
      if (target !== viewState) audio.playShojiSlide(0.7);
      setViewState(target);
    });
  }

  enterToggle?.addEventListener('click', () => {
    audio.playShojiSlide(0.7);
    setViewState(viewState === 'enter' ? 'window' : 'enter');
  });

  returnBtn?.addEventListener('click', () => {
    audio.playShojiSlide(0.7);
    setViewState('window');
  });

  scrollToggle?.addEventListener('click', () => {
    const paused = engine.scenes.toggleScrollPaused();
    scrollToggle.setAttribute('aria-pressed', String(paused));
    scrollToggle.textContent = paused ? '续行' : '驻足';
    audio.playSoftBell(paused ? 587 : 659);
  });

  gustBtn?.addEventListener('click', () => {
    const id = engine.scenes.id ?? 'kyoto';
    engine.scenes.triggerWindGust(1.15);
    if (id === 'wave') audio.playWaveSurge(1.1);
    else if (id === 'autumn') audio.playTempleBell(1.05);
    else audio.playFurinChime(id);
    immersionHint?.classList.add('is-faded');
  });

  resetCamBtn?.addEventListener('click', () => {
    engine.scenes.resetCamera();
    audio.playSoftBell(740);
  });

  // Cross-window interactive Edo Glass Furin (click or gentle brush rings bell & sends wind gust outdoors!)
  let lastFurinBrush = 0;
  window.addEventListener('pointerdown', (e) => {
    if (viewState === 'enter' || !furin?.hitTest(e.clientX, e.clientY)) return;
    furin.nudge(1.25);
    audio.playFurinChime(engine?.scenes.id ?? 'kyoto');
    engine?.scenes.triggerWindGust(1.1);
  });
  window.addEventListener('pointermove', (e) => {
    if (viewState === 'enter' || e.pointerType !== 'mouse') return;
    if (furin?.hitTest(e.clientX, e.clientY)) {
      document.body.style.cursor = 'pointer';
      const now = performance.now();
      if (now - lastFurinBrush > 900) {
        lastFurinBrush = now;
        furin.nudge(0.72);
        audio.playFurinChime(engine?.scenes.id ?? 'kyoto');
        engine?.scenes.triggerWindGust(0.75);
      }
    } else if (document.body.style.cursor === 'pointer') {
      document.body.style.cursor = '';
    }
  }, { passive: true });

  audioToggle?.addEventListener('click', () => {
    const on = audio.toggle();
    audioToggle.setAttribute('aria-pressed', String(on));
    const curTitle = WORLD_LIGHTING[engine?.scenes.id ?? 'kyoto']?.title ?? '浮世';
    showToast(on ? `已开启${curTitle}声景` : '已静音', 1600);
  });

  for (const btn of navButtons) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.world;
      if (engine.scenes.registry.has(id)) {
        audio.playShojiSlide(0.55);
        engine.scenes.switchTo(id);
      } else {
        const meta = WORLD_LIGHTING[id];
        showToast(`${meta?.title ?? id} 将在下一阶段开启`, 2000);
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && viewState === 'enter') {
      audio.playShojiSlide(0.7);
      setViewState('window');
    } else if (e.code === 'Space' && viewState === 'enter' && e.target === document.body) {
      e.preventDefault();
      const paused = engine.scenes.toggleScrollPaused();
      if (scrollToggle) {
        scrollToggle.setAttribute('aria-pressed', String(paused));
        scrollToggle.textContent = paused ? '续行' : '驻足';
      }
      audio.playSoftBell(paused ? 587 : 659);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointerNorm[0] = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    pointerNorm[1] = (0.5 - e.clientY / Math.max(window.innerHeight, 1)) * 2;
  }, { passive: true });

  window.addEventListener('resize', () => {
    moonWindow.resize();
    botanical?.resize();
    furin?.resize();
    syncBackdropAndHitZones();
    engine.resize();
  });

  // Apply initial state instantly on first load (no startup flash), then re-enable silky CSS transitions
  document.body.classList.add('is-instant');
  if (initialStateParam === 'open' || initialStateParam === 'enter' || initialStateParam === 'window') {
    setViewState(initialStateParam, true);
  } else {
    setViewState('window', true);
  }

  engine.start();
  // Ensure initial sync & crisp first frame
  moonWindow.resize();
  botanical?.resize();
  syncBackdropAndHitZones();
  engine.resize();
  requestAnimationFrame(() => document.body.classList.remove('is-instant'));
}

init();
