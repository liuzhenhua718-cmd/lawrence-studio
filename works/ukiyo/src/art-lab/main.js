import { Color, OrthographicCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { buildBridgeSpecimen } from './BridgeSpecimen.js';
import { buildMachiyaSpecimen } from './MachiyaSpecimen.js';
import { buildPineSpecimen } from './PineSpecimen.js';
import { buildStreetSpecimen } from './StreetSpecimen.js';
import { buildWaterSpecimen } from './WaterSpecimen.js';

const params = new URLSearchParams(window.location.search);
if (params.get('hud') === '0') document.body.classList.add('hide-hud');

const SPECIMENS = {
  machiya: buildMachiyaSpecimen,
  pine: buildPineSpecimen,
  bridge: buildBridgeSpecimen,
  water: buildWaterSpecimen,
  street: buildStreetSpecimen,
};

const VIEW_PRESETS = {
  hero:   { elev: 35, azim: 32, zoom: 1.0,  tx: 0.00, ty: 0.16, tz: 0.02 },
  eave:   { elev: 28, azim: 42, zoom: 2.05, tx: 0.10, ty: 0.25, tz: 0.06 },
  facade: { elev: 22, azim: 52, zoom: 1.95, tx: 0.10, ty: 0.14, tz: 0.08 },
  back:   { elev: 35, azim: -135, zoom: 1.05, tx: -0.04, ty: 0.16, tz: 0.00 },
};

const stage = document.getElementById('stage');
const renderer = new WebGLRenderer({ antialias: true, alpha: false });
renderer.outputColorSpace = SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
stage.appendChild(renderer.domElement);

const scene = new Scene();
scene.background = new Color(0x13252f);

const camera = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);

let currentSpecimenId = SPECIMENS[params.get('specimen')] ? params.get('specimen') : 'machiya';
let currentSpecimen = null;
let currentView = VIEW_PRESETS[params.get('view')] ? params.get('view') : 'hero';
let azimOffset = 0;
let elevOffset = 0;
let zoomFactor = 1.0;

function loadSpecimen(id) {
  if (!SPECIMENS[id]) return;
  if (currentSpecimen) {
    scene.remove(currentSpecimen.group);
    currentSpecimen.dispose();
  }
  currentSpecimenId = id;
  currentSpecimen = SPECIMENS[id]();
  scene.add(currentSpecimen.group);
  if (params.get('lights') === '0') currentSpecimen.setLights(false);
  document.querySelectorAll('#specimenNav [data-specimen]').forEach((b) => {
    b.classList.toggle('active', b.dataset.specimen === id);
  });
}

function updateCamera() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  const aspect = w / Math.max(h, 1);

  const preset = VIEW_PRESETS[currentView] ?? VIEW_PRESETS.hero;
  const halfH = 0.44 / (preset.zoom * zoomFactor);
  const halfW = halfH * aspect;
  camera.left = -halfW;
  camera.right = halfW;
  camera.top = halfH;
  camera.bottom = -halfH;
  camera.updateProjectionMatrix();

  const elev = Math.max(10, Math.min(75, preset.elev + elevOffset)) * Math.PI / 180;
  const azim = (preset.azim + azimOffset) * Math.PI / 180;
  const radius = 3.2;
  const horiz = radius * Math.cos(elev);
  const target = new Vector3(preset.tx, preset.ty, preset.tz);
  camera.position.set(
    target.x + horiz * Math.sin(azim),
    target.y + radius * Math.sin(elev),
    target.z + horiz * Math.cos(azim)
  );
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

loadSpecimen(currentSpecimenId);

function render() {
  updateCamera();
  renderer.render(scene, camera);
}

let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: false };
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 4) drag.moved = true;
  if (drag.moved) {
    azimOffset -= dx * 0.35;
    elevOffset += dy * 0.25;
    drag.x = e.clientX;
    drag.y = e.clientY;
    render();
  }
});
window.addEventListener('pointerup', () => {
  if (drag && !drag.moved) {
    currentSpecimen?.toggleLights();
    render();
  }
  drag = null;
});
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomFactor = Math.max(0.6, Math.min(3.0, zoomFactor * (e.deltaY > 0 ? 0.92 : 1.09)));
  render();
}, { passive: false });

document.querySelectorAll('#viewControls [data-view]').forEach((btn) => {
  btn.classList.toggle('active', btn.dataset.view === currentView);
  btn.addEventListener('click', () => {
    currentView = btn.dataset.view;
    azimOffset = 0;
    elevOffset = 0;
    zoomFactor = 1.0;
    document.querySelectorAll('#viewControls [data-view]').forEach((b) => b.classList.toggle('active', b === btn));
    render();
  });
});

document.querySelectorAll('#specimenNav [data-specimen]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    loadSpecimen(btn.dataset.specimen);
    azimOffset = 0;
    elevOffset = 0;
    zoomFactor = 1.0;
    render();
  });
});

document.getElementById('toggleLights')?.addEventListener('click', () => {
  currentSpecimen?.toggleLights();
  render();
});

window.addEventListener('resize', render);
render();
