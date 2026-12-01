import { Color, DirectionalLight, HemisphereLight, Scene, Vector3 } from 'three';

export const PAPER = 0xE8E8E8;
export const SUN = new Vector3(-0.36, 0.87, -0.36).normalize();
export const SCROLL_SPEED = 0.034;

export class BaseWorld {
  constructor(id) {
    this.id = id;
    this.scene = new Scene();
    this.scene.background = new Color(PAPER);
    this.elapsed = 0;
    this.textures = new Set();
  }

  light() {
    const sun = new DirectionalLight(0xfff2d5, 2.0);
    sun.position.copy(SUN);
    this.scene.add(sun, new HemisphereLight(0xe6f5fe, 0x859064, 1.42));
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
