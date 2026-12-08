window.SAVES = (() => {
  const STORAGE_KEY = 'blast_drone_saves_v1';
  const AUTOSAVE_KEY = 'blast_drone_autosave_v1';
  const AUTOSAVE_ENABLED_KEY = 'blast_drone_autosave_enabled_v1';

  function isAutosaveEnabled() {
    try {
      const v = localStorage.getItem(AUTOSAVE_ENABLED_KEY);
      return v === null ? true : v === 'true';
    } catch {
      return true;
    }
  }

  function setAutosaveEnabled(enabled) {
    try { localStorage.setItem(AUTOSAVE_ENABLED_KEY, enabled ? 'true' : 'false'); } catch {}
  }

  function saveAutosave(G) {
    if (!isAutosaveEnabled()) return null;
    try {
      const D = window.GAME_DATA;
      const pName = D.PLANETS.find(p => p.id === G.currentPlanetId)?.name || G.currentPlanetId;
      const data = serializeGame(G, `Autosave (${pName} — Wave ${G.wave})`);
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
      return data;
    } catch {
      return null;
    }
  }

  function loadAutosave() {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || !parsed.planets || !Array.isArray(parsed.drones)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function clearAutosave() {
    try { localStorage.removeItem(AUTOSAVE_KEY); } catch {}
  }

  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeStore(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }

  function serializeGame(G, saveName = '') {
    const D = window.GAME_DATA;
    const planetDef = D.PLANETS.find(p => p.id === G.currentPlanetId);
    const planets = {};

    for (const [pid, pState] of Object.entries(G.planets)) {
      planets[pid] = {
        planetId: pState.planetId,
        starterPlaced: !!pState.starterPlaced,
        visited: !!pState.visited,
        wave: pState.wave ?? 1,
        waveTimer: pState.waveTimer ?? 28,
        coreHp: pState.coreHp ?? 1000,
        coreMaxHp: pState.coreMaxHp ?? 1000,
        coreDestroyed: !!pState.coreDestroyed,
        surfaceNodes: pState.surfaceNodes.map(n => ({
          id: n.id, type: n.type, x: n.x, z: n.z, amount: n.amount,
        })),
        undergroundPatches: pState.undergroundPatches.map(u => ({
          id: u.id, type: u.type, x: u.x, z: u.z, amount: u.amount, discovered: !!u.discovered,
        })),
        terrainBlocks: pState.terrainBlocks.map(t => ({
          id: t.id, x: t.x, z: t.z, radius: t.radius, height: t.height, hp: t.hp,
        })),
        rifts: pState.rifts.map(r => ({ x: r.x, z: r.z })),
        buildings: pState.buildings.map(b => ({
          id: b.id,
          type: b.type,
          x: b.x,
          z: b.z,
          hp: b.hp,
          maxHp: b.maxHp,
          shieldHp: b.shieldHp || 0,
          shieldMax: b.shieldMax || 0,
          shieldCooldown: b.shieldCooldown || 0,
          fireCd: b.fireCd || 0,
          mineAcc: b.mineAcc || 0,
          linkedNodeId: b.linkedNode ? b.linkedNode.id : null,
          linkedNodeKind: b.type === 'underground_drill' ? 'underground' : 'surface',
          autoRecipe: b.autoRecipe !== undefined ? b.autoRecipe : null,
          queue: (b.queue || []).map(q => ({ ...q })),
        })),
        explosives: pState.explosives.map(ex => ({
          id: ex.id, type: ex.type, x: ex.x, z: ex.z,
          state: ex.state, timer: ex.timer, beepAcc: ex.beepAcc || 0,
        })),
        pickups: pState.pickups.map(pk => ({
          type: pk.type, x: pk.x, z: pk.z,
        })),
        dropZones: (pState.dropZones || []).map(dz => ({
          id: dz.id, x: dz.x, z: dz.z,
        })),
        trapZones: (pState.trapZones || []).map(tz => ({
          id: tz.id, x: tz.x, z: tz.z,
        })),
      };
    }

    // Save procedural planet definitions so they can be restored
    const proceduralPlanetDefs = D.PLANETS
      .filter(p => p.procedural)
      .map(p => ({
        id: p.id, name: p.name, distance: p.distance,
        rocketFuelCost: p.rocketFuelCost, liquidOxyCost: p.liquidOxyCost,
        skyColor: p.skyColor, groundColor: p.groundColor,
        rockColor: p.rockColor, accentColor: p.accentColor,
        difficulty: p.difficulty, richness: { ...p.richness },
        desc: p.desc, procedural: true,
        biomeTag: p.biomeTag, seed: p.seed,
      }));

    return {
      version: 1,
      name: saveName || `${planetDef?.name || G.currentPlanetId} — Wave ${G.wave}`,
      savedAt: new Date().toISOString(),
      planetName: planetDef?.name || G.currentPlanetId,
      galaxySeed: G.galaxySeed,
      proceduralPlanetDefs,
      money: G.money,
      coreHp: G.coreHp,
      coreMaxHp: G.coreMaxHp,
      wave: G.wave,
      waveActive: G.waveActive,
      waveTimer: G.waveTimer,
      waveSpawnRemaining: G.waveSpawnRemaining,
      waveSpawnTimer: G.waveSpawnTimer,
      resources: { ...G.resources },
      research: { ...G.research },
      ammo: { ...(G.ammo || { standard: 40, positron: 0 }) },
      ammoCeiling: { ...(G.ammoCeiling || { standard: 250, positron: 40 }) },
      ammoCraftedTotal: G.ammoCraftedTotal || 0,
      fuelInventory: { ...G.fuelInventory },
      preferredFuel: G.preferredFuel,
      warpDriveCells: G.warpDriveCells,
      unlocks: { ...G.unlocks },
      scannerRangeBonus: G.scannerRangeBonus,
      cargoCapBonus: G.cargoCapBonus,
      milestones: { ...G.milestones },
      factoryAutoRecipe: G.factoryAutoRecipe || null,
      ammoAutoRecipe: G.ammoAutoRecipe || null,
      refineryAutoRecipe: G.refineryAutoRecipe || null,
      sandboxMode: !!G.sandboxMode,
      sandboxEverEnabled: !!G.sandboxEverEnabled,
      currentPlanetId: G.currentPlanetId,
      activeDroneIdx: G.activeDroneIdx,
      drones: G.drones.map(d => ({
        id: d.id,
        role: d.role,
        aiMode: d.aiMode,
        haulExplosives: d.haulExplosives !== undefined ? !!d.haulExplosives : true,
        haulImplosion: !!d.haulImplosion,
        hp: d.hp,
        maxHp: d.maxHp,
        fuel: d.fuel,
        maxFuel: d.maxFuel,
        fuelType: d.fuelType,
        cargo: [...d.cargo],
        cargoCap: d.cargoCap,
        x: d.x,
        y: d.y,
        z: d.z,
        fireCd: d.fireCd || 0,
      })),
      enemies: G.enemies.map(e => ({
        id: e.id,
        kind: e.kind,
        hp: e.hp,
        maxHp: e.maxHp,
        speed: e.speed,
        damage: e.damage,
        reward: e.reward,
        ranged: !!e.ranged,
        range: e.range,
        fireCd: e.fireCd || 0,
        x: e.x,
        z: e.z,
      })),
      planets,
    };
  }

  function listSlots() {
    return readStore().sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
  }

  function saveToSlot(G, name, existingId = null) {
    const list = readStore();
    const id = existingId || `save_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const data = serializeGame(G, name);
    const entry = { id, ...data };
    const idx = list.findIndex(s => s.id === id);
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    const ok = writeStore(list);
    return ok ? entry : null;
  }

  function deleteSlot(id) {
    const list = readStore().filter(s => s.id !== id);
    writeStore(list);
  }

  async function exportToFile(data, suggestedName = null) {
    const safeName = (suggestedName || data.name || 'blast-drone-save')
      .replace(/[^a-z0-9_\-]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
    const fileName = `${safeName || 'blast-drone-save'}.json`;
    const json = JSON.stringify(data, null, 2);

    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: fileName,
          types: [{ description: 'Blast Drone Save File', accept: { 'application/json': ['.json'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(json);
        await writable.close();
        return { saved: true, fileName: handle.name || fileName };
      } catch (err) {
        if (err && err.name === 'AbortError') return { cancelled: true };
        // Fall through to anchor download if File System Access fails on file://
      }
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { saved: true, fileName };
  }

  async function readFromFile(file) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.planets || !Array.isArray(parsed.drones)) {
      throw new Error('Invalid Blast Drone save file.');
    }
    return parsed;
  }

  return {
    serializeGame,
    listSlots,
    saveToSlot,
    deleteSlot,
    exportToFile,
    readFromFile,
    isAutosaveEnabled,
    setAutosaveEnabled,
    saveAutosave,
    loadAutosave,
    clearAutosave,
  };
})();
