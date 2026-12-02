const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/JB48WVMSUW';
// Бот с тестом и гайдом «7 ловушек». Если ссылка сменится, поменять только здесь.
const BOT_LINK = 'https://t.me/Tasya_prohelpbot';

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  $$('[data-bot]').forEach(a => { a.href = BOT_LINK; });
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ===== шапка и мобильное меню ===== */
  const header = $('.header');
  const burger = $('.burger'), mnav = $('#mnav');
  burger?.addEventListener('click', () => {
    const open = burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', open);
    mnav.hidden = !open;
  });
  mnav?.addEventListener('click', e => {
    if (e.target.closest('a')) { burger.setAttribute('aria-expanded', 'false'); mnav.hidden = true; }
  });

  /* ===== «Это про тебя?»: отмечаем, что узнаёшь ===== */
  const list = $('#proList'), out = $('#proOut');
  if (list && out) {
    const btns = $$('button', list);
    const say = n => {
      if (n === 0) return 'Пока ничего не отмечено.';
      if (n <= 2) return `Отмечено: ${n}. Иногда так бывает у всех, но стоит прислушаться к себе.`;
      if (n <= 5) return `Отмечено: ${n}. Похоже, ты давно живёшь через усилие. Об этом можно поговорить на бесплатном знакомстве.`;
      return `Отмечено: ${n} из ${btns.length}. Это не диагноз, а повод остановиться и выбрать себя. Приходи на знакомство, разберёмся вместе.`;
    };
    btns.forEach(b => b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      out.textContent = say(btns.filter(x => x.getAttribute('aria-pressed') === 'true').length);
    }));
  }

  /* ===== СЦЕНА: список «должна» по скроллу превращается в список «хочу» ===== */
  const scene = $('#scene');
  if (scene) {
    const sheet = $('#sheet'), word = $('#sheetWord'), fill = $('#meterFill'), bar = $('#sceneBar');
    const items = $$('#sheetList li');
    const base = items.filter(li => !li.classList.contains('is-new'));
    const fresh = items.filter(li => li.classList.contains('is-new'));
    const crossed = base.filter(li => li.hasAttribute('data-x'));
    const stages = $$('.stage', scene);
    let cur = -1, lastWord = '';

    const draw = () => {
      const r = scene.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
      bar.style.transform = `scaleX(${p.toFixed(4)})`;

      // 1. пункты добавляются
      const shown = Math.ceil(clamp(p / .24) * base.length);
      base.forEach((li, i) => li.classList.toggle('in', i < Math.max(1, shown)));

      // 2. всё держу в голове
      sheet.classList.toggle('busy', !reduce && p >= .28 && p < .5);

      // 3. пересмотр: подписи и зачёркивания
      sheet.classList.toggle('tags', p >= .5);
      const nx = Math.ceil(clamp((p - .54) / .16) * crossed.length);
      crossed.forEach((li, i) => li.classList.toggle('x', i < nx));

      // 4. место для себя
      const want = p >= .76;
      const w = want ? 'хочу' : 'должна';
      if (w !== lastWord) { lastWord = w; word.textContent = w; word.classList.toggle('is-want', want); }
      const nf = Math.ceil(clamp((p - .8) / .12) * fresh.length);
      fresh.forEach((li, i) => li.classList.toggle('in', i < nf));

      // шкала сил
      let e;
      if (p < .28) e = lerp(82, 30, p / .28);
      else if (p < .5) e = lerp(30, 12, (p - .28) / .22);
      else if (p < .76) e = lerp(12, 38, (p - .5) / .26);
      else e = lerp(38, 62, clamp((p - .76) / .18));
      fill.style.height = e.toFixed(1) + '%';
      fill.classList.toggle('low', e < 25);

      let idx = 0;
      stages.forEach((s, i) => { if (p >= parseFloat(s.dataset.from)) idx = i; });
      if (idx !== cur) { cur = idx; stages.forEach((s, i) => s.classList.toggle('is-on', i === idx)); }
    };
    let tk = false;
    const onScroll = () => {
      header?.classList.toggle('is-scrolled', scrollY > 8);
      if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; draw(); }); }
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    draw();
  }

  /* ===== якоря с учётом шапки ===== */
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const href = a.getAttribute('href');
      if (href === '#' || href.length < 2) return;
      const target = href === '#top' ? document.body : $(href);
      if (!target) return;
      e.preventDefault();
      const top = href === '#top' ? 0 : target.getBoundingClientRect().top + scrollY - 70;
      scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* ===== FORM -> CLOUDFLARE WORKER -> TELEGRAM ===== */
  const form = $('#leadForm');
  const msg = $('#formMsg');
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const orig = btn.textContent;
    const fd = new FormData(form);
    const payload = {};
    fd.forEach((v, k) => { payload[k] = v; });
    if (payload._gotcha) return;
    msg.classList.remove('err');
    if (!String(payload.name || '').trim() || !String(payload.contact || '').trim()) { msg.textContent = 'Заполни имя и контакт для связи'; msg.classList.add('err'); return; }
    if (!payload.consent) { msg.textContent = 'Нужно согласие на обработку персональных данных'; msg.classList.add('err'); return; }
    delete payload.consent;
    delete payload._gotcha;
    payload.source = 'Анастасия Кондратьева, психолог - лендинг';
    btn.disabled = true;
    btn.textContent = 'Отправляем...';
    try {
      const resp = await fetch(LEAD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      btn.textContent = 'Заявка отправлена';
      msg.textContent = 'Спасибо! Я напишу тебе, и мы договоримся о времени знакомства.';
      form.reset();
    } catch (err) {
      console.warn(err);
      btn.textContent = 'Не отправилось';
      msg.textContent = 'Заявка не отправилась. Попробуй ещё раз или напиши мне в Telegram @anastasiyakondratyeva.';
      msg.classList.add('err');
    } finally {
      setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 3000);
    }
  });
})();
