(function(){'use strict';
const gameAudio=window.GameAudio;
const E=SlotEngine,$=id=>document.getElementById(id),KEY='game01-fantasy-playable-v1',NAMES={ring:'寶石戒指（示意候選）',shield:'黑皮革塔盾',potion:'紅色藥水',chest:'金幣寶石寶箱',crystal:'綠寶石',book:'皮革魔法書',A:'A',K:'K',Q:'Q',J:'J',T:'10'},HERONAME={warrior:'聖職者',mage:'戰士',cleric:'法師'},SKILLS={warrior:'Ways ×2',mage:'隨機1～6格分裂',cleric:'隨機1～6格同化'};
// These are stable math/save IDs: warrior=Ways, mage=split, cleric=convert.
// Reassign only presentation; never reorder engine heroes, reel tokens or skill events.
const HERO_ART={warrior:'cleric',mage:'warrior',cleric:'mage'},HERO_DISPLAY_ORDER=E.REEL_HEROES;
// Decode embedded symbol sources once; tapes reference short URLs instead of repeating megabytes of Base64.
const symbolPreloads=[];
function prepareSymbolArt(assets){for(const id of Object.keys(assets)){const source=assets[id];if(source.startsWith('data:image/png;base64,')){const raw=atob(source.slice(source.indexOf(',')+1)),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);assets[id]=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));}const img=new Image();img.src=assets[id];symbolPreloads.push(img);img.decode().catch(()=>{});}return assets;}
const SPECIAL_ART=prepareSymbolArt({extra1:'./assets/images/transparent-symbols/holy-elixir-1.webp',extra2:'./assets/images/transparent-symbols/holy-elixir-2.webp',extra3:'./assets/images/transparent-symbols/holy-elixir-3.webp',wild:'./assets/images/wild-designs/wild-01-blue-runes-v2.webp',bonus:'./assets/images/transparent-symbols/bonus-teleport-crystal-v3.webp'});
const V15_PORTAL_ART=prepareSymbolArt({back:'./assets/images/portal-vfx/v15/back-atlas.webp',front:'./assets/images/portal-vfx/v15/front-atlas.webp'});
const v15PortalImages=Promise.all(Object.values(V15_PORTAL_ART).map(src=>{const image=new Image();image.src=src;return image.decode().then(()=>image);})).catch(error=>{console.warn('V15 portal images unavailable',error);return null;});
const WIN_FRAME_ART=prepareSymbolArt({frame:'./assets/images/hud/win-frame-sapphire.webp',field:'./assets/images/hud/win-frame-square-gems.webp'});
const BIG_WIN_TIERS=[{id:'epic',label:'EPIC WIN',threshold:100},{id:'mega',label:'MEGA WIN',threshold:50},{id:'super',label:'SUPER WIN',threshold:30},{id:'big',label:'BIG WIN',threshold:15}];
const BIG_WIN_ART=prepareSymbolArt(Object.fromEntries(BIG_WIN_TIERS.map(tier=>[tier.id,'./assets/images/hud/win-tiers/'+tier.id+'-win.webp'])));
const FG_RESULT_HOLD_MS=1500;
const FG_RESULT_AUTO_RETURN_MS=8000;
const FG_END_LEAD_MS=300;
const FG_RESULT_ART=prepareSymbolArt({card:'./assets/images/hud/fg-return-dawn.webp',trees:'./assets/images/hud/fg-return-trees.webp'});
const returnForest=new Image();
returnForest.className='fg-return-forest';
returnForest.src=FG_RESULT_ART.trees;
const BONUS_BEAM_ART=prepareSymbolArt({column:'./assets/images/bonus-beam/blue-energy-texture-v3-native-wide.webp',burst:'./assets/images/bonus-beam/crystal-origin-burst-v1.webp'});
const BONUS_LAYERS=prepareSymbolArt({atlas:'./assets/images/transparent-symbols/bonus-crystal-animation-atlas-v1.webp'});
const ATLAS='./assets/images/prototype/reference-atlas-clean.webp';
const ORIGINAL_UI='./assets/images/prototype/setting-main-v2.webp';
const SCENE_ART={main:ORIGINAL_UI,blue:'./assets/images/prototype/setting-blue-moon-v2.webp',red:'./assets/images/prototype/setting-red-moon-v2.webp'};
const FREE_THEME_RED_CHANCE=.2;
function freeThemeFromDraw(draw){return draw<FREE_THEME_RED_CHANCE?'red':'blue';}
const UI_VIEWS={
 'hero-warrior':{box:[182,508,194,797]},'hero-mage':{box:[378,508,194,797]},'hero-cleric':{box:[574,508,194,797]},
 'portrait-warrior':{box:[37,289,75,116]},'portrait-mage':{box:[117,289,75,116]},'portrait-cleric':{box:[200,289,76,116]},
 quick:{box:[22,1459,151,151],circle:[97.5,1534.5,75],maxY:1598},minus:{box:[190,1459,151,151],circle:[265.5,1534.5,75],maxY:1598},plus:{box:[606,1459,151,151],circle:[681.5,1534.5,75],maxY:1598},auto:{box:[775,1459,151,151],circle:[850.5,1534.5,75],maxY:1598},menu:{box:[819,1317,110,110],circle:[874,1372,54]},
 spin:{box:[354,1412,240,240],circle:[474,1532,119]},
 'spin-disc':{box:[394,1452,160,160],circle:[474,1532,79]},
 ledger:{box:[0,1309,941,127],ledger:true},
 'column-frame':{box:[12,594,164,658],frame:true}
};
const BOX={ring:[862,25,162,250],shield:[0,25,185,250],potion:[185,25,140,250],chest:[325,25,195,250],crystal:[520,25,142,250],book:[662,25,200,260],warrior:[0,275,375,850],mage:[375,275,325,850],cleric:[700,275,324,850]};
document.body.insertAdjacentHTML('afterbegin',`<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs><image id="sprite-atlas" href="${ATLAS}" width="1024" height="1536"/></defs></svg>`);
document.body.insertAdjacentHTML('afterbegin',`<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs><image id="original-ui" href="${ORIGINAL_UI}" width="941" height="1672"/></defs></svg>`);
let uid=0;
function spinArt(name){const key='spin-metal-'+(++uid);if(name==='spin-disc')return `<svg class="ui-art" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${key}" x2="0" y2="1"><stop stop-color="#fff1aa"/><stop offset=".45" stop-color="#f2bd4e"/><stop offset="1" stop-color="#aa6519"/></linearGradient></defs><g fill="url(#${key})" stroke="#ffdf82" stroke-width="1"><path d="M26 31A30 30 0 0 1 76 36L83 30L82 52L61 46L68 41A21 21 0 0 0 33 37Z"/><path d="M74 69A30 30 0 0 1 24 64L17 70L18 48L39 54L32 59A21 21 0 0 0 67 63Z"/></g></svg>`;
return `<svg class="ui-art" viewBox="0 0 240 240" aria-hidden="true"><defs><radialGradient id="${key}-blue"><stop stop-color="#267dd2"/><stop offset=".6" stop-color="#0b428e"/><stop offset="1" stop-color="#061b46"/></radialGradient><linearGradient id="${key}" x2=".2" y2="1"><stop stop-color="#fff0a4"/><stop offset=".3" stop-color="#bd7e25"/><stop offset=".55" stop-color="#ffe193"/><stop offset=".8" stop-color="#8e5515"/><stop offset="1" stop-color="#f6ce69"/></linearGradient></defs><circle cx="120" cy="120" r="116" fill="#312715" stroke="url(#${key})" stroke-width="6"/><circle cx="120" cy="120" r="107" fill="#071c35" stroke="url(#${key})" stroke-width="5"/><circle cx="120" cy="120" r="94" fill="url(#${key}-blue)" stroke="url(#${key})" stroke-width="7"/><circle cx="120" cy="120" r="85" fill="none" stroke="#54a6ed" stroke-width="2"/><g fill="#2c90e5" stroke="#f4ce70" stroke-width="3"><path d="M120 3L130 16L120 29L110 16Z"/><path d="M120 211L130 224L120 237L110 224Z"/><path d="M3 120L16 110L29 120L16 130Z"/><path d="M211 120L224 110L237 120L224 130Z"/></g></svg>`;}
// MENU is already painted in the complete ledger art; its button supplies only the hit area.
function uiArt(name){if(name==='ledger'){const source=[30,705,1260,1720,1994],target=[0,697.9,1296.1,1794.6,1994];return '<svg class="ui-art ledger-redraw" viewBox="0 235 1994 270" preserveAspectRatio="none" overflow="visible" aria-hidden="true">'+source.slice(0,-1).map((x,i)=>`<svg data-ledger-slice="${i}" x="${target[i]}" y="220" width="${target[i+1]-target[i]}" height="340" viewBox="${x} 220 ${source[i+1]-x} 340" preserveAspectRatio="none" overflow="hidden"><image href="./assets/images/hud/ledger-frame-restored-v1.webp" width="1994" height="789"/></svg>`).join('')+'</svg>';}if(name==='menu')return '';if(name==='column-frame')return '<svg class="ui-art clean-reel-frame" viewBox="0 0 164 658" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="2" width="160" height="654" rx="9" fill="none" stroke="#68451c" stroke-width="4"/><rect x="3" y="3" width="158" height="652" rx="8" fill="none" stroke="#edc86a" stroke-width="2"/><rect x="6" y="6" width="152" height="646" rx="6" fill="none" stroke="#aa7b2e" stroke-width="1"/></svg>';if(name==='spin'||name==='spin-disc')return spinArt(name);const v=UI_VIEWS[name],b=v.box,key='ui-clip'+(++uid);let shape=`<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}"/>`;
// Clip the right edge and omit the old SPIN shoulders baked into the ledger; retain its central jewel.
if(v.ledger)shape=`<path d="M0 1309H863L880 1309L919 1309L914 1325Q928 1334 928 1350L925 1371Q929 1388 925 1402L926 1417L930 1436H563V1412H382V1436H0Z"/>`;
if(v.circle)shape=`<circle cx="${v.circle[0]}" cy="${v.circle[1]}" r="${v.circle[2]}"/>`;
if(v.maxY){const [cx,cy,r]=v.circle,dx=Math.sqrt(r*r-(v.maxY-cy)**2);shape=`<path d="M${cx-dx},${v.maxY} A${r},${r} 0 1 1 ${cx+dx},${v.maxY}Z"/>`;}
if(v.polygon)shape=`<polygon points="${v.polygon}"/>`;
if(v.frame)shape=`<path fill-rule="evenodd" clip-rule="evenodd" d="M${b[0]},${b[1]}h${b[2]}v${b[3]}h-${b[2]}Z M${b[0]+8},${b[1]+12}v${b[3]-24}h${b[2]-16}v-${b[3]-24}Z"/>`;
// Reuse a clean section of the original bottom rail, then retain only the small jewel.
const ledgerTrim=v.ledger?`<svg x="382" y="1412" width="181" height="16" viewBox="375 1412 15 16" preserveAspectRatio="none" overflow="hidden"><use href="#original-ui"/></svg><defs><clipPath id="${key}-jewel" clipPathUnits="userSpaceOnUse"><path d="M470 1406L485 1424L470 1441L455 1424Z"/></clipPath></defs><use href="#original-ui" clip-path="url(#${key}-jewel)"/>`:'';
const covers=v.ledger?'<g fill="#15140ff5"><rect x="40" y="1330" width="285" height="82" rx="8"/><rect x="351" y="1330" width="236" height="82" rx="8"/><rect x="610" y="1330" width="214" height="82" rx="8"/></g>':'';
return `<svg class="ui-art" viewBox="${b.join(' ')}" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="${key}" clipPathUnits="userSpaceOnUse">${shape}</clipPath></defs><use href="#${v.atlas?'sprite-atlas':'original-ui'}" clip-path="url(#${key})"/>${covers}${ledgerTrim}</svg>`;}

const SOURCE_ICONS={shield:[25,627,145,186],potion:[27,821,143,193],chest:[23,1032,147,196],crystal:[779,624,144,198],book:[775,817,148,205],ring:[782,1055,141,161]};
function settingIcon(id){const b=SOURCE_ICONS[id];return `<svg class="asset" viewBox="${b.join(' ')}" role="img" aria-label="${NAMES[id]}"><svg x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" viewBox="${b.join(' ')}"><use href="#original-ui"/></svg></svg>`;}
const TRANSPARENT_SYMBOL_ART=prepareSymbolArt({shield:'./assets/images/transparent-symbols/shield-tower-wide-metal-v14.webp',potion:'./assets/images/transparent-symbols/potion-diagonal-level-v4.webp',chest:'./assets/images/transparent-symbols/chest-gems-v3.webp',crystal:'./assets/images/transparent-symbols/crystal-green-silver-v5.webp',book:'./assets/images/transparent-symbols/book-deep-purple-v2.webp',ring:'./assets/images/transparent-symbols/ring-transparent-v1.webp'});
function art(id,portrait=false){if(TRANSPARENT_SYMBOL_ART[id])return `<img class="asset transparent-symbol ${id==='book'?'book-symbol':id==='potion'?'potion-symbol':id==='shield'?'shield-symbol':''}" src="${TRANSPARENT_SYMBOL_ART[id]}" alt="${NAMES[id]}">`;if(SOURCE_ICONS[id])return settingIcon(id);const visualId=HERO_ART[id]||id,b=BOX[visualId];if(!b)return '';const box=portrait?[b[0],b[1],b[2],390]:b;let clip='';if(E.HEROES.includes(id)){const points={warrior:'180,270 285,285 345,360 374,1080 375,1120 0,1130 10,630 45,440',mage:'410,275 455,285 482,340 480,400 570,360 658,390 705,1100 690,1140 375,1140 380,510',cleric:'725,275 790,288 790,338 880,350 965,410 1024,1060 1024,1130 700,1130 707,510'};const key='clip'+(++uid);clip=`<defs><clipPath id="${key}" clipPathUnits="userSpaceOnUse"><polygon points="${points[visualId]}"/></clipPath></defs>`;return `<svg class="asset ${portrait?'portrait':''}" viewBox="${box.join(' ')}" role="img" aria-label="${HERONAME[id]}">${clip}<use href="#sprite-atlas" clip-path="url(#${key})"/></svg>`;}
const key="icon-clip"+(++uid);return `<svg class="asset" viewBox="${box.join(' ')}" role="img" aria-label="${NAMES[id]}"><defs><clipPath id="${key}" clipPathUnits="userSpaceOnUse"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}"/></clipPath></defs><use href="#sprite-atlas" clip-path="url(#${key})"/></svg>`;}
let bonusLayerId=0;
function bonusMarkup(){
 const key='bonus-ring-'+(++bonusLayerId);
 const tile=(index,x,y,size)=>`<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${index===2?'1332 0 840 724':`${index*724} 0 724 724`}" preserveAspectRatio="none" overflow="hidden"><image href="${BONUS_LAYERS.atlas}" width="2172" height="724" style="${index===0?'clip-path:inset(0 66.666667% 0 0)':index===1?'clip-path:inset(0 35.7% 0 0)':index===2?'clip-path:inset(36% 0 0 64.2%)':''}"/></svg>`;
 const masks=`<defs><clipPath id="${key}-upper-front" clipPathUnits="userSpaceOnUse"><polygon points="0,330 1024,170 1024,1024 0,1024"/></clipPath><clipPath id="${key}-upper-back" clipPathUnits="userSpaceOnUse"><polygon points="0,0 1024,0 1024,170 0,330"/></clipPath><clipPath id="${key}-lower-front" clipPathUnits="userSpaceOnUse"><rect x="0" y="525" width="1024" height="499"/></clipPath><clipPath id="${key}-lower-back" clipPathUnits="userSpaceOnUse"><rect width="1024" height="525"/></clipPath><clipPath id="${key}-label-front" clipPathUnits="userSpaceOnUse"><rect x="0" y="570" width="1024" height="255"/></clipPath></defs>`;
 // Align the alpha bounds of each atlas layer to x=512, not its padded tile box.
 const ring=(upper,front)=>`<g class="bonus-ring ${upper?'bonus-ring-upper':'bonus-ring-lower'}"><g clip-path="url(#${key}-${upper?'upper':'lower'}-${front?'front':'back'})">${upper?tile(1,191,-10,640):tile(2,-24.5,-50,1000)}</g></g>`;
 return `<svg class="asset free-spin-portal layered-bonus" viewBox="0 0 1024 1024" aria-label="BONUS 傳送水晶">${masks}<g class="bonus-composition" transform="translate(512 512) scale(1) translate(-512 -512)">${ring(true,false)}${ring(false,false)}${tile(0,2,0,960)}${ring(true,true)}${ring(false,true)}<g class="bonus-label" clip-path="url(#${key}-label-front)">${tile(0,2,0,960)}</g></g></svg>`;
}
function special(id,amount=1){
 if(id==='extra')return '<div class="special holy-elixir" data-add="'+amount+'"><img src="'+SPECIAL_ART['extra'+amount]+'" alt="聖靈藥水 +'+amount+'" draggable="false"></div>';
 if(id==='wild')return `<img class="asset single-wild" src="${SPECIAL_ART.wild}" alt="WILD">`;if(id==='bonus')return bonusMarkup();
 return '';
}
const LOW_SYMBOL_ART=prepareSymbolArt({T:'./docs/10-flow-v7.webp',J:'./docs/J-flow-v7.webp',Q:'./docs/Q-flow-v7.webp',K:'./docs/K-flow-v7.webp',A:'./docs/A-flow-v7.webp'});
function symbol(x){if(LOW_SYMBOL_ART[x.id])return `<img class="asset low-symbol" src="${LOW_SYMBOL_ART[x.id]}" alt="${NAMES[x.id]}">`;if(BOX[x.id])return art(x.id);if(E.NORMAL.includes(x.id))return `<span class="glyph ${x.id}">${x.id==='T'?'10':x.id}</span>`;return special(x.id,x.extraSpins);}
const referenceBoard=()=>[
 ['shield','potion','chest'].map(id=>E.cell(id)),
 ...E.HEROES.map(hero=>Array.from({length:4},()=>E.cell('wild',hero))),
 ['crystal','book','ring'].map(id=>E.cell(id))
];
const fresh=()=>({schema:1,visualSeed:Math.floor(Math.random()*4294967295),balance:1000000,betIndex:7,contract:'none',seed:Math.floor(Math.random()*4294967295),lastWin:0,lastResult:null,board:referenceBoard(),fg:null,offer:null,summary:null,pending:null,quick:false,quickLevel:0,sound:false,autoLeft:0,autoUnlimited:false,burst:false,sessionWin:0,sessionRounds:0});
let s=fresh(),busy=false,skip=false,timer=null,audio=null;
try{const old=JSON.parse(localStorage.getItem(KEY));if(old&&old.schema===1&&Number.isFinite(old.balance)&&old.balance>=0&&Number.isInteger(old.betIndex)&&old.betIndex>=0&&old.betIndex<E.BETS.length&&Array.isArray(old.board)&&old.board.length===5){s={...s,...old};s.autoLeft=0;s.autoUnlimited=false;}}catch{}
// Migrate the former on/off setting; acceleration is ignored throughout FG.
if(!Number.isInteger(s.quickLevel)||s.quickLevel<0||s.quickLevel>2)s.quickLevel=s.quick?1:0;
// Older saves have no level field, although fresh() supplies its default.
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&!Object.hasOwn(saved,'quickLevel'))s.quickLevel=saved.quick?1:0;}catch{}
s.quick=s.quickLevel>0;
// Retire the expedition toggle when restoring older saved sessions.
s.burst=false;
const accelerationLevel=()=>s.fg?0:s.quickLevel;
const effectiveQuick=()=>accelerationLevel()>0;
// The scene has its own RNG stream; choosing a theme never consumes reel RNG.
function chooseFreeTheme(){const r=E.rng(s.visualSeed>>>0),theme=freeThemeFromDraw(r());s.visualSeed=r.seed();return theme;}
function sceneTheme(){return s.fg?.theme||((s.summary?.played||0)>0?s.summary.theme:null)||'main';}
let displayedScene=null;
function updateScene(){const theme=sceneTheme(),game=document.querySelector('.game');game.dataset.scene=theme;game.classList.toggle('red-moon',theme==='red');if(theme===displayedScene)return;displayedScene=theme;
 // The UI-free scenery supplies the upper scene; no baked-in labels or plaque.
 document.querySelector('.scene-reference').replaceChildren();
 $('scene-title').textContent={main:'城鎮冒險',blue:'藍月秘境 · 免費旋轉',red:'紅月秘境 · 免費旋轉'}[theme];
}
if(s.fg&&!['blue','red'].includes(s.fg.theme))s.fg.theme='blue';
if(s.summary?.played&&!['blue','red'].includes(s.summary.theme))s.summary.theme='blue';
if(s.fg && !(s.fg.initialSpins > 0))s.fg.initialSpins=Math.max(1,s.fg.total||s.fg.remaining||1);
const freeCounter=globalThis.GameFGCounter.mount($('fg-counter'));
let showFinalFreeResult=false;
let freeEntry=null,gateTailActive=false;
function waitForFreeEntry(){
 freeEntry=freeCounter.whenEntryComplete().then(()=>{freeEntry=null;});
}
function renderWinField(total){
 const formatted=money(total);
 $('win').textContent=formatted;
 if(s.fg||s.summary?.played>0)$('fg-total').textContent='\u7d2f\u7a4d '+formatted;
}
function showSpinWin(amount){
 // Until settlement, fg.win contains only earlier spins. Never multiply that balance.
 renderWinField((s.fg?.win??0)+amount);
}
function syncFreeCounter(){
 const free=s.fg||(s.summary?.played>0?s.summary:null);
 document.querySelector('.game').classList.toggle('fg-counter-mode',!!free);
 // A pending FG spin owns the display through count-up and the final result hold.
 if(!s.fg||!s.pending)renderWinField(free?.win??s.lastWin);
 if(!free){freeCounter.update(null);return;}
 const remaining=s.fg&&!showFinalFreeResult?Math.max(0,free.remaining):0;
 const initial=Math.max(1,free.initialSpins||free.total||remaining);
 const capacity=Math.max(initial,free.counterCapacity||0,remaining);
 if(s.fg)$('fg-count').textContent=`免費旋轉 ${free.played+(s.pending?.freeSpinConsumed?1:0)} / ${free.total} · 剩餘 ${remaining}`;
 freeCounter.update({remaining,initial,capacity,animateEntry:!!s.fg&&!s.pending&&free.played===0});
}
const money=c=>(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),bet=()=>E.BETS[s.betIndex]*100,fee=()=>bet()*({none:1,portal:10,hero:40,expedition:80}[s.contract]),speed=()=>s.burst?80:effectiveQuick()?240:680;
function persist(){try{localStorage.setItem(KEY,JSON.stringify(s));}catch{msg('此瀏覽器無法儲存進度','請保持頁面開啟。');}}
function beep(f=440,d=.1,type='sine'){if(!s.sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+d);}catch{}}
// Keep the grid cell and its recorded symbol, but never redraw a collected bottle.
function cellMarkup(x,c,j,settled=false){
 const content=settled&&x.id==='extra'?'':symbol(x)+(x.m>1?symbol(x):'');
 return `<div class="cell ${x.m>1?'split':''}" data-col="${c}" data-row="${j}" data-symbol="${x.id}" data-multiplicity="${x.m}" data-hero="${x.hero||''}">${content}</div>`;
}
function heroMarkup(type,offsetRows=0){return `<div class="hero-reel ${HERO_ART[type]}" data-hero="${type}" data-hero-art="${HERO_ART[type]}" data-offset-rows="${offsetRows}" style="transform:translateY(${offsetRows*25}%)">${uiArt('hero-'+HERO_ART[type])}<span class="sr-only">${HERONAME[type]} WILD · ${SKILLS[type]}</span></div>`;}
function columnMarkup(col,c,stop,settled=false){const fullHero=col[0].hero&&col.every(x=>x.hero===col[0].hero)?col[0].hero:null;const type=stop?.hero||fullHero;
return `<div class="cells" style="--rows:${col.length}">${col.map((x,j)=>cellMarkup(x,c,j,settled)).join('')}</div>${type?heroMarkup(type,stop?.offsetRows||0):''}`;}
// One presentation contract. Ratios describe the existing artwork, not new math rules.
const symbolPresentation=Object.freeze({size:.97,lowSize:.78,bookSize:.90,splitSize:.485,splitLowSize:.39,splitBookSize:.45,splitPotionSize:.469783,bonusRest:1.04,winPeak:1.2,winMs:900,lockPeak:1.25,splitPeak:2.5,splitHold:400,lockHold:600,rise:173,quickRise:130,returnMs:157,quickReturnMs:80});
const symbolLayout=window.SlotSymbolLayout=(()=>{
 const anchors=new WeakMap();
 function metrics(root){
  const screen=root.getBoundingClientRect(),style=getComputedStyle(root),number=k=>parseFloat(style[k])||0;
  const bx=number('borderLeftWidth')+number('borderRightWidth'),by=number('borderTopWidth')+number('borderBottomWidth');
  const px=number('paddingLeft')+number('paddingRight'),py=number('paddingTop')+number('paddingBottom');
  const outerWidth=number('width')+(style.boxSizing==='border-box'?0:px+bx),outerHeight=number('height')+(style.boxSizing==='border-box'?0:py+by);
  return {screen,width:outerWidth-bx,height:outerHeight-by,sx:screen.width/(outerWidth||1),sy:screen.height/(outerHeight||1),left:number('borderLeftWidth'),top:number('borderTopWidth')};
 }
 function rectFromScreen(box,root,{unshaken=false}={}){
  const m=metrics(root);let dx=0,dy=0;
  if(unshaken){const board=document.querySelector('.reel-frame');if(board&&!board.contains(root)){const motion=new DOMMatrixReadOnly(getComputedStyle(board).transform);dx=motion.m41;dy=motion.m42;}}
  const left=(box.left-m.screen.left)/m.sx-m.left-dx,top=(box.top-m.screen.top)/m.sy-m.top-dy,width=box.width/m.sx,height=box.height/m.sy;
  return {x:left,y:top,left,top,right:left+width,bottom:top+height,width,height};
 }
 function rect(node,root=document.querySelector('.reel-frame'),options){return rectFromScreen(node.getBoundingClientRect(),root,options);}
 function style(box,root){const m=metrics(root),r=rectFromScreen(box,root);return {left:100*r.left/m.width+'%',top:100*r.top/m.height+'%',width:100*r.width/m.width+'%',height:100*r.height/m.height+'%'};}
 function bind(node,source){anchors.set(node,source);}
 function place(node,source,root=document.querySelector('.reel-frame')){bind(node,source);Object.assign(node.style,style(source.getBoundingClientRect(),root));}
 function priority(col,row=0){return 1000-Number(col)*100-Number(row);}
 function activeCell(col,row){const reel=$('reels').querySelector(`.reel[data-reel="${col}"]`),landing=reel?.querySelector('.landing-segment')||reel;return landing?.querySelector(`.cell[data-row="${row}"]`)||null;}
 const game=document.querySelector('.game');
 for(const [name,value] of Object.entries({size:symbolPresentation.size,'low-size':symbolPresentation.lowSize,'book-size':symbolPresentation.bookSize,'split-size':symbolPresentation.splitSize,'split-low-size':symbolPresentation.splitLowSize,'split-book-size':symbolPresentation.splitBookSize,'split-potion-size':symbolPresentation.splitPotionSize}))game.style.setProperty('--symbol-'+name,value*100+'%');
 game.style.setProperty('--symbol-win-peak',symbolPresentation.winPeak);game.style.setProperty('--symbol-win-ms',symbolPresentation.winMs+'ms');game.style.setProperty('--symbol-bonus-rest',symbolPresentation.bonusRest);
 return Object.freeze({ratios:symbolPresentation,metrics,rect,rectFromScreen,style,place,bind,sourceFor:node=>anchors.get(node),priority,activeCell});
})();
function overlayBoxStyle(box,frame){return symbolLayout.style(box,frame);}
// All single WILDs keep the same display host from reveal/restore through rollout.
const retainedWildDisplays=new Map();
const chestWinDisplays=new Map();
const heroDisplays=new Map();
function clearHeroDisplays(){for(const {source,display,art,observer} of heroDisplays.values()){observer.disconnect();if(source.isConnected)source.prepend(art);source.classList.remove('hero-stable-source');display.remove();}heroDisplays.clear();}
function retainHeroDisplay(source){
 if(!source||heroDisplays.has(source))return;
 const art=source.querySelector(':scope>.ui-art');if(!art)return;
 const col=+source.closest('.reel').dataset.reel,display=source.cloneNode(false);
 display.classList.add('stable-hero-display');display.dataset.heroSource=col+'-0';display.style.transform='none';display.style.zIndex=String(symbolLayout.priority(col));display.setAttribute('aria-hidden','true');
 display.append(art);symbolOverflowRoot().append(display);source.classList.add('hero-stable-source');
 const observer=new MutationObserver(()=>{if(heroDisplays.has(source))syncHeroDisplays(col);});
 heroDisplays.set(source,{source,display,art,observer});observer.observe(source,{attributes:true,attributeFilter:['class','style']});
}
function syncHeroDisplays(col=null){for(const [source,{display,observer}] of heroDisplays){
 if(!source.isConnected){observer.disconnect();display.remove();heroDisplays.delete(source);continue;}const c=+source.closest('.reel').dataset.reel;if(col!==null&&c!==col)continue;
 symbolLayout.place(display,source);clipSymbolToReel(display,source.closest('.reel'),source.closest('.reel-segment'));
 display.classList.toggle('hero-hit',source.classList.contains('hero-hit'));display.classList.toggle('win-muted',source.classList.contains('win-muted'));
 display.classList.toggle('warrior-skill-flash',source.classList.contains('warrior-skill-flash'));display.style.setProperty('--warrior-vfx-ms',source.style.getPropertyValue('--warrior-vfx-ms')||'320ms');
 display.dataset.rolling=String(source.closest('.reel').dataset.phase==='rolling'&&!!source.closest('.motion-tape')?.hasAttribute('data-motion-started'));
}}
function clearChestWinDisplays(){for(const {source,display} of chestWinDisplays.values()){source.classList.remove('chest-stable-source');display.remove();}chestWinDisplays.clear();}
function retainOrdinaryWinDisplay(source){
 if(!source?.querySelector(':scope>img.asset')||source.dataset.hero)return;
 const {col,row,symbol,multiplicity}=source.dataset,key=col+'-'+row;
 if(chestWinDisplays.has(source))return;
 const display=source.cloneNode(true);
 display.classList.add('chest-stable-display');display.dataset.chestSource=key;
 display.style.zIndex=String(symbolPriority(col,row));display.setAttribute('aria-hidden','true');
 if(symbol==='T'&&multiplicity==='1')display.dataset.keepReelClip='';
 symbolOverflowRoot().append(display);source.classList.add('chest-stable-source');chestWinDisplays.set(source,{source,display});
}
function mountStableWinDisplays(landing,col,result){
 // All ordinary symbols get their persistent host before entering the viewport.
 // A later skill may replace the symbol; unchanged artwork never needs a new host.
 for(const cell of landing.querySelectorAll('.cell'))if(!cell.dataset.hero&&E.NORMAL.includes(cell.dataset.symbol))retainOrdinaryWinDisplay(cell);
 retainHeroDisplay(landing.querySelector('.hero-reel'));syncChestWinDisplays(col);syncHeroDisplays(col);
}
function syncChestWinDisplays(col=null){
 const frame=document.querySelector('.reel-frame');if(!frame)return;
 for(const [source,{display}] of chestWinDisplays){if(!source.isConnected){display.remove();chestWinDisplays.delete(source);continue;}if(col!==null&&Number(source.dataset.col)!==col)continue;
   const reel=source.closest('.reel');symbolLayout.place(display,source,frame);display.dataset.rolling=String(reel.dataset.phase==='rolling'&&!!source.closest('.motion-tape')?.hasAttribute('data-motion-started'));
  for(const state of ['hit','win-muted'])display.classList.toggle(state,source.classList.contains(state));
  if(source.classList.contains('hit')&&!Object.hasOwn(display.dataset,'keepReelClip'))display.style.clipPath='none';else clipSymbolToReel(display,reel);
 }
}

function retainWildDisplay(cell,display,wild){
 const key=cell.dataset.col+'-'+cell.dataset.row;
 display.className='cell retained-wild-display portal-v15-stable-wild';display.dataset.retainedWildSource=key;
 display.style.zIndex=String(symbolPriority(cell.dataset.col,cell.dataset.row));
 wild.classList.add('portal-v15-wild','asset','single-wild');wild.alt='WILD';wild.style.scale='1';wild.style.clipPath='none';wild.style.visibility='visible';
 cell.classList.remove('portal-v15-hidden-wild','portal-v15-source','bonus-anticipating');cell.classList.add('retained-wild-source','portal-v15-stable-wild');
 retainedWildDisplays.set(key,{source:cell,display,wild});
}
function restoreWildDisplays(){
 for(const cell of $('reels').querySelectorAll('.cell[data-symbol="wild"]:not([data-hero]:not([data-hero=""]))')){
  const display=cell.cloneNode(true),wild=display.querySelector(':scope>.single-wild');if(!wild)continue;
  symbolOverflowRoot().append(display);retainWildDisplay(cell,display,wild);
 }
 syncRetainedWildDisplays();
 for(const cell of $('reels').querySelectorAll('.cell[data-symbol="bonus"]'))setBonusFloat(cell,true);
}
function clipSymbolToReel(display,reel,segment=null){
 const frame=document.querySelector('.reel-frame'),box=symbolLayout.rect(display,frame),bounds=symbolLayout.rect(reel,frame),dx=bounds.width*7/164,dy=bounds.height*7/658;
 const area=segment?symbolLayout.rect(segment,frame):bounds,top=Math.max(bounds.top+dy,area.top),bottom=Math.min(bounds.bottom-dy,area.bottom);
 display.style.clipPath=`inset(${top-box.top}px ${box.right-bounds.right+dx}px ${box.bottom-bottom}px ${bounds.left+dx-box.left}px)`;
}
function syncRetainedWildDisplays(){
 const frame=document.querySelector('.reel-frame');
 for(const {source,display} of retainedWildDisplays.values()){
  if(!source.isConnected||!display.isConnected)continue;
  symbolLayout.place(display,source,frame);clipSymbolToReel(display,source.closest('.reel'));
  display.classList.toggle('hit',source.classList.contains('hit'));
  display.classList.toggle('win-muted',source.classList.contains('win-muted'));
 }
}
function syncWinningWildPositions(){
 const frame=document.querySelector('.reel-frame');
 for(const copy of frame.querySelectorAll('.wild-win-layer>[data-float-source]')){
  if(copy.dataset.outgoingWildSource)continue;
  const [col,row]=copy.dataset.floatSource.split('-'),reel=$('reels').querySelector(`.reel[data-reel="${col}"]`),root=reel?.querySelector('.landing-segment')||reel;
  const source=copy.classList.contains('hero-hit')?reel:root?.querySelector(`.cell[data-row="${row}"]`);
  if(source){Object.assign(copy.style,overlayBoxStyle(source.getBoundingClientRect(),frame));clipSymbolToReel(copy,reel);}
 }
}
// Shared by the resize observer and the reel anticipation sequence.
function syncAnticipationOverlay(){
 const layer=document.querySelector('.anticipation-overlay');if(!layer)return;
 const reel=$('reels').querySelector('.anticipation-reel');if(!reel){layer.remove();return;}
 const frame=document.querySelector('.reel-frame'),bounds=frame.getBoundingClientRect(),box=reel.getBoundingClientRect();
 Object.assign(layer.style,{...overlayBoxStyle(box,frame)});layer.style.setProperty('--reel-height',box.height+'px');
}
const reelSizeObserver=new ResizeObserver(entries=>{syncReelViewport();for(const entry of entries){const reel=entry.target;reel.querySelectorAll('.reel-segment').forEach(segment=>segment.style.height=100*(Number(segment.dataset.heightScale)||1)+'%');}syncAnticipationOverlay();syncPortalTransitions();syncRetainedWildDisplays();syncChestWinDisplays();syncHeroDisplays();syncWarriorSplitDisplays();if(document.querySelector('.wild-win-layer'))syncWinningWildPositions();if(document.querySelector('.bonus-effect-layer'))for(const source of $('reels').querySelectorAll('.bonus-float-source'))setBonusFloat(source,true);});
function displayBoard(board,options={}){
 clearChestWinDisplays();clearHeroDisplays();retainedWildDisplays.clear();
 document.querySelector('.anticipation-overlay')?.remove();
 if(!options.preserveWildDisplays)document.querySelector('.symbol-overflow-layer')?.remove();
 reelSizeObserver.disconnect();
 $('reels').innerHTML=board.map((col,c)=>`<div class="reel ${c===0||c===4?'outer':''}" data-reel="${c}" data-phase="final">${columnMarkup(col,c,options.reelStops?.[c],true)}<div class="reel-border">${uiArt('column-frame')}</div></div>`).join('');
 syncReelViewport();
 if(!options.preserveWildDisplays){
  document.querySelector('.reel-frame').classList.toggle('win-overflow',!!options.hits?.length);
  restoreWildDisplays();
  for(const reel of $('reels').querySelectorAll('.reel'))mountStableWinDisplays(reel,+reel.dataset.reel);
 }
 markCells(options.hits||[],'hit');
 document.querySelectorAll('.reel').forEach(reel=>reelSizeObserver.observe(reel));
}
function markCells(coords,className){for(const [c,j] of coords){const cell=$('reels').querySelector(`.reel[data-reel="${c}"] .cell[data-row="${j}"]`);if(cell){if(className==='hit'&&cell.dataset.hero)cell.closest('.reel').querySelector('.hero-reel')?.classList.add('hero-hit');else cell.classList.add(className);}}if(className==='hit'&&coords.length)dimUnmatchedSymbols();}
function dimUnmatchedSymbols(){for(const reel of $('reels').querySelectorAll('.reel')){const root=reel.querySelector('.landing-segment')||reel;for(const cell of root.querySelectorAll('.cell'))if(!cell.dataset.hero&&!cell.classList.contains('hit'))cell.classList.add('win-muted');const hero=root.querySelector('.hero-reel');if(hero&&!hero.classList.contains('hero-hit'))hero.classList.add('win-muted');}showWinningWilds();syncWarriorSplitDisplays();syncChestWinDisplays();}
// Clip the shared symbol layer in fixed frame coordinates, independent of symbol scale.
function syncReelViewport(){
 const frame=document.querySelector('.reel-frame');if(!frame)return;
 let defs=frame.querySelector('.reel-viewport-defs'),cover=frame.querySelector('.reel-frame-cover');
 if(!defs){defs=document.createElementNS('http://www.w3.org/2000/svg','svg');defs.classList.add('reel-viewport-defs');defs.setAttribute('width','0');defs.setAttribute('height','0');defs.innerHTML='<defs><clipPath id="reel-symbol-viewport" clipPathUnits="userSpaceOnUse"></clipPath></defs>';frame.append(defs);}
 if(!cover){cover=document.createElement('div');cover.className='reel-frame-cover';cover.setAttribute('aria-hidden','true');frame.append(cover);}
 const bounds=frame.getBoundingClientRect(),rects=[],rails=[];
 for(const reel of $('reels').querySelectorAll('.reel')){
  const box=symbolLayout.rect(reel,frame),x=box.left,y=box.top,dx=box.width*7/164,dy=box.height*7/658;
  rects.push(`<rect x="${x+dx}" y="${y+dy}" width="${box.width-2*dx}" height="${box.height-2*dy}" rx="${box.width*5/164}" ry="${box.height*5/658}"/>`);
  const style=overlayBoxStyle(reel.getBoundingClientRect(),frame);rails.push(`<div class="fixed-reel-border" style="left:${style.left};top:${style.top};width:${style.width};height:${style.height}"><div class="reel-border">${uiArt('column-frame')}</div></div>`);
 }
 defs.querySelector('clipPath').innerHTML=rects.join('');cover.innerHTML=rails.join('');
}
function symbolOverflowRoot(){const frame=document.querySelector('.reel-frame');let layer=frame.querySelector('.symbol-overflow-layer');if(!layer){layer=document.createElement('div');layer.className='symbol-overflow-layer';layer.setAttribute('aria-hidden','true');frame.append(layer);}return layer;}
function symbolPriority(col,row=0){return symbolLayout.priority(col,row);}
function syncSymbolAnimations(source,copy,saved=[]){
 const animations=source.getAnimations({subtree:true}),copies=copy.getAnimations({subtree:true});
 for(let i=0;i<copies.length;i++){const target=copies[i],origin=animations.find(a=>a.animationName===target.animationName)||null,prior=saved.find(a=>a.name===target.animationName);if(origin&&origin.currentTime!==null){target.currentTime=origin.currentTime;if(origin.playState==='paused')target.pause();}else if(prior){target.currentTime=prior.time;if(prior.paused)target.pause();}}
}
const winningHeroSources=new WeakMap(),winningCellSources=new WeakMap();
function showWinningWilds(){
 const frame=document.querySelector('.reel-frame'),previous=frame.querySelector('.wild-win-layer'),saved=new Map();
 for(const copy of previous?.children||[])saved.set(copy.dataset.floatSource,copy.getAnimations({subtree:true}).map(a=>({name:a.animationName,time:a.currentTime||0,paused:a.playState==='paused'})));
 for(const copy of previous?.children||[]){const source=winningHeroSources.get(copy),art=copy.querySelector(':scope>.ui-art');if(source?.isConnected&&art){source.append(art);source.classList.remove('wild-win-source');}}
 for(const copy of previous?.children||[]){const record=winningCellSources.get(copy);if(record?.source.isConnected){record.source.append(...record.arts);record.source.classList.remove('wild-win-source');}}
 previous?.remove();const layer=document.createElement('div');layer.className='wild-win-layer';symbolOverflowRoot().append(layer);
 const bounds=frame.getBoundingClientRect();
 for(const reel of $('reels').querySelectorAll('.reel')){
  const root=reel.querySelector('.landing-segment')||reel;
  for(const source of root.querySelectorAll('.hero-hit,.cell.hit')){
   const hero=source.classList.contains('hero-hit'),col=+reel.dataset.reel,row=hero?0:+source.dataset.row,key=col+'-'+row,box=(hero?reel:source).getBoundingClientRect();
   if(hero&&heroDisplays.has(source))continue;
   if(!hero&&(source.classList.contains('warrior-split-source')||source.classList.contains('chest-stable-source')))continue;
   if(!hero&&retainedWildDisplays.has(key))continue;
   const copy=source.cloneNode(!hero);copy.classList.remove('wild-win-source');copy.dataset.floatSource=key;
   if(!hero){copy.classList.add('symbol-floating-cell');if(source.dataset.symbol==='wild')copy.classList.add('wild-floating-cell');copy.removeAttribute('data-row');}
   Object.assign(copy.style,{...overlayBoxStyle(box,frame),zIndex:String(symbolPriority(col,row)),transform:hero?'translateY(0)':copy.style.transform});
   layer.append(copy);clipSymbolToReel(copy,reel);
   if(!hero&&source.dataset.symbol!=='wild'){const arts=[...source.children];copy.replaceChildren(...arts);winningCellSources.set(copy,{source,arts});}
   if(hero){const artwork=source.querySelector(':scope>.ui-art');if(!artwork){copy.remove();continue;}copy.append(artwork);winningHeroSources.set(copy,source);trace('HERO_WIN_ART_TRANSFER',{col,retainedSvg:true});}
   source.classList.add('wild-win-source');
  }
 }
 for(const copy of layer.children){const [col,row]=copy.dataset.floatSource.split('-'),reel=$('reels').querySelector(`.reel[data-reel="${col}"]`),source=copy.classList.contains('hero-hit')?reel.querySelector('.hero-hit'):reel.querySelector(`.cell.hit[data-row="${row}"]`);syncSymbolAnimations(source,copy,saved.get(copy.dataset.floatSource)||[]);}
 syncRetainedWildDisplays();syncHeroDisplays();
}
function createBonusPairBeam(key,seed=Date.now(),variant='light'){
 const texture={path:BONUS_BEAM_ART.column,width:1400,height:1400,aspect:'xMidYMid meet',nativeWidth:1254,nativeHeight:1254};
 let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const halo=document.createElementNS('http://www.w3.org/2000/svg','g');halo.setAttribute('class','bonus-pair-halo');halo.dataset.seed=seed;halo.dataset.variant=variant;
 let definitions='';const profiles=[];
 const streams=[1,-1].map((direction,side)=>{
  const limits=Array.from({length:15},()=>830+random()*290);profiles.push(limits);
  const windows=limits.map((limit,i)=>{const id=`${key}-exit-${side}-${i}`;definitions+=`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${-limit}"><stop stop-color="white"/><stop offset=".8" stop-color="white"/><stop offset=".92" stop-color="white" stop-opacity=".5"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>`;return `<rect x="${-540+i*75}" y="-1200" width="100" height="1200" fill="url(#${id})"/>`;}).join('');
  definitions+=`<mask id="${key}-fixed-exit-${side}" maskUnits="userSpaceOnUse" x="-560" y="-1200" width="1120" height="1200" style="mask-type:alpha"><g style="filter:blur(9px)">${windows}</g></mask>`;
  const tailEnds=Array.from({length:15},()=>-220+random()*220);
  const tailWindows=tailEnds.map((end,i)=>{const id=`${key}-tail-${side}-${i}`;definitions+=`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${end+80}" x2="0" y2="${end-140}"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white" stop-opacity=".45"/><stop offset="1" stop-color="white"/></linearGradient>`;return `<rect x="${-540+i*75}" y="-1200" width="100" height="1600" fill="url(#${id})"/>`;}).join('');
  definitions+=`<mask id="${key}-tail-shape-${side}" maskUnits="userSpaceOnUse" x="-560" y="-1200" width="1120" height="1600" style="mask-type:alpha"><g style="filter:blur(8px)">${tailWindows}</g></mask>`;
  const strands=Array.from({length:7},(_,i)=>{const x=(i-3)*78,w=i%3===0?52:40,h=680+random()*350;return `<path class="bonus-major-ray" stroke="#0945e8" stroke-opacity=".8" stroke-width="4" d="M${x} 260 Q${x-w} ${-h*.4} ${x-w*.55} ${-h*.65} L${x} ${-h} L${x+w*.55} ${-h*.65} Q${x+w} ${-h*.3} ${x} 260Z" fill="url(#${key}-long)" opacity="${.45+i%4*.15}"/>`;}).join('');
  const crown=Array.from({length:15},(_,i)=>`${-360+i*51.43} ${-700-random()*340}`).join(' L');
  const motes=Array.from({length:8},(_,i)=>{const x=(i-3.5)*62,y=-70-random()*650;return `<g class="bonus-flow-particle"><path d="M${x} ${y-32} Q${x-13} ${y} ${x} ${y+54} Q${x+13} ${y} ${x} ${y-32}Z" fill="#75bdff"/><circle cx="${x}" cy="${y}" r="${i%3+2}" fill="#b4eaff"/></g>`;}).join('');
  return `<g class="bonus-flow-direction" data-direction="${direction===1?'up':'down'}" transform="scale(1 ${direction})"><g class="bonus-flow-fixed-window" mask="url(#${key}-fixed-exit-${side})"><g class="bonus-flow-stream"><g class="bonus-flow-tail-mask" mask="url(#${key}-tail-shape-${side})">${variant==='light'?`<g class="bonus-light-aperture" mask="url(#${key}-light-width)"><g class="bonus-vertical-lanes" mask="url(#${key}-vertical-lanes)"><g class="bonus-light-details" filter="url(#${key}-selective-light)">`:''}<image class="bonus-beam-texture" data-variant="${variant}" data-native-width="${texture.nativeWidth}" data-native-height="${texture.nativeHeight}" href="${texture.path}" x="${-texture.width/2}" y="-1110" width="${texture.width}" height="${texture.height}" preserveAspectRatio="${texture.aspect}"/>${variant==='light'?'</g></g></g>':''}${motes}</g></g></g></g>`;
 }).join('');
 const orbs=Array.from({length:10},(_,i)=>{const side=i%2?1:-1,x=(random()-.5)*600,y=side*(20+random()*70),dx=(random()-.5)*160,dy=side*(560+random()*300),radius=46+random()*46;return `<g transform="translate(${x} ${y})"><g class="bonus-hover-orb" style="--orb-x:${dx}px;--orb-y:${dy}px"><circle r="${radius}" fill="url(#${key}-orb)"/><circle class="bonus-orb-white-core" r="${radius*.17}" fill="#fff" opacity=".95"/></g></g>`;}).join('');
 const burstRays=Array.from({length:12},(_,i)=>{const angle=i*30+7,length=170+(i*47)%150,w=3+i%3;return `<path class="bonus-burst-ray" transform="rotate(${angle})" d="M24 0 Q95 ${-w} ${length} 0 Q95 ${w} 24 0Z" fill="url(#${key}-ray)"/>`;}).join('');
 const verticalLanes=[[-188,72],[-94,82],[0,88],[94,82],[188,72]].map(([x,w],i)=>`<linearGradient id="${key}-lane-${i}" gradientUnits="userSpaceOnUse" x1="${x-w/2}" y1="0" x2="${x+w/2}" y2="0"><stop stop-color="white" stop-opacity="0"/><stop offset=".16" stop-color="white"/><stop offset=".84" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>`).join('');
 const laneMask=`${verticalLanes}<mask id="${key}-vertical-lanes" maskUnits="userSpaceOnUse" x="-240" y="-1350" width="480" height="1800" style="mask-type:alpha">${[[-188,72],[-94,82],[0,88],[94,82],[188,72]].map(([x,w],i)=>`<rect x="${x-w/2}" y="-1350" width="${w}" height="1800" fill="url(#${key}-lane-${i})"/>`).join('')}</mask>`;
 const detailFilters=`${laneMask}<filter id="${key}-selective-light" color-interpolation-filters="sRGB" x="-10%" y="-10%" width="120%" height="120%"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 .12 .7 .18 0 0" result="lightness"/><feComponentTransfer in="lightness" result="detail"><feFuncA type="table" tableValues="0 .08 .28 .65 1"/></feComponentTransfer><feComposite in="detail" in2="SourceAlpha" operator="in"/></filter><linearGradient id="${key}-aperture" gradientUnits="userSpaceOnUse" x1="-240" y1="0" x2="240" y2="0"><stop stop-color="white" stop-opacity="0"/><stop offset=".1" stop-color="white"/><stop offset=".9" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="${key}-light-width" maskUnits="userSpaceOnUse" x="-270" y="-1350" width="540" height="1800" style="mask-type:alpha"><rect x="-240" y="-1350" width="480" height="1800" fill="url(#${key}-aperture)"/></mask>`;
 halo.dataset.profiles=JSON.stringify(profiles);
 halo.innerHTML=`<defs>${definitions}${detailFilters}<linearGradient id="${key}-width"><stop stop-color="#072ec4" stop-opacity="0"/><stop offset=".2" stop-color="#0638ff" stop-opacity=".3"/><stop offset=".43" stop-color="#0061ff" stop-opacity=".9"/><stop offset=".5" stop-color="#1280ff" stop-opacity=".8"/><stop offset=".57" stop-color="#0061ff" stop-opacity=".9"/><stop offset=".8" stop-color="#0638ff" stop-opacity=".3"/><stop offset="1" stop-color="#072ec4" stop-opacity="0"/></linearGradient><linearGradient id="${key}-long" gradientUnits="userSpaceOnUse" x1="0" y1="260" x2="0" y2="-1100"><stop stop-color="#0848f5" stop-opacity="0"/><stop offset=".12" stop-color="#167aff" stop-opacity=".7"/><stop offset=".42" stop-color="#48a6ff" stop-opacity=".65"/><stop offset=".8" stop-color="#0765ff" stop-opacity=".85"/><stop offset="1" stop-color="#104bea" stop-opacity="0"/></linearGradient><linearGradient id="${key}-ray" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="320" y2="0"><stop stop-color="#effaff"/><stop offset=".3" stop-color="#72c7ff" stop-opacity=".9"/><stop offset="1" stop-color="#1358ff" stop-opacity="0"/></linearGradient><radialGradient id="${key}-burst"><stop stop-color="#fff"/><stop offset=".14" stop-color="#e6faff" stop-opacity=".95"/><stop offset=".35" stop-color="#3cb1ff" stop-opacity=".75"/><stop offset=".65" stop-color="#124fff" stop-opacity=".3"/><stop offset="1" stop-color="#0639df" stop-opacity="0"/></radialGradient><mask id="${key}-burst-mask" maskUnits="userSpaceOnUse" x="-400" y="-300" width="800" height="600" style="mask-type:alpha"><ellipse rx="380" ry="280" fill="url(#${key}-burst)"/></mask><radialGradient id="${key}-pulse"><stop stop-color="#e6f6ff"/><stop offset=".35" stop-color="#42a0ff" stop-opacity=".8"/><stop offset="1" stop-color="#0845ec" stop-opacity="0"/></radialGradient><radialGradient id="${key}-orb"><stop stop-color="#fff"/><stop offset=".16" stop-color="#f4fcff" stop-opacity=".98"/><stop offset=".32" stop-color="#48a6ff" stop-opacity=".85"/><stop offset=".55" stop-color="#0765ff" stop-opacity=".65"/><stop offset=".8" stop-color="#0638ff" stop-opacity=".25"/><stop offset="1" stop-color="#072ec4" stop-opacity="0"/></radialGradient></defs><g transform="translate(480 440)">${streams}</g><g class="bonus-flow-origin" transform="translate(480 440)"><g class="bonus-origin-bloom"><ellipse rx="300" ry="250" fill="url(#${key}-burst)"/></g><g class="bonus-origin-texture"><image class="bonus-origin-burst-sprite" href="${BONUS_BEAM_ART.burst}" x="-600" y="-600" width="1200" height="1200"/></g><g class="bonus-origin-rays">${burstRays}</g><circle class="bonus-origin-wave" r="190" fill="none" stroke="#68bcff" stroke-width="5"/><g class="bonus-origin-core"><ellipse rx="90" ry="110" fill="url(#${key}-burst)"/><ellipse rx="145" ry="16" fill="url(#${key}-pulse)"/></g>${orbs}</g>`;
 return halo;
}

// Move the mounted artwork itself; retain a blank layout anchor in its reel cell.
const bonusFloats=new WeakMap();
function setBonusFloat(source,visible){
 if(!source)return;const frame=document.querySelector('.reel-frame'),key=source.dataset.col+'-'+source.dataset.row;
 let entry=bonusFloats.get(source),layer=frame.querySelector('.bonus-effect-layer');
 if(!visible){
  if(entry){entry.placeholder.replaceWith(entry.art);entry.copy.remove();bonusFloats.delete(source);}
  source.classList.remove('bonus-float-source');if(layer&&!layer.children.length)layer.remove();return;
 }
 if(!layer){layer=document.createElement('div');layer.className='bonus-effect-layer';layer.setAttribute('aria-hidden','true');symbolOverflowRoot().append(layer);}
 if(!entry){
  const art=source.querySelector(':scope>.asset');if(!art)return;
  const animations=art.getAnimations({subtree:true}).map(a=>({node:a.effect.target,name:a.animationName,time:a.currentTime,paused:a.playState==='paused'}));
  const placeholder=art.cloneNode(false);placeholder.setAttribute('aria-hidden','true');placeholder.removeAttribute('src');placeholder.removeAttribute('href');
  const copy=source.cloneNode(false);copy.dataset.bonusSource=key;copy.removeAttribute('data-row');copy.removeAttribute('id');
  art.replaceWith(placeholder);copy.append(art);layer.append(copy);entry={copy,art,placeholder};bonusFloats.set(source,entry);
  for(const animation of art.getAnimations({subtree:true})){const prior=animations.find(a=>a.node===animation.effect.target&&a.name===animation.animationName);if(prior?.time!=null){animation.currentTime=prior.time;if(prior.paused)animation.pause();}}
 }
 const {copy}=entry,bounds=frame.getBoundingClientRect(),box=source.getBoundingClientRect();symbolLayout.bind(copy,source);
 copy.className=source.className;copy.classList.remove('bonus-float-source');copy.classList.add('bonus-floating-cell');
 Object.assign(copy.style,{...overlayBoxStyle(box,frame),zIndex:String(symbolPriority(source.dataset.col,source.dataset.row))});
 clipSymbolToReel(copy,source.closest('.reel'));
 const composition=entry.art.querySelector('.bonus-composition');
 if(composition&&source.classList.contains('bonus-pair-flash')){
  if(!composition.querySelector('.bonus-pair-halo')){
   const halo=createBonusPairBeam('bonus-beam-'+(++uid));
   const origin=halo.querySelector('.bonus-flow-origin');
   composition.prepend(halo);composition.append(origin);
  }
 }else composition?.querySelectorAll('.bonus-pair-halo,.bonus-flow-origin').forEach(n=>n.remove());

 if(composition&&source.classList.contains('bonus-anticipating')){
  if(!composition.querySelector('.bonus-orbit')){
   const key='bonus-orbit-'+(++uid);
   const orbit=front=>`<g class="bonus-orbit ${front?'bonus-orbit-front':'bonus-orbit-back'}" aria-hidden="true"><defs><clipPath id="${key}-${front?'front':'back'}" clipPathUnits="userSpaceOnUse"><rect x="-420" y="${front?0:-420}" width="840" height="420"/></clipPath></defs><g transform="translate(512 420) rotate(-12) scale(1 .3)"><g clip-path="url(#${key}-${front?'front':'back'})">${[0,1].map(n=>`<g class="bonus-orbit-motion ${front?'bonus-orbit-track':''}" data-direction="${n?'ccw':'cw'}"><g transform="translate(350 0) scale(1 3.333333)"><circle class="bonus-orbit-halo" r="58"/><circle class="bonus-orbit-core" r="27"/></g></g>`).join('')}</g></g></g>`;
   composition.insertAdjacentHTML('afterbegin',orbit(false));
   composition.querySelector('.bonus-label').insertAdjacentHTML('beforebegin',orbit(true));
  }
 }else composition?.querySelectorAll('.bonus-orbit').forEach(n=>n.remove());
 source.classList.add('bonus-float-source');
}
function clearMarks(className){$('reels').querySelectorAll('.'+className).forEach(x=>x.classList.remove(className));}
function msg(title,detail){$('result-title').textContent=title;$('result-detail').textContent=detail;}
function controlsLocked(){return busy||!!s.pending||!!s.fg||!!s.offer||!!s.summary||s.autoLeft>0;}
function update(){ updateScene();syncFreeCounter();
 const openingFreeGame=s.offer||(s.pending?.result.bonusTriggered&&!s.pending.fgEntryPreview&&(flowPhase==='fg-win'||flowPhase==='fg-entry'));
 gameAudio?.setState(s.sound,s.summary ? null : s.fg ? 'free' : openingFreeGame ? 'free-entry' : 'main',accelerationLevel());
 const locked=controlsLocked();
$('balance').textContent=money(s.activeDraw?.display??s.balance);$('bet').textContent=money(s.fg?bet():fee());$('bet-open').querySelector('span').textContent='TOTAL BET';$('cost').textContent=s.fg?'免費':money(fee());$('base-bet').textContent=money(bet());document.querySelector('.contract-strip').classList.toggle('enabled',s.contract!=='none');$('contract-name').textContent={none:'未啟用',portal:'傳送 · 10×',hero:'英雄 · 40×',expedition:'遠征 · 80×'}[s.contract];
$('ways').textContent=visibleWays(s.lastResult).toLocaleString()+' WAYS';$('mode-label').textContent=s.fg?(s.fg.theme==='red'?'紅月秘境':'藍月秘境'):s.burst&&s.autoLeft?'疾速遠征':'城鎮冒險';$('multiplier').textContent=s.fg?'倍率 ×'+s.fg.multiplier:'5 REELS';document.querySelector('.game').classList.toggle('free',!!s.fg);$('fg-hud').hidden=!s.fg;
for(const id of ['minus','plus','bet-open','contract-open','menu'])$(id).disabled=locked;$('minus').disabled=locked||s.betIndex===0;$('plus').disabled=locked||s.betIndex===E.BETS.length-1;
$('spin').disabled=!!s.offer||!!s.summary;
$('auto-icon').hidden=true;$('auto-open').setAttribute('aria-label',s.autoLeft?'Stop Auto Play':'Auto Play');$('auto-open').disabled=!!s.offer||!!s.summary||(!s.autoLeft&&locked);$('auto-count').hidden=!s.autoLeft||!!s.fg;$('auto-count').textContent=s.autoUnlimited?'∞':s.autoLeft;document.querySelector('.spin-caption').hidden=!!s.autoLeft&&!s.fg;$('quick').classList.toggle('active',effectiveQuick());$('quick').setAttribute('aria-pressed',String(effectiveQuick()));$('quick').dataset.speed=accelerationLevel();$('quick').setAttribute('aria-label',s.fg?'Speed disabled during free spins':(['Normal speed','Speed 1: about 1.70 seconds','Speed 2: 0.5 seconds'][s.quickLevel]));$('quick').removeAttribute('title');$('sound').classList.toggle('active',s.sound);$('sound').setAttribute('aria-pressed',s.sound);$('sound').setAttribute('aria-label',s.sound?'關閉音效':'開啟音效');syncMenuSound();}
function show(html,essential=false){
 const modal=$('modal');
 modal.dataset.controlOwner=html.includes('id="auto-n"')?'auto-open':html.includes('id="game-menu"')?'menu':modal.open&&modal.dataset.controlOwner==='menu'&&!essential?'menu':'';
 modal.classList.toggle('auto-rail',modal.dataset.controlOwner==='auto-open');modal.classList.toggle('settings-rail',html.includes('id="game-menu"'));modal.classList.remove('game-info');
 $('modal-content').innerHTML=html;$('modal-close').hidden=essential||!!modal.dataset.controlOwner;modal.dataset.essential=essential?'1':'0';
 if(!modal.open)modal.showModal();
 if(modal.dataset.controlOwner)GameControls.sync();
 if(!modal.inert)modal.querySelector('button:not([hidden]):not(:disabled)')?.focus({preventScroll:true});
}
$('modal').addEventListener('close',()=>{if($('modal').open)return;GameControls.clearAutoMenuEffects();delete $('modal').dataset.controlOwner;$('modal').removeAttribute('closedby');$('modal').inert=false;});
function close(withSound=true){
 const modal=$('modal');
 if(modal.dataset.essential==='1')return;
 if(withSound&&modal.open)gameAudio?.turn(false);
 modal.close();if(!busy)schedule();
}
$('modal').addEventListener('keydown',e=>{if(e.key==='Escape'&&$('menu-rules')&&!$('menu-rules').hidden){e.preventDefault();e.stopPropagation();setRuleSheet(false);}});
$('modal-close').onclick=()=>close();$('modal').addEventListener('cancel',e=>{if($('modal').dataset.essential==='1')e.preventDefault();else if($('menu-rules')&&!$('menu-rules').hidden){e.preventDefault();setRuleSheet(false);}else if(!e.defaultPrevented)gameAudio?.turn(false);});$('modal').addEventListener('click',e=>{if(e.target===$('modal'))close();});
const wait=(ms,min=0)=>new Promise(resolve=>{let spent=0;function tick(){if((skip&&spent>=min)||spent>=ms){resolve();return;}spent+=20;setTimeout(tick,20);}tick();});
function schedule(){
 clearTimeout(timer);
 if(busy||s.offer||s.summary)return;
 // The triggering round has settled. Launch through the normal spin path only once.
 if(gateTailActive && s.fg?.played===0){spin();return;}
 if(s.fg||s.autoLeft>0)timer=setTimeout(()=>freeEntry?freeEntry.then(()=>spin()):spin(),s.burst?100:effectiveQuick()?400:850);
}
let flowPhase='idle',activeVisual=null,activeResult=null,flowTrace=[];
function trace(type,data={}){
 flowTrace.push({type,time:performance.now(),...data});
 if(activeResult)gameAudio?.roundEvent(type,data);
}
function phase(value){flowPhase=value;$('reels').dataset.phase=value;if(value!=='idle')document.querySelector('.reel-frame').classList.toggle('win-overflow',value!=='reels');}
function tween(duration,draw,minimum=100){return new Promise(resolve=>{let elapsed=0,last=performance.now(),progress=0;function tick(now){elapsed+=Math.min(now-last,80);last=now;const remaining=skip?Math.min(duration,minimum):duration;progress=Math.min(1,Math.max(progress,elapsed/remaining));draw(progress);if(progress===1)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});}
// Measured from the supplied 30 fps Mahjong video; durations are presentation only.
const NORMAL_CRUISE_SCALE=.6;
const NORMAL_STOP_INTERVAL=300;
const BONUS_SECOND_THIRD_SPIN_MULTIPLIER=1.10;
const BONUS_ANTICIPATION_DURATION_MS=3000;
const REEL_RHYTHM={startDelays:[0,180,360,540,720],stopDelays:[0,345,690,1035,1380],lift:100,accel:200,cruise:1406.25,brake:200,hold:35,settle:90};
const SPEED1_STOP_SHIFT=REEL_RHYTHM.startDelays[4]-(780*.934-200-90);
function reelMotion(ms,distance,rowHeight,k=REEL_RHYTHM){const a=k.accel/1000,b=k.brake/1000,sink=.7*rowHeight,v=(distance+sink)/(a/2+k.cruise/1000+b),lift=.27*rowHeight;
if(ms<0)return{offset:-distance,stage:'waiting'};
if(ms<k.lift){
 const progress=ms/k.lift,remaining=1-progress,turn=.2,span=1-turn/2;
 // Brake only near the top so the continuous reversal reads as a turn.
 const rise=remaining>=turn?progress/span:1-remaining**2/(2*turn*span);
 return{offset:-distance-lift*rise,stage:'lift'};
}
ms-=k.lift;
if(ms<k.accel){
 const t=ms/1000,p=ms/k.accel;
 // Recover the lift early and blend into the existing cruise velocity.
 const recovery=1-(1-p)**7*(1+7*p);
 return{offset:-distance-lift+lift*recovery+v*t*t/(2*a),stage:'accelerating'};
}
ms-=k.accel;if(ms<k.cruise)return{offset:-distance+v*(a/2+ms/1000),stage:'cruising'};
// Maintain cruise speed through the final approach and sink; stop abruptly at depth.
ms-=k.cruise;if(ms<k.brake){const t=ms/1000;return{offset:-distance+v*(a/2+k.cruise/1000+t),stage:'approaching'};}
ms-=k.brake;if(ms<k.hold)return{offset:sink,stage:'holding'};ms-=k.hold;const p=Math.min(1,ms/k.settle);return{offset:sink*(1+Math.cos(Math.PI*p))/2,stage:p<1?'settling':'stopped'};}
// A finite, committed tape: previous screen -> ordinary transit symbols -> stop window.
// The very same stop DOM slides into view and remains in place when the reel stops.
// Reuse the committed landing nodes offscreen; preserve every currently visible tape node.
// Use the true strip continuation for rebound, replacing only an offscreen segment.
// Continue the committed long-WILD geometry through neighboring presentation segments.
// Specified scenarios have no physical strip index, but still need the same head/foot continuity.
function presentationNeighbor(stripMode,col,stop,finalColumn,deltaRows,filler=finalColumn){
 if(stripMode&&stop)return E.stripWindow(stripMode,col,stop.stopIndex+deltaRows);
 if(!stop?.hero)return{col:filler,stop:null};
 const offsetRows=stop.offsetRows-deltaRows,hero=offsetRows<E.ROWS[col]&&offsetRows+4>0?stop.hero:null;
 const ordinary=finalColumn.find(x=>!x.hero)||E.cell(E.NORMAL[col%E.NORMAL.length]);
 const cells=filler.map((x,j)=>hero&&j>=offsetRows&&j<offsetRows+4?E.cell('wild',hero):E.clone(x.hero?ordinary:x));
 return{col:cells,stop:{...stop,hero,offsetRows:hero?offsetRows:0}};
}
function prepareReboundBuffer(plan,col){
 const {landing,reel,tape}=plan,prior=landing.previousElementSibling;
 if(!prior||prior.style.position==='absolute')return;
 const box=prior.getBoundingClientRect(),frame=reel.getBoundingClientRect();
 if(box.bottom>frame.top+.5)return;
 const stop=plan.stop,window=presentationNeighbor(plan.stripMode,col,stop,plan.finalColumn,-E.ROWS[col]);
 prior.innerHTML=columnMarkup(window.col,col,window.stop);prior.dataset.segment='stop-buffer';
 trace('REBOUND_BUFFER_READY',{col,offscreen:true,stopIndex:window?.stop?.stopIndex??null});
}
function beginQuickStop(plan,col,options={}){
 const {tape,landing,reel}=plan,height=reel.clientHeight;
 const from=Number(tape.dataset.position??(Number(tape.dataset.offset)||0)/plan.height);
 const before=landing.getBoundingClientRect(),frame=reel.getBoundingClientRect();
 const visibleNodes=[...tape.querySelectorAll('.cell')].map(node=>({node,box:node.getBoundingClientRect()})).filter(({box})=>box.bottom>frame.top+.5&&box.top<frame.bottom-.5);
 let target=from-(before.top-frame.top)/frame.height;
 if(before.bottom<=frame.top+.5){
  const visible=[...tape.children].find(segment=>segment.dataset.segment!=='sink-buffer'&&segment.getBoundingClientRect().bottom>frame.top+.5);
  if(visible&&visible!==landing)tape.insertBefore(landing,visible);
  target=from-(landing.getBoundingClientRect().top-frame.top)/frame.height;
 }
 // The segment above a relocated landing already supplies its rebound buffer.
 // Keep the absolute buffer above the tape so it cannot double-paint that segment.
 const sink=tape.querySelector('[data-segment="sink-buffer"]');if(sink)sink.style.top='-100%';
 prepareReboundBuffer(plan,col);
 const travel=options.travel??(200+col*20),rebound=90,overshootRows=options.overshootRows??.07,overshoot=overshootRows/E.ROWS[col],settling=from>=target;
 const distance=target+overshoot-from,derivative=Math.max(0,Math.min(2.8,(plan.lastVelocity||0)*travel/Math.max(distance,.0001)));
 plan.quickStop={from,target,overshoot,travel: settling?0:travel,rebound,elapsed:0,derivative,settling};
 const visibleDrift=Math.max(0,...visibleNodes.map(({node,box})=>Math.abs(node.getBoundingClientRect().top-box.top)));
 trace('QUICK_STOP_START',{col,visibleDrift,visibleNodesRetained:visibleNodes.every(({node})=>node.isConnected),from,target,distance:target-from,travel:plan.quickStop.travel,rebound,overshootRows,source:options.source||'manual',landingVisible:before.bottom>frame.top+.5,anchorError:Number(tape.dataset.position)-from});
}
function quickStopMotion(stop,dt){
 stop.elapsed+=dt;
 if(stop.elapsed<stop.travel){const t=stop.elapsed/stop.travel,m=stop.derivative,p=m*t+(3-2*m)*t*t+(m-2)*t*t*t;return {position:stop.from+(stop.target+stop.overshoot-stop.from)*p,stage:'quick-approach',done:false};}
 const t=Math.min(1,(stop.elapsed-stop.travel)/stop.rebound),start=stop.settling?stop.from:stop.target+stop.overshoot;
 return {position:stop.target+(start-stop.target)*(1+Math.cos(Math.PI*t))/2,stage:t===1?'stopped':'quick-rebound',done:t===1};
}
async function rollReels(result,onStopped=()=>{},{holdLanding=true,elixirs}={}){let stopped=0;const level=result.mode==='free'?0:s.quickLevel,synchronous=level===2;
const baseDuration=REEL_RHYTHM.lift+REEL_RHYTHM.accel+REEL_RHYTHM.cruise+REEL_RHYTHM.brake+REEL_RHYTHM.hold+REEL_RHYTHM.settle;
const pace=level>0?1:s.burst?.23:1;
const cruiseScale=level===0?NORMAL_CRUISE_SCALE:1;
function baseReelTiming(c){
 const k={...REEL_RHYTHM,cruise:level===0?REEL_RHYTHM.cruise*cruiseScale+NORMAL_STOP_INTERVAL*c-REEL_RHYTHM.startDelays[c]:(REEL_RHYTHM.cruise+REEL_RHYTHM.stopDelays[c]-REEL_RHYTHM.startDelays[c])*cruiseScale},delay=synchronous?0:k.startDelays[c],baseDuration=k.lift+k.accel+k.cruise+k.brake+k.hold+k.settle,baseScheduledStop=level===1?(780+c*180+(c===4?20:0))*.934+SPEED1_STOP_SHIFT:level===2?500:null;
 return{k,delay,duration:baseDuration,scheduledStop:baseScheduledStop};
}
const thirdBase=baseReelTiming(2);
const bonusSpinDelay=level<2&&result.initialBoard[1].some(cell=>cell.id==='bonus')?((thirdBase.scheduledStop??thirdBase.delay+thirdBase.duration)-thirdBase.delay)*(BONUS_SECOND_THIRD_SPIN_MULTIPLIER-1):0;
trace('REEL_SPEED_PROFILE',{level,mode:result.mode,synchronous,pace,plannedDuration:(level===1?1419.68+SPEED1_STOP_SHIFT:level===2?500:(baseDuration-(1-cruiseScale)*REEL_RHYTHM.cruise+NORMAL_STOP_INTERVAL*4)*pace)+bonusSpinDelay*pace,stopStyle:level===2?'quick-stop':level===1?'short-cruise':'normal'});
const resting=restingView(),previous=E.clone(resting.board),r=E.rng((s.seed^0x78c413)>>>0),bonusLandings=[],plans=[],seenBonuses=[];
// Carry the existing painted WILD hosts into the outgoing strip. Replacing them
// with identical image boxes changes rasterization before these reels even move.
// FG entry returns crystals to their cells; restore them before collecting outgoing hosts.
for(const reel of $('reels').querySelectorAll('.reel')){const root=reel.querySelector('.landing-segment')||reel;for(const source of root.querySelectorAll('.cell[data-symbol="bonus"]'))setBonusFloat(source,true);}
const outgoingSymbols=[...retainedWildDisplays.entries()].map(([key,{display}])=>({key,display,symbol:'wild'}));
for(const display of document.querySelectorAll('.wild-win-layer>.wild-floating-cell'))outgoingSymbols.push({key:display.dataset.floatSource,display,symbol:'wild'});
for(const display of document.querySelectorAll('.bonus-effect-layer>.bonus-floating-cell'))outgoingSymbols.push({key:display.dataset.bonusSource,display,symbol:'bonus'});
 // Capture the actual painted size for every symbol. Release it on motion, never
 // reset a 1.2x WILD to 1x during synchronous tape setup.
 for(const entry of outgoingSymbols){
  if(entry.symbol!=='wild')continue;
  const art=entry.display.querySelector('.single-wild');if(!art)continue;
  const scale=parseFloat(getComputedStyle(art).scale)||1;entry.arts=[{art,scale}];
  art.style.animation='none';art.style.scale=scale;entry.display.style.clipPath=getComputedStyle(entry.display).clipPath;entry.display.dataset.rolloutWaiting='';
 }
const reelFrame=document.querySelector('.reel-frame'),game=document.querySelector('.game');
const keepStoppedBorders=reelFrame.classList.contains('win-overflow');
const mutedSymbols=[...$('reels').querySelectorAll('.reel')].map(reel=>{
 const root=reel.querySelector('.landing-segment')||reel;
 return [...root.querySelectorAll('.win-muted')].map(node=>node.classList.contains('hero-reel')?'.hero-reel':`.cell[data-row="${node.dataset.row}"]`);
});
function carryWinDisplay(key,display,symbol='ordinary'){
 const selector=symbol==='hero'?':scope>.ui-art':':scope>img.asset';
 const arts=[...display.querySelectorAll(selector)].map(art=>({art,scale:parseFloat(getComputedStyle(art).scale)||1}));
 if(!arts.length){display.remove();return;}
 for(const {art,scale} of arts){art.style.animation='none';art.style.scale=scale;}
 display.style.clipPath=getComputedStyle(display).clipPath;
 display.dataset.rolloutWaiting='';
 outgoingSymbols.push({key,display,symbol,arts});
}
for(const [source,{display}] of chestWinDisplays){
 if(!display.isConnected)continue;
 const key=display.dataset.chestSource,[col,row]=key.split('-').map(Number);
 if(activeCell(col,row)!==source){display.remove();continue;}
 carryWinDisplay(key,display);
 delete display.dataset.chestSource;
}
chestWinDisplays.clear();
 for(const [source,{display,observer}] of heroDisplays){observer.disconnect();const col=+source.closest('.reel')?.dataset.reel,current=activeCell(col,0)?.closest('.reel').querySelector('.landing-segment .hero-reel,.reel>.hero-reel');if(display.isConnected&&source===current)carryWinDisplay(col+'-0',display,'hero');else display.remove();}
 heroDisplays.clear();
for(const copy of document.querySelectorAll('.wild-win-layer>:not(.wild-floating-cell)')){
 if(copy.classList.contains('hero-reel'))carryWinDisplay(copy.dataset.floatSource,copy,'hero');
 else if(copy.classList.contains('symbol-floating-cell'))carryWinDisplay(copy.dataset.floatSource,copy);
 else copy.remove();
}
for(const run of warriorSplitDisplays.values()){
 for(const {source,node} of run.entries){
  if(source.isConnected&&node.isConnected)carryWinDisplay(source.dataset.col+'-'+source.dataset.row,node,'split');
  else node.remove();
 }
 run.dispose(true);
}
warriorSplitDisplays.clear();
for(const symbol of ['wild','bonus']){const targets=outgoingSymbols.filter(x=>x.symbol===symbol).map(x=>x.key);if(targets.length)trace(symbol==='wild'?'WILD_ROLLOUT_START':'BONUS_ROLLOUT_START',{targets});}
let listening=false,triggered=false,anticipationStartedAt=0;displayBoard(previous,{reelStops:resting.reelStops,preserveWildDisplays:outgoingSymbols.length>0});phase('reels');
reelFrame.classList.toggle('rollout-waiting',keepStoppedBorders);
function bindOutgoingSymbols(col,reel){
 for(const entry of outgoingSymbols.filter(x=>Number(x.key.split('-')[0])===col)){
  const row=entry.key.split('-')[1],previous=reel.querySelector('[data-segment="previous"]');
  const source=previous?.querySelector(entry.symbol==='hero'?'.hero-reel':`.cell[data-row="${row}"]`);
  if(!source){entry.display.remove();continue;}
  entry.source=source;symbolLayout.bind(entry.display,source);entry.top=parseFloat(entry.display.style.top);
  entry.layoutRoot=reelFrame;
  entry.anchorTop=parseFloat(overlayBoxStyle(source.getBoundingClientRect(),entry.layoutRoot).top);
  entry.display.dataset.outgoingWildSource=entry.key;
  source.classList.add(entry.symbol==='hero'?'wild-win-source':'retained-wild-source');
 }
}
function syncOutgoingSymbols(col,reelRelease,spinRelease){
 const entries=outgoingSymbols.filter(x=>x.source&&Number(x.key.split('-')[0])===col&&x.display.isConnected);if(!entries.length)return;
 const {reel,tape}=plans[col],bounds=reel.getBoundingClientRect(),moving=tape.hasAttribute('data-motion-started');
 for(const entry of entries){
  const box=entry.source.getBoundingClientRect(),top=parseFloat(overlayBoxStyle(box,entry.layoutRoot).top);
  // Keep the original horizontal layout, host, image and animation context.
  // The old host follows the source's actual tape movement, including quick-stop.
  entry.display.style.top=(entry.top+top-entry.anchorTop)+'%';
  // End a full-height WILD pulse with the first lift, even while its own
  // reel is waiting. Keep its host and position tied to the original reel.
  const hero=entry.symbol==='hero',releaseProgress=hero?spinRelease:reelRelease;
  if(entry.arts&&releaseProgress!==entry.releaseProgress){
   const eased=releaseProgress*releaseProgress*(3-2*releaseProgress);
   for(const {art,scale} of entry.arts)art.style.scale=1+(scale-1)*(1-eased);
   entry.releaseProgress=releaseProgress;
  }
  const arts=entry.arts?.map(({art})=>art)||[entry.display.querySelector('.single-wild,.layered-bonus')];
  if(arts.every(art=>{const box=art.getBoundingClientRect();return box.top>=bounds.bottom||box.bottom<=bounds.top;})){
   if(entry.symbol==='wild'||entry.symbol==='bonus')trace(entry.symbol==='wild'?'WILD_ROLLOUT_END':'BONUS_ROLLOUT_END',{source:entry.key,outsideReel:true});
   entry.display.remove();continue;
  }
  if(moving||(hero&&spinRelease>0))delete entry.display.dataset.rolloutWaiting;
  if(!entry.display.hasAttribute('data-rollout-waiting'))clipSymbolToReel(entry.display,reel,hero&&resting.reelStops?entry.source.closest('.reel-segment'):null);
 }
}
// Only BONUS on both reels 2 and 3 can anticipate the remaining legal BONUS reel (4).
const anticipationGate=result.mode==='base'&&[1,2].every(c=>result.initialBoard[c].some(x=>x.id==='bonus'))?3:null;
function remainingListeningTravel(col,targetCol){
 // The focused legal BONUS reel finishes last, at the shared anticipation deadline.
 return Math.max(0,BONUS_ANTICIPATION_DURATION_MS-(performance.now()-anticipationStartedAt)-(col-targetCol)*345-90);
}
function resumeListeningFromQuickStop(plan,col,targetCol,reserve=false){
 if(plan.anticipationReserved&&!reserve){
  const motion=plan.listeningMotion;motion.travel=remainingListeningTravel(col,targetCol);motion.from=Number(plan.tape.dataset.position);motion.elapsed=0;
  motion.derivative=Math.max(0,Math.min(2.8,(plan.lastVelocity||0)*motion.travel/Math.max(.0001,motion.target+motion.overshoot-motion.from)));
  plan.anticipationReserved=false;
  trace('QUICK_STOP_TO_ANTICIPATION',{col,targetCol,travel:motion.travel,visibleDrift:0,visibleNodesRetained:true,distance:motion.target-motion.from,reservedBeforeTrigger:true});return;
 }
 const {reel,tape}=plan,frame=reel.getBoundingClientRect(),position=Number(tape.dataset.position);
 const visible=[...tape.children].find(segment=>segment.dataset.segment!=='sink-buffer'&&segment.getBoundingClientRect().bottom>frame.top+.5);
 const carried=[...tape.querySelectorAll('.cell')].map(node=>({node,top:node.getBoundingClientRect().top})).filter(({node})=>{const box=node.getBoundingClientRect();return box.bottom>frame.top+.5&&box.top<frame.bottom-.5;});
 const fullTravel=reserve?(2000+(col-targetCol)*345)*pace:remainingListeningTravel(col,targetCol),travel=fullTravel+(reserve?440:0);plan.listeningDuration=fullTravel;
 const count=Math.max(2,Math.ceil(plan.velocity/plan.height*travel/1000)),fragment=document.createDocumentFragment();
 const next=document.createElement('div');next.className='reel-segment landing-segment';next.dataset.segment='landing';next.style.height='100%';next.innerHTML=columnMarkup(result.initialBoard[col],col,result.reelStops?.[col]);fragment.append(next);
 for(let n=1;n<count;n++){const segment=document.createElement('div');segment.className='reel-segment';segment.dataset.segment='anticipation-transit';segment.style.height='100%';segment.innerHTML=columnMarkup(Array.from({length:E.ROWS[col]},()=>E.cell(E.NORMAL[Math.floor(r()*E.NORMAL.length)])),col);fragment.append(segment);}
 plan.landing.classList.remove('landing-segment');plan.landing.dataset.segment='anticipation-carry';
 tape.insertBefore(fragment,visible);plan.landing=next;mountStableWinDisplays(next,col,result);
 const from=position-count;tape.style.transform=`translateY(${from*100}%)`;tape.dataset.position=from;tape.dataset.offset=from*plan.height;
 const target=from-(next.getBoundingClientRect().top-frame.top)/frame.height,overshoot=.7/E.ROWS[col];
 // Existing in-flow segments supply the buffer above the new landing.
 // Preserve the original absolute buffer only at the unoccupied tape head.
 const sink=tape.querySelector('[data-segment="sink-buffer"]');if(sink)sink.style.top='-100%';
 prepareReboundBuffer(plan,col);
 const derivative=Math.max(0,Math.min(2.8,(plan.lastVelocity||0)*travel/Math.max(.0001,target+overshoot-from)));
 plan.quickStop=null;plan.listeningMotion={from,target,overshoot,travel,rebound:90,elapsed:0,derivative,settling:false};plan.extended=true;
 const visibleDrift=Math.max(0,...carried.map(({node,top})=>Math.abs(node.getBoundingClientRect().top-top)));
 plan.anticipationReserved=reserve;
 trace(reserve?'QUICK_STOP_ANTICIPATION_RESERVED':'QUICK_STOP_TO_ANTICIPATION',{col,targetCol,travel,visibleDrift,visibleNodesRetained:carried.every(({node})=>node.isConnected),distance:target-from});
}
function extendRollingReel(col){
 const plan=plans[col];if(skip||!plan||plan.quickStop||plan.extended||plan.reel.dataset.phase!=='rolling')return;
 if(['holding','settling','stopped'].includes(plan.tape.dataset.motionStage))return;
 const count=Math.ceil(plan.velocity*2/plan.height),distance=plan.velocity*2,extraMs=2000;
 const extra=Array.from({length:count},(_,n)=>{const colData=n===count-1?result.initialBoard[col]:Array.from({length:E.ROWS[col]},()=>E.cell(E.NORMAL[Math.floor(r()*E.NORMAL.length)]));return `<div class="reel-segment" data-segment="anticipation-transit" data-height-scale="${n===0?(distance-(count-1)*plan.height)/plan.height:1}" style="height:${100*(n===0?(distance-(count-1)*plan.height)/plan.height:1)}%">${columnMarkup(colData,col,n===count-1?result.reelStops?.[col]:null)}</div>`;}).join('');
 plan.landing.insertAdjacentHTML('afterend',extra);plan.distance+=distance;plan.k.cruise+=extraMs;plan.total+=extraMs;plan.extended=true;
 // Added segments and the equal tape offset preserve the visible strip and its speed.
 const position=Number(plan.tape.dataset.position)-distance/plan.height;
 plan.tape.style.transform=`translateY(${position*100}%)`;plan.tape.dataset.position=position;
 plan.tape.dataset.offset=position*plan.height;
 trace('REEL_ANTICIPATION_EXTENDED',{col,milliseconds:extraMs,velocity:plan.velocity});
}
function showAnticipationOverlay(reel){
 document.querySelector('.anticipation-overlay')?.remove();
 const layer=document.createElement('div');layer.className='anticipation-overlay';layer.setAttribute('aria-hidden','true');layer.innerHTML=anticipationMarkup();document.querySelector('.reel-frame').append(layer);syncAnticipationOverlay();
}
function anticipationMarkup(){
 const sparks=Array.from({length:80},(_,n)=>`<i class="anticipation-spark" style="--spark-x:${(n%2?100:0)+((n*13)%37)-24}%;--spark-y:${(n*23)%119-9}%;--spark-drift:${(n%5-2)*.35}cqw;--spark-size:${.38+(n%3)*.12}cqw;--spark-delay:${-n*.19}s;--spark-time:${1.6+(n%7)*.19}s"></i>`).join('');
 const streaks=Array.from({length:18},(_,n)=>`<i class="anticipation-streak" style="--streak-x:${(n%2?100:0)+((n*7)%23)-11}%;--streak-length:${4+n%5*1.5}cqw;--streak-delay:${-n*.071}s;--streak-time:${.32+(n%4)*.07}s"></i>`).join('');
 return `<span class="reel-anticipation-fx" aria-hidden="true"><span class="anticipation-blue-stream left"></span><span class="anticipation-blue-stream right"></span>${streaks}${sparks}</span>`;
}
function endReelFocus(){for(const reel of $('reels').querySelectorAll('.anticipation-reel')){reel.classList.remove('anticipation-reel');document.querySelector('.anticipation-overlay')?.remove();}}
function syncBonusCells(){for(const cell of seenBonuses)setBonusFloat(cell,true);}
function bonusStopped(cell,col){
 seenBonuses.push(cell);
 if(seenBonuses.length===2&&anticipationGate===3&&col===2&&[1,2].every(c=>seenBonuses.some(cell=>+cell.dataset.col===c))){
  const pair=seenBonuses.slice(),targets=pair.map(x=>[+x.dataset.col,+x.dataset.row]),flashMs=matchMedia('(prefers-reduced-motion: reduce)').matches?200:440;
  const target=[1,2,3].find(c=>c>col&&plans[c]?.reel.dataset.phase==='rolling'&&(!synchronous||skip||!['holding','settling','quick-rebound','stopped'].includes(plans[c].tape.dataset.motionStage)));
  const resumeQuick=target!==undefined&&(skip||plans.some(plan=>plan?.quickStop));
  // Reel focus starts immediately; crystal orbit waits for the pair flash.
  if(target!==undefined){listening=true;anticipationStartedAt=performance.now();if(resumeQuick)skip=false;for(let c=target;c<5;c++){const plan=plans[c];if(plan?.reel.dataset.phase==='rolling'&&!plan.anticipationReserved)resumeListeningFromQuickStop(plan,c,target);}}
  for(const source of pair){source.classList.remove('bonus-anticipating');source.classList.add('bonus-pair-flash');}syncBonusCells();
  trace('BONUS_PAIR_FLASH',{targets,duration:flashMs});
  if(target!==undefined&&plans[target].reel.dataset.phase==='rolling'){
   const reel=plans[target].reel;reel.classList.add('anticipation-reel');showAnticipationOverlay(reel);
   trace('BONUS_ANTICIPATION_START',{targetCol:target,resumedFromQuickStop:resumeQuick,duration:BONUS_ANTICIPATION_DURATION_MS});if(!gameAudio)beep(740,.12,'triangle');
  }

  bonusLandings.push(new Promise(resolve=>setTimeout(resolve,flashMs)).then(()=>{
   for(const source of pair)source.classList.remove('bonus-pair-flash');
   trace('BONUS_PAIR_FLASH_END',{targets,cancelled:triggered});
   if(triggered){syncBonusCells();return;}
   for(const source of pair)source.classList.add('bonus-anticipating');syncBonusCells();trace('BONUS_LISTEN_EFFECT_START',{targets});
   if(target!==undefined&&plans[target].reel.dataset.phase==='rolling'){
    if(resumeQuick)for(let c=target;c<5;c++){const plan=plans[c];if(plan?.reel.dataset.phase==='rolling'&&plan.anticipationReserved&&plan.listeningMotion)resumeListeningFromQuickStop(plan,c,target);}
   }
  }));
 }
 if(seenBonuses.length===3&&!triggered){
  triggered=true;endReelFocus();for(const source of seenBonuses){source.classList.remove('bonus-anticipating','bonus-pair-flash');source.classList.add('bonus-trigger-flash');}syncBonusCells();
  trace('BONUS_TRIGGER_FLASH',{targets:seenBonuses.map(x=>[+x.dataset.col,+x.dataset.row])});if(!gameAudio)beep(1040,.2,'triangle');
  bonusLandings.push(wait(520,160).then(()=>{for(const source of seenBonuses){source.classList.remove('bonus-trigger-flash');setBonusFloat(source,true);}}));
 }
}

const tasks=[...document.querySelectorAll('.reel')].map(async(reel,c)=>{const height=reel.clientHeight,segments=[{col:result.initialBoard[c],stop:result.reelStops?.[c],kind:'landing'}];
const transitCount=Math.round((22.39*(1.70625+c*.165)-.7)/E.ROWS[c])-1;for(let n=1;n<=transitCount;n++){const stripWindow=result.stripMode?E.stripWindow(result.stripMode,c,result.reelStops[c].stopIndex+n*E.ROWS[c]):null,filler=stripWindow?stripWindow.col:Array.from({length:E.ROWS[c]},()=>E.cell(E.NORMAL[Math.floor(r()*E.NORMAL.length)])),continuation=!stripWindow&&n===1&&result.reelStops?.[c]?.hero?presentationNeighbor(null,c,result.reelStops[c],result.initialBoard[c],E.ROWS[c],filler):null;segments.push({col:continuation?.col||filler,stop:continuation?.stop||stripWindow?.stop,kind:'transit'});}
const previousStop=resting.reelStops?.[c];
const lift=previousStop?.hero?presentationNeighbor(resting.stripMode,c,previousStop,previous[c],E.ROWS[c]):null;
segments.push({col:previous[c],stop:previousStop,kind:'previous'});const startOffset=-(segments.length-1)*height;
const base=baseReelTiming(c),k=base.k,bonusExtra=c===2?bonusSpinDelay:0,delay=base.delay+(c>2?bonusSpinDelay:0);
k.cruise+=bonusExtra;
const duration=base.duration+bonusExtra,total=delay+duration,scheduledStop=base.scheduledStop===null?null:base.scheduledStop+(c>=2?bonusSpinDelay:0),approach=level===2?210:200+c*20,stopAt=scheduledStop===null?null:scheduledStop-approach-90;
trace('REEL_TIMING_PLAN',{col:c,start:delay*pace,stop:scheduledStop??total*pace,level,cruise:k.cruise*pace});
if(bonusExtra)trace('REEL_BONUS_SPIN_EXTENDED',{col:c,triggerCol:1,multiplier:BONUS_SECOND_THIRD_SPIN_MULTIPLIER,milliseconds:bonusExtra*pace,baseSpinDuration:((thirdBase.scheduledStop??thirdBase.delay+thirdBase.duration)-thirdBase.delay)*pace});
if(c>2&&bonusSpinDelay)trace('REEL_BONUS_START_DELAYED',{col:c,triggerCol:1,milliseconds:bonusSpinDelay*pace});
reel.dataset.phase='rolling';reel.innerHTML=`<div class="motion-tape" style="transform:translateY(${startOffset/height*100}%)">${segments.map(seg=>`<div class="reel-segment ${seg.kind==='landing'?'landing-segment':''}" data-segment="${seg.kind}" style="height:100%">${columnMarkup(seg.col,c,seg.stop,seg.kind==='previous')}</div>`).join('')}<div class="reel-segment" data-segment="lift-buffer" style="height:100%">${columnMarkup(lift?.col||previous[c],c,lift?.stop,true)}</div></div><div class="reel-border">${uiArt('column-frame')}</div>`;
const tape=reel.firstElementChild,landing=tape.firstElementChild;const sinkWindow=presentationNeighbor(result.stripMode,c,result.reelStops?.[c],result.initialBoard[c],-E.ROWS[c]);tape.insertAdjacentHTML('beforeend',`<div class="reel-segment" data-segment="sink-buffer" style="position:absolute;top:-100%;height:100%;width:100%">${columnMarkup(sinkWindow?.col||result.initialBoard[c],c,sinkWindow?.stop)}</div>`);trace('REEL_START',{col:c,startOffset,stop:result.reelStops?.[c]});
tape.dataset.offset=startOffset;tape.dataset.position=startOffset/height;bindOutgoingSymbols(c,reel);mountStableWinDisplays(landing,c,result);
const previousSegment=tape.querySelector('[data-segment="previous"]');
const muted=[...mutedSymbols[c].map(selector=>previousSegment.querySelector(selector)).filter(Boolean),
 ...outgoingSymbols.filter(entry=>entry.source?.closest('.reel')===reel&&entry.display.classList.contains('win-muted')).map(entry=>entry.display)];
for(const symbol of muted){symbol.classList.add('win-muted');symbol.dataset.rolloutMuted='';}
const distance=(segments.length-1)*height,rowHeight=height/E.ROWS[c],velocity=(distance+.7*rowHeight)/(k.accel/2000+k.cruise/1000+k.brake/1000);
const plan=plans[c]={reel,tape,landing,height,distance,k,delay,total,velocity,extended:false,stop:result.reelStops?.[c],stripMode:result.stripMode,finalColumn:result.initialBoard[c]};trace('REEL_TRAVEL_SPEED',{col:c,level,rowsPerSecond:velocity/rowHeight/pace});
let lastStage='',landedAt;
const impact=elixirs?.prepareImpact(plan.landing);
const stopFrame=await new Promise(resolve=>{let elapsed=0,last=null,time=0,releaseStarted=null;
 function tick(now){
  // Time spent preparing the tape belongs to setup. Start the lift on its first frame.
  const dt=last===null?0:Math.min(now-last,80);elapsed+=dt;last=now;
  if(reel.clientHeight!==plan.height){const ratio=reel.clientHeight/plan.height;plan.distance*=ratio;plan.velocity*=ratio;plan.height=reel.clientHeight;}
  let previous=Number(tape.dataset.position);
  let position,stage,done;
  if((skip||(level>0&&stopAt!==null&&elapsed>=stopAt))&&anticipationGate!==null&&c>=anticipationGate&&!listening){
   const first=!plan.anticipationReserved;if(first){resumeListeningFromQuickStop(plan,c,anticipationGate,true);previous=Number(tape.dataset.position);}
   ({position,stage,done}=quickStopMotion(plan.listeningMotion,first?0:dt));stage='awaiting-anticipation';done=false;
  }else if(plan.listeningMotion&&!skip){
   ({position,stage,done}=quickStopMotion(plan.listeningMotion,dt));stage=stage==='quick-approach'?'anticipation-cruise':stage==='quick-rebound'?'anticipation-rebound':stage;
  }else if(skip){
   if(!plan.quickStop){plan.listeningMotion=null;plan.anticipationReserved=false;beginQuickStop(plan,c);({position,stage,done}=quickStopMotion(plan.quickStop,0));}
   else ({position,stage,done}=quickStopMotion(plan.quickStop,dt));
  }else if(plan.quickStop){
   ({position,stage,done}=quickStopMotion(plan.quickStop,dt));
  }else if(stopAt!==null&&!plan.extended&&elapsed>=stopAt){
   beginQuickStop(plan,c,{travel:approach,overshootRows:level===1?.7:.07,source:level===1?'short-cruise':'speed-2'});
   ({position,stage,done}=quickStopMotion(plan.quickStop,elapsed-stopAt));
  }else{
   time=Math.min(plan.total,elapsed/pace);const motion=reelMotion(time-delay,plan.distance,reel.clientHeight/E.ROWS[c],plan.k);
   position=motion.offset/plan.height;stage=motion.stage;done=time===plan.total;
  }
  if(releaseStarted===null&&stage!=='waiting')releaseStarted=elapsed;
  const release=releaseStarted===null?0:Math.min(1,(elapsed-releaseStarted)/(pace*k.lift));
  if(!tape.hasAttribute('data-motion-started')&&Math.abs(position-previous)>1e-6){
   tape.dataset.motionStarted='';
   reelFrame.classList.remove('rollout-waiting');
   for(const symbol of muted)symbol.classList.remove('win-muted');
  }
  tape.style.transform=`translateY(${position*100}%)`;tape.dataset.offset=position*plan.height;tape.dataset.position=position;tape.dataset.motionStage=stage;syncOutgoingSymbols(c,release,Math.min(1,elapsed/(pace*k.lift)));syncChestWinDisplays(c);syncHeroDisplays(c);
  plan.lastVelocity=(position-previous)/Math.max(1,dt);
  if(stage!==lastStage){trace('REEL_MOTION_STAGE',{col:c,stage});lastStage=stage;}
  if(impact){
   if(done)impact(ElixirMotion.impactMs);
   else if(stage==='holding'||stage==='settling')impact((time-plan.total+k.hold+k.settle)*pace);
   else if(stage==='quick-rebound')impact(plan.quickStop.elapsed-plan.quickStop.travel);
  }
  if(done){
   // The reel can reach alignment between frames. Carry that fraction into the free arc.
   const quick=plan.quickStop;
   const overrun=quick?quick.elapsed-quick.travel-quick.rebound:elapsed-plan.total*pace;
   landedAt=now-Math.min(dt,Math.max(0,overrun));
   resolve(now);
  }else requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
});
if(reel.classList.contains('anticipation-reel')){reel.classList.remove('anticipation-reel');document.querySelector('.anticipation-overlay')?.remove();}reel.dataset.phase='landed';syncChestWinDisplays(c);reel.dataset.stopSignature=JSON.stringify(result.initialBoard[c]);trace('REEL_STOP',{col:c,signature:reel.dataset.stopSignature,offset:Number(tape.dataset.offset)||0});if(++stopped===E.ROWS.length){trace('ALL_REELS_STOPPED');onStopped();}if(!gameAudio)beep(330+c*80,.07);
// Retain all tape nodes. No hidden board is revealed or re-created at the stop boundary.
plan.landing.dataset.landed='1';
for(const bottle of plan.landing.querySelectorAll('.holy-elixir')){
 elixirs?.land(bottle,c,landedAt,stopFrame);
 trace('ELIXIR_LANDED',{col:c,row:+bottle.closest('.cell').dataset.row,amount:+bottle.dataset.add});
}
for(const cell of plan.landing.querySelectorAll('.cell[data-symbol="bonus"]')){
 cell.classList.add('bonus-arrival');setBonusFloat(cell,true);trace('BONUS_ARRIVAL_START',{col:c,row:+cell.dataset.row,order:seenBonuses.length+1});bonusStopped(cell,c);
 bonusLandings.push((async()=>{
  await wait(80,40);cell.classList.add('bonus-landing');setBonusFloat(cell,true);trace('BONUS_RING_WOBBLE_START',{col:c,row:+cell.dataset.row});
  await wait(180,50);cell.classList.remove('bonus-arrival');setBonusFloat(cell,true);trace('BONUS_ARRIVAL_END',{col:c,row:+cell.dataset.row});
  await wait(440,50);cell.classList.remove('bonus-landing');setBonusFloat(cell,true);trace('BONUS_RING_WOBBLE_END',{col:c,row:+cell.dataset.row});
 })());
}});await Promise.all(tasks);await Promise.all(bonusLandings);endReelFocus();const keepBonusFloats=result.bonusTriggered||result.orderedEvents.some(ev=>ev.type==='BONUS_TO_WILD');for(const cell of seenBonuses){cell.classList.remove('bonus-pair-flash','bonus-trigger-flash');if(result.bonusTriggered||!keepBonusFloats)cell.classList.remove('bonus-anticipating');setBonusFloat(cell,true);}if(listening)trace('BONUS_ANTICIPATION_END',{triggered});activeVisual=E.clone(result.initialBoard);phase('landed');if(holdLanding&&(result.roundWin>0||result.bonusTriggered||result.extraSpins))await wait(s.burst?70:180,70);}
function activeCell(c,j){return symbolLayout.activeCell(c,j);}
// A continuous portal stays mounted while the crystal's cell becomes WILD.
function portalTransitionMarkup(){return '<canvas class="portal-v15-plane portal-v15-back" width="256" height="256"></canvas><img class="portal-v15-wild" alt="" src="'+SPECIAL_ART.wild+'"><canvas class="portal-v15-plane portal-v15-front" width="256" height="256"></canvas>';}
function syncPortalTransitions(){
 const frame=document.querySelector('.reel-frame'),bounds=frame.getBoundingClientRect();
 for(const effect of frame.querySelectorAll('.portal-transition')){const [c,j]=effect.dataset.portalSource.split('-').map(Number),source=activeCell(c,j);if(!source)continue;const box=source.getBoundingClientRect();Object.assign(effect.style,{...overlayBoxStyle(box,frame)});effect.style.setProperty('--portal-cell-px',box.width+'px');}
}
let portalPositionFrame=0;
function updatePortalTransitionPositions(){
 portalPositionFrame=0;if(!document.querySelector('.portal-transition'))return;syncPortalTransitions();portalPositionFrame=requestAnimationFrame(updatePortalTransitionPositions);
}
function createPortalTransition(c,j,timing){
 const effect=document.createElement('div');effect.className='portal-transition portal-v15';effect.dataset.portalSource=c+'-'+j;effect.dataset.stage='charge';effect.setAttribute('aria-hidden','true');effect.innerHTML=portalTransitionMarkup();effect.style.setProperty('--portal-order',String(symbolPriority(c,j)));for(const [stage,ms] of Object.entries(timing))effect.style.setProperty('--portal-'+stage+'-ms',ms+'ms');symbolOverflowRoot().append(effect);syncPortalTransitions();if(!portalPositionFrame)portalPositionFrame=requestAnimationFrame(updatePortalTransitionPositions);return effect;
}
async function transformBonus(ev){
 const targets=ev.targets||[],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const duration=(40000/30)*(reduced?.25:s.burst?.45:effectiveQuick()?.75:1);
 // Keep mounted listening artwork while decoding the shared atlases, then run one synchronized clock.
 const images=await v15PortalImages;
 if(!images)trace('PORTAL_V15_ASSET_ERROR',{targets});
 const portals=targets.map(([c,j])=>createPortalTransition(c,j,{}));
 const smooth=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
 const entries=targets.map(([c,j],i)=>({c,j,portal:portals[i],canvases:[...portals[i].querySelectorAll('canvas')],wild:portals[i].querySelector('.portal-v15-wild'),committed:false}));
 phase('bonus-charge');msg('傳送水晶共鳴','光球旋繞，轉化為 WILD');
 trace('BONUS_EFFECT_START',{targets,version:'v15',duration});
 for(const {c,j} of entries){const cell=activeCell(c,j);cell?.classList.add('portal-v15-source');setBonusFloat(cell,true);}
 let revealed=false,lastFrame=-1;
 function render(progress){
  const seconds=Math.min(39/30,progress*40/30),t=seconds<=.6?seconds:.6+(seconds-.6)/1.75,frame=Math.min(39,Math.floor(seconds*30));
  const pop=.14+1.04*smooth(.60,.77,t)-.18*smooth(.77,.86,t),radius=.12+1.60*smooth(.60,.77,t),aperture=Math.min(.74,Math.max(0,(radius-.025)/(1.6*pop)));
  if(!revealed&&t>=.60){revealed=true;phase('bonus-flash');trace('PORTAL_VFX_BURST',{targets,version:'v15',frame});trace('BONUS_FLASH',{targets});}
  for(const entry of entries){
   const {c,j,portal,wild,canvases}=entry;portal.dataset.frame=frame;portal.dataset.stage=t<.60?'charge':t<.62?'flash':'reveal';
   if(frame!==lastFrame)for(let side=0;side<2;side++){
    const ctx=canvases[side].getContext('2d');ctx.clearRect(0,0,256,256);
    if(images&&!reduced)ctx.drawImage(images[side],frame%8*256,Math.floor(frame/8)*256,256,256,0,0,256,256);
   }
   wild.style.visibility=t>=.60?'visible':'hidden';wild.style.scale=reduced?'1':String(pop);wild.style.clipPath=reduced?'none':'circle('+aperture*100+'% at 50% 50%)';
   if(!entry.committed&&t>=.62){
    entry.committed=true;const old=activeCell(c,j),before=E.clone(activeVisual[c][j]),after=E.clone(ev.board[c][j]);
    const listening=!!old?.classList.contains('bonus-anticipating');
    if(old){setBonusFloat(old,false);old.outerHTML=cellMarkup(after,c,j);activeCell(c,j)?.classList.add('portal-v15-hidden-wild','portal-v15-stable-wild');}
    activeVisual[c][j]=after;trace('CELL_TRANSFORM',{event:ev.type,col:c,row:j,before,after});trace('PORTAL_V15_CRYSTAL_GONE',{col:c,row:j,listeningRetainedUntilSwap:listening,frame});
   }
  }
  if(lastFrame!==frame)trace('PORTAL_V15_FRAME',{frame});lastFrame=frame;
 }
 try{
  render(0);await new Promise(resolve=>{const start=performance.now();function tick(now){const progress=Math.min(1,(now-start)/duration);render(progress);if(progress<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
  render(1);trace('PORTAL_VFX_REVEAL',{targets,version:'v15'});
 }finally{
  for(const {c,j,portal,wild,committed} of entries){
   const cell=activeCell(c,j),placeholder=cell?.querySelector(':scope>.single-wild');
   // Retire every single WILD in its reveal host, regardless of reel or win.
   if(committed&&placeholder){
    const before=wild.getBoundingClientRect();
    for(const canvas of portal.querySelectorAll('canvas'))canvas.remove();
    retainWildDisplay(cell,portal,wild);syncRetainedWildDisplays();
    const after=wild.getBoundingClientRect();trace('PORTAL_WILD_ART_TRANSFER',{col:c,row:j,retainedImage:true,retainedContainer:true,centerDeltaX:after.x+after.width/2-before.x-before.width/2,centerDeltaY:after.y+after.height/2-before.y-before.height/2,widthDelta:after.width-before.width,heightDelta:after.height-before.height});
    continue;
   }else cell?.classList.remove('portal-v15-hidden-wild','portal-v15-source','bonus-anticipating');
   portal.remove();
  }
 }
 trace('PORTAL_VFX_END',{targets,version:'v15'});phase('skills');
}
const warriorSplitDisplays=new Map();
function syncWarriorSplitDisplays(){for(const {entries} of warriorSplitDisplays.values())for(const {source,node} of entries){
 if(!source.isConnected){node.remove();continue;}
  symbolLayout.place(node,source);
 for(const state of ['hit','win-muted'])node.classList.toggle(state,source.classList.contains(state));
}}
const warriorMagicRuns=new Map();
function clearWarriorMagic(){for(const run of warriorMagicRuns.values())run.dispose();warriorMagicRuns.clear();}
function prepareWarriorEffect(col,targets,roundId){
 warriorMagicRuns.get(col)?.dispose();
 const quick=effectiveQuick(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const options={targets,cellFor:activeCell,summonMs:quick?300:600,reduced};
 const seed=[...(roundId+'|warrior|'+col)].reduce((n,ch)=>Math.imul(n^ch.charCodeAt(0),16777619)>>>0,2166136261);
 const run=WarriorGlassFX.prepareMagic({...options,seed,onEvent:stage=>trace('WARRIOR_'+stage.toUpperCase(),{col,targets})});
 warriorMagicRuns.set(col,run);
 trace('WARRIOR_MAGIC_SUMMON_START',{col,targets});
}
function dimWarriorSplitNeighbors(root,targets,delay,duration){
 const targetKeys=new Set(targets.map(target=>target.join('-'))),animations=[];
 const cells=root.querySelectorAll('.landing-segment .cell[data-hero=""],.symbol-overflow-layer .cell,.warrior-split-display');
 for(const cell of cells){
  const {col,row,bonusSource,floatSource}=cell.dataset,key=bonusSource||floatSource||col+'-'+row;
  if(targetKeys.has(key))continue;
  const [c,j]=key.split('-').map(Number);
  if(!targets.some(([targetCol,targetRow])=>Math.abs(c-targetCol)<=1&&Math.abs(j-targetRow+(E.ROWS[targetCol]-E.ROWS[c])/2)<=1))continue;
  for(const art of cell.querySelectorAll(':scope>:is(.asset,.special,.glyph)')){
   if(getComputedStyle(art).visibility==='hidden')continue;
   animations.push(art.animate([
    {filter:'brightness(1)'},
    {filter:'brightness(.78)',offset:.12},
    {filter:'brightness(.78)',offset:.82},
    {filter:'brightness(1)'}
   ],{id:'warrior-split-neighbor',delay,duration,composite:'add'}));
  }
 }
 return animations;
}
// Split and locked symbols share the rise and return, with separate peak holds.
function skillSymbolTiming(hold){
 const quick=effectiveQuick(),rise=quick?symbolPresentation.quickRise:symbolPresentation.rise;
 return {rise,hold,duration:rise+hold+(quick?symbolPresentation.quickReturnMs:symbolPresentation.returnMs)};
}
function activateWild(hero,flash){
 const display=heroDisplays.get(hero)?.display||hero;
 if(flash>80 && window.WildActivationFX?.play(display,flash))return;
 // Preserve the low-motion and missing-art fallback on the existing display.
 hero?.style.setProperty('--warrior-vfx-ms',flash+'ms');hero?.classList.add('warrior-skill-flash');
}
async function splitWarrior(ev){
 const magic=warriorMagicRuns.get(ev.col),targets=ev.targets||[],hero=$('reels').querySelector(`[data-reel="${ev.col}"] .landing-segment .hero-reel`),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const duration=(normal,fast)=>reduced?80:effectiveQuick()?fast:normal,flash=duration(320,180),strike=duration(800,480);
 const splitDelay=75,{rise:splitRise,hold:splitPeakHold,duration:split}=skillSymbolTiming(symbolPresentation.splitHold);
 const splitFlights=[],peakAccents=[],shakeNodes=[...(magic?.nodes||[])],root=document.querySelector('.game');let flightObserver,disposeGlints,disposeBurst,retained=false;
 const clearFlights=(force=false,keepDisplays=false)=>{if(retained&&!force)return;flightObserver?.disconnect();window.removeEventListener('resize',syncFlights);for(const {source,node} of splitFlights){source.classList.remove('warrior-split-source');if(!keepDisplays)node.remove();}};
 const syncFlights=()=>{for(const {source,node} of splitFlights)if(source.isConnected&&node.isConnected)symbolLayout.place(node,source);};
 $('skill-flash').textContent='戰士分裂 · '+targets.length+' 格';$('skill-flash').hidden=true;
 try{
  phase('warrior-activate');activateWild(hero,flash);
  // The reference shout leads the first swing by 143 ms. Both the flash and
  // the sigil hold gate the swing, even when another hero has delayed this turn.
  const holdMs=300,leadMs=Math.min(143,flash);
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  trace('WARRIOR_WILD_FLASH_START',{col:ev.col,targets});msg('戰士分裂','戰士蓄力 · 即將斬擊目標');
  // Use elapsed time for both portions of the unskippable flash. Counting
  // 20 ms ticks here lets a busy frame stretch the gap after the voice.
  if(flash>leadMs)await delay(flash-leadMs);
  const shout=targets.length&&gameAudio?Promise.resolve(magic?.hold(holdMs-leadMs))
   .then(()=>trace('WARRIOR_SHOUT',{col:ev.col})):null;
  await delay(leadMs);
  hero?.classList.remove('warrior-skill-flash');trace('WARRIOR_WILD_FLASH_END',{col:ev.col});
  if(!targets.length){trace('WARRIOR_SPLIT_END',{col:ev.col,targets});return;}
  if(magic){const hold='WARRIOR_MAGIC_HOLD_';trace(hold+'START',{col:ev.col,duration:holdMs});await magic.hold(holdMs);trace(hold+'END',{col:ev.col,duration:holdMs});}
  await shout;
  phase('targeting');trace('TARGETS_MARKED',{event:ev.type,targets,before:E.clone(activeVisual)});
  for(const [c,j] of targets)activeCell(c,j)?.classList.add('target');
  let splitDone=Promise.resolve(),transformed=false;
  // Only multiplicity changes here. A previous mage cast may have changed the ID.
  const commitSplit=()=>{if(transformed)return;transformed=true;trace('WARRIOR_STRIKE_HIT',{col:ev.col,targets});phase('transform');
   for(const [c,j] of targets){const before=E.clone(activeVisual[c][j]),after={...before,m:ev.board[c][j].m},old=activeCell(c,j),original=old?.querySelector(':scope>.asset')?.getBoundingClientRect();if(old){old.outerHTML=cellMarkup(after,c,j);const cell=activeCell(c,j);
     if(!reduced&&original){const node=cell.cloneNode(true);node.classList.add('warrior-split-flight');node.setAttribute('aria-hidden','true');node.style.borderBottomWidth=getComputedStyle(cell).borderBottomWidth;node.style.zIndex=String(1000+symbolPriority(c,j));symbolOverflowRoot().append(node);splitFlights.push({source:cell,node,original});cell.classList.add('warrior-split-source');}
   }activeVisual[c][j]=after;trace('CELL_TRANSFORM',{event:ev.type,col:c,row:j,before,after});}
    // Converting a winning symbol may have retained its old display host.
    // Retire disconnected hosts in the same commit before showing split art.
    syncWarriorSplitDisplays();syncChestWinDisplays();syncFlights();
   const animations=[],glintSources=[];
   const peakDelay=splitDelay+splitRise,peakStart=splitRise/split,peakEnd=(splitRise+splitPeakHold)/split;
   const splitPositions=new Set(splitFlights.map(({source})=>source.dataset.col+'-'+source.dataset.row));
   for(const {source,node,original} of splitFlights){
    const col=source.dataset.col,row=Number(source.dataset.row);
    let firstRow=row,lastRow=row;
    while(splitPositions.has(col+'-'+(firstRow-1)))firstRow--;
    while(splitPositions.has(col+'-'+(lastRow+1)))lastRow++;
    // Spread only contiguous split groups, keeping the middle of each run in place.
    const groupOffset=(row-(firstRow+lastRow)/2)*symbolLayout.rect(node).height*.28;
    for(const [index,art] of node.querySelectorAll(':scope>.asset').entries()){
     const bounds=art.getBoundingClientRect();
     const startOffset=(original.top+original.height/2-bounds.top-bounds.height/2)/bounds.height*35;
     const pairOffset=index===0?-26:26;
     const peakOffset=pairOffset+100*groupOffset/art.offsetHeight;
      const peak={translate:`0 ${peakOffset}%`,scale:symbolPresentation.splitPeak};
     const motion=art.animate([
      {translate:`0 ${startOffset}%`,scale:1,easing:'ease-out'},
      {...peak,offset:peakStart},
      {...peak,offset:peakEnd,easing:'ease-out'},
      {translate:'0 0',scale:1}
     ],{delay:splitDelay,duration:split,fill:'backwards'});
     animations.push(motion);
     glintSources.push({art,motion,lower:index>0});
     peakAccents.push(art.animate([
      {filter:'drop-shadow(0 0 .11cqw #ffdf9c) drop-shadow(0 0 .26cqw #ffac526e)'},
      {filter:'drop-shadow(0 0 .11cqw #ffdf9c00) drop-shadow(0 0 .26cqw #ffac5200)'}
     ],{id:'warrior-split-outline',delay:peakDelay,duration:75,easing:'ease-out',composite:'add'}));
    }
   }
   let splitSoundPending=true;
   if(splitFlights.length){
    disposeBurst=window.SymbolBurstFX?.play({root,entries:glintSources.map(({art})=>({node:art})),color:'red',duration:100,clock:()=>Number(glintSources[0].motion.currentTime??0)-splitDelay-Math.max(0,splitRise-60),onEvent:(stage,data)=>trace('WARRIOR_RING_'+stage.toUpperCase(),{col:ev.col,targets,...data})});
    peakAccents.push(...dimWarriorSplitNeighbors(root,targets,peakDelay,splitPeakHold));
    disposeGlints=WarriorSlashFX.playSplitGlints(root,glintSources,peakDelay,()=>{
     splitSoundPending=false;
     trace('WARRIOR_SPLIT_PEAK',{col:ev.col,targets});
    });
    flightObserver=new ResizeObserver(syncFlights);flightObserver.observe(root);
    window.addEventListener('resize',syncFlights,{passive:true});
   }
   splitDone=Promise.allSettled(animations.map(animation=>animation.finished)).then(async()=>{
    if(splitFlights.length){retained=true;for(const {node,source} of splitFlights){
      node.classList.replace('warrior-split-flight','warrior-split-display');
      node.style.zIndex=String(symbolPriority(source.dataset.col,source.dataset.row));
     }
     warriorSplitDisplays.get(ev.col)?.dispose();warriorSplitDisplays.set(ev.col,{entries:splitFlights,dispose:keepDisplays=>clearFlights(true,keepDisplays)});}
    // Reduced motion has no glint. A slow frame can also skip its entire window.
    trace('WARRIOR_SPLIT_ANIMATION_END',{col:ev.col,targets,animations:animations.length,splitSoundPending});
    trace('WARRIOR_POST_SPLIT_HOLD_START',{col:ev.col,duration:500});await new Promise(resolve=>setTimeout(resolve,500));
    trace('WARRIOR_POST_SPLIT_HOLD_END',{col:ev.col,duration:500});
   });
  };
  trace('WARRIOR_STRIKE_START',{col:ev.col,targets,version:'upper-double-slash',duration:strike});
  const firstImpact=({frame=8}={})=>{trace('WARRIOR_FIRST_CUT_IMPACT',{col:ev.col,targets,frame});magic?.crack?.();};
  const secondImpact=({frame=20}={})=>{
   trace('WARRIOR_SECOND_CUT_IMPACT',{col:ev.col,targets,frame});
   const burstMs=(reduced?80:effectiveQuick()?320:420);
   magic?.burst(burstMs);commitSplit();
  };
  const played=await WarriorSlashFX.play({targets,cellFor:activeCell,duration:strike,reduced,shakeNodes,onFirstImpact:firstImpact,onSecondCut:()=>trace('WARRIOR_SECOND_CUT_START',{col:ev.col,targets}),onHit:secondImpact,onShake:stage=>trace('WARRIOR_BOARD_SHAKE_'+stage.toUpperCase(),{col:ev.col,frame:Number(document.querySelector('.warrior-double-slash')?.dataset.frame),magicStage:magic?.nodes[0]?.dataset.warriorStage})});
  if(!played){trace('WARRIOR_STRIKE_ASSET_FALLBACK',{col:ev.col});for(const [c,j] of targets){const cell=activeCell(c,j);cell?.style.setProperty('--warrior-vfx-ms',strike+'ms');cell?.classList.add('warrior-slash');}await wait(strike*8/48,strike*8/48);firstImpact();await wait(strike*12/48,strike*12/48);trace('WARRIOR_SECOND_CUT_START',{col:ev.col,targets});secondImpact();await wait(strike*28/48,strike*28/48);}
  commitSplit();if(magic)await magic.done;trace('WARRIOR_STRIKE_END',{col:ev.col,targets});await splitDone;trace('WARRIOR_SPLIT_END',{col:ev.col,targets});
 }finally{
  disposeGlints?.();disposeBurst?.();
  for(const animation of peakAccents)animation.cancel();
  clearFlights();magic?.dispose();warriorMagicRuns.delete(ev.col);
  hero?.classList.remove('warrior-skill-flash');hero?.style.removeProperty('--warrior-vfx-ms');
  for(const [c,j] of targets){const cell=activeCell(c,j);cell?.classList.remove('target','warrior-slash');cell?.style.removeProperty('--warrior-vfx-ms');}
  $('skill-flash').hidden=true;phase('skills');
 }
}
function mageVisualHost(c,j){const source=activeCell(c,j),stable=chestWinDisplays.get(source);if(stable?.source===source&&stable.display.isConnected)return stable.display;for(const run of warriorSplitDisplays.values()){const entry=run.entries.find(e=>e.source===source&&e.node.isConnected);if(entry)return entry.node;}return source;}
function showLockedMageSymbols(targets,reduced){
 const winners=reduced&&new Set(activeResult.winEntries.flatMap(entry=>entry.positions).map(p=>p.join('-')));
 for(const [col,row] of targets)if(!reduced||winners.has(col+'-'+row))retainOrdinaryWinDisplay(activeCell(col,row));
 syncChestWinDisplays();
 if(reduced)return [];
  const {rise,hold,duration}=skillSymbolTiming(symbolPresentation.lockHold);
 // Grow the entire cell, including a previously split pair. Half-size warrior art peaks at 2.5x.
 const frames=lockScaleFrames({rise,hold,duration});
 return targets.map(([col,row])=>{
  const host=mageVisualHost(col,row);
  // Keep the same raster origin through rest, win and rollout. The host retires with its reel.
  host.style.willChange='scale';
  return host.animate(frames,{id:'mage-symbol-lock',duration});
 });
}
function lockScaleFrames({rise,hold,duration}){
 const peak={scale:symbolPresentation.lockPeak,clipPath:'none'},rest={scale:1,clipPath:'none'};
 return [
  {...rest,easing:'ease-out'},
  {...peak,offset:rise/duration},
  {...peak,offset:(rise+hold)/duration,easing:'ease-out'},
  rest
 ];
}
let mageBackdrop=null,mageBackdropAnimation=null;
function clearMageBackdrop(){mageBackdropAnimation?.cancel();mageBackdropAnimation=null;mageBackdrop?.remove();mageBackdrop=null;}
function dimMageBackdrop(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(!mageBackdrop){mageBackdrop=document.createElement('div');mageBackdrop.className='mage-background-dim';mageBackdrop.setAttribute('aria-hidden','true');Object.assign(mageBackdrop.style,{position:'absolute',inset:'0',zIndex:'-1',background:'#000',opacity:'0',pointerEvents:'none'});document.querySelector('.game').append(mageBackdrop);}
 const from=Number(getComputedStyle(mageBackdrop).opacity);mageBackdropAnimation?.cancel();mageBackdropAnimation=mageBackdrop.animate([{opacity:from},{opacity:.7}],{duration:240,fill:'forwards',easing:'ease-out'});trace('MAGE_BACKGROUND_DIM_START',{opacity:.7,duration:240});
}
function fadeMageBackdrop(){
 if(!mageBackdrop)return;const node=mageBackdrop,from=Number(getComputedStyle(node).opacity);mageBackdropAnimation?.cancel();const animation=node.animate([{opacity:from},{opacity:0}],{duration:240,fill:'forwards',easing:'ease-out'});mageBackdropAnimation=animation;trace('MAGE_BACKGROUND_DIM_FADE',{duration:240});animation.finished.then(()=>{if(mageBackdropAnimation===animation){clearMageBackdrop();trace('MAGE_BACKGROUND_DIM_END');}},()=>{});
}
function showMageShuffle([c,j],id){const host=mageVisualHost(c,j);if(!host||host.classList.contains('warrior-split-flight'))return;const x={...activeVisual[c][j],id};host.innerHTML=symbol(x)+(x.m>1?symbol(x):'');host.dataset.mageDisplaySymbol=id;}
function clearMageShuffle(targets=null){const keys=targets&&new Set(targets.map(p=>p.join('-')));for(const host of document.querySelectorAll('.game [data-mage-display-symbol]')){const c=Number(host.dataset.col),j=Number(host.dataset.row);if(keys&&!keys.has(c+'-'+j))continue;const x=activeVisual?.[c]?.[j];if(x)host.innerHTML=symbol(x)+(x.m>1?symbol(x):'');delete host.dataset.mageDisplaySymbol;}}
const mageRingRuns=new Map();
// Separate DEMO lightning selection from its fixed board/shuffle seed.
let activeDemoLightningSeed=null;
function mageDemoLightningSeed(col){return activeDemoLightningSeed===null?undefined:(activeDemoLightningSeed^Math.imul(col+1,0x9e3779b1))>>>0;}
function clearMageRings(){for(const run of mageRingRuns.values())run.dispose();mageRingRuns.clear();clearMageShuffle();clearMageBackdrop();}
async function convertMage(ev){
 const hero=$('reels').querySelector(`[data-reel="${ev.col}"] .landing-segment .hero-reel`),targets=ev.targets||[],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,flash=reduced?80:effectiveQuick()?180:320,title='法師同化 · '+NAMES[ev.symbolId];let committed=false;
 let lockMotions=[],disposeBurst;
 const commit=({time=0,expectedTime=0,reduced=false}={})=>{if(committed)return;committed=true;phase('transform');trace('MAGE_CONVERT_HIT',{col:ev.col,targets,time,expectedTime,reduced});fadeMageBackdrop();
  for(const [c,j] of targets){const before=E.clone(activeVisual[c][j]),after={...before,id:ev.board[c][j].id},old=activeCell(c,j);if(old)old.outerHTML=cellMarkup(after,c,j);activeVisual[c][j]=after;trace('CELL_TRANSFORM',{event:ev.type,col:c,row:j,before,after});}syncWarriorSplitDisplays();lockMotions=showLockedMageSymbols(targets,reduced);
  if(lockMotions.length)disposeBurst=window.SymbolBurstFX?.play({root:document.querySelector('.game'),entries:targets.map(([c,j])=>({node:()=>mageVisualHost(c,j)})),color:'blue',duration:733.333333*(effectiveQuick()?.75:1),clock:()=>Number(lockMotions[0].currentTime??0),onEvent:(stage,data)=>trace('MAGE_RING_'+stage.toUpperCase(),{col:ev.col,targets,...data})});
 };

 const visualSeed=[...(activeResult.roundId+'|'+ev.col)].reduce((n,ch)=>Math.imul(n^ch.charCodeAt(0),16777619)>>>0,2166136261);
 try{
  phase('mage-activate');activateWild(hero,flash);
  trace('MAGE_WILD_FLASH_START',{col:ev.col,targets,duration:flash,reduced});await new Promise(resolve=>setTimeout(resolve,flash));
  hero?.classList.remove('warrior-skill-flash');trace('MAGE_WILD_FLASH_END',{col:ev.col});
 phase('targeting');trace('TARGETS_MARKED',{event:ev.type,targets,before:E.clone(activeVisual)});$('skill-flash').hidden=true;msg(title,'符文環繞 · 雷光第三下命中時鎖定圖騰');
  const prepared=mageRingRuns.get(ev.col),play=prepared?options=>prepared.play(options):options=>MageConvertFX.play(options);
  const played=await play({root:document.querySelector('.game'),targets,cellFor:activeCell,hostFor:mageVisualHost,normalIds:E.NORMAL,startSymbolFor:(c,j)=>activeVisual[c][j].id,seed:visualSeed,lightningSeed:mageDemoLightningSeed(ev.col),rate:effectiveQuick()?4/3:1,lightningStartMs:effectiveQuick()?260:320,reduced,
   onSymbol:showMageShuffle,
   onHit:commit,onEvent:(stage,data)=>trace('MAGE_FX_'+stage.toUpperCase().replaceAll('-','_'),{col:ev.col,targets,...data})});
  if(!played){trace('MAGE_CONVERT_ASSET_FALLBACK',{col:ev.col,targets});commit();}
  await Promise.allSettled(lockMotions.map(motion=>motion.finished));
  trace('MAGE_CONVERT_END',{col:ev.col,targets,beforeSplit:activeResult.orderedEvents.some(e=>e.type==='SKILL_SPLIT')});
 }finally{
  disposeBurst?.();for(const motion of lockMotions)motion.cancel();
  if(lockMotions.length)syncChestWinDisplays();
  mageRingRuns.get(ev.col)?.dispose();mageRingRuns.delete(ev.col);
  hero?.classList.remove('warrior-skill-flash');hero?.style.removeProperty('--warrior-vfx-ms');
  clearMageShuffle(targets);
  $('skill-flash').hidden=true;phase('skills');
 }
}
async function transformCells(ev){if(ev.type==='SKILL_CONVERT')return convertMage(ev);if(ev.type==='SKILL_SPLIT')return splitWarrior(ev);if(ev.type==='BONUS_TO_WILD')return transformBonus(ev);const targets=ev.targets||[];const title=ev.type==='SKILL_SPLIT'?'戰士分裂 · '+targets.length+' 格':ev.type==='SKILL_CONVERT'?'法師同化 · '+NAMES[ev.symbolId]:'傳送水晶化為 WILD';
phase('targeting');trace('TARGETS_MARKED',{event:ev.type,targets,before:E.clone(activeVisual)});$('skill-flash').textContent=title;$('skill-flash').hidden=false;msg(title,ev.type==='BONUS_TO_WILD'?ev.amount+' 個 Bonus 未達免費入口，轉為單格 WILD':'先標記目標，再施放技能');
for(const [c,j] of targets)activeCell(c,j)?.classList.add('target');await wait(s.burst?90:effectiveQuick()?170:360,s.burst?90:150);
phase('transform');for(const [c,j] of targets)activeCell(c,j)?.classList.add('transforming');await wait(s.burst?80:140,80);
for(const [c,j] of targets){const before=E.clone(activeVisual[c][j]),after=E.clone(ev.board[c][j]),old=activeCell(c,j);if(old){old.outerHTML=cellMarkup(after,c,j);activeCell(c,j)?.classList.add('transformed');}activeVisual[c][j]=after;trace('CELL_TRANSFORM',{event:ev.type,col:c,row:j,before,after});}
syncWarriorSplitDisplays();await wait(s.burst?100:effectiveQuick()?180:320,s.burst?100:160);for(const [c,j] of targets){activeCell(c,j)?.classList.remove('transformed','target');}$('skill-flash').hidden=true;phase('skills');}
// Keep the original BONUS hosts until the entry covers the board.
function releaseTriggeredBonusFloats(covered=false){
 const sources=[...$('reels').querySelectorAll('.bonus-float-source')];
 for(const source of sources)setBonusFloat(source,false);
 trace('FG_BONUS_ART_RELEASED',{covered,count:sources.length});
}
function loadGateArt(){
 return GameFGGate.load(GameFGCounter.brazierAtlas).catch(error=>{
  console.warn('FG gate artwork unavailable',error);return null;
 });
}
// Keep the mist below the actual BONUS hosts, and the moving blade above them.
async function runGateArrival(game,renderer,start){
 const blade=document.createElement('canvas');
 blade.className='fg-entry-meteor';blade.width=942;blade.height=1670;
 blade.setAttribute('aria-hidden','true');
 const ctx=blade.getContext('2d');
 const layer=game.querySelector('.bonus-effect-layer');
 const crystals=layer?.querySelectorAll('.bonus-floating-cell>.layered-bonus')||[];
 game.classList.add('fg-arriving');game.append(blade);
 let frame;
 try{
  await new Promise((resolve,reject)=>{
   let last=-1;
   function draw(now){
    const ms=now-start;
    if(ms>=2430 || document.hidden)return resolve();
    try{
     // Advance only the gathering mist. Hold it closed until the original sword cue.
     const mistTime=ms<1455?Math.min(ms+500,1455):ms;
     const tile=Math.round((mistTime-660)/27.5);
     if(tile>=0){
      // The mist holds on one tile while the eyes and crystal flash keep moving.
      if(tile!==last || (ms>=655 && ms<=1610) || ms>=1750){
       renderer.arrival(ms,tile,ctx,crystals);
       // Tiles 0–2 are completely transparent. Fire once even if frames were skipped.
       if(last<3 && tile>=3 && ms<1455)trace('FG_GATE_MIST_START',{tile});
       last=tile;
      }
      if(layer && ms>=1498)layer.style.opacity=Math.max(0,(1625-ms)/127);
      // Match the preview's additive rays, then restore the blade's CSS screen blend.
      if(ms>=1190 && ms<1455)blade.style.mixBlendMode='plus-lighter';
      if(ms>=1455 && ms<=1740){
       blade.style.removeProperty('mix-blend-mode');
       renderer.blade(ctx,ms);
      }
      else if(ms>1740)blade.hidden=true;
     }
     frame=requestAnimationFrame(draw);
    }catch(error){reject(error);}
   }
   frame=requestAnimationFrame(draw);
  });
 }catch(error){console.warn('FG arrival skipped',error);}
 finally{
  cancelAnimationFrame(frame);blade.remove();game.classList.remove('fg-arriving');
  if(layer)layer.style.removeProperty('opacity');
 }
}
async function playFreeGameEntry({previewOnly=false,art=loadGateArt(),fromWin=false}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const start=performance.now();
 const pulses=fromWin?playFreeGameWin({previewOnly}):null;
 const images=await art;
 const game=document.querySelector('.game'),gate=document.createElement('button');
 const spins=s.offer?.spins??freeEntrySpins(s.pending.result);
 gate.type='button';gate.className='fg-entry-transition';
 gate.setAttribute('aria-label','FREE GAMES '+spins+' — Touch the screen to start!');
 let renderer;
 if(images){
  const canvas=document.createElement('canvas');canvas.width=942;canvas.height=1670;
  try{
   renderer=GameFGGate.create(canvas,spins,images,GameFGGate.createMirrorGlass);
   gate.append(canvas);
  }catch(error){renderer=null;console.warn('FG gate canvas unavailable',error);}
 }
 if(!renderer){
  trace('FG_ENTRY_ASSET_ERROR');
  gate.textContent='FREE GAMES\n'+spins+'\nTouch the screen to start!';
 }
 const arriving=fromWin && !reduced && renderer?.arrival && performance.now()-start<650;
 if(!arriving)await pulses;
 const covered=[...game.children].filter(el=>!el.inert);
 for(const el of covered)el.inert=true;
 gate.disabled=true;gate.dataset.stage='arriving';
 game.append(gate);
 let frame=0,autoTimer,tail;
 function releaseGate(){
  clearTimeout(autoTimer);cancelAnimationFrame(frame);gate.remove();
  for(const el of covered)el.inert=false;
  gateTailActive=false;
  trace('FG_ENTRY_END',{previewOnly});
 }
 try{
  if(arriving){
   trace('FG_GATE_ARRIVAL',{previewOnly});
   await Promise.all([pulses,runGateArrival(game,renderer,start)]);
  }
  phase('fg-entry');
  const readyAt=performance.now();
  const flameStart=arriving?start+1845:readyAt;
  const flameFrame=now=>Math.floor(Math.max(0,now-flameStart)*.024)%86;
  let last=flameFrame(readyAt);
  renderer?.idle(last);
  gate.disabled=false;gate.dataset.stage='ready';
  releaseTriggeredBonusFloats(true);
  // Save the paid round once. A reload while waiting returns to this same offer.
  settle();update();
  trace('FG_ENTRY_START',{spins,previewOnly,burst:s.burst});
  function idle(now){
   const next=flameFrame(now);
   if(next!==last){renderer.idle(next);last=next;}
   frame=requestAnimationFrame(idle);
  }
  if(renderer&&!reduced)frame=requestAnimationFrame(idle);
  await new Promise(resolve=>{
   gate.onclick=resolve;
   gate.focus({preventScroll:true});
   autoTimer=setTimeout(resolve,previewOnly?1600:5500);
  });
  clearTimeout(autoTimer);cancelAnimationFrame(frame);
  gate.onclick=null;gate.disabled=true;gate.dataset.stage='breaking';
  if(!previewOnly)startFree();
  trace('FG_ENTRY_BURST',{spins,previewOnly});
  if(renderer){
   const start=performance.now(),duration=reduced?350:1200;
   // Only the standalone preview waits. In FG, the reels run under the full burst.
   const animation=new Promise(resolve=>{
    function burst(now){
     const elapsed=Math.max(0,now-start);
     if(elapsed>=duration||document.hidden)return resolve();
     try{renderer.burst(elapsed,reduced);}
     catch(error){console.warn('FG burst skipped',error);return resolve();}
     frame=requestAnimationFrame(burst);
    }
    frame=requestAnimationFrame(burst);
   });
   if(previewOnly)await animation;
   else{
    gateTailActive=true;
    tail=animation;
   }
  }
  if(!previewOnly&&!tail)waitForFreeEntry();
 }finally{
  if(tail)tail.then(releaseGate);
  else releaseGate();
 }
 if(previewOnly){trace('FG_ENTRY_PREVIEW_RETURN');msg('FG入口試玩完成','留在一般遊戲，可再次旋轉');}
}
async function resumeFreeOffer(){
 if(busy)return;
 busy=true;update();
 try{await playFreeGameEntry();}
 finally{busy=false;skip=false;phase('idle');update();schedule();}
}
// All ways are already highlighted together; show their combined payout once.
// The inward bezel tips are at y=218 and 542. Center their midpoint (380)
// in the viewport and keep both sapphire diagonals at their native ratio.
function roundWinFrameMarkup(){return `<svg class="round-win-frame" viewBox="40 18 2092 724" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><image href="${WIN_FRAME_ART.frame}" width="2172" height="724"/>
 <svg x="58" y="206" width="2056" height="350" viewBox="65 298 2040 185" preserveAspectRatio="none" overflow="hidden" style="mix-blend-mode:lighten">
  <image href="${WIN_FRAME_ART.field}" width="2170" height="725"/>
 </svg></svg>`;}
let dismissRoundWin=null;
function guardWinDismiss(dismiss){const unlockAt=performance.now()+300;return()=>{if(performance.now()>=unlockAt)dismiss();};}
const priestRuns=new Map();
function priestBurstLevel(amount,betCents){return amount>=betCents*25?'large':amount>=betCents*15?'medium':'small';}
function clearPriestRuns(){for(const {fx,hero,timer} of priestRuns.values()){clearTimeout(timer);hero?.classList.remove('warrior-skill-flash');hero?.style.removeProperty('--warrior-vfx-ms');fx.dispose();}priestRuns.clear();}
async function startPriestGathering(result){
 const priests=result.heroes.filter(h=>h.type==='warrior');if(!priests.length||!await PriestX2FX.ready)return;
 for(const [index,h] of priests.entries()){const fx=PriestX2FX.prepare({game:document.querySelector('.game'),col:h.col,index,count:priests.length,rate:effectiveQuick()?4/3:1,onEvent:(stage,data)=>trace('PRIEST_'+stage,data)});priestRuns.set(h.col,{fx,hero:$('reels').querySelector(`[data-reel="${h.col}"] .landing-segment .hero-reel`)});}
}
function priestBaseWin(result){return Math.min(result.roundWin,E.evaluate(result.finalBoard,result.betCents,result.multiplier,1).reduce((sum,e)=>sum+e.win,0));}
async function showPriestRoundWin(result){
 const root=document.querySelector('.game'),entries=[...priestRuns.values()],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,rate=entries[0]?.fx.rate||1;
 const popup=document.createElement('div');popup.className='round-win-popup priest-round-win-popup';popup.setAttribute('role','status');popup.innerHTML=roundWinFrameMarkup()+'<strong></strong>';popup.style.opacity='0';popup.style.transform='translate(-50%,-50%) scale(.78)';root.append(popup);const text=popup.querySelector('strong');let amount=priestBaseWin(result),dismissed=false;
 const display=value=>{amount=value;text.textContent=money(value);showSpinWin(value);popup.setAttribute('aria-label','中獎 '+money(value));};display(amount);
 const tweenPopup=(duration,draw)=>new Promise(resolve=>{const start=performance.now();function tick(now){if(dismissed){resolve();return;}const p=Math.min(1,(now-start)*rate/duration);draw(p);if(p===1)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
 const dismiss=guardWinDismiss(()=>{dismissed=true;for(const {fx} of entries)fx.finish();});dismissRoundWin=dismiss;
 trace('ROUND_WIN_POPUP_START',{amount:result.roundWin,betCents:result.betCents,baseAmount:amount,awardTier:bigWinTier(result)?.id,priest:true,waysFactor:result.waysFactor,positions:result.winEntries.flatMap(e=>e.positions)});
 try{
  await tweenPopup(360,p=>{popup.style.opacity=String(p);popup.style.transform=`translate(-50%,-50%) scale(${.78+.22*(1-(1-p)**3)})`;});
  for(let i=0;i<entries.length&&!dismissed;i++){
   const {fx}=entries[i],from=amount,target=i===entries.length-1?result.roundWin:Math.min(result.roundWin,amount*2);
   fx.level=priestBurstLevel(target,result.betCents);
   await fx.flyTo(text);if(dismissed)break;
   trace('PRIEST_DOUBLE_START',{from,target,col:fx.col,level:fx.level});
   await tweenPopup(1560,p=>{const elapsed=p*1560,pop=(1-(1-Math.min(1,elapsed/100))**3)*(1-(Math.max(0,Math.min(1,(elapsed-1280)/280)))**2*(3-2*Math.max(0,Math.min(1,(elapsed-1280)/280))));popup.style.transform=`translate(-50%,-50%) scale(${1+.5*pop})`;const u=Math.max(0,Math.min(1,(elapsed-180)/1100)),eased=u*u*(3-2*u);display(elapsed>=1280?target:from+Math.floor((target-from)*eased));});
   display(target);trace('PRIEST_DOUBLE_END',{amount:target,col:fx.col});
  }
  display(result.roundWin);popup.style.transform='translate(-50%,-50%) scale(1)';await tweenPopup(320,()=>{});await tweenPopup(300,p=>popup.style.opacity=String(1-p));
 }finally{display(result.roundWin);if(dismissRoundWin===dismiss)dismissRoundWin=null;popup.remove();clearPriestRuns();}
 trace('ROUND_WIN_POPUP_END',{amount:result.roundWin,dismissed,priest:true});
}
async function showRoundWin(result){
 if(priestRuns.size)return showPriestRoundWin(result);
 const popup=document.createElement('div');popup.className='round-win-popup';popup.setAttribute('role','status');popup.setAttribute('aria-label','中獎 '+money(result.roundWin));popup.innerHTML=roundWinFrameMarkup()+`<strong>${money(result.roundWin)}</strong>`;document.querySelector('.game').append(popup);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,level=accelerationLevel();
 const enterRatio=.18,exitRatio=.15,normalHold=[2000,1000,500][level];
 const awardTier=bigWinTier(result)?.id;
 const holdDuration=awardTier?Math.min(normalHold,(level===0?2000:1000)/(1+enterRatio+exitRatio)):normalHold;
 const enterDuration=holdDuration*enterRatio,exitDuration=holdDuration*exitRatio,duration=enterDuration+holdDuration+exitDuration;let dismissed=false;
 const animation=popup.animate([{opacity:0,transform:`translate(-50%,-50%) scale(${reduced?1:.78})`,easing:'ease-out'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:enterDuration/duration},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:(enterDuration+holdDuration)/duration,easing:'ease-out'},{opacity:0,transform:'translate(-50%,-50%) scale(1)'}],{duration,easing:'linear',fill:'forwards'});
 trace('ROUND_WIN_POPUP_START',{amount:result.roundWin,betCents:result.betCents,awardTier,positions:result.winEntries.flatMap(e=>e.positions),duration,holdDuration,enterDuration,exitDuration,level});
 const dismiss=guardWinDismiss(()=>{if(dismissed)return;dismissed=true;animation.finish();});dismissRoundWin=dismiss;
 try{await animation.finished;}finally{if(dismissRoundWin===dismiss)dismissRoundWin=null;animation.cancel();popup.remove();}
 trace('ROUND_WIN_POPUP_END',{amount:result.roundWin,dismissed});
}
function freeEntrySpins(result){return result.orderedEvents.find(event=>event.type==='BONUS_ENTER')?.spins??E.INITIAL_FREE_SPINS;}
function bigWinTier(result){return result.betCents>0?BIG_WIN_TIERS.find(tier=>result.roundWin>=result.betCents*tier.threshold):undefined;}
function prepareBigWin(result,tier){
 const game=document.querySelector('.game'),overlay=document.createElement('button');overlay.type='button';overlay.className='big-win-overlay';overlay.dataset.tier=tier.id;overlay.style.visibility='hidden';overlay.style.setProperty('--amount-y',({big:69.6,super:75.3,mega:73.2,epic:73.7})[tier.id]+'%');overlay.setAttribute('aria-label',tier.label+' '+money(result.roundWin)+'\uff0c\u9ede\u64ca\u7e7c\u7e8c');
 const staticMarkup=()=>'<span class="big-win-card"><img src="'+BIG_WIN_ART[tier.id]+'" alt="'+tier.label+'" width="1536" height="1024"><strong>'+money(result.roundWin)+'</strong></span>';
 overlay.innerHTML=staticMarkup();game.append(overlay);
 let fx=null,disposed=false;
 const animator={big:window.BigWinFX,super:window.SuperWinFX,mega:window.MegaWinFX,epic:window.EpicWinFX}[tier.id];
 const animatedClass=tier.id+'-win-animated';
 const ready=(async()=>{
  if(!animator)return null;
  overlay.classList.add(animatedClass);
  try{
   const card=overlay.querySelector('.big-win-card');
   const epic=tier.id==='epic'?window.EpicWinAudio:null;
   const mounted=await animator.mount(card,result.roundWin,{container:game,holdUntilMs:epic?.musicEndMs,extendSpray:!!epic,getFallEndY:()=>{const g=game.getBoundingClientRect(),score=game.querySelector('.ledger').getBoundingClientRect(),anchor=g.top+parseFloat(getComputedStyle(card).top);return 1024*.696+(score.top-anchor)*1536/card.offsetWidth;}});
   if(disposed){mounted.destroy();return null;}
   fx=mounted;
  }catch(error){
   if(disposed)return null;
   overlay.classList.remove(animatedClass);overlay.innerHTML=staticMarkup();console.warn(tier.label+' animation unavailable',error);trace('BIG_WIN_FX_FALLBACK',{tier:tier.id,message:String(error.message||error)});
  }
  return fx;
 })();
 return{overlay,ready,dispose(){if(disposed)return;disposed=true;try{fx?.destroy();}finally{overlay.remove();}}};
}
async function showBigWin(result,tier,award){
 const {overlay}=award,fx=await award.ready,awardAudio=gameAudio;
 let raf=0;
 // Other tiers and a failed animation keep the existing static award presentation.
 if(!fx){const amount=overlay.querySelector('strong');if(amount.scrollWidth>amount.clientWidth)amount.style.fontSize=(9*amount.clientWidth/amount.scrollWidth*.98)+'cqw';}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced)fx?.render(fx.duration);
 const soundTiming=fx&&!reduced?fx.getState():null;
 const began=performance.now(),holdDuration=fx?fx.duration:2000,countEnd=soundTiming?.countEndMs??0;
 if(!reduced)fx?.start?.(began);
 overlay.style.visibility='';
 awardAudio?.startAward(tier.id,soundTiming);
 let dismissed=false,countSkipped=false,closing=false,countEndTraced=false,finish,timer=0,closeTimer=0,timelineOffset=0,countCompletedAt=began+countEnd;
 const complete=new Promise(resolve=>{finish=resolve;}),timeline=now=>Math.min(holdDuration,Math.max(countEndTraced?countEnd:0,now-began+timelineOffset));
 const markCountEnd=()=>{if(countEndTraced)return;countEndTraced=true;overlay.dataset.awardState='post-count';trace('BIG_WIN_COUNT_END',{tier:tier.id,amount:result.roundWin,skipped:countSkipped});awardAudio?.finishAward(countSkipped);};
 const scheduleEnd=()=>{clearTimeout(timer);timer=setTimeout(finish,Math.max(0,holdDuration-timeline(performance.now())));};
 const finishCount=()=>{
  countCompletedAt=performance.now();timelineOffset=began+countEnd-countCompletedAt;
  markCountEnd();scheduleEnd();
 };
 const dismiss=guardWinDismiss(()=>{
  if(closing)return;
  const now=performance.now(),currentTime=timeline(now);
  if(fx&&!reduced&&!countEndTraced){fx.fadeCoins?.(now);countSkipped=true;fx.render(countEnd);finishCount();trace('BIG_WIN_SKIP_TO_RESULT',{tier:tier.id,amount:result.roundWin,postCountAnimation:true,autoCloseAfterMs:holdDuration-countEnd});return;}
  markCountEnd();
  if(now-countCompletedAt<500||(fx&&!reduced&&currentTime>=fx.getState().exitStartMs))return;
  fx?.fadeCoins?.(now);closing=true;dismissed=true;awardAudio?.endAward(false,true);clearTimeout(timer);cancelAnimationFrame(raf);overlay.dataset.awardState='closing';
  if(fx&&!reduced){const closeBegan=performance.now(),exitDuration=fx.getState().exitDurationMs,step=now=>{fx.renderExit(now-closeBegan);if(now-closeBegan<exitDuration)raf=requestAnimationFrame(step);};fx.renderExit(0);raf=requestAnimationFrame(step);closeTimer=setTimeout(finish,exitDuration);}else finish();
 });
 overlay.dataset.awardState=countEnd>0?'counting':'post-count';scheduleEnd();overlay.onclick=dismiss;dismissRoundWin=dismiss;
 if(fx&&!reduced){
  const step=now=>{
   const currentTime=timeline(now),endingCount=!countEndTraced&&currentTime>=countEnd;
   const renderTime=endingCount?countEnd:currentTime;
   fx.render(renderTime);
   awardAudio?.advanceAward(renderTime);
   if(endingCount)finishCount();
   if(renderTime<holdDuration)raf=requestAnimationFrame(step);
  };
  raf=requestAnimationFrame(step);
 }
 phase('big-win');
 trace('BIG_WIN_START',{tier:tier.id,label:tier.label,threshold:tier.threshold,multiplier:result.roundWin/result.betCents,amount:result.roundWin,betCents:result.betCents,holdDuration,animated:!!fx,reduced});
 if(!countEnd)markCountEnd();
 try{await complete;}finally{awardAudio?.endAward(!dismissed&&(tier.id!=='epic'||!!fx));clearTimeout(timer);clearTimeout(closeTimer);cancelAnimationFrame(raf);if(dismissRoundWin===dismiss)dismissRoundWin=null;award.dispose();}
 trace('BIG_WIN_END',{tier:tier.id,amount:result.roundWin,dismissed,countSkipped});
}
async function playFreeGameWin({previewOnly=false}={}){
 phase('fg-win');const sources=[...$('reels').querySelectorAll('.landing-segment .cell[data-symbol="bonus"]')];
 // Keep the painted hosts in place while handing the award focus to BONUS.
 const frame=document.querySelector('.reel-frame');
 for(const animation of frame.getAnimations({subtree:true}))if(animation.animationName==='winning-symbol-pulse'){animation.pause();animation.currentTime=0;}
 for(const node of frame.querySelectorAll('.cell:not([data-symbol="bonus"]),.hero-reel'))node.classList.add('win-muted');
 for(const source of sources){source.classList.remove('win-muted');setBonusFloat(source,true);}
 const arts=sources.map(source=>bonusFloats.get(source)?.art).filter(Boolean),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 for(let cycle=1;cycle<=2;cycle++){
  const animations=arts.map(art=>{const base=parseFloat(getComputedStyle(art).scale)||1,peak=reduced?base:base*1.2;return art.animate([{scale:base,offset:0},{scale:base,offset:.15},{scale:peak,offset:.45},{scale:base,offset:.75},{scale:base,offset:1}],{duration:900,easing:'ease-in-out'});});
  const start=document.timeline.currentTime;for(const animation of animations)animation.startTime=start;
  trace('FG_WIN_PULSE_START',{cycle,cycles:2,count:arts.length,duration:900,previewOnly});
  try{await Promise.all(animations.map(animation=>animation.finished));}finally{for(const animation of animations)animation.cancel();}
  trace('FG_WIN_PULSE_END',{cycle,cycles:2});
 }
}
// A miss stays at the sampled strip window. Keep the resolved board in the
// receipt and save, including the effects used to calculate FG progression.
function isQuietWild(result){return result?.roundWin===0&&result.heroes?.length>0;}
function visibleWays(result){return isQuietWild(result)?576:(result?.ways||576);}
function restingView(){
 const r=s.lastResult;
 // A completed FG can already have restored the base board.
 if(isQuietWild(r)&&JSON.stringify(s.board)===JSON.stringify(r.finalBoard))
  return {board:r.initialBoard,reelStops:r.reelStops,stripMode:r.stripMode};
 return {board:s.board};
}
function displayRestingBoard(hits){
 const {board,reelStops}=restingView();
 displayBoard(board,{reelStops,hits});
}
// Stage the visible roles independently of reel order and the committed math events.
// A role owns its nudge, target preparation and skill through the end of the cast.
function presentationEvents(events){
 const nudges=events.filter(e=>e.type==='WILD_NUDGE');
 if(nudges.length<2)return events;
 const roles=['warrior','cleric','mage']; // priest, mage, warrior (engine IDs)
 nudges.sort((a,b)=>roles.indexOf(a.hero)-roles.indexOf(b.hero));
 const queue=[],multiplier=events.find(e=>e.type==='MULTIPLIER_ADD');
 for(const nudge of nudges){
  queue.push(nudge);
  // The FG multiplier still appears once all participating reels have expanded.
  if(multiplier&&nudge===nudges[nudges.length-1])queue.push(multiplier);
  queue.push(...events.filter(e=>e.col===nudge.col&&e.type.startsWith('SKILL_')));
 }
 const staged=new Set(queue);
 let i=0;
 return events.map(e=>staged.has(e)?queue[i++]:e);
}
async function animate(result,{directSuper=false,demoLightning=false,fgEntryPreview=false}={}){
 const quietWild=isQuietWild(result);
 const elixirs=result.extraSpins?elixirPresentation():null;
 const gateArt=result.bonusTriggered?loadGateArt():null;
 const tier=bigWinTier(result),showDirectSuper=directSuper&&tier?.id==='super'&&result.orderedEvents.every(event=>event.type==='WIN_SHOW');
 let award=null;
 window.SymbolBurstFX?.clear();clearPriestRuns();clearWarriorMagic();clearMageRings();activeDemoLightningSeed=demoLightning?crypto.getRandomValues(new Uint32Array(1))[0]:null;try{document.querySelector('.round-win-popup')?.remove();let visualWaysFactor=1;activeResult=result;flowTrace=[];trace('RESULT_COMMITTED',{roundId:result.roundId,initialBoard:E.clone(result.initialBoard)});$('ways').textContent='576 WAYS';showSpinWin(0);
msg('遠征啟程','轉輪轉動中 · 點擊旋轉可加速停輪');if(!gameAudio)beep(220,.15,'triangle');let priestStart=null;
await rollReels(result,()=>{if(!quietWild&&!result.extraSpins)priestStart=startPriestGathering(result);},{holdLanding:!showDirectSuper,elixirs});await priestStart;
if(quietWild)trace('WILD_STATIC_LANDING',{count:result.heroes.length});
for(const ev of presentationEvents(result.orderedEvents)){
 // The result (including the carried FG multiplier) is settled unchanged.
 if(quietWild&&(ev.type==='WILD_NUDGE'||ev.type==='MULTIPLIER_ADD'||ev.type.startsWith('SKILL_')))continue;
 if(ev.type==='WILD_NUDGE'){const reel=$('reels').querySelector(`[data-reel="${ev.col}"]`),hero=reel.querySelector('.landing-segment .hero-reel');phase('nudge');reel.dataset.phase='nudge';const from=ev.fromOffsetRows??0;trace('NUDGE_START',{col:ev.col,fromOffsetRows:from,hero:ev.hero});if(ev.hero==='mage'){const skill=result.orderedEvents.find(item=>item.type==='SKILL_SPLIT'&&item.col===ev.col);if(skill?.targets.length)prepareWarriorEffect(ev.col,skill.targets,result.roundId);}if(ev.hero==='cleric'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const skill=result.orderedEvents.find(item=>item.type==='SKILL_CONVERT'&&item.col===ev.col);if(skill?.targets.length){mageRingRuns.get(ev.col)?.dispose();const seed=[...(result.roundId+'|'+ev.col)].reduce((n,ch)=>Math.imul(n^ch.charCodeAt(0),16777619)>>>0,2166136261);mageRingRuns.set(ev.col,MageConvertFX.prepare({root:document.querySelector('.game'),targets:skill.targets,cellFor:activeCell,hostFor:mageVisualHost,normalIds:E.NORMAL,startSymbolFor:(c,j)=>activeVisual[c][j].id,seed,lightningSeed:mageDemoLightningSeed(ev.col),rate:effectiveQuick()?4/3:1,lightningStartMs:effectiveQuick()?260:320,onSymbol:showMageShuffle,onEvent:(stage,data)=>trace('MAGE_FX_'+stage.toUpperCase().replaceAll('-','_'),{col:ev.col,targets:skill.targets,...data})}));trace('MAGE_RING_SUMMON_START',{col:ev.col,targets:skill.targets});}}msg(HERONAME[ev.hero]+'登場','角色沿原位置推移，填滿所在轉輪');if(!gameAudio)beep(520,.2,'triangle');
if(hero)await tween(s.burst?130:effectiveQuick()?230:420,p=>{const offset=from*(1-(1-Math.pow(1-p,3)));hero.style.transform=`translateY(${offset*25}%)`;hero.dataset.offsetRows=offset;},130);
activeVisual[ev.col]=E.clone(ev.afterColumn||result.expandedBoard?.[ev.col]||result.initialBoard[ev.col]);reel.dataset.phase='expanded';trace('NUDGE_END',{col:ev.col,board:E.clone(activeVisual[ev.col])});if(ev.hero==='warrior'&&priestRuns.has(ev.col)){const entry=priestRuns.get(ev.col);phase('priest-gather');if(await entry.fx.whenCocoon){const flash=matchMedia('(prefers-reduced-motion: reduce)').matches?80:entry.fx.rate>1?180:320;phase('priest-activate');activateWild(hero,flash);trace('PRIEST_WILD_FLASH_START',{col:ev.col});entry.fx.unfold();await new Promise(resolve=>setTimeout(resolve,flash));hero?.classList.remove('warrior-skill-flash');hero?.style.removeProperty('--warrior-vfx-ms');trace('PRIEST_WILD_FLASH_END',{col:ev.col});}}if(ev.hero==='cleric'&&mageRingRuns.has(ev.col))dimMageBackdrop();}
else if(ev.type==='MULTIPLIER_ADD'){phase('multiplier');$('multiplier').textContent='倍率 ×'+ev.value;msg('遠征倍率 ×'+ev.value,'每位角色增加 1 · 只套用含角色 WILD 的中獎');trace('MULTIPLIER_ADD',{amount:ev.amount,value:ev.value});await wait(speed()*.4,90);}
else if(ev.type==='SKILL_WAYS'){visualWaysFactor=ev.factor;phase('skills');$('skill-flash').hidden=true;trace('WAYS_ADD',{factor:ev.factor});const combinations=activeVisual.reduce((p,col)=>p*col.reduce((n,x)=>n+x.m,0),1);$('ways').textContent=(combinations*ev.factor).toLocaleString()+' WAYS';if(priestRuns.has(ev.col))await priestRuns.get(ev.col).fx.whenOrb;else await wait(speed()*.65,130);$('skill-flash').hidden=true;}
else if(ev.type==='SKILL_SPLIT'||ev.type==='SKILL_CONVERT'||ev.type==='BONUS_TO_WILD'){await transformCells(ev);const factor=visualWaysFactor;$('ways').textContent=(activeVisual.reduce((p,col)=>p*col.reduce((n,x)=>n+x.m,0),1)*factor).toLocaleString()+' WAYS';}
else if(ev.type==='EXTRA_SPIN_ADD'){
 await elixirs.collect(ev);
 // The first profession effect can start before the nudge. Wait for the last brazier as well.
 if(!quietWild&&result.heroes.length)await freeCounter.whenEntryComplete();
 trace('ELIXIR_COMPLETE');
 if(!quietWild)await startPriestGathering(result);
}}
// A mismatch is an implementation fault, never an excuse to silently swap the board.
if(JSON.stringify(activeVisual)!==JSON.stringify(quietWild?result.initialBoard:result.finalBoard))throw Error('動畫盤面與已承諾結果不一致');
// Award setup can compile shaders and pre-render frames. Let reel and skill motion finish,
// and have the award ready before the win report starts.
if(tier){award=prepareBigWin(result,tier);await award.ready;}
phase('win');const hits=result.winEntries.flatMap(e=>e.positions);for(const [c,j] of hits){const reel=$('reels').querySelector(`[data-reel="${c}"]`);if(activeVisual[c][j].hero)reel.querySelector('.landing-segment .hero-reel')?.classList.add('hero-hit');else activeCell(c,j)?.classList.add('hit');}if(hits.length){dimUnmatchedSymbols();if(result.bonusTriggered)for(const source of $('reels').querySelectorAll('.landing-segment .cell[data-symbol="bonus"]'))setBonusFloat(source,true);}
$('ways').textContent=visibleWays(result).toLocaleString()+' WAYS';showSpinWin(priestRuns.size?priestBaseWin(result):result.roundWin);trace('FINAL_BOARD_VERIFIED',{board:E.clone(activeVisual),win:result.roundWin});
if(result.maxWinReached){msg('達到最高獎金','本次入帳 '+money(result.roundWin)+' · 同一回合累積達 15,000×，回合結束');}else if(result.roundWin){msg('贏分 '+money(result.roundWin),`${result.winEntries.length} 種中獎圖騰 · ${result.winEntries.reduce((n,e)=>n+e.ways,0)} 條有效 Ways`);if(!gameAudio){beep(660,.2);setTimeout(()=>beep(880,.2),100);}}else msg(result.bonusTriggered?'秘境之門開啟':'整裝，再次出發',result.bonusTriggered?'三個 Bonus · 獲得 '+freeEntrySpins(result)+' 次免費旋轉':'本次沒有中獎');if(result.roundWin>0){
 if(!showDirectSuper)await showRoundWin(result);
 if(award)await showBigWin(result,tier,award);
}if(result.bonusTriggered)await playFreeGameEntry({previewOnly:fgEntryPreview,art:gateArt,fromWin:true});phase('idle');}finally{window.WildActivationFX?.clear();elixirs?.clear();gameAudio?.endRound();award?.dispose();clearPriestRuns();clearWarriorMagic();clearMageRings();}}
// A single last step at the tree line. The gate stays at its final size.
// Project the two sides at different distances, with a small dip as the foot lands.
function walkOutOfForest(layer,city,duration){
 const timing={duration,fill:'both'};
 const shade=document.createElement('div');
 shade.className='fg-return-shade';
 layer.append(shade);
 shade.animate([{opacity:1},{opacity:.8,offset:.28},{opacity:0,offset:.91},{opacity:0}],timing);
 const stride=[
  // Time, distance walked (m), gaze offset (% of height), vertical eye offset (m).
  [0,0,-3.3,0],[.22,.09,-2.7,.012],[.48,.24,-1.1,.024],
  [.72,.36,0,-.009],[.86,.40,-.16,-.004],[1,.42,0,0]
 ];
 // Keep the lower edge covered while the camera is above the final framing.
 city.style.transformOrigin='50% 0';
 city.animate(stride.map(([offset,,y])=>({offset,transform:`translateY(${y}%) scale(${1-y/100})`})),timing);
 for(const [side,depth] of [['left',1.48],['right',1.12]]){
  const tree=returnForest.cloneNode();
  tree.classList.add(side);
  layer.append(tree);
  tree.animate(stride.map(([offset,step,y,lift])=>{
   const distance=depth-step;
   return {offset,transform:`translateY(${y-50*lift/distance}%) scale(${depth/distance})`};
  }),timing);
  tree.animate([{opacity:1},{opacity:1,offset:side==='left' ? .50 : .42},{opacity:0}],timing);
 }
}

// Keep the last reel frame in place until the city covers it. Only the live last spin
// plays the transition. Saved settlements open the result dialog directly.
async function playForestReturn(){
 const game=document.querySelector('.game'),wasInert=game.inert;
 const layer=document.createElement('div');
 layer.className='fg-return';
 layer.setAttribute('aria-hidden','true');
 const city=new Image();
 city.className='fg-result-art';
 city.src=FG_RESULT_ART.card;
 layer.append(city);
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches && returnForest.naturalWidth>0;
 const duration=motion?560:180; // The result text takes the last 140 ms of the 700 ms beat.
 try{
  game.inert=true;
  game.append(layer);
  trace('FG_RETURN_START',{motion,duration});
  if(motion)walkOutOfForest(layer,city,duration);
  const fade=motion?[{opacity:0},{opacity:1,offset:.28},{opacity:1}]:[{opacity:0},{opacity:1}];
  await layer.animate(fade,{duration,fill:'both'}).finished;
 }catch(error){
  console.warn('FG return transition skipped',error);
 }finally{
  layer.remove();
  game.inert=wasInert;
  trace('FG_RETURN_END');
 }
}
// The pending round stores both the draw and the amount already delivered.
// On reload settle() only credits what had not yet reached the dial.
function uncreditedSpins(pending){
 return pending.result.extraSpins-(pending.creditedSpins||0);
}
function creditElixir(amount){
 const p=s.pending,free=s.fg;
 if(!free||!p||amount>uncreditedSpins(p))return;
 p.creditedSpins=(p.creditedSpins||0)+amount;
 free.remaining+=amount;
 free.total+=amount;
 free.counterCapacity=Math.max(free.counterCapacity||free.initialSpins,free.remaining);
 persist();
 syncFreeCounter();
 trace('ELIXIR_ARRIVED',{amount,remaining:free.remaining});
}
// One presentation per committed round. The tape stays in place, including the
// original image. The overlay can bounce above the top row without reel clipping.
function elixirPresentation(){
 const layer=document.createElement('div'),entries=new Map();
 layer.className='elixir-flight';
 layer.setAttribute('aria-hidden','true');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const duration=reduced?100:effectiveQuick()?400:620;
 const stagger=reduced?90:240,restWindow=850;
 // Use each reel's first return from the large bounce. The collection clock
 // still starts from rest, after the smaller rebound has finished.
 const firstFall=ElixirMotion.bounceTiming().fall;
 function accent(item){
  const {img,col,row,at}=item;
  item.accented=true;
  trace('ELIXIR_FIRST_IMPACT',{col,row});
  // The ring runs from contact, independently of the bottle's natural bounce.
  item.stopRing=window.SymbolBurstFX?.play({root:layer,entries:[{node:img}],color:'blue',
   clock:()=>document.timeline.currentTime-at-firstFall,
   onEvent:(stage,data)=>trace('ELIXIR_RING_'+stage.toUpperCase(),{col,row,...data})});
 }
 let frame=0,departure=null,complete;
 function prepareImpact(landing){
  if(reduced)return null;
  const img=landing.querySelector('.holy-elixir>img');
  if(!img)return null;
  return elapsed=>{img.style.transform=ElixirMotion.impact(elapsed);};
 }
 function land(bottle,col,at,stopFrame){
  if(!layer.isConnected)document.querySelector('.game').append(layer);
  const box=layer.getBoundingClientRect(),rect=bottle.getBoundingClientRect();
  const row=+bottle.closest('.cell').dataset.row;
  const carrier=document.createElement('div'),img=bottle.querySelector('img').cloneNode();
  const lights=ElixirMotion.makeLights();
  carrier.className='elixir-copy';
  carrier.dataset.col=col;
  symbolLayout.place(carrier,bottle,layer);
  const bounce=document.createElement('div');
  bounce.className='elixir-bounce';
  img.style.removeProperty('transform');
  bounce.append(img);
  carrier.append(bounce,lights);
  layer.append(carrier);
  // Align both edges to the reel after percentage layout rounds fractional pixels.
  const placed=carrier.getBoundingClientRect();
  if(placed.width&&placed.height){
   carrier.style.scale=(rect.width/placed.width)+' '+(rect.height/placed.height);
   const dx=rect.left-placed.left+(rect.width-placed.width)/2;
   const dy=rect.top-placed.top+(rect.height-placed.height)/2;
   carrier.style.translate=dx+'px '+dy+'px';
  }
  bottle.classList.add('elixir-source');
  const entry={bottle,carrier,bounce,img,lights,at,col,row,amount:+bottle.dataset.add};
  entries.set(col+':'+row,entry);
  paint(entry,stopFrame);
  if(!frame)frame=requestAnimationFrame(tick);
 }
 function paint(item,now){
  const {bottle,carrier,img,lights,at,col,row}=item;
  const elapsed=now-at;
  const flying=departure!==null&&now>=departure+item.delay;
  if(flying&&!item.started){
   item.started=true;
   item.stopRing?.();
   bottle.remove();
   trace('ELIXIR_FLIGHT_START',{col,row});
  }
  const p=flying?Math.min(1,(now-departure-item.delay)/duration):0;
  if(p===1){
   carrier.remove();
   entries.delete(col+':'+row);
   creditElixir(item.amount);
   return;
  }
  if(!reduced){
   item.bounce.style.transform=ElixirMotion.bounce(elapsed);
   const age=elapsed-firstFall;
   if(!flying&&!item.accented&&age>=0)accent(item);
   // Match the preview's contact flash while the blue ring is still faint.
   if(age>=0&&age<100){
    const flash=(1-age/100)**2;
    img.style.filter='brightness('+(1+flash*.75)+') drop-shadow(0 0 .32em rgba(120,218,255,'+flash+'))';
   }else if(img.style.filter)img.style.removeProperty('filter');
  }
  let scale=1;
  if(flying&&!reduced){
   const motion=ElixirMotion.flight(p,item.route,col===0?1:-1);
   scale=motion.scale;
   carrier.style.transform='translate('+motion.x+'%,'+motion.y+'%) scale('+scale+')';
  }
  ElixirMotion.drawLights(lights,reduced?1250:elapsed-ElixirMotion.restMs,scale);
 }
 function tick(now){
  frame=0;
  for(const item of entries.values())paint(item,now);
  if(entries.size)frame=requestAnimationFrame(tick);
  else complete?.();
 }
 async function collect(event){
  phase('elixir');
  msg('聖靈藥水 ＋'+event.amount,'追加免費遊戲回數');
  const box=symbolLayout.metrics(layer),counter=symbolLayout.rect($('fg-counter'),layer);
  const dial=freeCounter.dialCenter;
  const x=counter.left+counter.width*dial.x,y=counter.top+counter.height*dial.y;
  departure=performance.now();
  event.elixirs.forEach(({col,row},index)=>{
   const item=entries.get(col+':'+row);
   if(!item)return;
   const start=symbolLayout.rect(item.carrier,layer);
   item.route={x:100*(x-start.left-start.width/2)/start.width,
    y:100*(y-start.top-start.height/2)/start.height,width:100*box.width/start.width};
   item.delay=index*stagger;
   // Even the last reel has time to finish its bounce and reveal all six lights.
   departure=Math.max(departure,item.at+(reduced?360:ElixirMotion.restMs+restWindow));
  });
  trace('EXTRA_SPIN_ADD',{amount:event.amount});
  if(!gameAudio)beep(980,.15);
  if(entries.size)await new Promise(resolve=>{complete=resolve;});
  await wait(reduced?130:460,reduced?130:340);
  clear();
 }
 function clear(){
  cancelAnimationFrame(frame);
  for(const item of entries.values()){item.stopRing?.();item.bottle.classList.remove('elixir-source');}
  entries.clear();
  layer.remove();
 }
 return {prepareImpact,land,collect,clear};
}
function freeSpinsAfterSettlement(pending){
 // Older pending rounds still carry the count from before the spin.
 return s.fg.remaining+uncreditedSpins(pending)-(pending.freeSpinConsumed?0:1);
}
function freeGameEndsAfter(pending){
 // The BONUS entrance can settle the triggering round before the animation returns.
 if(!s.fg||pending?.result.mode!=='free')return false;
 return pending.result.maxWinReached||freeSpinsAfterSettlement(pending)<=0;
}
async function spin(){if(busy){if(gateTailActive||flowPhase==='elixir')return;if(dismissRoundWin){dismissRoundWin();return;}skip=true;return;}if(freeEntry||s.offer||s.summary||s.pending)return;clearTimeout(timer);if($('modal').open)return;
const charged=s.fg?0:fee();if(s.balance<charged){s.autoLeft=0;s.autoUnlimited=false;s.burst=false;persist();update();msg('虛擬點數不足','可降低下注後再試');return;}
const automatic=!!s.fg||s.autoLeft>0;busy=true;skip=false;const mode=s.fg?'free':'base';let result;
const weighted=!s.fg;
try{
 let draw=s.activeDraw;
 if(weighted){
  if(!globalThis.isSecureContext)throw Error('Secure context required');
  if(draw)throw Error('Incomplete previous draw');
  update();
  draw=await DemoOutcomes.prepare(s,bet(),charged);
 }
 if(draw)result=DemoOutcomes.current(draw,s.fg,bet());
 else if(s.fg){
  // Complete legacy Alpha free spins with their saved seed. New paid spins always use the Worker.
  result=E.resolve({seed:s.seed,betCents:bet(),mode,contract:s.contract,fgMultiplier:s.fg.multiplier||1,
    limitRemainingCents:Math.max(0,(s.fg.limitCents||bet()*E.MAX_WIN_MULTIPLIER)-(s.fg.roundAccumulatedWin??s.fg.win))});
 }else throw Error('Missing saved draw');
 const next={...s,pending:{result,charged,settled:false,...(s.fg?{freeSpinConsumed:true}:{})}};
 if(s.fg)next.fg={...s.fg,remaining:s.fg.remaining-1};
 if(draw){
  next.activeDraw=draw;
  next.balance=draw.after;
 }else{next.seed=result.nextSeed;next.balance-=charged;}
 if(mode==='base'){
  if(next.autoLeft>0&&!next.autoUnlimited)next.autoLeft--;
  next.sessionRounds++;
 }
 // No deduction, animation or fallback draw if the transaction cannot be saved.
 if(draw)localStorage.setItem(KEY,JSON.stringify(next));
 s=next;
}catch(error){
 console.error(error);busy=false;skip=false;s.autoLeft=0;s.autoUnlimited=false;
 const detail=s.activeDraw?'已保留整局結果，請重新載入。':
  !globalThis.isSecureContext?'未扣款。請使用本機 localhost、127.0.0.1 或 HTTPS 開啟展示版。':
  '未扣款。請確認結果庫與瀏覽器儲存空間後重試。';
 update();msg('展示開獎暫停',detail);
 show('<h2>展示開獎暫停</h2><p>'+detail+'</p>');
 return;
}
GameControls.startRound({manual:!automatic,auto:automatic&&mode==='base',free:mode==='free'});if(!result.outcome)persist();update();if(!automatic){$('spin').classList.remove('blasting');void $('spin').offsetWidth;$('spin').classList.add('blasting');}try{await animate(result);}catch(error){console.error(error);phase('error');busy=false;skip=false;update();msg('回合顯示暫停','已儲存原結果，請重新載入恢復；不再扣款');$('spin').disabled=true;return;}
 if(freeGameEndsAfter(s.pending)){
  showFinalFreeResult=true;
  syncFreeCounter();
  trace('FG_RESULT_HOLD_START');
  const cueTransitionMs=FG_END_LEAD_MS+(gameAudio?.fgEndOverlapMs??0);
  const endCueTimer=setTimeout(()=>{
   trace('FG_END_START',{spins:s.fg.played+1,amount:s.fg.win+result.roundWin});
  },FG_RESULT_HOLD_MS-cueTransitionMs);
  await new Promise(resolve=>setTimeout(resolve,FG_RESULT_HOLD_MS));
  clearTimeout(endCueTimer);
  trace('FG_RESULT_HOLD_END');
  await playForestReturn();
 }
 settle();
 showFinalFreeResult=false;
 busy=false;skip=false;update();persist();route();
}
function settle(){const p=s.pending;if(!p||p.settled)return;const r=p.result;
if(r.outcome){
 const draw=s.activeDraw;
 if(DemoOutcomes.advance(draw,r)){
  s.lastDraw={...draw.receipt,before:draw.before,after:draw.after,
    payouts:draw.rounds.map(x=>x.roundWin)};
  s.activeDraw=null;
 }
}else{s.balance+=r.roundWin;}
s.lastWin=r.roundWin;s.lastResult=r;s.board=r.finalBoard;s.sessionWin+=r.roundWin;
if(r.mode==='free'&&s.fg){const endsFreeGame=freeGameEndsAfter(p);s.fg.remaining=freeSpinsAfterSettlement(p);s.fg.counterCapacity=Math.max(s.fg.counterCapacity||s.fg.initialSpins,s.fg.remaining);s.fg.total+=uncreditedSpins(p);s.fg.played++;s.fg.multiplier=r.multiplier;s.fg.win+=r.roundWin;s.fg.roundAccumulatedWin=(s.fg.roundAccumulatedWin??(s.fg.win-r.roundWin))+r.roundWin;if(endsFreeGame){s.summary={...s.fg,type:r.maxWinReached?'max':'free'};s.fg=null;}}
if(r.bonusTriggered&&!(p.fgEntryPreview===true&&r.mode==='base')){
 const spins=freeEntrySpins(r);
 s.offer={theme:chooseFreeTheme(),spins,original:spins,baseWin:r.roundWin,limitCents:r.betCents*E.MAX_WIN_MULTIPLIER};
}if(r.mode==='base'&&r.maxWinReached)s.summary={type:'max',played:0,multiplier:1,win:r.roundWin,roundAccumulatedWin:r.roundWin};p.settled=true;s.pending=null;persist();}
function route(){if(s.summary)return featureSummary();if(s.offer)return resumeFreeOffer();if(s.burst&&s.autoLeft===0&&!s.fg){s.burst=false;show(`<div class="modal-eyebrow">EXPEDITION COMPLETE</div><h2>疾速遠征結束</h2><p>已完成 ${s.sessionRounds} 個主遊戲回合及其免費遊戲。</p><div class="spins-number">${money(s.sessionWin)}</div><p class="footer-line">場次總贏分（不是淨損益）</p><button class="primary" id="session-done">繼續冒險</button>`);$('session-done').onclick=()=>{close();persist();update();};persist();update();return;}schedule();}
function startFree(){if(!s.offer)return;const theme=s.offer.theme||chooseFreeTheme();const spins=s.offer.spins;s.fg={returnBoard:s.board,theme,total:spins,remaining:spins,initialSpins:spins,counterCapacity:spins,played:0,multiplier:1,win:0,roundAccumulatedWin:s.offer.baseWin||0,limitCents:s.offer.limitCents||bet()*E.MAX_WIN_MULTIPLIER};s.offer=null;gameAudio?.startFree(s.sound,accelerationLevel());persist();update();msg(s.fg.theme==='red'?'紅月遠征開始':'藍月遠征開始','初始倍率 ×1 · 角色登場增加倍率');}
function featureSummary(){
 const summary=s.summary,amount=money(summary.type==='max'?summary.roundAccumulatedWin:summary.win);
 if(summary.played>0){
  show(`<section class="fg-result-card" aria-labelledby="fg-result-title">
    <img class="fg-result-art" src="${FG_RESULT_ART.card}" alt="" draggable="false">
    <div class="fg-result-copy">
     <h2 id="fg-result-title" lang="en"><span>Free Game</span> <strong>Winner</strong></h2>
     <p class="fg-result-score" style="--digits:${amount.length}" aria-label="\u514d\u8cbb\u904a\u6232\u7e3d\u5f97\u5206 ${amount}">${amount}</p>
     <button type="button" id="finish-free" lang="en"><span>Touch Screen to <strong>Continue</strong>...</span></button>
    </div>
   </section>`,true);
  $('modal').setAttribute('closedby','none');
 }else{
  show(`<div class="modal-eyebrow">${s.summary.theme==='red'?'RED MOON COMPLETE':'REALM COMPLETE'}</div><h2>${s.summary.type==='max'?'達到最高獎金':'遠征凱旋'}</h2><p class="footer-line">${s.summary.type==='max'&&!s.summary.played?'主遊戲已達回合上限':'完成 '+s.summary.played+' 次免費旋轉 · 最終倍率 ×'+s.summary.multiplier}</p><div class="spins-number">${money(s.summary.type==='max'?s.summary.roundAccumulatedWin:s.summary.win)}</div><p class="footer-line">${s.summary.type==='max'?'同一付費回合累積達 15,000× 基準下注，回合結束':'免費遊戲累積贏分'} · 已加入虛擬餘額</p><button class="primary" id="finish-free">返回城鎮</button>`,true);
 }
 let returnTimer;
 const finish=async()=>{
  clearTimeout(returnTimer);
  if(s.summary!==summary)return;
  const modal=$('modal');
  // Commit once and render the town underneath the still-modal result.
  s.summary=null;
  // A capped round can return to town while the last FG board still contains a bottle.
  if(summary.played>0&&s.board.flat().some(item=>item.id==='extra')){
   s.board=summary.returnBoard||referenceBoard();
   displayBoard(s.board);
  }
  if(summary.played>0)gameAudio?.fadeFeatureEnd();
  persist();update();
  if(summary.played>0){
   modal.classList.add('fg-result-exit');
   try{
    const dissolve=modal.getAnimations().find(a=>a.animationName==='fg-result-dissolve');
    await dissolve?.finished;
   }catch(error){
    if(error.name!=='AbortError')console.warn('FG dissolve skipped',error);
   }finally{
    modal.classList.remove('fg-result-exit');
   }
  }
  modal.close();route();
 };
 $('finish-free').onclick=finish;
 if(summary.played>0)returnTimer=setTimeout(finish,FG_RESULT_AUTO_RETURN_MS);
}
function lockedAction(action){if(controlsLocked())return;action();persist();update();}
function chooseBet(index){
 const next=Math.max(0,Math.min(E.BETS.length-1,index));
 if(next!==s.betIndex)gameAudio?.turn(next>s.betIndex);
 s.betIndex=next;
}
$('minus').onclick=()=>lockedAction(()=>chooseBet(s.betIndex-1));
$('plus').onclick=()=>lockedAction(()=>chooseBet(s.betIndex+1));
$('bet-open').onclick=()=>{gameAudio?.turn(true);show('<h2>選擇基準下注</h2><p>22 個下注級距為原型設定，回合與免費遊戲期間鎖定。</p><div class="bet-grid">'+E.BETS.map((x,i)=>`<button class="option ${i===s.betIndex?'active':''}" data-bet="${i}">${money(x*100)}</button>`).join('')+'</div>');document.querySelectorAll('[data-bet]').forEach(b=>b.onclick=()=>lockedAction(()=>{chooseBet(+b.dataset.bet);close(false);}));};
$('contract-open').onclick=()=>{gameAudio?.turn(true);show('<h2>冒險契約</h2><p>持續啟用至關閉。標示倍數是每轉完整費用，免費遊戲不扣款。原型測試抽樣不代表正式數學。</p>'+[['none','一般冒險','每轉 1× 基準下注'],['portal','傳送契約','每轉 10× · 至少兩個 Bonus'],['hero','英雄契約','每轉 40× · 至少一個角色'],['expedition','遠征契約','每轉 80× · 保證免費入口']].map(([id,name,text])=>`<button class="option ${s.contract===id?'active':''}" data-contract="${id}"><strong>${name}</strong><br><small>${text} · ${money(bet()*({none:1,portal:10,hero:40,expedition:80}[id]))}</small></button>`).join(''));document.querySelectorAll('[data-contract]').forEach(b=>b.onclick=()=>lockedAction(()=>{const old=fee();s.contract=b.dataset.contract;if(fee()!==old)gameAudio?.turn(fee()>old);close(false);}));};
$('quick').onclick=()=>{s.quickLevel=(s.quickLevel+1)%3;s.quick=s.quickLevel>0;if(!s.fg)gameAudio?.turn(s.quick);persist();update();};$('sound').onclick=toggleSound;
$('spin').onclick=()=>spin();
document.addEventListener('keydown',e=>{
 if(e.code!=='Space'||e.isComposing)return;
 if(flowPhase==='big-win'&&e.repeat){e.preventDefault();return;}
 const focused=document.activeElement;
 if($('modal').open||focused?.isContentEditable||['INPUT','SELECT','TEXTAREA','SUMMARY'].includes(focused?.tagName))return;
 // Space belongs to SPIN even when the last clicked control retains focus.
 e.preventDefault();spin();
});
$('auto-open').onclick=()=>{if(s.autoLeft>0){gameAudio?.turn(false);s.autoLeft=0;s.autoUnlimited=false;persist();update();if(!busy)route();else msg('自動停止已排程','本次已啟動回合及其免費遊戲會完成');return;}if(busy||s.fg)return;gameAudio?.turn(true);show('<h2 id="auto-title" class="auto-menu-title"><span class="auto-title-rune" aria-hidden="true">✦</span><span class="auto-title-text">Auto Play</span><span class="auto-title-flourish" aria-hidden="true"></span></h2><div class="auto-menu-energy" aria-hidden="true"></div><div id="auto-n" class="auto-scroll-options" role="group" aria-labelledby="auto-title">'+[10,50,100,200,300,'infinite'].map(n=>`<button type="button" class="auto-scroll-option" data-auto-rounds="${n}" aria-label="${n==='infinite'?'無限自動，直到手動停止':n+'次自動'}"></button>`).join('')+'</div>');GameControls.showAutoMenuEffects();document.querySelectorAll('[data-auto-rounds]').forEach(button=>button.onclick=async()=>{if(!await AutoplayMenu.confirm(button))return;s.autoUnlimited=button.dataset.autoRounds==='infinite';s.autoLeft=s.autoUnlimited?1:+button.dataset.autoRounds;s.burst=false;s.sessionWin=0;s.sessionRounds=0;close(false);persist();update();spin();});};
function ruleContents(){return `<h2>遊戲說明</h2><p>5 輪 3／4／4／4／3，共 576 Ways。由最左輪連續至少三輪，相同圖騰依最長連續輪數計獎。單格 Wild 替代普通圖騰；角色填滿所在輪，只有中間三輪會出現角色與 Bonus。一般主遊戲與免費旋轉中，角色 Wild 只會在各自的輪位出現：第 2 輪聖職者（牧師）、第 3 輪戰士、第 4 輪法師。</p><p>戰士每次分裂1～6格普通圖騰，目標不足時取剩餘格；同次旋轉不重複分裂，單格視為兩個；聖職者使 Ways ×2；法師每次同化1～6格普通圖騰，全部變成同一種類。三 Bonus 進 ${E.INITIAL_FREE_SPINS} 次免費旋轉；不足三個且最終有中獎時轉單格 Wild；沒有中獎則保留水晶。FG 角色增加倍率，僅含角色的中獎套用；聖靈藥水只在免費遊戲出現，五輪皆有機會。每瓶增加 1 回，多瓶可累加。藥水與職業 WILD 不會停在同一輪。兩者同回出現時，先收完藥水，再啟動職業 WILD。</p><table class="pay-table"><thead><tr><th>圖騰</th><th>3 輪</th><th>4 輪</th><th>5 輪</th></tr></thead><tbody>${['chest','shield','crystal','potion','book','A','K','Q','J','T'].map(id=>`<tr><td>${NAMES[id]}</td>${E.PAY[id].map(x=>`<td>${x}×</td>`).join('')}</tr>`).join('')}</tbody></table><p>賠率是基準下注的一條 Way 基礎值，乘有效 Ways。皮革魔法書五輪已確認使用 1.5×；其他賠率仍以目前企劃表計算。戒指未加入。同一付費回合（含其免費遊戲）累積最高15,000×基準下注，達上限即結束。本展示版按權重抽取整局獎項與對應盤面。技能和免費旋轉在付費局開始時一併決定，轉輪依序顯示結果。契約各自抽選，指定情境只供測試。使用虛擬點數，機率與 RTP 未校準。</p>`;}
function rules(fromMenu=false){show((fromMenu?'<button type="button" id="menu-back" class="menu-info-back">‹ MENU</button>':'')+ruleContents());if(fromMenu){$('modal').classList.add('game-info');$('menu-back').onclick=()=>{gameAudio?.turn(false);openMenu();};GameControls.sync();}}
function oddsContents(){
 const groups=[['objects',['chest','crystal','shield','book','potion']],['letters',['A','K','Q','J','T']]];
 const entry=id=>`<article class="odds-entry" data-symbol="${id}" aria-label="${NAMES[id]}"><span class="odds-symbol" aria-hidden="true">${symbol({id})}</span><div class="odds-payouts">${[5,4,3].map(reels=>`<div class="odds-pay" data-reels="${reels}" data-rate="${E.PAY[id][reels-3]}"><span class="odds-count">${reels}</span><span class="odds-rate">${E.PAY[id][reels-3]}×</span></div>`).join('')}</div></article>`;
 return groups.map(([kind,ids])=>`<div class="odds-page" data-odds-category="${kind}"><div class="odds-grid">${ids.map(entry).join('')}</div></div>`).join('')+`<div class="odds-page" data-odds-category="special"><div class="odds-special-group"><div class="odds-special" data-symbol="bonus"><span class="odds-symbol" aria-hidden="true">${symbol({id:'bonus'})}</span><span class="odds-count">3</span><span class="odds-rate">FREE SPINS</span></div><div class="odds-special" data-symbol="wild"><span class="odds-symbol" aria-hidden="true">${symbol({id:'wild'})}</span><span class="odds-rate">SUBSTITUTE</span></div></div></div>`;
}
function setRuleSheet(open,kind=$('menu-rules')?.dataset.sheetKind||'rules'){
 const sheet=$('menu-rules'),book=$('show-rules'),chest=$('show-odds'),button=kind==='odds'?chest:book;if(!sheet||!button)return;
 const previous=sheet.dataset.sheetKind||'rules',switching=open&&!sheet.hidden&&previous!==kind,source=open?RuleSheetMotion.sourceBox(button):null;
 if((!open||switching)&&!sheet.hidden)RuleSheetMotion.dismiss(sheet);RuleSheetMotion.cancel();
 if(!open||switching)RulePages.hide();
 if(previous==='rules'&&(!open||kind!=='rules'))GameControls.restoreRuleHover(book);
 book.setAttribute('aria-pressed',String(open&&kind==='rules'));book.setAttribute('aria-expanded',String(open&&kind==='rules'));
 chest.setAttribute('aria-pressed',String(open&&kind==='odds'));chest.setAttribute('aria-expanded',String(open&&kind==='odds'));
 if(open){
  if(kind==='rules')book.classList.remove('rule-hover-held');
  if(previous!==kind){sheet.dataset.sheetKind=kind;RulePages.setContent(kind==='odds'?oddsContents():ruleContents());}
  $('rule-sheet-title').textContent=kind==='odds'?'ODDS':'GAME RULE';$('rule-sheet-close').setAttribute('aria-label',kind==='odds'?'Close odds':'Close game rules');
 }
 if(open===sheet.hidden||switching)gameAudio?.turn(open);
 sheet.hidden=!open;
 if(open){GameControls.sync();RulePages.show();RuleSheetMotion.play(sheet,button,source,{keepDismissal:switching});$(kind==='odds'?'rule-sheet-copy':'rule-sheet-title').focus({preventScroll:true});}
 else button.focus({preventScroll:true});
}
function lastRound(){gameAudio?.turn(true);if(!s.lastResult){show('<h2>回合明細</h2><p>尚未完成旋轉。</p>');return;}const r=s.lastResult;const note=r.outcome?`加權展示 · ${r.outcome.id} · 第 ${r.outcome.index+1} 手`:(r.mathProfile==='test-scenario-or-contract'?'指定情境／舊契約':'排列帶測試／舊回合');show(`<h2>回合明細</h2><p>${note}<br><span style="overflow-wrap:anywhere">${r.roundId}</span> · ${r.mode==='free'?'免費旋轉':'主遊戲'}<br>基準下注 ${money(r.betCents)} · 技能後組合 ${r.ways} Ways</p><ul class="entry-list">${r.winEntries.map(e=>`<li>${NAMES[e.symbolId]} ${e.reels}輪 · ${e.ways} Ways<br>普通 ${e.plainWays} Ways／角色 ${e.heroWays} Ways · Ways加成 ×${e.waysFactor} · 角色倍率 ×${e.multiplier}<br>贏分 ${money(e.win)}${e.capAdjustment?' · 上限截斷前 '+money(e.rawWin):''}</li>`).join('')||'<li>沒有中獎組合</li>'}</ul><div class="amount-row"><span>本回合贏分</span><strong>${money(r.roundWin)}</strong></div><button class="primary" id="download-round">下載結果 JSON</button>`);$('download-round').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=r.roundId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};}
function syncMenuSound(){const button=$('menu-sound');if(!button)return;button.setAttribute('aria-pressed',String(s.sound));button.setAttribute('aria-label',s.sound?'關閉音效':'開啟音效');$('menu-sound-state').textContent=s.sound?'ON':'OFF';}
function toggleSound(){
 s.sound=!s.sound;persist();update();
 if(s.sound&&!s.offer&&!s.summary)gameAudio?.unlock();
}
function openMenu(){
 RulePages.destroy();
 show(`<h2 id="game-menu-title" class="settings-menu-title auto-menu-title"><span class="auto-title-rune" aria-hidden="true">✦</span><span class="auto-title-text">MENU</span><span class="auto-title-flourish" aria-hidden="true"></span></h2><section id="menu-rules" class="rule-sheet" data-sheet-kind="rules" aria-labelledby="rule-sheet-title" hidden><div class="rule-sheet-fill" aria-hidden="true"></div><div class="rule-sheet-art" style="--rule-art:url('./assets/images/menu-objects/rules-sheet-no-clasp.webp')" aria-hidden="true"></div><div class="rule-sheet-icon-shadow" aria-hidden="true"><img src="./assets/images/menu-objects/rule-open-fan.webp" alt=""></div><header class="rule-sheet-heading"><h3 id="rule-sheet-title" tabindex="-1">GAME RULE</h3><button type="button" id="rule-sheet-close" class="rule-sheet-close" aria-label="Close game rules">×</button></header><div class="rule-copy-viewport"><div id="rule-sheet-copy" class="rule-sheet-copy" role="region" aria-label="遊戲規則內容" tabindex="0">${ruleContents()}</div></div><button type="button" id="rule-page-prev" class="rule-page-arrow rule-page-arrow-prev" aria-label="Previous rule page" hidden><span aria-hidden="true"><img class="rule-arrow-art" src="./assets/images/menu-objects/rule-arrow-faceted-gold.webp" alt=""></span></button><button type="button" id="rule-page-next" class="rule-page-arrow rule-page-arrow-next" aria-label="Next rule page"><span aria-hidden="true"><img class="rule-arrow-art" src="./assets/images/menu-objects/rule-arrow-faceted-gold.webp" alt=""></span></button><nav class="rule-sheet-foot" aria-label="Rule pages"><span><span id="rule-page-number" aria-live="polite">1 / 1</span><small>左右滑動換頁</small></span></nav></section><div class="menu-opening-energy" aria-hidden="true"></div><div id="game-menu" class="settings-menu" role="group" aria-labelledby="game-menu-title"><button type="button" id="menu-sound" class="settings-option" aria-pressed="${s.sound}" aria-label="${s.sound?'關閉音效':'開啟音效'}"><span class="menu-option-art" aria-hidden="true">${GameControls.menuOptionArt('sound',true)}</span><span class="menu-option-label">SOUND <small id="menu-sound-state">${s.sound?'ON':'OFF'}</small></span></button><button type="button" id="show-rules" class="settings-option" aria-pressed="false" aria-expanded="false" aria-controls="menu-rules" aria-label="GAME RULE"><span class="menu-option-art" aria-hidden="true">${GameControls.menuOptionArt('info',true)}</span><span class="menu-option-label">GAME RULE</span></button><button type="button" id="show-odds" class="settings-option" aria-pressed="false" aria-expanded="false" aria-controls="menu-rules" aria-label="ODDS"><span class="menu-option-art" aria-hidden="true">${GameControls.menuOptionArt('odds',true)}</span><span class="menu-option-label">ODDS</span></button></div>`);
 GameControls.showSettingsMenuEffects();RuleSheetMotion.prepare($('menu-rules'));RulePages.mount($('menu-rules'));
 $('menu-sound').onclick=toggleSound;
 $('show-rules').onclick=()=>setRuleSheet($('menu-rules').hidden||$('menu-rules').dataset.sheetKind!=='rules','rules');
 $('rule-sheet-close').onclick=()=>setRuleSheet(false);
 $('show-odds').onclick=()=>setRuleSheet($('menu-rules').hidden||$('menu-rules').dataset.sheetKind!=='odds','odds');
}
$('menu').onclick=()=>lockedAction(()=>{gameAudio?.turn(true);openMenu();});
document.querySelectorAll('[data-ui]').forEach(el=>el.innerHTML=uiArt(el.dataset.ui));
$('menu-art').innerHTML=uiArt('menu');$('ledger-art').innerHTML=uiArt('ledger');
$('hint-portraits').innerHTML=HERO_DISPLAY_ORDER.map(h=>`<div class="hint-portrait" title="${HERONAME[h]} · ${SKILLS[h]}">${uiArt('portrait-'+HERO_ART[h])}</div>`).join('');
GameControls.mount(()=>({busy,free:!!s.fg,autoLeft:s.autoLeft,autoUnlimited:!!s.autoUnlimited,quickLevel:s.quickLevel}));

displayRestingBoard(s.lastResult?.winEntries.flatMap(e=>e.positions));update();if(!s.lastResult&&!s.pending)msg('示意盤面','按下旋轉，開始新回合');if(s.pending){settle();displayRestingBoard();msg('已恢復未完成回合','沿用已儲存的結果，沒有重新抽取或重複扣款');update();}if(s.fg?.played===0)waitForFreeEntry();persist();route();

})();
