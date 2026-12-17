const MIN_SCALE = -1.5;
const MAX_SCALE = 3;
const DECAY = 9 / 2;
const FREQUENCY = Math.sqrt(40 - DECAY * DECAY);

function clampScale(value) {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, value));
}

export class WorldTimeSystem {
  t = 0;
  frozen = false;
  #scale = 1;
  #target = 1;
  #velocity = 0;
  #subscribers = new Set();

  get timeScale() {
    return this.#scale;
  }

  set timeScale(scale) {
    this.setImmediate(this.t, scale);
  }

  get targetTimeScale() {
    return this.#target;
  }

  set targetTimeScale(scale) {
    if (!Number.isFinite(scale)) throw new TypeError('Target time scale must be finite.');
    this.#target = clampScale(scale);
    if (this.#target !== 0) this.frozen = false;
    this.#notify();
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || this.frozen) return this.t;
    // Exact solution of s'' + 9s' + 40(s - target) = 0.
    // The integral advances world time even while the dial is slewing.
    const target = this.#target;
    const a = this.#scale - target;
    const b = (this.#velocity + DECAY * a) / FREQUENCY;
    const decay = Math.exp(-DECAY * dt);
    const cos = Math.cos(FREQUENCY * dt);
    const sin = Math.sin(FREQUENCY * dt);
    const offset = decay * (a * cos + b * sin);
    const velocity = decay * FREQUENCY * (b * cos - a * sin) - DECAY * offset;
    const scale = target + offset;
    const integral = (this.#velocity - velocity - 9 * (offset - a)) / 40;

    // At a travel stop the dial loses outward momentum.
    this.#scale = clampScale(scale);
    const hitStop = this.#scale !== scale;
    this.#velocity = hitStop ? 0 : velocity;
    this.t += target * dt + integral;
    if (target === 0 && Math.abs(this.#scale) < 1e-6 && Math.abs(this.#velocity) < 1e-6) {
      this.#scale = 0;
      this.#velocity = 0;
      this.frozen = true;
    }
    this.#notify();
    return this.t;
  }

  setDialAngle(deg) {
    if (!Number.isFinite(deg)) throw new TypeError('Dial angle must be finite.');
    let angle = ((deg % 360) + 540) % 360 - 180;
    if (angle === -180 && deg > 0) angle = 180;
    if (Math.abs(angle) <= 4) this.setImmediate(this.t, 0);
    else this.targetTimeScale = angle / 180 * (angle < 0 ? -MIN_SCALE : MAX_SCALE);
    return this.#target;
  }

  setImmediate(t, scale) {
    if (!Number.isFinite(t) || !Number.isFinite(scale)) {
      throw new TypeError('World time and scale must be finite.');
    }
    this.t = t;
    this.#scale = clampScale(scale);
    this.#target = this.#scale;
    this.frozen = this.#scale === 0;
    this.#velocity = 0;
    this.#notify();
    return this.t;
  }

  subscribe(fn) {
    if (typeof fn !== 'function') throw new TypeError('A time subscriber must be a function.');
    this.#subscribers.add(fn);
    return () => this.#subscribers.delete(fn);
  }

  #notify() {
    for (const subscriber of this.#subscribers) subscriber(this);
  }
}
