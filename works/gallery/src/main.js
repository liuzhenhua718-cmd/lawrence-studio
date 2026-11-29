import { WorldEngine } from './core/WorldEngine.js';
import { JiangnanWorld } from './worlds/JiangnanWorld.js';
import { ZenGardenWorld } from './worlds/ZenGardenWorld.js';
import { ShanlanWorld } from './worlds/ShanlanWorld.js';
import { UkiyoeWorld } from './worlds/UkiyoeWorld.js';

const WORLDS = {
  jiangnan: { World: JiangnanWorld, title: '烟雨江南', subtitle: 'MISTY JIANGNAN',
    description: '细雨轻舟过，水墨入画来。', hint: '轻点水面起涟漪，轻点乌篷船摇桨影' },
  zen: { World: ZenGardenWorld, title: '枯山水禅庭', subtitle: 'ZEN ROCK GARDEN',
    description: '一沙一世界，心静纹自生。', hint: '拖动白砂实时耙出禅纹，双击复原，轻点苔石或枫叶唤风' },
  shanlan: { World: ShanlanWorld, title: '青绿山岚', subtitle: 'VERDANT PEAKS',
    description: '千里青绿染，云岚自往来。', hint: '轻点或拖动云岚，拨开雾气见青山' },
  ukiyoe: { World: UkiyoeWorld, title: '浮世绘海潮', subtitle: 'UKIYO-E TIDES',
    description: '靛蓝千层浪，渔火照孤舟。', hint: '轻点浪花印出水纹，轻点渔舟点亮灯火' }
};

const stage = document.querySelector('#stage');
const status = document.querySelector('#stage-status');
const caption = document.querySelector('#caption');
const links = [...document.querySelectorAll('.world-nav a[data-world]')];
const DEFAULT_WORLD = 'jiangnan';
let engine;
let captionTimer;

function showStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

function updateCaption({ id }, animate = false) {
  const { title, subtitle, description, hint } = WORLDS[id];
  stage.dataset.world = id;
  stage.querySelector('canvas')?.setAttribute('aria-label', title);
  clearTimeout(captionTimer);
  for (const link of links) {
    if (link.dataset.world === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const updateText = () => {
    caption.querySelector('#world-title').textContent = title;
    caption.querySelector('.subtitle').textContent = subtitle;
    caption.querySelector('.description').textContent = description;
    caption.querySelector('.hint').textContent = hint;
    caption.removeAttribute('data-fading');
  };
  if (animate) {
    caption.setAttribute('data-fading', '');
    captionTimer = setTimeout(updateText, 220);
  } else updateText();
}

function select(id, updateURL = false) {
  if (!Object.hasOwn(WORLDS, id)) id = DEFAULT_WORLD;
  if (engine) engine.scenes.switchTo(id);
  else updateCaption({ id });
  if (updateURL && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
}

try {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (context) {
    engine = new WorldEngine(stage, updateCaption, (lost) => {
      showStatus(lost ? '正在恢复画面…' : '');
    }, { canvas, context });
    for (const [id, { World }] of Object.entries(WORLDS)) {
      engine.scenes.register(id, () => new World(engine.quality));
    }
    select(location.hash.slice(1));
    engine.start();
  } else {
    select(location.hash.slice(1));
    showStatus('请在支持 WebGL 2 的浏览器中打开画卷。');
  }
} catch (error) {
  engine?.dispose();
  engine = undefined;
  console.error(error);
  showStatus('画卷暂时无法打开，请刷新重试。');
}

for (const link of links) {
  link.addEventListener('click', (event) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(link.dataset.world, true);
  });
}

window.addEventListener('hashchange', () => select(location.hash.slice(1)));
window.addEventListener('pagehide', (event) => {
  if (!event.persisted) {
    clearTimeout(captionTimer);
    engine?.dispose();
    engine = undefined;
  }
});
