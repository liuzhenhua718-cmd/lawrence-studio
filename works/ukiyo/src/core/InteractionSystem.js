import { Plane, Raycaster, Vector2, Vector3 } from 'three';

export class InteractionSystem {
  constructor(canvas, camera, scenes, onInteract = null) {
    this.canvas = canvas;
    this.camera = camera;
    this.scenes = scenes;
    this.onInteract = onInteract;
    this.raycaster = new Raycaster();
    this.pointer = new Vector2();
    this.ground = new Vector3();
    this.floor = new Plane(new Vector3(0, 1, 0), 0);
    this.dragStart = new Vector3();
    this.holdTimer = null;
    this.holdInterval = null;
    this.camDrag = null;

    this._clearHold = () => {
      clearTimeout(this.holdTimer);
      clearInterval(this.holdInterval);
      this.holdTimer = null;
      this.holdInterval = null;
    };

    this.down = (event) => {
      if (!event.isPrimary) return;
      // Right-drag or Shift+left-drag pans/tilts the miniature diorama in STATE 03 (入画)
      const isCamPan = this.scenes.immersion > 0.5 && (event.button === 2 || (event.button === 0 && event.shiftKey));
      if (isCamPan) {
        event.preventDefault();
        this.camDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, orbit: event.button === 2 };
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = 'move';
        this.onInteract?.('camera');
        return;
      }
      if (event.button !== 0) return;
      const world = this.trace(event);
      if (!world) return;
      this.press = {
        x: event.clientX, y: event.clientY, id: event.pointerId, world,
        start: this.dragStart.copy(this.ground), dragged: false, held: false, t0: performance.now(),
      };
      canvas.setPointerCapture(event.pointerId);
      this._clearHold();
      this.holdTimer = setTimeout(() => {
        if (!this.press || this.press.dragged || this.press.world !== this.scenes.current) return;
        this.press.held = true;
        this.onInteract?.('hold');
        this.press.world.onHold?.(this.ground, 0.32);
        this.holdInterval = setInterval(() => {
          if (!this.press?.held) return;
          const sec = (performance.now() - this.press.t0) / 1000;
          this.press.world.onHold?.(this.ground, sec);
        }, 70);
      }, 320);
    };

    this.up = (event) => {
      if (this.camDrag?.id === event.pointerId) {
        this.camDrag = null;
        canvas.style.cursor = '';
        return;
      }
      const press = this.press;
      if (press?.id !== event.pointerId) return;
      this._clearHold();
      const world = this.trace(event);
      if (press.held) {
        const sec = (performance.now() - press.t0) / 1000;
        press.world.onHoldRelease?.(this.ground, sec);
      } else if (press.dragged) {
        if (world === press.world) world.onDrag?.(this.ground);
      } else if (world === press.world && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 7) {
        world.onTap(this.ground, this.raycaster);
        this.onInteract?.('tap');
      }
      this.leave();
    };

    this.move = (event) => {
      if (!event.isPrimary) return;
      if (this.camDrag?.id === event.pointerId) {
        const dx = event.clientX - this.camDrag.x;
        const dy = event.clientY - this.camDrag.y;
        this.camDrag.x = event.clientX;
        this.camDrag.y = event.clientY;
        this.scenes.adjustOrbitPan(dx, dy, this.camDrag.orbit);
        return;
      }
      const world = this.trace(event);
      this.scenes.setPointerUv?.((this.pointer.x + 1) * 0.5, (this.pointer.y + 1) * 0.5, Boolean(world));
      const press = this.press;
      if (press?.id === event.pointerId && world === press.world && world.onDrag) {
        if (!press.dragged && !press.held && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 7) {
          this._clearHold();
          press.dragged = true;
          this.onInteract?.('drag');
          world.onDragStart?.(press.start);
        }
        if (press.dragged) world.onDrag(this.ground);
      }
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        canvas.style.cursor = press?.dragged
          ? 'grabbing'
          : world?.onHover(this.ground, this.raycaster) ? 'pointer' : '';
      }
    };

    this.wheel = (event) => {
      if (this.scenes.immersion <= 0.5) return;
      event.preventDefault();
      this.scenes.adjustZoom(event.deltaY);
      this.onInteract?.('zoom');
    };

    this.dblclick = (event) => {
      if (this.scenes.immersion <= 0.5) return;
      const world = this.trace(event);
      if (!world) return;
      if (this.scenes.rig.targetZoom > 1.32) {
        this.scenes.resetCamera();
      } else {
        this.scenes.focusPoint(this.ground.x, this.ground.z, 1.65);
      }
      this.onInteract?.('focus');
    };

    this.contextmenu = (event) => {
      if (this.scenes.immersion > 0.5) event.preventDefault();
    };

    this.leave = () => {
      this._clearHold();
      this.camDrag = null;
      if (this.press?.held) {
        const sec = (performance.now() - this.press.t0) / 1000;
        this.press.world.onHoldRelease?.(this.ground, sec);
      }
      this.press?.world.onDragEnd?.();
      this.press = null;
      canvas.style.cursor = '';
    };

    this.listeners = {
      pointerdown: this.down,
      pointerup: this.up,
      pointermove: this.move,
      pointercancel: this.leave,
      lostpointercapture: this.leave,
      pointerleave: () => {
        this.scenes.setPointerUv?.(-2, -2, false);
        if (!this.press && !this.camDrag) this.leave();
      },
      dblclick: this.dblclick,
      contextmenu: this.contextmenu,
    };
    for (const [ev, fn] of Object.entries(this.listeners)) canvas.addEventListener(ev, fn);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
  }

  trace(event) {
    if (this.scenes.previous) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointer.set(
      ((event.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((event.clientY - rect.top) * 2) / rect.height
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.ray.intersectPlane(this.floor, this.ground) ? this.scenes.current : null;
  }

  dispose() {
    for (const [ev, fn] of Object.entries(this.listeners)) this.canvas.removeEventListener(ev, fn);
    this.canvas.removeEventListener('wheel', this.wheel);
    this.leave();
  }
}
