/* Single pose08 burst (formerly05.5): textured feathers, perspective and drag. */
(()=>{'use strict';
const clamp=x=>Math.max(0,Math.min(1,x));
const contrast=new URLSearchParams(location.search).get('contrast')!=='0';
const gold=new URLSearchParams(location.search).get('gold')==='1';
const accents=!new URLSearchParams(location.search).has('gold');
const coolLight=new URLSearchParams(location.search).get('featherLight')==='blue-gray';
const edgeTint=coolLight?[177,198,222]:[255,224,155];
const edgeGlow=coolLight?[166,188,216]:[255,222,144];
const downScale=new URLSearchParams(location.search).get('spread')==='0'?1:1.5,HEIGHT=750;
function tintGold(source,target=source){
 const p=source.getContext('2d').getImageData(0,0,source.width,source.height),d=p.data;
 for(let k=0;k<d.length;k+=4){if(!d[k+3])continue;const y=(.2126*d[k]+.7152*d[k+1]+.0722*d[k+2])/255;
  const low=y<.72,t=low?y/.72:(y-.72)/.28,a=low?[110,58,12]:[236,176,53],b=low?[236,176,53]:[255,247,205];
  for(let n=0;n<3;n++)d[k+n]=Math.round(a[n]+(b[n]-a[n])*t);
 }
 target.getContext('2d').putImageData(p,0,0);return target;
}
// Keep the feather material and apply reflected light along the edges and roots.
function applyFeatherLight(source,target=source,root=false){
 const q=source.getContext('2d'),p=q.getImageData(0,0,source.width,source.height),d=p.data;
 const light=document.createElement('canvas');light.width=source.width;light.height=source.height;
 const l=light.getContext('2d').createImageData(light.width,light.height),step=root?3:2,w=source.width;
 for(let y=0;y<source.height;y++)for(let x=0;x<w;x++){
  const k=(y*w+x)*4,a=d[k+3]/255;if(!a)continue;
  const above=y>=step?d[((y-step)*w+x)*4+3]/255:0;
  const edge=Math.max(0,a-above),lum=(d[k]+d[k+1]+d[k+2])/765;
  const tip=root?clamp((Math.abs(x-550)-220)/170):.5;
  const nearRoot=root?Math.exp(-((x-550)**2+(y-310)**2)/(60*60)):0;
  const weight=clamp(edge*(.32+.22*tip)+nearRoot*.24*clamp((lum-.4)/.5));
  if(coolLight){
   const r=d[k],g=d[k+1],b=d[k+2];
   const warmth=clamp(Math.min(r-b-3,1.4*(g-b))/18);
   const gray=.2126*r+.7152*g+.0722*b;
   d[k]=r+(gray*.88-r)*warmth;
   d[k+1]=g+(gray*.98-g)*warmth;
   d[k+2]=b+(gray*1.1-b)*warmth;
  }
  for(let n=0;n<3;n++)d[k+n]=Math.round(d[k+n]*(1-weight)+edgeTint[n]*weight);
  l.data[k]=edgeGlow[0];l.data[k+1]=edgeGlow[1];l.data[k+2]=edgeGlow[2];l.data[k+3]=Math.round(a*weight*190);
 }
 target.getContext('2d').putImageData(p,0,0);light.getContext('2d').putImageData(l,0,0);return light;
}
function cleanSprite(atlas,variant){
 const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d',{willReadFrequently:true}),cell=atlas.width/3;
 q.drawImage(atlas,variant*cell,0,cell,atlas.height,0,0,256,256);const p=q.getImageData(0,0,256,256),d=p.data,labels=new Int32Array(65536);let label=0,best=0,largest=0;
 // Retain the main feather island, including its soft fringe; discard detached specks.
 for(let n=0;n<labels.length;n++)if(!labels[n]&&d[n*4+3]>=20){const todo=[n];labels[n]=++label;let count=0;while(todo.length){const a=todo.pop(),x=a%256,y=a>>8;count++;for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const bx=x+dx,by=y+dy,b=by*256+bx;if(bx>=0&&bx<256&&by>=0&&by<256&&!labels[b]&&d[b*4+3]>=20){labels[b]=label;todo.push(b)}}}if(count>largest){largest=count;best=label}}
 const keep=new Uint8Array(65536);let x0=256,y0=256,x1=0,y1=0;
 for(let n=0;n<keep.length;n++)if(labels[n]===best){const x=n%256,y=n>>8;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const bx=x+dx,by=y+dy;if(bx>=0&&bx<256&&by>=0&&by<256)keep[by*256+bx]=1;}}
 for(let n=0;n<keep.length;n++){if(!keep[n])d[n*4+3]=0;if(d[n*4+3]>=20){const x=n%256,y=n>>8;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
 q.putImageData(p,0,0);x0=Math.max(0,x0-2);y0=Math.max(0,y0-2);x1=Math.min(255,x1+2);y1=Math.min(255,y1+2);
 const out=document.createElement('canvas');out.width=x1-x0+1;out.height=y1-y0+1;out.getContext('2d').drawImage(c,x0,y0,out.width,out.height,0,0,out.width,out.height);return out;
}
async function create(starts,emitterAt=()=>({x:0,y:0,angle:0})){
 const atlas=new Image();atlas.src='feather-atlas.webp';await atlas.decode();
 const sprites=[0,1,2].map(i=>{const c=cleanSprite(atlas,i);if(accents){const light=applyFeatherLight(c);c.getContext('2d').drawImage(light,0,0);}return gold?tintGold(c):c;});
 let seed=271828;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},particles=[],burst=starts[7];
 for(let n=0;n<28;n++){
  const group=n<6?'near':n<20?'mid':'far',near=group==='near',far=group==='far',side=n%2?1:-1;
  const angle=n*2.3999632297+.3+(random()-.5)*.24,speed=(near?620+random()*180:840+random()*240)*1.15,inward=n%5<2;
  particles.push({group,side,birth:burst+random()*65,life:1650+random()*550,
   x:side*(near?135+random()*65:155+random()*120),y:-70+random()*75,z:near?95+random()*55:far?-160-random()*90:-25+random()*50,
   vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*(Math.sin(angle)<0?1.2:1),vz:near?650+random()*320:far?-800-random()*420:(random()-.5)*850,
   drag:6+random()*3,wind:inward?-side*(100+random()*90):(random()-.5)*140,fall:65+random()*45,length:near?78+random()*34:far?34+random()*12:36+random()*24,
   roll:random()*Math.PI*2,spin:(random()-.5)*28,glideSpin:(random()-.5)*2.2,yaw:random()*Math.PI,yawSpeed:1.8+random()*1.8,
   phase:random()*Math.PI*2,variant:n%3,opacity:far?.65+random()*.18:near?.94:.82+random()*.13});
  const p=particles[particles.length-1];p.emitter={...emitterAt(p.birth)};
 }
 const end=Math.ceil(Math.max(...particles.map(p=>p.birth+p.life))/10)*10;
 function project(p,time){
  const t=(time-p.birth)/1000,age=(time-p.birth)/p.life,launch=(1-Math.exp(-p.drag*t))/p.drag,drift=t-launch;
  const z=p.z+p.vz*launch,k=650/(650-z),settle=1-Math.exp(-t*5);
  const localX=(p.x+p.vx*launch+p.wind*drift+Math.sin(t*2.4+p.phase)*32*settle)*k;
  const localY=(p.y+p.vy*launch+p.fall*drift+Math.sin(t*3.5+p.phase)*8*settle)*k;
  const e=p.emitter,cs=Math.cos(e.angle),sn=Math.sin(e.angle),x=550+e.x+localX*cs-localY*sn;
  const baseY=310+e.y+localX*sn+localY*cs,below=Math.max(0,baseY-310),u=clamp(below/80);
  const y=baseY+(downScale-1)*below*u*u*(3-2*u);
  const length=p.length*k,roll=p.roll+p.spin*launch+p.glideSpin*drift+.8*Math.sin(t*4+p.phase)*settle;
  const yaw=p.yaw+p.yawSpeed*t+1.0*Math.sin(t*3+p.phase),flip=Math.cos(yaw);
  const edge=clamp(Math.min(x-length*.6-6,1100-x-length*.6-6,y-length*.6-6,HEIGHT-y-length*.6-6)/35);
  // A finite apparent thickness stays continuous through side-on rotation.
  const breadth=Math.sqrt(.45*.45+(1-.45*.45)*flip*flip);
  const alpha=clamp(age/.025)*clamp((1-age)/.13)*p.opacity*edge;
  return{p,t,z,x,y,length,roll,breadth,alpha,launchSpeed:Math.hypot(p.vx,p.vy,p.vz)*Math.exp(-p.drag*t)};
 }
 const live=time=>particles.filter(p=>time>=p.birth&&time<p.birth+p.life).map(p=>project(p,time)).sort((a,b)=>a.z-b.z);
 function stamp(q,a,soft,sprite){
  if(a.alpha<.10)return;const p=a.p,w=a.length*sprite.width/sprite.height;
  q.save();q.translate(a.x,a.y);q.rotate(a.roll);q.scale(a.breadth,.82+.18*Math.sin(a.t*3+p.phase));q.globalAlpha*=a.alpha;
  if(soft){
   const filters=p.group==='near'?['blur(0.35px)']:[];
   if(contrast&&gold)filters.push('drop-shadow(0 0.6px 0.8px rgba(180,109,15,0.58))','drop-shadow(0 0 3px rgba(255,201,64,0.28))');
   if(filters.length)q.filter=filters.join(' ');
   if(contrast&&!gold){q.shadowColor='rgba(25,47,83,0.52)';q.shadowBlur=2.4;q.shadowOffsetY=1;}
  }
  q.drawImage(sprite,-w/2,-a.length/2,w,a.length);
  q.restore();
 }
 function createDraw(recolor){
  const textures=recolor?sprites.map(recolor):sprites;
  return(q,time,layer='front',soft=true)=>{
   for(const a of live(time)){
    if((a.z<0)!==(layer==='back'))continue;
    stamp(q,a,soft,textures[a.p.variant]);
   }
  };
 }
 function state(time){const a=live(time),sizes=a.map(p=>p.length);return{burstStart:burst,count:28,nearCount:6,midCount:14,farCount:8,active:a.length,
  frontActive:a.filter(p=>p.z>=0).length,backActive:a.filter(p=>p.z<0).length,minLength:sizes.length?Math.min(...sizes):0,maxLength:sizes.length?Math.max(...sizes):0,
  crossedCenter:a.filter(p=>p.p.side*(p.x-550)<0&&p.alpha>.03).length,nearCenter:a.filter(p=>Math.abs(p.x-550)<100&&p.alpha>.03).length,
  minWidthScale:a.length?Math.min(...a.map(p=>p.breadth)):1,
  emitterAtBurst:emitterAt(burst),
  downScale,contrast,gold,accents,
  launchQuadrants:[0,1,2,3].map(i=>particles.filter(p=>(p.vx>=0?0:1)+(p.vy>=0?0:2)===i).length),
  maxLaunchSpeed:a.length?Math.max(...a.map(p=>p.launchSpeed)):0,end};}
 return{draw:createDraw(),createDraw,end,state};
}
window.WingFeathers={create,height:HEIGHT,downScale,contrast,gold,accents,tintGold,applyFeatherLight,coolLight};
})();
