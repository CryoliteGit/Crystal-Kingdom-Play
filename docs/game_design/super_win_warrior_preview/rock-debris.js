// Textured rock fragments. The caller owns the clock and emission plan.
(()=>{'use strict';
const W=768,H=512,EXIT_Y=640,GRAVITY=2500,STAGGER_MS=12,MAX_FLIGHT_MS=1060;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
function random(seed,salt){let n=seed^Math.imul(salt+1,0x9e3779b1);n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);return((n^(n>>>16))>>>0)/4294967296;}
function sprite(image,index){
 const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Rock sprite Canvas unavailable');
 const points=Array.from({length:7},(_,i)=>{const a=i*Math.PI*2/7-.4,r=35+random(index+1,i)*10;return[48+Math.cos(a)*r,48+Math.sin(a)*r];});
 ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.clip();
 const x=[220,470,840,1160][index%4],y=index<4?542:615;
 ctx.drawImage(image,x,y,76,54,0,0,96,96);
 ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.moveTo(42,42);for(const p of points.slice(2,6))ctx.lineTo(...p);ctx.closePath();ctx.fill();
 ctx.fillStyle='rgba(215,204,183,.14)';ctx.beginPath();ctx.moveTo(42,42);ctx.lineTo(...points[6]);ctx.lineTo(...points[0]);ctx.lineTo(...points[1]);ctx.closePath();ctx.fill();
 ctx.strokeStyle='rgba(18,15,13,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.stroke();ctx.restore();
 return canvas;
}
function tremorAt(time,period){
 const phase=clamp(time/period)*Math.PI*2;
 return{
  x:4.5*(.7*Math.sin(79*phase)+.3*Math.sin(131*phase)),
  y:2.5*(.65*Math.sin(103*phase)+.35*Math.sin(61*phase))
 };
}
function create(hosts,{art,motionAt=()=>({x:0,y:0,rotation:0}),reduced,
 warm=hosts[0].querySelector('.rock-body'),cool=hosts[0].querySelector('.gray-rock-backing')}){
 if(!warm||!cool)throw Error('Rock source artwork unavailable');
 const sprites=Array.from({length:8},(_,i)=>sprite(i<4?warm:cool,i));
 const views=hosts.map(host=>{
  const layers=[false,true].map(front=>{const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.className='rock-burst-layer '+(front?'rock-burst-front':'rock-burst-back');canvas.setAttribute('aria-hidden','true');host.append(canvas);const ctx=canvas.getContext('2d');if(!ctx)throw Error('Rock burst Canvas unavailable');return{canvas,ctx,front};});
  return{host,layers};
 });
 let disposed=false,plannedSeed=null,particles=[],bursts=[],live=[],time=0,burstCount=0,painted=false;
 function replay(){
  const state=art.getState();plannedSeed=state.seed;
  bursts=state.eventPlan.flatMap((event,eventIndex)=>[0,1].map(wave=>({event,eventIndex,wave,start:event.start+(wave?640:80),count:event.countPerWave??(event.kind==='small'?5:10)})))
   .filter(burst=>burst.start+(burst.count-1)*STAGGER_MS+MAX_FLIGHT_MS<=art.period);
  burstCount=bursts.length;
  particles=bursts.flatMap(({event,eventIndex,wave,start,count})=>{
   const small=event.kind==='small',boulderCount=Math.floor(count/5),baseCount=count-boulderCount,spread=small?360:640;
   return Array.from({length:count},(_,i)=>{
    const seed=(event.seed^(wave?0x71c53ab9:0)^Math.imul(i+1,0x45d9f3b))>>>0,rand=n=>random(seed,n),boulder=i>=baseCount;
    const lane=boulder?(i-baseCount-(boulderCount-1)/2)*(small?.42:.55):i/(baseCount-1)-.5;
    const born=start+i*STAGGER_MS,bodyX=Math.max(190,Math.min(1346,event.center+lane*spread+(rand(1)-.5)*24)),bodyY=558+rand(2)*24;
    const shake=motionAt(born),angle=shake.rotation*Math.PI/180,dx=bodyX-768,dy=bodyY-563.2;
    const x=768+Math.cos(angle)*dx-Math.sin(angle)*dy+shake.x,y=563.2+Math.sin(angle)*dx+Math.cos(angle)*dy+shake.y;
    return{id:eventIndex+'-'+i+(wave?'-echo':''),wave,sizeClass:boulder?'boulder':'fragment',born,sourceX:x,sourceY:y,vx:(x<768?-1:1)*(180+rand(3)*140),vy:-(small?650+rand(4)*250:850+rand(4)*350),gravity:GRAVITY,
     size:boulder?(small?32+rand(5)*8:42+rand(5)*8):small?9+rand(5)*6:i%3===0?25+rand(5)*7:13+rand(5)*6,angle:rand(6)*Math.PI*2,spin:(rand(7)<.5?-1:1)*(3+rand(8)*5),sprite:Math.floor(rand(9)*8),front:boulder?(eventIndex+wave)%2===0&&i===baseCount:i%4===0};
   });
  });
  live=[];
 }
 function render(value,emissionEnd=Infinity){
  if(disposed)return;time=Math.max(0,Math.min(art.period,value));
  if(art.getState().seed!==plannedSeed)replay();
  live=[];
  if(!reduced.matches)for(const p of particles){
   const age=time-p.born;if(age<0||p.born>=emissionEnd)continue;const t=age/1000,x=p.sourceX+p.vx*t,y=p.sourceY+p.vy*t+.5*p.gravity*t*t,descending=p.vy+p.gravity*t>0;
   if(descending&&y>=EXIT_Y)continue;
   const side=clamp(Math.min((x-64)/96,(1472-x)/96)),fall=descending?1-smooth(560,EXIT_Y,y):1,opacity=smooth(0,70,age)*side*fall;
   if(opacity<=.001)continue;
   live.push({...p,x,y,opacity,rotation:p.angle+p.spin*t,stretch:.68+.32*Math.abs(Math.cos(p.angle+t*5))});
  }
  const needsDraw=painted||live.length>0;
  painted=live.length>0;
  for(const view of views)for(const layer of view.layers){
   layer.canvas.dataset.time=String(time);
   if(!needsDraw)continue;
   const ctx=layer.ctx;ctx.clearRect(0,0,W,H);ctx.save();ctx.scale(.5,.5);
   for(const p of live){if(p.front!==layer.front)continue;ctx.save();ctx.globalAlpha=p.opacity;ctx.translate(p.x,p.y);ctx.rotate(p.rotation);ctx.scale(1,p.stretch);ctx.drawImage(sprites[p.sprite],-p.size,-p.size,p.size*2,p.size*2);ctx.restore();}
   ctx.restore();
   // A fixed soft boundary keeps falling fragments out of the amount field.
   const fade=ctx.createLinearGradient(0,590/2,0,EXIT_Y/2);fade.addColorStop(0,'white');fade.addColorStop(1,'rgba(255,255,255,0)');
   ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,W,H);ctx.restore();
  }
 }
 replay();render(0);
 return{render,replay,getState:()=>({enabled:!disposed&&!reduced.matches,disposed,time,seed:plannedSeed,burstCount,plannedCount:particles.length,countsPerBurst:{large:10,small:5},followUpDelayMs:560,staggerMs:STAGGER_MS,bursts,exitSourceY:EXIT_Y,fadeSourceY:[590,EXIT_Y],particles,live}),
  destroy(){if(disposed)return;disposed=true;live=[];for(const view of views)for(const layer of view.layers){layer.ctx.clearRect(0,0,W,H);layer.canvas.remove();}}};
}
window.SuperRockDebris={create,tremorAt};
})();
