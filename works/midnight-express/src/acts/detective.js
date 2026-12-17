import * as T from '../../vendor/three.module.js';

// Tailored closed cross sections in metres. The supplied painting provides
// fabric detail, while the silhouette, normals, depth and pose come from geometry.
export function buildDetective(parent, foot, cloth) {
  const actor = new T.Group(), chest = new T.Group(), head = new T.Group();
  actor.name='Detective • 1936'; actor.position.copy(foot); parent.add(actor);
  actor.add(chest); chest.add(head); head.position.set(.005,1.566,-.025);
  const light={uLightLevel:{value:.6},uLightning:{value:0},uSweepGlow:{value:0}};
  function tailor(color, mapped=0, shine=.25){
    return new T.ShaderMaterial({
      uniforms:{...light,coat:{value:cloth},tone:{value:new T.Color(color)},pattern:{value:mapped},shine:{value:shine}},
      side:T.DoubleSide,
      vertexShader:`varying vec3 N,W,P;
        void main(){N=normalize(mat3(modelMatrix)*normal);P=position;
        W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      fragmentShader:`varying vec3 N,W,P; uniform vec3 tone; uniform sampler2D coat;
        uniform float pattern,shine,uLightLevel,uLightning,uSweepGlow;
        void main(){
          vec3 n=normalize(N),v=normalize(cameraPosition-W);
          float edge=pow(1.-abs(dot(n,v)),3.);
          float warm=max(dot(n,normalize(vec3(.95,.45,-.48))),0.);
          float cold=max(dot(n,normalize(vec3(-.75,.65,.24))),0.);
          vec2 q=clamp(vec2(.495+P.x*1.37,P.y/1.84),vec2(.17,.02),vec2(.84,.97));
          vec4 tex=texture2D(coat,q);
          vec3 dye=mix(tone,tex.rgb,pattern*tex.a);
          float thread=fract(sin(dot(floor(P.xy*1800.),vec2(13.43,72.17)))*43567.);
          vec3 base=dye*(.9+.18*thread)*(.26+uLightLevel*.73);
          vec3 amber=vec3(1.,.57,.24)*(.38+uSweepGlow*.52);
          vec3 blue=vec3(.33,.62,1.)*(.32+uLightning);
          vec3 col=base*(.56+.32*n.y+1.6*cold+.66*warm);
          col+=(warm*amber+cold*blue)*(.016+edge*.48)*shine;
          col+=vec3(.35,.5,.73)*pow(max(dot(n,normalize(v+vec3(-.42,.86,-.25))),0.),20.)*.07*shine;
          gl_FragColor=vec4(col,1.);
        }`
    });
  }
  const wool=tailor('#202838',.67,.38), felt=tailor('#151923',0,.37),
    leather=tailor('#171417',0,.55), hair=tailor('#211b19',0,.17),
    skin=tailor('#704436',0,.19), seam=tailor('#303644',0,.32), ribbon=tailor('#101019',0,.24);
  // Profiles run bottom to top: height, width radius, depth radius, horizontal and fore/aft shifts.
  function shape(owner,name,profile,mat,cut=()=>0,steps=4){
    const rings=profile.map(([y,a,b,x=0,z=0])=>[y,a,b,x,z]);
    const curves=[0,1,2,3,4].map(k=>new T.CatmullRomCurve3(rings.map((r,i)=>new T.Vector3(i,r[k],0)),false,'catmullrom',.38));
    const verts=[],indices=[], cols=80,rows=(rings.length-1)*steps;
    for(let i=0;i<=rows;i++){
      const [y,a,b,x,z]=curves.map(c=>c.getPoint(i/rows).y);
      for(let j=0;j<cols;j++){
        const t=j*Math.PI*2/cols,s=Math.sin(t),c=Math.cos(t),d=cut(t,y,i/rows);
        verts.push(x+s*a*(1+d),y,z+c*b*(1+d));
        if(i<rows){const k=i*cols+j,l=i*cols+(j+1)%cols;
          indices.push(k,l,k+cols,l,l+cols,k+cols);}
      }
    }
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();
    const mesh=new T.Mesh(g,mat);mesh.name=name;owner.add(mesh);return mesh;
  }
  function piping(owner,name,points,r,mat){
    const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),40,r,6),mat);
    mesh.name=name;owner.add(mesh);
  }
  function folds(t,y){
    const hem=Math.max(0,1.21-y);
    return .014*Math.sin(t*11+2*y)+(.015+.045*hem)*Math.sin(17*t+4*y)+.024*Math.sin(8*t-4*y)
      -.055*Math.exp(-Math.pow(7*Math.sin(t),2));
  }
  shape(chest,'Double vent • wool overcoat',[
    [.426,.001,.001],[.425,.254,.18,0,.024],[.436,.256,.183,0,.024],[.64,.236,.163,0,.02],
    [.87,.217,.149],[1.01,.208,.132],[1.078,.174,.118],[1.13,.184,.126],
    [1.28,.204,.146,0,-.008],[1.42,.226,.14,0,-.014],[1.49,.209,.114,0,-.02],
    [1.52,.145,.098,0,-.025],[1.56,.071,.068,0,-.028],[1.56,.001,.001]],wool,folds,6);
  shape(chest,'Belt',[[1.045,.171,.12],[1.05,.19,.135],[1.103,.184,.13],[1.11,.169,.116]],felt);
  shape(chest,'Turned collar',[[1.48,.126,.108,0,-.023],[1.538,.132,.122,0,-.02],[1.604,.108,.101,0,-.025],[1.61,.081,.087,0,-.03]],felt);
  piping(chest,'Centre seam',[[0,1.117,.123],[0,1.29,.133],[0,1.422,.121],[0,1.51,.093]],.0016,seam);
  for(const side of [-1,1]){
    const at=(rows)=>rows.map(([y,a,b,x,z])=>[y,a,b,x*side,z]);
    shape(chest,'Inset sleeve',at([[.894,.015,.02,.21,-.09],[.94,.064,.07,.218,-.076],
      [1.07,.069,.08,.241,-.015],[1.136,.074,.088,.248,.008],[1.175,.067,.086,.24,.008],
      [1.21,.073,.084,.237,.003],[1.39,.076,.096,.207,-.015],[1.458,.064,.086,.191,-.021],[1.501,.012,.023,.177,-.026]]),wool,
      (t,y)=>.045*Math.cos(7*t+y*6)+.09*Math.sin(y*85+3*t)*Math.exp(-Math.pow(10*(y-1.14),2)));
    const dz=side*.052;
    shape(actor,'Trouser',at([[.06,.058,.066,.121,dz],[.12,.071,.09,.125,dz],[.17,.066,.081,.121,dz],[.21,.072,.082,.12,dz],[.42,.078,.093,.11,dz],[.65,.095,.102,.1,0],[.78,.08,.099,.09,0]]),felt,(t,y)=>.04*Math.sin(t*6+y*10));
    shape(actor,'Oxford',at([[.004,.001,.001,.125,dz],[.006,.078,.156,.129,dz-.067],[.03,.078,.155,.129,dz-.067],[.07,.074,.142,.129,dz-.058],[.108,.06,.085,.125,dz],[.145,.054,.065,.125,dz]]),leather);
    piping(chest,'Shoulder welt',[[.093*side,1.529,.046],[.157*side,1.497,.059],[.206*side,1.47,.049],[.248*side,1.431,.038]],.003,seam);
    shape(head,'Ear',at([[.009,.004,.008,.079,-.002],[.044,.015,.018,.081,-.002],[.068,.01,.014,.081,0],[.071,.001,.001,.079,0]]),skin);
  }
  shape(head,'Nape',[[0,.064,.078],[.045,.082,.094],[.128,.087,.105],[.17,.055,.072]],hair,(t,y)=>.02*Math.sin(48*t+y*13));
  const hat=new T.Group();head.add(hat);hat.position.y=.124;hat.rotation.z=.065;
  const brim=shape(hat,'Fedora • rolled brim',[[-.004,.002,.002],[-.004,.149,.165],[0,.155,.169],[.005,.15,.164],[.006,.002,.002]],felt,undefined,3);
  const pos=brim.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+.59*pos.getX(i)**2-.46*pos.getZ(i)**2);
  brim.geometry.computeVertexNormals();
  shape(hat,'Pinched crown',[[0,.099,.12],[.035,.098,.118],[.108,.089,.105],[.121,.084,.098],[.125,.067,.084],[.105,.039,.066],[.093,.001,.001]],felt,
    (t,y)=>-.12*Math.pow(Math.max(0,-Math.cos(t*2.7+.2)),4)*y/.125);
  shape(hat,'Grosgrain',[[.012,.102,.122],[.015,.103,.123],[.043,.101,.119],[.046,.096,.115]],ribbon);
  actor.pose=(time,pass,level,flash,sweep)=>{
    light.uLightLevel.value=level;light.uLightning.value=flash;light.uSweepGlow.value=sweep;
    const breath=Math.sin(time*1.32);
    chest.scale.z=1+.015*breath;chest.rotation.x=-.009+.003*breath;
    head.rotation.y=-.21-.25*pass+.024*Math.sin(.62*time);
    head.rotation.x=.041+.036*pass;
  };
  return actor;
}
