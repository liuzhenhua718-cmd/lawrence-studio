import { Color, Scene } from 'three';
import { EdgeMaskSystem } from '../systems/EdgeMaskSystem.js';

export class BaseWorld {
  constructor(id, cameraTilt = 0) {
    this.id = id;
    this.cameraTilt = cameraTilt;
    this.scene = new Scene();
    this.scene.background = new Color(0xffffff);
    this.scene.add(new EdgeMaskSystem());
    this.elapsed = 0;
    this.textures = new Set();
  }

  update(dt) { this.elapsed += dt; }
  onTap() {}
  onHover() { return false; }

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
