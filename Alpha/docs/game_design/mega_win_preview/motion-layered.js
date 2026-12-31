(function installMegaWin(createScene) {
  'use strict';

  const base = document.currentScript?.src || document.baseURI;
  const assetUrl = path => new URL(path, base).href;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
  let idleGameScene;

  async function prepareGameScene() {
    const canvas = document.createElement('canvas');
    canvas.className = 'mega-win-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = 768;
    canvas.height = 1245;
    const scene = await createScene(canvas, { assetUrl, reducedMotion, requireArtwork: true });
    return { canvas, scene };
  }

  async function mount(host, amountCents) {
    if (!Number.isSafeInteger(amountCents) || amountCents < 0) throw Error('Invalid MEGA WIN cents');
    const cached = idleGameScene;
    idleGameScene = null;
    const instance = cached ?? await prepareGameScene();
    const { canvas, scene } = instance;
    const timing = scene.setCast(randomSeed(), amountCents);
    let shown = 0;
    let destroyed = false;
    function render(at) {
      if (destroyed) return;
      shown = at;
      scene.render(reducedMotion.matches ? timing.exitStartMs : at);
    }
    render(0);
    host.replaceChildren(canvas);
    return {
      duration: timing.duration,
      getState: () => timing,
      render,
      renderExit(elapsed) {
        if (!destroyed) scene.render(shown + elapsed, elapsed);
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        canvas.remove();
        idleGameScene ??= instance;
      }
    };
  }

  window.MegaWinFX = { mount };
  const canvas = document.getElementById('effect');
  if (canvas && document.getElementById('time')) void initPreview(canvas);

  async function initPreview(canvas) {
    const toggle = document.getElementById('toggle');
    const replay = document.getElementById('replay');
    const backFrame = document.getElementById('back-frame');
    const forwardFrame = document.getElementById('forward-frame');
    const timeInput = document.getElementById('time');
    const rate = document.getElementById('rate');
    const loop = document.getElementById('loop');
    const clock = document.getElementById('clock');
    const view = new URLSearchParams(location.search).get('view');
    const impactOnly = view === 'impact' || view === 'impact-volume';
    const frameMs = 1000 / 60;
    let scene;
    try {
      scene = await createScene(canvas, { assetUrl, reducedMotion, view });
    } catch (error) {
      clock.value = '素材載入失敗，請重新整理';
      console.error(error);
      return;
    }
    let time = 0, timing, running = false, last = 0, frame = 0;

    function draw() {
      timeInput.value = Math.round(time);
      clock.value = `${(time / 1000).toFixed(2)} s / ${(timing.duration / 1000).toFixed(2)} s`;
      scene.render(time);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(frame);
      toggle.textContent = '播放';
    }

    function advance(now) {
      if (!running) return;
      const next = time + Math.max(0, now - last) * Number(rate.value);
      time = loop.checked ? next % timing.duration : Math.min(timing.duration, next);
      last = now;
      draw();
      if (time < timing.duration) frame = requestAnimationFrame(advance);
      else stop();
    }

    function play() {
      if (running) return;
      running = true;
      last = performance.now();
      toggle.textContent = '暫停';
      frame = requestAnimationFrame(advance);
    }

    function seekTo(at) {
      stop();
      time = Math.max(0, Math.min(timing.duration, at));
      draw();
    }

    function prepareCast() {
      timing = scene.setCast(randomSeed(), 100000);
      timeInput.max = timing.duration;
    }

    function restart() {
      prepareCast();
      seekTo(0);
      play();
    }

    toggle.disabled = replay.disabled = timeInput.disabled = loop.disabled = false;
    backFrame.disabled = forwardFrame.disabled = false;
    toggle.addEventListener('click', () => {
      if (running) stop();
      else if (time === timing.duration) restart();
      else play();
    });
    replay.addEventListener('click', restart);
    backFrame.addEventListener('click', () => seekTo(time - frameMs));
    forwardFrame.addEventListener('click', () => seekTo(time + frameMs));
    timeInput.addEventListener('input', () => seekTo(Number(timeInput.value)));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) last = performance.now();
    });
    prepareCast();
    if (impactOnly) {
      document.title = view === 'impact' ? 'MEGA WIN 主雷命中特效' : 'MEGA WIN 主雷外濺預覽';
      canvas.setAttribute('aria-label', document.title);
      rate.value = '0.5';
      seekTo(timing.previewStillMs);
    } else if (reducedMotion.matches) {
      seekTo(timing.previewStillMs);
    } else {
      draw();
      play();
    }
  }
})(async function createScene(canvas, options) {
  'use strict';

  const { assetUrl, reducedMotion, view = null, requireArtwork = false } = options;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('MEGA WIN canvas unavailable');
  const legacyImpact = view === 'impact';
  const impactOnly = legacyImpact || view === 'impact-volume';
  const WIDTH = 512;
  const HEIGHT = 700;
  const TAU = Math.PI * 2;
  const { size: SEAL_TEXTURE_SIZE, paint: paintPrizeSeal } = window.MegaPrizeSeals;
  const INTRO_MS = 320;
  const RUNE_LEAD_MS = 140;
  const SEAL_START = INTRO_MS + RUNE_LEAD_MS;
  const BACK_REVEAL_MS = 230;
  const PRIZE_REVEAL_MS = 265;
  const MAGE_FLASH_MS = 110;
  const MAGE_FLASH_FADE_MS = 40;
  const PREFLASH_IMPACT_MS = 165;
  const FIRST_PREFLASH_MS = 380;
  const PREFLASH_INTERVAL_MS = 300;
  const MAIN_STRIKE_PAUSE_MS = 500;
  const MAIN_IMPACT_MS = 285;
  const IMPACT_PREVIEW_LEAD_MS = 120;
  const IMPACT_PREVIEW_MS = 800;
  const SHARD_SPEED = .85;
  const SEAL_SHATTER_MS = 620;
  const CRYSTALLIZE_MS = 425;
  const POST_COUNT_MS = 4000;
  const EXIT_MS = 300;
  const PAYOUT_PULSE_INTERVAL_MS = 1200;
  const PAYOUT_PULSE_MS = 320;
  const PAYOUT_PULSE_GAIN = .20;
  const TITLE_DISCHARGE_FADE_MS = 3000;
  // Match the sweep duration used by the SUPER WIN board.
  const SHINE_SWEEP_MS = 800;
  const CRYSTAL_SHINE_DELAY_MS = 600;
  const SHINE_ROUND_GAP_MS = 400;
  const SHINE_INTERVAL_MS = CRYSTAL_SHINE_DELAY_MS + SHINE_SWEEP_MS + SHINE_ROUND_GAP_MS;
  const TITLE_SHINE = { strength: .68, tint: '#fff9dd' };
  const CRYSTAL_SHINE = { strength: .38, tint: '#b9edff' };
  const MAGE_ART = {
    atlas: '../../../assets/images/mage-convert/lightning-atlas.webp',
    manifest: '../../../assets/images/mage-convert/lightning-atlas.json',
    flashC: '../../../assets/images/mage-convert/preflash-c.webp',
    flashD: '../../../assets/images/mage-convert/preflash-d.webp',
    strikeB: '../../../assets/images/mage-convert/main-alternate.webp',
    strikeC: '../../../assets/images/mage-convert/main-third.webp'
  };
  const COUNT_START = SEAL_START + 220;
  const TITLE_X = WIDTH / 2;
  const TITLE_WIDTH = 370;
  const TITLE_BASE_Y = 618;
  const CARD_WIDTH = 342;
  const PAYOUT_TEXTURE_WIDTH = 1536;
  const PAYOUT_BORDER_PAD = 100;
  const PAYOUT_TEXTURE_HEIGHT = 272 + 2 * PAYOUT_BORDER_PAD;
  const PAYOUT_HEIGHT = CARD_WIDTH * 272 / 1536;
  const PAYOUT_TOP = 647.5;
  const RUINS_WIDTH = 425;
  const RUINS_TOP = 253.5;
  const CRYSTAL_WIDTH = 552;
  const BOOK_CROP = [378, 380, 485, 234];
  const BOOK_FLOAT_PERIOD_MS = 1900;
  const BOOK_FLOAT_AMPLITUDE = 19;
  const BOOK_DUST_INTERVAL_MS = 61;
  const BOOK_DUST_MAX_LIFE_MS = 790;
  const RUNE_CROP = [425, 397, 395, 163];
  const TITLE_CROP = [36, 146, 2096, 405];
  const ORIGINAL_TITLE_CROP = [64, 223, 1403, 244];
  const SHOW_PRIZES = false;
  const PRIZES = {
    gold: [37, 587, 280, 296],
    silver: [345, 585, 285, 298],
    green: [707, 578, 123, 305],
    blue: [991, 576, 129, 307],
    red: [1290, 577, 126, 306]
  };
  const BACK = {"x": 252, "y": 435, "radius": 214, "speed": 12, "angle": 0.12};
  const SEALS = [{"x": 183, "y": 276, "radius": 60, "speed": 38, "angle": 0.27, "revealAt": 160, "depth": "middle", "profile": "moon", "prize": "green", "height": 55}, {"x": 322, "y": 250, "radius": 82, "speed": -24, "angle": 0.76, "revealAt": 440, "depth": "middle", "profile": "sigil", "prize": "gold", "height": 66}, {"x": 126, "y": 410, "radius": 96, "speed": 48, "angle": 0.04, "revealAt": 375, "depth": "front", "profile": "sigil", "prize": "silver", "height": 73}, {"x": 258, "y": 485, "radius": 86, "speed": -32, "angle": 0.58, "revealAt": 202, "depth": "front", "profile": "moon", "prize": "blue", "height": 77}, {"x": 382, "y": 432, "radius": 84, "speed": 56, "angle": 0.35, "revealAt": 244, "depth": "front", "profile": "moon", "prize": "red", "height": 63}];
  const LINKS = [];
  const RAIL_LINKS = [[2, 1, "#368fff80", "#b6eaff"], [0, 3, "#775aff80", "#d0b9ff"], [1, 4, "#368fff80", "#b6eaff"]];
  const PREFLASHES = [[0, -1], [4, 1], [2, -1], [1, 1]];
  const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const x = clamp(value); return x * x * (3 - 2 * x); };
  const sprite = new Image();
  const title = new Image();
  const ruins = new Image();
  const altarPlate = new Image();
  const sapphireTerrain = new Image();
  const layeredBoard = new Image();
  const sapphireFacets = new Image();
  const sealFragments = new Map();

  function makeSurface(width, height) {
    const result = document.createElement('canvas');
    result.width = width;
    result.height = height;
    return result;
  }

  function makeDustGlow() {
    const glow = makeSurface(24, 24);
    const ink = glow.getContext('2d');
    const gold = ink.createRadialGradient(12, 12, 0, 12, 12, 12);
    gold.addColorStop(0, '#fff9dc');
    gold.addColorStop(.23, '#ffe48b');
    gold.addColorStop(.46, '#ffbb4869');
    gold.addColorStop(1, '#ffa22900');
    ink.fillStyle = gold;
    ink.fillRect(0, 0, 24, 24);
    return glow;
  }

  function makeBookDust(seed, countEnd) {
    const random = seededRandom(seed ^ 0xb008d057);
    return Array.from({ length: Math.ceil(countEnd / BOOK_DUST_INTERVAL_MS) }, (_, index) => ({
      birth: (index + random() * .7) * BOOK_DUST_INTERVAL_MS,
      across: random() * 2 - 1,
      life: 460 + random() * (BOOK_DUST_MAX_LIFE_MS - 460),
      drift: (random() - .5) * 32,
      fall: 23 + random() * 9,
      radius: 1.65 + random() ** 2 * 2.1,
      phase: random() * TAU,
      flicker: 13 + random() * 15
    }));
  }

  function bookFloatAt(at) {
    return -BOOK_FLOAT_AMPLITUDE * Math.sin(TAU * at / BOOK_FLOAT_PERIOD_MS);
  }

  function drawBookDust(at, alpha) {
    if (!bookLayer || reducedMotion.matches || alpha <= 0) return;
    const scale = RUINS_WIDTH / ruins.naturalWidth;
    const [left, top, width, height] = BOOK_CROP;
    const first = Math.max(0, Math.floor((at - BOOK_DUST_MAX_LIFE_MS) / BOOK_DUST_INTERVAL_MS));
    const last = Math.min(cast.bookDust.length - 1, Math.floor(at / BOOK_DUST_INTERVAL_MS));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let index = first; index <= last; index++) {
      const { birth, across, life, drift, fall, radius, phase, flicker } = cast.bookDust[index];
      if (birth >= cast.countEnd) continue;
      const age = at - birth;
      if (age <= 0 || age >= life) continue;
      const progress = age / life;
      const sway = Math.sin(progress * 3 + phase) - Math.sin(phase);
      const x = TITLE_X - RUINS_WIDTH / 2 + (left + width * (.5 + across * .39)) * scale + drift * progress + sway * 2;
      const y = RUINS_TOP + (top + height - 21 + bookFloatAt(birth) - Math.abs(across) * 20) * scale
        + fall * (.42 * progress + .58 * progress ** 2);
      const glint = .5 + .5 * Math.sin(age / 1000 * flicker + phase);
      ctx.globalAlpha = alpha * smooth(age / 56) * (1 - smooth((progress - .53) / .47)) * (.44 + .56 * glint ** 3);
      ctx.drawImage(dustGlow, x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.restore();
  }

  function sweepAt(age, delay = 0) {
    const elapsed = age - delay;
    if (reducedMotion.matches || elapsed < 0) return null;
    const progress = (elapsed % SHINE_INTERVAL_MS) / SHINE_SWEEP_MS;
    const opacity = Math.min(1, progress * 8, (1 - progress) * 8);
    return opacity > 0 ? { progress, opacity } : null;
  }

  function drawShine(surface, mask, x, y, width, height, sweep, { strength, tint }) {
    const ink = surface.getContext('2d');
    const w = surface.width;
    const h = surface.height;
    const slant = Math.tan(-Math.PI / 12);
    const bandWidth = width * 420 / 1536;
    const start = (width + bandWidth - slant * height) * sweep.progress - bandWidth;
    ink.clearRect(0, 0, w, h);
    ink.save();
    ink.scale(w / width, h / height);
    ink.transform(1, 0, slant, 1, 0, 0);
    const band = ink.createLinearGradient(start, 0, start + bandWidth, 0);
    band.addColorStop(0, tint + '00');
    band.addColorStop(.35, tint);
    band.addColorStop(.65, '#fff');
    band.addColorStop(1, tint + '00');
    ink.fillStyle = band;
    ink.fillRect(start, 0, bandWidth, height);
    ink.restore();
    ink.globalCompositeOperation = 'destination-in';
    ink.drawImage(mask, 0, 0, w, h);
    ink.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha *= sweep.opacity * strength;
    ctx.drawImage(surface, x, y, width, height);
    ctx.restore();
  }

  function makeBackingSeal() {
    const color = { rim: '#6b9aff', edge: '#436fc7', line: '#6288d2', glyph: '#84adf2', glow: '#2c5de5' };
    const image = makeSurface(512, 512);
    const ink = image.getContext('2d');
    ink.scale(image.width / SEAL_TEXTURE_SIZE, image.height / SEAL_TEXTURE_SIZE);
    ink.translate(SEAL_TEXTURE_SIZE / 2, SEAL_TEXTURE_SIZE / 2);
    const circle = (radius, color, width) => {
      ink.beginPath();
      ink.arc(0, 0, radius, 0, TAU);
      ink.strokeStyle = color;
      ink.lineWidth = width;
      ink.stroke();
    };
    // A broad, low-opacity pass gives the light blue line room to glow.
    ink.shadowColor = color.glow;
    ink.shadowBlur = 20;
    ink.globalAlpha = .62;
    circle(100, color.glow, 5.2);
    circle(97, color.glow, 2.5);
    circle(86, color.line, 2.2);
    ink.shadowBlur = 0;
    ink.globalAlpha = 1;
    circle(100, color.rim, 1.24);
    circle(97, color.edge, .9);
    circle(86, color.line, 1.06);
    circle(82, color.edge, .73);

    ink.strokeStyle = color.line;
    ink.lineWidth = .71;
    for (const start of [-Math.PI / 2, Math.PI / 2]) {
      ink.beginPath();
      ink.moveTo(Math.cos(start) * 81, Math.sin(start) * 81);
      for (let corner = 1; corner < 3; corner++) {
        const a = start + corner * TAU / 3;
        ink.lineTo(Math.cos(a) * 81, Math.sin(a) * 81);
      }
      ink.closePath();
      ink.stroke();
    }

    for (let index = 0; index < 48; index++) {
      ink.save();
      ink.rotate(index * TAU / 48);
      ink.translate(0, -91.5);
      ink.shadowBlur = 4.5;
      ink.strokeStyle = color.glyph;
      ink.lineWidth = 1;
      ink.beginPath();
      if (index % 6 === 0) {
        ink.moveTo(-4, 0); ink.lineTo(0, -5); ink.lineTo(4, 0); ink.lineTo(0, 5); ink.closePath();
      } else {
        const slant = index % 4 - 1;
        ink.moveTo(-2.1, 2.3); ink.lineTo(slant, -2.8); ink.lineTo(2.7, 2.1);
        if (index % 3 !== 1) { ink.moveTo(-2.5, .3); ink.lineTo(2, .3); }
      }
      ink.stroke();
      ink.restore();
    }
    return image;
  }


  function makeLayeredRail(rect, outline) {
    const [x, y, width, height] = rect;
    const rail = makeSurface(width, height);
    const ink = rail.getContext('2d', { willReadFrequently: true });
    ink.clip(new Path2D(outline));
    ink.drawImage(layeredBoard, x, y, width, height, 0, 0, width, height);
    const image = ink.getImageData(0, 0, width, height);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const gold = r > b * 1.12 && g > b * 1.04;
      const sapphire = b > r * 1.16 && b > g * 1.01;
      const key = Math.max(0, Math.min(1, (Math.max(r, g, b) - 14) / 42));
      pixels[i + 3] *= key * (gold || sapphire ? 1 : 0);
    }
    ink.putImageData(image, 0, 0);
    return rail;
  }

  function makePayout() {
    // Read the approved painted rails once. Exclude all printed sample digits.
    const upper = makeLayeredRail([210, 944, 840, 68],
      'M0 40H220L242 33L260 40H278L315 23L360 14L392 13L422 0L453 13L510 23L565 40H588L605 33L622 40H840V68H0Z');
    const lower = makeLayeredRail([210, 1116, 840, 68],
      'M0 16H223L242 6L260 16H278L320 3H390L422 0L454 4H510L565 16H588L605 6L624 16H840V39H624L605 49L588 39H565L510 53H454L422 68L390 52H320L278 39H260L242 49L223 39H0Z');
    const plate = makeSurface(PAYOUT_TEXTURE_WIDTH, PAYOUT_TEXTURE_HEIGHT);
    const ink = plate.getContext('2d');
    const scale = PAYOUT_TEXTURE_WIDTH / 840;
    ink.translate(0, PAYOUT_BORDER_PAD);
    const navy = ink.createLinearGradient(0, 0, 0, 272);
    navy.addColorStop(0, '#0c1835'); navy.addColorStop(.5, '#060d20'); navy.addColorStop(1, '#0b1831');
    ink.fillStyle = navy; ink.fillRect(0, 0, PAYOUT_TEXTURE_WIDTH, 272);
    const fade = ink.createLinearGradient(0, 0, PAYOUT_TEXTURE_WIDTH, 0);
    fade.addColorStop(0, '#fff0'); fade.addColorStop(.16, '#fff');
    fade.addColorStop(.84, '#fff'); fade.addColorStop(1, '#fff0');
    ink.globalCompositeOperation = 'destination-in'; ink.fillStyle = fade;
    ink.fillRect(0, 0, PAYOUT_TEXTURE_WIDTH, 272);
    ink.globalCompositeOperation = 'source-over';
    ink.drawImage(upper, 0, -(991 - 944) * scale, PAYOUT_TEXTURE_WIDTH, upper.height * scale);
    ink.drawImage(lower, 0, 272 - (1140 - 1116) * scale, PAYOUT_TEXTURE_WIDTH, lower.height * scale);
    return plate;
  }

  function seededRandom(seed) {
    let value = seed || 1;
    return () => {
      value ^= value << 13;
      value ^= value >>> 17;
      value ^= value << 5;
      return (value >>> 0) / 4294967296;
    };
  }

  function jaggedLine(from, to, segments, width, random) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const points = [from];
    for (let index = 1; index < segments; index++) {
      const part = index / segments;
      const jitter = (random() * 2 - 1) * width * Math.sin(part * Math.PI);
      points.push({
        x: from.x + dx * part - dy / length * jitter,
        y: from.y + dy * part + dx / length * jitter
      });
    }
    points.push(to);
    return points;
  }

  function makeBolt(from, hit, strength, random) {
    const spine = jaggedLine(from, hit, 23, 26 * strength, random);
    const branches = [4, 7, 10, 13, 16, 19].map((index, branch) => {
      const start = spine[index];
      const side = branch % 2 === 0 ? -1 : 1;
      const end = {
        x: Math.max(2, Math.min(WIDTH - 2, start.x + side * (24 + random() * 53) * strength)),
        y: Math.min(hit.y - 2, start.y + (12 + random() * 41) * strength)
      };
      return jaggedLine(start, end, 5, 10 * strength, random);
    });
    return { spine, branches, hit };
  }

  async function loadMageImage(path) {
    const image = new Image();
    image.src = assetUrl(path);
    await image.decode();
    return image;
  }

  function describeMageBolt(image, size, name) {
    const frame = makeSurface(size, size);
    const ink = frame.getContext('2d', { willReadFrequently: true });
    ink.drawImage(image, 0, 0, size, size);
    const data = ink.getImageData(0, 0, size, size).data;
    let left = size, right = -1, top = size, tipY = -1;
    const isCore = i => data[i + 3] > 64 && data[i] > 130 && data[i + 1] > 180;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        if (data[i + 3] > 8) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
        }
        if (y >= 330 && y < 480 && isCore(i)) tipY = y;
      }
    }
    if (tipY < 0) throw Error('Missing lightning tip in ' + name);
    let tipX = 0, count = 0;
    for (let y = tipY - 3; y <= tipY; y++) {
      for (let x = 0; x < size; x++) {
        if (!isCore((y * size + x) * 4)) continue;
        tipX += x;
        count++;
      }
    }
    return { image: frame, rect: [0, 0, size, size], bounds: { left, right, top }, tipX: tipX / count, tipY };
  }

  async function loadMageLightning() {
    const [atlas, manifest, flashC, flashD, strikeB, strikeC] = await Promise.all([
      loadMageImage(MAGE_ART.atlas),
      fetch(assetUrl(MAGE_ART.manifest)).then(response => {
        if (!response.ok) throw Error('Mage lightning atlas metadata unavailable');
        return response.json();
      }),
      loadMageImage(MAGE_ART.flashC),
      loadMageImage(MAGE_ART.flashD),
      loadMageImage(MAGE_ART.strikeB),
      loadMageImage(MAGE_ART.strikeC)
    ]);
    const frame = number => ({ image: atlas, ...manifest.frames[number] });
    const alternate = (image, name) => describeMageBolt(image, manifest.frameSize, name);
    return {
      preflash: [frame(0), frame(2), alternate(flashC, 'preflash-c'), alternate(flashD, 'preflash-d')],
      main: [frame(10), alternate(strikeB, 'main-alternate'), alternate(strikeC, 'main-third')]
    };
  }

  function selectBolt(from, hit, strength, pool, random) {
    if (!pool) return makeBolt(from, hit, strength, random);
    return { hit, art: pool[Math.floor(random() * pool.length)], direction: random() < .5 ? -1 : 1 };
  }

  function makeTitleDischarges({ top, height }, random) {
    const cues = [
      [240, .5, .36, 1], [370, .30, .80, 1], [540, .69, .60, 1], [760, .45, .24, .9],
      [1010, .29, .51, .8], [1280, .72, .79, .7, .8], [1600, .50, .44, .6, .6],
      [1930, .28, .21, .4, .4], [2280, .66, .62, .2, .2]
    ];
    return cues.map(([start, across, down, speed, opacity = 1 - .42 * start / TITLE_DISCHARGE_FADE_MS], index) => {
      const direction = index % 2 ? -1 : 1;
      const span = 146 + random() * 39;
      const x = TITLE_X + (across - .5) * TITLE_WIDTH;
      const y = top + down * height;
      const from = { x: x - direction * span / 2, y: y - 7 + random() * 14 };
      const to = { x: x + direction * span / 2, y: y - 7 + random() * 14 };
      const bends = jaggedLine(from, to, 7, 23, random);
      const points = bends.slice(0, -1).flatMap((point, i) => jaggedLine(point, bends[i + 1], 3, 4, random).slice(0, -1));
      points.push(to);
      const branches = [4, 10, 16].map((i, branch) => {
        const root = points[i];
        const end = {
          x: root.x + direction * (13 + random() * 19),
          y: root.y + (branch % 2 ? -1 : 1) * (9 + random() * 13)
        };
        const fork = jaggedLine(root, end, 4, 5, random);
        return { index: i, points: fork.map((point, j) => ({ ...point, width: 1.35 * (1 - j / (fork.length - 1)) })) };
      });
      points.forEach((point, i) => {
        const flare = i === 4 || i === 10 || i === 16;
        point.width = flare ? 3.4 + random() * 2.5 : .45 + random() * 1.15;
      });
      return { start, life: (300 + random() * 95) / (2 * speed), opacity, points, branches };
    });
  }

  function makeImpactSplash(random) {
    const fans = [
      [-1.16, 52, 6], [-.88, 104, 12], [-.63, 77, 9], [-.30, 48, 6], [-.10, 59, 8],
      [.23, 68, 7], [.47, 90, 8], [.74, 119, 13], [.99, 72, 9], [1.22, 55, 6]
    ];
    const spikes = fans.map(([angle, length, width]) => ({
      angle: angle + (random() - .5) * .09, length, width, delay: random() * 14
    }));
    const flecks = Array.from({ length: 15 }, (_, i) => {
      const angle = -1.6 + i / 14 * 3.2 + (random() - .5) * .3;
      return {
        angle, speed: 75 + random() * 68, length: 4 + random() * 16,
        width: .9 + random() * 2.8, delay: 40 + random() * 46, life: 95 + random() * 97
      };
    });
    return { spikes, flecks };
  }

  function makeVolumeSplash(seed) {
    const random = seededRandom(seed ^ 0x74e2a9);
    const jets = [
      [-2.94, 54, 45, 9], [-2.58, 79, 85, 11], [-2.08, 55, 49, 7], [-1.42, 45, 67, 8],
      [-.98, 48, 50, 6], [-.53, 76, 96, 11], [-.18, 66, 54, 10],
      [.29, 62, 49, 11], [.82, 46, 31, 8], [1.51, 62, 15, 7], [2.07, 54, 24, 10],
      [2.53, 66, 47, 10], [2.86, 59, 58, 8]
    ].map(([angle, distance, rise, width]) => ({
      angle: angle + (random() - .5) * .16, distance, rise, width,
      delay: 5 + random() * 28, life: 117 + random() * 41, side: random() > .5 ? -1 : 1
    }));
    const sparks = Array.from({ length: 18 }, (_, i) => ({
      angle: (i + (random() - .5) * .7) * TAU / 18 - Math.PI,
      distance: 58 + random() * 65, rise: 22 + random() * 68, length: 3 + random() * 10,
      delay: 54 + random() * 40, life: 95 + random() * 81
    }));
    return { jets, sparks };
  }

  function makeCast(seed) {
    const random = seededRandom(seed);
    const mainFragments = makePrizeBurst(seed);
    const preflashFragments = mainFragments.slice(0, 12).map((fragment, index) => {
      const image = altarRubble[index % altarRubble.length];
      // Keep the exit margin and flight timing while using each stone's own proportions.
      const scale = 1.02 * Math.hypot(fragment.width, fragment.height) / Math.hypot(image.width, image.height);
      return { ...fragment, image, width: image.width * scale, height: image.height * scale };
    });
    const charges = PREFLASHES.map(([index, side], order) => {
      const start = FIRST_PREFLASH_MS + order * PREFLASH_INTERVAL_MS;
      const hit = SEALS[index];
      const from = { x: hit.x + side * (11 + random() * 25), y: 0 };
      const bolt = selectBolt(from, hit, .55, mageLightning?.preflash, random);
      const burst = aimPrizeBurst(hit, preflashFragments, BACK, mainFragments);
      const end = start + Math.ceil(Math.max(PREFLASH_IMPACT_MS, burst.duration));
      return { start, end, bolt, burst };
    });
    const lastPreflashEnd = Math.max(...charges.map(charge => charge.end));
    const countEnd = SEAL_START + lastPreflashEnd + MAIN_STRIKE_PAUSE_MS;
    const main = selectBolt({ x: BACK.x - 12 + random() * 24, y: 0 }, BACK, 1.15, mageLightning?.main, random);
    const traces = makeTitleDischarges(titleArt, random);
    const impactSplash = legacyImpact ? makeImpactSplash(random) : makeVolumeSplash(seed);
    return {
      seed, charges, main, traces, countEnd, end: countEnd + POST_COUNT_MS + EXIT_MS,
      mainBurst: aimPrizeBurst(main.hit, mainFragments), impactSplash,
      bookDust: impactOnly ? [] : makeBookDust(seed, countEnd)
    };
  }

  function makeSapphireShards() {
    const cuts = [
      [[64, 9], [103, 49], [73, 95], [51, 69], [47, 45]],
      [[11, 67], [44, 78], [66, 110], [38, 144], [12, 123]],
      [[83, 83], [118, 67], [117, 144], [98, 166], [80, 135]],
      [[45, 123], [72, 105], [87, 139], [74, 195], [52, 175]],
      [[11, 149], [42, 163], [65, 210], [38, 230], [12, 220]],
      [[77, 190], [106, 158], [117, 196], [110, 238], [81, 250], [65, 219]],
      [[29, 249], [56, 221], [79, 245], [64, 296], [46, 273]]
    ];
    return cuts.map(points => {
      const left = Math.min(...points.map(([x]) => x)), top = Math.min(...points.map(([, y]) => y));
      const width = Math.max(...points.map(([x]) => x)) - left;
      const height = Math.max(...points.map(([, y]) => y)) - top;
      const image = makeSurface(width + 4, height + 4);
      const ink = image.getContext('2d');
      ink.translate(2 - left, 2 - top);
      const edge = new Path2D();
      edge.moveTo(...points[0]);
      for (const point of points.slice(1)) edge.lineTo(...point);
      edge.closePath();
      ink.clip(edge);
      const [, , sourceWidth, sourceHeight] = PRIZES.blue;
      ink.drawImage(sprite, ...PRIZES.blue, 0, 0, sourceWidth, sourceHeight);
      ink.beginPath();
      ink.moveTo(...points[0]);
      ink.lineTo(...points[1]);
      ink.lineTo(left + width * .54, top + height * .57);
      ink.lineTo(...points.at(-1));
      ink.closePath();
      ink.fillStyle = '#8bd6ff70';
      ink.fill();
      ink.strokeStyle = '#c2eeffc0';
      ink.lineWidth = 3.4;
      ink.stroke(edge);
      return image;
    });
  }

  function makeAltarRubble(source) {
    // Opaque chips from the same arch, steps and paving used in the scene.
    const cuts = [
      {
        rect: [39, 1051, 108, 80], edge: 'M2 53L22 23L72 3L104 18L97 52L69 74L26 70Z',
        soil: 'M0 54L12 45L23 43L29 49L37 47L45 56L43 61L56 63L63 69L76 75L9 80Z M44 50L50 47L55 52L51 55Z'
      },
      { rect: [269, 1118, 114, 61], edge: 'M2 27L33 11L90 4L110 16L94 49L31 56Z' },
      { rect: [339, 946, 123, 55], edge: 'M3 23L21 9L103 5L120 19L104 48L17 51Z' },
      {
        rect: [1069, 874, 131, 127], edge: 'M5 93L24 52L80 17L125 3L116 53L97 109L45 123Z',
        soil: 'M18 110L31 96L42 98L50 85L61 88L63 97L75 96L84 105L97 100L111 107L98 127L28 127Z M50 78L59 74L64 81L56 84Z'
      },
      { rect: [784, 65, 121, 100], edge: 'M4 17L45 5L85 19L117 43L106 89L71 95L29 57Z' },
      { rect: [1090, 800, 70, 60], edge: 'M2 42L13 16L41 4L65 16L63 44L26 55Z' }
    ];
    return cuts.map(({ rect: [x, y, width, height], edge, soil }) => {
      const image = makeSurface(width, height);
      const ink = image.getContext('2d');
      ink.clip(new Path2D(edge));
      const stone = ink.createLinearGradient(0, 0, width * .4, height);
      stone.addColorStop(0, '#abb5bc');
      stone.addColorStop(.56, '#707984');
      stone.addColorStop(1, '#3c454e');
      ink.fillStyle = stone;
      ink.fillRect(0, 0, width, height);
      if (source.naturalWidth) {
        const scale = source.naturalWidth / 1254;
        ink.filter = 'saturate(.64)';
        ink.drawImage(source, x * scale, y * scale, width * scale, height * scale, 0, 0, width, height);
      }
      if (soil) {
        ink.filter = 'none';
        ink.clip(new Path2D(soil));
        ink.globalCompositeOperation = 'source-atop';
        const earth = ink.createLinearGradient(0, height * .55, 0, height);
        earth.addColorStop(0, '#bd945f99');
        earth.addColorStop(.5, '#986b41d6');
        earth.addColorStop(1, '#5b3c27e6');
        ink.fillStyle = earth;
        ink.fillRect(0, 0, width, height);

        const random = seededRandom(x + y);
        const grit = ['#d3aa7055', '#744728a6', '#4129189c'];
        for (let i = 0; i < 280; i++) {
          ink.fillStyle = grit[i % grit.length];
          ink.fillRect(random() * width, (.46 + .54 * random()) * height, 1 + random() * 3.4, 1 + random() * 2);
        }
      }
      return image;
    });
  }

  function makeShockwave() {
    const image = makeSurface(384, 384);
    const ink = image.getContext('2d');
    const radius = 190;
    ink.translate(192, 192);

    const rim = ink.createRadialGradient(0, 0, radius * .7, 0, 0, radius);
    rim.addColorStop(0, '#2769ff00');
    rim.addColorStop(.6, '#327fea30');
    rim.addColorStop(.77, '#47a8ff85');
    rim.addColorStop(.87, '#d9f5ffff');
    rim.addColorStop(.93, '#71dcffb3');
    rim.addColorStop(1, '#477aff00');
    ink.fillStyle = rim;
    ink.fillRect(-radius, -radius, radius * 2, radius * 2);

    const rays = new Path2D();
    const random = seededRandom(0xe914ad37);
    const count = 56;
    for (let index = 0; index < count; index++) {
      const angle = (index + random() * .79) * TAU / count;
      const x = Math.cos(angle), y = Math.sin(angle);
      const root = radius * (.932 + random() * .032);
      const tip = root - radius * (.12 + .39 * random() ** 1.5);
      const width = radius * (.005 + random() * .016);
      rays.moveTo(x * root - y * width, y * root + x * width);
      rays.lineTo(x * tip, y * tip);
      rays.lineTo(x * root + y * width * .65, y * root - x * width * .65);
      rays.closePath();
    }
    const rayLight = ink.createRadialGradient(0, 0, radius * .38, 0, 0, radius);
    rayLight.addColorStop(0, '#3675ff00');
    rayLight.addColorStop(.48, '#438fff68');
    rayLight.addColorStop(.83, '#76d8ffcf');
    rayLight.addColorStop(1, '#e4faff');
    ink.fillStyle = rayLight;
    ink.fill(rays);
    return image;
  }

  function makePrizeBurst(seed) {
    const random = seededRandom(seed ^ 0x10c4837a);
    const phase = random() * TAU;
    return Array.from({ length: 24 }, (_, index) => {
      const primary = index < 12;
      const angle = phase + index * TAU / 12 + (primary ? 0 : TAU / 24) + (random() - .5) * .24;
      const speed = (primary ? 560 : 680) + random() * 430;
      const size = (primary ? (index % 3 === 0 ? 36 : 20) : 9) + random() * (primary ? 13 : 8);
      const image = sapphireShards[index % sapphireShards.length];
      const scale = size / Math.max(image.width, image.height);
      const start = (primary ? 0 : 26) + random() * 26;
      const life = 430 + random() * 190;
      return {
        image, width: image.width * scale, height: image.height * scale, start, life,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        angle: random() * TAU, spin: (random() - .5) * 22
      };
    });
  }

  function burstExitTravel(hit, { width, height, vx, vy }) {
    const margin = Math.hypot(width, height) / 2 + 2;
    const edgeX = vx < 0 ? -margin : WIDTH + margin;
    const edgeY = vy < 0 ? -margin : HEIGHT + margin;
    return Math.min((edgeX - hit.x) / vx, (edgeY - hit.y) / vy);
  }

  function aimPrizeBurst(hit, fragments, reference = hit, referenceFragments = fragments) {
    const flights = fragments.map((fragment, index) => {
      const referenceTravel = burstExitTravel(reference, referenceFragments[index]);
      const referenceSeconds = fragment.life / 1000;
      const exitTravel = burstExitTravel(hit, fragment);
      // A nearer edge takes the full reference time. A farther edge adds travel at the final reference speed.
      const rampTravel = Math.min(exitTravel, referenceTravel);
      const rampSeconds = referenceSeconds / SHARD_SPEED;
      const launchTravel = Math.min(referenceSeconds, referenceTravel * .5) * rampTravel / referenceTravel;
      const launchRate = launchTravel / rampSeconds;
      const acceleration = 2 * (rampTravel - launchTravel) / rampSeconds ** 2;
      const coastRate = launchRate + acceleration * rampSeconds;
      const flightMs = 1000 * (rampSeconds + (exitTravel - rampTravel) / coastRate);
      return { ...fragment, launchRate, acceleration, rampSeconds, coastRate, flightMs };
    });
    return { hit, flights, duration: Math.max(...flights.map(({ start, flightMs }) => start + flightMs)) };
  }

  function drawShockwave(hit, age, offset, main = false) {
    const duration = main ? 280 : 210;
    if (age < 0 || age >= duration || reducedMotion.matches) return;
    const progress = age / duration;
    const radius = 10 + (main ? 510 : 286) * (1 - (1 - progress) ** 2.15);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha *= (main ? 1 : .88) * (1 - progress) ** 1.2;
    ctx.translate(hit.x + offset.x, hit.y + offset.y);
    ctx.drawImage(shockwave, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function drawPrizeBurst({ hit, flights, duration }, age, fadeMs) {
    if (age <= 0 || age >= duration || reducedMotion.matches) return;
    for (const fragment of flights) {
      const elapsed = age - fragment.start;
      const remaining = fragment.flightMs - elapsed;
      if (elapsed <= 0 || remaining <= 0) continue;
      const seconds = elapsed / 1000;
      const rampTime = Math.min(seconds, fragment.rampSeconds);
      const travel = (fragment.launchRate + fragment.acceleration * rampTime / 2) * rampTime
        + fragment.coastRate * (seconds - rampTime);
      const x = hit.x + fragment.vx * travel;
      const y = hit.y + fragment.vy * travel;
      const turn = fragment.angle + fragment.spin * seconds;
      ctx.save();
      ctx.globalAlpha *= smooth(elapsed / 26) * (.7 + .3 * smooth(remaining / fadeMs));
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.scale(1, .55 + .45 * Math.abs(Math.cos(turn)));
      ctx.drawImage(fragment.image, -fragment.width / 2, -fragment.height / 2, fragment.width, fragment.height);
      ctx.restore();
    }
  }

  function stroke(points, color, width) {
    if (points.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }

  function drawMageBolt({ art, hit, direction }, opacity, offset) {
    const { bounds, tipX, tipY, image, rect } = art;
    const x = hit.x + offset.x, y = hit.y + offset.y;
    const scaleY = y / (tipY - bounds.top);
    const left = direction === 1 ? tipX - bounds.left : bounds.right - tipX;
    const right = direction === 1 ? bounds.right - tipX : tipX - bounds.left;
    const scaleX = Math.min(scaleY, (x - 2) / Math.max(1, left), (WIDTH - x - 2) / Math.max(1, right));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction * scaleX, scaleY);
    ctx.globalAlpha *= opacity;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(image, ...rect, -tipX, -tipY, rect[2], rect[3]);
    ctx.restore();
  }

  function drawBolt(bolt, age, opacity, strength, offset) {
    if (bolt.art) {
      if (age < MAGE_FLASH_MS) drawMageBolt(bolt, smooth((MAGE_FLASH_MS - age) / MAGE_FLASH_FADE_MS), offset);
      return;
    }
    if (opacity <= 0) return;
    ctx.save();
    ctx.translate(offset.x, 0);
    ctx.scale(1, 1 + offset.y / bolt.hit.y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalAlpha *= opacity;
    ctx.shadowColor = '#7268ff';
    ctx.shadowBlur = 13 * strength;
    stroke(bolt.spine, '#345be280', 11 * strength);
    for (const branch of bolt.branches) stroke(branch, '#93a9f9a0', 1.55 * strength);
    stroke(bolt.spine, '#7296ff', 5.1 * strength);
    ctx.shadowBlur = 0;
    stroke(bolt.spine, '#e0f6ff', 2.2 * strength);
    ctx.restore();
  }

  function drawFlare(point, radius, alpha, offset) {
    if (alpha <= 0) return;
    const x = point.x + offset.x, y = point.y + offset.y;
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, '#edf8ff');
    light.addColorStop(.23, '#7bcfff9e');
    light.addColorStop(.65, '#658eff21');
    light.addColorStop(1, '#334eff00');
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    ctx.restore();
  }

  function ringRadius(seal, reveal) {
    return seal.radius * (.84 + .16 * reveal);
  }

  function makeSealFragments(art) {
    const size = art.width, middle = size / 2;
    const random = seededRandom(0xac0914e7);
    const center = [middle, middle];
    const polar = (radius, angle) => [middle + Math.cos(angle) * middle * radius, middle + Math.sin(angle) * middle * radius];
    const spokes = Array.from({ length: 11 }, (_, index) => {
      const angle = (index + (random() - .5) * .44) * TAU / 11;
      return [
        polar(.31 + random() * .23, angle + (random() - .5) * .24),
        polar(.68 + random() * .16, angle + (random() - .5) * .15),
        polar(1.58, angle)
      ];
    });
    const polys = spokes.flatMap(([a, b, c], index) => {
      const [d, e, f] = spokes[(index + 1) % spokes.length];
      return index % 2 ? [[center, a, d], [a, b, c, f, e, d]] : [[center, a, b, c, f, e, d]];
    });
    return polys.map(points => {
      const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
      const left = Math.max(0, Math.floor(Math.min(...xs))), top = Math.max(0, Math.floor(Math.min(...ys)));
      const width = Math.min(size, Math.ceil(Math.max(...xs))) - left;
      const height = Math.min(size, Math.ceil(Math.max(...ys))) - top;
      const image = makeSurface(width, height);
      const ink = image.getContext('2d');
      const outline = new Path2D();
      outline.moveTo(...points[0]);
      for (const point of points.slice(1)) outline.lineTo(...point);
      outline.closePath();
      ink.translate(-left, -top);
      ink.clip(outline);
      ink.drawImage(art, 0, 0);
      ink.beginPath();
      ink.arc(middle, middle, middle * .82, 0, TAU);
      ink.clip();
      ink.strokeStyle = '#b1d9ff66';
      ink.lineWidth = 3;
      ink.stroke(outline);
      const x = xs.reduce((sum, value) => sum + value, 0) / xs.length;
      const y = ys.reduce((sum, value) => sum + value, 0) / ys.length;
      const angle = Math.atan2(y - middle, x - middle) + (random() - .5) * .56;
      const speed = middle * (.62 + random() * 1.08);
      return { image, left: left - x, top: top - y, x: x - middle, y: y - middle,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: (random() - .5) * 3.4 };
    });
  }

  function drawShatteredSeal(seal, art, angle, diameter, alpha, age) {
    if (age >= SEAL_SHATTER_MS || reducedMotion.matches) return;
    const progress = age / SEAL_SHATTER_MS;
    const spread = 1 - (1 - progress) ** 1.75;
    const push = .57 * spread;
    ctx.save();
    ctx.translate(seal.x + (seal.x - BACK.x) * push, seal.y + (seal.y - BACK.y) * push);
    ctx.rotate(angle);
    ctx.scale(diameter / art.width, diameter / art.height);
    ctx.globalAlpha *= alpha * (1 - smooth((progress - .23) / .77));
    for (const fragment of sealFragments.get(art)) {
      ctx.save();
      ctx.translate(fragment.x + fragment.vx * spread, fragment.y + fragment.vy * spread);
      ctx.rotate(fragment.spin * spread);
      ctx.drawImage(fragment.image, fragment.left, fragment.top);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRing(seal, art, time, reveal, alpha, age) {
    if (reveal <= 0 || alpha <= 0) return;
    const diameter = ringRadius(seal, reveal) * SEAL_TEXTURE_SIZE / 100;
    const angle = seal.angle + (time - Math.max(0, age)) * seal.speed * TAU / 360000;
    if (age > 0) {
      drawShatteredSeal(seal, art, angle, diameter, alpha * reveal, age);
      return;
    }
    ctx.save();
    ctx.translate(seal.x, seal.y);
    ctx.rotate(angle);
    ctx.globalAlpha *= alpha * reveal;
    ctx.drawImage(art, -diameter / 2, -diameter / 2, diameter, diameter);
    ctx.restore();
  }

  function drawPrize(seal, time, alpha) {
    const crop = PRIZES[seal.prize];
    const width = seal.height * crop[2] / crop[3];
    const bob = Math.sin(time / 900 + seal.angle * 3) * 2;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(seal.x, seal.y + bob);
    ctx.rotate(Math.sin(time / 1320 + seal.angle * 6) * .085);
    ctx.drawImage(sprite, ...crop, -width / 2, -seal.height / 2, width, seal.height);
    ctx.restore();
  }

  function drawLinks(arrivals, fade) {
    ctx.save();
    for (const [left, right] of LINKS) {
      const alpha = Math.min(arrivals[left], arrivals[right]) * fade * .82;
      if (alpha <= 0) continue;
      const a = SEALS[left], b = SEALS[right];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / distance, dy = (b.y - a.y) / distance;
      const reachA = ringRadius(a, arrivals[left]) * .91;
      const reachB = ringRadius(b, arrivals[right]) * .91;
      const start = { x: a.x + dx * reachA, y: a.y + dy * reachA };
      const end = { x: b.x - dx * reachB, y: b.y - dy * reachB };
      if ((end.x - start.x) * dx + (end.y - start.y) * dy < 3) continue;
      ctx.globalAlpha = alpha;
      stroke([start, end], '#125a8b', 7);
      stroke([start, end], '#78ccf7', 1.35);
    }
    ctx.restore();
  }

  function drawSealRails(arrivals, fade) {
    const halfGap = 5;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [from, to, glow, color] of RAIL_LINKS) {
      const alpha = Math.min(arrivals[from], arrivals[to]) * fade;
      if (alpha <= 0) continue;
      const a = SEALS[from], b = SEALS[to];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / distance, dy = (b.y - a.y) / distance;
      const reachA = Math.sqrt(ringRadius(a, arrivals[from]) ** 2 - halfGap ** 2);
      const reachB = Math.sqrt(ringRadius(b, arrivals[to]) ** 2 - halfGap ** 2);
      ctx.globalAlpha = alpha;
      for (const offset of [-halfGap, halfGap]) {
        const rail = [
          { x: a.x + dx * reachA - dy * offset, y: a.y + dy * reachA + dx * offset },
          { x: b.x - dx * reachB - dy * offset, y: b.y - dy * reachB + dx * offset }
        ];
        stroke(rail, glow, 5);
        stroke(rail, color, 1.7);
      }
    }
    ctx.restore();
  }

  function makeBookLayer() {
    if (!ruins.naturalWidth || !altarPlate.naturalWidth) return null;
    const [x, y, width, height] = BOOK_CROP;
    const book = makeSurface(width, height);
    const ink = book.getContext('2d', { willReadFrequently: true });
    ink.drawImage(ruins, x, y, width, height, 0, 0, width, height);
    const cutout = ink.getImageData(0, 0, width, height);
    const pixels = cutout.data;
    // The book's warm colors separate its silhouette from the blue masonry.
    for (let i = 0; i < pixels.length; i += 4) {
      const warmth = pixels[i] - pixels[i + 2];
      pixels[i + 3] *= smooth((warmth + 7) / 26);
    }
    ink.putImageData(cutout, 0, 0);
    // Keep neutral shadows and ink opaque inside the book's outline.
    ink.save();
    ink.translate(-x, -y);
    ink.clip(new Path2D('M460 395 Q490 393 516 396 Q590 379 630 421 Q651 386 704 395 Q747 402 795 392 L811 416 L831 423 L834 499 L842 552 L852 595 Q850 605 820 600 L678 595 Q640 591 623 605 Q614 605 603 598 Q580 590 548 596 L421 602 L391 595 L435 420 L451 417Z'));
    ink.drawImage(ruins, 0, 0);
    ink.restore();
    return book;
  }

  function makeNightAltar(size) {
    const backdrop = makeSurface(size, size);
    const ink = backdrop.getContext('2d');
    ink.scale(size / altarPlate.naturalWidth, size / altarPlate.naturalHeight);
    ink.drawImage(altarPlate, 0, 0);

    // Shade the sky through each opening, between the stone mullions.
    const windows = new Path2D([
      'M338 351 Q339 333 349 328 Q357 327 353 317 L358 310 L366 319 Q371 324 372 336 Q376 343 375 354 L374 628 L338 628Z',
      'M396 329 Q395 321 396 311 L396 280 Q400 261 415 251 Q413 244 416 237 Q420 227 430 222 Q441 232 440 242 L438 251 Q459 263 462 285 L462 631 L397 631Z',
      'M478 309 Q480 298 487 295 Q491 292 487 284 L494 276 L501 285 Q504 290 502 296 Q512 300 512 313 L512 630 L478 630Z',
      'M743 332 Q744 321 749 316 Q754 322 754 334 L753 634 L744 634Z M763 331 Q764 320 768 316 Q773 324 774 335 L773 635 L762 635Z',
      'M969 583 Q969 568 977 554 Q980 558 981 570 L983 632 L969 632Z',
    ].join(' '));
    const night = ink.createRadialGradient(419, 291, 36, 419, 291, 82);
    night.addColorStop(0, '#09132a00');
    night.addColorStop(.55, '#09132a7d');
    night.addColorStop(1, '#09132ad4');
    ink.globalCompositeOperation = 'multiply';
    ink.fillStyle = night;
    ink.fill(windows);
    return backdrop;
  }

  function composeAltar(bookOffset, bookAlpha) {
    if (!bookLayer) {
      const fallback = ruins.naturalWidth ? ruins : altarPlate;
      return fallback.naturalWidth ? fallback : null;
    }
    if (bookAlpha <= 0) return nightAltar;
    const ink = altarFrame.getContext('2d');
    const size = altarFrame.width;
    const [x, y, width, height] = BOOK_CROP;
    const scale = size / ruins.naturalWidth;
    ink.clearRect(0, 0, size, size);
    ink.drawImage(nightAltar, 0, 0);
    ink.globalAlpha = bookAlpha;
    ink.drawImage(bookLayer, x * scale, (y + bookOffset) * scale, width * scale, height * scale);
    ink.globalAlpha = 1;
    return altarFrame;
  }

  function applyCrystalFacets({ width, height, data }, originalAlpha) {
    if (sapphireFacets.naturalWidth !== width || sapphireFacets.naturalHeight !== height) return;
    const texture = makeSurface(width, height);
    const ink = texture.getContext('2d', { willReadFrequently: true });
    // Limit the replacement to the six marked caps in the original crystal artwork.
    ink.clip(new Path2D([
      'M105 348 L201 391 L193 419 L133 410 L119 444 L78 447 Z',
      'M465 175 L540 223 L535 255 L478 245 L459 271 L418 268 Z',
      'M456 482 L522 527 L514 554 L476 537 L458 563 L421 558 Z',
      'M823 297 L850 337 L838 356 L823 345 L795 357 L774 343 Z',
      'M904 405 L938 451 L921 466 L903 452 L877 473 L858 448 Z',
      'M1371 386 L1398 476 L1359 488 L1339 456 L1301 470 L1279 439 Z'
    ].join(' ')));
    ink.drawImage(sapphireFacets, 0, 0);
    const facets = ink.getImageData(0, 0, width, height).data;
    // The blue key can remove pale facet joins. Restore the original opacity along
    // each join using a shape inset within that crystal's outline.
    const joins = new Path2D([
      'M106 359 L195 397 L207 418 L122 455 L94 453 L85 437 Z',
      'M466 185 L534 230 L550 266 L465 281 L438 276 L429 261 Z',
      'M458 491 L516 533 L526 550 L512 570 L454 574 L434 567 L427 550 Z',
      'M822 308 L843 337 L836 356 L816 365 L792 365 L775 356 L782 338 Z',
      'M905 415 L928 452 L922 468 L913 475 L874 476 L855 467 L864 449 Z',
      'M1370 400 L1387 470 L1363 494 L1318 489 L1280 457 L1290 440 Z'
    ].join(' '));
    for (let y = 175; y < 575; y++) {
      for (let x = 78; x < 1398; x++) {
        const pixel = y * width + x;
        const i = pixel * 4;
        if (data[i + 3] >= 248 || originalAlpha[pixel] < 230) continue;
        if (data[i] < 100 || data[i + 2] < 175) continue;
        if (ink.isPointInPath(joins, x + .5, y + .5)) data[i + 3] = originalAlpha[pixel];
      }
    }
    const guard = 1;
    const horizontal = guard * 4, vertical = width * horizontal;
    for (let y = guard; y < height - guard; y++) {
      for (let x = guard; x < width - guard; x++) {
        const i = (y * width + x) * 4;
        const textureAlpha = facets[i + 3];
        if (textureAlpha === 0) continue;
        // Keep the original contour, glints along its edge, and the gaps between prisms.
        const coverage = Math.min(data[i + 3], data[i - horizontal + 3], data[i + horizontal + 3],
          data[i - vertical + 3], data[i + vertical + 3], data[i - vertical - horizontal + 3],
          data[i - vertical + horizontal + 3], data[i + vertical - horizontal + 3], data[i + vertical + horizontal + 3]);
        if (coverage < 210) continue;
        const blue = facets[i + 2] - facets[i];
        const amount = textureAlpha / 255 * smooth((coverage - 210) / 38) * smooth((blue - 4) / 12);
        for (let channel = 0; channel < 3; channel++) {
          data[i + channel] += (facets[i + channel] - data[i + channel]) * amount;
        }
      }
    }
  }

  function makeCrystalFrame(width, height) {
    const layer = makeSurface(sapphireTerrain.naturalWidth, sapphireTerrain.naturalHeight);
    const cutout = layer.getContext('2d', { willReadFrequently: true });
    cutout.clip(new Path2D([
      'M69 338 L208 375 L272 500 L408 643 L379 589 L421 617 L435 576 L415 542 L453 476 L516 516',
      'L415 262 L456 167 L542 221 L662 528 L660 479 L677 472 L674 439 L700 447 L696 402 L712 367 L738 402 L745 440',
      'L770 334 L824 293 L854 325 L841 445 L912 403 L945 450 L915 521 L969 493 L962 550 L996 541 L1031 583',
      'L1007 671 L1021 705 L1040 766 L1290 432 L1376 382 L1401 483 L1190 797 L1212 786 L1241 819 L1220 862',
      'L1165 878 L1122 905 L1066 929 L962 947 L815 967 L730 974 L624 960 L553 949 L463 954 L383 937',
      'L340 907 L286 897 L268 866 L231 829 L241 765 L231 710 L78 454Z',
    ].join(' ')));
    cutout.drawImage(sapphireTerrain, 0, 0);
    const image = cutout.getImageData(0, 0, layer.width, layer.height);
    const pixels = image.data;
    const originalAlpha = new Uint8Array(layer.width * layer.height);
    // Keep both the saturated faces and pale blue glints inside the crystal silhouette.
    for (let i = 0; i < pixels.length; i += 4) {
      originalAlpha[i / 4] = pixels[i + 3];
      const blue = pixels[i + 2];
      const chroma = blue - pixels[i];
      const face = smooth((chroma - 47) / 31);
      const glint = smooth((blue - 185) / 40) * smooth((chroma - 8) / 19);
      pixels[i + 3] *= Math.max(face, glint);
    }
    applyCrystalFacets(image, originalAlpha);
    cutout.putImageData(image, 0, 0);

    const frame = makeSurface(width, height);
    const ink = frame.getContext('2d');
    ink.scale(width / WIDTH, height / RUINS_WIDTH);
    const crystalHeight = CRYSTAL_WIDTH * layer.height / layer.width;
    // The PNG's clear side margins extend beyond the viewport; the crystal tips stay inside it.
    ink.drawImage(layer, TITLE_X - CRYSTAL_WIDTH / 2, RUINS_WIDTH - crystalHeight, CRYSTAL_WIDTH, crystalHeight);
    return frame;
  }

  function drawTerrain(alpha, age, bookOffset, sweep) {
    if (alpha <= 0) return;
    const showCrystals = age > 0 && crystalFrame && nightAltar;
    const bookAlpha = showCrystals ? 1 - smooth((age - 27) / 212) : 1;
    const altar = composeAltar(bookOffset, showCrystals && reducedMotion.matches ? 0 : bookAlpha);
    if (!altar) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(altar, TITLE_X - RUINS_WIDTH / 2, RUINS_TOP, RUINS_WIDTH, RUINS_WIDTH);
    if (showCrystals) drawCrystals(age, sweep);
    ctx.restore();
  }

  function drawCrystals(age, sweep) {
    let art = crystalFrame;
    if (age < CRYSTALLIZE_MS && !reducedMotion.matches) {
      art = terrainTransition;
      const ink = art.getContext('2d');
      const { width, height } = art;
      const growth = 1 - (1 - age / CRYSTALLIZE_MS) ** 1.85;
      const front = height * (.93 - 1.09 * growth);
      const mask = ink.createLinearGradient(0, front - height * .075, 0, front + height * .075);
      mask.addColorStop(0, '#0000');
      mask.addColorStop(1, '#000');
      ink.save();
      ink.clearRect(0, 0, width, height);
      ink.drawImage(crystalFrame, 0, 0);
      ink.globalCompositeOperation = 'destination-in';
      ink.fillStyle = mask;
      ink.fillRect(0, 0, width, height);
      ink.restore();
    }
    ctx.drawImage(art, 0, RUINS_TOP, WIDTH, RUINS_WIDTH);
    if (sweep) drawShine(crystalShine, art, 0, RUINS_TOP, WIDTH, RUINS_WIDTH, sweep, CRYSTAL_SHINE);
  }

  function makeRuneLight() {
    if (!ruins.naturalWidth) return null;
    const [x, y, width, height] = RUNE_CROP;
    const mask = makeSurface(width, height);
    const ink = mask.getContext('2d', { willReadFrequently: true });
    ink.translate(-x, -y);
    // Sample the lettering on both pages, inside the gilt corners and spine.
    ink.clip(new Path2D('M475 416 611 419 611 540 447 538Z M645 418 784 416 801 538 635 540Z'));
    ink.drawImage(ruins, 0, 0);
    const bitmap = ink.getImageData(0, 0, width, height);
    const pixels = bitmap.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
      pixels[i + 3] *= 1 - smooth((luminance - 57) / 82);
      pixels[i] = 18;
      pixels[i + 1] = 176;
      pixels[i + 2] = 255;
    }
    ink.putImageData(bitmap, 0, 0);
    const light = makeSurface(width, height);
    const bloom = light.getContext('2d');
    bloom.shadowColor = '#1b89ffbb';
    bloom.shadowBlur = 12;
    bloom.drawImage(mask, 0, 0);
    bloom.shadowBlur = 4;
    bloom.drawImage(mask, 0, 0);
    return light;
  }

  function makeRuneSpill() {
    const light = makeSurface(Math.ceil(ruins.naturalWidth / 2), Math.ceil(ruins.naturalHeight / 2));
    const ink = light.getContext('2d');
    ink.scale(light.width / ruins.naturalWidth, light.height / ruins.naturalHeight);

    const bounce = ink.createRadialGradient(626, 492, 65, 626, 492, 365);
    bounce.addColorStop(0, '#469fff20');
    bounce.addColorStop(.48, '#388eff17');
    bounce.addColorStop(.77, '#408fff0a');
    bounce.addColorStop(1, '#3279ff00');
    ink.fillStyle = bounce;
    ink.fillRect(0, 0, ruins.naturalWidth, ruins.naturalHeight);

    ink.save();
    ink.translate(626, 492);
    ink.scale(252, 132);
    const face = ink.createRadialGradient(-.08, -.15, .05, 0, 0, 1);
    face.addColorStop(0, '#669dff21');
    face.addColorStop(.55, '#508eff19');
    face.addColorStop(.84, '#3688ff0c');
    face.addColorStop(1, '#489cff00');
    ink.fillStyle = face;
    ink.fillRect(-1, -1, 2, 2);
    ink.restore();

    // Keep reflected light within the altar artwork's cutout.
    ink.globalCompositeOperation = 'destination-in';
    ink.drawImage(ruins, 0, 0);
    return light;
  }

  function drawRuneLight(age, alpha, bookOffset) {
    if (!runeLight || age <= 0 || alpha <= 0) return;
    const [x, y, width, height] = RUNE_CROP;
    const scale = RUINS_WIDTH / ruins.naturalWidth;
    const left = TITLE_X - RUINS_WIDTH / 2;
    const pulse = reducedMotion.matches ? .9 : .88 + .09 * Math.sin(TAU * age / 560 + .7);
    ctx.save();
    ctx.globalAlpha *= pulse * smooth(age / 65) * alpha;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(runeSpill, left, RUINS_TOP, RUINS_WIDTH, ruins.naturalHeight * scale);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(runeLight, left + x * scale, RUINS_TOP + (y + bookOffset) * scale, width * scale, height * scale);
    ctx.restore();
  }

  function drawAward(value, alpha, plate, offset, sweep, amountScale) {
    if (alpha <= 0) return;
    const pivot = PAYOUT_TOP + PAYOUT_HEIGHT / 2;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(titleArt.image, ...titleArt.crop, TITLE_X - TITLE_WIDTH / 2, titleArt.top, TITLE_WIDTH, titleArt.height);
    if (sweep) {
      drawShine(titleShine, titleMask, TITLE_X - TITLE_WIDTH / 2, titleArt.top, TITLE_WIDTH,
        titleArt.height, sweep, TITLE_SHINE);
    }
    const plateScale = CARD_WIDTH / PAYOUT_TEXTURE_WIDTH;
    ctx.drawImage(plate, TITLE_X - CARD_WIDTH / 2 + offset.x, PAYOUT_TOP - PAYOUT_BORDER_PAD * plateScale + offset.y,
      CARD_WIDTH, PAYOUT_TEXTURE_HEIGHT * plateScale);
    const label = amountFormat.format(value / 100);
    let fontSize = CARD_WIDTH * .108;
    ctx.font = `700 ${fontSize}px "Times New Roman", serif`;
    const width = ctx.measureText(label).width;
    const available = CARD_WIDTH * .82 / (reducedMotion.matches ? 1 : 1 + PAYOUT_PULSE_GAIN);
    if (width > available) {
      fontSize *= available / width;
      ctx.font = `700 ${fontSize}px "Times New Roman", serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5cf';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1.3;
    ctx.translate(TITLE_X, pivot);
    ctx.scale(amountScale, amountScale);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  function addDischargeBody(path, points) {
    const upper = [], lower = [];
    const last = points.length - 1;
    points.forEach((point, i) => {
      const previous = points[Math.max(0, i - 1)], next = points[Math.min(last, i + 1)];
      const dx = next.x - previous.x, dy = next.y - previous.y;
      const length = Math.hypot(dx, dy) || 1;
      const width = point.width * (i === 0 || i === last ? .06 : 1);
      const x = -dy / length * width, y = dx / length * width;
      upper.push({ x: point.x + x * 1.3, y: point.y + y * 1.3 });
      lower.push({ x: point.x - x * .7, y: point.y - y * .7 });
    });
    path.moveTo(upper[0].x, upper[0].y);
    for (const point of upper.slice(1).concat(lower.reverse())) path.lineTo(point.x, point.y);
    path.closePath();
  }

  function drawDischarge(points, glowWidth) {
    if (points.length < 2) return;
    ctx.shadowColor = '#2a6dff';
    ctx.shadowBlur = 12;
    stroke(points, '#427fff85', glowWidth);

    const body = new Path2D();
    addDischargeBody(body, points);
    ctx.fillStyle = '#ecfbff';
    ctx.shadowColor = '#70b8ff';
    ctx.shadowBlur = 5;
    ctx.fill(body);
    ctx.shadowBlur = 0;
  }

  function drawImpactSpikes(spikes, age) {
    const plasma = ctx.createLinearGradient(0, 3, 0, -104);
    plasma.addColorStop(0, '#efffff');
    plasma.addColorStop(.32, '#a5f5ff');
    plasma.addColorStop(1, '#38bdff');
    ctx.fillStyle = plasma;
    for (const { angle, delay, length, width } of spikes) {
      const elapsed = age - delay;
      if (elapsed <= 0 || elapsed >= 112) continue;
      const reach = .28 + .72 * smooth(elapsed / 39);
      const h = length * reach;
      const w = width * (1 - .45 * smooth((elapsed - 44) / 68));
      ctx.save();
      ctx.rotate(angle);
      ctx.globalAlpha *= smooth(elapsed / 12) * (1 - smooth((elapsed - 49) / 63));
      ctx.beginPath();
      ctx.moveTo(-w, 6);
      ctx.lineTo(-w * .64, -h * .47);
      ctx.lineTo(-w * .96, -h * .68);
      ctx.lineTo(-w * .38, -h * .61);
      ctx.lineTo(-w * .54, -h * .87);
      ctx.lineTo(w * .02, -h);
      ctx.lineTo(w * .32, -h * .61);
      ctx.lineTo(w * .68, -h * .72);
      ctx.lineTo(w * .48, -h * .35);
      ctx.lineTo(w, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawImpactFlecks(flecks, age) {
    for (const { angle, speed, length, width, delay, life } of flecks) {
      const part = (age - delay) / life;
      if (part <= 0 || part >= 1) continue;
      const travel = 19 + speed * (1 - (1 - part) ** 1.6);
      const size = 1 - .69 * smooth((part - .27) / .73);
      ctx.save();
      ctx.translate(Math.sin(angle) * travel, -Math.cos(angle) * travel);
      ctx.rotate(angle + part * .38);
      ctx.scale(size, size);
      ctx.globalAlpha *= smooth(part / .14) * (1 - smooth((part - .34) / .66));
      ctx.beginPath();
      ctx.moveTo(0, -length);
      ctx.lineTo(width, -length * .36);
      ctx.lineTo(width * .27, -length * .30);
      ctx.lineTo(-width * .8, length * .30);
      ctx.lineTo(-width * .43, -length * .25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawMainImpact(hit, splash, age, offset) {
    if (age < 0 || age >= MAIN_IMPACT_MS) return;
    ctx.save();
    ctx.translate(hit.x + offset.x, hit.y + offset.y);
    const canMove = !reducedMotion.matches;

    if (canMove) {
      const spread = 22 + 86 * (1 - (1 - clamp(age / 165)) ** 2.85);
      ctx.save();
      ctx.globalAlpha *= smooth(age / 25) * (1 - smooth((age - 53) / 169));
      ctx.globalCompositeOperation = 'screen';
      ctx.beginPath();
      ctx.ellipse(0, 6, spread, spread * .27, 0, 0, TAU);
      ctx.shadowColor = '#20bfff';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#21a8ff88';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#74eaffab';
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.restore();

      drawImpactSpikes(splash.spikes, age);
      ctx.globalCompositeOperation = 'screen';
      ctx.shadowColor = '#40caff';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#67dcff';
      drawImpactFlecks(splash.flecks, age);
      ctx.shadowBlur = 0;
    }

    ctx.globalCompositeOperation = 'lighter';
    const radius = 32 + 21 * smooth(age / 82);
    ctx.save();
    ctx.scale(1, .86);
    ctx.globalAlpha *= Math.exp(-age / 65) * (canMove ? 1 : .58);
    const core = ctx.createRadialGradient(0, -7, 0, 0, -7, radius);
    core.addColorStop(0, '#fff');
    core.addColorStop(.27, '#f7ffff');
    core.addColorStop(.52, '#43e1ffd9');
    core.addColorStop(1, '#208eff00');
    ctx.fillStyle = core;
    ctx.fillRect(-radius, -7 - radius, radius * 2, radius * 2);
    ctx.restore();
    ctx.restore();
  }

  function drawVolumeRing(age, front) {
    const radius = 22 + 89 * (1 - (1 - clamp(age / 210)) ** 2);
    ctx.save();
    ctx.globalAlpha *= smooth(age / 38) * (1 - smooth((age - 68) / 163)) * (front ? .64 : .37);
    ctx.globalCompositeOperation = 'screen';
    ctx.beginPath();
    ctx.ellipse(0, 7, radius, radius * .36, 0, front ? .10 : Math.PI + .20, front ? Math.PI - .13 : TAU - .17);
    ctx.strokeStyle = front ? '#29cfff95' : '#2c86ff82';
    ctx.lineWidth = front ? 6 : 4;
    ctx.shadowColor = '#158eff';
    ctx.shadowBlur = 11;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = front ? '#88edff92' : '#5e9bff5c';
    ctx.lineWidth = front ? 1.7 : 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawVolumeJet(jet, age, front) {
    const elapsed = age - jet.delay;
    if (elapsed <= 0 || elapsed >= jet.life) return;
    const depth = Math.sin(jet.angle), across = Math.cos(jet.angle);
    const push = 1 - (1 - elapsed / jet.life) ** 3.1;
    const dx = across * (jet.distance + 8), dy = depth * (jet.distance + 8) * .36 - jet.rise;
    const reach = Math.hypot(dx, dy);
    const drift = 22 * push / reach;
    const length = reach * (.23 + .77 * push);
    const width = jet.width * (front ? 1 : .82) * (1 - .48 * smooth((elapsed - 57) / 87));
    ctx.save();
    ctx.translate(across * 26 + dx * drift, 7 + depth * 26 * .36 + dy * drift);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(1, jet.side);
    ctx.globalAlpha *= smooth(elapsed / 18) * (1 - smooth((elapsed - 59) / (jet.life - 59))) * (front ? .92 : .65);
    ctx.globalCompositeOperation = 'screen';
    const blue = ctx.createLinearGradient(0, 0, length, 0);
    blue.addColorStop(0, '#1a90ff18');
    blue.addColorStop(.28, front ? '#36d8ffbc' : '#347fff99');
    blue.addColorStop(.63, front ? '#5ae6ffe2' : '#65b6ffbf');
    blue.addColorStop(.9, front ? '#a0efffbe' : '#88c4ff82');
    blue.addColorStop(1, '#73caff12');
    ctx.fillStyle = blue;
    ctx.shadowColor = front ? '#14bcff' : '#2d74ff';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(0, -width * .28);
    ctx.lineTo(length * .27, -width * .42);
    ctx.lineTo(length * .53, -width * .62);
    ctx.lineTo(length * .66, -width);
    ctx.lineTo(length * .62, -width * .26);
    ctx.lineTo(length, 0);
    ctx.lineTo(length * .69, width * .29);
    ctx.lineTo(length * .51, width * .74);
    ctx.lineTo(length * .40, width * .43);
    ctx.lineTo(0, width * .20);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    const core = ctx.createLinearGradient(0, 0, length, 0);
    core.addColorStop(.10, '#9feaff00');
    core.addColorStop(.28, front ? '#e9ffffe0' : '#d8f5ffc9');
    core.addColorStop(.56, '#f4ffff');
    core.addColorStop(.79, '#dcfcffd9');
    core.addColorStop(1, '#a4ecff18');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(length * .11, 0);
    ctx.lineTo(length * .33, -width * .15);
    ctx.lineTo(length * .54, -width * .28);
    ctx.lineTo(length * .71, -width * .17);
    ctx.lineTo(length * .97, 0);
    ctx.lineTo(length * .71, width * .17);
    ctx.lineTo(length * .54, width * .28);
    ctx.lineTo(length * .33, width * .15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawVolumeSpark(spark, age, front) {
    const part = (age - spark.delay) / spark.life;
    if (part <= 0 || part >= 1) return;
    const push = 1 - (1 - part) ** 1.5;
    const depth = Math.sin(spark.angle), across = Math.cos(spark.angle);
    const dx = across * spark.distance, dy = depth * spark.distance * .36 - spark.rise;
    const length = spark.length * (1 - .62 * part);
    const width = front ? 1.75 : 1.15;
    ctx.save();
    ctx.translate(across * 35 + dx * push, 7 + depth * 35 * .36 + dy * push);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha *= smooth(part / .15) * (1 - smooth((part - .22) / .78)) * (front ? .8 : .49);
    ctx.shadowColor = '#31aaff';
    ctx.shadowBlur = 4;
    ctx.fillStyle = front ? '#8feeff' : '#66baff';
    ctx.beginPath();
    ctx.moveTo(length, 0);
    ctx.lineTo(-length * .14, width);
    ctx.lineTo(-length * .82, width * .25);
    ctx.lineTo(0, -width * .55);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = front ? '#f2ffff' : '#d5f7ff';
    ctx.beginPath();
    ctx.moveTo(length * .75, 0);
    ctx.lineTo(-length * .14, width * .38);
    ctx.lineTo(-length * .54, width * .12);
    ctx.lineTo(0, -width * .27);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawVolumeGlow(age) {
    const radius = 39 + 11 * smooth(age / 90);
    const light = ctx.createRadialGradient(0, -3, 1, 0, -3, radius);
    light.addColorStop(0, '#fff');
    light.addColorStop(.20, '#f8ffff');
    light.addColorStop(.39, '#76efffca');
    light.addColorStop(.7, '#229cff43');
    light.addColorStop(1, '#165aff00');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= (1 - smooth((age - 32) / 163)) * (reducedMotion.matches ? .58 : 1);
    ctx.save();
    ctx.scale(1, .37);
    const pool = ctx.createRadialGradient(0, 20, 0, 0, 20, radius * 1.45);
    pool.addColorStop(0, '#66ecff78');
    pool.addColorStop(.48, '#258dff40');
    pool.addColorStop(1, '#176aff00');
    ctx.fillStyle = pool;
    ctx.fillRect(-radius * 1.45, 20 - radius * 1.45, radius * 2.9, radius * 2.9);
    ctx.restore();
    ctx.fillStyle = light;
    ctx.fillRect(-radius, -radius - 3, radius * 2, radius * 2);
    ctx.restore();
  }

  function drawVolumeImpact(hit, splash, age, offset) {
    if (age < 0 || age >= MAIN_IMPACT_MS) return;
    ctx.save();
    ctx.translate(hit.x + offset.x, hit.y + offset.y);
    for (const front of [false, true]) {
      if (front) drawVolumeGlow(age);
      if (reducedMotion.matches) continue;
      drawVolumeRing(age, front);
      for (const jet of splash.jets) {
        if ((Math.sin(jet.angle) >= 0) === front) drawVolumeJet(jet, age, front);
      }
      for (const spark of splash.sparks) {
        if ((Math.sin(spark.angle) >= 0) === front) drawVolumeSpark(spark, age, front);
      }
    }
    ctx.restore();
  }

  function drawResidual(traces, age) {
    for (const { start, life, opacity, points, branches } of traces) {
      const part = (age - start) / life;
      if (part <= 0 || part >= 1) continue;
      const head = Math.floor(part * (points.length + 6));
      const tail = Math.max(0, head - 18);
      ctx.save();
      ctx.globalAlpha *= smooth(part / .17) * (1 - smooth((part - .58) / .42)) * opacity;
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const branch of branches) {
        if (branch.index < tail || branch.index > head) continue;
        const reach = Math.min(branch.points.length, head - branch.index + 2);
        drawDischarge(branch.points.slice(0, reach), 3.2);
      }
      drawDischarge(points.slice(tail, head + 2), 6.8);
      ctx.restore();
    }
  }

  let sealTextures, titleArt, runeLight, runeSpill, plate, cast, mageLightning, sapphireShards, shockwave, terrainTransition;
  let altarFrame, bookLayer, nightAltar, crystalFrame, altarRubble, dustGlow, crystalShine, titleShine, titleMask;
  let targetCents;

  function impactOffset(age, strength) {
    if (age <= 0 || age >= PREFLASH_IMPACT_MS || reducedMotion.matches) return { x: 0, y: 0 };
    const tremor = window.SuperRockDebris.tremorAt(age, 9600);
    const envelope = strength * smooth(age / 18) * (1 - smooth(age / PREFLASH_IMPACT_MS));
    return { x: tremor.x * envelope, y: tremor.y * envelope };
  }

  function render(time, exitElapsed = time - cast.countEnd - POST_COUNT_MS) {
    const pixelsPerUnit = canvas.width / WIDTH;
    ctx.setTransform(pixelsPerUnit, 0, 0, pixelsPerUnit, 0, 0);
    ctx.clearRect(0, 0, WIDTH, canvas.height / pixelsPerUnit);
    const { countEnd } = cast;
    if (impactOnly) {
      const age = time - IMPACT_PREVIEW_LEAD_MS;
      const hit = cast.main.hit;
      ctx.save();
      ctx.translate(WIDTH / 2, HEIGHT * .55);
      ctx.scale(1.55, 1.55);
      ctx.translate(-hit.x, -hit.y);
      const drawImpact = legacyImpact ? drawMainImpact : drawVolumeImpact;
      drawImpact(hit, cast.impactSplash, age, { x: 0, y: 0 });
      ctx.restore();
      return;
    }
    const exit = clamp(exitElapsed / EXIT_MS);
    const afterCount = time - countEnd;
    const sealTime = time - SEAL_START;
    const reveal = smooth(sealTime / BACK_REVEAL_MS);
    const entranceAlpha = smooth(time / (INTRO_MS / 2));
    const scale = (.62 + .38 * smooth(time / INTRO_MS)) * (1 - exit * exit);
    const progress = clamp((time - COUNT_START) / (countEnd - COUNT_START));
    const cents = progress >= 1 || targetCents === 0
      ? targetCents
      : Math.min(targetCents - 1, Math.round(targetCents * (1 - (1 - progress) ** 2)));
    canvas.dataset.amountCents = String(cents);
    canvas.dataset.seed = String(cast.seed);
    if (exit < 1) {
      const titleSweep = sweepAt(afterCount);
      const crystalSweep = sweepAt(afterCount, CRYSTAL_SHINE_DELAY_MS);
      // Use the same payout pulse as BIG/SUPER and ease it out on an early close.
      const amountAge = afterCount - Math.max(0, exitElapsed);
      const pulse = amountAge % PAYOUT_PULSE_INTERVAL_MS;
      const amountScale = !reducedMotion.matches && amountAge >= 0 && pulse < PAYOUT_PULSE_MS
        ? 1 + Math.sin(Math.PI * pulse / PAYOUT_PULSE_MS) * PAYOUT_PULSE_GAIN * (1 - exit) : 1;
      ctx.save();
      const pivot = 686 + PAYOUT_HEIGHT / 2;
      ctx.translate(TITLE_X, pivot);
      ctx.scale(scale, scale);
      ctx.translate(-TITLE_X, -pivot);
      const charge = cast.charges.find(({ start }) => sealTime >= start && sealTime < start + PREFLASH_IMPACT_MS);
      const chargeAge = charge ? sealTime - charge.start : -1;
      const offset = afterCount >= 0 ? impactOffset(afterCount, 2.45) : impactOffset(chargeAge, 1.8);
      const arrivals = SEALS.map(seal => smooth((sealTime - seal.revealAt) / PRIZE_REVEAL_MS));
      const linkAlpha = 1 - smooth(afterCount / 95);
      const bookOffset = bookLayer && !reducedMotion.matches ? bookFloatAt(time) : 0;
      ctx.save();
      ctx.translate(offset.x, offset.y);
      drawTerrain(entranceAlpha * (0.7 + 0.30000000000000004 * smooth(afterCount / 150)), afterCount, bookOffset, crystalSweep);
      drawBookDust(time, entranceAlpha * (1 - smooth(afterCount / 150)));
      drawRuneLight(time - INTRO_MS, 1 - smooth(afterCount / 120), bookOffset);
      drawRing(BACK, sealTextures.back, sealTime, reveal, 0.48, afterCount);
      drawLinks(arrivals, linkAlpha);
      drawSealRails(arrivals, linkAlpha);
      [0, 1, 2, 4, 3].forEach(index => {
        const seal = SEALS[index];
        const arrival = arrivals[index];
        drawRing(seal, sealTextures[seal.profile][seal.depth], sealTime, arrival, index === 2 ? 1 : 0.94, afterCount);
        if (SHOW_PRIZES && arrival > 0 && linkAlpha > 0) drawPrize(seal, sealTime, arrival * linkAlpha);
      });
      ctx.restore();
      canvas.dataset.phase = afterCount < 0 ? 'counting' : afterCount < 185 ? 'strike' : exit > 0 ? 'exit' : 'residual';
      for (const { start, burst } of cast.charges) {
        const age = sealTime - start;
        drawShockwave(burst.hit, age, offset);
        drawPrizeBurst(burst, age, 78);
      }
      if (charge) {
        const intensity = Math.exp(-chargeAge / 56) * smooth((PREFLASH_IMPACT_MS - chargeAge) / 35);
        drawBolt(charge.bolt, chargeAge, intensity * .83, .68, offset);
        drawFlare(charge.bolt.hit, 18, intensity * .8, offset);
      }
      drawShockwave(cast.main.hit, afterCount, offset, true);
      drawPrizeBurst(cast.mainBurst, afterCount, 170);
      drawAward(cents, entranceAlpha, plate, offset, titleSweep, amountScale);
      if (afterCount >= 0 && afterCount < 240) {
        const intensity = afterCount < 38 ? 1 : Math.exp(-(afterCount - 38) / 66);
        drawBolt(cast.main, afterCount, intensity, 1.38, offset);
      }
      drawVolumeImpact(cast.main.hit, cast.impactSplash, afterCount, offset);
      if (afterCount >= 0) drawResidual(cast.traces, afterCount);
      ctx.restore();
    } else {
      canvas.dataset.phase = 'end';
    }
  }

  function setCast(seed, amountCents) {
    targetCents = amountCents;
    cast = makeCast(seed);
    return {
      duration: impactOnly ? IMPACT_PREVIEW_MS : cast.end,
      countEndMs: cast.countEnd,
      countStartMs: COUNT_START,
      sealStartMs: SEAL_START,
      preflashMs: cast.charges.map(charge => SEAL_START + charge.start),
      boardVersion: 'layered-20261127',
      layout: { titleBaseY: TITLE_BASE_Y, payoutTop: PAYOUT_TOP, payoutHeight: PAYOUT_HEIGHT, sealCount: SEALS.length, sealLayoutVersion: "lower-center-20261128", seals: SEALS.map(seal => ({ ...seal })), backSeal: { ...BACK }, railLinks: RAIL_LINKS.map(([a, b]) => [a, b]) },
      exitStartMs: cast.countEnd + POST_COUNT_MS,
      exitDurationMs: EXIT_MS,
      previewStillMs: impactOnly ? IMPACT_PREVIEW_LEAD_MS + 49 : cast.countEnd + 320
    };
  }

  function optional(promise, asset) {
    return requireArtwork ? promise : promise.catch(error => console.warn('MEGA WIN asset unavailable:', asset, error));
  }

  function loadImage(image, path) {
    image.src = assetUrl(path);
    return image.decode();
  }

  [, , , mageLightning] = await Promise.all([
    loadImage(sprite, 'motion-sprites.webp'),
    optional(loadImage(title, 'mega-win-title-blue-gold.webp'), 'title'),
    optional(loadImage(ruins, 'altar-grimoire-hover-no-ribbon.webp'), 'ruins'),
    optional(loadMageLightning(), 'mage lightning'),
    optional(loadImage(sapphireTerrain, 'altar-grimoire-sapphire-mixed-clusters.webp'), 'sapphire terrain'),
    optional(loadImage(altarPlate, 'altar-grimoire-clean-plate.webp'), 'altar plate'),
    optional(loadImage(sapphireFacets, 'altar-sapphire-angular-facets.webp'), 'sapphire facets'),
    loadImage(layeredBoard, 'layout-number-frame-layered.webp')
  ]);
  if (sprite.naturalWidth !== 1536 || sprite.naturalHeight !== 1024) throw Error('Unexpected MEGA WIN sprite sheet size');
  sapphireShards = makeSapphireShards();
  altarRubble = makeAltarRubble(altarPlate.naturalWidth ? altarPlate : ruins);
  shockwave = makeShockwave();
  if (sapphireTerrain.naturalWidth) {
    terrainTransition = makeSurface(768, 638);
    crystalFrame = makeCrystalFrame(terrainTransition.width, terrainTransition.height);
  }
  bookLayer = makeBookLayer();
  if (bookLayer) {
    altarFrame = makeSurface(640, 640);
    nightAltar = makeNightAltar(altarFrame.width);
  }
  sealTextures = { back: makeBackingSeal() };
  sealFragments.set(sealTextures.back, makeSealFragments(sealTextures.back));
  for (const { profile, depth } of SEALS) {
    const textures = sealTextures[profile] ??= {};
    if (textures[depth]) continue;
    const texture = makeSurface(512, 512);
    paintPrizeSeal(texture, profile, depth);
    textures[depth] = texture;
    sealFragments.set(texture, makeSealFragments(texture));
  }
  plate = makePayout();
  runeLight = makeRuneLight();
  runeSpill = runeLight ? makeRuneSpill() : null;
  const crop = title.naturalWidth ? TITLE_CROP : ORIGINAL_TITLE_CROP;
  const titleHeight = TITLE_WIDTH * crop[3] / crop[2];
  titleArt = { image: title.naturalWidth ? title : sprite, crop, height: titleHeight, top: TITLE_BASE_Y - titleHeight };
  if (!impactOnly) {
    dustGlow = makeDustGlow();
    crystalShine = makeSurface(WIDTH, RUINS_WIDTH);
    const maskHeight = Math.ceil(titleHeight);
    titleShine = makeSurface(TITLE_WIDTH, maskHeight);
    titleMask = makeSurface(TITLE_WIDTH, maskHeight);
    titleMask.getContext('2d').drawImage(titleArt.image, ...crop, 0, 0, TITLE_WIDTH, maskHeight);
  }
  return { render, setCast };
});
