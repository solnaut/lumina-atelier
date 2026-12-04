function bindAtmosphere(style) {
  const canvas = one('[data-fx]');
  const context = canvas?.getContext('2d');
  if (!context) return () => {};
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const palettes = {
    stardust: ['#fffbe8','#d0b9ff','#9dd9ff'],
    petals: ['#f8a6b5','#f4bbcb','#ffe3db'],
    confetti: ['#ffcb63','#ffe4ac','#c78a37','#fcf2d9','#dfaf76'],
    bokeh: ['#ffcf79','#ffc2a1','#f8e5bb'],
  };
  let width, height, frame = 0, last = 0, clock = 0;
  let particles = [], bursts = [];
  const random = (min,max) => min + Math.random() * (max-min);
  function particle(kind, x, y) {
    const flying = x !== undefined;
    const bokeh = kind === 'bokeh';
    const colors = palettes[kind];
    return {
      kind, x: x ?? random(0,width), y: y ?? random(0,height),
      vx: flying ? random(-360,360) : random(-14,14),
      vy: flying ? random(-380,-50) : kind === 'stardust' ? random(-20,-7) : random(10,38),
      size: bokeh ? random(12,48) : kind === 'stardust' ? random(.7,2.8) : random(2.5,6),
      turn: random(-2,2), phase: random(0,Math.PI*2), life: flying ? random(.7,1.45) : 0,
      color: colors[Math.floor(Math.random()*colors.length)],
    };
  }
  function resize() {
    width = innerWidth; height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*ratio); canvas.height = Math.round(height*ratio);
    context.setTransform(ratio,0,0,ratio,0,0);
    const count = style === 'bokeh' ? 14 : clamp(Math.round(width/22),16,55);
    particles = palettes[style] ? Array.from({ length: count }, () => particle(style)) : [];
  }
  function drawParticle(p, dt, flying) {
    p.x += (p.vx + Math.sin(clock + p.phase)*11)*dt;
    p.y += p.vy*dt;
    if (flying) { p.life -= dt; p.vy += 460*dt; }
    else {
      if (p.y > height + 55) p.y = -55;
      if (p.y < -55) p.y = height + 55;
      if (p.x > width + 55) p.x = -55;
      if (p.x < -55) p.x = width + 55;
    }
    context.save();
    context.translate(p.x,p.y);
    context.rotate(p.phase+clock*p.turn);
    context.fillStyle = p.color;
    context.globalAlpha = flying ? clamp(p.life*2,0,.85) : .23+(Math.sin(clock*2+p.phase)+1)*.13;
    const r = p.size;
    if (p.kind === 'bokeh') {
      const glow = context.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0,p.color+'58'); glow.addColorStop(.72,p.color+'28'); glow.addColorStop(1,p.color+'00');
      context.fillStyle = glow;
      context.fillRect(-r,-r,r*2,r*2);
    } else if (p.kind === 'confetti') {
      context.fillRect(-r,-r*.4,r*2,r*.8*Math.cos(clock*4+p.phase));
    } else {
      context.beginPath();
      context.ellipse(0,0,r,p.kind === 'petals' ? r*.54 : r*.7,0,0,Math.PI*2); context.fill();
      if (p.kind === 'stardust' && r > 2) {
        context.fillRect(-r*2.4,-.32,r*4.8,.64);
        context.fillRect(-.32,-r*2.4,.64,r*4.8);
      }
    }
    context.restore();
  }
  function drawAurora() {
    const glow = context.createLinearGradient(0,0,width,height*.55);
    glow.addColorStop(0,'#87f6d200'); glow.addColorStop(.36,'#62ffd154');
    glow.addColorStop(.68,'#9d81ff46'); glow.addColorStop(1,'#82bbff00');
    context.strokeStyle = glow;
    for (let band = 0; band < 8; band++) {
      context.globalAlpha = .06 + band*.025;
      context.lineWidth = 10 + (8-band)*5;
      context.beginPath();
      for (let x = 0; x <= width + 24; x += 24) {
        const y = height*.25 + band*6 + Math.sin(x/width*5+clock*.5+band*.11)*height*.13;
        if (!x) context.moveTo(x,y);
        else context.lineTo(x,y);
      }
      context.stroke();
    }
    context.globalAlpha = 1;
  }
  function tick(now) {
    const dt = last ? Math.min((now-last)/1000,.04) : 0;
    last = now; clock += dt;
    context.clearRect(0,0,width,height);
    if (style === 'aurora') drawAurora();
    for (const p of particles) drawParticle(p,dt,false);
    for (const p of bursts) drawParticle(p,dt,true);
    bursts = bursts.filter(p => p.life > 0);
    if (style === 'none' && !bursts.length) {
      context.clearRect(0,0,width,height);
      canvas.classList.remove('is-bursting');
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame); frame = 0; last = 0;
    if (!document.hidden && !preference.matches && (style !== 'none' || bursts.length)) frame = requestAnimationFrame(tick);
    else { context.clearRect(0,0,width,height); canvas.classList.remove('is-bursting'); }
  }
  resize(); sync();
  addEventListener('resize',resize,{ passive:true });
  document.addEventListener('visibilitychange',sync);
  preference.addEventListener('change',sync);
  return function triggerBurst(x,y,kind = 'stardust') {
    if (preference.matches || document.hidden || !palettes[kind]) return;
    if (style === 'none') { canvas.classList.add('is-bursting'); resize(); }
    bursts = bursts.slice(-95).concat(Array.from({ length: 68 }, () => particle(kind,x,y)));
    if (!frame) { last = 0; frame = requestAnimationFrame(tick); }
  };
}

function bindTiltCards() {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  for (const card of all('[data-tilt]')) {
    const surface = one('[data-tilt-surface]',card) || card;
    const reset = () => {
      for (const key of ['--rx','--ry','--mx','--my','--glare']) surface.style.removeProperty(key);
    };
    card.addEventListener('pointermove', event => {
      if (preference.matches) return;
      const bounds = card.getBoundingClientRect();
      const x = clamp((event.clientX-bounds.left)/bounds.width,0,1);
      const y = clamp((event.clientY-bounds.top)/bounds.height,0,1);
      surface.style.setProperty('--rx', (10-20*y) + 'deg');
      surface.style.setProperty('--ry', (20*x-10) + 'deg');
      surface.style.setProperty('--mx', x*100 + '%');
      surface.style.setProperty('--my', y*100 + '%');
      surface.style.setProperty('--glare', '.67');
    }, { passive:true });
    for (const event of ['pointerleave','pointercancel','lostpointercapture']) card.addEventListener(event,reset);
    card.addEventListener('pointerup',event => { if (event.pointerType !== 'mouse') reset(); });
    preference.addEventListener('change',reset);
  }
}

function bindCinemaShow(photos) {
  const dialog = one('[data-cinema-show]');
  if (!dialog || !photos.length) return;
  const screen = one('[data-cinema-screen]',dialog);
  const opener = one('[data-cinema-open]'), play = one('[data-cinema-play]',dialog);
  const progress = one('[data-cinema-progress]',dialog), tempo = one('[data-cinema-tempo]',dialog);
  let index = 0, elapsed = 0, last = 0, frame = 0, paused = false, camera;
  function render(number) {
    index = wrap(number,photos.length);
    const photo = photos[index];
    const image = new Image();
    image.alt = photo.title || '照片 ' + (index+1);
    if (photo.src) image.src = photo.src;
    while (screen.children.length > 1) screen.firstElementChild.remove();
    const previous = screen.firstElementChild;
    if (previous) previous.setAttribute('aria-hidden','true');
    screen.append(image);
    if (!reduced) {
      image.animate([{ opacity:0 },{ opacity:1 }],{ duration:620, easing:'ease-out' });
      camera = image.animate([{ scale:1, translate:'0 0' },{ scale:1.16, translate:index%2 ? '2% -2%' : '-2% 2%' }],
        { duration:Number(tempo.value), easing:'ease-in-out', fill:'both' });
    }
    one('[data-cinema-index]',dialog).textContent = (index+1) + ' / ' + photos.length;
    one('[data-cinema-title]',dialog).textContent = image.alt;
    one('[data-cinema-detail]',dialog).textContent = [photo.date.slice(0,10).replaceAll('-','.'),photo.place].filter(Boolean).join(' · ');
    one('[data-cinema-caption]',dialog).textContent = photo.caption;
    elapsed = 0; last = 0; progress.value = 0;
    if (paused || document.hidden) camera?.pause();
  }
  function loop(now) {
    if (last) elapsed += now-last;
    last = now;
    progress.value = Math.min(elapsed/Number(tempo.value),1);
    if (progress.value === 1) render(index+1);
    frame = requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(frame); last = 0;
    play.textContent = paused ? '播放' : '暂停';
    if (!dialog.open || paused || document.hidden) camera?.pause();
    else {
      camera?.play();
      frame = requestAnimationFrame(loop);
    }
  }
  function toggle() { paused = !paused; sync(); }
  opener.addEventListener('click', () => {
    dialog.showModal(); paused = false; render(0); sync();
  });
  const close = one('[data-cinema-close]',dialog);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    sync(); screen.replaceChildren(); camera = undefined; opener.focus({ preventScroll:true });
  });
  play.addEventListener('click',toggle);
  tempo.addEventListener('change',() => render(index));
  document.addEventListener('visibilitychange',sync);
  for (const button of all('[data-cinema-step]',dialog)) {
    button.disabled = photos.length < 2;
    button.addEventListener('click',() => render(index+Number(button.dataset.cinemaStep)));
  }
  dialog.addEventListener('keydown',event => {
    if (event.target === tempo) return;
    if (event.code === 'Space') { event.preventDefault(); toggle(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); render(index+(event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
}
