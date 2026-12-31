// One candidate: true 3D helical fire ribbons, driven by the original wind clock.
(()=>{'use strict';
const W=1100,H=1100,P=1550,BASE=990,HEIGHT=790,TAU=Math.PI*2;
const GROUND_TONGUE_STRETCH=1.75,GROUND_LIFT=2.6;
const MATERIAL_URL=new URL('ribbon-flame-material.webp',document.currentScript?.src||document.baseURI).href;
const clamp=n=>Math.max(0,Math.min(1,n));
function surface(w=W,h=H){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function ctx(c,options){const q=c.getContext('2d',options);if(!q)throw Error('Fusion Canvas unavailable');return q;}
function measureBounds(canvas,area=null){
 const top=area?.top??0,w=canvas.width,h=Math.min(area?.height??canvas.height,canvas.height-top),data=canvas.getContext('2d').getImageData(0,top,w,h).data;
 let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>8){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
 return x1<0?null:{x0,y0:y0+top,x1:x1+1,y1:y1+1+top};
}
const vertexSource=[
'attribute vec2 aPosition;attribute vec2 aUv;attribute float aOpacity;attribute float aKind;',
'uniform vec2 uResolution;varying vec2 vUv;varying float vOpacity;varying float vKind;',
'void main(){gl_Position=vec4(aPosition.x/uResolution.x*2.0-1.0,1.0-aPosition.y/uResolution.y*2.0,0.,1.);vUv=aUv;vOpacity=aOpacity;vKind=aKind;}'
].join('\n');
const fragmentSource=[
'precision highp float;',
'uniform sampler2D uRibbon;uniform sampler2D uCombustion;uniform float uTime;',
'varying vec2 vUv;varying float vOpacity;varying float vKind;',
'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
'float fbm(vec2 p){return noise(p)*.58+noise(p*2.07+4.)*.28+noise(p*4.11+11.)*.14;}',
'void main(){',
'float t=uTime;vec2 uv=vUv;float across=(uv.y-.5)*2.;',
'if(vKind>5.5){float aa=abs(across);float center=exp(-aa*aa*13.);float threads=.86+.14*sin(uv.x*12.+t*5.);float a=(1.-smoothstep(.65,1.,aa))*(.24+.40*center)*threads*vOpacity;vec3 rgb=mix(vec3(.85,.22,.07),vec3(1.,.75,.36),center);gl_FragColor=vec4(rgb*a,a);return;}',
'if(vKind>3.5){',
'float travel=uv.x-t*.92;float aa=abs(across);float flow=fbm(vec2(travel*3.1,across*2.4-t*.65));',
'vec4 flame=texture2D(uRibbon,vec2(fract(-travel*.62/1.75),clamp(uv.y+.006*(flow-.5),.003,.997)));',
'float sheet=1.-smoothstep(.34,.57,aa);float hot=exp(-across*across*30.)*(.55+.45*smoothstep(.28,.62,flow));',
'float edgePower=mix(.55,.85,smoothstep(.22,.65,aa));float a=max(sheet*.18,pow(flame.a,edgePower)*(.78+.22*flow))*min(.95,vOpacity*1.3);',
'vec3 rgb=max(flame.rgb*vec3(1.15,1.05,.75),vec3(1.,.80,.14)*hot*.55);',
'float outer=smoothstep(.12,.55,aa);rgb=mix(rgb,vec3(max(rgb.r,.85),.27+.13*flow,.018),outer*.52);',
'if(vKind>4.5){float coreLift=(1.-smoothstep(.12,.28,aa))*exp(-aa*aa*24.)*(.75+.25*flow);rgb+=vec3(.12,.22,.035)*coreLift;}',
'gl_FragColor=vec4(rgb*a,a);return;}',
'if(vKind>1.5&&vKind<2.5){float wave=sin(uv.x*2.3-t*1.4+noise(uv*4.)*2.);float veil=pow(max(0.,sin(3.14159*uv.y)),1.8);float flow=fbm(vec2(uv.x*2.1-t*.7,uv.y*8.+wave*1.2));float threads=pow(.2+flow,1.1);float a=veil*threads*vOpacity;vec3 heat=mix(vec3(1.,.68,.25),vec3(1.,.94,.55),smoothstep(.20,.55,flow));gl_FragColor=vec4(heat*a,a);return;}',
`float travel=uv.x-t*.62/(vKind>.5?${GROUND_TONGUE_STRETCH.toFixed(2)}:1.);`,
'float curl=fbm(vec2(travel*2.1,across*2.2+t*.37));',
'float warp=.010*sin(travel*1.6+t*1.1+curl*3.)+.012*(curl-.5);',
'float sourceU=fract(vKind>.5&&vKind<1.5?-travel:travel);',
'float sourceV=clamp(uv.y+warp*(.25+abs(across)),.003,.997);',
'vec4 fire=texture2D(uRibbon,vec2(sourceU,sourceV));',
'float seam=smoothstep(.965,1.,sourceU);fire=mix(fire,texture2D(uRibbon,vec2(.002,sourceV)),seam);',
'float frame=mod(floor(t*22.2222),16.);vec2 cell=vec2(mod(frame,4.),floor(frame/4.));',
'vec4 live=texture2D(uCombustion,(cell+vec2(fract(travel*.41+curl*.08),clamp(.66+across*.28,.04,.96)))/4.);',
'float flutter=.78+.22*fbm(vec2(travel*4.-abs(across)*2.8,across*5.-t*.8));',
'float core=exp(-pow((sourceV-.505)*38.,2.));',
'float alpha=max(pow(fire.a,.60)*flutter*(.87+.13*live.r),core*.95);',
'alpha*=vOpacity;vec3 rgb=max(fire.rgb*vec3(1.65,1.22,.82),vec3(1.,.82,.20)*core);',
'float glow=.018*pow(max(0.,sin(3.14159*uv.y)),4.)*vOpacity;',
'alpha=clamp(alpha+glow,0.,.98);rgb=max(rgb,vec3(.85,.11,.008)*glow*8.);',
'gl_FragColor=vec4(rgb*alpha,alpha);}'
].join('\n');
async function create({seed=crypto.getRandomValues(new Uint32Array(1))[0]}={}){
 const material=new Image();material.src=MATERIAL_URL;
 const [assets]=await Promise.all([SuperWinFire.ready,material.decode()]);if(assets.error)throw assets.error;
 const wind=FireWindMotion.create({seed}),raw=wind.getCanvas(),original=surface(1100,700),oq=ctx(original),out=surface(),q=ctx(out,{willReadFrequently:true});
 const color=oq.createRadialGradient(550,310,20,550,310,430);color.addColorStop(0,'#ffe4a1');color.addColorStop(.30,'#ea784b');color.addColorStop(1,'#db290c');
 const gpu=surface(),gl=gpu.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL is required for the fire-ribbon candidate');
 function shader(type,text){const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const vs=shader(gl.VERTEX_SHADER,vertexSource),fs=shader(gl.FRAGMENT_SHADER,fragmentSource);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 for(const [name,size,offset]of [['aPosition',2,0],['aUv',2,8],['aOpacity',1,16],['aKind',1,20]]){const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,size,gl.FLOAT,false,24,offset);}
 function texture(image,unit){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
 const tex=texture(material,0),field=texture(assets.atlas,1);
 gl.uniform1i(gl.getUniformLocation(program,'uRibbon'),0);gl.uniform1i(gl.getUniformLocation(program,'uCombustion'),1);
 gl.uniform2f(gl.getUniformLocation(program,'uResolution'),W,H);
 const timeUniform=gl.getUniformLocation(program,'uTime');
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.DITHER);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);
 let disposed=false,time=0,quads=[],cost=0,state=null,stats={},groundCache=null;
 const nativeVertices=[new Float32Array(0),new Float32Array(0)],nativeUsed=[0,0];
 const ribbonRows=Array.from({length:2},()=>Array.from({length:5},()=>new Float32Array(6)));
 let packedNative=false;
 function vertex(p,u,v,opacity,kind){return[p.x,p.y,u,v,opacity,kind];}
 function addStrip(pointAt,widthAt,segments,opacity,kind=0,uvScale=580){
  let prev=null,length=0;const spans=kind===0||kind===3?8:4;
  for(let i=0;i<=segments;i++){
   const u=i/segments,p=pointAt(u),width=widthAt(u,p),before=pointAt(Math.max(0,u-.0003)),after=pointAt(Math.min(1,u+.0003)),dx=after.x-before.x,dy=after.y-before.y,norm=Math.hypot(dx,dy)||1;
   if(prev)length+=Math.hypot(p.x-prev.center.x,p.y-prev.center.y,p.z-prev.center.z)*.75;
   const pair=[];
   for(let edge=0;edge<=spans;edge++){const across=-1+edge*2/spans;
    const w=width*across*(kind===1&&across<0?.35:1);
    const radial=kind===1?.766:kind===2?1:.32,up=kind===1?.643*(across>0?GROUND_LIFT:1):kind===2?0:.94;
    const pos=kind===2?{x:p.x+w,y:p.y,z:p.z}:kind===0||kind===3?{x:p.x-dy/norm*w,y:p.y+dx/norm*w,z:p.z+Math.sin(p.angle)*w*.15}:{x:p.x+Math.cos(p.angle)*w*radial,y:p.y+Math.sin(p.angle)*w*radial*.10-w*up,z:p.z+Math.sin(p.angle)*w*radial};
    pair.push(vertex(pos,length/uvScale,kind===0||kind===3?(1+across)*.5:(1-across)*.5,opacity*p.fade,kind));
   }
   if(prev)for(let edge=0;edge<spans;edge++){const a=prev.pair[edge],b=prev.pair[edge+1],c=pair[edge],d=pair[edge+1];quads.push({z:(p.z+prev.center.z)*.5,vertices:[...a,...b,...c,...c,...b,...d]});}
   prev={pair,center:p};
  }
 }
 function geometry(s,groundOnly=false,groundPaths=null,bodyPaths=null,nativeStrips=null,reverseDepth=false){
  quads=[];packedNative=!!nativeStrips&&!reverseDepth;
  const strength=s.wind*s.gather,rotation=s.rotation,scatter=s.scatter;
  if(nativeStrips){
   if(packedNative){
    const size=[0,0];
    for(const strip of nativeStrips)size[strip.front?1:0]+=Math.max(0,strip.points.length-1)*4*36;
    for(let side=0;side<2;side++){
     if(nativeVertices[side].length<size[side])nativeVertices[side]=new Float32Array(Math.max(size[side],nativeVertices[side].length*2));
     nativeUsed[side]=0;
    }
   }
   const broadTracks=new Set(),reverseTracks=new Set();
   for(const strip of nativeStrips){let prev=null;
    // A fixed 23 of the original 90 body tracks share the outer sweep's broad flame treatment.
    // Both depth halves use the nominal source width, so their seam and material phase agree.
    const broad=strip.track>=0&&strip.track<90&&strip.track%4===0;
    const plainWind=strip.track>=300&&strip.track<400;
    if(plainWind)reverseTracks.add(strip.track);
    const widthScale=broad?Math.max(1.35,Math.min(2.6,8/(strip.width||8))):1;
    if(broad)broadTracks.add(strip.track);
    const side=strip.front?1:0,dst=nativeVertices[side];
    const steep=Math.max(0,Math.min(1,(Math.abs(strip.tiltAngle||0)-15*Math.PI/180)/(5*Math.PI/180)));
    const tongueLift=strip.track>=200&&strip.track<300?1.3-.4*steep:1.3;
    const kind=plainWind?6:broad||strip.track>=200?5:4;
    for(let j=0;j<strip.points.length;j++){const p=strip.points[j],pair=packedNative?ribbonRows[j%2]:[],a=strip.points[Math.max(0,j-1)],b=strip.points[Math.min(strip.points.length-1,j+1)],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
     const leftUp=p.ly<p.ry,half=Math.max(Math.hypot(p.lx,p.ly),Math.hypot(p.rx,p.ry));
     const cycle=p.coord*48/TAU-time*.010/TAU+strip.track*2.399/TAU,cell=Math.floor(cycle),phase=cycle-cell;
     const tipPhase=1-phase,taper=tipPhase<.22?tipPhase/.22:(1-tipPhase)/.78;
     const crest=!plainWind&&(broad||strip.track<30&&strip.track%2===0||strip.track>=200)?Math.max(0,taper)**3.2*(.85+.15*Math.sin(cell*2.71+strip.track))*Math.min(12,half*2):0;
     // Full-height flame texture exposes its pointed tips; compensate transparent margins to retain area.
     for(let k=0;k<=4;k++){const v=k/4,across=(v-.5)*(plainWind?1.4:(strip.track<30?4.2:strip.track>=200?3.6:2.6)*widthScale*1.38),dx=across<0?p.lx:p.rx,dy=across<0?p.ly:p.ry;
      const upper=leftUp?v<.5:v>.5,edge=upper?Math.max(0,(Math.abs(v-.5)-.15)/.35):0,norm=Math.hypot(dx,dy)||1;
      const tongueStretch=!plainWind&&upper?1+tongueLift*Math.abs(v-.5)*2:1;
      const lean=crest*edge;
      const x=p.x+dx*Math.abs(across)*2*tongueStretch+dx/norm*lean-((b.x-a.x)/len)*lean*1.55;
      const y=p.y+BASE-strip.baseY+dy*Math.abs(across)*2*tongueStretch+dy/norm*lean-((b.y-a.y)/len)*lean*1.55;
      const u=(broad?p.distance*3/700:p.coord*3)+strip.track*.154;
      if(packedNative){
       const vtx=pair[k];vtx[0]=x;vtx[1]=y;vtx[2]=u;vtx[3]=1-v;vtx[4]=strip.opacity;vtx[5]=kind;
      }else pair.push([x,y,u,1-v,strip.opacity,kind]);
     }
     if(prev)for(let k=0;k<4;k++){
      if(packedNative){
       const offset=nativeUsed[side];
       dst.set(prev[k],offset);dst.set(prev[k+1],offset+6);
       dst.set(pair[k],offset+12);dst.set(pair[k],offset+18);
       dst.set(prev[k+1],offset+24);dst.set(pair[k+1],offset+30);
       nativeUsed[side]+=36;
      }else quads.push({z:strip.front?1:-1,vertices:[...prev[k],...prev[k+1],...pair[k],...pair[k],...prev[k+1],...pair[k+1]]});
     }
     prev=pair;
    }
   }
   stats={nativeRibbonCount:nativeStrips.length,quads:packedNative?(nativeUsed[0]+nativeUsed[1])/36:quads.length,nativeFire:true,bodySource:'original-rendered-ribbons',tipProfile:'swept-taper',tipLean:-1.55,materialMirrorU:true,broadBodyTracks:[...broadTracks].sort((a,b)=>a-b),broadBodyConfigured:23,totalBodyTracks:90,reverseWindTracks:[...reverseTracks],reverseWindHasFlameTips:false,viewport:[W,H]};return;
  }
  if(bodyPaths){
   for(let n=0;n<bodyPaths.length;n++){
    const path=bodyPaths[n],points=path.points;
    addStrip(u=>{const at=u*(points.length-1),a=points[Math.floor(at)],b=points[Math.min(points.length-1,Math.floor(at)+1)],f=at%1;
     const x=a.x+(b.x-a.x)*f,z=a.depth+(b.depth-a.depth)*f;
     // Open the projected rings while keeping the native clock, waist and spiral direction.
     const perspective=(z*.30-(x-550)*.18)*s.gather*clamp(u/.12)*clamp((1-u)/.24);
     return{x,y:BASE+(a.y+(b.y-a.y)*f-path.baseY)*.96+perspective,z,angle:a.angle+(b.angle-a.angle)*f,fade:clamp(u/.035)*clamp((1-u)/.10)};
    },(u,p)=>(n===0?78:34)*(.55+.45*Math.abs(Math.sin(p.angle))**.6)*(1-.38*scatter),220,strength*(n===0?.92:.34),3,680);
   }
   for(let n=0;n<2;n++)addStrip(h=>{const a=rotation*.6+h*TAU*1.3+n*2.1;return{x:550+Math.sin(a)*(18+27*Math.sin(Math.PI*h)),y:BASE-518.4*h,z:Math.cos(a)*28,angle:a,fade:Math.sin(Math.PI*h)**.7};},h=>42+25*Math.sin(Math.PI*h),90,strength*.58,2,500);
   const e=s.crosswind;
   if(e.active&&e.opacity>.001)addStrip(u=>{const angle=e.angle+u*4.8,radius=Math.min(480,e.radius),x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;return{x:550+x,y:BASE-270+x*(e.kind?-.24:.20)+z*.10,z,angle,fade:Math.sin(Math.PI*u)**.7};},(u,p)=>26*(.3+.7*Math.abs(Math.sin(p.angle))**.5),110,strength*e.opacity*.78,3,740);
   quads.sort((a,b)=>a.z-b.z);stats={quads:quads.length,bodyFire:true,turns:2.6,nativeMotion:true,viewport:[W,H]};return;
  }
  const body=(phase,rOffset)=>h=>{const radius=230+130*Math.abs(2*h-1)**1.3+120*h*h+80*(1-h)**6+rOffset+50*scatter,angle=rotation+phase-h*TAU*2.8;
   const x=Math.cos(angle)*radius;
   const lift=clamp(h/.18),perspective=.085-.325*lift;
   return{x:550+x,y:BASE-HEIGHT*h+Math.sin(angle)*radius*perspective-x*.18*lift,z:Math.sin(angle)*radius,angle,fade:clamp(h/.025)*clamp((1-h)/.045)*(.48+.52*clamp(Math.sin(angle)*1.2+.45))};};
  if(!groundOnly)for(const [phase,rad,width,opacity]of [[-.5,0,220,1],[.60,-48,85,.34]]){
   addStrip(body(phase,rad),(h,p)=>width*(.65+.35*Math.sin(Math.PI*h))*(.25+.75*Math.abs(Math.sin(p.angle))**1.2)*(.05+.95*clamp(h/.18)*clamp((1-h)/.12)),phase<0?240:150,strength*opacity,0,750);
  }
  if(!groundOnly)for(let n=0;n<3;n++){
   addStrip(h=>{const a=rotation*(.24+n*.035)+n*TAU/3+h*(4.2+n*.15),drift=Math.sin(h*9+rotation*.16+n)*18;return{x:550+Math.sin(a)*(30+95*Math.sin(h*Math.PI))+drift,y:BASE-(HEIGHT+100)*h,z:Math.cos(a)*85,angle:a,fade:Math.sin(Math.PI*h)**.6};},h=>(100+n*12)*(.35+.65*Math.sin(Math.PI*h)),80,strength*1.35,2,450);
  }
  const gphase=rotation*.85+4.74;
  if(groundOnly&&groundPaths?.length){
   for(let n=0;n<groundPaths.length;n++){
    const path=groundPaths[n],points=path.points,taper=u=>u<=0||u>=1?0:Math.sin(Math.PI*u);
    const sample=u=>{let lo=0,hi=points.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(points[m].u<u)lo=m;else hi=m;}const a=points[lo],b=points[hi],f=(u-a.u)/(b.u-a.u||1);return{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f+BASE-path.baseY,z:a.depth+(b.depth-a.depth)*f,angle:path.phase+u*path.span,fade:taper(u)**.4};};
    addStrip(sample,u=>(n===0?90:65)*taper(u)**.65*(1-.45*scatter),n===0?180:130,strength*(n===0?.86:.45),1,(n===0?650:600)*GROUND_TONGUE_STRETCH);
   }
  }else{
  addStrip(u=>{const angle=gphase+u*TAU,r=460+15*scatter;return{x:550+Math.cos(angle)*r,y:BASE+Math.sin(angle)*r*.085,z:Math.sin(angle)*r,angle,fade:1};},
   (u,p)=>{let crest=0;for(let k=0;k<7;k++){const center=gphase+k*TAU/7,delta=Math.atan2(Math.sin(p.angle-center),Math.cos(p.angle-center));const size=k%3===0?1:k%3===1?.30:.55;crest+=Math.max(0,1-Math.abs(delta)/.20)**2*size;}return(90+14*crest)*(1-.45*scatter);},180,strength*.86,1,650*GROUND_TONGUE_STRETCH);
  addStrip(u=>{const angle=gphase+1.1+u*TAU,r=395;return{x:550+Math.cos(angle)*r,y:BASE-12+Math.sin(angle)*r*.085,z:Math.sin(angle)*r,angle,fade:1};},()=>65,130,strength*.45,1,600*GROUND_TONGUE_STRETCH);
  }
  const e=s.crosswind;
  if(!groundOnly&&e.active&&e.opacity>.001){
   const radius=Math.min(495,e.radius),slope=e.kind?-.24:.20;
   for(const [offset,op,width]of [[0,.92,42],[-.12,.15,28]]){
    addStrip(u=>{const angle=e.angle+offset+u*4.8,x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
     return{x:550+x,y:BASE-HEIGHT*.52+x*slope+z*.10,z,angle,fade:Math.sin(Math.PI*u)**.65};},(u,p)=>width*(.25+.75*Math.abs(Math.sin(p.angle))**.4),100,strength*e.opacity*op,0,720);
   }
  }
  quads.sort((a,b)=>a.z-b.z);
  stats={quads:quads.length,mainTurns:2.8,mainHeight:HEIGHT,baseY:BASE,groundRadius:460,viewport:[W,H]};
  if(groundOnly&&groundPaths?.length)stats.groundArcs=groundPaths.map(p=>({index:p.index,spanRadians:p.span,degrees:p.span*180/Math.PI,closed:false}));
 }
 function layer(front,reverse=false,target=q,crop=null){
  gl.clear(gl.COLOR_BUFFER_BIT);
  let data;
  if(packedNative)data=nativeVertices[+front].subarray(0,nativeUsed[+front]);
  else{
   const chosen=quads.filter(p=>(p.z>=0)===front);if(reverse)chosen.reverse();
   if(chosen.length){data=new Float32Array(chosen.length*36);let offset=0;for(const quad of chosen){data.set(quad.vertices,offset);offset+=36;}}
  }
  if(data?.length){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,data.length/6);}
  if(crop)target.drawImage(gpu,0,crop.top,W,crop.height,0,0,W,crop.height);else target.drawImage(gpu,0,0);
 }
 function render(ms,{fire=true,reverseDepth=false,groundOnly=false,windState=null,middleCanvas=null,middleOffsetY=0,groundTargetBounds=null,groundPaths=null,groundLayersOnly=false,bodyPaths=null,nativeStrips=null,nativeFront=null}={}){
  if(disposed)return;if(gl.isContextLost())throw Error('Fire-ribbon WebGL context lost');const begin=performance.now();time=Math.max(0,Math.min(P,Number(ms)||0));
  if(groundOnly&&windState)state=windState;else{wind.renderWindAt(time);state=wind.getState();
   oq.clearRect(0,0,1100,700);oq.drawImage(raw,0,0);oq.save();oq.globalCompositeOperation='source-in';oq.fillStyle=color;oq.fillRect(0,0,1100,700);oq.restore();}
  q.clearRect(0,0,W,H);
  if(!fire){q.drawImage(original,0,BASE-590);stats={quads:0,viewport:[W,H]};cost=performance.now()-begin;return;}
  geometry(state,groundOnly,groundPaths,bodyPaths,nativeStrips,reverseDepth);gl.useProgram(program);gl.uniform1f(timeUniform,time/1000);
  if(groundOnly&&groundTargetBounds){
   let minY=H,maxY=0;for(const quad of quads)for(let i=1;i<quad.vertices.length;i+=6){minY=Math.min(minY,quad.vertices[i]);maxY=Math.max(maxY,quad.vertices[i]);}
   const top=Math.max(0,Math.floor(minY)-1),height=Math.min(H,2**Math.ceil(Math.log2(Math.max(1,maxY-top+2)))),crop={top,height:Math.min(H-top,height)};
   if(!groundCache)groundCache=[surface(W,height),surface(W,height)].map(canvas=>({canvas,q:ctx(canvas,{willReadFrequently:true})}));
   for(const side of groundCache){if(side.canvas.height!==height)side.canvas.height=height;side.q.clearRect(0,0,W,height);}
   layer(reverseDepth?true:false,reverseDepth,groundCache[0].q,crop);layer(reverseDepth?false:true,reverseDepth,groundCache[1].q,crop);
   q.drawImage(groundCache[0].canvas,0,top);q.drawImage(groundCache[1].canvas,0,top);
   const from=measureBounds(out,crop),to=groundTargetBounds;q.clearRect(0,0,W,H);
   const sx=from?(to.x1-to.x0)/(from.x1-from.x0):1,sy=from?(to.y1-to.y0)/(from.y1-from.y0):1,tx=from?to.x0-from.x0*sx:0,ty=from?to.y0-from.y0*sy:0;
   if(!groundLayersOnly){
    q.save();q.setTransform(sx,0,0,sy,tx,ty);q.drawImage(groundCache[0].canvas,0,top);q.restore();
    if(middleCanvas)q.drawImage(middleCanvas,0,middleOffsetY);
    q.save();q.setTransform(sx,0,0,sy,tx,ty);q.drawImage(groundCache[1].canvas,0,top);q.restore();
   }
   stats.groundFit={cropTop:top,source:from,target:{...to},scaleX:sx,scaleY:sy,translateX:tx,translateY:ty};cost=performance.now()-begin;return;
  }
  layer(reverseDepth?true:false,reverseDepth);
  if(groundOnly&&middleCanvas)q.drawImage(middleCanvas,0,middleOffsetY);
  if(nativeStrips&&nativeFront)layer(!reverseDepth,reverseDepth,nativeFront.context,nativeFront.crop);
  else layer(!reverseDepth,reverseDepth);
  cost=performance.now()-begin;
 }
 function reset(next=crypto.getRandomValues(new Uint32Array(1))[0]){if(disposed)return;seed=next>>>0;wind.reset(seed);}
 function destroy(){if(disposed)return;disposed=true;wind.destroy();q.clearRect(0,0,W,H);oq.clearRect(0,0,1100,700);if(groundCache)for(const side of groundCache)side.q.clearRect(0,0,W,side.canvas.height);groundCache=null;gl.deleteTexture(tex);gl.deleteTexture(field);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);quads=[];}
 return{render,reset,destroy,drawGroundLayer(target,front,offsetX=0,offsetY=0){if(disposed||!groundCache||!stats.groundFit)return;const fit=stats.groundFit,top=fit.cropTop;target.save();target.setTransform(fit.scaleX,0,0,fit.scaleY,fit.translateX+offsetX,fit.translateY+offsetY);target.drawImage(groundCache[front?1:0].canvas,0,top);target.restore();},getCanvas:()=>out,getBaseCanvas:()=>original,getRawCanvas:()=>raw,getPlan:()=>wind.getPlan(),getState:()=>({time,seed,duration:P,disposed,flames:[],stats,frameCostMs:cost,wind:state,backend:'3d-advected-fire-ribbons'})};
}
window.FireTornadoFusion={create,width:W,height:H,duration:P,baseY:BASE,measureBounds};
})();
