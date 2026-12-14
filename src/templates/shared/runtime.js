function mountAlbum(payload) {
  const root = document.getElementById('album');
  if (payload.markup) root.innerHTML = payload.markup;
  for (const image of all('[data-picture]', root)) {
    const photo = payload.photos[Number(image.dataset.picture)];
    if (photo) image.src = photo.src;
  }
  bindPhotoViewer(payload.photos);
  bindScrollers();
  bindSimpleThemes();
  bindDesk();
  bindGallery();
  bindOrbit();
  bindPocket();
  updateCalendar();
  const burst = bindAtmosphere(payload.fx);
  bindTiltCards();
  if (payload.slideshow) bindCinemaShow(payload.photos);
  bindCeremonies(payload.photos, burst);
  soundController(payload.music, payload.audio, payload.musicVolume, payload.musicLabel);
}
function decode64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
async function decryptAlbum(entry, password) {
  const subtle = window.crypto.subtle;
  const seed = await subtle.importKey('raw', new TextEncoder().encode(password), { name:'PBKDF2' }, false, ['deriveKey']);
  const key = await subtle.deriveKey(
    { name:'PBKDF2', salt:decode64(entry.salt), iterations:150000, hash:'SHA-256' }, seed,
    { name:'AES-GCM', length:256 }, false, ['decrypt'],
  );
  const plain = await subtle.decrypt({ name:'AES-GCM', iv:decode64(entry.iv) }, key, decode64(entry.ciphertext));
  return JSON.parse(new TextDecoder().decode(plain));
}
const entry = JSON.parse(document.getElementById('album-data').textContent);
const gate = one('[data-gate]');
if (!gate) mountAlbum(entry);
else {
  const form = one('form',gate), password = one('input',form), feedback = one('output',form), submit = one('button',form);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!/^[0-9]{4,8}$/.test(password.value)) { feedback.textContent = '请输入 4–8 位数字。'; return; }
    if (!window.crypto?.subtle) { feedback.textContent = '当前浏览方式不支持离线解锁。请用支持 Web Crypto 的浏览器直接打开。'; return; }
    submit.disabled = true; feedback.textContent = '正在拆封…';
    let payload;
    try { payload = await decryptAlbum(entry, password.value); }
    catch { feedback.textContent = '密码不匹配，请再试一次。'; }
    finally { submit.disabled = false; }
    if (!payload) { password.select(); return; }
    gate.remove();
    mountAlbum(payload);
    const heading = one('#album h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll:true }); }
  });
}
