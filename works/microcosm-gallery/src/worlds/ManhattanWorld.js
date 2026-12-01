import { Group, Vector2, Vector3 } from 'three';
import { projectPoint } from '../systems/Brushwork.js';
import { BuildingGenerator } from '../systems/BuildingGenerator.js';
import { DriftParticles } from '../systems/DriftParticles.js';
import { wrap } from '../utils/random.js';
import { AtmosphericWorld, insidePainting } from './AtmosphericWorld.js';
import { SCROLL_SPEED } from './BaseWorld.js';
import { CITY_PERIOD, shore } from './manhattanGeography.js';
import { manhattanStreets } from './manhattanStreets.js';
import { ManhattanSurface } from './manhattanSurface.js';
import { ManhattanTraffic } from './manhattanTraffic.js';

export class ManhattanWorld extends AtmosphericWorld {
  constructor(quality) {
    super('manhattan',quality);
    this.cameraTilt = 1.18;
    this.quality = quality;
    this.surface = new ManhattanSurface();
    this.scene.add(this.surface);

    // Two seamless periodic city tiles for continuous endless forward scrolling beneath the aircraft!
    this.city = new Group();
    this.cityNext = new Group();
    this.scene.add(this.city, this.cityNext);

    this.buildings = new BuildingGenerator(this.city);
    this.buildingsNext = new BuildingGenerator(this.cityNext);
    this.textures.add(this.buildings.texture);
    this.textures.add(this.buildingsNext.texture);
    manhattanStreets(this.city);
    manhattanStreets(this.cityNext);

    this.traffic = new ManhattanTraffic(this.city);
    this.trafficNext = new ManhattanTraffic(this.cityNext);

    this.steam = new DriftParticles(Math.round(12*quality.detail),{
      sources: this.buildings.vents, color: 0xb6c4d4, opacity: .40
    });
    this.snow = new DriftParticles(Math.round(230*quality.detail),{
      snow: true, color: 0xe2eeff, opacity: .76
    });
    this.city.add(this.steam);
    this.scene.add(this.snow);
    this.clockPoint = new Vector2();
    this.projected = new Vector3();
  }

  get scroll() { return this.elapsed * SCROLL_SPEED * .68; }

  update(dt,camera) {
    super.update(dt,camera);
    const time=this.elapsed, scroll=this.scroll;
    // Center dual-chunk wrap window around z=0 while preserving exact mod CITY_PERIOD street alignment
    const zA = wrap(scroll - 0.08, CITY_PERIOD) + 0.08;
    const zB = zA - CITY_PERIOD;
    this.city.position.set(0, 0, zA);
    this.cityNext.position.set(0, 0, zB);

    this.surface.update(time, scroll);
    this.buildings.update(time);
    this.buildingsNext.update(time);
    this.traffic.update(time, dt, camera, this.city);
    this.trafficNext.update(time, dt, camera, this.cityNext);
    const pixels=this.quality.renderer.domElement.width;
    this.steam.update(time, 0, pixels);
    this.snow.update(time, 0, pixels);

    // Track whichever tiled Clock Tower is currently closest to frame center
    const active = Math.abs(zA) <= Math.abs(zB) ? [this.buildings, this.city] : [this.buildingsNext, this.cityNext];
    const {root,face}=active[0].clock;
    projectPoint(this.projected.copy(face.position).add(root.position).add(active[1].position),camera,this.clockPoint);
  }

  featureAt(screen, raycaster, ground) {
    if (!insidePainting(screen)) return null;
    if (this.traffic.hitTrain(screen) || this.trafficNext.hitTrain(screen)) return 'train';
    if (screen.distanceToSquared(this.clockPoint)<.019**2) return 'clock';
    if (this.clouds.hit(screen)) return 'cloud';
    const b1=this.buildings.hit(raycaster.ray,this.city.position);
    if (b1) return b1.type==='clock'?'clock':{ generator: this.buildings, building: b1 };
    const b2=this.buildingsNext.hit(raycaster.ray,this.cityNext.position);
    if (b2) return b2.type==='clock'?'clock':{ generator: this.buildingsNext, building: b2 };
    const z=ground.z-this.city.position.z;
    return ground.x-this.city.position.x<shore(z)?'water':null;
  }

  onTap(screen, ground, raycaster) {
    if (!insidePainting(screen) || this.aircraftTap(screen,raycaster)) return;
    const feature=this.featureAt(screen,raycaster,ground);
    if (!feature) return;
    if (feature==='train') {
      this.traffic.train.flashedAt=this.elapsed;
      this.trafficNext.train.flashedAt=this.elapsed;
      this.lastInteraction='train';
    } else if (feature==='clock') {
      this.buildings.clock.pulsedAt=this.elapsed;
      this.buildingsNext.clock.pulsedAt=this.elapsed;
      this.lastInteraction='clock';
    } else if (feature==='cloud') {
      this.cloudTap(screen);
    } else if (feature==='water') {
      this.surface.ripple(ground.x,ground.z-this.scroll,this.elapsed);
      this.lastInteraction='water';
    } else {
      feature.generator.toggle(feature.building);
      this.lastInteraction='building';
    }
  }

  debug() {
    return {
      ...super.debug(), scroll: this.scroll, clock:this.clockPoint.toArray(), train:this.traffic.train.screen.toArray(),
      windowsOff:this.buildings.buildings.filter(({lit})=>!lit).length
    };
  }
}
