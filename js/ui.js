window.UI = (() => {
  const $ = id => document.getElementById(id);

  function fmtCostTags(costObj, checkBag) {
    return Object.entries(costObj).map(([k, v]) => {
      const def = window.GAME_DATA.RESOURCES[k] || window.GAME_DATA.RESEARCH_TYPES[k];
      const name = def ? (def.short || def.name) : k;
      const have = checkBag ? (checkBag[k] || 0) : v;
      const cls = have < v ? 'cost-tag missing' : 'cost-tag';
      return `<span class="${cls}">${v} ${name}</span>`;
    }).join('');
  }

  const NOTIF_STORAGE_KEY = 'blast_drone_notifs_v1';
  const NOTIF_PREFS_KEY = 'blast_drone_notif_prefs_v1';

  const NOTIF_CATEGORIES = [
    { id: 'boss', label: '☠️ Boss Warnings & Boss Waves', desc: '10/5/3/2/1-wave countdown alerts, Boss arrival, and Boss defeated.', defaultOn: true },
    { id: 'achievements', label: '🏆 Achievements', desc: 'Popups when you unlock a new achievement.', defaultOn: true },
    { id: 'warnings', label: '⚠️ Warnings & Errors', desc: 'Build/rift errors, low fuel alerts, friendly fire, and destroyed buildings.', defaultOn: true },
    { id: 'waves', label: '🌊 Wave Start & Clear', desc: 'Wave incoming alerts and wave-clear money bonuses.', defaultOn: true },
    { id: 'travel', label: '🚀 Planet Travel & Scanner', desc: 'Landing on a planet and discovering underground ore veins.', defaultOn: true },
    { id: 'multiplayer', label: '🌐 LAN Multiplayer & Sync', desc: 'Co-op players joining, world syncs, and shared pause notices.', defaultOn: true },
    { id: 'system', label: '💾 Saves, Sandbox & System', desc: 'Save/load confirmations, autosave restore, and Sandbox toggle.', defaultOn: true },
    { id: 'research', label: '🧪 Research Experiments Complete', desc: 'Toast when a Research Lab finishes an experiment (off by default).', defaultOn: false },
    { id: 'crafting', label: '⚙️ Ammo, Explosives & Fuel Crafting', desc: 'Toast when Ammo Factories or Refineries finish a batch (off by default).', defaultOn: false },
  ];

  function getDefaultNotifPrefs() {
    const out = {};
    NOTIF_CATEGORIES.forEach(c => { out[c.id] = c.defaultOn; });
    return out;
  }

  let _notificationsEnabled = (() => {
    try {
      const v = localStorage.getItem(NOTIF_STORAGE_KEY);
      return v === null ? true : v === 'true';
    } catch {
      return true;
    }
  })();

  let _notifPrefs = (() => {
    const def = getDefaultNotifPrefs();
    try {
      const raw = localStorage.getItem(NOTIF_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? { ...def, ...parsed } : def;
    } catch {
      return def;
    }
  })();

  function saveNotifPrefs() {
    try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(_notifPrefs)); } catch {}
  }

  function areNotificationsEnabled() {
    return _notificationsEnabled;
  }

  function getNotifPrefs() {
    return { ..._notifPrefs };
  }

  function setNotifCategory(catId, enabled) {
    if (!(catId in _notifPrefs)) return;
    _notifPrefs[catId] = !!enabled;
    saveNotifPrefs();
  }

  function resetNotifPrefs() {
    _notificationsEnabled = true;
    _notifPrefs = getDefaultNotifPrefs();
    try { localStorage.setItem(NOTIF_STORAGE_KEY, 'true'); } catch {}
    saveNotifPrefs();
    syncNotifButton();
  }

  function syncNotifButton() {
    const btn = $('btn-notifs');
    if (!btn) return;
    btn.textContent = _notificationsEnabled ? '🔔' : '🔕';
    btn.classList.toggle('accent', _notificationsEnabled);
    btn.style.opacity = _notificationsEnabled ? '1' : '0.55';
    btn.title = _notificationsEnabled
      ? 'Notifications: ON (Warning: turning OFF disables ALL alerts including Boss Warnings!)'
      : 'Notifications: OFF — ALL alerts disabled (including Boss Warnings). Click to re-enable.';
  }

  function toggleNotifications(skipConfirm = false) {
    if (_notificationsEnabled && !skipConfirm) {
      const ok = confirm(
        '⚠️ Disable ALL notifications?\n\n' +
        'This will turn off EVERY notification — including Boss Warnings, Achievements, and placement/fuel warnings.\n\n' +
        '(Tip: You can toggle individual notification types in ⌨️ Controls → 🔔 Notifications instead.)'
      );
      if (!ok) return _notificationsEnabled;
    }
    _notificationsEnabled = !_notificationsEnabled;
    try { localStorage.setItem(NOTIF_STORAGE_KEY, _notificationsEnabled ? 'true' : 'false'); } catch {}
    syncNotifButton();
    if (!_notificationsEnabled) {
      const c = $('toast-container');
      if (c) c.innerHTML = '';
    }
    return _notificationsEnabled;
  }

  function toast(msg, kind = 'info', category = null) {
    if (!_notificationsEnabled) return;
    const cat = category || (
      kind === 'achievement' ? 'achievements'
        : (kind === 'warn' || kind === 'danger') ? 'warnings'
        : 'system'
    );
    if (_notifPrefs[cat] === false) return;
    const c = $('toast-container');
    if (!c) return;
    while (c.children.length >= 4) c.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  let _chatWired = false;
  function ensureChatWired() {
    if (_chatWired) return;
    const inp = $('ingame-chat-input');
    const btn = $('btn-ingame-chat-send');
    if (!inp || !btn) return;
    _chatWired = true;
    const doSend = () => {
      const txt = inp.value.trim();
      if (txt) window.MP?.sendChat(txt);
      inp.value = '';
      closeInGameChat();
    };
    btn.onclick = doSend;
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        doSend();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeInGameChat();
      }
    });
  }

  function isInGameChatOpen() {
    const row = $('ingame-chat-input-row');
    return Boolean(row && !row.classList.contains('hidden'));
  }

  function openInGameChat() {
    ensureChatWired();
    const wrap = $('ingame-chat');
    const row = $('ingame-chat-input-row');
    const inp = $('ingame-chat-input');
    if (!wrap || !row || !inp) return;
    wrap.classList.add('open');
    row.classList.remove('hidden');
    inp.focus();
  }

  function closeInGameChat() {
    const wrap = $('ingame-chat');
    const row = $('ingame-chat-input-row');
    const inp = $('ingame-chat-input');
    if (wrap) wrap.classList.remove('open');
    if (row) row.classList.add('hidden');
    if (inp) inp.blur();
  }

  function pushChatMessage(sender, text, isSystem = false, isSelf = false) {
    const box = $('ingame-chat-messages');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `ingame-chat-msg${isSystem ? ' sys' : ''}${isSelf ? ' self' : ''}`;
    if (isSystem) {
      el.textContent = `• ${text}`;
    } else {
      const sp = document.createElement('span');
      sp.className = 'chat-sender';
      sp.textContent = `${sender}:`;
      el.appendChild(sp);
      el.appendChild(document.createTextNode(text));
    }
    box.appendChild(el);
    while (box.children.length > 14) box.firstElementChild.remove();
    box.scrollTop = box.scrollHeight;
    setTimeout(() => el.classList.add('faded'), 10000);
  }

  function updateHUD(G) {
    const D = window.GAME_DATA;
    const planet = D.PLANETS.find(p => p.id === G.currentPlanetId);
    $('hud-planet-name').textContent = planet.name;
    $('hud-planet-dot').style.background = planet.accentColor;

    $('res-money').textContent = Math.floor(G.money);
    for (const r of Object.keys(D.RESOURCES)) {
      $(`res-${r}`).textContent = Math.floor(G.resources[r] || 0);
    }
    for (const rt of Object.keys(D.RESEARCH_TYPES)) {
      $(`rd-${rt}`).textContent = Math.floor(G.research[rt] || 0);
    }
    if (G.ammo) {
      const aStd = $('res-ammo-std');
      const aPos = $('res-ammo-pos');
      if (aStd) aStd.textContent = G.sandboxMode ? '∞' : Math.floor(G.ammo.standard || 0);
      if (aPos) aPos.textContent = G.sandboxMode ? '∞' : Math.floor(G.ammo.positron || 0);
    }

    // Boss HP bar
    const activeBoss = G.enemies.find(e => D.ENEMIES[e.kind]?.isBoss);
    const bossWrap = $('boss-bar-wrap');
    if (bossWrap) {
      if (activeBoss) {
        bossWrap.classList.remove('hidden');
        const bDef = D.ENEMIES[activeBoss.kind];
        $('boss-bar-name').textContent = bDef.name;
        $('boss-bar-hp').textContent = `${Math.ceil(activeBoss.hp)} / ${Math.ceil(activeBoss.maxHp)}`;
        $('boss-bar-fill').style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
      } else {
        bossWrap.classList.add('hidden');
      }
    }

    // LAN status badge & Sync button
    const lanConnected = !!window.MP?.isConnected();
    const lanBadge = $('lan-status-badge');
    if (lanBadge && window.MP) {
      lanBadge.textContent = lanConnected ? `ON (${window.MP.getPlayerCount()})` : 'OFF';
      lanBadge.style.color = lanConnected ? '#4ade80' : '';
    }
    const syncBtn = $('btn-sync');
    if (syncBtn) {
      syncBtn.classList.toggle('accent', lanConnected);
      syncBtn.style.opacity = lanConnected ? '1' : '0.55';
    }

    $('hud-wave').textContent = G.wave;
    const paused = G.isPaused ? G.isPaused() : (G.manualPaused || Boolean(G._activeModal));
    const wavesToBoss = G.wave % 20 === 0 ? 0 : (20 - (G.wave % 20));
    const bossHint = wavesToBoss === 0
      ? ' · ☠️ BOSS'
      : ([10, 5, 3, 2, 1].includes(wavesToBoss) ? ` · ⚠️ Boss in ${wavesToBoss}w` : '');
    $('hud-wave-status').textContent = paused
      ? '⏸ PAUSED'
      : (G.waveActive ? `Hostiles: ${G.enemies.length}${wavesToBoss === 0 ? ' · ☠️ BOSS' : ''}` : `Prep: ${Math.ceil(G.waveTimer)}s${bossHint}`);

    const pauseBtn = $('btn-pause');
    if (pauseBtn) {
      pauseBtn.textContent = G.manualPaused ? '▶ Resume' : '⏸ Pause';
      pauseBtn.classList.toggle('paused', paused);
    }
    const sbBtn = $('btn-sandbox');
    if (sbBtn) {
      sbBtn.textContent = G.sandboxMode ? '🧪 SANDBOX ON' : '🧪 Sandbox';
      sbBtn.classList.toggle('sandbox-on', !!G.sandboxMode);
    }
    const achCountEl = $('hud-ach-count');
    if (achCountEl && D.ACHIEVEMENTS) {
      const earned = D.ACHIEVEMENTS.filter(a => G.achievements && G.achievements[a.id]).length;
      achCountEl.textContent = `${earned}/${D.ACHIEVEMENTS.length}`;
    }
    const touchBtn = $('btn-touch-toggle');
    if (touchBtn) touchBtn.classList.toggle('accent', !!G.touchEnabled);
    const pauseOv = $('pause-overlay');
    if (pauseOv) {
      pauseOv.classList.toggle('hidden', !(G.manualPaused && !G._activeModal && !G.gameOver));
    }

    $('core-hp-text').textContent = `${Math.ceil(G.coreHp)} / ${G.coreMaxHp}`;
    $('core-hp-bar').style.width = `${Math.max(0, (G.coreHp / G.coreMaxHp) * 100)}%`;

    const d = G.drones[G.activeDroneIdx];
    if (d) {
      $('drone-role-badge').textContent = d.role.toUpperCase();
      $('drone-hp-text').textContent = `${Math.ceil(d.hp)} / ${d.maxHp}`;
      $('drone-hp-bar').style.width = `${Math.max(0, (d.hp / d.maxHp) * 100)}%`;

      const fuelDef = D.FUELS[d.fuelType] || D.FUELS.fuel_cell;
      $('active-fuel-name').textContent = fuelDef.name;
      $('drone-fuel-text').textContent = `${Math.ceil(d.fuel)} / ${d.maxFuel}`;
      $('drone-fuel-bar').style.width = `${Math.max(0, (d.fuel / Math.max(1, d.maxFuel)) * 100)}%`;
      $('no-fuel-alert').classList.toggle('hidden', d.fuel > 0.05);

      const sel = $('fuel-select');
      const fuelSig = Object.entries(D.FUELS)
        .filter(([, f]) => f.isDroneFuel)
        .map(([fk]) => `${fk}:${G.fuelInventory[fk] || 0}`)
        .join('|');
      if (sel.dataset.sig !== fuelSig) {
        const prevVal = sel.value || G.preferredFuel;
        sel.dataset.sig = fuelSig;
        sel.innerHTML = '';
        for (const [fk, fdef] of Object.entries(D.FUELS)) {
          if (!fdef.isDroneFuel) continue;
          const opt = document.createElement('option');
          opt.value = fk;
          opt.textContent = `${fdef.name} (${G.fuelInventory[fk] || 0})`;
          sel.appendChild(opt);
        }
        if (prevVal) sel.value = prevVal;
      }

      $('cargo-count').textContent = `${d.cargo.length} / ${d.cargoCap}`;
      const cargoSig = `${d.cargoCap}|${d.cargo.join(',')}`;
      const slotsEl = $('cargo-slots');
      if (slotsEl.dataset.sig !== cargoSig) {
        slotsEl.dataset.sig = cargoSig;
        slotsEl.innerHTML = '';
        for (let i = 0; i < d.cargoCap; i++) {
          const s = document.createElement('div');
          const expId = d.cargo[i];
          if (expId) {
            const edef = D.EXPLOSIVES[expId];
            s.className = 'cargo-slot filled';
            s.textContent = edef.icon;
            s.title = `${edef.name} — Click to drop here`;
            s.onclick = () => G.dropExplosiveAtIndex(i);
          } else {
            s.className = 'cargo-slot';
            s.textContent = '·';
          }
          slotsEl.appendChild(s);
        }
      }
    }

    // Fleet list (rebuild only when structure/HP/hauler settings change)
    $('fleet-count').textContent = G.drones.length;
    const fl = $('fleet-list');
    const fleetSig = `${G.activeDroneIdx}|` + G.drones.map(dr => `${dr.id}:${Math.ceil(dr.hp)}:${dr.aiMode}:${dr.haulExplosives ? 1 : 0}:${dr.haulImplosion ? 1 : 0}`).join('|');
    if (fl.dataset.sig !== fleetSig) {
      fl.dataset.sig = fleetSig;
      fl.innerHTML = '';
      G.drones.forEach((dr, idx) => {
        const row = document.createElement('div');
        row.className = `fleet-item ${idx === G.activeDroneIdx ? 'active' : ''}`;
        const showHaulOpts = idx !== G.activeDroneIdx && dr.aiMode === 'hauler';
        row.innerHTML = `
          <div class="fleet-item-top">
            <span>#${idx + 1} ${dr.role} (${Math.ceil(dr.hp)}HP)</span>
            <div style="display:flex;gap:3px;align-items:center">
              ${idx !== G.activeDroneIdx ? `
                <select data-drone-ai="${idx}">
                  <option value="combat" ${dr.aiMode === 'combat' ? 'selected' : ''}>Combat</option>
                  <option value="hauler" ${dr.aiMode === 'hauler' ? 'selected' : ''}>Hauler</option>
                  <option value="miner" ${dr.aiMode === 'miner' ? 'selected' : ''}>Miner</option>
                </select>
                <button class="btn-mini" data-pilot="${idx}">Pilot</button>
              ` : '<span style="color:#38bdf8;font-weight:700">PILOTING</span>'}
            </div>
          </div>
          ${showHaulOpts ? `
            <div class="drone-haul-row">
              <span style="color:#94a3b8">Haul:</span>
              <label title="Allow hauling normal safe explosives to orange Explosive Drop Zones">
                <input type="checkbox" data-haul-exp="${idx}" ${dr.haulExplosives !== false ? 'checked' : ''} /> 💣 Explosives
              </label>
              <label title="Allow hauling Implosion Net Trap Cells to magenta Trap Drop Zones">
                <input type="checkbox" data-haul-trap="${idx}" ${dr.haulImplosion ? 'checked' : ''} /> <span style="color:#e879f9">🕸️ Traps</span>
              </label>
            </div>
          ` : ''}
        `;
        fl.appendChild(row);
      });
      fl.querySelectorAll('select[data-drone-ai]').forEach(s => {
        s.onchange = e => {
          const i = Number(e.target.dataset.droneAi);
          G.drones[i].aiMode = e.target.value;
          updateHUD(G);
        };
      });
      fl.querySelectorAll('input[data-haul-exp]').forEach(cb => {
        cb.onchange = e => {
          const i = Number(e.target.dataset.haulExp);
          G.drones[i].haulExplosives = e.target.checked;
        };
      });
      fl.querySelectorAll('input[data-haul-trap]').forEach(cb => {
        cb.onchange = e => {
          const i = Number(e.target.dataset.haulTrap);
          G.drones[i].haulImplosion = e.target.checked;
        };
      });
      fl.querySelectorAll('button[data-pilot]').forEach(b => {
        b.onclick = e => G.switchDrone(Number(e.target.dataset.pilot));
      });
    }

    // Checklist
    document.querySelectorAll('#mission-checklist li').forEach(li => {
      const k = li.dataset.check;
      li.classList.toggle('done', !!G.milestones[k]);
    });

    // Build / Dismantle / Drop Zone / Trap Zone mode banner
    const banner = $('build-mode-banner');
    const clearDzBtn = $('btn-clear-dropzones');
    if (G.trapZoneMode) {
      const tzCount = (G.currentPlanet()?.trapZones || []).length;
      banner.classList.remove('hidden', 'dismantle');
      banner.classList.add('trapzone');
      $('build-mode-text').textContent = `🕸️ IMPLOSION TRAP ZONE MODE (${tzCount} active): Left-click ground to place/remove magenta Trap Drop Zones`;
      if (clearDzBtn) {
        clearDzBtn.textContent = 'Clear All Trap Zones';
        clearDzBtn.classList.toggle('hidden', tzCount === 0);
      }
    } else if (G.dropZoneMode) {
      const dzCount = (G.currentPlanet()?.dropZones || []).length;
      banner.classList.remove('hidden', 'dismantle', 'trapzone');
      $('build-mode-text').textContent = `🎯 EXPLOSIVE DROP ZONE MODE (${dzCount} active): Left-click ground to place/remove Hauler bomb points`;
      if (clearDzBtn) {
        clearDzBtn.textContent = 'Clear All Exp Zones';
        clearDzBtn.classList.toggle('hidden', dzCount === 0);
      }
    } else if (G.dismantleMode) {
      banner.classList.remove('hidden', 'trapzone');
      banner.classList.add('dismantle');
      $('build-mode-text').textContent = '🔧 DISMANTLE MODE: Left-click a building to dismantle (75% refund · Hold Shift for multiple)';
      if (clearDzBtn) clearDzBtn.classList.add('hidden');
    } else if (G.buildMode) {
      const bdef = D.BUILDINGS[G.buildMode];
      banner.classList.remove('hidden', 'dismantle', 'trapzone');
      $('build-mode-text').textContent = `Placing: ${bdef.icon} ${bdef.name} (${G.snapToGrid ? 'Grid Snap ON' : 'Free Place'} · Hold Shift for multiple)`;
      if (clearDzBtn) clearDzBtn.classList.add('hidden');
    } else {
      banner.classList.add('hidden');
      banner.classList.remove('dismantle', 'trapzone');
      if (clearDzBtn) clearDzBtn.classList.add('hidden');
    }

    const disBtn = $('btn-dismantle');
    if (disBtn) disBtn.classList.toggle('danger-active', !!G.dismantleMode);
    const dzBtn = $('btn-drop-zone');
    if (dzBtn) dzBtn.classList.toggle('amber-active', !!G.dropZoneMode);
    const tzBtn = $('btn-trap-zone');
    if (tzBtn) tzBtn.classList.toggle('purple-active', !!G.trapZoneMode);
    const gridBtn = $('btn-toggle-grid');
    if (gridBtn) {
      gridBtn.textContent = G.snapToGrid ? '⊞ Grid: ON [T]' : '⊞ Grid: OFF [T]';
      gridBtn.classList.toggle('accent', !!G.snapToGrid);
    }

    renderHotbar(G);
  }

  function renderHotbar(G) {
    const D = window.GAME_DATA;
    const hb = $('hotbar');
    const order = ['turret', 'flak_turret', 'sniper_turret', 'railgun_turret', 'wall', 'surface_drill', 'underground_drill', 'forcefield', 'healer', 'building_healer', 'factory', 'ammo_factory', 'lab', 'refinery'];
    const hotkeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '', ''];
    const sig = `${G.buildMode || ''}|${G.dismantleMode ? '1' : '0'}|${G.dropZoneMode ? '1' : '0'}|${G.trapZoneMode ? '1' : '0'}|${G.sandboxMode ? 'S' : ''}|${Object.keys(G.unlocks).filter(k => G.unlocks[k]).join(',')}`;
    if (hb.dataset.sig === sig) return;
    hb.dataset.sig = sig;
    hb.innerHTML = '';
    order.forEach((bk, idx) => {
      const b = D.BUILDINGS[bk];
      const unlocked = !b.requiresUnlock || G.isUnlocked(b.requiresUnlock);
      const slot = document.createElement('div');
      slot.className = `hotbar-slot ${G.buildMode === bk ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`;
      const costStr = Object.entries(b.cost).map(([k, v]) => `${v}${D.RESOURCES[k].short}`).join(' ');
      slot.innerHTML = `
        <span class="hk">${hotkeys[idx] || ''}</span>
        <span class="icon">${b.icon}</span>
        <span class="name">${b.name.replace(' Generator', '').replace(' Machine', '').replace('Reinforced ', '').replace(' Turret', '')}</span>
        <span class="cost">${unlocked ? costStr : '🔒 Store'}</span>
      `;
      slot.title = unlocked ? b.desc : `Unlock in Store [B]: ${b.name}`;
      slot.onclick = () => {
        if (!unlocked) return toast(`Unlock ${b.name} in the Store [B] first!`, 'warn');
        G.setBuildMode(G.buildMode === bk ? null : bk);
      };
      hb.appendChild(slot);
    });

    // Explosive Drop Zone slot
    const dzSlot = document.createElement('div');
    dzSlot.className = `hotbar-slot dropzone-slot ${G.dropZoneMode ? 'selected' : ''}`;
    dzSlot.innerHTML = `
      <span class="hk">U</span>
      <span class="icon">🎯</span>
      <span class="name">Exp Zone</span>
      <span class="cost">Normal Bombs</span>
    `;
    dzSlot.title = 'Place or remove orange Explosive Drop Zones for Hauler Drones [U]';
    dzSlot.onclick = () => G.setDropZoneMode(!G.dropZoneMode);
    hb.appendChild(dzSlot);

    // Implosion Trap Drop Zone slot
    const tzSlot = document.createElement('div');
    tzSlot.className = `hotbar-slot trapzone-slot ${G.trapZoneMode ? 'selected' : ''}`;
    tzSlot.innerHTML = `
      <span class="hk">Y</span>
      <span class="icon">🕸️</span>
      <span class="name">Trap Zone</span>
      <span class="cost">Implosion Only</span>
    `;
    tzSlot.title = 'Place or remove magenta Implosion Trap Drop Zones for Trap-enabled Hauler Drones [Y]';
    tzSlot.onclick = () => G.setTrapZoneMode(!G.trapZoneMode);
    hb.appendChild(tzSlot);

    // Dismantle slot at end of hotbar
    const disSlot = document.createElement('div');
    disSlot.className = `hotbar-slot dismantle-slot ${G.dismantleMode ? 'selected' : ''}`;
    disSlot.innerHTML = `
      <span class="hk">X</span>
      <span class="icon">🔧</span>
      <span class="name">Dismantle</span>
      <span class="cost">75% Refund</span>
    `;
    disSlot.title = 'Dismantle any placed building and recover 75% of its resources [X]';
    disSlot.onclick = () => G.setDismantleMode(!G.dismantleMode);
    hb.appendChild(disSlot);
  }

  function openModal(title, html) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = html;
    const pill = $('modal-pause-pill');
    if (pill) {
      const mpOn = !!window.MP?.isConnected();
      pill.textContent = mpOn ? '🌐 LIVE (MULTIPLAYER)' : '⏸ GAME PAUSED';
      pill.style.color = mpOn ? '#86efac' : '#fde68a';
      pill.style.borderColor = mpOn ? 'rgba(34,197,94,0.55)' : 'rgba(245,158,11,0.55)';
    }
    $('modal-backdrop').classList.remove('hidden');
    if (window.GAME) {
      window.GAME.keys = {};
      updateHUD(window.GAME);
    }
  }

  function closeModal() {
    $('modal-backdrop').classList.add('hidden');
    window.GAME._activeModal = null;
    window.GAME._rebindingAction = null;
    updateHUD(window.GAME);
  }

  function renderStockpileBar(G) {
    const D = window.GAME_DATA;
    const rawTags = Object.entries(D.RESOURCES).map(([rk, rdef]) => `
      <span class="cost-tag" style="border-color:${rdef.color};color:${rdef.color};font-weight:700;display:inline-flex;align-items:center;gap:4px">
        <span class="res-dot" style="background:${rdef.color}"></span>${rdef.short}: ${Math.floor(G.resources[rk] || 0)}
      </span>
    `).join('');
    const rdTags = Object.entries(D.RESEARCH_TYPES).map(([rt, rdef]) => `
      <span class="cost-tag" style="border-color:${rdef.color};color:${rdef.color};font-weight:700">
        ${rdef.icon} ${rdef.name.split(' ')[0]}: ${Math.floor(G.research[rt] || 0)}
      </span>
    `).join('');
    return `
      <div class="queue-box" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
        <span class="cost-tag" style="border-color:#22c55e;color:#4ade80;font-weight:700">$${Math.floor(G.money)}</span>
        ${rawTags}
        <span style="opacity:0.35">|</span>
        ${rdTags}
      </div>
    `;
  }

  function openStore(G) {
    G._activeModal = 'store';
    const D = window.GAME_DATA;

    const renderGroup = (title, items) => `
      <div class="section-heading">${title}</div>
      <div class="grid-cards">
        ${items.map(it => {
          const isUnlocked = it.category === 'tech' && G.isUnlocked(it.unlockKey);
          const canMoney = G.sandboxMode || G.money >= it.money;
          const canRes = G.sandboxMode || Object.entries(it.research).every(([rt, v]) => (G.research[rt] || 0) >= v);
          const canBuy = !isUnlocked && canMoney && canRes;
          const rdTags = Object.entries(it.research).map(([rt, v]) => {
            const rdef = D.RESEARCH_TYPES[rt];
            const ok = (G.research[rt] || 0) >= v;
            return `<span class="cost-tag ${ok ? '' : 'missing'}">${rdef.icon} ${v} ${rdef.name.split(' ')[0]}</span>`;
          }).join('');
          return `
            <div class="card ${isUnlocked ? 'unlocked' : ''} ${it.unlockKey === 'implosion_cell' ? 'danger-card' : ''}">
              <div>
                <div class="card-title">
                  <span>${it.name}</span>
                  ${isUnlocked ? '<span style="color:#4ade80;font-size:11px">✓ UNLOCKED</span>' : ''}
                </div>
                <div class="card-desc">${it.desc}</div>
              </div>
              <div>
                <div class="cost-tags" style="margin-bottom:8px">
                  <span class="cost-tag ${canMoney ? '' : 'missing'}">$${it.money}</span>
                  ${rdTags}
                </div>
                <button class="btn-sm ${canBuy ? 'accent' : ''}" data-buy="${it.id}" ${!canBuy ? 'disabled' : ''}>
                  ${isUnlocked ? 'Owned' : 'Purchase & Unlock'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const html = `
      ${renderStockpileBar(G)}
      <p style="font-size:12px;color:#94a3b8;margin-top:0">
        Purchases require both <b>Money ($)</b> from enemy kills and <b>Research Data</b> from Lab chemical experiments.
      </p>
      ${renderGroup('Blueprints & Tech Unlocks', D.STORE_ITEMS.filter(i => i.category === 'tech'))}
      ${renderGroup('Additional Drones', D.STORE_ITEMS.filter(i => i.category === 'drone'))}
      ${renderGroup('Drone & Scanner Upgrades', D.STORE_ITEMS.filter(i => i.category === 'upgrade'))}
    `;
    openModal('🏪 Galactic Store & Tech Unlocks', html);
    $('modal-body').querySelectorAll('button[data-buy]').forEach(btn => {
      btn.onclick = () => {
        G.buyStoreItem(btn.dataset.buy);
        openStore(G);
      };
    });
  }

  let _selectedFactoryId = 'all';
  let _selectedAmmoFactoryId = 'all';

  function openFactory(G) {
    G._activeModal = 'factory';
    const D = window.GAME_DATA;
    const factories = G.getBuildingsOfType('factory');
    if (_selectedFactoryId !== 'all' && !factories.some(f => f.id === _selectedFactoryId)) {
      _selectedFactoryId = 'all';
    }
    const selFactory = _selectedFactoryId === 'all' ? null : factories.find(f => f.id === _selectedFactoryId);
    const activeRecipe = selFactory
      ? (selFactory.autoRecipe !== undefined ? selFactory.autoRecipe : G.factoryAutoRecipe)
      : G.factoryAutoRecipe;
    const autoDef = activeRecipe ? D.EXPLOSIVES[activeRecipe] : null;

    let queueHtml = '';
    if (factories.length === 0) {
      queueHtml = `<div class="queue-box" style="color:#fca5a5">No Explosive Factory on this planet! Build one from the hotbar.</div>`;
    } else {
      const targetOpts = `
        <option value="all" ${_selectedFactoryId === 'all' ? 'selected' : ''}>🏭 All Explosive Factories (${factories.length})</option>
        ${factories.map((f, idx) => {
          const r = f.autoRecipe !== undefined ? f.autoRecipe : G.factoryAutoRecipe;
          const rName = r && D.EXPLOSIVES[r] ? `${D.EXPLOSIVES[r].icon} ${D.EXPLOSIVES[r].name}` : 'Idle';
          return `<option value="${f.id}" ${_selectedFactoryId === f.id ? 'selected' : ''}>Factory #${idx + 1} (${rName})</option>`;
        }).join('')}
      `;
      const fShow = selFactory || factories[0];
      const cur = fShow.queue[0];
      const perFactoryLines = factories.length > 1
        ? `<div style="font-size:11px;color:#cbd5e1;margin-top:4px">${factories.map((f, idx) => {
            const r = f.autoRecipe !== undefined ? f.autoRecipe : G.factoryAutoRecipe;
            return `<b>#${idx + 1}:</b> ${r && D.EXPLOSIVES[r] ? `${D.EXPLOSIVES[r].icon} ${D.EXPLOSIVES[r].name}` : 'Idle'}`;
          }).join(' · ')}</div>`
        : '';

      queueHtml = `
        <div class="queue-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:220px">
              <b style="font-size:12px">Target:</b>
              <select id="factory-target-select" style="flex:1;max-width:340px">${targetOpts}</select>
            </div>
            ${autoDef || factories.some(f => f.autoRecipe) ? `<button class="btn-mini danger" id="btn-stop-factory">⏹ Stop ${_selectedFactoryId === 'all' ? 'All' : 'Selected'}</button>` : ''}
          </div>
          <div style="font-size:12px">
            <b>Pads waiting pickup:</b> ${G.currentPlanet().pickups.length} / 16 ·
            <b>Selected Target Auto:</b> ${autoDef ? `${autoDef.icon} <b>${autoDef.name}</b>` : 'Idle'}<br/>
            <span style="font-size:11px;color:#94a3b8">${cur ? `Current: ${D.EXPLOSIVES[cur.id].name} (${Math.max(0, cur.remaining).toFixed(1)}s left)` : 'Pick an explosive below to Craft 1x or Produce Forever.'}</span>
            ${perFactoryLines}
          </div>
        </div>
      `;
    }

    const html = `
      ${renderStockpileBar(G)}
      ${queueHtml}
      <div class="grid-cards">
        ${Object.values(D.EXPLOSIVES).map(ex => {
          const unlocked = !ex.requiresUnlock || G.isUnlocked(ex.requiresUnlock);
          const isSelected = activeRecipe === ex.id;
          const canOne = unlocked && factories.length > 0 && G.canAffordResources(ex.cost);
          const canSelect = unlocked && factories.length > 0 && !isSelected;
          return `
            <div class="card ${isSelected ? 'unlocked' : ''} ${ex.isImplosionTrap ? 'danger-card' : ''}">
              <div>
                <div class="card-title">
                  <span>${ex.icon} ${ex.name}</span>
                  <span style="font-size:11px;color:${isSelected ? '#4ade80' : '#94a3b8'}">${isSelected ? '✓ PRODUCING' : `${ex.craftTime}s`}</span>
                </div>
                <div class="card-desc">${ex.desc}</div>
              </div>
              <div>
                <div class="cost-tags" style="margin-bottom:8px">${fmtCostTags(ex.cost, G.resources)}</div>
                <div style="display:flex;gap:5px">
                  <button class="btn-sm ${canOne ? 'accent' : ''}" data-craft-one="${ex.id}" ${!canOne ? 'disabled' : ''}>
                    ${!unlocked ? '🔒 Locked' : 'Craft 1x'}
                  </button>
                  <button class="btn-sm ${canSelect ? 'accent' : ''}" data-craft-exp="${ex.id}" ${!canSelect ? 'disabled' : ''}>
                    ${!unlocked ? '🔒 Store' : isSelected ? '✓ Forever' : 'Produce Forever'}
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal('💣 Explosive Factory', html);
    const selEl = $('factory-target-select');
    if (selEl) {
      selEl.onchange = e => {
        _selectedFactoryId = e.target.value;
        openFactory(G);
      };
    }
    const stopBtn = $('btn-stop-factory');
    if (stopBtn) {
      stopBtn.onclick = () => {
        G.setFactoryAutoRecipe(null, _selectedFactoryId);
        openFactory(G);
      };
    }
    $('modal-body').querySelectorAll('button[data-craft-one]').forEach(b => {
      b.onclick = () => {
        G.craftSingleExplosive(b.dataset.craftOne, _selectedFactoryId);
        openFactory(G);
      };
    });
    $('modal-body').querySelectorAll('button[data-craft-exp]').forEach(b => {
      b.onclick = () => {
        G.setFactoryAutoRecipe(b.dataset.craftExp, _selectedFactoryId);
        openFactory(G);
      };
    });
  }

  function openAmmoFactory(G) {
    G._activeModal = 'ammo_factory';
    const D = window.GAME_DATA;
    const factories = G.getBuildingsOfType('ammo_factory');
    if (_selectedAmmoFactoryId !== 'all' && !factories.some(f => f.id === _selectedAmmoFactoryId)) {
      _selectedAmmoFactoryId = 'all';
    }
    const selFactory = _selectedAmmoFactoryId === 'all' ? null : factories.find(f => f.id === _selectedAmmoFactoryId);
    const activeRecipe = selFactory
      ? (selFactory.autoRecipe !== undefined ? selFactory.autoRecipe : G.ammoAutoRecipe)
      : G.ammoAutoRecipe;
    const autoDef = activeRecipe ? D.AMMO[activeRecipe] : null;

    let queueHtml = '';
    if (factories.length === 0) {
      queueHtml = `<div class="queue-box" style="color:#fca5a5">No Ammo Factory on this planet! Build one from the bottom hotbar (⚙️ Ammo Factory).</div>`;
    } else {
      const targetOpts = `
        <option value="all" ${_selectedAmmoFactoryId === 'all' ? 'selected' : ''}>⚙️ All Ammo Factories (${factories.length})</option>
        ${factories.map((f, idx) => {
          const r = f.autoRecipe !== undefined ? f.autoRecipe : G.ammoAutoRecipe;
          const rName = r && D.AMMO[r] ? `${D.AMMO[r].icon} ${D.AMMO[r].name}` : 'Idle';
          return `<option value="${f.id}" ${_selectedAmmoFactoryId === f.id ? 'selected' : ''}>Ammo Factory #${idx + 1} (${rName})</option>`;
        }).join('')}
      `;
      const fShow = selFactory || factories[0];
      const cur = fShow.queue[0];
      const perFactoryLines = factories.length > 1
        ? `<div style="font-size:11px;color:#cbd5e1;margin-top:4px">${factories.map((f, idx) => {
            const r = f.autoRecipe !== undefined ? f.autoRecipe : G.ammoAutoRecipe;
            return `<b>#${idx + 1}:</b> ${r && D.AMMO[r] ? `${D.AMMO[r].icon} ${D.AMMO[r].name}` : 'Idle'}`;
          }).join(' · ')}</div>`
        : '';

      queueHtml = `
        <div class="queue-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:220px">
              <b style="font-size:12px">Target:</b>
              <select id="ammo-factory-target-select" style="flex:1;max-width:340px">${targetOpts}</select>
            </div>
            ${autoDef || factories.some(f => f.autoRecipe) ? `<button class="btn-mini danger" id="btn-stop-ammo-factory">⏹ Stop ${_selectedAmmoFactoryId === 'all' ? 'All' : 'Selected'}</button>` : ''}
          </div>
          <div style="font-size:12px">
            <b>Stockpile:</b> 🔫 ${Math.floor(G.ammo?.standard || 0)} Std Shells · ⚡ ${Math.floor(G.ammo?.positron || 0)} Positron Cells ·
            <b>Target Auto:</b> ${autoDef ? `${autoDef.icon} <b>${autoDef.name}</b>` : 'Idle'}<br/>
            <span style="font-size:11px;color:#94a3b8">${cur ? `Current: ${D.AMMO[cur.id].name} (${Math.max(0, cur.remaining).toFixed(1)}s left)` : 'Pick an ammo type below to Craft 1x or Produce Forever.'}</span>
            ${perFactoryLines}
          </div>
        </div>
      `;
    }

    const html = `
      ${renderStockpileBar(G)}
      ${queueHtml}
      <div class="grid-cards">
        ${Object.values(D.AMMO).map(am => {
          const unlocked = !am.requiresUnlock || G.isUnlocked(am.requiresUnlock);
          const isSelected = activeRecipe === am.id;
          const haveAmt = Math.floor(G.ammo?.[am.id] || 0);
          const cap = G.ammoCeiling?.[am.id] || 0;
          const atCeiling = cap > 0 && haveAmt >= cap;
          const canOne = unlocked && factories.length > 0 && G.canAffordResources(am.cost);
          const canAuto = unlocked && factories.length > 0 && !isSelected;
          const statusColor = isSelected ? (atCeiling ? '#fbbf24' : '#4ade80') : '#fde68a';
          const statusText = isSelected
            ? (atCeiling ? `⏸ AT CEILING (${haveAmt}/${cap})` : (cap > 0 ? `✓ AUTO (${haveAmt}/${cap})` : '✓ PRODUCING'))
            : `Have: ${haveAmt}${cap > 0 ? ` / ${cap}` : ''}`;
          return `
            <div class="card ${isSelected ? 'unlocked' : ''}">
              <div>
                <div class="card-title">
                  <span>${am.icon} ${am.name} (+${am.batch})</span>
                  <span style="font-size:11px;color:${statusColor}">${statusText}</span>
                </div>
                <div class="card-desc">${am.desc}</div>
                <div style="display:flex;align-items:center;gap:5px;margin-top:8px;padding:6px 7px;border-radius:6px;background:rgba(15,23,42,0.8);border:1px solid rgba(56,189,248,0.22);font-size:11px;flex-wrap:wrap">
                  <span style="color:#cbd5e1;font-weight:700">Max Ceiling:</span>
                  <input type="number" min="0" step="${am.batch}" value="${cap}" data-ammo-cap-input="${am.id}" title="0 = Unlimited"
                    style="width:72px;background:#091020;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:5px;padding:3px 6px;font-size:11px" />
                  <button class="btn-mini" data-ammo-cap-set="${am.id}">Set</button>
                  <button class="btn-mini" data-ammo-cap-delta="${am.id}" data-delta="-${am.batch * 2}">-${am.batch * 2}</button>
                  <button class="btn-mini" data-ammo-cap-delta="${am.id}" data-delta="${am.batch * 2}">+${am.batch * 2}</button>
                  <button class="btn-mini" data-ammo-cap-zero="${am.id}" title="Remove ceiling (Unlimited)">∞</button>
                  <span style="font-size:10px;color:#94a3b8;width:100%">${cap > 0 ? `Auto-craft pauses at ${cap} shells so sulfur/ore isn't drained.` : 'No limit (0 = Unlimited).'}</span>
                </div>
              </div>
              <div>
                <div class="cost-tags" style="margin-bottom:8px">${fmtCostTags(am.cost, G.resources)}</div>
                <div style="display:flex;gap:5px">
                  <button class="btn-sm ${canOne ? 'accent' : ''}" data-craft-ammo="${am.id}" ${!canOne ? 'disabled' : ''}>
                    ${!unlocked ? '🔒 Locked' : `Craft 1x (+${am.batch})`}
                  </button>
                  <button class="btn-sm ${canAuto ? 'accent' : ''}" data-auto-ammo="${am.id}" ${!canAuto ? 'disabled' : ''}>
                    ${!unlocked ? '🔒 Store' : isSelected ? '✓ Forever' : 'Produce Forever'}
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal('⚙️ Ammo Factory', html);
    const selEl = $('ammo-factory-target-select');
    if (selEl) {
      selEl.onchange = e => {
        _selectedAmmoFactoryId = e.target.value;
        openAmmoFactory(G);
      };
    }
    const stopBtn = $('btn-stop-ammo-factory');
    if (stopBtn) {
      stopBtn.onclick = () => {
        G.setAmmoAutoRecipe(null, _selectedAmmoFactoryId);
        openAmmoFactory(G);
      };
    }
    $('modal-body').querySelectorAll('button[data-ammo-cap-set]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.ammoCapSet;
        const inp = $('modal-body').querySelector(`input[data-ammo-cap-input="${id}"]`);
        if (inp) {
          G.setAmmoCeiling(id, inp.value);
          openAmmoFactory(G);
        }
      };
    });
    $('modal-body').querySelectorAll('input[data-ammo-cap-input]').forEach(inp => {
      inp.onkeydown = e => {
        if (e.key === 'Enter') {
          G.setAmmoCeiling(inp.dataset.ammoCapInput, inp.value);
          openAmmoFactory(G);
        }
      };
    });
    $('modal-body').querySelectorAll('button[data-ammo-cap-delta]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.ammoCapDelta;
        const delta = Number(b.dataset.delta) || 0;
        const cur = G.ammoCeiling?.[id] || 0;
        G.setAmmoCeiling(id, Math.max(0, cur + delta));
        openAmmoFactory(G);
      };
    });
    $('modal-body').querySelectorAll('button[data-ammo-cap-zero]').forEach(b => {
      b.onclick = () => {
        G.setAmmoCeiling(b.dataset.ammoCapZero, 0);
        openAmmoFactory(G);
      };
    });
    $('modal-body').querySelectorAll('button[data-craft-ammo]').forEach(b => {
      b.onclick = () => {
        G.craftAmmo(b.dataset.craftAmmo, _selectedAmmoFactoryId);
        openAmmoFactory(G);
      };
    });
    $('modal-body').querySelectorAll('button[data-auto-ammo]').forEach(b => {
      b.onclick = () => {
        G.setAmmoAutoRecipe(b.dataset.autoAmmo, _selectedAmmoFactoryId);
        openAmmoFactory(G);
      };
    });
  }

  function openLab(G) {
    G._activeModal = 'lab';
    const D = window.GAME_DATA;
    const labs = G.getBuildingsOfType('lab');
    let statusHtml = '';
    if (labs.length === 0) {
      statusHtml = `<div class="queue-box" style="color:#fca5a5">No Research Lab on this planet! Build one from the hotbar [7].</div>`;
    } else {
      const cur = labs[0].queue[0];
      statusHtml = `
        <div class="queue-box">
          <b>Active Research Labs:</b> ${labs.length}<br/>
          ${cur ? `Running Experiment: <b>${cur.name}</b> (${Math.max(0, cur.remaining).toFixed(1)}s left) · Queued: ${labs[0].queue.length}` : 'Lab ready — run a chemical experiment to synthesize Research Data!'}
        </div>
      `;
    }

    const html = `
      ${renderStockpileBar(G)}
      ${statusHtml}
      <div class="grid-cards">
        ${D.EXPERIMENTS.map(exp => {
          const rd = D.RESEARCH_TYPES[exp.outputType];
          const can = labs.length > 0 && G.canAffordResources(exp.cost);
          return `
            <div class="card">
              <div>
                <div class="card-title">
                  <span>${rd.icon} ${exp.name}</span>
                  <span style="font-size:11px;color:${rd.color}">+${exp.outputAmount} ${rd.name.split(' ')[0]}</span>
                </div>
                <div class="card-desc">${exp.desc}</div>
              </div>
              <div>
                <div class="cost-tags" style="margin-bottom:8px">${fmtCostTags(exp.cost, G.resources)}</div>
                <button class="btn-sm ${can ? 'accent' : ''}" data-exp="${exp.id}" ${!can ? 'disabled' : ''}>
                  Run Experiment (${exp.duration}s)
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal('🧪 Chemical Research Lab', html);
    $('modal-body').querySelectorAll('button[data-exp]').forEach(b => {
      b.onclick = () => {
        G.queueExperiment(b.dataset.exp);
        openLab(G);
      };
    });
  }

  function openRefinery(G) {
    G._activeModal = 'refinery';
    const D = window.GAME_DATA;
    const refs = G.getBuildingsOfType('refinery');
    const cur = refs[0]?.queue[0];
    const autoFuel = G.refineryAutoRecipe ? D.FUELS[G.refineryAutoRecipe] : null;

    const html = `
      ${renderStockpileBar(G)}
      <div class="queue-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <b>Active Refineries:</b> ${refs.length} ·
            <b>Warp Drive Loaded:</b> ${G.warpDriveCells} Warp Fuel Cell(s) ·
            <b>Rocket Engine Tank:</b> ${G.fuelInventory.rocket_fuel_cell || 0} Rocket Fuel Cells + ${G.fuelInventory.liquid_oxygen || 0} Liquid Oxygen<br/>
            <b>Auto-Production:</b> ${autoFuel ? `⛽ <b>${autoFuel.name}</b> (runs continuously)` : 'Idle — refine 1x or pick a fuel to produce forever'}
          </div>
          ${autoFuel ? `<button class="btn-mini danger" id="btn-stop-refinery">⏹ Stop</button>` : ''}
        </div>
        <div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <button class="btn-mini accent" id="btn-load-warp" ${(G.fuelInventory.warp_fuel_cell || 0) > 0 ? '' : 'disabled'}>
            Load 1 Warp Fuel Cell into Warp Drive (Have ${G.fuelInventory.warp_fuel_cell || 0})
          </button>
          <span style="font-size:11px;color:#94a3b8">${cur ? `Refining: ${D.FUELS[cur.id].name} (${cur.remaining.toFixed(1)}s)` : 'Refinery idle'}</span>
        </div>
      </div>
      <div class="grid-cards">
        ${Object.entries(D.FUELS).map(([fk, fdef]) => {
          const unlocked = !fdef.requiresUnlock || G.isUnlocked(fdef.requiresUnlock);
          const isSelected = G.refineryAutoRecipe === fk;
          const canOne = unlocked && refs.length > 0 && G.canAffordResources(fdef.cost);
          const canAuto = unlocked && refs.length > 0 && !isSelected;
          const owned = G.fuelInventory[fk] || 0;
          return `
            <div class="card ${isSelected ? 'unlocked' : ''}">
              <div>
                <div class="card-title">
                  <span>⛽ ${fdef.name}</span>
                  <span style="font-size:11px;color:${isSelected ? '#4ade80' : '#bae6fd'}">${isSelected ? '✓ PRODUCING' : `Own: ${owned}`}</span>
                </div>
                <div class="card-desc">${fdef.desc}</div>
              </div>
              <div>
                <div class="cost-tags" style="margin-bottom:8px">${fmtCostTags(fdef.cost, G.resources)}</div>
                <div style="display:flex;gap:5px">
                  <button class="btn-sm ${canOne ? 'accent' : ''}" data-refine="${fk}" ${!canOne ? 'disabled' : ''}>
                    ${!unlocked ? '🔒 Locked' : `Refine 1x (${fdef.craftTime}s)`}
                  </button>
                  <button class="btn-sm ${canAuto ? 'accent' : ''}" data-refine-auto="${fk}" ${!canAuto ? 'disabled' : ''}>
                    ${!unlocked ? '🔒 Store' : isSelected ? '✓ Forever' : 'Produce Forever'}
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal('⛽ Fuel Refinery & Space Drive Bay', html);
    const stopRefBtn = $('btn-stop-refinery');
    if (stopRefBtn) {
      stopRefBtn.onclick = () => {
        G.setRefineryAutoRecipe(null);
        openRefinery(G);
      };
    }
    $('btn-load-warp').onclick = () => {
      G.loadWarpCell();
      openRefinery(G);
    };
    $('modal-body').querySelectorAll('button[data-refine]').forEach(b => {
      b.onclick = () => {
        G.queueFuel(b.dataset.refine);
        openRefinery(G);
      };
    });
    $('modal-body').querySelectorAll('button[data-refine-auto]').forEach(b => {
      b.onclick = () => {
        G.setRefineryAutoRecipe(b.dataset.refineAuto);
        openRefinery(G);
      };
    });
  }

  function renderPlanetCards(planets, G, curP) {
    const D = window.GAME_DATA;
    const rfc = G.fuelInventory.rocket_fuel_cell || 0;
    const lox = G.fuelInventory.liquid_oxygen || 0;
    return planets.map(p => {
      const isHere = p.id === G.currentPlanetId;
      const dist = Math.max(1, Math.abs(p.distance - curP.distance));
      const reqFuel = dist;
      const reqOxy = dist;
      const canRocket = !isHere && (G.sandboxMode || (rfc >= reqFuel && lox >= reqOxy));
      const canWarp = !isHere && (G.sandboxMode || (G.unlocks.warp_drive && G.warpDriveCells >= 1));
      const ps = G.planets[p.id];
      const coreBadge = ps?.visited
        ? (ps.coreDestroyed
            ? `<span style="color:#f87171;font-size:10px;font-weight:700">💀 CORE LOST (Wave ${ps.wave ?? 1} · Land to Rebuild)</span>`
            : `<span style="color:#4ade80;font-size:10px;font-weight:700">🛡️ Core ${Math.ceil(ps.coreHp ?? 1000)}/${ps.coreMaxHp ?? 1000} · Wave ${ps.wave ?? 1}</span>`)
        : `<span style="color:#94a3b8;font-size:10px">Unvisited · Wave 1</span>`;
      return `
        <div class="card ${isHere ? 'unlocked' : ''} ${ps?.coreDestroyed ? 'danger-card' : ''}">
          <div>
            <div class="card-title">
              <span style="color:${p.accentColor}">🪐 ${p.name}</span>
              <span style="font-size:11px">${p.procedural ? '🌀 ' : ''}Diff ×${p.difficulty}</span>
            </div>
            ${coreBadge ? `<div style="margin:2px 0 4px">${coreBadge}</div>` : ''}
            <div class="card-desc">${p.desc}</div>
            <div class="cost-tags" style="margin-top:6px">
              <span class="cost-tag">Fe ×${p.richness.iron}</span>
              <span class="cost-tag">Cu ×${p.richness.copper}</span>
              <span class="cost-tag">S ×${p.richness.sulfur}</span>
              <span class="cost-tag">Ice ×${p.richness.cryo}</span>
              <span class="cost-tag">U ×${p.richness.uranium}</span>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px">
            ${isHere ? '<button class="btn-sm" disabled>Current Location</button>' : `
              <button class="btn-sm ${canRocket ? 'accent' : ''}" data-travel-rocket="${p.id}" ${!canRocket ? 'disabled' : ''}>
                🚀 Rocket Flight (${reqFuel} Rocket Fuel + ${reqOxy} Liquid O₂)
              </button>
              <button class="btn-sm ${canWarp ? 'accent' : ''}" data-travel-warp="${p.id}" ${!canWarp ? 'disabled' : ''}>
                ⚛️ Warp Drive Jump (1 Warp Fuel Cell)
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  function openStarMap(G) {
    G._activeModal = 'starmap';
    const D = window.GAME_DATA;
    const curP = D.PLANETS.find(p => p.id === G.currentPlanetId);
    const rfc = G.fuelInventory.rocket_fuel_cell || 0;
    const lox = G.fuelInventory.liquid_oxygen || 0;

    const mainPlanets = D.PLANETS.filter(p => !p.procedural);
    const procPlanets = D.PLANETS.filter(p => p.procedural);
    const activeCores = Object.values(G.planets).filter(p => p.visited && !p.coreDestroyed && (p.coreHp ?? 1000) > 0).length;

    const html = `
      <div class="queue-box">
        <b>🛡️ Active Command Cores:</b> ${activeCores} <span style="font-size:11px;color:#94a3b8">(If a planet's Core falls, you automatically evacuate to another active Core!)</span><br/>
        <b>Warp Drive Charge:</b> ${G.warpDriveCells} Warp Fuel Cell(s) ${G.unlocks.warp_drive ? '' : '(🔒 Unlock Warp Drive in Store)'}<br/>
        <b>Rocket Engine Supplies:</b> ${rfc} Rocket Fuel Cell(s) + ${lox} Liquid Oxygen (Required together if NOT using Warp Drive)<br/>
        <span style="font-size:11px;color:#94a3b8">Galaxy contains <b>${D.PLANETS.length}</b> known planets (${mainPlanets.length} charted, ${procPlanets.length} uncharted frontier worlds)</span>
      </div>
      <div class="section-heading">⭐ Charted Planets (${mainPlanets.length})</div>
      <div class="grid-cards">
        ${renderPlanetCards(mainPlanets, G, curP)}
      </div>
      ${procPlanets.length > 0 ? `
        <div class="section-heading" style="margin-top:14px">🌀 Uncharted Frontier Worlds (${procPlanets.length})</div>
        <div class="grid-cards">
          ${renderPlanetCards(procPlanets, G, curP)}
        </div>
      ` : ''}
    `;
    openModal(`🚀 Planetary Star Map — ${D.PLANETS.length} Worlds`, html);
    $('modal-body').querySelectorAll('button[data-travel-rocket]').forEach(b => {
      b.onclick = () => G.travelToPlanet(b.dataset.travelRocket, 'rocket');
    });
    $('modal-body').querySelectorAll('button[data-travel-warp]').forEach(b => {
      b.onclick = () => G.travelToPlanet(b.dataset.travelWarp, 'warp');
    });
  }

  function openSaves(G) {
    G._activeModal = 'saves';
    const slots = window.SAVES.listSlots();
    const auto = window.SAVES.loadAutosave();
    const autoOn = window.SAVES.isAutosaveEnabled();
    const defaultName = `${window.GAME_DATA.PLANETS.find(p => p.id === G.currentPlanetId)?.name || 'Save'} - Wave ${G.wave}`;

    const autoBox = `
      <div class="queue-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-color:rgba(34,197,94,0.45)">
        <div style="font-size:12px">
          <b>🔄 Autosave:</b> <span style="color:${autoOn ? '#4ade80' : '#f87171'};font-weight:700">${autoOn ? 'ON (every 45s, wave clear, planet landing & tab close)' : 'OFF'}</span><br/>
          <span style="font-size:11px;color:#94a3b8">
            ${auto ? `Latest: <b>${auto.planetName || auto.currentPlanetId}</b> · Wave <b>${auto.wave}</b> · $${Math.floor(auto.money || 0)} (${new Date(auto.savedAt).toLocaleString()})` : 'No autosave stored yet.'}
          </span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn-mini ${autoOn ? 'accent' : ''}" id="btn-toggle-autosave">Autosave: ${autoOn ? 'ON' : 'OFF'}</button>
          ${auto ? `<button class="btn-mini accent" id="btn-load-autosave">Load Autosave</button><button class="btn-mini" id="btn-export-autosave">Export .json</button>` : ''}
          <button class="btn-mini danger" id="btn-new-campaign">🆕 New Campaign</button>
        </div>
      </div>
    `;

    const slotCards = slots.length === 0
      ? `<div class="queue-box" style="color:#94a3b8">No saved slots yet. Create a save slot below or export a <b>.json</b> save file to your computer!</div>`
      : `<div class="grid-cards">
          ${slots.map(s => `
            <div class="card">
              <div>
                <div class="card-title">
                  <span>💾 ${s.name}</span>
                </div>
                <div class="card-desc">
                  Planet: <b>${s.planetName || s.currentPlanetId}</b> · Wave <b>${s.wave}</b> · $${Math.floor(s.money || 0)}<br/>
                  Saved: ${new Date(s.savedAt).toLocaleString()}
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">
                <button class="btn-mini accent" data-load-slot="${s.id}">Load</button>
                <button class="btn-mini" data-overwrite-slot="${s.id}" data-slot-name="${s.name.replace(/"/g, '&quot;')}">Overwrite</button>
                <button class="btn-mini" data-export-slot="${s.id}">Export .json</button>
                <button class="btn-mini danger" data-delete-slot="${s.id}">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>`;

    const html = `
      ${autoBox}
      <div class="queue-box">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
          <input id="save-name-input" type="text" value="${defaultName.replace(/"/g, '&quot;')}"
            placeholder="Save file name..."
            style="flex:1;min-width:190px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:6px 9px;font-size:12px" />
          <button class="btn-mini accent" id="btn-save-file">💾 Save to .json File</button>
          <button class="btn-mini" id="btn-load-file">📂 Load .json File</button>
          <button class="btn-mini" id="btn-save-slot">➕ Save New Slot</button>
          <input id="save-file-input" type="file" accept=".json,application/json" class="hidden" />
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:6px">
          Save directly as multiple <b>.json</b> files on your PC (<b>Save to .json File</b> / <b>Load .json File</b>) or keep quick-access slots below.
        </div>
      </div>
      <div class="section-heading">Saved Slots (${slots.length})</div>
      ${slotCards}
    `;

    openModal('💾 Save & Load Files', html);

    $('btn-toggle-autosave').onclick = () => {
      const next = !window.SAVES.isAutosaveEnabled();
      window.SAVES.setAutosaveEnabled(next);
      toast(`Autosave turned ${next ? 'ON' : 'OFF'}.`, 'info');
      openSaves(G);
    };
    const loadAutoBtn = $('btn-load-autosave');
    if (loadAutoBtn) {
      loadAutoBtn.onclick = () => {
        const a = window.SAVES.loadAutosave();
        if (a) { G.applySaveData(a); closeModal(); }
      };
    }
    const expAutoBtn = $('btn-export-autosave');
    if (expAutoBtn) {
      expAutoBtn.onclick = async () => {
        const a = window.SAVES.loadAutosave();
        if (a) {
          const res = await window.SAVES.exportToFile(a, a.name || 'autosave');
          if (res && res.saved) toast(`Exported ${res.fileName}`, 'success');
        }
      };
    }
    $('btn-new-campaign').onclick = () => {
      if (confirm('Start a brand new campaign? (Your manual save slots & achievements will NOT be deleted, only the current autosave will be cleared.)')) {
        G.startNewCampaign();
      }
    };

    const getName = () => ($('save-name-input')?.value || '').trim() || defaultName;

    $('btn-save-file').onclick = async () => {
      const data = window.SAVES.serializeGame(G, getName());
      const res = await window.SAVES.exportToFile(data, getName());
      if (res && res.saved) {
        toast(`Saved game to file: ${res.fileName}`, 'success');
      }
    };

    $('btn-load-file').onclick = () => $('save-file-input').click();
    $('save-file-input').onchange = async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = await window.SAVES.readFromFile(file);
        G.applySaveData(data);
        closeModal();
      } catch (err) {
        toast(err.message || 'Could not load save file.', 'danger');
      }
    };

    $('btn-save-slot').onclick = () => {
      const entry = window.SAVES.saveToSlot(G, getName());
      if (entry) {
        toast(`Saved slot "${entry.name}"!`, 'success');
        openSaves(G);
      } else {
        toast('Browser blocked local slot storage; use "Save to .json File" instead.', 'warn');
      }
    };

    $('modal-body').querySelectorAll('button[data-load-slot]').forEach(b => {
      b.onclick = () => {
        const found = window.SAVES.listSlots().find(s => s.id === b.dataset.loadSlot);
        if (found) {
          G.applySaveData(found);
          closeModal();
        }
      };
    });

    $('modal-body').querySelectorAll('button[data-overwrite-slot]').forEach(b => {
      b.onclick = () => {
        const entry = window.SAVES.saveToSlot(G, b.dataset.slotName, b.dataset.overwriteSlot);
        if (entry) {
          toast(`Overwrote "${entry.name}"!`, 'success');
          openSaves(G);
        }
      };
    });

    $('modal-body').querySelectorAll('button[data-export-slot]').forEach(b => {
      b.onclick = async () => {
        const found = window.SAVES.listSlots().find(s => s.id === b.dataset.exportSlot);
        if (found) {
          const res = await window.SAVES.exportToFile(found, found.name);
          if (res && res.saved) toast(`Exported ${res.fileName}`, 'success');
        }
      };
    });

    $('modal-body').querySelectorAll('button[data-delete-slot]').forEach(b => {
      b.onclick = () => {
        window.SAVES.deleteSlot(b.dataset.deleteSlot);
        toast('Save slot deleted.', 'info');
        openSaves(G);
      };
    });
  }

  function fmtKeyCode(code) {
    if (!code) return '?';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code === 'Space') return 'Space';
    if (code === 'ArrowUp') return '↑';
    if (code === 'ArrowDown') return '↓';
    if (code === 'ArrowLeft') return '←';
    if (code === 'ArrowRight') return '→';
    return code;
  }

  let _controlsTab = 'kb';

  function openControls(G, tab = null) {
    G._activeModal = 'controls';
    if (tab) _controlsTab = tab;
    const isTouchTab = _controlsTab === 'touch';
    const isNotifTab = _controlsTab === 'notifs';

    const sections = [
      {
        title: '✈️ Drone Flight',
        items: [
          ['moveForward', 'Fly Forward'],
          ['moveBack', 'Fly Backward'],
          ['moveLeft', 'Fly Left'],
          ['moveRight', 'Fly Right'],
          ['altUp', 'Ascend (Altitude Up)'],
          ['altDown', 'Descend (Altitude Down)'],
        ],
      },
      {
        title: '💣 Drone Actions & Mining',
        items: [
          ['scan', 'Scan Underground Ore'],
          ['mine', 'Manual Mine Iron / Copper (Hold)'],
          ['pickup', 'Pick Up Factory Explosive'],
          ['drop', 'Drop / Arm Explosive'],
          ['dropZone', 'Toggle Explosive Drop Zone Mode'],
          ['trapZone', 'Toggle Implosion Trap Zone Mode'],
          ['toggleGrid', 'Toggle Snap-to-Grid Alignment'],
          ['dismantle', 'Toggle Dismantle Mode (75% Refund)'],
          ['switchDrone', 'Switch Active Drone'],
        ],
      },
      {
        title: '🏭 Facilities & System',
        items: [
          ['store', 'Open Galactic Store'],
          ['factory', 'Open Explosive Factory'],
          ['ammoFactory', 'Open Ammo Factory'],
          ['lab', 'Open Research Lab'],
          ['refinery', 'Open Fuel Refinery'],
          ['starmap', 'Open Star Map / Warp'],
          ['saves', 'Open Save / Load Files'],
          ['nextWave', 'Send Next Wave Early'],
          ['pause', 'Pause / Resume Game'],
        ],
      },
    ];

    const renderRows = items => `
      <div class="controls-grid">
        ${items.map(([action, label]) => {
          const listening = G._rebindingAction === action;
          const keyLabel = listening ? 'Press any key...' : fmtKeyCode(G.keybinds[action]);
          return `
            <div class="control-row">
              <span class="ctrl-label">${label}</span>
              <span class="ctrl-key-wrap">
                <span class="ctrl-key ${listening ? 'listening' : ''}">${keyLabel}</span>
                <button class="btn-mini" data-rebind="${action}">${listening ? 'Cancel' : 'Rebind'}</button>
              </span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const kbContent = `
      <div class="queue-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div style="font-size:12px;color:#cbd5e1">
          Click <b>Rebind</b> next to any action and press a new key. Keybinds are saved automatically.
        </div>
        <button class="btn-mini danger" id="btn-reset-controls">↺ Reset Defaults</button>
      </div>

      ${sections.map(s => `
        <div class="section-heading">${s.title}</div>
        ${renderRows(s.items)}
      `).join('')}

      <div class="section-heading">🖱️ Mouse & Fixed Shortcuts</div>
      <div class="controls-grid">
        <div class="control-row"><span class="ctrl-label">Fire Laser / Place Building / Mine Fe & Cu</span><span class="ctrl-key">Left-Click</span></div>
        <div class="control-row"><span class="ctrl-label">Orbit Camera</span><span class="ctrl-key">Right-Drag</span></div>
        <div class="control-row"><span class="ctrl-label">Zoom Camera In / Out</span><span class="ctrl-key">Scroll Wheel</span></div>
        <div class="control-row"><span class="ctrl-label">Select Building Slot 1–0</span><span class="ctrl-key">1 – 0</span></div>
        <div class="control-row"><span class="ctrl-label">Keep Building / Dismantle Mode Active</span><span class="ctrl-key">Hold Shift</span></div>
        <div class="control-row"><span class="ctrl-label">Close Menu / Cancel Build or Dismantle</span><span class="ctrl-key">Esc</span></div>
      </div>
    `;

    const touchContent = `
      <div class="queue-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div style="font-size:12px;color:#cbd5e1">
          On-screen touch controls auto-enable on touch devices. You can also toggle them manually here:
        </div>
        <button class="btn-mini ${G.touchEnabled ? 'accent' : ''}" id="btn-controls-toggle-touch">
          📱 Touch Controls: ${G.touchEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      <div class="section-heading">👆 Screen Gestures</div>
      <div class="controls-grid">
        <div class="control-row"><span class="ctrl-label">Fire Laser / Place Building / Mine Fe & Cu</span><span class="ctrl-key">1-Finger Tap</span></div>
        <div class="control-row"><span class="ctrl-label">Orbit 3D Camera</span><span class="ctrl-key">1-Finger Drag</span></div>
        <div class="control-row"><span class="ctrl-label">Zoom Camera In / Out</span><span class="ctrl-key">2-Finger Pinch</span></div>
      </div>

      <div class="section-heading">🕹️ On-Screen Touch Pad</div>
      <div class="controls-grid">
        <div class="control-row"><span class="ctrl-label">Fly Drone (360° Analog)</span><span class="ctrl-key">Left Joystick</span></div>
        <div class="control-row"><span class="ctrl-label">Ascend / Descend Altitude</span><span class="ctrl-key">Hold ▲ / ▼</span></div>
        <div class="control-row"><span class="ctrl-label">Drop / Arm Explosive</span><span class="ctrl-key">💣 Button</span></div>
        <div class="control-row"><span class="ctrl-label">Pick Up Factory Explosive</span><span class="ctrl-key">📦 Button</span></div>
        <div class="control-row"><span class="ctrl-label">Manual Mine Iron & Copper</span><span class="ctrl-key">Hold ⛏️</span></div>
        <div class="control-row"><span class="ctrl-label">Scan Underground Ore</span><span class="ctrl-key">📡 Button</span></div>
      </div>
    `;

    const notifContent = `
      <div class="queue-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;${!_notificationsEnabled ? 'border-color:#ef4444;background:rgba(69,10,10,0.35)' : ''}">
        <div style="font-size:12px;color:#cbd5e1;flex:1;min-width:220px">
          <b>Master Notifications:</b> ${_notificationsEnabled ? '<span style="color:#4ade80">ON</span>' : '<span style="color:#fca5a5">OFF (ALL ALERTS MUTED)</span>'}<br/>
          <span style="font-size:11px;color:#fde68a">⚠️ Warning: Turning Master Notifications OFF disables <b>ALL</b> notifications — including <b>Boss Warnings</b>, Achievements, and placement/fuel errors!</span>
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn-mini ${_notificationsEnabled ? 'accent' : 'danger'}" id="btn-controls-toggle-notifs">
            ${_notificationsEnabled ? '🔔 All Notifications: ON' : '🔕 All Notifications: OFF'}
          </button>
          <button class="btn-mini" id="btn-controls-reset-notifs">↺ Defaults</button>
        </div>
      </div>

      <div class="section-heading">Customize Notification Categories</div>
      <div class="controls-grid" style="${!_notificationsEnabled ? 'opacity:0.55' : ''}">
        ${NOTIF_CATEGORIES.map(c => {
          const on = _notifPrefs[c.id] !== false;
          return `
            <div class="control-row" style="align-items:flex-start;padding:9px 10px">
              <div style="flex:1;padding-right:8px">
                <div class="ctrl-label">${c.label}</div>
                <div style="font-size:10px;color:#94a3b8;margin-top:2px;line-height:1.35">${c.desc}</div>
              </div>
              <button class="btn-mini ${on ? 'accent' : ''}" data-notif-cat="${c.id}" ${!_notificationsEnabled ? 'disabled' : ''}>
                ${on ? 'ON' : 'OFF'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const html = `
      <div class="modal-tabs">
        <button class="modal-tab ${!isTouchTab && !isNotifTab ? 'active' : ''}" id="tab-controls-kb">⌨️ Keyboard & Mouse</button>
        <button class="modal-tab ${isTouchTab ? 'active' : ''}" id="tab-controls-touch">📱 Touchscreen</button>
        <button class="modal-tab ${isNotifTab ? 'active' : ''}" id="tab-controls-notifs">🔔 Notifications</button>
      </div>
      ${isNotifTab ? notifContent : (isTouchTab ? touchContent : kbContent)}
    `;

    openModal('⌨️ Controls & Settings', html);
    $('tab-controls-kb').onclick = () => { G._rebindingAction = null; openControls(G, 'kb'); };
    $('tab-controls-touch').onclick = () => { G._rebindingAction = null; openControls(G, 'touch'); };
    $('tab-controls-notifs').onclick = () => { G._rebindingAction = null; openControls(G, 'notifs'); };

    if (isNotifTab) {
      $('btn-controls-toggle-notifs').onclick = () => {
        toggleNotifications(false);
        openControls(G, 'notifs');
      };
      $('btn-controls-reset-notifs').onclick = () => {
        resetNotifPrefs();
        openControls(G, 'notifs');
      };
      $('modal-body').querySelectorAll('button[data-notif-cat]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.notifCat;
          setNotifCategory(id, !(_notifPrefs[id] !== false));
          openControls(G, 'notifs');
        };
      });
    } else if (!isTouchTab) {
      $('btn-reset-controls').onclick = () => {
        G.resetKeybinds();
        openControls(G, 'kb');
      };
      $('modal-body').querySelectorAll('button[data-rebind]').forEach(btn => {
        btn.onclick = () => {
          const act = btn.dataset.rebind;
          G._rebindingAction = G._rebindingAction === act ? null : act;
          openControls(G, 'kb');
        };
      });
    } else {
      $('btn-controls-toggle-touch').onclick = () => {
        G.setTouchControls(!G.touchEnabled);
        openControls(G, 'touch');
      };
    }
  }

  function openLAN(G, skipAutoRefresh = false) {
    G._activeModal = 'lan';
    const mp = window.MP;
    const connected = mp.isConnected();
    const peers = mp.getPeerList();
    const servers = mp.state.discoveredServers || [];
    const logHtml = mp.state.chatLog.length
      ? mp.state.chatLog.map(l => `<div style="font-size:11px;color:#cbd5e1"><span style="color:#64748b">[${l.time}]</span> ${l.text}</div>`).join('')
      : '<div style="font-size:11px;color:#64748b">No LAN activity yet.</div>';

    const serverListHtml = servers.length === 0
      ? `<div style="font-size:11px;color:#94a3b8;padding:4px 0">No active LAN servers discovered yet. Click <b>🔄 Refresh</b> (or run <b>play-lan.bat</b> / host a room below).</div>`
      : servers.map((s, idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border-radius:7px;background:rgba(15,23,42,0.9);border:1px solid rgba(56,189,248,0.3);margin-bottom:6px">
            <div style="font-size:12px">
              <b style="color:#38bdf8">🌐 ${s.serverName}</b>
              <span style="font-size:10px;color:#94a3b8"> (${s.transport === 'ws' ? s.ip : 'Same-PC Tab'})</span><br/>
              <span style="font-size:11px;color:#cbd5e1">Host: <b>${s.hostName}</b> · ${s.planet} · Wave ${s.wave} · ${s.players} player(s)</span>
            </div>
            <button class="btn-mini accent" data-join-server="${idx}">Join</button>
          </div>
        `).join('');

    const html = `
      <div class="queue-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div style="font-size:12px">
            <b>Status:</b> ${connected ? `<span style="color:#4ade80">● CONNECTED to "${mp.state.serverName}" (${mp.state.role.toUpperCase()} · ${mp.getPlayerCount()} player(s))</span>` : '<span style="color:#94a3b8">○ Offline (Single Player)</span>'}
          </div>
          <div style="display:flex;gap:6px">
            ${connected ? '<button class="btn-mini accent" id="btn-lan-sync-now">🔄 Sync World</button><button class="btn-mini danger" id="btn-lan-disconnect">Disconnect</button>' : ''}
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px">
          <input id="lan-name-input" type="text" value="${(mp.state.playerName || 'Commander').replace(/"/g, '&quot;')}" placeholder="Your Pilot Name"
            style="width:155px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:6px 8px;font-size:12px" />
          <input id="lan-server-name-input" type="text" value="${(mp.state.serverName || 'Blast Drone LAN Room').replace(/"/g, '&quot;')}" placeholder="Server Name (when hosting)"
            style="flex:1;min-width:190px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:6px 8px;font-size:12px" />
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          <button class="btn-mini accent" id="btn-lan-host-ws">🌐 Host LAN Server</button>
          <button class="btn-mini" id="btn-lan-host-local">🖥️ Host Same-PC Tab</button>
        </div>
      </div>

      <div class="section-heading" style="display:flex;justify-content:space-between;align-items:center">
        <span>📡 Available LAN Servers (${servers.length})</span>
        <button class="btn-mini" id="btn-lan-refresh">🔄 Refresh List</button>
      </div>
      <div class="queue-box">
        ${serverListHtml}
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08)">
          <span style="font-size:11px;color:#94a3b8">Manual IP / Direct URL:</span>
          <input id="lan-ws-input" type="text" value="${(mp.state.wsUrl || 'ws://localhost:8766').replace(/"/g, '&quot;')}" placeholder="ws://192.168.1.x:8766"
            style="flex:1;min-width:180px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:5px 8px;font-size:11px" />
          <button class="btn-mini" id="btn-lan-join-ws">🔗 Join by IP</button>
          <button class="btn-mini" id="btn-lan-join-local">🖥️ Join Same-PC</button>
        </div>
      </div>

      <div class="section-heading">🛸 Connected Co-op Pilots (${peers.length + 1})</div>
      <div class="queue-box" style="font-size:12px">
        <div>• <b>${mp.state.playerName}</b> (You${connected ? ` — ${mp.state.role.toUpperCase()}` : ''} · ${window.GAME_DATA.PLANETS.find(pl => pl.id === G.currentPlanetId)?.name || G.currentPlanetId})</div>
        ${peers.map(p => {
          const pName = window.GAME_DATA.PLANETS.find(pl => pl.id === p.planetId)?.name || p.planetId || 'Terra Nova';
          return `<div>• <b style="color:#67e8f9">${p.name}</b> (Online · ${pName})</div>`;
        }).join('')}
      </div>

      <div class="section-heading">💬 LAN Co-op Log & Chat <span style="font-size:10px;color:#94a3b8;font-weight:400">(Tip: Press [Enter] anytime in-game to chat!)</span></div>
      <div class="queue-box" style="max-height:130px;overflow-y:auto;margin-bottom:8px">${logHtml}</div>
      ${connected ? `
        <div style="display:flex;gap:6px">
          <input id="lan-chat-input" type="text" placeholder="Type message to LAN teammates..."
            style="flex:1;background:#0f172a;color:#e2e8f0;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:6px 8px;font-size:12px" />
          <button class="btn-mini accent" id="btn-lan-send-chat">Send</button>
        </div>
      ` : ''}
    `;

    openModal('🌐 LAN Multiplayer Co-op (v2.0.1)', html);
    const getName = () => ($('lan-name-input')?.value || 'Commander').trim();
    const getServerName = () => ($('lan-server-name-input')?.value || 'Blast Drone LAN Room').trim();
    const getWs = () => ($('lan-ws-input')?.value || '').trim();

    $('btn-lan-host-ws').onclick = () => { mp.connect(G, 'host', getName(), 'ws', getWs(), getServerName()); openLAN(G, true); };
    $('btn-lan-host-local').onclick = () => { mp.connect(G, 'host', getName(), 'local', getWs(), getServerName()); openLAN(G, true); };
    $('btn-lan-join-ws').onclick = () => { mp.connect(G, 'client', getName(), 'ws', getWs()); openLAN(G, true); };
    $('btn-lan-join-local').onclick = () => { mp.connect(G, 'client', getName(), 'local', getWs()); openLAN(G, true); };

    $('btn-lan-refresh').onclick = async () => {
      await mp.discoverServers();
      if (G._activeModal === 'lan') openLAN(G, true);
    };

    $('modal-body').querySelectorAll('button[data-join-server]').forEach(btn => {
      btn.onclick = () => {
        const s = (mp.state.discoveredServers || [])[Number(btn.dataset.joinServer)];
        if (s) {
          mp.connect(G, 'client', getName(), s.transport, s.wsUrl, s.serverName);
          openLAN(G, true);
        }
      };
    });

    const syncNowBtn = $('btn-lan-sync-now');
    if (syncNowBtn) syncNowBtn.onclick = () => mp.requestFullSync(G, true);
    const discBtn = $('btn-lan-disconnect');
    if (discBtn) discBtn.onclick = () => { mp.disconnect(G); openLAN(G, true); };

    const sendBtn = $('btn-lan-send-chat');
    if (sendBtn) {
      const doSend = () => {
        const inp = $('lan-chat-input');
        if (inp && inp.value.trim()) {
          mp.sendChat(inp.value);
          openLAN(G, true);
        }
      };
      sendBtn.onclick = doSend;
      $('lan-chat-input').onkeydown = e => { if (e.key === 'Enter') doSend(); };
    }

    if (!skipAutoRefresh) {
      mp.discoverServers().then(() => {
        if (G._activeModal === 'lan') openLAN(G, true);
      });
    }
  }

  function openAchievements(G) {
    G._activeModal = 'achievements';
    const D = window.GAME_DATA;
    const earnedCount = D.ACHIEVEMENTS.filter(a => G.achievements && G.achievements[a.id]).length;
    const sandboxDisabled = G.sandboxMode || G.sandboxEverEnabled;

    const html = `
      <div class="queue-box" style="${sandboxDisabled ? 'border-color:#ef4444;background:rgba(69,10,10,0.35)' : ''}">
        <b>Progress:</b> ${earnedCount} / ${D.ACHIEVEMENTS.length} Achievements Unlocked
        ${sandboxDisabled ? `
          <div style="margin-top:6px;color:#fca5a5;font-size:12px;font-weight:700">
            ⚠️ Sandbox Mode was used in this campaign — Achievements cannot be earned in this run! Start a new normal campaign (or load a non-sandbox save) to unlock achievements.
          </div>
        ` : `
          <div style="margin-top:4px;color:#86efac;font-size:11px">
            ✓ Normal Campaign — Achievements are enabled and saved automatically to your profile!
          </div>
        `}
      </div>
      <div class="grid-cards">
        ${D.ACHIEVEMENTS.map(a => {
          const unlockedAt = G.achievements && G.achievements[a.id];
          return `
            <div class="card ${unlockedAt ? 'ach-unlocked' : 'ach-locked'}">
              <div>
                <div class="card-title">
                  <span>${a.icon} ${a.name}</span>
                  <span style="font-size:11px;color:${unlockedAt ? '#facc15' : '#64748b'}">${unlockedAt ? '🏆 UNLOCKED' : '🔒 Locked'}</span>
                </div>
                <div class="card-desc">${a.desc}</div>
              </div>
              <div style="font-size:10px;color:#94a3b8">
                ${unlockedAt ? `Earned ${new Date(unlockedAt).toLocaleDateString()}` : 'Not yet earned'}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal(`🏆 Achievements (${earnedCount} / ${D.ACHIEVEMENTS.length})`, html);
  }

  function openHelp() {
    if (window.GAME) window.GAME._activeModal = 'help';
    openModal('❓ Blast Drone: Field Manual', `
      <div style="font-size:13px;line-height:1.6">
        <p><b>Core Loop:</b> You pilot a 3D drone defending your Command Core from enemy swarms (enemies have <b>NO explosives</b>). Turrets are intentionally weak—your <b>Explosives</b> are your primary weapon!</p>
        <ul>
          <li><b>Movement & Fuel:</b> Fly with <b>WASD</b> (<b>Q/Z</b> altitude, <b>Right-Drag</b> camera, <b>Scroll</b> zoom). Drones require <b>Fuel Cells, Fuel Canisters, Rocket Fuel Cells/Canisters, or Nuclear Fuel Cells/Canisters</b> to move.</li>
          <li><b>Scanner, Mining & Drills:</b> Press <b>[V]</b> to scan for hidden <b>Underground Resource Patches</b>. Build <b>Surface Drills</b> on visible nodes and <b>Underground Drills</b> on scanned patches. Running low on Iron or Copper? Fly near an Iron or Copper outcrop and hold <b>[C]</b> (or Left-Click the outcrop) to <b>manually mine</b> it!</li>
          <li><b>Dismantle Buildings:</b> Press <b>[X]</b> (or click <b>🔧 Dismantle</b>) and Left-Click any placed building to dismantle it for a <b>75% resource refund</b>.</li>
          <li><b>Explosives & Factories:</b> Craft 1s, 5s, 10s proximity explosives & Terrain Blasters in the <b>Explosive Factory [F]</b>, and craft turret ammo with a configurable <b>Ammo Ceiling</b> in the <b>Ammo Factory [O]</b>. Fly near the factory pad and press <b>[E]</b> to pick them up, then <b>[G]</b> to drop them! Standard explosives <b>NEVER</b> damage your own stuff.</li>
          <li><b>🟣 Void Behemoths & Anti-Camping:</b> Purple <b>Void Behemoths</b> are <b>immune to drone bullets</b> and have <b>99.99999999999998% armor against ALL turret types</b> (Basic, Swarm Flak, Heavy Piercer, and Positron Railgun) — blast them with explosives! Structures cannot be built inside the red <b>26m No-Build Zone</b> around Enemy Spawn Rifts.</li>
          <li><b>⚠️ Implosion Net Trap Cell:</b> Unlock in Store. When enemies step onto its net, it implodes in a massive explosion that <b>CAN damage your own stuff and destroys the cell!</b> Required to defeat Boss Waves (every 20 waves).</li>
          <li><b>Research & Store:</b> Run chemical experiments in the <b>Research Lab [L]</b> to produce 4 types of Research Data. Spend <b>Money ($) + Research Data</b> in the <b>Store [B]</b> to unlock tech and buy additional Drones (switch with <b>Tab</b> or set AI roles!).</li>
          <li><b>In-Game Chat & LAN Co-op:</b> Press <b>[Enter]</b> anytime in-game to chat without leaving the arena! Co-op pilots share the same resource pool and only appear on planets they are currently visiting.</li>
          <li><b>Space Travel [M]:</b> Fly through space using <b>Rocket Fuel Cells + Liquid Oxygen</b>, OR unlock the <b>Warp Drive</b> and load <b>Warp Fuel Cells</b> to warp anywhere!</li>
        </ul>
      </div>
    `);
  }

  return {
    toast,
    areNotificationsEnabled,
    getNotifPrefs,
    setNotifCategory,
    resetNotifPrefs,
    toggleNotifications,
    syncNotifButton,
    openInGameChat,
    closeInGameChat,
    isInGameChatOpen,
    pushChatMessage,
    updateHUD,
    openStore,
    openFactory,
    openAmmoFactory,
    openLab,
    openRefinery,
    openStarMap,
    openSaves,
    openLAN,
    openControls,
    openAchievements,
    openHelp,
    closeModal,
  };
})();
