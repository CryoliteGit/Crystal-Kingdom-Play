(()=>{'use strict';
const BASE=document.currentScript?.src||document.baseURI;
const ASSETS={atlas:'../../assets/images/hud/win-tiers/super-fire/prominence-atlas.webp',tongues:'../../assets/images/hud/win-tiers/super-fire/tongue-atlas.webp'};
for(const key of Object.keys(ASSETS))ASSETS[key]=new URL(ASSETS[key],BASE).href;
const resources=Promise.all(Object.entries(ASSETS).map(async([key,url])=>{const image=new Image();image.src=url;await image.decode();return[key,image];})).then(Object.fromEntries).catch(error=>({error}));
const sequenceFactory={create:createAmbient};
const CELL=256,COUNT=24;
const W=768,H=512,FW=384,FH=256,PERIOD=9600,START=350,EVENTS=[START,5150],DURATION=1370,ROOT_Y=510,SPEED=.008,CUT=.28;
const HOLD_START=440,HOLD_END=740,HOLD_RATIO=.5,HOLD_SAVED=(HOLD_END-HOLD_START)*(1-HOLD_RATIO),HOLD_PLAY_END=HOLD_END-HOLD_SAVED;
const authoredPhase=t=>t<=HOLD_START?t:t<HOLD_PLAY_END?HOLD_START+(t-HOLD_START)/HOLD_RATIO:t+HOLD_SAVED;
const playbackPhase=t=>t<=HOLD_START?t:t<HOLD_END?HOLD_START+(t-HOLD_START)*HOLD_RATIO:t-HOLD_SAVED;
// Small bubbles skip the connected hold and thinning phase at full expansion.
const SMALL_BREAK_PHASE=850,SMALL_SKIP=SMALL_BREAK_PHASE-HOLD_START,SMALL_DURATION=DURATION-SMALL_SKIP;
const bubblePhase=(t,small)=>small?(t<HOLD_START?t:t+SMALL_SKIP):authoredPhase(t);
const eventDuration=event=>event?.kind==='small'?SMALL_DURATION:DURATION-HOLD_SAVED;
const BUBBLE_RANGE=[160,1376],BUBBLE_SPAN=.72,CORE_RISE_START=.5,CORE_RISE_END=.75;
const riseTime=progress=>25+415*(.5-Math.sin(Math.asin(1-2*progress)/3));
function bubbleAnchors(route,event=null){const [left,right]=BUBBLE_RANGE,span=(right-left)*BUBBLE_SPAN;if(event){const radius=span*event.scale/2,sign=route==='W-to-S'?1:-1;return[event.center-sign*radius,event.center+sign*radius];}return route==='W-to-S'?[left,left+span]:[right,right-span];}
function mixSeed(value){value^=value>>>16;value=Math.imul(value,0x7feb352d);value^=value>>>15;value=Math.imul(value,0x846ca68b);return(value^(value>>>16))>>>0;}
function planBubbles(seed,smallStartRange=[2200,3699],frequentBubbles=false,reverseVariants=false){
 const [left,right]=BUBBLE_RANGE,span=(right-left)*BUBBLE_SPAN;
 const specs=frequentBubbles?[
  {kind:'large',start:350,scale:1,salt:0x17a53d91},
  {kind:'small',range:[1800,2200],scale:.5,salt:0x6e35a2b7},
  {kind:'large',start:3550,scale:1,salt:0x42867bd3},
  {kind:'large',start:5150,scale:1,salt:0x3f4a1c65},
  {kind:'small',range:[6600,7000],scale:.5,salt:0x582de619},
  {kind:'large',start:8350,scale:1,salt:0x24a7539f}
 ]:[{kind:'large',start:EVENTS[0],scale:1,salt:0x17a53d91},{kind:'small',scale:.5,salt:0x6e35a2b7},{kind:'large',start:EVENTS[1],scale:1,salt:0x3f4a1c65}];
 return specs.map(spec=>{
  const eventSeed=mixSeed(seed^spec.salt),radius=span*spec.scale/2,u=mixSeed(eventSeed^0x59b06c83)/4294967296;
  const positionRoll=mixSeed(eventSeed^0x71d924ab)/4294967296,position=spec.kind==='large'&&positionRoll<.6?(positionRoll<.3?0:1):u;
  const range=spec.range??smallStartRange;
  return{kind:spec.kind,start:spec.start??range[0]+Math.floor(mixSeed(eventSeed^0x2c8175d9)/4294967296*(range[1]-range[0]+1)),scale:spec.scale,center:left+radius+(right-left-2*radius)*position,seed:eventSeed,route:eventSeed&1?'E-to-N':'W-to-S',...(reverseVariants?{reverse:spec.kind==='large'&&(mixSeed(eventSeed^0x697bd125)&1)===1}:{})};
 });
}
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);},mod=(x,n)=>(x%n+n)%n;
function pose(t){
 const source=smooth(0,120,t)*(1-smooth(540,700,t)),landing=smooth(410,540,t)*(1-smooth(990,1240,t));
 return{local:t,source,landing,head:Math.min(Math.PI+.12,Math.max(0,(t-80)*SPEED)),upperTail:t<700?0:CUT+(t-700)*SPEED,lowerTip:t<700?CUT:CUT*(1-clamp((t-700)/200)),neck:1-smooth(570,700,t),split:t>=700,
 stage:t<0?'底焰持續燃燒':t<80?'噴口翻湧':t<475?'持續供火、沿弧噴發':t<570?'火橋連接、沿途翻燃':t<700?'供火減弱、短頸耗散':t<1100?'斷流、前進沒入與尾焰回落':t<1370?'落點翻湧、融回底焰':'底焰持續燃燒'};
}
function bubblePose(t,seed,route){
 const rise=smooth(25,440,t),collapse=smooth(850,1260,t),visible=smooth(0,85,t)*(1-smooth(1260,1370,t));
 const widthScale=.16+.84*rise,birthEnergy=1-smooth(.65,1,rise),cavityClear=smooth(.01,.12,rise)*(1-collapse);
 const breakFraction=(seed>>>8)&1?.7:.3,[from,to]=bubbleAnchors(route),cut=Math.acos(Math.sign(to-from)*(1-2*breakFraction)),coreFade=smooth(CORE_RISE_START,CORE_RISE_END,rise),rip=smooth(710,810,t),opening=.27*smooth(780,910,t)+1.64*smooth(910,1260,t);
 return{local:t,rise,collapse,visible,cut,breakFraction,coreFade,rip,opening,widthScale,birthEnergy,cavityClear,heightScale:rise*(1-.93*collapse),roots:visible*(.65+.35*rise),split:t>=800,
 stage:t<0?'火海持續燃燒':rise<CORE_RISE_START?'兩端相連、中空火泡鼓起':rise<CORE_RISE_END?'火泡上升、破口焰心減弱':t<440?'焰心已斷、外焰繼續升起':t<710?'僅外焰維持火環連接':t<810?'外焰拉薄、破口形成':t<1260?'火泡破裂、兩側捲回火海':t<1370?'殘焰融回火海':'火海持續燃燒'};
}
async function create(hosts,{mode='bubble',smallStartRange=[2200,3699],frequentBubbles=false,reverseVariants=false}={}){
 const bubble=mode==='bubble';
 let base=null,disposed=false,views=[],time=0,seed=0,route='W-to-S',state=pose(-START),lastCost=0,geometry=null,phaseTime=-START,playbackLocal=-START,eventPlan=[],currentEvent=null,effectSeed=0,effectScale=1,eventActive=false;
 const offscreenHost=document.createElement('div');
 try{
  const loaded=await resources;if(loaded.error)throw loaded.error;
  const {atlas,tongues}=loaded;if(atlas.naturalWidth!==1536||atlas.naturalHeight!==1024)throw Error('Unexpected prominence atlas size');
  base=await sequenceFactory.create([offscreenHost],{includeCurl:false});
  const baseCanvas=offscreenHost.querySelector('canvas'),anchors=base.getState().registration;
  const raw=document.createElement('canvas');raw.width=1536;raw.height=1024;const rawCtx=raw.getContext('2d',{willReadFrequently:true});if(!rawCtx)throw Error('Prominence material Canvas unavailable');
  rawCtx.drawImage(atlas,0,0);const rgba=rawCtx.getImageData(0,0,1536,1024).data,registered=[];
  for(let frame=0;frame<16;frame++){
   let sum=0,total=0;for(let y=120;y<215;y++)for(let x=28;x<356;x++){const p=((Math.floor(frame/4)*256+y)*1536+frame%4*384+x)*4,w=rgba[p+3]*Math.max(0,rgba[p+1]-155);sum+=y*w;total+=w;}
   registered.push(total?sum/total:174);
  }
  const field=document.createElement('canvas');field.width=FW;field.height=FH;const fieldCtx=field.getContext('2d');if(!fieldCtx)throw Error('Prominence flow Canvas unavailable');
  const pixels=fieldCtx.createImageData(FW,FH),seaPixels=bubble?fieldCtx.createImageData(FW,FH):null,texel=new Float32Array(4),buffer=new Float32Array(FW*FH*4);
  const output=document.createElement('canvas');output.width=W;output.height=H;const ctx=output.getContext('2d',bubble?{willReadFrequently:true}:undefined);if(!ctx)throw Error('Prominence output Canvas unavailable');
  const bubbleLayer=bubble?document.createElement('canvas'):null;
  if(bubbleLayer){bubbleLayer.width=W;bubbleLayer.height=H;}
  const bubbleCtx=bubbleLayer?.getContext('2d',{willReadFrequently:true});if(bubble&&!bubbleCtx)throw Error('Bubble layer Canvas unavailable');
  for(const host of hosts){const canvas=document.createElement('canvas');canvas.className='fire';canvas.width=W;canvas.height=H;host.append(canvas);const context=canvas.getContext('2d');if(!context)throw Error('Prominence view Canvas unavailable');views.push({host,canvas,ctx:context});}
  function replay(){if(disposed)return;seed=crypto.getRandomValues(new Uint32Array(1))[0];eventPlan=bubble?planBubbles(seed,smallStartRange,frequentBubbles,reverseVariants):[];route=seed&1?'E-to-N':'W-to-S';}
  function texture(x,d,clock,out){
   out.fill(0);const phase=mod(clock/45,16),first=Math.floor(phase),blend=phase-first,along=mod(x,280),seam=smooth(250,280,along);
   for(let f=0;f<2;f++){
    const index=(first+f)%16,fy=registered[index]-d*.86;if(fy<8||fy>246)continue;
    for(let wrap=0;wrap<(seam>0?2:1);wrap++){
     const tx=42+(wrap?along-280:along),ty=fy,ix=Math.max(1,Math.min(381,Math.floor(tx))),iy=Math.floor(ty),fx=tx-Math.floor(tx),dy=ty-iy;
     const temporal=(f?blend:1-blend)*(wrap?seam:1-seam);
     for(let k=0;k<4;k++){const right=k&1,down=k>>1,p=((Math.floor(index/4)*256+iy+down)*1536+index%4*384+ix+right)*4;
      const matte=smooth(3,65,rgba[p+3])*smooth(50,145,rgba[p])*smooth(-5,60,rgba[p]-rgba[p+2]);
      const a=rgba[p+3]/255*matte*temporal*(right?fx:1-fx)*(down?dy:1-dy);out[3]+=a;for(let c=0;c<3;c++)out[c]+=rgba[p+c]*a;
     }
    }
   }
  }
  function deposit(offset,coverage){
   const a=clamp(texel[3]*coverage),remain=1-a;if(a<.001)return;
   for(let c=0;c<3;c++)buffer[offset+c]=texel[c]*coverage+buffer[offset+c]*remain;
   buffer[offset+3]=a+buffer[offset+3]*remain;
  }
  function tongue(x,y,h,clock,opacity,tilt,widthScale=1){
   const frame=mod(clock/52,18)+3,index=Math.floor(frame),mix=frame-index;
   const target=bubble?bubbleCtx:ctx;
   target.save();target.scale(.5,.5);target.translate(x,y);target.rotate(tilt);target.scale(widthScale,1);
   for(let k=0;k<2;k++){const i=Math.min(22,index+k),a=anchors[i];target.globalAlpha=opacity*(k?mix:1-mix);target.drawImage(tongues,i%6*256,Math.floor(i/6)*256,256,256,-a.x*h/256,-a.y*h/256,h,h);}
   target.restore();
  }
  function extinguishCore(center,radius,height,sign,from,to){
   if(state.coreFade<=0||state.visible<=0)return;
   const x0=Math.max(0,Math.floor((Math.min(from,to)-90*effectScale)/2)),x1=Math.min(W,Math.ceil((Math.max(from,to)+90*effectScale)/2));
   const y0=Math.max(0,Math.floor((ROOT_Y-height-155*effectScale)/2)),y1=Math.min(H,Math.ceil((ROOT_Y-45*effectScale)/2));if(y1<=y0)return;
   const image=bubbleCtx.getImageData(x0,y0,x1-x0,y1-y0),data=image.data,inner=state.opening+.12,outer=state.opening+.28;
   for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
    const i=(y*image.width+x)*4;if(data[i+3]<4||data[i]<155||data[i+1]<90)continue;
    const wx=(x+x0+.5)*2,wy=(y+y0+.5)*2,u=(wx-center)/(-sign*radius),v=(ROOT_Y-wy)/height,angle=Math.atan2(v,u);
    const region=1-smooth(inner,outer,Math.abs(angle-state.cut));if(region<=0)continue;
    // Deplete only the bubble and its fracture tips; never erase the ambient sea behind it.
    // The wider, dim orange envelope can stay connected after the yellow-white core has broken.
    const boundary=smooth(x0*2,x0*2+20*effectScale,wx)*(1-smooth(x1*2-20*effectScale,x1*2,wx))*smooth(y0*2,y0*2+20*effectScale,wy)*(1-smooth(ROOT_Y-85*effectScale,ROOT_Y-45*effectScale,wy));
    const heat=smooth(90,165,data[i+1])*smooth(155,230,data[i]),loss=region*state.coreFade*state.visible*heat*boundary;
    data[i]*=1-.30*loss;data[i+1]*=1-.75*loss;data[i+2]*=1-.90*loss;data[i+3]*=1-.82*loss;
   }
   bubbleCtx.putImageData(image,x0,y0);
  }
  function render(value){
   if(disposed)return;const began=performance.now();time=Math.max(0,Math.min(PERIOD,value));const eventIndex=time>=EVENTS[1]?1:0;
   currentEvent=bubble?(eventPlan.find(event=>time>=event.start&&time<event.start+eventDuration(event))||eventPlan[eventIndex===1?2:0]):null;
   effectScale=currentEvent?.scale??1;effectSeed=currentEvent?.seed??seed;playbackLocal=time-(currentEvent?.start??EVENTS[eventIndex]);
   const small=currentEvent?.kind==='small',motionLocal=currentEvent?.reverse?eventDuration(currentEvent)-playbackLocal:playbackLocal;
   const local=bubble?bubblePhase(motionLocal,small):motionLocal,flameTime=currentEvent?.reverse?currentEvent.start+(small?motionLocal:local):small?time:time+local-playbackLocal;phaseTime=local;route=currentEvent?.route??((seed>>>eventIndex)&1?'E-to-N':'W-to-S');state=bubble?bubblePose(local,effectSeed,route):pose(local);base.render(time);
   const [finalFrom,finalTo]=bubble?bubbleAnchors(route,currentEvent):(route==='W-to-S'?[970,280]:[650,1280]),sign=Math.sign(finalTo-finalFrom),maxRadius=Math.abs(finalTo-finalFrom)/2,center=currentEvent?.center??finalFrom+sign*maxRadius;
   const growth=bubble?state.widthScale:1,radius=maxRadius*growth,from=growth===1?finalFrom:center-sign*radius,to=growth===1?finalTo:center+sign*radius;
   buffer.fill(0);const active=playbackLocal>=0&&playbackLocal<(bubble?eventDuration(currentEvent):DURATION),height=bubble?12*effectScale+(maxRadius-12*effectScale)*state.heightScale:radius;eventActive=active;
   geometry={center,height,radius,roots:[[from,ROOT_Y],[to,ROOT_Y]],...(bubble?{referenceRange:BUBBLE_RANGE,spanFraction:BUBBLE_SPAN*growth*effectScale,targetSpanFraction:BUBBLE_SPAN*effectScale,maxRadius,effectScale,targetRoots:[[finalFrom,ROOT_Y],[finalTo,ROOT_Y]]}:{})};
   for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){
    const wx=(x+.5)*4,wy=(y+.5)*4,offset=(y*FW+x)*4;
    // An always-burning surface made from the same evolving material as the eruption.
    if(wx>130&&wx<1405&&wy>365&&wy<555){
     const edge=smooth(130,210,wx)*(1-smooth(1330,1405,wx)),d=ROOT_Y+25-wy+7*Math.sin(wx*.018-time*Math.PI*28/PERIOD);
     let seaCoverage=edge*.78*(1-smooth(535,555,wy));
     const hollow=bubble&&effectScale<1?1:state.birthEnergy;
     if(bubble&&active&&hollow>0&&wy<ROOT_Y-35*effectScale&&Math.abs(wx-center)<radius*.84){
      const cavityRadius=Math.hypot((wx-center)/(radius*.84),(ROOT_Y-wy)/(height*.84));
      seaCoverage*=1-(1-smooth(.80,1,cavityRadius))*state.cavityClear*hollow*(1-smooth(ROOT_Y-80*effectScale,ROOT_Y-35*effectScale,wy));
     }
     texture(wx*.45-time*1960/PERIOD,d,time*.975+wx*.16,texel);deposit(offset,seaCoverage);
    }
    if(bubble){
     // Keep the sea separate so core depletion cannot punch holes in background flames.
     const a=buffer[offset+3],sea=seaPixels.data;sea[offset+3]=clamp(a)*255;
     for(let c=0;c<3;c++)sea[offset+c]=a?buffer[offset+c]/a:0;
     buffer[offset]=buffer[offset+1]=buffer[offset+2]=buffer[offset+3]=0;
    }
    if(!active||wy>ROOT_Y+20*effectScale)continue;
    const u=(wx-center)/(-sign*radius),v=(ROOT_Y-wy)/height,angle=Math.atan2(v,u),radial=Math.hypot(u,v),distance=bubble?(radial-1)*radial/Math.max(.0000001,Math.hypot(u/radius,v/height)):(radial-1)*radius;
    if(angle<-.10||angle>Math.PI+.10||distance<(bubble?-190*effectScale:-65)||distance>150*effectScale)continue;
    const edgeNoise=5*Math.sin(angle*13-local*.021+seed%19)+3*Math.sin(angle*29+local*.014);
    const wobble=(4*Math.sin(angle*11-local*.016)+3*Math.sin(angle*23+local*.023))*effectScale;
    let coverage=0,thickness=1,travel=local*SPEED;
    if(bubble){
     const span=smooth(Math.min(from,to)-90*effectScale,Math.min(from,to)-20*effectScale,wx)*(1-smooth(Math.max(from,to)+20*effectScale,Math.max(from,to)+90*effectScale,wx));
     const fray=.025*Math.sin(distance/effectScale*.15+local*.021),edge=Math.abs(angle-state.cut)+fray;
     const tear=Math.exp(-Math.pow((angle-state.cut)/.18,2)),gap=state.opening>0?smooth(state.opening-.025,state.opening+.035,edge):1;
     coverage=state.visible*smooth(.02,.08,state.rise)*span*(1-state.rip*tear)*gap;
     // A narrower inner arch makes the feet broad while both contours meet at the crest.
     const side=Math.abs(u)/Math.max(.0000001,radial),innerRadius=radial/Math.max(.0000001,Math.hypot(u/.66,v));
     const wallWidth=(1-innerRadius)*radial/Math.max(.0000001,Math.hypot(u/radius,v/height)),inset=-wallWidth*.45;
     thickness=1.25*(.14+1.35*Math.pow(side,1.4))*(1+.07*Math.sin(angle*9-local*.015))*(1-state.rip*tear*.8)*(.35+.65*state.widthScale)*effectScale;
     if(state.opening>0)thickness*=.03+.97*smooth(-.025,.14,edge-state.opening);
     const curl=state.collapse*14*Math.sin(angle*17-local*.025)*Math.exp(-Math.pow((Math.abs(angle-state.cut)-state.opening)/.18,2))*effectScale;
     const pressureRoll=state.birthEnergy*state.rise*(16*Math.sin(angle*3-local*.022)+9*Math.sin(angle*5+local*.026))*Math.sin(angle)*effectScale;
     travel=local<800?local*.004:3.2-(local-800)*.006;
     if(coverage>0){texture((Math.min(angle,Math.PI-angle)-travel)*radius/effectScale/3+effectSeed%37,(distance-inset-wobble*Math.sin(angle)-curl-pressureRoll)/thickness,flameTime+angle*71+effectSeed%97,texel);deposit(offset,coverage*(1-smooth(ROOT_Y-4*effectScale,ROOT_Y+20*effectScale,wy)));}
     continue;
    }
    const frayedFront=.045*Math.sin(distance*.14-local*.023)+.022*Math.sin(distance*.31+local*.019);
    const head=1-smooth(state.head-.06,state.head+.025,angle+edgeNoise*.0008+frayedFront);
    if(!state.split){
     const neck=Math.exp(-Math.pow((angle-CUT)/.14,2));thickness=1-neck*(1-state.neck)*.92;
     coverage=head*(1-(1-state.neck)*neck*smooth(650,700,local));
     if(state.head<Math.PI)thickness*=.01+.99*Math.pow(smooth(0,.13,state.head-angle-frayedFront),2);
    }else{
     const upper=smooth(state.upperTail-.06,state.upperTail+.07,angle),lower=1-smooth(state.lowerTip-.045,state.lowerTip+.05,angle);
     coverage=head*upper+lower*(1-smooth(810,930,local));
     if(angle<CUT){travel=700*SPEED-(local-700)*SPEED;thickness=.8*(.025+.975*smooth(-.045,.10,state.lowerTip-angle));}
     else thickness=.025+.975*smooth(-.06,.12,angle-state.upperTail);
    }
    const wakeAge=state.split?(state.upperTail-angle)/SPEED:-1;
    if(wakeAge>0&&wakeAge<150&&angle>CUT+.1){
     texture((angle-travel)*radius/3+seed%37,(distance-wobble-wakeAge*.17)/.5,time+angle*71+seed%97+45,texel);
     deposit(offset,.28*(1-smooth(15,150,wakeAge))*(1-smooth(ROOT_Y-4,ROOT_Y+20,wy)));
    }
    if(coverage<=0)continue;
    // Alpha and color both travel, while successive texture frames continuously change the silhouette.
    texture((angle-travel)*radius/3+(seed%37),((distance-wobble)/thickness),time+angle*71+seed%97,texel);
    coverage*=1-smooth(ROOT_Y-4,ROOT_Y+20,wy);deposit(offset,coverage);
   }
   const out=pixels.data;for(let i=0;i<out.length;i+=4){const a=buffer[i+3];out[i+3]=clamp(a)*255;for(let c=0;c<3;c++)out[i+c]=a?buffer[i+c]/a:0;}
   fieldCtx.putImageData(pixels,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(baseCanvas,0,0);
   if(bubble&&active&&state.rise>0){
    // Clear the flame behind the cavity, without drawing a visible membrane across its interior.
    ctx.save();ctx.scale(.5,.5);ctx.translate(center,ROOT_Y);ctx.scale(radius*.84,height*.84);
    const cavity=ctx.createRadialGradient(0,0,0,0,0,1);cavity.addColorStop(0,'white');cavity.addColorStop(.80,'white');cavity.addColorStop(1,'rgba(255,255,255,0)');
    ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=state.cavityClear;ctx.fillStyle=cavity;ctx.fillRect(-1,-1,2,2);ctx.restore();
   }
   if(bubble){
    fieldCtx.putImageData(seaPixels,0,0);ctx.drawImage(field,0,0,W,H);
    fieldCtx.putImageData(pixels,0,0);bubbleCtx.clearRect(0,0,W,H);bubbleCtx.drawImage(field,0,0,W,H);
   }else ctx.drawImage(field,0,0,W,H);
   if(active){
    if(bubble){
     for(let k=0;k<3;k++){
      const offset=(k-1)*22*effectScale,strength=state.roots*(.35+.65*state.rise),rootScale=(.25+.75*state.rise)*effectScale;
      tongue(from+offset,ROOT_Y+20*effectScale,(150+strength*(145+k*13))*rootScale,flameTime+k*165,strength*.40,(from<center?.10:-.10)+(k-1)*.035,.65);
      tongue(to+offset,ROOT_Y+20*effectScale,(150+strength*(145+k*13))*rootScale,flameTime+k*137+80,strength*.40,(to<center?.10:-.10)+(k-1)*.035,.65);
     }
     if(state.opening>.06&&state.collapse<.98)for(const [a,turn] of [[state.cut-state.opening,-1],[state.cut+state.opening,1]]){
      if(a<=0||a>=Math.PI)continue;
      const x=from+sign*radius*(1-Math.cos(a)),y=ROOT_Y-height*Math.sin(a),dx=turn*sign*radius*Math.sin(a),dy=-turn*height*Math.cos(a);
      tongue(x,y,(65+55*state.collapse)*effectScale,flameTime+turn*95,state.visible*.6,Math.atan2(dx,-dy));
     }
    }else{
    if(local>80&&state.head<Math.PI){
     const a=Math.max(0,state.head-.09),x=from+sign*radius*(1-Math.cos(a)),y=ROOT_Y-radius*Math.sin(a);
     tongue(x,y,105,time+135,.72,sign*a);
     tongue(x-sign*6,y+4,78,time+290,.50,sign*a+.16);
    }
    for(let k=0;k<3;k++){
     const offset=(k-1)*28;
     tongue(from+offset,ROOT_Y+20,170+state.source*(180+k*18),time+k*165,state.source*.52,(k-1)*.12);
     tongue(to+offset,ROOT_Y+20,130+state.landing*(160+k*16),time+k*137+80,state.landing*.48,(k-1)*.14);
    }
    }
   }
   if(bubble){
    if(active)extinguishCore(center,radius,height,sign,from,to);
    ctx.drawImage(bubbleLayer,0,0);
    const seaBoundary=ctx.createLinearGradient(0,(ROOT_Y+25)/2,0,(ROOT_Y+50)/2);seaBoundary.addColorStop(0,'white');seaBoundary.addColorStop(1,'rgba(255,255,255,0)');
    ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle=seaBoundary;ctx.fillRect(0,0,W,H);ctx.restore();
   }
   for(const view of views){view.ctx.clearRect(0,0,W,H);view.ctx.drawImage(output,0,0);view.host.dataset.time=String(time);view.host.dataset.route=route;}
   lastCost=performance.now()-began;
  }
  replay();render(0);
  return{period:PERIOD,frameStepMs:1000/30,label:bubble?'火海鼓起・中空火泡':'日珥感・持續供火與融回',render,replay,
   getState:()=>({time,stage:state.stage+' · '+(bubble?(eventActive?(currentEvent.kind==='small'?'小火泡':'大火泡'):'待機'):route)+(reverseVariants&&bubble&&eventActive&&currentEvent.kind==='large'?' · '+(state.breakFraction<.5?'左斷':'右斷')+(currentEvent.reverse?'倒放':'正播'):''),pose:state,phaseTime,playbackLocal,geometry,route,seed,effectSeed,effectScale,eventPlan,currentEvent:eventActive?currentEvent:null,mode:bubble?'bubble':'stream',frequentBubbles,reverseVariants,disposed,views:views.length,backend:'temporal-combustion-field',atlas:'prominence-atlas.webp',frames:16,registration:registered,fieldSize:[FW,FH],frameCostMs:lastCost,timing:{start:START,events:bubble&&frequentBubbles?eventPlan.filter(e=>e.kind==='large').map(e=>e.start):EVENTS,duration:bubble?DURATION-HOLD_SAVED:DURATION,period:PERIOD,...(bubble?{riseEnd:START+440,coreFadeStart:START+riseTime(CORE_RISE_START),coreBroken:START+riseTime(CORE_RISE_END),coreBreakRiseProgress:CORE_RISE_END,holdStart:START+HOLD_START,holdEnd:START+HOLD_PLAY_END,holdRatio:HOLD_RATIO,savedMs:HOLD_SAVED,smallDuration:SMALL_DURATION,smallSplitLocal:HOLD_START,smallCollapseStartLocal:HOLD_START,tearStart:START+playbackPhase(710),split:START+playbackPhase(800),collapseEnd:START+playbackPhase(1260)}:{sourceWeak:START+540,split:START+700})},baseTime:base.getState().time}),
   destroy(){if(disposed)return;disposed=true;base.destroy();for(const host of hosts)host.replaceChildren();}
  };
 }catch(error){base?.destroy();for(const host of hosts)host.replaceChildren();throw error;}
}
const FIRE_PROFILE={heightScale:1.20,widthScale:1.08,rootYOffset:40,opacityGain:1.35,emissionPass:.14};
const TONGUES=[
 {x:285,y:480,h:360,tilt:-4,mirror:false,cycle:1600,phase:170,opacity:.70},
 {x:440,y:485,h:410,tilt:3,mirror:true,cycle:1920,phase:100,opacity:.74},
 {x:610,y:475,h:440,tilt:-2,mirror:true,cycle:2400,phase:1160,opacity:.78},
 {x:850,y:480,h:450,tilt:3,mirror:false,cycle:1600,phase:1280,opacity:.78},
 {x:1030,y:485,h:410,tilt:-3,mirror:false,cycle:1920,phase:590,opacity:.74},
 {x:1225,y:480,h:350,tilt:4,mirror:true,cycle:2400,phase:420,opacity:.70},
 {x:215,y:500,h:315,tilt:-7,mirror:true,cycle:1920,phase:180,opacity:.82},
 {x:345,y:495,h:395,tilt:-4,mirror:false,cycle:1600,phase:870,opacity:.95},
 {x:490,y:500,h:420,tilt:4,mirror:true,cycle:2400,phase:370,opacity:.90},
 {x:630,y:493,h:460,tilt:-3,mirror:false,cycle:1920,phase:1500,opacity:1},
 {x:775,y:497,h:480,tilt:2,mirror:true,cycle:2400,phase:20,opacity:1},
 {x:915,y:492,h:455,tilt:5,mirror:false,cycle:1600,phase:330,opacity:1},
 {x:1055,y:495,h:420,tilt:-4,mirror:true,cycle:1920,phase:1360,opacity:.95},
 {x:1190,y:495,h:380,tilt:3,mirror:false,cycle:2400,phase:1590,opacity:.90},
 {x:1310,y:495,h:320,tilt:7,mirror:true,cycle:1600,phase:1090,opacity:.82}
];
function registration(atlas){
 const scan=document.createElement('canvas');scan.width=atlas.naturalWidth;scan.height=atlas.naturalHeight;
 const ctx=scan.getContext('2d',{willReadFrequently:true});ctx.drawImage(atlas,0,0);
 const pixels=ctx.getImageData(0,0,scan.width,scan.height).data;
 return Array.from({length:COUNT},(_,i)=>{
  const ox=i%6*CELL,oy=Math.floor(i/6)*CELL;let bottom=0,sx=0,weight=0;
  for(let y=150;y<250;y++)for(let x=24;x<232;x++){const p=((oy+y)*1536+ox+x)*4;if(pixels[p+3]>32&&pixels[p]>120&&pixels[p+1]>55)bottom=Math.max(bottom,y);}
  if(bottom)for(let y=bottom-8;y<=bottom;y++)for(let x=24;x<232;x++){const p=((oy+y)*1536+ox+x)*4;if(pixels[p+3]>32&&pixels[p]>120&&pixels[p+1]>55){const w=pixels[p+3]*(pixels[p]+pixels[p+1]);sx+=x*w;weight+=w;}}
  return{x:weight?sx/weight:128,y:bottom||232};
 });
}

async function createAmbient(hosts){
 const loaded=await resources;if(loaded.error)throw loaded.error;
 const atlas=loaded.tongues,anchors=registration(atlas),source=document.createElement('canvas');
 source.width=W;source.height=H;const ctx=source.getContext('2d');if(!ctx)throw Error('Ambient flame Canvas unavailable');
 const bottomMask=ctx.createLinearGradient(0,245,0,270);bottomMask.addColorStop(0,'#fff');bottomMask.addColorStop(1,'rgba(255,255,255,0)');
 let disposed=false,time=0;const views=[];
 try{
  for(const host of hosts){const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;host.append(canvas);const context=canvas.getContext('2d');if(!context)throw Error('Ambient view Canvas unavailable');views.push({host,canvas,ctx:context});}
 function cell(i,alpha,tongue){
  if(i===0||i===23||alpha<=0)return;
  const a=anchors[i],width=tongue.h*FIRE_PROFILE.widthScale,height=tongue.h*FIRE_PROFILE.heightScale;
  ctx.globalAlpha=alpha*Math.min(1,tongue.opacity*FIRE_PROFILE.opacityGain);
  ctx.drawImage(atlas,i%6*CELL,Math.floor(i/6)*CELL,CELL,CELL,-a.x*width/CELL,-a.y*height/CELL,width,height);
 }
 function render(value){
  if(disposed)return;time=Math.max(0,Math.min(PERIOD,value));ctx.clearRect(0,0,W,H);
  ctx.save();ctx.scale(.5,.5);
  for(const tongue of TONGUES){
   const local=((time+tongue.phase)%tongue.cycle)/tongue.cycle,frame=local/.75*23,visible=local<.75;
   if(!visible)continue;
   const i=Math.floor(frame),blend=frame-i;
   ctx.save();ctx.translate(tongue.x,tongue.y+FIRE_PROFILE.rootYOffset);ctx.rotate(tongue.tilt*Math.PI/180);ctx.scale(tongue.mirror?-1:1,1);
   ctx.globalCompositeOperation='source-over';cell(i,1-blend,tongue);
   ctx.globalCompositeOperation='lighter';cell(Math.min(23,i+1),blend,tongue);ctx.restore();
  }
  ctx.restore();ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=FIRE_PROFILE.emissionPass;ctx.drawImage(source,0,0);ctx.restore();
  ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle=bottomMask;ctx.fillRect(0,0,W,H);ctx.restore();
  for(const view of views){view.ctx.clearRect(0,0,view.canvas.width,view.canvas.height);view.ctx.drawImage(source,0,0);view.host.dataset.time=String(time);}
 }
 render(0);
 return{render,getState:()=>({time,registration:anchors}),destroy(){if(disposed)return;disposed=true;for(const host of hosts)host.replaceChildren();}};
 }catch(error){for(const host of hosts)host.replaceChildren();throw error;}
}

window.SuperWinFire={create,ready:resources,assets:ASSETS};
})();
