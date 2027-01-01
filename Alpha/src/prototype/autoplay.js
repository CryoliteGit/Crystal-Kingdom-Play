(function(){'use strict';
const $=id=>document.getElementById(id);let active=null,lastTrace=[],settingsOpening=null;const outros=new Set();
function phase(run,value){run.phase=value;$('modal').dataset.autoPhase=value;run.trace.push({phase:value,time:performance.now()});}
function reduced(){return matchMedia('(prefers-reduced-motion: reduce)').matches;}
function random(run){let s=run.seed;s^=s<<13;s^=s>>>17;s^=s<<5;run.seed=s>>>0;return run.seed/4294967296;}
function track(run,node,frames,options){
 const a=node.animate(frames,options);run.animations.add(a);a.finished.then(()=>run.animations.delete(a),()=>run.animations.delete(a));return a.finished;
}
function removeParticle(run,node){node.getAnimations().forEach(a=>a.cancel());node.remove();run.particles.delete(node);}
function clearParticles(run){for(const node of [...run.particles])removeParticle(run,node);}
function close(){
 closeSettings();if(!active)return;const run=active;active=null;run.abort.abort();if(!run.committed){for(const a of run.animations)a.cancel();clearParticles(run);}
 run.flight?.remove();if(!run.committed)run.flash?.remove();run.gold?.remove();lastTrace=run.trace.slice();
 const modal=$('modal');modal.classList.remove('auto-confirming','auto-flying');delete modal.dataset.autoPhase;
}
function removeOutro(run){
 if(!outros.delete(run))return;run.outroAbort.abort();for(const a of run.animations)a.cancel();clearParticles(run);run.outro?.remove();
}
function clearOutros(){for(const run of [...outros])removeOutro(run);}
function releaseOutro(run,flashDone,dispersal){
 const r=run.energy.getBoundingClientRect(),layer=document.createElement('div');layer.className='auto-outro-layer';layer.setAttribute('popover','manual');layer.setAttribute('aria-hidden','true');
 run.energy.style.cssText=`position:fixed;inset:auto;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;pointer-events:none;`;
 document.body.append(layer);layer.append(run.energy,run.flash);layer.showPopover();run.outro=layer;run.outroAbort=new AbortController();run.committed=true;outros.add(run);
 window.addEventListener('resize',()=>removeOutro(run),{once:true,signal:run.outroAbort.signal});Promise.allSettled([flashDone,dispersal]).then(()=>removeOutro(run));
}
function particle(run,layer,x,y,size,frames,duration,kind='auto-fx-orb'){
 const node=document.createElement('i');node.className=kind;Object.assign(node.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px'});layer.append(node);run.particles.add(node);
 const done=track(run,node,frames,{duration,fill:'both',easing:'linear'});done.then(()=>removeParticle(run,node),()=>removeParticle(run,node));return done;
}
function orbFrames(dx,dy){
 const transform=(v,scale)=>`translate(${dx*v}px,${dy*v}px) scale(${scale})`;
 return [{transform:transform(0,.15),opacity:0},{offset:.11,transform:transform(.24,1.18),opacity:1},{offset:.38,transform:transform(.7,1),opacity:.98},{offset:.7,transform:transform(.9,.93),opacity:.88},{transform:transform(1,.7),opacity:0}];
}
function burst(run,layer,x,y,count,life,spread,kind='auto-fx-orb'){
 const rect=layer.getBoundingClientRect(),h=run.rail.getBoundingClientRect().height,jobs=[];
 for(let i=0;i<count;i++){
  const a=random(run)*Math.PI*2,r=spread*(.55+random(run)*.45),dx=Math.max(4-x,Math.min(rect.width-x-4,Math.cos(a)*r)),dy=Math.sin(a)*r-h*.08,size=h*(.12+random(run)*.15),duration=life*(.87+random(run)*.13);
  jobs.push(particle(run,layer,x,y,size,orbFrames(dx,dy),duration,kind));
 }
 return jobs;
}
function hoverOrbs(run,button){
 if(run.phase!=='ready'||reduced())return;const grains=[...run.particles].filter(n=>n.classList.contains('auto-hover-orb'));for(const old of grains.slice(0,Math.max(0,grains.length-30)))removeParticle(run,old);const b=button.getBoundingClientRect(),r=run.gold.getBoundingClientRect();
 // A finite puff per entry, not a pointer-move emitter.
 for(let i=0;i<6;i++){
  const x=b.left-r.left+b.width*(.18+random(run)*.64),y=b.top-r.top+b.height*.42,dx=(random(run)-.5)*b.width*1.4,dy=-b.height*(.13+random(run)*.35),size=5+random(run)*5;
  particle(run,run.gold,x,y,size,orbFrames(dx,dy),650+random(run)*400,'auto-hover-orb');
 }
}
// Both menus share the seeded burst, artwork, keyframes and lifetime.
function openingOrbs(run){
 const rect=run.energy.getBoundingClientRect(),h=run.rail.getBoundingClientRect().height,jobs=[];
 for(let i=0;i<6;i++)jobs.push(...burst(run,run.energy,rect.width*(i+.5)/6,rect.height*.53,3,3300+random(run)*350,h*.6,'auto-fx-orb auto-opening-orb'));
 return jobs;
}
function closeSettings(){
 if(!settingsOpening)return;const run=settingsOpening;settingsOpening=null;run.abort.abort();for(const a of run.animations)a.cancel();clearParticles(run);
}
function openSettings(){
 closeSettings();const modal=$('modal'),rail=$('game-menu'),energy=modal.querySelector('.menu-opening-energy');if(!rail||!energy||reduced())return;
 const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1,run={seed,initialSeed:seed,rail,energy,abort:new AbortController(),animations:new Set(),particles:new Set()};settingsOpening=run;energy.dataset.seed=String(seed);
 window.addEventListener('resize',closeSettings,{once:true,signal:run.abort.signal});
 Promise.allSettled(openingOrbs(run)).then(()=>{if(settingsOpening===run)closeSettings();});
}
async function open(){
 clearOutros();close();const modal=$('modal'),rail=$('auto-n'),energy=modal.querySelector('.auto-menu-energy');if(!rail||!energy)return;
 const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1,run={seed,initialSeed:seed,rail,energy,abort:new AbortController(),animations:new Set(),particles:new Set(),trace:[]};active=run;energy.dataset.seed=String(seed);
 run.gold=document.createElement('div');run.gold.className='auto-menu-hover';run.gold.setAttribute('aria-hidden','true');$('modal-content').append(run.gold);
 phase(run,'revealing');
  if(!reduced()){openingOrbs(run);run.trace.push({phase:'opening-orbs',time:performance.now()});}
 const buttons=[...rail.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
 const highlight=button=>{if(run.phase!=='ready')return;buttons.forEach(b=>b.classList.toggle('auto-hot',b===button));hoverOrbs(run,button);};
 for(const b of buttons){b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')highlight(b);},{signal:run.abort.signal});b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))highlight(b);},{signal:run.abort.signal});b.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')highlight(b);},{signal:run.abort.signal});b.addEventListener('pointerleave',()=>b.classList.remove('auto-hot'),{signal:run.abort.signal});b.addEventListener('blur',()=>b.classList.remove('auto-hot'),{signal:run.abort.signal});}
 try{
  await Promise.all(rail.getAnimations().map(a=>a.finished));if(active!==run||run.abort.signal.aborted||!modal.open)return;
  phase(run,'ready');buttons.forEach(b=>b.disabled=false);

 }catch(error){if(active===run&&!run.abort.signal.aborted){close();console.error(error);}}
}
async function confirm(button){
 const run=active,modal=$('modal');if(!run||run.phase!=='ready'||!modal.open)return false;
 window.GameAudio?.turn(true);
 // Capture the rendered hover offset before confirmation changes classes or focus.
 const lift=new DOMMatrixReadOnly(getComputedStyle(button,'::before').transform);
 phase(run,'confirming');modal.dataset.essential='1';modal.classList.add('auto-confirming');button.classList.add('auto-chosen');run.rail.querySelectorAll('button').forEach(b=>b.disabled=true);const closer=modal.querySelector('.popup-control-close');if(closer)closer.disabled=true;GameControls.sync();
 clearParticles(run);window.addEventListener('resize',()=>{if(active===run&&run.phase!=='complete'){modal.dataset.essential='0';modal.close();}},{once:true,signal:run.abort.signal});
 try{
  let dispersal=Promise.resolve(true);
  if(!reduced()){
   const rect=run.energy.getBoundingClientRect(),h=run.rail.getBoundingClientRect().height,jobs=[];
   run.rail.querySelectorAll('button').forEach(b=>{if(b===button)return;const r=b.getBoundingClientRect();jobs.push(...burst(run,run.energy,r.x+r.width/2-rect.x,r.y+r.height/2-rect.y,3,1750,h*.57));});
   dispersal=Promise.all(jobs).then(()=>true,()=>false);
  }
  if(active!==run||run.abort.signal.aborted||!modal.open)return false;
  phase(run,'flying');modal.classList.add('auto-flying');GameControls.sync();
  const r=button.getBoundingClientRect(),visual=getComputedStyle(button,'::before'),spin=$('spin').getBoundingClientRect(),target={x:spin.x+spin.width*.5,y:spin.y+spin.height*540/1254},origin={x:r.x+lift.m41,y:r.y+lift.m42};
  const flight=document.createElement('div');flight.className='auto-scroll-flight';flight.setAttribute('aria-hidden','true');flight.style.cssText=`left:${origin.x}px;top:${origin.y}px;width:${r.width}px;height:${r.height}px;background-image:${visual.backgroundImage};`;flight.style.setProperty('--scroll-ink',getComputedStyle(button).getPropertyValue('--scroll-ink'));modal.append(flight);run.flight=flight;button.style.visibility='hidden';
  const dx=target.x-origin.x-r.width/2,dy=target.y-origin.y-r.height/2;
  await track(run,flight,[{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(.3)`,opacity:1}],{duration:reduced()?1:400,easing:'cubic-bezier(.3,0,.22,1)',fill:'forwards'});
  if(active!==run||run.abort.signal.aborted)return false;
  phase(run,'flash');flight.getAnimations().forEach(a=>a.cancel());flight.remove();const flash=document.createElement('div');flash.className='auto-spin-flash';flash.setAttribute('aria-hidden','true');flash.style.cssText=`left:${target.x}px;top:${target.y}px;width:${spin.width*.85}px;height:${spin.width*.85}px;`;modal.append(flash);run.flash=flash;
  if(!reduced())GameControls.autoplayArrival();
  const flashDone=track(run,flash,[{transform:'translate(-50%,-50%) scale(.3)',opacity:.35},{offset:.25,transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:'translate(-50%,-50%) scale(1.5)',opacity:0}],{duration:reduced()?1:300,fill:'forwards'});
  if(!reduced())await new Promise(resolve=>requestAnimationFrame(resolve));
  if(active!==run||run.abort.signal.aborted)return false;releaseOutro(run,flashDone,dispersal);phase(run,'complete');modal.dataset.essential='0';return true;
 }catch(error){if(!run.abort.signal.aborted){console.error(error);modal.dataset.essential='0';modal.close();}return false;}
}
globalThis.AutoplayMenu={open,close,confirm,openSettings,getState:()=>({phase:active?.phase||'closed',settingsParticles:settingsOpening?.particles.size||0,settingsSeed:settingsOpening?.initialSeed||null,seed:active?.initialSeed,outroActive:outros.size>0,trace:active?.trace.slice()||lastTrace})};
})();
