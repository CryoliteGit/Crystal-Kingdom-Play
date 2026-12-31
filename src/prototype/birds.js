// Approved muted left/right bird visits; no game state or reel RNG is read.
(()=>{'use strict';
const game=document.querySelector('.game'),sky=game?.querySelector('#town-cloud-sky path')?.getAttribute('d');if(!sky)return;
const {frames,configs,size}=BirdDynamics,seed=281028,model=BirdDynamics.create(seed),id='town-bird';
function sprite(i){const f=frames[i],[x,y,w,h]=f.rect,k=f.factor;return `<svg class="bird-pose" data-pose="${i}" x="${(x-f.anchor[0])*k}" y="${(y-f.anchor[1])*k}" width="${w*k}" height="${h*k}" viewBox="${f.rect.join(' ')}" overflow="hidden" opacity="0"><image href="${f.asset}" width="1536" height="1024"/></svg>`;}
game.insertAdjacentHTML('beforeend',`<svg class="scene-birds" viewBox="0 0 941 1672" aria-hidden="true"><defs><clipPath id="${id}-sky"><path d="${sky}" clip-rule="evenodd"/></clipPath></defs>${configs.map(c=>`<g data-town-bird="${c.id}"><ellipse class="bird-contact-shadow" cx="${c.perch.x}" cy="${c.perch.y}" rx="3.5" ry=".65" fill="#1c1a13" opacity="0"/><g class="bird-occlusion"><g class="town-bird">${frames.map((_,i)=>sprite(i)).join('')}</g></g></g>`).join('')}</svg>`);
const svg=game.querySelector('.scene-birds'),nodes=configs.map(c=>{const n=svg.querySelector('[data-town-bird="'+c.id+'"]');return {id:c.id,bird:n.querySelector('.town-bird'),occlusion:n.querySelector('.bird-occlusion'),poses:[...n.querySelectorAll('.bird-pose')],shadow:n.querySelector('.bird-contact-shadow'),activeFrame:undefined};});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let time=0,last=0,frame=0,loaded=false,failed=false,inView=!('IntersectionObserver' in window),poses={};
const canAnimate=()=>loaded&&inView&&!document.hidden&&!reduced.matches&&game.dataset.scene==='main';
function draw(){poses=Object.fromEntries(configs.map(c=>[c.id,model.poseAt(time,c.id)]));for(const b of nodes){const p=poses[b.id];b.bird.setAttribute('visibility',p.visible?'visible':'hidden');b.bird.setAttribute('transform',`translate(${p.x} ${p.y}) rotate(${p.angle}) scale(${size*p.direction} ${size})`);b.occlusion.setAttribute('clip-path',p.occlude?`url(#${id}-sky)`:'none');if(b.activeFrame!==p.frame){if(b.activeFrame!==undefined)b.poses[b.activeFrame].setAttribute('opacity',0);b.poses[p.frame].setAttribute('opacity',1);b.activeFrame=p.frame;}b.shadow.setAttribute('opacity',p.shadow);}}
function birdTick(now){frame=0;if(!canAnimate())return;time+=Math.min((now-last)/1000,.1);last=now;draw();frame=requestAnimationFrame(birdTick);}
function sync(){if(frame){cancelAnimationFrame(frame);frame=0;}if(canAnimate()){last=performance.now();frame=requestAnimationFrame(birdTick);}}
new MutationObserver(sync).observe(game,{attributes:true,attributeFilter:['data-scene']});
document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();}).observe(game);
Promise.all([...new Set(frames.map(f=>f.asset))].map(src=>{const image=new Image();image.src=src;return image.decode();})).then(()=>{loaded=true;draw();svg.classList.add('ready');sync();}).catch(()=>{failed=true;svg.remove();});
window.TownBirds={state:()=>({time,seed,loaded,failed,inView,running:!!frame,poses,storage:model.storage()})};
})();
