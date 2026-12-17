import * as T from '../../vendor/three.module.js';

const ease=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
const vert='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';

// Render the destination through the actual aperture with TRUE 3D world-space perspective
// while the thick door swings open, then seamlessly rack into full-frame arrival across the threshold.
export function throughDoor(surface,hinge,turn,normal,prepare,opts={}){
  const swingStart=opts.swingStart??.09;
  const swingEnd=opts.swingEnd??.78;
  const pushStart=opts.pushStart??.09;
  const pushEnd=opts.pushEnd??1;
  const alignEnd=opts.alignEnd??.85;
  const stageDist=opts.stageDist??0;
  const stageShift=opts.stageShift??null;
  const targetOffset=opts.targetOffset??.165;
  const worldPerspective=opts.worldPerspective??false;
  const noirDissolve=opts.noirDissolve??false;
  const portalAspect=opts.portalAspect??0.50;
  const onStep=opts.onStep??null;
  const pane=new T.ShaderMaterial({
    side:T.DoubleSide, depthTest:true, depthWrite:false,
    uniforms:{
      viewTex:{value:null}, res:{value:new T.Vector2()}, travel:{value:0},
      worldBlend:{value:worldPerspective?1:0}, veil:{value:0}, portalAspect:{value:portalAspect},
    },
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: noirDissolve ? `varying vec2 vUv; uniform float travel;
      void main(){
        // Pure deep warm-obsidian Pullman foyer behind the swinging walnut door (ZERO grey patch!)
        vec2 d = (vUv - vec2(0.45, 0.44)) * vec2(1.3, 1.0);
        float lampPool = exp(-dot(d, d) * 3.8);
        vec3 base = vec3(0.006, 0.007, 0.010);
        vec3 warm = vec3(0.085, 0.052, 0.020) * lampPool * (0.40 + 0.60 * travel);
        gl_FragColor = vec4(base + warm, 1.0);
      }` : `uniform sampler2D viewTex;uniform vec2 res;uniform float travel,worldBlend,veil,portalAspect;
      varying vec2 vUv;
      void main(){
        vec2 screenUv=gl_FragCoord.xy/res;
        float viewAspect=res.x/max(res.y,1.0);
        float vSpan=0.84;
        float uSpan=clamp(vSpan*(portalAspect/max(viewAspect,0.5)),0.18,0.88);
        vec2 worldUv=vec2(0.5+(vUv.x-0.5)*uSpan,0.51+(vUv.y-0.5)*vSpan);
        vec2 uv=mix(screenUv,worldUv,worldBlend);
        vec3 c=texture2D(viewTex,clamp(uv,vec2(0.002),vec2(0.998))).rgb;
        vec2 edge=abs(vUv-0.5)*2.0;
        float jambAo=1.0-smoothstep(0.68,1.02,max(edge.x,edge.y))*0.48*worldBlend;
        c*=mix(0.84,1.0,travel)*jambAo;
        float r=length((screenUv-0.5)*vec2(1.5,1.0));
        float passDark=veil*(0.42+0.54*smoothstep(0.16,0.92,r));
        c=mix(c,vec3(0.032,0.022,0.018),clamp(passDark,0.0,0.78));
        gl_FragColor=vec4(c,1.);
      }`
  });
  return (camera)=>{
    const start=camera.position.clone(), q0=camera.quaternion.clone(), fov=camera.fov;
    const center=surface.getWorldPosition(new T.Vector3());
    const target=center.clone().addScaledVector(normal,targetOffset);
    const stage=stageDist>0
      ? center.clone().addScaledVector(normal,stageDist).add(stageShift||new T.Vector3())
      : null;
    const final=camera.clone(); final.position.copy(target); final.lookAt(center);
    const lookCenter=camera.clone();
    const old=surface.material, previous=hinge.rotation.y, oldOrder=surface.renderOrder;
    surface.material=pane; surface.visible=true; surface.renderOrder=opts.renderOrder??12;
    prepare(true);
    return {
      noirDissolve,
      update(t,rt){
        const turnAmount=ease(t,swingStart,swingEnd);
        const push=ease(t,pushStart,pushEnd);
        hinge.rotation.y=T.MathUtils.lerp(previous,turn,turnAmount);
        if(stage){
          // Beat 1: hold steady & settle in front of door; Beat 2-3: step smoothly through the open 3D doorframe
          // with subtle 35mm handheld footstep micro-sway that tapers to 0 before handoff to Act III entrySettle.
          const u=ease(t,.08,1);
          const m=1-u;
          const stepEnv=Math.sin(push*Math.PI)*(1-ease(t,.86,1));
          const strideBob=Math.sin(push*Math.PI*2.4)*0.014*stepEnv;
          const strideSway=Math.sin(push*Math.PI*1.2)*0.011*stepEnv;
          camera.position.set(
            m*m*start.x + 2*m*u*stage.x + u*u*target.x,
            m*m*start.y + 2*m*u*stage.y + u*u*target.y + strideBob,
            m*m*start.z + 2*m*u*stage.z + u*u*target.z + strideSway
          );
          lookCenter.position.copy(camera.position);
          lookCenter.lookAt(center);
          camera.quaternion.slerpQuaternions(q0,lookCenter.quaternion,ease(t,0,.40));
          camera.quaternion.slerp(final.quaternion,ease(t,.44,alignEnd));
          camera.rotateZ(Math.sin(push*Math.PI*1.6)*0.0095*stepEnv);
          camera.fov=fov*(1-.035*Math.sin(push*Math.PI));
        }else{
          camera.position.lerpVectors(start,target,push);
          camera.position.addScaledVector(normal,.19*Math.sin(push*Math.PI));
          camera.quaternion.slerpQuaternions(q0,final.quaternion,ease(t,0,alignEnd));
          camera.fov=fov*(1-.065*Math.sin(push*Math.PI));
        }
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        pane.uniforms.viewTex.value=rt.texture;
        pane.uniforms.res.value.set(rt.width,rt.height);
        pane.uniforms.travel.value=push;
        // Keep true 3D world-space room parallax until crossing the sill (t=0.64..0.88), bridged by dark threshold pass!
        pane.uniforms.worldBlend.value=worldPerspective ? (1-ease(t,.64,.88)) : 0;
        pane.uniforms.veil.value=worldPerspective ? Math.exp(-Math.pow((t-.78)/.105,2))*.82 : 0;
        if(onStep) onStep(t,turnAmount,push,rt);
      },
      close(){
        surface.material=old; surface.renderOrder=oldOrder; hinge.rotation.y=previous;
        camera.position.copy(start); camera.quaternion.copy(q0); camera.fov=fov;
        camera.updateProjectionMatrix(); prepare(false);
      }
    };
  };
}

export class CinemaCuts {
  constructor(post,textures){
    this.post=post;
    this.previous=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
    this.incoming=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
    this.raw=new T.WebGLRenderTarget(2,2,{type:post.rt.texture.type,stencilBuffer:true});
    this.mixScene=new T.Scene();
    const uniforms=this.u={before:{value:this.previous.texture},after:{value:this.incoming.texture},
      lid:{value:textures.watchLid||textures.watchDial},
      dialOrigin:{value:new T.Vector2(.5,.22)},t:{value:0},kind:{value:1},aspect:{value:1}};
    this.mixScene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthTest:false,depthWrite:false,uniforms,vertexShader:vert,
      fragmentShader:`varying vec2 st;
      uniform sampler2D before,after,lid; uniform vec2 dialOrigin;uniform float t,aspect; uniform int kind;
      float hash(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
      float haze(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float vapour(vec2 p){
        float sum=0.,amp=.55;
        for(int k=0;k<5;k++){sum+=amp*haze(p);p=mat2(1.7,-1.2,1.2,1.7)*p+vec2(3.,7.);amp*=.48;}
        return sum;
      }
      void main(){
        vec2 p=st-.5;
        float a=smoothstep(0.,1.,t);
        float pulse=sin(3.141593*a);
        vec3 outCol=texture2D(before,.5+p*(1.-.14*a)).rgb;
        vec3 inCol=texture2D(after,.5+p*(.86+.14*a)).rgb;
        vec3 col;
        if(kind==1){
          // Train steam rolls across the arriving brass vestibule.
          vec2 cloud=p*vec2(aspect,1.)*3.+vec2(2.8*t,-1.8*t);
          float swirl=vapour(cloud);
          float steam=vapour(cloud*1.35+vec2(swirl,swirl*.46)+vec2(.6,-1.2)*t);
          float gate=1.94*a-.47-(1.-st.x);
          float front=gate+.54*(steam-.48)+.17*p.y;
          float density=exp(-front*front*8.)*pulse;
          float veil=smoothstep(-.16,.18,front);
          vec3 mist=mix(vec3(.125,.20,.31),vec3(.74,.76,.76),steam);
          float lamp=exp(-4.*length(vec2(front,.52-st.y)));
          mist+=vec3(.48,.29,.085)*lamp;
          col=mix(outCol,inCol,veil);
          col=mix(col,mist,density*(.56+.43*swirl));
          col+=vec3(.50,.32,.11)*exp(-abs(st.y-.49)*125.)*lamp*density*.54;
        }else if(kind==2){
          // Pure 35mm Cinema Luma-Emergence Threshold Fade (ZERO geometric box wipe, ZERO frozen screenshot!):
          // Bright highlights (Banker's Lamp amber pool & 1936 Manhattan skyline lights) emerge FIRST out of velvety doorway shadow!
          float s=a*a*(3.0-2.0*a);
          vec3 bCol=texture2D(after,.5+p*(1.05-.05*s)).rgb;
          float bLuma=dot(bCol,vec3(0.299,0.587,0.114));
          vec3 obs=vec3(0.003,0.004,0.006);
          float reveal=smoothstep(0.0,0.92,s+bLuma*0.32*sin(3.141593*s));
          col=mix(obs,bCol,reveal);
        }else if(kind==4){
          // The aperture of the watch becomes the pressure wheel.
          vec2 q=(st-mix(dialOrigin,vec2(.5,.46),a))*vec2(aspect,1.);
          float r=length(q),theta=atan(q.x,q.y);
          float radius=mix(-.012,length(vec2(.5*aspect,.56))+.12,a);
          float d=r-radius;
          float tick=fract(theta*9.549297-a*10.);
          float index=1.-smoothstep(.013,.033,abs(tick-.5));
          float rim=1.-smoothstep(.018,.021,abs(d));
          vec3 relief=pow(texture2D(lid,.5+.47*vec2(sin(theta+a),cos(theta+a))).rgb,vec3(.455));
          col=mix(inCol,outCol,smoothstep(-.012,.012,d));
          col=mix(col,vec3(.114,.076,.052)+relief*.6,rim*pulse);
          col+=vec3(.85,.66,.38)*pulse*(.82*exp(-abs(d+.017)*720.)+.84*exp(-abs(d-.018)*600.)
            +index*(1.-smoothstep(.009,.012,abs(d))));
        }else{
          vec2 j=abs(p)/vec2(.46,.81);
          float d=max(j.x,j.y)-mix(-.06,1.17,a);
          col=mix(inCol,outCol,smoothstep(-.012,.012,d));
          col+=vec3(.48,.27,.12)*pulse*exp(-abs(d)*130.);
        }
        gl_FragColor=vec4(col,1.);
      }`
    })));
  }
  begin(from,mode,reverse){
    const {renderer,scene,cam,rt}=this.post;
    this.source=from;
    this.capturedBefore=false;
    if(from.dialAnchor){
      const projected=from.dialAnchor.clone().project(from.camera);
      this.u.dialOrigin.value.set(T.MathUtils.clamp(.5+.5*projected.x,.15,.85),T.MathUtils.clamp(.5+.5*projected.y,.04,.92));
    }
    if(!reverse && from.threshold && (mode===2 || mode===3)){
      this.gate=from.threshold(from.camera);
    }else{
      this.previous.setSize(rt.width,rt.height);
      renderer.setRenderTarget(this.previous);renderer.clear();renderer.render(scene,cam);renderer.setRenderTarget(null);
      this.capturedBefore=true;
    }
  }
  close(){this.gate?.close();this.gate=null;this.source=null;this.capturedBefore=false;}
  draw(act,event,settings){
    const {renderer,rt}=this.post;
    if(!event || event.preview || !this.source){this.post.render(act.scene,act.camera,settings);return;}
    const t=event.warp;
    if(this.gate){
      if(this.gate.noirDissolve){
        // Pure 35mm Cinema Doorway Crossing (ZERO 2D box wipe, ZERO frozen frame, 100% live 60fps single-pass!):
        // Phase 1 (0.00..0.52): Live ACT II — brass latch clicks, heavy walnut door swings wide open as camera steps smoothly into threshold shadow.
        // Phase 2 (0.52..1.00): Live ACT III — camera glides smoothly forward out of shadow as Banker's Lamp & Manhattan skyline rack crisply into focus!
        const u=this.post.mat.uniforms;
        if(t<0.52){
          this.gate.update(t/0.52,this.raw);
          const outT=ease(t,.26,.52);
          const blurOut=outT*outT*0.32;
          if(u.uOpticBlur) u.uOpticBlur.value=Math.max(u.uOpticBlur.value,blurOut);
          this.incoming.setSize(rt.width,rt.height);
          this.post.render(this.source.scene,this.source.camera,{...settings,exposureAdapt:-outT*0.98},this.incoming);
          this.u.after.value=this.incoming.texture;
          this.u.kind.value=2;
          this.u.t.value=1.0-outT;
          renderer.setRenderTarget(null);renderer.clear();renderer.render(this.mixScene,this.post.cam);
          return;
        }
        const inT=ease(t,.52,1.0);
        const blurIn=(1.0-inT)*(1.0-inT)*0.34;
        if(u.uOpticBlur) u.uOpticBlur.value=Math.max(u.uOpticBlur.value,blurIn);
        this.incoming.setSize(rt.width,rt.height);
        this.post.render(act.scene,act.camera,{...settings,tempAdapt:(1.0-inT)*0.35},this.incoming);
        this.u.after.value=this.incoming.texture;
        this.u.kind.value=2;
        this.u.t.value=inT;
        renderer.setRenderTarget(null);renderer.clear();renderer.render(this.mixScene,this.post.cam);
        return;
      }
      this.raw.setSize(rt.width,rt.height);
      renderer.setRenderTarget(this.raw);renderer.clear();renderer.render(act.scene,act.camera);
      this.gate.update(t,this.raw);
      const u=this.post.mat.uniforms;
      u.uDofStrength.value*=T.MathUtils.lerp(.18,1,ease(t,.76,1));
      if(u.uOpticBlur) u.uOpticBlur.value=Math.max(u.uOpticBlur.value,Math.exp(-Math.pow((t-.78)/.11,2))*.42);
      const isDoorwayCut=event.portalMode===2;
      const tempAdapt=isDoorwayCut ? ease(t,.34,.92)*(1-ease(t,.92,1)*.35) : 0;
      const exposureAdapt=isDoorwayCut ? (Math.exp(-Math.pow((t-.66)/.16,2))*.09 - Math.exp(-Math.pow((t-.84)/.09,2))*.045) : 0;
      this.post.render(this.source.scene,this.source.camera,{...settings,tempAdapt,exposureAdapt});
      return;
    }
    this.incoming.setSize(rt.width,rt.height);
    this.post.render(act.scene,act.camera,settings,this.incoming);
    const rev=event.reverse;
    this.u.before.value=(rev?this.incoming:this.previous).texture;
    this.u.after.value=(rev?this.previous:this.incoming).texture;
    this.u.aspect.value=rt.width/rt.height;this.u.kind.value=event.portalMode;
    this.u.t.value=rev?1-t:t;
    renderer.setRenderTarget(null);renderer.clear();renderer.render(this.mixScene,this.post.cam);
  }
}
