(() => {
  'use strict';

  const SIZE = 248;
  const TAU = Math.PI * 2;
  const SIGIL = { light: '#ecfaff', mid: '#92ddff', glow: '#3cadff' };
  const MOON = { light: '#e2d4ff', mid: '#aa94ff', shade: '#6952c3', glow: '#6854ff' };

  // Original curved glyphs for the spell's decorative inscription.
  const inscription = [
    'M-3 4Q0 1 2-4M-3-1Q-1-3 2-1M1 3Q3 1 4 2',
    'M-3 4Q1 0 1-4M1-2Q5-2 3 1Q2 3-1 2',
    'M-4 1Q-2-3 1-3Q4-2 1 1L-1 4M-3 1L3 2',
    'M-3 4Q-1 2 0-4M0-1Q3-3 4-1Q4 1 1 2',
    'M-4 3Q0 3 1-3M-3-2Q-1-4 1-2M2 1Q4 0 4 2',
    'M-3 3Q0 1 2-4M-2 0Q-1-3 2-2M0 3L4 2',
    'M-3 4Q0 4 1-1Q2-3 4-3M-2-1Q-3 1-1 1',
    'M-4 3Q-2 2-1-2Q0-5 2-3Q3-1 1 0M-2 3Q2 4 4 1'
  ].map(path => new Path2D(path));

  const sigilSpokes = new Path2D(
    'M-8 -100V-65M8 -100V-65M-8 -36H-78M8 -36H78M-8 -31H-78M8 -31H78' +
    'M-78 -25L58 77L18 -10M-78 -29L52 69M78 -25L-58 77L-18 -10M78 -29L-52 69' +
    'M-23 -15L-49 19M23 -15L49 19M-34 -10L-49 19M34 -10L49 19' +
    'M-4 1V83M4 1V83M-3 92V108H3V92'
  );
  const sigilKeystone = new Path2D('M0 -93C-13 -93 -2 -77 3 -71Q9 -64 0 -57Q-9 -64 -3 -71C2 -77 13 -93 0 -93Z');

  function line(ctx, color, width, makePath) {
    ctx.beginPath();
    makePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function circle(ctx, radius, color, width) {
    line(ctx, color, width, () => ctx.arc(0, 0, radius, 0, TAU));
  }

  function drawOuterRim(ctx, palette, scale) {
    ctx.save();
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 8 * scale;
    circle(ctx, 100, palette.glow + '75', 6.5);
    ctx.shadowBlur = 0;
    circle(ctx, 95.5, palette.mid + '82', 1.25);
    circle(ctx, 100, palette.mid + 'e6', 3.2);
    circle(ctx, 100.65, palette.light, 1.2);
    ctx.restore();
  }

  function star(ctx, count, step, radius, start, color, width) {
    line(ctx, color, width, () => {
      ctx.moveTo(Math.cos(start) * radius, Math.sin(start) * radius);
      for (let vertex = 1; vertex < count; vertex++) {
        const angle = start + vertex * step * TAU / count;
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      ctx.closePath();
    });
  }

  function facet(ctx, points, fill, edge, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawMoonSeal(ctx, scale) {
    const tint = ctx.createRadialGradient(0, 0, 22, 0, 0, 113);
    tint.addColorStop(0, '#31256355');
    tint.addColorStop(.74, '#422c9476');
    tint.addColorStop(.89, '#6548d665');
    tint.addColorStop(1, '#6553ff00');
    ctx.fillStyle = tint;
    ctx.fillRect(-113, -113, 226, 226);
    ctx.shadowColor = MOON.glow;
    ctx.shadowBlur = 6 * scale;
    drawOuterRim(ctx, MOON, scale);
    circle(ctx, 83, MOON.light, 1.6);
    circle(ctx, 79.5, MOON.mid, .72);
    circle(ctx, 24.5, MOON.mid, 1.1);

    ctx.shadowBlur = 2.5 * scale;
    for (let ray = 0; ray < 12; ray++) {
      ctx.save();
      ctx.rotate(ray * TAU / 12);
      const hollow = ray % 2 === 0;
      const diamond = hollow
        ? [[0, -77], [7, -59], [0, -41], [-7, -59]]
        : [[0, -77], [7, -59], [3, -39], [-5, -52]];
      facet(ctx, diamond, hollow ? '#47316f35' : MOON.mid, hollow ? MOON.mid : MOON.light, .77);
      line(ctx, MOON.shade, .7, () => { ctx.moveTo(0, -38); ctx.lineTo(0, -29); });
      ctx.restore();
    }

    for (let tick = 0; tick < 60; tick++) {
      const slot = tick % 12;
      if (slot <= 1 || slot >= 11) continue;
      ctx.save();
      ctx.rotate(tick * TAU / 60);
      const size = slot === 6 ? 3.4 : 2.25;
      facet(ctx, [[0, -90 - size], [size, -90], [0, -90 + size], [-size, -90]],
        slot === 6 ? '#422e77' : MOON.mid, MOON.mid, .72);
      ctx.restore();
    }

    for (let point = 0; point < 5; point++) {
      ctx.save();
      ctx.rotate(point * TAU / 5);
      facet(ctx, [[0, 0], [0, -17], [5.6, -7]], MOON.light, MOON.mid, .55);
      facet(ctx, [[0, 0], [0, -17], [-5.6, -7]], MOON.shade, MOON.mid, .55);
      ctx.translate(0, -83);
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TAU);
      ctx.fillStyle = '#513a99';
      ctx.fill();
      if (point === 0) {
        circle(ctx, 11, MOON.light, 2.9);
        circle(ctx, 7.8, MOON.mid, .75);
      } else {
        ctx.clip();
        ctx.beginPath();
        ctx.arc(0, 0, 11.7, 0, TAU);
        const cut = point < 3 ? -4.6 : 4.6;
        ctx.moveTo(cut + 8.6, 0);
        ctx.ellipse(cut, 0, 8.6, 10.6, 0, 0, TAU);
        ctx.fillStyle = MOON.light;
        ctx.fill('evenodd');
        circle(ctx, 11.4, MOON.mid, .85);
      }
      ctx.restore();
    }
  }

  function drawInscription(ctx, radius, count, bandWidth) {
    for (let letter = 0; letter < count; letter++) {
      ctx.save();
      ctx.rotate((letter + .5) * TAU / count);
      ctx.translate(0, -radius);
      ctx.scale(bandWidth, bandWidth);
      ctx.stroke(inscription[(letter * 5 + Math.floor(letter / 8)) % inscription.length]);
      ctx.restore();
    }
  }

  function drawSigilSeal(ctx, scale) {
    const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 117);
    halo.addColorStop(0, '#14395742');
    halo.addColorStop(.52, '#17568a48');
    halo.addColorStop(.76, '#207dbe5e');
    halo.addColorStop(.87, '#258bd06b');
    halo.addColorStop(1, '#42b8ff00');
    ctx.fillStyle = halo;
    ctx.fillRect(-117, -117, 234, 234);

    ctx.shadowBlur = 12 * scale;
    ctx.strokeStyle = SIGIL.mid;
    ctx.lineWidth = 1.28;
    ctx.stroke(sigilSpokes);
    ctx.stroke(sigilKeystone);
    drawOuterRim(ctx, SIGIL, scale);
    circle(ctx, 83, SIGIL.light, 1.5);
    circle(ctx, 80, SIGIL.mid, .92);
    ctx.shadowBlur = 4 * scale;
    ctx.strokeStyle = SIGIL.light;
    ctx.lineWidth = 1.25;
    drawInscription(ctx, 87.5, 64, .77);
    ctx.strokeStyle = '#bfe9ffad';
    drawInscription(ctx, 60, 46, .63);

    ctx.save();
    ctx.translate(0, -25);
    ctx.shadowBlur = 11 * scale;
    circle(ctx, 46.5, SIGIL.light, 1.25);
    circle(ctx, 44.5, SIGIL.mid, .75);
    circle(ctx, 26, SIGIL.light, 1.65);
    circle(ctx, 17, SIGIL.mid, .85);
    circle(ctx, 12.5, SIGIL.light, 1.45);
    ctx.shadowBlur = 3 * scale;
    ctx.strokeStyle = SIGIL.light;
    ctx.lineWidth = 1.35;
    drawInscription(ctx, 21.5, 22, .64);
    ctx.restore();

    for (const [x, y, radius] of [[-78, -25, 8], [78, -25, 8], [0, 83, 8], [-49, 19, 13], [49, 19, 13]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.fillStyle = '#255c91e6';
      ctx.fill();
      ctx.shadowBlur = 8 * scale;
      circle(ctx, radius, SIGIL.light, 1.25);
      circle(ctx, radius - 1.9, SIGIL.mid, .75);
      star(ctx, 3, 1, radius - 2.4, Math.PI / 2, SIGIL.light, .9);
      circle(ctx, radius * .43, SIGIL.mid, .77);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, -88);
    circle(ctx, 3.6, SIGIL.light, .95);
    circle(ctx, 2, SIGIL.mid, .72);
    ctx.restore();
  }

  function paint(canvas, kind, depth = 'front') {
    const ctx = canvas.getContext('2d');
    const scale = canvas.width / SIZE;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalAlpha = depth === 'middle' ? .74 : 1;
    if (kind === 'moon') {
      drawMoonSeal(ctx, scale);
    } else {
      ctx.shadowColor = SIGIL.glow;
      drawSigilSeal(ctx, scale);
    }
    ctx.restore();
  }

  window.MegaPrizeSeals = { size: SIZE, paint };
})();
