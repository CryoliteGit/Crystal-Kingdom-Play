/* Deterministic fixed-step, double-sided leaf study. Scene units are art-calibrated. */
(()=>{'use strict';
const DT=1/120,HZ=60,STRIDE=19,HORIZON=1100,FOCAL=800,CAMERA_H=80,CAMERA_D=200;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function random(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let n=Math.imul(seed^seed>>>15,1|seed);n^=n+Math.imul(n^n>>>7,61|n);return ((n^n>>>14)>>>0)/4294967296;};}
function basis(yaw,pitch,roll){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
 // R_y * R_x * R_z; local image axes X and -Z give an upward front normal.
 const u={x:cy*cr+sy*sp*sr,y:cp*sr,z:-sy*cr+cy*sp*sr};
 const v={x:-sy*cp,y:sp,z:-cy*cp};
 const n={x:u.y*v.z-u.z*v.y,y:u.z*v.x-u.x*v.z,z:u.x*v.y-u.y*v.x};
 return {u,v,n};
}
function support(shape,size,b){let lowest=0;for(const [x,y] of shape.points)lowest=Math.min(lowest,(x*b.u.y+y*b.v.y)*size);return -lowest+.018;}
function project(x,z,h=0){const k=FOCAL/(z+CAMERA_D);return {x:470.5+x*k,y:HORIZON+(CAMERA_H-h)*k,k};}
function initialWorld(screenX,screenY){const k=(screenY-HORIZON)/CAMERA_H;return {x:(screenX-470.5)/k,z:FOCAL/k-CAMERA_D};}
function windProgram(seed){const r=random(seed^0xA341316C),packets=[];let start=1.2,index=0;
 function extend(until){while(start<until){const i=index++;
  const direction=i===0?1:(r()<.5?1:-1),strength=i===0?1:.94+r()*.12;
  const shift=i===0?0:r()*.35;
  const pulses=[{at:.55,width:.45,power:145},{at:2.15+shift,width:.4,power:38},{at:3.0+shift,width:.4,power:100},{at:4.8+shift,width:.5,hold:6,power:145}];
  const end=start+12+shift;packets.push({start,end,direction,strength,pulses});start+=30+r()*60;
 }}
 extend(40);return {packets,extend};
}
function create(seed=281028,duration=600,{streaming=false,diagnostics=true}={}){
 if(streaming)duration=Infinity;
 const r=random(seed),program=windProgram(seed),packets=program.packets,count=3,frames=streaming?2:Math.ceil(duration*HZ)+2,data=new Float32Array(frames*count*STRIDE),impacts=[],launches=[],respawns=[];
 const props=Array.from({length:count},(_,i)=>({shape:i,size:(7.0+r()*1.8)*1.35,mass:.72+r()*.45,area:.9+r()*.25,curl:.3+r()*.22,muS:.32+r()*.12,muK:.18+r()*.09,restitution:.12+r()*.07,phase:r()*Math.PI*2,torqueSign:r()<.5?-1:1}));
 const starts=[[-70,1276],[-115,1450],[-155,1270]];
 const states=props.map((p,i)=>{const pos=initialWorld(...starts[i]),yaw=-.8+r()*1.6,roll=.015*(i-1),pitch=.02*(i-1),b=basis(yaw,pitch,roll);return {...pos,h:support(LeafShapes[p.shape],p.size,b),vx:0,vz:0,vh:0,yaw,pitch,roll,wy:0,wp:0,wr:0,grounded:true,hits:0,restTime:0,lastImpact:-10,epoch:0,wakeAt:0};});
 let step=0,snap=0;
 const frameIndex=index=>streaming?index%2:index;
 function record(list,event){if(!diagnostics)return;list.push(event);if(streaming&&list.length>32)list.shift();}
 function windAt(t,x=0,z=50){let wx=0,wz=0,activity=0;
  for(const packet of packets){if(t<packet.start-1||t>packet.end+1)continue;const local=t-packet.start-x*packet.direction*.0035;for(const pulse of packet.pulses){const delta=local<pulse.at?local-pulse.at:Math.max(0,local-pulse.at-(pulse.hold??0)),d=delta/pulse.width,amp=Math.exp(-d*d*2)*pulse.power*packet.strength;wx+=amp*packet.direction;wz+=amp*(.08+.11*Math.sin(packet.start*.13+pulse.at));activity+=amp;}}
  return {x:wx,z:wz,activity};
 }
 function write(index){for(let i=0;i<count;i++){const s=states[i],o=(frameIndex(index)*count+i)*STRIDE;data.set([s.x,s.z,s.h,s.vx,s.vz,s.vh,s.yaw,s.pitch,s.roll,s.wy,s.wp,s.wr,s.grounded?1:0,s.hits,s.restTime,s.lastImpact,props[i].size,props[i].shape,s.epoch],o);}}
 write(0);
 function integrate(t){for(let i=0;i<count;i++){
  const s=states[i],p=props[i];if(t<s.wakeAt)continue;const b=basis(s.yaw,s.pitch,s.roll),w=windAt(t,s.x,s.z),rx=w.x-s.vx,rz=w.z-s.vz,relative=Math.hypot(rx,rz),speed=Math.hypot(s.vx,s.vz),am=p.area/p.mass;
  const normalWind=relative>1e-5?Math.abs((b.n.x*rx+b.n.z*rz)/relative):0;
  const drag=.014*am*(.28+normalWind*1.15),ax=drag*relative*rx,az=drag*relative*rz;
  const lift=.025*am*relative*relative*(p.curl+normalWind*.95),gravity=80;
  const windHeading=Math.atan2(w.z,w.x||.000001),yawError=Math.atan2(Math.sin(windHeading-s.yaw),Math.cos(windHeading-s.yaw));
  if(s.grounded){
   const force=Math.hypot(ax,az),threshold=p.muS*gravity;
   if(speed<.05&&force<=threshold){s.vx=0;s.vz=0;s.restTime+=DT;}
   else{const tx=s.vx+ax*DT,tz=s.vz+az*DT,trial=Math.hypot(tx,tz),remaining=Math.max(0,trial-p.muK*gravity*DT),factor=trial>0?remaining/trial/(1+.45*DT):0;s.vx=tx*factor;s.vz=tz*factor;s.restTime=0;}
   // Wind tips a curled edge; gravity and contact friction flatten it again during a lull.
   const pressure=relative*relative*am*.004,rollTarget=Math.round(s.roll/Math.PI)*Math.PI, pitchTarget=Math.round(s.pitch/Math.PI)*Math.PI;
   s.wr+=(pressure*p.torqueSign*(.45+p.curl)-(s.roll-rollTarget)*62-s.wr*13)*DT;
   s.wp+=(pressure*(Math.sin(windHeading-s.yaw)*.5+.14*Math.cos(p.phase))-(s.pitch-pitchTarget)*62-s.wp*13)*DT;
   s.wy+=(pressure*yawError*.22-s.wy*6)*DT;
   s.roll+=s.wr*DT;s.pitch+=s.wp*DT;s.yaw+=s.wy*DT;
   const nb=basis(s.yaw,s.pitch,s.roll),nextSupport=support(LeafShapes[p.shape],p.size,nb),tippingVelocity=(nextSupport-s.h)/DT;s.h=nextSupport;s.vh=0;
   if(lift>gravity*1.08&&relative>45){s.grounded=false;s.vh=Math.max(0,tippingVelocity)+(lift-gravity)*DT;s.h+=.025;record(launches,{time:t,leaf:i,x:s.x,z:s.z,speed,wind:w.activity});}
  }else{
   s.vx+=ax*DT;s.vz+=az*DT;
   const verticalDrag=.11*am*(.2+Math.abs(b.n.y)) *s.vh*Math.abs(s.vh);
   s.vh+=(lift-gravity-verticalDrag)*DT;s.h+=s.vh*DT;
   const pressure=relative*relative*am*.0017;
   s.wr+=(pressure*(p.torqueSign*.65+Math.sin(s.roll+.4)*.45)-s.wr*1.25)*DT;
   s.wp+=(pressure*(Math.sin(s.yaw-windHeading)*.55+.36*Math.sin(s.roll+p.phase)+.12*Math.cos(p.phase)) -s.wp*1.45)*DT;
   s.wy+=(pressure*(yawError*.28+.12*Math.sin(s.pitch+p.phase))-s.wy*1.8)*DT;
   s.roll+=s.wr*DT;s.pitch+=s.wp*DT;s.yaw+=s.wy*DT;
   const floor=support(LeafShapes[p.shape],p.size,basis(s.yaw,s.pitch,s.roll));
   if(s.h<=floor){
    const down=Math.max(0,-s.vh),before=Math.hypot(s.vx,s.vz),loss=Math.min(before,before*.14+down*.2),factor=before>0?(before-loss)/before:0;
    s.h=floor;s.vx*=factor;s.vz*=factor;s.wr*=.28;s.wp*=.28;s.wy*=.45;s.vh=down*p.restitution;
    if(t-s.lastImpact>.07){s.hits++;s.lastImpact=t;record(impacts,{time:t,leaf:i,beforeSpeed:before,afterSpeed:Math.hypot(s.vx,s.vz),down,rebound:s.vh});}
    if(s.vh<1.8){s.grounded=true;s.vh=0;}
   }
  }
  s.vx=clamp(s.vx,-110,110);s.vz=clamp(s.vz,-30,30);s.vh=clamp(s.vh,-55,50);s.wr=clamp(s.wr,-13,13);s.wp=clamp(s.wp,-10,10);s.wy=clamp(s.wy,-8,8);
  s.x+=s.vx*DT;s.z=Math.max(-125,s.z+s.vz*DT);
  const pp=project(s.x,s.z,s.h),radius=p.size*pp.k*1.2;
  // Recycling happens only beyond a conservative complete silhouette and shadow bound.
  if((pp.x+radius<-150||pp.x-radius>1090||pp.y-radius>1750||pp.y+radius<1110)&&s.grounded&&w.activity<4){const next=packets.find(packet=>packet.start>t),direction=next?.direction??1,target=direction<0?1110:-170,pos=initialWorld(target,1260+((i*113+Math.floor(t)*7)%290));s.x=pos.x;s.z=pos.z;s.vx=0;s.vz=0;s.vh=0;s.pitch=0;s.roll=0;s.h=.018;s.restTime=0;s.wakeAt=next?.start??duration+1;s.epoch++;record(respawns,{time:t,leaf:i,fromX:pp.x,fromY:pp.y,radius,toX:target});}
 }}
 function ensure(t){program.extend(t+120);if(streaming)while(packets[0]?.end<t-2)packets.shift();const target=streaming?Math.ceil(t*HZ):Math.min(frames-1,Math.ceil(clamp(t,0,duration)*HZ));while(snap<target){integrate((step+1)*DT);step++;if(step%2===0){snap++;write(snap);}}}
 function sample(t,i=0){t=clamp(t,0,duration);if(streaming&&Math.floor(t*HZ)<snap-1)throw new RangeError('Live leaves cannot seek backward');ensure(t);const f=t*HZ,a=Math.floor(f),b=Math.min(a+1,snap),o=(frameIndex(a)*count+i)*STRIDE,q=(frameIndex(b)*count+i)*STRIDE,u=data[o+18]===data[q+18]?f-a:0,v=[];for(let k=0;k<12;k++)v[k]=data[o+k]+(data[q+k]-data[o+k])*u;
  const p=props[i],B=basis(v[6],v[7],v[8]),floor=support(LeafShapes[p.shape],p.size,B),height=Math.max(floor,v[2]);
  return {time:t,leaf:i,x:v[0],z:v[1],h:height,vx:v[3],vz:v[4],vh:v[5],yaw:v[6],pitch:v[7],roll:v[8],wy:v[9],wp:v[10],wr:v[11],grounded:data[o+12]>.5,hits:data[o+13],restTime:data[o+14],lastImpact:data[o+15],epoch:data[o+18],size:p.size,shape:p.shape,support:floor,clearance:Math.max(0,height-floor),speed:Math.hypot(v[3],v[4]),basis:B,wind:windAt(t,v[0],v[1])};
 }
 function render(s){const P=project(s.x,s.z,s.h),D=s.z+CAMERA_D,B=s.basis,span=LeafShapes[s.shape].span,pixel=s.size/span;
  const column=v=>({x:P.k*(v.x-s.x/D*v.z)*pixel,y:P.k*(-v.y-(CAMERA_H-s.h)/D*v.z)*pixel}),U=column(B.u),V=column(B.v);
  const eye={x:-s.x,y:CAMERA_H-s.h,z:-D},front=B.n.x*eye.x+B.n.y*eye.y+B.n.z*eye.z>=0,face=front?1:-1;
  const light=Math.max(0,face*(-.42*B.n.x+.82*B.n.y-.37*B.n.z)),brightness=(front?.7:.58)+light*(front?.3:.25),shadow=project(s.x+s.h*.6,s.z-s.h*.3,0);
  const shadowRx=s.size*shadow.k*(.32+.18*Math.abs(B.n.y))*(1+s.clearance*.025),shadowRy=shadowRx*CAMERA_H/(s.z+CAMERA_D)*.48;
  return {x:P.x,y:P.y,k:P.k,matrix:[U.x,U.y,V.x,V.y,P.x,P.y],front,brightness,shadow:{x:shadow.x,y:shadow.y,rx:shadowRx,ry:shadowRy,blur:.3+s.h*P.k*.045,opacity:.23/(1+s.h*.12)},visible:P.x>-180&&P.x<1120&&P.y>1050&&P.y<1750};
 }
 function checkpoints(){ensure(40);const hits=impacts.filter(e=>e.leaf===0&&e.down>2),first=hits[0];
  const again=launches.find(e=>{if(e.leaf!==0||!first||e.time<first.time+.2)return false;for(let t=first.time+.05;t<e.time-.1;t+=.02){const a=sample(t,0),b=sample(t+.1,0);if(a.epoch===b.epoch&&a.grounded&&b.grounded&&a.speed<.01&&b.speed<.01)return true;}return false;});
  return {impact:first?.time??null,relaunch:again?.time??null,launch:launches.find(e=>e.leaf===0)?.time??null};}

 return {sample,render,ensure,windAt,packets,props,impacts,launches,respawns,checkpoints,duration,storage:()=>({streaming,cacheBytes:data.byteLength,retainedPackets:packets.length,recordedEvents:impacts.length+launches.length+respawns.length}),constants:{DT,HZ,gravity:80}};
}
globalThis.LeafDynamics={create,basis,project};
})();
