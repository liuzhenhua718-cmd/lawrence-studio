import { Vector2 } from 'three';
import { BirdSystem } from '../systems/BirdSystem.js';
import {
  buildCloudWallAndMoonGate, buildCorridorSegment, buildGardenArchBridge, buildGardenHall,
  buildOctagonalPavilion, buildPondRockBank, buildTaihuRockCluster, buildWallPier, buildZigzagBridge,
  createGardenArchitecture, GARDEN_GRADE, GARDEN_PAPER
} from '../systems/GardenArchitecture.js';
import { GardenFoliage } from '../systems/GardenFoliage.js';
import { GardenLife } from '../systems/GardenLife.js';
import { buildGardenGround, GARDEN_VISIBLE_Z, gardenY, gardenZ, shoreline, streamX, waterSDF } from '../systems/GardenLandscape.js';
import { batchArchitecture } from '../systems/JiangnanArchitecture.js';
import { wrap } from '../utils/random.js';
import { BaseWorld, PERIOD, SCROLL_SPEED } from './BaseWorld.js';
import { spots, stampSpot } from './painting.js';

const SPEED = SCROLL_SPEED * .62;

const zigzag = [[.147, .391], [.260, .391], [.333, .478], [.474, .478], [.553, .554], [.715, .554]];
const archY = 1.150;

const lowPaths = [
  // West walk, through the returning flower court into the south garden.
  { width: .047, path: [[.091, 2.248], [.082, 2.350], [.084, 2.478], [.053, 2.570], [.089, 2.706], [.114, 2.767], [zigzag[0][0], zigzag[0][1] + PERIOD]] },
  { width: .048, path: [zigzag[0], [.104, .452], [.053, .539], [.075, .660], [.148, .775], [.245, .818]] },
  { width: .046, path: [[.245, .818], [.296, .893], [.279, .998], [.313, 1.105], [.354, archY], [streamX(archY) - .050, archY]] },
  { width: .040, mosaic: true, path: [[.313, 1.105], [.276, 1.102], [.237, 1.114], [.237, 1.132]] },
  { width: .033, path: [[.270, 1.366], [.257, 1.326], [.237, 1.313], [.237, 1.296]] },
  // South hall veranda and its entrance off the bridge.
  { width: .047, path: [zigzag.at(-1), [.727, .607], [.730, .630], [.756, .636], [.756, .610]] },
  { width: .036, mosaic: true, path: [[.672, .358], [.673, .296], [.712, .244], [.788, .206], [.856, .243]] },
  { width: .038, path: [[.891, .553], [.930, .648], [.942, .798], [.937, .889], [.871, .952], [.802, .976]] },
  // The exposed end of the arch bridge leads up to the entry of the octagonal pavilion.
  { width: .041, path: [[streamX(archY) + .055, archY], [.573, archY], [.614, 1.116], [.665, 1.095], [.676, 1.140]] },
  { width: .040, mosaic: true, path: [[.677, 1.250], [.676, 1.310], [.699, 1.394], [.711, 1.453], [.751, 1.511], [.800, 1.529]] },
  { width: .040, path: [[.676, 1.102], [.702, 1.030], [.761, 1.009], [.802, .976], [.802, .909]] },
  { width: .042, path: [[.246, 1.119], [.255, 1.221], [.272, 1.362], [.233, 1.496], [.235, 1.614], [.206, 1.722], [.175, 1.827], [.189, 1.973], [.161, 2.1055], [.091, 2.248]] },
  // North waterside terrace and the flower inlay through the north gate.
  { width: .045, path: [[.80, 1.529], [.849, 1.601], [.865, 1.744], [.772, 1.803], [.724, 1.878]] },
  { width: .043, path: [[.793, 2.048], [.807, 2.128], [.772, 2.185], [.664, 2.229], [.603, 2.236]] },
  { width: .048, mosaic: true, path: [[.603, 2.236], [.575, 2.289], [.517, 2.345], [.413, 2.351], [.289, 2.331], [.179, 2.307], [.091, 2.248]] }
];

const trees = [
  ['pine', .129, .554, 1.29], ['pine', -.032, .279, 1.12], ['pine', .912, .241, .94],
  ['bamboo', .010, .153, 1.27], ['bamboo', -.046, .218, 1.31], ['bamboo', -.036, .371, 1.17],
  ['bamboo', -.027, .611, 1.27], ['bamboo', .030, .708, 1.09], ['bamboo', .104, .806, 1.23],
  ['bamboo', .968, .339, 1.15], ['bamboo', 1.043, .434, 1.28], ['bamboo', 1.033, .542, 1.32],
  ['maple', .118, .247, .97], ['maple', .658, .722, .87], ['peach', .687, .225, .91],
  ['bamboo', .061, .890, 1.30], ['bamboo', .127, .947, 1.17], ['bamboo', .296, .957, 1.19],
  ['bamboo', .014, 1.012, 1.29], ['bamboo', .039, 1.089, 1.36], ['bamboo', .051, 1.190, 1.29],
  ['bamboo', .090, 1.354, 1.13], ['bamboo', .016, 1.439, 1.34], ['bamboo', .105, 1.469, 1.30],
  ['bamboo', .369, 1.246, 1.12], ['bamboo', .336, 1.376, 1.10], ['bamboo', .312, 1.460, 1.06],
  ['bamboo', .865, 1.046, 1.06], ['bamboo', .908, 1.104, 1.25], ['bamboo', .993, 1.174, 1.30],
  ['bamboo', .879, 1.301, 1.09], ['bamboo', .904, 1.392, 1.32], ['bamboo', .809, 1.435, 1.16],
  ['bamboo', .965, 1.495, 1.20], ['pine', .233, .944, 1.07], ['pine', .564, 1.415, .86],
  ['maple', .209, 1.301, 1.03], ['maple', .733, .866, .86], ['peach', .768, 1.326, .89],
  ['pine', .233, 1.881, 1.22], ['pine', .851, 2.214, 1.14], ['pine', .299, 2.190, 1.14],
  ['bamboo', .099, 1.576, 1.28], ['bamboo', .130, 1.674, 1.17], ['bamboo', .093, 1.776, 1.25],
  ['bamboo', .013, 1.858, 1.26], ['bamboo', .071, 1.958, 1.26], ['bamboo', .028, 2.077, 1.36],
  ['bamboo', .970, 1.640, 1.10], ['bamboo', .985, 1.762, 1.34], ['bamboo', .983, 1.894, 1.29],
  ['bamboo', 1.029, 2.049, 1.32], ['bamboo', .984, 2.329, 1.15],
  ['maple', .348, 1.689, .94], ['maple', .453, 2.230, 1.07], ['maple', .922, 2.094, .99],
  ['peach', .680, 2.167, .94], ['peach', .222, 2.345, .96], ['peach', .603, .077, .92],
  ['pine', .420, .084, 1.15], ['bamboo', .298, .090, 1.10], ['bamboo', .313, 2.335, 1.19],
  ['bamboo', .734, 2.382, 1.20], ['bamboo', .829, .087, 1.29], ['bamboo', .940, .101, 1.25]
];

function plantShadows() {
  return trees.map(([kind, x, y, size]) => [x, y, .060 * size, .051 * size, .2, 'tree']);
}

function buildCourtyards(world, m) {
  const marks = plantShadows();
  const place = (mesh, x, y, rotation = 0, height = GARDEN_GRADE) => {
    batchArchitecture(mesh);
    mesh.rotation.y = rotation;
    world.scene.add(mesh);
    world.landmarks.push({ mesh, x, y, height });
  };
  const hall = (x, y, w, d, rotation, open = false) => {
    place(buildGardenHall(m, w, d, { open }), x, y, rotation);
    marks.push([x, y, w * 1.75, d * .71, -rotation, 'hall']);
  };
  const corridor = (points, reverse = false) => {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [ex, ey] = points[i];
      const dx = ex - x, dy = ey - y, length = Math.hypot(dx, dy);
      const count = Math.ceil(length / .265);
      for (let j = 0; j < count; j++) {
        const t = (j + .5) / count, a = Math.atan2(dx, dy);
        const cx = x + dx * t, cy = y + dy * t;
        place(buildCorridorSegment(m, length / count + .021, { reverse }), cx, cy, a);
        marks.push([cx, cy, .067, length / count * .66, -a, 'hall']);
      }
    }
  };
  const wall = (points, { gate = -1, height = .072 } = {}) => {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const a = -Math.atan2(by - ay, bx - ax), x = (ax + bx) / 2, y = (ay + by) / 2;
      const length = Math.hypot(bx - ax, by - ay);
      place(buildCloudWallAndMoonGate(m, length, { gate: i - 1 === gate, phase: 0, height }), x, y, a);
      marks.push([x, y, length * .58, .036, -a, 'wall']);
    }
    for (let i = 0; i < points.length; i++) {
      const [px, py] = points[i];
      const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
      const a = -Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      place(buildWallPier(m, height), px, py, a);
    }
  };
  const rocks = (x, y, size, seed, a) => {
    place(buildTaihuRockCluster(m, size, seed), x, y, a);
    marks.push([x, y, size * .70, size * .33, -a, 'rock']);
  };

  // South court: rockery across the basin from the hall, with a covered rear court.
  hall(.800, .460, .134, .270, .39);
  corridor([[.889, .550], [.942, .673], [.943, .795], [.826, .808], [.774, .760]]);
  wall([[.896, .292], [1.010, .265], [1.012, .450], [1.012, .625], [.968, .667]], { height: .069 });
  wall([[.756, .139], [.985, .139], [1.010, .265]], { height: .074 });
  rocks(.153, .551, .160, 119, -.43);
  rocks(.217, .665, .070, 614, -.76);
  rocks(.625, .699, .064, 123, -.43);
  const bridgeX = .430, bridgeY = .468;
  place(buildZigzagBridge(m, zigzag.map(([x, y]) => [x - bridgeX, y - bridgeY])), bridgeX, bridgeY, 0, 0);
  zigzag.slice(1).forEach(([x, y], i) => {
    const [ax, ay] = zigzag[i], a = Math.atan2(y - ay, x - ax);
    marks.push([(x + ax) / 2, (y + ay) / 2, Math.hypot(x - ax, y - ay) * .62, .030, a, 'bridge']);
  });

  // The lane between the bamboo court and the flower hall crosses an open stone arch.
  const archX = streamX(archY);
  place(buildGardenArchBridge(m, .151, .044), archX, archY, 0, .0010);
  marks.push([archX, archY, .088, .032, 0, 'bridge']);
  hall(.170, 1.214, .110, .158, Math.PI);
  corridor([[.114, 1.310], [.107, 1.421], [.195, 1.478]], true);
  wall([[.040, .980], [.054, 1.198], [.065, 1.356], [.107, 1.421]], { height: .069 });
  rocks(.329, 1.348, .081, 551, -.56);
  place(buildOctagonalPavilion(m, .082), .675, 1.191);
  marks.push([.675, 1.191, .125, .099, 0, 'hall']);
  wall([[.617, .982], [.717, .978], [.887, .974], [.961, 1.027]], { gate: 1, height: .083 });
  corridor([[.956, 1.024], [.953, 1.154], [.944, 1.281], [.928, 1.415], [.859, 1.489], [.803, 1.529]]);
  wall([[.585, 1.457], [.637, 1.459], [.785, 1.447], [.885, 1.470]], { gate: 1, height: .071 });
  rocks(.775, 1.150, .065, 88, -.50);

  // North flower garden: open terrace, a turn around the rockery and the return gate.
  hall(.829, 1.953, .130, .183, .37, true);
  corridor([[.875, 1.838], [.959, 1.876], [.975, 2.104], [.916, 2.211], [.841, 2.243]]);
  wall([[.926, 1.744], [.964, 1.659], [.835, 1.592], [.723, 1.612]], { height: .067 });
  rocks(.253, 1.970, .149, 311, -.36);
  rocks(.320, 2.086, .085, 408, .72);
  rocks(.715, 1.689, .078, 191, -.53);
  wall([[.206, 2.171], [.302, 2.230], [.479, 2.264], [.665, 2.309], [.825, 2.267], [.916, 2.211]],
    { gate: 2, height: .078 });
  wall([[.142, 1.618], [.122, 1.830], [.116, 2.040], [.206, 2.171]], { gate: 2, height: .068 });
  // A final perpendicular screen frames the walk as it comes around to the southern garden.
  wall([[.134, 2.370], [.228, 2.411], [.384, 2.444], [.569, 2.442], [.751, 2.405]], { height: .064 });
  rocks(.138, 2.274, .062, 115, -.70);

  const crossings = [];
  for (let i = 1; i < zigzag.length; i++) {
    const [a, b] = [zigzag[i - 1], zigzag[i]];
    for (let j = 0; j <= 10; j++) crossings.push([a[0] + (b[0] - a[0]) * j / 10, a[1] + (b[1] - a[1]) * j / 10]);
  }
  const banks = new Map();
  for (const [x, y, size] of shoreline()) {
    if (crossings.some(([a, b]) => Math.hypot(x - a, y - b) < .029) || Math.abs(y - archY) < .026) continue;
    const index = Math.floor(y / .16), cy = (index + .5) * .16;
    if (!banks.has(cy)) banks.set(cy, []);
    banks.get(cy).push([x - .5, y - cy, size]);
  }
  for (const [cy, points] of banks) place(buildPondRockBank(m, points, 813 + cy * 1111), .5, cy, 0, 0);
  return { marks, crossings };
}

export class GardenWorld extends BaseWorld {
  constructor(quality) {
    super('garden', 1, GARDEN_PAPER);
    this.cameraConfig = { elevationDeg: 46, azimuthDeg: 26, radius: 2.8 };
    this.scroll = 0;
    this.ripples = spots(6);
    this.lastDrag = new Vector2();
    this.landmarks = [];

    const architecture = createGardenArchitecture(this.textures);
    const { marks, crossings } = buildCourtyards(this, architecture);
    this.groundMat = buildGardenGround(this.scene, this.textures, this.ripples, lowPaths, marks);
    this.foliage = new GardenFoliage(this.scene, trees, this.textures, gardenZ);
    const petals = trees.filter(([style]) => style === 'maple' || style === 'peach')
      .map(([style, x, y]) => [x, y, style]);
    this.life = new GardenLife(this.scene, this.textures, quality, petals, crossings);
    this.swallows = new BirdSystem(this.scene, 'swallow', {
      count: 2,
      seed: 530,
      scale: .92,
      altitude: .182,
      shadowTint: 0x2e3b32,
      shadowOpacity: .11,
      pathFn: (bird, elapsed) => {
        const a = elapsed * .78 + bird.index * .37;
        return { x: .36 * Math.sin(a) + .053 * Math.cos(a * .5 + bird.index),
          y: bird.baseAlt + .023 * Math.sin(a * 1.5 + bird.phase) + bird.index * .021,
          z: .25 * Math.sin(2 * a) + .13 * Math.cos(a * .65) - bird.index * .034 };
      }
    });
    for (const bird of this.swallows.birds) {
      bird.bank = 0;
      bird.wingPhase = bird.phase;
    }
    this.update(0);
  }

  onDragStart(ground) {
    this.lastDrag.set(ground.x, ground.z);
    const x = ground.x + .5, y = gardenY(ground.z, this.scroll);
    if (waterSDF(x, y) < 0) stampSpot(this.ripples, x, y, this.elapsed, .66);
  }

  onDrag(ground) {
    const dx = ground.x - this.lastDrag.x;
    const dz = ground.z - this.lastDrag.y;
    this.lastDrag.set(ground.x, ground.z);
    const x = ground.x + .5, y = gardenY(ground.z, this.scroll);
    this.foliage.gust(x, y, dx, this.elapsed);
    if (Math.hypot(dx, dz) > .004 && waterSDF(x, y) < 0) {
      stampSpot(this.ripples, x, y, this.elapsed, .62);
    }
  }

  onTap(ground, raycaster) {
    if (this.swallows.onTap(ground, raycaster)) return;
    const x = ground.x + .5, y = gardenY(ground.z, this.scroll);
    if (waterSDF(x, y) >= 0) return;
    stampSpot(this.ripples, x, y, this.elapsed);
    this.life.scatter(ground);
  }

  onHover(ground, raycaster) {
    if (this.swallows.onHover(ground, raycaster)) return true;
    const x = ground.x + .5, y = gardenY(ground.z, this.scroll);
    return waterSDF(x, y) < 0;
  }

  updateSwallows(dt) {
    for (const bird of this.swallows.birds) bird.previousHeading = bird.heading;
    this.swallows.update(this.elapsed, dt);
    for (const bird of this.swallows.birds) {
      const turn = wrap(bird.heading - bird.previousHeading + Math.PI, 2 * Math.PI) - Math.PI;
      const bankTarget = dt > 0 ? Math.max(-.56, Math.min(.56, -.18 * turn / dt)) : 0;
      bird.bank += (bankTarget - bird.bank) * (1 - Math.exp(-dt * 8));
      bird.group.rotation.set(0, bird.heading, bird.bank, 'YXZ');
      const glide = bird.mat.uniforms.uGlide.value * (1 - Math.abs(bird.bank));
      bird.wingPhase += dt * (bird.flapRate * 1.53 + Math.abs(bird.bank) * 4);
      for (const material of [bird.mat, bird.shadowMat]) {
        material.uniforms.uGlide.value = glide;
        material.uniforms.uFlap.value = bird.wingPhase;
      }
    }
  }

  update(dt) {
    super.update(dt);
    this.scroll = wrap(this.scroll + dt * SPEED, PERIOD);
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uScroll.value = this.scroll;
    for (const { mesh, x, y, height } of this.landmarks) {
      const z = gardenZ(y, this.scroll);
      mesh.visible = Math.abs(z) < GARDEN_VISIBLE_Z;
      mesh.position.set(x - .5, height, z);
    }
    this.foliage.update(this.elapsed, this.scroll);
    this.life.update(dt, this.elapsed, this.scroll);
    this.updateSwallows(dt);
  }
}
