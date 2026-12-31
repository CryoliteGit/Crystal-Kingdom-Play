/* Frame-authored crescent and hook. Presentation only. */
(()=>{'use strict';
const SOURCE='../../assets/images/warrior-vfx/fire-double-atlas.webp';
const FRAMES=48,FW=1000,FH=880,PITCH=140,SCALE=.75,ORIGIN=[610,540];
const FIRST_IMPACT_FRAME=8,SECOND_START_FRAME=12,SECOND_IMPACT_FRAME=20;
const TILE_WIDTH=377,TILE_HEIGHT=335,COLUMNS=4,SEQUENCE_FRAMES=12,ART_IMPACT=5;
// Screen-relative placement matched to the two contact regions in the old lightning atlas.
const cuts=[
 {start:1,impact:FIRST_IMPACT_FRAME,end:25,tile:0,anchor:[226,311],offset:[86,73],scale:.86},
 {start:SECOND_START_FRAME,impact:SECOND_IMPACT_FRAME,end:44,tile:SEQUENCE_FRAMES,anchor:[353,193],offset:[82,32],scale:1.52},
];
const atlas=new Image();atlas.src=SOURCE;
const decoded=atlas.decode().then(()=>{
 if(atlas.naturalWidth!==TILE_WIDTH*COLUMNS||atlas.naturalHeight!==TILE_HEIGHT*SEQUENCE_FRAMES*2/COLUMNS)throw Error('Warrior flame atlas size mismatch');
 return atlas;
}).catch(error=>{console.warn('Warrior fire slash unavailable',error);return null;});

const splitGlintMasks=new Map();
const splitGlintDirections=[[-2.97,.105],[-2.34,.145],[-1.55,.12],[-.72,.155],[-.09,.115]];
function splitGlintAnchors(art,lower){
 if(!art.complete||!art.naturalWidth)return [];
 const key=art.currentSrc||art.src;
 let sample=splitGlintMasks.get(key);
 if(!sample){
  const size=48,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return [];
  ctx.drawImage(art,0,0,size,size);
  try{sample={mask:ctx.getImageData(0,0,size,size).data,size,anchors:[]};}catch{return [];}
  splitGlintMasks.set(key,sample);
 }
 const side=Number(lower);
 if(sample.anchors[side])return sample.anchors[side];
 const {mask,size}=sample,anchors=[];
 for(const [angle,length] of splitGlintDirections){
  const direction=lower?-angle:angle,dx=Math.cos(direction),dy=Math.sin(direction);
  let bestScore=-Infinity,point;
  // Choose a visible pixel in each direction and favor points close to that ray.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   if(mask[4*(y*size+x)+3]<155)continue;
   const u=(x+.5)/size-.5,v=(y+.5)/size-.5;
   const score=u*dx+v*dy-.72*Math.abs(u*dy-v*dx);
   if(score>bestScore){bestScore=score;point={u,v,direction,length};}
  }
  if(point&&!anchors.some(p=>Math.hypot(p.u-point.u,p.v-point.v)<.09))anchors.push(point);
 }
 sample.anchors[side]=anchors;
 return anchors;
}
function playSplitGlints(root,sources,delay,onStart=()=>{}){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return ()=>{};
 canvas.className='warrior-split-glints';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:43});
 const duration=90;
 let raf=0;
 const dispose=()=>{cancelAnimationFrame(raf);canvas.remove();};
 function frame(){
  const elapsed=sources[0].motion.currentTime-delay;
  if(elapsed>=duration||!sources[0].art.isConnected){dispose();return;}
  if(elapsed>=-65)for(const source of sources){
   if(source.art.complete)source.anchors??=splitGlintAnchors(source.art,source.lower);
  }
  if(elapsed>=0){
   if(!canvas.isConnected){root.append(canvas);onStart();}
   const game=root.getBoundingClientRect(),layout=window.SlotSymbolLayout,metrics=layout?.metrics(root),localWidth=metrics?.width||root.clientWidth,localHeight=metrics?.height||root.clientHeight,resolution=Math.min(devicePixelRatio,1.5);
   const width=Math.round(localWidth*resolution),height=Math.round(localHeight*resolution);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
   ctx.setTransform(resolution,0,0,resolution,0,0);
   ctx.clearRect(0,0,localWidth,localHeight);
   const rise=Math.min(1,(elapsed+6)/17),fade=1-Math.max(0,(elapsed-17)/(duration-17));
   ctx.globalAlpha=rise*fade**1.4;
   for(const source of sources){
    const {art,anchors}=source;
    if(!anchors?.length)continue;
    const box=layout?layout.rect(art,root):art.getBoundingClientRect(),cx=box.left+box.width/2-(layout?0:game.left),cy=box.top+box.height/2-(layout?0:game.top);
    const fit=Math.min(box.width/art.naturalWidth,box.height/art.naturalHeight);
    for(const {u,v,direction,length} of anchors){
     const reach=Math.min(box.width,box.height)*length*(.65+.35*rise),halfWidth=reach*.18;
     ctx.save();
     ctx.translate(cx+u*art.naturalWidth*fit,cy+v*art.naturalHeight*fit);
     ctx.rotate(direction);
     const gap=Math.max(1.2,box.width*.025);
     ctx.fillStyle='#ffaf40';
     ctx.beginPath();ctx.moveTo(gap,0);ctx.lineTo(gap+reach*.28,-halfWidth);ctx.lineTo(gap+reach,0);ctx.lineTo(gap+reach*.31,halfWidth);ctx.closePath();ctx.fill();
     ctx.fillStyle='#fff4ac';
     ctx.beginPath();ctx.moveTo(gap,0);ctx.lineTo(gap+reach*.26,-halfWidth*.58);ctx.lineTo(gap+reach*.78,0);ctx.lineTo(gap+reach*.26,halfWidth*.58);ctx.closePath();ctx.fill();
     ctx.restore();
    }
   }
  }
  raf=requestAnimationFrame(frame);
 }
 raf=requestAnimationFrame(frame);
 return dispose;
}
function sequenceIndex(frame,cut){
 if(frame<=cut.impact)return Math.floor(ART_IMPACT*(frame-cut.start)/(cut.impact-cut.start));
 return ART_IMPACT+Math.floor((SEQUENCE_FRAMES-1-ART_IMPACT)*(frame-cut.impact)/(cut.end-cut.impact));
}
function render(ctx,frame,asset){
 ctx.clearRect(0,0,FW,FH);
 for(const cut of cuts){
  if(frame<cut.start||frame>=cut.end)continue;
  const index=cut.tile+sequenceIndex(frame,cut);
  const [x,y]=cut.anchor,[dx,dy]=cut.offset,k=cut.scale;
  ctx.drawImage(asset,index%COLUMNS*TILE_WIDTH,Math.floor(index/COLUMNS)*TILE_HEIGHT,TILE_WIDTH,TILE_HEIGHT,
    ORIGIN[0]+dx-x*k,ORIGIN[1]+dy-y*k,TILE_WIDTH*k,TILE_HEIGHT*k);
 }
}
function shake({board=document.querySelector('.reel-frame'),nodes=[],reduced=false,onShake=()=>{}}={}){
  if(reduced||!board)return [];
  const a=Math.min(10,Math.max(3.6,board.getBoundingClientRect().width*.018)),vertical=Math.min(3.6,a*.45),start=document.timeline.currentTime;
  const keys=[[0,0,0],[.10,-1,1],[.22,.85,-2/3],[.38,-.60,.4],[.56,.40,0],[.76,-.20,0],[1,0,0]].map(([offset,x,y])=>({offset,transform:`translate(${a*x}px,${vertical*y}px)`}));
  const shakes=[...new Set([board,...nodes])].filter(node=>node===board||!board.contains(node)).map(node=>{const animation=node.animate(keys,{duration:220,easing:'linear',composite:'add'});animation.startTime=start;return animation;});
  onShake('start');Promise.allSettled(shakes.map(a=>a.finished)).then(()=>onShake('end'));return shakes;
 }
async function play({targets,cellFor,duration=800,reduced=false,onHit=()=>{},onShake=()=>{},onStart=()=>{},onSecondCut=()=>{},onFirstImpact=()=>{},shakeNodes=[]}){
 const asset=await decoded;if(!asset)return false;
 const root=document.querySelector('.game'),board=document.querySelector('.reel-frame'),nodes=targets.map(target=>{const c=document.createElement('canvas');c.className='warrior-double-slash';c.width=FW;c.height=FH;c.dataset.warriorTarget=target.join('-');c.setAttribute('aria-hidden','true');root.append(c);return{target,node:c,ctx:c.getContext('2d')};});
 let raf=0,hit=false,first=false,second=false,shakes=[];
 function sync(){
  const layout=window.SlotSymbolLayout,game=root.getBoundingClientRect(),size=layout?.metrics(root),width=size?.width||root.clientWidth,height=size?.height||root.clientHeight;
  const boxes=nodes.map(entry=>{const cell=cellFor(...entry.target);return cell&&(layout?layout.rect(cell,root,{unshaken:shakes.length>0}):cell.getBoundingClientRect());});
  const matrix=shakes.length?new DOMMatrixReadOnly(getComputedStyle(board).transform):null,dx=matrix?.m41||0,dy=matrix?.m42||0;
  nodes.forEach((entry,i)=>{const b=boxes[i];if(!b){entry.node.hidden=true;return;}entry.node.hidden=false;const k=b.width/PITCH*SCALE,x=layout?b.left:b.left-game.left-root.clientLeft-dx,y=layout?b.top:b.top-game.top-root.clientTop-dy;
   Object.assign(entry.node.style,{left:100*(x+b.width/2-ORIGIN[0]*k)/width+'%',top:100*(y+b.height/2-ORIGIN[1]*k)/height+'%',width:100*FW*k/width+'%',height:100*FH*k/height+'%'});
  });
 }
 function shakeBoard(){shakes=shake({board,nodes:[...nodes.map(e=>e.node),...shakeNodes],reduced,onShake});}
 const observer=new ResizeObserver(sync);observer.observe(root);sync();
 try{
  onStart();
  await new Promise((resolve,reject)=>{let elapsed=0,last=performance.now();
   function tick(now){try{
    elapsed+=Math.min(now-last,80);last=now;const p=Math.min(1,elapsed/duration),frame=reduced?26:Math.min(FRAMES-1,Math.floor(p*FRAMES));
    for(const entry of nodes){render(entry.ctx,frame,asset);entry.node.dataset.frame=String(frame);entry.node.dataset.warriorArt='crescent-and-hook';}
    if(!first&&frame>=FIRST_IMPACT_FRAME){first=true;onFirstImpact({frame,expectedFrame:FIRST_IMPACT_FRAME});}
    if(!second&&frame>=SECOND_START_FRAME){second=true;onSecondCut();}
    if(!hit&&frame>=SECOND_IMPACT_FRAME){hit=true;onHit({frame,expectedFrame:SECOND_IMPACT_FRAME});sync();shakeBoard();}
    if(p===1){if(!hit){hit=true;onHit();}resolve();}else raf=requestAnimationFrame(tick);
   }catch(error){reject(error);}}
   raf=requestAnimationFrame(tick);
  });
  return true;
 }finally{cancelAnimationFrame(raf);for(const animation of shakes)animation.cancel();observer.disconnect();for(const entry of nodes)entry.node.remove();}
}
window.WarriorSlashFX={play,shake,playSplitGlints,ready:decoded,geometry:{width:FW,height:FH,origin:[...ORIGIN],pitch:PITCH,scale:SCALE,frames:FRAMES},getAssetStats:()=>atlas.naturalWidth?{source:SOURCE,columns:COLUMNS,tileSize:[TILE_WIDTH,TILE_HEIGHT],framesPerCut:SEQUENCE_FRAMES,cuts:cuts.map(c=>({start:c.start,impact:c.impact,end:c.end,anchor:[...c.anchor],offset:[...c.offset],scale:c.scale}))}:null,renderFrame(ctx,frame){return decoded.then(asset=>{if(!asset)return false;render(ctx,Math.max(0,Math.min(47,Math.floor(frame))),asset);return true;});}};
})();
