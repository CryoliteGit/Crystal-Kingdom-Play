(function installEpicWin(createScene) {
  'use strict';

  const base = document.currentScript?.src || document.baseURI;
  const assetUrl = path => new URL(path, base).href;
  const wingSource = '../priest_wings_preview/elegant_storyboard/animatic.html?sequence=1&finish=0&study=0&cocoonFloat=1&closedEdge=legacy&controlled=1&runtime=1&featherLight=blue-gray&v=20261126-epic-runtime-wings';
  const wingDocument = null;
  const priestWindSource = '../priest_wind_cocoon_preview/index.html?windOnly=1&windOriginal=1&accelerate=1&cocoonIn=1&fixedWind=1&closedEdge=legacy&controlled=1&runtime=1&v=20261113-priest-wind-timing';
  const priestWindDocument = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const byId = id => document.getElementById(id);
  let idleGameScene;

  function loadSource(frame, apiName) {
    return new Promise((resolve, reject) => {
      const started = performance.now();
      function check() {
        try {
          const api = frame.contentWindow?.[apiName];
          if (api?.getState().ready) { resolve(api); return; }
          const error = frame.contentDocument?.getElementById('error');
          if (error && !error.hidden) { reject(new Error(error.textContent)); return; }
          if (!frame.isConnected || performance.now() - started > 20000) {
            reject(new Error(frame.title + '載入逾時'));
            return;
          }
          setTimeout(check, 80);
        } catch (error) {
          reject(error);
        }
      }
      check();
    });
  }

  function createSourceFrame(title, source, inlineDocument) {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = title;
    if (inlineDocument) frame.srcdoc = inlineDocument;
    else frame.src = assetUrl(source);
    document.body.append(frame);
    return frame;
  }

  async function prepareGameScene() {
    const wings = createSourceFrame('EPIC WIN 羽翼素材', wingSource, wingDocument);
    const wind = createSourceFrame('EPIC WIN 僧侶聚風', priestWindSource, priestWindDocument);
    const frames = [wings, wind];
    const canvas = document.createElement('canvas');
    canvas.width = 660;
    canvas.height = 1060;
    canvas.className = 'epic-win-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    try {
      const scene = await createScene(canvas, {
        assetUrl, wingsReady: loadSource(wings, 'WingAnimatic'),
        windReady: loadSource(wind, 'WindCocoonPreview'), reducedMotion, live: true
      });
      return { canvas, scene, frames };
    } catch (error) {
      frames.forEach(frame => frame.remove());
      throw error;
    }
  }

  async function mount(host, amountCents, presentation = {}) {
    if (!Number.isSafeInteger(amountCents) || amountCents < 0) throw new Error('Invalid EPIC WIN cents');
    const cached = idleGameScene;
    idleGameScene = null;
    const instance = cached ?? await prepareGameScene();
    const { canvas, scene, frames } = instance;
    scene.setCast(crypto.getRandomValues(new Uint32Array(1))[0], amountCents);
    const exitDurationMs = Math.round(scene.exitDuration * 1000);
    const exitStartMs = Math.max(Math.round(scene.duration * 1000) - exitDurationMs, presentation.holdUntilMs ?? 0);
    const duration = exitStartMs + exitDurationMs;
    const timing = { ...scene.audioTiming, countEndMs: scene.countEnd * 1000, exitStartMs, exitDurationMs, duration, boardVersion: 'polished-six-fine-20261127', layout: scene.layout };
    const entranceOrigin = `50% ${scene.payoutCenter / canvas.height * 100}%`;
    let destroyed = false;
    let lastFrame = -1, lastExtended = false;
    function present(scale, opacity, origin = '') {
      canvas.style.transformOrigin = origin;
      canvas.style.opacity = String(opacity);
      canvas.style.scale = String(scale);
    }
    function renderExit(elapsed) {
      if (destroyed) return;
      const progress = Math.max(0, Math.min(1, elapsed / exitDurationMs));
      const eased = progress * progress * (3 - 2 * progress);
      present(1 - .45 * eased, 1 - eased);
    }
    function render(at, options) {
      if (destroyed) return;
      const reduced = reducedMotion.matches;
      const frameAt = reduced ? scene.duration : Math.min(at / 1000, scene.duration);
      const extended = (options?.extendSpray ?? presentation.extendSpray) === true;
      if (frameAt !== lastFrame || extended !== lastExtended) {
        scene.render(frameAt, extended);
        lastFrame = frameAt;
        lastExtended = extended;
      }
      if (frameAt < scene.introDuration) {
        const { scale, opacity } = scene.entranceAt(frameAt);
        present(scale, opacity, entranceOrigin);
      } else {
        renderExit(reduced ? 0 : at - exitStartMs);
      }
    }
    render(0);
    host.replaceChildren(canvas);
    return {
      duration: timing.duration,
      getState: () => timing,
      render,
      renderExit,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        canvas.remove();
        if (idleGameScene) frames.forEach(frame => frame.remove());
        else idleGameScene = instance;
      }
    };
  }

  async function initPreview(canvas) {
    const phone = byId('phone').getContext('2d');
    const timeline = byId('timeline');
    const playButton = byId('play');
    const stage = byId('phase');
    const wind = createSourceFrame('EPIC WIN 僧侶聚風', priestWindSource, priestWindDocument);
    const scene = await createScene(canvas, {
      assetUrl, wingsReady: loadSource(byId('priest'), 'WingAnimatic'),
      windReady: loadSource(wind, 'WindCocoonPreview'), reducedMotion
    });
    const { duration } = scene;
    let time = 0, playing = false, raf = 0, previous, seed = 251125;
    function render() {
      stage.textContent = scene.render(time);
      phone.clearRect(0, 0, canvas.width, canvas.height);
      phone.drawImage(canvas, 0, 0);
      byId('time').textContent = `${time.toFixed(2)} / ${duration.toFixed(2)} 秒`;
      timeline.value = time;
    }
    function pause() {
      playing = false;
      cancelAnimationFrame(raf);
      playButton.textContent = '播放';
    }
    function tick(now) {
      if (!playing) return;
      time += Math.min(.1, (now - previous) / 1000) * Number(byId('speed').value);
      previous = now;
      if (time >= duration) {
        if (byId('loop').checked) time %= duration;
        else { time = duration; pause(); }
      }
      render();
      if (playing) raf = requestAnimationFrame(tick);
    }
    function play() {
      if (playing) return;
      if (time >= duration) time = 0;
      previous = performance.now();
      playing = true;
      playButton.textContent = '暫停';
      raf = requestAnimationFrame(tick);
    }
    function seek(at) {
      pause();
      time = Math.max(0, Math.min(duration, at));
      render();
    }
    scene.setCast(seed);
    timeline.max = duration;
    for (const id of ['timeline', 'play', 'restart', 'back', 'forward']) byId(id).disabled = false;
    playButton.addEventListener('click', () => playing ? pause() : play());
    byId('restart').addEventListener('click', () => {
      scene.setCast(++seed);
      seek(0);
      play();
    });
    byId('back').addEventListener('click', () => seek(time - 1 / 60));
    byId('forward').addEventListener('click', () => seek(time + 1 / 60));
    timeline.addEventListener('input', () => seek(Number(timeline.value)));
    if (reducedMotion.matches) seek(.27);
    else { render(); play(); }
  }

  window.EpicWinFX = { mount };
  const previewCanvas = byId('large');
  if (previewCanvas && byId('timeline') && byId('priest')) {
    initPreview(previewCanvas).catch(error => {
      byId('phase').textContent = '素材載入失敗，請重新整理預覽。';
      console.error(error);
    });
  }
})(async function createEpicScene(canvas, { assetUrl, wingsReady, windReady, reducedMotion, live = false }) {
  const ctx = canvas.getContext('2d');
  const { width } = canvas;
  // Preserve the authored town coordinates while extending the surface below the board.
  const height = 964;
  const center = width / 2;
  const wingWidth = 630;
  const wingTop = 38;
  const wingScale = wingWidth / 1100;
  const opening = .48;
  const windEnd = .99;
  const beamTravel = .26;
  const wingFadeDuration = .68;
  const impactDuration = .76;
  const sequenceEnd = 5.2;
  const previousMotionRate = 5.2 / 4;
  const poolImpact = { x: 329, y: 644.19 };
  const poolSprayPatternDuration = 2;
  const poolCoinCount = 328;
  const extraSprayDuration = 1;
  const leftGroup = { label: '左', x: 170, floor: 553, scale: .74, rate: 1.44, coins: 21, treasureScale: 2.15 };
  const rightGroup = { label: '右', x: 495, floor: 570, scale: .91, rate: 1.62, coins: 29, treasureScale: 2.15 };
  const centerGroup = { label: '中', x: poolImpact.x, y: 265, floor: poolImpact.y, scale: 1.19, rate: 1.50 };
  const leftRearGroup = { label: '左後', x: 269, floor: 515, scale: .51, rate: 1.50, coins: 13, dagger: [260, 522, 74, -.59] };
  const rightRearGroup = { label: '右後', x: 397, floor: 528, scale: .62, rate: 1.60, coins: 17, dagger: [394, 536, 64, .48] };
  const groups = [leftGroup, rightGroup, centerGroup, leftRearGroup, rightRearGroup];
  const whiteBeamOrder = [leftGroup, leftRearGroup, rightGroup, rightRearGroup, centerGroup];
  const whiteBeamGaps = [.35, .35, .38, .45];
  // Keep the render order independent of the entry times and the burst seed order.
  const drawOrder = [...groups].sort((a, b) => a.scale - b.scale);
  const treasureOrder = [...groups].sort((a, b) => a.floor - b.floor);
  const windRibbons = [
    { radius: 67, y: -41, span: 3.4, phase: .1, width: 4.2 },
    { radius: 104, y: -30, span: 4.3, phase: 2.2, width: 7.8 },
    { radius: 91, y: -14, span: 3.5, phase: 4.3, width: 5.8 },
    { radius: 116, y: 0, span: 4.4, phase: 1.1, width: 7.3 },
    { radius: 84, y: 17, span: 3.1, phase: 5.5, width: 4.6 },
    { radius: 96, y: 36, span: 4.2, phase: 3.3, width: 6.8 },
    { radius: 70, y: 49, span: 2.8, phase: .7, width: 3.6 }
  ];
  const goldenGrowth = 1.22;
  const poolSealFade = .39;
  const windColors = ['#7999b4', '#afc7da', '#d8e7ed'];
  const windContours = [[1.85, .028, 0], [1.55, .05, 0], [1.24, .085, 1], [.94, .128, 1], [.61, .17, 2]];
  const poolFountain = { rate: previousMotionRate * 1.5, sprayDuration: .90, tailDuration: 1.62 };
  const finale = { y: 198, scale: .91 * goldenGrowth, rate: previousMotionRate * 1.5, gatherLead: .60, sealHold: .27, sprayDuration: 1.5, holdDuration: 4 };
  // The priest's source gathers over 0–1500 ms, then scatters up to 1900 ms.
  const priestWind = { width: 1100, height: 600, x: 550, y: 310, gatheredMs: 1500, scatterMs: 400, scatterDuration: .32 };
  const rearAndTitleShineDelay = .23;
  const poolShineDelay = .75;
  const beamColors = {
    blue: { width: 5.2, bands: ['34,101,255', '26,175,255', '106,223,255', '228,254,255'], tip: '#51c9ffad', halo: '#2679ff00' },
    gold: { width: 9, bands: ['221,112,15', '255,170,29', '255,221,111', '255,251,214'], tip: '#ffc459c9', halo: '#ff971900' }
  };
  const boardCrop = [180, 48, 1820, 655];
  const payoutCropTop = 450;
  const boardWidth = 480;
  const boardTop = 744;
  const titleHeight = (payoutCropTop - boardCrop[1]) * boardWidth / boardCrop[2];
  const titlePadding = 22;
  const sceneScale = live ? .85 : 1;
  const sceneBounds = {
    left: center - center / sceneScale,
    right: center + (width - center) / sceneScale,
    top: boardTop - boardTop / sceneScale,
    bottom: boardTop + (height - boardTop) / sceneScale
  };
  const plazaPile = [170, 85, 902, 296];
  const poolPile = [7, 500, 1243, 286];
  const scatteredCoins = [114, 955, 1044, 236];
  // Center and projected radii of the water surface in the town PNG.
  const fountain = { x: 522, y: 1039, radiusX: 317, radiusY: 52 };
  const fountainOutline = new Path2D(
    'M149 1038C149 1015 188 991 244 978L253 971C242 963 246 949 258 940' +
    'C277 922 326 918 363 920Q379 921 384 932L436 931' +
    'C458 907 484 894 522 894Q570 894 605 930L674 932' +
    'Q680 919 707 920C752 917 789 931 799 950Q805 962 799 972' +
    'C854 988 892 1009 892 1035L887 1097Q889 1118 886 1131' +
    'C864 1182 728 1202 526 1203C328 1203 174 1182 152 1134' +
    'Q150 1120 152 1100Z');
  const foregroundOutline = new Path2D(
    'M-40 680H87C77 721 69 776 74 829C74 865 82 892 84 910' +
    'C77 937 88 987 95 1035L106 1094Q111 1123 119 1130' +
    'C136 1107 151 1108 158 1127L177 1135L208 1168L216 1191' +
    'C248 1198 257 1218 253 1240C241 1285 145 1300 12 1308H-40Z' +
    'M1068 677H1031C1037 729 1025 751 1021 776' +
    'C1017 821 1010 857 998 887L985 894Q952 897 924 905V963' +
    'L976 978Q995 975 1008 977L1020 973L1034 941H1068Z');
  // Loose gems from the same treasure painting as the coin banks.
  const treasureGemCrops = [
    [394, 254, 46, 36, 'M0 22L6 9L20 2L33 3L43 10L44 23L34 31L16 34L6 30Z'],
    [823, 219, 48, 39, 'M0 21L5 10L14 3L29 1L40 7L46 16L45 27L37 37L21 37L7 31Z'],
    [704, 321, 53, 51, 'M0 26L4 13L15 5L31 1L44 8L51 18L51 32L42 45L30 49L15 47L5 39Z']
  ];
  const sealAspect = fountain.radiusY / fountain.radiusX;
  const clamp = n => Math.max(0, Math.min(1, n));
  const smooth = n => { const u = clamp(n); return u * u * (3 - 2 * u); };
  const fade = (a, b, value) => smooth((value - a) / (b - a));
  let wings, drawWings, coreCenter, beamStart, hit, coinSprites;
  let duration, blueSeal, goldSeal, drawGoldenWings, smallWingSource, lowerWingPlates, boardArt, boardTitle;
  let townArt, townRect, treasureArt, treasureGems, poolTreasure, submergedTreasure, rearPlazaTreasure;
  let daggerArt, stairTreasure, finaleStreak;
  let whiteBeamHits, titleMask, rearTreasureMask, poolTreasureMask, shinePaint;
  let foregroundMask, streetOcclusion;
  const payoutWidth = boardWidth * 1.2;
  const payoutArtHeight = boardCrop[3] - (payoutCropTop - boardCrop[1]);
  const payoutHeight = payoutArtHeight * boardWidth / boardCrop[2] * 1.22 * 1.45;
  const payoutTop = boardTop + titleHeight + 36.8;
  const payoutCenter = payoutTop + payoutHeight / 2;
  const payoutScale = payoutWidth / 1536;
  const payoutRailGap = payoutHeight / payoutScale;
  const introDuration = .32;
  const exitDuration = .30;
  const { boardShine, coinBurst } = window.BigWinFX;
  const { randomFor, makeBurstCoins, applyPalette, drawBurstCoin, burstGravity } = coinBurst;
  const shineLoopMs = (poolShineDelay - rearAndTitleShineDelay) * 1000 + boardShine.sweepDuration + 400;
  const payoutFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let seed, payoutCents = 0, payoutPlate, payoutOrnaments;

  function blueSealRadius(age) {
    return 30 + 119 * (1 - (1 - clamp(age / .92)) ** 3);
  }

  function poolSealRadius(age) {
    return 41 + (finale.sealRadius - 41) * fade(0, .26, age);
  }

  function mixBurstGems(coins, count, seed) {
    const random = randomFor(seed ^ 0x6c8e9cf5);
    const firstColor = (seed >>> 0) % treasureGems.length;
    return Array.from({ length: count }, (_, i) => {
      const coin = coins[Math.floor((i + random()) * coins.length / count)];
      const angle = (random() - .5) * .28;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return {
        ...coin,
        vx: coin.vx * cos - coin.vy * sin,
        vy: coin.vx * sin + coin.vy * cos,
        size: 18 + random() * 17,
        gem: (firstColor + i) % treasureGems.length
      };
    });
  }

  function makeBurst(seed, coinCount, { sprayDuration = 0, sealRadiusAt, radial = false }) {
    const rand = randomFor(seed);
    const coins = makeBurstCoins(seed, coinCount, { sprayDuration, sealRadiusAt, radial, sealAspect }, rand);
    const rays = Array.from({ length: 27 }, (_, i) => ({
      angle: Math.PI * (i + rand()) / 27,
      length: 24 + rand() * 111,
      width: 1 + rand() * 5,
      speed: .6 + rand() * 1.2,
      warm: i % 3 === 0
    }));
    const gemCount = radial ? 7 : sprayDuration ? 14 : Math.max(1, Math.round(coinCount * .09));
    const particles = [...coins, ...mixBurstGems(coins, gemCount, seed)].sort((a, b) => a.depth - b.depth);
    const streaks = radial ? coins.filter((_, index) => index % 4 === 0) : [];
    return { particles, rays, streaks };
  }

  function makeFinalSpray(streamSeed, seconds, offset) {
    // The radial hit already supplies the opening volley. Only emit the steady stream.
    const openingVolley = 18;
    const streamCount = Math.round((poolCoinCount - openingVolley) * seconds / poolSprayPatternDuration);
    return makeBurstCoins(streamSeed, streamCount + openingVolley, {
      sprayDuration: seconds * finale.rate,
      sealRadiusAt: time => poolSealRadius(offset + time / finale.rate), sealAspect
    }).slice(openingVolley).sort((a, b) => a.depth - b.depth);
  }

  function resetBursts() {
    groups.forEach((group, index) => {
      if (group === centerGroup) return;
      group.burst = makeBurst(seed + Math.imul(index, 0x9e3779b1), group.coins, { sealRadiusAt: group.sealRadiusAt });
    });
    const poolBurst = makeBurst(seed ^ 0x58b4f16d, poolCoinCount, {
      sprayDuration: poolSprayPatternDuration * poolFountain.rate,
      sealRadiusAt: time => poolSealRadius(time / poolFountain.rate)
    });
    // Keep the original cadence and let particles already in flight land after emission stops.
    const emissionEnd = poolFountain.sprayDuration * poolFountain.rate;
    poolFountain.burst = { ...poolBurst, particles: poolBurst.particles.filter(coin => coin.delay < emissionEnd) };
    finale.burst = makeBurst(seed ^ 0x74c10f39, 64, { radial: true });
    finale.spray = makeFinalSpray(seed ^ 0x42e0a756, finale.sprayDuration, 0);
    finale.extraSpray = null;
    prepareTreasureLayers();
    const maskSource = makeCanvas(width, height - stairTreasure.y);
    const paint = maskSource.getContext('2d');
    const streets = treasureOrder.filter(group => group !== centerGroup).map(group => group.treasure);
    for (const { image, x, y } of [stairTreasure, rearPlazaTreasure, ...streets]) {
      paint.drawImage(image, x, y - stairTreasure.y);
    }
    rearTreasureMask = boardShine.prepareMetalMask(maskSource, { goldOnly: true });
    poolTreasureMask = boardShine.prepareMetalMask(poolTreasure.image, { goldOnly: true });
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function makeFinaleStreak() {
    const canvas = makeCanvas(160, 16);
    const paint = canvas.getContext('2d');
    const edge = paint.createLinearGradient(0, 0, canvas.width, 0);
    edge.addColorStop(0, '#9b330a00');
    edge.addColorStop(.34, '#a347157c');
    edge.addColorStop(.77, '#9b350fe0');
    edge.addColorStop(.94, '#763015');
    edge.addColorStop(1, '#76301540');
    paint.fillStyle = edge;
    paint.fill(new Path2D('M0 8C68 6 116 2 143 0Q155 1 160 8Q154 15 143 16C115 13 62 10 0 8Z'));
    const core = paint.createLinearGradient(0, 0, canvas.width, 0);
    core.addColorStop(0, '#fc7d1700');
    core.addColorStop(.26, '#ff8f279e');
    core.addColorStop(.56, '#ffbc54');
    core.addColorStop(.88, '#fff5cc');
    core.addColorStop(1, '#fff5cc60');
    paint.fillStyle = core;
    paint.fill(new Path2D('M0 8Q87 6 143 2.5Q151 3 160 8Q150 13 143 13.5Q79 10 0 8Z'));
    return canvas;
  }

  function goldTexture(source) {
    const canvas = makeCanvas(source.width, source.height);
    const paint = canvas.getContext('2d', { willReadFrequently: true });
    paint.drawImage(source, 0, 0);
    applyPalette(paint, [[41, 20, 6], [200, 126, 34], [255, 243, 180]], .59);
    return canvas;
  }

  function warmEpicTitleGold(paint) {
    const pixels = paint.getImageData(0, 0, paint.canvas.width, paint.canvas.height);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i];
      const green = data[i + 1];
      const blue = data[i + 2];
      if (!data[i + 3] || red < green || green <= blue) continue;
      const chroma = red - blue;
      const goldWeight = fade(22, 85, chroma);
      // Keep the near-white bevel highlights and the white letter faces.
      const highlightWeight = 1 - .58 * fade(190, 252, green);
      data[i + 1] = Math.max(blue, green - chroma * .12 * goldWeight * highlightWeight);
    }
    paint.putImageData(pixels, 0, 0);
  }

  function glow(x, y, radius, stops) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  function drawCocoonWind(x, y, at, front) {
    if (at <= 0 || at >= windEnd) return;
    const scatter = fade(opening, windEnd, at);
    const gather = fade(0, opening, at);
    const opacity = fade(0, .16, at) * (1 - fade(opening + .04, windEnd, at));
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    for (const ribbon of windRibbons) {
      const angle = ribbon.phase + (14 + ribbon.width * .34) * at + 4 * at * at;
      const start = angle - ribbon.span;
      const radius = ribbon.radius * (1.16 - .22 * gather + .64 * scatter);
      const lift = 29 * scatter + 9 * Math.sin(at * 8 + ribbon.phase);
      for (let half = Math.floor(start / Math.PI); half <= Math.floor(angle / Math.PI); half++) {
        if ((half % 2 === 0) !== front) continue;
        const from = Math.max(start, half * Math.PI);
        const to = Math.min(angle, (half + 1) * Math.PI);
        if (to - from < .001) continue;
        const steps = Math.max(2, Math.ceil((to - from) * 9));
        const path = Array.from({ length: steps + 1 }, (_, i) => {
          const theta = from + (to - from) * i / steps;
          const u = (theta - start) / ribbon.span;
          const depth = Math.sin(theta);
          const perspective = 1 + depth * .12;
          const billow = .92 + .16 * Math.sin(u * Math.PI * 4 + ribbon.phase);
          return {
            x: Math.cos(theta) * radius * perspective,
            y: (ribbon.y - lift - 48 * (u - .5) + radius * depth * .31) * perspective,
            halfWidth: ribbon.width * billow * Math.sin(Math.PI * clamp(u)) ** .75 * (.72 + .28 * gather) * perspective * (.32 + .68 * Math.sqrt(Math.abs(depth)))
          };
        });
        const edges = path.map((p, i) => {
          const a = path[Math.max(0, i - 1)];
          const b = path[Math.min(steps, i + 1)];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const width = p.halfWidth / (Math.hypot(dx, dy) || 1);
          return { x: p.x, y: p.y, nx: -dy * width, ny: dx * width };
        });
        for (const [spread, light, color] of windContours) {
          ctx.globalAlpha = opacity * light * (front ? 1 : .57);
          ctx.fillStyle = windColors[color];
          ctx.beginPath();
          const first = edges[0];
          ctx.moveTo(first.x + first.nx * spread, first.y + first.ny * spread);
          for (const p of edges) ctx.lineTo(p.x + p.nx * spread, p.y + p.ny * spread);
          for (let i = steps; i >= 0; i--) {
            const p = edges[i];
            ctx.lineTo(p.x - p.nx * spread, p.y - p.ny * spread);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawBeam(x, y, at, beam) {
    const { start, impact, hold, end, floor, colors, widthScale = 1 } = beam;
    if (at <= start || at >= end) return;
    const u = clamp((at - start) / (impact - start));
    const head = .5 * u + .5 * u * u;
    const tail = head * .82 * fade(impact + .025, end, at);
    const strength = fade(start, start + .06, at) * (1 - fade(hold, end, at));
    const aperture = (colors.width + Math.sin(at * 42) * .55) * widthScale;
    const reach = floor - y;
    if (reach * (head - tail) < 1) return;
    const direction = center - x;
    const length = Math.hypot(direction, reach);
    const points = Array.from({ length: 25 }, (_, i) => {
      const along = i <= 20 ? .82 * i / 20 : .82 + .18 * (i - 20) / 4;
      const unit = tail + (head - tail) * along;
      const taper = along < .82 ? (along / .82) ** 1.7 : Math.sqrt(Math.max(0, 1 - ((along - .82) / .18) ** 2));
      const radius = aperture * taper;
      return { x: x + direction * unit, y: y + reach * unit,
        nx: reach / length * radius, ny: -direction / length * radius };
    });
    const first = points[0];
    const tip = points[points.length - 1];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = strength;
    for (const [index, spread, intensity] of [[0, 3.1, .14], [1, 1.46, .28], [2, .62, .56], [3, .19, .93]]) {
      const rgb = colors.bands[index];
      const gradient = ctx.createLinearGradient(first.x, first.y, tip.x, tip.y);
      gradient.addColorStop(0, `rgba(${rgb},0)`);
      gradient.addColorStop(.4, `rgba(${rgb},${intensity * .43})`);
      gradient.addColorStop(.84, `rgba(${rgb},${intensity})`);
      gradient.addColorStop(1, `rgba(${rgb},${intensity})`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (const p of points) ctx.lineTo(p.x + p.nx * spread, p.y + p.ny * spread);
      for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i];
        ctx.lineTo(p.x - p.nx * spread, p.y - p.ny * spread);
      }
      ctx.closePath();
      ctx.fill();
    }
    if (u < 1) glow(tip.x, tip.y, 10 * widthScale, [[0, '#fffef4'], [.23, colors.tip], [1, colors.halo]]);
    ctx.restore();
  }

  function drawMagicSeal(texture, floor, radius, angle, opacity) {
    ctx.save();
    ctx.translate(center, floor);
    ctx.scale(1, sealAspect);
    ctx.rotate(angle);
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(texture, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function drawImpact(age, rays, floor, golden = false) {
    if (age < 0 || age >= impactDuration) return;
    const u = clamp(age / impactDuration);
    const flash = 1 - fade(.015, .31, age);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = flash;
    glow(center, floor, 56 + 106 * u, golden
      ? [[0, '#fffef4'], [.13, '#fff3c1'], [.35, '#ffcf63b0'], [.63, '#eb94185a'], [1, '#f3751500']]
      : [[0, '#f9ffff'], [.13, '#dcfbff'], [.35, '#63d9ffa9'], [.63, '#2478ff62'], [1, '#205ff900']]);
    ctx.translate(center, floor);
    for (const ray of rays) {
      const travel = u * ray.speed;
      if (travel >= 1) continue;
      const start = ray.length * travel;
      const end = start + ray.length * (1 - travel) * fade(-.035, .06, age);
      ctx.save();
      ctx.rotate(-ray.angle);
      ctx.globalAlpha = (1 - travel) ** 2;
      const color = ctx.createLinearGradient(start, 0, end, 0);
      const warm = golden || ray.warm;
      color.addColorStop(0, warm ? '#ffb24a08' : '#288bff20');
      color.addColorStop(.22, warm ? '#ffda83' : '#8fe9ff');
      color.addColorStop(.61, warm ? '#fff5cc' : '#effdff');
      color.addColorStop(1, warm ? '#ffc55700' : '#29aaff00');
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(start, 0);
      ctx.lineTo(start + (end - start) * .29, -ray.width * (1 - travel));
      ctx.lineTo(end, 0);
      ctx.lineTo(start + (end - start) * .38, ray.width * .48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBurstParticles(elapsed, particles, {
    floor, left = sceneBounds.left, right = sceneBounds.right, top = -Infinity,
    bottom = sceneBounds.bottom, opacity = 1, gravity = burstGravity
  }) {
    if (elapsed <= 0 || opacity <= 0) return;
    for (const coin of particles) {
      const age = elapsed - coin.delay;
      if (age <= 0) continue;
      const x = center + coin.x + coin.vx * age;
      const y = floor + coin.y + coin.vy * age + gravity * age * age;
      const d = coin.size;
      if (y - d > bottom || y + d < top || x + d < left || x - d > right) continue;
      ctx.save();
      ctx.globalAlpha = opacity * fade(0, .055, age);
      ctx.translate(x, y);
      if (coin.gem !== undefined) {
        ctx.rotate(coin.roll + coin.tumble * age * .34);
        const gem = treasureGems[coin.gem];
        const turn = Math.cos(coin.angle + age * coin.tumble);
        const gemWidth = d * (.56 + .44 * Math.abs(turn));
        const gemHeight = d * gem.height / gem.width;
        ctx.drawImage(gem, -gemWidth / 2, -gemHeight / 2, gemWidth, gemHeight);
      } else {
        drawBurstCoin(ctx, coinSprites, coin, age);
      }
      ctx.restore();
    }
  }

  function drawFinaleStreaks(age, streaks, floor) {
    if (age <= .025 || age >= .54) return;
    const opacity = fade(.025, .105, age) * (1 - fade(.28, .54, age));
    ctx.save();
    // Keep the amber edge visible even over the lit gold and pale stone.
    ctx.globalCompositeOperation = 'source-over';
    for (const coin of streaks) {
      const speed = Math.hypot(coin.vx, coin.vy);
      const travel = speed * age;
      const length = Math.min(travel * .86, 76 + speed * .12 + coin.size * .8);
      const lineHeight = 7.8 + coin.size * .106;
      ctx.save();
      ctx.globalAlpha = opacity * (.80 + coin.depth * .20);
      ctx.translate(center + coin.x + coin.vx * age, floor + coin.y + coin.vy * age);
      ctx.rotate(Math.atan2(coin.vy, coin.vx));
      ctx.drawImage(finaleStreak, -length, -lineHeight / 2, length, lineHeight);
      ctx.restore();
    }
    ctx.restore();
  }

  function cocoonPose(at) {
    const ms = Math.max(0, (at - opening) * 1000);
    const motion = wings.bodyMotionAt(ms);
    const x = (width - wingWidth) / 2 + (coreCenter[0] + motion.x) * wingScale;
    const y = wingTop + (coreCenter[1] + motion.y) * wingScale;
    return { ms, x, y };
  }

  function prepareSmallWingSource() {
    const plate = makeCanvas(550, 300);
    const paint = plate.getContext('2d');
    const ms = wings.getState().feathers.end + 1;
    const motion = wings.bodyMotionAt(ms);
    paint.scale(.5, .5);
    paint.translate(...coreCenter);
    paint.rotate(-motion.angle);
    paint.translate(-coreCenter[0] - motion.x, -coreCenter[1] - motion.y);
    drawGoldenWings(paint, ms);
    return plate;
  }

  function prepareLowerWings(source) {
    const pixels = source.getContext('2d').getImageData(0, 0, source.width, source.height).data;
    const centerX = source.width / 2;
    return [-1, 1].map(side => {
      const profile = [];
      for (let x = centerX + side * 13; x >= 0 && x < source.width; x += side) {
        let weight = 0;
        let height = 0;
        for (let y = 0; y < source.height; y++) {
          const alpha = pixels[(y * source.width + x) * 4 + 3];
          if (alpha < 20) continue;
          weight += alpha;
          height += y * alpha;
        }
        if (weight > 0) profile.push({ x, y: height / weight });
      }

      const plate = makeCanvas(256, 96);
      const paint = plate.getContext('2d');
      const thickness = .57;
      // Lay the feather columns along a mostly straight, 45-degree diagonal.
      for (let row = 0; row < plate.height; row++) {
        const u = row / (plate.height - 1);
        const sample = u * (profile.length - 1);
        const start = Math.floor(sample);
        const next = Math.min(start + 1, profile.length - 1);
        const a = profile[start];
        const b = profile[next];
        const mix = sample - start;
        const x = a.x + (b.x - a.x) * mix;
        const y = a.y + (b.y - a.y) * mix;
        const outward = row + 5 * Math.sin(Math.PI * u);
        paint.setTransform(0, 1, -side, 0, plate.width / 2 + side * outward, row + .5);
        paint.drawImage(source, x, 0, 1, source.height, -.5, -y * thickness, 1, source.height * thickness);
      }
      return plate;
    });
  }

  function drawSixGoldenWings(ctx, ms, opacity) {
    const motion = wings.bodyMotionAt(ms);
    const cropWidth = smallWingSource.width / 2 - 13;
    const wingSpan = cropWidth * 2;
    const fullOpening = (beamStart - opening) * 1000;
    ctx.save();
    ctx.translate(coreCenter[0] + motion.x, coreCenter[1] + motion.y);
    ctx.rotate(motion.angle);
    const upperReveal = fade(170, 320, ms) * opacity;
    const lowerReveal = fade(225, 375, ms) * opacity;
    for (const side of [-1, 1]) {
      if (upperReveal > 0) {
        const open = fade(170, fullOpening, ms);
        const scale = .50 * (.65 + .35 * open);
        ctx.save();
        ctx.globalAlpha *= upperReveal * .93;
        ctx.translate(side * 13, -11);
        ctx.rotate(side * (-1.52 + open));
        ctx.scale(scale, scale);
        ctx.drawImage(smallWingSource, side < 0 ? 0 : smallWingSource.width - cropWidth, 0, cropWidth, smallWingSource.height,
          side < 0 ? -wingSpan : 0, -coreCenter[1], wingSpan, smallWingSource.height * 2);
        ctx.restore();
      }
      if (lowerReveal > 0) {
        const open = fade(225, fullOpening, ms);
        const scale = .54 + .46 * open;
        const plate = lowerWingPlates[side < 0 ? 0 : 1];
        ctx.save();
        ctx.globalAlpha *= lowerReveal * .95;
        ctx.translate(side * 9, 12);
        ctx.rotate(side * .47 * (1 - open));
        ctx.scale(scale, scale);
        ctx.drawImage(plate, -plate.width / 2, 0);
        ctx.restore();
      }
    }
    ctx.restore();
    drawGoldenWings(ctx, ms, opacity);
  }

  function drawWingedCocoon({ ms, x, y }, at, renderWings, withWind, wingGrowth = 1) {
    const entrance = fade(0, .27, at);
    const wingOpacity = 1 - clamp((at - hit) / wingFadeDuration);

    if (withWind) drawCocoonWind(x, y, at, false);
    if (entrance !== 0 && at < 3.48) {
      const scale = (.82 + .18 * entrance) * wingGrowth;
      ctx.save();
      ctx.globalAlpha = entrance;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.translate(-x + (width - wingWidth) / 2, -y + wingTop);
      ctx.scale(wingScale, wingScale);
      renderWings(ctx, ms, wingOpacity);
      ctx.restore();
    }
    if (withWind) drawCocoonWind(x, y, at, true);
  }

  function drawGroup(group, at) {
    ctx.save();
    ctx.translate(group.x, group.y);
    ctx.scale(group.scale, group.scale);
    const originY = wingTop + coreCenter[1] * wingScale;
    ctx.translate(-center, -originY);
    const pose = cocoonPose(at);
    drawWingedCocoon(pose, at, drawWings, true);
    drawBeam(pose.x, pose.y, at, group.beam);
    if (group === centerGroup) {
      ctx.restore();
      return;
    }
    const { floor } = group.beam;
    const age = at - hit;
    if (age >= 0 && age < .92) {
      drawMagicSeal(blueSeal, floor, group.sealRadiusAt(age), age * 1.25, 1 - fade(.3, .92, age));
    }
    drawImpact(age, group.burst.rays, floor);
    drawBurstParticles(age, group.burst.particles, {
      floor,
      left: center + (sceneBounds.left - group.x) / group.scale, right: center + (sceneBounds.right - group.x) / group.scale,
      bottom: originY + (sceneBounds.bottom - group.y) / group.scale
    });
    ctx.restore();
  }

  function phaseAt(at) {
    if (at >= 3.48) return '收尾';
    if (at >= hit) return '散幣';
    if (at >= beamStart) return '發射';
    if (at >= opening) return '展翼';
    return '入場';
  }

  function drawPoolFountain(at) {
    const { impact, stop, tailDuration, rate, burst } = poolFountain;
    const age = at - impact;
    if (age < 0 || at >= stop + tailDuration) return;
    ctx.save();
    ctx.translate(poolImpact.x - center, 0);
    const sealOpacity = 1 - fade(stop, stop + poolSealFade, at);
    if (sealOpacity > 0) drawMagicSeal(blueSeal, poolImpact.y, poolSealRadius(age), age * .95, sealOpacity);
    drawImpact(age * rate, burst.rays, poolImpact.y);
    drawBurstParticles(age * rate, burst.particles, { floor: poolImpact.y, opacity: 1 - fade(stop + 1.49, stop + tailDuration, at) });
    ctx.restore();
  }

  function drawPriestGather(pose, sinceEntrance, gatherLead) {
    const { width, height, x, y, gatheredMs, scatterMs, scatterDuration } = priestWind;
    if (sinceEntrance < -gatherLead || sinceEntrance >= scatterDuration) return;
    const sourceTime = sinceEntrance < 0
      ? gatheredMs * clamp(1 + sinceEntrance / gatherLead)
      : gatheredMs + scatterMs * sinceEntrance / scatterDuration;
    wind.renderWindAt(sourceTime);
    ctx.save();
    ctx.translate(pose.x - x * wingScale, pose.y - y * wingScale);
    ctx.scale(wingScale, wingScale);
    wind.drawTo(ctx, width, height);
    ctx.restore();
  }

  function drawGoldenFinale(at, extended) {
    const { beam, floor, start, stop, impact, rate, burst, gatherLead } = finale;
    const local = (at - start) * rate;
    const age = at - impact;
    ctx.save();
    ctx.translate(poolImpact.x - center, 0);
    if (local < 3.48) {
      const pose = cocoonPose(local);
      const wingGrowth = 1 + .18 * fade(opening, beamStart, local);
      ctx.save();
      ctx.translate(center, finale.y);
      ctx.scale(finale.scale, finale.scale);
      ctx.translate(-center, -wingTop - coreCenter[1] * wingScale);
      drawPriestGather(pose, at - start, gatherLead);
      drawWingedCocoon(pose, local, drawSixGoldenWings, false, wingGrowth);
      drawBeam(pose.x, pose.y, local, beam);
      ctx.restore();
    }
    if (age >= 0) {
      const sealOpacity = 1 - fade(stop, stop + poolSealFade, at);
      if (sealOpacity > 0) {
        drawMagicSeal(goldSeal, floor, poolSealRadius(age), age * .95, sealOpacity);
      }
      drawPoolBurst(age * rate, burst.rays, floor);
      const extraAge = age - finale.sprayDuration;
      if (extraAge < poolFountain.tailDuration) {
        drawBurstParticles(age * rate, finale.spray, { floor, top: sceneBounds.top });
      }
      if (extended && extraAge >= 0 && extraAge < extraSprayDuration + poolFountain.tailDuration) {
        finale.extraSpray ??= makeFinalSpray(seed ^ 0x5ad38cf2, extraSprayDuration, finale.sprayDuration);
        drawBurstParticles(extraAge * rate, finale.extraSpray, { floor, top: sceneBounds.top });
      }
      drawFinaleStreaks(age, burst.streaks, floor);
      drawBurstParticles(age, burst.particles, { floor, top: sceneBounds.top, gravity: 0 });
    }
    ctx.restore();
  }

  function paintTreasurePatch(paint, crop, x, base, patchWidth, { flip = false, tilt = 0, depth = 1 } = {}) {
    const [sourceX, sourceY, sourceWidth, sourceHeight] = crop;
    const patchHeight = sourceHeight * patchWidth / sourceWidth * depth;
    paint.save();
    paint.translate(x, base);
    paint.rotate(tilt);
    if (flip) paint.scale(-1, 1);
    paint.drawImage(treasureArt, sourceX, sourceY, sourceWidth, sourceHeight, -patchWidth / 2, -patchHeight, patchWidth, patchHeight);
    paint.restore();
  }

  function paintTreasureBank(paint, x, base, span, rise, random, coinScale = 1) {
    const rows = Math.ceil(rise / 8);
    for (let row = 0; row <= rows; row++) {
      const progress = row / rows;
      const rowSpan = span * (.43 + .57 * Math.sqrt(progress));
      const count = Math.ceil(rowSpan / (28 * Math.sqrt(coinScale)));
      const step = Math.max(0, rowSpan - 50 * coinScale) / Math.max(1, count - 1);
      const rowBase = base - rise * (1 - progress);
      for (let i = 0; i < count; i++) {
        const patchWidth = (44 + random() * 17) * coinScale;
        const offset = (i - (count - 1) / 2) * step + (random() - .5) * 10;
        const crop = row === rows ? scatteredCoins : random() < .35 ? plazaPile : poolPile;
        const baseY = rowBase + (random() - .5) * 8;
        paintTreasurePatch(paint, crop, x + offset, baseY, patchWidth,
          { flip: random() < .5, tilt: (random() - .5) * .24, depth: .86 + random() * .22 });
        if (row === rows && random() < .55) {
          const diameter = (9 + random() * 4) * coinScale;
          const face = random() < .5 ? coinSprites.amber.face : coinSprites.bright.face;
          paint.drawImage(face, x + offset - diameter / 2, baseY - diameter * .84, diameter, diameter * .62);
        }
      }
    }
  }

  function paintTreasureGems(paint, x, base, gems) {
    for (const [color, dx, dy, size] of gems) {
      const gem = treasureGems[color];
      const gemHeight = size * gem.height / gem.width;
      paint.drawImage(gem, x + dx - size / 2, base + dy - gemHeight / 2, size, gemHeight);
    }
  }

  function paintTreasureCoin(paint, x, y, diameter, pitch, tilt, style, opacity = 1) {
    const coinHeight = diameter * pitch;
    paint.save();
    paint.translate(x, y);
    paint.rotate(tilt);
    paint.globalAlpha = opacity;
    paint.drawImage(coinSprites[style].face, -diameter / 2, -coinHeight / 2, diameter, coinHeight);
    paint.restore();
  }

  function paintTreasureShadow(paint, x, y, rx, ry, strength) {
    paint.save();
    paint.translate(x, y);
    paint.scale(rx, ry);
    const shadow = paint.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, `rgba(28,18,22,${strength})`);
    shadow.addColorStop(.53, `rgba(28,18,22,${strength * .78})`);
    shadow.addColorStop(1, 'rgba(28,18,22,0)');
    paint.fillStyle = shadow;
    paint.fillRect(-1, -1, 2, 2);
    paint.restore();
  }

  function paintPavementCoins(paint, x, y, coins) {
    for (const [dx, dy, diameter, pitch, tilt] of coins) {
      const cx = x + dx;
      const cy = y + dy;
      paintTreasureShadow(paint, cx + 1, cy + 2, diameter * .68, diameter * pitch * .78, .64);
      paintTreasureCoin(paint, cx, cy, diameter, pitch, tilt, tilt < 0 ? 'amber' : 'bright');
    }
  }

  function paintTreasureDagger(paint, [x, y, length, angle]) {
    const artWidth = length * .82;
    paint.save();
    paint.translate(x, y);
    paint.rotate(angle);
    // The buried tip ends inside the overlapping coins at the foot of the blade.
    paint.drawImage(daggerArt, -artWidth / 2, -length, artWidth, length);
    paint.restore();
    paintPavementCoins(paint, x, y, [[-7, 1, 14, .47, -.14], [5, 4, 15, .44, .17], [0, 8, 13, .42, -.21]]);
  }

  function cacheTreasureLayer(x, y, span, depth, draw) {
    const image = makeCanvas(Math.ceil(span), Math.ceil(depth));
    const paint = image.getContext('2d');
    paint.translate(-x, -y);
    draw(paint);
    return { image, x, y };
  }

  function clearTreasureMask(paint, mask) {
    paint.save();
    paint.globalCompositeOperation = 'destination-out';
    paint.fill(mask);
    paint.restore();
  }

  function tintDistantTreasure(paint) {
    paint.save();
    paint.resetTransform();
    paint.globalCompositeOperation = 'source-atop';
    paint.fillStyle = 'rgba(102,92,111,.16)';
    paint.fillRect(0, 0, paint.canvas.width, paint.canvas.height);
    paint.restore();
  }

  function prepareTreasureLayers() {
    const random = randomFor(seed ^ 0xb47a18c3);
    for (const group of treasureOrder) {
      const onWater = group === centerGroup;
      const coinScale = onWater ? 3.15 : group.treasureScale ?? 1;
      const front = !onWater && coinScale > 1;
      const span = onWater ? 156 : 178 * group.scale * (front ? 1.29 : 1);
      const spread = span * (onWater ? 1 : front ? 1.18 : 1.45);
      const base = group.floor + (onWater ? 13 : span * .16);
      const rise = span * (onWater ? .19 : front ? .34 : .25);
      const pad = onWater || front ? 36 : 12;
      const topPadding = onWater ? 80 : front ? 62 : 65;
      group.treasure = cacheTreasureLayer(group.x - spread / 2 - pad, base - rise - topPadding,
        spread + 2 * pad, rise + topPadding + (front ? 76 : 9), paint => {
          if (front) {
            const pavementCoins = group.x < poolImpact.x
              ? [[-79, 10, 20, .43, -.23], [-61, 10, 15, .37, .20], [-45, 11, 16, .39, -.19],
                [-70, 19, 16, .48, .08], [-60, 16, 21, .37, -.12], [-32, 18, 13, .42, .08],
                [-50, 24, 16, .43, -.18], [-83, 25, 10, .40, -.08], [-73, 29, 13, .42, .18],
                [-61, 34, 17, .43, .12], [-44, 37, 12, .38, -.21], [-75, 41, 14, .37, -.23],
                [-64, 49, 11, .38, .26], [-80, 55, 13, .39, .12], [-71, 61, 10, .40, -.18],
                [-49, 29, 17, .42, -.16], [-37, 32, 15, .40, .13], [-76, 34, 15, .45, -.27],
                [-54, 44, 14, .39, .18], [-67, 44, 16, .42, -.14], [-87, 47, 11, .39, .14],
                [-81, 64, 13, .39, -.24], [-71, 70, 11, .40, .15]]
              : [[59, 12, 17, .42, -.13], [39, 15, 22, .38, .14], [76, 17, 14, .44, .18],
                [56, 23, 20, .46, -.14], [83, 24, 16, .44, -.30], [43, 29, 16, .44, -.28],
                [64, 31, 14, .37, .19], [78, 35, 15, .37, -.22], [53, 43, 13, .45, .24],
                [89, 44, 13, .45, -.18], [71, 48, 18, .40, -.16], [59, 53, 14, .39, .19],
                [79, 54, 11, .37, .08], [92, 58, 13, .43, .22], [63, 64, 12, .36, -.15],
                [73, 25, 17, .44, -.19], [51, 35, 16, .43, .18], [87, 37, 16, .39, -.23],
                [76, 43, 14, .40, .13], [67, 53, 16, .45, -.17], [49, 59, 14, .37, .10],
                [95, 63, 14, .41, -.20], [80, 68, 13, .43, .24], [59, 71, 11, .38, -.15]];
            paintPavementCoins(paint, group.x, base, pavementCoins);
          }
          if (!onWater) paintTreasureBank(paint, group.x, base, spread, front ? 21 : 13, random, coinScale);
          paintTreasureBank(paint, group.x, base - (onWater ? 0 : span * .08), span, rise, random, coinScale);
          if (onWater) {
            paintTreasureGems(paint, group.x, base, [[1, -48, -12, 16], [2, 26, -21, 15], [0, 54, -10, 13]]);
          } else if (front) {
            paintTreasureGems(paint, group.x, base, [
              [1, -span * .33, -17, 13], [2, -span * .12, -34, 16],
              [0, span * .16, -49, 15], [1, span * .33, -20, 12]
            ]);
          } else {
            paintTreasureGems(paint, group.x, base, [[2, -span * .25, -19, 9], [1, span * .27, -14, 8]]);
            tintDistantTreasure(paint);
            paintTreasureDagger(paint, group.dagger);
          }
          if (!onWater) clearTreasureMask(paint, streetOcclusion);
      });
    }

    const { x, y } = poolImpact;
    const radius = finale.sealRadius;
    const depth = radius * sealAspect;
    stairTreasure = cacheTreasureLayer(274, 445, 130, 72, paint => {
      paintTreasureShadow(paint, 346, 481, 18, 4, .42);
      paintTreasurePatch(paint, scatteredCoins, 346, 481, 33, { tilt: -.04, depth: .66 });
      paintTreasureShadow(paint, 324, 493, 24, 5, .52);
      paintTreasurePatch(paint, poolPile, 324, 493, 44, { flip: true, depth: .71 });
      paintTreasurePatch(paint, scatteredCoins, 337, 504, 38, { depth: .71 });
      paintPavementCoins(paint, 330, 487, [[18, -15, 7, .36, -.19], [29, -11, 7, .36, .17],
        [7, 3, 8, .42, -.14], [19, 5, 8, .41, .12], [-18, 11, 9, .39, -.26],
        [2, 15, 8, .36, .16], [24, 15, 7, .39, -.18], [-9, 21, 10, .40, -.20]]);
      tintDistantTreasure(paint);
    });
    rearPlazaTreasure = cacheTreasureLayer(x - 215, y - 164, 430, 108, paint => {
      paintTreasureBank(paint, x - 74, y - 99, 206, 22, random, 1.12);
      paintTreasureBank(paint, x + 70, y - 94, 214, 29, random, 1.12);
      paintTreasureBank(paint, x + 2, y - 81, 317, 20, random, 1.29);
      paintTreasureBank(paint, x, y - 65, 257, 13, random, 1.52);
      paintTreasureGems(paint, x, y - 66, [[2, -92, -15, 13], [1, -47, -18, 15],
        [0, 21, -21, 14], [2, 69, -19, 13], [1, 103, -13, 11]]);
      tintDistantTreasure(paint);
      clearTreasureMask(paint, streetOcclusion);
    });
    submergedTreasure = cacheTreasureLayer(x - radius, y - depth, radius * 2, depth * 2, paint => {
      const poolRandom = randomFor(seed ^ 0x16d88471);
      paint.beginPath();
      paint.ellipse(x, y, radius - 4, depth - 2, 0, 0, Math.PI * 2);
      paint.clip();
      for (let row = 0; row < 2; row++) {
        const span = row === 0 ? 224 : 249;
        for (let i = 0; i < 8; i++) {
          const coinX = x + (i / 7 - .5) * span + (poolRandom() - .5) * 18;
          const coinY = y + 5 + row * 11 + poolRandom() * 5;
          paintTreasureCoin(paint, coinX, coinY, 23 + poolRandom() * 13, .38 + poolRandom() * .12,
            (poolRandom() - .5) * .44, i % 3 ? 'bright' : 'amber', .61 + poolRandom() * .30);
        }
      }
      paint.globalCompositeOperation = 'source-atop';
      paint.fillStyle = 'rgba(43,110,183,.27)';
      paint.fillRect(x - radius, y - depth, radius * 2, depth * 2);
    });
    poolTreasure = cacheTreasureLayer(x - 278, y - 124, 556, 355, paint => {
      // Keep the front lip continuous and let the back stonework show above the pile.
      paint.save();
      paint.beginPath();
      paint.moveTo(x - radius, y - 108);
      paint.lineTo(x + radius, y - 108);
      paint.lineTo(x + radius, y);
      paint.ellipse(x, y, radius, depth, 0, 0, Math.PI);
      paint.closePath();
      paint.clip();
      paint.save();
      paint.beginPath();
      paint.ellipse(x, y, radius, depth, 0, 0, Math.PI * 2);
      paint.clip();
      paint.fillStyle = '#ad7734';
      paint.fillRect(x - radius, y - depth, radius * 2, depth * 2);
      paintTreasureBank(paint, x, y + depth + 18, radius * 2.5, 56, random, 3.5);
      paint.restore();
      paintTreasureBank(paint, x, y + depth - 2, radius * 2.02, 44, random, 3.65);
      paintTreasureGems(paint, x, y + depth, [[0, -107, -21, 17], [1, -73, -47, 20],
        [2, -29, -18, 20], [0, 32, -55, 16], [1, 72, -18, 20], [2, 117, -36, 16]]);
      paint.restore();
      // Spilled coins collect where the wall meets the ground.
      paintTreasureShadow(paint, x - 143, y + 94, 83, 20, .69);
      paintTreasureShadow(paint, x + 135, y + 90, 97, 24, .72);
      paintTreasureBank(paint, x - 152, y + 100, 133, 13, random, 2.14);
      paintTreasureBank(paint, x + 139, y + 103, 168, 18, random, 2.29);
      paintTreasureBank(paint, x, y + 116, 216, 13, random, 2.55);
      paintTreasureBank(paint, x - 112, y + 150, 228, 29, random, 2.35);
      paintTreasureBank(paint, x + 108, y + 156, 228, 24, random, 2.35);
      paintTreasureBank(paint, x + 11, y + 188, 360, 29, random, 2.32);
      paintTreasureBank(paint, x - 16, y + 217, 274, 24, random, 2.25);
      paintPavementCoins(paint, x, y, [[-151, 78, 37, .45, -.23], [-194, 87, 21, .44, .17],
        [-167, 92, 47, .50, .10], [-94, 83, 19, .48, .17], [150, 79, 39, .44, .21],
        [192, 74, 22, .46, -.17], [182, 91, 40, .39, -.20], [213, 95, 22, .38, .28],
        [224, 82, 19, .40, .10], [202, 105, 16, .41, -.16], [240, 100, 14, .39, -.15]]);
      paintTreasureGems(paint, x, y + 100, [[2, -173, -1, 16], [1, 155, -13, 18], [0, -105, 9, 17], [2, 113, 15, 19]]);
      clearTreasureMask(paint, foregroundMask);
    });
  }

  function drawTreasure(at) {
    if (at >= poolFountain.impact) ctx.drawImage(stairTreasure.image, stairTreasure.x, stairTreasure.y);
    if (at >= poolFountain.stop) {
      ctx.save();
      ctx.globalAlpha = fade(0, .18, at - poolFountain.stop);
      ctx.drawImage(rearPlazaTreasure.image, rearPlazaTreasure.x, rearPlazaTreasure.y);
      ctx.restore();
    }
    for (const group of treasureOrder) {
      const age = (at - group.delay) * previousMotionRate * group.rate - hit;
      if (age < 0 || (group === centerGroup && at >= finale.impact)) continue;
      const { image, x, y } = group.treasure;
      if (group !== centerGroup) {
        ctx.drawImage(image, x, y);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = .70 * fade(0, .20, age);
      ctx.drawImage(submergedTreasure.image, submergedTreasure.x, submergedTreasure.y);
      ctx.restore();
      const settle = .90 + .10 * fade(0, .20, age);
      ctx.drawImage(image, group.x + (x - group.x) * settle, group.floor + (y - group.floor) * settle,
        image.width * settle, image.height * settle);
    }

    if (at >= finale.impact) {
      const age = at - finale.impact;
      drawMetalShine(rearTreasureMask, 0, stairTreasure.y, width, height - stairTreasure.y, age - rearAndTitleShineDelay, .9);
      const { image, x, y } = poolTreasure;
      ctx.drawImage(image, x, y);
      drawMetalShine(poolTreasureMask, x, y, image.width, image.height, age - poolShineDelay, .9);
    }
  }

  function drawMetalShine(mask, x, y, w, h, age, strength, tint) {
    if (reducedMotion.matches || age < 0) return;
    const { sweep, opacity } = boardShine.sweepAt((age * 1000) % shineLoopMs);
    if (opacity <= 0) return;
    shinePaint.clearRect(0, 0, shinePaint.canvas.width, shinePaint.canvas.height);
    boardShine.draw(shinePaint, mask, sweep, opacity, 0);
    if (tint) {
      shinePaint.save();
      shinePaint.globalCompositeOperation = 'source-in';
      shinePaint.fillStyle = tint;
      shinePaint.fillRect(0, 0, shinePaint.canvas.width, shinePaint.canvas.height);
      shinePaint.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha *= strength;
    ctx.drawImage(shinePaint.canvas, x, y, w, h);
    ctx.restore();
  }

  function drawPoolBurst(age, rays, floor) {
    if (age >= impactDuration) return;
    ctx.save();
    ctx.translate(center, floor);
    ctx.scale(3, 3);
    ctx.translate(-center, 0);
    drawImpact(age, rays, 0, true);
    ctx.restore();
  }


  function slimMetalRail(rail, protectedColumns) {
    // Scale the whole painted gold section about a smooth local centreline.
    // One section per column avoids steps when small alpha runs merge or split.
    const ratio = .45;
    const width = rail.width, height = rail.height;
    const paint = rail.getContext('2d');
    const source = paint.getImageData(0, 0, width, height);
    const target = paint.createImageData(width, height);
    const centres = new Float32Array(width);
    for (let x = 0; x < width; x++) {
      let mass = 0, moment = 0;
      for (let y = 0; y < height; y++) {
        const alpha = source.data[(y * width + x) * 4 + 3];
        mass += alpha; moment += alpha * (y + .5);
      }
      centres[x] = mass ? moment / mass : height / 2;
    }
    for (let x = 0; x < width; x++) {
      let distance = Infinity;
      for (const [left, right] of protectedColumns) distance = Math.min(distance, Math.max(left - x, x - right, 0));
      const u = clamp(distance / 30), feather = u * u * (3 - 2 * u);
      const thickness = 1 - (1 - ratio) * feather;
      if (thickness > .9999) {
        for (let y = 0; y < height; y++) {
          const i = (y * width + x) * 4;
          target.data.set(source.data.subarray(i, i + 4), i);
        }
        continue;
      }
      let centre = 0, weights = 0;
      for (let col = Math.max(0, x - 12); col <= Math.min(width - 1, x + 12); col++) {
        const weight = 13 - Math.abs(col - x);
        centre += centres[col] * weight; weights += weight;
      }
      centre /= weights;
      for (let y = 0; y < height; y++) {
        const row = centre + (y + .5 - centre) / thickness - .5;
        if (row < 0 || row > height - 1) continue;
        const a = Math.floor(row), b = Math.min(height - 1, a + 1), blend = row - a;
        const ia = (a * width + x) * 4, ib = (b * width + x) * 4, dst = (y * width + x) * 4;
        const aa = source.data[ia + 3] * (1 - blend), ab = source.data[ib + 3] * blend, alpha = aa + ab;
        target.data[dst + 3] = alpha;
        if (alpha) for (let k = 0; k < 3; k++) target.data[dst + k] = (source.data[ia + k] * aa + source.data[ib + k] * ab) / alpha;
      }
    }
    paint.putImageData(target, 0, 0);
    return rail;
  }

  function extractPolishedRail(rect, diamondShapes, outline) {
    const [x, y, width, height] = rect;
    const rail = makeCanvas(width, height);
    const paint = rail.getContext('2d', { willReadFrequently: true });
    if (outline) paint.clip(new Path2D(outline));
    paint.drawImage(polishedBoard, x, y, width, height, 0, 0, width, height);
    const image = paint.getImageData(0, 0, width, height);
    const pixels = image.data;
    const diamonds = new Path2D(diamondShapes);
    const warm = new Uint8Array(width * height);
    for (let i = 0; i < warm.length; i++) {
      const j = i * 4;
      warm[i] = pixels[j] > pixels[j + 2] * 1.12 && pixels[j + 1] > pixels[j + 2] * 1.04 ? 1 : 0;
    }
    for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
      const i = (row * width + col) * 4;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const diamond = paint.isPointInPath(diamonds, col + .5, row + .5);
      const gold = r > b * 1.12 && g > b * 1.04;
      let metalHighlight = false;
      if (!gold && !diamond && r > 155 && g > 145 && b > 110) {
        for (let dy = -2; dy <= 2 && !metalHighlight; dy++) for (let dx = -2; dx <= 2; dx++) {
          const nx = col + dx, ny = row + dy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height && warm[ny * width + nx]) { metalHighlight = true; break; }
        }
      }
      const brightness = Math.max(r, g, b);
      const opacity = diamond ? clamp((brightness - 5) / 20) : clamp((brightness - 12) / 42);
      pixels[i + 3] *= opacity * (gold || diamond || metalHighlight ? 1 : 0);
    }
    paint.putImageData(image, 0, 0);
    return rail;
  }

  function preparePayoutOrnaments() {
    // Take only the approved painted rails, never the printed 1,000.00 or AI town.
    const upper = slimMetalRail(extractPolishedRail([36, 1170, 960, 74],
      'M294 22L312 40L294 59L276 40Z M477 3L508 35L477 68L446 35Z M664 22L683 40L664 59L645 40Z',
      'M0 43H145L200 29H270L294 20L316 31L370 21L400 13L450 14L477 0L508 14L550 18L600 28H640L664 20L688 32H730L800 43H960V74H0Z'), [[270,318],[440,514],[639,689]]);
    const lower = slimMetalRail(extractPolishedRail([36, 1370, 960, 104],
      'M294 23L314 43L294 64L274 43Z M477 5L518 48L477 94L436 48Z M664 23L685 43L664 64L643 43Z'), [[270,318],[430,524],[639,689]]);
    const pad = 96;
    const surface = makeCanvas(1536, Math.ceil(payoutRailGap + pad * 2));
    const paint = surface.getContext('2d');
    const scale = 1536 / 960;
    paint.drawImage(upper, 0, pad - (1218 - 1170) * scale, 1536, upper.height * scale);
    paint.drawImage(lower, 0, pad + payoutRailGap - (1410 - 1370) * scale, 1536, lower.height * scale);
    return surface;
  }

  function preparePayoutPlate() {
    const plate = makeCanvas(1536, 256);
    const paint = plate.getContext('2d');
    const navy = paint.createLinearGradient(0, 0, 0, 256);
    navy.addColorStop(0, '#0c1836'); navy.addColorStop(.5, '#060c22'); navy.addColorStop(1, '#0c1935');
    paint.fillStyle = navy; paint.fillRect(0, 0, 1536, 256);
    const fade = paint.createLinearGradient(0, 0, 1536, 0);
    fade.addColorStop(0, '#fff0'); fade.addColorStop(.15, '#fff');
    fade.addColorStop(.85, '#fff'); fade.addColorStop(1, '#fff0');
    paint.globalCompositeOperation = 'destination-in'; paint.fillStyle = fade;
    paint.fillRect(0, 0, 1536, 256);
    return plate;
  }

  function drawPayoutAmount(at) {
    const fraction = live ? clamp((at - .12) / (finale.impact - .12)) : 1;
    const amount = Math.floor(payoutCents * (1 - (1 - fraction) ** 2));
    const text = payoutFormat.format(amount / 100);
    canvas.dataset.amountCents = String(amount);
    ctx.font = '700 70px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5df';
    ctx.shadowColor = '#100e18';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.fillText(text, 0, 3, payoutWidth * .81);
  }

  function entranceAt(at) {
    return { scale: .62 + .38 * smooth(at / introDuration), opacity: smooth(at / (introDuration / 2)) };
  }

  function drawEpicBoard(at) {
    const entrance = live ? null : entranceAt(at);
    const opacity = entrance ? entrance.opacity * (1 - fade(duration - .27, duration, at)) : 1;
    if (opacity <= 0) return;
    const [x, , artWidth] = boardCrop;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(center, payoutCenter);
    if (entrance) ctx.scale(entrance.scale, entrance.scale);
    const titleX = -boardWidth / 2 - titlePadding;
    const titleY = boardTop - payoutCenter - titlePadding;
    ctx.drawImage(boardTitle, titleX, titleY);
    drawMetalShine(titleMask, titleX, titleY, boardTitle.width, boardTitle.height,
      at - finale.impact - rearAndTitleShineDelay, .93, '#ffd365');
    ctx.drawImage(payoutPlate, -payoutWidth / 2, -payoutHeight / 2, payoutWidth, payoutHeight);
    drawPayoutAmount(at);
    ctx.drawImage(payoutOrnaments, -payoutWidth / 2, -payoutHeight / 2 - 96 * payoutScale,
      payoutWidth, payoutOrnaments.height * payoutScale);
    ctx.restore();
  }

  function applyImpactShake(time) {
    if (reducedMotion.matches) return;
    const whiteDuration = .10;
    const whiteIndex = whiteBeamHits.findIndex(at => time >= at && time < at + whiteDuration);
    if (whiteIndex >= 0) {
      const age = time - whiteBeamHits[whiteIndex];
      // Land, rebound once and settle before the next beam makes contact.
      const kick = fade(0, .016, age) * (1 - fade(.038, .069, age));
      const rebound = fade(.044, .073, age) * (1 - fade(.082, whiteDuration, age));
      const offset = kick - .36 * rebound;
      ctx.translate((whiteIndex % 2 === 0 ? 2.6 : -2.6) * offset, 8.3 * offset);
      return;
    }
    const age = time - finale.impact;
    if (age <= 0 || age >= .29) return;
    const shake = window.SuperRockDebris.tremorAt(age * 1000, 9600);
    const envelope = 2.55 * fade(0, .018, age) * (1 - fade(.035, .29, age));
    ctx.translate(shake.x * envelope, shake.y * envelope);
  }

  function render(time, extended = false) {
    ctx.clearRect(0, 0, width, canvas.height);
    ctx.save();
    applyImpactShake(time);
    ctx.save();
    // Scale the town and effects toward the title while keeping the lettering and payout at full size.
    if (live) {
      ctx.translate(center, boardTop);
      ctx.scale(sceneScale, sceneScale);
      ctx.translate(-center, -boardTop);
    }
    ctx.drawImage(townArt, ...townRect);
    drawTreasure(time);
    const phases = [];
    const sprayEnd = finale.impact + finale.sprayDuration + (extended ? extraSprayDuration : 0);
    const goldenFinale = time >= finale.start - finale.gatherLead &&
      time < Math.max(finale.impact + finale.holdDuration, sprayEnd + poolFountain.tailDuration);
    for (const group of drawOrder) {
      const at = (time - group.delay) * previousMotionRate * group.rate;
      if (at < 0 || at >= sequenceEnd) continue;
      drawGroup(group, at);
      phases.push(`${group.label}${phaseAt(at)}`);
    }
    drawPoolFountain(time);
    if (goldenFinale) drawGoldenFinale(time, extended);
    ctx.restore();
    // Coins follow their full fall behind both parts of the payout board.
    drawEpicBoard(time);
    ctx.restore();
    if (goldenFinale) {
      phases.length = 0;
      phases.push(time < finale.start ? '金色集風'
        : time < finale.start + opening / finale.rate ? '金色羽球與旋風入場'
        : time < finale.start + beamStart / finale.rate ? '金色羽翼展開' : time < finale.impact ? '金色光束發射'
        : time < finale.stop ? '金幣放射噴散'
        : time < finale.stop + poolSealFade ? '金色魔法陣散去'
        : time < sprayEnd ? '終擊金幣噴泉' : '金幣溢出水池');
    } else if (time >= poolFountain.impact && time < poolFountain.stop) {
      phases.push('水池持續噴幣');
    }
    return phases.join(' · ') || (time < duration ? '退場中' : '演出結束');
  }

  function setCast(particleSeed, amountCents = 100000) {
    seed = particleSeed;
    payoutCents = amountCents;
    resetBursts();
  }

  const polishedBoard = new Image();
  polishedBoard.src = assetUrl('number-frame-six-diamonds-source.webp?v=190b0a391477');
  const board = new Image();
  board.src = assetUrl('epic-win-board-concept.webp');
  const town = new Image();
  town.src = assetUrl('epic-win-town-fountain.webp');
  const treasure = new Image();
  treasure.src = assetUrl('epic-win-treasure-piles.webp');
  const sword = new Image();
  sword.src = assetUrl('../super_win_warrior_preview/warrior-sword.webp');
  const [wingSource, wind, sprites] = await Promise.all([
    wingsReady, windReady, coinBurst.loadSprites(), board.decode(), town.decode(), treasure.decode(), sword.decode(), polishedBoard.decode()
  ]);
  daggerArt = makeCanvas(64, 80);
  const daggerPaint = daggerArt.getContext('2d');
  const guardEnd = Math.round(sword.naturalHeight * .30);
  daggerPaint.drawImage(sword, 0, 0, sword.naturalWidth, guardEnd, 0, 0, 64, 39);
  daggerPaint.drawImage(sword, 0, guardEnd, sword.naturalWidth, sword.naturalHeight * .44, 0, 39, 64, 41);
  boardArt = board;
  payoutOrnaments = preparePayoutOrnaments();
  payoutPlate = preparePayoutPlate();
  boardTitle = makeCanvas(boardWidth + 2 * titlePadding, Math.ceil(titleHeight) + 2 * titlePadding);
  const titlePaint = boardTitle.getContext('2d');
  const [titleX, titleY, titleWidth] = boardCrop;
  titlePaint.shadowColor = 'rgba(22,12,10,.92)';
  titlePaint.shadowBlur = 15;
  titlePaint.shadowOffsetY = 8;
  titlePaint.drawImage(boardArt, titleX, titleY, titleWidth, payoutCropTop - titleY,
    titlePadding, titlePadding, boardWidth, titleHeight);
  warmEpicTitleGold(titlePaint);
  titleMask = boardShine.prepareMetalMask(boardTitle, { goldOnly: true });
  shinePaint = makeCanvas(titleMask.width, titleMask.height).getContext('2d');
  treasureArt = makeCanvas(treasure.naturalWidth, treasure.naturalHeight);
  const treasurePaint = treasureArt.getContext('2d');
  treasurePaint.filter = 'brightness(1.43) contrast(.94) saturate(1.08)';
  treasurePaint.drawImage(treasure, 0, 0);
  treasureGems = treasureGemCrops.map(([x, y, width, height, outline]) => {
    const gem = makeCanvas(width, height);
    const paint = gem.getContext('2d');
    paint.clip(new Path2D(outline));
    paint.drawImage(treasureArt, -x, -y);
    return gem;
  });
  wings = wingSource;
  coinSprites = sprites;
  finaleStreak = makeFinaleStreak();
  const { core, wingsOpenAt } = wings.getState();
  coreCenter = core.center;
  const { x: sealX, y: sealY } = poolImpact;
  const inset = 8;
  // Keep room below the town for the lowered board and falling coins.
  const bottomInset = 48;
  const townScale = Math.min((sealX - inset) / fountain.x, (sealY - inset) / fountain.y,
    (width - inset - sealX) / (town.naturalWidth - fountain.x),
    (height - bottomInset - sealY) / (town.naturalHeight - fountain.y));
  townArt = town;
  townRect = [sealX - fountain.x * townScale, sealY - fountain.y * townScale,
    town.naturalWidth * townScale, town.naturalHeight * townScale];
  const townTransform = new DOMMatrix([townScale, 0, 0, townScale, townRect[0], townRect[1]]);
  foregroundMask = new Path2D();
  foregroundMask.addPath(foregroundOutline, townTransform);
  streetOcclusion = new Path2D(foregroundMask);
  streetOcclusion.addPath(fountainOutline, townTransform);
  finale.floor = sealY;
  finale.sealRadius = fountain.radiusX * townScale;
  const featherOptions = { scatter: false };
  drawWings = wings.prepareBlueWingSequence(undefined, featherOptions);
  drawGoldenWings = wings.prepareBlueWingSequence(goldTexture, { ...featherOptions, preserveCore: true });
  smallWingSource = prepareSmallWingSource();
  lowerWingPlates = prepareLowerWings(smallWingSource);
  beamStart = opening + wingsOpenAt / 1000;
  hit = beamStart + beamTravel;
  const blueBeam = { start: beamStart, impact: hit, hold: hit + .06, end: hit + .39, colors: beamColors.blue };
  const originY = wingTop + coreCenter[1] * wingScale;
  const wingHeight = (centerGroup.floor - centerGroup.y) / centerGroup.scale;
  whiteBeamHits = [hit / (previousMotionRate * leftGroup.rate)];
  for (const gap of whiteBeamGaps) whiteBeamHits.push(whiteBeamHits.at(-1) + gap);
  for (const [index, group] of whiteBeamOrder.entries()) {
    group.delay = whiteBeamHits[index] - hit / (previousMotionRate * group.rate);
    group.y = group.floor - wingHeight * group.scale;
    group.beam = { ...blueBeam, floor: originY + wingHeight };
    group.sealRadiusAt = age => blueSealRadius(age) * .72;
  }
  poolFountain.impact = whiteBeamHits.at(-1);
  poolFountain.stop = poolFountain.impact + poolFountain.sprayDuration;
  finale.start = poolFountain.stop + .08;
  finale.impact = finale.start + hit / finale.rate;
  finale.stop = finale.impact + finale.sealHold;
  const goldenFloor = originY + (finale.floor - finale.y) / finale.scale;
  finale.beam = { ...blueBeam, floor: goldenFloor, colors: beamColors.gold, widthScale: 1 / goldenGrowth };
  duration = Math.ceil((finale.impact + finale.holdDuration) * 100) / 100 + exitDuration;
  blueSeal = makeCanvas(window.MegaPrizeSeals.size, window.MegaPrizeSeals.size);
  window.MegaPrizeSeals.paint(blueSeal, 'sigil');
  goldSeal = goldTexture(blueSeal);
  return { duration, exitDuration, countEnd: finale.impact, introDuration, payoutCenter, entranceAt, setCast, render,
    audioTiming: { countStartMs: 120, whiteImpactMs: whiteBeamHits.map(time => time * 1000),
      poolStartMs: poolFountain.impact * 1000, goldGatherMs: (finale.start - finale.gatherLead) * 1000 }, layout: { payoutTop, payoutHeight, payoutWidth, diamonds: 6, metalThickness: .45 } };
});
