/* ============================================================================
   ТМ «Потолочник» — Preloader / Timeline.js
   ----------------------------------------------------------------------------
   Модульна побудова GSAP-таймлайну прелоадера. Тут ЛИШЕ хореографія — жодного
   створення DOM чи очікування завантаження (це робить Preloader.js).

   Кожна фаза — окрема функція buildX(), що повертає власний під-таймлайн.
   Майстер-таймлайн розкладає їх за АБСОЛЮТНИМ розкладом (SCHEDULE). Абсолютні
   позиції в GSAP однозначні — жодних сюрпризів із мітками; фази природно
   перекриваються, бо їхні вікна накладаються. Хочеш інший ритм — рухай числа
   у SCHEDULE; хочеш прибрати фазу — не додавай її піддерево.

   Глобально:
     window.PRE_TIMELINE_DEFAULTS      — усі тривалості/easing
     window.PRE_TIMELINE_SCHEDULE      — абсолютні старти фаз (с)
     window.buildPreloaderTimeline(root, opts) → gsap.timeline (paused)
   ============================================================================ */
(function (global) {
  'use strict';

  /* Преміальні easing-и. Жодного bounce/elastic — важкий старт, довге м'яке
     гальмування. «Інженерний» рух. */
  var EASE = {
    reveal: 'expo.out',    // проявлення матеріалу світлом
    panel:  'power4.out',  // важкі панелі з інерцією
    settle: 'power3.out',
    inOut:  'power2.inOut',
    flip:   customFlip()   // морф у шапку сайту
  };

  // Кінематографічна крива для морфа, якщо є плагін CustomEase; інакше expo.out.
  function customFlip() {
    try {
      if (global.gsap && global.CustomEase && global.CustomEase.create) {
        return global.CustomEase.create('preFlip', '0.16, 1, 0.3, 1');
      }
    } catch (e) {}
    return 'expo.out';
  }

  /* Внутрішні тривалості кожної фази (секунди). */
  var DEFAULTS = {
    ambientIn:    0.9,
    ambientDrift: 3.4,
    iconReveal:   1.10,
    iconLight:    1.15,
    panelIn:      1.15,
    panelStagger: 0.14,
    panelRest:    0.90,
    wordReveal:   1.15,
    wordDeblur:   1.00,
    wordLight:    1.20,
    subReveal:    0.90,
    subGlow:      0.80,
    hold:         0.40
  };

  /* Абсолютний розклад стартів фаз на майстер-таймлайні (секунди).
     Вікна фаз навмисно перекриваються — рух злитий, не покроковий. */
  var SCHEDULE = {
    ambient: 0.00,
    icon:    0.45,
    panels:  1.05,
    word:    1.75,
    sub:     2.95,
    hold:    3.95
  };

  function q(root, sel) { return root.querySelector(sel); }
  function tl(vars) { return global.gsap.timeline(vars); }

  /* ── ФАЗА 1 ─ тепле амбієнтне світло (дихає крізь увесь інтро) ──────────── */
  function buildAtmosphere(root, o) {
    var t = tl();
    var amb = q(root, '.tm-pre__ambient');
    t.to(amb, { opacity: 1, duration: o.ambientIn, ease: EASE.inOut }, 0);
    t.fromTo(amb, { xPercent: -6 },
      { xPercent: 3, duration: o.ambientDrift, ease: 'sine.inOut' }, 0);
    return t;
  }

  /* ── ФАЗА 2 ─ світло їде зліва направо і відкриває ЗНАК ─────────────────── */
  function buildIcon(root, o, cue) {
    var t = tl({ onStart: cue });
    var layer = q(root, '.tm-pre__layer--icon');
    var light = q(root, '.tm-pre__light--icon');

    t.fromTo(light, { xPercent: -60, opacity: 0 },
      { xPercent: 60, opacity: 1, duration: o.iconLight * 0.55, ease: 'sine.out' }, 0)
     .to(light, { opacity: 0, duration: o.iconLight * 0.45, ease: 'sine.in' }, o.iconLight * 0.5);

    t.to(layer, { clipPath: 'inset(0 ' + o.icon_r + ' 0 0)',
      duration: o.iconReveal, ease: EASE.reveal }, 0.12);
    return t;
  }

  /* ── ФАЗА 3 ─ важкі графітові панелі в'їжджають з інерцією ──────────────── */
  function buildPanels(root, o, cue) {
    var t = tl({ onStart: cue });
    var panels = root.querySelectorAll('.tm-pre__panel');

    t.fromTo(panels,
      { xPercent: -140, yPercent: 10, rotate: -4, opacity: 0 },
      { xPercent: 0, yPercent: 0, rotate: 0, opacity: 0.55,
        duration: o.panelIn, ease: EASE.panel, stagger: o.panelStagger }, 0);

    // Осідають у тиху фонову глибину — не сперечаються з логотипом.
    t.to(panels, { opacity: 0.18, duration: o.panelRest, ease: EASE.settle,
      stagger: o.panelStagger * 0.5 }, o.panelIn * 0.8);
    return t;
  }

  /* ── ФАЗИ 4–5 ─ слово ПОТОЛОЧНИК проступає з-під світла (шліфований метал) ─ */
  function buildWord(root, o, cue) {
    var t = tl({ onStart: cue });
    var layer = q(root, '.tm-pre__layer--word');
    var light = q(root, '.tm-pre__light--word');

    t.to(layer, { clipPath: 'inset(0 0 ' + o.word_b + ' ' + o.word_l + ')',
      duration: o.wordReveal, ease: EASE.reveal }, 0)
     .to(layer, { filter: 'blur(0px)', duration: o.wordDeblur, ease: EASE.settle }, 0.05);

    t.fromTo(light, { xPercent: -70, opacity: 0 },
      { xPercent: 70, opacity: 0.9, duration: o.wordLight * 0.6, ease: 'sine.out' }, 0)
     .to(light, { opacity: 0, duration: o.wordLight * 0.4, ease: 'sine.in' }, o.wordLight * 0.55);
    return t;
  }

  /* ── ФАЗА 6 ─ підпис + м'яке тепле світіння ────────────────────────────── */
  function buildSubtitle(root, o, cue) {
    var t = tl({ onStart: cue });
    var layer = q(root, '.tm-pre__layer--sub');
    var glow  = q(root, '.tm-pre__glow');

    t.to(layer, { clipPath: 'inset(' + o.sub_t + ' 0 0 ' + o.sub_l + ')',
      duration: o.subReveal, ease: EASE.reveal }, 0);

    if (glow) {
      t.fromTo(glow, { opacity: 0 },
        { opacity: 1, duration: o.subGlow * 0.5, ease: 'sine.out' }, 0.1)
       .to(glow, { opacity: 0.35, duration: o.subGlow * 0.5, ease: 'sine.inOut' }, o.subGlow * 0.5);
    }
    return t;
  }

  /* ── ГОЛОВНИЙ КОНСТРУКТОР ───────────────────────────────────────────────── */
  function build(root, opts) {
    var gsap = global.gsap;
    var o = Object.assign({}, DEFAULTS, opts || {});
    var S = Object.assign({}, SCHEDULE, (opts && opts.schedule) || {});
    var cue = typeof o.cue === 'function' ? o.cue : function () {};

    // Геометрію зон беремо з CSS-змінних — щоб clip-path у JS збігався з CSS
    // (єдина точка правди для обрізки логотипа).
    var cs = getComputedStyle(root);
    o.icon_r = (cs.getPropertyValue('--pre-icon-r') || '77%').trim();
    o.word_l = (cs.getPropertyValue('--pre-word-l') || '23%').trim();
    o.word_b = (cs.getPropertyValue('--pre-word-b') || '26%').trim();
    o.sub_l  = (cs.getPropertyValue('--pre-sub-l')  || '23%').trim();
    o.sub_t  = (cs.getPropertyValue('--pre-sub-t')  || '74%').trim();

    var master = gsap.timeline({
      paused: true,
      defaults: { ease: EASE.settle },
      onStart: fire(o, 'onStart'),
      onComplete: fire(o, 'onComplete')
    });

    master
      .add(buildAtmosphere(root, o), S.ambient)
      .add(buildIcon(root, o, function () { cue('light'); }), S.icon)
      .add(buildPanels(root, o, function () { cue('panel'); }), S.panels)
      .add(buildWord(root, o, function () { cue('word'); }), S.word)
      .add(buildSubtitle(root, o, function () { cue('sub'); }), S.sub)
      // Фаза 7 — спокій.
      .to({}, { duration: o.hold }, S.hold);

    return master;
  }

  function fire(o, name) {
    return function () { if (typeof o[name] === 'function') o[name](); };
  }

  global.PRE_TIMELINE_DEFAULTS = DEFAULTS;
  global.PRE_TIMELINE_SCHEDULE = SCHEDULE;
  global.PRE_TIMELINE_EASE = EASE;
  global.buildPreloaderTimeline = build;

})(window);
