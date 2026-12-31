/* User-approved storyboard proportions; legacy config remains available via ?original=1. */
(()=>{'use strict';
const original=new URLSearchParams(location.search).has('original');
const changes=[
 // Preserve the original sparse cocoon anatomy; scale it instead of adding feathers.
 {scale:1.4},
 {wingSize:.65},
 {wingSize:.75},
 {wingSize:.78},
 {wingSize:.82},
 {wingSize:.90},
 {wingSize:.85},
 {wingSize:.84},
 {}
];
window.WingAnimaticFrames=WingStoryboardFrames.map((f,i)=>({...f,...(original?{}:changes[i])}));
window.WingProportionProfile=original?'original':'final-wing-reference';
})();
