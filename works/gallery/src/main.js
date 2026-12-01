import { WorldEngine } from './core/WorldEngine.js';
import { RainAudioSystem } from './systems/RainAudioSystem.js';
import { JiangnanWorld } from './worlds/JiangnanWorld.js';
import { GardenWorld } from './worlds/GardenWorld.js';
import { ShanlanWorld } from './worlds/ShanlanWorld.js';
import { UkiyoeWorld } from './worlds/UkiyoeWorld.js';

const WORLDS = {
  jiangnan: {
    World: JiangnanWorld,
    title: '烟雨江南',
    seal: '雨',
    subtitle: 'MISTY JIANGNAN',
    description: '小楼一夜听春雨，轻舟过江南。',
    hint: '轻点水面起涟漪，轻点轩窗亮暖灯，轻点古桥唤伞客，拖动垂柳拂烟雨'
  },
  garden: {
    World: GardenWorld,
    title: '曲水兰亭',
    seal: '亭',
    subtitle: 'THE SCHOLAR\'S GARDEN',
    description: '曲水流觞，双燕过庭轩。',
    hint: '轻点池水惊锦鲤，拖动竹林拂翠叶，轻点双燕轻盈回转'
  },
  shanlan: {
    World: ShanlanWorld,
    title: '千里青绿',
    seal: '青',
    subtitle: 'VERDANT MOUNTAINS',
    description: '千里青山染，仙鹤自云来。',
    hint: '拖动拨开山间烟岚，轻点仙鹤换编队，轻点飞瀑起水雾、古亭亮暖灯'
  },
  ukiyoe: {
    World: UkiyoeWorld,
    title: '浮世绘海潮',
    seal: '浪',
    subtitle: 'UKIYO-E TIDES',
    description: '靛蓝千重浪，海鸥逐沧海。',
    hint: '轻点海面印木刻水纹，轻点海鸥与渔船转向，拖动浪峰激起飞沫'
  }
};

// 兼容旧链接 #zen 自动映射至曲水兰亭
const ALIASES = { zen: 'garden' };

const stage = document.querySelector('#stage');
const status = document.querySelector('#stage-status');
const caption = document.querySelector('#caption');
const audioBtn = document.querySelector('#audio-toggle');
const links = [...document.querySelectorAll('.world-nav a[data-world]')];
const DEFAULT_WORLD = 'jiangnan';
const rainAudio = new RainAudioSystem();
let engine;
let captionTimer;

function showStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

function updateCaption({ id }, animate = false) {
  const { title, seal, subtitle, description, hint } = WORLDS[id];
  stage.dataset.world = id;
  rainAudio.setWorldActive(id === 'jiangnan');
  stage.querySelector('canvas')?.setAttribute('aria-label', title);
  clearTimeout(captionTimer);
  for (const link of links) {
    if (link.dataset.world === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const updateText = () => {
    caption.querySelector('#world-title').textContent = title;
    caption.querySelector('.seal').textContent = seal;
    caption.querySelector('.subtitle').textContent = subtitle;
    caption.querySelector('.description').textContent = description;
    caption.querySelector('.hint').textContent = hint;
    caption.removeAttribute('data-fading');
  };
  if (animate) {
    caption.setAttribute('data-fading', '');
    captionTimer = setTimeout(updateText, 360);
  } else updateText();
}

function select(rawId, updateURL = false) {
  let id = ALIASES[rawId] ?? rawId;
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
      engine.scenes.register(id, () => {
        const w = new World(engine.quality);
        if (id === 'jiangnan') w.audio = rainAudio;
        return w;
      });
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

if (audioBtn) {
  audioBtn.addEventListener('click', () => {
    const on = rainAudio.toggle();
    audioBtn.setAttribute('aria-pressed', String(on));
    audioBtn.textContent = on ? '静音' : '听雨';
  });
}

window.addEventListener('hashchange', () => select(location.hash.slice(1)));
window.addEventListener('pagehide', (event) => {
  if (!event.persisted) {
    clearTimeout(captionTimer);
    rainAudio.dispose();
    engine?.dispose();
    engine = undefined;
  }
});
