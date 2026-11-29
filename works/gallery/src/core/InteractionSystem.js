import { Plane, Raycaster, Vector2, Vector3 } from 'three';

export class InteractionSystem {
  constructor(canvas, camera, scenes) {
    this.canvas = canvas;
    this.camera = camera;
    this.scenes = scenes;
    this.raycaster = new Raycaster();
    this.pointer = new Vector2();
    this.ground = new Vector3();
    this.floor = new Plane(new Vector3(0, 1, 0), 0);
    this.dragStart = new Vector3();

    this.down = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      const world = this.trace(event);
      if (!world) return;
      this.press = {
        x: event.clientX, y: event.clientY, id: event.pointerId, world,
        start: this.dragStart.copy(this.ground), dragged: false
      };
      canvas.setPointerCapture(event.pointerId);
    };
    this.up = (event) => {
      const press = this.press;
      if (press?.id !== event.pointerId) return;
      const world = this.trace(event);
      if (press.dragged) {
        if (world === press.world) world.onDrag?.(this.ground);
      } else if (world === press.world &&
          Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 6) {
        world.onTap(this.ground, this.raycaster);
      }
      this.leave();
    };
    this.move = (event) => {
      if (!event.isPrimary) return;
      const world = this.trace(event);
      const press = this.press;
      if (press?.id === event.pointerId && world === press.world && world.onDrag) {
        if (!press.dragged && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) {
          press.dragged = true;
          world.onDragStart?.(press.start);
        }
        if (press.dragged) world.onDrag(this.ground);
      }
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        canvas.style.cursor = press?.dragged ? 'grabbing'
          : world?.onHover(this.ground, this.raycaster) ? (world.onDrag ? 'crosshair' : 'pointer') : '';
      }
    };
    this.leave = () => {
      this.press?.world.onDragEnd?.();
      this.press = null;
      canvas.style.cursor = '';
    };
    this.double = (event) => this.trace(event)?.onDoubleTap?.();
    this.listeners = {
      pointerdown: this.down, pointerup: this.up, pointermove: this.move,
      pointercancel: this.leave, lostpointercapture: this.leave,
      pointerleave: () => { if (!this.press) this.leave(); }, dblclick: this.double
    };
    for (const [event, handler] of Object.entries(this.listeners)) canvas.addEventListener(event, handler);
  }

  trace(event) {
    if (this.scenes.previous) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointer.set(
      (event.clientX - rect.left) * 2 / rect.width - 1,
      1 - (event.clientY - rect.top) * 2 / rect.height
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.ray.intersectPlane(this.floor, this.ground) ? this.scenes.current : null;
  }

  dispose() {
    for (const [event, handler] of Object.entries(this.listeners)) {
      this.canvas.removeEventListener(event, handler);
    }
    this.leave();
  }
}
