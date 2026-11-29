import { BaseWorld } from './BaseWorld.js';
import { egret, paperPlane, spots, stampSpot } from './painting.js';

export class ShanlanWorld extends BaseWorld {
  constructor(quality) {
    super('shanlan');
    this.openings = spots(14);
    this.surface = paperPlane(this.scene, {
      uTime: { value: 0 }, uAction: { value: 0 },
      uOpenings: { value: this.openings }, uOctaves: { value: quality.tier === 'high' ? 4 : 3 }
    }, /* glsl */`
      uniform float uTime, uAction;
      uniform int uOctaves;
      uniform vec4 uOpenings[14];

      float summit(float x, float at, float leftSlope, float rightSlope) {
        float s = x < at ? leftSlope : rightSlope;
        return exp(-pow(abs((x-at)/s),1.65));
      }

      float ridge(float x, int i, float seed) {
        float n = fbm2(vec2(x*4.2,seed),uOctaves);
        float teeth = fbm2(vec2(x*10.5+seed,3.2),2);
        if (i == 0) return -.274-.086*summit(x,-.29,.22,.16)-.068*summit(x,.28,.16,.18)-n*.036-teeth*.010;
        if (i == 1) return -.188-.128*summit(x,-.39,.16,.17)-.138*summit(x,.365,.17,.14)-n*.046-teeth*.014;
        if (i == 2) return -.065-.335*summit(x,-.267,.28,.20)-.148*summit(x,-.445,.18,.15)-n*.054-teeth*.016;
        if (i == 3) return .052-.292*summit(x,.270,.21,.24)-.152*summit(x,.446,.17,.14)-n*.058-teeth*.015;
        if (i == 4) return .285-.234*summit(x,-.383,.25,.19)-.118*summit(x,-.494,.13,.21)-n*.062-teeth*.016;
        return .468-.180*summit(x,.376,.22,.26)-.086*summit(x,.492,.14,.15)-n*.056-teeth*.014;
      }

      float valleyMist(vec2 q, float at, float height, float seed) {
        vec2 current = vec2(q.x*3.5-uTime*.034+seed,q.y*13.0);
        float scroll = fbm2(current, uOctaves);
        float ribbon = gaussian((q.y-at-scroll*.105)/height);
        return ribbon * smoothstep(-.35,.44,scroll+fbm2(current*1.7,2)*.55+.14);
      }

      void main() {
        vec3 paper = vec3(.936,.915,.842);
        vec3 azurite = vec3(.169,.369,.451);
        vec3 malachite = vec3(.231,.478,.420);
        vec3 gold = vec3(.788,.643,.384);
        float g = grain(p)*.86;
        float sky = fbm2(p*5.8+4.0,3);
        float dust = fbm2(p*31.0,2);
        vec3 color = mix(paper,vec3(.831,.850,.776),smoothstep(-.45,.40,sky)*.40);
        float stamp = 0.0;
        vec2 drift = vec2(0.);
        for (int i=0; i<14; i++) {
          vec4 mark = uOpenings[i];
          float age = uAction-mark.z;
          if (age < 5.3) {
            vec2 rel = p-mark.xy;
            float radius = .034 + .130*(1.0-exp(-age*4.0));
            float open = (1.0-smoothstep(radius*.10,radius,length(rel))) *
              smoothstep(-.045,.18,age) * (1.0-smoothstep(1.15,5.3,age)) * mark.w;
            stamp = max(stamp,open);
            drift += rel*open*.14;
          }
        }
        vec2 q = p - clamp(drift,vec2(-.06),vec2(.06));
        float deposit = fbm2(p*vec2(14.,9.)+vec2(dust*.6,0.),uOctaves);
        for (int i=0; i<6; i++) {
          float n = float(i), seed = 7.5+n*13.113;
          float profile = ridge(p.x,i,seed);
          float depth = p.y-profile;
          float edge = smoothstep(-.0018,.0018,depth);
          float aerial = n*.146 + .15;
          float contour = gaussian((depth-.003)/.0031);
          float mineral = smoothstep(-.29,.35, deposit*.83+(.13-depth)*1.5+dust*.33);
          vec3 pigment = mix(azurite,malachite,mineral*.90);
          pigment = mix(pigment,gold,smoothstep(.13,.36,deposit+.08-.60*depth) * (.36+n*.046));
          float strata = sin((p.x+deposit*.075+.024*sin(p.y*21.0+seed))*183.0 +
             7.0*sqrt(max(.002, depth))*sin(seed));
          float scratches = smoothstep(.63,.98,strata)*smoothstep(.015,.062,depth) *
             (1.0-smoothstep(.06,.29,depth)) * smoothstep(-.31,.20,dust+.11);
          float faceting = fbm2(vec2(p.x*63.+p.y*19.,p.y*13.)+seed,2);
          pigment += .12*deposit + .071*faceting - scratches*.10;
          pigment = mix(pigment,vec3(.133,.239,.224),contour*.38);
          vec3 painting = mix(paper,pigment,aerial);
          float inkFade = 1.0-smoothstep(.080,.49,depth)*.56;
          color = mix(color,painting,edge*inkFade);
          float mist = valleyMist(q,profile+.10 + .047*sin(seed),.061+n*.001,seed);
          color = mix(color,paper,mist * (.42+n*.055) * (1.0-stamp*.98));
        }
        float foreground = valleyMist(q,.21,.060,1.2)*.46 + valleyMist(q,-.030,.040,2.8)*.36;
        color = mix(color,vec3(.954,.941,.883),foreground*(1.0-stamp*.99));
        gl_FragColor = vec4(pigmentToLinear(color+g),1.0);
      }
    `);
    this.birds = [egret(this.scene,.83), egret(this.scene,.66)];
    this.actionTime = 0;
    this.lastOpening = -100;
    this.update(0);
  }

  update(dt, camera, interactionDt = dt) {
    super.update(dt);
    this.actionTime += interactionDt;
    const t = this.elapsed;
    this.surface.material.uniforms.uTime.value = t;
    this.surface.material.uniforms.uAction.value = this.actionTime;
    this.birds.forEach((bird, i) => {
      const a = t*.109+i*.63;
      bird(.37*Math.sin(a)-.065, -.125+.13*Math.cos(a)+i*.043,
        Math.atan2(-.37*Math.cos(a), .13*Math.sin(a)), t+i);
    });
  }

  onHover() { return true; }

  onTap(p) {
    stampSpot(this.openings, p.x, p.z, this.actionTime);
    this.lastOpening = this.actionTime;
  }

  onDragStart(p) { this.onTap(p); }

  onDrag(p) {
    const last = this.openings.at(-1);
    if (Math.hypot(p.x-last.x,p.z-last.y) > .034 || this.actionTime - this.lastOpening > .22) {
      this.onTap(p);
    }
  }
}
