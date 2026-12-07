import { Color, DirectionalLight, HemisphereLight, Scene } from 'three';
import { EdgeMaskSystem } from '../systems/EdgeMaskSystem.js';
import { KYOTO_SUN } from '../systems/WoodblockMaterial.js';
import { wrap } from '../utils/random.js';

export const PERIOD = 2.4;
export const SCROLL_SPEED = 0.022;

export function groundZ(y, scroll, period = PERIOD) {
  return wrap(y + scroll + period * 0.5, period) - period * 0.5;
}

export class BaseWorld {
  constructor(id, paperColor = 0x162930) {
    this.id = id;
    this.cameraConfig = { elevationDeg: 55, azimuthDeg: 18, radius: 2.8 };
    this.scene = new Scene();
    this.scene.background = new Color(paperColor);
    this.edgeMask = new EdgeMaskSystem(0xf1e8d4);
    this.scene.add(this.edgeMask);
    this.elapsed = 0;
    this.scroll = 0;
    this.scrollEnabled = true;
    this.scrollPaused = false;
    this.textures = new Set();
  }

  light(sunColor = 0xfff0d4, skyColor = 0x9ab4c2, groundColor = 0x1d2b32) {
    const sun = new DirectionalLight(sunColor, 1.5);
    sun.position.copy(KYOTO_SUN);
    this.scene.add(sun, new HemisphereLight(skyColor, groundColor, 1.1));
  }

  setImmersion(immersion) {
    // Show hand-torn washi deckle edges smoothly when entering full painting mode (STATE 03 入画)
    this.edgeMask.setOpacity(Math.max(0, Math.min(1, (immersion - 0.35) / 0.65)));
  }

  update(dt) {
    this.elapsed += dt;
  }

  onTap() {}
  onDragStart() {}
  onDrag() {}
  onDragEnd() {}
  onHold() {}
  onHoldRelease() {}
  onHover() { return false; }
  onLeave() {}
  triggerWindGust() {}
  setScrollPaused(paused) {
    this.scrollPaused = Boolean(paused);
  }

  dispose() {
    const geometries = new Set();
    const materials = new Set();
    this.scene.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        for (const m of [obj.material].flat()) materials.add(m);
      }
      if (obj.isInstancedMesh) obj.dispose();
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.scene.clear();
  }
}
