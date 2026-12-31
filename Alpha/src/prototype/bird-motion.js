(()=>{'use strict';
const atlas='../../assets/images/prototype/birds/bird-atlas-painted-v2.webp',peckAtlas='../../assets/images/prototype/birds/bird-peck-atlas.webp';
const frameNames=['up','upper-down','level-down','lower-down','down','upper-recovery','near-up','up-recovery','brake','touch','fold','perch'];
const anchors=[[250,324],[635,324],[1015,324],[1378,324],[248,646],[650,647],[1030,646],[1400,646],[247,930],[646,930],[1018,930],[1382,930]];
const frames=anchors.map((anchor,i)=>({name:frameNames[i],rect:[(i%4)*384,i<4?0:i<8?341:683,384,i>=4&&i<8?342:341],anchor,factor:1,asset:atlas}));
const peckFactor=0.5420792079207921,peckAnchors=[[300,421],[808,421],[1316,421],[305,918],[815,918],[1320,918]];
peckAnchors.forEach((anchor,i)=>frames.push({name:['peck-ready','peck-lower','peck-near','peck-touch','peck-rise','peck-recover'][i],rect:[(i%3)*512,i<3?0:512,512,512],anchor,factor:peckFactor,asset:peckAtlas}));
const size=.11,approach=2.35,landing=.24,takeoff=.20,departure=2.2,brakeDuration=.55;
const configs=[{id:'left',name:'左鳥',direction:1,perch:{x:359,y:388},inbound:[[-80,240],[70,285],[285,387],[359,388]],outbound:[[360.5,385],[400,345],[690,195],[1040,150]],peckTilt:-12},{id:'right',name:'右鳥',direction:-1,perch:{x:530,y:347},inbound:[[1020,225],[850,235],[620,346],[530,347]],outbound:[[528.5,344],[490,303],[200,200],[-100,160]],peckTilt:-23}];
const flapSequence=[0,1,2,3,4,3,2,5,6,7],peckSequence=[12,13,14,15,14,16,17];
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function random(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let n=Math.imul(seed^seed>>>15,1|seed);n^=n+Math.imul(n^n>>>7,61|n);return ((n^n>>>14)>>>0)/4294967296;};}
function visitStream(seed,id='left'){
 const stream=(seed^(id==='right'?0x85EBCA6B:0))>>>0,next=random(stream);let end=0,index=0;
 return ()=>{const i=index++;
  const wait=20+next()*25,start=end+wait,rest=4+next()*4,perchStart=start+approach+landing,leave=perchStart+rest,action=random((stream^Math.imul(i+1,0x9E3779B9)^0xA341316C)>>>0),pecks=[];
  let offset=.8+action()*1.1;
  while(offset+.48<rest-.4){const count=action()<.32?2:1,cycle=.36,duration=count*cycle+(count-1)*.10;if(offset+duration>rest-.35)break;pecks.push({start:perchStart+offset,cycle,count,duration});offset+=duration+1.0+action()*1.8;}
  end=leave+takeoff+departure;return {index:i,wait,start,rest,perchStart,leave,end,pecks};
 };
}
function curve(points,u){const q=1-u;return {x:q*q*q*points[0][0]+3*q*q*u*points[1][0]+3*q*u*u*points[2][0]+u*u*u*points[3][0],y:q*q*q*points[0][1]+3*q*q*u*points[1][1]+3*q*u*u*points[2][1]+u*u*u*points[3][1]};}
// Arc-length lookup avoids easing a variable-length curve as though parameter u were distance.
function arc(points){const table=[{u:0,d:0}],steps=200;let previous=curve(points,0),length=0;for(let i=1;i<=steps;i++){const u=i/steps,p=curve(points,u);length+=Math.hypot(p.x-previous.x,p.y-previous.y);table.push({u,d:length});previous=p;}return {length,at(progress){const d=clamp(progress)*length;let i=1;while(i<table.length-1&&table[i].d<d)i++;const a=table[i-1],b=table[i],k=(d-a.d)/(b.d-a.d||1);return curve(points,a.u+(b.u-a.u)*k);}};}

configs.forEach(c=>{c.arrivalArc=arc(c.inbound);c.exitArc=arc(c.outbound);});
function create(seed=281028){
 const streams=Object.fromEntries(configs.map(c=>[c.id,visitStream(seed,c.id)])),visitsByBird=Object.fromEntries(configs.map(c=>[c.id,[streams[c.id]()]]));
 function visitAt(t,id='left'){const visits=visitsByBird[id];while(t>=visits.at(-1).end)visits.push(streams[id]());while(visits.length>2&&t>=visits[1].end)visits.shift();return visits.find(v=>t<v.end)||visits.at(-1);}
function arrivalProgress(t){const steady=approach-brakeDuration,denom=approach-brakeDuration/2;if(t<=steady)return t/denom;const q=Math.min(brakeDuration,t-steady);return (steady+q-q*q/(2*brakeDuration))/denom;}
function flap(t){return flapSequence[Math.floor(((t*4.8)%1+1)%1*flapSequence.length)%flapSequence.length];}
function poseAt(t,id='left'){
 const c=configs.find(c=>c.id===id),v=visitAt(t,id),elapsed=t-v.start;let p={x:c.perch.x,y:c.perch.y,direction:c.direction,angle:0,visible:true,stage:'perch',frame:11,shadow:0,visit:v.index,occlude:false,bird:id};
 if(elapsed<0)return {...p,visible:false,stage:'waiting',remaining:-elapsed};
 if(t>=v.end)return {...p,visible:false,stage:'waiting',remaining:0};
 if(elapsed<approach){const brake=clamp((elapsed-(approach-brakeDuration))/brakeDuration);return {...p,...c.arrivalArc.at(arrivalProgress(elapsed)),stage:'approach',frame:elapsed>approach-.15?8:flap(elapsed),angle:-6*c.direction*Math.sin(brake*Math.PI),occlude:true};}
 if(elapsed<approach+landing){const u=(elapsed-approach)/landing;return {...p,stage:'landing',frame:u<.3?9:u<.72?10:11,shadow:.18};}
 if(t<v.leave){
  const event=v.pecks.find(e=>t>=e.start&&t<e.start+e.duration);
  if(event){const local=t-event.start,period=event.cycle+.10,cycleIndex=Math.floor(local/period),phase=local-cycleIndex*period;if(phase<event.cycle){const u=phase/event.cycle;return {...p,stage:'peck',frame:peckSequence[Math.min(peckSequence.length-1,Math.floor(u*peckSequence.length))],angle:c.peckTilt*Math.sin(u*Math.PI),shadow:.18,peckPhase:u};}}
  return {...p,angle:.18*c.direction*Math.sin((t-v.perchStart)*1.8),shadow:.18};
 }
 if(t<v.leave+takeoff){const u=(t-v.leave)/takeoff,lift=smooth((u-.5)/.5);return {...p,stage:'takeoff',frame:u<.35?11:u<.6?10:u<.82?9:8,x:c.perch.x+c.direction*1.5*lift,y:c.perch.y-3*lift,shadow:.18*(1-lift)};}
 const elapsedDeparture=t-v.leave-takeoff,u=clamp(elapsedDeparture/departure),accel=.25,progress=elapsedDeparture<accel?elapsedDeparture*elapsedDeparture/(2*accel*(departure-accel/2)):(elapsedDeparture-accel/2)/(departure-accel/2);
 return {...p,...c.exitArc.at(progress),stage:'departure',frame:flap(elapsedDeparture),angle:-3*c.direction*Math.sin(Math.PI*u),occlude:true};
}
 return {poseAt,storage:()=>({retainedVisits:Object.fromEntries(configs.map(c=>[c.id,visitsByBird[c.id].length]))})};
}
function schedule(seed,id='left',count=20){const next=visitStream(seed,id);return Array.from({length:count},()=>next());}
globalThis.BirdDynamics={create,schedule,frames,configs,size,timings:{approach,landing,takeoff,departure}};
})();
