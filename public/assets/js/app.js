'use strict';

function initTheme() {
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');
  const control = document.querySelector('.theme-control');
  const choices = [...document.querySelectorAll('[data-theme-choice]')];
  function apply(preference, save = false) {
    const dark = preference === 'dark' || (preference === 'system' && media.matches);
    root.dataset.themePreference = preference;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.bsTheme = root.dataset.theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor.content = dark ? (themeColor.dataset.dark || '#202521') : '#fcfaf5';
    choices.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === preference)));
    control.querySelector('summary i').className = `fa-solid fa-${dark ? 'moon' : 'sun'}`;
    if (save) {
      try { localStorage.setItem('avt-theme', preference); } catch { /* Theme still works for this page. */ }
    }
  }
  apply(root.dataset.themePreference || 'light');
  choices.forEach(button => button.addEventListener('click', () => {
    apply(button.dataset.themeChoice, true);
    control.open = false;
    control.querySelector('summary').focus();
  }));
  media.addEventListener('change', () => {
    if (root.dataset.themePreference === 'system') apply('system');
  });
  document.addEventListener('click', event => {
    if (!control.contains(event.target)) control.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && control.open) {
      control.open = false;
      control.querySelector('summary').focus();
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === 'avt-theme') apply(['light', 'dark', 'system'].includes(event.newValue) ? event.newValue : 'light');
  });
}

function initNavigation() {
  const menu = document.querySelector('#mobile-menu');
  const toggle = document.querySelector('.menu-toggle');
  menu.addEventListener('shown.bs.offcanvas', () => toggle.setAttribute('aria-expanded', 'true'));
  menu.addEventListener('hidden.bs.offcanvas', () => toggle.setAttribute('aria-expanded', 'false'));
  // Close the mobile dialog when rotating into the desktop navigation breakpoint.
  matchMedia(`(min-width: ${menu.dataset.desktopWidth}px)`).addEventListener('change', event => {
    if (event.matches) window.bootstrap?.Offcanvas.getInstance(menu)?.hide();
  });
}

function initBackTop() {
  const link = document.querySelector('.back-top');
  if (!link) return;
  function syncVisibility() {
    const atTop = window.scrollY <= 0;
    if (link.hidden !== atTop) link.hidden = atTop;
  }
  syncVisibility();
  window.addEventListener('scroll', syncVisibility, { passive: true });
  window.addEventListener('pageshow', syncVisibility);
}

const normalizeText = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');

function initNotes() {
  const listing = document.querySelector('[data-notes-list]');
  if (!listing) return;
  const form = listing.querySelector('[data-filter-form]');
  const search = form.elements.q;
  const category = form.elements.categoria;
  const sort = form.elements.orden;
  const grid = listing.querySelector('[data-note-grid]');
  const cards = [...grid.querySelectorAll('[data-note]')];
  const pills = [...listing.querySelectorAll('[data-category-choice]')];
  const loadMore = listing.querySelector('[data-load-more]');
  const batchSize = 6;
  let limit = batchSize;
  const params = new URLSearchParams(location.search);
  search.value = (params.get('q') || '').slice(0, 200);
  if ([...category.options].some(o => o.value === params.get('categoria'))) category.value = params.get('categoria');
  if ([...sort.options].some(o => o.value === params.get('orden'))) sort.value = params.get('orden');
  const collator = new Intl.Collator('es-AR', { sensitivity: 'base', numeric: true });
  function render(updateURL = true) {
    const query = normalizeText(search.value.trim());
    const filtered = cards.filter(card => (category.value === 'Todas' || card.dataset.category === category.value) && normalizeText(card.dataset.search).includes(query));
    filtered.sort((a, b) => {
      if (sort.value === 'az') return collator.compare(a.dataset.title, b.dataset.title);
      if (sort.value === 'za') return collator.compare(b.dataset.title, a.dataset.title);
      return sort.value === 'oldest' ? a.dataset.date.localeCompare(b.dataset.date) : b.dataset.date.localeCompare(a.dataset.date);
    });
    cards.forEach(card => { card.hidden = true; });
    filtered.forEach((card, index) => { card.hidden = index >= limit; grid.append(card); });
    pills.forEach(pill => pill.setAttribute('aria-pressed', String(pill.dataset.categoryChoice === category.value)));
    const visible = Math.min(limit, filtered.length);
    listing.querySelector('[data-results-count]').textContent = `${visible} de ${filtered.length} ${filtered.length === 1 ? 'nota' : 'notas'}`;
    listing.querySelector('[data-empty]').hidden = filtered.length !== 0;
    loadMore.hidden = visible >= filtered.length;
    if (updateURL) {
      const next = new URL(location.href);
      ['q', 'categoria', 'orden'].forEach(key => next.searchParams.delete(key));
      if (search.value.trim()) next.searchParams.set('q', search.value.trim());
      if (category.value !== 'Todas') next.searchParams.set('categoria', category.value);
      if (sort.selectedIndex !== 0) next.searchParams.set('orden', sort.value);
      history.replaceState(null, '', next);
    }
  }
  const resetLimit = () => { limit = batchSize; render(); };
  let searchTimer;
  search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(resetLimit, 120); });
  category.addEventListener('change', resetLimit);
  sort.addEventListener('change', resetLimit);
  form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(searchTimer); resetLimit(); });
  pills.forEach(pill => pill.addEventListener('click', () => { category.value = pill.dataset.categoryChoice; resetLimit(); }));
  loadMore.addEventListener('click', () => {
    const oldVisible = new Set(cards.filter(card => !card.hidden));
    limit += batchSize;
    render();
    const firstNew = [...grid.children].find(card => !card.hidden && !oldVisible.has(card));
    firstNew?.querySelector('a')?.focus({ preventScroll: true });
  });
  listing.querySelector('[data-reset-filters]').addEventListener('click', () => {
    search.value = ''; category.value = 'Todas'; sort.selectedIndex = 0; resetLimit(); search.focus();
  });
  render(false);
}

function initEvents() {
  const listing = document.querySelector('[data-events-list]');
  const featured = document.querySelectorAll('[data-event-day]');
  if (!listing && !featured.length) return;
  // ISO calendar day in Argentina, independent of the visitor's time zone.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  featured.forEach(label => {
    label.textContent = label.dataset.eventDay < today ? 'Evento pasado' :
      label.dataset.eventDay === today ? 'Evento de hoy' : 'Próximo evento';
  });
  if (!listing) return;
  const cards = [...listing.querySelectorAll('[data-event]')];
  const controls = [...listing.querySelectorAll('[data-event-period]')];
  function render(period) {
    let count = 0;
    cards.forEach(card => {
      const past = Boolean(card.dataset.date) && card.dataset.date < today;
      card.hidden = period === 'past' ? !past : past;
      if (!card.hidden) count++;
    });
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.eventPeriod === period)));
    const empty = listing.querySelector('[data-event-empty]');
    empty.hidden = count > 0;
    empty.querySelector('h2').textContent = period === 'past' ? 'No hay eventos anteriores publicados.' : 'No hay próximos eventos publicados.';
    listing.querySelector('[data-event-count]').textContent = `${count} ${count === 1 ? 'evento' : 'eventos'} · ${period === 'past' ? 'Archivo' : 'Agenda'}`;
  }
  controls.forEach(button => button.addEventListener('click', () => render(button.dataset.eventPeriod)));
  render('upcoming');
}

function initContact() {
  document.querySelectorAll('[data-contact-form]').forEach(form => {
    // Read the attribute: the hidden field named "action" shadows form.action.
    const endpoint = new URL(form.getAttribute('action'), document.baseURI).href;
    const status = form.querySelector('.form-status');
    const button = form.querySelector('[type="submit"]');
    const buttonHTML = button.innerHTML;
    const params = new URLSearchParams(location.search);
    if ([...form.elements.reason.options].some(o => o.value === params.get('motivo'))) form.elements.reason.value = params.get('motivo');
    if (params.get('evento')) form.elements.message.value = `Quisiera consultar sobre: ${params.get('evento').slice(0, 200)}.\n`;
    let preparing;
    let readyAt = 0;
    const feedback = (message, state) => { status.textContent = message; status.dataset.state = state; };
    async function post(data) {
      const response = await fetch(endpoint, { method: 'POST', body: data, credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      let result;
      try { result = await response.json(); } catch { throw new Error('No pudimos conectar con el formulario. Probá nuevamente más tarde.'); }
      if (!response.ok || !result.ok) {
        if (result.fields) Object.keys(result.fields).forEach(name => form.elements.namedItem(name)?.setAttribute('aria-invalid', 'true'));
        if (result.code === 'token') form.elements.token.value = '';
        throw new Error(result.message || 'Ocurrió un error. Volvé a intentarlo más tarde.');
      }
      return result;
    }
    function prepare() {
      if (form.elements.token.value) return Promise.resolve();
      if (preparing) return preparing;
      preparing = post(new URLSearchParams({ action: 'prepare' })).then(result => {
        form.elements.token.value = result.token;
        readyAt = Date.now() + result.minimumWait * 1000;
      }).finally(() => { preparing = null; });
      return preparing;
    }
    // Prepare only when the user reaches or focuses the form, avoiding idle sessions.
    form.addEventListener('focusin', () => { prepare().catch(() => {}); }, { once: true });
    form.addEventListener('input', event => event.target.removeAttribute('aria-invalid'));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled || !form.reportValidity()) return;
      button.disabled = true;
      button.textContent = 'Enviando…';
      feedback('Enviando tu mensaje…', 'loading');
      try {
        await prepare();
        if (readyAt > Date.now()) await new Promise(resolve => setTimeout(resolve, readyAt - Date.now()));
        const result = await post(new FormData(form));
        form.reset();
        form.elements.token.value = '';
        feedback(result.message, 'success');
      } catch (error) {
        feedback(error.name === 'TimeoutError' || error.name === 'TypeError' ? 'Ocurrió un error de conexión. Revisá tu conexión y volvé a intentarlo.' : error.message, 'error');
      } finally {
        button.disabled = false;
        button.innerHTML = buttonHTML;
      }
    });
  });
}

function initSharing() {
  const button = document.querySelector('[data-share]');
  if (!button) return;
  const status = document.querySelector('[data-share-status]');
  button.addEventListener('click', async () => {
    const shareURL = new URL(location.href); shareURL.hash = '';
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url: shareURL.href });
        status.textContent = 'Contenido compartido.';
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareURL.href);
        status.textContent = 'Enlace copiado. Ya podés compartirlo.';
      } else {
        status.textContent = `Copiá este enlace para compartir: ${shareURL.href}`;
      }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = `Podés copiar el enlace desde la barra del navegador: ${shareURL.href}`;
    }
  });
}

initTheme();
initNavigation();
initBackTop();
initNotes();
initEvents();
initContact();
initSharing();
