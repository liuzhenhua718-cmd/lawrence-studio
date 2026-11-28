import { WorldEngine } from './core/WorldEngine.js';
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

const gallery = document.querySelector('#gallery');
const stage = document.querySelector('#stage');
const status = document.querySelector('#stage-status');
const caption = document.querySelector('#caption');
const links = [...document.querySelectorAll('.world-nav a[data-world]')];
const WORLD_TYPES = { aurora: AuroraWorld, manhattan: ManhattanWorld, autumn: AutumnWorld, ocean: OceanWorld };
const DEFAULT_WORLD = 'aurora';

let engine;
let captionTimer;

function showStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

function updateCaption(world, animate = false) {
  const id = world.id;
  stage.dataset.world = id;
  if (gallery) gallery.dataset.world = id;
  clearTimeout(captionTimer);
  for (const link of links) {
    if (link.dataset.world === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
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

try {
  engine = new WorldEngine(stage, updateCaption, (lost) => {
    showStatus(lost ? '正在恢复画面…' : '');
  });
  for (const [id, World] of Object.entries(WORLD_TYPES)) {
    engine.scenes.register(id, () => new World(engine.quality));
  }
  if (!select(location.hash.slice(1), false)) select(DEFAULT_WORLD, false);
  engine.start();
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
