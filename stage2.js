/*
 * Petualangan Kota Blok — Tahap 2 (mini-games multiplayer)
 * Parkour Challenge, Sepak Bola penalti, Festival Mini Games, Emote, Papan Skor.
 * Sinkronisasi memakai node per pemain melalui Firebase features API yang sudah ada.
 * Mode ini berupa mini-game kompetitif 2D dalam panel aktivitas; tidak mengganti arena 3D utama.
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const TASKS = [
    { id: 'jump', label: 'LOMPAT', icon: '⬆️', hint: 'Lompati rintangan' },
    { id: 'dash', label: 'TURBO', icon: '⚡', hint: 'Lewati jalur cepat' },
    { id: 'duck', label: 'MERUNDUK', icon: '⬇️', hint: 'Hindari palang' }
  ];
  const EMOTES = [
    ['👋', 'Halo'], ['😀', 'Senang'], ['👏', 'Hebat'], ['💃', 'Menari'],
    ['🙌', 'Semangat'], ['❤️', 'Hati'], ['👍', 'Setuju'], ['😮', 'Wow']
  ];
  const COLORS = [
    { id: 0, icon: '🟥', name: 'Merah' },
    { id: 1, icon: '🟦', name: 'Biru' },
    { id: 2, icon: '🟨', name: 'Kuning' },
    { id: 3, icon: '🟩', name: 'Hijau' }
  ];

  let bridge = null;
  let unsubscribers = [];
  let currentSession = null;
  let localProgress = null;
  let remoteProgress = {};
  let activeTab = 'parkour';
  let activeFestival = 'tap';
  let timerHandle = null;
  let lastRemoteEmoteAt = {};
  let memoryInput = [];
  let memoryVisibleUntil = 0;
  let lastActionMessage = '';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function setStatus(message, kind) {
    const node = $('kb-s2-status');
    if (!node) return;
    node.textContent = message;
    node.dataset.kind = kind || 'info';
  }

  function connected() {
    return !!(bridge && bridge.connected && bridge.playerId && typeof bridge.publishFeature === 'function');
  }

  function publish(feature, data) {
    if (!connected()) {
      setStatus('Hubungkan ke ruang multiplayer terlebih dahulu.', 'error');
      return Promise.resolve(false);
    }
    return bridge.publishFeature(feature, data).then((ok) => {
      if (!ok) setStatus('Data belum tersinkron. Periksa koneksi dan Firebase Rules.', 'error');
      return ok;
    }).catch((error) => {
      setStatus('Gagal menyimpan aktivitas: ' + (error.message || 'koneksi bermasalah'), 'error');
      return false;
    });
  }

  function createPanel() {
    if ($('kb-stage2-modal')) return;
    const root = $('kb-app-root') || document.body;
    const panel = el('section', 'kb-s2-modal');
    panel.id = 'kb-stage2-modal';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'kb-s2-title');
    panel.innerHTML = `
      <div class="kb-s2-card">
        <header class="kb-s2-header">
          <div><div class="kb-s2-eyebrow">KOTA BLOK • TAHAP 2</div><h2 id="kb-s2-title">🎮 Aktivitas Multiplayer</h2><p id="kb-s2-room-label">Hubungkan ke ruang online untuk bermain.</p></div>
          <button id="kb-s2-close" type="button" class="kb-s2-close" aria-label="Tutup aktivitas">✕</button>
        </header>
        <div class="kb-s2-status" id="kb-s2-status" role="status" aria-live="polite">Belum terhubung ke ruang multiplayer.</div>
        <nav class="kb-s2-tabs" aria-label="Pilihan aktivitas">
          <button type="button" data-s2-tab="parkour">🏃 Parkour</button>
          <button type="button" data-s2-tab="cars">🚗 Balap Mobil</button>
          <button type="button" data-s2-tab="soccer">⚽ Sepak Bola</button>
          <button type="button" data-s2-tab="festival">🎪 Festival</button>
          <button type="button" data-s2-tab="emotes">😀 Emote</button>
          <button type="button" data-s2-tab="scores">🏆 Skor</button>
        </nav>
        <main id="kb-s2-content" class="kb-s2-content"></main>
        <footer class="kb-s2-footer"><span>👥 Maksimal 2 pemain dalam satu ruang.</span><span>Mini-game dimainkan bersama teman online.</span></footer>
      </div>`;
    root.appendChild(panel);
    const emoteToast = el('div', 'kb-s2-emote-toast');
    emoteToast.id = 'kb-s2-emote-toast';
    emoteToast.hidden = true;
    emoteToast.setAttribute('role', 'status');
    root.appendChild(emoteToast);
    $('kb-stage2-open')?.addEventListener('click', openPanel);
    $('kb-s2-close').addEventListener('click', closePanel);
    panel.addEventListener('pointerdown', (event) => { if (event.target === panel) closePanel(); });
    panel.querySelectorAll('[data-s2-tab]').forEach((button) => {
      button.addEventListener('click', () => {
        activeTab = button.dataset.s2Tab;
        render();
      });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !panel.hidden) closePanel();
    });
  }

  function openPanel() {
    const panel = $('kb-stage2-modal');
    if (!panel) return;
    panel.hidden = false;
    render();
  }

  function closePanel() {
    const panel = $('kb-stage2-modal');
    if (panel) panel.hidden = true;
  }

  function attachBridge(nextBridge) {
    detachBridge();
    bridge = nextBridge || null;
    if (!connected()) {
      setStatus('Ruang belum siap. Masuk ke ruang online terlebih dahulu.', 'error');
      render();
      return;
    }
    const roomLabel = $('kb-s2-room-label');
    if (roomLabel) roomLabel.textContent = 'Ruang ' + (global.KotaBlokStage2Bridge ? 'online' : 'Kota Blok') + ' • Slot ' + (bridge.slot || '?');
    setStatus(bridge.slot === 'slot1'
      ? 'Terhubung. Anda adalah Player 1 dan dapat memulai pertandingan.'
      : 'Terhubung. Tunggu Player 1 memulai pertandingan.', 'success');

    if (typeof bridge.watchFeature !== 'function') return;
    unsubscribers.push(bridge.watchFeature('s2-round', onRoundRecords));
    unsubscribers.push(bridge.watchFeature('s2-progress', onProgressRecords));
    unsubscribers.push(bridge.watchFeature('s2-emotes', onEmoteRecords));
    render();
  }

  function detachBridge() {
    unsubscribers.forEach((off) => { try { if (typeof off === 'function') off(); } catch (_) {} });
    unsubscribers = [];
    if (timerHandle) global.clearInterval(timerHandle);
    timerHandle = null;
    bridge = null;
    currentSession = null;
    localProgress = null;
    remoteProgress = {};
    memoryInput = [];
    memoryVisibleUntil = 0;
  }

  function onRoundRecords(records) {
    if (!bridge) return;
    const now = Date.now();
    const candidates = Object.entries(records || {}).map(([uid, packet]) => ({ uid, data: packet && packet.data, updatedAt: Number(packet && packet.updatedAt) || 0 }))
      .filter((item) => item.data && item.data.status === 'active' && item.data.hostId === item.uid && item.updatedAt && now - item.updatedAt < 60 * 60 * 1000)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const hostId = candidates.length ? candidates[0].uid : null;
    const incoming = candidates.length ? candidates[0].data : null;
    if (!incoming) return;
    if (currentSession && currentSession.id === incoming.id) return;
    currentSession = incoming;
    localProgress = null;
    memoryInput = [];
    memoryVisibleUntil = 0;
    lastActionMessage = '';
    activeTab = incoming.mode === 'soccer' ? 'soccer' : incoming.mode === 'car-race' ? 'cars' : incoming.mode.startsWith('festival-') ? 'festival' : 'parkour';
    if (timerHandle) global.clearInterval(timerHandle);
    timerHandle = global.setInterval(tick, 250);
    setStatus('Pertandingan baru: ' + modeLabel(incoming.mode) + '. Bersiaplah!', 'success');
    render();
  }

  function onProgressRecords(records) {
    remoteProgress = records || {};
    renderScoreSummary();
    // Keep the rival HUD live while either player is in a running activity.
    const panel = $('kb-stage2-modal');
    if (panel && !panel.hidden && ['parkour', 'cars', 'soccer', 'scores'].includes(activeTab)) render();
  }

  function getRivalProgress() {
    if (!bridge || !currentSession) return null;
    return Object.entries(remoteProgress || {})
      .map(([uid, packet]) => ({ uid, data: packet && packet.data }))
      .find((item) => item.uid !== bridge.playerId && item.data && item.data.sessionId === currentSession.id) || null;
  }

  function appendRivalStatus(card, mode) {
    const rival = getRivalProgress();
    if (!rival) {
      card.appendChild(el('p', 'kb-s2-rival', 'Teman: menunggu progres…'));
      return null;
    }
    const data = rival.data;
    let text = (data.name || 'Teman') + ': ';
    if (mode === 'parkour') text += 'rintangan ' + Math.min(8, Number(data.progress) || 0) + '/8';
    else if (mode === 'soccer') text += (Number(data.goals) || 0) + ' gol dari ' + (Number(data.shots) || 0) + '/5 tendangan';
    else if (mode === 'car-race') text += Math.floor(Number(data.distance) || 0) + ' / ' + (Number(currentSession.trackLength) || 900) + ' m';
    text += data.status === 'finished' ? ' • FINIS' : ' • BERMAIN';
    card.appendChild(el('p', 'kb-s2-rival', '🏁 ' + text));
    return data;
  }

  function onEmoteRecords(records) {
    if (!bridge) return;
    Object.entries(records || {}).forEach(([uid, packet]) => {
      if (uid === bridge.playerId) return;
      const data = packet && packet.data;
      const stamp = Number(packet && packet.updatedAt) || 0;
      if (!data || !data.emoji || stamp <= (lastRemoteEmoteAt[uid] || 0)) return;
      lastRemoteEmoteAt[uid] = stamp;
      showEmote(data.emoji, data.name || 'Teman', data.label || 'mengirim emote');
    });
  }

  function showEmote(emoji, name, label) {
    const toast = $('kb-s2-emote-toast');
    if (!toast) return;
    toast.textContent = emoji + ' ' + name + ' • ' + label;
    toast.hidden = false;
    toast.classList.remove('is-show');
    void toast.offsetWidth;
    toast.classList.add('is-show');
    global.setTimeout(() => { toast.hidden = true; toast.classList.remove('is-show'); }, 2600);
  }

  function modeLabel(mode) {
    return ({ parkour: 'Parkour Challenge', 'car-race': 'Balap Mobil Kota Blok', soccer: 'Sepak Bola Penalti', 'festival-tap': 'Tangkap Bintang', 'festival-quiz': 'Kuis Kilat', 'festival-memory': 'Ingat Urutan' })[mode] || 'Aktivitas';
  }

  function makeId() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function seeded(seed) {
    let value = (Number(seed) || 1) >>> 0;
    return function () {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function buildQuiz(seed) {
    const rand = seeded(seed);
    return Array.from({ length: 5 }, () => {
      const a = 3 + Math.floor(rand() * 17);
      const b = 2 + Math.floor(rand() * 12);
      const op = rand() > 0.5 ? '+' : '−';
      const answer = op === '+' ? a + b : Math.max(a, b) - Math.min(a, b);
      const prompt = op === '+' ? `${a} + ${b} = ...` : `${Math.max(a, b)} − ${Math.min(a, b)} = ...`;
      const choices = new Set([answer]);
      while (choices.size < 4) choices.add(Math.max(0, answer + Math.floor(rand() * 9) - 4));
      const options = Array.from(choices);
      // Acak urutan pilihan dengan generator yang sama.
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      return { prompt, options, answerIndex: options.indexOf(answer) };
    });
  }

  async function startRound(mode) {
    if (!connected()) { setStatus('Masuk ke ruang online terlebih dahulu.', 'error'); return; }
    if (bridge.slot !== 'slot1') {
      setStatus('Player 1 (pembuat ruang) yang memulai aktivitas. Minta teman memulainya.', 'error');
      return;
    }
    const id = makeId();
    const seed = Math.floor(Math.random() * 0x7fffffff);
    const session = {
      id, mode, status: 'active', hostId: bridge.playerId,
      startedAt: Date.now(), startAt: Date.now() + 3500, seed
    };
    if (mode === 'parkour') {
      session.tasks = Array.from({ length: 8 }, () => TASKS[Math.floor(Math.random() * TASKS.length)].id);
    }
    if (mode === 'car-race') {
      const random = seeded(seed);
      session.trackLength = 900;
      session.obstacles = Array.from({ length: 9 }, (_, index) => ({
        at: 90 + index * 88, lane: Math.floor(random() * 3), type: ['cone', 'barrier', 'puddle'][Math.floor(random() * 3)]
      }));
    }
    if (mode === 'festival-quiz') session.quiz = buildQuiz(seed);
    if (mode === 'festival-memory') session.sequence = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));
    const ok = await publish('s2-round', session);
    if (ok) {
      currentSession = session;
      localProgress = null;
      render();
      setStatus(modeLabel(mode) + ' dimulai dalam 3 detik. Teman satu ruang otomatis bergabung.', 'success');
    }
  }

  function sendProgress(data) {
    if (!connected() || !currentSession || !localProgress) return;
    const payload = Object.assign({
      sessionId: currentSession.id,
      mode: currentSession.mode,
      name: bridge.playerName || 'Pemain',
      status: 'playing',
      score: 0,
      progress: 0,
      updatedAt: Date.now()
    }, localProgress, data || {});
    const wasFinished = !!(localProgress && localProgress.status === 'finished');
    localProgress = payload;
    publish('s2-progress', payload);
    if (!wasFinished && payload.status === 'finished') {
      global.dispatchEvent(new CustomEvent('kb:stage2-activity-finished', { detail: {
        sessionId: String(payload.sessionId || ''), mode: String(payload.mode || ''),
        score: Math.max(0, Number(payload.score) || 0), progress: Math.max(0, Number(payload.progress) || 0),
        finishedAt: Number(payload.finishedAt) || Date.now(), message: String(payload.message || '')
      }}));
    }
    renderScoreSummary();
  }

  function beginLocalProgress() {
    if (!currentSession || !bridge || !bridge.playerId) return;
    if (localProgress && localProgress.sessionId === currentSession.id) return;
    const base = {
      sessionId: currentSession.id,
      mode: currentSession.mode,
      name: bridge.playerName || 'Pemain',
      status: 'playing', score: 0, progress: 0,
      errors: 0, startedAt: Date.now(), updatedAt: Date.now()
    };
    if (currentSession.mode === 'parkour') Object.assign(base, { taskIndex: 0 });
    if (currentSession.mode === 'car-race') Object.assign(base, { distance: 0, lane: 1, boost: 100, collisions: 0, obstacleIndex: 0, gasPulses: 0 });
    if (currentSession.mode === 'soccer') Object.assign(base, { shots: 0, goals: 0 });
    if (currentSession.mode === 'festival-tap') Object.assign(base, { taps: 0 });
    if (currentSession.mode === 'festival-quiz') Object.assign(base, { questionIndex: 0, correct: 0 });
    if (currentSession.mode === 'festival-memory') Object.assign(base, { memoryDone: false });
    localProgress = base;
    memoryInput = [];
    memoryVisibleUntil = currentSession.mode === 'festival-memory' ? Date.now() + 3500 : 0;
    sendProgress(base);
    render();
  }

  function tick() {
    if (!currentSession || !bridge) return;
    const now = Date.now();
    if (now < Number(currentSession.startAt || 0)) {
      const el = $('kb-s2-countdown');
      if (el) el.textContent = String(Math.max(1, Math.ceil((currentSession.startAt - now) / 1000)));
      return;
    }
    if (!localProgress || localProgress.sessionId !== currentSession.id) beginLocalProgress();
    if (!localProgress) return;
    const elapsed = Math.max(0, now - Number(currentSession.startAt || now));
    if (currentSession.mode === 'parkour' && localProgress.status === 'playing' && elapsed > 90000) finishLocal('Waktu habis');
    if (currentSession.mode === 'car-race' && localProgress.status === 'playing' && elapsed > 60000) finishLocal('Waktu balapan selesai');
    if (currentSession.mode === 'festival-tap' && localProgress.status === 'playing' && elapsed > 15000) finishLocal('Waktu selesai');
    const timer = $('kb-s2-timer');
    if (timer && currentSession.mode === 'festival-tap') timer.textContent = Math.max(0, 15 - Math.floor(elapsed / 1000)) + ' detik';
    const cd = $('kb-s2-countdown');
    if (cd && cd.textContent) cd.textContent = 'MULAI!';
    if (currentSession.mode === 'festival-memory' && memoryVisibleUntil && now >= memoryVisibleUntil && !localProgress.memoryReady) {
      localProgress.memoryReady = true;
      render();
    }
  }

  function finishLocal(message) {
    if (!localProgress || localProgress.status !== 'playing') return;
    const score = Number(localProgress.score) || 0;
    sendProgress({ status: 'finished', finishedAt: Date.now(), score, message: message || 'Selesai' });
    setStatus('Selesai! ' + (message || 'Tantangan berakhir.') + ' Skor: ' + score, 'success');
    render();
  }

  function startParkourAction(action) {
    if (!localProgress || localProgress.mode !== 'parkour' || localProgress.status !== 'playing') return;
    const taskIndex = Number(localProgress.taskIndex) || 0;
    const expected = currentSession.tasks && currentSession.tasks[taskIndex];
    if (!expected) return;
    if (action === expected) {
      const next = taskIndex + 1;
      const tasks = currentSession.tasks.length;
      const score = Math.max(0, 1000 - Math.floor((Date.now() - currentSession.startAt) / 1000) * 5 - (Number(localProgress.errors) || 0) * 20);
      sendProgress({ taskIndex: next, progress: next, score, status: next >= tasks ? 'finished' : 'playing', finishedAt: next >= tasks ? Date.now() : null });
      lastActionMessage = next >= tasks ? 'Lintasan selesai!' : 'Tepat! Lanjutkan.';
      if (next >= tasks) setStatus('Parkour selesai! Skor Anda ' + score + '.', 'success');
      render();
    } else {
      const errors = (Number(localProgress.errors) || 0) + 1;
      sendProgress({ errors, score: Math.max(0, (Number(localProgress.score) || 0) - 20) });
      lastActionMessage = 'Belum tepat. Coba aksi yang sesuai dengan rintangan.';
      render();
    }
  }

  function driveCar(action) {
    if (!localProgress || localProgress.mode !== 'car-race' || localProgress.status !== 'playing') return;
    const next = Object.assign({}, localProgress);
    const currentLane = Number(next.lane) || 1;
    if (action === 'left') next.lane = Math.max(0, currentLane - 1);
    else if (action === 'right') next.lane = Math.min(2, currentLane + 1);
    else if (action === 'turbo') {
      if (Number(next.boost) < 20) { setStatus('Energi turbo belum cukup. Pilih gas biasa atau istirahat sejenak.', 'info'); return; }
      next.boost = Math.max(0, Number(next.boost) - 20);
      next.distance = Math.min(Number(currentSession.trackLength) || 900, Number(next.distance) + 48);
      next.gasPulses = (Number(next.gasPulses) || 0) + 1;
    } else if (action === 'gas') {
      next.distance = Math.min(Number(currentSession.trackLength) || 900, Number(next.distance) + 24);
      next.boost = Math.min(100, Number(next.boost) + 4);
      next.gasPulses = (Number(next.gasPulses) || 0) + 1;
    } else return;

    const obstacles = Array.isArray(currentSession.obstacles) ? currentSession.obstacles : [];
    let obstacleIndex = Number(next.obstacleIndex) || 0;
    const previousDistance = Number(localProgress.distance) || 0;
    let collisions = Number(next.collisions) || 0;
    let hit = null;
    while (obstacleIndex < obstacles.length && obstacles[obstacleIndex].at <= next.distance) {
      const obstacle = obstacles[obstacleIndex];
      if (obstacle.at > previousDistance && obstacle.lane === next.lane) {
        collisions += 1;
        hit = obstacle;
        next.distance = Math.max(previousDistance, obstacle.at - 12);
        next.boost = Math.max(0, next.boost - 12);
        break;
      }
      obstacleIndex += 1;
    }
    if (!hit) obstacleIndex = Math.max(obstacleIndex, (Number(next.obstacleIndex) || 0));
    else obstacleIndex += 1;
    next.obstacleIndex = obstacleIndex;
    next.collisions = collisions;
    const distance = Math.max(0, Number(next.distance) || 0);
    const score = Math.max(0, Math.floor(distance - collisions * 35 + (Number(next.boost) || 0) * 1.5));
    const finished = distance >= (Number(currentSession.trackLength) || 900);
    sendProgress({
      lane: next.lane, distance, boost: next.boost, collisions, obstacleIndex,
      gasPulses: next.gasPulses, progress: Math.floor(distance / 9), score,
      status: finished ? 'finished' : 'playing', finishedAt: finished ? Date.now() : null,
      message: hit ? 'Menabrak ' + (hit.type || 'rintangan') + '. Pindah jalur untuk menghindar.' : ''
    });
    if (hit) setStatus('💥 Menabrak rintangan! Kurangi kecepatan dan pilih jalur lain.', 'error');
    else setStatus(action === 'turbo' ? '⚡ Turbo aktif!' : '🚗 Gas terus!', 'success');
    if (finished) setStatus('🏁 FINIS! Skor balapan mobil: ' + score, 'success');
    render();
  }

  function renderCarRace(content) {
    if (!currentSession || currentSession.mode !== 'car-race') {
      content.replaceChildren(hostStartCard('car-race', 'Balap Mobil Kota Blok', 'Pacu mobil di lintasan tiga jalur, hindari kerucut dan genangan, kumpulkan energi turbo, lalu capai garis finis 900 meter. Player 1 memulai sesi untuk kedua pemain.', '🚦 Mulai Balap Mobil'));
      return;
    }
    const card = el('div', 'kb-s2-card-inner');
    card.appendChild(el('div', 'kb-s2-hero-icon', '🏎️'));
    card.appendChild(el('h3', 'kb-s2-h3', 'Balap Mobil Kota Blok'));
    if (Date.now() < currentSession.startAt) {
      const countNode = el('div', 'kb-s2-countdown', String(Math.max(1, Math.ceil((currentSession.startAt - Date.now()) / 1000))));
      countNode.id = 'kb-s2-countdown';
      card.appendChild(countNode);
      card.appendChild(el('p', 'kb-s2-muted', 'Mesin menyala. Bersiap di garis start!'));
    } else if (!localProgress || localProgress.mode !== 'car-race') {
      card.appendChild(el('p', 'kb-s2-description', 'Menyiapkan mobil…'));
    } else {
      const distance = Math.max(0, Number(localProgress.distance) || 0);
      const length = Number(currentSession.trackLength) || 900;
      const pct = Math.min(100, distance / length * 100);
      const rival = getRivalProgress();
      card.appendChild(el('p', 'kb-s2-progress-label', 'Jarak ' + Math.floor(distance) + ' / ' + length + ' m • Skor ' + (Number(localProgress.score) || 0)));
      const road = el('div', 'kb-s2-car-road');
      const laneLabels = ['KIRI', 'TENGAH', 'KANAN'];
      const hazards = Array.isArray(currentSession.obstacles) ? currentSession.obstacles : [];
      const upcoming = hazards.find((item) => item.at >= distance && item.at - distance < 145);
      for (let lane = 0; lane < 3; lane++) {
        const laneNode = el('div', 'kb-s2-car-lane');
        laneNode.appendChild(el('span', 'kb-s2-car-lane-name', laneLabels[lane]));
        if (upcoming && upcoming.lane === lane) laneNode.appendChild(el('strong', 'kb-s2-car-hazard', upcoming.type === 'puddle' ? '💧' : upcoming.type === 'barrier' ? '🚧' : '🔺'));
        if (rival && Number(rival.data.lane) === lane) laneNode.appendChild(el('strong', 'kb-s2-car-rival', '🏎️ TEMAN'));
        if (Number(localProgress.lane) === lane) laneNode.appendChild(el('strong', 'kb-s2-car-player', '🚗 ANDA'));
        road.appendChild(laneNode);
      }
      card.appendChild(road);
      const progress = el('div', 'kb-s2-track');
      const fill = el('div', 'kb-s2-track-fill'); fill.style.width = pct + '%'; progress.appendChild(fill); card.appendChild(progress);
      card.appendChild(el('p', 'kb-s2-muted', '⚡ Energi turbo: ' + Math.round(Number(localProgress.boost) || 0) + '% • 💥 Tabrakan: ' + (Number(localProgress.collisions) || 0) + ' • ⛽ Akselerasi: ' + (Number(localProgress.gasPulses) || 0)));
      appendRivalStatus(card, 'car-race');
      if (localProgress.status === 'finished') {
        card.appendChild(el('div', 'kb-s2-result', '🏆 FINIS! Skor ' + localProgress.score));
        card.appendChild(el('p', 'kb-s2-muted', 'Lihat Papan Skor untuk membandingkan hasil kedua pemain.'));
      } else {
        const controls = el('div', 'kb-s2-action-grid three');
        [['left','⬅️ Kiri'],['gas','⛽ Gas'],['right','Kanan ➡️'],['turbo','⚡ Turbo']].forEach(([action,label]) => {
          const btn = el('button', 'kb-s2-action', label); btn.type = 'button'; btn.addEventListener('click', () => driveCar(action)); controls.appendChild(btn);
        });
        card.appendChild(controls);
        card.appendChild(el('p', 'kb-s2-muted', 'Hindari rintangan dengan berpindah jalur sebelum menekan Gas. Turbo mempercepat mobil, tetapi menghabiskan energi.'));
      }
    }
    content.replaceChildren(card);
  }

  function shootSoccer(lane) {
    if (!localProgress || localProgress.mode !== 'soccer' || localProgress.status !== 'playing') return;
    const shot = Number(localProgress.shots) || 0;
    if (shot >= 5) return;
    const seed = Number(currentSession.seed) || 12345;
    const keeperLane = ((seed + (shot + 1) * 9301 + 49297) >>> 0) % 3;
    const goal = lane !== keeperLane;
    const goals = (Number(localProgress.goals) || 0) + (goal ? 1 : 0);
    const shots = shot + 1;
    const score = goals * 100;
    sendProgress({ shots, goals, progress: shots, score, status: shots >= 5 ? 'finished' : 'playing', finishedAt: shots >= 5 ? Date.now() : null, lastShot: goal ? 'Gol!' : 'Ditahan kiper' });
    setStatus(goal ? '⚽ GOL! ' + goals + ' dari ' + shots + ' tendangan.' : '🧤 Ditahan kiper. ' + goals + ' gol dari ' + shots + ' tendangan.', goal ? 'success' : 'info');
    render();
  }

  function tapStar() {
    if (!localProgress || localProgress.mode !== 'festival-tap' || localProgress.status !== 'playing') return;
    const taps = (Number(localProgress.taps) || 0) + 1;
    sendProgress({ taps, progress: taps, score: taps * 10 });
    const score = $('kb-s2-tap-score');
    if (score) score.textContent = String(taps * 10);
  }

  function answerFestival(index) {
    if (!localProgress || localProgress.mode !== 'festival-quiz' || localProgress.status !== 'playing') return;
    const qi = Number(localProgress.questionIndex) || 0;
    const question = currentSession.quiz && currentSession.quiz[qi];
    if (!question) return;
    const correct = index === question.answerIndex;
    const next = qi + 1;
    const count = (Number(localProgress.correct) || 0) + (correct ? 1 : 0);
    sendProgress({ questionIndex: next, correct: count, progress: next, score: count * 20, status: next >= currentSession.quiz.length ? 'finished' : 'playing', finishedAt: next >= currentSession.quiz.length ? Date.now() : null });
    setStatus(correct ? 'Benar! Hebat.' : 'Belum tepat. Coba soal berikutnya.', correct ? 'success' : 'info');
    render();
  }

  function memoryPick(index) {
    if (!localProgress || localProgress.mode !== 'festival-memory' || localProgress.status !== 'playing') return;
    if (Date.now() < memoryVisibleUntil) return;
    memoryInput.push(index);
    const seq = currentSession.sequence || [];
    const step = memoryInput.length - 1;
    if (memoryInput[step] !== seq[step]) {
      sendProgress({ status: 'finished', score: 0, progress: memoryInput.length, message: 'Urutan belum tepat.', finishedAt: Date.now() });
      setStatus('Urutan belum tepat. Coba lagi pada festival berikutnya.', 'error');
      render();
      return;
    }
    if (memoryInput.length >= seq.length) {
      sendProgress({ status: 'finished', score: 100, progress: seq.length, message: 'Urutan benar!', finishedAt: Date.now() });
      setStatus('Hebat! Anda mengingat seluruh urutan.', 'success');
      render();
    } else {
      const indicator = $('kb-s2-memory-progress');
      if (indicator) indicator.textContent = memoryInput.length + ' / ' + seq.length;
    }
  }

  function render() {
    const content = $('kb-s2-content');
    if (!content) return;
    document.querySelectorAll('[data-s2-tab]').forEach((button) => button.classList.toggle('is-active', button.dataset.s2Tab === activeTab));
    if (!connected()) {
      content.innerHTML = '<div class="kb-s2-empty"><div>🌐</div><h3>Belum terhubung</h3><p>Buat ruang atau gabung ke ruang multiplayer terlebih dahulu. Aktivitas ini hanya tersedia di ruang online.</p></div>';
      return;
    }
    if (activeTab === 'parkour') renderParkour(content);
    else if (activeTab === 'cars') renderCarRace(content);
    else if (activeTab === 'soccer') renderSoccer(content);
    else if (activeTab === 'festival') renderFestival(content);
    else if (activeTab === 'emotes') renderEmotes(content);
    else renderScores(content);
  }

  function hostStartCard(mode, title, desc, buttonText) {
    const card = el('div', 'kb-s2-card-inner');
    card.appendChild(el('div', 'kb-s2-hero-icon', mode === 'parkour' ? '🏃' : mode === 'soccer' ? '⚽' : mode === 'car-race' ? '🚗' : '🎪'));
    card.appendChild(el('h3', 'kb-s2-h3', title));
    card.appendChild(el('p', 'kb-s2-description', desc));
    const btn = el('button', 'kb-s2-primary', buttonText || 'Mulai bersama');
    btn.type = 'button';
    btn.disabled = bridge.slot !== 'slot1';
    btn.title = btn.disabled ? 'Player 1 yang memulai aktivitas.' : '';
    btn.addEventListener('click', () => startRound(mode));
    card.appendChild(btn);
    if (bridge.slot !== 'slot1') card.appendChild(el('p', 'kb-s2-muted', 'Menunggu Player 1 memulai aktivitas.'));
    return card;
  }

  function renderParkour(content) {
    if (!currentSession || currentSession.mode !== 'parkour') {
      content.replaceChildren(hostStartCard('parkour', 'Parkour Challenge', 'Selesaikan 8 rintangan. Ikuti instruksi dan pilih aksi yang tepat. Kedua pemain beradu waktu dan ketepatan.', '🏁 Mulai Parkour'));
      return;
    }
    const card = el('div', 'kb-s2-card-inner');
    card.appendChild(el('div', 'kb-s2-hero-icon', '🏃'));
    card.appendChild(el('h3', 'kb-s2-h3', 'Parkour Challenge'));
    card.appendChild(el('p', 'kb-s2-description', 'Lewati semua rintangan sebelum waktu habis.'));
    appendRivalStatus(card, 'parkour');
    if (Date.now() < currentSession.startAt) {
      const countNode = el('div', 'kb-s2-countdown', String(Math.max(1, Math.ceil((currentSession.startAt - Date.now()) / 1000))));
      countNode.id = 'kb-s2-countdown';
      card.appendChild(countNode);
      card.appendChild(el('p', 'kb-s2-muted', 'Bersiaplah! Tantangan dimulai sebentar lagi.'));
    } else if (localProgress && localProgress.mode === 'parkour') {
      const idx = Number(localProgress.taskIndex) || 0;
      const taskId = currentSession.tasks && currentSession.tasks[idx];
      const task = TASKS.find((item) => item.id === taskId);
      if (localProgress.status === 'finished') {
        card.appendChild(el('div', 'kb-s2-result', '🏆 Selesai! Skor ' + localProgress.score));
        card.appendChild(el('p', 'kb-s2-muted', 'Player 1 dapat memulai tantangan berikutnya.'));
      } else {
        card.appendChild(el('div', 'kb-s2-progress-label', 'Rintangan ' + (idx + 1) + ' / 8'));
        card.appendChild(el('div', 'kb-s2-track', ''));
        const fill = el('div', 'kb-s2-track-fill');
        fill.style.width = Math.round(idx / 8 * 100) + '%';
        card.querySelector('.kb-s2-track').appendChild(fill);
        card.appendChild(el('div', 'kb-s2-obstacle', task ? task.icon + ' ' + task.label : 'SELESAI'));
        card.appendChild(el('p', 'kb-s2-description', task ? task.hint : 'Lintasan selesai.'));
        const actions = el('div', 'kb-s2-action-grid');
        TASKS.forEach((item) => {
          const btn = el('button', 'kb-s2-action', item.icon + ' ' + item.label);
          btn.type = 'button'; btn.addEventListener('click', () => startParkourAction(item.id)); actions.appendChild(btn);
        });
        card.appendChild(actions);
        card.appendChild(el('p', 'kb-s2-muted', lastActionMessage || 'Pilih aksi yang cocok dengan rintangan. Salah memilih menambah kesalahan.'));
      }
    }
    content.replaceChildren(card);
  }

  function renderSoccer(content) {
    if (!currentSession || currentSession.mode !== 'soccer') {
      content.replaceChildren(hostStartCard('soccer', 'Sepak Bola Penalti 1 vs 1', 'Setiap pemain mendapat 5 tendangan. Pilih arah tendangan; kiper akan mencoba menebak arah. Skor kedua pemain tersinkronisasi.', '⚽ Mulai Pertandingan'));
      return;
    }
    const card = el('div', 'kb-s2-card-inner');
    card.appendChild(el('div', 'kb-s2-hero-icon', '⚽'));
    card.appendChild(el('h3', 'kb-s2-h3', 'Adu Penalti Kota Blok'));
    appendRivalStatus(card, 'soccer');
    if (Date.now() < currentSession.startAt) {
      const countNode = el('div', 'kb-s2-countdown', String(Math.max(1, Math.ceil((currentSession.startAt - Date.now()) / 1000))));
      countNode.id = 'kb-s2-countdown';
      card.appendChild(countNode);
    } else if (!localProgress || localProgress.mode !== 'soccer') {
      card.appendChild(el('p', 'kb-s2-description', 'Menyiapkan pertandingan...'));
    } else if (localProgress.status === 'finished') {
      card.appendChild(el('div', 'kb-s2-result', '🏆 ' + localProgress.goals + ' gol dari 5 tendangan'));
      card.appendChild(el('p', 'kb-s2-muted', 'Lihat Papan Skor untuk membandingkan hasil.'));
    } else {
      card.appendChild(el('p', 'kb-s2-progress-label', 'Tendangan ' + (localProgress.shots + 1) + ' / 5 • Gol ' + localProgress.goals));
      card.appendChild(el('div', 'kb-s2-goal', '🥅'));
      const actions = el('div', 'kb-s2-action-grid three');
      [['Kiri',0],['Tengah',1],['Kanan',2]].forEach(([label, lane]) => {
        const btn = el('button', 'kb-s2-action', '⚽ ' + label);
        btn.type = 'button'; btn.addEventListener('click', () => shootSoccer(lane)); actions.appendChild(btn);
      });
      card.appendChild(actions);
      card.appendChild(el('p', 'kb-s2-muted', 'Pilih sudut tendangan. Hasil kiper dihitung sama untuk kedua perangkat.'));
    }
    content.replaceChildren(card);
  }

  function renderFestival(content) {
    const wrap = el('div', 'kb-s2-card-inner');
    wrap.appendChild(el('div', 'kb-s2-hero-icon', '🎪'));
    wrap.appendChild(el('h3', 'kb-s2-h3', 'Festival Mini Games'));
    wrap.appendChild(el('p', 'kb-s2-description', 'Pilih permainan singkat. Player 1 memulai sesi dan kedua pemain bersaing mendapatkan skor terbaik.'));
    const choices = el('div', 'kb-s2-festival-grid');
    [
      ['festival-tap','⭐','Tangkap Bintang','Klik bintang sebanyak mungkin selama 15 detik.'],
      ['festival-quiz','🧠','Kuis Kilat','Jawab 5 soal hitung cepat.'],
      ['festival-memory','🎨','Ingat Urutan','Ingat dan ulangi urutan warna.']
    ].forEach(([mode,icon,title,desc]) => {
      const item = el('div', 'kb-s2-festival-item');
      item.appendChild(el('div','kb-s2-mini-icon',icon));
      item.appendChild(el('strong','',title));
      item.appendChild(el('p','',desc));
      const btn = el('button','kb-s2-secondary', 'Mulai');
      btn.type = 'button'; btn.disabled = bridge.slot !== 'slot1'; btn.addEventListener('click', () => { activeFestival = mode; startRound(mode); });
      item.appendChild(btn); choices.appendChild(item);
    });
    wrap.appendChild(choices);
    if (currentSession && currentSession.mode.startsWith('festival-')) renderFestivalGame(wrap);
    content.replaceChildren(wrap);
  }

  function renderFestivalGame(wrap) {
    if (Date.now() < currentSession.startAt) {
      wrap.appendChild(el('div','kb-s2-countdown',String(Math.max(1,Math.ceil((currentSession.startAt-Date.now())/1000)))));
      return;
    }
    if (!localProgress || localProgress.mode !== currentSession.mode) return;
    if (localProgress.status === 'finished') {
      wrap.appendChild(el('div','kb-s2-result','🏆 Skor Anda: ' + localProgress.score));
      return;
    }
    if (currentSession.mode === 'festival-tap') {
      wrap.appendChild(el('p','kb-s2-progress-label','Waktu: ' + Math.max(0,15-Math.floor((Date.now()-currentSession.startAt)/1000)) + ' detik'));
      wrap.appendChild(el('p','kb-s2-description','Bintang tertangkap: ' + (localProgress.taps || 0) + ' • Skor: ' + (localProgress.score || 0)));
      const btn = el('button','kb-s2-star-button','⭐'); btn.type='button'; btn.setAttribute('aria-label','Tangkap bintang'); btn.addEventListener('click',tapStar); wrap.appendChild(btn);
    } else if (currentSession.mode === 'festival-quiz') {
      const q = currentSession.quiz && currentSession.quiz[localProgress.questionIndex || 0];
      if (!q) { finishLocal('Kuis selesai'); return; }
      wrap.appendChild(el('p','kb-s2-progress-label','Soal ' + (localProgress.questionIndex+1) + ' / 5 • Benar: ' + (localProgress.correct||0)));
      wrap.appendChild(el('div','kb-s2-obstacle',q.prompt));
      const grid = el('div','kb-s2-action-grid');
      q.options.forEach((value,index)=>{const b=el('button','kb-s2-action',String(value));b.type='button';b.addEventListener('click',()=>answerFestival(index));grid.appendChild(b);});
      wrap.appendChild(grid);
    } else if (currentSession.mode === 'festival-memory') {
      const sequence = currentSession.sequence || [];
      wrap.appendChild(el('p','kb-s2-progress-label','Ingat urutan warna berikut, lalu ulangi.'));
      if (Date.now() < memoryVisibleUntil || !localProgress.memoryReady) {
        wrap.appendChild(el('div','kb-s2-memory-sequence',sequence.map(i=>COLORS[i].icon).join(' ')));
        wrap.appendChild(el('p','kb-s2-muted','Perhatikan urutan selama beberapa detik.'));
      } else {
        const grid=el('div','kb-s2-action-grid');
        COLORS.forEach((color)=>{const b=el('button','kb-s2-action',color.icon+' '+color.name);b.type='button';b.addEventListener('click',()=>memoryPick(color.id));grid.appendChild(b);});
        wrap.appendChild(grid);
        wrap.appendChild(el('p','kb-s2-muted','Pilihan: '+memoryInput.length+' / '+sequence.length));
      }
      const indicator=el('p','kb-s2-muted','Urutan: '+memoryInput.length+' / '+sequence.length);indicator.id='kb-s2-memory-progress';wrap.appendChild(indicator);
    }
  }

  function renderEmotes(content) {
    const wrap = el('div','kb-s2-card-inner');
    wrap.appendChild(el('div','kb-s2-hero-icon','😀'));
    wrap.appendChild(el('h3','kb-s2-h3','Emote dan Ekspresi'));
    wrap.appendChild(el('p','kb-s2-description','Kirim ekspresi kepada teman di ruang yang sama. Emote akan muncul sebagai pemberitahuan di perangkat teman.'));
    const grid=el('div','kb-s2-emote-grid');
    EMOTES.forEach(([emoji,label])=>{
      const btn=el('button','kb-s2-emote-button',emoji+'\n'+label);btn.type='button';
      btn.addEventListener('click',async()=>{
        const ok=await publish('s2-emotes',{emoji,label,name:bridge.playerName||'Pemain',sentAt:Date.now()});
        if(ok){showEmote(emoji,'Anda',label);setStatus('Emote dikirim kepada teman.','success');}
      });
      grid.appendChild(btn);
    });
    wrap.appendChild(grid);
    content.replaceChildren(wrap);
  }

  function renderScores(content) {
    const wrap=el('div','kb-s2-card-inner');
    wrap.appendChild(el('div','kb-s2-hero-icon','🏆'));
    wrap.appendChild(el('h3','kb-s2-h3','Papan Skor Ruang'));
    wrap.appendChild(el('p','kb-s2-description','Skor aktivitas terbaru dari dua pemain di ruang ini. Papan ini bersifat per ruang, bukan peringkat global permanen.'));
    const list=el('div','kb-s2-score-list');
    const entries=Object.entries(remoteProgress||{}).map(([uid,packet])=>({uid,data:packet&&packet.data})).filter(item=>item.data && (!currentSession || item.data.sessionId === currentSession.id));
    entries.sort((a,b)=>(Number(b.data.score)||0)-(Number(a.data.score)||0));
    if(!entries.length){list.appendChild(el('p','kb-s2-muted','Belum ada hasil aktivitas. Mulai Parkour, Balap Mobil, Sepak Bola, atau Festival.'));}
    entries.forEach((item,index)=>{
      const row=el('div','kb-s2-score-row');
      const rank=el('span','kb-s2-score-rank',index===0?'🥇':index===1?'🥈':'🏅');
      const info=el('div','kb-s2-score-info');
      info.appendChild(el('strong','',item.data.name||'Pemain'));
      info.appendChild(el('small','',modeLabel(item.data.mode)+' • '+(item.data.status==='finished'?'Selesai':'Bermain')));
      row.append(rank,info,el('b','kb-s2-score-value',String(Number(item.data.score)||0)));
      list.appendChild(row);
    });
    wrap.appendChild(list);
    const note=el('p','kb-s2-muted','Pemain 1 memulai pertandingan. Kedua pemain dapat bermain dan hasilnya masuk ke papan skor.');
    wrap.appendChild(note);
    content.replaceChildren(wrap);
  }

  function renderScoreSummary() {
    if (activeTab === 'scores' && !$('kb-stage2-modal')?.hidden) render();
  }

  function init() {
    createPanel();
    global.addEventListener('kb:stage2-room-connected', (event) => attachBridge(event.detail && event.detail.bridge));
    global.addEventListener('kb:stage2-room-disconnected', detachBridge);
    if (global.KotaBlokStage2Bridge) attachBridge(global.KotaBlokStage2Bridge);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(window);
