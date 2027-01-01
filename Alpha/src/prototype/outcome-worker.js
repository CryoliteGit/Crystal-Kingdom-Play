// Local demonstration provider only. Fixed scenarios never enter this worker.
'use strict';
importScripts('reels.js?v=20270101-fixed-pwm','engine.js?v=20270101-fixed-pwm','outcome-core.js?v=book4');
const catalog=fetch('outcome-book.json?v=book4').then(r=>{
  if(!r.ok)throw Error('Catalog HTTP '+r.status);
  return r.json();
}).then(OutcomeCore.open);
catalog.catch(()=>{}); // A failed preload is reported on the first request.
self.onmessage=async ({data})=>{
  try{
    const draw=await catalog;
    self.postMessage({plan:await draw({betCents:data.betCents,contract:data.contract})});
  }catch(e){self.postMessage({error:String(e.message)});}
};
