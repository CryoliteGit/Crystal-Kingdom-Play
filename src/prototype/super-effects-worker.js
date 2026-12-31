/* Run the existing SUPER renderers unchanged, using worker-owned canvases. */
'use strict';
self.window=self;
class RenderHost{
 constructor(){this.children=[];this.dataset={};}
 append(canvas){this.children.push(canvas);}
 querySelector(){return this.children[0]??null;}
 replaceChildren(){this.children.length=0;}
}
self.document={baseURI:self.location.href,currentScript:null,createElement(tag){return tag==='canvas'?new OffscreenCanvas(1,1):new RenderHost();}};
self.Image=class{
 set src(url){this.loading=fetch(url).then(response=>{if(!response.ok)throw Error('SUPER material '+response.status);return response.blob();}).then(blob=>createImageBitmap(blob,{premultiplyAlpha:'none'})).then(bitmap=>{this.bitmap=bitmap;this.naturalWidth=bitmap.width;this.naturalHeight=bitmap.height;});}
 decode(){return this.loading;}
};
// ImageBitmap is the native source; the adapter only supplies Image.decode.
const drawImage=OffscreenCanvasRenderingContext2D.prototype.drawImage;
OffscreenCanvasRenderingContext2D.prototype.drawImage=function(source,...args){return drawImage.call(this,source.bitmap??source,...args);};
function load(path){const url=new URL(path,self.location.href).href;document.currentScript={src:url};importScripts(url);document.currentScript=null;}
let renderer=null,canvases=[],kind=null,loaded=false;
async function snapshot(session,id,cost=0){
 const state=renderer.getState();
 const images=await Promise.all(canvases.map(canvas=>createImageBitmap(canvas)));
 postMessage({type:'frame',session,id,images,state,cost},images);
}
self.onmessage=async({data})=>{
 try{
  if(data.type==='init'){
   kind=data.kind;
   // Give both backends the same per-play visual seed; game RNG is separate.
   const random=crypto.getRandomValues.bind(crypto);
   crypto.getRandomValues=values=>values instanceof Uint32Array&&values.length===1?(values[0]=data.seed>>>0,values):random(values);
   if(!loaded)load('super-fire.js?v=20261116-super-live');
   {
    const host=new RenderHost();renderer=await SuperWinFire.create([host],data.options);canvases=[host.querySelector()];
    // Exercise the expensive bubble branches before the hidden mount is ready.
    // This runs off the UI thread and does not advance the displayed clock.
    if(!loaded)for(const time of [470,790,1200,1580])renderer.render(time);
    renderer.render(0);
   }
   loaded=true;await snapshot(data.session,0);
  }else if(data.type==='render'){
   const began=performance.now();renderer.render(data.time);await snapshot(data.session,data.id,performance.now()-began);
  }else if(data.type==='release'){
   renderer?.destroy();renderer=null;canvases=[];
  }
 }catch(error){postMessage({type:'error',session:data.session,message:String(error.stack||error)});}
};
