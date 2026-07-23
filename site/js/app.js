/* ==========================================================================
   ТМ «Потолочник» — логіка сайту.
   Весь змінний контент береться з window.TM_CONFIG (js/config.js).
   Webflow-скрипти лишаються підключеними заради w-nav (мобільне меню);
   акордеон, квіз, фільтри та відгуки керуються звідси.
   ========================================================================== */
(function () {
  'use strict';

  var C = window.TM_CONFIG;
  if (!C) { console.error('TM_CONFIG не завантажено — перевірте js/config.js'); return; }

  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>';
  function stars(n) { var o = ''; for (var i = 0; i < n; i++) o += STAR; return o; }

  /* --- 1. Підстановка даних із конфігу ---------------------------------- */
  function hydrate() {
    $$('[data-phone-display]').forEach(function (el) { el.textContent = C.contacts.phoneDisplay; });
    $$('[data-phone-link]').forEach(function (el) { el.setAttribute('href', 'tel:' + C.contacts.phoneHref); });
    $$('[data-rating-score]').forEach(function (el) { el.textContent = C.rating.score; });
    $$('[data-rating-count]').forEach(function (el) { el.textContent = C.rating.count; });
    $$('[data-rating-source]').forEach(function (el) { el.textContent = C.rating.source; });
    $$('[data-rating-link]').forEach(function (el) { el.setAttribute('href', C.rating.url); });
    $$('[data-stars]').forEach(function (el) { el.innerHTML = stars(parseInt(el.dataset.stars, 10) || 5); });

    var fb = $('[data-social="facebook"]');
    if (fb) {
      if (C.contacts.facebook && C.contacts.facebook.url) fb.setAttribute('href', C.contacts.facebook.url);
      else { fb.removeAttribute('href'); fb.removeAttribute('target'); fb.style.cursor = 'default'; }
    }
    var ig = $('[data-social="instagram"]');
    if (ig && C.contacts.instagram && C.contacts.instagram.url) ig.setAttribute('href', C.contacts.instagram.url);

    var y = $('#year');
    if (y) y.textContent = new Date().getFullYear();
  }

  /* --- 2. Кейси + фільтри ----------------------------------------------- */
  /* Поля деталей у порядку відображення (ТЗ: формат картки кейсу). */
  var CASE_SPECS = [
    { key: 'objectType', label: 'Тип об’єкта' },
    { key: 'area',       label: 'Площа' },
    { key: 'material',   label: 'Матеріал' },
    { key: 'profile',    label: 'Тип профілю' },
    { key: 'lighting',   label: 'Освітлення' },
    { key: 'duration',   label: 'Тривалість робіт' }
  ];

  function val(v) { return v != null && String(v).trim() !== ''; }

  /* Кейс «детальний», якщо в details є хоч одне заповнене змістове поле. */
  function hasDetails(c) {
    var d = c.details;
    if (!d) return false;
    if (val(d.task) || val(d.solution)) return true;
    if (d.gallery && d.gallery.length) return true;
    return CASE_SPECS.some(function (s) { return val(d[s.key]); });
  }

  /* На мобільному галерея показує по 6 робіт зі сторінковою пагінацією;
     на десктопі — усі відфільтровані картки одразу (пагінація прихована). */
  var CASE_PAGE_SIZE = 6;
  var caseState = { filter: 'all', page: 0 };
  function caseIsMobile() { return window.matchMedia('(max-width: 767px)').matches; }

  function renderCases() {
    var grid = $('#caseGrid'), filters = $('#caseFilters');
    if (!grid) return;

    grid.innerHTML = C.cases.map(function (c, i) {
      var detail = hasDetails(c);
      var tag = detail ? 'button type="button"' : 'figure';
      var close = detail ? 'button' : 'figure';
      return '<' + tag + ' class="case-item' + (c.wide ? ' wide' : '') + (detail ? ' has-detail' : '') +
               '" data-cat="' + esc(c.cat) + '"' + (detail ? ' data-case="' + i + '"' : '') + '>' +
               '<img src="' + esc(c.img) + '" alt="' + esc(c.title) + '" loading="lazy">' +
               '<figcaption class="case-overlay"><strong>' + esc(c.title) + '</strong><span>' + esc(c.tag) +
                 (detail ? '</span><em class="case-more">Детальніше →</em>' : '</span>') +
               '</figcaption>' +
             '</' + close + '>';
    }).join('');

    grid.addEventListener('click', function (e) {
      var card = e.target.closest('.case-item.has-detail');
      if (!card) return;
      openCase(C.cases[parseInt(card.dataset.case, 10)]);
    });

    /* Контейнер пагінації одразу після сітки. */
    var pager = document.createElement('div');
    pager.className = 'case-pager';
    grid.parentNode.insertBefore(pager, grid.nextSibling);
    pager.addEventListener('click', function (e) {
      var b = e.target.closest('.case-page');
      if (!b) return;
      caseState.page = parseInt(b.dataset.page, 10) || 0;
      applyCases();
      var y = grid.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: y, behavior: 'smooth' });
    });

    function applyCases() {
      var cards = $$('.case-item', grid);
      var filtered = cards.filter(function (c) {
        return caseState.filter === 'all' || c.dataset.cat === caseState.filter;
      });
      var mobile = caseIsMobile();
      var pages = Math.max(1, Math.ceil(filtered.length / CASE_PAGE_SIZE));
      if (caseState.page > pages - 1) caseState.page = pages - 1;
      var start = caseState.page * CASE_PAGE_SIZE;

      cards.forEach(function (c) {
        var inFilter = (caseState.filter === 'all' || c.dataset.cat === caseState.filter);
        if (!inFilter) { c.hidden = true; return; }
        if (!mobile) { c.hidden = false; return; }
        var idx = filtered.indexOf(c);
        c.hidden = !(idx >= start && idx < start + CASE_PAGE_SIZE);
      });

      if (mobile && pages > 1) {
        var html = '';
        for (var i = 0; i < pages; i++) {
          html += '<button type="button" class="case-page' + (i === caseState.page ? ' active' : '') +
                  '" data-page="' + i + '" aria-label="Сторінка ' + (i + 1) + '">' + (i + 1) + '</button>';
        }
        pager.innerHTML = html;
        pager.style.display = 'flex';
      } else {
        pager.innerHTML = '';
        pager.style.display = 'none';
      }
    }

    if (filters) {
      filters.innerHTML = C.caseFilters.map(function (f, i) {
        return '<button class="case-filter' + (i === 0 ? ' active' : '') + '" data-filter="' + esc(f.id) + '">' + esc(f.label) + '</button>';
      }).join('');

      filters.addEventListener('click', function (e) {
        var btn = e.target.closest('.case-filter');
        if (!btn) return;
        $$('.case-filter', filters).forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        caseState.filter = btn.dataset.filter;
        caseState.page = 0;
        applyCases();
      });
    }

    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(applyCases, 150); });

    applyCases();
  }

  /* --- Детальне вікно кейсу (ТЗ: повний формат картки) ------------------- */
  var caseModal;

  function buildCaseModal() {
    caseModal = document.createElement('div');
    caseModal.className = 'case-modal';
    caseModal.setAttribute('hidden', '');
    caseModal.innerHTML =
      '<div class="case-modal-backdrop" data-close></div>' +
      '<div class="case-modal-wrap" data-close>' +
        '<div class="case-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="caseModalTitle">' +
          '<button type="button" class="case-modal-close" data-close aria-label="Закрити">×</button>' +
          '<div class="case-modal-body"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(caseModal);
    caseModal.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close')) closeCase();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !caseModal.hasAttribute('hidden')) closeCase();
    });
  }

  function openCase(c) {
    if (!c) return;
    if (!caseModal) buildCaseModal();
    var d = c.details || {};

    var specs = CASE_SPECS.filter(function (s) { return val(d[s.key]); }).map(function (s) {
      return '<div class="case-spec"><dt>' + esc(s.label) + '</dt><dd>' + esc(d[s.key]) + '</dd></div>';
    }).join('');

    var text = '';
    if (val(d.task))     text += '<div class="case-block"><h4>Задача</h4><p>' + esc(d.task) + '</p></div>';
    if (val(d.solution)) text += '<div class="case-block"><h4>Рішення</h4><p>' + esc(d.solution) + '</p></div>';

    var gallery = '';
    if (d.gallery && d.gallery.length) {
      gallery = '<div class="case-gallery">' + d.gallery.map(function (src) {
        return '<img src="' + esc(src) + '" alt="' + esc(c.title) + ' — деталь" loading="lazy">';
      }).join('') + '</div>';
    }

    $('.case-modal-body', caseModal).innerHTML =
      '<div class="case-modal-hero"><img src="' + esc(c.img) + '" alt="' + esc(c.title) + '"></div>' +
      '<div class="case-modal-info">' +
        '<span class="case-modal-tag">' + esc(c.tag) + '</span>' +
        '<h3 id="caseModalTitle">' + esc(c.title) + '</h3>' +
        (specs ? '<dl class="case-specs">' + specs + '</dl>' : '') +
        text +
        gallery +
      '</div>';

    caseModal.removeAttribute('hidden');
    var info = $('.case-modal-info', caseModal);
    if (info) info.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
    $('.case-modal-close', caseModal).focus();
  }

  function closeCase() {
    if (!caseModal) return;
    caseModal.setAttribute('hidden', '');
    document.documentElement.style.overflow = '';
  }

  /* --- 3. Відгуки (Top20) -----------------------------------------------
     Рендеряться лише реальні відгуки з C.reviews. Нічого не генеруємо.
     ---------------------------------------------------------------------- */
  /* Скелет-картки, поки реальних відгуків немає. НЕ вигаданий відгук:
     статус чесно «Очікує на публікацію», текст — пояснення, що відгук ще
     не отримано й не підтверджено клієнтом. Тип клієнта + місто лишаємо
     узагальненими (без імен), щоб показати майбутній вигляд секції. */
  var REVIEW_PENDING = [
    { role: 'Власник квартири',    city: 'Житомир' },
    { role: 'Власник будинку',     city: 'Житомирська область' },
    { role: 'Дизайнер інтер’єру',  city: 'Житомир' },
    { role: 'Замовник ремонту',    city: 'Бердичів' },
    { role: 'Будівельна компанія', city: 'Житомир' },
    { role: 'Власник квартири',    city: 'Коростень' }
  ];

  function reviewCard(o) {
    return '<article class="review-card' + (o.pending ? ' is-pending' : '') + '">' +
             '<div class="review-quote" aria-hidden="true">“</div>' +
             '<div class="review-stars">' + stars(o.score || 5) + '</div>' +
             '<p class="review-text">' + esc(o.text) + '</p>' +
             (o.photo ? '<div class="review-photo"><img src="' + esc(o.photo) + '" alt="Фото з відгуку клієнта" loading="lazy"></div>' : '') +
             '<div class="review-divider" aria-hidden="true"></div>' +
             '<div class="review-foot">' +
               '<div class="review-avatar" style="background:' + reviewColor(o.avatarKey) + '">' + reviewInitial(o.avatarKey) + '</div>' +
               '<div class="review-id">' +
                 '<p class="review-name">' + esc(o.name) + '</p>' +
                 (o.meta ? '<div class="review-role">' + esc(o.meta) + '</div>' : '') +
               '</div>' +
             '</div>' +
           '</article>';
  }

  var ARROW_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

  function renderReviews() {
    var host = $('#reviewGrid');
    if (!host) return;
    var list = (C.reviews || []).slice(0, 6);
    var cards;

    if (!list.length) {
      cards = REVIEW_PENDING.map(function (p) {
        return reviewCard({
          pending:   true,
          score:     5,
          text:      'Відгук очікує на отримання та підтвердження клієнтом.',
          name:      'Очікує на публікацію',
          meta:      p.role + ' · ' + p.city,
          avatarKey: p.role
        });
      });
    } else {
      cards = list.map(function (r) {
        return reviewCard({
          score:     r.score || 5,
          text:      r.text,
          photo:     r.photo,
          name:      r.name,
          meta:      r.date ? r.date + ' · ' + C.rating.source : C.rating.source,
          avatarKey: r.name
        });
      });
    }

    host.innerHTML =
      '<div class="review-viewport"><div class="review-track">' + cards.join('') + '</div></div>' +
      '<div class="review-controls">' +
        '<button type="button" class="review-arrow" data-dir="-1" aria-label="Попередні відгуки">' + ARROW_L + '</button>' +
        '<div class="review-dots"></div>' +
        '<button type="button" class="review-arrow" data-dir="1" aria-label="Наступні відгуки">' + ARROW_R + '</button>' +
      '</div>';

    initReviewCarousel(host);
  }

  /* Каруселька: три картки в ряд (2 на планшеті, 1 на телефоні), зсув по
     сторінках, керування стрілками + крапками. */
  function initReviewCarousel(host) {
    var track = $('.review-track', host);
    var cards = $$('.review-card', track);
    var prev  = $('.review-arrow[data-dir="-1"]', host);
    var next  = $('.review-arrow[data-dir="1"]', host);
    var dotsWrap = $('.review-dots', host);
    if (!track || !cards.length) return;
    var page = 0;

    // Каруселька живе у правій колонці (рейтингова картка — ліворуч, запінена),
    // тож місця вужче: показуємо 2 картки в ряд на десктопі й планшеті, 1 — на телефоні.
    function perView() {
      var w = window.innerWidth;
      if (w <= 767) return 1;
      return 2;
    }
    function pageCount() { return Math.max(1, Math.ceil(cards.length / perView())); }

    function buildDots() {
      var n = pageCount();
      dotsWrap.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'review-dot';
        b.setAttribute('aria-label', 'Сторінка ' + (i + 1));
        (function (idx) { b.addEventListener('click', function () { go(idx); }); })(i);
        dotsWrap.appendChild(b);
      }
    }

    function go(p) {
      var n = pageCount(), pv = perView();
      page = Math.max(0, Math.min(p, n - 1));
      var gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
      var cardW = cards[0].getBoundingClientRect().width;
      track.style.transform = 'translateX(' + (-(page * pv * (cardW + gap))) + 'px)';
      $$('.review-dot', dotsWrap).forEach(function (d, i) { d.classList.toggle('active', i === page); });
      prev.disabled = (page === 0);
      next.disabled = (page === n - 1);
      // одна сторінка — керування ні до чого
      $('.review-controls', host).style.display = (n <= 1) ? 'none' : '';
    }

    prev.addEventListener('click', function () { go(page - 1); });
    next.addEventListener('click', function () { go(page + 1); });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { buildDots(); go(Math.min(page, pageCount() - 1)); }, 150);
    });

    buildDots();
    go(0);
  }

  /* Кольоровий аватар з ініціалом — «гугл-стиль» картки відгуку. */
  var REVIEW_COLORS = ['#1a73e8', '#c5221f', '#188038', '#e37400', '#9334e6', '#12805c', '#a8329f', '#0b8043'];
  function reviewColor(name) {
    var s = 0, str = String(name || '');
    for (var i = 0; i < str.length; i++) s += str.charCodeAt(i);
    return REVIEW_COLORS[s % REVIEW_COLORS.length];
  }
  function reviewInitial(name) {
    var m = String(name || '').trim().charAt(0);
    return esc(m ? m.toUpperCase() : '•');
  }

  /* --- 4. Акордеон (напрями + FAQ) --------------------------------------
     Одна механіка на обидві секції — розмітка шаблонна (.service-accordion-*).
     ---------------------------------------------------------------------- */
  function renderFaq() {
    var host = $('#faqList');
    if (!host) return;

    host.innerHTML = C.faq.map(function (f) {
      return '<div class="service-accordion-wrap">' +
               '<div class="service-accordion-heading">' +
                 '<h3 class="service-accordion-title">' + esc(f.q) + '</h3>' +
                 '<div class="service-accordion-icon-wrap">' +
                   '<span class="faq-plus" aria-hidden="true"></span>' +
                 '</div>' +
               '</div>' +
               '<div class="service-accordion-content">' +
                 '<p class="service-accordion-description">' + esc(f.a) + '</p>' +
               '</div>' +
               '<div class="service-accordion-divider"></div>' +
             '</div>';
    }).join('');

    injectFaqSchema();
  }

  function initAccordions() {
    $$('.bg-service-wrap').forEach(function (group) {
      // початково відкритий елемент (у напрямів це перший)
      var pre = $('.service-accordion-wrap.open', group);
      if (pre) setHeight(pre, true);

      group.addEventListener('click', function (e) {
        var head = e.target.closest('.service-accordion-heading');
        if (!head) return;
        var item = head.parentElement;
        var wasOpen = item.classList.contains('open');

        $$('.service-accordion-wrap.open', group).forEach(function (other) {
          other.classList.remove('open');
          setHeight(other, false);
        });

        if (!wasOpen) { item.classList.add('open'); setHeight(item, true); }
      });
    });

    // висоти залежать від ширини — перераховуємо при ресайзі
    var t;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        $$('.service-accordion-wrap.open').forEach(function (item) { setHeight(item, true); });
      }, 150);
    });
  }

  function setHeight(item, open) {
    var panel = $('.service-accordion-content', item);
    if (!panel) return;
    panel.style.height = open ? panel.firstElementChild.offsetHeight + 'px' : '0px';
  }

  /* Explorer напрямів (блок «Рішення»): клік по напряму змінює праве фото,
     назву й опис. Синхронізується з якорями меню (#fabric-ceilings тощо). */
  function initSolutionExplorer() {
    var list  = $('.dir-list');
    var panel = $('.dir-panel');
    if (!list || !panel) return;
    var tabs  = $$('.dir-tab', list);
    var img   = $('#dirImg'), title = $('#dirTitle'), desc = $('#dirDesc');
    var swapT;

    function activate(tab) {
      if (!tab || tab.classList.contains('is-active')) return;
      tabs.forEach(function (t) { t.classList.remove('is-active'); t.setAttribute('aria-selected', 'false'); });
      tab.classList.add('is-active'); tab.setAttribute('aria-selected', 'true');
      panel.classList.add('is-fading');
      clearTimeout(swapT);
      swapT = setTimeout(function () {
        img.src = tab.getAttribute('data-img');
        img.alt = tab.getAttribute('data-title') + ' — робота ТМ «Потолочник»';
        title.textContent = tab.getAttribute('data-title');
        desc.textContent  = tab.getAttribute('data-desc');
        panel.classList.remove('is-fading');
      }, 180);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { activate(tab); });
    });

    function fromHash() {
      var h = location.hash.replace('#', '');
      if (!h) return;
      var i;
      for (i = 0; i < tabs.length; i++) { if (tabs[i].id === h) { activate(tabs[i]); return; } }
    }
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  /* --- 5. Квіз ----------------------------------------------------------- */
  function initQuiz() {
    var host = $('#quizSteps');
    if (!host) return;

    var steps = C.quiz.steps, total = steps.length + 1, current = 0, answers = {};

    var html = steps.map(function (s, i) {
      return '<div class="quiz-step' + (i === 0 ? ' active' : '') + '" data-step="' + i + '">' +
               '<p class="quiz-question">' + esc(s.question) + '</p>' +
               '<div class="quiz-options">' +
                 s.options.map(function (o) {
                   return '<button type="button" class="quiz-option" data-key="' + esc(s.key) + '" data-value="' + esc(o) + '">' +
                            '<span class="dot" aria-hidden="true"></span>' + esc(o) + '</button>';
                 }).join('') +
               '</div>' +
             '</div>';
    }).join('');

    var cs = C.quiz.contactStep;
    html += '<div class="quiz-step" data-step="' + steps.length + '">' +
              '<p class="quiz-question">' + esc(cs.question) + '</p>' +
              '<div class="quiz-fields">' +
                '<input type="text" id="quiz-name" placeholder="' + esc(cs.nameLabel) + '" autocomplete="name">' +
                '<input type="tel" id="quiz-phone" placeholder="' + esc(cs.phoneLabel) + '" autocomplete="tel" required>' +
                '<p class="quiz-consent">Надсилаючи заявку, ви погоджуєтесь на обробку персональних даних для зв’язку щодо вашого звернення.</p>' +
              '</div>' +
            '</div>';

    host.innerHTML = html;

    var bar = $('#quizBar'), label = $('#quizStepLabel'), pct = $('#quizPercent');
    var back = $('#quizBack'), next = $('#quizNext');
    var form = $('#quizForm'), done = $('#quizDone');

    function stepEl(i) { return $('.quiz-step[data-step="' + i + '"]', host); }

    function refresh() {
      $$('.quiz-step', host).forEach(function (el) { el.classList.remove('active'); });
      stepEl(current).classList.add('active');
      var p = Math.round(((current + 1) / total) * 100);
      bar.style.width = p + '%';
      label.textContent = 'Крок ' + (current + 1) + ' з ' + total;
      pct.textContent = p + '%';
      back.hidden = current === 0;
      next.textContent = current === total - 1 ? 'Отримати розрахунок' : 'Далі';
      validate();
    }

    function validate() {
      if (current === total - 1) {
        var ph = $('#quiz-phone');
        next.disabled = !ph || ph.value.replace(/\D/g, '').length < 9;
      } else {
        next.disabled = !answers[steps[current].key];
      }
    }

    host.addEventListener('click', function (e) {
      var opt = e.target.closest('.quiz-option');
      if (!opt) return;
      $$('.quiz-option', opt.closest('.quiz-options')).forEach(function (b) { b.classList.remove('selected'); });
      opt.classList.add('selected');
      answers[opt.dataset.key] = opt.dataset.value;
      validate();
      if (current < steps.length - 1) setTimeout(function () { current++; refresh(); }, 260);
    });

    host.addEventListener('input', validate);
    back.addEventListener('click', function () { if (current > 0) { current--; refresh(); } });

    next.addEventListener('click', function () {
      if (next.disabled) return;
      if (current < total - 1) { current++; refresh(); return; }
      answers.name  = ($('#quiz-name')  || {}).value || '';
      answers.phone = ($('#quiz-phone') || {}).value || '';
      submitLead('quiz', answers, function () {
        form.hidden = true;
        $('.quiz-progress').hidden = true;
        $('.quiz-head').hidden = true;
        done.classList.add('active');
      });
    });

    refresh();
  }

  /* --- 6. Форма заявки --------------------------------------------------- */
  function initContactForm() {
    var form = $('#contactForm');
    if (!form) return;
    var status = $('#contactStatus');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {
        name:     form.name.value.trim(),
        email:    form.email.value.trim(),
        phone:    form.phone.value.trim(),
        service:  form.service.value,
        location: form.location.value.trim(),
        date:     form.date.value.trim()
      };
      if (data.phone.replace(/\D/g, '').length < 9) {
        status.className = 'form-status err';
        status.textContent = 'Вкажіть, будь ласка, коректний номер телефону.';
        return;
      }
      submitLead('contact-form', data, function (ok) {
        if (ok) {
          status.className = 'form-status ok';
          status.textContent = 'Дякуємо! Заявку прийнято — ми зв’яжемося з вами найближчим часом.';
          form.reset();
        } else {
          status.className = 'form-status err';
          status.textContent = 'Не вдалося надіслати заявку. Зателефонуйте нам: ' + C.contacts.phoneDisplay;
        }
      });
    });
  }

  /* --- 6b. Поп-ап «Розрахувати вартість» --------------------------------
     Усі кнопки «Розрахувати вартість» (href="#quiz") відкривають модалку
     замість прокрутки сторінки — жодного скролу, лише поп-ап. */
  function initCalcModal() {
    var modal = $('#calcModal');
    if (!modal) return;
    var form = $('#calcForm'), status = $('#calcStatus');
    var lastFocus = null;

    function open(e) {
      /* preventDefault прибирає рідний стрибок браузера, а stopImmediatePropagation
         (у capture-фазі, див. нижче) не дає webflow.js плавно проскролити сторінку
         до #quiz — інакше поп-ап відкривається, але сторінку кидає на головний екран. */
      if (e) { e.preventDefault(); e.stopImmediatePropagation(); }
      lastFocus = document.activeElement;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.documentElement.classList.add('modal-open');
      var f = $('#calc-name');
      if (f) setTimeout(function () { f.focus(); }, 40);
    }
    function close() {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('modal-open');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    /* Перехоплюємо всі CTA, що вели на #quiz (у шапці, героях, кейсах,
       перевагах, CTA-плиті) — тепер це тригери поп-апу. */
    $$('a[href="#quiz"]').forEach(function (btn) { btn.addEventListener('click', open, true); });
    $$('[data-modal-close]', modal).forEach(function (el) { el.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && modal.classList.contains('open')) close();
    });

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = {
          name:    form.name.value.trim(),
          phone:   form.phone.value.trim(),
          service: form.service.value
        };
        if (data.phone.replace(/\D/g, '').length < 9) {
          status.className = 'form-status err';
          status.textContent = 'Вкажіть, будь ласка, коректний номер телефону.';
          return;
        }
        submitLead('calc-modal', data, function (ok) {
          if (ok) {
            status.className = 'form-status ok';
            status.textContent = 'Дякуємо! Заявку прийнято — зателефонуємо вам найближчим часом.';
            form.reset();
          } else {
            status.className = 'form-status err';
            status.textContent = 'Не вдалося надіслати заявку. Зателефонуйте нам: ' + C.contacts.phoneDisplay;
          }
        });
      });
    }
  }

  /* --- 7. Відправка заявки -----------------------------------------------
     УВАГА: приймача заявок ще немає. Зараз дані лише логуються в консоль,
     а користувач бачить підтвердження. Перед запуском підставити реальний
     endpoint у LEAD_ENDPOINT — інакше заявки нікуди не надходитимуть.
     ---------------------------------------------------------------------- */
  var LEAD_ENDPOINT = '';   // ← вставити URL обробника заявок

  function submitLead(source, data, cb) {
    var payload = Object.assign({ source: source, page: location.href, ts: new Date().toISOString() }, data);
    if (!LEAD_ENDPOINT) {
      console.warn('[ТМ «Потолочник»] LEAD_ENDPOINT не налаштований. Заявка не надіслана:', payload);
      cb(true);
      return;
    }
    fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { cb(r.ok); })
      .catch(function () { cb(false); });
  }

  /* --- 8. Шапка + поява при скролі --------------------------------------- */
  function initChrome() {
    var header = $('#header');
    if (header) {
      /* Поріг маленький: у спокої шапка стоїть на top:40px усередині блока
         hero, тож при найменшій прокрутці вона має одразу прилипнути до
         верху — інакше видно, як вона «пливе» відносно блока. */
      var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 12); };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    /* Поява при скролі.
       Страховка: якщо IO з якоїсь причини не спрацював, через 2.5 с
       показуємо все примусово. Порожня сторінка гірша за втрачену анімацію. */
    var reveals = $$('.tm-reveal');
    var showAll = function () { reveals.forEach(function (el) { el.classList.add('in'); }); };

    if (!('IntersectionObserver' in window)) { showAll(); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });

    reveals.forEach(function (el) { io.observe(el); });
    setTimeout(function () {
      if (!$('.tm-reveal.in')) {
        console.warn('[ТМ «Потолочник»] IntersectionObserver не спрацював — показуємо контент примусово.');
        showAll();
      }
    }, 2500);
  }

  /* --- 9. Структуровані дані ---------------------------------------------
     aggregateRating свідомо НЕ додається: Google вимагає, щоб оцінки були
     зібрані на самому сайті, а не перенесені зі стороннього агрегатора.
     ---------------------------------------------------------------------- */
  function injectSchema() {
    var sameAs = [];
    if (C.contacts.instagram && C.contacts.instagram.url) sameAs.push(C.contacts.instagram.url);
    if (C.contacts.facebook  && C.contacts.facebook.url)  sameAs.push(C.contacts.facebook.url);
    if (C.rating.url) sameAs.push(C.rating.url);

    add({
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: 'ТМ «Потолочник»',
      alternateName: 'Потолочник',
      description: 'Проєктування, виготовлення та монтаж натяжних і тканинних стель, тканинних стін, тіньових систем та сучасного освітлення.',
      telephone: '+380681715028',
      areaServed: 'Житомир та Житомирська область',
      address: { '@type': 'PostalAddress', addressLocality: 'Житомир', addressRegion: 'Житомирська область', addressCountry: 'UA' },
      url: location.origin + location.pathname,
      image: location.origin + location.pathname.replace(/[^/]*$/, '') + 'images/works/track-4.jpg',
      sameAs: sameAs
    });
  }

  function injectFaqSchema() {
    if (!C.faq || !C.faq.length) return;
    add({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: C.faq.map(function (f) {
        return { '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } };
      })
    });
  }

  function add(obj) {
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  }

  /* --- Запуск ------------------------------------------------------------ */
  function init() {
    hydrate();
    renderCases();
    renderReviews();
    renderFaq();
    initAccordions();
    initSolutionExplorer();
    initQuiz();
    initContactForm();
    initCalcModal();
    initChrome();
    injectSchema();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
