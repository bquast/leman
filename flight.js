// SI units, true headings clockwise from north. x east, z south. Height at tyre contact.
export const rad=Math.PI/180,H=225.45*rad,S=Math.sin(H),C=Math.cos(H),K=1.943844
export const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
export const along=(x,z)=>x*S-z*C, across=(x,z)=>x*C+z*S
export const strip=d=>416+.00355*d
const {cos,sin,atan2,abs,min,max,exp,hypot}=Math
const mass=1060,g=9.80665,area=16.2
const rho=h=>1.225*exp(-h/9400)
const thrust=v=>min(2800,97000/max(1,v))
const ease=(a,b,t)=>a+(b-a)*(1-exp(-t))
export class Flight{
 constructor(terrain){this.terrain=terrain;this.reset(0,0)}
 reset(mode,wind){
  const ground=mode===2,tour=mode===3,d=[-3200,-6400,70,0][mode]
  const h=tour?920:ground?strip(d):strip(305)+(305-d)*Math.tan(3*rad)
  const head=tour?195*rad:H, f=mode<2?1:0
  const v=ground?0:(tour?104:65)/K*Math.sqrt(1.225/rho(h)),gamma=mode<2?-3*rad:0
  const q=.5*rho(h)*v*v*area,cl=ground?0:mass*g*cos(gamma)/q
  const alpha=ground?.058:(cl-.32-.46*f)/5.05
  const engine=ground?0:(q*(.032+.068*f+.052*cl*cl)+mass*g*sin(gamma)+85)/thrust(v)
  const crab=ground?0:-Math.asin(wind/v)
  Object.assign(this,{mode,wind,x:tour?4950:d*S,z:tour?-4300:-d*C,h,v,gamma,head:head+crab,
   pitch:ground?0:gamma+alpha,bank:0,p:0,q:0,beta:0,trim:alpha,lever:engine,power:engine,
   flap:f,flaps:f*3,ground,agl:ground?0:h-this.terrain(tour?4950:d*S,tour?-4300:-d*C),
   vs:v*sin(gamma),ias:v*K*Math.sqrt(rho(h)/1.225),stall:false,roll:0,pull:0,time:0,
   report:null,stop:'',distance:d,offset:0,warning:'',brakes:0,airtime:ground?0:5})
 }
 step(dt,u){
  if(this.stop)return
  this.time+=dt
  this.lever=clamp(this.lever+u.power*dt*.41)
  this.trim=clamp(this.trim+u.trim*dt*.032,-.065,.21)
  this.pull=ease(this.pull,u.pull,dt*10)
  this.roll=ease(this.roll,u.roll,dt*12)
  this.power=ease(this.power,this.lever,dt*2.7)
  this.flap+=clamp(this.flaps/3-this.flap,-dt/7,dt/7)
  const v=this.v,f=this.flap,att=this.pitch,bank=this.bank
  const a=att-this.gamma,qs=.5*rho(this.h)*area*v*v
  const critical=(15.4-3.6*f)*rad
  const excess=max(0,a-critical)
  const cl=clamp(.32+.46*f+5.05*min(a,critical),-1.1,2.05)*(1-.56*(1-exp(-excess*11)))
  const lift=qs*cl,drag=qs*(.032+.068*f+.052*cl*cl*(1-.45*exp(-this.agl/2.8))+.65*this.beta**2+min(.85,excess*2.8))
  const T=thrust(v)*this.power-85
  this.stall=a>critical-.048&&v>15&&!this.ground
  const authority=clamp((v/34)**2+.22*this.power,.04,1.8)
  // Damped pitch moment referenced to trimmed angle of attack.
  this.q+=dt*(authority*(7.6*(this.trim+.206*this.pull-a)-10*excess)-4.3*Math.sqrt(authority)*this.q)
  this.pitch=clamp(att+this.q*dt,-1.19,1.19)
  this.p=ease(this.p,(1.14*this.roll+.15*u.rudder)*min(1,authority)*(1-min(.65,excess*5))-.08*bank,dt*3.4)
  this.bank=clamp(bank+this.p*dt,-1.38,1.38)
  this.beta=ease(this.beta,(u.rudder*.18-this.p*.033)*min(1,authority),dt*3)
  const normal=(lift+T*sin(a))/mass
  const accel=(T*cos(a)-drag)/mass-g*sin(this.gamma)
  this.brakes=u.brake
  if(this.ground){
   this.bank=this.p=this.beta=0
   this.pitch=clamp(this.pitch-dt*.42*clamp(1-normal/g),0,.22)
   if(this.pitch===0)this.q=max(0,this.q)
   const load=clamp(1-normal/g)
   this.v=max(0,v+dt*(accel-(.235+4.5*u.brake)*load-.035))
   this.head+=(u.rudder+.32*this.roll)*min(v*.07,.58)/(1+v*.064)*dt
   if(normal>g*1.01&&v>18){this.ground=false;this.gamma=.009}
  }else{
   this.airtime+=dt
   this.v=max(6,v+accel*dt)
   this.gamma=clamp(this.gamma+dt*(normal*cos(bank)-g*cos(this.gamma))/max(v,10),-1.28,1.28)
   this.head+=dt*(normal*sin(bank)/max(10,v*cos(this.gamma))+.54*this.beta)
  }
  this.ias=this.v*K*Math.sqrt(rho(this.h)/1.225)
  this.vs=this.v*sin(this.gamma)
  const track=this.head-this.beta,wind=this.ground?0:this.wind
  this.x+=dt*(this.v*cos(this.gamma)*sin(track)+wind*C)
  this.z+=dt*(-this.v*cos(this.gamma)*cos(track)+wind*S)
  this.h+=dt*this.vs
  const floor=this.terrain(this.x,this.z)
  this.agl=this.h-floor
  this.distance=along(this.x,this.z);this.offset=across(this.x,this.z)
  const on=this.distance>=0&&this.distance<=3900&&abs(this.offset)<25
  if(this.agl<=0||this.ground){
   if(!this.ground){
    if(this.airtime>.8){
     this.report={sink:Math.round(-this.vs*196.85),speed:Math.round(this.ias),offset:this.offset.toFixed(1),d:Math.round(this.distance),bank:Math.round(abs(bank)/rad)}
     this.report.flare=att<0?'Nose low':this.vs< -1.5?'Firm arrival':this.vs<-.85?'Moderate sink':'Soft arrival'
     if(!on)this.stop='OFF RUNWAY'
     else if(this.vs< -3.5||abs(bank)>.18||att<-.06)this.stop='HARD CONTACT'
    }
    this.airtime=0
   }
   this.h=floor;this.agl=0;this.gamma=0;this.ground=true;this.vs=0
   if(!on&&this.v>3)this.stop='OFF RUNWAY'
   if(this.report&&this.v<1&&!this.stop)this.stop='ROLLOUT COMPLETE'
  }
  this.warning=this.stall?'STALL':this.ias>163?'OVERSPEED':this.ias>(f>.34?85:110)&&f>.01?'FLAP SPEED':max(abs(this.x),abs(this.z))>13500?'RETURN TO GENEVA':''
  if(max(abs(this.x),abs(this.z))>15800)this.stop='SCENERY LIMIT'
 }
}
