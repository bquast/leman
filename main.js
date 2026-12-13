import * as T from './three.js'
import {world} from './world.js'
import {Flight} from './flight.js'
import {panel} from './panel.js'
import {controls} from './controls.js'
const $=id=>document.getElementById(id)
const scene=new T.Scene(),rig=new T.Group(),pilot=new T.Group(),cam=new T.PerspectiveCamera(67,1,.1,60000)
scene.add(rig);rig.add(pilot);pilot.add(cam)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
renderer.setPixelRatio(Math.min(1.65,devicePixelRatio))
document.body.prepend(renderer.domElement)
renderer.xr.enabled=true
renderer.xr.setReferenceSpaceType('local')
renderer.xr.setFramebufferScaleFactor(.95)
let redraw=true
function resize(){
 redraw=true
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)
}
resize();addEventListener('resize',resize)
let audio
function sound(){
 if(audio){audio.ctx.resume();return}
 const ctx=new AudioContext(),master=ctx.createGain()
 master.connect(ctx.destination);master.gain.value=0
 function tone(type){
  const o=ctx.createOscillator(),v=ctx.createGain()
  o.type=type;o.connect(v);v.connect(master);v.gain.value=0;o.start()
  return (hz,g)=>{o.frequency.setTargetAtTime(hz,ctx.currentTime,.06);v.gain.setTargetAtTime(g,ctx.currentTime,.05)}
 }
 const motor=tone('triangle'),prop=tone('sawtooth'),alarm=tone('sine')
 const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),a=buf.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 const air=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
 air.buffer=buf;air.loop=true;filter.frequency.value=750;air.connect(filter);filter.connect(gain);gain.connect(master);air.start()
 audio={ctx,update(s,silent){
  const hz=24+59*s.power+Math.min(s.ias,110)*.084
  motor(hz,.065+.11*s.power);prop(hz*2,.013+.022*s.power);alarm(815,s.stall?.072:0)
  gain.gain.setTargetAtTime(Math.min(.45,s.v*s.v*.000065),ctx.currentTime,.1)
  master.gain.setTargetAtTime(silent?0:.54,ctx.currentTime,.045)
 }}
}
async function start(){
 const terrain=await world(scene),s=new Flight(terrain.height)
 const paint=panel(rig)
 let home=true,paused=true,hidden=false,recenter=false,vr=false,last=0,acc=0,lastUI=-1,muted=false
 function reset(m=s.mode,w=s.wind){
  redraw=true
  s.reset(m,w);paused=true;lastUI=-1;acc=0
  $('mode').selectedIndex=m;$('wind').checked=!!w
 }
 function act(code){
  if(home)return
  if(code==='Enter'&&!s.stop)paused=!paused
  if(code==='KeyR')reset()
  if(code==='Next')reset((s.mode+1)%4)
  if(code==='KeyC')reset(s.mode,s.wind?0:3.0867)
  if(/^Digit[1-4]$/.test(code))reset(+code.slice(-1)-1)
  if(code==='KeyH')hidden=!hidden
  if(code==='Home')recenter=true
  if(code==='KeyM')muted=!muted
  if(code==='KeyF')s.flaps=Math.min(3,s.flaps+1)
  if(code==='KeyV')s.flaps=Math.max(0,s.flaps-1)
  if(code==='Escape'&&!vr)menu()
  lastUI=-1
 }
 const input=controls(renderer,rig,pilot,act)
 function menu(){
  redraw=true;paused=home=true;vr=false;$('home').hidden=false
  pilot.position.set(0,0,0);pilot.rotation.set(0,0,0)
  cam.position.set(0,0,0);cam.rotation.set(0,0,0);cam.fov=67;cam.near=.1;cam.far=60000;resize()
 }
 function enter(){
  home=false;paused=true;$('home').hidden=true
  reset($('mode').selectedIndex,$('wind').checked?3.0867:0)
 }
 $('flat').onclick=()=>{sound();enter()}
 $('flat').disabled=false
 $('mode').onchange=()=>reset($('mode').selectedIndex,s.wind)
 $('wind').onchange=()=>reset(s.mode,$('wind').checked?3.0867:0)
 $('vr').onclick=async()=>{
  try{
   sound()
   const session=await navigator.xr.requestSession('immersive-vr')
   await renderer.xr.setSession(session)
   vr=true;recenter=true;enter()
   renderer.xr.setFoveation(.48)
   session.addEventListener('visibilitychange',()=>{if(session.visibilityState!=='visible')paused=true})
  }catch(e){$('status').textContent=e.message}
 }
 renderer.xr.addEventListener('sessionend',menu)
 addEventListener('blur',()=>{if(!vr)paused=true})
 const yaw=new T.Euler(0,0,0,'YXZ'),rot=new T.Quaternion()
 function frame(t,xrFrame){
  if(home&&!redraw&&!xrFrame)return
  redraw=false
  const dt=Math.min(.07,Math.max(0,(t-last)/1000));last=t
  if(vr&&xrFrame&&recenter){
   const pose=xrFrame.getViewerPose(renderer.xr.getReferenceSpace())
   if(pose){
    const {orientation:o,position:p}=pose.transform
    yaw.setFromQuaternion(rot.set(o.x,o.y,o.z,o.w),'YXZ')
    pilot.rotation.y=-yaw.y
    pilot.position.set(-p.x,-p.y,-p.z).applyQuaternion(pilot.quaternion)
    recenter=false
   }
  }
  const u=input(s,vr,paused||!!s.stop)
  if(!paused&&!s.stop){
   acc+=dt
   while(acc>=1/120){s.step(1/120,u);acc-=1/120}
  }
  rig.position.set(s.x,s.h+1.68,s.z);rig.rotation.set(s.pitch,-s.head,-s.bank,'YXZ')
  if(home){
   rig.position.set(3420,1120,1450);rig.rotation.set(-.29,-3.72,0,'YXZ')
   rig.children.forEach(m=>{if(m!==pilot)m.visible=false})
   cam.rotation.set(0,-.1,0)
  }else{
   if(!vr)cam.rotation.set(lookY,lookX,0,'YXZ')
   if(rig.userData.menu)rig.children.forEach(m=>m.visible=true)
  }
  rig.userData.menu=home
  terrain.update(home?{x:3420,z:1450,h:1120,distance:-50}:s)
  if(!home&&(lastUI<0||t-lastUI>50)){
   paint(s,paused,hidden,vr);lastUI=t;audio?.update(s,muted||paused||!!s.stop)
  }
  if(home)audio?.update(s,true)
  renderer.render(scene,cam)
 }
 let lookX=0,lookY=0
 renderer.domElement.onpointermove=e=>{
  if(e.buttons&&!vr&&!home){lookX-=e.movementX*.004;lookY=Math.max(-1.4,Math.min(1.4,lookY-e.movementY*.004))}
 }
 renderer.domElement.ondblclick=()=>lookX=lookY=0
 renderer.setAnimationLoop(frame)
 const available=await navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)
 $('vr').disabled=!available
 $('status').textContent=available?'Sit comfortably, face forward and enter VR.':'For VR, open this page over HTTPS in Quest Browser.'
}
start().catch(e=>{$('status').textContent='Could not load scenery. '+e.message;console.error(e)})
