import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, ShaderMaterial, Vector2, Vector3
} from 'three';
import { Brushwork, projectPoint } from '../systems/Brushwork.js';
import { Headlight } from '../systems/Headlight.js';
import { glslNoise } from '../utils/glslNoise.js';
import { mulberry32, wrap } from '../utils/random.js';
import {
  AVENUE_START, AVENUE_STEP, BRIDGE_Z, RAIL_Z, STREET_START, STREET_STEP, avenue, street
} from './manhattanGeography.js';

const GOLD=0xe4b96d;
const TRAIN_GOLD=0xffd27d;
const TRAIN_CARS=5;
const CAR_STEP=.048;
const TRAIN_HALF=(TRAIN_CARS-1)*CAR_STEP*.5+.0235;
const FLASH=new Color(0xffefc7);
const DIM=new Color(0xe7bb79);
const SIGNAL_INK=[new Color(0x629570),new Color(0xd6a14d),new Color(0xa83e37)];

function signalPhase(time,col,row,vertical){
  const phase=wrap(time+col*1.29+row*1.81+(vertical?0:6.8),13.6);
  return phase < 5.4 ? 0 : phase < 6.1 ? 1 : 2;
}

function trafficSignals(parent){
  const body=new Brushwork();
  const lights=[new Brushwork(),new Brushwork()];
  const phases=[[],[]];
  for(let row=0;row<8;row++){
    for(let col=0;col<8;col++){
      const x=avenue(col), z=street(row);
      for(const i of [0,1]){
        const sx=x+(i?1:-1)*.0147, sz=z+(i?1:-1)*.0123;
        body.box(0x5c5e54,sx,.0041,sz,.00100,.0082,.00100);
        body.box(0x24272a,sx,.0090,sz,.0034,.00252,.0025);
        lights[i].box(0xffffff,sx,.01065,sz,.00245,.00115,.00205,0,false);
        for(let j=0;j<36;j++) phases[i].push(col,row);
      }
    }
  }
  parent.add(body.mesh());
  const uniforms={uTime:{value:0},uColors:{value:SIGNAL_INK}};
  for(const [i,light] of lights.entries()){
    const mesh=light.mesh(new ShaderMaterial({
      uniforms,
      defines:{ SIGNAL_OFFSET:i?0:6.8 },
      vertexShader: /* glsl */`
        attribute vec2 crossroads; varying vec2 vCross;
        void main(){vCross=crossroads;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
      `,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform vec3 uColors[3]; varying vec2 vCross;
        void main(){
          float phase=mod(uTime+vCross.x*1.29+vCross.y*1.81+float(SIGNAL_OFFSET),13.6);
          gl_FragColor=vec4(phase<5.4?uColors[0]:(phase<6.1?uColors[1]:uColors[2]),1.0);
        }
      `
    }));
    mesh.geometry.setAttribute('crossroads',new Float32BufferAttribute(phases[i],2));
    parent.add(mesh);
  }
  return uniforms;
}

function vintageCar(color,materials){
  const root=new Group(), paint=new Brushwork(), lamps=new Brushwork(), rear=new Brushwork();
  paint.box(0x181e25,0,.0030,0,.0079,.0040,.016);
  paint.box(color,0,.0050,0,.0068,.0030,.016);
  paint.box(color,0,.0063,-.0049,.0059,.0029,.006);
  paint.box(0x3c4d59,0,.0075,.0020,.0057,.0029,.0065);
  paint.box(color,0,.0092,.0024,.0055,.00135,.0054);
  paint.box(0x8d8375,0,.0044,-.0081,.0069,.0010,.00125);
  for(const side of [-1,1]){
    for(const z of [-.005,.0053]) paint.box(0x2a2c2c,side*.0035,.0036,z,.0020,.0035,.0041);
    lamps.box(0xffffff,side*.0028,.0057,-.0085,.00127,.00100,.00109);
    rear.box(0xffffff,side*.0025,.0047,.0083,.0013,.00085,.0008);
  }
  root.add(paint.mesh(),lamps.mesh(materials.head),rear.mesh(materials.tail));
  const beam=new Headlight({width:.020,length:.029,twin:true});
  beam.position.set(0,.0013,-.022);
  root.add(beam);
  return {root,beam,speed:0};
}

function trainCar(front){
  const paint=new Brushwork();
  paint.box(0x34373b,0,.0021,0,.0105,.004,.045);
  paint.box(0x454b54,0,.0066,0,.0150,.007,.045);
  paint.box(0x667078,0,.0111,0,.0131,.0030,.043);
  paint.box(0x7d8180,0,.0132,0,.0082,.0017,.038);
  paint.box(0xb1a186,0,.0142,.001,.00135,.0007,.036);
  paint.box(0x907b60,0,.0139,.001,.0055,.0006,.038);
  for(const side of [-1,1]){
    paint.box(BRUSHED_BRONZE,side*.00615,.0084,0,.00075,.0014,.044);
    for(let i=-4;i<=4;i++){
      const z=i*.0045;
      paint.box(0x303941,side*.00618,.0095,z,.0014,.0033,.0034);
      paint.box(TRAIN_GOLD,side*.00745,.0098,z,.00121,.00258,.00269,0,false);
      paint.box(0x5a5045,side*.00535,.01294,z,.00215,.00073,.00301);
      paint.box(TRAIN_GOLD,side*.00535,.0134,z,.00122,.00051,.00211,0,false);
    }
  }
  paint.box(0x5c5550,0,.003,.0234,.006,.0023,.0058);
  if(front){
    paint.box(0x737675,0,.007,-.0233,.0107,.007,.0024);
    paint.box(0x4b5c66,0,.0111,-.0224,.0075,.002,.002);
  }
  return paint.mesh();
}

const BRUSHED_BRONZE=0x8f7860;

function elevatedTrain(parent){
  const group=new Group(), beams=[], bulbs=[];
  for(let i=0;i<TRAIN_CARS;i++){
    const last=i===TRAIN_CARS-1;
    const model=trainCar(i===0||last);
    model.position.z=i*CAR_STEP-(TRAIN_CARS-1)*CAR_STEP*.5;
    if(last) model.rotation.y=Math.PI;
    group.add(model);
  }
  for(const side of [-1,1]){
    const beam=new Headlight({width:.040,length:.075,twin:false});
    beam.position.set(0,.003,side*(TRAIN_HALF+.038));
    beam.rotation.set(-Math.PI/2,0,side===1?Math.PI:0);
    beams.push(beam);
    const light=new Brushwork();
    light.box(0xffffff,0,.0086,side*(TRAIN_HALF+.003),.0050,.0034,.0015);
    const material=new MeshBasicMaterial({color:GOLD});
    bulbs.push(material);
    group.add(beam,light.mesh(material));
  }
  // The train follows the track's long axis and always stays on its finite span.
  group.rotation.y=-Math.PI/2;
  parent.add(group);
  return {root:group,beams,bulbs,flashedAt:-20,screen:new Vector2(),ends:[new Vector2(),new Vector2()]};
}

const wakeFragment=/* glsl */`
  uniform vec3 uInk; varying vec2 vUv; ${glslNoise}
  void main(){
    float t=vUv.y;
    float wake=gaussian((abs(vUv.x-.5)-.042-t*.35)/(.018+t*.029));
    float flecks=.38+.62*valueNoise(vec2(vUv.x*39.0,t*65.0));
    float stern=gaussian((vUv.x-.50)/(.075+t*.08))*.28;
    gl_FragColor=vec4(uInk,(wake+stern)*pow(1.0-t,1.51)*.36*flecks);
  }
`;

function tug(parent,index){
  const root=new Group(), hull=new Brushwork();
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([
    0,0,-.016,.0055,0,-.008,.006,0,.011,.004,0,.015,
    -.004,0,.015,-.006,0,.011,-.0055,0,-.008,0,.003,-.001
  ].flat(),3));
  const faces=[];
  for(let i=0;i<7;i++) faces.push(7,(i+1)%7,i);
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  hull.stamp(geometry,index?0x898575:0x77787a,0,.0018,0,1,1,1);
  geometry.dispose();
  hull.box(index?0x5d554c:0x646b6e,0,.004,.0006,.0065,.0058,.0124);
  hull.box(0xb1a491,0,.0071,.002,.0075,.0019,.0087);
  hull.box(0x545654,0,.0082,.004,.0023,.0044,.0024);
  hull.box(GOLD,0,.0063,-.0049,.0045,.00135,.001,0,false);
  const wash=new Mesh(new PlaneGeometry(.047,.083),new ShaderMaterial({
    uniforms:{uInk:{value:new Color(0x8aa0af)}},transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader: `varying vec2 vUv;void main(){vUv=vec2(uv.x,1.0-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:wakeFragment
  }));
  wash.rotation.x=-Math.PI/2;
  wash.position.set(0,.00099,.055);
  wash.renderOrder=3;
  root.add(hull.mesh(),wash);
  parent.add(root);
  return root;
}

export class ManhattanTraffic {
  constructor(parent){
    const random=mulberry32(8650);
    const materials={
      head:new MeshBasicMaterial({color:0xe8c38c}), tail:new MeshBasicMaterial({color:0xa45b48})
    };
    this.signals=trafficSignals(parent);
    this.train=elevatedTrain(parent);
    this.boats=[];
    this.cars=[];
    for(const vertical of [true,false]){
      const lanes=vertical?[0,1,2,3,4,5,6,7]:[0,1,2,3,5,6,7];
      for(const lane of lanes){
        for(const direction of [-1,1]){
          const car=vintageCar(random()>.58?0xc49248:[0x49444a,0x44525e,0x55595e,0x5e5c58][lane%4],materials);
          const min=-.76;
          const max=.76;
          Object.assign(car,{vertical,lane,direction,min,max,progress:random()*(max-min),cruise:.026+random()*.020});
          this.cars.push(car);
          parent.add(car.root);
        }
      }
    }
    this.projected=new Vector3();
  }

  update(time,dt,camera,parent){
    this.signals.uTime.value=time;
    for(const car of this.cars){
      const {vertical,lane,direction,min,max}=car;
      const position=direction>0?min+car.progress:max-car.progress;
      const base=vertical?STREET_START:AVENUE_START, step=vertical?STREET_STEP:AVENUE_STEP;
      const offset=.013;
      const index=(direction>0?Math.ceil:Math.floor)((position+direction*offset-base)/step-direction*1e-7);
      const intersection=base+index*step;
      const col=vertical?lane:index, row=vertical?index:lane;
      const stop=col>=0&&col<=5&&row>=0&&row<=7&&signalPhase(time,col,row,vertical)===2;
      const remaining=Math.max(0,(intersection-position)*direction-offset);
      const desired=stop?Math.min(car.cruise,remaining*3.7):car.cruise;
      car.speed+=(desired-car.speed)*(1-Math.exp(-dt*5.0));
      const travel=stop?Math.min(car.speed*dt,remaining):car.speed*dt;
      car.progress=wrap(car.progress+travel,max-min);
      const along=direction>0?min+car.progress:max-car.progress;
      const x=vertical?avenue(lane)-direction*.0046:along;
      const z=vertical?along:street(lane)+direction*.0037;
      const y=!vertical&&lane===2&&x<-.171?.0152:.0011;
      car.root.visible=Math.abs(along)<.62 && (vertical||lane===2||along>-.173);
      car.root.position.set(x,y,z);
      car.root.rotation.y=vertical?(direction>0?Math.PI:0):(direction>0?-Math.PI/2:Math.PI/2);
      car.beam.update(time,.46);
    }
    for(const [i,boat] of this.boats.entries()){
      const dir=i?1:-1, span=1.46;
      const z=(wrap((i?.453:.645)+time*(i?.028:.035),span)-span*.5)*dir;
      const x=(i?-.407:-.328)+Math.sin(time*.25+i*5)*.014;
      boat.position.set(x,0,z);
      boat.rotation.y=(dir>0?Math.PI:0)+.09*Math.cos(time*.25+i*5);
    }
    const train=this.train, phase=time*.153-.61;
    const x=.206+.281*Math.sin(phase);
    train.root.position.set(x,.0325,RAIL_Z);
    const direction=Math.cos(phase)>=0?0:1;
    for(const [side,beam] of train.beams.entries()){
      beam.pulsedAt=side===direction?train.flashedAt:-20;
      const pulse=beam.update(time,side===direction?.42:.06);
      train.bulbs[side].color.copy(DIM).lerp(FLASH,pulse);
    }
    projectPoint(this.projected.copy(train.root.position).add(parent.position).addScaledVector(UP,.013),camera,train.screen);
    for(const [i,p] of train.ends.entries()){
      projectPoint(this.projected.set(x+(i?-1:1)*TRAIN_HALF,.043,RAIL_Z).add(parent.position),camera,p);
    }
  }

  hitTrain(screen){
    const [a,b]=this.train.ends;
    const dx=b.x-a.x, dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((screen.x-a.x)*dx+(screen.y-a.y)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(screen.x-a.x-t*dx,screen.y-a.y-t*dy)<.012;
  }
}

const UP=new Vector3(0,1,0);
