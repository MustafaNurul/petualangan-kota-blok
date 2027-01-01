/*
 * Petualangan Kota Blok — Admin editor konten
 * Login admin: Firebase Email/Password pada aplikasi Firebase sekunder.
 * Hak edit dikontrol di server oleh Realtime Database Rules melalui /admins/{uid}.
 */
(function (global) {
  'use strict';

  const CONFIG_KEY = 'KOTA_BLOK_FIREBASE_CONFIG';
  const ADMIN_APP_NAME = 'KotaBlokAdmin';
  const CONTENT_PATH = 'gameContent/stations';
  const MAX_TEXT = 2000;
  const $ = (id) => document.getElementById(id);

  const state = {
    adminApp: null,
    auth: null,
    db: null,
    user: null,
    model: [],
    selectedStation: 0,
    selectedQuestion: 0,
    busy: false
  };

  function configIsReady() {
    const config = global[CONFIG_KEY];
    return !!(config && config.apiKey && config.projectId && config.appId &&
      !String(config.apiKey).includes('ISI_') && !String(config.projectId).includes('NAMA-PROYEK'));
  }

  function ensureDefaultDatabase() {
    if (!global.firebase || !global.firebase.database || !configIsReady()) return null;
    let app;
    try {
      app = global.firebase.apps.find((item) => item.name === '[DEFAULT]') || global.firebase.initializeApp(global[CONFIG_KEY]);
      return app.database();
    } catch (error) {
      console.warn('[Kota Blok Admin] Database publik belum dapat dibuka:', error);
      return null;
    }
  }

  function normalizeQuestions(value, fallback) {
    let incoming = [];
    if (Array.isArray(value)) incoming = value;
    else if (value && typeof value === 'object') {
      incoming = Object.keys(value)
        .sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')))
        .map((key) => value[key]);
    }
    if (!incoming.length) return fallback;
    return fallback.map((base, index) => {
      const item = incoming[index] || {};
      const opts = Array.isArray(item.options)
        ? item.options
        : (item.options && typeof item.options === 'object'
          ? ['A', 'B', 'C', 'D'].map((key) => item.options[key])
          : base.options);
      return {
        passage: typeof item.passage === 'string' ? item.passage : (base.passage || ''),
        q: typeof item.q === 'string' && item.q.trim() ? item.q : base.q,
        options: [0, 1, 2, 3].map((i) => typeof opts[i] === 'string' && opts[i].trim() ? opts[i] : base.options[i]),
        answer: Number.isInteger(Number(item.answer)) && Number(item.answer) >= 0 && Number(item.answer) <= 3 ? Number(item.answer) : base.answer,
        explain: typeof item.explain === 'string' ? item.explain : base.explain
      };
    });
  }

  async function loadPublicContent(stations) {
    const db = ensureDefaultDatabase();
    if (!db || !Array.isArray(stations)) return false;
    try {
      const snapshot = await Promise.race([
        db.ref(CONTENT_PATH).once('value'),
        new Promise((_, reject) => global.setTimeout(() => reject(new Error('timeout')), 4500))
      ]);
      const content = snapshot.val();
      if (!content || typeof content !== 'object') return false;
      stations.forEach((station) => {
        const row = content[station.id];
        if (!row || typeof row !== 'object') return;
        if (typeof row.title === 'string' && row.title.trim()) station.title = row.title.trim().slice(0, 80);
        if (typeof row.npcName === 'string' && row.npcName.trim()) station.npcName = row.npcName.trim().slice(0, 50);
        if (typeof row.npcIcon === 'string' && row.npcIcon.trim()) station.npcIcon = row.npcIcon.trim().slice(0, 8);
        if (typeof row.category === 'string' && row.category.trim()) station.category = row.category.trim().slice(0, 40);
        if (typeof row.intro === 'string' && row.intro.trim()) station.intro = row.intro.trim().slice(0, 240);
        station.questions = normalizeQuestions(row.questions, station.questions);
        if (station.id !== 'gerbang-bintang') {
          station.badgeColor = /NUMERASI/i.test(station.category) ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700';
        }
      });
      return true;
    } catch (error) {
      console.warn('[Kota Blok Admin] Konten online belum dimuat; memakai soal bawaan:', error);
      return false;
    }
  }

  function cloneCurrentStations() {
    const source = global.KOTA_BLOK_QUEST_STATIONS || [];
    return source.map((station) => ({
      id: station.id,
      title: station.title || '',
      npcName: station.npcName || '',
      npcIcon: station.npcIcon || '⭐',
      category: station.category || 'LITERASI',
      intro: station.intro || '',
      questions: (station.questions || []).map((question) => ({
        passage: question.passage || '',
        q: question.q || '',
        options: (question.options || ['', '', '', '']).slice(0, 4),
        answer: Number(question.answer) || 0,
        explain: question.explain || ''
      }))
    }));
  }

  function serializeModel() {
    const out = {};
    state.model.forEach((station) => {
      const questions = {};
      station.questions.forEach((question, index) => {
        questions['q' + (index + 1)] = {
          passage: question.passage || '',
          q: question.q,
          options: { A: question.options[0], B: question.options[1], C: question.options[2], D: question.options[3] },
          answer: question.answer,
          explain: question.explain
        };
      });
      out[station.id] = {
        title: station.title,
        npcName: station.npcName,
        npcIcon: station.npcIcon,
        category: station.category,
        intro: station.intro,
        questions
      };
    });
    return out;
  }

  function setStatus(message, isError) {
    const el = $('kb-admin-status');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', !!isError);
    el.classList.toggle('is-success', !isError);
  }

  function showModal() {
    const modal = $('kb-admin-modal');
    if (modal) modal.hidden = false;
    document.body.classList.add('kb-admin-open');
  }

  function hideModal() {
    const modal = $('kb-admin-modal');
    if (modal) modal.hidden = true;
    document.body.classList.remove('kb-admin-open');
  }

  function getAdminServices() {
    if (!global.firebase || !global.firebase.auth || !global.firebase.database || !configIsReady()) {
      throw new Error('Konfigurasi Firebase belum diisi. Periksa firebase-config.js terlebih dahulu.');
    }
    if (!state.adminApp) {
      const existing = global.firebase.apps.find((item) => item.name === ADMIN_APP_NAME);
      state.adminApp = existing || global.firebase.initializeApp(global[CONFIG_KEY], ADMIN_APP_NAME);
      state.auth = state.adminApp.auth();
      state.db = state.adminApp.database();
    }
    return state;
  }

  async function verifyAdmin(user) {
    if (!user || !user.uid) return false;
    const snapshot = await state.db.ref('admins/' + user.uid).once('value');
    return snapshot.val() === true;
  }

  function switchToEditor() {
    $('kb-admin-login-view').hidden = true;
    $('kb-admin-editor-view').hidden = false;
    $('kb-admin-user-label').textContent = state.user.email || 'Administrator';
    state.model = cloneCurrentStations();
    fillStationSelector();
    renderStation();
    setStatus('Login admin berhasil. Perubahan akan terlihat setelah game dimuat ulang.', false);
  }

  function switchToLogin() {
    $('kb-admin-login-view').hidden = false;
    $('kb-admin-editor-view').hidden = true;
    state.user = null;
    state.model = [];
  }

  function fillStationSelector() {
    const select = $('kb-admin-station');
    if (!select) return;
    select.replaceChildren();
    state.model.forEach((station, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = (index + 1) + '. ' + station.title;
      select.appendChild(option);
    });
    select.value = String(state.selectedStation);
  }

  function captureStationFields() {
    const station = state.model[state.selectedStation];
    if (!station) return;
    station.title = $('kb-admin-station-title').value.trim();
    station.npcName = $('kb-admin-npc-name').value.trim();
    station.npcIcon = $('kb-admin-npc-icon').value.trim() || '⭐';
    station.category = $('kb-admin-category').value.trim() || 'LITERASI';
    station.intro = $('kb-admin-intro').value.trim();
  }

  function captureQuestionFields() {
    const station = state.model[state.selectedStation];
    const question = station && station.questions[state.selectedQuestion];
    if (!question) return;
    question.passage = $('kb-admin-passage').value.trim();
    question.q = $('kb-admin-question').value.trim();
    question.options = ['A', 'B', 'C', 'D'].map((letter) => $('kb-admin-option-' + letter).value.trim());
    question.answer = Number($('kb-admin-answer').value);
    question.explain = $('kb-admin-explain').value.trim();
  }

  function renderStation() {
    const station = state.model[state.selectedStation];
    if (!station) return;
    $('kb-admin-station-title').value = station.title;
    $('kb-admin-npc-name').value = station.npcName;
    $('kb-admin-npc-icon').value = station.npcIcon;
    $('kb-admin-category').value = station.category;
    $('kb-admin-intro').value = station.intro;
    const qSelect = $('kb-admin-question-index');
    qSelect.replaceChildren();
    station.questions.forEach((_, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = 'Soal ' + (index + 1);
      qSelect.appendChild(option);
    });
    state.selectedQuestion = Math.min(state.selectedQuestion, station.questions.length - 1);
    qSelect.value = String(state.selectedQuestion);
    renderQuestion();
  }

  function renderQuestion() {
    const station = state.model[state.selectedStation];
    const question = station && station.questions[state.selectedQuestion];
    if (!question) return;
    $('kb-admin-passage').value = question.passage || '';
    $('kb-admin-question').value = question.q;
    ['A', 'B', 'C', 'D'].forEach((letter, index) => {
      $('kb-admin-option-' + letter).value = question.options[index] || '';
    });
    $('kb-admin-answer').value = String(question.answer);
    $('kb-admin-explain').value = question.explain;
    $('kb-admin-question-counter').textContent = 'Soal ' + (state.selectedQuestion + 1) + ' dari ' + station.questions.length;
  }

  function validateModel() {
    for (const station of state.model) {
      if (!station.title || !station.npcName || !station.intro) return 'Nama pos, nama NPC, dan pengantar tidak boleh kosong.';
      if (station.title.length > 80 || station.npcName.length > 50 || station.intro.length > 240) return 'Ada nama atau pengantar yang terlalu panjang.';
      if (station.questions.length !== 5) return 'Setiap pos harus memiliki tepat 5 soal.';
      for (let i = 0; i < station.questions.length; i++) {
        const q = station.questions[i];
        if (!q.q || q.q.length > MAX_TEXT) return 'Pertanyaan pos ' + station.title + ', soal ' + (i + 1) + ' belum lengkap atau terlalu panjang.';
        if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((x) => !x || x.length > 300)) return 'Semua soal harus memiliki 4 pilihan jawaban yang terisi.';
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) return 'Pilih jawaban benar untuk semua soal.';
        if (!q.explain || q.explain.length > MAX_TEXT) return 'Pembahasan soal ' + (i + 1) + ' belum diisi atau terlalu panjang.';
        if (q.passage.length > MAX_TEXT) return 'Teks bacaan terlalu panjang.';
      }
    }
    return '';
  }

  async function saveContent() {
    captureStationFields();
    captureQuestionFields();
    const validationError = validateModel();
    if (validationError) { setStatus(validationError, true); return; }
    if (!state.user || !(await verifyAdmin(state.user))) {
      setStatus('Hak admin tidak terverifikasi. Silakan login kembali.', true);
      return;
    }
    const button = $('kb-admin-save');
    button.disabled = true;
    button.textContent = 'Menyimpan…';
    try {
      await state.db.ref(CONTENT_PATH).set(serializeModel());
      setStatus('Berhasil disimpan! Muat ulang game untuk menerapkan nama pos dan soal terbaru.', false);
    } catch (error) {
      console.error('[Kota Blok Admin] Gagal menyimpan:', error);
      setStatus('Gagal menyimpan: ' + (error.message || 'periksa Firebase Rules.'), true);
    } finally {
      button.disabled = false;
      button.textContent = '💾 Simpan Semua Perubahan';
    }
  }

  async function loginAdmin(event) {
    event.preventDefault();
    if (state.busy) return;
    state.busy = true;
    const button = $('kb-admin-login-button');
    button.disabled = true;
    button.textContent = 'Memeriksa…';
    setStatus('Menghubungkan ke Firebase Authentication…', false);
    try {
      getAdminServices();
      await state.auth.setPersistence(global.firebase.auth.Auth.Persistence.SESSION);
      const email = $('kb-admin-email').value.trim();
      const password = $('kb-admin-password').value;
      const credential = await state.auth.signInWithEmailAndPassword(email, password);
      const allowed = await verifyAdmin(credential.user);
      if (!allowed) {
        await state.auth.signOut();
        throw new Error('Akun berhasil login, tetapi UID belum terdaftar sebagai admin di Realtime Database (/admins/UID = true).');
      }
      state.user = credential.user;
      switchToEditor();
    } catch (error) {
      console.error('[Kota Blok Admin] Login gagal:', error);
      setStatus(error.message || 'Login admin gagal. Periksa email, password, dan pengaturan Firebase.', true);
    } finally {
      state.busy = false;
      button.disabled = false;
      button.textContent = 'Masuk sebagai Admin';
    }
  }

  async function logoutAdmin() {
    try { if (state.auth) await state.auth.signOut(); } catch (error) { console.warn(error); }
    switchToLogin();
    $('kb-admin-password').value = '';
    setStatus('Anda sudah keluar dari akun admin.', false);
  }

  async function openAdmin() {
    showModal();
    if (state.user) {
      switchToEditor();
      return;
    }
    try {
      getAdminServices();
      const existingUser = state.auth.currentUser;
      if (existingUser && await verifyAdmin(existingUser)) {
        state.user = existingUser;
        switchToEditor();
      } else if (existingUser) {
        await state.auth.signOut();
        setStatus('Akun ini belum memiliki hak admin.', true);
      }
    } catch (error) {
      setStatus(error.message || 'Firebase belum siap.', true);
    }
  }

  function setupUI() {
    const openButton = $('kb-admin-open');
    if (!openButton) return;
    openButton.addEventListener('click', openAdmin);
    $('kb-admin-close').addEventListener('click', hideModal);
    $('kb-admin-modal').addEventListener('click', (event) => {
      if (event.target === $('kb-admin-modal')) hideModal();
    });
    $('kb-admin-login-form').addEventListener('submit', loginAdmin);
    $('kb-admin-logout').addEventListener('click', logoutAdmin);
    $('kb-admin-save').addEventListener('click', saveContent);
    $('kb-admin-reload').addEventListener('click', () => global.location.reload());
    $('kb-admin-station').addEventListener('change', () => {
      captureStationFields(); captureQuestionFields();
      state.selectedStation = Number($('kb-admin-station').value) || 0;
      state.selectedQuestion = 0;
      renderStation();
    });
    $('kb-admin-question-index').addEventListener('change', () => {
      captureStationFields(); captureQuestionFields();
      state.selectedQuestion = Number($('kb-admin-question-index').value) || 0;
      renderQuestion();
    });
    $('kb-admin-modal').addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hideModal();
    });
  }

  global.KotaBlokAdmin = {
    loadPublicContent,
    open: openAdmin,
    close: hideModal
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupUI);
  else setupUI();
})(window);
