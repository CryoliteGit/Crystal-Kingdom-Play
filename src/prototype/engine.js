/* Pure prototype rules. All provisional choices are listed in PROTOTYPE_NOTES.md. */
(function(global){'use strict';
const ROWS=[3,4,4,4,3], NORMAL=['shield','potion','chest','crystal','book','A','K','Q','J','T'];
const PAY={chest:[.5,1,3.5],potion:[.4,.8,2.25],shield:[.4,.8,2],crystal:[.25,.6,1.75],book:[.25,.6,1.5],A:[.15,.45,1],K:[.15,.45,1],Q:[.1,.4,.9],J:[.1,.4,.9],T:[.1,.4,.9]};
const BETS=[1,2,3,4,5,6,8,10,15,20,25,30,40,50,60,80,100,150,200,300,500,1000];
const HEROES=['warrior','mage','cleric'],MAX_WIN_MULTIPLIER=15000,INITIAL_FREE_SPINS=10;
const clone=x=>JSON.parse(JSON.stringify(x));
function rng(seed){let t=seed>>>0;const next=()=>{t=(t+0x6D2B79F5)>>>0;let a=Math.imul(t^(t>>>15),1|t);a^=a+Math.imul(a^(a>>>7),61|a);return((a^(a>>>14))>>>0)/4294967296};next.seed=()=>t;return next;}
function cell(id,hero=null){return{id,m:1,hero};}
function shuffle(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function blank(){return ROWS.map((n,c)=>Array.from({length:n},(_,j)=>cell(NORMAL[(c*2+j)%NORMAL.length])));}
function fillHero(board,c,type){board[c]=Array.from({length:4},()=>cell('wild',type));}
function fixture(type,random){let b=blank();if(type==='lose')b=ROWS.map((n,c)=>Array.from({length:n},()=>cell(NORMAL[c])));
if(type==='win')for(let c=0;c<3;c++)b[c][0]=cell('chest');
if(HEROES.includes(type))fillHero(b,2,type);
if(type==='mage-nudge3')fillHero(b,2,'mage');
if(type==='heroes')HEROES.forEach((h,i)=>fillHero(b,i+1,h));
if(type==='heroes-random'){const draw=random||rng(1),u=draw(),count=u<.5?1:u<.9?2:3,types=shuffle(HEROES,draw),cols=shuffle([1,2,3],draw);for(let i=0;i<count;i++)fillHero(b,cols[i],types[i]);}
if(type.startsWith('bonus')){let n=type==='bonus1'?1:type==='bonus2'?2:3;for(let c=1;c<=n;c++)b[c][0]=cell('bonus');}
if(type==='bonus1')b[2][0]=cell('chest');
if(type==='bonuswin')for(let c=0;c<3;c++)b[c][1]=cell('chest');
if(type==='extra'){b[0][0]=cell('extra');b[4][0]=cell('extra');}
if(type==='extra-hero'){b[1][1]=cell('extra');b[3][2]=cell('extra');fillHero(b,2,'cleric');}
return b;}
function makeBoard(r,mode,contract){let b=ROWS.map(n=>Array.from({length:n},()=>cell(NORMAL[Math.floor(r()*NORMAL.length)])));
for(let c=1;c<=3;c++){const u=r();if(u<.15)fillHero(b,c,HEROES[Math.floor(r()*3)]);else if(mode==='base'&&u<.25)b[c][Math.floor(r()*4)]=cell('bonus');}
if(mode==='base'&&contract==='expedition'){for(let c=1;c<=3;c++)b[c][0]=cell('bonus'); /* remove whole-reel heroes on these reels */ for(let c=1;c<=3;c++)if(b[c].some(x=>x.hero))b[c]=Array.from({length:4},(_,j)=>j===0?cell('bonus'):cell(NORMAL[Math.floor(r()*10)]));}
if(mode==='base'&&contract==='hero'&&!b.some(col=>col.some(x=>x.hero)))fillHero(b,1+Math.floor(r()*3),HEROES[Math.floor(r()*3)]);
if(mode==='base'&&contract==='portal'){for(const c of shuffle([1,2,3],r).slice(0,2)){if(b[c].some(x=>x.hero))b[c]=Array.from({length:4},()=>cell(NORMAL[Math.floor(r()*10)]));b[c][0]=cell('bonus');}}
const seen=new Set();for(let c=1;c<=3;c++){let hero=b[c][0].hero;if(!hero)continue;if(seen.has(hero)){const available=HEROES.filter(type=>!seen.has(type));hero=available[Math.floor(r()*available.length)];fillHero(b,c,hero);}seen.add(hero);}
return b;}

// Initial physical stops are uniform. Duplicate heroes are reselected before commitment.
function stripWindow(mode,col,index){const strip=global.ReelStrips[mode][col],length=strip.length;index=((index%length)+length)%length;
const tokens=Array.from({length:ROWS[col]},(_,j)=>strip[(index+j)%length]);const found=tokens.findIndex(x=>x>=11&&x<=13);let hero=null,offsetRows=0;
if(found>=0){if(tokens.includes(14))throw Error('Elixir overlaps a profession WILD on reel '+(col+1));const token=tokens[found];hero=HEROES[token-11];let start=index+found;while(strip[((start-1)%length+length)%length]===token)start--;offsetRows=start-index;}
const cells=tokens.map(x=>x<10?cell(NORMAL[x]):x===10?cell('bonus'):x===14?cell('extra'):cell('wild',HEROES[x-11]));
return{col:cells,stop:{col,hero,offsetRows,stopIndex:index,length,alignedStopIndex:(index+offsetRows+length)%length}};}
const heroStopCache=new WeakMap();
function unusedHeroStop(r,mode,col,seen){
 const strip=global.ReelStrips[mode][col];let groups=heroStopCache.get(strip);
 if(!groups){groups=HEROES.map(()=>[]);for(let index=0;index<strip.length;index++)for(let row=0;row<ROWS[col];row++){const token=strip[(index+row)%strip.length];if(token>=11&&token<=13){groups[token-11].push(index);break;}}heroStopCache.set(strip,groups);}
 const available=groups.flatMap((indices,i)=>seen.has(HEROES[i])?[]:indices);
 if(!available.length)throw Error('No unused long WILD profession on reel '+col);
 return stripWindow(mode,col,available[Math.floor(r()*available.length)]);
}
function sampleStrips(r,mode){if(!global.ReelStrips)throw Error('Missing fixed reel strips');const initialBoard=[],expandedBoard=[],reelStops=[];
// Draw all five stops first, preserving the hero-reel count and positions for this seed.
const windows=ROWS.map((_,col)=>stripWindow(mode,col,Math.floor(r()*global.ReelStrips[mode][col].length))),seen=new Set();
for(let c=0;c<5;c++){let w=windows[c];if(w.stop.hero&&seen.has(w.stop.hero))w=unusedHeroStop(r,mode,c,seen);if(w.stop.hero)seen.add(w.stop.hero);initialBoard.push(w.col);reelStops.push(w.stop);expandedBoard.push(w.stop.hero?Array.from({length:4},()=>cell('wild',w.stop.hero)):clone(w.col));}
return{initialBoard,expandedBoard,reelStops};}

function evaluate(board,betCents,multiplier=1,waysFactor=1){const entries=[];
for(const id of NORMAL){let totalWays=1,plainWays=1,len=0,positions=[];
for(let c=0;c<5;c++){const matches=board[c].map((x,row)=>({...x,row})).filter(x=>x.id===id||x.id==='wild');if(!matches.length)break;totalWays*=matches.reduce((s,x)=>s+x.m,0);plainWays*=matches.filter(x=>!x.hero).reduce((s,x)=>s+x.m,0);len++;positions.push(...matches.map(x=>[c,x.row]));}
if(len<3)continue;const heroWays=totalWays-plainWays,rate=PAY[id][len-3];
const plainWin=Math.round(betCents*rate*plainWays*waysFactor),heroWin=Math.round(betCents*rate*heroWays*waysFactor*multiplier);
entries.push({symbolId:id,reels:len,ways:totalWays,plainWays,heroWays,rate,waysFactor,multiplier:heroWays?multiplier:1,plainWin,heroWin,win:plainWin+heroWin,positions});}
return entries;}
function resolve(options){const {seed,betCents,mode='base',contract='none',scenario='random',fgMultiplier=1,limitRemainingCents=betCents*MAX_WIN_MULTIPLIER}=options,r=rng(seed);
const natural=scenario==='random'&&(mode==='free'||contract==='none');
const sampled=natural?sampleStrips(r,mode):null;
const initial=sampled?sampled.expandedBoard:(scenario==='random'?makeBoard(r,mode,contract):fixture((scenario==='extra'||scenario==='extra-hero')&&mode!=='free'?'lose':scenario,r));
const events=[],heroes=[],elixirs=[];
let extra=0;
if(mode==='free'){
 for(const [col,column] of initial.entries())column.forEach((item,row)=>{
  if(item.id!=='extra')return;
  const amount=1;
  item.extraSpins=amount;
  if(sampled)sampled.initialBoard[col][row].extraSpins=amount;
  elixirs.push({col,row,amount});
  extra+=amount;
 });
 if(extra)events.push({type:'EXTRA_SPIN_ADD',amount:extra,elixirs});
}
let board=clone(initial);
for(let c=1;c<=3;c++)if(board[c][0].hero)heroes.push({col:c,type:board[c][0].hero});
const bonusCount=board.flat().filter(x=>x.id==='bonus').length,trigger=mode==='base'&&bonusCount>=3;
// Stop geometry is committed with the result, never picked by the animation.
const presentation=rng(seed^0x5137a9d1),reelStops=sampled?sampled.reelStops:ROWS.map((_,col)=>({col,hero:null,offsetRows:0})),stoppedBoard=sampled?clone(sampled.initialBoard):clone(initial);
for(const h of heroes){const offsetRows=sampled?reelStops[h.col].offsetRows:(scenario==='mage-nudge3'?-3:(presentation()<.5?-1:1));if(!sampled){reelStops[h.col]={col:h.col,hero:h.type,offsetRows};
 for(let j=0;j<4;j++)if(j<offsetRows||j>=offsetRows+4)stoppedBoard[h.col][j]=cell(NORMAL[Math.floor(presentation()*NORMAL.length)]);}
 events.push({type:'WILD_NUDGE',col:h.col,hero:h.type,fromOffsetRows:offsetRows,toOffsetRows:0,afterColumn:clone(initial[h.col])});}

let multiplier=mode==='free'?fgMultiplier+heroes.length:1,waysFactor=1;
if(mode==='free'&&heroes.length)events.push({type:'MULTIPLIER_ADD',amount:heroes.length,value:multiplier});
// Elixirs land first, then nudge, multiplier, skills, Bonus conversion and win.
for(const h of heroes){const boardBeforeSkill=clone(board);let coords=[];for(let c=0;c<5;c++)for(let j=0;j<board[c].length;j++)if(NORMAL.includes(board[c][j].id)&&(h.type!=='mage'||board[c][j].m===1))coords.push([c,j]);coords=shuffle(coords,r).slice(0,(h.type==='mage'||h.type==='cleric')?1+Math.floor(r()*6):6);
if(h.type==='warrior'){waysFactor*=2;events.push({type:'SKILL_WAYS',col:h.col,factor:waysFactor});}
if(h.type==='mage'){for(const [c,j] of coords)board[c][j].m=2;events.push({type:'SKILL_SPLIT',col:h.col,targets:coords,beforeBoard:clone(boardBeforeSkill),board:clone(board)});}
if(h.type==='cleric'){const target=NORMAL[Math.floor(r()*NORMAL.length)];for(const [c,j] of coords)board[c][j].id=target;events.push({type:'SKILL_CONVERT',col:h.col,targets:coords,symbolId:target,beforeBoard:clone(boardBeforeSkill),board:clone(board)});}}
if(!trigger&&mode==='base'&&bonusCount){const beforeBoard=clone(board),targets=[];for(let c=0;c<5;c++)for(let j=0;j<board[c].length;j++)if(board[c][j].id==='bonus')targets.push([c,j]);for(const col of board)for(const x of col)if(x.id==='bonus')x.id='wild';events.push({type:'BONUS_TO_WILD',amount:bonusCount,targets,beforeBoard,board:clone(board)});}
const rawEntries=evaluate(board,betCents,multiplier,waysFactor),uncappedRoundWin=rawEntries.reduce((s,x)=>s+x.win,0);let payable=Math.max(0,limitRemainingCents);const entries=rawEntries.map(entry=>{const paid=Math.min(entry.win,payable);payable-=paid;return{...entry,rawWin:entry.win,win:paid,capAdjustment:entry.win-paid};});const win=entries.reduce((s,x)=>s+x.win,0),maxWinReached=uncappedRoundWin>=Math.max(0,limitRemainingCents),ways=board.reduce((p,col)=>p*col.reduce((s,x)=>s+x.m,0),1)*waysFactor;
// A zero-pay result keeps its crystals; only winning rounds commit the conversion.
if(win===0){const conversionIndex=events.findIndex(event=>event.type==='BONUS_TO_WILD');if(conversionIndex>=0){board=clone(events[conversionIndex].beforeBoard);events.splice(conversionIndex,1);}}
events.push({type:'WIN_SHOW',amount:win});if(maxWinReached)events.push({type:'MAX_WIN_REACHED',limit:betCents*MAX_WIN_MULTIPLIER,paid:win});if(trigger&&!maxWinReached)events.push({type:'BONUS_ENTER',spins:INITIAL_FREE_SPINS});
r();return{roundId:'R-'+seed+'-'+mode,mode,betCents,mathProfile:sampled?global.ReelStrips.profile+'-unique-heroes':'test-scenario-or-contract',stripMode:sampled?mode:null,initialBoard:stoppedBoard,expandedBoard:initial,reelStops,finalBoard:board,orderedEvents:events,winEntries:entries,roundWin:win,uncappedRoundWin,maxWinReached,limitRemainingCents,bonusTriggered:trigger&&!maxWinReached,extraSpins:extra,multiplier,ways,waysFactor,heroes,nextSeed:r.seed()};}
global.SlotEngine={ROWS,NORMAL,PAY,BETS,HEROES,MAX_WIN_MULTIPLIER,INITIAL_FREE_SPINS,clone,rng,cell,fixture,resolve,evaluate,stripWindow,sampleStrips};
})(globalThis);
