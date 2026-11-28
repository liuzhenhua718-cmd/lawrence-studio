import { Plane, Raycaster, Vector2, Vector3 } from 'three';

export class InteractionSystem {
  constructor(canvas, camera, scenes) {
    this.canvas = canvas;
    this.camera = camera;
    this.scenes = scenes;
    this.raycaster = new Raycaster();
    this.pointer = new Vector2();
    this.screen = new Vector2();
    this.ground = new Vector3();
    this.floor = new Plane(new Vector3(0, 1, 0), 0);

    this.down = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      this.press = { x: event.clientX, y: event.clientY, lastX: event.clientX, id: event.pointerId, dragged: false };
    };
    this.up = (event) => {
      const press = this.press;
      this.press = null;
      if (!press || press.dragged || press.id !== event.pointerId ||
          Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) return;
      const world = this.trace(event);
      world?.onTap(this.screen, this.ground, this.raycaster);
    };
    this.move = (event) => {
      if (!event.isPrimary) return;
      const world = this.trace(event);
      const press = this.press;
      if (press?.id === event.pointerId && world?.onDrag) {
        press.dragged ||= Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6;
        if (press.dragged) world.onDrag(this.screen, this.ground, event.clientX - press.lastX);
        press.lastX = event.clientX;
      }
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        this.canvas.style.cursor = world?.onHover(this.screen, this.raycaster, this.ground) ? 'pointer' : '';
      }
    };
    this.leave = () => {
      this.press = null;
      this.canvas.style.cursor = '';
      this.scenes.current?.onLeave();
    };

    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerleave', this.leave);
    canvas.addEventListener('pointercancel', this.leave);
  }

  trace(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || this.scenes.previous) return null;
    this.screen.set((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    this.pointer.set(this.screen.x * 2 - 1, 1 - this.screen.y * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.ray.intersectPlane(this.floor, this.ground);
    return this.scenes.current;
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerleave', this.leave);
    this.canvas.removeEventListener('pointercancel', this.leave);
  }
}
