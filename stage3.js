/*
 * Petualangan Kota Blok — Tahap 3
 * Misi harian/NPC, berburu harta karun, rumah pribadi, peliharaan,
 * cuaca otomatis bersama. Progres ekonomi disimpan per UID, tidak dibagi.
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const DAY_MS = 86400000;
  const PETS = {
    cat: { name: 'Kucing', icon: '🐱', cost: 0 },
    dog: { name: 'Anjing', icon: '🐶', cost: 80 },
    rabbit: { name: 'Kelinci', icon: '🐰', cost: 100 },
    bird: { name: 'Burung', icon: '🐦', cost: 120 }
  };
  const DECOR = {
    flower: { name: 'Pot Bunga', icon: '🪴', cost: 25 },
    lamp: { name: 'Lampu Taman', icon: '💡', cost: 35 },
    bench: { name: 'Bangku', icon: '🪑', cost: 45 },
    tree: { name: 'Pohon Hias', icon: '🌳', cost: 55 },
    fountain: { name: 'Air Mancur', icon: '⛲', cost: 90 },
    swing: { name: 'Ayunan', icon: '🎠', cost: 75 },
    mailbox: { name: 'Kotak Surat', icon: '📮', cost: 65 },
    lantern: { name: 'Lampion Taman', icon: '🏮', cost: 70 },
    flag: { name: 'Bendera Kota', icon: '🚩', cost: 85 },
    flowerbed: { name: 'Taman Bunga', icon: '🌷', cost: 95 }
  };
  const TREASURES = [
    { id: 'clock', icon: '🕰️', title: 'Peti Menara Jam', clue: 'Aku punya jarum, tetapi tidak menjahit. Aku membantu menunjukkan waktu.', options: ['Jam', 'Piring', 'Sepatu'], answer: 0, xp: 30, coins: 20 },
    { id: 'book', icon: '📚', title: 'Peti Perpustakaan', clue: 'Aku punya banyak halaman dan menyimpan cerita serta ilmu.', options: ['Bantal', 'Buku', 'Bola'], answer: 1, xp: 35, coins: 25 },
    { id: 'hole', icon: '🕳️', title: 'Peti Gua Rahasia', clue: 'Semakin banyak tanah diambil dariku, semakin besar aku. Apakah aku?', options: ['Gunung', 'Lubang', 'Awan'], answer: 1, xp: 40, coins: 30 }
  ];
  const WEATHER = [
    { mode: 0, label: 'Siang Cerah', icon: '☀️', text: 'Langit cerah. Waktu yang cocok untuk menjelajah.' },
    { mode: 1, label: 'Senja', icon: '🌅', text: 'Langit keemasan menyambut sore Kota Blok.' },
    { mode: 2, label: 'Malam Berbintang', icon: '🌙', text: 'Lampu kota menyala dan bintang mulai terlihat.' },
    { mode: 3, label: 'Hujan', icon: '🌧️', text: 'Hujan turun. Jangan lupa berteduh!' }
  ];

  let bridge = null;
  let unsubscribers = [];
  let profile = null;
  let remotePublic = {};
  let activeTab = 'missions';
  let saveTimer = null;
  let weatherTimer = null;
  let currentWeatherMode = null;
  let weatherOverrideFromHost = false;
  let weatherUpdateFn = null;
  let lastWeatherPublishKey = '';
  let activeWeatherOverride = null;
  const WEATHER_OVERRIDE_MS = 30 * 60 * 1000;
  let lastPetActionAt = 0;
  let lastStatus = '';

  function localDayKey() {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const wib = new Date(utc + 7 * 3600000);
    return wib.getUTCFullYear() + '-' + String(wib.getUTCMonth() + 1).padStart(2, '0') + '-' + String(wib.getUTCDate()).padStart(2, '0');
  }

  function safeNumber(value, min, max, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }

  function defaultProfile() {
    return {
      version: 1, xp: 0, coins: 100,
      daily: { date: localDayKey(), treasureFound: [], petCareCount: 0, houseDecorCount: 0, claimed: [], coopClaimed: '', activityRewards: [] },
      house: { style: 'starter', decor: [] },
      pet: { owned: ['cat'], active: 'cat', name: 'Milo', hunger: 75, happiness: 75, careCount: 0 },
      inventory: { costumes: ['default'], vehicles: ['starter-kart'] },
      equipped: { costume: 'default', vehicle: 'starter-kart' },
      stats: { purchases: 0, activities: 0, parkourCompleted: 0, soccerCompleted: 0, festivalCompleted: 0, treasuresFound: 0 },
      medals: []
    };
  }

  function normalizeProfile(input) {
    const base = defaultProfile();
    if (!input || typeof input !== 'object') return base;
    const p = Object.assign(base, input);
    p.version = 1;
    p.xp = safeNumber(p.xp, 0, 10000000, 0);
    p.coins = safeNumber(p.coins, 0, 10000000, 100);
    p.daily = Object.assign(base.daily, p.daily || {});
    if (p.daily.date !== localDayKey()) {
      p.daily = { date: localDayKey(), treasureFound: [], petCareCount: 0, houseDecorCount: 0, claimed: [], coopClaimed: '', activityRewards: [] };
    }
    p.daily.treasureFound = Array.isArray(p.daily.treasureFound) ? p.daily.treasureFound.filter((v) => typeof v === 'string').slice(0, 3) : [];
    p.daily.petCareCount = safeNumber(p.daily.petCareCount, 0, 20, 0);
    p.daily.houseDecorCount = safeNumber(p.daily.houseDecorCount, 0, 20, 0);
    p.daily.claimed = Array.isArray(p.daily.claimed) ? p.daily.claimed.filter((v) => typeof v === 'string').slice(0, 10) : [];
    p.daily.activityRewards = Array.isArray(p.daily.activityRewards) ? [...new Set(p.daily.activityRewards.filter((v) => typeof v === 'string'))].slice(-10) : [];
    p.house = Object.assign(base.house, p.house || {});
    p.house.style = ['starter', 'cottage', 'modern'].includes(p.house.style) ? p.house.style : 'starter';
    p.house.decor = Array.isArray(p.house.decor) ? p.house.decor.filter((v) => Object.prototype.hasOwnProperty.call(DECOR, v)).slice(0, 30) : [];
    p.pet = Object.assign(base.pet, p.pet || {});
    p.pet.owned = Array.isArray(p.pet.owned) ? [...new Set(p.pet.owned.filter((v) => Object.prototype.hasOwnProperty.call(PETS, v)))].slice(0, 4) : ['cat'];
    if (!p.pet.owned.includes('cat')) p.pet.owned.unshift('cat');
    if (!p.pet.owned.includes(p.pet.active)) p.pet.active = p.pet.owned[0];
    p.pet.name = String(p.pet.name || 'Milo').replace(/[<>]/g, '').slice(0, 16) || 'Milo';
    p.pet.hunger = safeNumber(p.pet.hunger, 0, 100, 75);
    p.pet.happiness = safeNumber(p.pet.happiness, 0, 100, 75);
    p.pet.careCount = safeNumber(p.pet.careCount, 0, 100000, 0);
    p.inventory = Object.assign({ costumes: ['default'], vehicles: ['starter-kart'] }, p.inventory || {});
    p.inventory.costumes = [...new Set((Array.isArray(p.inventory.costumes) ? p.inventory.costumes : ['default']).filter((v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v)))].slice(0, 40);
    p.inventory.vehicles = [...new Set((Array.isArray(p.inventory.vehicles) ? p.inventory.vehicles : ['starter-kart']).filter((v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v)))].slice(0, 40);
    if (!p.inventory.costumes.includes('default')) p.inventory.costumes.unshift('default');
    if (!p.inventory.vehicles.includes('starter-kart')) p.inventory.vehicles.unshift('starter-kart');
    p.equipped = Object.assign({ costume: 'default', vehicle: 'starter-kart' }, p.equipped || {});
    if (!p.inventory.costumes.includes(p.equipped.costume)) p.equipped.costume = 'default';
    if (!p.inventory.vehicles.includes(p.equipped.vehicle)) p.equipped.vehicle = 'starter-kart';
    p.stats = Object.assign({ purchases: 0, activities: 0, parkourCompleted: 0, soccerCompleted: 0, festivalCompleted: 0, treasuresFound: 0 }, p.stats || {});
    ['purchases', 'activities', 'parkourCompleted', 'soccerCompleted', 'festivalCompleted'].forEach((key) => { p.stats[key] = safeNumber(p.stats[key], 0, 1000000, 0); });
    p.stats.treasuresFound = safeNumber(p.stats.treasuresFound, 0, 1000000, 0);
    const medalIds = ['first-steps', 'parkour-star', 'goal-master', 'festival-star', 'collector', 'shopper', 'treasure-master', 'level-5', 'level-10'];
    p.medals = Array.isArray(p.medals) ? [...new Set(p.medals.filter((v) => medalIds.includes(v)))].slice(0, medalIds.length) : [];
    return p;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function connected() {
    return !!(bridge && bridge.connected && bridge.playerId);
  }

  function setStatus(message, kind) {
    const node = $('kb-s3-status');
    if (!node) return;
    node.textContent = message;
    node.dataset.kind = kind || 'info';
    lastStatus = message;
  }

  function levelInfo() {
    const xp = profile ? profile.xp : 0;
    const level = Math.floor(xp / 100) + 1;
    return { level, current: xp % 100, next: 100, xp };
  }

  function award(xp, coins, reason) {
    if (!profile) return;
    profile.xp = safeNumber(profile.xp + xp, 0, 10000000, profile.xp);
    profile.coins = safeNumber(profile.coins + coins, 0, 10000000, profile.coins);
    setStatus('+' + xp + ' XP · +' + coins + ' koin — ' + reason, 'success');
    saveProfile();
  }

  function claimMission(id, xp, coins, title) {
    if (!profile || profile.daily.claimed.includes(id)) return false;
    profile.daily.claimed.push(id);
    award(xp, coins, title);
    return true;
  }

  function missionState() {
    const daily = profile ? profile.daily : defaultProfile().daily;
    return [
      { id: 'treasure', npc: 'Penjaga Hutan', icon: '🧭', title: 'Temukan 2 peti harta karun', value: daily.treasureFound.length, target: 2, xp: 55, coins: 35 },
      { id: 'petcare', npc: 'Bu Kebun', icon: '🐾', title: 'Rawat peliharaan 2 kali', value: Math.min(2, daily.petCareCount), target: 2, xp: 40, coins: 25 },
      { id: 'decorate', npc: 'Pak Arsitek', icon: '🏡', title: 'Hias rumah 1 kali', value: Math.min(1, daily.houseDecorCount), target: 1, xp: 45, coins: 30 }
    ];
  }

  function refreshMissionRewards() {
    if (!profile) return;
    missionState().forEach((mission) => {
      if (mission.value >= mission.target && !profile.daily.claimed.includes(mission.id)) {
        claimMission(mission.id, mission.xp, mission.coins, 'Misi ' + mission.npc + ' selesai');
      }
    });
  }

  function coopTreasureTotal() {
    const today = localDayKey();
    let total = profile ? profile.daily.treasureFound.length : 0;
    Object.entries(remotePublic || {}).forEach(([uid, packet]) => {
      if (bridge && uid === bridge.playerId) return;
      const data = packet && packet.data;
      if (data && data.date === today) total += safeNumber(data.treasureCount, 0, 3, 0);
    });
    return total;
  }

  function checkCoopReward() {
    if (!profile || profile.daily.coopClaimed === localDayKey()) return;
    if (coopTreasureTotal() >= 4) {
      profile.daily.coopClaimed = localDayKey();
      award(70, 45, 'Misi bersama dua pemain selesai');
    }
  }

  function makePublicSummary() {
    const pet = profile.pet;
    const info = PETS[pet.active] || PETS.cat;
    return {
      name: bridge ? String(bridge.playerName || 'Pemain').slice(0, 24) : 'Pemain',
      date: localDayKey(),
      treasureCount: profile.daily.treasureFound.length,
      level: levelInfo().level,
      pet: { type: pet.active, icon: info.icon, name: pet.name },
      house: { style: profile.house.style, decor: profile.house.decor.slice(0, 20) },
      cosmetics: { costume: profile.equipped.costume, vehicle: profile.equipped.vehicle },
      updatedAt: Date.now()
    };
  }

  async function saveProfile() {
    if (!profile) return;
    if (saveTimer) global.clearTimeout(saveTimer);
    profile._updatedAt = Date.now();
    try {
      if (global.localStorage) global.localStorage.setItem('kb-stage3-profile-v1-' + (bridge && bridge.playerId || 'local'), JSON.stringify(profile));
    } catch (_) { /* Local storage may be blocked; cloud persistence is still attempted. */ }
    renderHeader();
    saveTimer = global.setTimeout(async () => {
      saveTimer = null;
      if (!connected()) return;
      const tasks = [];
      if (typeof bridge.savePlayerProfile === 'function') tasks.push(bridge.savePlayerProfile(profile));
      tasks.push(bridge.publishFeature('s3-public', makePublicSummary()));
      const results = await Promise.allSettled(tasks);
      if (results.some((result) => result.status === 'rejected' || result.value === false)) {
        setStatus('Perubahan tersimpan di perangkat. Sinkronisasi cloud perlu diperiksa.', 'error');
      }
    }, 220);
  }

  async function attachBridge(nextBridge) {
    detachBridge();
    bridge = nextBridge || null;
    if (!connected()) { render(); return; }
    setStatus('Memuat profil dan data teman…');
    const uid = bridge.playerId;
    const localKey = 'kb-stage3-profile-v1-' + uid;
    let local = null;
    try { local = JSON.parse(localStorage.getItem(localKey) || 'null'); } catch (_) { local = null; }
    profile = normalizeProfile(local);
    try {
      if (typeof bridge.loadPlayerProfile === 'function') {
        const cloud = await bridge.loadPlayerProfile();
        if (cloud && cloud.data) {
          const remoteUpdatedAt = Number(cloud.updatedAt) || 0;
          const localUpdatedAt = Number(local && local._updatedAt) || 0;
          if (!local || remoteUpdatedAt >= localUpdatedAt) profile = normalizeProfile(cloud.data);
        }
      }
    } catch (error) { setStatus('Profil cloud belum dapat dimuat: ' + error.message, 'error'); }
    if (!profile) profile = defaultProfile();
    refreshMissionRewards();
    unsubscribers.push(bridge.watchFeature('s3-public', (records) => {
      remotePublic = records || {};
      checkCoopReward();
      render();
    }));
    unsubscribers.push(bridge.watchFeature('s3-weather', (records) => {
      if (!bridge) return;
      const manualPackets = Object.entries(records || {}).map(([uid, packet]) => {
        const data = packet && packet.data;
        const envelopeTime = Number(packet && packet.updatedAt) || 0;
        // changedAt is a Firebase server timestamp, so devices with slightly
        // different local clocks still agree on which manual weather wins.
        const changedAt = Number(data && data.changedAt) || envelopeTime;
        return { uid, data, changedAt };
      }).filter((item) => item.data && item.data.source === 'manual' &&
        Number.isInteger(Number(item.data.mode)) && Number(item.data.mode) >= 0 && Number(item.data.mode) <= 3 &&
        item.changedAt > 0 && Date.now() - item.changedAt < WEATHER_OVERRIDE_MS + 120000)
        .sort((a, b) => b.changedAt - a.changedAt);
      activeWeatherOverride = manualPackets.length ? {
        mode: Number(manualPackets[0].data.mode),
        until: manualPackets[0].changedAt + WEATHER_OVERRIDE_MS,
        by: String(manualPackets[0].data.changedBy || 'Teman'),
        uid: manualPackets[0].uid
      } : null;
      weatherOverrideFromHost = !!activeWeatherOverride;
      if (activeWeatherOverride) applyWeatherMode(activeWeatherOverride.mode);
      else if (weatherUpdateFn) weatherUpdateFn();
      if (activeTab === 'weather') render();
    }));
    if (weatherUpdateFn) weatherUpdateFn();
    await saveProfile();
    render();
    setStatus('Terhubung. Profil pribadi dan dunia teman siap.', 'success');
  }

  function detachBridge() {
    unsubscribers.forEach((off) => { try { if (typeof off === 'function') off(); } catch (_) {} });
    unsubscribers = [];
    bridge = null;
    remotePublic = {};
    weatherOverrideFromHost = false;
    activeWeatherOverride = null;
  }

  function applyWeatherMode(mode) {
    if (!Number.isInteger(mode) || mode < 0 || mode > 3) return;
    const changed = currentWeatherMode !== mode;
    currentWeatherMode = mode;
    const weather = WEATHER[mode];
    const label = $('kb-s3-weather-current');
    if (label) label.textContent = weather.icon + ' ' + weather.label;
    const desc = $('kb-s3-weather-desc');
    if (desc) desc.textContent = weather.text + ' Siklus mengikuti waktu Asia/Jakarta.';
    if (changed && typeof global.KotaBlokSetTimeOfDay === 'function') global.KotaBlokSetTimeOfDay(mode);
  }

  function readJakartaClock() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date());
    const vals = {};
    parts.forEach((part) => { vals[part.type] = part.value; });
    const hour = Number(vals.hour || 12);
    const date = String(vals.year || '2026') + String(vals.month || '01') + String(vals.day || '01');
    const block = Math.floor(hour / 3);
    let mode;
    if (hour >= 5 && hour < 9) mode = 1;
    else if (hour >= 9 && hour < 16) mode = 0;
    else if (hour >= 16 && hour < 19) mode = 1;
    else mode = 2;
    const hash = (Number(date) * 31 + block * 1103515245) >>> 0;
    if (hour >= 11 && hour <= 18 && hash % 5 === 0) mode = 3;
    return { hour, date, block, mode, key: date + '-' + block + '-' + mode };
  }

  async function setSharedWeather(mode) {
    const numeric = Number(mode);
    if (!Number.isInteger(numeric) || numeric < 0 || numeric > 3) return false;
    const overrideUntil = Date.now() + WEATHER_OVERRIDE_MS;
    activeWeatherOverride = { mode: numeric, until: overrideUntil, by: bridge ? (bridge.playerName || 'Pemain') : 'Anda', uid: bridge && bridge.playerId };
    weatherOverrideFromHost = true;
    applyWeatherMode(numeric);
    render();
    if (connected() && typeof bridge.publishFeature === 'function') {
      const ok = await bridge.publishFeature('s3-weather', {
        mode: numeric,
        source: 'manual',
        changedBy: String(bridge.playerName || 'Pemain').slice(0, 24),
        changedAt: global.firebase && global.firebase.database && global.firebase.database.ServerValue
          ? global.firebase.database.ServerValue.TIMESTAMP : Date.now(),
        overrideDurationMs: WEATHER_OVERRIDE_MS,
        overrideUntil,
        room: String(bridge.room || '').slice(0, 16)
      });
      if (!ok) {
        setStatus('Suasana berubah di perangkat ini, tetapi belum tersinkron ke teman. Periksa koneksi ruang dan Firebase Rules.', 'error');
        return false;
      }
      setStatus('Suasana ' + WEATHER[numeric].label + ' diterapkan untuk semua pemain selama 30 menit.', 'success');
      return true;
    }
    setStatus('Suasana ' + WEATHER[numeric].label + ' diterapkan di perangkat ini. Gabung ruang untuk menyinkronkan ke teman.', 'info');
    return true;
  }

  function startWeatherClock() {
    global.KotaBlokAutoWeather = true;
    const update = () => {
      const clock = readJakartaClock();
      if (activeWeatherOverride && activeWeatherOverride.until > Date.now()) {
        applyWeatherMode(activeWeatherOverride.mode);
        return;
      }
      activeWeatherOverride = null;
      weatherOverrideFromHost = false;
      if (connected() && bridge.slot === 'slot1' && clock.key !== lastWeatherPublishKey) {
        lastWeatherPublishKey = clock.key;
        bridge.publishFeature('s3-weather', {
          mode: clock.mode, source: 'automatic', day: localDayKey(), block: clock.block,
          key: clock.key, publishedAt: Date.now(), room: String(bridge.room || '').slice(0, 16)
        }).then((ok) => { if (!ok) setStatus('Cuaca otomatis aktif di perangkat ini; sinkronisasi ruang belum berhasil.', 'error'); });
      }
      applyWeatherMode(clock.mode);
    };
    weatherUpdateFn = update;
    update();
    if (weatherTimer) global.clearInterval(weatherTimer);
    weatherTimer = global.setInterval(update, 15000);
  }

  global.KotaBlokSetSharedWeather = setSharedWeather;
  global.KotaBlokGetWeatherState = () => ({
    mode: currentWeatherMode == null ? readJakartaClock().mode : currentWeatherMode,
    override: activeWeatherOverride ? { mode: activeWeatherOverride.mode, until: activeWeatherOverride.until, by: activeWeatherOverride.by } : null
  });

  function createPanel() {
    if ($('kb-stage3-modal')) return;
    const root = $('kb-app-root') || document.body;
    const panel = el('section', 'kb-s3-modal');
    panel.id = 'kb-stage3-modal';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'kb-s3-title');
    panel.innerHTML = `
      <div class="kb-s3-card">
        <header class="kb-s3-header">
          <div><div class="kb-s3-eyebrow">KOTA BLOK • TAHAP 3</div><h2 id="kb-s3-title">🌍 Dunia dan Petualangan</h2><p id="kb-s3-subtitle">Misi, harta karun, rumah, dan peliharaan.</p></div>
          <button id="kb-s3-close" type="button" aria-label="Tutup">✕</button>
        </header>
        <section class="kb-s3-profile" id="kb-s3-profile"></section>
        <div class="kb-s3-status" id="kb-s3-status" role="status" aria-live="polite">Memuat data…</div>
        <nav class="kb-s3-tabs" aria-label="Menu dunia">
          <button type="button" data-s3-tab="missions">📜 Misi & NPC</button>
          <button type="button" data-s3-tab="treasure">🧰 Harta Karun</button>
          <button type="button" data-s3-tab="house">🏡 Rumah & Pet</button>
          <button type="button" data-s3-tab="weather">🌦️ Cuaca</button>
          <button type="button" data-s3-tab="economy">🏅 Toko & Koleksi</button>
        </nav>
        <main id="kb-s3-content" class="kb-s3-content"></main>
        <footer class="kb-s3-footer"><span>👤 Level, XP, dan koin adalah milik pribadi.</span><span>👥 Maksimal 2 pemain per ruang.</span></footer>
      </div>`;
    root.appendChild(panel);
    $('kb-stage3-open')?.addEventListener('click', openPanel);
    $('kb-s3-close').addEventListener('click', closePanel);
    panel.addEventListener('pointerdown', (event) => { if (event.target === panel) closePanel(); });
    panel.querySelectorAll('[data-s3-tab]').forEach((button) => button.addEventListener('click', () => { activeTab = button.dataset.s3Tab; render(); }));
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden) closePanel(); });
  }

  function openPanel() { const panel = $('kb-stage3-modal'); if (panel) { panel.hidden = false; render(); } }
  function closePanel() { const panel = $('kb-stage3-modal'); if (panel) panel.hidden = true; }

  function button(label, action, className) {
    const b = el('button', className || 'kb-s3-button', label);
    b.type = 'button'; b.addEventListener('click', action); return b;
  }

  function renderHeader() {
    const node = $('kb-s3-profile');
    if (!node || !profile) return;
    const info = levelInfo();
    const row = el('div', 'kb-s3-profile-row');
    const left = el('div', 'kb-s3-profile-main');
    left.appendChild(el('strong', '', '⭐ Level ' + info.level));
    left.appendChild(el('span', '', info.xp + ' XP total'));
    const right = el('div', 'kb-s3-wallet');
    right.appendChild(el('strong', '', '🪙 ' + profile.coins));
    right.appendChild(el('span', '', 'Koin pribadi'));
    row.append(left, right);
    const track = el('div', 'kb-s3-xp-track');
    const fill = el('div', 'kb-s3-xp-fill');
    fill.style.width = info.current + '%'; track.appendChild(fill);
    node.replaceChildren(row, track);
  }

  function renderMissions(content) {
    const wrap = el('div', 'kb-s3-section');
    wrap.appendChild(el('h3', '', '🧑‍🤝‍🧑 Warga Kota Blok dan Misi Harian'));
    wrap.appendChild(el('p', 'kb-s3-muted', 'Bantu warga menyelesaikan tugas. Hadiah masuk ke akun masing-masing pemain. Misi harian berganti setiap pukul 00.00 WIB.'));
    missionState().forEach((m) => {
      const done = m.value >= m.target;
      const claimed = profile.daily.claimed.includes(m.id);
      const card = el('article', 'kb-s3-mission');
      card.appendChild(el('div', 'kb-s3-mission-npc', m.icon));
      const body = el('div', 'kb-s3-mission-body');
      body.appendChild(el('strong', '', m.npc));
      body.appendChild(el('span', '', m.title));
      body.appendChild(el('small', '', 'Progres ' + m.value + '/' + m.target + ' • Hadiah ' + m.xp + ' XP + ' + m.coins + ' koin'));
      const bar = el('div', 'kb-s3-progress'); const fill = el('i', ''); fill.style.width = Math.min(100, m.value / m.target * 100) + '%'; bar.appendChild(fill); body.appendChild(bar);
      body.appendChild(el('em', '', claimed ? 'Hadiah sudah diterima' : done ? 'Misi selesai!' : 'Lanjutkan petualangan untuk menyelesaikan misi.'));
      card.appendChild(body);
      wrap.appendChild(card);
    });
    const total = coopTreasureTotal();
    const coop = el('article', 'kb-s3-coop');
    coop.appendChild(el('strong', '', '🤝 Misi Kerja Sama: Temukan 4 peti bersama'));
    coop.appendChild(el('p', '', 'Peti yang ditemukan oleh kedua pemain dalam ruang hari ini dihitung bersama. Hadiah 70 XP + 45 koin untuk setiap pemain.'));
    const bar = el('div', 'kb-s3-progress'); const fill = el('i', ''); fill.style.width = Math.min(100, total / 4 * 100) + '%'; bar.appendChild(fill); coop.appendChild(bar);
    coop.appendChild(el('small', '', 'Progres bersama: ' + Math.min(total, 4) + '/4' + (profile.daily.coopClaimed === localDayKey() ? ' • Hadiah diterima' : '')));
    wrap.appendChild(coop);
    content.replaceChildren(wrap);
  }

  function collectTreasure(treasure, selectedIndex, feedbackNode) {
    if (profile.daily.treasureFound.includes(treasure.id)) { feedbackNode.textContent = 'Peti ini sudah dibuka hari ini.'; return; }
    if (selectedIndex !== treasure.answer) { feedbackNode.textContent = 'Belum tepat. Coba pikirkan petunjuknya lagi!'; return; }
    profile.daily.treasureFound.push(treasure.id);
    profile.stats.treasuresFound = safeNumber(profile.stats.treasuresFound + 1, 0, 1000000, 0);
    award(treasure.xp, treasure.coins, 'Peti berhasil ditemukan');
    refreshMissionRewards();
    saveProfile();
    checkCoopReward();
    feedbackNode.textContent = '🎉 Benar! Kamu mendapatkan ' + treasure.xp + ' XP dan ' + treasure.coins + ' koin.';
    render();
  }

  function renderTreasure(content) {
    const wrap = el('div', 'kb-s3-section');
    wrap.appendChild(el('h3', '', '🧰 Berburu Harta Karun'));
    wrap.appendChild(el('p', 'kb-s3-muted', 'Temukan peti rahasia dengan memecahkan teka-teki. Setiap peti hanya dapat diklaim sekali per hari oleh setiap pemain.'));
    TREASURES.forEach((t) => {
      const card = el('article', 'kb-s3-treasure');
      card.appendChild(el('div', 'kb-s3-treasure-icon', t.icon));
      card.appendChild(el('strong', '', t.title));
      card.appendChild(el('p', '', t.clue));
      const feedback = el('div', 'kb-s3-feedback', profile.daily.treasureFound.includes(t.id) ? '✅ Sudah ditemukan hari ini.' : 'Pilih jawaban yang tepat:');
      const options = el('div', 'kb-s3-choice-grid');
      t.options.forEach((option, index) => {
        const b = button(option, () => collectTreasure(t, index, feedback), 'kb-s3-choice');
        b.disabled = profile.daily.treasureFound.includes(t.id);
        options.appendChild(b);
      });
      card.append(options, feedback);
      wrap.appendChild(card);
    });
    content.replaceChildren(wrap);
  }

  function buyDecor(id) {
    const item = DECOR[id];
    if (!item || !profile) return;
    if (profile.coins < item.cost) { setStatus('Koin belum cukup untuk membeli ' + item.name + '.', 'error'); return; }
    if (profile.house.decor.length >= 20) { setStatus('Rumah sudah mencapai batas 20 dekorasi.', 'error'); return; }
    profile.coins -= item.cost;
    profile.house.decor.push(id);
    profile.stats.purchases = safeNumber(profile.stats.purchases + 1, 0, 1000000, 0);
    profile.daily.houseDecorCount += 1;
    award(0, 0, item.name + ' ditambahkan ke rumah');
    refreshMissionRewards();
    saveProfile(); render();
  }

  function carePet(action) {
    if (!profile) return;
    const now = Date.now();
    if (now - lastPetActionAt < 2500) { setStatus('Tunggu sebentar sebelum merawat peliharaan lagi.', 'error'); return; }
    if (profile.daily.petCareCount >= 8) { setStatus('Batas perawatan harian sudah tercapai.', 'error'); return; }
    lastPetActionAt = now;
    if (action === 'feed') {
      if (profile.pet.hunger >= 95) { setStatus('Peliharaan masih kenyang.', 'info'); return; }
      profile.pet.hunger = Math.min(100, profile.pet.hunger + 25);
    } else {
      if (profile.pet.happiness >= 95) { setStatus('Peliharaan sudah sangat senang.', 'info'); return; }
      profile.pet.happiness = Math.min(100, profile.pet.happiness + 25);
    }
    profile.daily.petCareCount += 1;
    profile.pet.careCount += 1;
    refreshMissionRewards();
    setStatus(action === 'feed' ? 'Peliharaan sudah diberi makan.' : 'Peliharaan senang bermain denganmu.', 'success');
    saveProfile(); render();
  }

  function adoptPet(id) {
    const pet = PETS[id];
    if (!pet || !profile || profile.pet.owned.includes(id)) return;
    if (profile.coins < pet.cost) { setStatus('Koin belum cukup untuk mengadopsi ' + pet.name + '.', 'error'); return; }
    if (profile.pet.owned.length >= 4) { setStatus('Koleksi peliharaan sudah penuh.', 'error'); return; }
    profile.coins -= pet.cost;
    profile.stats.purchases = safeNumber(profile.stats.purchases + 1, 0, 1000000, 0);
    profile.pet.owned.push(id);
    profile.pet.active = id;
    profile.pet.hunger = 75;
    profile.pet.happiness = 75;
    setStatus(pet.name + ' berhasil diadopsi!', 'success');
    saveProfile(); render();
  }

  function renderHouse(content) {
    const wrap = el('div', 'kb-s3-section');
    wrap.appendChild(el('h3', '', '🏡 Rumah Pribadi dan Peliharaan'));
    wrap.appendChild(el('p', 'kb-s3-muted', 'Setiap pemain memiliki rumah dan koleksi sendiri. Teman dalam ruang yang sama dapat melihat ringkasan rumah Anda.'));
    const house = el('article', 'kb-s3-house');
    house.appendChild(el('div', 'kb-s3-house-art', profile.house.style === 'modern' ? '🏢' : profile.house.style === 'cottage' ? '🏠' : '🏡'));
    house.appendChild(el('strong', '', 'Rumah Saya'));
    house.appendChild(el('span', '', 'Gaya: ' + ({ starter: 'Rumah Awal', cottage: 'Pondok Ceria', modern: 'Rumah Modern' })[profile.house.style]));
    house.appendChild(el('p', 'kb-s3-muted', 'Dekorasi: ' + (profile.house.decor.length ? profile.house.decor.map((id) => DECOR[id].icon).join(' ') : 'Belum ada dekorasi')));
    const styles = el('div', 'kb-s3-choice-grid');
    [['starter','🏡 Rumah Awal',0],['cottage','🏠 Pondok Ceria',90],['modern','🏢 Rumah Modern',150]].forEach(([id,label,cost]) => {
      const b = button(label + (cost ? ' · ' + cost + ' koin' : ''), () => {
        if (profile.house.style === id) return;
        if (profile.coins < cost) { setStatus('Koin belum cukup.', 'error'); return; }
        profile.coins -= cost; profile.house.style = id; profile.stats.purchases = safeNumber(profile.stats.purchases + 1, 0, 1000000, 0); profile.daily.houseDecorCount += 1;
        refreshMissionRewards(); setStatus('Gaya rumah diperbarui.', 'success'); saveProfile(); render();
      }, 'kb-s3-choice');
      b.disabled = profile.house.style === id;
      styles.appendChild(b);
    });
    house.appendChild(styles);
    const storeTitle = el('h4', '', '🛍️ Dekorasi Rumah'); wrap.append(house, storeTitle);
    const store = el('div', 'kb-s3-store-grid');
    Object.entries(DECOR).forEach(([id, item]) => {
      const card = el('div', 'kb-s3-store-item');
      card.appendChild(el('span', '', item.icon)); card.appendChild(el('strong', '', item.name));
      card.appendChild(button('Beli · ' + item.cost + ' koin', () => buyDecor(id), 'kb-s3-small-button'));
      store.appendChild(card);
    });
    wrap.appendChild(store);

    const pet = profile.pet;
    const petInfo = PETS[pet.active] || PETS.cat;
    const petCard = el('article', 'kb-s3-pet');
    petCard.appendChild(el('div', 'kb-s3-pet-icon', petInfo.icon));
    petCard.appendChild(el('strong', '', pet.name + ' • ' + petInfo.name));
    petCard.appendChild(el('span', '', '🍎 Kenyang: ' + pet.hunger + '% · 😊 Bahagia: ' + pet.happiness + '%'));
    const care = el('div', 'kb-s3-choice-grid');
    care.appendChild(button('🍎 Beri Makan', () => carePet('feed'), 'kb-s3-choice'));
    care.appendChild(button('🎾 Ajak Bermain', () => carePet('play'), 'kb-s3-choice'));
    petCard.appendChild(care);
    wrap.appendChild(petCard);
    const petTitle = el('h4', '', '🐾 Adopsi Peliharaan'); wrap.appendChild(petTitle);
    const pets = el('div', 'kb-s3-store-grid');
    Object.entries(PETS).forEach(([id, item]) => {
      const card = el('div', 'kb-s3-store-item');
      card.appendChild(el('span', '', item.icon)); card.appendChild(el('strong', '', item.name));
      const owned = pet.owned.includes(id);
      card.appendChild(button(owned ? (pet.active === id ? 'Dipilih' : 'Pilih') : 'Adopsi · ' + item.cost + ' koin', () => {
        if (owned) { profile.pet.active = id; setStatus('Peliharaan diganti.', 'success'); saveProfile(); render(); }
        else adoptPet(id);
      }, 'kb-s3-small-button'));
      pets.appendChild(card);
    });
    wrap.appendChild(pets);

    const friendEntries = Object.entries(remotePublic || {}).filter(([uid, packet]) => bridge && uid !== bridge.playerId && packet && packet.data && packet.data.house);
    const friend = el('article', 'kb-s3-friend-house');
    friend.appendChild(el('h4', '', '🏘️ Rumah Teman'));
    if (!friendEntries.length) friend.appendChild(el('p', 'kb-s3-muted', connected() ? 'Belum ada teman yang membagikan rumah di ruang ini.' : 'Gabung ke ruang multiplayer untuk melihat rumah teman.'));
    friendEntries.forEach(([uid, packet]) => {
      const d = packet.data; const h = d.house || {};
      friend.appendChild(el('strong', '', d.name || 'Teman'));
      friend.appendChild(el('p', '', 'Rumah ' + (h.style || 'starter') + ' · ' + (Array.isArray(h.decor) ? h.decor.map((id) => DECOR[id] ? DECOR[id].icon : '').join(' ') : '')));
      friend.appendChild(el('span', '', 'Peliharaan: ' + (d.pet ? d.pet.icon + ' ' + d.pet.name : 'Belum ada')));
    });
    wrap.appendChild(friend);
    content.replaceChildren(wrap);
  }

  function renderWeather(content) {
    const wrap = el('div', 'kb-s3-section');
    const hourText = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    const info = WEATHER[currentWeatherMode == null ? 0 : currentWeatherMode];
    wrap.appendChild(el('h3', '', '🌦️ Cuaca Otomatis Kota Blok'));
    const card = el('article', 'kb-s3-weather-card');
    card.appendChild(el('div', 'kb-s3-weather-icon', info.icon));
    card.appendChild(el('strong', '', info.label));
    card.appendChild(el('p', '', info.text));
    card.appendChild(el('small', '', 'Waktu Kota Blok: ' + hourText + ' WIB'));
    card.appendChild(el('p', 'kb-s3-muted', 'Semua pemain di ruang yang sama melihat suasana yang sama: langit, pencahayaan, kabut, lampu kota, dan efek hujan.'));
    if (activeWeatherOverride && activeWeatherOverride.until > Date.now()) {
      const remaining = Math.max(1, Math.ceil((activeWeatherOverride.until - Date.now()) / 60000));
      card.appendChild(el('small', 'kb-s3-muted', 'Pengaturan manual oleh ' + activeWeatherOverride.by + ' • kembali otomatis sekitar ' + remaining + ' menit lagi.'));
    } else {
      card.appendChild(el('small', 'kb-s3-muted', 'Mode otomatis mengikuti jam Asia/Jakarta. Siapa pun di ruang dapat mengubah suasana untuk semua pemain.'));
    }
    wrap.appendChild(card);
    const controls = el('div', 'kb-s3-weather-controls');
    WEATHER.forEach((item) => {
      const b = button(item.icon + ' ' + item.label, () => {
        setSharedWeather(item.mode).catch((error) => setStatus('Gagal mengubah suasana: ' + (error.message || 'koneksi bermasalah'), 'error'));
      }, 'kb-s3-weather-choice');
      b.setAttribute('aria-pressed', String(currentWeatherMode === item.mode));
      controls.appendChild(b);
    });
    wrap.appendChild(controls);
    wrap.appendChild(el('p', 'kb-s3-muted', 'Pilih suasana untuk semua pemain. Perubahan manual bertahan 30 menit sebelum kembali ke siklus otomatis.'));
    content.replaceChildren(wrap);
  }

  function render() {
    renderHeader();
    const content = $('kb-s3-content');
    if (!content) return;
    document.querySelectorAll('[data-s3-tab]').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.s3Tab === activeTab));
    if (!profile) { content.replaceChildren(el('p', 'kb-s3-muted', 'Memuat profil pemain…')); return; }
    if (activeTab === 'missions') renderMissions(content);
    else if (activeTab === 'treasure') renderTreasure(content);
    else if (activeTab === 'house') renderHouse(content);
    else if (activeTab === 'weather') renderWeather(content);
    else if (activeTab === 'economy' && global.KotaBlokStage4 && typeof global.KotaBlokStage4.renderInto === 'function') global.KotaBlokStage4.renderInto(content);
  }

  function economySnapshot() {
    if (!profile) return null;
    return JSON.parse(JSON.stringify(profile));
  }

  function purchaseEconomyItem(category, id, cost) {
    if (!profile || !['costumes', 'vehicles'].includes(category)) return { ok: false, message: 'Kategori barang tidak valid.' };
    const itemId = String(id || '');
    if (!/^[a-z0-9-]{1,40}$/.test(itemId)) return { ok: false, message: 'ID barang tidak valid.' };
    const prices = {
      costumes: { 'explorer-set': 120, 'astronaut-suit': 220, 'superhero-suit': 280, 'forest-guardian': 190 },
      vehicles: { 'red-racer': 350, 'blue-buggy': 400, 'happy-scooter': 260 }
    };
    if (!Object.prototype.hasOwnProperty.call(prices[category], itemId)) return { ok: false, message: 'Barang tidak tersedia di katalog.' };
    const price = prices[category][itemId];
    if (Number(cost) !== price) return { ok: false, message: 'Harga barang tidak cocok dengan katalog.' };
    const owned = profile.inventory[category];
    if (owned.includes(itemId)) return { ok: false, message: 'Barang ini sudah dimiliki.' };
    if (profile.coins < price) return { ok: false, message: 'Koin belum cukup.' };
    if (owned.length >= 40) return { ok: false, message: 'Koleksi sudah mencapai batas.' };
    profile.coins = safeNumber(profile.coins - price, 0, 10000000, profile.coins);
    owned.push(itemId);
    profile.stats.purchases = safeNumber(profile.stats.purchases + 1, 0, 1000000, 0);
    saveProfile();
    render();
    return { ok: true, message: 'Barang berhasil dibeli.' };
  }

  function purchaseHouseDecor(id) {
    const item = DECOR[String(id || '')];
    if (!profile || !item) return { ok: false, message: 'Dekorasi tidak ditemukan.' };
    if (profile.house.decor.includes(id)) return { ok: false, message: 'Dekorasi sudah dimiliki.' };
    if (profile.house.decor.length >= 30) return { ok: false, message: 'Koleksi dekorasi rumah sudah penuh.' };
    if (profile.coins < item.cost) return { ok: false, message: 'Koin belum cukup.' };
    profile.coins -= item.cost;
    profile.house.decor.push(id);
    profile.daily.houseDecorCount = safeNumber(profile.daily.houseDecorCount + 1, 0, 20, 0);
    profile.stats.purchases = safeNumber(profile.stats.purchases + 1, 0, 1000000, 0);
    refreshMissionRewards();
    saveProfile();
    render();
    return { ok: true, message: item.name + ' berhasil dibeli.' };
  }

  function claimActivityReward(sessionId, xp, coins, statKey) {
    if (!profile) return { ok: false, message: 'Profil pemain belum siap.' };
    const id = String(sessionId || '').slice(0, 100);
    if (!id) return { ok: false, message: 'ID aktivitas tidak valid.' };
    if (!Array.isArray(profile.daily.activityRewards)) profile.daily.activityRewards = [];
    if (profile.daily.activityRewards.includes(id)) return { ok: false, message: 'Hadiah aktivitas ini sudah diterima.' };
    if (profile.daily.activityRewards.length >= 5) return { ok: false, message: 'Batas hadiah aktivitas harian sudah tercapai.' };
    profile.daily.activityRewards.push(id);
    profile.stats.activities = safeNumber(profile.stats.activities + 1, 0, 1000000, 0);
    const allowedStats = ['parkourCompleted', 'soccerCompleted', 'festivalCompleted'];
    if (allowedStats.includes(statKey)) profile.stats[statKey] = safeNumber(profile.stats[statKey] + 1, 0, 1000000, 0);
    award(safeNumber(xp, 0, 500, 0), safeNumber(coins, 0, 500, 0), 'Hadiah aktivitas multiplayer');
    return { ok: true, message: 'Hadiah aktivitas berhasil diterima.' };
  }

  function equipEconomyItem(category, id) {
    if (!profile || !['costumes', 'vehicles'].includes(category)) return false;
    const itemId = String(id || '');
    if (!profile.inventory[category].includes(itemId)) return false;
    profile.equipped[category === 'costumes' ? 'costume' : 'vehicle'] = itemId;
    saveProfile();
    render();
    return true;
  }

  function grantEconomyReward(xp, coins, reason, statKey) {
    if (!profile) return false;
    const xpValue = safeNumber(xp, 0, 500, 0);
    const coinValue = safeNumber(coins, 0, 500, 0);
    if (statKey && ['activities', 'parkourCompleted', 'soccerCompleted', 'festivalCompleted'].includes(statKey)) {
      profile.stats[statKey] = safeNumber(profile.stats[statKey] + 1, 0, 1000000, 0);
    }
    award(xpValue, coinValue, String(reason || 'Hadiah aktivitas').slice(0, 80));
    return true;
  }

  function addEconomyMedal(id) {
    if (!profile) return false;
    const allowed = ['first-steps', 'parkour-star', 'goal-master', 'festival-star', 'collector', 'shopper', 'treasure-master', 'level-5', 'level-10'];
    if (!allowed.includes(id) || profile.medals.includes(id)) return false;
    profile.medals.push(id);
    saveProfile();
    return true;
  }

  global.KotaBlokStage3Economy = {
    getSnapshot: economySnapshot,
    purchaseItem: purchaseEconomyItem,
    equipItem: equipEconomyItem,
    grantReward: grantEconomyReward,
    addMedal: addEconomyMedal,
    buyDecor: purchaseHouseDecor,
    claimActivityReward,
    save: saveProfile,
    getDecorCatalog: () => JSON.parse(JSON.stringify(DECOR)),
    getLevelInfo: () => levelInfo(),
    refresh: render
  };

  function init() {
    profile = normalizeProfile(null);
    createPanel();
    startWeatherClock();
    global.addEventListener('kb:stage2-room-connected', (event) => attachBridge(event.detail && event.detail.bridge));
    global.addEventListener('kb:stage2-room-disconnected', detachBridge);
    if (global.KotaBlokStage2Bridge) attachBridge(global.KotaBlokStage2Bridge);
    render();
    global.setInterval(() => {
      if (profile && profile.daily.date !== localDayKey()) {
        profile.daily = { date: localDayKey(), treasureFound: [], petCareCount: 0, houseDecorCount: 0, claimed: [], coopClaimed: '', activityRewards: [] };
        saveProfile(); render();
      }
    }, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(window);
