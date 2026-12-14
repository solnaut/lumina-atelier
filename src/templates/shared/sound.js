function soundController(initial, embedded, volume = .65, label) {
  const button = document.querySelector('[data-audio-toggle]');
  const status = document.querySelector('[data-audio-status]');
  const sceneButtons = [...document.querySelectorAll('[data-sound-scene]')];
  const vinyl = [...document.querySelectorAll('[data-vinyl],[data-vinyl-arm],[data-eq]')];
  const vinylButton = document.querySelector('[data-vinyl-toggle]');
  let selected = initial, playing = false, context, mix, timer, noise, player, generation = 0;
  const labels = { box: '轻柔八音盒', piano: '午后钢琴琶音', sea: '海浪微风', campus: '毕业晚风钟声', local: '本地音乐', off: '背景音乐' };
  if (label && initial !== 'off') labels[initial] = label;
  const update = () => {
    if (button) {
      button.setAttribute('aria-pressed', String(playing));
      button.setAttribute('aria-label', (playing ? '暂停' : '播放') + (labels[selected] || '背景音乐'));
    }
    vinyl.forEach(el => el.classList.toggle('playing', playing));
    vinylButton?.setAttribute('aria-pressed', String(playing));
    if (vinylButton) vinylButton.textContent = selected === 'off'
      ? (playing ? '停止转盘' : '无声转盘') : (playing ? '暂停播放' : '开始播放');
    sceneButtons.forEach(el => el.setAttribute('aria-pressed', String(playing && el.dataset.soundScene === selected)));
  };
  const showError = message => {
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  };
  function stop() {
    generation++;
    playing = false;
    player?.pause();
    clearInterval(timer);
    const previous = mix;
    if (previous && context) {
      previous.gain.cancelScheduledValues(context.currentTime);
      previous.gain.setTargetAtTime(0, context.currentTime, .055);
      const source = noise;
      setTimeout(() => { source?.stop(); previous.disconnect(); }, 390);
      mix = null; noise = null;
    }
    update();
  }
  function wave() {
    const length = context.sampleRate * 6;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let sample = 0;
    for (let i = 0; i < length; i++) {
      sample = (sample + (Math.random() * 2 - 1) * .044) / 1.043;
      const phase = i / length;
      const swell = .24 + .65 * Math.sin(Math.PI * phase) ** 2 + .05 * Math.sin(phase * Math.PI * 6);
      data[i] = sample * swell * Math.min(1, phase * 25, (1 - phase) * 25);
    }
    noise = context.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 940; filter.Q.value = .31;
    noise.connect(filter).connect(mix); noise.start();
  }
  function melody(style) {
    const patterns = style === 'campus'
      ? [[48,67,64,72,76,72,67,64],[45,64,69,72,76,72,69,64],[41,60,65,69,72,69,65,60],[43,62,67,71,74,71,67,62]]
      : style === 'box'
      ? [[72,79,76,79,81,79,76,74],[71,79,74,79,78,76,74,71],[69,76,72,76,79,76,72,74],[67,74,71,74,76,74,71,null]]
      : [[48,55,60,64,67,64,60,55],[45,52,57,60,64,60,57,52],[41,48,53,57,60,57,53,48],[43,50,55,59,62,59,55,50]];
    const output = mix;
    const step = style === 'campus' ? .46 : style === 'box' ? .42 : .36;
    let next = context.currentTime + .07, index = 0;
    function note(midi, at, volume, duration) {
      const partials = style === 'campus' ? [[1,1],[2,.25],[3,.1],[4.16,.07]]
        : style === 'box' ? [[1,1],[2,.21],[3.01,.06]] : [[1,1],[2,.31],[3,.13],[4,.04]];
      for (const [ratio, strength] of partials) {
        const tone = context.createOscillator();
        const envelope = context.createGain();
        tone.frequency.value = 440 * 2 ** ((midi - 69) / 12) * ratio;
        envelope.gain.setValueAtTime(.0001, at);
        envelope.gain.exponentialRampToValueAtTime(volume * strength, at + .024);
        envelope.gain.exponentialRampToValueAtTime(.0001, at + duration / (1 + (ratio - 1) * .21));
        tone.connect(envelope).connect(output);
        tone.start(at); tone.stop(at + duration + .04);
      }
    }
    function tick() {
      if (next < context.currentTime - 1) next = context.currentTime + .06;
      while (next < context.currentTime + .16) {
        const sequence = patterns[Math.floor(index / 8) % patterns.length];
        const midi = sequence[index % 8];
        if (midi !== null) note(midi, next, index % 8 === 0 ? .14 : .095, style === 'box' ? 1.95 : 1.6);
        if (style === 'piano' && index % 8 === 0) note(midi + 24, next + .055, .035, 2.1);
        if (style === 'campus' && index % 16 === 4) note(midi + 12, next + .09, .05, 2.7);
        next += step + (index % 2 ? .013 : -.013); index++;
      }
    }
    tick(); timer = setInterval(tick, 80);
  }
  async function play(scene) {
    stop(); showError('');
    selected = scene;
    const token = generation;
    playing = true; update();
    if (scene === 'off') return; // The silent turntable is purely visual.
    try {
      if (scene === initial && embedded) {
        player ??= new Audio(embedded);
        player.loop = true;
        player.volume = volume;
        await player.play();
      } else {
        const AudioEngine = window.AudioContext || window.webkitAudioContext;
        if (!AudioEngine) throw new Error('audio');
        context ??= new AudioEngine();
        if (context.state !== 'running') await context.resume();
        if (token !== generation) return;
        mix = context.createGain();
        mix.gain.setValueAtTime(0, context.currentTime);
        mix.gain.linearRampToValueAtTime(volume * (scene === 'sea' ? .86 : 1), context.currentTime + 1.1);
        mix.connect(context.destination);
        if (scene === 'sea') wave();
        else melody(scene);
      }
    } catch {
      if (token === generation) { stop(); showError('这段音频无法播放，请试试其他声景。'); }
    }
  }
  button?.addEventListener('click', () => playing ? stop() : play(selected));
  vinylButton?.addEventListener('click', () => playing ? stop() : play(selected));
  sceneButtons.forEach(el => el.addEventListener('click', () =>
    playing && selected === el.dataset.soundScene ? stop() : play(el.dataset.soundScene)));
  window.addEventListener('message', event => {
    if (window.parent !== window && event.source === window.parent && event.data === 'lumina:stop-background') stop();
  });
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  update();
}
