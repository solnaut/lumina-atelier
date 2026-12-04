function bindDesk() {
  const board = one('[data-desk]');
  if (!board) return;
  const cards = all('[data-instant]', board);
  if (!cards.length) return;
  const controls = all('[data-desk-layout]');
  let spots = [], mode = 'scatter', geometry, z = 1, drag, suppress = false;
  function shape() {
    const width = board.clientWidth;
    if (!width || (geometry && geometry.width === width)) return;
    const previous = geometry;
    const columns = Math.min(5, Math.max(2, Math.floor(width / 183)), cards.length);
    const gap = width < 480 ? 12 : 25;
    const cardWidth = Math.min(245, (width - gap * (columns + 1)) / columns);
    const cardHeight = Math.round(cardWidth * 1.16);
    const height = Math.ceil(cards.length / columns) * (cardHeight + gap * 1.8) + gap * 2;
    geometry = { width, columns, gap, cardWidth, cardHeight, height };
    board.style.setProperty('--card-width', cardWidth + 'px');
    board.style.setProperty('--card-height', cardHeight + 'px');
    board.style.height = height + 'px';
    board.classList.add('positioned');
    if (previous && previous.columns === columns && mode === 'scatter') {
      for (const spot of spots) {
        spot.x = clamp(spot.x * width / previous.width, 2, width - cardWidth - 2);
        spot.y = clamp(spot.y * height / previous.height, 2, height - cardHeight - 2);
      }
      cards.forEach((_,i) => place(i));
    } else arrange();
  }
  function place(i) {
    const card = cards[i], spot = spots[i];
    card.style.setProperty('--x', spot.x + 'px');
    card.style.setProperty('--y', spot.y + 'px');
    card.style.setProperty('--turn', spot.angle + 'deg');
    card.style.zIndex = String(spot.z);
  }
  function arrange() {
    if (!geometry) return;
    const { width, columns, gap, cardWidth, cardHeight, height } = geometry;
    const step = (width - gap * 2 - cardWidth * columns) / Math.max(1, columns - 1) + cardWidth;
    const order = cards.map((_, i) => i);
    if (mode === 'scatter') for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]];
    }
    order.forEach((slot, i) => {
      const jitter = mode === 'scatter' ? (Math.random() - .5) * gap * 1.28 : 0;
      const col = slot % columns, row = Math.floor(slot / columns);
      spots[i] = {
        x: clamp((columns === 1 ? (width - cardWidth) / 2 : gap + col * step) + jitter, 4, width - cardWidth - 4),
        y: clamp(gap * 1.4 + row * (cardHeight + gap * 1.8) - jitter, 4, height - cardHeight - 4),
        angle: mode === 'scatter' ? ((i % 2 ? -1 : 1) * (2.7 + Math.random() * 6)) : 0,
        z: ++z,
      };
      place(i);
    });
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.deskLayout === mode)));
  }
  controls.forEach(button => button.addEventListener('click', () => { mode = button.dataset.deskLayout; arrange(); }));
  const resize = new ResizeObserver(shape);
  resize.observe(board);
  shape();
  for (const [index, card] of cards.entries()) {
    card.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('.instant-zoom') || !spots[index] || drag) return;
      suppress = false;
      drag = { id: event.pointerId, card, index, x: event.clientX, y: event.clientY, start: { ...spots[index] }, moved: false };
    });
    const [front, back] = all('[data-flip]', card);
    for (const flipped of [false,true]) {
      const button = flipped ? back : front;
      button.addEventListener('click', () => {
        const next = !flipped;
        card.classList.toggle('flipped', next);
        front.setAttribute('aria-expanded', String(next));
        front.tabIndex = next ? -1 : 0;
        back.tabIndex = next ? 0 : -1;
        (next ? back : front).focus({ preventScroll:true });
      });
    }
  }
  board.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.card.setPointerCapture(event.pointerId);
      drag.card.classList.add('dragging');
      spots[drag.index].z = ++z;
    }
    const { width, height, cardWidth, cardHeight } = geometry;
    spots[drag.index].x = clamp(drag.start.x + dx, 3, width - cardWidth - 3);
    spots[drag.index].y = clamp(drag.start.y + dy, 3, height - cardHeight - 3);
    place(drag.index);
  });
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    suppress = drag.moved;
    drag.card.classList.remove('dragging');
    drag = null;
    if (suppress) setTimeout(() => { suppress = false; }, 80);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  board.addEventListener('click', event => { if (suppress && event.detail) { event.preventDefault(); event.stopPropagation(); } }, true);
}

function bindGallery() {
  const track = one('[data-gallery]');
  if (!track) return;
  const pieces = all('.gallery-piece', track);
  const steps = all('[data-gallery-step]');
  if (!pieces.length) { steps.forEach(button => { button.disabled = true; }); return; }
  const ambient = one('[data-ambient]'), meter = one('[data-gallery-meter]'), label = one('[data-gallery-current]');
  const padding = () => parseFloat(getComputedStyle(track).paddingLeft);
  const itemX = i => pieces[i].offsetLeft - track.offsetLeft - padding();
  let current = 0, drag, suppress = false, wheelTimer;
  function progress() {
    const max = track.scrollWidth - track.clientWidth;
    const nearest = track.scrollLeft >= max - 3 && max > 3 ? pieces.length - 1 : pieces.reduce((best, _, i) =>
      Math.abs(itemX(i) - track.scrollLeft) < Math.abs(itemX(best) - track.scrollLeft) ? i : best, 0);
    current = nearest;
    ambient.style.backgroundColor = pieces[current].dataset.color;
    meter.style.width = (max > 0 ? Math.max(4, Math.min(1, track.scrollLeft / max) * 100) : 100) + '%';
    label.textContent = pieces[current].dataset.roman;
    steps[0].disabled = current <= 0;
    steps[1].disabled = current >= pieces.length - 1 || max <= 1;
  }
  function move(direction) {
    const target = clamp(current + direction, 0, pieces.length - 1);
    track.scrollTo({ left:itemX(target), behavior:smooth });
  }
  track.addEventListener('scroll', progress, { passive:true });
  new ResizeObserver(progress).observe(track);
  steps.forEach(button => button.addEventListener('click', () => move(Number(button.dataset.galleryStep))));
  track.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  track.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const max = track.scrollWidth - track.clientWidth;
    if (event.deltaY < 0 ? track.scrollLeft <= 0 : track.scrollLeft >= max - 1) return;
    event.preventDefault();
    track.classList.add('scrolling');
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? track.clientWidth : 1;
    track.scrollLeft += event.deltaY * units;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => track.classList.remove('scrolling'), 160);
  }, { passive:false });
  track.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.pointerType === 'touch') return;
    suppress = false; drag = { id:event.pointerId, x:event.clientX, start:track.scrollLeft, moved:false };
  });
  track.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const shift = drag.x - event.clientX;
    if (!drag.moved && Math.abs(shift) < 5) return;
    if (!drag.moved) { track.setPointerCapture(event.pointerId); track.classList.add('dragging'); drag.moved = true; }
    track.scrollLeft = drag.start + shift;
  });
  const release = event => {
    if (!drag || drag.id !== event.pointerId) return;
    suppress = drag.moved; drag = null; track.classList.remove('dragging');
    if (suppress) setTimeout(() => { suppress = false; }, 80);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  track.addEventListener('click', event => {
    if (suppress && event.detail) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  progress();
}

function bindOrbit() {
  const orbit = one('[data-orbit]');
  if (!orbit) return;
  const stage = one('.orbit-stage', orbit), cards = all('[data-orbit-card]', orbit), copies = all('[data-orbit-copy]'), auto = one('[data-orbit-auto]');
  const nav = all('[data-orbit-step]', orbit);
  if (cards.length < 2) { nav.forEach(button => { button.disabled = true; }); auto.disabled = true; }
  if (!cards.length) return;
  let index = 0, timer, drag, suppress = false, time = -Infinity;
  function render(offset = 0) {
    cards.forEach((card, i) => {
      let dx = i - index;
      if (dx > cards.length / 2) dx -= cards.length;
      if (dx < -cards.length / 2) dx += cards.length;
      const order = clamp(dx + offset, -5, 5), distance = Math.abs(order);
      card.style.setProperty('--order', String(order));
      card.style.setProperty('--depth', (-distance * 155) + 'px');
      card.style.setProperty('--turn', clamp(order * -43, -65, 65) + 'deg');
      card.style.setProperty('--alpha', distance > 4 ? '0' : String(Math.max(.07, 1 - distance * .24)));
      card.style.setProperty('--layer', String(Math.round(100 - distance * 16)));
      card.style.pointerEvents = distance > 4 ? 'none' : 'auto';
      card.setAttribute('aria-current', String(i === index));
      one('button',card).tabIndex = i === index ? 0 : -1;
      copies[i].hidden = i !== index;
    });
    one('[data-orbit-number]',orbit).textContent = String(index + 1).padStart(2, '0');
  }
  function step(direction) { index = wrap(index + direction, cards.length); render(); }
  nav.forEach(button => button.addEventListener('click', () => step(Number(button.dataset.orbitStep))));
  orbit.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault(); step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  orbit.addEventListener('wheel', event => {
    if (cards.length < 2 || event.ctrlKey) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(delta) < 3) return;
    event.preventDefault();
    if (performance.now() - time < 420) return;
    time = performance.now(); step(delta > 0 ? 1 : -1);
  }, { passive:false });
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || cards.length < 2) return;
    suppress = false; drag = { id:event.pointerId, start:event.clientX, y:event.clientY, shift:0, moved:false };
  });
  stage.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    drag.shift = event.clientX - drag.start;
    if (!drag.moved && (Math.abs(drag.shift) < 7 || Math.abs(drag.shift) < Math.abs(event.clientY - drag.y))) return;
    if (!drag.moved) { drag.moved = true; stage.setPointerCapture(event.pointerId); stage.classList.add('grabbing'); }
    render(clamp(drag.shift / (stage.clientWidth * .3), -1, 1));
  });
  const swipe = event => {
    if (!drag || drag.id !== event.pointerId) return;
    const { moved, shift } = drag;
    suppress = moved; drag = null; stage.classList.remove('grabbing');
    if (moved) setTimeout(() => { suppress = false; }, 100);
    if (moved && event.type === 'pointerup' && Math.abs(shift) >= 28) step(shift < 0 ? 1 : -1);
    else render();
  };
  window.addEventListener('pointerup', swipe);
  window.addEventListener('pointercancel', swipe);
  stage.addEventListener('click', event => {
    const card = event.target.closest('[data-orbit-card]');
    if (!card) return;
    if (suppress || card !== cards[index]) {
      event.preventDefault(); event.stopPropagation();
      if (!suppress) { index = cards.indexOf(card); render(); }
    }
  }, true);
  auto.addEventListener('click', () => {
    if (timer) { clearInterval(timer); timer = null; }
    else timer = setInterval(() => { if (!drag && !document.hidden && !one('[data-viewer]').open) step(1); }, 3400);
    auto.setAttribute('aria-pressed', String(Boolean(timer)));
    one('span',auto).textContent = timer ? '暂停影院巡展' : '自动影院巡展';
  });
  window.addEventListener('pagehide', () => clearInterval(timer), { once:true });
  render();
}
