// Approved short leaf visits, behind the live controls and reels.
(()=>{'use strict';
const game=document.querySelector('.game');if(!game)return;
const art={"file":"../../assets/images/prototype/leaves/leaf-atlas.webp","width":1536,"height":1024,"frames":[{"rect":[0,0,512,512],"anchor":[271.0,279.5]},{"rect":[512,0,512,512],"anchor":[791.0,282.5]},{"rect":[1024,0,512,512],"anchor":[1297.5,283.0]},{"rect":[0,512,512,512],"anchor":[286.0,742.0]},{"rect":[512,512,512,512],"anchor":[792.0,741.0]},{"rect":[1024,512,512,512],"anchor":[1302.0,756.0]}]},seed=281028,model=LeafDynamics.create(seed,600,{streaming:true,diagnostics:false});
const ground='M0 1166H194V1255H747V1166H941V1672H0Z',id='town-leaf';
function leaf(i){const f=art.frames[i],[x,y,w,h]=f.rect;return `<g data-town-leaf="${i}"><defs><filter id="${id}-${i}-shadow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation=".5"/></filter></defs><ellipse class="leaf-shadow" filter="url(#${id}-${i}-shadow)" fill="#211d13"/><g class="leaf-surface"><svg class="leaf-pose" x="${x-f.anchor[0]}" y="${y-f.anchor[1]}" width="${w}" height="${h}" viewBox="${f.rect.join(' ')}" overflow="hidden"><image href="${art.file}" width="${art.width}" height="${art.height}"/></svg></g><path class="leaf-edge" fill="none" stroke="#827048" stroke-width=".65"/></g>`;}
game.insertAdjacentHTML('beforeend',`<svg class="scene-leaves" viewBox="0 0 941 1672" aria-hidden="true"><defs><clipPath id="${id}-ground"><path d="${ground}"/></clipPath></defs><g clip-path="url(#${id}-ground)">${[0,1,2].map(leaf).join('')}</g></svg>`);
const svg=game.querySelector('.scene-leaves'),nodes=[...svg.querySelectorAll('[data-town-leaf]')].map(n=>({group:n,surface:n.querySelector('.leaf-surface'),shadow:n.querySelector('.leaf-shadow'),blur:n.querySelector('feGaussianBlur'),edge:n.querySelector('.leaf-edge')}));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let loaded=false,failed=false,inView=!('IntersectionObserver' in window),frame=0,last=0,time=0;
const canAnimate=()=>loaded&&inView&&!document.hidden&&!reduced.matches&&game.dataset.scene==='main';
function draw(){for(let i=0;i<3;i++){const n=nodes[i],s=model.sample(time,i),r=model.render(s);
 n.group.setAttribute('visibility',r.visible?'visible':'hidden');n.surface.setAttribute('transform','matrix('+r.matrix.join(' ')+')');n.surface.dataset.face=r.front?'front':'back';n.surface.style.filter=`brightness(${r.brightness.toFixed(4)}) saturate(${r.front?.85:.63})`;
 const sh=r.shadow;n.shadow.setAttribute('cx',sh.x);n.shadow.setAttribute('cy',sh.y);n.shadow.setAttribute('rx',sh.rx);n.shadow.setAttribute('ry',sh.ry);n.shadow.setAttribute('opacity',sh.opacity);n.blur.setAttribute('stdDeviation',sh.blur);
 const [a,b,c,d]=r.matrix,area=Math.abs(a*d-b*c),length=Math.hypot(a,b)*Math.hypot(c,d),edgeOn=length>0?Math.max(0,1-area/length/.12):0,span=LeafShapes[s.shape].span*.35,u=Math.hypot(a,b)>Math.hypot(c,d)?[a,b]:[c,d];n.edge.setAttribute('d',`M${r.x-u[0]*span} ${r.y-u[1]*span}L${r.x+u[0]*span} ${r.y+u[1]*span}`);n.edge.setAttribute('opacity',edgeOn*.55);
}}
function tick(now){frame=0;if(!canAnimate())return;if(now-last>=1000/30){time+=Math.min((now-last)/1000,.1);last=now;draw();}frame=requestAnimationFrame(tick);}
function sync(){if(frame){cancelAnimationFrame(frame);frame=0;}if(canAnimate()){last=performance.now();frame=requestAnimationFrame(tick);}}
new MutationObserver(sync).observe(game,{attributes:true,attributeFilter:['data-scene']});
document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();}).observe(game);
const image=new Image();image.src=art.file;image.decode().then(()=>{loaded=true;draw();svg.classList.add('ready');sync();}).catch(()=>{failed=true;svg.remove();});
window.TownLeaves={state:()=>({time,seed,loaded,failed,inView,running:!!frame,storage:model.storage()})};
})();
