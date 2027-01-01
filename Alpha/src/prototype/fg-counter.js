(() => {
  'use strict';

  const art = {
    board: './assets/images/fg-counter/board.webp',
    light: './assets/images/fg-counter/light.webp',
    braziers: './assets/images/fg-counter/braziers.webp',
  };
  // The registered atlas stores the steady flame, entry, then exit, at 24 fps.
  const tile = {width: 128, height: 240, columns: 12, fps: 24, x: -128, y: -352};
  const idle = {first: 0, frames: 86};
  const entry = {first: 86, frames: 16};
  const exit = {first: 102, frames: 31};
  const plate = {width: 1052, height: 392};
  const stoneScale = plate.width * .347 / 760;
  const stone = {
    x: plate.width * .0235 + 380 * stoneScale,
    y: plate.height * .005 + 481 * stoneScale,
    radius: 230 * stoneScale,
  };
  const dial = {x: plate.width * .7789, y: plate.height * .6383, radius: plate.width * .07775};
  const riseMs = 160, flashMs = 60, glowMs = riseMs + flashMs;
  const clamp = value => Math.min(1, Math.max(0, value));

  async function loadArt() {
    const files = await Promise.all(Object.entries(art).map(async ([key, src]) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return [key, image];
    }));
    return Object.fromEntries(files);
  }

  // Fixed anchors in board.webp coordinates. Each slot's key is the minimum
  // remaining count that lights it, independent of the session's high-water mark.
  const outerScale = stoneScale * 1.4168 * 308 * Math.sin(Math.PI / 10) / 192;
  const slots = [
    // Keep the original entry order. Count down from upper left, with twelve o'clock last.
    ...Array.from({length: 10}, (_, i) => ({
      minimum: i === 0 ? 1 : 11 - i, turn: i / 10, radius: stone.radius, scale: outerScale,
    })),
    // Fill clockwise from upper right. Spending a full inner ring starts at upper left.
    ...Array.from({length: 6}, (_, i) => ({
      minimum: 11 + i, turn: (5.5 - i) / 6, radius: 57, scale: outerScale * .85,
    })),
  ];

  function mount(host) {
    const canvas = host.querySelector('canvas');
    const context = canvas.getContext('2d');
    const label = host.querySelector('output');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let images;
    let artUnavailable = false;
    let entryCompletion;
    let current = null;
    let visible = new Map();
    const arriving = new Map(), departing = new Map();
    let frame = 0;
    let pulseAt = -Infinity;
    let gained = false;
    let shownRemaining = null;

    function showRemaining(value) {
      shownRemaining = value;
      host.dataset.remaining = value;
      label.value = `Free Game Remaining ${value}`;
    }
    let lastDraw = -Infinity;
    let time = 0;
    let lastTick = null;

    function schedule() {
      if (!frame && images && current && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function creditFlashing() {
      return gained && time - pulseAt < glowMs;
    }

    function whenEntryComplete() {
      if (!context || artUnavailable || !current || document.hidden || reduced.matches ||
          (!arriving.size && !creditFlashing() && (images || !current.animateEntry))) return Promise.resolve();
      if (!entryCompletion) {
        let resolve;
        const promise = new Promise(done => { resolve = done; });
        entryCompletion = {promise, resolve};
      }
      return entryCompletion.promise;
    }

    function finishEntry() {
      entryCompletion?.resolve();
      entryCompletion = null;
    }

    // The gold 10 is printed on black in board.webp. Isolate its small patch once
    // so the moving colour stays behind the original lettering, including its edges.
    function extractTen(board) {
      const patch = document.createElement('canvas');
      patch.width = 120;
      patch.height = 96;
      const ctx = patch.getContext('2d');
      ctx.drawImage(board, 759, 202, patch.width, patch.height, 0, 0, patch.width, patch.height);
      let pixels;
      try {
        pixels = ctx.getImageData(0, 0, patch.width, patch.height);
      } catch (error) {
        // Local file origins can disallow readback. Keep the printed number visible via screen.
        if (error.name === 'SecurityError') return null;
        throw error;
      }
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        const alpha = Math.min(1, data[i] / 180);
        data[i + 3] = alpha * 255;
        if (alpha > 0 && alpha < 1) {
          for (let c = i; c < i + 3; c++) data[c] /= alpha;
        }
      }
      ctx.putImageData(pixels, 0, 0);
      return patch;
    }

    // Fill from the bottom, then flash the full face once before the next bottle.
    function paintDialLight(age, printedTen) {
      if (reduced.matches || age >= (gained ? glowMs : 270)) return;
      const {x, y, radius: r} = dial;
      context.save();
      context.translate(x, y);
      if (printedTen && !images.ten) context.globalCompositeOperation = 'screen';
      context.beginPath();
      context.arc(0, 0, r, 0, 2 * Math.PI);
      if (!gained) {
        context.globalAlpha = age < 55 ? age / 55 : ((270 - age) / 215) ** 2;
        const red = context.createRadialGradient(0, 0, 0, 0, 0, r);
        red.addColorStop(0, '#690418');
        red.addColorStop(.78, '#ca0b20');
        red.addColorStop(1, '#ff4732');
        context.fillStyle = red;
        context.fill();
      } else {
        const top = r - 2 * r * clamp(age / riseMs);
        const blue = context.createLinearGradient(0, top, 0, top + 2 * r);
        blue.addColorStop(0, '#79eeff');
        blue.addColorStop(.07, '#159fff');
        blue.addColorStop(.45, '#075acb');
        blue.addColorStop(1, '#11287a');
        context.save();
        context.clip();
        context.fillStyle = blue;
        context.fillRect(-r, top, 2 * r, r - top);
        context.restore();
        if (age >= riseMs) {
          const glow = context.createRadialGradient(0, 0, 0, 0, 0, r * 1.42);
          glow.addColorStop(0, '#36acff15');
          glow.addColorStop(.56, '#169cff59');
          glow.addColorStop(.7, '#8cefffed');
          glow.addColorStop(1, '#138bff00');
          const progress = (age - riseMs) / flashMs;
          context.globalAlpha = .3 + .7 * Math.sin(Math.PI * progress);
          context.fillStyle = glow;
          context.fillRect(-1.42*r, -1.42*r, 2.84*r, 2.84*r);
        }
      }
      context.restore();
      if (printedTen && images.ten) context.drawImage(images.ten, 759, 202);
    }

    function paintNumber(remaining, age) {
      if (remaining === 10) {
        paintDialLight(age, true);
        return;
      }
      context.save();
      context.fillStyle = '#000';
      context.beginPath();
      context.arc(dial.x, dial.y, dial.radius, 0, 2 * Math.PI);
      context.fill();
      paintDialLight(age, false);
      const value = String(remaining);
      context.font = `700 ${value.length > 2 ? 108 * 2 / value.length : 118}px Georgia, "Times New Roman", serif`;
      const m = context.measureText(value);
      const x = dial.x + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
      const y = dial.y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      const gold = context.createLinearGradient(0, y - m.actualBoundingBoxAscent, 0, y + m.actualBoundingBoxDescent);
      gold.addColorStop(0, '#fff0b1');
      gold.addColorStop(.26, '#ecc579');
      gold.addColorStop(.66, '#d29e50');
      gold.addColorStop(1, '#b77830');
      context.fillStyle = gold;
      context.strokeStyle = '#f0ca79';
      context.lineWidth = .85;
      context.fillText(value, x, y);
      context.strokeText(value, x, y);
      context.restore();
    }

    function paintBrazier(slot, key, alpha = 1) {
      if (alpha <= 0) return;
      const angle = -Math.PI / 2 - slot.turn * Math.PI * 2;
      const x = stone.x + slot.radius * Math.cos(angle);
      const y = stone.y + slot.radius * Math.sin(angle);
      const scale = slot.scale;
      context.globalAlpha = alpha;
      context.drawImage(images.braziers, key % tile.columns * tile.width,
        Math.floor(key / tile.columns) * tile.height, tile.width, tile.height,
        x + tile.x * scale, y + tile.y * scale, tile.width * 2 * scale, tile.height * 2 * scale);
      context.globalAlpha = 1;
    }

    function paint(now) {
      context.clearRect(0, 0, plate.width, plate.height);
      context.drawImage(images.board, 0, 0);
      const sincePulse = (now - pulseAt) / 1000;
      if (!reduced.matches && sincePulse < .98) {
        const progress = sincePulse <= .28 ? sincePulse / .28 : (.98 - sincePulse) / .70;
        context.globalAlpha = .68 * (.5 - .5 * Math.cos(Math.PI * clamp(progress)));
        context.drawImage(images.light, 0, 0);
        context.globalAlpha = 1;
      }
      const steady = reduced.matches ? 0 : Math.floor(now * tile.fps / 1000);
      for (const [key, slot] of visible) {
        const start = arriving.get(key);
        const age = (now - start) / 1000;
        const sequence = Math.floor(age * tile.fps);
        if (age < 0) continue;
        const loopFrame = (steady + Math.round(slot.turn * idle.frames * 3.618)) % idle.frames;
        if (!reduced.matches && start !== undefined && sequence < entry.frames) {
          const blend = clamp((age - .53) / .13);
          paintBrazier(slot, entry.first + sequence, 1 - blend);
          paintBrazier(slot, loopFrame, blend);
        } else {
          arriving.delete(key);
          paintBrazier(slot, loopFrame);
        }
      }
      for (const [key, {slot, start}] of departing) {
        const age = (now - start) / 1000;
        const sequence = Math.floor(age * tile.fps);
        if (reduced.matches || sequence >= exit.frames) {
          departing.delete(key);
        } else {
          const blend = clamp(age / .10);
          const loopFrame = (steady + Math.round(slot.turn * idle.frames * 3.618)) % idle.frames;
          paintBrazier(slot, loopFrame, 1 - blend);
          paintBrazier(slot, exit.first + sequence, blend);
        }
      }
      // Use the same clock as the fill, including when frames are skipped.
      const age = now - pulseAt;
      if (shownRemaining !== current.remaining && age >= riseMs / 2) {
        showRemaining(current.remaining);
      }
      paintNumber(shownRemaining, age);
      host.classList.add('fg-counter-ready');
    }

    function tick(timestamp) {
      frame = 0;
      if (!current || document.hidden) return;
      // A slow first paint must still show the contracting entry ring.
      if (lastTick !== null) time += Math.min(50, Math.max(0, timestamp - lastTick));
      lastTick = timestamp;
      const now = time;
      const moving = arriving.size || departing.size || now - pulseAt < 980;
      if (!moving && !reduced.matches && now - lastDraw < 1000 / 25) {
        schedule();
        return;
      }
      lastDraw = now;
      paint(now);
      if (!arriving.size && !creditFlashing()) finishEntry();
      if (!reduced.matches && (visible.size || arriving.size || departing.size || now - pulseAt < 980)) schedule();
      else lastTick = null;
    }

    function update(next) {
      if (!next) {
        host.hidden = true;
        current = null;
        shownRemaining = null;
        visible.clear();
        arriving.clear();
        departing.clear();
        finishEntry();
        pulseAt = -Infinity;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        lastTick = null;
        delete host.dataset.remaining;
        delete host.dataset.pots;
        return;
      }
      host.hidden = false;
      if (current?.remaining === next.remaining) return;
      const animate = images && !reduced.matches && !document.hidden;
      // Credit the game immediately. Only the dial and live label wait for half fill.
      if (!animate || !current || next.remaining < current.remaining) showRemaining(next.remaining);
      const desired = new Map();
      for (const slot of slots) {
        if (next.remaining >= slot.minimum) desired.set(slot.minimum, slot);
      }
      host.dataset.pots = desired.size;
      const now = time;
      if (animate) {
        if (current) {
          gained = next.remaining > current.remaining;
          pulseAt = now;
        }
        for (const [key, slot] of visible) {
          if (desired.has(key)) continue;
          arriving.delete(key);
          departing.set(key, {slot, start: now});
        }
        let stagger = 0;
        for (const [key] of desired) {
          if (visible.has(key)) continue;
          departing.delete(key);
          if (current || next.animateEntry) {
            arriving.set(key, now + stagger);
            stagger += current ? 55 : 12;
          }
        }
      }
      visible = desired;
      current = next;
      lastDraw = -Infinity;
      schedule();
    }

    function resume() {
      if (document.hidden || reduced.matches) {
        if (current && shownRemaining !== current.remaining) showRemaining(current.remaining);
        arriving.clear();
        departing.clear();
        finishEntry();
        pulseAt = -Infinity;
        lastTick = null;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      }
      schedule();
    }
    document.addEventListener('visibilitychange', resume);
    reduced.addEventListener('change', resume);
    if (context) {
      loadArt().then(loaded => {
        images = loaded;
        images.ten = extractTen(images.board);
        if (current?.animateEntry && !reduced.matches) {
          let start = time;
          for (const key of visible.keys()) {
            arriving.set(key, start);
            start += 12;
          }
        }
        schedule();
      }).catch(error => {
        artUnavailable = true;
        finishEntry();
        console.warn('FG counter artwork unavailable:', error);
      });
    }
    return {update, whenEntryComplete, dialCenter: {x: dial.x / plate.width, y: dial.y / plate.height}};
  }

  globalThis.GameFGCounter = {mount, brazierAtlas: new URL(art.braziers,document.baseURI).href};
})();
