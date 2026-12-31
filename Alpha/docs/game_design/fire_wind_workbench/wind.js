// Standalone tornado candidate. Deterministic flow; no actor, images or timers.
(()=>{'use strict';
const W=1100,H=700,CX=550,BASE=590,DURATION=1550,ENTRY_END=450,SCATTER_START=1150,TAU=Math.PI*2;
// Shorten the helix axis before the uniform display scale; keep ribbon normals, thickness and flame UVs intact.
const BODY_SCALE=1.2,BODY_RADIUS=178*BODY_SCALE,BODY_HEIGHT=540/1.25,CROSSWIND_SPEED=1.25,GROUND_SPEED_SCALE=1/1.12;
const CROSSWIND_TILT_LIMIT=20*Math.PI/180;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
const hash=(n,k)=>{let a=(n+37)^Math.imul(k+101,0x9e3779b9);a=Math.imul(a^(a>>>16),0x85ebca6b);a=Math.imul(a^(a>>>13),0xc2b2ae35);return((a^(a>>>16))>>>0)/4294967296;};
function stateAt(ms){return{wind:smooth(0,260,ms)*(1-smooth(1500,1900,ms)),gather:smooth(200,800,ms),rotation:ms*.014,scatter:smooth(1500,1900,ms)};}
function newSeed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
function create({seed=newSeed(),bodyHeight=BODY_HEIGHT}={}){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const q=canvas.getContext('2d');if(!q)throw Error('Wind motion Canvas unavailable');
 let playhead=0,time=1000,scatterClock=1900,disposed=false;
 let eventSeed=seed>>>0,groundBoundsCapture=null,groundPathsCapture=null,collectFire=false,drawingFront=false,drawingWidth=0,drawingTilt=0,fireStrips=[],fireTrack=0;
 function planCrosswinds(){
  const events=[];let start=240+hash(eventSeed,71)*400;
  for(let index=0;start<DURATION;index++){
   const key=70+index*4,fullTurnLife=(340+hash(eventSeed,key+2)*60)/CROSSWIND_SPEED,life=fullTurnLife*2/3;
   if(start+life>DURATION)break;
   const nextStart=start+fullTurnLife*.5,reverse=hash(eventSeed,510+index)<.5;
   const heightFraction=1/3+hash(eventSeed,610+index)/3,centerY=BASE-bodyHeight*heightFraction;
   const tiltAngle=(hash(eventSeed,710+index)*2-1)*CROSSWIND_TILT_LIMIT,slope=Math.tan(tiltAngle);
   events.push({index,kind:hash(eventSeed,key)<.5?0:1,reverse,style:reverse?'plain-wind':'flame',heightFraction,centerY,tiltAngle,slope,start,life,end:start+life,nextStart,fullTurnLife,initialAngle:hash(eventSeed,key+3)*TAU});
   start=nextStart;
  }
  return events;
 }
 let events=planCrosswinds();
 const funnelGeometry=[];
 function ringSize(event,progress,reverse=false){
  const key=310+event.index*8+(reverse?4:0),p=progress*2,section=p<1?0:1,u=smooth(0,1,p-section);
  const a=1.3+hash(eventSeed,key+section),b=1.3+hash(eventSeed,key+section+1);
  return a+(b-a)*u;
 }
 function crosswindState(event,ms){
  const {index,kind,start,life,end,initialAngle,fullTurnLife,heightFraction,centerY,tiltAngle,slope}=event;
  const progress=clamp((ms-start)/life),active=ms>=start&&ms<end;
  const plainWind=event.reverse,size=ringSize(event,progress,plainWind),radius=BODY_RADIUS*size,spanRadians=TAU*2/3,angularDirection=plainWind?-1:1;
  const opacity=active?smooth(0,.08,progress)*(1-smooth(.85,1,progress)):0;
  return{seed:eventSeed,index,roundCount:events.length,kind:plainWind?1-kind:kind,style:event.style,plainWind,heightFraction,centerY,tiltAngle,slope,start,life,end,nextStart:event.nextStart,fullTurnLife,progress,active,
   angle:initialAngle+(plainWind?Math.PI:0)+angularDirection*spanRadians*progress,angularDirection,spanRadians,radius,bodyWidth:BODY_RADIUS*2,diameterRatio:size,opacity};
 }
 function activeCrosswindsAt(ms){return events.filter(event=>ms>=event.start&&ms<event.end).map(event=>crosswindState(event,ms));}
 function crosswindAt(ms){
  const activeRings=activeCrosswindsAt(ms),event=events.find(event=>ms<event.nextStart)||events.at(-1);
  const current=activeRings.at(-1)||crosswindState(event,ms);
  return{...current,activeRings,reverse:activeRings.find(ring=>ring.plainWind)||{active:false,opacity:0},schedule:'half-turn-random'};
 }
 function clocksAt(ms){
  // Reverse only the dispersion envelope; material keeps the body's forward flow.
  if(ms<=ENTRY_END)return{motion:1450-ENTRY_END+ms,envelope:1900-ms};
  return{motion:1450+ms-ENTRY_END,envelope:ms<SCATTER_START?1450:1500+ms-SCATTER_START};
 }
 // Material moves around and up the funnel, then leaves along rotating outward paths.
 function funnelPoint(h,angle,n,s){
  // Equal-width ends, with a smooth inward waist at half height.
  const radius=(96+82*Math.abs(2*h-1)**2.1)*BODY_SCALE,age=Math.max(0,scatterClock-1500-hash(n,7)*25);
  const spread=230*(1-Math.exp(-age*.005)),r=(radius+spread)*(1+.045*Math.sin(h*21+angle*2+n));
  // Keep the projected helix rising at its silhouette instead of curling into a bead.
  const target={x:Math.cos(angle)*r+14*Math.sin(h*3+time*.002)*h,y:BASE-bodyHeight*h+Math.sin(angle)*r*.08};
  const incomingRadius=330+hash(n,11)*115;
  const incoming={x:Math.cos(angle)*incomingRadius,y:305+(hash(n,12)-.5)*90+Math.sin(angle)*incomingRadius*.25};
  const z=Math.sin(angle),face=.04+.96*smooth(.08,.52,Math.abs(z));
  return{x:CX+incoming.x*(1-s.gather)+target.x*s.gather,y:incoming.y*(1-s.gather)+target.y*s.gather,z,h,widthScale:face};
 }
 function ribbon(points,scale,opacity,soft=false){
  if(points.length<2)return;const left=[],right=[];
  if(collectFire&&scale===1&&!soft)fireStrips.push({front:drawingFront,track:fireTrack,width:drawingWidth,tiltAngle:drawingTilt,opacity,baseY:BASE,points:points.map(p=>({x:p.x,y:p.y,coord:p.fireCoord,distance:p.fireDistance||0,lx:p.nx*p.halfWidth+(p.rimLX||0),ly:p.ny*p.halfWidth+(p.rimLY||0),rx:-p.nx*p.halfWidth+(p.rimRX||0),ry:-p.ny*p.halfWidth+(p.rimRY||0)}))});
  if(groundBoundsCapture&&scale===.25)return;
  for(const p of points){
   const w=p.halfWidth*scale,rimScale=Math.min(1,scale);
   left.push([p.x+p.nx*w+(p.rimLX||0)*rimScale,p.y+p.ny*w+(p.rimLY||0)*rimScale]);
   right.push([p.x-p.nx*w+(p.rimRX||0)*rimScale,p.y-p.ny*w+(p.rimRY||0)*rimScale]);
  }
  if(groundBoundsCapture){for(const p of [...left,...right]){groundBoundsCapture.x0=Math.min(groundBoundsCapture.x0,p[0]);groundBoundsCapture.y0=Math.min(groundBoundsCapture.y0,p[1]);groundBoundsCapture.x1=Math.max(groundBoundsCapture.x1,p[0]);groundBoundsCapture.y1=Math.max(groundBoundsCapture.y1,p[1]);}return;}
  q.globalAlpha=opacity;q.shadowBlur=soft?9:0;q.shadowColor='#ffffff';q.fillStyle='#ffffff';
  q.beginPath();q.moveTo(...left[0]);for(const p of left)q.lineTo(...p);for(const p of right.reverse())q.lineTo(...p);q.closePath();q.fill();
 }
 function splitDraw(points,width,opacity,front,tiltAngle=0){
  if(points.length<2)return;
  drawingFront=front;drawingWidth=width;drawingTilt=tiltAngle;
  if(!points.prepared){
   // Build one tapered strip before dividing depth. A depth seam is not a new tip.
   const distances=[0];
   for(let j=1;j<points.length;j++)distances.push(distances[j-1]+Math.hypot(points[j].x-points[j-1].x,points[j].y-points[j-1].y));
   const total=distances.at(-1);if(total<.01)return;
   for(let j=0;j<points.length;j++){
    const point=points[j];point.fireDistance=distances[j];point.fireCoord=point.h??distances[j]/700;
    if(point.flareHeight!==undefined){
     // An actual flared ring wall: upper radius grows as its edge rises.
     // Both sides share these offsets at the front/back depth seam.
     const taper=Math.sin(Math.PI*distances[j]/total)**.8;
     point.nx=point.flareX*taper*.5;point.ny=point.flareY*taper*.5;point.halfWidth=1;
     point.rimLX=(point.crestX||0);point.rimLY=-(point.crest||0);point.rimRX=0;point.rimRY=0;
     continue;
    }
    const p=points[j],a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    p.nx=-dy/len;p.ny=dx/len;
    const ax=p.x-a.x,ay=p.y-a.y,bx=b.x-p.x,by=b.y-p.y,la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);
    const cosine=la&&lb?Math.max(-1,Math.min(1,(ax*bx+ay*by)/(la*lb))):1;
    const sinHalf=Math.sqrt((1-cosine)/2),radius=sinHalf>.0001?(la+lb)/(4*sinHalf):Infinity;
    const u=distances[j]/total,tip=Math.min(distances[j],total-distances[j]);
    // Perspective compresses arcs at the silhouette: cap their width before they fold.
    p.halfWidth=Math.min(width*(p.widthScale??1)*Math.sin(Math.PI*u)**.8*(.8+.2*Math.sin(j*.63+time*.019)),total*.08,radius*.32,tip*.7);
    // The existing strip's upper edge rises into a crest; its lower edge stays joined.
    const leftWeight=(1-Math.tanh(p.ny*4))*.5,rightWeight=1-leftWeight;
    p.rimLX=(p.crestX||0)*leftWeight;p.rimLY=-(p.crest||0)*leftWeight;
    p.rimRX=(p.crestX||0)*rightWeight;p.rimRY=-(p.crest||0)*rightWeight;
   }
   // Opposite arms of a projected hairpin can overlap even without a local fold.
   if(points[0].widthScale!==undefined){
    for(let j=0;j<points.length;j++)for(let k=j+5;k<points.length;k++){
     if(distances[k]-distances[j]<width*3)continue;
     const dx=points[j].x-points[k].x,dy=points[j].y-points[k].y;
     if(Math.abs(dx)>width*5||Math.abs(dy)>width*5)continue;
     const cap=Math.hypot(dx,dy)*.20;
     points[j].halfWidth=Math.min(points[j].halfWidth,cap);points[k].halfWidth=Math.min(points[k].halfWidth,cap);
    }
   }
   points.prepared=true;
  }
  let part=[];
  const flush=()=>{if(part.length>1){if(width>=5)ribbon(part,2.4,opacity*.12,true);ribbon(part,1,opacity);ribbon(part,.25,opacity*.64);}part=[];};
  for(let j=0;j<points.length-1;j++){
   const a=points[j],b=points[j+1],insideA=(a.z>=0)===front,insideB=(b.z>=0)===front;
   if(insideA&&!part.length)part.push(a);
   if(insideA===insideB){if(insideB)part.push(b);continue;}
   const u=a.z/(a.z-b.z),cross={z:0};
   for(const key of ['x','y','fireDistance','fireCoord'])cross[key]=a[key]+(b[key]-a[key])*u;
   // Interpolate the offset itself so both depth pieces share the exact same edge.
   cross.nx=a.nx*a.halfWidth+(b.nx*b.halfWidth-a.nx*a.halfWidth)*u;
   cross.ny=a.ny*a.halfWidth+(b.ny*b.halfWidth-a.ny*a.halfWidth)*u;
   cross.halfWidth=1;
   for(const key of ['rimLX','rimLY','rimRX','rimRY'])cross[key]=a[key]+(b[key]-a[key])*u;
   if(insideA){part.push(cross);flush();}else part.push(cross,b);
  }
  flush();
 }
 function ground(s,front){
  for(let n=0;n<8;n++){
   if(groundPathsCapture&&n!==2&&n!==7)continue;
   const radius=(n<3?330+n*30:125+(n-3)*43)*(1+s.scatter*.23),phase=s.rotation*(n%2?1.12:.85)*GROUND_SPEED_SCALE+n*2.37,points=[];
   // Teeth are vertices of the outer wind strip, carried by that strip's phase.
   // Only one rim has teeth; the inner strips supply the continuous thicker base.
   const crests=n===2?Array.from({length:7},(_,k)=>({centre:phase+k*TAU/7+hash(eventSeed,90+k)*.14,
    height:((k%3===0?104:k%3===1?36:66)+hash(eventSeed,110+k)*(k%3===0?26:20))*(k%3===0?3:k%3===1?1:1.7),spread:.055+hash(eventSeed,130+k)*.020})):[];
   const span=n<3?4.5:3.7,samples=Array.from({length:91},(_,j)=>j/90);
   for(const crest of crests)for(const offset of [-crest.spread,-crest.spread*.4,0,crest.spread*.4,crest.spread]){
    const angle=((crest.centre+offset-phase)%TAU+TAU)%TAU;if(angle<span)samples.push(angle/span);
   }
   samples.sort((a,b)=>a-b);
   for(const u of samples){
    const a=phase+u*span,r=radius*(.85+.15*u)*(1+.025*Math.sin(a*3+n)),z=Math.sin(a);
    // A shallow ellipse reads as a frontal, ground-hugging wind sheet.
    let crest=0;
    for(const profile of crests){
     const d=Math.atan2(Math.sin(a-profile.centre),Math.cos(a-profile.centre));
     const shape=Math.max(0,1-Math.abs(d)/profile.spread)**1.55;
     crest+=profile.height*shape;
    }
    // Compress teeth at the edge-on ends; no detached projectiles or sideways sails.
    crest*=(.18+.82*Math.abs(z)**.5)*(.85+.15*z)*Math.sin(Math.PI*u)**.6;
    // The spike's local up follows the flared wall, not world vertical.
    // Keep its backward 60-degree lean within that wall's surface.
    const tipTravel=-crest*Math.sin(Math.PI/3),wallTravel=crest*Math.cos(Math.PI/3);
    const tipOut=wallTravel*Math.cos(40*Math.PI/180),tipRise=wallTravel*Math.sin(40*Math.PI/180);
    const flareHeight=(32+n*4)*2/3,flareRun=flareHeight/Math.tan(40*Math.PI/180);
    points.push({x:CX+Math.cos(a)*r,y:BASE+z*r*.07-8*Math.sin(u*Math.PI)+4*Math.sin(a*2+n),z,
     crest:tipRise-(z*tipOut+Math.cos(a)*tipTravel)*.07,crestX:Math.cos(a)*tipOut-z*tipTravel,
     ...(n<3?{flareHeight,flareX:Math.cos(a)*flareRun,flareY:z*flareRun*.07-flareHeight}:{})});
    if(groundPathsCapture)Object.assign(points[points.length-1],{u,angle:a,depth:z*r});
   }
   if(groundPathsCapture){groundPathsCapture.push({index:n,baseY:BASE,phase,span,points});continue;}
   splitDraw(points,(n<3?16:9.5)*2/3,s.wind*s.gather*(n<3?.70:.28),front);
  }
 }
 function funnel(s,front){
  // Staggered moving heads/tails prevent the impression of a fixed spiral being revealed.
  for(let n=0;n<90;n++){
   fireTrack=n;
   const points=front?funnelGeometry[n]:(funnelGeometry[n]=[]);
   if(!front){
    const lift=((time*(.00058+hash(n,1)*.00017)+hash(n,2))%1.32)-.16,trail=.11+hash(n,3)*.21;
    const twist=hash(n,4)*TAU;
    for(let j=0;j<=48;j++){
     const h=lift-trail*(1-j/48);if(h<0||h>1)continue;
     const a=s.rotation+twist+h*TAU*3.3;
     const p=funnelPoint(h,a,n,s);
     // Let material leave the crown before a clipped short U-turn becomes a cap.
     p.widthScale*=1-smooth(.86,1,h);points.push(p);
    }
   }
   const width=(n<30?6.5+hash(n,5)*6.5:1+hash(n,5)*3.4);
   const birth=hash(n,15)*400,arrive=smooth(birth,birth+180,time);
   splitDraw(points,width,s.wind*arrive*(n<30?.65:.34)*(front?1:.62),front);
  }
  // Broken crown arcs plus sparse diagonal wisps outside the central funnel.
  for(let n=0;n<10;n++){
   fireTrack=100+n;
   const points=front?funnelGeometry[90+n]:(funnelGeometry[90+n]=[]);
   if(!front){
    const h=.22+hash(n,9)*.78,angle=s.rotation*.9+n*2.1,wide=n<4?1.8:1.08;
    const span=2+hash(n,10)*1.7;
    for(let j=0;j<=70;j++){
     const u=j/70,a=angle+u*span,p=funnelPoint(h,a,n,s);
     p.x=CX+(p.x-CX)*(1+(wide-1)*s.gather*(1-.55*s.scatter));p.y+=(u-.5)*(n<4?-95:12);points.push(p);
    }
   }
   splitDraw(points,n<4?2:3,s.wind*s.gather*(n<4?.20:.34),front);
  }
 }
 function crosswind(s,front,reverse=false){
  // Start one seeded choice after the previous emission turns 180 degrees; let each finish at 240.
  for(const event of activeCrosswindsAt(playhead)){
  if(event.plainWind!==reverse||event.opacity<=0)continue;
  const n=event.kind,radius=event.radius,slope=event.slope,points=[],phase=event.angle;
  fireTrack=(reverse?300:200)+n;
   for(let j=0;j<=110;j++){
    const u=j/110,a=phase+u*event.spanRadians,x=Math.cos(a)*radius,z=Math.sin(a);
    points.push({x:CX+x,y:event.centerY+x*slope+z*radius*.10,z});
   }
   splitDraw(points,reverse?10:n?14.5:13,s.wind*event.opacity*(reverse?(front?.78:.38):(front?.62:.27)),front,event.tiltAngle);
  }
 }
 function dust(s){
  q.shadowBlur=0;
  for(let n=0;n<36;n++){
   const h=(hash(n,20)+time*.00042)%1,a=s.rotation*.65+n*2.4,p=funnelPoint(h,a,n,s),spread=1+(.2+hash(n,21)*.65)*(1-.8*s.scatter);
   q.globalAlpha=s.wind*s.gather*Math.sin(h*Math.PI)*(.15+hash(n,22)*.30);q.fillStyle='#fff';
   q.beginPath();q.ellipse(CX+(p.x-CX)*spread,p.y-10,hash(n,23)*1.3+.5,.6+hash(n,24),0,0,TAU);q.fill();
  }
 }
 function measureGround(){if(disposed)return null;groundBoundsCapture={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};try{const s={...stateAt(scatterClock),rotation:time*.014};ground(s,false);ground(s,true);const b=groundBoundsCapture;return Number.isFinite(b.x0)?{...b}:null;}finally{groundBoundsCapture=null;}}
 function paintGround(s,front,scale){if(scale===1){ground(s,front);return;}q.save();q.translate(CX,0);q.scale(scale,1);q.translate(-CX,0);ground(s,front);q.restore();}
 return{renderWindAt(ms,{ground:showGround=true,groundOnly=false,captureFire=false,groundSide=null}={}){if(disposed)return;fireStrips=[];funnelGeometry.length=0;collectFire=false;playhead=Math.max(0,Math.min(DURATION,Number(ms)||0));const clocks=clocksAt(playhead);time=clocks.motion;scatterClock=clocks.envelope;q.clearRect(0,0,W,H);const s={...stateAt(scatterClock),rotation:time*.014};if(!s.wind)return;const b=showGround?measureGround():null,extent=b?Math.max(CX-b.x0,b.x1-CX):0,groundScale=extent>0?Math.min(1,(CX-12)/extent):1;q.save();if(showGround&&groundSide!=='front')paintGround(s,false,groundScale);if(!groundOnly){collectFire=captureFire;crosswind(s,false);crosswind(s,false,true);funnel(s,false);funnel(s,true);crosswind(s,true);crosswind(s,true,true);collectFire=false;}if(showGround&&groundSide!=='back')paintGround(s,true,groundScale);if(!groundOnly)dust(s);q.restore();},
  drawTo(ctx,width,height){if(disposed)return;const k=Math.min(width/W,height/H);ctx.drawImage(canvas,(width-W*k)/2,(height-H*k)/2,W*k,H*k);},
  reset(seed=newSeed()){if(disposed)return;eventSeed=seed>>>0;events=planCrosswinds();},
  getPlan:()=>events.map(event=>({...event})),
  getFireStrips:()=>fireStrips,
  getBodyPaths(){
   if(disposed)return[];const s={...stateAt(scatterClock),rotation:time*.014};
   return [0,.72].map((phase,n)=>({baseY:BASE,points:Array.from({length:221},(_,j)=>{
    const u=j/220,angle=s.rotation+phase+u*TAU*2.6,p=funnelPoint(u,angle,n,s);
    return{...p,u,angle,depth:p.z*(160+100*Math.abs(2*u-1))};
   })}));
  },
  getGroundPaths(){if(disposed)return[];groundPathsCapture=[];try{ground({...stateAt(scatterClock),rotation:time*.014},false);return groundPathsCapture;}finally{groundPathsCapture=null;}},
  getGroundBounds:measureGround,
  getCanvas:()=>canvas,getState:()=>({time:playhead,sourceTime:time,envelopeTime:scatterClock,duration:DURATION,disposed,...stateAt(scatterClock),rotation:time*.014,crosswind:crosswindAt(playhead)}),
  destroy(){if(disposed)return;disposed=true;fireStrips=[];funnelGeometry.length=0;q.clearRect(0,0,W,H);}};
}
window.FireWindMotion={create,width:W,height:H,duration:DURATION,entryEnd:ENTRY_END,scatterStart:SCATTER_START,referenceSha256:'1085792b86343e414104aee10df85a46fe1ad539b7121242dc382dc0e1a1e2c2',shape:'tornado'};
})();
