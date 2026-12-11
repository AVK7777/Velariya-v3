/* VELARIYA: живое звёздное небо и вращающаяся галактика на весь сайт.
   Один canvas фоном (position: fixed, z-index: -1). Рисуем сами, без видео и библиотек.
   - звёзды разной величины и цвета, мерцают; у ярких — свечение и лучи;
   - Млечный Путь: мягкая дымка, рисуется один раз в отдельный буфер;
   - галактика со спиральными рукавами, планеты на орбитах, кольцо часов с римскими цифрами и кольцо рун;
   - на первом экране галактика стоит на месте арки, при прокрутке растёт до ~3/4 экрана и дальше остаётся фоном.
   Лёгкий режим на телефоне, пауза в скрытой вкладке, prefers-reduced-motion = статичная картинка.
   Оптимизация 11.12: неподвижный фон (градиент + Млечный Путь) рисуется один раз на отдельном слое;
   звёзды галактики рисуются пачками по цвету; кольца цифр и рун заранее рисуются в картинку и только вращаются;
   на слабых устройствах и при медленных кадрах качество снижается автоматически. */
(function () {
  var canvas = document.getElementById('skyCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  // неподвижный слой под анимацией: рисуется только при изменении размера окна
  var bgCanvas = document.createElement('canvas');
  bgCanvas.id = 'skyCanvasBg'; bgCanvas.setAttribute('aria-hidden', 'true');
  canvas.parentNode.insertBefore(bgCanvas, canvas);
  var bctx = bgCanvas.getContext('2d', { alpha: false });
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.innerWidth < 700;
  // слабое устройство: мало ядер/памяти или включена экономия трафика
  var weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (navigator.connection && navigator.connection.saveData);
  var lite = !!weak;
  var dprFor = function () { return Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5); };
  var DPR = dprFor();
  var FPS = small || lite ? 24 : 30;
  var W = 0, H = 0;
  var TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  /* ---------- Цвета звёзд по спектральным классам ---------- */
  var STAR_COLORS = [
    [155, 176, 255], [170, 191, 255], [202, 215, 255], [248, 247, 255],
    [255, 244, 234], [255, 236, 214], [255, 210, 161], [255, 204, 140]
  ];
  var STAR_WEIGHTS = [.05, .08, .14, .26, .2, .12, .09, .06];
  var pickColor = function () {
    var r = Math.random(), acc = 0;
    for (var i = 0; i < STAR_WEIGHTS.length; i++) { acc += STAR_WEIGHTS[i]; if (r <= acc) return STAR_COLORS[i]; }
    return STAR_COLORS[3];
  };

  /* Спрайт яркой звезды: ядро, ореол и 4 луча */
  var spriteCache = {};
  var starSprite = function (c) {
    var key = c.join(',');
    if (spriteCache[key]) return spriteCache[key];
    var s = 64, cv = document.createElement('canvas'); cv.width = cv.height = s;
    var g = cv.getContext('2d'), m = s / 2;
    var rg = g.createRadialGradient(m, m, 0, m, m, m);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(.08, 'rgba(' + key + ',.95)');
    rg.addColorStop(.25, 'rgba(' + key + ',.28)');
    rg.addColorStop(1, 'rgba(' + key + ',0)');
    g.fillStyle = rg; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    [[s, 1.4], [1.4, s]].forEach(function (d) {
      var lg = d[0] > d[1] ? g.createLinearGradient(0, m, s, m) : g.createLinearGradient(m, 0, m, s);
      lg.addColorStop(0, 'rgba(' + key + ',0)'); lg.addColorStop(.5, 'rgba(255,255,255,.85)'); lg.addColorStop(1, 'rgba(' + key + ',0)');
      g.fillStyle = lg; g.fillRect(m - d[0] / 2, m - d[1] / 2, d[0], d[1]);
    });
    spriteCache[key] = cv; return cv;
  };

  /* ---------- Звёзды ---------- */
  var stars = [];
  var makeStars = function () {
    stars = [];
    var n = Math.round(clamp(W * H / (small ? 2600 : 2300), 150, small ? 260 : 650));
    for (var i = 0; i < n; i++) {
      var bright = Math.random() < .035, col = pickColor();
      var mag = bright ? rnd(1.6, 2.8) : Math.pow(Math.random(), 2.2) * 1.3 + .45;
      stars.push({
        x: Math.random(), y: Math.random(), z: rnd(.2, 1),
        r: mag, c: col, a: bright ? rnd(.75, 1) : rnd(.35, .9), fs: 'rgb(' + col.join(',') + ')',
        sp: TAU / rnd(1.6, 4.2), ph: rnd(0, TAU), bright: bright,
        tw: bright ? .35 : rnd(.25, .55)
      });
    }
  };

  /* ---------- Млечный Путь (рисуется один раз) ---------- */
  var milky = null;
  var makeMilky = function () {
    var w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    milky = document.createElement('canvas'); milky.width = w; milky.height = h;
    var g = milky.getContext('2d');
    g.globalCompositeOperation = 'lighter';
    var x0 = -w * .1, y0 = h * .95, x1 = w * 1.1, y1 = h * .05;
    var blobs = small ? 90 : 160;
    for (var i = 0; i < blobs; i++) {
      var t = Math.random(), off = (Math.random() - .5) * h * .32 * (1 - Math.abs(t - .5));
      var x = lerp(x0, x1, t) + off * .6, y = lerp(y0, y1, t) + off;
      var r = rnd(h * .05, h * .2);
      var warm = Math.random() < .45;
      var col = warm ? '233,190,150' : '170,180,230';
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(' + col + ',' + rnd(.035, .07) + ')');
      rg.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    // мелкая звёздная пыль в полосе
    for (var k = 0; k < (small ? 700 : 1600); k++) {
      var tt = Math.random(), o = (Math.random() - .5) * h * .22;
      g.fillStyle = 'rgba(255,245,230,' + rnd(.05, .3) + ')';
      g.fillRect(lerp(x0, x1, tt) + o * .6, lerp(y0, y1, tt) + o, 1, 1);
    }
    // тёмные пылевые прожилки
    g.globalCompositeOperation = 'destination-out';
    for (var d = 0; d < 40; d++) {
      var td = Math.random(), od = (Math.random() - .5) * h * .08;
      var xd = lerp(x0, x1, td), yd = lerp(y0, y1, td) + od, rd = rnd(h * .02, h * .06);
      var dg = g.createRadialGradient(xd, yd, 0, xd, yd, rd);
      dg.addColorStop(0, 'rgba(0,0,0,.35)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = dg; g.beginPath(); g.arc(xd, yd, rd, 0, TAU); g.fill();
    }
    paintBg();
  };
  /* Неподвижный слой: глубокий фон неба + Млечный Путь. Рисуется только при изменении размера */
  var paintBg = function () {
    var BW = bgCanvas.width, BH = bgCanvas.height;
    var bg = bctx.createRadialGradient(BW * .7, BH * .35, 0, BW * .7, BH * .35, Math.max(BW, BH));
    bg.addColorStop(0, '#2a1c1a'); bg.addColorStop(.55, '#1b1214'); bg.addColorStop(1, '#120c0f');
    bctx.fillStyle = bg; bctx.fillRect(0, 0, BW, BH);
    if (milky) { bctx.globalAlpha = .9; bctx.drawImage(milky, 0, 0, BW, BH); bctx.globalAlpha = 1; }
  };

  /* ---------- Галактика ---------- */
  var gal = [];
  var makeGalaxy = function () {
    gal = [];
    var n = small || lite ? 1300 : 3200, arms = 3;
    for (var i = 0; i < n; i++) {
      var core = Math.random() < .22;
      var r = core ? Math.pow(Math.random(), 1.8) * .28 : Math.pow(Math.random(), .75) * .95 + .05;
      var arm = Math.floor(Math.random() * arms);
      var th = arm * TAU / arms + r * 5.2 + (Math.random() - .5) * (core ? TAU : .55 * (1.1 - r));
      var tone = Math.random();
      var c = r < .25 ? [255, 236, 200] : (tone < .55 ? [200, 215, 255] : (tone < .8 ? [255, 214, 220] : [255, 240, 225]));
      gal.push({ r: r, th: th, s: Math.random() < .08 ? 2 : 1.3, a: rnd(.4, 1) * (core ? 1 : (1.3 - r * .7)), c: c });
    }
    // пачки одинакового цвета/яркости/размера: одна заливка на пачку вместо 3200 отдельных
    var map = {};
    galBuckets = [];
    gal.forEach(function (p) {
      var al = Math.round(Math.min(1, p.a) * 8) / 8;
      var key = p.c.join(',') + '|' + al + '|' + p.s;
      var b = map[key];
      if (!b) { b = map[key] = { style: 'rgba(' + p.c.join(',') + ',' + al + ')', s: p.s, pts: [] }; galBuckets.push(b); }
      b.pts.push(p);
    });
    // мягкое свечение рукавов: рисуем один раз, потом только вращаем
    var S = 512, m = S / 2;
    disc = document.createElement('canvas'); disc.width = disc.height = S;
    var g = disc.getContext('2d');
    g.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 420; k++) {
      var rr = Math.pow(Math.random(), .8) * .95 + .04;
      var aa = Math.floor(Math.random() * arms) * TAU / arms + rr * 5.2 + (Math.random() - .5) * .5 * (1.1 - rr);
      var x = m + Math.cos(aa) * rr * m, y = m + Math.sin(aa) * rr * m;
      var br = rnd(.04, .11) * S * (1.1 - rr * .5);
      var col = Math.random() < .5 ? '214,170,200' : (Math.random() < .5 ? '160,175,235' : '236,196,160');
      var gg = g.createRadialGradient(x, y, 0, x, y, br);
      gg.addColorStop(0, 'rgba(' + col + ',' + rnd(.05, .11) + ')'); gg.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gg; g.beginPath(); g.arc(x, y, br, 0, TAU); g.fill();
    }
    var cg = g.createRadialGradient(m, m, 0, m, m, m * .35);
    cg.addColorStop(0, 'rgba(255,222,180,.32)'); cg.addColorStop(1, 'rgba(255,220,180,0)');
    g.fillStyle = cg; g.fillRect(0, 0, S, S);
  };
  var disc = null, galBuckets = [];
  var PLANETS = [
    { d: .36, s: .022, sp: .5, col: ['#d8cfc4', '#7d746a'] },
    { d: .5, s: .03, sp: .34, col: ['#fff1c9', '#b89356'] },
    { d: .64, s: .032, sp: .25, col: ['#9fd0ff', '#2f5f9c'] },
    { d: .78, s: .026, sp: .19, col: ['#ffb08a', '#9a3b22'] },
    { d: .93, s: .05, sp: .12, col: ['#f3dcc0', '#9c7a58'], ring: true }
  ];
  var ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  var RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'.split('');

  /* Кольца рисуются в отдельные картинки; перерисовываем, только когда размер галактики
     заметно изменился (при прокрутке первого экрана), иначе просто масштабируем. */
  var ringCache = null;
  var ringSprites = function (R) {
    if (ringCache && Math.abs(R - ringCache.R) / ringCache.R < .07) return ringCache;
    var rc = R * 1.06, lw = Math.max(1, DPR * .7);
    // часы: деления и римские цифры
    var half = Math.ceil(rc * 1.13 + 4), c1 = document.createElement('canvas');
    c1.width = c1.height = half * 2;
    var g = c1.getContext('2d'); g.translate(half, half); g.lineWidth = lw;
    g.strokeStyle = 'rgba(233,207,159,.32)';
    g.beginPath(); g.arc(0, 0, rc, 0, TAU); g.stroke();
    g.beginPath(); g.arc(0, 0, rc * 1.1, 0, TAU); g.stroke();
    g.beginPath();
    for (var m = 0; m < 60; m++) {
      var ang = m / 60 * TAU, l = m % 5 === 0 ? rc * .05 : rc * .022;
      g.moveTo(Math.cos(ang) * rc, Math.sin(ang) * rc); g.lineTo(Math.cos(ang) * (rc - l), Math.sin(ang) * (rc - l));
    }
    g.stroke();
    g.fillStyle = 'rgba(233,207,159,.55)';
    g.font = '500 ' + Math.max(9 * DPR, R * .07) + 'px "Cormorant Garamond", Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // цифры ровно посередине между кольцами rc и rc*1.1: центрируем по реальной высоте букв
    var mt = g.measureText('VIII'), ascT = mt.actualBoundingBoxAscent || 0, desT = mt.actualBoundingBoxDescent || 0, dyT = (ascT - desT) / 2;
    for (var h = 0; h < 12; h++) {
      var ah = h / 12 * TAU - Math.PI / 2, rr = rc * 1.05;
      g.save(); g.translate(Math.cos(ah) * rr, Math.sin(ah) * rr); g.rotate(ah + Math.PI / 2);
      g.fillText(ROMAN[h], 0, dyT); g.restore();
    }
    // руны
    var rr2 = rc * 1.22, fs = Math.max(8 * DPR, R * .05), half2 = Math.ceil(rr2 + fs + 4), c2 = document.createElement('canvas');
    c2.width = c2.height = half2 * 2;
    var g2 = c2.getContext('2d'); g2.translate(half2, half2);
    g2.fillStyle = 'rgba(233,207,159,.42)';
    g2.font = fs + 'px "Segoe UI Historic", "Noto Sans Runic", serif';
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    for (var u = 0; u < RUNES.length; u++) {
      var au = u / RUNES.length * TAU;
      g2.save(); g2.translate(Math.cos(au) * rr2, Math.sin(au) * rr2); g2.rotate(au + Math.PI / 2);
      g2.fillText(RUNES[u], 0, 0); g2.restore();
    }
    ringCache = { R: R, clock: c1, runes: c2 };
    return ringCache;
  };

  var drawGalaxy = function (cx, cy, R, t, alpha) {
    if (alpha <= .01 || R < 10) return;
    var tilt = .62, rot = -.35;
    var cr = Math.cos(rot), sr = Math.sin(rot);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // свечение ядра
    var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * .55);
    cg.addColorStop(0, 'rgba(255,226,186,' + (.42 * alpha) + ')');
    cg.addColorStop(.25, 'rgba(233,190,150,' + (.22 * alpha) + ')');
    cg.addColorStop(1, 'rgba(120,110,180,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R * .55, 0, TAU); ctx.fill();
    // свечение рукавов (поворачивается целиком, медленно)
    if (disc) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(1, tilt); ctx.rotate(t * .06);
      ctx.globalAlpha = alpha; ctx.drawImage(disc, -R, -R, R * 2, R * 2); ctx.globalAlpha = 1;
      ctx.restore();
    }
    // звёзды рукавов, внутренние вращаются быстрее
    ctx.globalAlpha = alpha;
    for (var bi = 0; bi < galBuckets.length; bi++) {
      var bk = galBuckets[bi], ps0 = bk.s * DPR, pts = bk.pts;
      ctx.fillStyle = bk.style; ctx.beginPath();
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var a = p.th + t * (p.r < .28 ? .1 : .06);
        var x = Math.cos(a) * p.r * R, y = Math.sin(a) * p.r * R * tilt;
        ctx.rect(cx + x * cr - y * sr, cy + x * sr + y * cr, ps0, ps0);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // орбиты и планеты
    ctx.lineWidth = Math.max(1, DPR * .7);
    PLANETS.forEach(function (pl, k) {
      var or = pl.d * R;
      ctx.strokeStyle = 'rgba(233,207,159,' + (.14 * alpha) + ')';
      ctx.beginPath(); ctx.ellipse(cx, cy, or, or * tilt, rot, 0, TAU); ctx.stroke();
      var pa = t * pl.sp + k * 1.7;
      var x = Math.cos(pa) * or, y = Math.sin(pa) * or * tilt;
      var X = cx + x * cr - y * sr, Y = cy + x * sr + y * cr;
      var ps = Math.max(2.2 * DPR, pl.s * R);
      var depth = .75 + .25 * Math.sin(pa);  // ближе к нам — крупнее
      ps *= depth;
      var pg = ctx.createRadialGradient(X - ps * .35, Y - ps * .35, ps * .1, X, Y, ps);
      pg.addColorStop(0, pl.col[0]); pg.addColorStop(1, pl.col[1]);
      ctx.globalAlpha = alpha;
      if (pl.ring) {
        ctx.strokeStyle = 'rgba(233,207,159,.7)'; ctx.lineWidth = Math.max(1, ps * .18);
        ctx.beginPath(); ctx.ellipse(X, Y, ps * 1.9, ps * .55, rot - .3, Math.PI, TAU); ctx.stroke();
      }
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(X, Y, ps, 0, TAU); ctx.fill();
      if (pl.ring) { ctx.beginPath(); ctx.ellipse(X, Y, ps * 1.9, ps * .55, rot - .3, 0, Math.PI); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineWidth = Math.max(1, DPR * .7);
    });
    // кольца часов и рун: заранее нарисованы в картинки, здесь только поворот
    var rc = R * 1.06, rs = ringSprites(R);
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;
    var k1 = rs.clock.width / 2, sc = R / rs.R;
    ctx.save(); ctx.rotate(t * .02); ctx.scale(sc, sc); ctx.drawImage(rs.clock, -k1, -k1); ctx.restore();
    ctx.save(); ctx.rotate(-t * .012); ctx.scale(sc, sc); ctx.drawImage(rs.runes, -rs.runes.width / 2, -rs.runes.height / 2); ctx.restore();
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  /* ---------- Положение галактики ---------- */
  var stage = document.getElementById('heroStage');
  var slot = document.querySelector('.hero-arch-slot');
  var galaxyPlace = function () {
    var vw = W / DPR, vh = H / DPR;
    var endR = Math.min(vw * .74, vh * .78) / 2 / 1.3;   // ~3/4 экрана вместе с кольцами цифр и рун
    var res = { x: vw * .5, y: vh * .5, R: endR, a: .5 };
    if (!stage || !slot) return res;
    var sr = slot.getBoundingClientRect(), st = stage.getBoundingClientRect();
    var sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2, sR = sr.width * .4;
    var pinned = stage.classList.contains('is-pinned');
    var t;
    if (pinned) {
      var p = clamp(-st.top / Math.max(1, st.height - vh), 0, 1);
      t = ease(clamp((p - .12) / .7, 0, 1));
    } else {
      t = ease(clamp(-sr.top / (vh * .9), 0, 1));
    }
    // после первого экрана — фон, приглушённый
    var after = clamp((vh - st.bottom) / (vh * .6), 0, 1);
    pastHero = after > .99;
    res.x = lerp(sx, vw * .5, t); res.y = lerp(sy, vh * .5, t);
    res.R = lerp(sR, endR, t);
    res.a = lerp(1, .9, t) * lerp(1, .3, after);
    return res;
  };

  /* ---------- Кадр ---------- */
  var start = performance.now(), last = 0, running = false;
  var pastHero = false; // после первого экрана небо — тихий фон: 20 кадров/с хватает, глаз разницы не видит
  var scrollY0 = 0;
  var draw = function (now) {
    var t = reduce ? 12 : (now - start) / 1000;
    var t0 = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // звёзды
    var sy = window.scrollY || 0;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var x = s.x * W, y = ((s.y * H - sy * .03 * s.z * DPR) % H + H) % H;
      var tw = reduce ? 1 : (1 - s.tw) + s.tw * (.5 + .5 * Math.sin(t * s.sp + s.ph));
      var al = s.a * tw;
      if (s.bright) {
        var sz = s.r * 9 * DPR * (.85 + .15 * tw);
        ctx.globalAlpha = al;
        ctx.drawImage(starSprite(s.c), x - sz / 2, y - sz / 2, sz, sz);
        ctx.globalAlpha = 1;
      } else {
        var rr = s.r * DPR * .5;
        ctx.globalAlpha = al; ctx.fillStyle = s.fs;
        if (rr < .9) ctx.fillRect(x, y, rr * 2, rr * 2);
        else { ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    var g = galaxyPlace();
    drawGalaxy(g.x * DPR, g.y * DPR, g.R * DPR, t, g.a);
    watchSpeed(performance.now() - t0);
  };
  /* Если кадры рисуются медленно (слабая видеокарта), переходим в лёгкий режим */
  var slowN = 0, sampleN = 0;
  var watchSpeed = function (ms) {
    if (lite || reduce) return;
    sampleN++; if (ms > 14) slowN++;
    if (sampleN >= 40) {
      if (slowN > 14) { lite = true; FPS = 24; DPR = dprFor(); gal = []; ringCache = null; resize(true); }
      sampleN = slowN = 0;
    }
  };
  // Небо видно сквозь все секции; не рисуем, только если страница вне секций
  var seen = 1;
  if ('IntersectionObserver' in window) {
    var vis = new Set();
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); });
      seen = vis.size;
    });
    [].forEach.call(document.querySelectorAll('#heroStage, main > section, main > div, .site-footer'), function (el) { io.observe(el); });
  }
  var loop = function (now) {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!seen || now - last < 1000 / (pastHero ? Math.min(FPS, 20) : FPS)) return;
    last = now; draw(now);
  };
  /* Высота холста = 100vh (на телефоне это высота без адресной строки не меняется при прокрутке),
     поэтому появление/скрытие адресной строки больше не перестраивает небо заново. */
  var lastCssW = 0, lastCssH = 0;
  var resize = function (force) {
    var box = canvas.getBoundingClientRect();
    var cw = Math.round(box.width || window.innerWidth), chh = Math.round(box.height || window.innerHeight);
    if (force !== true && cw === lastCssW && Math.abs(chh - lastCssH) < 2) return;
    lastCssW = cw; lastCssH = chh;
    small = cw < 700;
    W = Math.round(cw * DPR); H = Math.round(chh * DPR);
    canvas.width = W; canvas.height = H;
    bgCanvas.width = cw; bgCanvas.height = chh;
    makeStars(); makeMilky();
    if (!gal.length && !deferGal) makeGalaxy();
    draw(performance.now());
  };
  var deferGal = false;
  var rT;
  window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(resize, 150); }, { passive: true });
  /* Запуск по частям, чтобы не держать браузер при открытии страницы:
     сначала фон и звёзды, следующим шагом галактика, потом анимация */
  var boot = function () {
    deferGal = true; resize(true); deferGal = false;   // галактику строим отдельным шагом
    setTimeout(function () {
      if (!gal.length) makeGalaxy();
      draw(performance.now());
      if (reduce) {
        window.addEventListener('scroll', function () { requestAnimationFrame(function () { draw(performance.now()); }); }, { passive: true });
      } else {
        running = true; requestAnimationFrame(loop);
        document.addEventListener('visibilitychange', function () {
          if (document.hidden) running = false;
          else if (!running) { running = true; requestAnimationFrame(loop); }
        });
      }
    }, 0);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(boot, { timeout: 300 }); else setTimeout(boot, 30);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ringCache = null; draw(performance.now()); });
})();
