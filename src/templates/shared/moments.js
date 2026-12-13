// Shared by all themes. The host photo stays visible until the reader actually asks to play.
function bindMomentCards(viewer, photos, render) {
  const ids = photos.map((p,i) => p.clip ? i : -1).filter(i => i>=0);
  if (!ids.length) return;
  const frame = one('.viewer-frame',viewer), image = one('img',frame);
  const bar = document.createElement('div');
  bar.className = 'moment-bar';
  const play = document.createElement('button'), next = document.createElement('button');
  const status = document.createElement('span');
  status.setAttribute('role','status');
  play.type = next.type = 'button';
  play.setAttribute('data-moment-play',''); next.setAttribute('data-moment-next','');
  next.textContent = '下一段'; next.hidden = ids.length===1;
  bar.append(play,status,next); frame.before(bar);
  const video = document.createElement('video');
  video.controls = true; video.playsInline = true; video.preload = 'none'; video.hidden = true;
  video.setAttribute('aria-label','动态瞬间');
  image.after(video);
  let current = -1, generation = 0;
  function stop() {
    generation++;
    video.onerror = null;
    if (video.hasAttribute('src')) {
      video.pause(); video.removeAttribute('src'); video.removeAttribute('poster'); video.load();
    }
    video.hidden = true; image.hidden = false;
    play.textContent = '播放动态瞬间';
  }
  function show(index) {
    stop(); current = ids.indexOf(index);
    bar.hidden = current<0;
    status.textContent = current<0 ? '' : (current+1)+' / '+ids.length;
  }
  play.addEventListener('click',() => {
    if (!video.hidden) { stop(); return; }
    if (current<0) return;
    const token = ++generation;
    const failed = () => {
      if (generation!==token) return;
      stop(); status.textContent = '本机无法播放，已保留照片。';
    };
    const photo = photos[ids[current]];
    video.muted = true; video.onerror = failed; video.poster = photo.src;
    video.hidden = false; image.hidden = true; play.textContent = '回到照片';
    status.textContent = (current+1)+' / '+ids.length;
    video.src = photo.clip;
    void video.play().catch(failed);
  });
  next.addEventListener('click',() => render(ids[(current+1)%ids.length]));
  video.addEventListener('volumechange',() => {
    if (!video.hidden && !video.muted && video.volume>0) one('[data-audio-toggle][aria-pressed="true"]')?.click();
  });
  viewer.addEventListener('close', stop);
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); });
  window.addEventListener('pagehide',stop);
  return show;
}
