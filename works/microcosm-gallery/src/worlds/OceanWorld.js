import { AircraftSystem } from '../systems/AircraftSystem.js';
import { CloudSystem } from '../systems/CloudSystem.js';
import { EdgeMaskSystem } from '../systems/EdgeMaskSystem.js';
import { BaseWorld, SCROLL_SPEED } from './BaseWorld.js';
import { oceanGeography, sampleGeography } from './oceanGeography.js';
import { OceanLife } from './oceanLife.js';
import { OceanSurface } from './oceanSurface.js';
import { OceanVegetation } from './oceanVegetation.js';

export class OceanWorld extends BaseWorld {
  constructor(quality) {
    super('ocean');
    this.light();
    const texture = oceanGeography();
    this.textures.add(texture);
    this.surface = new OceanSurface(texture, quality);
    this.scene.add(this.surface);
    this.vegetation = new OceanVegetation(this.scene, quality);
    this.life = new OceanLife(this.scene, quality);
    this.aircraft = new AircraftSystem(this.scene, this.id);
    this.clouds = new CloudSystem(this.scene, quality, this.aircraft, this.id);
    this.scene.add(new EdgeMaskSystem());
    this.lastInteraction = null;
  }

  get scroll() { return this.elapsed * SCROLL_SPEED; }

  update(dt, camera) {
    super.update(dt);
    this.surface.update(this.elapsed, this.scroll);
    this.vegetation.update(this.elapsed, this.scroll);
    this.life.update(this.elapsed, dt, this.scroll, camera);
    this.aircraft.update(this.elapsed, dt, camera);
    this.clouds.update(this.elapsed);
    this.aircraft.veil(this.clouds.sampleCloudDensity(this.aircraft.screen, this.aircraft.root.position.y));
  }

  onHover(screen, raycaster) {
    this.aircraft.hover(this.aircraft.hit(screen, raycaster));
    return this.aircraft.hovered || this.clouds.hit(screen) || Boolean(this.life.hit(screen, raycaster));
  }

  onLeave() { this.aircraft.hover(false); }

  onTap(screen, ground, raycaster) {
    if (screen.x < .02 || screen.x > .98 || screen.y < .02 || screen.y > .98) return;
    if (this.aircraft.hit(screen, raycaster)) {
      this.aircraft.steer(screen);
      this.lastInteraction = 'aircraft';
      return;
    }
    if (this.clouds.hit(screen)) {
      this.clouds.disperse(screen, this.elapsed);
      this.lastInteraction = 'cloud';
      return;
    }
    const boat = this.life.hit(screen, raycaster);
    if (boat) {
      this.life.steer(boat, screen);
      this.lastInteraction = 'boat';
      return;
    }
    const x = ground.x + .5, y = ground.z + .5 - this.scroll;
    if (sampleGeography(x, y) > .002) {
      this.surface.ripple(x, y, this.elapsed);
      this.lastInteraction = 'water';
    }
  }

  debug() {
    const point = (p) => [p.x, p.y];
    return {
      elapsed: this.elapsed,
      scroll: this.scroll,
      plane: point(this.aircraft.screen),
      clouds: this.clouds.clouds.map(({ center }) => point(center)),
      boats: this.life.boats.map(({ screened }) => point(screened)),
      wakeSamples: this.aircraft.trail.filter((p) => p.z >= 0).length,
      interaction: this.lastInteraction
    };
  }
}
