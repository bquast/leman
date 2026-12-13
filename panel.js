import * as T from './three.js'
import {rad,clamp} from './flight.js'
const ivory='#fff4d5',mint='#8ae3ca',amber='#ffb563',ink='#10232b'
function card(parent,w,h,width,y,z){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter
 const m=new T.Mesh(new T.PlaneGeometry(width,width*h/w),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false}))
 m.position.set(0,y,z);m.rotation.x=Math.atan2(y,-z);parent.add(m)
 return {m,t,c:cv.getContext('2d')}
}
function tools(c){
 function text(s,x,y,n,col=ivory,bold=600){
  c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font=bold+' '+n+'px system-ui';c.fillText(s,x,y)
 }
 function line(x,y,u,v,col=ivory,w=3){
  c.beginPath();c.strokeStyle=col;c.lineWidth=w;c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function disc(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function rect(x,y,w,h,col,r=10){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 return {text,line,disc,rect}
}
export const modes=['Short final','Long final','Runway 22','Lakeside']
export function panel(parent){
 const strip=card(parent,1280,312,1.06,.436,-1.17),note=card(parent,1100,500,1.04,-.042,-1.46)
 const c=strip.c,{text,line,disc,rect}=tools(c)
 function dial(x,label,val,lo,hi,step,display,band){
  c.save();c.translate(x,132)
  disc(0,0,126,'#172f39');disc(0,0,120,ink)
  const angle=t=>rad*(-138+276*(t-lo)/(hi-lo))
  if(band)for(const [a,b,color] of band){
   c.beginPath();c.arc(0,0,112,angle(a)-Math.PI/2,angle(b)-Math.PI/2);c.strokeStyle=color;c.lineWidth=7;c.stroke()
  }
  for(let t=lo;t<=hi+.0001;t+=step/2){
   const major=Math.round((t-lo)*2/step)%2===0
   c.save();c.rotate(angle(t));line(0,-106,0,major?-93:-99,ivory,major?3:2);c.restore()
   if(major)text(t,77*Math.sin(angle(t)),-77*Math.cos(angle(t)),19)
  }
  text(label,0,-36,16,mint)
  c.save();c.rotate(angle(clamp(val,lo,hi)))
  line(0,10,0,-99,amber,5);c.restore();disc(0,0,8,ivory)
  rect(-48,30,96,34,'#071820');text(display,0,47,26)
  c.restore()
 }
 function paint(s,paused,hidden,vr){
  strip.m.visible=!hidden||paused||!!s.stop
  c.clearRect(0,0,1280,312)
  dial(132,'KIAS',s.ias,0,160,20,Math.round(s.ias),[[40,48,ivory],[48,129,mint],[129,160,amber]])
  c.save();c.translate(386,132);disc(0,0,125,ink);disc(0,0,112,'#438eae');c.clip()
  c.save();c.rotate(s.bank);c.translate(0,s.pitch*246)
  c.fillStyle='#96674c';c.fillRect(-200,0,400,500);line(-150,0,150,0)
  for(let t of [-20,-10,10,20])line(-23,t*4.3,23,t*4.3)
  c.restore();line(-90,0,-24,0,amber,7);line(24,0,90,0,amber,7);disc(0,0,6,amber)
  rect(-43,51,86,37,ink);text(String(Math.round((s.head/rad%360+360)%360)).padStart(3,'0')+'°',0,70,26)
  c.restore()
  const ft=Math.round(s.h*3.28084)
  dial(640,'FT MSL',ft%1000,0,1000,200,ft)
  dial(894,'100 FPM',s.vs*1.9685,-20,20,5,Math.round(s.vs*19.685)*10)
  rect(1024,15,248,234,ink,29)
  for(const [i,label,v,value] of [[0,'PWR',s.lever,Math.round(s.lever*100)+'%'],[1,'FLAP',s.flap,Math.round(s.flap*30)+'°'],[2,'TRIM',(s.trim+.065)/.275,Math.round(s.trim/rad*10)/10+'°']]){
   let y=48+69*i;text(label,1078,y,22,mint);text(value,1204,y,25);rect(1052,y+20,192,9,'#38505a');rect(1052,y+20,Math.max(v*192,1),9,ivory)
  }
  rect(126,262,1028,48,'#0b212aed',22)
  const word=s.stop||s.warning||(s.ground&&s.report&&!s.brakes?s.report.flare.toUpperCase():s.brakes&&s.ground?'BRAKING':s.ground?'GROUND':s.wind?'CROSSWIND  6 KT':'CALM')
  text('AGL   '+Math.round(s.agl*3.28)+' FT      /      '+word+'      /      RWY 22   '+(Math.hypot(s.x,s.z)/1852).toFixed(1)+' NM',640,286,25,s.warning||s.stop?amber:ivory)
  strip.t.needsUpdate=true
  note.m.visible=paused||!!s.stop
  if(!note.m.visible)return
  const ui=tools(note.c)
  note.c.clearRect(0,0,1100,500);ui.rect(5,5,1090,490,'#0c2029f5',38)
  ui.text('L É M A N     /     G E N E V A     •     2 2',550,55,24,mint)
  ui.text(s.stop||modes[s.mode],550,128,60)
  const r=s.report
  ui.text(r?r.speed+' kt   •   '+r.sink+' ft/min down   •   '+r.offset+' m from centre':(s.wind?'6 kt crosswind':'Calm air')+'     /     '+(s.mode<2?'65 kt   •   Flaps 30°':s.mode===2?'Power idle':'104 kt   •   Southbound'),550,204,32,amber)
  ui.text(r?r.flare+'    /    '+r.d+' m past threshold    /    Bank   '+r.bank+'°':vr?'Grip near wheel or orange lever • Pull wheel to raise nose':'Arrow keys fly    /    W S power    /    Q E rudder',550,270,29)
  ui.text(vr?'X / Y  flaps     •     Left stick  trim & rudder     •     Trigger  brake':'F / V  flaps    /    [ ]  trim    /    Space  brake    /    H  dials',550,324,27)
  ui.text(vr?'Left click  change flight     •     Right click  wind     •     B  retry':'1 – 4  change flight    /    C  wind    /    R  retry',550,374,27)
  ui.text(vr?(s.stop?'B    RESET':'A    FLY'):(s.stop?'R    RESET':'ENTER    FLY'),550,444,32,mint)
  note.t.needsUpdate=true
 }
 return paint
}
