/* The rule paper grows out of the selected stack; all artwork stays unchanged. */
(()=>{'use strict';
const reduced=matchMedia('(prefers-reduced-motion:reduce)');let active=null,dismissing=null,dismissSerial=0;
function sourceBox(button){
 const image=button.querySelector('.menu-object-state[data-state="closed"] image'),m=image.getScreenCTM();
 const [left,top,right,bottom]=button.id==='show-odds'?[48,185,1218,1162]:[72,72,1219,1150];
 const points=[[left,top],[right,top],[left,bottom],[right,bottom]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
 const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
 return {x,y,width:Math.max(...points.map(p=>p.x))-x,height:Math.max(...points.map(p=>p.y))-y};
}
function prepare(sheet){
 const image=new Image();image.src=getComputedStyle(sheet.querySelector('.rule-sheet-art')).borderImageSource.slice(5,-2);image.decode().catch(()=>{});
}
function release(job){
 delete job.sheet.dataset.ruleOpening;job.animations.forEach(a=>a.cancel());job.hidden?.forEach(({node,opacity})=>node.style.opacity=opacity);
 job.outside?.forEach(({node,visibility})=>node.style.visibility=visibility);
 job.flying?.forEach(({node,origin})=>{node.classList.remove('odds-flying-symbol');delete node.dataset.arrivalMs;node.style.transformOrigin=origin;});
 delete job.sheet.dataset.oddsFlying;delete job.sheet.dataset.sourceX;delete job.sheet.dataset.sourceY;
 job.flight.remove();job.sheet.style.transformOrigin=job.origin;
}
function cancel(){if(!active)return;const job=active;active=null;job.animations.forEach(a=>a.cancel());release(job);}
function play(sheet,button,source,{keepDismissal=false}={}){
 cancel();if(!keepDismissal)clearDismissal();if(reduced.matches)return;sheet.dataset.ruleOpening='true';
 const r=sheet.getBoundingClientRect(),g=document.querySelector('.game').getBoundingClientRect();
 const origin={x:source.x+source.width*.64,y:source.y+source.height*.78};
 const bare=sheet.dataset.sheetKind==='odds',flight=document.createElement('div');
 if(!bare){flight.className='rule-sheet-flight';flight.setAttribute('aria-hidden','true');Object.assign(flight.style,{left:g.left+'px',width:g.width+'px'});document.getElementById('modal').append(flight);}
 const job={sheet,flight,origin:sheet.style.transformOrigin,animations:[]};active=job;
 const animate=(node,frames,options,name)=>{const a=node.animate(frames,options);a.id='rule-motion-'+name;job.animations.push(a);return a;};
 if(bare){
  job.odds=true;job.hidden=[];job.outside=[];job.flying=[];
  const image=button.querySelector('[data-state="open"] image'),point=new DOMPoint(650,570).matrixTransform(image.getScreenCTM());
  const copy=sheet.querySelector('.rule-sheet-copy'),bounds=copy.getBoundingClientRect(),all=[...copy.querySelectorAll('.odds-entry,.odds-special')];
  const entries=all.filter(node=>{const box=node.getBoundingClientRect();return box.left>=bounds.left-1&&box.right<=bounds.right+1&&box.top>=bounds.top-1&&box.bottom<=bounds.bottom+1;});
  for(const node of all)if(!entries.includes(node)){job.outside.push({node,visibility:node.style.visibility});node.style.visibility='hidden';}
  sheet.dataset.oddsFlying='true';sheet.dataset.sourceX=point.x;sheet.dataset.sourceY=point.y;
  const hide=node=>{job.hidden.push({node,opacity:node.style.opacity});node.style.opacity='0';};let lastArrival=0;const allPayouts=[];
  entries.forEach((entry,i)=>{
   const symbol=entry.querySelector('.odds-symbol'),box=symbol.getBoundingClientRect(),art=symbol.querySelector('.asset').getBoundingClientRect(),delay=i*16,arrival=360+delay;
   job.flying.push({node:symbol,origin:symbol.style.transformOrigin});symbol.classList.add('odds-flying-symbol');symbol.dataset.arrivalMs=arrival;
   symbol.style.transformOrigin=`${art.left+art.width/2-box.left}px ${art.top+art.height/2-box.top}px`;
   const dx=point.x-art.left-art.width/2,dy=point.y-art.top-art.height/2,tilt=(i%2?-1:1)*7;
   animate(symbol,[
    {transform:`translate(${dx}px,${dy}px) rotate(${tilt}deg) scale(.18)`,opacity:0},
    {offset:.12,transform:`translate(${dx*.88}px,${dy*.90}px) rotate(${tilt}deg) scale(.34)`,opacity:.95},
    {offset:.78,transform:`translate(${dx*.08-2}px,${dy*.04-3}px) rotate(-1deg) scale(.96)`,opacity:1},
    {transform:'none',opacity:1}
   ],{duration:360,delay,easing:'cubic-bezier(.2,.7,.25,1)',fill:'both'},'odds-icon-'+i);
   const payouts=entry.matches('.odds-entry')?[entry.querySelector('.odds-payouts')]:[...entry.children].filter(node=>node!==symbol);
   payouts.forEach(node=>{hide(node);allPayouts.push(node);});lastArrival=Math.max(lastArrival,arrival);
  });
  // Start payouts with the first sprite flight, preserving their previous completion time.
  const payoutEnd=lastArrival+12+300;
  allPayouts.forEach((node,i)=>animate(node,[{opacity:0},{opacity:1}],{duration:payoutEnd,delay:0,easing:'ease-out',fill:'both'},'odds-pay-'+i));
  for(const node of sheet.querySelectorAll('.rule-sheet-foot,.rule-page-arrow:not([hidden])'))animate(node,[{opacity:0},{opacity:1}],{duration:120,delay:lastArrival,easing:'ease-out',fill:'both'},'odds-navigation');
  Promise.all(job.animations.map(a=>a.finished)).then(()=>{if(active===job){active=null;release(job);}},()=>{});return;
 }

 const paper=sheet.querySelector('.rule-sheet-art');
 [-1,1,0].forEach((direction,i)=>{
  const leaf=document.createElement('div');leaf.className='rule-sheet-flight-leaf';leaf.style.setProperty('--rule-size',r.width+'px');
  Object.assign(leaf.style,{left:(r.left-g.left)+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});const fill=document.createElement('div');fill.className='rule-sheet-fill';leaf.append(fill,paper.cloneNode(false));flight.append(leaf);
  const dx=origin.x-(r.left+r.width/2),dy=origin.y-r.bottom;
  const initial=`translate(${dx}px,${dy}px) rotate(${direction*13-6}deg) scale(.16,.14)`;
  animate(leaf,[
   {transform:initial,opacity:0},
   {offset:.09,transform:initial,opacity:.94},
   {offset:.58,transform:`translate(${direction*r.width*.08}px,${-r.height*.045}px) rotate(${direction*6}deg) scale(.72,.82)`,opacity:.94},
   {transform:`translate(${direction*r.width*.01}px,0px) rotate(${direction}deg) scale(1)`,opacity:0}
  ],{duration:490+i*55,delay:i*55,easing:'cubic-bezier(.2,.65,.25,1)',fill:'both'},'leaf-'+i);
 });
 sheet.style.transformOrigin='50% 100%';const dx=origin.x-(r.left+r.width/2),dy=origin.y-r.bottom;
 animate(sheet,[
  {transform:`translate(${dx}px,${dy}px) rotate(-8deg) scale(.17,.14)`,opacity:0},
  {offset:.18,transform:`translate(${dx*.45}px,${dy*.6}px) rotate(-4deg) scale(.36,.42)`,opacity:.8},
  {offset:.78,transform:'translate(-1px,-3px) rotate(.5deg) scale(1.01)',opacity:1},
  {transform:'none',opacity:1}
 ],{duration:650,delay:100,easing:'cubic-bezier(.2,.7,.25,1)',fill:'both'},'paper');
 for(const node of sheet.querySelectorAll('.rule-sheet-heading,.rule-sheet-copy,.rule-sheet-foot'))
  animate(node,[{opacity:0},{opacity:1}],{duration:160,delay:330,fill:'both'},'text');
 animate(button.querySelector('.menu-object-hover'),[
  {transform:'rotate(-4deg)',opacity:.8},{offset:.65,transform:'rotate(1deg)',opacity:1},{transform:'none',opacity:1}
 ],{duration:260,easing:'ease-out',fill:'both'},'fan');
 Promise.all(job.animations.map(a=>a.finished)).then(()=>{if(active===job){active=null;release(job);}},()=>{});
}
function clearDismissal(){
 if(!dismissing)return;const job=dismissing;dismissing=null;job.animations.forEach(a=>a.cancel());job.ghost.remove();job.layer.remove();
}
function stop(){cancel();clearDismissal();}
function dismiss(sheet){
 if(active?.odds)cancel();clearDismissal();if(reduced.matches)return;
 const rect=sheet.getBoundingClientRect(),g=document.querySelector('.game').getBoundingClientRect(),computed=getComputedStyle(sheet),ghost=sheet.cloneNode(true);
 ghost.removeAttribute('id');ghost.removeAttribute('aria-labelledby');ghost.removeAttribute('data-rule-opening');ghost.classList.add('rule-sheet-dismissal');ghost.setAttribute('aria-hidden','true');ghost.inert=true;
 const svgIds=new Map([...ghost.querySelectorAll('svg [id]')].map(node=>[node.id,`rule-ghost-${++dismissSerial}-${node.id}`]));
 for(const node of ghost.querySelectorAll('[id],[aria-controls],[aria-labelledby]')){if(svgIds.has(node.id))node.id=svgIds.get(node.id);else node.removeAttribute('id');node.removeAttribute('aria-controls');node.removeAttribute('aria-labelledby');}
 for(const node of ghost.querySelectorAll('*'))for(const attr of [...node.attributes]){const value=attr.value.replace(/url\(#([^)]+)\)/g,(all,id)=>svgIds.has(id)?`url(#${svgIds.get(id)})`:all);if(value!==attr.value)node.setAttribute(attr.name,value);}
 if(sheet.dataset.sheetKind==='odds'){
  const viewport=sheet.querySelector('.rule-copy-viewport').getBoundingClientRect();
  Object.assign(ghost.querySelector('.rule-copy-viewport').style,{position:'absolute',left:(viewport.left-rect.left)+'px',top:(viewport.top-rect.top)+'px',width:viewport.width+'px',height:viewport.height+'px'});
 }
 Object.assign(ghost.style,{transform:computed.transform,transformOrigin:computed.transformOrigin,opacity:computed.opacity});
 for(const selector of ['.rule-sheet-heading','.rule-sheet-copy','.rule-sheet-foot'])ghost.querySelector(selector).style.opacity=getComputedStyle(sheet.querySelector(selector)).opacity;
 const flow=sheet.querySelector('.rule-page-flow');if(flow){const frozen=ghost.querySelector('.rule-page-flow');frozen.style.transition='none';frozen.style.transform=getComputedStyle(flow).transform;}
 const modal=document.getElementById('modal'),layer=document.createElement('div');layer.className='rule-dismiss-effects'+(sheet.dataset.sheetKind==='odds'?' odds-dismiss-effects':'');layer.setAttribute('aria-hidden','true');
 Object.assign(layer.style,{left:g.left+'px',width:g.width+'px'});modal.append(ghost,layer);
 const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;let state=seed;
 const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};layer.dataset.seed=seed;
 const job={ghost,layer,animations:[]};dismissing=job;
 const fade=ghost.animate([{opacity:+computed.opacity,translate:'0 0'},{opacity:0,translate:'0 -6px'}],{duration:220,easing:'ease-out',fill:'both'});fade.id='rule-dismiss-paper';job.animations.push(fade);
 const spread=sheet.dataset.sheetKind==='odds'?.9:1,centerX=rect.left-g.left+rect.width/2,centerY=rect.top+rect.height/2;
 const largeColumns=[0,1,2,3,0,3];
 for(let row=largeColumns.length-1;row>0;row--){const other=Math.floor(random()*(row+1));[largeColumns[row],largeColumns[other]]=[largeColumns[other],largeColumns[row]];}
 for(let i=0;i<24;i++){
  const orb=document.createElement('i');orb.className='auto-fx-orb auto-opening-orb rule-dismiss-orb';
  const large=i%4===largeColumns[Math.floor(i/4)],size=g.width*(large?.085+random()*.04:.026+random()*.028),edge=size/2+2;
  const rawX=centerX+rect.width*(.13+(i%4)*.245+(random()-.5)*.18-.5)*spread,rawY=centerY+rect.height*(.12+Math.floor(i/4)*.15+(random()-.5)*.12-.5)*spread;
  const x=Math.max(edge,Math.min(g.width-edge,rawX)),y=Math.max(edge,Math.min(innerHeight-edge,rawY));orb.dataset.sizeClass=large?'large':'small';
  Object.assign(orb.style,{left:(x-size/2)+'px',top:(y-size/2)+'px',width:size+'px',height:size+'px'});layer.append(orb);
  const angle=random()*Math.PI*2,distance=g.width*(.08+random()*.14),dx=Math.max(edge-x,Math.min(g.width-x-edge,Math.cos(angle)*distance)),dy=Math.max(edge-y,Math.min(innerHeight-y-edge,Math.sin(angle)*distance));
  const a=orb.animate([{transform:'translate(0,0) scale(.2)',opacity:0},{offset:.09,transform:`translate(${dx*.15}px,${dy*.15}px) scale(1.15)`,opacity:1},{offset:.58,transform:`translate(${dx*.7}px,${dy*.7}px) scale(1)`,opacity:.9},{transform:`translate(${dx}px,${dy}px) scale(.7)`,opacity:0}],{duration:1050+random()*450,easing:'ease-out',fill:'both'});
  a.id='rule-dismiss-orb-'+i;job.animations.push(a);
 }
 Promise.all(job.animations.map(a=>a.finished)).then(()=>{if(dismissing===job)clearDismissal();},()=>{});
}
document.getElementById('modal').addEventListener('close',stop);
addEventListener('resize',stop);addEventListener('scroll',()=>{if(active?.odds)cancel();},true);reduced.addEventListener('change',()=>{if(reduced.matches)stop();});
globalThis.RuleSheetMotion={sourceBox,prepare,play,cancel,dismiss};
})();
