/* Preserve the original rule DOM; flow it through fixed-height horizontal pages. */
(()=>{'use strict';
const reduced=matchMedia('(prefers-reduced-motion:reduce)');let current=null,cancelledRelease=null;
// A pointer released after its page was hidden must not click the dialog backdrop.
document.addEventListener('pointerdown',()=>{cancelledRelease=null;},true);
document.addEventListener('pointerup',e=>{if(cancelledRelease?.id===e.pointerId)cancelledRelease.until=performance.now()+500;},true);
document.addEventListener('pointercancel',e=>{if(cancelledRelease?.id===e.pointerId)cancelledRelease=null;},true);
document.addEventListener('click',e=>{
 if(!cancelledRelease||e.detail===0)return;const guard=cancelledRelease;cancelledRelease=null;
 if(performance.now()<guard.until&&(e.pointerId===guard.id||e.pointerId===undefined)){e.preventDefault();e.stopImmediatePropagation();}
},true);
function destroy(){if(!current)return;current.stop();current.abort.abort();current.observer.disconnect();current=null;}
function mount(sheet){
 destroy();const copy=sheet.querySelector('#rule-sheet-copy'),flow=document.createElement('div');flow.className='rule-page-flow';
 flow.append(...copy.childNodes);copy.append(flow);
 const abort=new AbortController(),options={signal:abort.signal},prev=sheet.querySelector('#rule-page-prev'),next=sheet.querySelector('#rule-page-next'),number=sheet.querySelector('#rule-page-number');
 const state={sheet,copy,flow,abort,prev,next,index:0,count:1,stride:1,drag:null};current=state;
 const settle=(smooth=true)=>{
  flow.style.transition=smooth&&!reduced.matches?'transform 240ms cubic-bezier(.2,.7,.25,1)':'none';
  flow.style.transform=`translateX(${-state.index*state.stride}px)`;copy.scrollLeft=0;
  copy.dataset.pageIndex=state.index;copy.dataset.pageCount=state.count;
  copy.setAttribute('aria-label',`${sheet.dataset.sheetKind==='odds'?'圖騰賠率':'遊戲規則'}內容，第 ${state.index+1} / ${state.count} 頁`);
  number.textContent=`${state.index+1} / ${state.count}`;const focused=document.activeElement;
  prev.disabled=prev.hidden=state.index===0;next.disabled=next.hidden=state.index===state.count-1;
  if(focused===prev&&prev.disabled||focused===next&&next.disabled)copy.focus({preventScroll:true});
 };
 const go=(index,smooth=true)=>{const target=Math.max(0,Math.min(state.count-1,index));if(target!==state.index){window.GameAudio?.turn(target>state.index);if(sheet.hasAttribute('data-rule-opening'))RuleSheetMotion.cancel();}state.index=target;settle(smooth);};
 const endDrag=(cancelClick=false)=>{if(state.drag){if(cancelClick)cancelledRelease={id:state.drag.id,until:Infinity};if(copy.hasPointerCapture(state.drag.id))copy.releasePointerCapture(state.drag.id);}state.drag=null;copy.classList.remove('rule-dragging');};
 const layout=()=>{
  if(sheet.hidden||!copy.clientWidth||!copy.clientHeight)return;
  endDrag(true);const width=copy.clientWidth,height=copy.clientHeight;flow.style.setProperty('--rule-page-width',width+'px');state.stride=sheet.dataset.sheetKind==='odds'?sheet.querySelector('.rule-copy-viewport').getBoundingClientRect().width:width+24;flow.style.setProperty('--odds-page-gap',Math.max(0,state.stride-width)+'px');
  const layoutSize=width+'x'+height+':'+sheet.dataset.sheetKind;
  if(state.layoutSize&&state.layoutSize!==layoutSize&&sheet.hasAttribute('data-rule-opening'))RuleSheetMotion.cancel();state.layoutSize=layoutSize;
  if(sheet.dataset.sheetKind==='odds')state.count=flow.querySelectorAll(':scope>.odds-page').length;
  else state.count=Math.max(1,Math.ceil((flow.scrollWidth+24)/state.stride));
  go(state.index,false);
 };
 state.layout=layout;state.reset=()=>{endDrag(true);state.index=0;layout();};state.stop=()=>{endDrag(true);settle(false);};
 prev.addEventListener('click',()=>go(state.index-1),options);next.addEventListener('click',()=>go(state.index+1),options);
 sheet.addEventListener('keydown',e=>{
  if(sheet.hidden||e.ctrlKey||e.metaKey||e.altKey)return;
  const target={ArrowLeft:state.index-1,ArrowRight:state.index+1,Home:0,End:state.count-1}[e.key];
  if(target!==undefined){e.preventDefault();go(target);}
 },options);
 copy.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||sheet.hasAttribute('data-rule-opening'))return;
  state.drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),axis:null};copy.setPointerCapture(e.pointerId);flow.style.transition='none';
 },options);
 copy.addEventListener('pointermove',e=>{
  const d=state.drag;if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.axis&&Math.max(Math.abs(dx),Math.abs(dy))>8)d.axis=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';
  if(d.axis!=='x')return;e.preventDefault();copy.classList.add('rule-dragging');
  const blocked=state.index===0&&dx>0||state.index===state.count-1&&dx<0;
  const shift=Math.max(-state.stride*.9,Math.min(state.stride*.9,dx*(blocked?.2:1)));
  flow.style.transform=`translateX(${-state.index*state.stride+shift}px)`;
 },options);
 copy.addEventListener('pointerup',e=>{
  const d=state.drag;if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,elapsed=Math.max(1,performance.now()-d.time);
  const turn=d.axis==='x'&&(Math.abs(dx)>Math.min(45,copy.clientWidth*.18)||Math.abs(dx)>12&&Math.abs(dx)/elapsed>.4);
  endDrag();go(state.index+(turn?(dx<0?1:-1):0));
 },options);
 copy.addEventListener('pointercancel',()=>{endDrag();settle();},options);
 let wheelSum=0,wheelTime=0,wheelLock=0;
 copy.addEventListener('wheel',e=>{
  e.preventDefault();if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
  const now=performance.now();if(now<wheelLock)return;if(now-wheelTime>200)wheelSum=0;wheelTime=now;wheelSum+=e.deltaX;
  if(Math.abs(wheelSum)>=30){go(state.index+(wheelSum>0?1:-1));wheelSum=0;wheelLock=now+300;}
 },{...options,passive:false});
 state.observer=new ResizeObserver(layout);state.observer.observe(copy);const viewport=sheet.querySelector('.rule-copy-viewport');if(viewport)state.observer.observe(viewport);layout();
}
function setContent(html){if(!current)return;current.stop();current.layoutSize=null;current.flow.innerHTML=html;current.reset();}
function show(){current?.reset();}
function hide(){current?.stop();}
document.getElementById('modal').addEventListener('close',()=>{if(!document.getElementById('modal').open)destroy();});
globalThis.RulePages={mount,show,hide,destroy,setContent};
})();
