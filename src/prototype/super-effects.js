/* Asynchronous presentation bridge; original renderers remain the fallback. */
(()=>{'use strict';
const workerURL=new URL('super-effects-worker.js?v=20261228-super-perf-8297b2609cd3',document.currentScript?.src||document.baseURI);
const idleWorkers=new Map();let sessionSerial=0;
window.addEventListener('pagehide',()=>{for(const worker of idleWorkers.values())worker.terminate();idleWorkers.clear();});
async function create(kind,options,fallback){
 if(kind!=='fire')return fallback();
 if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap)return fallback();
 const seed=crypto.getRandomValues(new Uint32Array(1))[0],layers=Array.from({length:kind==='tornado'&&options.splitDepth?2:1},()=>{
  const canvas=document.createElement('canvas');canvas.width=kind==='tornado'?1500:768;canvas.height=kind==='tornado'?940:512;
  return{canvas,ctx:canvas.getContext('2d')};
 });
 const session=++sessionSerial;
 let worker=null,disposed=false,inFlight=false,latest=null,sequence=0,state=null,original=null,recovering=null,fault=null,frameCount=0,workerCostMs=0;
 let readyResolve,readyReject;
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 function paint(sources){for(let i=0;i<layers.length;i++){const {canvas,ctx}=layers[i];ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(sources[i],0,0);}}
 function send(){if(disposed||inFlight||latest===null||!worker)return;inFlight=true;const time=latest;latest=null;worker.postMessage({type:'render',session,id:++sequence,time});}
 function recover(error){
  if(disposed||recovering)return;
  fault=String(error.message||error);worker?.terminate();worker=null;inFlight=false;
  if(!state){readyReject(error);return;}
  // Keep the last complete pair visible until the original backend is ready.
  recovering=Promise.resolve().then(fallback).then(fx=>{if(disposed){fx.destroy();return;}original=fx;if(latest!==null){fx.render(latest);latest=null;}paint(fx.getCanvases());},error=>{fault=String(error.message||error);});
 }
 try{
  worker=idleWorkers.get(kind)??new Worker(workerURL);idleWorkers.delete(kind);
  worker.onerror=event=>{event.preventDefault();recover(Error(event.message||'SUPER worker failed'));};
  worker.onmessage=({data})=>{
   if(data.session!==session){for(const image of data.images??[])image.close();return;}
   if(recovering){for(const image of data.images??[])image.close();return;}
   if(data.type==='error'){recover(Error(data.message));return;}
   if(data.type!=='frame')return;
   try{if(!disposed){paint(data.images);state=data.state;frameCount++;workerCostMs=data.cost;inFlight=false;readyResolve();send();}}
   catch(error){recover(error);}
   finally{for(const image of data.images)image.close();}
  };
  worker.postMessage({type:'init',session,kind,options,seed});
  // Initialization failure must use the established synchronous renderer.
  let timer;try{await Promise.race([ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('SUPER worker initialization timed out')),15000);})]);}finally{clearTimeout(timer);}
 }catch(error){worker?.terminate();disposed=true;return fallback();}
 return{
  period:kind==='fire'?9600:undefined,duration:kind==='tornado'?1550:undefined,
  render(time){if(disposed)return;latest=time;if(original){original.render(time);paint(original.getCanvases());latest=null;}else send();},
  getCanvas:()=>layers[0].canvas,getFrontCanvas:()=>layers[1]?.canvas??null,getCanvases:()=>layers.map(layer=>layer.canvas),
  getState:()=>({...(original?.getState()??state),backend:original?'main-thread-fallback':'worker',workerFault:fault,frameCount,workerCostMs}),
  destroy(){if(disposed)return;disposed=true;if(worker){worker.postMessage({type:'release',session});if(idleWorkers.has(kind))worker.terminate();else idleWorkers.set(kind,worker);}worker=null;original?.destroy();for(const {canvas}of layers){canvas.remove();canvas.width=1;canvas.height=1;}}
 };
}
window.SuperEffectsWorker={create};
})();
