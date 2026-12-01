import { AuroraCurtains } from '../systems/AuroraCurtains.js';
import { DriftParticles } from '../systems/DriftParticles.js';
import { AtmosphericWorld, insidePainting } from './AtmosphericWorld.js';
import { SCROLL_SPEED } from './BaseWorld.js';
import { AuroraDetails } from './auroraDetails.js';
import { AuroraForest } from './auroraForest.js';
import { waterAt, WINTER_PERIOD } from './auroraGeography.js';
import { AuroraSurface } from './auroraSurface.js';

export class AuroraWorld extends AtmosphericWorld {
  constructor(quality) {
    super('aurora',quality,{ opacity: .68 });
    this.cameraTilt = .72;
    this.quality = quality;
    this.surface = new AuroraSurface();
    this.details = new AuroraDetails(this.scene,quality);
    this.forest = new AuroraForest(this.scene,quality,this.details.homes);
    this.curtains = new AuroraCurtains(this.scene);
    this.snow = new DriftParticles(Math.round(260*quality.detail),{
      snow: true, color: 0xeaf4ff, opacity: .88
    });
    this.smoke = new DriftParticles(22,{
      sources: this.details.homes.map(({chimney})=>chimney), period: WINTER_PERIOD,
      color: 0xeef5ff, opacity: .62, wisps: true
    });
    this.scene.add(this.surface,this.snow,this.smoke);
  }

  get scroll() { return this.elapsed*SCROLL_SPEED; }

  update(dt,camera) {
    super.update(dt,camera);
    const time=this.elapsed, scroll=this.scroll;
    const pixels=this.quality.renderer.domElement.width;
    this.surface.update(time,scroll);
    this.details.update(time,dt,scroll,camera);
    this.forest.update(time,scroll);
    this.curtains.time.value=time;
    this.snow.update(time,0,pixels);
    this.smoke.update(time,scroll,pixels);
  }

  featureAt(screen, raycaster, ground) {
    if (!insidePainting(screen)) return null;
    return this.details.hit(screen) || (this.clouds.hit(screen) ? 'cloud' : null) ||
      (waterAt(ground.x,ground.z-this.scroll) ? 'water' : this.curtains.hit(raycaster.ray));
  }

  onTap(screen, ground, raycaster) {
    if (!insidePainting(screen) || this.aircraftTap(screen,raycaster)) return;
    const feature=this.featureAt(screen,raycaster,ground);
    if (!feature) return;
    if (feature.bulbMaterial) {
      feature.twinkleAt=this.elapsed;
      this.lastInteraction='tree';
    } else if (feature.beam) {
      feature.beam.pulsedAt=this.elapsed;
      this.lastInteraction='car';
    } else if (feature.pool) {
      feature.target=1-feature.target;
      this.lastInteraction='cabin';
    } else if (feature==='cloud') {
      this.cloudTap(screen);
    } else if (feature==='water') {
      this.surface.ripple(ground.x,ground.z-this.scroll,this.elapsed);
      this.lastInteraction='water';
    } else {
      this.curtains.disturb(feature);
      this.lastInteraction='aurora';
    }
  }

  debug() {
    return {
      ...super.debug(), scroll: this.scroll,
      cabins: this.details.homes.filter(({anchor})=>anchor.visible).map(({screen,target})=>({ point:screen.toArray(),lit:Boolean(target) })),
      cars: this.details.cars.filter(({root})=>root.visible).map(({screen})=>screen.toArray())
    };
  }
}
