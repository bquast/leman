import * as T from './three.js'
import {S,C,H,strip,along,across,clamp} from './flight.js'
const {abs,max,min,hypot,round}=Math
let seed=930
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const texture=async name=>{
 const t=await new T.TextureLoader().loadAsync(name)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
async function data(name){
 const r=await fetch(name)
 if(!r.ok)throw Error(name+' missing')
 return new Int16Array(await r.arrayBuffer())
}
function sample(a,n,k,x,z){
 x=clamp(x/k+n/2,0,n-.001);z=clamp(z/k+n/2,0,n-.001)
 const i=Math.floor(x),j=Math.floor(z),p=i+j*(n+1)
 x-=i;z-=j
 return (1-z)*((1-x)*a[p]+x*a[p+1])+z*((1-x)*a[p+n+1]+x*a[p+n+2])
}
export async function world(scene){
 const [near,far,town,map,detail]=await Promise.all([data('h16000.bin'),data('h48000.bin'),data('town.bin'),texture('lac.webp'),texture('field.webp')])
 function height(x,z){
  const d=along(x,z),b=abs(across(x,z))
  let w=clamp(max(b-105,-d-115,d-4015)/175)
  w=w*w*(3-2*w)
  return strip(d)*(1-w)+w*sample(near,400,80,x,z)
 }
 scene.background=new T.Color(0xb6d8e6)
 scene.fog=new T.FogExp2(0xc2dbe5,.000054)
 const sky=new T.Mesh(new T.SphereGeometry(49000,32,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;
  void main(){vec3 d=normalize(dir);float y=pow(max(0.,d.y),.55);
  float sun=max(0.,dot(d,normalize(vec3(-.7,.48,.25))));
  gl_FragColor=vec4(mix(vec3(.76,.86,.90),vec3(.115,.42,.74),y)+vec3(1.,.79,.47)*(.25*pow(sun,14.)+.8*pow(sun,1600.)),1.);}`
 }))
 sky.renderOrder=-100;scene.add(sky)
 scene.add(new T.HemisphereLight(0xfffafa,0xb9bba7,1.85))
 const sun=new T.DirectionalLight(0xfff0d4,1.72)
 sun.position.set(-.7,.48,.25);scene.add(sun)
 // Split rings keep texture detail high on short final.
 function land(r,k,inner,tex){
  const n=r*2/k,g=new T.PlaneGeometry(2*r,2*r,n,n)
  g.rotateX(-Math.PI/2)
  const p=g.attributes.position,col=[],ix=[]
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),b=max(abs(x),abs(z))
   let h=tex?height(x,z):sample(far,200,480,x,z)
   if(r===8000&&b===8000){
    if(x%160!==0)h=(height(x-80,z)+height(x+80,z))/2
    if(z%160!==0)h=(height(x,z-80)+height(x,z+80))/2
   }
   if(tex&&b>14500)h+=(sample(far,200,480,x,z)-h)*(b-14500)/1500
   p.setY(i,h)
   if(!tex){
    const c=new T.Color(h<750?0x718761:h<1550?0x476b5a:h<2100?0x89877e:0xeeeede)
    col.push(c.r,c.g,c.b)
   }
   if(i%(n+1)<n&&i<n*(n+1)&&max(abs(x+k/2),abs(z+k/2))>=inner)
    ix.push(i,i+n+1,i+1,i+1,i+n+1,i+n+2)
  }
  g.setIndex(ix);g.computeVertexNormals()
  if(!tex)g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  const mat=new T.MeshLambertMaterial({map:tex||null,vertexColors:!tex})
  if(tex)mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 groundPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos=position;')
   shader.fragmentShader='varying vec3 groundPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    if(diffuseColor.b>diffuseColor.r+.17 && diffuseColor.b>diffuseColor.g){
     vec3 eye=normalize(cameraPosition-groundPos);
     float ripple=sin(groundPos.z*.34+sin(groundPos.x*.09))*sin(groundPos.z*.73+groundPos.x*.18);
     float glint=pow(max(0.,dot(eye,normalize(vec3(.7,.48,-.25)))+.025*ripple),35.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.66,.79),.48*pow(1.-abs(eye.y),3.)) + vec3(.42,.35,.24)*glint;
    }`)
  }
  scene.add(new T.Mesh(g,mat))
 }
 land(48000,480,15840,null);land(16000,160,8000,map);land(8000,80,0,detail)
 const blocks=new Map(),obj=new T.Object3D(),color=new T.Color()
 function add(x,z,w,l,h,angle,shade,tree=false){
  let id=[Math.floor(x/850),Math.floor(z/850),tree].join()
  if(!blocks.has(id))blocks.set(id,{x:Math.floor(x/850)*850+425,z:Math.floor(z/850)*850+425,tree,items:[]})
  blocks.get(id).items.push([x,z,w,l,h,angle,shade])
 }
 const roofs=[0xc89478,0xd0b69b,0xb6aaa1,0xada99d,0xddcabc,0x967d70,0xba8062]
 for(let i=0;i<town.length;i+=6){
  const x=town[i],z=town[i+1],d=along(x,z),a=abs(across(x,z))
  if(a<125&&d>-250&&d<4150)continue
  if(a<55&&d<0&&d>-1400)continue
  add(x,z,town[i+2],town[i+3],town[i+4],-town[i+5]/1000,roofs[Math.floor(rand()*roofs.length)])
 }
 const cv=document.createElement('canvas');cv.width=cv.height=1024
 const ctx=cv.getContext('2d');ctx.drawImage(map.image,0,0,1024,1024)
 const pixels=ctx.getImageData(0,0,1024,1024).data
 for(let i=0;i<49000;i++){
  const x=rand()*13600-6800,z=rand()*13600-6800
  const j=4*(Math.floor(512+x*.032)+1024*Math.floor(512+z*.032))
  if(pixels[j]>100||pixels[j+1]<pixels[j+2]+12||abs(across(x,z))<145)continue
  for(let t=0;t<3;t++)add(x+rand()*36,z+rand()*36,7+rand()*7,9+rand()*6,9+rand()*15,rand()*3,rand()<.5?0x305c44:0x416d46,true)
 }
 const box=new T.BoxGeometry(),cone=new T.ConeGeometry(.58,1,5,1,true)
 const mat=new T.MeshLambertMaterial(),groups=[]
 // Light walls, deeper eaves and contrasting roofs.
 let cols=[]
 for(let i=0;i<24;i++){
  const roof=box.attributes.normal.getY(i)>.8
  cols.push(...(roof?[.79,.72,.68]:[1,1.04,1.08]))
 }
 box.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 const walls=new T.MeshLambertMaterial({vertexColors:true})
 walls.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   facade=vec3(uv*vec2(abs(normal.x)>.5?sz.z:sz.x,sz.y),normal.y);
  `)
  shader.fragmentShader='varying vec3 facade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(facade.z>.5){
    diffuseColor.rgb*=vec3(.84,.75,.7);
   }else{
    vec2 pane=fract(facade.xy/vec2(3.6,3.1));
    float glass=step(.27,pane.x)*step(pane.x,.75)*step(.23,pane.y)*step(pane.y,.72);
    float detail=1.-smoothstep(120.,560.,vViewPosition.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.14,.16),glass*.8*detail);
   }`)
 }
 for(const b of blocks.values()){
  const m=new T.InstancedMesh(b.tree?cone:box,b.tree?mat:walls,b.items.length)
  b.items.forEach(([x,z,w,l,h,a,c],i)=>{
   obj.position.set(x,height(x,z)+h/2-2,z);obj.scale.set(w,h+4,l);obj.rotation.y=a;obj.updateMatrix()
   m.setMatrixAt(i,obj.matrix);m.setColorAt(i,color.set(c))
  })
  groups.push({m,x:b.x,z:b.z,range:b.tree?2200:4100});scene.add(m)
 }
 // A spray plume at Jet d'Eau. Coordinates projected about the 22 threshold.
 const jet=new T.Group();jet.position.set(2270,372,4800);scene.add(jet)
 const spray=new T.MeshBasicMaterial({color:0xf7ffff,transparent:true,opacity:.76})
 for(let i=0;i<12;i++){
  let h=100+rand()*40,m=new T.Mesh(new T.CylinderGeometry(1+rand()*2,.75,h,5),spray)
  m.position.set(i*.48,h/2,0);m.rotation.z=-i*.009;jet.add(m)
 }
 const apt=new T.Group();apt.rotation.y=-H;scene.add(apt)
 function slab(x,d,w,l,h,c,off=0){
  const m=new T.Mesh(box,new T.MeshLambertMaterial({color:c}))
  m.scale.set(w,h,l);m.position.set(x,strip(d)+h/2+off,-d);apt.add(m);return m
 }
 function pavement(x,d,w,l,material,y){
  const g=new T.PlaneGeometry(w,l);g.rotateX(-Math.PI/2)
  const m=new T.Mesh(g,material);m.position.set(x,strip(d)+y,-d);m.rotation.x=.00355;apt.add(m)
 }
 const grey=new T.MeshLambertMaterial({color:0x777d7c,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 pavement(-87,1900,21,3670,grey,.07)
 for(let d of [120,460,950,1670,2300,2910,3450,3750])pavement(-56,d,65,25,grey,.06)
 const runway=document.createElement('canvas');runway.width=256;runway.height=8192
 const a=runway.getContext('2d');a.scale(256/50,8192/3900)
 a.fillStyle='#50565a';a.fillRect(0,0,50,3900)
 for(let i=0;i<38000;i++){
  a.fillStyle=rand()<.5?'#ffffff0c':'#12141915';a.fillRect(rand()*50,rand()*3900,.3+rand(),rand()*4)
 }
 a.fillStyle='#fffbe8'
 for(let x of [.6,48.8])a.fillRect(x,0,.6,3900)
 for(let d=145;d<3760;d+=60)a.fillRect(24.55,d,.9,30)
 function end(label){
  a.fillRect(0,3897,50,2)
  for(let j=0;j<12;j++)a.fillRect(3.2+j*3.55+(j>=6?2:0),3850,1.8,38)
  a.save();a.translate(25,3830);a.scale(.62,1.35);a.textAlign='center';a.font='bold 31px sans-serif';a.fillText(label,0,0);a.restore()
  for(let x of [6,38]){
   a.fillRect(x,3575,6,45)
   for(let d of [150,450,600,750])a.fillRect(x+1,3900-d,3,23)
  }
 }
 end('22');a.translate(50,3900);a.rotate(Math.PI);end('04')
 const rt=new T.CanvasTexture(runway);rt.colorSpace=T.SRGBColorSpace;rt.anisotropy=8
 pavement(0,1950,50,3900,new T.MeshBasicMaterial({map:rt,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-5}),.11)
 // Static apron and control tower beside the parallel taxiway.
 const towerD=1820,towerX=-216
 const base=height(towerD*S+towerX*C,-towerD*C+towerX*S)-strip(towerD)
 slab(towerX,towerD,10,10,39,0xd4d2c3,base-2)
 slab(towerX,towerD,17,17,6,0x395465,base+37)
 slab(towerX,towerD,19,19,1,0xf8f3db,base+43)
 slab(towerX,towerD,1,1,9,0xf3ede1,base+44)
 const lamps=[]
 function lamp(x,d,c){
  const m=new T.Mesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:c,fog:false}))
  m.position.set(x,strip(d)+.72,-d);apt.add(m);lamps.push(m);return m
 }
 const papi=[0,1,2,3].map(i=>lamp(-38-12*i,305,0xff2222))
 const lights=new T.InstancedMesh(box,new T.MeshBasicMaterial(),170)
 let k=0
 for(let d=0;d<=3900;d+=60)for(let x of [-26,26]){
  obj.position.set(x,strip(d)+.35,-d);obj.scale.set(.56,.52,.56);obj.rotation.y=0;obj.updateMatrix()
  lights.setMatrixAt(k,obj.matrix);lights.setColorAt(k++,color.set(d>3250?0xffcd65:0xffffea))
 }
 lights.count=k;apt.add(lights)
 for(let x=-24;x<=24;x+=6)lamp(x,1,0x56ff9a)
 for(let d=-60;d>=-720;d-=60)lamp(0,d,0xfff5ce)
 return {height,update(s){
  sky.position.set(s.x,s.h,s.z)
  for(const b of groups)b.m.visible=(b.x-s.x)**2+(b.z-s.z)**2<b.range*b.range
  const angle=Math.atan2(s.h+1.65-strip(305),305-s.distance)*180/Math.PI
  papi.forEach((m,i)=>{m.material.color.set(angle>[3.5,3.17,2.83,2.5][i]?0xfffefa:0xff2323);m.visible=s.distance<305})
  for(const m of lamps)m.scale.setScalar(papi.includes(m)?clamp(abs(s.distance+m.position.z)*.00185,.36,6):clamp(abs(s.distance+m.position.z)*.00094,.28,5))
 }}
}
