/* Main-game audio. The game timeline owns when each cue plays. */
(()=>{'use strict';
const sampleRate=22050, tau=2*Math.PI;
const midi=n=>440*2**((n-69)/12);
const audioBase=document.currentScript?.src||document.baseURI;
const epicAudio=window.EpicWinAudio;
const samplePaths={
 ...epicAudio?.paths,
 turnUp:'../../assets/audio/SE_TurnUp.wav?v=4626bb14f1d5',
 turnDown:'../../assets/audio/SE_TurnDown.wav?v=330d6b0fceb8',
 blessing1:'../../assets/audio/SE_FeaBlessing_01.flac?v=20261227-b33797be61e8',
 blessing2:'../../assets/audio/SE_FeaBlessing_02.flac?v=20261227-6a9b5285811b',
 blessing3:'../../assets/audio/SE_FeaBlessing_03.flac?v=20261226-ade18196788c',
 blessing4:'../../assets/audio/SE_FeaBlessing_04.flac?v=20261226-011130988cf4',
 blessing5:'../../assets/audio/SE_FeaBlessing_05.flac?v=20270102-6b49c464129b',
 blessing6:'../../assets/audio/SE_FeaBlessing_06.flac?v=20261226-c629f0407008',
 blessing7:'../../assets/audio/SE_FeaBlessing_07.flac?v=20261226-a279a8d5c593',
 mageCall:'../../assets/audio/SE_FeaLighting_01.flac?v=20261222-bda201a46209',
 mageChant:'../../assets/audio/SE_FeaLighting_02.flac?v=20261222-ca4ab1e330d3',
 mageRing:'../../assets/audio/SE_FeaLighting_03.flac?v=20261222-8ae62f251169',
 mageField:'../../assets/audio/SE_FeaLighting_04.flac?v=20261222-03129af908f2',
 mageBolt:'../../assets/audio/SE_FeaLighting_05.flac?v=20261222-dbea4d91dd09',
 mageImpact:'../../assets/audio/SE_FeaLighting_06.flac?v=20261222-0928d6b309e4',
 swordReady:'../../assets/audio/SE_FeaSword_01.flac?v=20261221-e4b1a275ef46',
 swordShout:'../../assets/audio/SE_FeaSword_02.flac?v=20261221-0ac7e8677971',
 swordSkill:'../../assets/audio/SE_FeaSword_03.flac?v=20261221-5d73f4d70b9a',
 swordFirst:'../../assets/audio/SE_FeaSword_04.flac?v=20261221-6ceee44515a0',
 swordSecond:'../../assets/audio/SE_FeaSword_05.flac?v=20261221-f51c3b559981',
 swordSplit:'../../assets/audio/SE_FeaSword_06.flac?v=20261221-10a1042d97e8',
 featureWin:'../../assets/audio/SE_FeaRing.flac?v=20261217-92d3aab7ae59',
 featureFog:'../../assets/audio/SE_DarkFog.flac?v=20261218-fa006ceb1306',
 demonVoc:'../../assets/audio/SE_DemonVoc.wav?v=20270102-c68cc0056919',
 featureEntryCue:'../../assets/audio/SE_SwordUns_01.flac?v=20261217-ac1583e15e18',
 featureDrum:'../../assets/audio/ME_EpicWin_02.flac?v=20261218-8ced8b3aa4a5',
 featureStart:'../../assets/audio/SE_WolfHowling.flac?v=20261217-3d75ee203adf',
 featureGlass:'../../assets/audio/SE_GlassBreak.flac?v=20261228-da4d0126f5cd',
 elixirLand:'../../assets/audio/SE_Retrigger.flac?v=20261220-953a9fdb8e1c',
 elixirFly:'../../assets/audio/SE_FreeFea_01.mp3?v=20261220-bf80bf4cea90',
 elixirCredit:'../../assets/audio/SE_FreeFea_02.flac?v=20261220-57fd659bdc7f',
 featureEnd:'../../assets/audio/ME_FG_END_01.flac?v=20261217-bde02ff94297',
 wildChange:'../../assets/audio/SE_WildChange.flac?v=20270101-fa3cd40e62e0',
 listen:'../../assets/audio/ME_Anticipation.flac?v=20261212-030ff3cec442',
 city:'../../assets/audio/BGM_Main_01.flac?v=20261215-865653ac8ee2',
 free:'../../assets/audio/BGM_Free_01.flac?v=20261216-ddc33b23d4ad',
 reelStop:'../../assets/audio/SE_Reel_Stop.flac',
 spin:'../../assets/audio/SE_Spin.flac?v=20261220-4ef70f9364c8',
 fgFireOut:'../../assets/audio/SE_Fire_01.flac?v=20261228-f2499d376eed',
 bonusHit1:'../../assets/audio/SE_Hit_01.mp3?v=20261212-dbaa0628c421',
 bonusHit2:'../../assets/audio/SE_Hit_02.flac?v=20261212-99ebfb99512f',
 bonusHit3:'../../assets/audio/SE_Hit_03.flac?v=20261213-849167fcfa24',
 insWinLow:'../../assets/audio/SE_InsWin_01.ogg?v=20261212-fab599d04809',
 insWinMid:'../../assets/audio/SE_InsWin_02.ogg?v=20261212-a90dd9ecf39b',
 insWinHigh:'../../assets/audio/SE_InsWin_03.ogg?v=20261212-d5060e1d6d7f',
 win100:'../../assets/audio/SE_100x_01.flac',
 normalWin:'../../assets/audio/SE_NorWin_01.flac?v=20261228-pre-award',
 mega01:'../../assets/audio/ME_MegaWin_01.flac?v=20261229-c4fa914ee83c',
 mega02:'../../assets/audio/ME_MegaWin_02.flac?v=20261229-e3a7378a842a',
 mega03:'../../assets/audio/ME_MegaWin_03.flac?v=20261229-627eea630428',
 mega04:'../../assets/audio/ME_MegaWin_04.flac?v=20261229-e7b58a534102',
 mega05:'../../assets/audio/ME_MegaWin_05.flac?v=20261229-9bdd4e65416a',
 megaVoc:'../../assets/audio/ME_MegaWinVoc_01.flac?v=20261229-9083072e2893',
 bigVoc:'../../assets/audio/ME_BigWinVoc_01.flac?v=20261226-46e3cfbd3360',
 big:'../../assets/audio/ME_BigWin_01.mp3?v=20261208-bigwin-voice',
 superVoc:'../../assets/audio/ME_SuperWinVoc_01.flac?v=20261226-2a0251064a24',
 super:'../../assets/audio/ME_SuperWin_01.mp3?v=20261211-49afce04ac8f'
};
const masterLevel=1;
const bgmPlaybackRate=1;
const freeLoopStart=8;
const freeLoopBlend=.012;
const loopFadeMs=130;
const featureMusicAfterCue=.1;
const fgEndOverlapMs=500;
const fgEndContinueFadeMs=3000;
const fgEndCityOverlap=2;
const bgmForMode={main:'city','free-entry':'free',free:'free'};
const awardBusLevel=1;
const megaMixLevel=1;
const featureStartLevel=.4;
const featureStartMusicLevel=.72;
// Keep either entry alone to use a single playback option after the comparison.
// Voice playback is independent of the backing track. Register new clips in samplePaths when available.
const awardVoices={big:'bigVoc',super:'superVoc',mega:'megaVoc',epic:'epicVoc'};
const awardLevels={bigVoc:1,big:1,superVoc:1,super:1,megaVoc:1,epicVoc:1};
// [offset, duration, start Hz, end Hz, volume, waveform]
const cues={
 reelStart:[[0,.14,135,305,.2,'triangle'],[.03,.105,1250,690,.16,'noise']],
 reelStop:[[0,.085,220,102,.21,'triangle'],[0,.05,900,380,.2,'noise']],
 crystal:[[0,.27,925,910,.11,'sine'],[.046,.18,1318,1310,.065,'triangle']],
 transform:[[0,.18,353,1175,.11,'sine'],[.105,.22,1397,1340,.12,'triangle']],
 win:[[0,.19,659,653,.12,'triangle'],[.078,.23,880,880,.095,'sine']],
 extraSpin:[[0,.15,980,980,.12,'sine']],
 done:[[0,.27,784,784,.15,'triangle'],[.042,.35,1175,1165,.095,'sine']],
 chest:[[0,.13,390,150,.21,'noise'],[.025,.12,134,65,.23,'sine'],[.079,.22,990,892,.11,'triangle'],[.135,.16,1320,1140,.08,'triangle']],
 warriorHero:[[0,.14,750,345,.17,'noise'],[.085,.22,291,192,.12,'triangle']],
 mageHero:[[0,.21,262,469,.12,'sine'],[.12,.22,554,720,.08,'triangle']],
 priestHero:[[0,.27,523,523,.11,'sine'],[.035,.33,784,784,.075,'sine']],
 warriorCharge:[[0,.36,370,780,.12,'noise'],[.02,.31,123,188,.12,'triangle']],
 cutOne:[[0,.13,2500,750,.22,'noise'],[.045,.17,510,230,.14,'triangle']],
 cutTwo:[[0,.15,2050,425,.25,'noise'],[.026,.24,142,48,.26,'sine'],[.12,.2,1280,900,.095,'triangle']],
 splitPeak:[[0,.21,1200,1140,.1,'sine'],[.032,.16,1690,1490,.07,'triangle']],
 mageCharge:[[0,.38,156,420,.123,'triangle'],[.11,.17,1530,790,.11,'noise']],
 mageStrike:[[0,.19,1810,470,.27,'noise'],[.012,.24,181,49,.25,'triangle'],[.12,.26,830,660,.08,'sine']],
 priestWind:[[0,.43,475,1750,.125,'noise'],[.13,.31,220,436,.08,'sine']],
 priestWing:[[0,.27,1240,385,.16,'noise'],[.06,.24,659,735,.075,'triangle']],
 priestFly:[[0,.37,415,970,.092,'sine']],
 priestHit:[[0,.34,784,784,.14,'triangle'],[.08,.33,1175,1175,.07,'sine']],
 superSword:[[0,.2,1470,340,.27,'noise'],[0,.29,157,43,.29,'sine'],[.046,.26,420,185,.12,'triangle']],
 superBurst:[[0,.28,160,43,.29,'sine'],[0,.29,870,310,.2,'noise'],[.07,.26,1140,780,.13,'triangle'],[.15,.28,1640,1130,.09,'sine']],
 megaSeal:[[0,.44,166,379,.13,'sine'],[.14,.25,590,840,.092,'triangle']],
 megaFlash:[[0,.13,2150,940,.18,'noise'],[.013,.106,289,152,.17,'triangle']],
 megaStrike:[[0,.26,1970,395,.28,'noise'],[.005,.43,153,41,.29,'triangle'],[.17,.36,570,1110,.104,'sine']],
 epicWhite:[[0,.2,1640,430,.19,'noise'],[.041,.19,880,440,.13,'triangle']],
 epicPool:[[0,.32,1380,670,.17,'noise'],[.078,.26,1120,1080,.083,'sine'],[.16,.27,1690,1390,.08,'triangle']],
 epicGather:[[0,.53,460,1580,.12,'noise'],[.05,.54,190,450,.1,'sine']],
 epicGold:[[0,.43,143,41,.3,'sine'],[0,.28,2180,635,.23,'noise'],[.06,.54,659,659,.15,'triangle'],[.14,.5,1047,1047,.1,'sine']]
};
const themes={
 city:{beat:.48,chords:[[50,57,62,65],[46,53,58,62],[53,60,65,69],[48,55,60,64],[50,57,62,65],[43,50,55,58],[46,53,58,62],[45,52,57,61]],
  melody:[[74,77,81,79],[77,null,74,72],[69,72,77,81],[79,76,72,null],[74,77,81,84],[82,79,77,74],[70,74,77,81],[79,76,73,null]]},
 big:{beat:.32,chords:[[55,62,67,71],[60,67,72,76]],melody:[[71,74,79,null],[76,79,84,null]]},
 super:{beat:.31,chords:[[48,55,60,63],[51,58,63,67],[46,53,58,62],[48,55,60,67]],melody:[[60,67,72,67],[63,70,75,72],[62,65,70,75],[67,72,79,84]]},
 mega:{beat:.355,chords:[[47,54,59,62],[50,57,62,66],[45,52,57,61],[42,49,54,57]],melody:[[71,74,78,83],[81,78,74,78],[73,76,81,85],[81,78,76,73]]},
 epic:{beat:.39,chords:[[48,55,60,64],[45,52,57,60],[53,60,65,69],[55,62,67,71]],melody:[[72,76,79,84],[81,84,88,84],[81,84,89,91],[86,91,95,96]]}
};

let context,master,music,sfx,awardBus,megaBus,noise,enabled=false,mode=null,quick=0,award=null;
let reportTrack=null,awardTrack=null,featureEndTrack=null,awardVoiceEnd=0,cityReady=false;
let featureStartPending=false,featureStartTrack=null;
let featureWinPending=false,featurePreviewPending=false;
const featureEntryCueTracks=new Set(),featureStartTracks=new Set();
let fadingMusic=null,freeIntro=null;
const bgmOffsets={city:0,free:0};
const activeLoops=new Map(),wantedLoops=new Map(),buffers=new Map(),voices=new Set(),lastPlayed=new Map();
const samples=new Map();
let pendingTurn=null;
const featureEntrySamples=['featureWin','free','featureEntryCue','featureDrum'];
const featureStartSamples=['featureStart','featureGlass'];
const settledEntrySamples=new Set();
const awardVoiceTracks=new Set();
const ordinaryWinTracks=new Set();
const awardLayers=new Set();
const megaSamples=['mega01','mega02','mega03','mega04','mega05','megaVoc'];
const wildChangeTracks=new Set();
const featureWinTracks=new Set();
let mageTailEnd=0;
const swordTracks=new Set(),mageTracks=new Set(),blessingTracks=new Set();
let windowInactive=false,pageAway=false,pageFrozen=false,windowAudioPaused=false;
const backgrounded=()=>document.hidden||windowInactive||pageAway||pageFrozen;
// Visibility pauses playback without changing the saved SOUND preference.
const present=()=>Boolean(context&&enabled&&!backgrounded());
const audible=()=>present()&&mode!==null;
function fade(parameter,value,seconds=.04,time=context.currentTime){
 parameter.cancelScheduledValues(time);
 parameter.setTargetAtTime(value,time,seconds);
}
function makeBuffer(seconds){return context.createBuffer(1,Math.round(seconds*sampleRate),sampleRate);}
function makeNoise(seconds){
 const buffer=makeBuffer(seconds),data=buffer.getChannelData(0);let seed=0x5f356495;
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  data[i]=seed/2147483648-1;
 }
 return buffer;
}
function addNote(data,start,duration,note,volume,voice){
 const first=Math.round(start*sampleRate),frames=Math.min(data.length-first,Math.round(duration*sampleRate));
 const radians=tau*midi(note)/sampleRate;
 for(let i=0;i<frames;i++){
  const p=i/frames,phase=i*radians;
  const envelope=Math.min(1,p/(voice==='pad'?.24:.055),(1-p)/(voice==='pad'?.25:.14));
  const shape=voice==='pluck'?Math.exp(-3*p):1;
  const harmonic=voice==='bell'?2.01:2;
  data[first+i]+=(Math.sin(phase)+.22*Math.sin(harmonic*phase)+.075*Math.sin(phase*3))*envelope*shape*volume;
 }
}
function score(name){
 const {beat,chords,melody}=themes[name],buffer=makeBuffer(4*beat*chords.length),data=buffer.getChannelData(0);
 chords.forEach((chord,bar)=>{
  const barStart=bar*beat*4;
  addNote(data,barStart,beat*3.9,chord[0]-12,.135,'pad');
  chord.slice(1).forEach(note=>addNote(data,barStart,beat*3.95,note,.046,'pad'));
  for(let eighth=0;eighth<8;eighth++){
   addNote(data,barStart+eighth*beat*.5,beat*.46,chord[[0,2,1,3,0,2,1,3][eighth]]+(name==='mega'?12:0),.073,'pluck');
  }
  melody[bar].forEach((note,beatIndex)=>{
   if(note!==null)addNote(data,barStart+beatIndex*beat,beat*.91,note,.108,name==='epic'?'bell':'lead');
  });
 });
 return buffer;
}
function texture(name){
 const duration={reels:.4,listen:.78,count:.178,fire:1.6,pool:1.15,town:3.2}[name];
 const buffer=makeBuffer(duration),data=buffer.getChannelData(0),random=noise.getChannelData(0);
 let filtered=0;
 for(let i=0;i<data.length;i++){
  const time=i/sampleRate,p=i/data.length;
  filtered+=(random[i]-filtered)*(name==='town'?.018:.17);
  const taper=Math.min(1,p*18,(1-p)*18);
  if(name==='reels')data[i]=(filtered*.32+Math.sin(tau*100*time)*.15)*(.56+.44*Math.sin(tau*20*time))*taper;
  else if(name==='count')data[i]=(Math.sin(tau*1046*time)*.24+filtered*.12)*Math.exp(-34*time)*taper;
  else if(name==='listen')data[i]=Math.sin(tau*785*time)*.19*Math.max(0,Math.sin(tau*2*p))**2*taper;
  else data[i]=filtered*(name==='fire'?1.05:name==='pool'?.78:.55)*(.68+.32*Math.sin(tau*p))*taper;
 }
 return buffer;
}
function bufferFor(name){
 if(samples.has(name))return samples.get(name);
 if(!buffers.has(name))buffers.set(name,themes[name]?score(name):texture(name));
 return buffers.get(name);
}
function prepareFreeMusic(buffer){
 const {length,numberOfChannels,sampleRate}=buffer;
 const start=Math.round(freeLoopStart*sampleRate),frames=Math.round(freeLoopBlend*sampleRate);
 if(frames<2||start<frames||length-start<frames)return buffer;
 // Keep the opening outside the buffer that repeats in the browser.
 const intro=context.createBuffer(numberOfChannels,start,sampleRate);
 const loop=context.createBuffer(numberOfChannels,length-start,sampleRate);
 const tail=loop.length-frames;
 for(let channel=0;channel<numberOfChannels;channel++){
  const original=buffer.getChannelData(channel);
  intro.copyToChannel(original.subarray(0,start),channel);
  loop.copyToChannel(original.subarray(start),channel);
  const data=loop.getChannelData(channel);
  for(let i=0;i<frames;i++){
   const mix=(1-Math.cos(Math.PI*i/(frames-1)))/2;
   data[tail+i]=data[tail+i]*(1-mix)+original[start-frames+i]*mix;
  }
 }
 freeIntro=intro;
 return loop;
}
async function loadSample(name,path){
 try{
  const response=await fetch(new URL(path,audioBase));
  if(!response.ok)throw Error('HTTP '+response.status);
  const buffer=await context.decodeAudioData(await response.arrayBuffer());
  samples.set(name,name==='free'?prepareFreeMusic(buffer):buffer);
  if(pendingTurn?.name===name){
   const age=performance.now()-pendingTurn.at;
   pendingTurn=null;
   if(age<300)playSample(name,1,sfx);
  }
 }catch(error){console.warn('Game audio sample unavailable: '+name,error);}
 finally{
  if(name==='city')cityReady=true;
  if(featureEntrySamples.includes(name)||featureStartSamples.includes(name))settledEntrySamples.add(name);
  if(featurePreviewPending && name==='featureWin')syncFeaturePreview();
  if(name==='city'||settledEntrySamples.has(name))syncBackground();
  if(name==='listen'&&samples.has(name)&&wantedLoops.has('listen'))setLoop('listen','listen',1);
 }
}
function stopLoopSources(run,when){
 run.source.stop(when);
 run.intro?.stop(when);
}
function stopPlayingLoop(key,fadeAt){
 const run=activeLoops.get(key);if(!run)return;
 const at=fadeAt??context.currentTime;
 if(at<run.startedAt){
  stopLoopSources(run,at);
  activeLoops.delete(key);
  return;
 }
 const stopAt=at+loopFadeMs/1000;
 if(key==='music'){
  const position=run.offset+(at-run.startedAt)*bgmPlaybackRate;
  const loopDuration=run.source.buffer.duration,duration=run.introDuration+loopDuration;
  bgmOffsets[run.name]=position<duration?position:run.introDuration+(position-duration)%loopDuration;
  stopFadingMusicAt(stopAt);
  fadingMusic={source:run.source,intro:run.intro,stopAt};
 }
 run.gain.gain.cancelScheduledValues(at);
 run.gain.gain.setTargetAtTime(0,at,.026);
 stopLoopSources(run,stopAt);
 activeLoops.delete(key);
 return stopAt;
}
function stopFadingMusicAt(when){
 if(!fadingMusic||fadingMusic.stopAt<=when)return;
 fadingMusic.stopAt=when;
 stopLoopSources(fadingMusic,when);
}
function syncLoop(key,when){
 const wanted=wantedLoops.get(key);
 if(!audible()||!wanted){stopPlayingLoop(key);return;}
 const {name,level,speed}=wanted,buffer=bufferFor(name);
 let run=activeLoops.get(key);
 if(run&&run.source.buffer!==buffer){
  const fadeAt=when===undefined?undefined:Math.max(context.currentTime,when-loopFadeMs/1000);
  stopPlayingLoop(key,fadeAt);
  run=null;
 }
 if(run){
  const waiting=context.currentTime<run.startedAt;
  fade(run.gain.gain,level,waiting ? .065 : .08,waiting ? run.startedAt : context.currentTime);
  fade(run.source.playbackRate,speed,.055);
  return;
 }
 const source=context.createBufferSource(),gain=context.createGain();
 source.buffer=buffer;source.loop=true;source.playbackRate.value=speed;gain.gain.value=0;
 source.connect(gain);gain.connect(key==='music'||themes[name]?music:sfx);
 const startedAt=when??context.currentTime,offset=key==='music'?bgmOffsets[name]:0;
 const introBuffer=key==='music'&&name==='free'?freeIntro:null;
 const introDuration=introBuffer?.duration??0,introRemaining=Math.max(0,introDuration-offset);
 if(key==='music')stopFadingMusicAt(startedAt);
 let intro=null;
 if(introRemaining>0){
  intro=context.createBufferSource();intro.buffer=introBuffer;intro.playbackRate.value=speed;
  intro.connect(gain);intro.onended=()=>intro.disconnect();intro.start(startedAt,offset);
 }
 source.onended=()=>{
  if(fadingMusic?.source===source)fadingMusic=null;
  source.disconnect();gain.disconnect();
 };
 source.start(startedAt+introRemaining/speed,Math.max(0,offset-introDuration));
 fade(gain.gain,level,.065,startedAt);activeLoops.set(key,{source,intro,introDuration,gain,name,startedAt,offset});
}
function setLoop(key,name,level,speed=1,when){wantedLoops.set(key,{name,level,speed});syncLoop(key,when);if(key==='listen')syncMusic();}
function clearLoop(key){const wasListening=key==='listen'&&wantedLoops.has(key);wantedLoops.delete(key);syncLoop(key);if(wasListening)syncMusic();}
function syncMusic(){
 if(!present()){clearLoop('music');return;}
 const name=bgmForMode[mode];
 let musicStartAt;
 if(featureEndTrack){
  if(name!=='city'||featureEndTrack.cityStartAt===undefined){clearLoop('music');return;}
  musicStartAt=Math.max(context.currentTime,featureEndTrack.cityStartAt);
 }
 if(mode==='free-entry'&&featureWinPending){
  // After FeaRing, schedule the entry cue and music on the same clock.
  if(!featureEntrySamples.every(sample=>settledEntrySamples.has(sample)))return;
  featureWinPending=false;
  const startAt=context.currentTime, track=playFeatureWin(startAt);
  const entryEnd=startAt+(track?.source.buffer.duration??0);
  musicStartAt=entryEnd+featureMusicAfterCue;
  // Schedule both layers from the same FeaRing endpoint, even if the BGM failed.
  playFeatureLayer('featureEntryCue',1,entryEnd,featureEntryCueTracks);
  playFeatureLayer('featureDrum',1,entryEnd,featureEntryCueTracks);
 }
 if(mode==='free'&&featureStartPending&&featureStartSamples.every(sample=>settledEntrySamples.has(sample))){
  featureStartPending=false;
  const when=context.currentTime;
  // Only the howl controls the original music ducking interval.
  featureStartTrack=playFeatureLayer('featureStart',featureStartLevel,when,featureStartTracks);
  playFeatureLayer('featureGlass',1,when,featureStartTracks);
 }
 if(name==='city'?cityReady:name==='free'&&samples.has(name)){
  const ducked=award?.timing||awardTrack||wantedLoops.has('listen')||
   [...awardLayers].some(track=>!track.megaTail);
  const sceneLevel=featureStartTrack?featureStartMusicLevel:1;
  setLoop('music',name,ducked ? .2 : sceneLevel,bgmPlaybackRate,musicStartAt);
 }else clearLoop('music');
}
function syncBackground(){
 if(!context)return;
 if(backgrounded()){
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.value=0;
 }else fade(master.gain,present() ? masterLevel : 0);
 syncMusic();
 if(mode==='main')setLoop('ambience','town',.13);
 else clearLoop('ambience');
 for(const key of wantedLoops.keys())if(key!=='music'&&key!=='ambience')syncLoop(key);
}
function syncWindowAudio(){
 syncBackground();
 if(!context)return;
 if(backgrounded()){
  pendingTurn=null;
  // Do not rely on a fade timer: a locked WebView may stop scheduling JS.
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.value=0;
  master.gain.setValueAtTime(0,context.currentTime);
  if(!windowAudioPaused){
   windowAudioPaused=true;
   // One-shot cues belong to the visible animation; never replay stale cues.
   for(const source of voices)source.stop();
   voices.clear();
   for(const tracks of [awardVoiceTracks,ordinaryWinTracks,awardLayers,wildChangeTracks,featureWinTracks,swordTracks,mageTracks,blessingTracks,featureEntryCueTracks,featureStartTracks])tracks.clear();
   reportTrack=awardTrack=featureEndTrack=featureStartTrack=null;
   featureStartPending=featureWinPending=featurePreviewPending=false;
   awardVoiceEnd=0;
  }
  if(context.state!=='suspended'&&context.state!=='closed')context.suspend().then(()=>{
   if(!backgrounded()&&enabled)syncWindowAudio();
  }).catch(()=>{});
 }else{
  windowAudioPaused=false;
  if(enabled&&context.state!=='running'&&context.state!=='closed')context.resume().then(()=>{
   if(backgrounded())syncWindowAudio();
  }).catch(()=>{});
 }
}
function setState(sound,nextMode,level=0){
 nextMode=nextMode===true?'main':nextMode||null;
 const modeChanged=mode!==nextMode;
 if(sound===enabled&&!modeChanged&&quick===level)return;
 if(!sound||nextMode!=='free')stopFeatureStart();
 if(!sound||bgmForMode[nextMode]!=='free')stopFeatureLayers(featureEntryCueTracks);
 if(!sound||nextMode!=='free-entry')featureWinPending=false;
 if(!sound||nextMode!=='main')featurePreviewPending=false;
 if(bgmForMode[nextMode]==='free'&&bgmForMode[mode]!=='free'){bgmOffsets.free=0;stopFeatureEndTrack();}
 if(!sound)pendingTurn=null;
 enabled=sound;mode=nextMode;quick=level;
 if(!enabled||modeChanged){stopFeatureLayers(swordTracks);stopFeatureLayers(mageTracks);stopFeatureLayers(blessingTracks);stopReportTrack();stopAwardTrack();}
 if(modeChanged)clearLoop('listen');
 if(!enabled){stopAwardVoices();stopOrdinaryWinTracks();stopWildChangeTracks();stopFeatureWinTracks();stopFeatureEndTrack();}
 syncBackground();
}
function startFree(sound,level){
 featureStartPending=sound;
 setState(sound,'free',level);
 unlock();
}
function unlock(){
 if(!enabled||backgrounded())return;
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
 try{
  if(!context){
   context=new Audio();master=context.createGain();music=context.createGain();sfx=context.createGain();awardBus=context.createGain();megaBus=context.createGain();
   const compressor=context.createDynamicsCompressor();
   compressor.threshold.value=-14;compressor.ratio.value=3;
   master.gain.value=0;music.gain.value=1;sfx.gain.value=1;awardBus.gain.value=awardBusLevel;megaBus.gain.value=megaMixLevel;
   music.connect(master);sfx.connect(master);awardBus.connect(master);megaBus.connect(master);master.connect(compressor);compressor.connect(context.destination);
   noise=makeNoise(4);
   for(const [name,path] of Object.entries(samplePaths))loadSample(name,path);
   syncBackground();
  }
  syncWindowAudio();
 }catch(error){console.warn('Temporary game audio unavailable',error);}
}
function play(cue,amount=1,minInterval=0){
 const recipe=cues[cue];
 if(!recipe||!audible()||voices.size>=26)return;
 const now=context.currentTime;
 if(now-(lastPlayed.get(cue)??-Infinity)<minInterval)return;
 lastPlayed.set(cue,now);
 if(cue==='reelStop'&&playSample(cue,1,sfx))return;
 if(cue==='reelStart'&&playSample('spin',amount,sfx))return;
 for(const [offset,length,start,end,volume,wave] of recipe){
  const at=now+offset,gain=context.createGain();let source,filter;
  if(wave==='noise'){
   source=context.createBufferSource();source.buffer=noise;filter=context.createBiquadFilter();filter.type='bandpass';filter.Q.value=.64;
   filter.frequency.setValueAtTime(start,at);filter.frequency.exponentialRampToValueAtTime(end,at+length);
   source.connect(filter);filter.connect(gain);
  }else{
   source=context.createOscillator();source.type=wave;source.frequency.setValueAtTime(start,at);
   source.frequency.exponentialRampToValueAtTime(end,at+length);source.connect(gain);
  }
  gain.gain.setValueAtTime(.0001,at);
  gain.gain.linearRampToValueAtTime(volume*amount,at+Math.min(.018,length*.23));
  gain.gain.exponentialRampToValueAtTime(.0001,at+length);gain.connect(sfx);
  voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();filter?.disconnect();gain.disconnect();};
  source.start(at);source.stop(at+length+.008);
 }
}

function playSample(name,level,bus,onEnd,when=0,offset=0,duration){
 const buffer=samples.get(name);
 // Future EPIC cues are a bounded score, not 20 simultaneous sound effects.
 if(!buffer||!audible()||(voices.size>=26&&when<=context.currentTime))return null;
 const source=context.createBufferSource(),gain=context.createGain();
 const track={source,gain};
 source.buffer=buffer;gain.gain.value=level;
 source.connect(gain);gain.connect(bus);
 voices.add(source);
 source.onended=()=>{
  voices.delete(source);source.disconnect();gain.disconnect();
  onEnd?.(track);
 };
 if(duration!==undefined)source.start(when,offset,duration);
 else if(offset>0)source.start(when,offset);
 else source.start(when);
 return track;
}
// Fade only the presentation being skipped. Scene music has its own ducking envelope.
function fadeSkippedWin(){
 if(!context)return;
 const at=context.currentTime,end=at+.25;
 function release(track){
  if(!track)return;
  if(track.scheduledAt>at){track.source.stop(at);return;}
  const level=track.gain.gain;
  const current=level.value;
  level.cancelScheduledValues(at);
  level.setValueAtTime(current,at);
  level.linearRampToValueAtTime(0,end);
  track.source.stop(end);
  track.intro?.stop(end);
 }
 release(reportTrack);reportTrack=null;
 release(awardTrack);awardTrack=null;
 for(const tracks of [ordinaryWinTracks,awardLayers,blessingTracks,swordTracks,mageTracks]){
  for(const track of tracks)release(track);
  tracks.clear();
 }
 for(const key of ['count','awardMusic','awardBed']){
  wantedLoops.delete(key);release(activeLoops.get(key));activeLoops.delete(key);
 }
}
function fadeOutTrack(track){
 if(!track)return;
 if(track.scheduledAt>context.currentTime){track.source.stop();return;}
 fade(track.gain.gain,0,.014);
 track.source.stop(context.currentTime+.06);
}
function stopReportTrack(){fadeOutTrack(reportTrack);reportTrack=null;}
function stopOrdinaryWinTracks(){for(const track of ordinaryWinTracks)fadeOutTrack(track);ordinaryWinTracks.clear();}
function stopWildChangeTracks(){for(const track of wildChangeTracks)fadeOutTrack(track);wildChangeTracks.clear();}
function stopFeatureWinTracks(){for(const track of featureWinTracks)fadeOutTrack(track);featureWinTracks.clear();}
function playFeatureWin(when){
 return playFeatureLayer('featureWin',1,when,featureWinTracks);
}
function syncFeaturePreview(){
 if(!featurePreviewPending||!context||!settledEntrySamples.has('featureWin'))return;
 featurePreviewPending=false;
 playFeatureWin(context.currentTime);
}
function stopAwardTrack(){
 fadeOutTrack(awardTrack);awardTrack=null;
 for(const track of awardLayers)fadeOutTrack(track);
 awardLayers.clear();
}
function playAwardLayer(name,offset=0,when=0,duration,bus=megaBus){
 const track=playSample(name,1,bus,ended=>{
  awardLayers.delete(ended);
  if(!awardLayers.size)syncBackground();
 },when,offset,duration);
 if(track){track.scheduledAt=when;awardLayers.add(track);}
 return track;
}
function playEpicLayers(){
 const start=context.currentTime;
 playAwardVoice('epicVoc',start+epicAudio.voiceAt);
 for(const [name,at,offset,duration] of epicAudio.cues){
  playAwardLayer(name,offset,start+at,duration,awardBus);
 }
}
function playFeatureLayer(name,level,when,tracks){
 const track=playSample(name,level,sfx,ended=>{
  tracks.delete(ended);
  if(ended===featureStartTrack){featureStartTrack=null;syncMusic();}
 },when);
 if(track)tracks.add(track);
 return track;
}
function stopFeatureLayers(tracks){
 for(const track of tracks)fadeOutTrack(track);
 tracks.clear();
}
function stopFeatureStart(){
 featureStartPending=false;
 featureStartTrack=null;
 stopFeatureLayers(featureStartTracks);
}
function stopFeatureEndTrack(){fadeOutTrack(featureEndTrack);featureEndTrack=null;}
function fadeFeatureEnd(){
 const track=featureEndTrack;
 if(!track)return;
 const at=context.currentTime;
 const stopAt=Math.min(track.naturalEndAt,at+fgEndContinueFadeMs/1000);
 track.cityStartAt=Math.max(at,stopAt-fgEndCityOverlap);
 if(stopAt<=at)return;
 fade(track.gain.gain,0,(stopAt-at)/5,at);
 track.source.stop(stopAt);
}
// The voice WAV starts on the same timeline as the mix, including its lead-in.
// Keep award voices and their queue through both SKIP stages. SOUND off still stops them.
function playAwardVoice(name,startAt){
 const when=Math.max(startAt,awardVoiceEnd);
 const track=playSample(name,awardLevels[name],name==='megaVoc'?megaBus:awardBus,ended=>awardVoiceTracks.delete(ended),when);
 if(!track)return null;
 track.scheduledAt=when;
 awardVoiceTracks.add(track);
 awardVoiceEnd=when+track.source.buffer.duration;
 return track;
}
function stopAwardVoices(){
 for(const track of awardVoiceTracks)fadeOutTrack(track);
 awardVoiceTracks.clear();
 awardVoiceEnd=0;
}
function playAwardMix(tier){
 const voice=awardVoices[tier];
 if(!voice||!audible())return null;
 const startAt=context.currentTime;
 const track=samplePaths[tier]?playSample(tier,awardLevels[tier],awardBus,ended=>{
  if(awardTrack!==ended)return;
  awardTrack=null;syncBackground();
 },startAt):null;
 playAwardVoice(voice,startAt);
 return track;
}

// Trimmed stems start at sample zero. Delays in seconds follow the 00 reference
// relative to the priest nudge, unfold, flight and impact events, respectively.
const blessingCues={
 NUDGE_START:{fallback:'priestWind',layers:[[3,0],[4,0],[2,.301]]},
 PRIEST_UNFOLD_START:{fallback:'priestWing',layers:[[5,.324]]},
 PRIEST_FLIGHT_START:{fallback:'priestFly',layers:[[1,.209]]},
 PRIEST_IMPACT:{fallback:'priestHit',layers:[[6,0],[7,.006]]}
};
function playBlessing(type){
 if(!audible())return;
 const {layers,fallback}=blessingCues[type],at=context.currentTime+.005;
 // PriestX2FX runs at 4/3 speed in quick mode. Keep the original sample pitch.
 const scale=quick ? .75 : 1;
 let played=false;
 for(const [id,delay] of layers){
  if(playFeatureLayer('blessing'+id,1,at+delay*scale,blessingTracks))played=true;
 }
 if(!played)play(fallback,1,.07);
}
function playMageRing(at){
 if(!playFeatureLayer('mageRing',1,at,mageTracks))play('mageHero',.72,.11);
}
function playMageBolt(at){
 playFeatureLayer('mageBolt',1,at,mageTracks);
 playFeatureLayer('mageChant',1,at+.004,mageTracks);
}
function roundEvent(type,data){
 switch(type){
  case 'FG_GATE_MIST_START':{
   if(!audible())break;
   const at=context.currentTime;
   playFeatureLayer('featureFog',1,at,featureWinTracks);
   const voiceAt=at+.450;
   const voice=playFeatureLayer('demonVoc',1,voiceAt,featureWinTracks);
   if(voice)voice.scheduledAt=voiceAt;
   break;
  }
  case 'FG_WIN_PULSE_START':{
   if(data.cycle!==1)break;
   if(data.previewOnly){featurePreviewPending=enabled;syncFeaturePreview();break;}
   featureWinPending=enabled;
   setState(enabled,'free-entry',quick);
   break;
  }
  case 'BONUS_EFFECT_START':{
   const track=playSample('wildChange',1,sfx,ended=>wildChangeTracks.delete(ended));
   if(track)wildChangeTracks.add(track);else play('transform',1,.07);
   break;
  }
  case 'RESULT_COMMITTED':
   stopFeatureLayers(blessingTracks);clearLoop('listen');stopAwardTrack();syncBackground();
   // Each free spin has just consumed one count. Elixir credits and redraws never spend a spin.
   if(mode==='free')playSample('fgFireOut',1,sfx);
   else play('reelStart',1);
   break;
  case 'REEL_STOP':play('reelStop',data.col===4?1.08:.82,quick ? .095 : .055);break;
  case 'BONUS_ARRIVAL_START':{
   if(data.order>=3)clearLoop('listen');
   const name=({1:'bonusHit1',2:'bonusHit2',3:'bonusHit3'})[data.order];
   if(!name||!playSample(name,1,sfx))play('crystal',1,.07);
   break;
  }
  case 'BONUS_TRIGGER_FLASH':clearLoop('listen');break;
  case 'ALL_REELS_STOPPED':clearLoop('reels');clearLoop('listen');break;
  case 'BONUS_ANTICIPATION_START':setLoop('listen','listen',samples.has('listen')?1:.47);break;
  case 'BONUS_ANTICIPATION_END':clearLoop('listen');break;
  case 'NUDGE_START':{
   // The displayed warrior uses the engine's mage id.
   if(data.hero==='cleric')break; // Mage audio starts with its own ring summon.
   if(data.hero==='warrior'){playBlessing(type);break;} // Priest audio follows its own nudge, not reel 5.
   if(data.hero!=='mage')break;
   if(!audible())break;
   const start=Math.max(context.currentTime,mageTailEnd);
   mageTailEnd=0;
   if(!playFeatureLayer('swordReady',1,start,swordTracks))play('warriorHero',.72,.11);
   if(!playFeatureLayer('swordSkill',1,start,swordTracks))play('warriorCharge',1,.07);
   break;
  }
  case 'MAGE_RING_SUMMON_START':
   if(audible())playMageRing(context.currentTime);
   break;
  case 'MAGE_WILD_FLASH_START':{
   if(!audible()||!data.targets.length)break;
   const at=context.currentTime;
   if(data.reduced)playMageRing(at); // No ring summon in reduced motion.
   if(!playFeatureLayer('mageField',1,at,mageTracks))play('mageCharge',1,.07);
   playFeatureLayer('mageCall',1,at+.200,mageTracks);
   // Reduced motion omits both preflashes. Keep the reference spacing for the voice.
   if(data.reduced){
    playMageBolt(at+.841);
    playFeatureLayer('mageImpact',1,at+1.352,mageTracks);
   }
   break;
  }
  case 'MAGE_FX_CHARGE_1':
   // 06 contains both preflashes. One sound per cast, independent of target count.
   if(audible())playMageBolt(context.currentTime);
   break;
  case 'MAGE_CONVERT_HIT':
   if(!data.reduced&&!playFeatureLayer('mageImpact',1,0,mageTracks))play('mageStrike',1,.07);
   break;
  case 'MAGE_CONVERT_END':
   // Retire only this cast's tails and pending reduced-motion cues before the sword.
   if(data.beforeSplit&&mageTracks.size){
    stopFeatureLayers(mageTracks);
    mageTailEnd=context.currentTime+.06; // fadeOutTrack stops the last source here.
   }
   break;
  case 'WARRIOR_SHOUT':playFeatureLayer('swordShout',1,0,swordTracks);break;
  case 'WARRIOR_STRIKE_START':
   if(!playFeatureLayer('swordFirst',1,0,swordTracks))play('cutOne',1,.07);
   break;
  case 'WARRIOR_SECOND_CUT_IMPACT':
   if(!playFeatureLayer('swordSecond',1,0,swordTracks))play('cutTwo',1,.07);
   break;
  case 'WARRIOR_SPLIT_ANIMATION_END':
   if(!data.splitSoundPending)break;
   // Fall through when the glint was skipped.
  case 'WARRIOR_SPLIT_PEAK':
   if(!playFeatureLayer('swordSplit',1,0,swordTracks))play('splitPeak',1,.07);
   break;
  case 'PRIEST_DOUBLE_START':if(!blessingTracks.size)setLoop('count','count',.22);break;
  case 'PRIEST_DOUBLE_END':clearLoop('count');if(!blessingTracks.size)play('done',.68,.105);break;
  case 'ROUND_WIN_POPUP_START':{
   stopReportTrack();
   // Use the real win/bet ratio when the central amount board enters.
   const validWin=Number.isSafeInteger(data.amount)&&data.amount>0&&Number.isSafeInteger(data.betCents)&&data.betCents>0;
   const ordinaryWin=validWin&&data.amount<15*data.betCents;
   const beforeAward=validWin&&['big','super','mega','epic'].includes(data.awardTier);
   const name=beforeAward?'normalWin':ordinaryWin?(data.amount<5*data.betCents?'insWinLow':data.amount<10*data.betCents?'insWinMid':'insWinHigh'):null;
   // Let ordinary wins ring out on natural exits.
   let track=null;
   if(beforeAward){track=reportTrack=playSample(name,1,sfx,ended=>{if(reportTrack===ended)reportTrack=null;});}
   else if(name){track=playSample(name,1,sfx,ended=>ordinaryWinTracks.delete(ended));if(track)ordinaryWinTracks.add(track);}
   if(!track&&ordinaryWin)play('win',1,.07);
   break;
  }
  case 'ROUND_WIN_POPUP_END':
   if(data.dismissed)fadeSkippedWin();
   else{stopReportTrack();clearLoop('count');}
   break;
  // Per bottle. EXTRA_SPIN_ADD announces the batch before either flight starts.
  case 'ELIXIR_LANDED':playSample('elixirLand',1,sfx);break;
  case 'ELIXIR_FLIGHT_START':playSample('elixirFly',1,sfx);break;
  case 'ELIXIR_ARRIVED':if(!playSample('elixirCredit',1,sfx))play('extraSpin');break;
  case 'FG_END_START':{
   stopFeatureStart();
   if(mode!=='free'||!audible()||featureEndTrack||!samples.has('featureEnd'))break;
   const startAt=context.currentTime;
   // Keep the existing fade length and schedule both cues on the audio clock.
   stopPlayingLoop('music',startAt+(fgEndOverlapMs-loopFadeMs)/1000);
   featureEndTrack=playSample('featureEnd',1,sfx,track=>{
    if(featureEndTrack!==track)return;
    featureEndTrack=null;syncMusic();
   },startAt);
   if(featureEndTrack)featureEndTrack.naturalEndAt=startAt+featureEndTrack.source.buffer.duration;
   break;
  }
  case 'FG_ENTRY_START':if(mode!=='free-entry')setState(enabled,null,quick);endRound();break;
  default:if(blessingCues[type])playBlessing(type);
 }
}
function startAward(tier,timing){
 clearLoop('listen');stopReportTrack();stopAwardTrack();
 const usesMegaLayers=tier==='mega'&&audible()&&megaSamples.every(name=>samples.has(name));
 const usesEpicLayers=tier==='epic'&&epicAudio&&audible()&&samples.has('epic01');
 if(usesEpicLayers)playEpicLayers();
 else if(usesMegaLayers){playAwardLayer('mega01');playAwardVoice('megaVoc',context.currentTime);}
 else if(tier!=='epic')awardTrack=playAwardMix(tier);
 let beats=[];
 if(timing){
  if(tier==='big')beats=[[timing.burstStarts?.[0]??500,'chest']];
  if(tier==='super')beats=[[timing.countStartMs,'superSword']];
  if(tier==='mega')beats=[[timing.sealStartMs,'megaSeal'],...(timing.preflashMs??[]).map(t=>[t,'megaFlash'])];
  if(tier==='epic'&&!usesEpicLayers)beats=[...(timing.whiteImpactMs??[]).map(t=>[t,'epicWhite']),[timing.poolStartMs,'epicPool'],[timing.goldGatherMs,'epicGather']];
 }
 // 00 reference: 02 at .8s; 03 at 1.4s. At the third flash, skip
 // the first 1.4s of silence in 04 to preserve its reference alignment.
 const megaBeats=usesMegaLayers&&timing?[
  [timing.preflashMs?.[0],'mega02',0],
  [timing.preflashMs?.[2],'mega03',0],
  [timing.preflashMs?.[2],'mega04',1.4]
 ].filter(([at])=>Number.isFinite(at)):[];
 award={tier,timing,usesMix:usesMegaLayers||usesEpicLayers||Boolean(awardTrack),usesMegaLayers,megaBeats,nextMega:0,beats:beats.filter(([at])=>Number.isFinite(at)).sort((a,b)=>a[0]-b[0]),next:0,done:false,counting:false};
 if(timing&&!award.usesMix)setLoop('awardMusic',tier,.61);
 syncBackground();
}
function advanceAward(time){
 if(!award||award.done)return;
 if(award.usesMegaLayers){
  while(award.nextMega<award.megaBeats.length&&award.megaBeats[award.nextMega][0]<=time){
   const [at,name,offset]=award.megaBeats[award.nextMega++];
   if(time-at<180)playAwardLayer(name,offset);
  }
  return;
 }
 if(!award.timing||award.usesMix)return;
 const {tier,timing,beats}=award,start=timing.countStartMs??0;
 while(award.next<beats.length&&beats[award.next][0]<=time){
  const [at,cue]=beats[award.next++];
  if(time-at<180){
   play(cue,cue==='megaFlash' ? .57+.07*award.next : 1);
   if(cue==='epicPool')setLoop('awardBed','pool',.22);
  }
 }
 if(time>=start&&time<timing.countEndMs){
  if(!award.counting){
   setLoop('count','count',.31);award.counting=true;
   if(tier==='super')setLoop('awardBed','fire',.32);
  }
  const run=activeLoops.get('count');
  if(run)fade(run.source.playbackRate,1+.8*(time-start)/(timing.countEndMs-start),.055);
 }
}
function finishAward(skipped=false){
 if(!award||award.done)return;
 award.done=true;
 if(skipped){fadeSkippedWin();return;}
 clearLoop('count');clearLoop('awardBed');
 // Start the original main-impact material on the actual visual completion.
 // Its first 3.1s are reference silence; the audio itself remains unchanged.
 if(award.usesMegaLayers){playAwardLayer('mega05',3.1);return;}
 if(award.usesMix)return;
 if(award.timing)setLoop('awardMusic',award.tier,.34);
 const cue={super:'superBurst',mega:'megaStrike',epic:'epicGold'}[award.tier];
 play(award.timing&&cue?cue:'done');
}
function endAward(keepTail=false,skipped=false){
 if(skipped)fadeSkippedWin();
 // Keep MEGA tails available for next-spin cleanup without ducking the city BGM after exit.
 if(keepTail&&mode==='main'&&award?.usesMegaLayers){
  for(const track of awardLayers)track.megaTail=true;
 }
 award=null;
 if(!keepTail)stopAwardTrack();
 for(const key of ['count','awardMusic','awardBed'])clearLoop(key);
 syncBackground();
}
function endRound(){featurePreviewPending=false;stopReportTrack();endAward(award===null&&mode!==null);clearLoop('reels');clearLoop('listen');}

document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
document.addEventListener('keydown',unlock,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{windowInactive=document.hidden;syncWindowAudio();});
window.addEventListener('blur',()=>{windowInactive=true;syncWindowAudio();});
window.addEventListener('focus',()=>{windowInactive=false;syncWindowAudio();});
window.addEventListener('pagehide',()=>{pageAway=true;syncWindowAudio();});
window.addEventListener('pageshow',()=>{pageAway=false;syncWindowAudio();});
document.addEventListener('freeze',()=>{pageFrozen=true;syncWindowAudio();});
document.addEventListener('resume',()=>{pageFrozen=false;syncWindowAudio();});
// Play only from an accepted action. The first tap may also unlock Web Audio.
function turn(up){
 pendingTurn=null;
 if(!audible())return;
 const name=up?'turnUp':'turnDown';
 if(!samples.has(name)){
  pendingTurn={name,at:performance.now()};
  return;
 }
 playSample(name,1,sfx);
}
window.GameAudio={loopFadeMs,fgEndOverlapMs,setState,startFree,fadeFeatureEnd,unlock,play,turn,roundEvent,startAward,advanceAward,finishAward,endAward,endRound};
})();
