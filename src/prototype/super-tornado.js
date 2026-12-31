// Shared 01/02 composition. The original wind motion and flame materials stay in their existing renderers.
(()=>{'use strict';
const variants=Object.freeze({
 '01':Object.freeze({id:'01',bodyHeight:540,scale:1}),
 '02':Object.freeze({id:'02',bodyHeight:432,scale:1.25})
});
const W=1100,H=700,VIEW_W=1500,VIEW_H=940,PAD_X=200,PAD_Y=180;
function surface(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('SUPER tornado Canvas unavailable');return{canvas,ctx};}
async function create({variant='01',seed=crypto.getRandomValues(new Uint32Array(1))[0],splitDepth=false,cacheIntro=false}={}){
 const profile=variants[variant];if(!profile)throw Error('Unknown SUPER tornado variant');
 let wind=null,fire=null,disposed=false,time=0;
 const output=surface(VIEW_W,VIEW_H),body=surface(W,H);
 const foreground=splitDepth?surface(VIEW_W,VIEW_H):null;
 const bodyX=PAD_X+550*(1-profile.scale),bodyY=PAD_Y+590*(1-profile.scale);
 const offset=FireTornadoFusion.baseY-590;
 const nativeFront=foreground?{context:foreground.ctx,crop:{top:offset,height:H}}:null;
 const introStep=40,introLength=240,introFrames=[];
 let displayedIntro=-1,displayedWindState=null;
 function clearForeground(){foreground?.ctx.clearRect(0,0,VIEW_W,VIEW_H);}
 try{
  wind=FireWindMotion.create({seed,bodyHeight:profile.bodyHeight});
  fire=await FireTornadoFusion.create({seed});
  const color=body.ctx.createRadialGradient(550,310,20,550,310,430);
  color.addColorStop(0,'#ffe4a1');color.addColorStop(.30,'#ea784b');color.addColorStop(1,'#db290c');
  function renderLive(ms){
   if(disposed)return;time=Math.max(0,Math.min(FireWindMotion.duration,Number(ms)||0));
   wind.renderWindAt(time,{ground:false,captureFire:true});const q=body.ctx;
   q.clearRect(0,0,W,H);wind.drawTo(q,W,H);
   q.save();q.globalCompositeOperation='source-in';q.fillStyle=color;q.fillRect(0,0,W,H);q.restore();
   q.save();q.globalCompositeOperation='destination-in';q.globalAlpha=.45;q.fillRect(0,0,W,H);q.restore();
   const front=foreground?.ctx;
   clearForeground();
   if(front)front.setTransform(profile.scale,0,0,profile.scale,bodyX,bodyY);
   try{
    fire.render(time,{groundOnly:true,windState:wind.getState(),nativeStrips:wind.getFireStrips(),middleCanvas:body.canvas,middleOffsetY:offset,nativeFront});
   }finally{
    if(front)front.resetTransform();
   }
   q.clearRect(0,0,W,H);q.drawImage(fire.getCanvas(),0,offset,W,H,0,0,W,H);
   const bounds=wind.getGroundBounds(),extent=bounds?Math.max(W/2-bounds.x0,bounds.x1-W/2):0,safeX=extent>0?Math.min(1,(W/2-12)/extent):1;
   const target=bounds?{x0:W/2+(bounds.x0-W/2)*safeX,y0:bounds.y0+offset,x1:W/2+(bounds.x1-W/2)*safeX,y1:bounds.y1+offset,safeX}:null;
   fire.render(time,{groundOnly:true,windState:wind.getState(),groundTargetBounds:target,groundPaths:wind.getGroundPaths(),groundLayersOnly:true});
   const dst=output.ctx;dst.clearRect(0,0,VIEW_W,VIEW_H);fire.drawGroundLayer(dst,false,PAD_X,PAD_Y-offset);
   dst.drawImage(body.canvas,bodyX,bodyY,W*profile.scale,H*profile.scale);
   fire.drawGroundLayer(front??dst,true,PAD_X,PAD_Y-offset);
   displayedWindState=wind.getState();
  }
  function render(ms){
   if(disposed)return;
   const requestedTime=Math.max(0,Math.min(FireWindMotion.duration,Number(ms)||0));
   if(!introFrames.length||requestedTime>introLength){
    displayedIntro=-1;
    renderLive(requestedTime);
    return;
   }
   time=requestedTime;
   const index=Math.floor(time/introStep);
   if(index===displayedIntro)return;
   displayedIntro=index;
   const frame=introFrames[index];
   output.ctx.clearRect(0,0,VIEW_W,VIEW_H);clearForeground();
   if(frame.back)output.ctx.drawImage(frame.back,0,0,VIEW_W,VIEW_H);
   if(frame.front)foreground.ctx.drawImage(frame.front,0,0,VIEW_W,VIEW_H);
   displayedWindState=frame.state;
  }
  function destroy(){if(disposed)return;disposed=true;introFrames.length=0;wind?.destroy();fire?.destroy();body.ctx.clearRect(0,0,W,H);output.ctx.clearRect(0,0,VIEW_W,VIEW_H);clearForeground();}
  renderLive(0);
  if(cacheIntro){
   introFrames.push({state:displayedWindState});
   function snapshot(layer){
    const {canvas,ctx}=surface(VIEW_W/2,VIEW_H/2);
    ctx.drawImage(layer.canvas,0,0,canvas.width,canvas.height);
    return canvas;
   }
   // Prepare the impact frames while the award is still hidden.
   for(let ms=introStep;ms<=introLength;ms+=introStep){
    // Keep hidden preparation from blocking a whole reel/input interval.
    await new Promise(resolve=>setTimeout(resolve,0));
    renderLive(ms);
    introFrames.push({back:snapshot(output),front:foreground?snapshot(foreground):null,state:displayedWindState});
   }
   render(0);
  }
  return{render,destroy,reset(value=crypto.getRandomValues(new Uint32Array(1))[0]){if(disposed)return;introFrames.length=0;displayedIntro=-1;seed=value>>>0;wind.reset(seed);fire.reset(seed);},getCanvas:()=>output.canvas,getFrontCanvas:()=>foreground?.canvas??null,
   getState:()=>({variant,seed,time,disposed,duration:FireWindMotion.duration,bodyHeight:profile.bodyHeight,scale:profile.scale,wind:displayedWindState}),duration:FireWindMotion.duration};
 }catch(error){wind?.destroy();fire?.destroy();body.ctx.clearRect(0,0,W,H);output.ctx.clearRect(0,0,VIEW_W,VIEW_H);clearForeground();throw error;}
}
window.SuperTornadoFX={create,variants,width:VIEW_W,height:VIEW_H,rootX:750,rootY:770};
})();
