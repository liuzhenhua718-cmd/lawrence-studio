import { Shape, ShapeGeometry, Vector4 } from 'three';
import { BaseWorld } from './BaseWorld.js';
import { boatAt, paperPlane, skiff, spots, stampSpot } from './painting.js';
import { mulberry32 } from '../utils/random.js';

function breaker(scene, time) {
  const crest = new Shape();
  crest.moveTo(-.61,-.27);
  crest.bezierCurveTo(-.45,-.21,-.49,.034,-.36,.138);
  crest.bezierCurveTo(-.239,.239,-.080,.218,.017,.137);
  crest.bezierCurveTo(.109,.062,.108,-.006,.034,-.071);
  crest.bezierCurveTo(.050,.021,-.041,.075,-.107,.041);
  crest.bezierCurveTo(-.208,-.008,-.131,-.128,.064,-.192);
  crest.bezierCurveTo(-.058,-.317,-.34,-.373,-.61,-.44);
  crest.closePath();
  const blue = paperPlane(scene, { uTime: time }, /* glsl */`
    uniform float uTime;
    void main() {
      vec2 q = (p-vec2(-.094,-.034))*vec2(1.01,1.29);
      float r = length(q);
      float angle = atan(q.y,q.x);
      float inkLines = sin(r*144.+angle*3.0+fbm2(p*18.0,3)*2.0 + .42*sin(uTime*.51));
      float arch = smoothstep(.42,.94,inkLines);
      vec3 indigo = mix(vec3(.105,.227,.349),vec3(.176,.373,.541),smoothstep(.11,.52,r));
      vec3 color = indigo + .15*arch + fbm2(p*17.,3)*.104 + grain(p);
      color += .12*smoothstep(.93,.998,inkLines)*smoothstep(.46,.538,r);
      gl_FragColor = vec4(pigmentToLinear(color),1.0);
    }
  `, { y: .002 });
  blue.geometry.dispose();
  blue.geometry = new ShapeGeometry(crest, 32);

  const foam = new Shape();
  foam.moveTo(-.433,.025);
  foam.bezierCurveTo(-.410,.115,-.342,.178,-.259,.190);
  foam.bezierCurveTo(-.157,.211,-.060,.201,.017,.137);
  foam.bezierCurveTo(.109,.062,.108,-.006,.034,-.071);
  foam.bezierCurveTo(.039,-.032,.025,-.017,.013,-.030);
  foam.bezierCurveTo(.034,.030,-.001,.045,-.021,.021);
  foam.bezierCurveTo(-.011,.055,-.057,.067,-.079,.021);
  foam.bezierCurveTo(-.095,.030,-.044,.079,-.082,.071);
  foam.bezierCurveTo(-.133,.060,-.127,.032,-.161,.020);
  foam.bezierCurveTo(-.126,.088,-.148,.109,-.195,.083);
  foam.bezierCurveTo(-.207,.077,-.219,.051,-.252,.051);
  foam.bezierCurveTo(-.216,.086,-.219,.121,-.260,.121);
  foam.bezierCurveTo(-.294,.121,-.307,.083,-.333,.086);
  foam.bezierCurveTo(-.316,.113,-.333,.124,-.351,.104);
  foam.bezierCurveTo(-.378,.067,-.405,.070,-.433,.025);
  const random = mulberry32(141);
  const shapes = [foam];
  for (let i = 0; i < 39; i++) {
    const a = -.45 + random() * 3.09;
    const spread = .015 + random() * .08;
    const x = -.123 + (.203+spread)*Math.cos(a);
    const y = .051 + (.139+spread*.70)*Math.sin(a);
    const r = .0013 + random()**2 * .0041;
    const dot = new Shape();
    dot.absellipse(x,y,r,r*.61,0,Math.PI*2,false,a);
    shapes.push(dot);
  }
  const ivory = paperPlane(scene, {}, /* glsl */`
    void main() {
      vec3 color = vec3(.961,.941,.894) + grain(p) + .043*fbm2(p*22.0,3);
      gl_FragColor = vec4(pigmentToLinear(color),1.0);
    }
  `, { y: .004 });
  ivory.geometry.dispose();
  ivory.geometry = new ShapeGeometry(shapes, 20);
  return [blue, ivory];
}

export class UkiyoeWorld extends BaseWorld {
  constructor() {
    super('ukiyoe');
    this.ripples = spots(8);
    this.reflections = [new Vector4(), new Vector4()];
    const time = { value: 0 };
    this.actionTime = 0;
    this.surface = paperPlane(this.scene, {
      uTime: time, uAction: { value: 0 }, uRipples: { value: this.ripples },
      uSkiffs: { value: this.reflections }
    }, /* glsl */`
      uniform float uTime, uAction;
      uniform vec4 uRipples[8], uSkiffs[2];
      const vec3 BLUE = vec3(.106,.231,.353);
      const vec3 INDIGO = vec3(.176,.373,.541);
      const vec3 IVORY = vec3(.961,.941,.894);
      const vec3 VERMILION = vec3(.831,.396,.290);
      void main() {
        float wash = fbm2(p*8.5, 3);
        float tooth = grain(p)*1.20;
        float horizon = -.148 + .006*fbm2(p*24.0,2);
        vec3 sky = mix(IVORY,VERMILION, smoothstep(-.48,-.12,p.y)*.65);
        sky += wash*.067;
        vec2 disk = p-vec2(.263,-.286);
        float sun = length(disk) + valueNoise(p*340.0)*.0013;
        sky = mix(sky,mix(VERMILION,vec3(.916,.523,.313),smoothstep(-.07,.07,-disk.y)),
          1.0-smoothstep(.077,.079,sun));
        float cloud = fbm2(p*vec2(6.8,54.0)+4.0,3);
        sky = mix(sky,IVORY,smoothstep(.18,.41,cloud)*.55*(1.-smoothstep(.064,.081,sun)*.23));
        float shore = -.141-.022*gaussian((p.x+.25)*9.0)-.029*gaussian((p.x-.46)*14.0)
          -.038*gaussian((p.x+.47)*11.0)-wash*.015;
        sky = mix(sky,vec3(.456,.44,.432),smoothstep(-.0018,.0015,p.y-shore)*.61);
        float depth = max(.0,p.y-horizon);
        float tide = depth*49.0 + .17*sin(14.0*p.x+depth*9.0) + .37*sin(p.x*6.0+depth*6.0)
          - uTime*.31 + wash*.56;
        float row = floor(tide/6.283);
        float phase = fract(tide/6.283);
        float teeth = sin(p.x*(186.0-depth*102.0)+row*1.73)*(.017+.05*depth)
          + .023*sin(p.x*67.0+row*.99) + .038*wash;
        float crest = .225 + teeth;
        float edge = max(fwidth(phase),.007)*.55;
        float stripe = smoothstep(crest-.074,crest-.051,phase)*(1.-smoothstep(crest+.063,crest+.13,phase));
        float cap = smoothstep(crest-.010-edge,crest+.006+edge,phase)*
          (1.0-smoothstep(crest+.021-edge,crest+.063+edge,phase));
        float broken = smoothstep(-.44,.05,fbm2(vec2(p.x*31.0+row*1.4,phase*1.8),3));
        float foam = cap * (.20 + .69*broken);
        float line = sin(p.y*1040.0 + wash*4.0 + p.x*row);
        vec3 sea = mix(BLUE,INDIGO,.32+.32*wash+.19*cos(tide)) + stripe*.055;
        sea = mix(sea,vec3(.439,.516,.553), (1.0-smoothstep(.0,.17,depth))*.69);
        sea += smoothstep(.84,.99,line)*.034;
        sea = mix(sea, IVORY, foam);
        float sunPath = gaussian((p.x-.26-.031*sin(p.y*72.0)) / (.026+.12*depth));
        sea = mix(sea,vec3(.891,.651,.349),sunPath * cap * exp(-depth*5.2)*.64);
        for (int i=0; i<8; i++) {
          vec4 mark = uRipples[i];
          float age = uAction-mark.z;
          if (age < 2.0) {
            vec2 q = (p-mark.xy)*vec2(1.,1.8);
            float r = length(q);
            float scallops = .0022*sin(atan(q.y,q.x)*19.0+age*1.5);
            float stamp = gaussian((r-age*.108+scallops)/.0033)
              + .48*gaussian((r-age*.076+scallops)/.0025);
            sea = mix(sea,IVORY,clamp(stamp*(1.-smoothstep(.25,2.,age)),0.,1.));
          }
        }
        for (int i=0; i<2; i++) {
          vec4 lantern = uSkiffs[i];
          vec2 q = p-lantern.xy;
          float shimmer = gaussian((q.x-.006*sin(q.y*415.0+uTime*3.0))/(.007+.105*max(0.,q.y)));
          float bands = smoothstep(-.20,.69,sin(q.y*646.0-uTime*1.9));
          float tail = shimmer*bands*exp(-max(q.y,0.)*29.0)*smoothstep(-.004,.009,q.y);
          sea += vec3(.77,.49,.11)*tail*(.48+lantern.z*.67);
          float halo = exp(-length(q*vec2(1.,1.65))* (80.0-24.0*lantern.z));
          sea = mix(sea,vec3(.99,.73,.38),halo*(.31+.46*lantern.z));
        }
        vec3 color = mix(sky,sea,smoothstep(-.001,.003,p.y-horizon));
        gl_FragColor = vec4(pigmentToLinear(color+tooth),1.0);
      }
    `);
    this.breaker = breaker(this.scene,time);
    this.boats = [skiff(this.scene,false),skiff(this.scene,false)];
    this.boats[0].root.scale.setScalar(.70);
    this.boats[1].root.scale.setScalar(.83);
    this.update(0);
  }

  update(dt, camera, interactionDt = dt) {
    super.update(dt);
    this.actionTime += interactionDt;
    const t = this.elapsed;
    const { uTime, uAction } = this.surface.material.uniforms;
    uTime.value = t;
    uAction.value = this.actionTime;
    this.breaker.forEach((layer) => {
      layer.position.z = .006*Math.sin(t*.63);
      layer.rotation.z = .008*Math.sin(t*.41);
    });
    this.boats.forEach((boat,i) => {
      const x = i ? .38 : .205;
      const z = i ? .302 : .100;
      const bob = t * 1.2 + i * .73;
      const age = this.actionTime - boat.tapped;
      const glow = Math.exp(-age*1.55) * (.8+.2*Math.cos(age*8));
      boat.root.position.set(x+.011*Math.sin(bob*.56),.012+.0028*Math.sin(bob),z+.006*Math.cos(bob*.71));
      boat.root.rotation.y = -.98 + i*.44 + .10*Math.cos(bob);
      boat.deck.rotation.z = .11 * Math.sin(bob);
      boat.light.scale.setScalar(1 + glow*.45);
      boat.lantern.color.setRGB(1,.63+.30*glow,.28+.58*glow);
      boat.root.updateMatrixWorld();
      boat.light.getWorldPosition(this.lightPosition ??= boat.root.position.clone());
      this.reflections[i].set(this.lightPosition.x,this.lightPosition.z,glow,0);
    });
  }

  onHover(p, ray) { return boatAt(this.boats, ray) || p.z > -.148; }

  onTap(p, ray) {
    const boat = boatAt(this.boats, ray);
    if (boat) boat.tapped = this.actionTime;
    else if (p.z > -.148) stampSpot(this.ripples,p.x,p.z,this.actionTime);
  }
}
