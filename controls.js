import * as T from './three.js'
import {clamp} from './flight.js'
export function controls(renderer,rig,pilot,act){
 const wheel=new T.Group();rig.add(wheel)
 const dark=0x213643,orange=0xff9434,mint=0x83ffce
 function part(g,x,y,z,w,h,d,c){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c,roughness:.78}))
  m.position.set(x,y,z);g.add(m);return m
 }
 part(wheel,0,-.046,0,.334,.025,.027,dark)
 for(let x of [-.155,.155]){
  part(wheel,x,.003,0,.031,.125,.039,dark)
  part(wheel,x,.059,0,.033,.012,.04,0xf8e7bc)
 }
 part(wheel,0,-.024,0,.056,.055,.044,dark)
 part(wheel,0,0,0,.045,.006,.046,mint)
 part(rig,.326,-.347,-.398,.049,.022,.244,dark)
 const lever=part(rig,.326,-.301,-.4,.017,.09,.019,dark)
 const knob=part(rig,.326,-.253,-.4,.079,.043,.054,orange)
 const hands=[0,1].map(i=>{
  const grip=renderer.xr.getControllerGrip(i);pilot.add(grip)
  const dot=new T.Mesh(new T.SphereGeometry(.019,12,8),new T.MeshBasicMaterial({color:mint}));grip.add(dot)
  const h={grip,dot,pos:new T.Vector3(),last:{},grab:null,src:null}
  grip.addEventListener('connected',e=>h.src=e.data)
  grip.addEventListener('disconnected',()=>{h.src=null;h.grab=null;h.last={}})
  return h
 })
 const keys=new Set()
 window.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(e.code))e.preventDefault()
  keys.add(e.code)
  if(!e.repeat)act(e.code)
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',()=>keys.clear())
 const key=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
 const axis=x=>Math.sign(x||0)*clamp((Math.abs(x||0)-.12)/.88)
 const lim=x=>clamp(x,-1,1)
 const q=new T.Quaternion(),tmp=new T.Vector3()
 function input(s,vr,paused){
  wheel.position.set(0,-.265,-.435+s.pull*.115);wheel.rotation.z=-s.roll*1.12
  knob.position.z=lever.position.z=-.294-.207*s.lever
  let u={pull:key('ArrowDown','ArrowUp')*.68,roll:key('ArrowRight','ArrowLeft')*.65,
   power:key('KeyW','KeyS'),trim:key('BracketRight','BracketLeft'),rudder:key('KeyE','KeyQ'),brake:+keys.has('Space')}
  if(!vr)return u
  let ys=[],throttle=false
  pilot.updateMatrix()
  for(const h of hands){
   const gp=h.src?.gamepad
   if(!gp||!h.grip.visible){h.grab=null;continue}
   const right=h.src.handedness==='right',b=gp.buttons
   h.pos.copy(h.grip.position).applyMatrix4(pilot.matrix)
   const p=h.pos
   const edge=(i,cmd)=>{let on=b[i]?.pressed;if(on&&!h.last[i])act(cmd);h.last[i]=on}
   edge(4,right?'Enter':'KeyF');edge(5,right?'KeyR':'KeyV')
   edge(3,paused?(right?'KeyC':'Next'):(right?'KeyH':'Home'))
   const x=axis(gp.axes[2]),y=axis(gp.axes[3])
   if(right){u.power=-y;u.roll=x}else{u.rudder=x;u.trim=-y}
   u.brake=Math.max(u.brake,b[0]?.value||0)
   const side=p.x<0?-1:1
   const dw=tmp.set(.155*side,0,0).applyQuaternion(wheel.quaternion).add(wheel.position).distanceTo(p)
   const dt=p.distanceTo(knob.position)
   const target=dt<dw&&dt<.142?'power':dw<.192?'wheel':null
   const down=b[1]?.pressed
   if(!down||paused)h.grab=null
   if(down&&!h.grab&&target&&!paused&&!hands.some(o=>o.grab?.target==='power'&&target==='power')){
    h.grab={target,side,start:p.clone(),rot:h.grip.quaternion.clone(),pull:s.pull,roll:s.roll,power:s.lever}
    gp.hapticActuators?.[0]?.pulse?.(.28,45)
   }
   const a=h.grab
   h.dot.material.color.set(a?mint:target==='power'?orange:target?mint:0xccc7b8)
   h.dot.scale.setScalar(a ? 0.55:target?1.35:.85)
   if(!a)continue
   if(a.target==='power'){s.lever=clamp(a.power+(a.start.z-p.z)/.207);throttle=true}
   else{
    q.copy(h.grip.quaternion).multiply(a.rot.clone().invert())
    const twist=2*Math.atan2(q.z*Math.sign(q.w),Math.abs(q.w))
    ys.push({pull:a.pull+(p.z-a.start.z)/.115,roll:a.roll-(p.y-a.start.y)*a.side/.155,twist,side:a.side})
   }
  }
  if(throttle)u.power=0
  if(ys.length){
   u.pull=lim(ys.reduce((n,h)=>n+h.pull,0)/ys.length)
   u.roll=lim(ys.reduce((n,h)=>n+h.roll-(ys.length===1?h.twist*.76:0),0)/ys.length)
  }
  return u
 }
 return input
}
