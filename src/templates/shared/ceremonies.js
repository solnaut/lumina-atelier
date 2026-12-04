function burstFrom(burst, button, style) {
  const { left, top, width, height } = button.getBoundingClientRect();
  burst(left+width/2,top+height/2,style);
}

function bindDiploma(burst) {
  const folder = one('[data-diploma-folder]');
  if (!folder) return;
  const opener = one('[data-diploma-open]',folder);
  const portrait = one('[data-diploma-portrait]',folder);
  const message = one('[data-diploma-message]',folder);
  const closer = one('[data-diploma-close]',folder);
  function open(expanded) {
    folder.classList.toggle('is-open',expanded);
    opener.setAttribute('aria-expanded',String(expanded));
    opener.inert = expanded;
    portrait.inert = !expanded;
    message.hidden = !expanded;
    (expanded ? one('[data-stamp-btn]',message) : opener).focus({ preventScroll:true });
  }
  opener.addEventListener('click',() => open(true));
  closer.addEventListener('click',() => open(false));
  one('[data-stamp-btn]',message).addEventListener('click',event => {
    const stamp = one('[data-stamp]',message);
    stamp.classList.remove('stamped');
    void stamp.offsetWidth;
    stamp.classList.add('stamped');
    event.currentTarget.setAttribute('aria-pressed','true');
    event.currentTarget.textContent = '已盖章';
  });
  one('[data-celebrate-btn]',message).addEventListener('click',event => burstFrom(burst,event.currentTarget,'confetti'));
}

function bindCertificate(burst) {
  const certificate = one('[data-certificate]');
  if (!certificate) return;
  const papers = all('[data-cert-paper]',certificate);
  for (const paper of papers) paper.addEventListener('click',() => {
    certificate.dataset.paper = paper.dataset.certPaper;
    for (const button of papers) button.setAttribute('aria-pressed',String(button===paper));
  });
  const seal = one('[data-cert-verify]',certificate);
  seal.addEventListener('click',() => {
    seal.setAttribute('aria-pressed','true');
    one('[data-cert-status]',certificate).textContent = '真迹已核验';
    burstFrom(burst,seal,'stardust');
  });
}

function bindTracks(photos) {
  const deck = one('[data-turntable]');
  if (!deck || !photos.length) return;
  const label = one('.vinyl-label',deck), tracks = all('[data-track-item]'), lyrics = all('[data-track-lyric]');
  let index = 0;
  function select(next) {
    index = wrap(next,photos.length);
    const photo = photos[index];
    if (photo.src) label.src = photo.src;
    else label.removeAttribute('src');
    label.alt = photo.title || '曲目 ' + (index+1);
    tracks.forEach((button,i) => button.setAttribute('aria-pressed',String(i===index)));
    lyrics.forEach((page,i) => { page.hidden = i!==index; });
  }
  for (const button of all('[data-track-step]',deck)) button.addEventListener('click',() => select(index+Number(button.dataset.trackStep)));
  tracks.forEach((button,i) => button.addEventListener('click',() => select(i)));
}

function bindBook() {
  const book = one('[data-book]');
  if (!book) return;
  const stack = one('[data-book-stack]',book);
  const pages = all('[data-book-sheet]',book), dots = all('[data-book-jump]',book);
  const previous = one('[data-book-step="-1"]',book), next = one('[data-book-step="1"]',book);
  const auto = one('[data-book-auto]',book);
  let index = 0, turning, animationTimer, autoTimer, touch, autoplay = false;
  function settleTurn() {
    clearTimeout(animationTimer);
    if (!turning) return;
    turning.classList.remove('turning','backward');
    turning.hidden = true;
    turning = undefined;
  }
  function show(target) {
    if (target === index || target < 0 || target >= pages.length) return;
    settleTurn();
    const old = pages[index];
    const backward = target < index;
    index = target;
    pages[index].hidden = false;
    pages[index].inert = false;
    if (old.contains(document.activeElement)) book.focus({ preventScroll:true });
    old.inert = true;
    if (reduced) old.hidden = true;
    else {
      turning = old;
      old.classList.toggle('backward',backward);
      old.classList.add('turning');
      animationTimer = setTimeout(settleTurn,680);
    }
    previous.disabled = !index; next.disabled = index === pages.length-1;
    one('[data-book-page-num]',book).textContent = String(index+1).padStart(2,'0') + ' / ' + String(pages.length).padStart(2,'0');
    dots.forEach((dot,i) => dot.setAttribute('aria-pressed',String(i===index)));
  }
  function syncAuto() {
    clearInterval(autoTimer);
    auto.setAttribute('aria-pressed',String(autoplay));
    if (autoplay && !document.hidden) autoTimer = setInterval(() => show(wrap(index+1,pages.length)),3600);
  }
  document.addEventListener('visibilitychange',syncAuto);
  addEventListener('pagehide',() => clearInterval(autoTimer),{ once:true });
  auto.addEventListener('click',() => { autoplay = !autoplay; syncAuto(); });
  previous.addEventListener('click',() => show(index-1)); next.addEventListener('click',() => show(index+1));
  dots.forEach((dot,i) => dot.addEventListener('click',() => show(i)));
  book.addEventListener('keydown',event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault(); show(index+(event.key==='ArrowLeft' ? -1 : 1));
  });
  stack.addEventListener('touchstart',event => { touch = event.touches[0]; },{ passive:true });
  stack.addEventListener('touchend',event => {
    if (!touch) return;
    const { clientX, clientY } = event.changedTouches[0], dx = clientX-touch.clientX, dy = clientY-touch.clientY;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy)*1.2) show(index+(dx>0 ? -1 : 1));
    touch = undefined;
  },{ passive:true });
  stack.addEventListener('touchcancel',() => { touch = undefined; },{ passive:true });
}

function bindHolo(burst) {
  const holo = one('[data-holo]');
  if (!holo) return;
  const pack = one('[data-pack]',holo), deck = one('[data-pack-collection]',holo);
  const open = one('[data-pack-rip]',pack), reset = one('[data-pack-reset]',pack);
  const foils = all('[data-holo-foil]',holo), cards = all('[data-holo-card]',holo);
  function flip(card, flipped, focus = false) {
    const front = one('.holo-front',card), back = one('[data-holo-back]',card);
    front.inert = flipped; back.inert = !flipped;
    front.setAttribute('aria-pressed',String(flipped));
    card.classList.toggle('flipped',flipped);
    if (focus) (flipped ? one('[data-holo-flip]',back) : front).focus({ preventScroll:true });
  }
  for (const card of cards) {
    for (const button of all('[data-holo-flip]',card)) button.addEventListener('click',() => flip(card,!card.classList.contains('flipped'),true));
  }
  for (const foil of foils) foil.addEventListener('click',() => {
    holo.dataset.foil = foil.dataset.holoFoil;
    for (const button of foils) button.setAttribute('aria-pressed',String(button===foil));
  });
  open.addEventListener('click',() => {
    burstFrom(burst,open,'stardust');
    pack.classList.add('is-open'); deck.hidden = false; reset.hidden = false; open.hidden = true;
    open.setAttribute('aria-expanded','true'); reset.focus({ preventScroll:true });
  });
  reset.addEventListener('click',() => {
    pack.classList.remove('is-open'); deck.hidden = true; reset.hidden = true; open.hidden = false;
    open.setAttribute('aria-expanded','false'); open.focus({ preventScroll:true });
    for (const card of cards) flip(card,false);
  });
}

function bindCapsule(burst) {
  const chamber = one('[data-capsule]');
  if (!chamber) return;
  const clock = one('[data-capsule-clock]',chamber), clockLabel = one('[data-capsule-clock-label]',clock);
  const cells = all('b',clock);
  const localDate = value => Date.parse(value.length===10 ? value+'T00:00:00' : value);
  const target = localDate(clock.dataset.target), start = localDate(clock.dataset.start);
  let timer;
  function tick() {
    const now = Date.now();
    const future = Number.isFinite(target) && target > now;
    const reference = Number.isFinite(target) ? target : start;
    if (!Number.isFinite(reference)) {
      clockLabel.textContent = '尚未填写封存或启封日期';
      for (const cell of cells) cell.textContent = '—';
      return;
    }
    clockLabel.textContent = future ? '距离启封' : Number.isFinite(target) ? '距约定启封日' : '封存计时';
    const seconds = Math.floor(Math.abs(reference-now)/1000);
    [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
      .forEach((value,i) => { cells[i].textContent = String(value).padStart(2,'0'); });
  }
  function syncClock() {
    clearInterval(timer);
    if (document.hidden) return;
    tick();
    if (Number.isFinite(target) || Number.isFinite(start)) timer = setInterval(tick,1000);
  }
  syncClock();
  document.addEventListener('visibilitychange',syncClock);
  addEventListener('pagehide',() => clearInterval(timer),{ once:true });
  const archive = one('[data-capsule-archive]'), map = one('[data-capsule-map]',archive);
  const stars = all('[data-capsule-star]',map), cards = all('[data-memory]',archive);
  const views = all('[data-capsule-view]',archive);
  const open = one('[data-capsule-open]',chamber);
  open.addEventListener('click',() => {
    if (open.getAttribute('aria-expanded') === 'true') return;
    chamber.classList.add('is-open'); archive.hidden = false; one('[data-capsule-message]',chamber).hidden = false;
    open.setAttribute('aria-expanded','true'); open.textContent = '胶囊已启封';
    burstFrom(burst,open,'stardust');
  });
  for (const view of views) view.addEventListener('click',() => {
    map.hidden = view.dataset.capsuleView !== 'starmap';
    for (const button of views) button.setAttribute('aria-pressed',String(button===view));
  });
  stars.forEach((star,i) => star.addEventListener('click',() => {
    stars.forEach((marker,index) => marker.setAttribute('aria-pressed',String(index===i)));
    cards.forEach((card,index) => card.classList.toggle('is-highlighted',index===i));
    cards[i].tabIndex = -1; cards[i].focus({ preventScroll:true });
    cards[i].scrollIntoView({ behavior:smooth, block:'center' });
  }));
}

function bindCeremonies(photos, burst) {
  bindDiploma(burst);
  bindCertificate(burst);
  bindTracks(photos);
  bindBook();
  bindHolo(burst);
  bindCapsule(burst);
}
