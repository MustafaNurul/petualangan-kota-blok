/*
 * Petualangan Kota Blok — Tahap 4: Level, XP, Koin, Toko, Koleksi, Medali.
 * Profil menggunakan profil pribadi Tahap 3 per UID agar saldo tidak dibagi antar pemain.
 * Ini adalah ekonomi sisi-klien untuk game edukatif; bukan sistem anti-cheat server-authoritative.
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const COSTUMES = [
    { id: 'default', name: 'Pakaian Awal', icon: '👕', cost: 0, description: 'Kostum bawaan petualang.' },
    { id: 'explorer-set', name: 'Set Penjelajah', icon: '🧭', cost: 120, description: 'Koleksi kostum bertema petualangan.' },
    { id: 'astronaut-suit', name: 'Baju Astronaut', icon: '🚀', cost: 220, description: 'Koleksi kostum penjelajah luar angkasa.' },
    { id: 'superhero-suit', name: 'Kostum Pahlawan', icon: '🦸', cost: 280, description: 'Kostum spesial untuk koleksi.' },
    { id: 'forest-guardian', name: 'Penjaga Hutan', icon: '🌳', cost: 190, description: 'Kostum bertema alam.' }
  ];
  const VEHICLES = [
    { id: 'starter-kart', name: 'Kart Awal', icon: '🏎️', cost: 0, description: 'Kendaraan koleksi bawaan.' },
    { id: 'red-racer', name: 'Mobil Balap Merah', icon: '🚗', cost: 350, description: 'Koleksi kendaraan untuk pengembangan arena balap mobil.' },
    { id: 'blue-buggy', name: 'Buggy Biru', icon: '🚙', cost: 400, description: 'Koleksi kendaraan untuk pengembangan arena balap mobil.' },
    { id: 'happy-scooter', name: 'Skuter Ceria', icon: '🛵', cost: 260, description: 'Koleksi kendaraan untuk pengembangan kendaraan Kota Blok.' }
  ];
  const MEDALS = [
    { id: 'first-steps', name: 'Langkah Pertama', icon: '👣', description: 'Selesaikan aktivitas multiplayer pertama.' },
    { id: 'parkour-star', name: 'Bintang Parkour', icon: '🏃', description: 'Selesaikan satu tantangan Parkour.' },
    { id: 'goal-master', name: 'Jago Penalti', icon: '⚽', description: 'Selesaikan satu pertandingan penalti.' },
    { id: 'festival-star', name: 'Bintang Festival', icon: '🎪', description: 'Selesaikan tiga mini-game Festival.' },
    { id: 'shopper', name: 'Pembeli Pertama', icon: '🛍️', description: 'Beli satu barang dari toko.' },
    { id: 'collector', name: 'Kolektor Hebat', icon: '🎒', description: 'Miliki minimal enam koleksi.' },
    { id: 'treasure-master', name: 'Penemu Harta', icon: '🧰', description: 'Temukan tiga harta karun.' },
    { id: 'level-5', name: 'Petualang Level 5', icon: '⭐', description: 'Capai Level 5.' },
    { id: 'level-10', name: 'Petualang Level 10', icon: '🌟', description: 'Capai Level 10.' }
  ];

  let currentTab = 'overview';
  let lastStatus = '';
  let activityBusy = false;
  let seenRewards = new Set();

  function api() { return global.KotaBlokStage3Economy || null; }
  function snapshot() {
    const service = api();
    return service && typeof service.getSnapshot === 'function' ? service.getSnapshot() : null;
  }
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }
  function button(label, callback, cls) {
    const b = node('button', cls || 'kb-s4-button', label);
    b.type = 'button';
    b.addEventListener('click', callback);
    return b;
  }
  function status(message, kind) {
    lastStatus = message;
    const el = $('kb-s4-status');
    if (el) { el.textContent = message; el.dataset.kind = kind || 'info'; }
  }
  function levelFromXp(xp) {
    const total = Math.max(0, Number(xp) || 0);
    return { level: Math.floor(total / 100) + 1, progress: total % 100, total };
  }
  function ownedCount(p) {
    return (p.inventory.costumes || []).length + (p.inventory.vehicles || []).length + (p.house.decor || []).length + (p.pet.owned || []).length;
  }
  function awardEligibleMedals(p) {
    const service = api();
    if (!service || typeof service.addMedal !== 'function') return;
    const level = levelFromXp(p.xp).level;
    const criteria = {
      'first-steps': p.stats.activities >= 1,
      'parkour-star': p.stats.parkourCompleted >= 1,
      'goal-master': p.stats.soccerCompleted >= 1,
      'festival-star': p.stats.festivalCompleted >= 3,
      'shopper': p.stats.purchases >= 1,
      'collector': ownedCount(p) >= 6,
      'treasure-master': p.stats.treasuresFound >= 3,
      'level-5': level >= 5,
      'level-10': level >= 10
    };
    Object.entries(criteria).forEach(([id, eligible]) => {
      if (eligible && !(p.medals || []).includes(id)) service.addMedal(id);
    });
  }
  function renderStatusArea(wrap) {
    const s = node('div', 'kb-s4-status', lastStatus || 'XP, koin, dan koleksi tersimpan pada profil masing-masing pemain.');
    s.id = 'kb-s4-status';
    s.setAttribute('role', 'status');
    s.setAttribute('aria-live', 'polite');
    wrap.appendChild(s);
  }
  function renderHeader(wrap, p) {
    const info = levelFromXp(p.xp);
    const card = node('section', 'kb-s4-level-card');
    const top = node('div', 'kb-s4-level-top');
    const left = node('div', '');
    left.append(node('strong', '', '⭐ Level ' + info.level), node('span', '', info.total + ' XP terkumpul'));
    const wallet = node('div', 'kb-s4-coins');
    wallet.append(node('strong', '', '🪙 ' + p.coins), node('span', '', 'Koin pribadi'));
    top.append(left, wallet);
    const track = node('div', 'kb-s4-track');
    const fill = node('i', '');
    fill.style.width = info.progress + '%';
    track.appendChild(fill);
    card.append(top, track, node('small', 'kb-s4-muted', info.progress + ' / 100 XP menuju level berikutnya'));
    wrap.appendChild(card);
  }
  function renderOverview(content, p) {
    const wrap = node('div', 'kb-s4-wrap');
    wrap.appendChild(node('h3', '', '🎒 Profil dan Koleksi Saya'));
    const equipped = node('div', 'kb-s4-summary-grid');
    const costume = COSTUMES.find((item) => item.id === p.equipped.costume) || COSTUMES[0];
    const vehicle = VEHICLES.find((item) => item.id === p.equipped.vehicle) || VEHICLES[0];
    equipped.append(
      summaryCard('👕', 'Kostum terpilih', costume.name),
      summaryCard('🚗', 'Kendaraan terpilih', vehicle.name),
      summaryCard('🏅', 'Medali', (p.medals || []).length + ' / ' + MEDALS.length),
      summaryCard('🛍️', 'Barang dibeli', p.stats.purchases || 0)
    );
    wrap.appendChild(equipped);
    wrap.appendChild(node('p', 'kb-s4-note', 'XP dan koin adalah milik pribadi. Kostum dan kendaraan tersimpan sebagai pilihan koleksi profil; penerapan skin pada model 3D dan kendaraan yang dapat dikendarai akan dikembangkan pada integrasi visual/arena berikutnya.'));
    const actions = node('div', 'kb-s4-action-row');
    actions.appendChild(button('👕 Lihat Kostum', () => setTab('costumes')));
    actions.appendChild(button('🚗 Lihat Kendaraan', () => setTab('vehicles')));
    actions.appendChild(button('🏅 Lihat Medali', () => setTab('medals')));
    wrap.appendChild(actions);
    content.replaceChildren(wrap);
  }
  function summaryCard(icon, title, value) {
    const card = node('article', 'kb-s4-summary-card');
    card.append(node('span', 'kb-s4-card-icon', icon), node('small', '', title), node('strong', '', value));
    return card;
  }
  function renderCatalog(content, p, category) {
    const service = api();
    const isCostume = category === 'costumes';
    const isVehicle = category === 'vehicles';
    const items = isCostume ? COSTUMES : isVehicle ? VEHICLES : Object.entries(service.getDecorCatalog()).map(([id, item]) => ({ id, name: item.name, icon: item.icon, cost: item.cost, description: 'Dekorasi untuk rumah pribadi.' }));
    const owned = isCostume ? (p.inventory.costumes || []) : isVehicle ? (p.inventory.vehicles || []) : (p.house.decor || []);
    const equippedId = isCostume ? p.equipped.costume : isVehicle ? p.equipped.vehicle : null;
    const title = isCostume ? '👕 Toko Kostum' : isVehicle ? '🚗 Koleksi Kendaraan' : '🏡 Dekorasi Rumah';
    const wrap = node('div', 'kb-s4-wrap');
    wrap.appendChild(node('h3', '', title));
    if (isVehicle) wrap.appendChild(node('p', 'kb-s4-note', 'Kendaraan di sini adalah koleksi yang tersimpan pada profil. Kendaraan baru dapat dikendarai setelah mode balap mobil 3D diimplementasikan.'));
    const grid = node('div', 'kb-s4-store-grid');
    items.forEach((item) => {
      const card = node('article', 'kb-s4-item');
      card.append(node('div', 'kb-s4-item-icon', item.icon), node('strong', '', item.name), node('p', 'kb-s4-muted', item.description || 'Barang koleksi Kota Blok.'));
      const has = owned.includes(item.id);
      let action;
      if (has && category !== 'decor') {
        const equipped = equippedId === item.id;
        action = button(equipped ? '✓ Dipilih di profil' : 'Pilih', () => {
          const ok = service.equipItem(category, item.id);
          status(ok ? item.name + ' dipilih.' : 'Barang belum dapat dipakai.', ok ? 'success' : 'error');
          renderInto(content);
        }, 'kb-s4-small-button');
        action.disabled = equipped;
      } else if (has) {
        action = button('✓ Sudah dimiliki', () => {}, 'kb-s4-small-button');
        action.disabled = true;
      } else {
        action = button(item.cost === 0 ? 'Ambil gratis' : 'Beli · ' + item.cost + ' koin', () => {
          const result = category === 'decor'
            ? service.buyDecor(item.id)
            : service.purchaseItem(category, item.id, item.cost);
          status(result && result.ok ? result.message : (result && result.message) || 'Pembelian gagal.', result && result.ok ? 'success' : 'error');
          const fresh = snapshot();
          if (fresh) awardEligibleMedals(fresh);
          renderInto(content);
        }, 'kb-s4-small-button');
      }
      card.appendChild(action);
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    content.replaceChildren(wrap);
  }
  function renderMedals(content, p) {
    const wrap = node('div', 'kb-s4-wrap');
    wrap.appendChild(node('h3', '', '🏅 Galeri Medali'));
    wrap.appendChild(node('p', 'kb-s4-note', 'Medali diberikan otomatis saat pencapaian terpenuhi.'));
    const grid = node('div', 'kb-s4-medal-grid');
    MEDALS.forEach((medal) => {
      const earned = (p.medals || []).includes(medal.id);
      const card = node('article', 'kb-s4-medal' + (earned ? ' is-earned' : ''));
      card.append(node('div', 'kb-s4-medal-icon', earned ? medal.icon : '🔒'), node('strong', '', medal.name), node('small', '', medal.description), node('em', '', earned ? 'Sudah diperoleh' : 'Belum diperoleh'));
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    content.replaceChildren(wrap);
  }
  function setTab(tab) {
    currentTab = tab;
    const panel = $('kb-stage3-modal');
    if (panel) {
      panel.querySelectorAll('[data-s3-tab]').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.s3Tab === 'economy'));
      renderInto($('kb-s3-content'));
    }
  }
  function renderInto(content) {
    if (!content) return;
    let p = snapshot();
    if (!p) {
      content.replaceChildren(node('p', 'kb-s4-note', 'Profil ekonomi belum siap. Tunggu sampai profil pemain selesai dimuat atau masuk kembali ke ruang online untuk sinkronisasi cloud.'));
      return;
    }
    awardEligibleMedals(p);
    p = snapshot() || p;
    const wrap = node('div', 'kb-s4-main');
    renderHeader(wrap, p);
    const tabs = node('nav', 'kb-s4-tabs');
    [['overview','📊 Ringkasan'],['costumes','👕 Kostum'],['vehicles','🚗 Kendaraan'],['decor','🏡 Dekorasi'],['medals','🏅 Medali']].forEach(([id,label]) => {
      const b = button(label, () => { currentTab = id; renderInto(content); }, 'kb-s4-tab' + (currentTab === id ? ' is-active' : ''));
      tabs.appendChild(b);
    });
    wrap.appendChild(tabs);
    renderStatusArea(wrap);
    if (currentTab === 'overview') renderOverviewInto(wrap, p);
    else if (currentTab === 'medals') renderMedalsInto(wrap, p);
    else renderCatalogInto(wrap, p, currentTab);
    content.replaceChildren(wrap);
  }
  function renderOverviewInto(wrap, p) {
    const content = node('div', '');
    renderOverview(content, p);
    wrap.appendChild(content.firstChild);
  }
  function renderMedalsInto(wrap, p) {
    const content = node('div', '');
    renderMedals(content, p);
    wrap.appendChild(content.firstChild);
  }
  function renderCatalogInto(wrap, p, category) {
    const content = node('div', '');
    renderCatalog(content, p, category);
    wrap.appendChild(content.firstChild);
  }
  function awardForActivity(detail) {
    if (!detail || activityBusy) return;
    const id = String(detail.sessionId || '');
    const mode = String(detail.mode || '');
    if (!id || seenRewards.has(id)) return;
    let xp = 0, coins = 0, stat = null, eligible = false;
    if (mode === 'parkour' && Number(detail.progress) >= 8) { xp = 55; coins = 35; stat = 'parkourCompleted'; eligible = true; }
    else if (mode === 'soccer' && Number(detail.progress) >= 5) { xp = 45; coins = 30; stat = 'soccerCompleted'; eligible = true; }
    else if (mode === 'festival-tap' && Number(detail.score) >= 30) { xp = 20; coins = 12; stat = 'festivalCompleted'; eligible = true; }
    else if (mode === 'festival-quiz' && Number(detail.progress) >= 5 && Number(detail.score) > 0) { xp = 30; coins = 18; stat = 'festivalCompleted'; eligible = true; }
    else if (mode === 'festival-memory' && Number(detail.progress) >= 4 && Number(detail.score) >= 100) { xp = 35; coins = 20; stat = 'festivalCompleted'; eligible = true; }
    if (!eligible) return;
    const service = api();
    if (!service || typeof service.claimActivityReward !== 'function') return;
    activityBusy = true;
    seenRewards.add(id);
    const result = service.claimActivityReward(id, xp, coins, stat);
    if (!result.ok) { status(result.message, 'info'); activityBusy = false; return; }
    const fresh = snapshot();
    if (fresh) awardEligibleMedals(fresh);
    status('+' + xp + ' XP dan +' + coins + ' koin. ' + 'Hadiah aktivitas masuk ke akun Anda.', 'success');
    const content = $('kb-s3-content');
    const panel = $('kb-stage3-modal');
    if (content && panel && !panel.hidden && currentTab !== 'overview') renderInto(content);
    activityBusy = false;
  }
  function init() {
    global.addEventListener('kb:stage2-activity-finished', (event) => awardForActivity(event.detail || {}));
    const stage3Panel = $('kb-stage3-modal');
    if (stage3Panel) stage3Panel.addEventListener('click', (event) => {
      if (event.target && event.target.closest('[data-s3-tab="economy"]')) currentTab = 'overview';
    });
  }
  global.KotaBlokStage4 = { renderInto, setTab, getCatalog: () => ({ costumes: COSTUMES, vehicles: VEHICLES, medals: MEDALS }) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(window);
