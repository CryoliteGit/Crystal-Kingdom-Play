// Only the selected plan crosses the worker boundary. The renderer never receives a picker.
((root)=>{
'use strict';
const workerURL=new URL('outcome-worker.js?v=book4',document.currentScript.src);
let worker=null,waiting=false;
function connect(){
  const w=new Worker(workerURL,{name:'Crystal Kingdom demo draw'});
  w.onerror=()=>{w.terminate();if(worker===w)worker=null;};
  return w;
}
try{worker=connect();}catch{} // Retry initialization on demand, before any charge.
async function request(contract,betCents){
  if(waiting)throw Error('Draw already pending');
  const w=worker??(worker=connect());
  waiting=true;
  try{
    return await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('Demo catalog unavailable'));
      const timer=setTimeout(fail,10000);
      function done(fn,value){clearTimeout(timer);fn(value);}
      w.onmessage=({data})=>data.error?done(reject,Error(data.error)):done(resolve,data.plan);
      w.onerror=w.onmessageerror=()=>done(fail);
      w.postMessage({contract,betCents});
    });
  }catch(error){w.terminate();worker=null;throw error;}
  finally{waiting=false;w.onmessage=null;}
}
function verify(plan,contract,betCents,charged){
  const {receipt:p,rounds}=plan;
  if(!p.drawId||!p.hash||p.contract!==contract||p.betCents!==betCents||p.charged!==charged||
     !rounds.length||p.count!==rounds.length||p.total!==p.units*(betCents/100))throw Error('Draw header');
  let total=0,left=0,multiplier=1;
  const cap=betCents*SlotEngine.MAX_WIN_MULTIPLIER;
  for(const [i,r] of rounds.entries()){
    if(r.outcome.drawId!==p.drawId||r.outcome.index!==i||r.betCents!==betCents||
       r.mode!==(i?'free':'base')||r.limitRemainingCents!==cap-total||
       !Number.isSafeInteger(r.roundWin)||r.roundWin<0||
       r.winEntries.reduce((n,e)=>n+e.win,0)!==r.roundWin||
       r.orderedEvents.find(e=>e.type==='WIN_SHOW')?.amount!==r.roundWin)throw Error('Draw detail');
    if(i){
      if(left<=0||total>=cap)throw Error('Unscheduled FG');
      left+=r.extraSpins-1;
      multiplier+=r.heroes.length;
    }else if(r.bonusTriggered)left=SlotEngine.INITIAL_FREE_SPINS;
    if(r.multiplier!==multiplier)throw Error('FG multiplier');
    total+=r.roundWin;
    if(total>cap||r.maxWinReached!==(total===cap))throw Error('Draw cap');
  }
  if(total!==p.total||(left>0&&total<cap))throw Error('Incomplete draw');
}
// Save the whole paid transaction, including all FG, in the same write as the
// first pending result. The balance meter catches up separately during playback.
async function prepare(state,betCents,charged){
  const plan=await request(state.contract,betCents);
  verify(plan,state.contract,betCents,charged);
  const before=state.balance,display=before-charged,after=display+plan.receipt.total;
  if(display<0||!Number.isSafeInteger(after))throw Error('Invalid balance');
  return {...plan,before,after,display,cursor:0};
}
function current(draw,fg,betCents){
  const i=fg?fg.played+1:0,r=draw.rounds[i];
  if(draw.cursor!==i||r?.outcome?.drawId!==draw.receipt.drawId||r.outcome.index!==i||
     r.betCents!==betCents||r.mode!==(fg?'free':'base')||
     (fg&&(fg.remaining<=0||fg.roundAccumulatedWin!==draw.display-(draw.before-draw.receipt.charged)||
           fg.multiplier+r.heroes.length!==r.multiplier)))throw Error('Playback cursor mismatch');
  return SlotEngine.clone(r);
}
function advance(draw,r){
  if(draw.cursor!==r.outcome.index||draw.receipt.drawId!==r.outcome.drawId||
     draw.rounds[draw.cursor].roundWin!==r.roundWin)throw Error('Unexpected playback result');
  const finished=draw.cursor+1===draw.rounds.length;
  if(finished&&draw.display+r.roundWin!==draw.after)throw Error('Balance reconciliation');
  draw.display+=r.roundWin;
  draw.cursor++;
  return finished;
}
root.DemoOutcomes=Object.freeze({prepare,current,advance});
})(globalThis);
