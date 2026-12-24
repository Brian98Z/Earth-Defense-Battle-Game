// Local media playback also works from file://, where fetching tracks into Web Audio is restricted.
const radio = (() => {
  const el = (id) => document.getElementById(id);
  const voice = el('radioVoice');
  const speech = el('voiceVolume');
  const effects = el('effectVolume');
  const music = el('musicVolume');
  const tracks = [el('defenseMusic'), el('invasionMusic'), el('finaleMusic')];
  const titles = { defense: '守卫军 · 最后防线', invasion: '入侵军 · 暗轨潜袭', finale: '大结局 · 迎向黎明' };
  let activeTrack, fadeFrame;
  const sliders = [speech, effects, music];
  function score(name) {
    if (activeTrack === el('finaleMusic') && name !== 'finale') {
      activeTrack.pause();
      activeTrack.volume = 0;
      activeTrack.currentTime = 0;
    }
    activeTrack = el(name + 'Music');
    el('scoreTitle').textContent = titles[name];
    fade();
  }
  function fade() {
    cancelAnimationFrame(fadeFrame);
    const silence = muted || !enabled || document.hidden || !music.valueAsNumber;
    for (const track of tracks) {
      if (silence) {
        track.pause();
        track.volume = 0;
      } else if (track === activeTrack && track.paused) {
        track.volume = 0;
        track.play().catch((error) => {
          if (error.name !== 'AbortError') el('audioNotice').textContent = '请点击页面开启音乐';
        });
      }
    }
    if (silence) return;
    const level = (music.valueAsNumber / 100) * (speaking ? 0.4 : 1);
    const from = tracks.map((track) => track.volume);
    const switching = tracks.some((track) => track !== activeTrack && track.volume > 0.001);
    const duration = switching ? 480 : speaking ? 90 : 360;
    const start = performance.now();
    function step(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / duration));
      tracks.forEach((track, i) => {
        track.volume = from[i] * (1 - progress) + (track === activeTrack ? level * progress : 0);
        if (progress === 1 && track !== activeTrack) track.pause();
      });
      if (progress < 1) fadeFrame = requestAnimationFrame(step);
    }
    fadeFrame = requestAnimationFrame(step);
  }
  const mute = el('muteAudio');
  const panel = el('soundPanel');
  const toggle = el('soundButton');
  let context, bus, noise;
  let enabled = false,
    muted = false,
    speaking = false;
  let story,
    current,
    pending,
    priority = 0,
    scene = 0;
  const storageKey = 'earth-defense-sound';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) [speech.value, effects.value, music.value, muted] = JSON.parse(saved);
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
  }

  function mix() {
    voice.volume = speech.valueAsNumber / 100;
    voice.muted = muted || !speech.valueAsNumber;
    fade();
    if (!bus) return;
    const duck = speaking && !voice.muted ? 10 ** (-8 / 20) : 1;
    bus.gain.setTargetAtTime(
      muted ? 0 : (effects.valueAsNumber / 100) * duck,
      context.currentTime,
      speaking || muted ? 0.012 : 0.09,
    );
  }
  function settings(save) {
    mix();
    for (const slider of sliders) el(slider.id + 'Label').value = slider.value + '%';
    mute.textContent = muted ? '恢复声音' : '全部静音';
    mute.setAttribute('aria-pressed', muted);
    toggle.classList.toggle('silent', muted || sliders.every((s) => !s.valueAsNumber));
    if (!save) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify([speech.value, effects.value, music.value, muted]));
    } catch (error) {
      if (!['SecurityError', 'QuotaExceededError'].includes(error.name)) throw error;
    }
  }
  const brief = document.querySelector('.chapter-brief');
  let briefTimer;
  let retryBrief = false;
  function hideBrief() {
    clearTimeout(briefTimer);
    if (!brief.closest('#ending')) brief.hidden = true;
    retryBrief = false;
  }
  function autoHideBrief() {
    clearTimeout(briefTimer);
    brief.hidden = true;
    retryBrief = false;
  }
  function showBrief(id) {
    hideBrief();
    brief.hidden = false;
    if (brief.closest('#ending')) {
      const start = performance.now();
      // Before the first gesture or while muted, use the local recording's duration.
      briefTimer = setTimeout(autoHideBrief, 15000);
      if (enabled && !voice.muted && !document.hidden) return;
      voice.preload = 'metadata';
      voice.onloadedmetadata = () => {
        voice.onloadedmetadata = null;
        clearTimeout(briefTimer);
        briefTimer = setTimeout(autoHideBrief, voice.duration * 1000 - (performance.now() - start));
      };
      voice.src = `generated/voice/${id}.mp3`;
    }
  }
  function stop() {
    pending = null;
    current = null;
    priority = 0;
    speaking = false;
    voice.pause();
    mix();
  }
  function finishVoice() {
    const wasBrief = current?.startsWith('brief');
    const next = pending;
    stop();
    // Chapter briefings hold the save / enter-battle buttons; only the ending
    // epilogue auto-hides when its voice finishes.
    if (wasBrief && brief.closest('#ending')) autoHideBrief();
    if (next) say(next.id, next.rank, next.action);
  }
  // Never overlap voices or interrupt a chapter with routine combat chatter.
  function say(id, rank = 1, action = '') {
    if ((!enabled && !id.startsWith('brief')) || voice.muted || document.hidden) return;
    const key = `${id}:${action}`;
    if (current && rank < 4) {
      if (key !== current && rank >= 2 && (!pending || rank >= pending.rank)) pending = { id, rank, action };
      return;
    }
    if (rank === 4) stop();
    voice.onloadedmetadata = null;
    if (id.startsWith('brief')) {
      clearTimeout(briefTimer);
      retryBrief = false;
      brief.hidden = false;
    }
    current = key;
    priority = rank;
    voice.src = `generated/voice/${id}.mp3`;
    voice.play().catch((error) => {
      if (error.name === 'AbortError' || current !== key) return;
      stop();
      if (id.startsWith('brief')) {
        showBrief(id);
        retryBrief = error.name === 'NotAllowedError';
        return;
      }
      el('audioNotice').textContent =
        error.name === 'NotAllowedError' ? '点「重听剧情」开启配音' : '无法播放配音，请检查本地音频文件';
    });
  }
  voice.onplaying = () => {
    speaking = true;
    mix();
  };
  voice.onended = finishVoice;
  function activate() {
    if (!context && window.AudioContext) {
      context = new AudioContext();
      bus = context.createGain();
      bus.gain.value = 0;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 10;
      bus.connect(limiter).connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      mix();
    }
    if (context?.state === 'suspended') context.resume();
    if (!enabled) {
      enabled = true;
      fade();
      if (!story.startsWith('brief')) announce(story, scene);
    }
    if (retryBrief) say(story, 4);
  }
  // Each short envelope releases its node at the end. Noise provides impacts and terrain textures.
  function sound(key) {
    if (!bus || !effects.valueAsNumber || muted || document.hidden) return;
    const t = context.currentTime;
    const variation = 0.97 + Math.random() * 0.06;
    function note(start, end, length, level, delay = 0, type = 'sine') {
      const at = t + delay;
      const env = context.createGain();
      const source = type === 'noise' ? context.createBufferSource() : context.createOscillator();
      if (type === 'noise') {
        source.buffer = noise;
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(start, at);
        filter.frequency.exponentialRampToValueAtTime(end, at + length);
        source.connect(filter).connect(env);
      } else {
        source.type = type;
        source.frequency.setValueAtTime(start * variation, at);
        source.frequency.exponentialRampToValueAtTime(end * variation, at + length);
        source.connect(env);
      }
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(level, at + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, at + length);
      env.connect(bus);
      source.start(at);
      source.stop(at + length);
    }
    const sweep = (a, b, d, v, delay = 0) => note(a, b, d, v, delay, 'noise');
    function chord(notes, interval = 0.095) {
      notes.forEach((pitch, i) => note(pitch, pitch, 0.43, 0.145, i * interval, 'triangle'));
    }
    switch (key) {
      case 'scene': {
        const pitch = [260, 440, 680, 990, 540, 135, 340, 840, 190][scene];
        sweep(pitch * 2, pitch, 0.94, 0.25);
        note(pitch, pitch * 1.5, 0.75, 0.07, 0.12);
        break;
      }
      case 'select':
        note(630, 860, 0.095, 0.095);
        break;
      case 'map':
        note(430, 520, 0.12, 0.08);
        break;
      case 'aim':
        chord([680, 880], 0.055);
        break;
      case 'error':
        note(260, 170, 0.17, 0.14, 0, 'triangle');
        break;
      case 'foot':
        sweep(1200, 180, 0.15, 0.37);
        sweep(940, 165, 0.17, 0.35, 0.14);
        break;
      case 'track':
        for (let i = 0; i < 4; i++) note(145, 62, 0.16, 0.19, i * 0.077, 'triangle');
        break;
      case 'fly':
        sweep(800, 2200, 0.41, 0.28);
        note(320, 120, 0.48, 0.11);
        break;
      case 'saucer':
        note(290, 840, 0.41, 0.1);
        note(850, 220, 0.43, 0.09, 0.21);
        break;
      case 'burst':
        for (let i = 0; i < 3; i++) {
          sweep(4400, 620, 0.1, 0.39, i * 0.072);
          note(215, 84, 0.11, 0.17, i * 0.072);
        }
        break;
      case 'mortar':
        note(170, 56, 0.32, 0.23);
        sweep(1050, 230, 0.23, 0.44);
        note(1260, 410, 0.39, 0.08, 0.13);
        break;
      case 'rockets':
        for (const delay of [0, 0.055]) {
          sweep(470, 3200, 0.34, 0.29, delay);
          note(230, 730, 0.32, 0.08, delay, 'triangle');
        }
        break;
      case 'impact':
        sweep(2900, 210, 0.24, 0.44);
        note(180, 55, 0.19, 0.2);
        note(1380, 970, 0.115, 0.065, 0.015);
        break;
      case 'shot':
        sweep(3900, 420, 0.18, 0.5);
        note(260, 68, 0.21, 0.23);
        break;
      case 'cannon':
        sweep(1900, 140, 0.5, 0.55);
        note(155, 42, 0.62, 0.32);
        break;
      case 'rail':
        note(300, 1380, 0.21, 0.12);
        note(1150, 68, 0.37, 0.2, 0.15, 'triangle');
        break;
      case 'enemy':
        note(890, 160, 0.23, 0.16, 0.16, 'triangle');
        sweep(1550, 120, 0.26, 0.3, 0.28);
        break;
      case 'blast':
        sweep(1100, 100, 0.75, 0.48);
        note(138, 42, 0.57, 0.25);
        break;
      case 'heal':
        chord([523, 659, 784]);
        break;
      case 'reload':
        sweep(4000, 1700, 0.12, 0.34);
        sweep(2100, 3400, 0.14, 0.3, 0.16);
        break;
      case 'turn':
        chord([330, 440], 0.07);
        break;
      case 'alert':
        chord([494, 370, 494]);
        break;
      case 'beacon':
        chord([440, 660, 880]);
        break;
      case 'airdrop':
        chord([587, 740, 880, 1175], 0.09);
        break;
      case 'loss':
        chord([330, 247, 165], 0.18);
        break;
      case 'victory':
        chord([392, 494, 587, 784], 0.14);
        break;
      case 'defeat':
        chord([294, 247, 196, 147], 0.24);
        break;
    }
  }
  function announce(id, index) {
    story = id;
    scene = index;
    stop();
    voice.onloadedmetadata = null;
    hideBrief();
    if (id.startsWith('brief') && (voice.muted || document.hidden)) {
      showBrief(id);
      return;
    }
    if (!enabled) {
      if (id.startsWith('brief')) say(id, 4);
      return;
    }
    if (id === 'defeat') sound('defeat');
    else if (activeTrack === el('finaleMusic')) sound('victory');
    else sound('scene');
    say(id, 4);
    if (!id.startsWith('brief')) {
      briefTimer = setTimeout(autoHideBrief, 15000);
      if (enabled && !voice.muted && !document.hidden) {
        voice.onloadedmetadata = () => {
          voice.onloadedmetadata = null;
          clearTimeout(briefTimer);
          briefTimer = setTimeout(autoHideBrief, Math.max(1000, voice.duration * 1000));
        };
        if (voice.readyState >= 1) voice.onloadedmetadata();
      }
    }
  }
  function unitCue(unit, action, effect) {
    sound(effect);
    const enemy = unit.team === 'blue';
    const role = enemy ? 'alien' : unit.className;
    const dedicated = enemy || action === 'recover' || (role === 'medic' && action !== 'select');
    const id = dedicated ? `${role}-${action}` : role;
    // Keep narration intact. Replace stale acknowledgements with the latest order.
    if (priority === 4) {
      if (!enemy && action !== 'select') say(id, 2, action);
      return;
    }
    if (current) {
      if (enemy && !current.startsWith('alien-') && priority >= 2) return;
      if (current === `${id}:${action}`) return;
      stop();
    }
    say(id, action === 'select' ? 1 : 2, action);
  }
  function cue(effect, id, rank) {
    sound(effect);
    if (id) say(id, rank);
  }
  // Kill confirmation uses the attacker's own voice line, so male-squad kills
  // report in a male voice and female-squad kills report in a female voice.
  const femaleVoices = new Set(['vanguard', 'armor', 'medic', 'wing']);
  function killCue(unit) {
    sound('blast');
    if (!unit || unit.team !== 'red') return;
    const role = unit.className;
    say(role, 2, 'kill');
  }
  function openPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', open);
  }
  toggle.onclick = () => openPanel(panel.hidden);
  el('soundClose').onclick = () => {
    openPanel(false);
    toggle.focus();
  };
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('#soundMenu')) openPanel(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      openPanel(false);
      toggle.focus();
    }
  });
  for (const type of ['click', 'keydown', 'pointerup']) document.addEventListener(type, activate, true);
  document.addEventListener('visibilitychange', () => {
    fade();
    if (document.hidden) {
      if (priority === 4) {
        voice.pause();
        clearTimeout(briefTimer);
      } else stop();
      context?.suspend();
    } else if (enabled) {
      activate();
      if (current?.startsWith('brief')) {
        const remaining = voice.duration ? (voice.duration - voice.currentTime) * 1000 : 15000;
        clearTimeout(briefTimer);
        briefTimer = setTimeout(autoHideBrief, Math.max(1000, remaining));
      }
      if (current && voice.paused) voice.play().catch(stop);
    }
  });
  mute.onclick = () => {
    muted = !muted;
    settings(true);
    if (muted) stop();
    else sound('select');
  };
  for (const slider of sliders)
    slider.oninput = () => {
      settings(true);
      if (voice.muted) stop();
    };
  effects.onchange = () => sound('turn');
  el('repeatVoice').onclick = () => {
    muted = false;
    if (!speech.valueAsNumber) speech.value = 90;
    settings(true);
    el('audioNotice').textContent = '';
    say(story, 4);
  };
  el('stopVoice').onclick = stop;
  settings(false);
  return {
    cue,
    unitCue,
    killCue,
    endEnemyVoice() {
      if (current?.startsWith('alien-')) stop();
    },
    sound,
    say,
    announce,
    score,
    get effectGain() {
      return bus?.gain.value;
    },
  };
})();
