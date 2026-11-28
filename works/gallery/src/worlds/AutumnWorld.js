import { Vector3 } from 'three';
import { AircraftSystem } from '../systems/AircraftSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { EdgeMaskSystem } from '../systems/EdgeMaskSystem.js';
import { BaseWorld, SCROLL_SPEED } from './BaseWorld.js';
import { groundZ, riverDistance } from './autumnGeography.js';
import { AutumnLife } from './autumnLife.js';
import { AutumnParticles } from './autumnParticles.js';
import { AutumnSurface } from './autumnSurface.js';
import { AutumnVegetation } from './autumnVegetation.js';

export class AutumnWorld extends BaseWorld {
  constructor(quality) {
    super('autumn');
    this.light();
    this.surface = new AutumnSurface();
    this.scene.add(this.surface);
    this.life = new AutumnLife(this.scene);
    this.vegetation = new AutumnVegetation(this.scene, quality);
    this.particles = new AutumnParticles(this.scene, quality, this.life.chimneys);
    this.aircraft = new AircraftSystem(this.scene, this.id);
    this.clouds = new CloudSystem(this.scene, quality, this.aircraft, this.id);
    this.scene.add(new EdgeMaskSystem());
    this.lastInteraction = null;
    this.projected = new Vector3();
  }

  get scroll() { return this.elapsed * SCROLL_SPEED; }

  update(dt, camera) {
    super.update(dt);
    this.camera = camera;
    this.surface.update(this.elapsed, this.scroll);
    this.life.update(this.elapsed, this.scroll, camera);
    this.vegetation.update(this.elapsed, this.scroll);
    this.particles.update(this.elapsed, this.scroll);
    this.aircraft.update(this.elapsed, dt, camera);
    this.clouds.update(this.elapsed);
    this.aircraft.veil(this.clouds.sampleCloudDensity(this.aircraft.screen, this.aircraft.root.position.y));
  }

  onHover(screen, raycaster, ground) {
    this.aircraft.hover(this.aircraft.hit(screen, raycaster));
    return this.aircraft.hovered || Boolean(this.life.hit(screen)) || this.clouds.hit(screen) ||
      Boolean(this.vegetation.nearby(ground.x + .5, ground.z + .5 - this.scroll));
  }

  onLeave() { this.aircraft.hover(false); }

  onDrag(screen, ground, dx) {
    if (screen.x < .03 || screen.x > .97 || screen.y < .03 || screen.y > .97) return;
    if (this.vegetation.gust(ground.x + .5, ground.z + .5 - this.scroll, dx, this.elapsed)) {
      this.lastInteraction = 'wind';
    }
  }

  onTap(screen, ground, raycaster) {
    if (screen.x < .02 || screen.x > .98 || screen.y < .02 || screen.y > .98) return;
    if (this.aircraft.hit(screen, raycaster)) {
      this.aircraft.steer(screen);
      this.lastInteraction = 'aircraft';
      return;
    }
    const car = this.life.hit(screen);
    if (car) {
      car.flashedAt = this.elapsed;
      this.lastInteraction = 'car';
      return;
    }
    if (this.clouds.hit(screen)) {
      this.clouds.disperse(screen, this.elapsed);
      this.lastInteraction = 'cloud';
      return;
    }
    const x = ground.x + .5, y = ground.z + .5 - this.scroll;
    const tree = this.vegetation.nearby(x, y);
    if (tree) {
      this.particles.release(tree.x, tree.y, this.elapsed);
      this.lastInteraction = 'leaves';
    } else if (riverDistance(x,y) < -.001) {
      this.surface.ripple(x,y,this.elapsed);
      this.lastInteraction = 'water';
    }
  }

  debug() {
    const coordinates = (p) => [p.x, p.y];
    const trees = this.camera ? this.vegetation.trees
      .filter(({ x, y }) => x > .06 && x < .94 && Math.abs(groundZ(y,this.scroll)) < .43)
      .filter((_,i) => i % 6 === 0)
      .map(({x,y}) => {
        this.projected.set(x-.5,0,groundZ(y,this.scroll)).project(this.camera);
        return [(1+this.projected.x)*.5,(1-this.projected.y)*.5];
      }) : [];
    return {
      elapsed: this.elapsed, scroll: this.scroll, plane: coordinates(this.aircraft.screen),
      clouds: this.clouds.clouds.map(({ center }) => coordinates(center)),
      cars: this.life.cars.filter(({root}) => root.visible).map(({screen}) => coordinates(screen)), trees,
      wakeSamples: this.aircraft.trail.filter((p) => p.z >= 0).length,
      interaction: this.lastInteraction
    };
  }
}
