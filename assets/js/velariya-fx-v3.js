/* VELARIYA v3 — наши эффекты поверх раскладки Juice (10.12.2026). Чистый JS, без библиотек. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  if (!reduce) document.documentElement.classList.add('js-motion');
  (function () { // факел: прозрачный WebM, в Safari mp4 + screen
    var tv = document.querySelector('.tf-video'); if (!tv) return;
    var ua = navigator.userAgent, safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Android/.test(ua);
    if (safari) { tv.classList.add('is-mp4'); tv.src = tv.dataset.mp4; } else { tv.src = tv.dataset.webm; }
    if (reduce) { tv.removeAttribute('autoplay'); tv.preload = 'auto'; tv.pause(); tv.addEventListener('loadeddata', function () { tv.currentTime = 1.5; }, { once: true }); }
  })();

  /* ---------- п. 2. VELARIYA из 3D-букв ---------- */
  var title = document.querySelector('.hero-title');
  if (title && !title.querySelector('.ch')) {
    var word = title.textContent.trim();
    title.setAttribute('aria-label', word);
    title.textContent = ''; title.classList.add('is-split');
    word.split('').forEach(function (c, i) {
      var s = document.createElement('span');
      s.className = 'ch'; s.textContent = c; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true');
      if (!reduce) {
        s.addEventListener('mouseenter', function () {
          if (s.classList.contains('is-spinning')) return;
          s.classList.add('is-spinning');
          setTimeout(function () { s.classList.remove('is-spinning'); }, 950);
        });
      }
      title.appendChild(s);
    });
  }

  /* ---------- п. 1. Первый экран: параллакс + раскрытие арки ---------- */
  var stage = document.getElementById('heroStage');
  if (stage) {
    var pin = stage.querySelector('.hero-pin');
    var arch = stage.querySelector('.hero-arch');
    var slot = stage.querySelector('.hero-arch-slot');
    var copy = stage.querySelector('.hero-copy');
    var fin = stage.querySelector('.hero-final');
    var layers = [].slice.call(stage.querySelectorAll('[data-depth]'));
    var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    var pinnedMode = false;

    var canPin = function () { return !reduce && window.innerWidth >= 961 && window.innerHeight >= 640; };
    var setMode = function () {
      pinnedMode = canPin();
      stage.classList.toggle('is-pinned', pinnedMode);
      if (!pinnedMode) { [copy, fin, heroPh, stage.querySelector('.hero-arch')].forEach(function (el) { if (el) { el.style.opacity = ''; el.style.transform = ''; } }); }
    };
    var placeAnchor = function () {
      if (!slot || !pin) return;
      var pr = pin.getBoundingClientRect(), sr = slot.getBoundingClientRect();
      pin.style.setProperty('--ax', (sr.left - pr.left + sr.width / 2) + 'px');
      pin.style.setProperty('--ay', (sr.top - pr.top + sr.height / 2) + 'px');
    };

    var heroPh = stage.querySelector('.hero-phoenix'), heroCap = stage.querySelector('.hero-arch-caption');
    var heroFades = stage.querySelectorAll('.hero-arch .tarot-back, .hero-arch-glow');
    var archFrame = stage.querySelector('.hero-arch');
    var visible = true, running = false; var lastKey = '';
    var frame = function () {
      if (!visible) { running = false; return; }
      mouse.x = lerp(mouse.x, mouse.tx, .06); mouse.y = lerp(mouse.y, mouse.ty, .06);
      var rect = stage.getBoundingClientRect();
      var vh = window.innerHeight, vw = window.innerWidth;
      var scrolled = clamp(-rect.top, 0, Math.max(1, rect.height));
      var p = pinnedMode ? clamp(scrolled / (rect.height - vh), 0, 1) : 0;
      // ничего не изменилось (страница стоит, мышь не двигается) — не трогаем стили, браузер отдыхает
      var key = scrolled.toFixed(1) + '|' + mouse.x.toFixed(3) + '|' + mouse.y.toFixed(3) + '|' + vw + 'x' + vh;
      if (key === lastKey) { requestAnimationFrame(frame); return; }
      lastKey = key;

      layers.forEach(function (el) {
        var d = parseFloat(el.getAttribute('data-depth')) || 0;
        var y = pinnedMode ? -p * vh * d * .6 : 0; // на телефоне без сдвига: иначе арка наезжает на кнопки (12.12)
        var mx = mouse.x * 8 * d * 2, my = mouse.y * 8 * d * 2;
        var extra = '';
        if (el.classList.contains('hero-cards')) {
          var spread = 1 + easeInOut(clamp((p - .1) / .8, 0, 1)) * .9;
          el.style.setProperty('--spread', spread.toFixed(3));
          extra = ' scale(' + (1 + p * .25).toFixed(3) + ')';
        }
        el.style.transform = 'translate3d(' + mx.toFixed(1) + 'px,' + (y + my).toFixed(1) + 'px,0)' + extra;
      });

      if (pinnedMode && slot && pin) {
        // Галактика рисуется в velariya-sky.js (canvas); здесь только тексты, феникс и карты
        if (copy) { var o = 1 - clamp(p / .3, 0, 1); copy.style.opacity = o; copy.style.transform = 'translateY(' + (-60 * (1 - o)) + 'px)'; }
        if (fin) { fin.style.opacity = clamp((p - .72) / .2, 0, 1); fin.style.transform = 'translateY(' + (20 * (1 - clamp((p - .72) / .2, 0, 1))) + 'px)'; }
        var ph = heroPh; if (ph) ph.style.opacity = 1 - clamp(p / .25, 0, 1);
        var fade = 1 - clamp((p - .25) / .3, 0, 1);
        heroFades.forEach(function (el) { el.style.opacity = fade; });
        var cap = heroCap; if (cap) cap.style.opacity = 1 - clamp(p / .2, 0, 1);
        if (archFrame) archFrame.style.opacity = (1 - clamp((p - .12) / .28, 0, 1)).toFixed(3);
      }
      requestAnimationFrame(frame);
    };

    setMode(); placeAnchor();
    window.addEventListener('resize', function () { setMode(); placeAnchor(); }, { passive: true });
    window.addEventListener('load', placeAnchor);
    if (finePointer && !reduce) {
      window.addEventListener('mousemove', function (e) {
        mouse.tx = (e.clientX / window.innerWidth - .5) * 2; mouse.ty = (e.clientY / window.innerHeight - .5) * 2;
      }, { passive: true });
    }
    var start = function () { if (!running && !reduce) { running = true; requestAnimationFrame(frame); } };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }, { rootMargin: '100px 0px' }).observe(stage);
    }
    start();
  }

  /* ---------- Видео: играть только когда видно ---------- */
  var vids = [].slice.call(document.querySelectorAll('video[data-autoplay]'));
  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting && !v.getAttribute('src') && v.getAttribute('data-src')) { v.src = v.getAttribute('data-src'); }
        if (en.isIntersecting && !reduce) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else { v.pause(); }
      });
    }, { threshold: .1 });
    vids.forEach(function (v) { v.muted = true; vio.observe(v); });
  }
  /* Обложки видео грузим заранее, но только когда до видео осталось ~1,5 экрана (раньше грузились все сразу) */
  var posters = [].slice.call(document.querySelectorAll('video[data-poster]'));
  var setPoster = function (v) { if (v.getAttribute('data-poster')) { v.poster = v.getAttribute('data-poster'); v.removeAttribute('data-poster'); } };
  if ('IntersectionObserver' in window) {
    // следим за секцией целиком: в карусели отзывов карточки скрыты сбоку, их обложки нужны все сразу
    var pio2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        [].forEach.call(en.target.querySelectorAll('video[data-poster]'), setPoster);
        pio2.unobserve(en.target);
      });
    }, { rootMargin: '1200px 0px' });
    var hosts = [];
    posters.forEach(function (v) { var h = v.closest('section') || v.parentNode; if (hosts.indexOf(h) < 0) { hosts.push(h); pio2.observe(h); } });
  } else { posters.forEach(setPoster); }


  /* ---------- Карты Уэйта в первом экране: случайная карта из 78 при наведении ---------- */
  var TAROT = [["00-TheFool.webp","The Fool"],["01-TheMagician.webp","The Magician"],["02-TheHighPriestess.webp","The High Priestess"],["03-TheEmpress.webp","The Empress"],["04-TheEmperor.webp","The Emperor"],["05-TheHierophant.webp","The Hierophant"],["06-TheLovers.webp","The Lovers"],["07-TheChariot.webp","The Chariot"],["08-Strength.webp","Strength"],["09-TheHermit.webp","The Hermit"],["10-WheelOfFortune.webp","Wheel of Fortune"],["11-Justice.webp","Justice"],["12-TheHangedMan.webp","The Hanged Man"],["13-Death.webp","Death"],["14-Temperance.webp","Temperance"],["15-TheDevil.webp","The Devil"],["16-TheTower.webp","The Tower"],["17-TheStar.webp","The Star"],["18-TheMoon.webp","The Moon"],["19-TheSun.webp","The Sun"],["20-Judgement.webp","Judgement"],["21-TheWorld.webp","The World"],["Wands01.webp","Ace of Wands"],["Wands02.webp","Two of Wands"],["Wands03.webp","Three of Wands"],["Wands04.webp","Four of Wands"],["Wands05.webp","Five of Wands"],["Wands06.webp","Six of Wands"],["Wands07.webp","Seven of Wands"],["Wands08.webp","Eight of Wands"],["Wands09.webp","Nine of Wands"],["Wands10.webp","Ten of Wands"],["Wands11.webp","Page of Wands"],["Wands12.webp","Knight of Wands"],["Wands13.webp","Queen of Wands"],["Wands14.webp","King of Wands"],["Cups01.webp","Ace of Cups"],["Cups02.webp","Two of Cups"],["Cups03.webp","Three of Cups"],["Cups04.webp","Four of Cups"],["Cups05.webp","Five of Cups"],["Cups06.webp","Six of Cups"],["Cups07.webp","Seven of Cups"],["Cups08.webp","Eight of Cups"],["Cups09.webp","Nine of Cups"],["Cups10.webp","Ten of Cups"],["Cups11.webp","Page of Cups"],["Cups12.webp","Knight of Cups"],["Cups13.webp","Queen of Cups"],["Cups14.webp","King of Cups"],["Swords01.webp","Ace of Swords"],["Swords02.webp","Two of Swords"],["Swords03.webp","Three of Swords"],["Swords04.webp","Four of Swords"],["Swords05.webp","Five of Swords"],["Swords06.webp","Six of Swords"],["Swords07.webp","Seven of Swords"],["Swords08.webp","Eight of Swords"],["Swords09.webp","Nine of Swords"],["Swords10.webp","Ten of Swords"],["Swords11.webp","Page of Swords"],["Swords12.webp","Knight of Swords"],["Swords13.webp","Queen of Swords"],["Swords14.webp","King of Swords"],["Pentacles01.webp","Ace of Pentacles"],["Pentacles02.webp","Two of Pentacles"],["Pentacles03.webp","Three of Pentacles"],["Pentacles04.webp","Four of Pentacles"],["Pentacles05.webp","Five of Pentacles"],["Pentacles06.webp","Six of Pentacles"],["Pentacles07.webp","Seven of Pentacles"],["Pentacles08.webp","Eight of Pentacles"],["Pentacles09.webp","Nine of Pentacles"],["Pentacles10.webp","Ten of Pentacles"],["Pentacles11.webp","Page of Pentacles"],["Pentacles12.webp","Knight of Pentacles"],["Pentacles13.webp","Queen of Pentacles"],["Pentacles14.webp","King of Pentacles"]];
  var tarotBacks = [].slice.call(document.querySelectorAll('.tarot-back'));
  var shown = [];
  var pickCard = function () {
    var k; do { k = Math.floor(Math.random() * TAROT.length); } while (shown.indexOf(k) !== -1);
    shown.push(k); if (shown.length > 6) shown.shift();
    return TAROT[k];
  };
  tarotBacks.forEach(function (tb) {
    var img = tb.querySelector('.tb-front img');
    if (!img) return;
    var open = function () {
      if (tb.classList.contains('is-open')) return;
      var c = pickCard();
      var go = function () { tb.classList.add('is-open'); };
      img.onload = go; img.onerror = go;
      img.alt = 'Карта Таро Уэйта: ' + c[1];
      img.src = 'assets/tarot/' + c[0];
      if (img.complete && img.naturalWidth) go();
    };
    var close = function () { tb.classList.remove('is-open'); };
    if (finePointer) {
      tb.addEventListener('mouseenter', open);
      tb.addEventListener('mouseleave', close);
    } else {
      tb.addEventListener('click', function () { if (tb.classList.contains('is-open')) close(); else open(); });
    }
  });

  /* ---------- п. 11. Феникс оживает ---------- */
  var phoenixes = [].slice.call(document.querySelectorAll('.phoenix-wrap'));
  phoenixes.forEach(function (wrap) {
    var svg = wrap.querySelector('.phoenix');
    if (!svg || !svg.animate) return;
    var wl = svg.querySelector('.phx-wing-l'), wr = svg.querySelector('.phx-wing-r');
    var halo = svg.querySelector('.phx-halo'), fly = svg.querySelector('.phx-fly');
    var last = 0;
    // Искры и перья разлетаются из птицы во все стороны, двумя волнами под взмахи крыльев
    var particles = function () {
      var box = wrap.getBoundingClientRect();
      var small = box.width < 60;
      var waves = [{ at: 280, rise: .1 }, { at: 1050, rise: .3 }];
      waves.forEach(function (wv, wi) {
        var n = small ? 7 : 14;
        for (var i = 0; i < n; i++) {
          var el = document.createElement('span');
          var feather = (i + wi) % 4 === 0;
          el.className = 'phx-particle ' + (feather ? 'feather' : 'spark');
          var cx = box.width * .5, cy = box.height * (.42 - wv.rise);
          el.style.left = cx + 'px'; el.style.top = cy + 'px';
          wrap.appendChild(el);
          var ang = (i / n) * Math.PI * 2 + Math.random() * .5;
          var dist = box.width * (small ? (.9 + Math.random() * .9) : (.45 + Math.random() * .5));
          var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist * .8 - box.height * .12;
          var rot = (Math.random() - .5) * 300;
          var a = el.animate([
            { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
            { transform: 'translate(calc(-50% + ' + (dx * .35).toFixed(1) + 'px), calc(-50% + ' + (dy * .35).toFixed(1) + 'px)) scale(1)', opacity: 1, offset: .2 },
            { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px)) rotate(' + rot + 'deg) scale(' + (feather ? .7 : .2) + ')', opacity: 0 }
          ], { duration: 1200 + Math.random() * 700, delay: wv.at + Math.random() * 120, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
          a.onfinish = (function (node) { return function () { node.remove(); }; })(el);
        }
      });
      // золотая вспышка-кольцо при взлёте
      var ring = document.createElement('span'); ring.className = 'phx-ring';
      wrap.appendChild(ring);
      var r = ring.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: .9 },
        { transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0 }
      ], { duration: 1100, delay: 220, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
      r.onfinish = function () { ring.remove(); };
    };
    var play = function (full) {
      var now = Date.now();
      if (now - last < 3000) return;
      last = now;
      svg.classList.add('is-alive');
      setTimeout(function () { svg.classList.remove('is-alive'); }, 2500);
      if (reduce || !full) return;
      var flap = function (sign) {
        return [
          { transform: 'rotate(0deg) scale(1,1)' },
          { transform: 'rotate(' + (-24 * sign) + 'deg) scale(1,.86)', offset: .14 },
          { transform: 'rotate(' + (16 * sign) + 'deg) scale(1,1.04)', offset: .27 },
          { transform: 'rotate(' + (-22 * sign) + 'deg) scale(1,.88)', offset: .4 },
          { transform: 'rotate(' + (14 * sign) + 'deg) scale(1,1.03)', offset: .53 },
          { transform: 'rotate(' + (-18 * sign) + 'deg) scale(1,.9)', offset: .66 },
          { transform: 'rotate(' + (8 * sign) + 'deg) scale(1,1.02)', offset: .8 },
          { transform: 'rotate(0deg) scale(1,1)' }
        ];
      };
      var opt = { duration: 2600, easing: 'ease-in-out' };
      wl.animate(flap(1), opt); wr.animate(flap(-1), opt);
      fly.animate([
        { transform: 'translate(0,0) scale(1)' },
        { transform: 'translate(0,14px) scale(.96)', offset: .1 },
        { transform: 'translate(-12px,-120px) scale(1.06)', offset: .38 },
        { transform: 'translate(14px,-175px) scale(1.08)', offset: .6 },
        { transform: 'translate(0,-60px) scale(1.03)', offset: .82 },
        { transform: 'translate(0,0) scale(1)' }
      ], { duration: 2600, easing: 'ease-in-out' });
      halo.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(24deg)', offset: .5 }, { transform: 'rotate(0deg)' }], { duration: 2400, easing: 'ease-in-out' });
      particles();
    };
    wrap.addEventListener('mouseenter', function () { play(true); });
    wrap.addEventListener('click', function () { play(true); });
    if (!finePointer) {
      setTimeout(function () { last = 0; play(true); }, 1400);
    }
  });

  /* ---------- п. 3. Карты тем: переворот по нажатию на телефоне ---------- */
  [].slice.call(document.querySelectorAll('.tcard-v2-unused')).forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      if (!finePointer) card.classList.toggle('is-flipped');
    });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.classList.toggle('is-flipped'); }
    });
    var v = card.querySelector('video[data-src]');
    if (v && v.getAttribute('data-src')) { v.addEventListener('loadeddata', function () { card.classList.add('has-video'); }); }
  });

  /* ---------- п. 6. Отсчёт цены ---------- */
  var price = document.querySelector('.price-amount');
  if (price && 'IntersectionObserver' in window && !reduce) {
    var target = parseInt(price.textContent.replace(/\D/g, ''), 10) || 0;
    var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸'; };
    var done = false;
    var pio = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting || done) return;
      done = true;
      var t0 = performance.now();
      var step = function (t) {
        var k = clamp((t - t0) / 1400, 0, 1); k = 1 - Math.pow(1 - k, 4);
        price.textContent = fmt(Math.round(target * k / 100) * 100);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: .5 });
    pio.observe(price);
  }

  /* ---------- п. 10. Кнопки-призмы ---------- */
  var prisms = [].slice.call(document.querySelectorAll('.btn:not(.form-submit):not(#caseToggleBtn), .header-nav a'));
  prisms.forEach(function (el, idx) {
    if (el.classList.contains('prism')) return;
    var label = el.innerHTML;
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim()); // имя кнопки для поисковиков и экранных дикторов
    el.classList.add('prism');
    el.innerHTML = '<span class="prism-sizer">' + label + '</span><span class="prism-inner" aria-hidden="true">' +
      '<span class="face face-0">' + label + '</span><span class="face face-1">' + label + '</span><span class="face face-2">' + label + '</span></span>';
    var inner = el.querySelector('.prism-inner');
    var angle = 0;
    var setH = function () { el.style.setProperty('--h', el.offsetHeight + 'px'); };
    setH(); window.addEventListener('resize', setH, { passive: true });
    var turn = function (deg, delay) { angle += deg; inner.style.setProperty('--delay', (delay || 0) + 'ms'); inner.style.setProperty('--angle', angle + 'deg'); };
    if (reduce) return;
    el.addEventListener('mouseenter', function () { turn(120); });
    el.addEventListener('mouseleave', function () { var rest = 360 - (angle % 360); turn(rest === 360 ? 0 : rest); });
    if (!finePointer && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { turn(360, 150); io.disconnect(); } }, { threshold: .8 });
      io.observe(el);
    }
    // Волна по меню при загрузке
    if (el.closest('.header-nav')) {
      var i = [].indexOf.call(el.parentElement.children, el);
      setTimeout(function () { turn(360, i * 40); }, 900);
    }
  });

  /* ---------- Плавающая кнопка ---------- */
  // правка 11.12: кнопка «Написать» на телефоне появляется после первого экрана и прячется, когда рядом свои кнопки
  var fab = document.querySelector('.mobile-float-cta');
  var contacts = document.getElementById('kontakty');
  if (fab) {
    var busy = new Set();
    if ('IntersectionObserver' in window) {
      var bio = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) busy.add(e.target); else busy.delete(e.target); });
        onScroll();
      });
      [].forEach.call(document.querySelectorAll('.price-actions, .form-card, .case-card .btn, .site-footer'), function (el) { bio.observe(el); });
    }
    /* правка 11.12 по аудиту: кнопка не должна закрывать текст. Проверяем, что лежит под местом кнопки:
       если там заголовок, абзац, пункт списка или кнопка — прячем, пока не прокрутят дальше */
    var TEXT_TAGS = /^(P|H1|H2|H3|H4|LI|A|BUTTON|SPAN|FIGCAPTION|LABEL|INPUT|SELECT|TEXTAREA|BLOCKQUOTE)$/;
    var hasText = function (el) {
      for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.textContent.trim()) return true;
      return false;
    };
    var overText = function () {
      var r = fab.getBoundingClientRect();
      if (!r.width) return false;
      var pad = 6, pts = [[r.left - pad, r.top - pad], [r.right + pad, r.top - pad], [r.left - pad, r.bottom + pad], [r.right + pad, r.bottom + pad], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
      for (var i = 0; i < pts.length; i++) {
        var list = document.elementsFromPoint(Math.max(0, Math.min(window.innerWidth - 1, pts[i][0])), Math.max(0, Math.min(window.innerHeight - 1, pts[i][1])));
        for (var j = 0; j < list.length; j++) {
          var el = list[j];
          if (el === fab || fab.contains(el)) continue;
          if (el.closest('.mobile-menu')) continue;
          if (el.closest('button, a, [tabindex], .faq-item, .flip-card, .review-card')) return true; // и не на кнопках/карточках, которые нажимают
          if ((TEXT_TAGS.test(el.tagName) && hasText(el)) || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return true;
          if (el.tagName === 'SECTION' || el.tagName === 'MAIN' || el.tagName === 'BODY') break;
        }
      }
      return false;
    };
    var fabTick = false;
    var onScroll = function () {
      if (fabTick) return; fabTick = true;
      requestAnimationFrame(function () {
        fabTick = false;
        var y = window.scrollY, vh = window.innerHeight;
        var heroEnd = stage ? stage.offsetTop + stage.offsetHeight - vh * .35 : vh;
        var nearContacts = contacts ? contacts.getBoundingClientRect().top < vh * .85 : false;
        var ok = y > heroEnd && !nearContacts && busy.size === 0 && !overText();
        fab.classList.toggle('is-shown', ok);
      });
    };
    var settle;
    onScroll(); window.addEventListener('scroll', function () { onScroll(); clearTimeout(settle); settle = setTimeout(onScroll, 180); }, { passive: true });
  }

  /* Темы: видео ярче при наведении (компьютер) или когда карточка в центре экрана (телефон) */
  var flips = [].slice.call(document.querySelectorAll('.flip-card'));
  if (!finePointer && 'IntersectionObserver' in window) {
    var lio = new IntersectionObserver(function (en) {
      en.forEach(function (e) { e.target.classList.toggle('is-lit', e.isIntersecting); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    flips.forEach(function (c) { lio.observe(c); });
  }
  // карта переворачивается нажатием; на компьютере, когда мышь ушла, возвращается лицом
  if (finePointer) flips.forEach(function (c) { c.addEventListener('mouseleave', function () { c.classList.remove('flipped'); }); });

  /* ---------- Искры у арок ---------- */
  [].slice.call(document.querySelectorAll('[data-sparks]')).forEach(function (host) {
    var n = parseInt(host.getAttribute('data-sparks'), 10) || 6;
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span');
      s.className = 'fx-spark';
      s.style.left = (Math.random() * 100) + '%'; s.style.top = (Math.random() * 100) + '%';
      s.style.animationDelay = (-Math.random() * 1.4) + 's';
      s.style.animationDuration = (1.2 + Math.random() * .8) + 's';
      host.appendChild(s);
    }
  });
})();

/* ---------- Пример: видео открывает разбор (кнопка Juice) ---------- */
(function () {
  var v = document.querySelector('.case-video'), btn = document.getElementById('caseToggleBtn');
  if (!v || !btn) return;
  v.addEventListener('click', function () { btn.click(); });
  var card = document.getElementById('caseCard');
  var sync = function () { v.setAttribute('aria-label', card && card.classList.contains('open') ? 'Скрыть пример' : 'Открыть пример'); };
  btn.addEventListener('click', function () { setTimeout(sync, 0); });
})();

/* ---------- Фото Виктории: проявление по прокрутке ----------
   Juice прячет фото через clip-path и ждёт его же в IntersectionObserver,
   а у элемента с clip-path: inset(100%) площадь пересечения нулевая — событие не приходит.
   Следим за рамкой вокруг фото. */
(function () {
  var pr = document.querySelector('.portrait-reveal');
  if (!pr || !pr.parentElement) return;
  if (!('IntersectionObserver' in window)) { pr.classList.add('is-visible'); return; }
  var o = new IntersectionObserver(function (en) {
    if (en[0].isIntersecting) { pr.classList.add('is-visible'); o.disconnect(); }
  }, { threshold: .12 });
  o.observe(pr.parentElement);
})();

/* Отзывы: бесконечная карусель по кругу (правка 10.12).
   Новые отзывы просто добавляются в #reviewsTrack как <article class="review-card">, точки строятся сами. */
(function () {
  var track = document.getElementById('reviewsTrack');
  if (!track) return;
  var wrap = track.parentElement, dotsBox = document.getElementById('reviewsDots');
  var prev = document.getElementById('revPrev'), next = document.getElementById('revNext');
  var real = [].slice.call(track.children).filter(function (c) { return c.classList.contains('review-card'); });
  var N = real.length; if (!N) return;
  var K = Math.min(3, N); // сколько клонов с каждой стороны (макс. карточек на экране)
  real.slice(-K).forEach(function (c) { var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.classList.add('is-clone'); track.insertBefore(k, track.firstChild); });
  real.slice(0, K).forEach(function (c) { var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.classList.add('is-clone'); track.appendChild(k); });
  // ролики в клонах подгружаем так же лениво, как в настоящих карточках
  var cio = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { var v = e.target; if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = v.getAttribute('data-src'); var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else { v.pause(); } });
  }, { rootMargin: '200px' }) : null;
  [].forEach.call(track.querySelectorAll('.is-clone video[data-src]'), function (v) { v.removeAttribute('src'); if (cio) cio.observe(v); else v.src = v.getAttribute('data-src'); });
  var pos = K, busy = false;
  if (dotsBox) {
    dotsBox.innerHTML = '';
    real.forEach(function (_, i) {
      var b = document.createElement('button'); b.className = 'review-dot'; b.type = 'button'; b.setAttribute('aria-label', 'Отзыв ' + (i + 1));
      b.addEventListener('click', function () { go(K + i); });
      dotsBox.appendChild(b);
    });
  }
  function step() {
    var c = track.children; return c.length > 1 ? c[1].getBoundingClientRect().left - c[0].getBoundingClientRect().left : c[0].getBoundingClientRect().width;
  }
  function place(anim) {
    track.classList.toggle('no-anim', !anim);
    track.style.transform = 'translateX(' + (-pos * step()) + 'px)';
    var r = ((pos - K) % N + N) % N;
    if (dotsBox) [].forEach.call(dotsBox.children, function (d, i) { d.classList.toggle('active', i === r); });
  }
  function go(p) { if (busy) return; busy = true; pos = p; place(true); setTimeout(fix, 480); }
  function fix() {
    if (pos >= K + N) pos -= N; else if (pos < K) pos += N;
    place(false); void track.offsetWidth; busy = false;
  }
  if (prev) prev.addEventListener('click', function () { go(pos - 1); });
  if (next) next.addEventListener('click', function () { go(pos + 1); });
  // свайп на телефоне
  var x0 = null;
  wrap.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  wrap.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) go(pos + (dx < 0 ? 1 : -1));
  });
  window.addEventListener('resize', function () { place(false); });
  place(false);
})();

/* «Решение за вами»: на телефоне увеличение по нажатию, второе нажатие или тап мимо закрывает */
(function () {
  var v = document.querySelector('.portrait-video'); if (!v) return;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  function toggle(e) { if (fine.matches && e.type === 'click') return; e.stopPropagation(); v.classList.toggle('is-zoomed'); }
  v.addEventListener('click', toggle);
  v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); v.classList.toggle('is-zoomed'); } });
  document.addEventListener('click', function () { v.classList.remove('is-zoomed'); });
  window.addEventListener('scroll', function () { if (!fine.matches) return; v.classList.remove('is-zoomed'); }, { passive: true });
})();

/* Сертификаты: увеличение по нажатию */
(function () {
  var lb = document.getElementById('certLightbox'); if (!lb) return;
  var img = lb.querySelector('img'), last = null;
  var close = function () { lb.hidden = true; img.removeAttribute('src'); document.documentElement.style.overflow = ''; if (last) last.focus(); };
  [].forEach.call(document.querySelectorAll('.cert-thumb'), function (b) {
    b.addEventListener('click', function () {
      last = b; img.src = b.getAttribute('data-full'); img.alt = b.querySelector('img').alt;
      lb.hidden = false; document.documentElement.style.overflow = 'hidden'; lb.querySelector('.cert-close').focus();
    });
  });
  // скриншоты отзывов (в т.ч. в клонах карусели) открываются в том же окне
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.review-shot'); if (!b) return;
    last = b; img.src = b.getAttribute('data-full'); img.alt = 'Скриншот отзыва';
    lb.hidden = false; document.documentElement.style.overflow = 'hidden'; lb.querySelector('.cert-close').focus();
  });
  lb.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lb.hidden) close(); });
})();

/* Темы: «Разобрать мою ситуацию» ведёт к форме заявки и сразу выбирает эту тему (11.12) */
(function () {
  var form = document.getElementById('requestForm'), sel = document.getElementById('fTopic');
  [].forEach.call(document.querySelectorAll('.topic-link'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var card = a.closest('.flip-card'), t = card && card.querySelector('.topic-title');
      if (sel && t) { var v = t.textContent.trim(); [].forEach.call(sel.options, function (o) { if (o.value === v) sel.value = v; }); }
      var target = form || document.getElementById('kontakty'); if (!target) return;
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      if (card) card.classList.remove('flipped');
      if (form) {
        form.classList.add('is-picked'); setTimeout(function () { form.classList.remove('is-picked'); }, 2600);
        var first = form.querySelector('input, textarea');
        if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (x) { first.focus(); } }, reduce ? 0 : 700);
      }
      if (history.replaceState) history.replaceState(null, '', '#kontakty');
    });
  });
})();
