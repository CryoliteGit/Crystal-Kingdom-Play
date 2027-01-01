// DOM-free replay for the offline catalog builder and the 8780 demo draw worker.
((root)=>{
'use strict';
const E=root.SlotEngine, reels=root.ReelStrips;
const version='ck-demo-20270101-4';
const fees=Object.freeze({none:1,portal:10,hero:40,expedition:80});
function check(ok,reason){if(!ok)throw Error('Outcome: '+reason);}

// The first round and all its free spins form a single indivisible record.
function replay(seed,contract,betCents){
  check(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,'seed');
  check(Object.hasOwn(fees,contract)&&E.BETS.includes(betCents/100),'contract or bet');
  const cap=betCents*E.MAX_WIN_MULTIPLIER;
  const base=E.resolve({seed,contract,betCents});
  const rounds=[base];
  let total=base.roundWin,left=base.bonusTriggered?E.INITIAL_FREE_SPINS:0,multiplier=1;
  while(left>0&&total<cap){
    check(rounds.length<=512,'invalid free spin chain');
    const r=E.resolve({seed:rounds.at(-1).nextSeed,mode:'free',betCents,
      fgMultiplier:multiplier,limitRemainingCents:cap-total});
    rounds.push(r);
    multiplier=r.multiplier;
    left+=r.extraSpins-1;
    total+=r.roundWin;
  }
  check(Number.isSafeInteger(total)&&total>=0&&total<=cap,'cap');
  return {total,rounds};
}

// Canonical monetary units = hundredths of one base bet. Only WIN_SHOW amounts
// represent money. Skill amounts, multipliers and +1 spins must never be scaled.
async function fingerprint(rounds){
  const scale=rounds[0].betCents/100;
  const monetary=['betCents','limitRemainingCents','roundWin','uncappedRoundWin',
    'plainWin','heroWin','win','rawWin','capAdjustment'];
  const json=JSON.stringify(rounds,function(key,value){
    if(monetary.includes(key)||(key==='amount'&&this.type==='WIN_SHOW')||
       (this.type==='MAX_WIN_REACHED'&&(key==='limit'||key==='paid'))){
      check(Number.isSafeInteger(value/scale),'nonlinear payout');
      return value/scale;
    }
    return value;
  });
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
function index(rows,weight){
  let total=0;
  const thresholds=rows.map(row=>{
    const n=weight(row);
    check(Number.isSafeInteger(n)&&n>0,'weight');
    total+=n;
    return total;
  });
  check(total>0&&total<=4294967296,'weight sum');
  return pick=>{
    const i=pick(total);
    check(Number.isInteger(i)&&i>=0&&i<total,'draw out of range');
    let lo=0,hi=rows.length-1;
    while(lo<hi){const mid=(lo+hi)>>>1;if(i<thresholds[mid])hi=mid;else lo=mid+1;}
    return rows[lo];
  };
}
function uniform(n){
  // Reject only the incomplete upper interval of raw uint32 values.
  const cutoff=4294967296-4294967296%n,word=new Uint32Array(1);
  do{crypto.getRandomValues(word);}while(word[0]>=cutoff);
  return word[0]%n;
}
function open(book){
  check(book.version===version&&book.stripHash===reels.sha256,'catalog version');
  const pools=new Map();
  for(const contract of Object.keys(fees)){
    const ids=new Set();
    const bands=book.pools[contract].map(band=>{
      const prizes=band.prizes.map(([units,weight,records])=>{
        check(Number.isSafeInteger(units)&&units>=0&&units<=100*E.MAX_WIN_MULTIPLIER,'prize');
        for(const [seed,hash] of records){
          check(!ids.has(seed)&&/^[a-f0-9]{64}$/.test(hash),'record');
          ids.add(seed);
        }
        return {units,weight,variant:index(records,()=>1)};
      });
      return {name:band.name,weight:band.weight,prize:index(prizes,p=>p.weight)};
    });
    pools.set(contract,index(bands,b=>b.weight));
  }
  return async function draw({betCents,contract},pick=uniform){
    check(pools.has(contract),'pool');
    // All three choices comprise ONE draw. No search, substitution or retry on mismatch.
    const band=pools.get(contract)(pick),prize=band.prize(pick);
    const [seed,hash]=prize.variant(pick);
    const {total,rounds}=replay(seed,contract,betCents);
    check(total===prize.units*(betCents/100)&&await fingerprint(rounds)===hash,'record mismatch');
    const id=contract+'-'+seed,drawId=crypto.randomUUID();
    const receipt={version,drawId,id,contract,band:band.name,seed,hash,units:prize.units,
      betCents,charged:betCents*fees[contract],total,count:rounds.length};
    rounds.forEach((r,i)=>{
      r.roundId=drawId+'-'+i;
      r.outcome={...receipt,index:i};
    });
    return {receipt,rounds};
  };
}
root.OutcomeCore=Object.freeze({version,fees,replay,fingerprint,open});
})(globalThis);
