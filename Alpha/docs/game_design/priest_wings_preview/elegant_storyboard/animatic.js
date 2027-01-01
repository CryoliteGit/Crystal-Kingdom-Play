/* Candidate animatic: fixed retained core, fitted wing poses, optional short dissolve. */
(()=>{'use strict';
const W=1100,H=600,DURATION=1000,FADE=55*2/3,starts=[0,169,319,469,619,769,919,1069,1256].map(t=>t*2/3);
const OUT_H=WingFeathers.height+(new URLSearchParams(location.search).has('payoutFlight')?350:0);
const floating=new URLSearchParams(location.search).get('float')!=='0';
const finishing=new URLSearchParams(location.search).get('finish')!=='0';
const orbScale=new URLSearchParams(location.search).get('orbScale')==='1'?1:3;
const flashScale=new URLSearchParams(location.search).get('flashScale')==='1'?1:3;
const morphing=new URLSearchParams(location.search).get('morph')!=='0';
const absorbing=finishing&&morphing&&new URLSearchParams(location.search).get('absorb')!=='0';
const twinFlash=new URLSearchParams(location.search).get('twinkle')!=='0';
const preflashing=new URLSearchParams(location.search).get('preflash')!=='0';
const ornament=new URLSearchParams(location.search).get('ornament')!=='0';
const refined=new URLSearchParams(location.search).get('refine')!=='0';
const orbOnly=new URLSearchParams(location.search).has('orbOnly');
const sequenceMode=new URLSearchParams(location.search).has('sequence');
const carryCocoonFloat=sequenceMode&&new URLSearchParams(location.search).has('cocoonFloat');
let cocoonHandoff=1750;
const payoutFlight=sequenceMode&&new URLSearchParams(location.search).has('payoutFlight');
let payoutPath={start:3700,hit:4350,x:550,y:850};
const orbVisibleAt=ms=>!payoutFlight||ms<payoutPath.hit;
const orbLabelScale=sequenceMode&&new URLSearchParams(location.search).get('labelScale')!=='1'?1.24:1;
const orbLabelOffsetX=sequenceMode&&new URLSearchParams(location.search).get('labelScale')!=='1'?-0.05:0;
const controlled=new URLSearchParams(location.search).has('controlled');
const runtime=new URLSearchParams(location.search).has('runtime');
const orbStudy=(orbOnly||sequenceMode)&&new URLSearchParams(location.search).get('study')!=='0';
if(orbOnly)document.body.classList.add('orb-only');
const absorbStart=starts[2],absorbEnd=starts[8]+FADE;
const smooth01=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
const orbReveal=absorbing?absorbEnd+280:morphing?1350:1340;
const labelAlphaAt=ms=>ornament&&finishing?smooth01((ms-orbReveal)/140):0;
function makeOrbLabel(){
 const out=document.createElement('canvas');out.width=out.height=256;const q=out.getContext('2d');
 if(refined){q.font='500 136px Georgia, "Times New Roman", serif';q.textAlign='center';q.textBaseline='alphabetic';const m=q.measureText('×2'),y=128+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  if(orbStudy){q.shadowColor='rgba(255,226,134,.95)';q.shadowBlur=14;}
  q.lineJoin='round';q.lineWidth=2;q.strokeStyle='rgba(255,247,215,.38)';q.strokeText('×2',128,y);
  const g=q.createLinearGradient(0,60,0,200);g.addColorStop(0,'rgba(255,255,241,.82)');g.addColorStop(.5,'rgba(255,239,183,.66)');g.addColorStop(1,'rgba(228,180,75,.48)');q.fillStyle=g;q.fillText('×2',128,y);return out;}
 q.font='900 148px Georgia, "Times New Roman", serif';q.textAlign='center';q.textBaseline='alphabetic';
 const m=q.measureText('x2'),y=128+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
 q.lineJoin='round';q.lineWidth=12;q.strokeStyle='rgba(64,28,3,.92)';q.shadowColor='rgba(38,15,0,.8)';q.shadowBlur=8;q.shadowOffsetY=3;q.strokeText('x2',128,y);
 q.shadowBlur=0;q.shadowOffsetY=0;const g=q.createLinearGradient(0,50,0,205);g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#fff4c8');g.addColorStop(1,'#f4ca70');q.fillStyle=g;q.fillText('x2',128,y);return out;
}
let orbLabel=makeOrbLabel();
function legacyGoldDustAt(ms){
 if(!assets)return[];
 if(!ornament||!finishing||ms<orbReveal)return[];
 const out=[],period=1000/48,last=Math.floor((ms-orbReveal)/period),r=assets.core.radius*orbScale;
 for(let id=Math.max(0,last-60);id<=last;id++){
  const hash=k=>{let n=Math.imul(id+211+k*97,1597334677);n^=n>>>16;return(n>>>0)/4294967296;};
  const birth=orbReveal+id*period,age=(ms-birth)/1000,life=.55+hash(0)*.6;if(age<0||age>=life)continue;
  const angle=hash(1)<.78?Math.PI*(.08+.84*hash(2)):Math.PI*2*hash(2),e=bodyMotionAt(birth),a=angle+e.angle;
  const speed=25+hash(3)*65,vx=Math.cos(a)*speed,vy=Math.sin(a)*speed+25,drag=(1-Math.exp(-age*4))/4;
  const x=550+e.x+Math.cos(a)*r*.94+vx*drag+(hash(4)-.5)*22*age;
  const y=310+e.y+Math.sin(a)*r*.94+vy*age+(90+hash(5)*55)*age*age;
  const fade=1-smooth01((age/life-.6)/.4),flicker=.72+.28*Math.sin(age*29+hash(6)*6.28)**2;
  out.push({id,x,y,age,alpha:smooth01(age/.035)*fade*flicker,size:1+hash(7)*1.4,trail:hash(8)<.22?5+hash(9)*11:0,vx:vx*Math.exp(-age*4),vy:vy+(180+hash(5)*110)*age});
 }
 return out;
}
function drawLegacyGoldDust(ctx,ms){
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(const p of legacyGoldDustAt(ms)){
  ctx.globalAlpha=p.alpha;
  if(p.trail){const n=Math.hypot(p.vx,p.vy)||1;ctx.strokeStyle='#e9a93f';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(p.x-p.vx/n*p.trail,p.y-p.vy/n*p.trail);ctx.lineTo(p.x,p.y);ctx.stroke();}
  const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.size*3.2);g.addColorStop(0,'rgba(255,250,211,1)');g.addColorStop(.2,'rgba(255,224,133,.95)');g.addColorStop(.55,'rgba(255,183,59,.25)');g.addColorStop(1,'rgba(255,165,32,0)');ctx.fillStyle=g;ctx.fillRect(p.x-p.size*3.2,p.y-p.size*3.2,p.size*6.4,p.size*6.4);
 }
 ctx.restore();
}
function goldDustAt(ms){
 if(!assets)return[];
 if(!refined)return legacyGoldDustAt(ms);
 if(!ornament||!finishing||ms<orbReveal)return[];
 const out=[],period=1000/(orbStudy?24:30),last=Math.floor((ms-orbReveal)/period),r=assets.core.radius*orbScale,births=[];
 for(let id=Math.max(0,last-25);id<=last;id++){
  births.push({id,birth:orbReveal+id*period});
 }
 // Add an independent stream only during the dive; existing particles keep their IDs.
 const diveStart=payoutPath.start+180,extraPeriod=1000/24;
 if(payoutFlight&&ms>=diveStart){const lastExtra=Math.floor((Math.min(ms,payoutPath.hit-.001)-diveStart)/extraPeriod-.5);
  for(let n=Math.max(0,lastExtra-25);n<=lastExtra;n++)births.push({id:100000+n,birth:diveStart+(n+.5)*extraPeriod});
 }
 for(const {id,birth} of births){
  const hash=k=>{let n=Math.imul(id+419+k*97,1597334677);n^=n>>>16;return(n>>>0)/4294967296;};
  const age=(ms-birth)/1000,flightDust=payoutFlight&&birth>=payoutPath.start,life=flightDust?.3+hash(0)*.25:(orbStudy?.72:.42)+hash(0)*.36;if(age<0||age>=life||(payoutFlight&&birth>=payoutPath.hit))continue;
  const e=bodyMotionAt(birth),angle=Math.PI*(.15+.7*hash(1))+e.angle,speed=12+hash(2)*30,drag=(1-Math.exp(-age*4))/4;
  let x=550+e.x+Math.cos(angle)*r*.76+Math.cos(angle)*speed*drag+(hash(3)-.5)*10*age;
  let y=310+e.y+Math.sin(angle)*r*.76+(18+Math.sin(angle)*speed)*age+(45+hash(4)*20)*age*age;
  if(orbStudy){const u=age/life,sx=(hash(1)*2-1)*r*.96,sy=r*Math.max(.45,Math.sqrt(1-(sx/r)**2)*.86);
   x=550+e.x+sx*(1-.84*smooth01(u))+Math.sin(u*5+hash(3)*6.28)*Math.sin(u*Math.PI)*r*.03;
   y=310+e.y+sy+(r*3.84-sy)*(.3*u+.7*u*u);}
  let dustDirection=0;
  if(flightDust){
   // Reverse the wake with the upward wind-up, then trail above the dive.
   dustDirection=birth<payoutPath.start+180?-1:1;
   x=550+e.x+(hash(1)-.5)*r*.9+(hash(3)-.5)*24*age;
   y=310+e.y-dustDirection*r*.45-dustDirection*(45+hash(2)*70)*age+25*age*age;
  }
  const variant=id%13===0?3:id%3,glint=orbStudy?(.5+.5*Math.sin(age*(13+hash(5)*12)+hash(6)*6.28))**4:Math.sin(age*(23+hash(5)*15)+hash(6)*6.28)**8;
  const flightFade=payoutFlight&&!flightDust?1-smooth01((ms-payoutPath.start)/80):dustDirection===-1?1-smooth01((ms-payoutPath.start-180)/60):1;
  out.push({id,x,y,age,variant,size:(orbStudy?1.5:1)*(variant===3?7+hash(7)*3:4.2+hash(7)*2.8),angle:hash(8)*6.28+age*(hash(9)-.5)*7,alpha:smooth01(age/.035)*(1-smooth01((age/life-.62)/.38))*(orbStudy?.12+.88*glint:.85+.15*glint)*flightFade,glint,flightDust,dustDirection});
 }
 return out;
}
function drawGoldDust(ctx,ms){
 if(!refined){drawLegacyGoldDust(ctx,ms);return;}
 for(const p of goldDustAt(ms)){const sprite=dustSprites[p.variant];if(!sprite)continue;
  const k=p.size/Math.max(sprite.width,sprite.height);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=p.alpha;if(p.variant!==3){ctx.shadowColor='rgba(255,202,86,.65)';ctx.shadowBlur=1.2;}ctx.drawImage(sprite,-sprite.width*k/2,-sprite.height*k/2,sprite.width*k,sprite.height*k);ctx.shadowBlur=0;
  if(p.variant!==3&&p.glint>.88){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=p.alpha*(p.glint-.88)/.12;ctx.fillStyle='#fff5cf';ctx.fillRect(-.35,-.35,.7,.7);}ctx.restore();
 }
}
function prepareDustSprites(image){
 return[0,1,2,3].map(i=>{const c=document.createElement('canvas');c.width=c.height=192;const q=c.getContext('2d',{willReadFrequently:true}),w=image.width/2,h=image.height/2;q.drawImage(image,i%2*w,Math.floor(i/2)*h,w,h,0,0,192,192);
  const p=q.getImageData(0,0,192,192);let x0=192,y0=192,x1=0,y1=0;for(let y=0;y<192;y++)for(let x=0;x<192;x++){const n=(y*192+x)*4+3;if(p.data[n]<=3)p.data[n]=0;if(i!==3){p.data[n-3]=Math.min(255,p.data[n-3]*1.8);p.data[n-2]=Math.min(255,p.data[n-2]*1.8);p.data[n-1]=Math.min(255,p.data[n-1]*1.5);}if(p.data[n]>10){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}q.putImageData(p,0,0);
  x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);const out=document.createElement('canvas');out.width=Math.min(192,x1+4)-x0;out.height=Math.min(192,y1+4)-y0;out.getContext('2d').drawImage(c,x0,y0,out.width,out.height,0,0,out.width,out.height);return out;
 });
}
function drawOrbGlass(ctx,ms,r,alpha){
 ctx.save();ctx.beginPath();ctx.arc(0,0,r*.98,0,Math.PI*2);ctx.clip();ctx.globalAlpha=alpha*.22;ctx.drawImage(orb,-r*1.5,-r*1.5,r*3,r*3);
 ctx.globalAlpha=alpha*.3;ctx.strokeStyle='#fff8dc';ctx.lineWidth=r*.028;ctx.beginPath();ctx.arc(0,0,r*.88,3.55,5.25);ctx.stroke();
 ctx.translate(-r*.28+Math.sin(ms/1200)*r*.04,-r*.29);ctx.rotate(-.5);ctx.scale(.42,1);const g=ctx.createRadialGradient(0,0,0,0,0,r*.62);g.addColorStop(0,'rgba(255,255,241,.22)');g.addColorStop(1,'rgba(255,248,215,0)');ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(-r*.62,-r*.62,r*1.24,r*1.24);ctx.restore();
}
function preflashAt(ms,n){
 const t=ms-starts[n?7:5],light=t-32,enabled=absorbing&&twinFlash&&preflashing;
 return{compression:enabled&&t>0&&t<32?t/32:0,alpha:enabled?(light<12?smooth01(light/12):1-smooth01((light-12)/68)):0,angle:n?-bodyMotionAt(ms).angle:Math.PI/4,size:n?.87:.972,strength:n?.96:.72};
}
function smallFlashAt(ms){if(!absorbing||!twinFlash)return 0;if(preflashing)return Math.max(preflashAt(ms,0).alpha,preflashAt(ms,1).alpha);const t=ms-starts[5];return t<45?smooth01(t/45):1-smooth01((t-45)/115);}
function drawCross(ctx,fr,alpha,angle,minor=1){
 if(alpha<=0)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha*.85;ctx.fillStyle='#fff4ca';
 for(let n=0;n<4;n++){ctx.save();ctx.rotate(n*Math.PI/2+angle);ctx.beginPath();ctx.moveTo(-fr*.1,0);ctx.lineTo(0,-fr*.14);ctx.lineTo(fr*4.2*(n%2?minor:1),0);ctx.lineTo(0,fr*.14);ctx.closePath();ctx.fill();ctx.restore();}ctx.restore();
}
function drawPreflashes(ctx,ms,r){
 for(let n=0;n<2;n++){const p=preflashAt(ms,n),coreR=r*finishAt(ms).coreScale;
  ctx.save();ctx.globalCompositeOperation='lighter';
  if(p.compression>0){const radius=coreR*(2.15-smooth01(p.compression)),g=ctx.createRadialGradient(0,0,0,0,0,radius);g.addColorStop(0,'rgba(255,216,119,0)');g.addColorStop(.58,'rgba(255,216,119,0)');g.addColorStop(.82,'rgba(255,227,153,'+Math.sin(p.compression*Math.PI)*p.strength*.55+')');g.addColorStop(1,'rgba(255,209,90,0)');ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2);}
  if(p.alpha>0){const radius=coreR*1.3,g=ctx.createRadialGradient(0,0,0,0,0,radius);g.addColorStop(0,'rgba(255,255,238,'+p.alpha*p.strength+')');g.addColorStop(.58,'rgba(255,249,218,'+p.alpha*p.strength*.9+')');g.addColorStop(1,'rgba(255,218,126,0)');ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2);drawCross(ctx,r*flashScale*p.size,p.alpha*p.strength,p.angle,.65);}
  ctx.restore();
 }
}
const energyMotes=Array.from({length:24},(_,n)=>{
 const hash=k=>{let a=Math.imul(n+17+k*101,1597334677);a^=a>>>16;return(a>>>0)/4294967296;};
 return{birth:absorbStart+n*16,life:180+hash(0)*100,angle:n*2.3999632297+.4,radius:140+hash(1)*125,twist:(n%2?1:-1)*(.25+hash(2)*.45),size:n%4===2?5+hash(3)*3:3+hash(3)*2,type:n%4};
});
function absorptionAt(ms){return energyMotes.reduce((sum,p)=>sum+smooth01((ms-p.birth-p.life+65)/65),0)/energyMotes.length;}
function finishAt(ms){
 if(!finishing)return{wingAlpha:1,orbAlpha:0,flash:0,coreScale:1,orbSize:1};
 const wingAlpha=1-smooth01((ms-1100)/460);
 if(!morphing)return{wingAlpha,orbAlpha:smooth01((ms-1060)/180),flash:ms<1090?smooth01((ms-1000)/90):1-smooth01((ms-1090)/250),coreScale:1,orbSize:orbScale};
 if(absorbing){const u=smooth01((ms-absorbStart)/(absorbEnd-absorbStart)),size=1+(orbScale-1)*(.1*u+.9*absorptionAt(ms));
  return{wingAlpha,orbAlpha:smooth01((ms-absorbEnd-60)/100),flash:ms<absorbEnd+100?smooth01((ms-absorbEnd)/100):1-smooth01((ms-absorbEnd-100)/180),coreScale:size,orbSize:size};}
 const u=Math.max(0,Math.min(1,(ms-1000)/350)),size=1+(orbScale-1)*(1-(1-u)**3);
 return{wingAlpha,orbAlpha:smooth01((ms-1140)/100),flash:ms<1190?smooth01((ms-1000)/190):1-smooth01((ms-1190)/160),coreScale:size,orbSize:size};
}
function absorbLight(ctx,ms,r){
 if(!absorbing||ms<absorbStart||ms>absorbEnd)return;
 const surface=r*finishAt(ms).coreScale*.88;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(const p of energyMotes){const u=(ms-p.birth)/p.life;if(u<=0||u>=1)continue;
  const point=t=>{const distance=surface+(p.radius-surface)*(1-t*t),a=p.angle+p.twist*t;return[Math.cos(a)*distance,Math.sin(a)*distance*.72];};
  const [x,y]=point(u),alpha=smooth01(u/.12)*(1-smooth01((u-.88)/.12));
  if(p.type===3){for(let k=0;k<10;k++){const a=point(Math.max(0,u-(10-k)*.025)),b=point(Math.max(0,u-(9-k)*.025));ctx.globalAlpha=alpha*(k+1)/10*.85;ctx.lineWidth=2.8;ctx.strokeStyle=k>6?'#fff2b4':'#e9b34d';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}}
  const size=p.size*(p.type===2?1.15:1),g=ctx.createRadialGradient(x,y,0,x,y,size*2.8);g.addColorStop(0,'rgba(255,255,233,1)');g.addColorStop(.18,'rgba(255,240,164,.95)');g.addColorStop(.45,'rgba(255,202,87,.42)');g.addColorStop(1,'rgba(255,188,58,0)');ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-size*2.8,y-size*2.8,size*5.6,size*5.6);
 }
 ctx.restore();
}
function gatherLight(ctx,ms,r){
 if(!finishing||!morphing||ms<1000||ms>1232)return;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.shadowColor='#ffd371';ctx.shadowBlur=4;
 for(let n=0;n<4;n++){
  const u=(ms-1000-n*14)/190;if(u<=0||u>=1)continue;
  const side=n%2?1:-1,sx=side*r*(5+n*.35),sy=(n<2?-1:1)*r*.7;
  for(let k=0;k<12;k++){const t=Math.max(0,u-(11-k)*.018),next=Math.min(1,t+.018);
   const point=a=>[sx*(1-a),sy*(1-a)+Math.sin(a*Math.PI)*side*r*.6];
   const a=point(t),b=point(next);ctx.globalAlpha=Math.sin(u*Math.PI)*(k+1)/12*.75;ctx.strokeStyle=k>8?'#fff5c7':'#efbd53';ctx.lineWidth=k>8?1.8:2.4;
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 }
 ctx.restore();
}
function idleBodyMotionAt(ms){
 if(!floating)return{x:0,y:0,angle:0};
 const smooth=x=>{const a=Math.max(0,Math.min(1,x));return a*a*(3-2*a);},u=Math.min(1,Math.max(0,ms/DURATION)),after=Math.max(0,(ms-DURATION)/1000);
 const lift=-9*smooth((u-.12)/.88),idle=smooth(after/.65);
 // Carry the floating cocoon position across the outer sequence handoff.
 const carry=carryCocoonFloat?1-smooth(ms/500):0,ct=ms+cocoonHandoff-1100;
 const rebound=after<.65?4*Math.sin(Math.PI*after/.65)**2:0;
 return{x:1.5*Math.sin(after*Math.PI*2/3.4)*idle+4*Math.sin(ct*Math.PI*2/1600)*carry,
  y:lift-1.2*Math.sin(u*Math.PI)+rebound+4.5*Math.sin(after*Math.PI*2/2.6)*idle-12*Math.sin(ct*Math.PI*2/1100)*carry,
  angle:(.25*Math.sin(u*Math.PI)+.6*Math.sin(after*Math.PI*2/3.1)*idle)*Math.PI/180};
}
function bodyMotionAt(ms){
 if(!payoutFlight||ms<=payoutPath.start)return idleBodyMotionAt(ms);
 const start=idleBodyMotionAt(payoutPath.start),turn=payoutPath.start+180;
 if(ms<turn)return{x:start.x,y:start.y-42*smooth01((ms-payoutPath.start)/180),angle:start.angle};
 const u=Math.min(1,Math.max(0,(ms-turn)/(payoutPath.hit-turn))),a=u*u*u;
 return{x:start.x+(payoutPath.x-550-start.x)*a,y:start.y-42+(payoutPath.y-310-start.y+42)*a,angle:start.angle*(1-u)};
}
const frames=window.WingAnimaticFrames||window.WingStoryboardFrames,views=[document.getElementById('large'),document.getElementById('mobile')];
const master=document.createElement('canvas');master.width=W;master.height=OUT_H;const c=master.getContext('2d');
const wingMaster=document.createElement('canvas');wingMaster.width=W;wingMaster.height=H;const wc=wingMaster.getContext('2d');
const bodyMaster=document.createElement('canvas');bodyMaster.width=W;bodyMaster.height=H;const bc=bodyMaster.getContext('2d');
const colorMaster=document.createElement('canvas');colorMaster.width=W;colorMaster.height=H;
const coreMix=document.createElement('canvas');coreMix.width=W;coreMix.height=H;const mc=coreMix.getContext('2d');
let scenes=[],coreScenes=[],assets,feathers,orb,dustSprites=[],bodyKey='',total=DURATION,ready=false,time=0,playing=!controlled&&!matchMedia('(prefers-reduced-motion: reduce)').matches,last=performance.now(),raf=0,renderCount=0;
const indexAt=ms=>{let i=0;while(i<starts.length-1&&ms>=starts[i+1])i++;return i;};
function state(){const at=orbOnly?time+2000:time,index=indexAt(at),transition=document.getElementById('transition').value;return{ready,time,sampleTime:at,orbOnly,playing,duration:total,wingDuration:DURATION,index,pose:frames[index].label,transition,renderCount,starts,wingsOpenAt:starts[starts.length-1]+(transition==='fade'?FADE:0),core:assets?.core,metrics:assets?.metrics,feathers:feathers?.state(at),bodyMotion:bodyMotionAt(at),floating,finish:finishAt(at),crossFlash:{small:smallFlashAt(at),firstPeak:starts[5]+(preflashing?44:45),secondPeak:starts[7]+44,pulses:[preflashAt(at,0),preflashAt(at,1)],firstAngle:Math.PI/4,finalAngle:.15,finalScale:twinFlash?1.35:1},absorption:{enabled:absorbing,start:absorbStart,end:absorbEnd,count:energyMotes.length,absorbed:absorptionAt(at),active:absorbing?energyMotes.filter(p=>at>p.birth&&at<p.birth+p.life).length:0},orbFinish:{text:refined?'×2':'x2',labelAlpha:labelAlphaAt(at),dustActive:goldDustAt(at).length,revealAt:orbReveal},orbScale,flashScale,output:{width:W,height:OUT_H},contrast:WingFeathers.contrast};}
function drawLayer(ctx,layer){
 if(!layer)return;
 if(!assets.sheet){ctx.drawImage(layer,0,0);return;}
 const [x,y,w,h,left,top]=layer;
 ctx.drawImage(assets.sheet,x,y,w,h,left,top,w,h);
}
function copyLayer(ctx,w,h,layer){const k=Math.min(w/layer.width,h/layer.height);ctx.drawImage(layer,(w-layer.width*k)/2,(h-layer.height*k)/2,layer.width*k,layer.height*k);}
function copyTo(ctx,w,h){copyLayer(ctx,w,h,master);}
function paint(){if(runtime)return;
 for(const view of views){const r=view.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(view.width!==w||view.height!==h){view.width=w;view.height=h;}const q=view.getContext('2d');q.clearRect(0,0,w,h);if(orbOnly&&view.id==='large'){const k=Math.min(w/160,h/310);q.drawImage(master,470,220,160,310,(w-160*k)/2,(h-310*k)/2,160*k,310*k);}else copyTo(q,w,h);}
 const s=state();document.getElementById('timeline').value=time;document.getElementById('pose').textContent=orbOnly?'金球漂浮・金粉閃爍':s.pose+(time>DURATION?(finishing?'・閃光／留球':'・飛羽收尾'):'');document.getElementById('time').textContent=(time/1000).toFixed(2)+' / '+(total/1000).toFixed(2)+' 秒';
 for(const b of document.querySelectorAll('[data-pose]'))b.classList.toggle('active',Number(b.dataset.pose)===s.index);
}
function blend(ctx,list,i,a){ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,W,H);if(a<1){ctx.globalAlpha=1-a;drawLayer(ctx,list[i-1]);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a;drawLayer(ctx,list[i]);}else{ctx.globalAlpha=1;drawLayer(ctx,list[i]);}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}
let blueCore;
function prepareBody(i,a){
 const key=i+':'+a;
 if(key!==bodyKey){
  blend(wc,scenes,i,a);blend(mc,coreScenes,i,a);bc.clearRect(0,0,W,H);bc.save();
  const neutralClosed=sequenceMode&&i===0&&!new URLSearchParams(location.search).has('warmCocoon');
  if(WingFeathers.contrast&&WingFeathers.gold&&!neutralClosed)bc.filter='drop-shadow(0 1px 1.4px rgba(180,109,15,0.65)) drop-shadow(0 0 6px rgba(255,201,64,0.32))';
  if(WingFeathers.contrast&&(!WingFeathers.gold||neutralClosed)){bc.shadowColor='rgba(25,47,83,0.62)';bc.shadowBlur=3;bc.shadowOffsetY=1.5;}
  const light=!neutralClosed&&WingFeathers.accents?WingFeathers.applyFeatherLight(wingMaster,colorMaster,true):null;
  const colored=!neutralClosed&&WingFeathers.gold?WingFeathers.tintGold(wingMaster,colorMaster):light?colorMaster:wingMaster;
  bc.drawImage(colored,0,0);bc.restore();
  if(light&&WingFeathers.contrast){bc.save();bc.filter=WingFeathers.coolLight?'drop-shadow(0 0 4px rgba(166,188,216,0.35))':'drop-shadow(0 0 4px rgba(255,215,120,0.35))';bc.drawImage(light,0,0);bc.restore();}
  wc.drawImage(coreMix,0,0);bodyKey=key;
 }
}
function blueCorePlate(mix){
 if(!blueCore){const plate=document.createElement('canvas');plate.width=plate.height=128;blueCore=plate.getContext('2d');}
 blueCore.clearRect(0,0,128,128);
 blueCore.save();
 blueCore.globalAlpha=1-mix;
 blueCore.drawImage(coreMix,W/2-64,310-64,128,128,0,0,128,128);
 blueCore.globalAlpha=mix;
 blueCore.globalCompositeOperation='lighter';
 blueCore.filter='hue-rotate(169deg) saturate(1.25)';
 blueCore.drawImage(coreMix,W/2-64,310-64,128,128,0,0,128,128);
 blueCore.restore();
 return blueCore.canvas;
}
function poseOpacity(i,at,transition){return transition==='fade'&&i>0?Math.min(1,(at-starts[i])/FADE):1;}
let preparedWingPlates;
function prepareBlueWingSequence(recolor,{scatter=true,preserveCore=false}={}){
 const makePlate=()=>{const plate=document.createElement('canvas');plate.width=W/2;plate.height=H/2;return plate.getContext('2d');};
 const composePlate=(i,recolorBody)=>{
  prepareBody(i,1);
  const body=makePlate();
  body.drawImage(bodyMaster,0,0,W/2,H/2);
  const plate=recolorBody?recolorBody(body.canvas):body.canvas;
  plate.getContext('2d').drawImage(blueCorePlate(1),W/4-32,155-32,64,64);
  return plate;
 };
 preparedWingPlates??=scenes.map((_,i)=>composePlate(i));
 let plates=preparedWingPlates;
 if(recolor)plates=preserveCore?scenes.map((_,i)=>composePlate(i,recolor)):preparedWingPlates.map(recolor);
 const drawFeathers=scatter?(recolor?feathers.createDraw(recolor):feathers.draw):undefined;
 const mixed=makePlate();
 const transition=document.getElementById('transition').value;
 return (ctx,at,bodyOpacity=1)=>{
  drawFeathers?.(ctx,at,'back',false);
  if(bodyOpacity>0){
   const i=indexAt(at),a=poseOpacity(i,at,transition),m=bodyMotionAt(at);
   let plate=plates[i];
   if(a<1){
    mixed.clearRect(0,0,W/2,H/2);
    mixed.globalCompositeOperation='source-over';mixed.globalAlpha=1-a;mixed.drawImage(plates[i-1],0,0);
    mixed.globalCompositeOperation='lighter';mixed.globalAlpha=a;mixed.drawImage(plate,0,0);
    plate=mixed.canvas;
   }
   ctx.save();ctx.translate(W/2+m.x,310+m.y);ctx.rotate(m.angle);
   ctx.globalAlpha*=bodyOpacity;
   ctx.drawImage(plate,-W/2,-310,W,H);
   ctx.restore();
  }
  drawFeathers?.(ctx,at,'front',false);
 };
}
function render(coreBlue=0){
 const at=orbOnly?time+2000:time;
 if(!ready)return;const i=indexAt(at);
 prepareBody(i,poseOpacity(i,at,document.getElementById('transition').value));
 c.clearRect(0,0,W,OUT_H);if(!orbOnly)feathers.draw(c,at,'back');drawGoldDust(c,at);
 const m=bodyMotionAt(at),f=finishAt(at),r=assets.core.radius;
 c.save();c.translate(W/2+m.x,310+m.y);c.rotate(m.angle);
 const coreSize=128*f.coreScale;
 if(absorbing&&at>=absorbStart){c.globalAlpha=1-f.orbAlpha;c.drawImage(assets.base,-coreSize/2,-coreSize/2,coreSize,coreSize);}
 c.globalAlpha=f.wingAlpha;c.drawImage(bodyMaster,-W/2,-310);
 if(!absorbing||at<absorbStart){
  c.save();c.globalAlpha=1-f.orbAlpha;
  if(coreBlue>0)c.drawImage(blueCorePlate(Math.min(1,coreBlue)),-coreSize/2,-coreSize/2,coreSize,coreSize);
  else c.drawImage(coreMix,W/2-64,310-64,128,128,-coreSize/2,-coreSize/2,coreSize,coreSize);
  c.restore();
 }
 if(f.orbAlpha&&orb&&orbVisibleAt(at)){c.globalAlpha=f.orbAlpha;const size=3*r*f.orbSize;c.drawImage(orb,-size/2,-size/2,size,size);}
 const textAlpha=orbVisibleAt(at)?labelAlphaAt(at):0;if(textAlpha){const size=2*r*f.orbSize*orbLabelScale;if(refined&&orbStudy)drawOrbGlass(c,at,r*f.orbSize,textAlpha);c.globalAlpha=orbStudy?1:textAlpha;c.drawImage(orbLabel,-size/2+size*orbLabelOffsetX,-size/2,size,size);if(refined&&!orbStudy)drawOrbGlass(c,at,r*f.orbSize,textAlpha);}
 c.globalAlpha=1;if(absorbing)absorbLight(c,at,r);else gatherLight(c,at,r);
 const small=smallFlashAt(at);
 if(preflashing)drawPreflashes(c,at,r);
 else if(small>0){const fr=r*flashScale*.45,g=c.createRadialGradient(0,0,0,0,0,fr*1.8);g.addColorStop(0,'rgba(255,250,218,'+small*.75+')');g.addColorStop(1,'rgba(255,213,111,0)');c.save();c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(-fr*1.8,-fr*1.8,fr*3.6,fr*3.6);c.restore();drawCross(c,fr,small,Math.PI/4,.65);}
 if(f.flash>0){const fr=r*flashScale;c.globalAlpha=1;c.globalCompositeOperation='lighter';const radius=fr*(2.5+1.5*(1-f.flash)),g=c.createRadialGradient(0,0,0,0,0,radius);g.addColorStop(0,'rgba(255,255,240,'+f.flash+')');g.addColorStop(.2,'rgba(255,248,208,'+f.flash*.9+')');g.addColorStop(.55,'rgba(255,212,108,'+f.flash*.45+')');g.addColorStop(1,'rgba(255,200,80,0)');c.fillStyle=g;c.fillRect(-radius,-radius,radius*2,radius*2);
  if(morphing){const rr=r*f.coreScale*1.25,white=c.createRadialGradient(0,0,0,0,0,rr);white.addColorStop(0,'rgba(255,255,242,'+f.flash+')');white.addColorStop(.78,'rgba(255,252,226,'+f.flash*.96+')');white.addColorStop(1,'rgba(255,236,175,0)');c.fillStyle=white;c.fillRect(-rr,-rr,rr*2,rr*2);}
  drawCross(c,fr*(twinFlash?1.35:1),f.flash,.15);}
 c.restore();
 if(!orbOnly)feathers.draw(c,at,'front');renderCount++;paint();
}
function pause(){playing=false;document.getElementById('play').textContent='播放';}
function play(){if(time>=total)time=0;playing=true;last=performance.now();document.getElementById('play').textContent='暫停';}
function seek(ms){pause();time=Math.max(0,Math.min(total,ms));render();}
function tick(now){const dt=Math.max(0,Math.min(100,now-last));last=now;if(ready&&playing&&!document.hidden){time+=dt*Number(document.getElementById('speed').value);if(time>=total){if(document.getElementById('loop').checked)time%=total;else{time=total;pause();}}render();}raf=requestAnimationFrame(tick);}
document.getElementById('play').onclick=()=>playing?pause():play();document.getElementById('replay').onclick=()=>{time=0;render();play();};document.getElementById('timeline').oninput=e=>seek(Number(e.target.value));document.getElementById('transition').onchange=render;document.getElementById('bounds').onchange=e=>document.getElementById('phone').classList.toggle('marked',e.target.checked);
document.getElementById('background').onchange=e=>document.getElementById('large').dataset.background=e.target.value;
frames.forEach((f,i)=>{const b=document.createElement('button');b.textContent=f.label.split('　')[0];b.dataset.pose=i;b.onclick=()=>seek(starts[i]+(i?FADE:0));document.getElementById('poses').append(b);});
const observer=new ResizeObserver(()=>{if(ready)paint();});views.forEach(v=>observer.observe(v));document.addEventListener('visibilitychange',()=>last=performance.now());window.addEventListener('pagehide',()=>{observer.disconnect();cancelAnimationFrame(raf);});
async function loadWingLayers(){
 const params=new URLSearchParams(location.search);
 if(runtime&&params.get('wingLayers')==='1'&&!params.has('original')&&params.get('closedEdge')==='legacy'){
  try{
   const sheet=new Image();sheet.src='wing-layers.png?v=20270102-1';
   const [data]=await Promise.all([fetch('wing-layers.json?v=20270102-1').then(r=>{
    if(!r.ok)throw Error('Wing metadata HTTP '+r.status);
    return r.json();
   }),sheet.decode()]);
   const {regions,core,metrics,width,height}=data;
   if(sheet.naturalWidth!==width||sheet.naturalHeight!==height||regions.length!==15||
      !core?.radius||metrics.length!==frames.length||regions.some((r,i)=>i!==9&&(!Array.isArray(r)||r.length!==6)))throw Error('Invalid wing layers');
   const base=document.createElement('canvas');base.width=base.height=128;
   base.getContext('2d').drawImage(sheet,...regions[14].slice(0,4),0,0,128,128);
   // Poses 5?9 use the same unmasked core. Pose 1 has no visible core.
   return {sheet,core,base,metrics,scenes:regions.slice(0,9),coreScenes:frames.map((_,i)=>regions[9+Math.min(i,4)])};
  }catch(error){console.warn('Using original wing artwork',error);}
 }
 const images=await Promise.all(frames.map(async f=>{const img=new Image();img.src=f.file;await img.decode();return img;}));
 return window.WingCoreAssets.prepare(images,frames,W,H);
}
loadWingLayers().then(async loaded=>{
 if(!runtime)await document.querySelector('.phone img').decode();
 assets=loaded;scenes=assets.scenes;coreScenes=assets.coreScenes;
 if(finishing){const source=new Image();source.src='energy-orb.webp';await source.decode();
  orb=document.createElement('canvas');orb.width=orb.height=1024;const q=orb.getContext('2d');
  // Measured luminous rim: center (627,579), radius351. Preserve the old body radius.
  q.drawImage(source,100.5,52.5,1053,1053,0,0,1024,1024);
  const p=q.getImageData(0,0,1024,1024);for(let n=3;n<p.data.length;n+=4)if(p.data[n]<=3)p.data[n]=0;q.putImageData(p,0,0);
 }
 if(finishing&&ornament&&refined){const image=new Image();image.src='gold-dust-atlas.webp';await image.decode();dustSprites=prepareDustSprites(image);}
 if(orbStudy){const image=new Image();image.src='orb-times2-impact.webp';await image.decode();orbLabel=image;}
 feathers=await WingFeathers.create(starts,bodyMotionAt);total=orbOnly?6000:sequenceMode?(payoutFlight?6500:4500):Math.max(DURATION,Math.ceil(feathers.end/20)*20);document.getElementById('timeline').max=total;
 if(window.WingProportionProfile==='original')document.querySelector('h1').textContent='神聖羽翼・調整前比例';
 if(orbOnly){
  document.title='金球 ×2・暈光與金粉';const h=document.querySelector('h1');h.textContent='金球 ×2・暈光與閃爍金粉';
  h.nextElementSibling.innerHTML='只檢視金球與金粉，播放6秒後停格；可暫停、慢放及拖曳。<a href="animatic.html?v=20261111-gold-dust-larger">完整羽翼分鏡</a> · <a href="animatic.html?orbOnly=1&study=0&v=20261111-gold-dust-larger">前輪金球對照</a> · <a href="gold-orb-preview.webm?v=20261111-gold-dust-larger">金球預覽影片</a>';
  document.querySelector('.panel h2').textContent='金球放大檢視';document.getElementById('transition').closest('label').hidden=true;
 }
 ready=true;render();last=performance.now();if(!controlled)raf=requestAnimationFrame(tick);
}).catch(e=>{const n=document.getElementById('error');n.hidden=false;n.textContent=e.message;console.error(e);});
window.WingAnimatic={seek,prepareBlueWingSequence,renderAt:(ms,coreBlue=0)=>{if(!runtime)pause();time=Math.max(0,ms);render(coreBlue);},play,pause,getState:state,bodyMotionAt,configureCocoonHandoff:(value,redraw=true)=>{if(!Number.isFinite(value)||value<1100)throw Error('Invalid cocoon handoff');cocoonHandoff=value;if(redraw)render();},configurePayout:(value,redraw=true)=>{if(!payoutFlight||!['start','hit','x','y'].every(k=>Number.isFinite(value[k]))||value.hit<=value.start)throw Error('Invalid payout flight path');payoutPath={...value};if(redraw)render();},getPayoutState:()=>({enabled:payoutFlight,path:{...payoutPath},orbVisible:orbVisibleAt(time),dust:goldDustAt(time).filter(p=>p.alpha>.01).map(p=>({id:p.id,x:p.x,y:p.y,flightDust:!!p.flightDust,direction:p.dustDirection||0}))}),drawTo:copyTo,drawWingsTo:(ctx,w,h)=>copyLayer(ctx,w,h,wingMaster),png:()=>master.toDataURL('image/png'),wingPNG:()=>wingMaster.toDataURL('image/png'),corePNG:()=>assets.base.toDataURL('image/png'),transition:value=>{document.getElementById('transition').value=value;render();}};
})();
