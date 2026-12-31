/* Shared approved fountain renderer; no scoring or game state. */
(()=>{'use strict';const W=1100,H=1100,smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
const burstLevels={small:{count:72,spread:1,lift:1},medium:{count:112,spread:1.25,lift:1.16},large:{count:176,spread:1.55,lift:1.38}};
const FALL_GRAVITY=2;
// Coins are independent of the board transform after birth; seeking is deterministic.
const coinHash=(id,k)=>{let n=Math.imul(id+1,374761393)^Math.imul(k+1,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;};
function coinsAt({time:ms,level:burstLevel,hit,board,scaleAt:payoutAt}){
 const payoutTimes={hit};
 if(!board||!burstLevels[burstLevel])return[];
 const out=[];
 const config=burstLevels[burstLevel];
 for(let id=0;id<config.count;id++){
  const h=k=>coinHash(id,k),order=burstLevel==='small'?id:(id*37)%config.count,birth=payoutTimes.hit+(order+h(0))*600/config.count,age=(ms-birth)/1000,life=1.02+h(1)*.22;
  if(age<0||age>=life)continue;
  const type=id<72?'gold':id<112?'silver':id<144?['gem-red','gem-blue','gem-green'][id%3]:'gold';
  const r=type.startsWith('gem-')?17+h(2)*14:id>=144?35+h(2)*17:10+h(2)**2*25,originScale=payoutAt(birth).boardScale,tilt=(h(4)-.5)*1.6,speed=520+h(6)*300,travel=(1-Math.exp(-age*.9))/.9;
  const upwardSpeed=Math.cos(tilt)*speed*config.lift,fallAge=Math.max(0,age-upwardSpeed/900);
  const x=board.x+(h(3)-.5)*50*originScale+Math.sin(tilt)*speed*travel*config.spread,y=board.textY+(-8+h(5)*16)*originScale-upwardSpeed*age+450*age*age+450*(FALL_GRAVITY-1)*fallAge*fallAge;
  // Horizontal paths only travel outward at the viewport edge, so this fade cannot re-enter.
  const edge=burstLevel==='small'?1:1-smooth((Math.abs(x-W/2)+r-(W/2-40))/40);
  const bottom=1-smooth((y+r-(H-45))/45);
  out.push({id,type,birth,age,front:id%3===0,x,y,r,angle:h(7)*Math.PI*2+age*(h(8)-.5)*7,face:.23+.77*Math.abs(Math.cos(h(9)*Math.PI*2+age*(8+h(10)*7))),alpha:smooth(age/.025)*(1-smooth((age/life-.72)/.28))*edge*bottom});
 }
 return out;
}
const particleFaces={};
function makeGemFace(type){
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,58);
 const p=type==='gem-red'?['#fff1ec','#ffb1a4','#f24c65','#ad153c','#570c38']:type==='gem-blue'?['#f1fdff','#99e5ff','#318fff','#1a46bc','#12265c']:['#f3ffed','#bdffc5','#40d99b','#0f8d67','#075042'];
 const a=[[-27,-43],[25,-43],[48,-12],[29,31],[0,57],[-34,29],[-48,-12]],inner=[[-16,-24],[17,-24],[27,-5],[17,22],[0,34],[-20,20],[-27,-6]];
 function poly(points,color){x.fillStyle=color;x.beginPath();points.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath();x.fill();}
 poly(a,p[4]);for(let i=0;i<a.length;i++){const j=(i+1)%a.length;poly([a[i],a[j],inner[j],inner[i]],p[[0,1,3,4,3,2,1][i]]);}
 poly([inner[0],inner[1],inner[2],[0,2],inner[6]],p[1]);poly([inner[2],inner[3],inner[4],[0,2]],p[3]);poly([inner[4],inner[5],inner[6],[0,2]],p[2]);
 x.strokeStyle=p[0];x.lineWidth=1.4;x.beginPath();x.moveTo(...a[6]);x.lineTo(...a[0]);x.lineTo(...a[1]);x.lineTo(...a[2]);x.stroke();x.globalAlpha=.75;poly([[-22,-39],[-12,-25],[-24,-8],[-35,-13]],p[0]);return c;
}
function getCoinFace(type='gold'){if(particleFaces[type])return particleFaces[type];if(type.startsWith('gem-'))return particleFaces[type]=makeGemFace(type);const coinFace=document.createElement('canvas');const ink=(gold,silver)=>type==='silver'?silver:gold;coinFace.width=coinFace.height=128;const c=coinFace.getContext('2d');c.translate(64,64);let g=c.createLinearGradient(-42,-48,45,50);g.addColorStop(0,ink('#fff7c5','#ffffff'));g.addColorStop(.25,ink('#f1c450','#d8e4f0'));g.addColorStop(.55,ink('#a96910','#6d8198'));g.addColorStop(.78,ink('#ffdd6a','#f3faff'));g.addColorStop(1,ink('#bd7815','#8298ae'));c.fillStyle=g;c.beginPath();c.arc(0,0,57,0,Math.PI*2);c.fill();c.strokeStyle=ink('#5f3607','#364659');c.lineWidth=2;c.stroke();for(let i=0;i<32;i++){const a=i*Math.PI/16;c.strokeStyle=i<16?ink('#fff0a0','#f5fbff'):ink('#a86a12','#718499');c.lineWidth=1.5;c.beginPath();c.moveTo(Math.cos(a)*49,Math.sin(a)*49);c.lineTo(Math.cos(a)*54,Math.sin(a)*54);c.stroke();}g=c.createRadialGradient(-16,-20,1,0,0,47);g.addColorStop(0,ink('#fff0a0','#f5fbff'));g.addColorStop(.6,ink('#e8ac26','#b5c6d8'));g.addColorStop(1,ink('#b5750c','#778da5'));c.fillStyle=g;c.beginPath();c.arc(0,0,46,0,Math.PI*2);c.fill();c.strokeStyle=ink('#ffe78b','#eaf6ff');c.lineWidth=2;c.stroke();c.save();c.shadowColor=ink('#815009','#596d83');c.shadowOffsetY=2;c.fillStyle=ink('#ffe790','#eef8ff');c.beginPath();c.moveTo(0,-30);c.lineTo(21,0);c.lineTo(0,30);c.lineTo(-21,0);c.closePath();c.fill();c.restore();c.strokeStyle=ink('rgba(255,255,219,.8)','rgba(255,255,255,.9)');c.lineWidth=3;c.beginPath();c.arc(0,0,41,Math.PI*1.04,Math.PI*1.72);c.stroke();particleFaces[type]=coinFace;return coinFace;}
function drawCoins(q,particles,front){for(const p of particles){if(p.front!==front||p.alpha<=0)continue;q.save();q.translate(p.x,p.y);q.rotate(p.angle);q.scale(p.face,1);q.globalAlpha=p.alpha;q.shadowColor=p.type==='gold'?'rgba(75,39,0,.5)':'rgba(12,25,45,.5)';q.shadowBlur=3;q.shadowOffsetY=2;q.drawImage(getCoinFace(p.type),-p.r,-p.r,p.r*2,p.r*2);q.restore();}}

window.PriestBurstParticles={levels:burstLevels,at:coinsAt,draw:drawCoins};
})();
