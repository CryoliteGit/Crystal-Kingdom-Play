/* Priest presentation. Reuse the approved transparent wind/wing players and fountain. */
(()=>{'use strict';
const REV='20261113-priest-wind-timing',runs=new Set();let wind,wings,raf=0,back,front,root,contexts,lastPaint=-Infinity;
function source(url){const f=document.createElement('iframe');f.className='priest-fx-source';f.tabIndex=-1;f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;left:-15000px;top:0;width:1100px;height:1100px;visibility:hidden;border:0;pointer-events:none';f.src=url;document.body.append(f);return f;}
const windFrame=source('./docs/game_design/priest_wind_cocoon_preview/index.html?windOnly=1&windOriginal=1&accelerate=1&cocoonIn=1&fixedWind=1&closedEdge=legacy&controlled=1&runtime=1&v='+REV);
const wingFrame=source('./docs/game_design/priest_wings_preview/elegant_storyboard/animatic.html?sequence=1&wingLayers=1&payoutFlight=1&cocoonFloat=1&closedEdge=legacy&controlled=1&runtime=1&v='+REV);
const ready=(async()=>{const deadline=performance.now()+20000;while(performance.now()<deadline){wind=windFrame.contentWindow?.WindCocoonPreview;wings=wingFrame.contentWindow?.WingAnimatic;if(wind?.getState().ready&&wings?.getState().ready){wind.pause();wings.pause();return true;}await new Promise(r=>setTimeout(r,40));}console.warn('Priest artwork unavailable; retaining normal award');return false;})();
const GATHER_MS=900,SOURCE_GATHER_MS=1500,SCATTER_MS=320,SOURCE_SCATTER_MS=400;
// Compress gathering and scattering separately; retain the original idle float speed.
const windSourceAt=ms=>ms<GATHER_MS?ms*SOURCE_GATHER_MS/GATHER_MS:SOURCE_GATHER_MS+Math.min(ms-GATHER_MS,SCATTER_MS)*SOURCE_SCATTER_MS/SCATTER_MS+Math.max(0,ms-GATHER_MS-SCATTER_MS);
const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
function mount(game){if(front)return;root=game;[back,front]=[49,51].map(z=>{const c=document.createElement('canvas');c.className='priest-x2-layer';c.setAttribute('aria-hidden','true');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:'+z;root.append(c);return c;});contexts=[back.getContext('2d'),front.getContext('2d')];}
function size(){const layout=window.SlotSymbolLayout,metrics=layout?.metrics(root),width=metrics?.width||root.clientWidth,height=metrics?.height||root.clientHeight,d=Math.min(2,devicePixelRatio||1);for(const c of[back,front]){const w=Math.round(width*d),h=Math.round(height*d);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}}for(const c of contexts){c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,width,height);}return{width,height,k:width*1.14/1100,x:width*.5-width*1.14*.5,y:height*.24429667-310*width*1.14/1100};}
function targetFor(run,box){const target=run.target;if(!target?.isConnected)return run.flightTarget;const layout=window.SlotSymbolLayout,r=layout?layout.rect(target,root):target.getBoundingClientRect(),g=root.getBoundingClientRect();return{x:(r.left+r.width/2-(layout?0:g.left+root.clientLeft)-box.x)/box.k-run.slot,y:(r.top+r.height/2-(layout?0:g.top+root.clientTop)-box.y)/box.k};}
function loop(now){raf=0;if(!runs.size)return;const active=[...runs],interval=active.some(r=>r.hit)?1000/60:active.some(r=>r.stage==='wind'||!r.orbReady||r.flightAt!=null&&!r.hit)?1000/30:1000/24;if(now-lastPaint<interval-1){raf=requestAnimationFrame(loop);return;}lastPaint=Number.isFinite(lastPaint)?now-(now-lastPaint)%interval:now;const box=size();for(const run of runs){const ctx=contexts[1];ctx.save();ctx.translate(box.x+run.slot*box.k,box.y);ctx.scale(box.k,box.k);
 if(run.stage==='wind'){run.windTime=Math.max(0,now-run.windStartedAt)*run.rate;const at=windSourceAt(run.windTime);wind.renderAt(at);wind.drawTo(ctx,1100,600);if(!run.cocoonFormed&&run.windTime>=GATHER_MS){run.cocoonFormed=true;run.onEvent('COCOON_FORMED',{col:run.col,windTime:run.windTime});}if(!run.cocoonReady&&at>=wind.getState().duration){run.cocoonReady=true;run.resolveCocoon(true);run.onEvent('COCOON_READY',{col:run.col,windTime:run.windTime});}}
 else{let at=Math.max(0,(now-run.unfoldAt)*run.rate);if(run.flightAt!=null)at=run.flightStart+Math.max(0,now-run.flightAt)*run.rate;run.localTime=at;
  if(run.flightAt!=null&&!run.hit)run.flightTarget=targetFor(run,box);
  const path=run.flightAt!=null?{start:run.flightStart,hit:run.flightStart+650,...run.flightTarget}:{start:1e8,hit:1e8+650,x:550,y:850};
  wings.configureCocoonHandoff(run.handoff,false);wings.configurePayout(path,false);wings.renderAt(at);wings.drawTo(ctx,1100,1100);
  if(!run.orbReady&&at>=1300){run.orbReady=true;run.resolveOrb(true);run.onEvent('ORB_READY',{col:run.col});}
  if(run.flightAt!=null&&at>=run.flightStart+650&&!run.hit){run.hit=true;run.impactAt=run.flightAt+650/run.rate;run.resolveFlight(true);run.onEvent('IMPACT',{col:run.col});}
  if(run.hit){const elapsed=(now-run.impactAt)*run.rate,b={x:run.flightTarget.x,textY:run.flightTarget.y,w:run.boardWidth};
   const particles=PriestBurstParticles.at({time:elapsed,level:run.level,hit:0,board:b,scaleAt:()=>({boardScale:1.5})});
   const bg=contexts[0];bg.save();bg.translate(box.x+run.slot*box.k,box.y);bg.scale(box.k,box.k);PriestBurstParticles.draw(bg,particles,false);bg.restore();PriestBurstParticles.draw(ctx,particles,true);
   const flash=elapsed<16?smooth(elapsed/16):1-smooth((elapsed-16)/164);if(flash>0){ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(b.x,b.textY);ctx.scale(1,.48);const radius=b.w*.64,g=ctx.createRadialGradient(0,0,0,0,0,radius);g.addColorStop(0,'rgba(255,255,239,'+flash*.95+')');g.addColorStop(.35,'rgba(255,226,132,'+flash*.7+')');g.addColorStop(1,'rgba(255,204,78,0)');ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();}
  }
 }ctx.restore();}raf=requestAnimationFrame(loop);}
function prepare({game,col,index=0,count=1,rate=1,level='small',onEvent=()=>{}}){
 mount(game);const run={col,rate,level:PriestBurstParticles.levels[level]?level:'small',slot:(index-(count-1)/2)*140,stage:'wind',windStartedAt:performance.now(),windTime:0,onEvent,flightAt:null,hit:false,localTime:0};
 run.whenCocoon=new Promise(r=>run.resolveCocoon=r);run.whenOrb=new Promise(r=>run.resolveOrb=r);
 run.unfold=()=>{if(run.stage!=='wind')return;run.stage='wings';run.unfoldAt=performance.now();run.handoff=windSourceAt((run.unfoldAt-run.windStartedAt)*run.rate);onEvent('UNFOLD_START',{col});};
 run.flyTo=target=>{run.target=target;const box=size();run.flightTarget=targetFor(run,box);run.boardWidth=(window.SlotSymbolLayout?.metrics(target.closest('.round-win-popup')).width||target.closest('.round-win-popup').offsetWidth)/box.k;run.flightStart=run.localTime;run.flightAt=performance.now();onEvent('FLIGHT_START',{col,target:run.flightTarget});return new Promise(r=>run.resolveFlight=r);};
 run.finish=()=>{if(run.flightAt!=null&&!run.hit){run.flightAt=performance.now()-650/run.rate;}};
 run.dispose=()=>{runs.delete(run);run.resolveCocoon(false);run.resolveOrb(false);run.resolveFlight?.(false);if(!runs.size){cancelAnimationFrame(raf);raf=0;back?.remove();front?.remove();back=front=null;contexts=null;}};
 runs.add(run);if(!raf)raf=requestAnimationFrame(loop);onEvent('WIND_START',{col});return run;
}
window.PriestX2FX={ready,prepare,clear:()=>{for(const run of[...runs])run.dispose();},getState:()=>({ready:!!wind?.getState().ready&&!!wings?.getState().ready,runs:[...runs].map(r=>({col:r.col,stage:r.stage,windTime:r.windTime,rate:r.rate,time:r.localTime,hit:r.hit,level:r.level,target:r.flightTarget}))})};
})();
