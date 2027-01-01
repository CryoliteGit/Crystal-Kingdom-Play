(()=>{'use strict';
const base=document.currentScript?.src||document.baseURI;
const titleURL=new URL('../../docs/game_design/super_win_warrior_preview/super-rock-board.webp',base).href;
const backingURL=new URL('../../docs/game_design/super_win_warrior_preview/cooled-volcanic-extension.webp',base).href;
const swordURL=new URL('../../docs/game_design/super_win_warrior_preview/warrior-sword-hooked-guard-candidate.webp',base).href;
const rubyURL=new URL('../../docs/game_design/super_win_warrior_preview/ruby-radial-spires.webp',base).href;
async function decode(url){
 const image=new Image();image.src=url;await image.decode();return image;
}
const artwork=Promise.all([decode(titleURL),decode(backingURL),decode(swordURL)])
 .then(([title,backing,sword])=>({title,backing,sword}),error=>({error}));
const rubyArtwork=decode(rubyURL).catch(()=>null);
const coinArtwork=window.BigWinFX?.createCoinTexture?.().catch(()=>null);
const ready=artwork.then(assets=>assets.title??assets);
const boardShine=window.BigWinFX?.boardShine;
// Source artwork is 1536 x 1024. Center the digits between the inward gem tips (697 and 851).
const payoutCenter=774,railOffset=16;
const rails=[[606,payoutCenter,-railOffset],[payoutCenter,1024,railOffset]];
const payoutPath='M80 '+(660-railOffset)+'Q190 777.5 80 '+(895+railOffset)+'H1456Q1346 777.5 1456 '+(660-railOffset)+'Z';
const shineMask=artwork.then(({title})=>{
 if(!title||!boardShine)return null;
 // Build the half-size mask once, using the same slices as the visible trim.
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=512;
 const ctx=canvas.getContext('2d');
 for(const [top,bottom,dy] of [[0,530,0],...rails]){
  ctx.drawImage(title,0,top,1536,bottom-top,0,(top+dy)/2,768,(bottom-top)/2);
 }
 return boardShine.prepareMetalMask(canvas,{goldOnly:true});
}).catch(()=>null);
const entryMs=450,peakOffset=2/3;
const impactMs=entryMs*peakOffset,countDurationMs=1500,countEndMs=impactMs+countDurationMs;
const postCountDurationMs=4000,exitDurationMs=300,exitStartMs=countEndMs+postCountDurationMs,duration=exitStartMs+exitDurationMs;
const clamp01=value=>Math.max(0,Math.min(1,value));
const impactDipMs=75,impactRecoveryMs=165,impactDipPercent=8;
const reboundStartMs=impactMs+impactDipMs,reboundEndMs=reboundStartMs+impactRecoveryMs;
const countTremorStartMs=reboundEndMs-120,countTremorGain=1.65;
const smoothStep=t=>t*t*(3-2*t);
const rubyRevealStart=.2,rubyShineDelayMs=600;
const shineInterval=rubyShineDelayMs+(boardShine?.sweepDuration??800)+(boardShine?.shineRoundGapMs??400);
// Match the formation's projection in game.css, including the visible tips outside the card.
const rubyWidth=1.18,rubyHeight=.86,rubyVisibleHeight=.625;
function rubySurface(width,height){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 return{canvas,ctx:canvas.getContext('2d')};
}
function addLavaSpray(host,seed){
 const randomFor=window.BigWinFX?.coinBurst?.randomFor;
 if(!randomFor)return null;
 const drop=rubySurface(64,96);
 if(!drop.ctx)return null;
 const paint=drop.ctx;
 const outline=new Path2D('M31 5C32 24 42 36 49 48C59 64 56 76 46 84C33 94 15 86 10 70C5 54 19 43 23 29C28 22 27 11 31 5Z');
 const glow=paint.createRadialGradient(31,65,2,31,65,35);
 glow.addColorStop(0,'#fff1a7');
 glow.addColorStop(.28,'#ffbd43');
 glow.addColorStop(.56,'#fb661a');
 glow.addColorStop(.80,'#ca250b');
 glow.addColorStop(1,'#761507');
 paint.fillStyle=glow;
 paint.fill(outline);
 paint.strokeStyle='#f45113';paint.lineWidth=2;paint.stroke(outline);

 const random=randomFor(seed^0xfa91c3b7);
 const gravity=1740;
 const vents=[[219,542],[385,588],[628,590],[1000,545],[1120,588],[1316,591]];
 const particles=[0,5,1,4,2,0,3,5,1,4,0,5].flatMap((vent,index)=>{
  const [x,y]=vents[vent],direction=Math.sign(x-768);
  return Array.from({length:5},(_,i)=>{
   const jet=i===0,velocity=jet?1260+random()*360:690+random()*670;
   return{
    born:135+index*102+i*13+random()*18,x:x+(random()-.5)*20,y:y+(random()-.5)*12,
    vx:direction*(jet?205+random()*310:95+random()*420),outward:direction*(120+random()*210),
    velocity,life:velocity/gravity,riseScale:jet?2.5:1.85,size:jet?23+random()*10:7+random()*11,jet
   };
  });
 });
 // Allocate room for the highest droplet and its stretched silhouette.
 const highest=Math.min(0,...particles.map(p=>p.y-p.riseScale*p.velocity**2/(4*gravity)-p.size*2.2));
 const top=2*Math.floor(highest/2);
 const {canvas,ctx}=rubySurface(960,(1024-top)/2);
 if(!ctx)return null;
 const lastLanding=Math.max(...particles.map(p=>p.born+p.life*1000));
 canvas.className='super-lava-spray';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{
  position:'absolute',left:'-12.5%',top:top/1024*100+'%',width:'125%',height:(1024-top)/1024*100+'%',
  zIndex:'7',pointerEvents:'none'
 });
 host.append(canvas);
 let painted=false;
 const xAt=(p,t)=>p.x+p.vx*t+p.outward*t*t;
 const yAt=(p,t)=>p.y+p.riseScale*(-p.velocity*t+gravity*t*t);
 function render(time,emissionEnd){
  if(painted){ctx.clearRect(0,0,canvas.width,canvas.height);painted=false;}
  if(time<=135||emissionEnd<=135||time>=lastLanding)return;
  ctx.save();ctx.setTransform(.5,0,0,.5,96,-top/2);
  for(const p of particles){
   if(p.born>=emissionEnd||p.born>=time)continue;
   const t=(time-p.born)/1000;
   if(t>=p.life)continue;
   const x=xAt(p,t),y=yAt(p,t),edge=smoothStep(clamp01(Math.min(x+192,1728-x)/80));
   const opacity=edge*smoothStep(clamp01(t/.032))*smoothStep(clamp01((p.life-t)/.13));
   if(opacity<=0)continue;
   if(p.jet&&t<.29){
    const tail=Math.max(0,t-.098),mid=(tail+t)/2,tx=xAt(p,tail),ty=yAt(p,tail);
    const heat=ctx.createLinearGradient(tx,ty,x,y);
    heat.addColorStop(0,'#b6260b00');heat.addColorStop(.40,'#dc330b');heat.addColorStop(1,'#ff9c27');
    ctx.globalAlpha=opacity*(1-t/.29)*.88;
    ctx.lineCap='round';ctx.strokeStyle=heat;ctx.lineWidth=p.size*.65;
    ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo(xAt(p,mid),yAt(p,mid),x,y);ctx.stroke();
   }
   const angle=Math.atan2(p.riseScale*(2*gravity*t-p.velocity),p.vx+2*p.outward*t)-Math.PI/2;
   const stretch=1.08+.57*(1-smoothStep(clamp01(t/.39)));
   ctx.save();
   ctx.globalAlpha=opacity;ctx.translate(x,y);ctx.rotate(angle);
   ctx.drawImage(drop.canvas,-p.size*.68,-p.size*1.14*stretch,p.size*1.36,p.size*2.12*stretch);
   ctx.restore();
   painted=true;
  }
  ctx.restore();
 }
 return{render,destroy:()=>canvas.remove()};
}
function addRubyClusters(ruby,art){
 const layer=rubySurface(768,512),ctx=layer.ctx;
 if(!ctx)return null;
 layer.canvas.className='super-ruby-clusters';layer.canvas.setAttribute('aria-hidden','true');
 ruby.before(layer.canvas);
 // Isolate two faceted tips from the original ruby art and seat them behind the main fan.
 const tips=[
  [464,110,166,410,'M538 114L600 180L625 388L595 432L602 517L553 465L495 327L468 235Z'],
  [854,120,196,411,'M992 126L1046 236L968 349L917 466L858 529L888 353L922 205Z']
 ].map(([x,y,width,height,outline])=>{
  const tip=rubySurface(width,height);
  if(!tip.ctx)return null;
  tip.ctx.translate(-x,-y);tip.ctx.clip(new Path2D(outline));tip.ctx.drawImage(art,0,0);
  return tip.canvas;
 });
 const placements=[
  [408,568,145,442,-.41,0],[585,556,136,476,-.16,1],[712,558,112,403,-.14,0],
  [827,555,120,410,.13,1],[947,550,140,489,.16,0],[1131,566,146,455,.40,1]
 ];
 function render(growth,opacity){
  ctx.clearRect(0,0,768,512);
  if(!opacity)return;
  ctx.globalAlpha=opacity;
  ctx.setTransform(.5,0,0,.5,0,0);
  for(const [x,y,width,height,angle,tip] of placements){
   if(!tips[tip])continue;
   ctx.save();ctx.translate(768+(x-768)*growth,y);ctx.rotate(angle);
   ctx.scale(.42+.58*growth,.16+.84*growth);ctx.drawImage(tips[tip],-width/2,-height,width,height);ctx.restore();
  }
  ctx.resetTransform();
 }
 return{canvas:layer.canvas,render};
}
function prepareRubyShineMask(art,clusters){
 const {canvas,ctx}=rubySurface(768,512);
 const cardWidth=canvas.width/rubyWidth;
 if(clusters)ctx.drawImage(clusters,(canvas.width-cardWidth)/2,0,cardWidth,canvas.height);
 ctx.beginPath();
 ctx.rect(0,0,canvas.width,canvas.height*rubyHeight*rubyVisibleHeight);
 ctx.clip();
 ctx.drawImage(art,0,0,canvas.width,canvas.height*rubyHeight);
 return boardShine.prepareMetalMask(canvas);
}
function createSwordShine(art){
 const scale=.5;
 const {canvas,ctx}=rubySurface(art.naturalWidth*scale,art.naturalHeight*scale);
 const blade={x:438,y:396,width:148,height:1132};
 const x=blade.x*scale,y=blade.y*scale,w=blade.width*scale,h=blade.height*scale;
 const mask=rubySurface(w,h);
 if(!ctx||!mask.ctx)return null;
 mask.ctx.drawImage(art,blade.x,blade.y,blade.width,blade.height,0,0,w,h);
 const pixels=mask.ctx.getImageData(0,0,w,h),p=pixels.data;
 // Keep the neutral steel and avoid lighting the gold ornament over the blade.
 for(let i=0;i<p.length;i+=4){
  const chroma=Math.max(p[i],p[i+1],p[i+2])-Math.min(p[i],p[i+1],p[i+2]);
  p[i+3]=p[i+3]>12?p[i+3]*(1-smoothStep(clamp01((chroma-10)/24))):0;
 }
 mask.ctx.putImageData(pixels,0,0);
 canvas.className='super-falling-sword super-sword-shine';
 canvas.setAttribute('aria-hidden','true');
 canvas.style.mixBlendMode='screen';
 let painted=false;
 function render(sweep,opacity){
  if(painted)ctx.clearRect(x,y,w,h);
  painted=opacity>0;
  if(!painted)return;
  const bandHeight=76,start=(h+bandHeight)*sweep-bandHeight;
  ctx.save();ctx.translate(x,y);
  const band=ctx.createLinearGradient(0,start,-12,start+bandHeight);
  band.addColorStop(0,'rgba(188,219,255,0)');
  band.addColorStop(.3,'rgba(211,234,255,.40)');
  band.addColorStop(.55,'#fafdff');
  band.addColorStop(.7,'rgba(221,238,255,.64)');
  band.addColorStop(1,'rgba(188,219,255,0)');
  ctx.globalAlpha=opacity*.89;
  ctx.fillStyle=band;ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask.canvas,0,0);
  ctx.restore();
 }
 return{canvas,render};
}
function rubyMeteorTrail(){
 const {canvas,ctx}=rubySurface(256,48);
 if(!ctx)return null;
 const paint=(shape,stops)=>{
  const heat=ctx.createLinearGradient(0,0,256,0);
  for(const [offset,color] of stops)heat.addColorStop(offset,color);
  ctx.fillStyle=heat;ctx.fill(new Path2D(shape));
 };
 // The hot end is under the shard, with fine streaks stretching back along its path.
 paint('M0 24Q125 20 229 5Q251 9 256 24Q250 39 224 41Q104 28 0 24Z',[
  [0,'rgba(245,33,10,0)'],[.48,'rgba(245,40,10,.12)'],[.83,'rgba(255,66,11,.42)'],[1,'rgba(255,120,36,.57)']
 ]);
 paint('M0 24L210 15Q241 10 256 24Q241 35 207 32Z',[
  [0,'rgba(255,60,12,0)'],[.43,'rgba(255,63,13,.32)'],[.79,'rgba(255,108,19,.84)'],[1,'rgba(255,204,93,.99)']
 ]);
 paint('M43 24L229 20L255 24L229 28Z M29 15L182 13L205 15L181 16Z M101 34L217 32L233 34L217 35Z',[
  [0,'rgba(255,111,32,0)'],[.46,'rgba(255,142,36,.45)'],[.84,'rgba(255,196,85,.96)'],[1,'#fff2b7']
 ]);
 return canvas;
}
const rubyWaveDuration=280;
let cachedWaveFireRing;
function rubyWaveFireRing(){
 if(cachedWaveFireRing)return cachedWaveFireRing;
 const {canvas,ctx}=rubySurface(768,768);
 if(!ctx)return null;
 const radius=382;
 ctx.translate(384,384);
 function heat(from,stops){
  const gradient=ctx.createRadialGradient(0,0,radius*from,0,0,radius);
  for(const [position,color] of stops)gradient.addColorStop(position,color);
  return gradient;
 }
 ctx.fillStyle=heat(.7,[[0,'rgba(241,47,7,0)'],[.44,'rgba(248,65,9,.18)'],[.72,'rgba(255,104,14,.58)'],[.91,'#ffbc37'],[.975,'#ffe781'],[1,'#ff9d24']]);
 ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();
 const flames=new Path2D(),filaments=new Path2D(),highlights=new Path2D();
 let seed=0xe914ad37;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const count=68;
 for(let i=0;i<count;i++){
  const angle=(i+random()*.76)*Math.PI*2/count,s=Math.sin(angle),c=Math.cos(angle);
  const depth=.16+.42*random()**1.65+(i%11===3?.14:0),coreInset=.10+.06*random(),width=.013+random()*.026;
  const root=.964+random()*.031,edgeInset=.27+.06*random();
  const frame=new DOMMatrix([c*radius,s*radius,-s*radius,c*radius,0,0]);
  const end=root-depth;
  // Each pointed tip sits on its local radius, with no sideways offset.
  flames.addPath(new Path2D(`M${root} ${width} L${end} 0 L${root} ${-width*.73} Z`),frame);
  filaments.addPath(new Path2D(`M${root} ${width*.37} L${end+depth*coreInset} 0 L${root} ${-width*.17} Z`),frame);
  if(i%3!==2)highlights.addPath(new Path2D(`M${root} ${-width*.25} L${end+depth*edgeInset} 0 L${root} ${-width*.72} Z`),frame);
 }
 ctx.fillStyle=heat(.27,[[0,'rgba(204,36,6,0)'],[.39,'rgba(226,47,5,.66)'],[.72,'#f25709'],[.89,'#ff9b1b'],[1,'#ffd04a']]);ctx.fill(flames);
 ctx.fillStyle=heat(.32,[[0,'rgba(254,56,7,0)'],[.39,'rgba(255,91,12,.4)'],[.68,'#ff8d18'],[.89,'#ffca44'],[1,'#fff485']]);ctx.fill(filaments);
 ctx.fillStyle=heat(.43,[[0,'rgba(255,105,14,0)'],[.5,'rgba(255,145,24,.5)'],[.87,'#ffde65'],[1,'#fff5a3']]);ctx.fill(highlights);
 return cachedWaveFireRing=canvas;
}
function drawRubyShockwave(ctx,age,fireRing,phase){
 if(age>=rubyWaveDuration)return;
 const progress=age/rubyWaveDuration;
 const radius=42+1380*(1-(1-progress)**2.25),width=48-28*progress;
 const flare=ctx.createRadialGradient(768,520,Math.max(0,radius-width),768,520,radius+width*.26);
 flare.addColorStop(0,'rgba(219,36,8,0)');
 flare.addColorStop(.37,'rgba(250,65,12,.28)');
 flare.addColorStop(.69,'rgba(255,143,33,.64)');
 flare.addColorStop(.83,'#fff2b2');
 flare.addColorStop(1,'rgba(255,121,30,0)');
 ctx.save();ctx.globalAlpha*=(1-progress)**1.2;
 ctx.fillStyle=flare;
 ctx.beginPath();ctx.arc(768,520,radius+width*.26,0,Math.PI*2);ctx.fill();
 if(fireRing){
  ctx.translate(768,520);
  ctx.rotate(phase+age*.0026);
  ctx.drawImage(fireRing,-radius,-radius,radius*2,radius*2);
 }
 ctx.restore();
}
function drawBurstCoin(ctx,face,size,turn){
 const faceWidth=Math.max(.025,Math.abs(Math.cos(turn))),shift=Math.sin(turn)*.073;
 const edge=Math.abs(shift),rim=.487;
 ctx.scale(size,size);
 if(edge>.001){
  // Project the face and the thickness separately so the edge survives a half-turn.
  ctx.beginPath();ctx.moveTo(-edge,-rim);
  ctx.ellipse(edge,0,faceWidth*rim,rim,0,-Math.PI/2,Math.PI/2);
  ctx.ellipse(-edge,0,faceWidth*rim,rim,0,Math.PI/2,Math.PI*1.5);ctx.closePath();
  const gold=ctx.createLinearGradient(0,-rim,0,rim);
  gold.addColorStop(0,'#8d5012');gold.addColorStop(.33,'#ffe089');gold.addColorStop(.63,'#be811f');gold.addColorStop(1,'#78430e');
  ctx.fillStyle=gold;ctx.fill();
  ctx.save();ctx.clip();ctx.beginPath();
  for(let i=-4;i<=4;i++){const y=i*.095;ctx.moveTo(-.6,y);ctx.lineTo(.6,y);}
  ctx.strokeStyle='#8b5a1e';ctx.lineWidth=.013;ctx.stroke();ctx.restore();
 }
 ctx.drawImage(face,shift-faceWidth/2,-.5,faceWidth,1);
}
function rubyRockSprites(art){
 return Array.from({length:6},(_,index)=>{
  const sprite=rubySurface(112,112),q=sprite.ctx;
  if(!q)return null;
  q.scale(2,2);
  const upper=7+(index*7)%13,left=6+(index*5)%10,right=47-(index*2)%9;
  const shell=new Path2D(`M ${22+index} ${upper} L ${right} ${18+index} L 50 ${30+index%4} L ${24+index*2} 52 L ${left} 39 L 7 ${22+index} Z`);
  q.clip(shell);
  const x=[410,504,548,640,945,976][index],y=[320,186,220,407,203,245][index];
  q.drawImage(art,x,y,44,54,0,0,56,56);
  const facet=new Path2D(`M ${22+index} ${upper} L ${right} ${18+index} L 30 33 L 7 ${22+index} Z`);
  q.fillStyle='rgba(255,125,130,.38)';q.fill(facet);
  q.fillStyle='rgba(75,0,21,.35)';q.fill(new Path2D('M30 33L50 29L49 46L26 54Z'));
  q.lineWidth=2.4;q.strokeStyle='rgba(255,112,119,.58)';q.stroke(shell);
  return sprite.canvas;
 });
}
function createRubyScatter(art,seed,coin){
 const sprites=rubyRockSprites(art);
 if(sprites.includes(null))return null;
 const trail=rubyMeteorTrail();
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Two staggered passes over the circle keep all directions represented.
 const phase=random()*Math.PI*2;
 const fireRing=rubyWaveFireRing();
 const sizeRanges=[[209,64],[124,40],[65,21],[124,40],[65,21]];
 const fragments=Array.from({length:30},(_,index)=>{
  const direction=phase+(index%15)*Math.PI*2/15+(random()-.5)*.27;
  const baseSpeed=(index<15?1660:2150)+random()*660;
  const speed=baseSpeed*1.9;
  const [minSize,variation]=sizeRanges[index%sizeRanges.length];
  const born=(index<15?0:20)+random()*25;
  const x=768+(random()-.5)*42,y=520+(random()-.5)*28,size=minSize+random()*variation;
  return{born,x,y,vx:Math.cos(direction)*speed,vy:Math.sin(direction)*speed,
   size,angle:random()*Math.PI*2,spin:(random()-.5)*16,direction,speed,
   trailLength:Math.min(600,size*2.6+(baseSpeed-1660)*.085),trailWidth:Math.min(138,size*.85),
   tailPhase:index*3,isCoin:Boolean(coin&&index%2),sprite:sprites[index%sprites.length],until:Infinity};
 });
 return{fireRing,phase,trail,fragments,coin};
}
function paintRubyScatter(ctx,age,{fireRing,phase,trail,fragments,coin},fade=1){
 drawRubyShockwave(ctx,age,fireRing,phase);
 for(const p of fragments){
  const elapsed=age-p.born;
  if(elapsed<0||age>=p.until)continue;
  const t=elapsed/1000,alpha=smoothStep(clamp01(elapsed/45))*fade;
  const turn=p.angle+p.spin*t;
  ctx.save();
  ctx.translate(p.x+p.vx*t,p.y+p.vy*t);
  if(trail){
   const length=Math.min(p.trailLength*(.94+.06*Math.sin(elapsed*.021+p.tailPhase)),p.speed*t+p.size*.15);
   ctx.rotate(p.direction);
   ctx.globalAlpha=alpha*.9;
   ctx.drawImage(trail,p.size*.12-length,-p.trailWidth/2,length,p.trailWidth);
   ctx.rotate(-p.direction);
  }
  ctx.globalAlpha=alpha;ctx.rotate(turn);
  if(p.isCoin)drawBurstCoin(ctx,coin,p.size,turn);
  else{
   ctx.scale(1,.52+.48*Math.abs(Math.cos(turn)));
   ctx.drawImage(p.sprite,-p.size/2,-p.size/2,p.size,p.size);
  }
  ctx.restore();
 }
}
function addRubyBurst(host,art,seed,coin){
 const {canvas,ctx}=rubySurface(768,1364);
 if(!ctx)return null;
 const scatter=createRubyScatter(art,seed,coin);
 if(!scatter)return null;
 const {trail,fragments}=scatter;
 canvas.className='super-ruby-burst';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
 const stage=host.parentElement;
 host.append(canvas);
 const clear=()=>ctx.clearRect(0,0,canvas.width,canvas.height);
 const edgeTime=(pos,speed,min,max)=>speed>0?(max-pos)/speed:speed<0?(min-pos)/speed:Infinity;
 let projection=null,lastExit=Infinity,painted=false,layoutDirty=true,layoutPose;
 function render(age,pose){
  if(age<0||age>=lastExit){
   if(painted){clear();painted=false;}
   return;
  }
  if(layoutDirty||pose!==layoutPose){
   // Counter the card transform so the canvas still covers the game during a SKIP.
   const card=host.getBoundingClientRect(),view=stage.getBoundingClientRect();
   const scale=card.width/parseFloat(getComputedStyle(host).width);
   if(!(scale>.001)){canvas.hidden=true;return;}
   canvas.hidden=false;
   const unit=card.width/1536,left=view.left-card.left,top=view.top-card.top;
   Object.assign(canvas.style,{left:left/scale+'px',top:top/scale+'px',width:view.width/scale+'px',height:view.height/scale+'px'});
   layoutDirty=false;layoutPose=pose;
   if(!projection){
    // Lock the launch to the card's position at ignition, then fly in game coordinates.
    const scaleX=canvas.width/view.width,scaleY=canvas.height/view.height;
    projection=[scaleX*unit,0,0,scaleY*unit,-scaleX*left,-scaleY*top];
    lastExit=rubyWaveDuration;
    for(const p of fragments){
     const margin=Math.max(p.size*Math.SQRT1_2,trail?Math.hypot(p.trailLength,p.trailWidth/2):0);
     const horizontal=edgeTime(p.x,p.vx,left/unit-margin,(left+view.width)/unit+margin);
     const vertical=edgeTime(p.y,p.vy,top/unit-margin,(top+view.height)/unit+margin);
     p.until=p.born+1000*Math.min(horizontal,vertical);
     lastExit=Math.max(lastExit,p.until);
    }
   }
  }
  clear();painted=true;
  ctx.setTransform(...projection);
  paintRubyScatter(ctx,age,scatter);
  ctx.resetTransform();
 }
 return{render,refit:()=>{layoutDirty=true;},destroy:()=>canvas.remove()};
}
function createSymbolBurst(seed,{rubyScale=1}={}){
 const duration=460;
 let scatter=null;
 Promise.all([rubyArtwork,coinArtwork]).then(([art,coin])=>{
  if(!art)return;
  scatter=createRubyScatter(art,seed,coin);
  if(scatter&&rubyScale!==1)for(const fragment of scatter.fragments)if(!fragment.isCoin)fragment.size*=rubyScale;
 }).catch(()=>{});
 return{duration,render(ctx,x,y,size,age,reduced){
  if(!scatter||age>=duration)return;
  ctx.save();
  ctx.beginPath();ctx.rect(x-size/2,y-size/2,size,size);ctx.clip();
  ctx.translate(x,y);
  ctx.scale(size/2920,size/2920);
  ctx.translate(-768,-520);
  if(reduced){
   ctx.globalAlpha=1-clamp01(age/duration);
   drawRubyShockwave(ctx,125,scatter.fireRing,scatter.phase);
  }else{
   const travel=20+age*(duration-20)/duration;
   paintRubyScatter(ctx,travel,scatter,1-smoothStep(clamp01((age-298)/162)));
  }
  ctx.restore();
 }};
}
function impactDropAt(time,rebound){
 const elapsed=time-impactMs;
 if(elapsed<=0)return 0;
 if(elapsed<impactDipMs)return impactDipPercent*(1-(1-elapsed/impactDipMs)**2);
 return impactDipPercent*(1-rebound);
}
let serial=0,tornadoWarmed=false;
async function mount(host,amountCents,options={}){
 if(!Number.isSafeInteger(amountCents)||amountCents<0)throw Error('Invalid SUPER WIN cents');
 const [assets,rubyArt,metalMask,coinArt]=await Promise.all([artwork,rubyArtwork,shineMask,coinArtwork]);if(assets.error)throw assets.error;
 const reduced=options.reducedMotion??matchMedia('(prefers-reduced-motion: reduce)').matches;
 const key='g01-super-'+(++serial),previousScale=host.style.scale;
 let fire=null,tornado=null,debris=null,lava=null,entry=null,observer=null,disposed=false,time=0,countCompletedAt=null,tornadoFault=null,countComplete=false,swordProgress=0,lastTornadoTime=0,closingEarly=false;
 let offsetX=0,offsetY=0,awardBegan=null;
 let rubyProgress=null;
 function setOffset(x,y){
  if(x!==offsetX){
   offsetX=x;
   if(x)host.style.setProperty('--super-motion-x',x+'%');
   else host.style.removeProperty('--super-motion-x');
  }
  if(y!==offsetY){
   offsetY=y;
   if(y)host.style.setProperty('--super-motion-y',y+'%');
   else host.style.removeProperty('--super-motion-y');
  }
 }
 const format=cents=>(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 try{
  host.classList.add('g01-super-award');
  host.innerHTML='<span class="super-fire-host" aria-hidden="true"></span><svg class="super-payout" viewBox="0 0 1536 1024" aria-hidden="true"><defs><linearGradient id="'+key+'-color" x2="0" y2="1"><stop stop-color="#500c13"/><stop offset=".5" stop-color="#23060b"/><stop offset="1" stop-color="#400910"/></linearGradient><linearGradient id="'+key+'-fade" gradientUnits="userSpaceOnUse" x1="80" x2="1456"><stop stop-color="white" stop-opacity="0"/><stop offset=".2" stop-color="white"/><stop offset=".8" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="'+key+'-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1536" height="1024"><path d="'+payoutPath+'" fill="url(#'+key+'-fade)"/></mask></defs><path d="'+payoutPath+'" fill="url(#'+key+'-color)" mask="url(#'+key+'-mask)"/></svg>';
  const sword=assets.sword.cloneNode();sword.className='super-falling-sword';sword.alt='';host.prepend(sword);
  const ruby=rubyArt?.cloneNode();
  if(ruby){ruby.className='super-ruby-formation';ruby.alt='';ruby.setAttribute('aria-hidden','true');sword.before(ruby);}
  const rubyClusters=ruby?addRubyClusters(ruby,rubyArt):null;
  const rubyShine=ruby&&!reduced&&boardShine?rubySurface(768,512):null;
  let rubyShineMask,rubyShineDrawn=false;
  if(rubyShine?.ctx){
   const layer=rubyShine.canvas;
   layer.className='super-ruby-shine';layer.setAttribute('aria-hidden','true');
   Object.assign(layer.style,{
    position:'absolute',left:(1-rubyWidth)*50+'%',top:'0',width:rubyWidth*100+'%',height:'100%',
    zIndex:'1',pointerEvents:'none',mixBlendMode:'screen'
   });
   ruby.after(layer);
   rubyClusters?.render(1,1);
   rubyShineMask=prepareRubyShineMask(rubyArt,rubyClusters?.canvas);
  }
  let rubyBurst=null;
  const backing=assets.backing.cloneNode();backing.className='super-rock-backing';backing.alt='';backing.setAttribute('aria-hidden','true');host.append(backing);
  const picture=assets.title.cloneNode();picture.className='super-title super-rock-body';picture.alt='';picture.setAttribute('aria-hidden','true');host.append(picture);
  const letters=assets.title.cloneNode();letters.className='super-title super-rock-letters';letters.alt='SUPER WIN';host.append(letters);
  for(const [top,bottom,dy] of rails){
   const decor=picture.cloneNode();decor.className='super-rock-decor';
   decor.style.clipPath='inset('+top/1024*100+'% 0 '+(1024-bottom)/1024*100+'% 0)';
   decor.style.translate='0 '+dy/1024*100+'%';
   host.append(decor);
  }
  const shine=!reduced&&metalMask?rubySurface(768,512):null;
  const swordShine=shine?.ctx?createSwordShine(assets.sword):null;
  if(swordShine)sword.after(swordShine.canvas);
  let shinePainted=false;
  if(shine?.ctx){shine.canvas.className='super-board-shine';shine.canvas.setAttribute('aria-hidden','true');host.append(shine.canvas);}
  const number=document.createElement('strong');number.className='super-amount';number.style.top=payoutCenter/1024*100+'%';number.textContent='0.00';host.append(number);
  const fireHost=host.querySelector('.super-fire-host');
  const fireOptions={mode:'bubble',smallStartRange:[2200,exitStartMs-960]};
  if(!reduced&&window.SuperEffectsWorker){
   fire=await SuperEffectsWorker.create('fire',fireOptions,async()=>{
    const staging=document.createElement('div'),fx=await SuperWinFire.create([staging],fireOptions);
    return{...fx,getCanvas:()=>staging.querySelector('canvas'),getCanvases:()=>[staging.querySelector('canvas')]};
   });
   const canvas=fire.getCanvas();canvas.className='fire';fireHost.append(canvas);
  }else fire=await SuperWinFire.create([fireHost],fireOptions);
  if(!reduced){
   const tornadoOptions={variant:'01',splitDepth:true,cacheIntro:true};
   tornado=await SuperTornadoFX.create(tornadoOptions);
   // Warm the live geometry/shader branches before revealing the award.
   if(!tornadoWarmed){
    for(let time=250;time<=1300;time+=50){await new Promise(resolve=>setTimeout(resolve,0));tornado.render(time);}
    tornadoWarmed=true;
   }
   tornado.render(0);
   const back=tornado.getCanvas(),front=tornado.getFrontCanvas();
   back.className='super-tornado-host';
   front.className='super-tornado-host super-tornado-front';
   for(const canvas of [back,front]){
    canvas.dataset.variant='01';canvas.setAttribute('aria-hidden','true');
   }
   host.append(back);
   (swordShine?.canvas??sword).after(front);
   const seed=tornado.getState().seed;
   lava=addLavaSpray(host,seed);
   if(ruby)rubyBurst=addRubyBurst(host,rubyArt,seed,coinArt);
   const debrisPlan={seed,eventPlan:[{start:reboundEndMs,kind:'small',center:768,seed,countPerWave:10}]};
   debris=SuperRockDebris.create([host],{
    art:{period:duration,getState:()=>debrisPlan},
    reduced:{matches:false},warm:assets.title,cool:assets.backing
   });
  }
  const metrics=document.createElement('canvas').getContext('2d');if(!metrics)throw Error('SUPER WIN text Canvas unavailable');
  function fit(){
   if(disposed)return;number.style.fontSize='10.8cqw';const font=getComputedStyle(number);metrics.font=font.fontWeight+' '+font.fontSize+' '+font.fontFamily;
   const width=metrics.measureText(format(amountCents)).width,available=host.clientWidth*.82/1.2;
   if(width>available)number.style.fontSize=(10.8*available/width)+'cqw';
   rubyBurst?.refit();
  }
  entry=host.animate([{transform:'scale(.55)',opacity:0,easing:'cubic-bezier(.2,.75,.3,1)'},{transform:'scale(1)',opacity:1,offset:1/3},{transform:'scale(1.04)',opacity:1,offset:peakOffset},{transform:'scale(1)',opacity:1}],{duration:entryMs,fill:'both',easing:'linear'});entry.pause();
  function render(value){
   if(disposed)return;time=Math.max(0,Math.min(duration,value));
   const exit=reduced?0:Math.max(0,Math.min(1,(time-exitStartMs)/exitDurationMs));host.style.scale=String(1-exit*exit);
   // An already queued RAF can carry a timestamp just before the count SKIP.
   countComplete=countComplete||reduced||time>=countEndMs;
   const now=performance.now();
   if(time===0||awardBegan===null)awardBegan=now;
   // A count SKIP completes the amount without advancing the impact recovery.
   const impactTime=countComplete?Math.min(time,now-awardBegan):time;
   const rebound=smoothStep(clamp01((impactTime-reboundStartMs)/impactRecoveryMs));
   const entryTime=impactTime<impactMs?impactTime:impactMs+(entryMs-impactMs)*rebound;
   entry.currentTime=reduced?entryMs:entryTime;
   let x=0,y=reduced?0:impactDropAt(impactTime,rebound);
   if(!reduced&&!countComplete&&time>countTremorStartMs){
    const tremorAge=time-countTremorStartMs;
    const envelope=countTremorGain*smoothStep(clamp01(tremorAge/95))*smoothStep(clamp01((countEndMs-time)/140));
    const tremor=SuperRockDebris.tremorAt(tremorAge,9600);
    x=tremor.x*envelope/1536*100;
    y+=tremor.y*envelope/1024*100;
   }
   setOffset(x,y);
   const countAge=Math.max(0,time-impactMs),progress=countComplete?1:clamp01(countAge/countDurationMs);
   // Keep the displayed amount just below the target until the scatter starts.
   const cents=countComplete||amountCents===0?amountCents:Math.min(amountCents-1,Math.round(amountCents*(1-(1-progress)**2)));
   number.textContent=format(cents);
   const pulse=reduced||time<countEndMs||time>=exitStartMs?-1:(time-countEndMs)%(boardShine?.postCountInterval??1200);
   number.style.transform='translateY(-50%) scale('+(1+(pulse>=0&&pulse<320?Math.sin(pulse/320*Math.PI)*.2:0))+')';
   if(shine?.ctx){
    const shineAge=time>=countEndMs&&time<exitStartMs?(time-countEndMs)%shineInterval:-1;
    const {sweep,opacity}=boardShine.sweepAt(shineAge);
    const railPulse=pulse>=0&&pulse<220?Math.sin(pulse/220*Math.PI)*.9:0;
    if(shinePainted)shine.ctx.clearRect(0,0,768,512);
    shinePainted=Boolean(opacity||railPulse);
    if(shinePainted)boardShine.draw(shine.ctx,metalMask,sweep,opacity,railPulse,606-railOffset,340+2*railOffset);
    swordShine?.render(sweep,opacity);
   }
   if(countComplete&&countCompletedAt===null)countCompletedAt=now;
   const {entryEnd,scatterStart,duration:effectDuration}=FireWindMotion;
   const scatterAge=countCompletedAt===null?0:now-countCompletedAt;
   const scatterDuration=effectDuration-scatterStart;
   const scatterProgress=reduced?1:clamp01(scatterAge/scatterDuration);
   if(ruby&&scatterProgress!==rubyProgress){
    rubyProgress=scatterProgress;
    fireHost.style.opacity=String(1-smoothStep(scatterProgress));
    // Reuse the preview's centre-out reveal over the game's scatter interval.
    const reveal=scatterProgress-rubyRevealStart;
    const growth=smoothStep(clamp01(reveal/(1-rubyRevealStart)));
    const opacity=smoothStep(clamp01(reveal/.32));
    ruby.style.opacity=String(opacity);
    ruby.style.transform=`scale(${.32+.68*growth},${.12+.88*growth})`;
    const sides=(1-growth)*18;
    ruby.style.clipPath=`inset(0 ${sides}% 37.5% ${sides}%)`;
    rubyClusters?.render(growth,opacity);
   }
   if(rubyShine?.ctx){
    const age=time-countEndMs-rubyShineDelayMs;
    const pulse=age>=0&&!closingEarly&&time<duration&&scatterProgress===1?age%shineInterval:-1;
    const {sweep,opacity}=boardShine.sweepAt(pulse);
    if(rubyShineDrawn)rubyShine.ctx.clearRect(0,0,768,512);
    rubyShineDrawn=opacity>0;
    if(rubyShineDrawn)boardShine.draw(rubyShine.ctx,rubyShineMask,sweep,opacity*.80,0);
   }
   if(countCompletedAt!==null)rubyBurst?.render(scatterAge,`${entryTime},${y},${exit}`);
   // Keep the base flame on its own clock through count SKIP and stop drawing once hidden.
   if(!ruby||scatterProgress<1)fire.render(reduced?790:Math.min(fire.period,now-awardBegan));
   // A count SKIP stops new fragments but lets any airborne pieces finish.
   if(debris&&now-awardBegan>=reboundEndMs){
    const emissionEnd=countCompletedAt===null?countEndMs:Math.min(countEndMs,countCompletedAt-awardBegan);
    debris.render(now-awardBegan,emissionEnd);
   }
   swordProgress=reduced||countComplete?1:clamp01(time/impactMs);
   const swordTransform='translate(-50%, '+(-150*(1-swordProgress**2.7))+'%)';
   sword.style.transform=swordTransform;
   if(swordShine)swordShine.canvas.style.transform=swordTransform;
   if(tornado){
    // Keep the authored entrance and spread the steady rotation across the count.
    const countPhase=countAge<=entryEnd?countAge:entryEnd+(scatterStart-entryEnd)*(countAge-entryEnd)/(countDurationMs-entryEnd);
    const effectTime=countComplete
     ?Math.min(effectDuration,scatterStart+scatterAge)
     :Math.min(scatterStart,countPhase);
    if(effectTime!==lastTornadoTime){
     try{tornado.render(effectTime);lastTornadoTime=effectTime;}
     catch(error){tornadoFault=String(error.message||error);tornado.destroy();tornado=null;lava?.destroy();lava=null;console.warn('SUPER tornado unavailable; keeping the base flame',error);}
    }
   }
   if(lava){
    // After a SKIP, let the airborne lava land without spawning the skipped jets.
    const liveCountEnd=countCompletedAt===null?countDurationMs:clamp01((countCompletedAt-awardBegan-impactMs)/countDurationMs)*countDurationMs;
    lava.render(countCompletedAt===null?countAge:liveCountEnd+scatterAge,liveCountEnd);
   }
   host.dataset.time=String(Math.round(time));host.dataset.amountCents=String(cents);
  }
  fit();render(0);observer=new ResizeObserver(fit);observer.observe(options.container||host);
  return{duration,render,fit,start(now){awardBegan=now;},renderExit(elapsed){closingEarly=true;render(exitStartMs+Math.max(0,Math.min(exitDurationMs,elapsed)));},
   getState:()=>({time,disposed,amountCents,countComplete,countStartMs:impactMs,countEndMs,postCountDurationMs,exitStartMs,exitDurationMs,renderer:'super-flame-bubbles-tornado-01',swordProgress,tornadoVariant:'01',tornadoDelayMs:impactMs,tornado:tornado?.getState()??null,tornadoFault,fire:fire.getState(),rubyProgress}),
   destroy(){if(disposed)return;disposed=true;observer.disconnect();entry.cancel();debris?.destroy();lava?.destroy();rubyBurst?.destroy();tornado?.destroy();fire.destroy();host.style.scale=previousScale;setOffset(0,0);host.replaceChildren();host.classList.remove('g01-super-award');}};
 }catch(error){observer?.disconnect();entry?.cancel();debris?.destroy();lava?.destroy();rubyBurst?.destroy();tornado?.destroy();fire?.destroy();host.style.scale=previousScale;setOffset(0,0);host.replaceChildren();host.classList.remove('g01-super-award');throw error;}
}
window.SuperWinFX={mount,ready,duration,createSymbolBurst,assets:{title:titleURL,backing:backingURL,sword:swordURL,ruby:rubyURL}};
})();
