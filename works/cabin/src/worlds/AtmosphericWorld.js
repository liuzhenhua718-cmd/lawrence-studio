import { AircraftSystem } from '../systems/AircraftSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { EdgeMaskSystem } from '../systems/EdgeMaskSystem.js';
import { BaseWorld } from './BaseWorld.js';

export class AtmosphericWorld extends BaseWorld {
  constructor(id, quality, clouds = {}) {
    super(id);
    this.light();
    this.aircraft = new AircraftSystem(this.scene,id);
    this.clouds = new CloudSystem(this.scene,quality,this.aircraft,id,clouds);
    this.scene.add(new EdgeMaskSystem(id === 'manhattan' ? 'dark' : 'light'));
    this.lastInteraction = null;
  }

  update(dt, camera) {
    super.update(dt);
    this.aircraft.update(this.elapsed,dt,camera);
    this.clouds.update(this.elapsed);
    this.aircraft.veil(this.clouds.sampleCloudDensity(this.aircraft.screen,this.aircraft.root.position.y));
  }

  aircraftTap(screen, raycaster) {
    if (!this.aircraft.hit(screen,raycaster)) return false;
    this.aircraft.steer(screen);
    this.lastInteraction = 'aircraft';
    return true;
  }

  cloudTap(screen) {
    if (!this.clouds.hit(screen)) return false;
    this.clouds.disperse(screen,this.elapsed);
    this.lastInteraction = 'cloud';
    return true;
  }

  onHover(screen, raycaster, ground) {
    this.aircraft.hover(this.aircraft.hit(screen,raycaster));
    return this.aircraft.hovered || Boolean(this.featureAt(screen,raycaster,ground));
  }

  onLeave() { this.aircraft.hover(false); }

  debug() {
    return {
      elapsed: this.elapsed,
      plane: this.aircraft.screen.toArray(),
      clouds: this.clouds.clouds.map(({ center }) => center.toArray()),
      wakeSamples: this.aircraft.trail.filter(({z}) => z >= 0).length,
      interaction: this.lastInteraction
    };
  }
}

export function insidePainting(screen) {
  return screen.x > .02 && screen.x < .98 && screen.y > .02 && screen.y < .98;
}
