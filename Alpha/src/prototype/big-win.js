(function(){'use strict';
const base=document.currentScript?.src||document.baseURI;
const ART={title:'../../assets/images/hud/win-tiers/big-win-refined.webp',cloth:'../../assets/images/hud/win-tiers/big-win-sharp.webp',mask:'../../assets/images/hud/win-tiers/big-win-inset-mask.svg'};
const CHEST_ART={closed:'../../assets/images/menu-objects/odds-closed.webp',open:'../../assets/images/menu-objects/odds-open.webp'};
for(const key of Object.keys(ART))ART[key]=new URL(ART[key],base).href;
const resources=Promise.all(Object.entries({...ART,...CHEST_ART}).map(async([key,src])=>{const image=new Image();image.src=new URL(src,base).href;await image.decode();return[key,image];})).then(Object.fromEntries).catch(error=>({error}));
let serial=0;
const style=document.createElement('style');style.id='big-win-fx-style';style.textContent='.g01-big-award{aspect-ratio:3/2;isolation:isolate;transform-origin:50% 69.6%}.g01-big-award .coin-fx{position:absolute;z-index:0;pointer-events:none}.g01-big-award .coin-fx--front{z-index:4}.g01-big-award .win-fx{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none}';document.head.append(style);
const postCountInterval=1200,sweepDuration=800;
const shineRoundGapMs=400;
const countDuration=1500,countEnd=countDuration,postCountDuration=3500,exitDuration=300;
const exitStart=countEnd+postCountDuration,duration=exitStart+exitDuration;
const payoutDrop=46,payoutClothTop=598,payoutClothBottom=824;
// Follow the top rail and its central ornament so the title keeps its pendant edges.
const payoutEdge=[
 [0,585],[514,585],[546,580],[567,565],[588,556],[625,551],[650,553],
 [655,531],[674,530],[692,543],[706,561],[725,556],[742,545],[768,527],
 [794,545],[811,556],[830,561],[844,544],[862,531],[882,532],[891,553],
 [916,552],[948,558],[974,572],[1022,585],[1536,585]
];
const boardEdgePath='M'+payoutEdge.map(([x,y])=>x+' '+y).join('L');
const boardClipEdge='M'+payoutEdge.map(([x,y])=>x/1536+' '+y/1024).join('L');
const entryDuration=450,entryPeak=300,chestOpenAt=entryPeak+200,chestOpenDuration=180;
const chestArtSize=1254,chestSurfaceWidth=1270,chestSurfaceHeight=1330;
const chestWidth=920,chestTop=-315,chestScale=chestWidth/chestSurfaceWidth;
const chestVisibleBottom=535;
const openChestInset=16,chestShineOffset=600;
const chestFirstShine=chestOpenAt+chestOpenDuration;
const introShineStart=chestFirstShine-chestShineOffset;
const postCountShineStart=Math.max(countEnd,chestFirstShine+sweepDuration+shineRoundGapMs);
const shineInterval=chestShineOffset+sweepDuration+shineRoundGapMs;
const chestCoinCrop={x:225,y:527,width:915,height:166};
const coinSourceY=chestTop+600*chestScale;
// Match the closer EPIC white-wing burst, projected into the BIG WIN card.
const treasureBurstCount=48,whiteBurstScale=2.8,whiteBurstRate=1.3*1.62;
const burstGravity=275;

let woodChestArt;
function prepareChestWood(source,hasTreasure){
 const size=chestArtSize/2;
 const canvas=makeCanvas(size,size);
 const paint=canvas.getContext('2d',{willReadFrequently:true});
 paint.drawImage(source,0,0,size,size);
 const pixels=paint.getImageData(0,0,size,size),data=pixels.data;
 for(let i=0;i<data.length;i+=4){
  const red=data[i],green=data[i+1],blue=data[i+2];
  if(!data[i+3]||blue<=green||blue-red<=13)continue;
  const blueWeight=Math.min(1,(blue-red-13)/42)*Math.min(1,Math.max(0,(green-red-2)/18));
  const value=Math.min(1,(.18*red+.46*green+.36*blue)/136);
  data[i]=red+(24+150*value-red)*blueWeight;
  data[i+1]=green+(11+103*value-green)*blueWeight;
  data[i+2]=blue+(6+64*value-blue)*blueWeight;
 }
 paint.putImageData(pixels,0,0);
 if(hasTreasure){
  // Restore the treasure between the lid and the gold rim, including the blue gems.
  const treasure=new Path2D('M140 634L220 620L284 585L335 560L387 552L429 533L472 548L492 529L580 528L624 545L666 539L711 556L748 564L798 565L853 577L898 585L968 610L1031 634L1114 667L1174 688L1170 706L938 704L410 687L168 653Z');
  paint.save();
  paint.scale(.5,.5);
  paint.clip(treasure);
  paint.globalCompositeOperation='copy';
  paint.drawImage(source,0,0);
  paint.restore();
 }
 return canvas;
}

function drawChest(ctx,closed,open,progress){
 const openAmount=1-(1-progress)**3;
 ctx.clearRect(0,0,chestSurfaceWidth,chestSurfaceHeight);
 ctx.globalAlpha=1-openAmount;
 if(openAmount<1)ctx.drawImage(closed,0,76,chestArtSize,chestArtSize);
 if(openAmount>0){
  const hingeY=610,lidScale=.59+.41*openAmount,lidHeight=hingeY*lidScale;
  const sourceHinge=hingeY/2;
  ctx.globalAlpha=openAmount;
  ctx.drawImage(open,0,sourceHinge,open.width,open.height-sourceHinge,openChestInset,hingeY,chestArtSize,chestArtSize-hingeY);
  ctx.drawImage(open,0,0,open.width,sourceHinge,openChestInset,hingeY-lidHeight,chestArtSize,lidHeight);
 }
 ctx.globalAlpha=1;
}
function prepareMetalMask(title,{excludeRows,goldOnly=false}={}){
 const mask=document.createElement('canvas');mask.width=768;mask.height=512;
 const ctx=mask.getContext('2d',{willReadFrequently:true});ctx.drawImage(title,0,0,768,512);
 if(excludeRows)ctx.clearRect(0,excludeRows[0]/2,768,(excludeRows[1]-excludeRows[0])/2);
 const image=ctx.getImageData(0,0,768,512),p=image.data;
 for(let i=0;i<p.length;i+=4){
  const alpha=p[i+3],warm=Math.max(0,Math.min(1,(2*p[i]-.2*p[i+1]-1.8*p[i+2])/255-.25));
  const gold=goldOnly?Math.max(0,Math.min(1,(p[i+1]-75)/85)):1;
  p[i]=255;p[i+1]=245;p[i+2]=199;p[i+3]=alpha>8?Math.round(alpha*warm*gold):0;
 }
 ctx.putImageData(image,0,0);
 return mask;
}
function prepareChestCoinMask(source){
 const {x,y,width,height}=chestCoinCrop;
 const crop=makeCanvas(768,512);
 const paint=crop.getContext('2d');
 const scaleX=crop.width/width,scaleY=crop.height/height;
 paint.setTransform(scaleX,0,0,scaleY,-x*scaleX,-y*scaleY);
 // Follow the pile and stop at the inside edge of the rim and clasp.
 paint.clip(new Path2D('M229 638L269 616L309 592L348 574L391 561L435 536L475 550L499 531L577 531L621 549L664 544L703 556L758 571L804 571L866 586L897 593L962 615L1035 641L1114 674L1137 685L1014 684L921 673L856 652L814 654L775 677L702 686L582 682L477 673L414 668L327 660L269 645Z'));
 paint.drawImage(source,0,0);
 return prepareMetalMask(crop,{goldOnly:true});
}
let bigWinMetalMask;
function prepareBigWinMask(source,payoutMask){
 const artwork=makeCanvas(768,512),sourcePaint=artwork.getContext('2d');
 sourcePaint.drawImage(source,0,0,768,512);
 sourcePaint.globalCompositeOperation='destination-in';
 sourcePaint.drawImage(payoutMask,0,0,768,512);
 const layout=makeCanvas(768,512),paint=layout.getContext('2d');
 paint.scale(.5,.5);
 paint.save();
 paint.clip(new Path2D(boardEdgePath+'V0H0Z'));
 paint.drawImage(artwork,0,0,1536,1024);
 paint.restore();
 paint.translate(0,payoutDrop);
 paint.clip(new Path2D(boardEdgePath+'V1024H0Z'));
 paint.drawImage(artwork,0,0,1536,1024);
 return prepareMetalMask(layout);
}
function sweepAt(age){
 const sweep=Math.max(0,Math.min(1,age/sweepDuration));
 const opacity=age>0&&age<sweepDuration?Math.min(1,sweep*8,(1-sweep)*8):0;
 return{sweep,opacity};
}
function drawBoardShine(ctx,metalMask,sweep,shineOpacity,hit,railY=590,railHeight=246){
 ctx.save();ctx.scale(.5,.5);
 if(shineOpacity){
  ctx.save();ctx.translate(-200+sweep*2050,0);ctx.transform(1,0,Math.tan(-Math.PI/12),1,0,0);
  const band=ctx.createLinearGradient(-100,0,320,0);band.addColorStop(0,'rgba(255,245,199,0)');band.addColorStop(.35,'#fff9dd');band.addColorStop(.65,'#fff');band.addColorStop(1,'rgba(255,245,199,0)');
  ctx.globalAlpha=shineOpacity;ctx.fillStyle=band;ctx.fillRect(-100,0,420,1024);ctx.restore();
 }
 if(hit){ctx.globalAlpha=hit;ctx.fillStyle='#fff2b0';ctx.fillRect(80,railY,1376,railHeight);}
 ctx.restore();ctx.globalCompositeOperation='destination-in';ctx.drawImage(metalMask,0,0);ctx.globalCompositeOperation='source-over';
}
function coinDefinitions(id){return '<defs><linearGradient id="'+id+'-coin-fill" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#fff1a1"/><stop offset=".28" stop-color="#eec354"/><stop offset=".52" stop-color="#ffdf73"/><stop offset=".78" stop-color="#d99c28"/><stop offset="1" stop-color="#b67c18"/></linearGradient><linearGradient id="'+id+'-coin-rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff7bf"/><stop offset=".22" stop-color="#f8d56b"/><stop offset=".48" stop-color="#c18a22"/><stop offset=".64" stop-color="#ffdf7b"/><stop offset="1" stop-color="#82500f"/></linearGradient><linearGradient id="'+id+'-coin-edge" x1="0" y1="0" x2="1" y2=".35"><stop stop-color="#74430c"/><stop offset=".22" stop-color="#bf831d"/><stop offset=".47" stop-color="#ffdb79"/><stop offset=".7" stop-color="#c58c22"/><stop offset="1" stop-color="#85500d"/></linearGradient></defs>';}
const reeds=Array.from({length:48},(_,n)=>{const a=n*Math.PI/24;return 'M'+(.925*Math.cos(a)).toFixed(4)+' '+(.925*Math.sin(a)).toFixed(4)+'L'+(.997*Math.cos(a)).toFixed(4)+' '+(.997*Math.sin(a)).toFixed(4)}).join('');
const laurel='<path d="M-.23.63Q-.75.37-.57-.3M-.52.13Q-.8.02-.66-.12Q-.47-.11-.52.13ZM-.52.29Q-.82.23-.73.06Q-.53.09-.52.29ZM-.43.46Q-.72.46-.69.28Q-.5.27-.43.46Z" fill="#dba12b" stroke="#fff0a1" stroke-width=".022" stroke-linejoin="round"/>';
function coinFaceMarkup(id){return '<circle r="1" fill="url(#'+id+'-coin-rim)" stroke="#ffe6a1" stroke-width=".025"/><path d="'+reeds+'" fill="none" stroke="#89520e" stroke-width=".021"/><circle r=".865" fill="url(#'+id+'-coin-fill)" stroke="#fff0ac" stroke-width=".025"/><circle r=".825" fill="none" stroke="#ab7319" stroke-width=".016"/><circle r=".776" fill="none" stroke="#a67522" stroke-width=".025" stroke-dasharray=".022 .105"/>'+laurel+'<g transform="scale(-1 1)">'+laurel+'</g><path d="M-.36-.37-.41-.64-.16-.5 0-.72 .16-.5 .41-.64 .36-.37Z" fill="#a56c15" stroke="#ffed9d" stroke-width=".026" stroke-linejoin="round"/><path d="M-.33-.39H.33" stroke="#ffec9d" stroke-width=".035"/><path d="M-.36-.26H.36V.12Q.32.4 0 .58Q-.32.4-.36.12Z" fill="url(#'+id+'-coin-rim)" stroke="#9a6213" stroke-width=".026"/><path d="M-.31-.215H.31V.115Q.27.34 0 .52Q-.27.34-.31.115Z" fill="url(#'+id+'-coin-fill)" stroke="#ffe89b" stroke-width=".018"/><text x=".014" y=".315" text-anchor="middle" font-family="Times New Roman,serif" font-weight="700" font-size=".72" fill="#9c6415">G</text><text x="-.004" y=".29" text-anchor="middle" font-family="Times New Roman,serif" font-weight="700" font-size=".72" fill="#ffec9a">G</text><path d="M-.62-.6A.86.86 0 0 1 .24-.82" fill="none" stroke="#fff6c6" stroke-width=".032" stroke-linecap="round"/>';}

const coinTextures={};
function createCoinTexture({silver=false}={}){
 const metal=silver?'silver':'gold';
 return coinTextures[metal]??=(async()=>{
  const id='award-coin-texture';
  const face=coinFaceMarkup(id);
  const silverFilter='<defs><filter id="silver" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".2126 .7152 .0722 0 .015 .2126 .7152 .0722 0 .035 .2126 .7152 .0722 0 .065 0 0 0 1 0"/></filter></defs>';
  const markup='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-1.04 -1.04 2.08 2.08">'+coinDefinitions(id)+(silver?silverFilter+'<g filter="url(#silver)">'+face+'</g>':face)+'</svg>';
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup);
  await image.decode();
  return image;
 })();
}
const coinStyles = {
  bright: { face: 'brightness(1.18) saturate(.84)', rim: '#b37a2d', highlight: '#ffdb83' },
  amber: { palette: [[92, 39, 9], [232, 148, 35], [255, 226, 119]], rim: '#a45111', highlight: '#ffd178' },
  brightCopper: { face: 'hue-rotate(-24deg) brightness(1.12) saturate(.94)', rim: '#914726', highlight: '#ffb883' },
  copper: { face: 'hue-rotate(-24deg) brightness(.86) saturate(.98)', rim: '#743b23', highlight: '#db9064' }
};
const coinThickness = .095;
function randomFor(initialSeed) {
  let state = initialSeed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeBurstCoins(seed, coinCount, { sprayDuration = 0, sealRadiusAt, radial = false, sealAspect }, rand = randomFor(seed)) {
  const tone = randomFor(seed ^ 0x7a53ff31);
  const angleOffset = (seed >>> 0) / 4294967296 * Math.PI * 2;
  const angleStep = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: coinCount }, (_, i) => {
    const spread = rand();
    const velocity = rand();
    const narrow = i % 5 < 3;
    const a = radial ? angleOffset + (i + spread) * Math.PI * 2 / coinCount : sprayDuration
      ? Math.PI / 2 + (spread * 2 - 1) * (narrow ? .32 : 1.10)
      : (.08 + .84 * (i + spread) / coinCount) * Math.PI;
    const speed = radial ? 850 + 440 * velocity : sprayDuration
      ? (narrow ? 478 + 215 * velocity : 365 + 240 * velocity) : 280 + 360 * velocity;
    const size = i % 5 === 0 ? 36 + 21 * rand() : 11 + 21 * rand();
    const depth = i % 5 < 2 ? 1 : .75;
    const angle = angleOffset + i * angleStep + rand() * .4;
    const radialSample = Math.sqrt(rand());
    const scatter = rand();
    const delay = i % 7 === 0 ? 0 : i % 5 * .012 + scatter * .065;
    let birth = delay;
    if (radial) birth = i % 4 === 0 ? 0 : scatter * .046;
    else if (sprayDuration) birth = i < 18 ? i % 6 * .018 : sprayDuration * (i - 18 + scatter) / (coinCount - 18);
    const spawnRadius = (radial ? 11 : sealRadiusAt(birth) * .5) * radialSample;
    const shade = tone();
    return {
      x: Math.cos(angle) * spawnRadius, y: Math.sin(angle) * spawnRadius * sealAspect,
      vx: Math.cos(a) * speed, vy: -Math.sin(a) * speed,
      size: size * depth, delay: birth,
      angle: rand() * Math.PI * 2, roll: rand() * Math.PI * 2,
      tumble: (rand() < .5 ? -1 : 1) * (6 + 7 * rand()), depth,
      material: shade < .08 ? 'copper' : shade < .15 ? 'brightCopper' : shade < .43 ? 'amber' : 'bright'
    };
  });
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeCoinSprites(source) {
  const size = source.naturalWidth;
  return Object.fromEntries(Object.entries(coinStyles).map(([material, style]) => {
    const face = makeCanvas(size, size);
    const facePaint = face.getContext('2d', { willReadFrequently: Boolean(style.palette) });
    if (style.face) facePaint.filter = style.face;
    facePaint.drawImage(source, 0, 0, size, size);
    if (style.palette) applyPalette(facePaint, style.palette, .69);

    const edge = makeCanvas(24, size);
    const paint = edge.getContext('2d');
    const metal = paint.createLinearGradient(0, 0, 0, size);
    metal.addColorStop(0, style.rim);
    metal.addColorStop(.08, style.highlight);
    metal.addColorStop(.34, style.highlight);
    metal.addColorStop(.75, style.rim);
    metal.addColorStop(.95, style.rim);
    metal.addColorStop(1, style.highlight);
    paint.fillStyle = metal;
    paint.beginPath();
    paint.roundRect(0, 0, edge.width, size, 4);
    paint.fill();
    paint.clip();
    for (let groove = 1; groove < 26; groove++) {
      const y = (1 - Math.cos(groove * Math.PI / 26)) * size / 2;
      paint.fillStyle = '#381b0877';
      paint.fillRect(2, y, 20, 1.4);
      paint.fillStyle = '#fff3bd60';
      paint.fillRect(2, y + 1.4, 20, .8);
    }
    paint.fillStyle = style.highlight;
    paint.fillRect(0, 0, 1, size);
    paint.fillRect(23, 0, 1, size);
    return [material, { face, edge, rim: style.rim }];
  }));
}

function applyPalette(paint, colors, midpoint) {
  const pixels = paint.getImageData(0, 0, paint.canvas.width, paint.canvas.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const luminance = (.2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]) / 255;
    const band = luminance < midpoint ? 0 : 1;
    const weight = band ? (luminance - midpoint) / (1 - midpoint) : luminance / midpoint;
    for (let channel = 0; channel < 3; channel++) {
      data[i + channel] = colors[band][channel] * (1 - weight) + colors[band + 1][channel] * weight;
    }
  }
  paint.putImageData(pixels, 0, 0);
}

let coinSpritesReady;
function loadCoinSprites() {
  return coinSpritesReady ??= createCoinTexture().then(makeCoinSprites);
}

function drawBurstCoin(ctx, sprites, coin, age) {
  const turnAngle = coin.angle + age * coin.tumble;
  const turn = Math.cos(turnAngle);
  const roll = Math.sin(turnAngle);
  const d = coin.size;
  const faceWidth = d * Math.abs(turn);
  const sideWidth = d * coinThickness * Math.abs(roll);
  const nearFace = sideWidth * (turn * roll < 0 ? -.5 : .5);
  const sprite = sprites[coin.material];
  ctx.rotate(coin.roll + coin.tumble * age * .34);
  if (sideWidth >= .15) {
    if (faceWidth >= .15) {
      ctx.fillStyle = sprite.rim;
      ctx.beginPath();
      ctx.ellipse(-nearFace, 0, faceWidth / 2, d * .49, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.drawImage(sprite.edge, -sideWidth / 2, -d / 2, sideWidth, d);
  }
  if (faceWidth >= .15) ctx.drawImage(sprite.face, nearFace - faceWidth / 2, -d / 2, faceWidth, d);
}

async function mount(host,amountCents,options={}){
 if(!Number.isSafeInteger(amountCents)||amountCents<0)throw new Error('Invalid BIG WIN cents');
 const [loaded,sprites]=await Promise.all([resources,loadCoinSprites()]);
 if(loaded.error)throw loaded.error;
 const chestArt=woodChestArt??={
  closed:prepareChestWood(loaded.closed,false),
  open:prepareChestWood(loaded.open,true),
  coinMask:prepareChestCoinMask(loaded.open)
 };
 const prefix='g01-big-'+(++serial),artworkPath=ART.title;
 const reducedMotion=options.reducedMotion??matchMedia('(prefers-reduced-motion: reduce)').matches,previousScale=host.style.scale;
 let time=0,fallEndY=1500,disposed=false,resultOnly=false,closingEarly=false,coinFadeStartedAt=null,coinFadeSourceTime=0;
 const targetCents=amountCents,formatCents=cents=>(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 let animation,observer;
 try{
 host.classList.add('g01-big-award');
 host.innerHTML='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+
  '<clipPath id="'+prefix+'-title" clipPathUnits="objectBoundingBox"><path d="'+boardClipEdge+'V0H0Z"/></clipPath>'+
  '<clipPath id="'+prefix+'-payout-trim" clipPathUnits="objectBoundingBox"><path d="'+boardClipEdge+'V'+payoutClothTop/1024+'H0Z"/>'+
  '<rect y="'+payoutClothBottom/1024+'" width="1" height="'+(1024-payoutClothBottom)/1024+'"/></clipPath>'+
  '<clipPath id="'+prefix+'-payout-fill" clipPathUnits="objectBoundingBox"><rect y="'+payoutClothTop/1024+
  '" width="1" height="'+(payoutClothBottom-payoutClothTop)/1024+'"/></clipPath></defs></svg>';
 const chest=document.createElement('canvas');
 chest.className='big-win-chest';chest.setAttribute('aria-hidden','true');
 chest.width=chestSurfaceWidth/2;chest.height=chestSurfaceHeight/2;
 const chestBottomInset=100*(1-(chestVisibleBottom-chestTop)/(chestSurfaceHeight*chestScale));
 // Keep the chest's bottom edge behind the title and out of the payout gap.
 Object.assign(chest.style,{
  position:'absolute',left:'50%',top:100*chestTop/1024+'%',width:100*chestWidth/1536+'%',
  translate:'-50% 0',clipPath:'inset(0 0 '+chestBottomInset+'% 0)',pointerEvents:'none',zIndex:'0'
 });
 host.append(chest);
 const chestContext=chest.getContext('2d');chestContext.scale(.5,.5);
 let lastChestProgress=-1;
 const chestShine=makeCanvas(768,512);
 chestShine.className='big-win-chest-shine';chestShine.setAttribute('aria-hidden','true');
 const crop=chestCoinCrop,shineLeft=(1536-chestWidth)/2+(openChestInset+crop.x)*chestScale;
 Object.assign(chestShine.style,{
  position:'absolute',left:shineLeft/1536*100+'%',top:(chestTop+crop.y*chestScale)/1024*100+'%',
  width:crop.width*chestScale/1536*100+'%',height:crop.height*chestScale/1024*100+'%',
  pointerEvents:'none',zIndex:'0',visibility:'hidden',mixBlendMode:'screen'
 });
 chest.after(chestShine);
 const chestShineContext=chestShine.getContext('2d');
 function picture(cls,src,clip,payout=false){
  const im=document.createElement('img');
  im.className=cls;im.src=src;im.alt=payout?'':'BIG WIN';
  Object.assign(im.style,{
   display:'block',width:'100%',height:payout?'100%':'auto',position:payout?'absolute':'relative',inset:payout?'0':'auto',
   translate:payout?'0 '+payoutDrop/1024*100+'%':'none',zIndex:'1',clipPath:'url(#'+prefix+'-'+clip+')',
   maskImage:'url("'+ART.mask+'")',maskSize:'100% 100%',maskRepeat:'no-repeat'
  });
  host.append(im);
  return im;
 }
 picture('base',ART.title,'title');
 picture('payout-trim',ART.title,'payout-trim',true);
 picture('payout-tone',ART.cloth,'payout-fill',true).style.filter='brightness(.8)';
 const number=document.createElement('strong');number.textContent='0.00';Object.assign(number.style,{position:'absolute',left:'4%',right:'4%',top:(69.6+payoutDrop/1024*100)+'%',zIndex:'2',fontSize:'10.8cqw',transform:'translateY(-50%)',pointerEvents:'none'});host.append(number);
 const shine=makeCanvas(768,512);
 shine.className='win-fx';shine.setAttribute('aria-hidden','true');shine.dataset.sourceArt=artworkPath;
 host.append(shine);
 const shineContext=shine.getContext('2d'),metalMask=bigWinMetalMask??=prepareBigWinMask(loaded.title,loaded.mask);
 const rearLayer=makeCanvas(1,1),frontLayer=makeCanvas(1,1);
 rearLayer.className='coin-fx';frontLayer.className='coin-fx coin-fx--front';
 for(const layer of [rearLayer,frontLayer])layer.setAttribute('aria-hidden','true');
 chestShine.after(rearLayer);host.append(frontLayer);
 const rear=rearLayer.getContext('2d'),front=frontLayer.getContext('2d');
 const coins=makeBurstCoins(crypto.getRandomValues(new Uint32Array(1))[0],treasureBurstCount,{
  sealRadiusAt:()=>58,sealAspect:.17
 }).map((coin,i)=>({...coin,fallsInFront:i%3===0})).sort((a,b)=>a.depth-b.depth);
 const fieldTop=Math.floor(coinSourceY+whiteBurstScale*Math.min(...coins.map(
  coin=>coin.y-coin.vy**2/(4*burstGravity)-coin.size
 )));
 let fieldLeft=0,fieldWidth=1536;

function fadeCoins(now=performance.now()){
 if(disposed||coinFadeStartedAt!==null)return;
 coinFadeStartedAt=now;coinFadeSourceTime=time;
}
function renderEffects(){
 const coinFadeElapsed=coinFadeStartedAt===null?0:Math.max(0,performance.now()-coinFadeStartedAt),coinTime=coinFadeStartedAt===null?time:coinFadeSourceTime+coinFadeElapsed,coinFadeOpacity=coinFadeStartedAt===null?1:resultOnly?0:Math.max(0,1-coinFadeElapsed/200);
 const finish=time-countEnd,pulseTime=finish>=0&&time<exitStart?finish%postCountInterval:-1;
 const postCountShineAge=time-postCountShineStart;
 const boardShineAge=postCountShineAge<0?time-introShineStart:postCountShineAge%shineInterval;
 const {sweep,opacity}=sweepAt(boardShineAge),shineOpacity=time<exitStart?opacity:0;
 const hit=pulseTime>=0&&pulseTime<220?Math.sin(pulseTime/220*Math.PI)*.9:0;
 const bump=pulseTime>=0&&pulseTime<320?Math.sin(pulseTime/320*Math.PI)*.2:0;
 number.style.transform='translateY(-50%) scale('+(1+bump)+')';
 number.style.filter='brightness('+(finish<0?1+.12*Math.sin(Math.min(1,time/countEnd)*Math.PI):1+hit*.2)+')';
 shineContext.clearRect(0,0,768,512);
 shine.dataset.shineOpacity=shineOpacity;shine.dataset.railOpacity=hit;
 if(shineOpacity||hit)drawBoardShine(shineContext,metalMask,sweep,shineOpacity,hit,590+payoutDrop,246);

 const chestCountAge=postCountShineAge-chestShineOffset;
 const chestShineAge=chestCountAge<0?time-chestFirstShine:chestCountAge%shineInterval;
 const chestGlint=sweepAt(chestShineAge);
 const showChestShine=!reducedMotion&&!closingEarly&&time<duration&&chestGlint.opacity>0;
 chestShine.style.visibility=showChestShine?'visible':'hidden';
 if(showChestShine){
  chestShineContext.clearRect(0,0,chestShine.width,chestShine.height);
  drawBoardShine(chestShineContext,chestArt.coinMask,chestGlint.sweep,chestGlint.opacity,0);
 }

 for(const ctx of [rear,front])ctx.clearRect(fieldLeft,fieldTop,fieldWidth,fallEndY-fieldTop);
 if(coinTime<=chestOpenAt||coinFadeOpacity<=0)return;
 const elapsed=(coinTime-chestOpenAt)*whiteBurstRate/1000;
 for(const coin of coins){
  const age=elapsed-coin.delay;
  if(age<=0||(coinFadeStartedAt!==null&&chestOpenAt+coin.delay*1000/whiteBurstRate>=coinFadeSourceTime))continue;
  const x=768+whiteBurstScale*(coin.x+coin.vx*age);
  const y=coinSourceY+whiteBurstScale*(coin.y+coin.vy*age+burstGravity*age*age);
  const radius=whiteBurstScale*coin.size;
  if(y-radius>fallEndY||x+radius<fieldLeft||x-radius>fieldLeft+fieldWidth)continue;
  const emerging=Math.min(1,age/.055);
  const opacity=emerging*emerging*(3-2*emerging)*Math.min(1,Math.max(0,(fallEndY-y)/260))*coinFadeOpacity;
  const depth=Math.min(1,Math.max(0,(age-.52)/.25));
  const foreground=coin.fallsInFront?depth*depth*(3-2*depth):0;
  drawCoinOnLayer(rear,coin,x,y,age,opacity*(1-foreground));
  drawCoinOnLayer(front,coin,x,y,age,opacity*foreground);
 }
}

function drawCoinOnLayer(ctx,coin,x,y,age,opacity){
 if(opacity<=0)return;
 ctx.save();
 ctx.globalAlpha=opacity;
 ctx.translate(x,y);
 ctx.scale(whiteBurstScale,whiteBurstScale);
 drawBurstCoin(ctx,sprites,coin,age);
 ctx.restore();
}

animation=host.animate([{transform:'scale(.55)',opacity:0,easing:'cubic-bezier(.2,.75,.3,1)'},{transform:'scale(1)',opacity:1,offset:1/3,easing:'ease-out'},{transform:'scale(1.04)',opacity:1,offset:entryPeak/entryDuration,easing:'ease-out'},{transform:'scale(1)',opacity:1}],{duration:entryDuration,fill:'both',easing:'linear'});animation.pause();
const metrics=document.createElement('canvas').getContext('2d');
function fit(){
 if(disposed)return;
 number.style.fontSize='10.8cqw';const font=getComputedStyle(number);metrics.font=font.fontWeight+' '+font.fontSize+' '+font.fontFamily;
 const natural=metrics.measureText(formatCents(targetCents)).width,available=host.clientWidth*.86/1.2;
 if(natural>available)number.style.fontSize=(10.8*available/natural)+'cqw';
 const boundary=options.getFallEndY?.();if(Number.isFinite(boundary)&&boundary>900)fallEndY=boundary;
 const pixelsPerUnit=host.clientWidth/1536;
 if(!pixelsPerUnit)return;
 fieldWidth=(options.container?.clientWidth||host.parentElement.clientWidth)/pixelsPerUnit;
 fieldLeft=(1536-fieldWidth)/2;
 const fieldHeight=fallEndY-fieldTop;
 const resolution=pixelsPerUnit*Math.min(2,window.devicePixelRatio||1);
 for(const ctx of [rear,front]){
  const layer=ctx.canvas;
  const w=Math.ceil(fieldWidth*resolution),h=Math.ceil(fieldHeight*resolution);
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
  Object.assign(layer.style,{left:fieldLeft/1536*100+'%',top:fieldTop/1024*100+'%',width:fieldWidth/1536*100+'%',height:fieldHeight/1024*100+'%'});
  ctx.setTransform(w/fieldWidth,0,0,h/fieldHeight,-fieldLeft*w/fieldWidth,-fieldTop*h/fieldHeight);
 }
}
function render(value){
 if(disposed)return;
 time=resultOnly?duration:Math.max(0,Math.min(duration,value));animation.currentTime=Math.min(time,entryDuration);
 const chestProgress=Math.max(0,Math.min(1,(time-chestOpenAt)/chestOpenDuration));
 if(chestProgress!==lastChestProgress){drawChest(chestContext,chestArt.closed,chestArt.open,chestProgress);lastChestProgress=chestProgress;}
 const exitProgress=reducedMotion||resultOnly?0:Math.max(0,Math.min(1,(time-exitStart)/exitDuration));host.style.scale=String(1-exitProgress*exitProgress);
 const progress=Math.min(1,time/countDuration),cents=progress>=1?targetCents:Math.round(targetCents*(1-(1-progress)**2));
 number.textContent=formatCents(cents);renderEffects();host.dataset.time=String(Math.round(time));host.dataset.amountCents=cents;host.dataset.fallEndY=fallEndY;
}
fit();render(0);
observer=new ResizeObserver(()=>{fit();render(time);});observer.observe(options.container||host);
return{duration,render,fit,fadeCoins,showResult(){if(disposed)return;resultOnly=true;render(duration);},renderExit(elapsed){if(disposed)return;resultOnly=false;closingEarly=true;render(exitStart+Math.max(0,Math.min(exitDuration,elapsed)));},getState:()=>({time,fallEndY,amountCents:targetCents,disposed,resultOnly,trajectory:'white-beam-burst',burstStarts:[chestOpenAt],coinsPerBurst:treasureBurstCount,countEndMs:countEnd,postCountDurationMs:postCountDuration,coinFadeDurationMs:200,coinFadeSourceTime,coinsSkipped:coinFadeStartedAt!==null,exitStartMs:exitStart,exitDurationMs:exitDuration,renderer:'canvas-source-alpha'}),destroy(){if(disposed)return;disposed=true;observer.disconnect();animation.cancel();host.style.scale=previousScale;host.replaceChildren();host.classList.remove('g01-big-award');}};
 }catch(error){observer?.disconnect();animation?.cancel();host.style.scale=previousScale;host.replaceChildren();host.classList.remove('g01-big-award');throw error;}
}
window.BigWinFX={mount,ready:resources,duration,assets:ART,createCoinTexture,coinBurst:{randomFor,makeBurstCoins,applyPalette,drawBurstCoin,burstGravity,loadSprites:loadCoinSprites},boardShine:{postCountInterval,sweepDuration,shineRoundGapMs,prepareMetalMask,sweepAt,draw:drawBoardShine}};
})();
