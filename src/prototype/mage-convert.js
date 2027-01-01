/* Mage conversion presentation only. Internal engine event: SKILL_CONVERT (cleric). */
(()=>{'use strict';
const MATERIAL='./assets/images/mage-convert/storm-weave.webp',LIGHTNING='./assets/images/mage-convert/lightning-atlas.webp';
const EXTRA_FILES=Object.freeze({preflashC:'./assets/images/mage-convert/preflash-c.webp',preflashD:'./assets/images/mage-convert/preflash-d.webp',mainB:'./assets/images/mage-convert/main-alternate.webp',mainC:'./assets/images/mage-convert/main-third.webp',curveB:'./assets/images/mage-convert/curve-alternate.webp'});
const BOLT_POOLS=Object.freeze({preflash:Object.freeze([0,2,'preflashC','preflashD']),main:Object.freeze([10,'mainB','mainC']),curve:Object.freeze([12,'curveB'])});
const FLOW=Object.freeze({summon:420,flash1:780,flash2:980,flashDuration:50,hit:1270,impact:1320,fadeEnd:1740,residualEnd:1870,end:2400});
const HIT_HEIGHT=.9,RESIDUAL_SCALE=.66,RING_FINAL_SCALE=.9,CURVE_START_MIN=-20,CURVE_START_MAX=300,CURVE_START_GAP=35;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const ATLAS={"version":1,"frameSize":512,"columns":4,"width":2048,"height":1024,"frames":{"0":{"rect":[0,0,512,512],"bounds":{"left":88,"top":0,"right":325,"bottom":402},"tipX":260.6774193548387,"tipY":399},"2":{"rect":[512,0,512,512],"bounds":{"left":180,"top":0,"right":358,"bottom":424},"tipX":262.74673507462677,"tipY":417},"10":{"rect":[1024,0,512,512],"bounds":{"left":96,"top":0,"right":302,"bottom":438},"tipX":278.83897243107776,"tipY":434},"12":{"rect":[1536,0,512,512],"bounds":{"left":129,"top":0,"right":395,"bottom":453},"tipX":241.70490423068847,"tipY":442},"14":{"rect":[0,512,512,512],"bounds":{"left":151,"top":0,"right":418,"bottom":454},"tipX":230.27229970807647,"tipY":441},"16":{"rect":[512,512,512,512],"bounds":{"left":154,"top":0,"right":417,"bottom":450},"tipX":279.608150242912,"tipY":439},"18":{"rect":[1024,512,512,512],"bounds":{"left":151,"top":101,"right":413,"bottom":450},"tipX":262.9012498891941,"tipY":438}},"placement":{"anchorX":278.83897243107776,"anchorY":434,"top":0},"reference":{"frames":20,"durationMs":1900,"usedFrames":[0,2,10,12,14,16,18]}};

function createRingPainter(material){
 const W=640,H=640,CX=320,CY=320,R=224,PERIOD=6000,TAU=Math.PI*2,CAMERA=950,DPR=.5,effectAlpha=1;
 // Both passes share the decoded ribbon tile and scratch canvases. Each caller
 // composites the returned layers synchronously before the next paint.
 const makePlanes=values=>values.map(([tilt,roll,size])=>({tilt:tilt*Math.PI/180,roll:roll*Math.PI/180,size}));
 const targetPlanes=makePlanes([[55,63,1],[73,-25,1.04]]),wildPlanes=makePlanes([[77,72.6,1],[75.6,-31.2,1.063]]);
 const targetEdges=[-21,-16.5,16.5,21],wildEdges=targetEdges.map(h=>h/2);
 let diagonal=false,planes=targetPlanes,ribbonHalf=21;
 let yawSin=0,yawCos=1,ctx,activeRibbonTile;
 const back=document.createElement('canvas'),front=document.createElement('canvas');for(const c of [back,front]){c.width=320;c.height=320;}
function project(theta,radius,ring,height=0){
 const {tilt,roll,size}=planes[ring];
 radius*=size;
 // Measure depth at the ribbon centre so both edges and the texture widen together.
 if(diagonal && ring===1){
  const x=Math.cos(theta)*Math.cos(roll)-Math.sin(theta)*Math.cos(tilt)*Math.sin(roll);
  const depth=Math.max(0,Math.sin(theta)*Math.sin(tilt)*yawCos-x*yawSin);
  height*=1+.416*depth*depth*(3-2*depth);
 }
 const u=Math.cos(theta)*radius,v=Math.sin(theta)*radius*Math.cos(tilt)-height*Math.sin(tilt),z=Math.sin(theta)*radius*Math.sin(tilt)+height*Math.cos(tilt),x=u*Math.cos(roll)-v*Math.sin(roll),y=u*Math.sin(roll)+v*Math.cos(roll),yawX=x*yawCos+z*yawSin,yawZ=-x*yawSin+z*yawCos,f=CAMERA/(CAMERA-yawZ);return{x:CX+yawX*f,y:CY+y*f,z:yawZ};}

function prepareRibbonTexture(img){
 // Cache a small repeating strip. Crossfade its first/last 6% at runtime only.
 const raw=document.createElement('canvas');raw.width=1024;raw.height=Math.round(1024*img.naturalHeight/img.naturalWidth);const rawContext=raw.getContext('2d');rawContext.filter='brightness(1.4)';rawContext.drawImage(img,0,0,raw.width,raw.height);rawContext.filter='none';
 const overlap=Math.round(raw.width*.06),tile=document.createElement('canvas');tile.width=raw.width-overlap;tile.height=raw.height;const c=tile.getContext('2d');c.drawImage(raw,0,0,tile.width,tile.height,0,0,tile.width,tile.height);c.clearRect(0,0,overlap,tile.height);
 for(const tail of [true,false]){const part=document.createElement('canvas');part.width=overlap;part.height=tile.height;const p=part.getContext('2d');p.drawImage(raw,tail?tile.width:0,0,overlap,tile.height,0,0,overlap,tile.height);p.globalCompositeOperation='destination-in';const g=p.createLinearGradient(0,0,overlap,0);g.addColorStop(0,tail?'#fff':'#fff0');g.addColorStop(1,tail?'#fff0':'#fff');p.fillStyle=g;p.fillRect(0,0,overlap,tile.height);c.globalCompositeOperation='lighter';c.drawImage(part,0,0);}
 // Repeat the neighboring texels in a gutter so every cropped patch can sample
 // past its own edge instead of blending that edge with transparent pixels.
 const padded=document.createElement('canvas');padded.repeatWidth=tile.width;padded.gutter=3;padded.width=tile.width+6;padded.height=tile.height;const pc=padded.getContext('2d');pc.drawImage(tile,3,0);pc.drawImage(tile,tile.width-3,0,3,tile.height,0,0,3,tile.height);pc.drawImage(tile,0,0,3,tile.height,tile.width+3,0,3,tile.height);return padded;
}
function ribbonTextureFaces(t,ring,add){const steps=128,repeats=8,offset=(ring===0?1:-1)*t/PERIOD*TAU+ring*.13;
 for(let i=0;i<steps;i++){const a=i/steps*TAU,b=(i+1)/steps*TAU,du=repeats/steps,u=((a-offset)/TAU*repeats%1+1)%1;
  const face=(start,end,u0,u1)=>add([project(start,R,ring,ribbonHalf),project(end,R,ring,ribbonHalf),project(end,R,ring,-ribbonHalf),project(start,R,ring,-ribbonHalf)],'texture',true,{u0,u1});
  if(u+du>1+1e-9){const mid=a+(b-a)*(1-u)/du;face(a,mid,u,1);face(mid,b,0,u+du-1);}else face(a,b,u,Math.min(1,u+du));
 }
}
function textureTriangle(src,dst,x0,sw){const [s0,s1,s2]=src,[d0,d1,d2]=dst,ux=s1[0]-s0[0],uy=s1[1]-s0[1],vx=s2[0]-s0[0],vy=s2[1]-s0[1],det=ux*vy-vx*uy;if(Math.abs(det)<1e-7)return;const dx=d1.x-d0.x,dy=d1.y-d0.y,ex=d2.x-d0.x,ey=d2.y-d0.y,a=(dx*vy-ex*uy)/det,b=(dy*vy-ey*uy)/det,c=(ex*ux-dx*vx)/det,d=(ey*ux-dy*vx)/det;
 ctx.save();ctx.beginPath();const mx=(d0.x+d1.x+d2.x)/3,my=(d0.y+d1.y+d2.y)/3;[d0,d1,d2].forEach((p,i)=>{const vx=p.x-mx,vy=p.y-my,k=1+.25/Math.max(.1,Math.hypot(vx,vy));i?ctx.lineTo(mx+vx*k,my+vy*k):ctx.moveTo(mx+vx*k,my+vy*k);});ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,d0.x-a*s0[0]-c*s0[1],d0.y-b*s0[0]-d*s0[1]);ctx.drawImage(activeRibbonTile,x0,0,sw+6,activeRibbonTile.height,-3,0,sw+6,activeRibbonTile.height);ctx.restore();}
function drawRibbonTextureLayer(parts,front){ctx.save();ctx.globalAlpha=(front?.96:.53)*effectAlpha;
 for(const p of parts){if(p.kind!=='texture'||(p.z>=0)!==front)continue;const [a,b,c,d]=p.points,x0=p.u0*activeRibbonTile.repeatWidth,sw=(p.u1-p.u0)*activeRibbonTile.repeatWidth,h=activeRibbonTile.height;if(sw<1e-5)continue;textureTriangle([[0,0],[sw,0],[sw,h]],[a,b,c],x0,sw);textureTriangle([[0,0],[sw,h],[0,h]],[a,c,d],x0,sw);}
 ctx.restore();}

 activeRibbonTile=prepareRibbonTexture(material);
 function path(points,closed){points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));if(closed)ctx.closePath();}
 function render(t,wild=false){
  diagonal=wild;planes=wild?wildPlanes:targetPlanes;
  const edges=wild?wildEdges:targetEdges;
  ribbonHalf=edges[3];
  const yaw=Math.sin((diagonal?t-210:t)/PERIOD*TAU)*(diagonal?9:32)*Math.PI/180;yawSin=Math.sin(yaw);yawCos=Math.cos(yaw);
  const parts=[],add=(points,kind,closed=false,extra={})=>parts.push({points,kind,closed,...extra,z:points.reduce((sum,p)=>sum+p.z,0)/points.length});
  for(let ring=0;ring<2;ring++){ribbonTextureFaces(t,ring,add);for(let i=0;i<64;i++)for(const h of edges)add([project(i/64*TAU,R,ring,h),project((i+1)/64*TAU,R,ring,h)],'edge');}
  parts.sort((a,b)=>a.z-b.z);
  for(const [canvas,isFront] of [[back,false],[front,true]]){ctx=canvas.getContext('2d');ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);drawRibbonTextureLayer(parts,isFront);ctx.save();ctx.globalCompositeOperation='screen';ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();for(const p of parts)if(p.kind==='edge'&&(p.z>=0)===isFront)path(p.points,false);
   for(const [width,color,alpha,blur] of [[4.5,'#1ba9ff',.16,10],[1.05,'#8dffff',isFront?.52:.23,3]]){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.shadowColor=color;ctx.shadowBlur=blur*DPR;ctx.stroke();}ctx.restore();
  }return{back,front};
 }
 return{render};
}
function loadImage(src){const img=new Image();img.src=src;return img.decode().then(()=>img);}
// Keep the incoming upper section at its original origin. Compress only the
// lower discharge around the shared hit anchor; cache once, never per target/frame.
function prepareResidualFrames(atlas,indices=[12,14,16,18],definitions=ATLAS.frames){
 const anchor=ATLAS.placement,fadeAt=y=>smooth((y-96)/160),mapY=y=>y+(anchor.anchorY-y)*(1-RESIDUAL_SCALE)*fadeAt(y);
 const inverse=y=>{let lo=0,hi=512;for(let n=0;n<18;n++){const mid=(lo+hi)/2;if(mapY(mid)<y)lo=mid;else hi=mid;}return(lo+hi)/2;};
 const rows=[];for(let y=0;y<Math.ceil(mapY(512));y++){const from=inverse(y),to=inverse(Math.min(y+1,mapY(512))),scale=1-(1-RESIDUAL_SCALE)*fadeAt((from+to)/2);rows.push({y,from,height:to-from,scale});}
 const frames={};for(const frame of indices){const [sx,sy]=definitions[frame].rect,c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
  // Full-width destination scanlines meet exactly, avoiding cropped-strip seams.
  for(const row of rows)ctx.drawImage(atlas,sx,sy+row.from,512,row.height,anchor.anchorX*(1-row.scale),row.y,512*row.scale,1);
  frames[frame]=c;
 }return frames;
}
// Alpha bounds of the incoming rows, not the full sprite rectangle.
function readTopProfile(image,rect=null){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');if(rect)ctx.drawImage(image,...rect,0,0,512,512);else ctx.drawImage(image,0,0);const p=ctx.getImageData(0,0,512,128).data,rows=[];for(let y=0;y<128;y++){let left=512,right=-1;for(let x=0;x<512;x++)if(p[(y*512+x)*4+3]>8){left=Math.min(left,x);right=Math.max(right,x);}rows.push(right<0?null:[left,right+1]);}return rows;}
function describeVariant(image,key){
 const isMain=key==='mainB'||key==='mainC';
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,512,512);const pixels=ctx.getImageData(0,0,512,512).data;
 let left=512,right=-1,top=512,bottom=-1,tipY=-1;
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){const i=(y*512+x)*4;if(pixels[i+3]>8){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}if(isMain&&y>=330&&y<480&&pixels[i+3]>64&&pixels[i]>130&&pixels[i+1]>180)tipY=y;}
 if(right<left)throw Error('Empty lightning variant: '+key);
 const data={image:canvas,rect:[0,0,512,512],bounds:{left,right,top,bottom},anchorX:ATLAS.placement.anchorX,anchorY:ATLAS.placement.anchorY,facing:-1};
 if(isMain){if(tipY<0)throw Error('Missing main lightning hit anchor');let sum=0,count=0;for(let y=tipY-3;y<=tipY;y++)for(let x=0;x<512;x++){const i=(y*512+x)*4;if(pixels[i+3]>64&&pixels[i]>130&&pixels[i+1]>180){sum+=x;count++;}}data.anchorX=sum/count;data.anchorY=tipY;data.facing=1;}
 return data;
}
let painter;
const ready=Promise.all([loadImage(MATERIAL),loadImage(LIGHTNING),...Object.values(EXTRA_FILES).map(loadImage)]).then(([material,lightning,...images])=>{
 painter=createRingPainter(material);const variants=Object.fromEntries(Object.keys(EXTRA_FILES).map((key,i)=>[key,describeVariant(images[i],key)]));
 variants.curveB.image=prepareResidualFrames(variants.curveB.image,['curveB'],{curveB:variants.curveB}).curveB;
 const residuals=prepareResidualFrames(lightning),topProfiles={};for(const frame of Object.keys(ATLAS.frames))topProfiles[frame]=readTopProfile(residuals[frame]||lightning,residuals[frame]?null:ATLAS.frames[frame].rect);for(const variant of Object.values(variants))variant.topProfile=readTopProfile(variant.image);return{lightning,residuals,variants,topProfiles};
}).catch(error=>{console.warn('Mage conversion artwork unavailable',error);return null;});
function lightningState(t){for(const [start,index,frame] of [[780,1,0],[980,2,2]])if(t>=start&&t<start+50)return{phase:'charge-'+index,frame};if(t>=1270&&t<1320)return{phase:'strike',frame:10};if(t>=1320&&t<1370)return{phase:'impact-flash',frame:11};for(const [a,b,frame,phase] of [[1370,1420,12,'discharge-1'],[1470,1520,14,'discharge-2'],[1620,1670,16,'fragments-1'],[1820,1870,18,'fragments-2']])if(t>=a&&t<b)return{phase,frame};return{phase:'off',frame:null};}
function privateRandom(seed){let n=seed>>>0;return()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296;};}
// Each target owns an independent, repeatable art selection for the whole cast.
function chooseLightning(seed){const random=privateRandom(((seed>>>0)^0x6d2b79f5)>>>0||1),pick=pool=>pool[Math.floor(random()*pool.length)];return{preflashes:[pick(BOLT_POOLS.preflash),pick(BOLT_POOLS.preflash)],main:pick(BOLT_POOLS.main),curve:pick(BOLT_POOLS.curve),mirrors:{preflashes:[random()<.5?-1:1,random()<.5?-1:1],main:random()<.5?-1:1,curve:random()<.5?-1:1},curveStartY:CURVE_START_MIN+Math.floor(random()*(CURVE_START_MAX-CURVE_START_MIN+1))};}
// Avalanche the coordinate seed so binary choices are not locked together by
// the linear XOR generator (same/different pairs must vary between casts).
function chooseTargetLightning(seed,col,row){let n=(seed^Math.imul(col+1,0x85ebca6b)^Math.imul(row+1,0xc2b2ae35))>>>0;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return chooseLightning((n^(n>>>16))>>>0);}
// Reserve a 35px gap between every pair of starts in this cast (up to six targets).
// Sorting the seeded draws keeps target assignment random and consumes no new RNG.
function spaceCurveStarts(entries,maximum=CURVE_START_MAX){const draw=e=>e.curveStartDrawY??e.choices.curveStartY,ordered=entries.slice().sort((a,b)=>draw(a)-draw(b)),range=CURVE_START_MAX-CURVE_START_MIN,available=Math.max(0,maximum-CURVE_START_MIN),gap=Math.min(CURVE_START_GAP,available/Math.max(1,ordered.length-1)),slack=available-gap*Math.max(0,ordered.length-1);ordered.forEach((e,i)=>{const unit=(draw(e)-CURVE_START_MIN)/range;e.choices.curveStartY=CURVE_START_MIN+Math.round(unit*slack)+i*gap;});}
function makeShuffle(ids,start,seed){const random=privateRandom(seed);let next=FLOW.summon,prior=start,index=0;return time=>{let key;while(time>=next){const pool=ids.filter(id=>id!==prior);key=pool[Math.floor(random()*pool.length)];prior=key;next+=Math.max(64,148-index++*11)*.8;}return key;};}
function imageBox(img,origin,root){const layout=window.SlotSymbolLayout,r=layout?layout.rect(img,root):img.getBoundingClientRect(),k=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);return{x:r.left-(layout?0:origin.x)+(r.width-img.naturalWidth*k)/2,y:r.top-(layout?0:origin.y)+(r.height-img.naturalHeight*k)/2,w:img.naturalWidth*k,h:img.naturalHeight*k};}
const runs=new Set();
async function play({root,targets,cellFor,hostFor=cellFor,normalIds,startSymbolFor,seed=1,lightningSeed=seed,rate=1,lightningStartMs=0,reduced=false,onSymbol=()=>{},onHit=()=>{},onEvent=()=>{},activation=null,signal=null}){
 if(!targets.length)return true;
 if(reduced){onHit({time:0,reduced:true});onEvent('reduced',{time:0});return true;}
 const assets=await ready;if(!assets||signal?.aborted)return false;
 const canvas=document.createElement('canvas');canvas.className='mage-convert-fx';canvas.setAttribute('aria-hidden','true');root.append(canvas);const context=canvas.getContext('2d'),DPR=Math.min(2,devicePixelRatio||1);
 const entries=targets.map(([c,j],i)=>({target:[c,j],choices:chooseTargetLightning(lightningSeed,c,j),shuffle:makeShuffle(normalIds,startSymbolFor(c,j),(seed+Math.imul(i+1,2654435761))>>>0),scratch:document.createElement('canvas')}));
 entries.forEach(e=>{e.curveStartDrawY=e.choices.curveStartY;});
 spaceCurveStarts(entries);
 const startTime=Math.max(0,Math.min(FLOW.flash1-1,lightningStartMs));
 let raf=0,elapsed=activation?0:startTime,last=performance.now(),committed=false,lastPhase='',lastWidth=0,lastHeight=0,disposed=false,shakes=[],active=!activation,ringElapsed=0,shuffleStarted=false,cancelWait;
 const abort=()=>{disposed=true;cancelAnimationFrame(raf);canvas.remove();cancelWait?.();};signal?.addEventListener('abort',abort,{once:true});
 if(activation)activation.then(()=>{if(disposed)return;active=true;elapsed=startTime;last=performance.now();onEvent('start',{time:elapsed,ringTime:ringElapsed});});
 function selectionSnapshot(){return entries.map(e=>({target:e.target.slice(),preflashes:e.choices.preflashes.slice(),main:e.choices.main,curve:e.choices.curve,curveStartY:e.choices.curveStartY,mirrors:{preflashes:e.choices.mirrors.preflashes.slice(),main:e.choices.mirrors.main,curve:e.choices.mirrors.curve}}));}
 const run={canvas,get time(){return elapsed;},get ringTime(){return ringElapsed;},get preparing(){return !active;},targets:targets.map(p=>p.slice()),get selections(){return selectionSnapshot();},frames:[]};runs.add(run);
 function layout(){const layout=window.SlotSymbolLayout,r=root.getBoundingClientRect(),origin={x:r.left+root.clientLeft,y:r.top+root.clientTop},size=layout?.metrics(root),w=size?.width||root.clientWidth,h=size?.height||root.clientHeight;
  if(w!==lastWidth||h!==lastHeight){canvas.width=Math.max(1,Math.ceil(w*DPR));canvas.height=Math.max(1,Math.ceil(h*DPR));lastWidth=w;lastHeight=h;}
  const boxes=[];for(const e of entries){const cell=cellFor(...e.target),host=hostFor(...e.target)||cell;if(!cell||!host)continue;const b=layout?layout.rect(cell,root):cell.getBoundingClientRect(),ratio=layout?.ratios.size??.97,scale=Math.max(b.width*ratio,Math.min(b.height*ratio,b.width*1.2))/325.92,cx=b.left-(layout?0:origin.x)+b.width/2,cy=b.top-(layout?0:origin.y)+b.height/2;
   const masks=[...host.querySelectorAll(':scope>img.asset')].filter(img=>img.complete&&img.naturalWidth).map(img=>({img,...imageBox(img,origin,root)}));boxes.push({...e,cx,cy,hitY:b.top-origin.y+b.height*HIT_HEIGHT,scale,top:b.top-(layout?0:origin.y),masks});}
  // Fit the whole cast before its highest hit, keeping the shared spacing intact.
  spaceCurveStarts(boxes,Math.min(CURVE_START_MAX,...boxes.map(b=>Math.floor(Math.max(CURVE_START_MIN,b.hitY-1)))));
  return{origin,w,h,boxes};
 }
 function topEntry(profile,box,mirror,x,y,scaleX,scaleY,startY=0){
  const samples=[];let lo=-Infinity,hi=Infinity;const anchorY=Math.max(1,box.hitY),margin=2;
  for(let row=Math.max(0,Math.floor((startY-y)/scaleY));row<=Math.min(127,Math.ceil((startY+8-y)/scaleY));row++){const b=profile[row];if(!b)continue;const atY=clamp(y+row*scaleY,startY,startY+8),factor=Math.max(1e-6,1-atY/anchorY),a=box.cx+mirror*(x+b[0]*scaleX),z=box.cx+mirror*(x+b[1]*scaleX),left=Math.min(a,z),right=Math.max(a,z);samples.push({left,right,factor});lo=Math.max(lo,(margin-left)/factor);hi=Math.min(hi,(lastWidth-margin-right)/factor);}
  if(!samples.length)return{shift:0,before:null,after:null};
  const shift=lo<=hi?clamp(0,lo,hi):(lo+hi)/2;return{shift,before:{left:Math.min(...samples.map(s=>s.left)),right:Math.max(...samples.map(s=>s.right))},after:{left:Math.min(...samples.map(s=>s.left+shift*s.factor)),right:Math.max(...samples.map(s=>s.right+shift*s.factor))}};
 }
 function atlasFrame(frame,box,upper,height,direction){const variant=assets.variants[frame],data=variant||ATLAS.frames[frame],b=data.bounds,anchor=ATLAS.placement,facing=variant?.facing??-1,mirror=direction*facing;
  // Fix one CSS-pixel start per target for the curve and its three fading frames.
  // Short viewports cap it above the hit; resize never redraws the random value.
  const residual=frame==='curveB'||[12,14,16,18].includes(frame),startY=residual?Math.min(box.choices.curveStartY,Math.max(0,box.hitY-1)):0;
  const scaleX=upper?height/(b.bottom-b.top):(box.cy+18)/(anchor.anchorY-anchor.top),scaleY=upper?scaleX:(box.hitY-(residual?startY:-18))/((variant?.anchorY??anchor.anchorY)-anchor.top),x=upper?-(b.left+b.right)*.5*scaleX:-(variant?.anchorX??anchor.anchorX)*scaleX,y=upper?-18-b.top*scaleY:residual?startY:-18;
  const entry=topEntry(variant?.topProfile||assets.topProfiles[frame],box,mirror,x,y,scaleX,scaleY,Math.max(0,startY));canvas.dataset.variant=String(frame);canvas.dataset.activeTarget=box.target.join('-');
  context.save();context.transform(1,0,-entry.shift/Math.max(1,box.hitY),1,entry.shift,0);context.translate(box.cx,0);context.scale(mirror,1);context.globalCompositeOperation='screen';context.globalAlpha=1;
  if(variant)context.drawImage(variant.image,...variant.rect,x,y,512*scaleX,512*scaleY);
  else if(assets.residuals[frame])context.drawImage(assets.residuals[frame],x,y,512*scaleX,512*scaleY);
  else context.drawImage(assets.lightning,...data.rect,x,y,512*scaleX,512*scaleY);
  context.restore();return{target:box.target.slice(),variant:frame,mirror,entry,startY:y,scaleX,scaleY,anchorY:y+(variant?.anchorY??anchor.anchorY)*scaleY};
 }
 function render(){
  if(active&&elapsed>=FLOW.hit&&!committed){committed=true;onHit({time:elapsed,expectedTime:FLOW.hit});shakes=WarriorSlashFX.shake({nodes:[...root.querySelectorAll('.warrior-split-display')],onShake:stage=>onEvent('board-shake-'+stage,{time:elapsed})});}
  if(ringElapsed>=FLOW.summon&&!committed){if(!shuffleStarted){shuffleStarted=true;onEvent('shuffle-start',{time:elapsed,ringTime:ringElapsed});}for(const e of entries){const key=e.shuffle(ringElapsed);if(key!==undefined)onSymbol(e.target,key);}}
  const scene=layout(),{w,h,boxes}=scene;context.setTransform(DPR,0,0,DPR,0,0);context.clearRect(0,0,w,h);
  const alpha=1-smooth((elapsed-1320)/(1740-1320)),ringScale=RING_FINAL_SCALE*(.03+.97*smooth(ringElapsed/FLOW.summon));
  if(alpha>0){const rings=painter.render(ringElapsed);for(const e of boxes){const size=640*e.scale*ringScale,x=e.cx-size/2,y=e.cy-size/2,px=Math.ceil(size*DPR),scratch=e.scratch;if(scratch.width!==px||scratch.height!==px){scratch.width=px;scratch.height=px;}const c=scratch.getContext('2d');c.setTransform(DPR,0,0,DPR,0,0);c.clearRect(0,0,size,size);c.globalCompositeOperation='source-over';c.drawImage(rings.back,0,0,size,size);c.globalCompositeOperation='destination-out';for(const m of e.masks)c.drawImage(m.img,m.x-x,m.y-y,m.w,m.h);c.globalCompositeOperation='source-over';c.drawImage(rings.front,0,0,size,size);context.globalAlpha=alpha;context.drawImage(scratch,x,y,size,size);}}
  context.globalAlpha=1;const state=active?lightningState(elapsed):{phase:'preparing',frame:null},frameFor=e=>state.phase==='charge-1'?e.choices.preflashes[0]:state.phase==='charge-2'?e.choices.preflashes[1]:state.phase==='strike'?e.choices.main:state.phase==='discharge-1'?e.choices.curve:state.frame;
  const mirrorFor=e=>state.phase==='charge-1'?e.choices.mirrors.preflashes[0]:state.phase==='charge-2'?e.choices.mirrors.preflashes[1]:state.phase==='strike'?e.choices.mirrors.main:e.choices.mirrors.curve;
  const variants=boxes.map(e=>({target:e.target.slice(),variant:frameFor(e),direction:mirrorFor(e)}));canvas.dataset.mageStage=state.phase;canvas.dataset.time=String(Math.round(elapsed));canvas.dataset.targets=String(boxes.length);canvas.dataset.variants=JSON.stringify(variants);run.frames=[];
  if(state.phase!==lastPhase){lastPhase=state.phase;onEvent(state.phase,{time:elapsed,frame:state.frame,variants});}
  if(state.phase==='impact-flash'){context.fillStyle='#fff';context.fillRect(0,0,w,h);}else if(state.frame!==null){for(const e of boxes)run.frames.push(atlasFrame(frameFor(e),e,state.phase.startsWith('charge-'),Math.max(70,e.top-18),mirrorFor(e)));}
  run.boxes=boxes.map(e=>({target:e.target,cx:e.cx,cy:e.cy,hitY:e.hitY,scale:e.scale}));
 }
 try{layout();onEvent('selection',{time:0,scope:'target',lightningSeed,selections:selectionSnapshot()});onEvent(active?'start':'prepare',{time:elapsed});render();await new Promise((resolve,reject)=>{cancelWait=resolve;if(disposed){resolve();return;}
   function tick(now){if(disposed){resolve();return;}try{if(!document.hidden){const dt=Math.min(50,Math.max(0,now-last)*rate);ringElapsed+=dt;if(active)elapsed+=dt;}last=now;elapsed=Math.min(FLOW.end,elapsed);render();if(elapsed>=FLOW.end)resolve();else raf=requestAnimationFrame(tick);}catch(error){reject(error);}}raf=requestAnimationFrame(tick);
  });if(disposed)return false;onEvent('end',{time:elapsed});return true;
 }finally{signal?.removeEventListener('abort',abort);disposed=true;cancelAnimationFrame(raf);for(const animation of shakes)animation.cancel();canvas.remove();runs.delete(run);}
}
function prepare(options){
 let activate,callbacks={};const activation=new Promise(resolve=>{activate=resolve;}),controller=new AbortController();
 const done=play({...options,activation,signal:controller.signal,onSymbol:(...args)=>(callbacks.onSymbol||options.onSymbol)?.(...args),onHit:(...args)=>callbacks.onHit?.(...args),onEvent:(...args)=>(callbacks.onEvent||options.onEvent)?.(...args)});done.catch(()=>{});
 return{play(options){callbacks=options;activate();return done;},dispose(){controller.abort();}};
}
const renderWildRings=ms=>painter.render(ms,true);
window.MageConvertFX={play,prepare,ready,get wildRings(){return painter?renderWildRings:null;},timing:FLOW,inspect:()=>[...runs].map(r=>({time:r.time,ringTime:r.ringTime,preparing:r.preparing,targets:r.targets,stage:r.canvas.dataset.mageStage,selections:r.selections,frames:r.frames,boxes:r.boxes||[]}))};
})();
