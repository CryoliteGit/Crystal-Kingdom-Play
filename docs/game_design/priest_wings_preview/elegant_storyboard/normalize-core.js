/* Runtime alpha mattes and a single retained core. Source artwork is never overwritten. */
(()=>{'use strict';
const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function legacyClosedMatte(d,w,h){
 // A closed feather shell has opaque shadows. Only the exterior is keyed out.
 const exterior=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
 const visit=n=>{if(exterior[n])return;const k=n*4;if(Math.max(d[k],d[k+1],d[k+2])>=65)return;exterior[n]=1;queue[tail++]=n;};
 for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}
 while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);if(x)visit(n-1);if(x<w-1)visit(n+1);if(y)visit(n-w);if(y<h-1)visit(n+w);}
 const depth=new Uint8Array(w*h).fill(3);for(let n=0;n<depth.length;n++)if(exterior[n])depth[n]=0;
 head=0;const reach=(n,v)=>{if(v<depth[n]){depth[n]=v;queue[tail++]=n;}};
 while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w),v=depth[n]+1;if(v>=3)continue;if(x)reach(n-1,v);if(x<w-1)reach(n+1,v);if(y)reach(n-w,v);if(y<h-1)reach(n+w,v);}
 const alpha=new Float32Array(w*h);for(let n=0;n<alpha.length;n++){const k=n*4;alpha[n]=Math.max(smooth(42,235,Math.max(d[k],d[k+1],d[k+2])),smooth(0,2.5,depth[n]));}return alpha;
}
function closedMatte(d,w,h){
 if(new URLSearchParams(location.search).get('closedEdge')!=='repair')return legacyClosedMatte(d,w,h);
 // Fit only the closed shell's silhouette. Its dark interior stays opaque.
 const size=w*h,seen=new Uint8Array(size),mask=new Uint8Array(size),queue=new Int32Array(size);let largest=[];
 for(let n=0;n<size;n++)if(!seen[n]&&Math.max(d[n*4],d[n*4+1],d[n*4+2])>=65){
  let head=0,tail=1;queue[0]=n;seen[n]=1;
  while(head<tail){const a=queue[head++],x=a%w,y=Math.floor(a/w);for(const b of [x?a-1:-1,x<w-1?a+1:-1,y?a-w:-1,y<h-1?a+w:-1])if(b>=0&&!seen[b]&&Math.max(d[b*4],d[b*4+1],d[b*4+2])>=65){seen[b]=1;queue[tail++]=b;}}
  if(tail>largest.length)largest=queue.slice(0,tail);
 }
 for(const n of largest)mask[n]=1;
 // Close one-pixel chips without expanding the overall contour.
 const dilated=new Uint8Array(size),closed=new Uint8Array(size);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const n=y*w+x;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(mask[n+dy*w+dx])dilated[n]=1;}
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const n=y*w+x;let keep=1;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(!dilated[n+dy*w+dx])keep=0;closed[n]=keep;}
 const exterior=new Uint8Array(size);let head=0,tail=0;
 const visit=n=>{if(!closed[n]&&!exterior[n]){exterior[n]=1;queue[tail++]=n;}};
 for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}
 while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);if(x)visit(n-1);if(x<w-1)visit(n+1);if(y)visit(n-w);if(y<h-1)visit(n+w);}
 for(let n=0;n<size;n++)closed[n]=exterior[n]?0:1;
 // Subpixel coverage at the contour, independent of feather brightness.
 const alpha=new Float32Array(size),kernel=[1,4,6,4,1];
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){let a=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)a+=closed[(y+dy)*w+x+dx]*kernel[dy+2]*kernel[dx+2];alpha[y*w+x]=smooth(.1,.9,a/256);}
 return alpha;
}
function cleanClosedFringe(d,alpha,clean,wing,w,h){
 const size=w*h,near=new Int32Array(size).fill(-1),queue=new Int32Array(size),distance=new Uint8Array(size);let head=0,tail=0;
 // Borrow color from a nearby opaque feather, never from the old dark backing.
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const n=y*w+x,k=n*4;if(alpha[n]<.999||Math.max(d[k],d[k+1],d[k+2])<90)continue;let inside=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(alpha[n+dy*w+dx]<.999)inside=false;if(inside){near[n]=n;queue[tail++]=n;}}
 while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);if(distance[n]>=4)continue;for(const b of [x?n-1:-1,x<w-1?n+1:-1,y?n-w:-1,y<h-1?n+w:-1])if(b>=0&&near[b]<0){near[b]=near[n];distance[b]=distance[n]+1;queue[tail++]=b;}}
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const n=y*w+x,k=n*4;if(!alpha[n]||near[n]<0||near[n]===n)continue;
  let edge=alpha[n]<.999;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(alpha[n+dy*w+dx]<.9)edge=true;if(!edge)continue;
  const r=near[n]*4,level=Math.max(d[k],d[k+1],d[k+2]),ref=Math.max(d[r],d[r+1],d[r+2]),mix=alpha[n]<.5?1:level<ref*.75?.9:.35;
  for(let c=0;c<3;c++)clean[k+c]=wing[k+c]=clean[k+c]*(1-mix)+d[r+c]*mix;
 }
}
function solve(a,b){for(let i=0;i<3;i++){let j=i;for(let k=i+1;k<3;k++)if(Math.abs(a[k][i])>Math.abs(a[j][i]))j=k;[a[i],a[j]]=[a[j],a[i]];[b[i],b[j]]=[b[j],b[i]];const d=a[i][i];if(Math.abs(d)<1e-8)return null;for(let k=i;k<3;k++)a[i][k]/=d;b[i]/=d;for(let n=0;n<3;n++)if(n!==i){const d=a[n][i];for(let k=i;k<3;k++)a[n][k]-=d*a[i][k];b[n]-=d*b[i];}}return b;}
function locate(d,w,h,anchor){
 const points=[];for(let n=0;n<32;n++){const angle=n*Math.PI/16;let best=-1,radius=0;for(let r=12;r<70;r++){const x=Math.round(anchor[0]+Math.cos(angle)*r),y=Math.round(anchor[1]+Math.sin(angle)*r),k=(y*w+x)*4;if(x<0||x>=w||y<0||y>=h)continue;const score=d[k]-d[k+2];if(score>best){best=score;radius=r;}}if(best>25)points.push([Math.cos(angle)*radius,Math.sin(angle)*radius,radius]);}
 const radii=points.map(p=>p[2]).sort((a,b)=>a-b),median=radii[Math.floor(radii.length/2)]||42,a=[[0,0,0],[0,0,0],[0,0,0]],b=[0,0,0];
 for(const [x,y,r]of points){if(r<median*.78||r>median*1.22)continue;const row=[2*x,2*y,1],z=x*x+y*y;for(let i=0;i<3;i++){b[i]+=row[i]*z;for(let j=0;j<3;j++)a[i][j]+=row[i]*row[j];}}
 const fit=solve(a,b),r=fit?Math.sqrt(Math.max(0,fit[2]+fit[0]*fit[0]+fit[1]*fit[1])):median,valid=fit&&r>.8*median&&r<1.2*median&&Math.hypot(fit[0],fit[1])<median*.3;
 return{x:anchor[0]+(valid?fit[0]:0),y:anchor[1]+(valid?fit[1]:0),radius:valid?r:median,visible:true};
}
function plate(im,f,i){
 const [sx,sy,w,h]=f.crop||[0,0,im.width,im.height],canvas=make(w,h),q=canvas.getContext('2d',{willReadFrequently:true});q.drawImage(im,sx,sy,w,h,0,0,w,h);
 const pixels=q.getImageData(0,0,w,h),d=pixels.data,core=f.coreGuide|| (i?locate(d,w,h,f.anchor):{x:f.anchor[0],y:f.anchor[1],radius:null,visible:false});
 const clean=new Uint8ClampedArray(d),wing=new Uint8ClampedArray(d),bg=[d[0],d[1],d[2]],closed=i===0?closedMatte(d,w,h):null;let removed=0,rootPixelsPreserved=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=(y*w+x)*4,r=d[k],g=d[k+1],b=d[k+2],a=f.nativeAlpha?(i===0&&d[k+3]>=250?1:d[k+3]/255):closed?closed[y*w+x]:smooth(42,235,Math.max(r,g,b));if(a===0)removed++;
  for(let n=0;n<3;n++)clean[k+n]=wing[k+n]=f.nativeAlpha?d[k+n]:a?Math.max(0,Math.min(255,(d[k+n]-bg[n]*(1-a))/a)):0;
  clean[k+3]=wing[k+3]=Math.round(a*255);
  const distance=i?Math.hypot(x-core.x,y-core.y):Infinity;
  const eraseCore=i&&((distance<core.radius*1.07&&r>=b-5&&g>=b-5)||(distance<core.radius*1.8&&r-b>20&&g-b>12));
  // Wrapped / upright roots approach from above: a horizontal band clips them.
  // Preserve their original exterior, removing only the disk covered by the core.
  const rootJoin=i&&distance>core.radius*.86&&(i<=4||
   (Math.abs(x-core.x)>core.radius*.75&&Math.abs(y-core.y)<core.radius*.60));
  if(!f.nativeAlpha&&eraseCore&&!rootJoin)wing[k]=wing[k+1]=wing[k+2]=wing[k+3]=0;
  else if(eraseCore&&rootJoin&&a>0)rootPixelsPreserved++;
 }
 if(i===0&&!f.nativeAlpha&&new URLSearchParams(location.search).get('closedEdge')==='repair')cleanClosedFringe(d,closed,clean,wing,w,h);
 const source=make(w,h);source.getContext('2d').putImageData(new ImageData(clean,w,h),0,0);q.putImageData(new ImageData(wing,w,h),0,0);
 return{canvas,source,core,removed,rootPixelsPreserved,total:w*h};
}
function fitWings(scene,sx,cx,radius){
 if(!sx||sx===1)return scene;
 // Keep the entire root/core overlap intact; fit only the outboard wings.
 const out=make(scene.width,scene.height),q=out.getContext('2d'),near=radius*2,left=cx-near,right=cx+near,w=scene.width-right,h=scene.height;
 q.drawImage(scene,0,0,left,h,left-left*sx,0,left*sx,h);
 q.drawImage(scene,left,0,near*2,h,left,0,near*2,h);
 q.drawImage(scene,right,0,w,h,right,0,w*sx,h);return out;
}
function prepare(images,frames,W,H){
 const CX=W/2,CY=310,S=128,plates=images.map((im,i)=>plate(im,frames[i],i)),ref=plates[8],radius=ref.core.radius*frames[8].scale,base=make(S,S),q=base.getContext('2d'),r=ref.core.radius;
 q.drawImage(ref.source,ref.core.x-r*2,ref.core.y-r*2,r*4,r*4,64-radius*2,64-radius*2,radius*4,radius*4);
 const cp=q.getImageData(0,0,S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const k=(y*S+x)*4;cp.data[k+3]*=1-smooth(radius*1.08,radius*1.65,Math.hypot(x-64,y-64));}q.putImageData(cp,0,0);
 const metrics=[],scenes=plates.map((p,i)=>{const scene=make(W,H),z=scene.getContext('2d'),scale=(p.core.radius?radius/p.core.radius:frames[i].scale)*(frames[i].wingSize||1);z.drawImage(p.canvas,CX-p.core.x*scale,CY-p.core.y*scale,p.canvas.width*scale,p.canvas.height*scale);metrics.push({file:frames[i].file,sourceCore:p.core,wingScale:scale,worldCenter:[CX,CY],worldCoreRadius:radius,backgroundPixelsRemoved:p.removed,rootPixelsPreserved:p.rootPixelsPreserved,totalPixels:p.total,nativeAlpha:!!frames[i].nativeAlpha,wingFitX:frames[i].wingFitX||1,wingSize:frames[i].wingSize||1});return fitWings(scene,frames[i].wingFitX,CX,radius);});
 const coreScenes=scenes.map((scene,i)=>{
  const core=make(S,S),z=core.getContext('2d');z.drawImage(base,0,0);
  if(i<4){const mask=make(S,S),p=scene.getContext('2d').getImageData(CX-64,CY-64,S,S),d=p.data;for(let k=0;k<d.length;k+=4){d[k]=d[k+1]=d[k+2]=255;d[k+3]=i===0?0:255-d[k+3];}mask.getContext('2d').putImageData(p,0,0);z.globalCompositeOperation='destination-in';z.drawImage(mask,0,0);}
  const layer=make(W,H);layer.getContext('2d').drawImage(core,CX-64,CY-64);return layer;
 });
 return{scenes,coreScenes,base,core:{center:[CX,CY],radius,independent:true},metrics};
}
window.WingCoreAssets={prepare};
})();
