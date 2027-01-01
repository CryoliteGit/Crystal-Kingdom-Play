/* Shared ring-and-radial-particle accent; presentation only, no symbol mutation. */
(() => {
  'use strict';
  const base = new URL('../../assets/images/symbol-burst/', document.currentScript.src);
  const frameSize = 256, columns = 6, frames = 22, durationMs = frames/30*1000;
  const images = {}, runs = new Set();
  const ready = Promise.all(['red', 'blue'].map(async color => {
    const image = new Image();
    image.src = new URL(color+'-atlas.webp?v=20270101-skills', base).href;
    try {
      await image.decode();
      if (image.naturalWidth !== 1536 || image.naturalHeight !== 1024) throw Error('Unexpected skill burst atlas size');
      images[color] = image;
    } catch (error) { console.warn('Skill ring unavailable: '+color, error); }
  }));
  function play({root, entries, clock, color = 'blue', duration = durationMs, onEvent = () => {}}) {
    if (!root || !entries.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    canvas.className = 'skill-ring-burst';
    canvas.dataset.color = color;
    canvas.dataset.count = entries.length;
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none', zIndex:43});
    let raf = 0, ended = false, started = false;
    function dispose(reason = 'cleanup') {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(raf);
      canvas.remove();
      runs.delete(dispose);
      if (started) onEvent('end', {color, reason, count:entries.length});
    }
    runs.add(dispose);
    function tick() {
      if (ended) return;
      try {
        const elapsed = clock();
        if (!root.isConnected || elapsed >= duration) { dispose('complete'); return; }
        const image = images[color];
        if (image && elapsed >= 0) {
          const layout = window.SlotSymbolLayout, m = layout.metrics(root);
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
          const width = Math.max(1, Math.round(m.width*dpr)), height = Math.max(1, Math.round(m.height*dpr));
          if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
          ctx.setTransform(dpr,0,0,dpr,0,0);
          ctx.clearRect(0,0,m.width,m.height);
          const frame = Math.min(frames-1, Math.floor(elapsed/duration*frames));
          canvas.dataset.frame = frame;
          let live = 0;
          for (const entry of entries) {
            const node = typeof entry.node === 'function' ? entry.node() : entry.node;
            if (!node?.isConnected) continue;
            const box = layout.rect(node, root), size = box.width*2.8;
            if (!(size > 0) || !Number.isFinite(size)) continue;
            const x = box.left+box.width/2-size*.5;
            const y = box.top+box.height/2-size*.503333;
            ctx.drawImage(image, frame%columns*frameSize, Math.floor(frame/columns)*frameSize,
              frameSize,frameSize,x,y,size,size);
            live++;
          }
          if (!live) { dispose('source-removed'); return; }
          if (!started) {
            started = true;
            root.append(canvas);
            onEvent('start', {color, count:entries.length, duration, elapsed});
          }
        }
        raf = requestAnimationFrame(tick);
      } catch (error) {
        dispose('error');
        console.warn('Skill ring stopped', error);
      }
    }
    ready.then(() => { if (!images[color]) dispose('asset-unavailable'); });
    raf = requestAnimationFrame(tick);
    return dispose;
  }
  window.SymbolBurstFX = Object.freeze({play, ready, clear:() => { for (const stop of [...runs]) stop(); },
    get activeCount() { return runs.size; }, durationMs});
})();
