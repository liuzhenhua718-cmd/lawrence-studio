import { Color, DirectionalLight, HemisphereLight, Scene, Vector3 } from 'three';
import { EdgeMaskSystem } from '../systems/EdgeMaskSystem.js';
import { wrap } from '../utils/random.js';

export const PAPER = 0xf3f0e6;
export const SUN = new Vector3(-0.38, 0.86, -0.34).normalize();
export const SCROLL_SPEED = 0.034;
export const PERIOD = 2.4;

export function groundZ(y, scroll, period = PERIOD) {
  return wrap(y + scroll + 0.27, period) - 0.77;
}

export class BaseWorld {
  constructor(id, cameraTilt = 1.0, paperColor = PAPER) {
    this.id = id;
    this.cameraTilt = cameraTilt;
    this.cameraConfig = null;
    this.scene = new Scene();
    this.scene.background = new Color(paperColor);
    this.edgeMask = new EdgeMaskSystem(paperColor);
    this.scene.add(this.edgeMask);
    this.elapsed = 0;
    this.textures = new Set();
  }

  light(sunColor = 0xfff3d8, skyColor = 0xf0eee4, groundColor = 0x7c8674) {
    const sun = new DirectionalLight(sunColor, 1.85);
    sun.position.copy(SUN);
    this.scene.add(sun, new HemisphereLight(skyColor, groundColor, 1.38));
  }

  update(dt) { this.elapsed += dt; }
  onTap() {}
  onHover() { return false; }
  onLeave() {}

  dispose() {
    const geometries = new Set();
    const materials = new Set();
    this.scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        for (const material of [object.material].flat()) materials.add(material);
      }
      if (object.isInstancedMesh) object.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.scene.clear();
  }
}
