/* ============================================================================
   ТМ «Потолочник» — Preloader / Preloader.js
   ----------------------------------------------------------------------------
   Оркестратор прелоадера. Timeline.js дає чисту хореографію — тут усе решта:
   готовність (декод логотипа + шрифти), блокування скролу, плівкове зерно,
   опційний звук, ФАЗА 8 (морф логотипа в шапку сайту через ручний FLIP),
   щадний режим, показ «раз на сесію», страхувальні таймаути та публічний API.

   Налаштування: визнач window.TM_PRELOADER = {...} ДО підключення цього файлу.
   Приклади ключів:
     once:   true            // показувати раз на сесію (типово)
     sound:  false           // опційний звук (типово вимк.)
     minShow:600             // мін. час показу, мс (анти-мигання)
     maxWait:2600            // макс. очікування готовності перед стартом, мс
     schedule:{ word:1.9 }   // переозначити абсолютний старт будь-якої фази
     onDone: function(){}    // колбек після повного зникнення
   ============================================================================ */
(function (global, doc) {
  'use strict';

  var HTML = doc.documentElement;
  var SEEN_KEY = 'tm_pre_seen';

  var CFG = Object.assign({
    once: false,   // типово — показувати при КОЖНОМУ оновленні сторінки
    sound: false,
    minShow: 600,
    maxWait: 2600,
    failSafe: 9000,
    schedule: null
  }, global.TM_PRELOADER || {});

  // Прелоадер працює лише якщо інлайн-гейт у <head> позначив документ.
  if (!HTML.classList.contains('tm-pre-on')) return;

  var root = doc.getElementById('tmPreloader');
  if (!root) { unlock(); return; }

  var reduced = false;
  try { reduced = global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var gsap = global.gsap;
  var cleaned = false;
  var grain = null;
  var sound = null;
  var startedAt = now();

  // Якщо GSAP чомусь недоступний — не блокуємо сайт: прибираємо оверлей.
  if (!gsap || typeof global.buildPreloaderTimeline !== 'function') {
    hideInstant();
    return;
  }

  /* Жорсткий запобіжник: за будь-яких обставин прелоадер зникне. */
  var failTimer = setTimeout(function () { finish(true); }, CFG.failSafe);

  /* ── Готовність: декодуємо логотип і чекаємо шрифти, але не довше maxWait ── */
  whenReady(function () {
    if (reduced) { runReduced(); return; }
    run();
  });

  /* ── Повноцінний кінематографічний сценарій ─────────────────────────────── */
  function run() {
    startGrain();
    if (CFG.sound) sound = createSound();

    var master = global.buildPreloaderTimeline(root, Object.assign({
      schedule: CFG.schedule,
      cue: onCue,
      onComplete: outro   // ФАЗА 8 стартує, коли логотип «відпочив»
    }, CFG.timeline || {}));

    attachParallax();
    global.TMPreloader.timeline = master;   // доступ для тонкого налаштування/діагностики
    master.play();
  }

  /* ── Щадний режим: показати логотип, коротко потримати, м'яко прибрати ───── */
  function runReduced() {
    // clip-path уже знято через CSS @media; лишається лише прибрати оверлей.
    gsap.timeline({ onComplete: function () { finish(false); } })
      .to({}, { duration: 0.35 })
      .to(root, { opacity: 0, duration: 0.6, ease: 'power2.out' });
  }

  /* ── ФАЗА 8 ─ логотип стає логотипом сайту (ручний FLIP у шапку) ─────────── */
  function outro() {
    var logo = root.querySelector('.tm-pre__logo');
    var target = doc.querySelector('.brand-white .logo-light');

    var fade = [
      root.querySelector('.tm-pre__ambient'),
      root.querySelector('.tm-pre__grain'),
      root.querySelector('.tm-pre__vignette'),
      root.querySelector('.tm-pre__glow')
    ].filter(Boolean);
    var panels = root.querySelectorAll('.tm-pre__panel');

    var out = gsap.timeline({ onComplete: function () { finish(false); } });

    // Тло-плівка м'яко тане, відкриваючи сайт під нею.
    out.to(root, { backgroundColor: 'rgba(10,10,11,0)', duration: 0.75, ease: 'power2.inOut' }, 0);
    out.to(fade, { opacity: 0, duration: 0.55, ease: 'power2.out' }, 0);
    out.to(panels, { opacity: 0, x: -30, duration: 0.6, ease: 'power3.in', stagger: 0.05 }, 0);

    // Морф логотипа в позицію логотипа шапки. Той самий файл (logo-light) →
    // піксель-в-піксель збіг, тож зникнення оверлея непомітне.
    if (target && isVisible(target)) {
      var a = logo.getBoundingClientRect();
      var b = target.getBoundingClientRect();
      var scale = b.width / a.width || 1;
      var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
      var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      out.to(logo, {
        x: dx, y: dy, scale: scale, duration: 0.95,
        ease: (global.PRE_TIMELINE_EASE && global.PRE_TIMELINE_EASE.flip) || 'expo.out'
      }, 0);
      if (sound) sound.cue('flip');
    } else {
      // Немає шапки — просто елегантно зменшуємо і розчиняємо (без хардкату).
      out.to(logo, { scale: 0.92, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.1);
    }
  }

  /* ── Звукові маркери фаз ────────────────────────────────────────────────── */
  function onCue(name) { if (sound) sound.cue(name); }

  /* ── Завершення / прибирання ────────────────────────────────────────────── */
  function finish(force) {
    if (cleaned) return;
    var wait = Math.max(0, CFG.minShow - (now() - startedAt));
    if (wait > 0 && !force) { setTimeout(function () { finish(force); }, wait); return; }
    hideInstant();
  }

  function hideInstant() {
    if (cleaned) return;
    cleaned = true;
    clearTimeout(failTimer);
    stopGrain();
    detachParallax();
    unlock();
    root.classList.add('is-done');
    if (gsap) { gsap.set(root, { display: 'none' }); }
    else { root.style.display = 'none'; }
    try { if (CFG.once) sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
    if (typeof CFG.onDone === 'function') { try { CFG.onDone(); } catch (e) {} }
    global.dispatchEvent(new CustomEvent('tm:preloader:done'));
  }

  function unlock() { HTML.classList.remove('tm-pre-lock'); }

  /* ── Готовність: логотип задекодовано + шрифти, з дедлайном maxWait ──────── */
  function whenReady(cb) {
    var done = false;
    var call = function () { if (!done) { done = true; cb(); } };
    var deadline = setTimeout(call, CFG.maxWait);

    var jobs = [];
    var img = root.querySelector('.tm-pre__layer--icon');
    if (img) {
      if (img.decode) { jobs.push(img.decode().catch(function () {})); }
      else if (!img.complete) {
        jobs.push(new Promise(function (r) { img.addEventListener('load', r); img.addEventListener('error', r); }));
      }
    }
    if (doc.fonts && doc.fonts.ready) { jobs.push(doc.fonts.ready.catch(function () {})); }

    Promise.all(jobs).then(function () { clearTimeout(deadline); call(); });
  }

  /* ── Плівкове зерно (легке, на маленькому буфері, розтягнуте CSS-ом) ─────── */
  function startGrain() {
    var canvas = root.querySelector('.tm-pre__grain');
    if (!canvas || reduced) return;
    var ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;
    var S = 160;
    canvas.width = S; canvas.height = S;
    var img = ctx.createImageData(S, S);
    var buf = img.data;
    var frame = 0, seed = 1, raf = 0;
    // Детермінований PRNG — без Math.random (він недоступний у деяких контекстах).
    function rnd() { seed = (seed * 1664525 + 1013904223) & 0x7fffffff; return seed / 0x7fffffff; }
    function tick() {
      if (cleaned) return;
      if ((frame++ & 1) === 0) {            // ~30fps зерна достатньо
        for (var i = 0; i < buf.length; i += 4) {
          var v = (rnd() * 255) | 0;
          buf[i] = buf[i + 1] = buf[i + 2] = v;
          buf[i + 3] = 26;
        }
        ctx.putImageData(img, 0, 0);
      }
      raf = global.requestAnimationFrame(tick);
    }
    raf = global.requestAnimationFrame(tick);
    grain = { stop: function () { global.cancelAnimationFrame(raf); } };
  }
  function stopGrain() { if (grain) { grain.stop(); grain = null; } }

  /* ── Ледь відчутний параллакс глибини під час спокою ────────────────────── */
  var moveHandler = null, qStage = null, qPanels = null;
  function attachParallax() {
    if (reduced || !gsap.quickTo) return;
    var stage = root.querySelector('.tm-pre__stage');
    var panels = root.querySelector('.tm-pre__panels');
    if (!stage) return;
    qStage = { x: gsap.quickTo(stage, 'x', { duration: 0.9, ease: 'power3.out' }),
               y: gsap.quickTo(stage, 'y', { duration: 0.9, ease: 'power3.out' }) };
    if (panels) qPanels = { x: gsap.quickTo(panels, 'x', { duration: 1.1, ease: 'power3.out' }),
                            y: gsap.quickTo(panels, 'y', { duration: 1.1, ease: 'power3.out' }) };
    moveHandler = function (e) {
      var nx = (e.clientX / global.innerWidth - 0.5);
      var ny = (e.clientY / global.innerHeight - 0.5);
      qStage.x(nx * 10); qStage.y(ny * 8);
      if (qPanels) { qPanels.x(nx * 26); qPanels.y(ny * 20); }
    };
    global.addEventListener('pointermove', moveHandler, { passive: true });
  }
  function detachParallax() {
    if (moveHandler) { global.removeEventListener('pointermove', moveHandler); moveHandler = null; }
  }

  /* ── Опційний звук: делікатні синтезовані маркери (WebAudio, без файлів) ──
     Автозапуск браузери блокують до жесту — тож звук лишається тихим резервом:
     вмикається лише за CFG.sound=true й після першої взаємодії користувача. */
  function createSound() {
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    var ac = null, unlocked = false, master = null;
    function ensure() {
      if (!ac) { ac = new Ctx(); master = ac.createGain(); master.gain.value = 0.05; master.connect(ac.destination); }
      if (ac.state === 'suspended') ac.resume();
    }
    var resume = function () { unlocked = true; ensure(); };
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      global.addEventListener(ev, resume, { once: true, passive: true });
    });
    function tone(freq, dur, type, vol) {
      if (!unlocked) return; ensure();
      var t = ac.currentTime, osc = ac.createOscillator(), g = ac.createGain();
      osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol || 0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.05);
    }
    return {
      cue: function (name) {
        if (name === 'panel') { tone(70, 0.5, 'sine', 0.6); tone(120, 0.35, 'sine', 0.25); }
        else if (name === 'word') { tone(320, 0.5, 'triangle', 0.18); }
        else if (name === 'sub') { tone(720, 0.6, 'sine', 0.12); }
        else if (name === 'flip') { tone(180, 0.7, 'sine', 0.3); }
      }
    };
  }

  /* ── Утиліти ────────────────────────────────────────────────────────────── */
  function now() { try { return performance.now(); } catch (e) { return 0; } }
  function isVisible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && getComputedStyle(el).display !== 'none';
  }

  /* ── Публічний API ──────────────────────────────────────────────────────── */
  global.TMPreloader = {
    skip: function () { finish(true); },
    config: CFG
  };

})(window, document);
