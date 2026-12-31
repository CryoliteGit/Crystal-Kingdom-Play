// EPIC WIN source cues, renumbered after removing the gold orb shimmer. All times are seconds on the same Web Audio clock.
// Only the in/out points are taken from the edit. Play original WAVs at unity.
window.EpicWinAudio={
 paths:{
  epic01:'../../assets/audio/ME_EpicWin_01.wav?v=20261231-27414839b5c4',
  epic02:'../../assets/audio/ME_EpicWin_02.flac?v=20261231-8ced8b3aa4a5',
  epic03:'../../assets/audio/ME_EpicWin_03.wav?v=20261231-9b4a2a1a8b9e',
  epic04:'../../assets/audio/ME_EpicWin_04.wav?v=20261231-6fd7ce311cd2',
  epic05:'../../assets/audio/ME_EpicWin_05.wav?v=20261231-384089d4f916',
  epic06:'../../assets/audio/ME_EpicWin_06.flac?v=20261231-6ac7a27ecd50',
  epic07:'../../assets/audio/ME_EpicWin_07.flac?v=20261231-e980558ecc54',
  epic08:'../../assets/audio/ME_EpicWin_08.flac?v=20261231-f765551ff811',
  epic09:'../../assets/audio/ME_EpicWin_09.flac?v=20261231-a7466fad6409',
  epicVoc:'../../assets/audio/ME_EpicWinVoc_01.flac?v=20261231-c1e1c103034a',
  mageRing:'../../assets/audio/SE_FeaLighting_03.flac?v=20261231-8ae62f251169'
 },
 musicEndMs:10267,
 voiceAt:.3601875,
 // [source, start, source offset, excerpt length]. Uncut sounds end naturally.
 cues:[
  ['epic01',0],['epic02',0,0,1.55],
  ['mageRing',.723292,.065,.321],['epic03',.862188],
  ['mageRing',1.078854,.065,.322],['epic04',1.212188],
  ['mageRing',1.438729,.065,.334],['epic03',1.562188],
  ['mageRing',1.817188,.065,.387],['epic04',1.942188],
  ['mageRing',2.258854,.065,.645],['epic04',2.392188],
  ['epic06',2.392188,.255,1.55],
  ['epic07',2.772,.09,1.47],
  ['epic08',3.867875,0,2.42],['epic09',4.066542],
  ['epic02',4.185875,0,1.85],['epic05',4.199875],
  ['epic06',4.217875,.09,3.16]
 ]
};
