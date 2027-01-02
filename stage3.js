// Profil pribadi, toko dan jam kota. Data koleksi lama tetap disimpan.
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
  const WEATHER = [
    { mode: 0, label: 'Siang Cerah', icon: '☀️', text: 'Langit cerah. Waktu yang cocok untuk menjelajah.' },
    { mode: 1, label: 'Senja', icon: '🌅', text: 'Langit keemasan menyambut sore Kota Blok.' },
    { mode: 2, label: 'Malam Berbintang', icon: '🌙', text: 'Lampu kota menyala dan bintang mulai terlihat.' },
    { mode: 3, label: 'Hujan', icon: '🌧️', text: 'Hujan turun. Jangan lupa berteduh!' }
  ];

  let bridge = null;
  let unsubscribers = [];
  let profile = null;

  let activeTab = 'economy';
  let saveTimer = null;
  let weatherTimer = null;
  let currentWeatherMode = null;
  let weatherOverrideFromHost = false;
  let weatherUpdateFn = null;
  let activeWeatherOverride = null;
  const WEATHER_OVERRIDE_MS = 30 * 60 * 1000;
  let lastPetActionAt = 0;
  let lastStatus = '';

  let profileReady = false;
  let joining = false;
  let loadSequence = 0;
  const worldNow = () => bridge && bridge.now ? bridge.now() : Date.now();
  function localDayKey() {
    return new Date(worldNow() + 8 * 3600000).toISOString().slice(0, 10);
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
    const p = Object.assign({}, base, input);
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

  async function saveProfile() {
    if (!profile) return;
    if (saveTimer) global.clearTimeout(saveTimer);
    if (joining || (bridge && !profileReady)) {
      setStatus('Profil belum siap. Masuk ulang sebelum menyimpan progres.', 'error');
      return;
    }
    const owner = bridge;
    profile._updatedAt = worldNow();
    try {
      if (global.localStorage) global.localStorage.setItem('kb-stage3-profile-v1-' + (bridge && bridge.playerId || 'local'), JSON.stringify(profile));
    } catch (_) { /* Local storage may be blocked; cloud persistence is still attempted. */ }
    renderHeader();
    saveTimer = global.setTimeout(async () => {
      saveTimer = null;
      if (owner !== bridge || !connected() || !profileReady) return;
      const tasks = [];
      if (typeof bridge.savePlayerProfile === 'function') tasks.push(bridge.savePlayerProfile(profile));

      const results = await Promise.allSettled(tasks);
      if (owner !== bridge) return;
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
    joining = true;
    const sequence = loadSequence;
    const uid = bridge.playerId;
    const localKey = 'kb-stage3-profile-v1-' + uid;
    let local = null;
    try { local = JSON.parse(localStorage.getItem(localKey) || 'null'); } catch (_) { local = null; }
    profile = normalizeProfile(local);
    render();
    try {
      if (typeof bridge.loadPlayerProfile === 'function') {
        const cloud = await bridge.loadPlayerProfile();
        if (sequence !== loadSequence || bridge !== nextBridge) return;
        if (cloud && (!cloud.data || typeof cloud.data !== 'object' || cloud.data.version !== 1)) throw new Error('Format profil tidak dikenali');
        if (cloud && cloud.data) {
          const remoteUpdatedAt = Number(cloud.updatedAt) || 0;
          const localUpdatedAt = Number(local && local._updatedAt) || 0;
          if (!local || remoteUpdatedAt >= localUpdatedAt) profile = normalizeProfile(cloud.data);
        }
      }
      profileReady = true;
    } catch (error) {
      if (sequence !== loadSequence || bridge !== nextBridge) return;
      profileReady = false;
    }
    joining = false;
    if (!profile) profile = defaultProfile();
    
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
        item.changedAt > 0 && item.changedAt <= worldNow() + 5000 && worldNow() - item.changedAt < WEATHER_OVERRIDE_MS)
        .sort((a, b) => b.changedAt - a.changedAt || (a.uid < b.uid ? 1 : -1));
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
    if (!profileReady) {
      render();
      setStatus('Profil gagal dimuat. Penyimpanan dijeda. Periksa Rules playerProfiles lalu masuk ulang.', 'error');
      return;
    }
    await saveProfile();
    if (sequence !== loadSequence || bridge !== nextBridge) return;
    render();
    setStatus('Terhubung. Profil pribadi siap.', 'success');
  }

  function detachBridge() {
    loadSequence++;
    global.clearTimeout(saveTimer);
    saveTimer = null;
    profileReady = joining = false;
    unsubscribers.forEach((off) => { try { if (typeof off === 'function') off(); } catch (_) {} });
    unsubscribers = [];
    if (bridge) profile = readSoloProfile();
    bridge = null;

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
    if (desc) desc.textContent = weather.text + ' Siklus mengikuti waktu Asia/Makassar.';
    if (changed && typeof global.KotaBlokSetTimeOfDay === 'function') global.KotaBlokSetTimeOfDay(mode);
  }

  function readCityClock() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(worldNow()));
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
    const overrideUntil = worldNow() + WEATHER_OVERRIDE_MS;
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
          ? global.firebase.database.ServerValue.TIMESTAMP : worldNow(),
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
      const clock = readCityClock();
      if (activeWeatherOverride && activeWeatherOverride.until > worldNow()) {
        applyWeatherMode(activeWeatherOverride.mode);
        return;
      }
      activeWeatherOverride = null;
      weatherOverrideFromHost = false;
      // Both devices derive automatic weather from server time.
      // Do not replace an existing manual override during a rejoin.
      applyWeatherMode(clock.mode);
    };
    weatherUpdateFn = update;
    update();
    if (weatherTimer) global.clearInterval(weatherTimer);
    weatherTimer = global.setInterval(update, 15000);
  }

  global.KotaBlokSetSharedWeather = setSharedWeather;
  global.KotaBlokGetWeatherState = () => ({
    mode: currentWeatherMode == null ? readCityClock().mode : currentWeatherMode,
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
          <div><div class="kb-s3-eyebrow">KOTA BLOK • PROFIL</div><h2 id="kb-s3-title">🛍️ Toko dan Koleksi</h2><p id="kb-s3-subtitle">Pilih kostum dan kendaraan favoritmu.</p></div>
          <button id="kb-s3-close" type="button" aria-label="Tutup">✕</button>
        </header>
        <section class="kb-s3-profile" id="kb-s3-profile"></section>
        <div class="kb-s3-status" id="kb-s3-status" role="status" aria-live="polite">Memuat data…</div>
        <main id="kb-s3-content" class="kb-s3-content"></main>
        <footer class="kb-s3-footer"><span>👤 Level, XP, dan koin adalah milik pribadi.</span><span>👥 Teman hingga 4 • Kelas hingga 30.</span></footer>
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

  function render() {
    renderHeader();
    const content = $('kb-s3-content');
    if (!content) return;
    document.querySelectorAll('[data-s3-tab]').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.s3Tab === activeTab));
    if (!profile) { content.replaceChildren(el('p', 'kb-s3-muted', 'Memuat profil pemain…')); return; }
    if (bridge && !profileReady && activeTab !== 'weather') {
      content.replaceChildren(el('p', 'kb-s3-muted', joining ? 'Memuat profil…' : 'Penyimpanan dijeda. Periksa Rules playerProfiles dan masuk ulang. Gunakan tombol cuaca di kota.'));
      return;
    }
    if (global.KotaBlokStage4 && typeof global.KotaBlokStage4.renderInto === 'function') global.KotaBlokStage4.renderInto(content);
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

    saveProfile();
    render();
    return { ok: true, message: item.name + ' berhasil dibeli.' };
  }

  function claimActivityReward(sessionId, xp, coins, statKey) {
    if (!profile || (bridge && !profileReady)) return { ok: false, message: 'Profil pemain belum siap.' };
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

  function readSoloProfile() {
    try { return normalizeProfile(JSON.parse(localStorage.getItem('kb-stage3-profile-v1-local'))); }
    catch (_) { return defaultProfile(); }
  }

  function init() {
    profile = readSoloProfile();
    global.addEventListener('kb:room-resumed', () => {
      if (bridge) attachBridge(bridge);
    });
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
