(() => {
'use strict';
const ease=x=>.5-.5*Math.cos(Math.PI*x);
// The first impact happens on the moving reel. At alignment, the bottle
// carries the reel's upward motion into two free arcs under the same gravity.
const impactMs=40, defaultAir=200, reboundRatio=Math.sqrt(.15);
function bounceTiming(air=defaultAir){
 const second=air+30, secondAir=Math.round(air*reboundRatio);
 return {fall:air,second,secondAir,rest:second+secondAir+36};
}
const timing=bounceTiming(),restMs=timing.rest;
function pose(lift,compression=0){
 if(!lift&&!compression)return 'none';
 return 'translateY('+(-lift*100/.97)+'%) scale('+1/(1-compression)+','+(1-compression)+')';
}
function contact(ms,duration,depth){
 if(ms<=0||ms>=duration)return 'none';
 // Fast compression, then a softer release. Keep the base planted and area constant.
 const t=ms/duration;
 return pose(0,depth*Math.sin(Math.PI/2*(t<.4?t/.4:(1-t)/.6)));
}
function impact(ms,squash=.04){
 return contact(ms,impactMs,squash);
}
function bounce(ms,height=.10,air=defaultAir,squash=.04){
 const {fall,second,secondAir,rest}=air===defaultAir?timing:bounceTiming(air);
 if(ms<=0||ms>=rest)return 'none';
 if(ms<fall)return pose(4*height*ms*(air-ms)/(air*air));
 if(ms<second)return contact(ms-fall,second-fall,squash*.52);
 if(ms<second+secondAir){
  const t=ms-second;
  return pose(4*height*t*(secondAir-t)/(air*air));
 }
 const t=ms-second-secondAir;
 return contact(t,rest-second-secondAir,squash*.2);
}
// Small, medium and large blue lights share the AUTO opening motion.
// Positions are relative to one cell. Both views derive every frame from the same clock.

const lights=[
 // delay, angle at lift, period, width, vertical radius, tilt, starting point
 [  0, 2.58,3840,.23,.438, .05,.24,.81],
 [105,  .16,4070,.15,.386,-.09,.84,.77],
 [ 60, 3.62,4290,.086,.455,-.06,.24,.53],
 [230, 5.43,3790,.115,.442, .07,.75,.46],
 [315, 1.33,4030,.095,.488,-.05,.59,.90],
 [385, 4.43,4430,.265,.362, .13,.43,.35],
];
function makeLights(){
 const layer=document.createElement('div');
 layer.className='orb-plane';
 layer.setAttribute('aria-hidden','true');
 for(const spec of lights){
  const node=document.createElement('i');
  node.style.width=spec[3]*100+'%';
  layer.append(node);
 }
 return layer;
}
function drawLights(layer,age,flightScale=1){
 layer.hidden=age<=0;
 if(layer.hidden)return;
 // Keep the lights readable while the bottle shrinks into the dial.
 const spread=Math.max(1,.62+.38/flightScale);
 const smooth=v=>ease(Math.max(0,Math.min(v,1)));
 lights.forEach(([delay,initial,period,width,ry,tilt,x0,y0],i)=>{
  const ms=Math.max(0,age-delay);
  const lift=smooth(ms/690);
  const theta=initial+(ms-340*lift)*2*Math.PI/period;
  const wobble=ms*.004+i*2.4;
  const depth=Math.sin(theta);
  const x=.5+(.473+.026*Math.sin(wobble))*Math.cos(theta);
  const y=.478+ry*depth+tilt*Math.cos(theta)+.033*Math.sin(wobble*1.46);
  // Rise from the glass, then drift on a tilted path. The lower arc passes behind the bottle.
  const dx=(x0+(x-x0)*lift-.5)/width;
  const dy=(y0+(y-y0)*lift-.5)/width;
  const opacity=smooth(ms/360)*(.91+.09*Math.sin(wobble*1.75));
  const scale=(.15+1.03*smooth(ms/410)-.24*smooth((ms-410)/910))*(1-.12*depth);
  const node=layer.children[i];
  node.style.transform='translate('+(dx*spread*100-50)+'%,'+(dy*spread*100-50)+'%) scale('+(scale*spread)+')';
  node.style.opacity=opacity;
  node.style.zIndex=depth>0?1:3;
 });
}
// Match the game's cubic-bezier(.29,.07,.56,1) independently of playback speed.
function travelProgress(x){
 const cubic=(t,a,b)=>3*t*(1-t)*((1-t)*a+t*b)+t*t*t;
 let lo=0,hi=1;
 for(let i=0;i<15;i++){
  const mid=(lo+hi)/2;
  if(cubic(mid,.29,.56)<x)lo=mid;
  else hi=mid;
 }
 return cubic((lo+hi)/2,.07,1);
}
function flight(progress,route,side=1){
 const p=travelProgress(progress),arc=4*p*(1-p);
 return {x:route.x*p+side*route.width*.105*arc,y:route.y*p-route.width*.22*arc,scale:1+.38*arc-.80*p*p};
}
globalThis.ElixirMotion={restMs,impactMs,impact,bounceTiming,bounce,makeLights,drawLights,flight};
})();
