/* Wind / feather gathering candidate. Reuses approved art; no game logic. */
(()=>{'use strict';
const W=1100,H=600,CX=550,CY=310;
const windOnly=new URLSearchParams(location.search).has('windOnly');
const controlled=new URLSearchParams(location.search).has('controlled');
const runtime=new URLSearchParams(location.search).has('runtime');
const windOriginal=new URLSearchParams(location.search).has('windOriginal');
const acceleratedWind=windOnly&&(!windOriginal||new URLSearchParams(location.search).has('accelerate'));
const SPEED_RATIO=windOriginal?1.5:1.2;
// Integrate each 400ms speed step: positions remain continuous at step boundaries.
function motionAt(ms){if(!acceleratedWind)return ms;const step=Math.floor(ms/400),speed=SPEED_RATIO**step;return 400*(speed-1)/(SPEED_RATIO-1)+(ms-step*400)*speed;}
function playbackAt(ms){if(!acceleratedWind)return ms;let elapsed=0,speed=1;while(ms>400*speed){ms-=400*speed;elapsed+=400;speed*=SPEED_RATIO;}return elapsed+ms/speed;}
const windCocoon=windOnly&&new URLSearchParams(location.search).has('cocoonIn');
const COCOON_START=1100,COCOON_END=1500;
const cohesiveWind=windCocoon&&!new URLSearchParams(location.search).has('transitionOriginal');
const horizontalWind=cohesiveWind&&!new URLSearchParams(location.search).has('freeWind');
const expandedHorizontal=horizontalWind&&!new URLSearchParams(location.search).has('horizontalPrevious');
const WIND_SHELL_SCALE=new URLSearchParams(location.search).has('largeWind')?1:.67;
const WIND_TO_COCOON_RATIO=new URLSearchParams(location.search).has('equalWind')?1:1.5;
const followCocoon=cohesiveWind&&new URLSearchParams(location.search).has('followWind')&&!new URLSearchParams(location.search).has('fixedWind');
const outwardWind=cohesiveWind&&!new URLSearchParams(location.search).has('windFade');
const gentleScatter=new URLSearchParams(location.search).has('gentleScatter');
const roundScatter=expandedHorizontal&&!gentleScatter&&!new URLSearchParams(location.search).has('scatterTall');
const SCATTER_START=1500,SCATTER_END=gentleScatter?1950:roundScatter?1900:1800;
const SCATTER_MOTION_SCALE=roundScatter?250/(SCATTER_END-SCATTER_START):1;
const DURATION=windCocoon?Math.max(playbackAt(3600),outwardWind?SCATTER_END:COCOON_END):playbackAt(3600);
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const q=canvas.getContext('2d');
const views=[document.getElementById('large'),document.getElementById('mobile')];
let windOnlyPass=false;
let ready=false,time=0,playing=!controlled&&!matchMedia('(prefers-reduced-motion: reduce)').matches,last=performance.now(),raf=0,cocoon,sprites=[],renderCount=0;
const hash=(n,k)=>{let a=(n+37)^Math.imul(k+101,0x9e3779b9);a=Math.imul(a^(a>>>16),0x85ebca6b);a=Math.imul(a^(a>>>13),0xc2b2ae35);return((a^(a>>>16))>>>0)/4294967296;};
const feathers=Array.from({length:48},(_,n)=>{
 const group=n%4,near=group===0,far=group===3,wave=n<12?0:n<36?1:2,birth=[60,300,690][wave]+hash(n,0)*[300,610,320][wave];
 const theta=hash(n,1)*Math.PI*2,radius=90+hash(n,2)*235,latitude=Math.acos(1-2*hash(n,3)),longitude=hash(n,4)*Math.PI*2;
 return{id:n,birth,phase:hash(n,5)*6.28,length:near?88+hash(n,6)*44:far?54+hash(n,6)*28:64+hash(n,6)*40,variant:n%3,
  start:[Math.cos(theta)*radius,(hash(n,7)-.5)*(near?105:150),Math.sin(theta)*radius],
  target:[Math.sin(latitude)*Math.cos(longitude)*49,Math.cos(latitude)*57,Math.sin(latitude)*Math.sin(longitude)*43],
  capture:1780+hash(n,8)*350,settleEnd:2460+hash(n,9)*350,settledLength:70+hash(n,10)*18,spin:.8+hash(n,11)*.9,response:1.4+hash(n,12)*1.6};
});
function cocoonAt(ms){
 if(!windCocoon)return{alpha:0,scale:0};
 if(!cohesiveWind){const a=smooth(COCOON_START,COCOON_END,ms);return{alpha:a,scale:a};}
 const u=clamp((ms-COCOON_START)/(COCOON_END-COCOON_START));
 // Fade in early; grow visibly at the start and ease into the approved size.
 return{alpha:smooth(COCOON_START,COCOON_START+130,ms),scale:1-(1-u)**3};
}
function windShellScaleAt(ms){return WIND_SHELL_SCALE*(expandedHorizontal?1.2:1)*(followCocoon?cocoonAt(ms).scale*WIND_TO_COCOON_RATIO:1);}
// Continue this offset in the wing player at the 1750ms handoff.
function cocoonFloatAt(ms){const t=Math.max(0,ms-COCOON_START);return{x:4*Math.sin(t*Math.PI*2/1600),y:-12*Math.sin(t*Math.PI*2/1100)};}
function stateAt(ms){if(windOnly){const motionTime=motionAt(ms),opacity=acceleratedWind&&!windOriginal?.2+.8*clamp(ms/(DURATION*.8)):1;return{motionTime,opacity,speedMultiplier:acceleratedWind?SPEED_RATIO**Math.floor(ms/400):1,wind:smooth(0,260,motionTime)*(1-(cohesiveWind?(outwardWind?smooth(expandedHorizontal?SCATTER_START:SCATTER_END-150,SCATTER_END,ms):smooth(1500,1660,ms)):smooth(2900,3450,motionTime)))*opacity,gather:smooth(350,2900,motionTime),cocoon:cocoonAt(ms).alpha,cocoonScale:cocoonAt(ms).scale,cocoonFloat:cocoonFloatAt(ms),windShellScale:windShellScaleAt(ms),phase:outwardWind&&ms>=SCATTER_START?(ms<SCATTER_END?'風球旋轉向外散開':'羽球留存'):motionTime<500?'氣流開始旋入':motionTime<2050?'旋風向中心持續匯入':motionTime<3150?'內圈加速・向心收束':'氣流收完・消散'};}return{wind:smooth(0,320,ms)*(1-smooth(2390,2980,ms)),gather:smooth(1540,2740,ms),cocoon:smooth(2550,3180,ms),phase:ms<400?'陣風吹入':ms<1700?'錯落翻飛・陣風捲羽':ms<2550?'吸力增強・聚成羽團':ms<3180?'羽團包覆・銜接羽球':'閉合羽球留存'};}
function project(radius,angle,height){const z=Math.sin(angle)*radius*.55,k=900/(900-z);return{x:CX+Math.cos(angle)*radius*k,y:CY+(height+z*.4)*k,z,k};}
function projectXYZ(x,y,z){const k=1350/(1350-z);return{x:CX+x*k,y:CY+(y+z*.18)*k,z,k};}
const STEP=1000/120;
function makeTrack(p){
 const track=new Float32Array((Math.ceil(DURATION/STEP)+1)*3);let [x,y,z]=p.start,vx=0,vy=0,vz=0;
 for(let i=0;i<track.length/3;i++){const ms=i*STEP,t=ms/1000;
  if(ms>p.birth){const dt=STEP/1000,gust=1+.7*Math.exp(-(((t-.85)/.24)**2))+.55*Math.exp(-(((t-1.55)/.2)**2)),omega=p.spin*gust;
   const ex=110*Math.sin(t*1.3),ez=-100*Math.cos(t*.9),dx=x-ex,dz=z-ez,eddy=Math.exp(-(dx*dx+dz*dz)/34000)*(.7+hash(p.id,13)*.5);
   const pull=.12+1.75*smooth(1500,2450,ms)+Math.max(0,Math.hypot(x,z)-300)*.022;
   const tx=-z*omega-dz*eddy+Math.sin(t*2.2+p.phase)*62-x*pull;
   const tz=x*omega+dx*eddy+Math.cos(t*1.8+p.phase)*48-z*pull;
   const altitude=(p.start[1]+Math.sin(t*.8+p.phase)*35)*(1-smooth(1600,2600,ms));
   const ty=-(y-altitude)*1.8+Math.sin(t*3.5+x*.009+p.phase)*47+Math.cos(z*.008-t*2)*18;
   const response=1-Math.exp(-p.response*dt);vx+=(tx-vx)*response;vy+=(ty-vy)*response;vz+=(tz-vz)*response;x+=vx*dt;y+=vy*dt;z+=vz*dt;}
  const a=smooth(p.capture,p.settleEnd,ms);track[i*3]=x+(p.target[0]-x)*a;track[i*3+1]=y+(p.target[1]-y)*a;track[i*3+2]=z+(p.target[2]-z)*a;
 }
 return track;
}
if(!windOnly)for(const p of feathers)p.track=makeTrack(p);
function tracked(p,ms){const u=Math.max(0,Math.min(p.track.length/3-1,ms/STEP)),i=Math.floor(u),j=Math.min(i+1,p.track.length/3-1),a=u-i;return[0,1,2].map(k=>p.track[i*3+k]*(1-a)+p.track[j*3+k]*a);}
function featherAt(p,ms){
 if(ms<p.birth||ms>=3180)return null;
 const a=projectXYZ(...tracked(p,ms)),previous=projectXYZ(...tracked(p,Math.max(p.birth,ms-12))),settle=smooth(p.capture,p.settleEnd,ms),t=(ms-p.birth)/1000;
 const flight=Math.atan2(a.y-previous.y,a.x-previous.x)+Math.PI/2;
 const tumble=p.phase+t*(1.4+hash(p.id,14)*3)+.55*Math.sin(t*(3+hash(p.id,15)*3)+p.phase);
 const shellAngle=(p.target[0]<0?-.65:.65)+(hash(p.id,17)-.5)*.5+p.target[1]/57*.2,tc=(p.capture-p.birth)/1000;
 const captureAngle=p.phase+tc*(1.4+hash(p.id,14)*3)+.55*Math.sin(tc*(3+hash(p.id,15)*3)+p.phase);
 const rest=shellAngle+Math.PI*2*Math.round((captureAngle-shellAngle)/(Math.PI*2));
 const angle=tumble*(1-settle)+rest*settle+.2*Math.sin(flight-tumble)*(1-settle);
 return{...a,p,settle,alpha:smooth(p.birth,p.birth+120,ms)*(1-smooth(2680,3180,ms)),length:(p.length+(p.settledLength-p.length)*settle)*a.k,angle,breadth:(.5+.5*Math.abs(Math.cos(t*(2.3+hash(p.id,16)*3)+p.phase)))*(1-settle)+.88*settle};
}
const windSeeds=Array.from({length:20},(_,n)=>({birth:hash(n,20)*2130,life:460+hash(n,21)*490,phase:hash(n,22)*6.28,radius:230+hash(n,23)*135,height:(hash(n,24)-.5)*135,span:.65+hash(n,25)*1.15}));
const inwardSeeds=Array.from({length:32},(_,n)=>({birth:hash(n,30)*1050,life:1380+hash(n,31)*360,trail:180+hash(n,32)*170,radius:310+hash(n,33)*110,phase:hash(n,34)*Math.PI*2,height:(hash(n,35)-.5)*90}));
function inwardPoints(ms,n,realTime){
 const seed=inwardSeeds[n],points=[];if(ms<seed.birth||(!cohesiveWind&&ms>seed.birth+seed.life+seed.trail))return points;
 const collect=cohesiveWind?smooth(800,1130,realTime)*(followCocoon?cocoonAt(realTime).alpha:1):0,shellScale=windShellScaleAt(realTime);
 for(let j=0;j<=54;j++){const u=(ms-seed.trail*(1-j/54)-seed.birth)/seed.life;if(u<0||(!cohesiveWind&&u>1))continue;
  const progress=.55*u+.45*u*u,turn=u<=1?.65*u+.95*u*u:1.6+(u-1)*2.55;
  const r=seed.radius*(1-clamp(progress)),angle=seed.phase+Math.PI*2*turn+.05*Math.sin(u*12+seed.phase);
  const p=project(r,angle,seed.height*(1-clamp(progress))+Math.sin(angle*2+seed.phase)*r*.035);
  const wrap=collect*smooth(.28,.68,u);
  if(wrap>0){
   // The incoming flow bends around a volume slightly larger than the cocoon.
   const radius=112+hash(n,36)*22,tilt=(hash(n,37)-.5)*(horizontalWind?.08:1.1),azimuth=horizontalWind?-.08+(hash(n,38)-.5)*.08:(hash(n,38)-.5)*1.3;
   const latitude=horizontalWind?-1.12+(n%7)/6*2.24+(hash(n,39)-.5)*.05+.02*Math.sin(angle*.7+seed.phase):(hash(n,39)-.5)*2.2+.1*Math.sin(angle*.7+seed.phase),orbit=radius*Math.cos(latitude);
   const x=Math.cos(angle)*orbit,y=radius*Math.sin(latitude)+Math.sin(angle)*orbit*Math.sin(tilt),z=Math.sin(angle)*orbit*Math.cos(tilt);
   // Heads release first; each seeded wind strip keeps rotating as it travels out.
   const release=SCATTER_START+hash(n,40)*(gentleScatter?55:25),rate=acceleratedWind?SPEED_RATIO**Math.floor(realTime/400):1;
   const scatterTime=SCATTER_START+(realTime-SCATTER_START)*SCATTER_MOTION_SCALE;
   const age=outwardWind?Math.max(0,(scatterTime-release-seed.trail*(1-j/54)/rate)/1000):0;
   const travel=((gentleScatter?210:650)+hash(n,41)*(gentleScatter?140:350))*(1-Math.exp(-age*2))/2;
   const shellRadius=Math.hypot(x,y,z)*shellScale,spread=travel/Math.max(1,shellRadius);
   // Let the released flow spread wider through depth, with less vertical stretch.
   const expandSide=1+spread*(roundScatter?1.12:1),expandUp=1+spread*(roundScatter?.92:1);
   const shell=projectXYZ((x*Math.cos(azimuth)-y*Math.sin(azimuth))*shellScale*expandSide,(x*Math.sin(azimuth)+y*Math.cos(azimuth))*shellScale*expandUp,z*shellScale*expandSide);
   p.x+=(shell.x-p.x)*wrap;p.y+=(shell.y-p.y)*wrap;p.z+=(shell.z-p.z)*wrap;
   p.scatter=age/((SCATTER_END-SCATTER_START)*SCATTER_MOTION_SCALE/1000);
  }
  points.push({...p,u:j/54,wrap,pulse:smooth(0,.065,u)*(1-(1-wrap)*smooth(.88,1,u))});
 }
 if(points.length){const pulse=Math.max(...points.map(p=>p.pulse));for(const p of points)p.pulse=pulse;}
 return points;
}
function windPoints(ms,n){
 const seed=windSeeds[n],age=(ms-seed.birth)/seed.life;if(age<0||age>1)return[];
 const t=ms/1000,s=stateAt(ms),points=[],phase=seed.phase+t*(2.4+hash(n,26)*2),span=seed.span,outer=seed.radius;
 const pulse=Math.sin(age*Math.PI)**.8;
 for(let j=0;j<=44;j++){const u=j/44,r=(outer*(1-u)+100*u)*(1-.73*s.gather)+Math.sin(u*14+t*3+n)*10*(1-u),a=phase+u*span;
  points.push({...project(r,a,(seed.height+Math.sin(u*5+t*2+n)*22)*(1-s.gather)),u,pulse});}
 return points;
}
function drawWind(ms,front){
 const s=stateAt(ms),split=cohesiveWind&&ms>=800,shellScale=windShellScaleAt(ms);if(s.wind<=0||(windOnly&&!front&&!split))return;q.save();q.lineCap='round';
 for(let n=0;n<(windOnly?inwardSeeds.length:windSeeds.length);n++){
  const all=windOnly?inwardPoints(s.motionTime,n,ms):windPoints(ms,n),chunks=[];let part=[];
  for(let j=0;j<all.length-1;j++){if((all[j].z>=0)===front){part.push(all[j]);if(j===all.length-2)part.push(all[j+1]);}else if(part.length){part.push(all[j]);chunks.push(part);part=[];}}
  if(part.length)chunks.push(part);
  if(windOnly&&!split){chunks.length=0;if(all.length>1)chunks.push(all);}
  for(const points of chunks){if(points.length<2)continue;
   const arcLength=points.reduce((sum,p,j)=>j?sum+Math.hypot(p.x-points[j-1].x,p.y-points[j-1].y):0,0);
   for(const scale of [1,.57,.23]){const left=[],right=[];
    for(let j=0;j<points.length;j++){const p=points[j],a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
     const band=windOnly?Math.min(n<10?15+hash(n,27)*14:4+hash(n,27)*8,arcLength*.055):9+hash(n,27)*17;
     const taper=windOnly?j/(points.length-1):p.u;
     const width=band*Math.sin(Math.PI*taper)**.7*scale*(1-.25*s.gather)*(1+(p.wrap||0)*1.5)*(1+(shellScale-1)*(p.wrap||0))*(1-.65*clamp(p.scatter||0));left.push([p.x-dy/len*width,p.y+dx/len*width]);right.push([p.x+dy/len*width,p.y-dx/len*width]);}
    q.beginPath();q.moveTo(...left[0]);for(const p of left)q.lineTo(...p);for(const p of right.reverse())q.lineTo(...p);q.closePath();
    q.globalAlpha=s.wind*points[0].pulse*(windOnly?(front?.1:.06):(front?.075:.04))*(1+(points[0].wrap||0)*.6)*(1-smooth(expandedHorizontal?0:.22,1,points[0].scatter||0));q.fillStyle='#d8e7ed';q.shadowColor=points[0].wrap?'rgba(160,184,199,.3)':'rgba(63,100,121,.16)';q.shadowBlur=(4+(points[0].wrap||0)*8)*(1+(shellScale-1)*(points[0].wrap||0));q.fill();
   }
   if(split)continue;
   q.shadowBlur=0;q.globalAlpha=s.wind*points[0].pulse*(windOnly?(front?.27:.13):(front?.2:.09));q.strokeStyle='#dbeef6';q.lineWidth=.9;q.beginPath();q.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))q.lineTo(p.x,p.y);q.stroke();
  }
 }
 q.restore();
}
function drawFeathers(items,front){
 for(const a of items){if((a.z>=0)!==front)continue;const image=sprites[a.p.variant],h=a.length,w=h*image.width/image.height;
  q.save();q.translate(a.x,a.y);q.rotate(a.angle);q.scale(a.breadth,1);q.globalAlpha=a.alpha;q.shadowColor='rgba(22,46,71,.45)';q.shadowBlur=2;q.shadowOffsetY=1;q.drawImage(image,-w/2,-h/2,w,h);q.restore();
 }
}
function cleanSprite(atlas,variant){
 const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d',{willReadFrequently:true}),cell=atlas.width/3;
 q.drawImage(atlas,variant*cell,0,cell,atlas.height,0,0,256,256);const p=q.getImageData(0,0,256,256),d=p.data,labels=new Int32Array(65536);let label=0,best=0,largest=0;
 // Retain the main feather island, including its soft fringe; discard detached specks.
 for(let n=0;n<labels.length;n++)if(!labels[n]&&d[n*4+3]>=20){const todo=[n];labels[n]=++label;let count=0;while(todo.length){const a=todo.pop(),x=a%256,y=a>>8;count++;for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const bx=x+dx,by=y+dy,b=by*256+bx;if(bx>=0&&bx<256&&by>=0&&by<256&&!labels[b]&&d[b*4+3]>=20){labels[b]=label;todo.push(b)}}}if(count>largest){largest=count;best=label}}
 const keep=new Uint8Array(65536);let x0=256,y0=256,x1=0,y1=0;
 for(let n=0;n<keep.length;n++)if(labels[n]===best){const x=n%256,y=n>>8;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const bx=x+dx,by=y+dy;if(bx>=0&&bx<256&&by>=0&&by<256)keep[by*256+bx]=1;}}
 for(let n=0;n<keep.length;n++){if(!keep[n])d[n*4+3]=0;if(d[n*4+3]>=20){const x=n%256,y=n>>8;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
 q.putImageData(p,0,0);x0=Math.max(0,x0-2);y0=Math.max(0,y0-2);x1=Math.min(255,x1+2);y1=Math.min(255,y1+2);
 const out=document.createElement('canvas');out.width=x1-x0+1;out.height=y1-y0+1;out.getContext('2d').drawImage(c,x0,y0,out.width,out.height,0,0,out.width,out.height);return out;
}
function paint(){if(runtime)return;
 for(const view of views){const r=view.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(view.width!==w||view.height!==h){view.width=w;view.height=h;}const c=view.getContext('2d'),k=Math.min(w/W,h/H);c.clearRect(0,0,w,h);c.drawImage(canvas,(w-W*k)/2,(h-H*k)/2,W*k,H*k);}
 document.getElementById('timeline').value=time;document.getElementById('phase').textContent=stateAt(time).phase;document.getElementById('clock').textContent=(time/1000).toFixed(2)+' / '+(DURATION/1000).toFixed(2)+' 秒';
}
function render(){
 if(!ready)return;q.clearRect(0,0,W,H);if(windOnly){drawWind(time,false);
  if(windCocoon&&!windOnlyPass){const a=cocoonAt(time),grow=a.scale,m=cocoonFloatAt(time);if(grow>0){q.save();q.translate(CX+m.x,CY+m.y);q.scale(grow,grow);q.globalAlpha=a.alpha;q.drawImage(cocoon,-91,-105,182,195);q.restore();}}
  drawWind(time,true);renderCount++;paint();return;}
 const s=stateAt(time),items=feathers.map(p=>featherAt(p,time)).filter(Boolean).sort((a,b)=>a.z-b.z);
 drawWind(time,false);drawFeathers(items,false);
 if(s.cocoon>0){q.save();const settle=smooth(3180,3400,time),dy=Math.sin((time-3180)/1000*2.2)*2*settle;
  q.globalAlpha=s.cocoon;q.shadowColor='rgba(215,234,244,.2)';q.shadowBlur=8*(1-smooth(2900,3180,time));q.drawImage(cocoon,459,205+dy,182,195);q.restore();}
 drawWind(time,true);drawFeathers(items,true);renderCount++;paint();
}
function pause(){playing=false;document.getElementById('play').textContent='播放';}
function play(){if(time>=DURATION)time=0;playing=true;last=performance.now();document.getElementById('play').textContent='暫停';}
function seek(ms){pause();time=Math.max(0,Math.min(DURATION,ms));render();}
function tick(now){const dt=Math.max(0,Math.min(100,now-last));last=now;if(ready&&playing&&!document.hidden){time+=dt*Number(document.getElementById('speed').value);if(time>=DURATION){if(document.getElementById('loop').checked)time%=DURATION;else{time=DURATION;pause();}}render();}raf=requestAnimationFrame(tick);}
document.getElementById('play').onclick=()=>playing?pause():play();document.getElementById('replay').onclick=()=>{time=0;render();play();};document.getElementById('timeline').oninput=e=>seek(Number(e.target.value));document.getElementById('background').onchange=e=>document.getElementById('large').dataset.bg=e.target.value;
for(const b of document.querySelectorAll('[data-seek]'))b.onclick=()=>seek(Number(b.dataset.seek));
const observer=new ResizeObserver(()=>{if(ready)paint();});views.forEach(v=>observer.observe(v));document.addEventListener('visibilitychange',()=>last=performance.now());window.addEventListener('pagehide',()=>{observer.disconnect();cancelAnimationFrame(raf);});
const load=async src=>{const image=new Image();image.src=src;await image.decode();return image;};
const cocoonFile=new URLSearchParams(location.search).get('closedEdge')==='repair'?'cocoon-clean.webp':'cocoon.webp';
const pending=windOnly?(windCocoon?Promise.all([load(cocoonFile),document.querySelector('.phone img').decode()]):document.querySelector('.phone img').decode().then(()=>[])):Promise.all([load(cocoonFile),load('../priest_wings_preview/elegant_storyboard/feather-atlas.webp'),document.querySelector('.phone img').decode()]);
document.getElementById('timeline').max=DURATION;
if(acceleratedWind)for(const b of document.querySelectorAll('[data-seek]'))b.dataset.seek=playbackAt(Number(b.dataset.seek));
if(windCocoon){const times=[700,COCOON_START,1300,outwardWind?1700:COCOON_END],labels=['旋風集中','羽球開始淡入','羽球放大中',outwardWind?'風球向外旋散':'原尺寸留存'];document.querySelectorAll('[data-seek]').forEach((b,i)=>{b.dataset.seek=times[i];b.textContent=labels[i];});}
pending.then(([ball,atlas])=>{if(!windOnly||windCocoon)cocoon=ball;if(!windOnly)sprites=[0,1,2].map(i=>cleanSprite(atlas,i));ready=true;render();last=performance.now();if(!controlled)raf=requestAnimationFrame(tick);}).catch(e=>{const p=document.getElementById('error');p.hidden=false;p.textContent=e.message;console.error(e);});
window.WindCocoonPreview={seek,renderAt:ms=>{pause();time=Math.max(0,ms);render();},renderWindAt:ms=>{windOnlyPass=true;try{seek(ms);}finally{windOnlyPass=false;}},play,pause,getState:()=>({ready,time,playing,duration:DURATION,renderCount,...stateAt(time),windOnly,featherCount:windOnly?0:48,activeFeathers:!windOnly&&ready?feathers.filter(p=>time>=p.birth&&time<3180).length:0,settledFeathers:!windOnly&&ready?feathers.filter(p=>time>=p.settleEnd&&time<3180).length:0}),png:()=>canvas.toDataURL(),drawTo:(ctx,w,h)=>{const k=Math.min(w/W,h/H);ctx.drawImage(canvas,(w-W*k)/2,(h-H*k)/2,W*k,H*k);}};
})();
