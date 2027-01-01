/* Shared neutral-glass renderer and warrior event overlay. Visuals only; no engine RNG. */
(()=>{'use strict';
function drawMagicCircle(ctx,resolution,cx,cy,strength,angle=0){
 if(strength<=0)return;
 ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);ctx.scale(1.4,1.4);ctx.globalCompositeOperation='screen';ctx.globalAlpha=strength;
 const glow=ctx.createRadialGradient(0,0,40,0,0,137);glow.addColorStop(0,'rgba(255,24,40,.015)');glow.addColorStop(.65,'rgba(255,24,40,.10)');glow.addColorStop(.85,'rgba(255,48,60,.19)');glow.addColorStop(1,'rgba(255,24,40,0)');ctx.fillStyle=glow;ctx.fillRect(-140,-140,280,280);
 ctx.shadowColor='#ff2638';ctx.shadowBlur=9*resolution;ctx.strokeStyle='rgba(255,80,90,.94)';ctx.lineWidth=2.4;
 for(const r of [120,108]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();}
 ctx.shadowBlur=4*resolution;ctx.lineWidth=1.8;ctx.strokeStyle='rgba(255,94,102,.84)';
 ctx.save();ctx.shadowBlur=2*resolution;for(let k=0;k<2;k++)for(const radius of [88,78]){ctx.beginPath();for(let i=0;i<3;i++){const a=-Math.PI/2+k*Math.PI/3+i*Math.PI*2/3,px=Math.cos(a)*radius,py=Math.sin(a)*radius;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.stroke();}ctx.restore();
 ctx.beginPath();ctx.arc(0,0,54,0,Math.PI*2);ctx.stroke();
 for(let i=0;i<12;i++){ctx.save();ctx.rotate(i*Math.PI/6);ctx.translate(0,-96);ctx.beginPath();ctx.moveTo(-3,3);ctx.lineTo(-3,-4);ctx.lineTo(3,-1);ctx.lineTo(-3,1);if(i%2===0){ctx.moveTo(2,0);ctx.lineTo(4,4);}ctx.stroke();ctx.restore();}
 ctx.lineWidth=2.6;for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*Math.PI/2);ctx.beginPath();ctx.moveTo(0,-129);ctx.lineTo(4,-121);ctx.lineTo(0,-113);ctx.lineTo(-4,-121);ctx.closePath();ctx.stroke();ctx.restore();}
 ctx.restore();
}
function createRenderer(canvas,paintSymbol=()=>{},resolution=1,padding=0){
 const W=900,H=640,CRACK=920,GLASS_START=320,GLASS_END=680,SYMBOL_RECT=[290,145,320,320],impact=[468,300];
 const viewportWidth=W+padding*2,viewportHeight=H+padding*2;canvas.width=viewportWidth*resolution;canvas.height=viewportHeight*resolution;const ctx=canvas.getContext('2d');ctx.setTransform(resolution,0,0,resolution,padding*resolution,padding*resolution);const [sx,sy,sw,sh]=SYMBOL_RECT,pane=[[sx,sy],[sx+sw,sy],[sx+sw,sy+sh],[sx,sy+sh]];
let seed=34627;function random(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const glassLayer=document.createElement('canvas');glassLayer.width=viewportWidth*resolution;glassLayer.height=viewportHeight*resolution;const glassCtx=glassLayer.getContext('2d');glassCtx.setTransform(resolution,0,0,resolution,padding*resolution,padding*resolution);
// Eighteen long tapered wedges share one impact point and tile the entire sheet.
// Uneven boundary spacing avoids a regular wheel while keeping neighboring cracks joined.
const perimeter=[];
for(const [a,b,count] of [[pane[0],pane[1],5],[pane[1],pane[2],4],[pane[2],pane[3],5],[pane[3],pane[0],4]])for(let i=0;i<count;i++){
 const t=i===0?0:(i+(random()-.5)*.34)/count;perimeter.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
}
const shards=perimeter.map((edge,i)=>{const poly=[[...impact],edge,perimeter[(i+1)%perimeter.length]],c=poly.reduce((a,p)=>[a[0]+p[0]/3,a[1]+p[1]/3],[0,0]),dx=c[0]-impact[0],dy=c[1]-impact[1],dist=Math.hypot(dx,dy),n=Math.max(20,dist),kick=85+random()*120;
 return{poly,c,dist,vx:dx/n*kick+(random()-.5)*60,vy:dy/n*kick-45-random()*50,vz:40+random()*150,rx:(random()-.5)*7,ry:(random()-.5)*8,rz:(random()-.5)*4,shine:random(),delay:random()*.035};
});
const dust=Array.from({length:16},()=>{const a=random()*Math.PI*2,v=90+random()*160;return{vx:Math.cos(a)*v,vy:Math.sin(a)*v-55,life:.32+random()*.45,size:.6+random()*1.4};});
function path(points,context=ctx){context.beginPath();points.forEach((p,i)=>i?context.lineTo(...p):context.moveTo(...p));context.closePath();}
function drawShield(dx=0,dy=0,context=ctx){paintSymbol(context,dx,dy);}
function surface(points,alpha,time,fragment=false,shine=0,context=ctx){
 context.save();path(points,context);context.clip();
 // Flying glass does not carry a cut-out shield. Refraction belongs to the intact sheet.
 if(!fragment){context.globalAlpha=alpha*.28;drawShield(2.3,-1.6,context);context.globalAlpha=1;}
 const x=points.reduce((s,p)=>s+p[0],0)/points.length,y=points.reduce((s,p)=>s+p[1],0)/points.length;
 const tint=context.createLinearGradient(x-120,y-150,x+110,y+140);tint.addColorStop(0,`rgba(235,235,235,${alpha*.20})`);tint.addColorStop(.43,`rgba(230,230,230,${alpha*.07})`);tint.addColorStop(1,`rgba(150,150,150,${alpha*.17})`);context.fillStyle=tint;context.fillRect(-padding,-padding,viewportWidth,viewportHeight);
 const sweep=fragment?Math.sin(time*6+shine*9)*85:Math.sin(time*.8)*18,reflection=context.createLinearGradient(x-155+sweep,y-100,x+145+sweep,y+75);
 [[0,0],[.18,0],[.27,.08],[.30,.30],[.33,.10],[.44,.025],[.64,.015],[.72,.14],[.75,.015],[1,0]].forEach(([p,a])=>reflection.addColorStop(p,`rgba(250,250,250,${a*alpha*(fragment?1.3:1)})`));context.fillStyle=reflection;context.fillRect(-padding,-padding,viewportWidth,viewportHeight);
 context.restore();
 // Inset bevel gives the sheet and each flying shard a little thickness without enlarging its bounds.
 const depth=fragment?4.2:6,inner=points.map(([px,py])=>{const d=Math.hypot(px-x,py-y)||1,k=Math.max(0,1-depth/d);return[x+(px-x)*k,y+(py-y)*k];});
 const rim=context.createLinearGradient(x-90,y-120,x+90,y+120);rim.addColorStop(0,`rgba(250,250,250,${alpha*.48})`);rim.addColorStop(.45,`rgba(220,220,220,${alpha*.25})`);rim.addColorStop(1,`rgba(165,165,165,${alpha*.48})`);
 context.fillStyle=rim;for(let i=0;i<points.length;i++){const j=(i+1)%points.length;path([points[i],points[j],inner[j],inner[i]],context);context.fill();}
 path(inner,context);context.strokeStyle=`rgba(230,230,230,${alpha*.25})`;context.lineWidth=.75;context.stroke();
 path(points,context);context.strokeStyle=`rgba(225,225,225,${alpha*(fragment?.46:.30)})`;context.lineWidth=fragment?1.1:1;context.stroke();
 context.beginPath();context.moveTo(...points[0]);context.lineTo(...points[1]);context.strokeStyle=`rgba(255,255,255,${alpha*.7})`;context.lineWidth=1.4;context.stroke();
}
function formingGlass(time){
 const p=clamp((time-GLASS_START)/(GLASS_END-GLASS_START));if(p<=0)return;
 if(p>=1){surface(pane,1,time/1000);return;}
 // Reveal one fixed glass sheet from the shared magic-circle center. No image stretching.
 glassCtx.clearRect(-padding,-padding,viewportWidth,viewportHeight);surface(pane,1,time/1000,false,0,glassCtx);
 const progress=p*p*(3-2*p),radius=progress*(Math.hypot(sw/2,sh/2)+28),cx=sx+sw/2,cy=sy+sh/2;
 const mask=glassCtx.createRadialGradient(cx,cy,Math.max(0,radius-22),cx,cy,radius);mask.addColorStop(0,'rgba(255,255,255,1)');mask.addColorStop(1,'rgba(255,255,255,0)');
 glassCtx.save();glassCtx.globalCompositeOperation='destination-in';glassCtx.fillStyle=mask;glassCtx.fillRect(0,0,W,H);glassCtx.restore();
 ctx.save();ctx.globalAlpha=clamp(p*4);ctx.drawImage(glassLayer,-padding,-padding,viewportWidth,viewportHeight);ctx.restore();
}
function magicPulse(strength){drawMagicCircle(ctx,resolution,sx+sw/2,sy+sh/2,strength);}
function crackLines(time){const reach=clamp((time-CRACK)/200)*300;ctx.save();ctx.beginPath();ctx.arc(...impact,reach,0,Math.PI*2);ctx.clip();
 for(const shard of shards){path(shard.poly);ctx.strokeStyle='rgba(20,20,20,.48)';ctx.lineWidth=2.5;ctx.stroke();ctx.save();ctx.translate(-.7,-.7);path(shard.poly);ctx.strokeStyle='rgba(245,245,245,.78)';ctx.lineWidth=.95;ctx.stroke();ctx.restore();}ctx.restore();
}
function project(shard,seconds){const t=Math.max(0,seconds-shard.delay),travel=t,spinTime=Math.max(0,t-.20),spin=spinTime-.10*(1-Math.exp(-spinTime/.10)),ax=shard.rx*spin,ay=shard.ry*spin,az=shard.rz*spin;return shard.poly.map(p=>{let x=p[0]-shard.c[0],y=p[1]-shard.c[1],z=y*Math.sin(ax);y*=Math.cos(ax);const xx=x*Math.cos(ay)+z*Math.sin(ay);z=-x*Math.sin(ay)+z*Math.cos(ay);x=xx;const xr=x*Math.cos(az)-y*Math.sin(az),yr=x*Math.sin(az)+y*Math.cos(az),perspective=650/(650+z-shard.vz*t);return[shard.c[0]+shard.vx*travel+xr*perspective,shard.c[1]+shard.vy*travel+100*t*t+yr*perspective];});}
function render({clock=0,magic=0,formation=0,crack=0,burst=null,burstLife=1.1}={}){const time=clock;ctx.clearRect(-padding,-padding,viewportWidth,viewportHeight);drawShield();
 if(burst===null){formingGlass(GLASS_START+clamp(formation)*(GLASS_END-GLASS_START));magicPulse(magic);if(crack>0)crackLines(CRACK+clamp(crack)*200);}
 else{const t=burst;for(const shard of shards){const points=project(shard,t),alpha=1-clamp((t-burstLife*.29)/(burstLife*.71));if(alpha>0)surface(points,alpha,t,true,shard.shine);}
  ctx.save();ctx.globalCompositeOperation='screen';for(const p of dust){const a=1-clamp(t/p.life);if(a<=0)continue;ctx.fillStyle=`rgba(245,245,245,${a*.8})`;const x=impact[0]+p.vx*t,y=impact[1]+p.vy*t+85*t*t;ctx.fillRect(x,y,p.size,p.size*2.2);}ctx.restore();
 }
 const flash=crack>0?Math.max(0,1-crack*4):0;if(flash){const g=ctx.createRadialGradient(...impact,0,...impact,34);g.addColorStop(0,`rgba(255,255,255,${flash*.8})`);g.addColorStop(.18,`rgba(240,240,240,${flash*.3})`);g.addColorStop(1,'rgba(220,220,220,0)');ctx.fillStyle=g;ctx.fillRect(impact[0]-35,impact[1]-35,70,70);}

 // Fade pixels near the stage edge, retaining a flying shard's visible tail.
 // Do not discard the whole long shard when just its tip leaves the stage.
 ctx.save();ctx.globalCompositeOperation='destination-in';
 for(const [size,horizontal] of [[viewportWidth,true],[viewportHeight,false]]){const mask=ctx.createLinearGradient(-padding,-padding,horizontal?W+padding:-padding,horizontal?-padding:H+padding);for(const [p,a] of [[0,0],[4/size,0],[36/size,1],[1-36/size,1],[1-4/size,0],[1,0]])mask.addColorStop(p,`rgba(255,255,255,${a})`);ctx.fillStyle=mask;ctx.fillRect(-padding,-padding,viewportWidth,viewportHeight);}
 ctx.restore();
}
return{render,viewport:{width:viewportWidth,height:viewportHeight,padding},fragmentPolygons:shards.map(shard=>shard.poly.map(p=>p.slice())),sampleFragments:seconds=>shards.map(shard=>project(shard,seconds))};
}

function prepare({targets,cellFor,summonMs=600,flightBaseMs=450,fallFadeExtraMs=500,reduced=false,onEvent=()=>{}}){
 const root=document.querySelector('.game'),board=document.querySelector('.reel-frame');
 let raf=0,disposed=false,readyAt=null,formedAge=null,magicEnded=false,crackAt=null,burstAt=null,burstMs=0,burstFlightMs=0,started=performance.now(),last=started,age=0,resolveDone;
 const padding=96,viewWidth=900+padding*2,viewHeight=640+padding*2,shared=document.createElement('canvas'),renderer=createRenderer(shared,()=>{},.5,padding);
 const holds=[],done=new Promise(resolve=>{resolveDone=resolve;});
 const entries=targets.map(target=>{const node=document.createElement('canvas');node.className='warrior-glass';node.dataset.warriorTarget=target.join('-');node.setAttribute('aria-hidden','true');node.width=shared.width;node.height=shared.height;root.append(node);return{target,node,context:node.getContext('2d')};});
 function sync(){
  const layout=window.SlotSymbolLayout,game=root.getBoundingClientRect(),rootMetrics=layout?.metrics(root),width=rootMetrics?.width||root.clientWidth,height=rootMetrics?.height||root.clientHeight,unshaken=entries.some(e=>e.node.getAnimations().length),boxes=entries.map(e=>{const cell=cellFor(...e.target);return cell&&(layout?layout.rect(cell,root,{unshaken}):cell.getBoundingClientRect());});
  const m=entries.some(e=>e.node.getAnimations().length)?new DOMMatrixReadOnly(getComputedStyle(board).transform):null,dx=m?.m41||0,dy=m?.m42||0;
  entries.forEach((e,i)=>{const b=boxes[i];if(!b){e.node.hidden=true;return;}e.node.hidden=false;const k=Math.min(b.width,b.height)/320,x=layout?b.left:b.left-game.left-root.clientLeft-dx,y=layout?b.top:b.top-game.top-root.clientTop-dy;
   Object.assign(e.node.style,{left:100*(x+b.width/2-(450+padding)*k)/width+'%',top:100*(y+b.height/2-(305+padding)*k)/height+'%',width:100*viewWidth*k/width+'%',height:100*viewHeight*k/height+'%'});
  });
 }
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();for(const hold of holds)hold.resolve();holds.length=0;for(const e of entries){e.node.getAnimations().forEach(a=>a.cancel());e.node.remove();}resolveDone();}
 const observer=new ResizeObserver(sync);observer.observe(root);sync();
 function frame(now){if(disposed)return;
  age+=Math.min(80,Math.max(0,now-last));last=now;sync();
  const forming=reduced?1:Math.max(0,Math.min(1,(age/summonMs-.32)/.68)),rise=Math.max(0,Math.min(1,age/(summonMs*.25))),dt=burstAt===null?0:age-burstAt,p=burstAt===null?0:Math.max(0,Math.min(1,dt/burstMs));
  if(formedAge===null&&forming===1)formedAge=age;const magicFade=formedAge===null?1:Math.max(0,1-(age-formedAge)/150);
  let stage=forming<1?'summon':'ready',state={clock:age,magic:rise*rise*(3-2*rise)*magicFade,formation:forming};
  if(crackAt!==null){stage='crack';state={clock:age,formation:1,magic:0,crack:Math.min(1,.2+(age-crackAt)/60)};}
  if(burstAt!==null){stage='burst';if(reduced){state={clock:age,formation:1};for(const e of entries)e.node.style.opacity=String(1-p);}else{const fallStart=burstFlightMs*.29,travelMs=Math.min(burstFlightMs,dt<=fallStart?dt:fallStart+(dt-fallStart)*(burstFlightMs-fallStart)/(burstMs-fallStart));state={clock:age,formation:1,crack:1,burst:travelMs/flightBaseMs*1.1,burstLife:burstFlightMs/flightBaseMs*1.1};}}
  renderer.render(state);for(const e of entries){e.node.dataset.glassStage=stage;e.context.clearRect(0,0,e.node.width,e.node.height);e.context.drawImage(shared,0,0);}
  if(readyAt===null&&forming===1){readyAt=performance.now();onEvent('ready');}
  if(!magicEnded&&magicFade===0){magicEnded=true;onEvent('magic_end');}
  for(let i=holds.length-1;i>=0;i--)if(readyAt!==null&&performance.now()-readyAt>=holds[i].ms){holds[i].resolve();holds.splice(i,1);}
  if(burstAt!==null&&p>=1){onEvent('end');dispose();return;}
  raf=requestAnimationFrame(frame);
 }
 frame(started);
 return{nodes:entries.map(e=>e.node),done,dispose,
  hold(ms=300){if(disposed||(readyAt!==null&&performance.now()-readyAt>=ms))return Promise.resolve();return new Promise(resolve=>holds.push({ms,resolve}));},
  crack(){if(disposed||crackAt!==null)return;crackAt=age;onEvent('crack');cancelAnimationFrame(raf);frame(performance.now());},
  burst(duration=650){if(disposed||burstAt!==null)return;burstAt=age;burstFlightMs=duration;burstMs=duration+(reduced?0:fallFadeExtraMs);onEvent('burst');cancelAnimationFrame(raf);frame(performance.now());}
 };
}
// Live warrior targets use the same sigil as the historical glass preview.
function prepareMagic({targets,cellFor,summonMs,seed,reduced=false,onEvent=()=>{}}){
 const root=document.querySelector('.game'),board=document.querySelector('.reel-frame');
 const size=400,center=size/2,cell=320,resolution=.75,burstScale=2.6,rubyScale=1.7;
 const shared=document.createElement('canvas');shared.width=shared.height=size*resolution;
 const paint=shared.getContext('2d');paint.setTransform(resolution,0,0,resolution,0,0);
 const effect=window.SuperWinFX?.createSymbolBurst?.(seed,{rubyScale});
 const entries=targets.map(target=>{
  const node=document.createElement('canvas');
  node.className='warrior-transform-fx';node.dataset.warriorTarget=target.join('-');
  node.setAttribute('aria-hidden','true');node.width=node.height=shared.width;
  Object.assign(node.style,{position:'absolute',zIndex:'39',maxWidth:'none',pointerEvents:'none'});
  root.append(node);
  return{target,node,context:node.getContext('2d')};
 });
 const holds=[];
 let disposed=false,raf=0,age=0,last=performance.now(),readyAt=null,burstAt=null,burstMs=0,resolveDone;
 const done=new Promise(resolve=>{resolveDone=resolve;});
 function sync(){
  const layout=window.SlotSymbolLayout,game=root.getBoundingClientRect(),rootMetrics=layout?.metrics(root),width=rootMetrics?.width||root.clientWidth,height=rootMetrics?.height||root.clientHeight,unshaken=entries.some(e=>e.node.getAnimations().length),boxes=entries.map(e=>{const cell=cellFor(...e.target);return cell&&(layout?layout.rect(cell,root,{unshaken}):cell.getBoundingClientRect());});
  const matrix=entries.some(e=>e.node.getAnimations().length)?new DOMMatrixReadOnly(getComputedStyle(board).transform):null;
  entries.forEach((e,i)=>{
   const box=boxes[i];e.node.hidden=!box;if(!box)return;
   const k=Math.min(box.width,box.height)/cell*(burstAt===null?1:burstScale),x=layout?box.left:box.left-game.left-root.clientLeft-(matrix?.m41||0),y=layout?box.top:box.top-game.top-root.clientTop-(matrix?.m42||0);
   Object.assign(e.node.style,{left:100*(x+box.width/2-center*k)/width+'%',
    top:100*(y+box.height/2-center*k)/height+'%',
    width:100*size*k/width+'%',height:100*size*k/height+'%'});
  });
 }
 const observer=new ResizeObserver(sync);observer.observe(root);
 function dispose(){
  if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();
  for(const {resolve} of holds.splice(0))resolve();
  for(const {node} of entries){node.getAnimations().forEach(a=>a.cancel());node.remove();}
  resolveDone();
 }
 function render(now){
  if(disposed)return;
  age+=Math.min(80,Math.max(0,now-last));last=now;
  if(readyAt===null&&(reduced||age>=summonMs)){readyAt=now;onEvent('magic_ready');}
  for(let i=holds.length-1;i>=0;i--)if(readyAt!==null&&now-readyAt>=holds[i].ms)holds.splice(i,1)[0].resolve();
  sync();paint.clearRect(0,0,size,size);
  const stage=burstAt===null?'magic':'burst';
  if(stage==='magic'){
   const rise=reduced?1:Math.min(1,age/(summonMs*.25));
   drawMagicCircle(paint,resolution,center,center,rise*rise*(3-2*rise),reduced?0:age*.00028);
  }else{
   const elapsed=age-burstAt;
   if(elapsed>=burstMs){onEvent('burst_end');dispose();return;}
   const progress=elapsed/burstMs;
   const easedProgress=reduced?progress:progress*(.35+.65*progress);
   effect?.render(paint,center,center,cell,easedProgress*effect.duration,reduced);
  }
  for(const {node,context} of entries){
   node.dataset.warriorStage=stage;
   context.clearRect(0,0,node.width,node.height);context.drawImage(shared,0,0);
  }
  raf=requestAnimationFrame(render);
 }
 render(last);
 return{nodes:entries.map(e=>e.node),done,dispose,
  hold(ms){
   if(disposed||(readyAt!==null&&performance.now()-readyAt>=ms))return Promise.resolve();
   return new Promise(resolve=>holds.push({ms,resolve}));
  },
  burst(duration){
   if(disposed||burstAt!==null)return;
   burstAt=age;burstMs=duration;
   for(const {node} of entries)node.style.zIndex='42';
   onEvent('magic_end');onEvent('burst_start');
   cancelAnimationFrame(raf);render(performance.now());
  }};
}
window.WarriorGlassFX={createRenderer,prepare,prepareMagic};
})();
