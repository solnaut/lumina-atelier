const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = reduced ? 'instant' : 'smooth';
const wrap = (index, length) => (index + length) % length;
const clamp = (n, minimum, maximum) => Math.max(minimum, Math.min(maximum, n));
const toDate = value => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

function bindPhotoViewer(photos) {
  const viewer = one('[data-viewer]');
  const frame = one('.viewer-frame', viewer);
  const image = one('img', frame);
  const camera = one('[data-view-camera]', viewer);
  const titles = { model: '机型', focal: '焦段', aperture: '光圈', shutter: '快门', iso: 'ISO', note: '备注' };
  let index = 0, origin, swipe;
  function render(number) {
    if (!photos.length) return;
    index = wrap(number, photos.length);
    const photo = photos[index];
    image.src = photo.src;
    image.alt = photo.title || '照片 ' + (index + 1);
    one('[data-view-index]', viewer).textContent = (index + 1) + ' / ' + photos.length;
    one('[data-view-title]', viewer).textContent = image.alt;
    one('[data-view-caption]', viewer).textContent = photo.caption;
    one('[data-view-detail]', viewer).textContent = [photo.date.slice(0, 10).replaceAll('-', '.'), photo.place].filter(Boolean).join(' · ');
    camera.replaceChildren();
    for (const [key, label] of Object.entries(titles)) {
      if (!photo.camera[key]) continue;
      const row = document.createElement('div');
      const term = document.createElement('dt'), value = document.createElement('dd');
      term.textContent = label; value.textContent = photo.camera[key];
      row.append(term, value); camera.append(row);
    }
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-open-photo]');
    if (!trigger || event.defaultPrevented || !photos.length) return;
    origin = trigger;
    render(Number(trigger.dataset.openPhoto));
    if (!viewer.open) viewer.showModal();
  });
  one('[data-view-close]', viewer).addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => origin?.focus({ preventScroll: true }));
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
  for (const control of all('[data-view-step]', viewer)) {
    control.hidden = photos.length < 2;
    control.addEventListener('click', () => render(index + Number(control.dataset.viewStep)));
  }
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); render(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  frame.addEventListener('touchstart', event => { swipe = [event.touches[0].clientX, event.touches[0].clientY]; }, { passive: true });
  frame.addEventListener('touchend', event => {
    if (!swipe) return;
    const x = event.changedTouches[0].clientX - swipe[0], y = event.changedTouches[0].clientY - swipe[1];
    if (Math.abs(x) > 35 && Math.abs(x) > Math.abs(y) * 1.2) render(index + (x > 0 ? -1 : 1));
    swipe = null;
  }, { passive: true });
}

function bindScrollers() {
  const reveal = all('.reveal:not([hidden])');
  if (!reduced && 'IntersectionObserver' in window && reveal.length) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.animate([{ opacity: .52, translate: '0 15px' }, { opacity: 1, translate: '0 0' }], { duration: 600, easing: 'ease-out' });
        observer.unobserve(entry.target);
      }
    }, { threshold: .1 });
    reveal.forEach(element => observer.observe(element));
  }
  const pan = all('.cinema-pan');
  if (pan.length && !reduced) {
    let requested = false;
    const update = () => {
      requested = false;
      for (const element of pan) {
        const { top, height } = element.getBoundingClientRect();
        if (top < innerHeight && top + height > 0) element.style.setProperty('--pan', clamp(29 + 47 * top / innerHeight, 22, 77) + '%');
      }
    };
    addEventListener('scroll', () => { if (!requested) { requested = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
}

function updateCalendar() {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  for (const element of all('[data-calendar]')) {
    const date = toDate(element.dataset.date);
    if (!Number.isFinite(date)) continue;
    const delta = Math.round((today - date) / 86400000);
    element.textContent = String(element.dataset.calendar === 'together' ? Math.max(0, delta) : Math.abs(delta));
    const label = one('[data-date-label]', element.parentElement);
    if (label) label.textContent = delta < 0 ? '距' + label.dataset.dateLabel + '还有' : delta === 0 ? '今天 · ' + label.dataset.dateLabel : label.dataset.dateLabel + '至今';
  }
}

function bindSimpleThemes() {
  const envelope = one('[data-envelope]');
  envelope?.addEventListener('click', () => {
    const letter = one('[data-envelope-letter]');
    letter.hidden = !letter.hidden;
    envelope.setAttribute('aria-expanded', String(!letter.hidden));
    if (!letter.hidden) letter.scrollIntoView({ behavior: smooth, block: 'center' });
  });
  one('[data-curtain-open]')?.addEventListener('click', event => {
    const button = event.currentTarget;
    one('[data-curtain]').classList.add('is-open');
    button.hidden = true;
    const heading = one('.red-title h1');
    heading.tabIndex = -1; heading.focus({ preventScroll: true });
  });
  one('[data-ink-button]')?.addEventListener('click', event => {
    const button = event.currentTarget;
    const gazette = one('[data-gazette]');
    const color = gazette.dataset.ink === 'mono';
    gazette.dataset.ink = color ? 'color' : 'mono';
    button.textContent = color ? '切换油墨黑白' : '切换彩印';
    button.setAttribute('aria-pressed', String(color));
  });
  const film = one('[data-film]');
  if (film) {
    const modes = all('[data-film-mode]'), steps = all('[data-film-step]');
    const step = direction => film.scrollBy({ left: direction * (film.firstElementChild?.offsetWidth || film.clientWidth), behavior: smooth });
    steps.forEach(button => button.addEventListener('click', () => step(Number(button.dataset.filmStep))));
    modes.forEach(button => button.addEventListener('click', () => {
      film.dataset.mode = button.dataset.filmMode;
      modes.forEach(el => el.setAttribute('aria-pressed', String(el === button)));
      steps.forEach(el => { el.disabled = film.dataset.mode === 'sheet'; });
      film.scrollLeft = 0;
    }));
    film.addEventListener('keydown', event => {
      if (film.dataset.mode !== 'strip' || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault(); step(event.key === 'ArrowLeft' ? -1 : 1);
    });
  }
}

function bindPocket() {
  const phone = one('[data-pocket]');
  if (!phone) return;
  const lock = one('[data-phone-lock]',phone), home = one('[data-phone-home]',phone), pane = one('[data-phone-pane]',phone);
  const pages = all('[data-phone-page]',phone), apps = all('[data-phone-app]',phone);
  const unlockButton = one('[data-phone-unlock]',lock), back = one('[data-phone-back]',pane);
  const clocks = all('[data-clock]',phone), today = one('[data-today]',phone);
  let start, previous;
  const tick = () => {
    const now = new Date();
    for (const clock of clocks) clock.textContent = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    today.textContent = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  };
  tick();
  const timer = setInterval(tick, 1000 * 10);
  window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
  const unlock = () => { lock.hidden = true; home.hidden = false; apps[0]?.focus({ preventScroll:true }); };
  unlockButton.addEventListener('click', unlock);
  lock.addEventListener('pointerdown', event => { start = event.clientY; if (event.target === lock) lock.setPointerCapture(event.pointerId); });
  lock.addEventListener('pointerup', event => { if (start - event.clientY > 30) unlock(); start = undefined; });
  lock.addEventListener('pointercancel', () => { start = undefined; });
  apps.forEach(button => button.addEventListener('click', () => {
    previous = button;
    pages.forEach(page => { page.hidden = page.dataset.phonePage !== button.dataset.phoneApp; });
    one('[data-phone-label]',pane).textContent = button.textContent.trim();
    home.hidden = true; pane.hidden = false; pane.scrollTop = 0; back.focus({ preventScroll:true });
  }));
  back.addEventListener('click', () => { pane.hidden = true; home.hidden = false; previous?.focus({ preventScroll:true }); });
}
