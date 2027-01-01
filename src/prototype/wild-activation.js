// WILD activation overlays. The existing reel display owns the art, position and clip.
// These keys are the visible art names, not the engine's historical skill IDs.
(() => {
  'use strict';
  const active = new Map();
  const clamp = n => Math.max(0, Math.min(1,n));
  function ease(a,b,t) {
    const u = clamp((t-a)/(b-a));
    return u*u*(3-2*u);
  }
  const W = 73.796875, H = 295.140625, duration = 450;

  function cross(inset) {
    const arm = 34.2-inset, stem = 11.7-inset;
    const top = -54+inset, foot = 160-inset;
    const path = new Path2D();
    path.moveTo(-stem,top);
    for(const [x,y] of [[stem,top],[stem,-stem],[arm,-stem],[arm,stem],
      [stem,stem],[stem,foot],[-stem,foot],[-stem,stem],[-arm,stem],
      [-arm,-stem],[-stem,-stem]]) path.lineTo(x,y);
    path.closePath();
    return path;
  }
  // Trace the hooked guard sword used by SuperWinFX. Coordinates are centred
  // on the jewel. The inset narrows at the grip, hooks and tip to avoid overlaps.
  function sword(d) {
    const half = new Path2D();
    half.moveTo(0,-55+3*d);
    half.quadraticCurveTo(5.3-1.8*d,-49,6-2*d,-47);
    half.lineTo(4.4-1.8*d,-44);
    half.lineTo(4.4-1.8*d,-18);
    half.bezierCurveTo(4.7,-12+3*d,10,-11+2.5*d,15.5,-11+2.5*d);
    half.lineTo(19.4,-15.5+3*d);
    half.quadraticCurveTo(21.8,-7+2*d,33.3-2.6*d,-6.5+2*d);
    half.quadraticCurveTo(32-2*d,1,25.5+1.5*d,5.6-4.6*d);
    half.bezierCurveTo(30-1.5*d,-4.4-2*d,19,-4.8-2.3*d,12,-3.2-2.3*d);
    half.quadraticCurveTo(9-2*d,-2.7-2*d,9.2-2.55*d,2);
    half.lineTo(4-1.9*d,143-2*d);
    half.quadraticCurveTo(3-1.7*d,155-4*d,0,167-7.5*d);
    const path = new Path2D(half);
    path.addPath(half,new DOMMatrix().scale(-1,1));
    return path;
  }

  const paths = {
    cleric: {outer:cross(0),inner:cross(2.95),ridge:cross(1.475)},
    warrior: {outer:sword(0),inner:sword(1),ridge:sword(.5)}
  };
  const jewel = new Path2D('M-4.8 -2 Q-4 -4 0 -3 Q4 -4 4.8 -2 L0 4.5 Z M-5 3 Q-1 5 0 21 Q1 5 5 3');

  // Use the torso silhouette to occlude the far halves of both ribbons.
  const behindMage = new Path2D('M-12 99 Q-20 104 -18 112 L-23 121 L-12 119 L-10 137 L-16 150 L-21 176 L-26 187 L-32 233 H32 L22 182 L18 162 L12 148 L17 128 L23 123 L19 110 L15 105 Z');
  behindMage.rect(-W/2,0,W,320);
  const behindHood = new Path2D('M-12 99 L-16 95 L-9 85 L-3 74 L7 67 L14 76 L18 89 L22 96 L15 105 Z');
  behindMage.addPath(behindHood);
  function drawOrbits(ctx,ms,alpha,scale) {
    const {back,front} = window.MageConvertFX.wildRings(ms);
    const size = 244*scale, x = 6.25-size/2, y = 124.2-size/2;
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.clip(behindMage,'evenodd');
    ctx.drawImage(back,x,y,size,size);
    ctx.restore();
    ctx.drawImage(front,x,y,size,size);
  }

  function drawEmblem(ctx,art,ms) {
    const warrior = art === 'warrior';
    const lit = ease(0,112,ms);
    const expand = 1-Math.pow(1-clamp((ms-38)/343),3);
    const diffuse = ease(214,440,ms);
    const intensity = lit*(1-ease(220,450,ms));
    const scale = .49+.51*expand;
    ctx.save();
    // Keep light within the frame. The outer bloom softens before the rail.
    ctx.beginPath(); ctx.rect(-W/2+1,160-H/2+1,W-2,H-2); ctx.clip();
    if(art === 'mage') {
      drawOrbits(ctx,ms,intensity,scale);
      ctx.restore();
      return;
    }
    const {outer,inner,ridge} = paths[art];
    const colors = warrior
      ? {halo:'#ff360b', light:'#ff5714', gap:'#a5290a', edge:'#ff7939', core:'#ffbc83'}
      : {halo:'#ffe431', light:'#ffe646', gap:'#c28116', edge:'#ffea55', core:'#ffffff'};
    // Fit the sword between the warrior's chin and lower WILD plaque.
    ctx.translate(0,warrior ? 128 : 89);
    ctx.scale(scale,warrior ? scale*.86 : scale);
    function stroke(path,width,color,alpha) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke(path);
    }
    ctx.lineJoin = 'round';
    // The halo lights with the contours, leaving the interior unfilled.
    for(let i=12;i>0;i--) {
      const u = i/12;
      stroke(ridge,4.5+u*(28+18*diffuse),colors.halo,intensity*(1-u)**2*.16);
    }
    // Add light over the gold artwork, then draw the two crisp contours on top.
    ctx.globalCompositeOperation = 'lighter';
    for(let i=8;i>0;i--) {
      const u = i/8;
      stroke(ridge,4.5+u*(23+18*diffuse),colors.light,intensity*(1-u)*.075);
    }
    ctx.globalCompositeOperation = 'source-over';
    const sharp = lit*(1-ease(203,397,ms));
    ctx.lineJoin = 'miter';
    if(warrior) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
    }
    // Preserve separation where the glow meets the brightest parts of the robe.
    stroke(ridge,1.65,colors.gap,sharp*.29);
    stroke(outer,.85,colors.edge,sharp);
    stroke(inner,warrior ? 1.35 : 1.6,colors.core,sharp);
    if(warrior) stroke(jewel,1.05,colors.core,sharp);
    ctx.restore();
  }

  function play(display,flashMs) {
    const art = display?.dataset.heroArt;
    if(!display?.isConnected || !['warrior','cleric','mage'].includes(art) ||
       matchMedia('(prefers-reduced-motion: reduce)').matches ||
       (art === 'mage' && !window.MageConvertFX?.wildRings)) return false;
    active.get(display)?.();
    const canvas = document.createElement('canvas');
    canvas.className = 'wild-activation';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    canvas.width = 296;
    canvas.height = 1184;
    const ctx = canvas.getContext('2d');
    if(!ctx) return false;
    // Use the same clock ratio as the original flash. Its trailing glow can
    // overlap the skill without changing the shout, hit or settlement timers.
    const start = performance.now(), lifetime = duration*flashMs/320;
    let raf, timer;
    function stop() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      canvas.remove();
      active.delete(display);
    }
    function frame(now) {
      const ms = Math.max(0,now-start)*duration/lifetime;
      if(!canvas.isConnected || ms>=duration) return stop();
      try {
        ctx.resetTransform();
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.setTransform(canvas.width/W,0,0,canvas.height/H,canvas.width/2,canvas.height*(.5-160/H));
        drawEmblem(ctx,art,ms);
        raf = requestAnimationFrame(frame);
      } catch(error) {
        stop();
        console.warn('WILD activation unavailable',error);
      }
    }
    display.append(canvas);
    active.set(display,stop);
    timer = setTimeout(stop,lifetime);
    raf = requestAnimationFrame(frame);
    return true;
  }
  window.WildActivationFX = {
    play,
    clear() { for(const stop of active.values()) stop(); }
  };
})();
