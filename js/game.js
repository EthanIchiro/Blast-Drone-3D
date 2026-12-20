window.GAME = (() => {
  const D = window.GAME_DATA;

  const CONTROLS_STORAGE_KEY = 'blast_drone_controls_v1';
  const ACHIEVEMENTS_STORAGE_KEY = 'blast_drone_achievements_v1';
  const DEFAULT_KEYBINDS = {
    moveForward: 'KeyW',
    moveBack: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    altUp: 'KeyQ',
    altDown: 'KeyZ',
    scan: 'KeyV',
    mine: 'KeyC',
    pickup: 'KeyE',
    drop: 'KeyG',
    dropZone: 'KeyU',
    trapZone: 'KeyY',
    toggleGrid: 'KeyT',
    dismantle: 'KeyX',
    switchDrone: 'Tab',
    store: 'KeyB',
    factory: 'KeyF',
    ammoFactory: 'KeyO',
    lab: 'KeyL',
    refinery: 'KeyR',
    starmap: 'KeyM',
    saves: 'KeyK',
    nextWave: 'KeyN',
    pause: 'KeyP',
  };

  function loadKeybinds() {
    try {
      const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return { ...DEFAULT_KEYBINDS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch {
      return { ...DEFAULT_KEYBINDS };
    }
  }

  function saveKeybinds(kb) {
    try { localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(kb)); } catch {}
  }

  function loadAchievements() {
    try {
      const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveAchievements(ach) {
    try { localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(ach)); } catch {}
  }

  const G = {
    scene: null,
    camera: null,
    renderer: null,
    clock: new THREE.Clock(),
    planetGroup: null,
    mothershipMesh: null,

    // Campaign state
    money: 250,
    coreHp: 1000,
    coreMaxHp: 1000,
    wave: 1,
    waveActive: false,
    waveTimer: 22,
    waveSpawnRemaining: 0,
    waveSpawnTimer: 0,

    resources: { iron: 120, copper: 50, sulfur: 55, cryo: 35, uranium: 12 },
    research: { combustion: 0, electro: 0, biocryo: 0, quantum: 0 },
    ammo: { standard: 40, positron: 0 },
    ammoCeiling: { standard: 250, positron: 40 }, // 0 = No Limit (unlimited)
    ammoCraftedTotal: 0,
    fuelInventory: {
      fuel_cell: 3,
      fuel_canister: 1,
      rocket_fuel_cell: 0,
      rocket_fuel_canister: 0,
      nuclear_fuel_cell: 0,
      nuclear_fuel_canister: 0,
      liquid_oxygen: 0,
      warp_fuel_cell: 0,
    },
    preferredFuel: 'fuel_cell',
    warpDriveCells: 0,

    unlocks: {},
    achievements: loadAchievements(),
    sandboxMode: false,
    sandboxEverEnabled: false,
    scannerRangeBonus: 1.0,
    cargoCapBonus: 0,
    milestones: {},

    planets: {},
    currentPlanetId: 'terra',

    drones: [],
    activeDroneIdx: 0,
    enemies: [],
    projectiles: [],
    particles: [],
    scanPulses: [],
    healBeams: [],
    railBeams: [],
    floatingPopups: [],

    buildMode: null,
    ghostMesh: null,
    snapToGrid: true,
    dropZoneMode: false,
    dropZonePreview: null,
    trapZoneMode: false,
    trapZonePreview: null,
    dismantleMode: false,
    dismantleRing: null,
    flowField: null,
    flowFieldDirty: true,
    mineBeam: null,
    mineBeamTimer: 0,
    mineHoldTimer: 0,
    _activeModal: null,
    factoryAutoRecipe: null,
    ammoAutoRecipe: null,
    refineryAutoRecipe: null,
    manualPaused: false,
    gameOver: false,
    transitActive: false,

    // Input & camera
    keys: {},
    keybinds: loadKeybinds(),
    _rebindingAction: null,
    touchEnabled: false,
    touchMove: { x: 0, z: 0 },
    touchAlt: 0,
    touchMining: false,
    camYaw: 0.5,
    camPitch: 0.72,
    camDist: 34,
    draggingCam: false,
    lastMouse: { x: 0, y: 0 },
    mouseNDC: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    groundPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    screenShake: 0,
    hudTimer: 0,
    autosaveTimer: 45,
    _resettingCampaign: false,
  };

  let _autosaveBadgeTimeout = null;
  function triggerAutosave() {
    if (G._resettingCampaign || G.gameOver || G.transitActive || !window.SAVES?.isAutosaveEnabled()) return;
    const saved = window.SAVES.saveAutosave(G);
    if (saved) {
      const pill = document.getElementById('autosave-pill');
      if (pill) {
        pill.classList.remove('hidden');
        if (_autosaveBadgeTimeout) clearTimeout(_autosaveBadgeTimeout);
        _autosaveBadgeTimeout = setTimeout(() => pill.classList.add('hidden'), 2400);
      }
    }
  }

  function startNewCampaign() {
    G._resettingCampaign = true;
    window.SAVES.clearAutosave();
    location.reload();
  }

  function currentPlanet() {
    return G.planets[G.currentPlanetId];
  }

  function currentPlanetDef() {
    return D.PLANETS.find(p => p.id === G.currentPlanetId);
  }

  function getBuildingsOfType(type) {
    return currentPlanet().buildings.filter(b => b.type === type);
  }

  function isUnlocked(key) {
    if (!key) return true;
    return G.sandboxMode || !!G.unlocks[key];
  }

  function unlockAchievement(id) {
    if (G.sandboxMode || G.sandboxEverEnabled) return false;
    if (G.achievements[id]) return false;
    const def = D.ACHIEVEMENTS.find(a => a.id === id);
    if (!def) return false;
    G.achievements[id] = new Date().toISOString();
    saveAchievements(G.achievements);
    window.SFX.buy();
    window.UI.toast(`🏆 Achievement Unlocked: ${def.icon} ${def.name}!`, 'achievement');
    window.UI.updateHUD(G);
    return true;
  }

  function toggleSandboxMode() {
    G.sandboxMode = !G.sandboxMode;
    if (G.sandboxMode) {
      G.sandboxEverEnabled = true;
      G.coreHp = G.coreMaxHp;
      G.drones.forEach(d => { d.hp = d.maxHp; d.fuel = d.maxFuel; });
      window.SFX.warp();
      window.UI.toast('🧪 Sandbox Mode ON — Infinite resources, fuel & all tech unlocked! (Achievements disabled for this campaign)', 'warn');
    } else {
      window.SFX.pickup();
      window.UI.toast('Sandbox Mode OFF (Achievements remain disabled for this campaign).', 'info');
    }
    window.UI.updateHUD(G);
  }

  function isClientOnSamePlanetAsHost() {
    return Boolean(
      window.MP?.isConnected() &&
      !window.MP.isHost() &&
      window.MP.state.hostPlanetId &&
      window.MP.state.hostPlanetId === G.currentPlanetId
    );
  }

  function syncPoolDelta(delta) {
    if (!window.MP?.isConnected() || window.MP.isHost()) return;
    window.MP.sendAction('pool_delta', delta);
  }

  function applyRemotePoolDelta(msg) {
    if (msg.resources) {
      for (const [k, v] of Object.entries(msg.resources)) {
        G.resources[k] = Math.max(0, (G.resources[k] || 0) + (Number(v) || 0));
      }
    }
    if (typeof msg.money === 'number') {
      G.money = Math.max(0, G.money + msg.money);
      if (G.money >= 5000) unlockAchievement('millionaire');
    }
    if (msg.research) {
      for (const [k, v] of Object.entries(msg.research)) {
        G.research[k] = Math.max(0, (G.research[k] || 0) + (Number(v) || 0));
      }
    }
    if (msg.ammo && G.ammo) {
      for (const [k, v] of Object.entries(msg.ammo)) {
        G.ammo[k] = Math.max(0, (G.ammo[k] || 0) + (Number(v) || 0));
      }
    }
    if (msg.fuelInventory && G.fuelInventory) {
      for (const [k, v] of Object.entries(msg.fuelInventory)) {
        G.fuelInventory[k] = Math.max(0, (G.fuelInventory[k] || 0) + (Number(v) || 0));
      }
    }
    if (typeof msg.warpDriveCells === 'number') {
      G.warpDriveCells = Math.max(0, G.warpDriveCells + msg.warpDriveCells);
    }
    if (msg.unlocks) Object.assign(G.unlocks, msg.unlocks);
    if (msg.ammoCeiling && G.ammoCeiling) Object.assign(G.ammoCeiling, msg.ammoCeiling);
  }

  function setAmmoCeiling(ammoId, value) {
    if (!D.AMMO[ammoId]) return;
    const clean = Math.max(0, Math.floor(Number(value) || 0));
    if (!G.ammoCeiling) G.ammoCeiling = { standard: 250, positron: 40 };
    G.ammoCeiling[ammoId] = clean;
    syncPoolDelta({ ammoCeiling: { ...G.ammoCeiling } });
    window.SFX.pickup();
  }

  function canAffordResources(cost) {
    if (G.sandboxMode) return true;
    return Object.entries(cost).every(([k, v]) => (G.resources[k] || 0) >= v);
  }

  function spendResources(cost) {
    if (G.sandboxMode) return;
    const neg = {};
    for (const [k, v] of Object.entries(cost)) {
      G.resources[k] = Math.max(0, (G.resources[k] || 0) - v);
      neg[k] = -v;
    }
    syncPoolDelta({ resources: neg });
  }

  function initThree() {
    const container = document.getElementById('game-container');
    G.scene = new THREE.Scene();

    G.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 850);
    G.renderer = new THREE.WebGLRenderer({ antialias: true });
    G.renderer.setSize(window.innerWidth, window.innerHeight);
    G.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    G.renderer.shadowMap.enabled = true;
    container.appendChild(G.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    G.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.05);
    dir.position.set(45, 80, 45);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -140;
    dir.shadow.camera.right = 140;
    dir.shadow.camera.top = 140;
    dir.shadow.camera.bottom = -140;
    dir.shadow.camera.far = 260;
    G.scene.add(dir);

    G.mothershipMesh = window.ENTITIES.createMothershipMesh();
    G.scene.add(G.mothershipMesh);

    window.addEventListener('resize', () => {
      G.camera.aspect = window.innerWidth / window.innerHeight;
      G.camera.updateProjectionMatrix();
      G.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function spawnDrone(role = 'player', x = 5, z = 5) {
    const mesh = window.ENTITIES.createDroneMesh(role);
    mesh.position.set(x, 2.2, z);
    G.scene.add(mesh);
    const drone = {
      id: `dr_${Date.now()}_${Math.random()}`,
      role,
      aiMode: role === 'hauler' ? 'hauler' : role === 'miner' ? 'miner' : 'combat',
      haulExplosives: true,
      haulImplosion: false,
      hp: role === 'combat' ? 210 : 150,
      maxHp: role === 'combat' ? 210 : 150,
      fuel: 120,
      maxFuel: 120,
      fuelType: 'fuel_cell',
      cargo: role === 'player' ? ['mine_1s', 'mine_1s'] : [],
      cargoCap: (role === 'hauler' ? 6 : 4) + G.cargoCapBonus,
      x, y: 2.2, z,
      vx: 0, vz: 0,
      fireCd: 0,
      mesh,
    };
    G.drones.push(drone);
    return drone;
  }

  function setupStarterPlanet(pState) {
    if (pState.starterPlaced) return;
    pState.starterPlaced = true;
    placeBuildingInternal(pState, 'factory', -8, 6, true);
    placeBuildingInternal(pState, 'ammo_factory', -8, -8, true);
    placeBuildingInternal(pState, 'lab', 8, 6, true);
    placeBuildingInternal(pState, 'refinery', 0, -9, true);
    placeBuildingInternal(pState, 'turret', 10, -4, true);
  }

  function loadPlanet(planetId, opts = {}) {
    const preserveState = !!opts.preserveState;
    // Save outgoing planet's Core HP and Wave number before switching
    if (!preserveState && G.planets[G.currentPlanetId]) {
      const prevP = G.planets[G.currentPlanetId];
      prevP.coreHp = G.coreHp;
      prevP.coreMaxHp = G.coreMaxHp;
      prevP.wave = G.wave;
      prevP.waveTimer = G.waveTimer;
    }
    // Detach previous planet meshes
    if (G.planetGroup) G.scene.remove(G.planetGroup);
    if (!preserveState) {
      // Clear active enemies & projectiles on old planet view
      G.enemies.forEach(e => G.scene.remove(e.mesh));
      G.enemies = [];
      G.waveActive = false;
    }
    G.projectiles.forEach(p => G.scene.remove(p.mesh));
    G.projectiles = [];

    G.currentPlanetId = planetId;
    const pDef = currentPlanetDef();
    const pState = currentPlanet();
    if (!preserveState) {
      pState.visited = true;
      if (pState.coreDestroyed) {
        pState.coreDestroyed = false;
        pState.coreHp = pState.coreMaxHp || 1000;
      }
      G.wave = pState.wave ?? 1;
      G.waveTimer = pState.waveTimer ?? 28;
    }
    G.coreHp = pState.coreHp ?? 1000;
    G.coreMaxHp = pState.coreMaxHp ?? 1000;
    setupStarterPlanet(pState);

    G.planetGroup = window.WORLD.buildPlanetEnvironment(G.scene, pDef, pState);

    // Re-attach persisted buildings, explosives, pickups for this planet
    pState.buildings.forEach(b => {
      if (!b.mesh) b.mesh = window.ENTITIES.createBuildingMesh(b.type);
      b.mesh.position.set(b.x, 0, b.z);
      G.planetGroup.add(b.mesh);
    });
    pState.explosives.forEach(ex => {
      if (!ex.mesh) ex.mesh = window.ENTITIES.createExplosiveMesh(D.EXPLOSIVES[ex.type]);
      ex.mesh.position.set(ex.x, 0, ex.z);
      G.planetGroup.add(ex.mesh);
    });
    pState.pickups.forEach(pk => {
      if (!pk.mesh) pk.mesh = window.ENTITIES.createPickupMesh(D.EXPLOSIVES[pk.type]);
      pk.mesh.position.set(pk.x, 0, pk.z);
      G.planetGroup.add(pk.mesh);
    });
    if (!pState.dropZones) pState.dropZones = [];
    pState.dropZones.forEach(dz => {
      if (!dz.mesh) dz.mesh = window.ENTITIES.createDropZoneMesh();
      dz.mesh.position.set(dz.x, 0, dz.z);
      G.planetGroup.add(dz.mesh);
    });
    if (!pState.trapZones) pState.trapZones = [];
    pState.trapZones.forEach(tz => {
      if (!tz.mesh) tz.mesh = window.ENTITIES.createTrapZoneMesh();
      tz.mesh.position.set(tz.x, 0, tz.z);
      G.planetGroup.add(tz.mesh);
    });
    G.flowFieldDirty = true;

    if (!preserveState) {
      // Reposition drones near mothership
      G.drones.forEach((dr, i) => {
        const ang = (i / Math.max(1, G.drones.length)) * Math.PI * 2;
        dr.x = Math.cos(ang) * 5.5;
        dr.z = Math.sin(ang) * 5.5;
        dr.mesh.position.set(dr.x, dr.y, dr.z);
      });
    }
    // Enforce per-planet visibility for any connected LAN co-op peers immediately
    if (window.MP?.isConnected()) {
      window.MP.getPeerList().forEach(peer => {
        if (peer.mesh) peer.mesh.visible = (peer.planetId === G.currentPlanetId);
      });
    }
  }

  function applySaveData(data) {
    if (!data || !data.planets || !Array.isArray(data.drones)) {
      window.UI.toast('Invalid save data.', 'danger');
      return;
    }

    // Clear existing dynamic scene meshes
    G.drones.forEach(d => d.mesh && G.scene.remove(d.mesh));
    G.drones = [];
    G.enemies.forEach(e => e.mesh && G.scene.remove(e.mesh));
    G.enemies = [];
    G.projectiles.forEach(p => p.mesh && G.scene.remove(p.mesh));
    G.projectiles = [];
    G.particles.forEach(pt => pt.mesh && G.scene.remove(pt.mesh));
    G.particles = [];
    G.scanPulses.forEach(sp => sp.mesh && G.scene.remove(sp.mesh));
    G.scanPulses = [];
    G.healBeams.forEach(l => G.scene.remove(l));
    G.healBeams = [];
    G.railBeams.forEach(rb => G.scene.remove(rb.mesh));
    G.railBeams = [];
    G.floatingPopups = [];
    setBuildMode(null);
    setDismantleMode(false);
    setDropZoneMode(false);
    setTrapZoneMode(false);
    if (G.mineBeam) { G.scene.remove(G.mineBeam); G.mineBeam = null; G.mineBeamTimer = 0; }

    // Restore scalar & inventory state
    G.money = data.money ?? 250;
    G.coreHp = data.coreHp ?? 1000;
    G.coreMaxHp = data.coreMaxHp ?? 1000;
    G.wave = data.wave ?? 1;
    G.waveActive = !!data.waveActive;
    G.waveTimer = data.waveTimer ?? 28;
    G.waveSpawnRemaining = data.waveSpawnRemaining ?? 0;
    G.waveSpawnTimer = data.waveSpawnTimer ?? 0;
    G.resources = { ...G.resources, ...(data.resources || {}) };
    G.research = { ...G.research, ...(data.research || {}) };
    G.ammo = { standard: 40, positron: 0, ...(data.ammo || {}) };
    G.ammoCeiling = { standard: 250, positron: 40, ...(data.ammoCeiling || {}) };
    G.ammoCraftedTotal = data.ammoCraftedTotal || 0;
    G.fuelInventory = { ...G.fuelInventory, ...(data.fuelInventory || {}) };
    G.preferredFuel = data.preferredFuel || 'fuel_cell';
    G.warpDriveCells = data.warpDriveCells ?? 0;
    G.unlocks = { ...(data.unlocks || {}) };
    G.scannerRangeBonus = data.scannerRangeBonus ?? 1.0;
    G.cargoCapBonus = data.cargoCapBonus ?? 0;
    G.milestones = { ...(data.milestones || {}) };
    G.factoryAutoRecipe = data.factoryAutoRecipe || null;
    G.ammoAutoRecipe = data.ammoAutoRecipe || null;
    G.refineryAutoRecipe = data.refineryAutoRecipe || null;
    G.sandboxMode = !!data.sandboxMode;
    G.sandboxEverEnabled = !!(data.sandboxEverEnabled || data.sandboxMode);
    G.manualPaused = false;
    G.gameOver = false;
    document.getElementById('gameover-overlay').classList.add('hidden');

    // Restore procedural planet defs from save if present
    if (data.proceduralPlanetDefs && Array.isArray(data.proceduralPlanetDefs)) {
      // Remove any existing procedural planets from the PLANETS array
      D.PLANETS = D.PLANETS.filter(p => !p.procedural);
      // Add back the saved procedural planet definitions
      data.proceduralPlanetDefs.forEach(pd => {
        if (!D.PLANETS.find(p => p.id === pd.id)) {
          D.PLANETS.push({ ...pd, procedural: true });
        }
      });
    }
    G.galaxySeed = data.galaxySeed || G.galaxySeed;

    // Rebuild planet states & re-link drill nodes
    D.PLANETS.forEach((p, idx) => {
      const savedP = data.planets[p.id];
      if (!savedP) {
        G.planets[p.id] = window.WORLD.createPlanetState(p, idx);
        return;
      }
      const pState = {
        planetId: p.id,
        starterPlaced: !!savedP.starterPlaced,
        visited: savedP.visited ?? !!savedP.starterPlaced,
        wave: savedP.wave ?? (p.id === data.currentPlanetId ? (data.wave ?? 1) : 1),
        waveTimer: savedP.waveTimer ?? 28,
        coreHp: savedP.coreHp ?? (p.id === data.currentPlanetId ? (data.coreHp ?? 1000) : 1000),
        coreMaxHp: savedP.coreMaxHp ?? 1000,
        coreDestroyed: !!savedP.coreDestroyed,
        surfaceNodes: (savedP.surfaceNodes || []).map(n => ({ ...n })),
        undergroundPatches: (savedP.undergroundPatches || []).map(u => ({ ...u })),
        terrainBlocks: (savedP.terrainBlocks || []).map(t => ({ ...t })),
        rifts: (savedP.rifts || []).map(r => ({ ...r })),
        buildings: [],
        explosives: (savedP.explosives || []).map(ex => ({ ...ex })),
        pickups: (savedP.pickups || []).map(pk => ({ ...pk })),
        dropZones: (savedP.dropZones || []).map(dz => ({ ...dz })),
        trapZones: (savedP.trapZones || []).map(tz => ({ ...tz })),
      };
      pState.buildings = (savedP.buildings || []).map(b => {
        let linkedNode = null;
        if (b.linkedNodeId) {
          const pool = b.linkedNodeKind === 'underground' ? pState.undergroundPatches : pState.surfaceNodes;
          linkedNode = pool.find(n => n.id === b.linkedNodeId) || null;
        }
        return {
          ...b,
          linkedNode,
          queue: (b.queue || []).map(q => ({ ...q })),
        };
      });
      G.planets[p.id] = pState;
    });

    // Rebuild drones
    data.drones.forEach(d => {
      const mesh = window.ENTITIES.createDroneMesh(d.role);
      mesh.position.set(d.x, d.y ?? 2.2, d.z);
      G.scene.add(mesh);
      G.drones.push({
        ...d,
        haulExplosives: d.haulExplosives !== undefined ? !!d.haulExplosives : true,
        haulImplosion: !!d.haulImplosion,
        vx: 0, vz: 0, mesh,
      });
    });
    if (G.drones.length === 0) spawnDrone('player', 5, 5);
    G.activeDroneIdx = Math.min(data.activeDroneIdx || 0, G.drones.length - 1);

    // Load active planet preserving restored state, then rebuild active enemies
    const targetPid = G.planets[data.currentPlanetId] ? data.currentPlanetId : 'terra';
    loadPlanet(targetPid, { preserveState: true });

    (data.enemies || []).forEach(e => {
      const def = D.ENEMIES[e.kind] || D.ENEMIES.swarmer;
      const mesh = window.ENTITIES.createEnemyMesh(def);
      mesh.position.set(e.x, 0, e.z);
      G.scene.add(mesh);
      G.enemies.push({ ...e, mesh });
    });

    window.SFX.pickup();
    window.UI.toast(`Loaded save: ${data.name || targetPid}`, 'success');
    window.UI.updateHUD(G);
  }

  function placeBuildingInternal(pState, type, x, z, free = false) {
    const def = D.BUILDINGS[type];
    if (!free && !canAffordResources(def.cost)) return false;

    let linkedNode = null;
    if (def.mustBeNearNode === 'surface') {
      linkedNode = pState.surfaceNodes.find(n => n.amount > 0 && Math.hypot(n.x - x, n.z - z) <= 4.5);
      if (!linkedNode) {
        if (!free) window.UI.toast('Surface Drill must be placed near a surface ore node!', 'warn');
        return false;
      }
      x = linkedNode.x + 1.8;
      z = linkedNode.z;
    } else if (def.mustBeNearNode === 'underground') {
      linkedNode = pState.undergroundPatches.find(n => n.discovered && n.amount > 0 && Math.hypot(n.x - x, n.z - z) <= 4.5);
      if (!linkedNode) {
        if (!free) window.UI.toast('Underground Drill must be placed on a SCANNED underground patch! Press [V] to scan.', 'warn');
        return false;
      }
      x = linkedNode.x;
      z = linkedNode.z;
    } else if (!free) {
      x = snapCoord(x);
      z = snapCoord(z);
    }

    if (Math.hypot(x, z) < 6.5) {
      if (!free) window.UI.toast('Too close to Mothership landing pad!', 'warn');
      return false;
    }

    const noBuildRad = window.WORLD?.RIFT_NO_BUILD_RADIUS || 26;
    if (!free && (pState.rifts || []).some(r => Math.hypot(r.x - x, r.z - z) < noBuildRad)) {
      window.UI.toast(`🚫 Too close to an Enemy Spawn Rift! Build at least ${noBuildRad}m away from rifts.`, 'warn');
      return false;
    }

    if (!free && pState.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 2.2)) {
      window.UI.toast('That spot is already occupied by another building!', 'warn');
      return false;
    }

    if (!free) spendResources(def.cost);

    const mesh = window.ENTITIES.createBuildingMesh(type);
    mesh.position.set(x, 0, z);
    if (G.planetGroup && pState === currentPlanet()) G.planetGroup.add(mesh);

    const b = {
      id: `b_${Date.now()}_${Math.random()}`,
      type,
      x, z,
      hp: def.hp,
      maxHp: def.hp,
      shieldHp: def.shieldMax || 0,
      shieldMax: def.shieldMax || 0,
      shieldCooldown: 0,
      fireCd: 0,
      mineAcc: 0,
      linkedNode,
      autoRecipe: type === 'factory' ? G.factoryAutoRecipe : (type === 'ammo_factory' ? G.ammoAutoRecipe : null),
      queue: [],
      mesh,
    };
    pState.buildings.push(b);
    G.flowFieldDirty = true;
    if (!free) {
      window.SFX.build();
      if (type === 'surface_drill' || type === 'underground_drill') {
        G.milestones.drill = true;
        unlockAchievement('first_drill');
      }
      if (type === 'railgun_turret') unlockAchievement('railgun_tech');
      if (type === 'building_healer') unlockAchievement('repair_network');
      if (type === 'wall' && pState.buildings.filter(x => x.type === 'wall').length >= 15) {
        unlockAchievement('wall_builder');
      }
      const typesPresent = new Set(pState.buildings.map(x => x.type));
      if (['turret', 'flak_turret', 'sniper_turret', 'railgun_turret'].every(t => typesPresent.has(t))) {
        unlockAchievement('turret_arsenal');
      }
    }
    return true;
  }

  const GRID_SIZE = 4;
  const FF_HALF = 41;
  const FF_DIM = FF_HALF * 2; // 82x82 grid covering [-164, +164]

  function snapCoord(v) {
    return G.snapToGrid ? Math.round(v / GRID_SIZE) * GRID_SIZE : v;
  }

  function toggleSnapToGrid() {
    G.snapToGrid = !G.snapToGrid;
    window.SFX.pickup();
    window.UI.updateHUD(G);
  }

  function worldToCell(x, z) {
    const gx = Math.max(0, Math.min(FF_DIM - 1, Math.round(x / GRID_SIZE) + FF_HALF));
    const gz = Math.max(0, Math.min(FF_DIM - 1, Math.round(z / GRID_SIZE) + FF_HALF));
    return [gx, gz];
  }

  function rebuildFlowField(pState) {
    const N = FF_DIM * FF_DIM;
    const blocked = new Uint8Array(N); // 0 = open, 1 = wall, 2 = terrain rock
    const dist = new Float32Array(N);
    const fx = new Float32Array(N);
    const fz = new Float32Array(N);
    const INF = 1e9;
    dist.fill(INF);

    // Mark terrain rocks as impassable (2)
    for (const tb of pState.terrainBlocks) {
      const rCells = Math.ceil((tb.radius + 0.8) / GRID_SIZE);
      const [cx, cz] = worldToCell(tb.x, tb.z);
      for (let dx = -rCells; dx <= rCells; dx++) {
        for (let dz = -rCells; dz <= rCells; dz++) {
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nx >= FF_DIM || nz < 0 || nz >= FF_DIM) continue;
          const wx = (nx - FF_HALF) * GRID_SIZE;
          const wz = (nz - FF_HALF) * GRID_SIZE;
          if (Math.hypot(wx - tb.x, wz - tb.z) <= tb.radius + 1.4) {
            blocked[nz * FF_DIM + nx] = 2;
          }
        }
      }
    }

    // Mark walls as high-cost obstacles (1)
    for (const b of pState.buildings) {
      if (b.type === 'wall') {
        const [cx, cz] = worldToCell(b.x, b.z);
        if (blocked[cz * FF_DIM + cx] === 0) blocked[cz * FF_DIM + cx] = 1;
      }
    }

    // Keep core center reachable
    const coreIdx = FF_HALF * FF_DIM + FF_HALF;
    blocked[coreIdx] = 0;
    dist[coreIdx] = 0;

    // Pass 1: Fast BFS around walls & rocks
    const queue = new Int32Array(N * 2);
    let head = 0, tail = 0;
    queue[tail++] = coreIdx;

    const dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      const idx = queue[head++];
      const cx = idx % FF_DIM;
      const cz = (idx - cx) / FF_DIM;
      const nd = dist[idx] + 1;
      for (let d = 0; d < 4; d++) {
        const nx = cx + dirs4[d][0];
        const nz = cz + dirs4[d][1];
        if (nx < 0 || nx >= FF_DIM || nz < 0 || nz >= FF_DIM) continue;
        const nIdx = nz * FF_DIM + nx;
        if (blocked[nIdx] !== 0) continue;
        if (nd < dist[nIdx]) {
          dist[nIdx] = nd;
          queue[tail++] = nIdx;
        }
      }
    }

    // Pass 2: Fallback through walls (in case player completely walled off the Command Core)
    let hasUnreached = false;
    for (let i = 0; i < N; i++) {
      if (blocked[i] !== 2 && dist[i] >= INF) { hasUnreached = true; break; }
    }
    if (hasUnreached) {
      // Seed frontier cells adjacent to walls
      head = 0; tail = 0;
      for (let i = 0; i < N; i++) {
        if (dist[i] < INF) queue[tail++] = i;
      }
      while (head < tail) {
        const idx = queue[head++];
        const cx = idx % FF_DIM;
        const cz = (idx - cx) / FF_DIM;
        for (let d = 0; d < 4; d++) {
          const nx = cx + dirs4[d][0];
          const nz = cz + dirs4[d][1];
          if (nx < 0 || nx >= FF_DIM || nz < 0 || nz >= FF_DIM) continue;
          const nIdx = nz * FF_DIM + nx;
          if (blocked[nIdx] === 2) continue;
          const stepCost = blocked[nIdx] === 1 ? 14 : 1;
          const nd = dist[idx] + stepCost;
          if (nd < dist[nIdx]) {
            dist[nIdx] = nd;
            if (tail < queue.length) queue[tail++] = nIdx;
          }
        }
      }
    }

    // Compute smooth 8-direction steering vectors (preventing diagonal corner-clipping)
    const dirs8 = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ];
    for (let cz = 0; cz < FF_DIM; cz++) {
      for (let cx = 0; cx < FF_DIM; cx++) {
        const idx = cz * FF_DIM + cx;
        let bestD = dist[idx];
        let bx = 0, bz = 0;
        for (let d = 0; d < 8; d++) {
          const dx = dirs8[d][0], dz = dirs8[d][1];
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nx >= FF_DIM || nz < 0 || nz >= FF_DIM) continue;
          // Disallow cutting diagonally across a rock or wall corner
          if (dx !== 0 && dz !== 0) {
            if (blocked[cz * FF_DIM + (cx + dx)] !== 0 || blocked[(cz + dz) * FF_DIM + cx] !== 0) continue;
          }
          const nd = dist[nz * FF_DIM + nx];
          if (nd < bestD) {
            bestD = nd;
            bx = dx; bz = dz;
          }
        }
        const len = Math.hypot(bx, bz);
        if (len > 0) {
          fx[idx] = bx / len;
          fz[idx] = bz / len;
        }
      }
    }

    G.flowField = { fx, fz, blocked, dist };
    G.flowFieldDirty = false;
  }

  function getFlowDirection(x, z) {
    if (!G.flowField) return null;
    const [cx, cz] = worldToCell(x, z);
    const idx = cz * FF_DIM + cx;
    const vx = G.flowField.fx[idx];
    const vz = G.flowField.fz[idx];
    if (vx === 0 && vz === 0) return null;
    return { x: vx, z: vz };
  }

  function setBuildMode(type) {
    if (type) {
      setDismantleMode(false);
      setDropZoneMode(false);
      setTrapZoneMode(false);
    }
    G.buildMode = type;
    if (G.ghostMesh) {
      G.scene.remove(G.ghostMesh);
      G.ghostMesh = null;
    }
    if (type) {
      G.ghostMesh = window.ENTITIES.createBuildingMesh(type);
      G.ghostMesh.traverse(c => {
        if (c.material) {
          c.material = c.material.clone();
          c.material.transparent = true;
          c.material.opacity = 0.48;
        }
      });
      G.scene.add(G.ghostMesh);
    }
    window.UI.updateHUD(G);
  }

  function setDropZoneMode(active) {
    const next = !!active;
    if (next) {
      if (G.buildMode) {
        G.buildMode = null;
        if (G.ghostMesh) { G.scene.remove(G.ghostMesh); G.ghostMesh = null; }
      }
      if (G.dismantleMode) {
        G.dismantleMode = false;
        if (G.dismantleRing) G.dismantleRing.visible = false;
      }
      if (G.trapZoneMode) {
        G.trapZoneMode = false;
        if (G.trapZonePreview) G.trapZonePreview.visible = false;
      }
    }
    G.dropZoneMode = next;
    if (next && !G.dropZonePreview && G.scene) {
      G.dropZonePreview = window.ENTITIES.createDropZoneMesh();
      G.dropZonePreview.visible = false;
      G.scene.add(G.dropZonePreview);
    }
    if (!next && G.dropZonePreview) G.dropZonePreview.visible = false;
    window.UI.updateHUD(G);
  }

  function setTrapZoneMode(active) {
    const next = !!active;
    if (next) {
      if (G.buildMode) {
        G.buildMode = null;
        if (G.ghostMesh) { G.scene.remove(G.ghostMesh); G.ghostMesh = null; }
      }
      if (G.dismantleMode) {
        G.dismantleMode = false;
        if (G.dismantleRing) G.dismantleRing.visible = false;
      }
      if (G.dropZoneMode) {
        G.dropZoneMode = false;
        if (G.dropZonePreview) G.dropZonePreview.visible = false;
      }
    }
    G.trapZoneMode = next;
    if (next && !G.trapZonePreview && G.scene) {
      G.trapZonePreview = window.ENTITIES.createTrapZoneMesh();
      G.trapZonePreview.visible = false;
      G.scene.add(G.trapZonePreview);
    }
    if (!next && G.trapZonePreview) G.trapZonePreview.visible = false;
    window.UI.updateHUD(G);
  }

  function toggleTrapZoneAt(rawX, rawZ) {
    const pState = currentPlanet();
    if (!pState.trapZones) pState.trapZones = [];
    const existingIdx = pState.trapZones.findIndex(tz => Math.hypot(tz.x - rawX, tz.z - rawZ) < 3.2);
    if (existingIdx >= 0) {
      const removed = pState.trapZones.splice(existingIdx, 1)[0];
      if (removed.mesh) G.planetGroup.remove(removed.mesh);
      window.SFX.dismantle();
      window.UI.updateHUD(G);
      return true;
    }
    const x = snapCoord(rawX);
    const z = snapCoord(rawZ);
    if (Math.hypot(x, z) < 6.0) {
      window.UI.toast('Place Implosion Trap Zones well away from your Mothership!', 'warn');
      return false;
    }
    const mesh = window.ENTITIES.createTrapZoneMesh();
    mesh.position.set(x, 0, z);
    G.planetGroup.add(mesh);
    pState.trapZones.push({ id: `tz_${Date.now()}_${Math.random()}`, x, z, mesh });
    window.SFX.build();
    window.UI.updateHUD(G);
    return true;
  }

  function clearAllTrapZones() {
    const pState = currentPlanet();
    if (!pState.trapZones || !pState.trapZones.length) return;
    pState.trapZones.forEach(tz => tz.mesh && G.planetGroup.remove(tz.mesh));
    pState.trapZones = [];
    window.SFX.dismantle();
    window.UI.updateHUD(G);
  }

  function toggleDropZoneAt(rawX, rawZ) {
    const pState = currentPlanet();
    if (!pState.dropZones) pState.dropZones = [];
    // If clicking an existing Drop Zone, remove it
    const existingIdx = pState.dropZones.findIndex(dz => Math.hypot(dz.x - rawX, dz.z - rawZ) < 3.2);
    if (existingIdx >= 0) {
      const removed = pState.dropZones.splice(existingIdx, 1)[0];
      if (removed.mesh) G.planetGroup.remove(removed.mesh);
      window.SFX.dismantle();
      window.UI.updateHUD(G);
      return true;
    }
    const x = snapCoord(rawX);
    const z = snapCoord(rawZ);
    if (Math.hypot(x, z) < 6.0) {
      window.UI.toast('Place Drop Zones outside the Mothership pad!', 'warn');
      return false;
    }
    const mesh = window.ENTITIES.createDropZoneMesh();
    mesh.position.set(x, 0, z);
    G.planetGroup.add(mesh);
    pState.dropZones.push({ id: `dz_${Date.now()}_${Math.random()}`, x, z, mesh });
    window.SFX.build();
    window.UI.updateHUD(G);
    return true;
  }

  function clearAllDropZones() {
    const pState = currentPlanet();
    if (!pState.dropZones || !pState.dropZones.length) return;
    pState.dropZones.forEach(dz => dz.mesh && G.planetGroup.remove(dz.mesh));
    pState.dropZones = [];
    window.SFX.dismantle();
    window.UI.updateHUD(G);
  }

  function setDismantleMode(active) {
    const next = !!active;
    if (next) {
      if (G.buildMode) {
        G.buildMode = null;
        if (G.ghostMesh) { G.scene.remove(G.ghostMesh); G.ghostMesh = null; }
      }
      if (G.dropZoneMode) {
        G.dropZoneMode = false;
        if (G.dropZonePreview) G.dropZonePreview.visible = false;
      }
      if (G.trapZoneMode) {
        G.trapZoneMode = false;
        if (G.trapZonePreview) G.trapZonePreview.visible = false;
      }
    }
    G.dismantleMode = next;
    if (next && !G.dismantleRing && G.scene) {
      G.dismantleRing = new THREE.Mesh(
        new THREE.RingGeometry(2.1, 2.75, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      G.dismantleRing.rotation.x = -Math.PI / 2;
      G.dismantleRing.visible = false;
      G.scene.add(G.dismantleRing);
    }
    if (!next && G.dismantleRing) G.dismantleRing.visible = false;
    window.UI.updateHUD(G);
  }

  function findBuildingAt(x, z, maxDist = 4.2) {
    const pState = currentPlanet();
    let best = null, bestIdx = -1, bestD = maxDist;
    pState.buildings.forEach((b, idx) => {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bestD) { bestD = d; best = b; bestIdx = idx; }
    });
    return best ? { b: best, idx: bestIdx } : null;
  }

  function dismantleBuildingAt(x, z) {
    const pState = currentPlanet();
    const found = findBuildingAt(x, z, 4.2);
    if (!found) {
      window.UI.toast('Click directly on one of your buildings to dismantle it.', 'warn');
      return false;
    }
    const { b, idx } = found;
    const def = D.BUILDINGS[b.type];
    if (b.mesh) G.planetGroup.remove(b.mesh);
    pState.buildings.splice(idx, 1);
    G.flowFieldDirty = true;

    const refundedParts = [];
    const refundDelta = {};
    for (const [resKey, amt] of Object.entries(def.cost || {})) {
      const refund = Math.ceil(amt * 0.75);
      G.resources[resKey] = (G.resources[resKey] || 0) + refund;
      refundDelta[resKey] = refund;
      refundedParts.push(`+${refund} ${D.RESOURCES[resKey]?.short || resKey}`);
    }
    syncPoolDelta({ resources: refundDelta });

    window.SFX.dismantle();
    addWorldPopup(b.x, 2.2, b.z, `🔧 ${refundedParts.join(' ')}`, 'ore', 1.3);
    window.MP?.sendAction('dismantle_building', { x: b.x, z: b.z, planetId: G.currentPlanetId });
    if (window.MP?.isHost()) window.MP.sendFullSync(G, null, false);
    window.UI.updateHUD(G);
    return true;
  }

  function showMineBeam(drone, node) {
    if (G.mineBeam) G.scene.remove(G.mineBeam);
    const col = node.type === 'copper' ? 0x38bdf8 : 0xe2e8f0;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(drone.x, drone.y - 0.1, drone.z),
      new THREE.Vector3(node.x, 0.7, node.z),
    ]);
    G.mineBeam = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: col }));
    G.scene.add(G.mineBeam);
    G.mineBeamTimer = 0.22;
  }

  function manualMineIronOrCopper(targetNode = null, burstAmount = 3, silent = false) {
    const dr = G.drones[G.activeDroneIdx];
    if (!dr) return false;
    const pState = currentPlanet();
    const MINE_RANGE = 18;
    let node = targetNode;

    if (node) {
      if (node.type !== 'iron' && node.type !== 'copper') {
        if (!silent) window.UI.toast('Manual mining only works on Iron & Copper! Use a Drill for other ores.', 'warn');
        return false;
      }
      if (node.amount <= 0) return false;
      if (Math.hypot(node.x - dr.x, node.z - dr.z) > MINE_RANGE) {
        if (!silent) window.UI.toast('Fly closer to that Iron/Copper outcrop to mine it!', 'warn');
        return false;
      }
    } else {
      let bestDist = Infinity;
      let nearestAnyDist = Infinity;
      pState.surfaceNodes.forEach(n => {
        if (n.amount <= 0 || (n.type !== 'iron' && n.type !== 'copper')) return;
        const d = Math.hypot(n.x - dr.x, n.z - dr.z);
        if (d < nearestAnyDist) nearestAnyDist = d;
        if (d <= MINE_RANGE && d < bestDist) {
          bestDist = d;
          node = n;
        }
      });
      if (!node) {
        if (!silent) {
          if (nearestAnyDist < Infinity) {
            window.UI.toast(`Fly closer to an Iron or Copper outcrop to mine (nearest: ${Math.round(nearestAnyDist)}m)!`, 'warn');
          } else {
            window.UI.toast('No surface Iron or Copper outcrops left on this planet!', 'warn');
          }
        }
        return false;
      }
    }

    const got = Math.min(burstAmount, node.amount);
    if (got <= 0) return false;
    node.amount -= got;
    G.resources[node.type] = (G.resources[node.type] || 0) + got;
    syncPoolDelta({ resources: { [node.type]: got } });
    window.MP?.sendAction('node_mine', { planetId: G.currentPlanetId, kind: 'surface', nodeId: node.id, amount: got });
    if (node.amount <= 0 && node.mesh) node.mesh.visible = false;

    showMineBeam(dr, node);
    window.SFX.mine();
    const shortName = D.RESOURCES[node.type]?.short || node.type;
    addWorldPopup(node.x, 1.8, node.z, `+${got} ${shortName}`, 'ore', 0.9);
    unlockAchievement('manual_miner');
    return true;
  }

  function getGroundHit() {
    G.raycaster.setFromCamera(G.mouseNDC, G.camera);
    const pt = new THREE.Vector3();
    return G.raycaster.ray.intersectPlane(G.groundPlane, pt);
  }

  // Fuel consumption & auto-reload across all 6 fuel items
  function consumeDroneFuel(drone, amount) {
    if (G.sandboxMode) return true;
    if (drone.fuel >= amount) {
      drone.fuel -= amount;
      return true;
    }
    // Try reloading next fuel cell/canister from inventory
    const order = [
      G.preferredFuel,
      'fuel_cell', 'fuel_canister',
      'rocket_fuel_cell', 'rocket_fuel_canister',
      'nuclear_fuel_cell', 'nuclear_fuel_canister',
    ];
    for (const fk of order) {
      if ((G.fuelInventory[fk] || 0) > 0) {
        G.fuelInventory[fk]--;
        const fdef = D.FUELS[fk];
        drone.fuelType = fk;
        drone.maxFuel = fdef.capacity;
        drone.fuel = fdef.capacity - amount;
        return true;
      }
    }
    drone.fuel = 0;
    return false;
  }

  function refuelDroneManually() {
    const d = G.drones[G.activeDroneIdx];
    const fk = document.getElementById('fuel-select').value;
    G.preferredFuel = fk;
    if ((G.fuelInventory[fk] || 0) <= 0) {
      return window.UI.toast(`No ${D.FUELS[fk].name} in inventory! Refine one at the Fuel Refinery [R].`, 'warn');
    }
    G.fuelInventory[fk]--;
    const fdef = D.FUELS[fk];
    d.fuelType = fk;
    d.maxFuel = fdef.capacity;
    d.fuel = fdef.capacity;
    window.SFX.pickup();
    window.UI.updateHUD(G);
  }

  function triggerScan() {
    const d = G.drones[G.activeDroneIdx];
    if (!d) return;
    window.SFX.scan();
    G.milestones.scan = true;
    const maxR = 48 * G.scannerRangeBonus;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 1.3, 40),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(d.x, 0.15, d.z);
    G.scene.add(ring);
    G.scanPulses.push({ mesh: ring, r: 1, maxR, x: d.x, z: d.z });

    let found = 0;
    const newlyFoundIds = [];
    currentPlanet().undergroundPatches.forEach(p => {
      if (!p.discovered && Math.hypot(p.x - d.x, p.z - d.z) <= maxR) {
        p.discovered = true;
        if (p.mesh) p.mesh.visible = p.amount > 0;
        newlyFoundIds.push(p.id);
        found++;
      }
    });
    if (found > 0) {
      window.MP?.sendAction('node_discover', { planetId: G.currentPlanetId, patchIds: newlyFoundIds });
      window.UI.toast(`Scanner revealed ${found} underground resource patch(es)!`, 'success', 'travel');
      unlockAchievement('first_scan');
    }
  }

  function pickupNearbyExplosive(drone, filterFn = null) {
    const pickups = currentPlanet().pickups;
    let bestIdx = -1;
    let bestDist = 5.0;
    pickups.forEach((pk, idx) => {
      if (filterFn && !filterFn(pk)) return;
      const dist = Math.hypot(pk.x - drone.x, pk.z - drone.z);
      if (dist < bestDist) { bestDist = dist; bestIdx = idx; }
    });
    if (bestIdx === -1) {
      if (drone === G.drones[G.activeDroneIdx]) window.UI.toast('Fly near an Explosive Factory pad to pick up explosives!', 'warn');
      return false;
    }
    if (drone.cargo.length >= drone.cargoCap) {
      if (drone === G.drones[G.activeDroneIdx]) window.UI.toast('Drone explosive cargo is full!', 'warn');
      return false;
    }
    const pk = pickups.splice(bestIdx, 1)[0];
    G.planetGroup.remove(pk.mesh);
    drone.cargo.push(pk.type);
    window.SFX.pickup();
    G.milestones.factory = true;
    return true;
  }

  function deployExplosive(drone, cargoIdx = 0, tx = null, tz = null) {
    if (!drone.cargo.length) {
      if (drone === G.drones[G.activeDroneIdx]) window.UI.toast('No explosives carried! Craft & pick up from Explosive Factory [F].', 'warn');
      return false;
    }
    const type = drone.cargo.splice(cargoIdx, 1)[0];
    const def = D.EXPLOSIVES[type];
    const x = tx !== null ? tx : drone.x;
    const z = tz !== null ? tz : drone.z;
    const mesh = window.ENTITIES.createExplosiveMesh(def);
    mesh.position.set(x, 0, z);
    G.planetGroup.add(mesh);

    currentPlanet().explosives.push({
      id: `ex_${Date.now()}_${Math.random()}`,
      type,
      x, z,
      state: def.autoArmOnDrop ? 'counting' : 'armed',
      timer: def.fuseSeconds,
      beepAcc: 0,
      mesh,
    });
    window.SFX.build();
    if (drone === G.drones[G.activeDroneIdx]) {
      window.MP?.sendAction('drop_explosive', { expType: type, x, z, planetId: G.currentPlanetId });
    }
    return true;
  }

  function detonateExplosive(pState, ex) {
    const def = D.EXPLOSIVES[ex.type];
    if (ex.mesh) G.planetGroup.remove(ex.mesh);

    // Visual blast sphere + particles
    const blastCol = def.isImplosionTrap ? 0xd946ef : def.color;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 14),
      new THREE.MeshBasicMaterial({ color: blastCol, transparent: true, opacity: 0.72, wireframe: !!def.isImplosionTrap })
    );
    sphere.position.set(ex.x, 0.8, ex.z);
    G.scene.add(sphere);
    G.particles.push({ mesh: sphere, kind: 'shockwave', life: 0, maxLife: 0.45, maxScale: def.blastRadius });

    for (let i = 0; i < (def.isImplosionTrap ? 26 : 16); i++) {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? blastCol : 0xfef08a })
      );
      p.position.set(ex.x, 0.8, ex.z);
      G.scene.add(p);
      const a = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      G.particles.push({
        mesh: p, kind: 'debris', life: 0, maxLife: 0.65,
        vx: Math.cos(a) * spd, vy: 4 + Math.random() * 9, vz: Math.sin(a) * spd,
      });
    }

    G.screenShake = Math.max(G.screenShake, def.blastRadius > 12 ? 0.55 : 0.3);
    if (def.isImplosionTrap) window.SFX.implode();
    else window.SFX.explode(def.blastRadius > 12);

    // Damage enemies in blast radius
    let hitCount = 0;
    let killCount = 0;
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const en = G.enemies[i];
      const dist = Math.hypot(en.x - ex.x, en.z - ex.z);
      if (dist <= def.blastRadius) {
        const eDef = D.ENEMIES[en.kind];
        // Bosses are IMMUNE to normal explosives — only Implosion Net Trap Cells can damage/kill them!
        if (eDef?.explosiveImmune && !def.isImplosionTrap) {
          addWorldPopup(en.x, 3.4, en.z, '🛡️ EXPLOSIVE IMMUNE!', 'trap', 1.1);
          continue;
        }
        const falloff = 1 - (dist / def.blastRadius) * 0.35;
        const bossMult = (eDef?.requiresImplosion && def.isImplosionTrap) ? 1.35 : 1.0;
        const beforeLen = G.enemies.length;
        damageEnemy(i, def.damage * falloff * bossMult, { fromImplosion: !!def.isImplosionTrap });
        hitCount++;
        if (G.enemies.length < beforeLen) killCount++;
      }
    }
    if (hitCount > 0) unlockAchievement('first_boom');
    if (killCount >= 4) unlockAchievement('multi_kill');
    if (def.isImplosionTrap) unlockAchievement('trap_master');

    // Destroy 3D terrain if applicable
    if (def.destroysTerrain) {
      for (let i = pState.terrainBlocks.length - 1; i >= 0; i--) {
        const tb = pState.terrainBlocks[i];
        if (Math.hypot(tb.x - ex.x, tb.z - ex.z) <= def.blastRadius + tb.radius * 0.5) {
          if (tb.mesh) G.planetGroup.remove(tb.mesh);
          pState.terrainBlocks.splice(i, 1);
          G.flowFieldDirty = true;
        }
      }
    }

    // Friendly fire ONLY for Implosion Net Trap Cell! Standard explosives CANNOT destroy your own stuff!
    if (def.friendlyFire) {
      let friendlyHits = 0;
      for (let i = pState.buildings.length - 1; i >= 0; i--) {
        const b = pState.buildings[i];
        if (Math.hypot(b.x - ex.x, b.z - ex.z) <= def.blastRadius) {
          damageBuilding(pState, i, def.damage * 0.45);
          friendlyHits++;
        }
      }
      G.drones.forEach(dr => {
        if (Math.hypot(dr.x - ex.x, dr.z - ex.z) <= def.blastRadius) {
          dr.hp = Math.max(10, dr.hp - 65);
        }
      });
      if (Math.hypot(ex.x, ex.z) <= def.blastRadius) {
        G.coreHp = Math.max(0, G.coreHp - 180);
      }
      if (friendlyHits > 0) {
        window.UI.toast('⚠️ Implosion Net Trap Cell damaged nearby friendly structures!', 'danger');
      }
    }
  }

  function damageBuilding(pState, idx, dmg) {
    const b = pState.buildings[idx];
    if (!b) return;
    b.hp -= dmg;
    if (b.hp <= 0) {
      if (b.mesh) G.planetGroup.remove(b.mesh);
      pState.buildings.splice(idx, 1);
      G.flowFieldDirty = true;
      window.UI.toast(`${D.BUILDINGS[b.type].name} destroyed!`, 'danger');
    }
  }

  function damageEnemy(idx, dmg, opts = {}) {
    const en = G.enemies[idx];
    if (!en) return;
    const eDef = D.ENEMIES[en.kind];
    if (eDef?.requiresImplosion && !opts.fromImplosion) {
      // Non-implosion attacks cannot finish a Boss — requires an Implosion Net Trap Cell to kill!
      const nextHp = en.hp - dmg;
      if (nextHp <= 1) {
        en.hp = 1;
        if (Math.random() < 0.35) addWorldPopup(en.x, 3.6, en.z, '🕸️ KILL WITH IMPLOSION TRAP!', 'trap', 1.0);
        return;
      }
      en.hp = nextHp;
      return;
    }
    en.hp -= dmg;
    if (en.hp <= 0) {
      G.scene.remove(en.mesh);
      G.enemies.splice(idx, 1);
      const reward = Math.round(en.reward * currentPlanetDef().difficulty);
      G.money += reward;
      if (!isClientOnSamePlanetAsHost()) syncPoolDelta({ money: reward });
      if (G.money >= 5000) unlockAchievement('millionaire');
      addWorldPopup(en.x, 2.2, en.z, `+$${reward}`, 'money', 1.1);
      if (en.kind === 'behemoth') unlockAchievement('behemoth_slayer');
      if (eDef?.isBoss) {
        unlockAchievement('boss_slayer');
        window.SFX.explode(true);
        window.UI.toast(`🏆 BOSS DEFEATED: ${eDef.name} (+$${reward})!`, 'success', 'boss');
      }
    }
  }

  function addWorldPopup(x, y, z, text, cls, life = 1.0) {
    G.floatingPopups.push({ x, y, z, text, cls, life, maxLife: life });
  }

  // Crafting / Queue actions (supports per-factory OR all-factories Produce Forever!)
  function setFactoryAutoRecipe(expId, factoryId = 'all') {
    const factories = getBuildingsOfType('factory');
    const pState = currentPlanet();
    const targets = factoryId === 'all' ? factories : factories.filter(f => f.id === factoryId);
    if (factoryId === 'all') G.factoryAutoRecipe = expId;

    targets.forEach(f => { f.autoRecipe = expId; });

    if (!expId) {
      return;
    }
    const def = D.EXPLOSIVES[expId];
    targets.forEach(f => {
      if (f.queue.length === 0 && pState.pickups.length < 16 && canAffordResources(def.cost)) {
        spendResources(def.cost);
        f.queue.push({ id: expId, remaining: def.craftTime });
      }
    });
    window.SFX.build();
  }

  function craftSingleExplosive(expId, factoryId = 'all') {
    const factories = getBuildingsOfType('factory');
    if (!factories.length) return;
    const def = D.EXPLOSIVES[expId];
    if (!def || !canAffordResources(def.cost)) return;
    if (currentPlanet().pickups.length >= 16) {
      window.UI.toast('Factory pickup pads are full (16/16)! Pick up explosives first.', 'warn');
      return;
    }
    spendResources(def.cost);
    let target = factories.find(f => f.id === factoryId);
    if (!target) {
      factories.sort((a, b) => a.queue.length - b.queue.length);
      target = factories[0];
    }
    target.queue.push({ id: expId, remaining: def.craftTime });
    window.SFX.build();
  }

  function craftAmmo(ammoId, factoryId = 'all') {
    const ammoFactories = getBuildingsOfType('ammo_factory');
    if (!ammoFactories.length) return;
    const amDef = D.AMMO[ammoId];
    if (!amDef) return;
    if (amDef.requiresUnlock && !isUnlocked(amDef.requiresUnlock)) return;
    if (!canAffordResources(amDef.cost)) return;
    spendResources(amDef.cost);
    let target = ammoFactories.find(af => af.id === factoryId);
    if (!target) {
      ammoFactories.sort((a, b) => a.queue.length - b.queue.length);
      target = ammoFactories[0];
    }
    target.queue.push({ id: ammoId, isAmmo: true, remaining: amDef.craftTime });
    window.SFX.build();
  }

  function setAmmoAutoRecipe(ammoId, factoryId = 'all') {
    const ammoFactories = getBuildingsOfType('ammo_factory');
    const targets = factoryId === 'all' ? ammoFactories : ammoFactories.filter(af => af.id === factoryId);
    if (factoryId === 'all') G.ammoAutoRecipe = ammoId;

    targets.forEach(af => { af.autoRecipe = ammoId; });

    if (!ammoId) {
      return;
    }
    const amDef = D.AMMO[ammoId];
    const cap = G.ammoCeiling?.[ammoId] || 0;
    targets.forEach(af => {
      const inFlight = ammoFactories.reduce((s, f) => s + f.queue.filter(q => q.id === ammoId).length * amDef.batch, 0);
      const belowCap = cap <= 0 || ((G.ammo[ammoId] || 0) + inFlight) < cap;
      if (af.queue.length === 0 && belowCap && canAffordResources(amDef.cost)) {
        spendResources(amDef.cost);
        af.queue.push({ id: ammoId, isAmmo: true, remaining: amDef.craftTime });
      }
    });
    window.SFX.build();
  }

  function queueExplosive(expId) {
    craftSingleExplosive(expId);
  }

  function setRefineryAutoRecipe(fuelId) {
    G.refineryAutoRecipe = fuelId;
    if (!fuelId) {
      return;
    }
    const fdef = D.FUELS[fuelId];
    const refs = getBuildingsOfType('refinery');
    refs.forEach(r => {
      if (r.queue.length === 0 && canAffordResources(fdef.cost)) {
        spendResources(fdef.cost);
        r.queue.push({ id: fuelId, remaining: fdef.craftTime, auto: true });
      }
    });
    window.SFX.build();
  }

  function queueExperiment(expId) {
    const labs = getBuildingsOfType('lab');
    if (!labs.length) return;
    const exp = D.EXPERIMENTS.find(e => e.id === expId);
    if (!canAffordResources(exp.cost)) return;
    spendResources(exp.cost);
    labs.sort((a, b) => a.queue.length - b.queue.length);
    labs[0].queue.push({ ...exp, remaining: exp.duration });
    window.SFX.build();
  }

  function queueFuel(fuelId) {
    const refs = getBuildingsOfType('refinery');
    if (!refs.length) return;
    const fdef = D.FUELS[fuelId];
    if (!canAffordResources(fdef.cost)) return;
    spendResources(fdef.cost);
    refs.sort((a, b) => a.queue.length - b.queue.length);
    refs[0].queue.push({ id: fuelId, remaining: fdef.craftTime });
    window.SFX.build();
  }

  function loadWarpCell() {
    if (!G.unlocks.warp_drive) return window.UI.toast('Unlock Warp Drive in Store first!', 'warn');
    if ((G.fuelInventory.warp_fuel_cell || 0) <= 0) return window.UI.toast('No Warp Fuel Cells in inventory!', 'warn');
    G.fuelInventory.warp_fuel_cell--;
    G.warpDriveCells++;
    syncPoolDelta({ fuelInventory: { warp_fuel_cell: -1 }, warpDriveCells: 1 });
    window.SFX.pickup();
    window.UI.toast('Loaded Warp Fuel Cell into Warp Drive!', 'success');
  }

  function buyStoreItem(itemId) {
    const it = D.STORE_ITEMS.find(i => i.id === itemId);
    if (!it) return;
    const poolDelta = {};
    if (!G.sandboxMode) {
      if (G.money < it.money) return;
      for (const [rt, v] of Object.entries(it.research)) {
        if ((G.research[rt] || 0) < v) return;
      }
      G.money -= it.money;
      if (it.money) poolDelta.money = -it.money;
      const negRes = {};
      for (const [rt, v] of Object.entries(it.research)) {
        G.research[rt] -= v;
        if (v) negRes[rt] = -v;
      }
      if (Object.keys(negRes).length) poolDelta.research = negRes;
    }

    if (it.category === 'tech') {
      G.unlocks[it.unlockKey] = true;
      poolDelta.unlocks = { [it.unlockKey]: true };
    } else if (it.category === 'drone') {
      spawnDrone(it.droneType, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      window.UI.toast(`Deployed new ${it.name}!`, 'success');
      if (G.drones.length >= 3) unlockAchievement('fleet_commander');
    } else if (it.category === 'upgrade') {
      if (it.upgradeKey === 'cargoCap') {
        G.cargoCapBonus += 2;
        G.drones.forEach(d => d.cargoCap += 2);
      } else if (it.upgradeKey === 'scannerRange') {
        G.scannerRangeBonus += 0.5;
      }
    }
    if (Object.keys(poolDelta).length) syncPoolDelta(poolDelta);
    G.milestones.store = true;
    window.SFX.buy();
    window.UI.updateHUD(G);
  }

  function travelToPlanet(targetId, mode) {
    if (G.transitActive || targetId === G.currentPlanetId) return;
    const curP = currentPlanetDef();
    const tgtP = D.PLANETS.find(p => p.id === targetId);
    const dist = Math.max(1, Math.abs(tgtP.distance - curP.distance));

    if (mode === 'warp') {
      if (!G.sandboxMode) {
        if (!G.unlocks.warp_drive || G.warpDriveCells < 1) return;
        G.warpDriveCells--;
        syncPoolDelta({ warpDriveCells: -1 });
      }
      window.SFX.warp();
    } else {
      if (!G.sandboxMode) {
        if ((G.fuelInventory.rocket_fuel_cell || 0) < dist || (G.fuelInventory.liquid_oxygen || 0) < dist) return;
        G.fuelInventory.rocket_fuel_cell -= dist;
        G.fuelInventory.liquid_oxygen -= dist;
        syncPoolDelta({ fuelInventory: { rocket_fuel_cell: -dist, liquid_oxygen: -dist } });
      }
      window.SFX.explode(false);
    }

    window.UI.closeModal();
    G.transitActive = true;
    const ov = document.getElementById('transit-overlay');
    const bar = document.getElementById('transit-bar');
    document.getElementById('transit-mode-label').textContent =
      mode === 'warp' ? '⚛️ WARP DRIVE ENGAGED' : '🚀 ROCKET ENGINE SPACE TRANSIT';
    document.getElementById('transit-dest-label').textContent = `Travelling to ${tgtP.name}...`;
    document.getElementById('transit-sub-label').textContent =
      mode === 'warp'
        ? 'Consumed 1 Warp Fuel Cell — Instantaneous subspace fold!'
        : `Burning ${dist} Rocket Fuel Cell(s) + ${dist} Liquid Oxygen through deep space...`;
    ov.classList.remove('hidden');

    const dur = mode === 'warp' ? 1400 : 2800;
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      bar.style.width = `${t * 100}%`;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        loadPlanet(targetId);
        G.milestones.planet = true;
        unlockAchievement('space_traveler');
        if (mode === 'warp') unlockAchievement('warp_jumper');
        if (tgtP.procedural) unlockAchievement('uncharted_explorer');
        const activeCores = Object.values(G.planets).filter(p => p.visited && !p.coreDestroyed && (p.coreHp ?? 1000) > 0).length;
        if (activeCores >= 3) unlockAchievement('multi_core');
        G.transitActive = false;
        ov.classList.add('hidden');
        window.UI.toast(`Landed on ${tgtP.name}!`, 'success', 'travel');
        window.UI.updateHUD(G);
        if (window.MP?.isHost()) window.MP.sendFullSync(G, null, false);
        triggerAutosave();
      }
    };
    requestAnimationFrame(step);
  }

  function announceBossWarning(waveNum) {
    const rem = 20 - (waveNum % 20);
    if (waveNum % 20 === 0) return;
    const nextBoss = waveNum + rem;
    if (rem === 10) {
      window.SFX.beep(false);
      window.UI.toast(`⚠️ BOSS WARNING: 10 waves until Boss Wave ${nextBoss}! Unlock Implosion Net Trap Cells!`, 'warn', 'boss');
    } else if (rem === 5) {
      window.SFX.beep(true);
      window.UI.toast(`⚠️ BOSS WARNING: 5 waves until Boss Wave ${nextBoss}! Prepare Implosion Net Trap Cells!`, 'warn', 'boss');
    } else if (rem === 3) {
      window.SFX.beep(true);
      window.UI.toast(`🚨 BOSS WARNING: 3 waves until Boss Wave ${nextBoss}! Bosses are IMMUNE to normal explosives!`, 'danger', 'boss');
    } else if (rem === 2) {
      window.SFX.beep(true);
      window.UI.toast(`🚨 BOSS WARNING: Only 2 waves until Boss Wave ${nextBoss}! Place Implosion Net Trap Cells!`, 'danger', 'boss');
    } else if (rem === 1) {
      window.SFX.bossSpawn();
      window.UI.toast(`☠️ FINAL WARNING: 1 wave away — Boss arrives on Wave ${nextBoss}! Arm Implosion Traps NOW!`, 'danger', 'boss');
    }
  }

  function startWave() {
    if (G.waveActive) return;
    G.waveActive = true;
    G.waveSpawnRemaining = 4 + G.wave * 2;
    G.waveSpawnTimer = 0.2;
    if (G.wave % 20 === 0) {
      spawnBoss();
    } else {
      window.UI.toast(`Wave ${G.wave} incoming! Enemies have NO explosives — deploy your bombs!`, 'warn', 'waves');
    }
    window.MP?.sendAction('wave_start', { planetId: G.currentPlanetId });
  }

  function spawnBoss() {
    const pState = currentPlanet();
    const rift = pState.rifts[Math.floor(Math.random() * pState.rifts.length)];
    const diff = currentPlanetDef().difficulty;
    const bossPool = ['boss_dreadnought', 'boss_leviathan', 'boss_singularity'];
    const kind = bossPool[(Math.floor(G.wave / 20) - 1) % bossPool.length];
    const def = D.ENEMIES[kind];
    const mesh = window.ENTITIES.createEnemyMesh(def);
    const x = rift.x;
    const z = rift.z;
    mesh.position.set(x, 0, z);
    G.scene.add(mesh);

    const hp = def.hp * (1 + Math.max(0, G.wave - 20) * 0.05) * diff;
    G.enemies.push({
      id: `boss_${Date.now()}_${Math.random()}`,
      kind,
      hp,
      maxHp: hp,
      speed: def.speed,
      damage: def.damage * diff,
      reward: def.reward,
      ranged: !!def.ranged,
      range: def.range || 3.0,
      fireCd: 0,
      x, z,
      mesh,
    });
    window.SFX.bossSpawn();
    window.UI.toast(`☠️ BOSS WAVE ${G.wave}: ${def.name}! IMMUNE to normal explosives — kill with Implosion Net Trap Cells!`, 'danger', 'boss');
  }

  function spawnEnemy() {
    const pState = currentPlanet();
    const rift = pState.rifts[Math.floor(Math.random() * pState.rifts.length)];
    const diff = currentPlanetDef().difficulty;

    let kind = 'swarmer';
    const r = Math.random();
    if (G.wave >= 4 && r < 0.14) kind = 'behemoth';
    else if (G.wave >= 2 && r < 0.38) kind = 'charger';
    else if (r < 0.56) kind = 'spitter';

    const def = D.ENEMIES[kind];
    const mesh = window.ENTITIES.createEnemyMesh(def);
    const x = rift.x + (Math.random() - 0.5) * 3;
    const z = rift.z + (Math.random() - 0.5) * 3;
    mesh.position.set(x, 0, z);
    G.scene.add(mesh);

    G.enemies.push({
      id: `en_${Date.now()}_${Math.random()}`,
      kind,
      hp: def.hp * (1 + (G.wave - 1) * 0.10) * diff,
      maxHp: def.hp * (1 + (G.wave - 1) * 0.10) * diff,
      speed: def.speed,
      damage: def.damage * diff,
      reward: def.reward,
      ranged: !!def.ranged,
      range: def.range || 2.1,
      fireCd: 0,
      x, z,
      mesh,
    });
  }

  function updateDrones(dt) {
    const pState = currentPlanet();
    G.drones.forEach((dr, idx) => {
      // Spin rotors
      dr.mesh.userData.rotors.forEach(r => r.rotation.y += dt * 20);
      dr.mesh.userData.cargoCube.visible = dr.cargo.length > 0;
      dr.mesh.userData.selRing.material.opacity = idx === G.activeDroneIdx ? 0.85 : 0.25;
      dr.fireCd = Math.max(0, dr.fireCd - dt);

      if (idx === G.activeDroneIdx) {
        // Player-controlled drone movement (REQUIRES FUEL!)
        let mx = G.touchMove.x, mz = G.touchMove.z, my = G.touchAlt;
        const kb = G.keybinds;
        if (G.keys[kb.moveForward] || G.keys['ArrowUp']) mz -= 1;
        if (G.keys[kb.moveBack] || G.keys['ArrowDown']) mz += 1;
        if (G.keys[kb.moveLeft] || G.keys['ArrowLeft']) mx -= 1;
        if (G.keys[kb.moveRight] || G.keys['ArrowRight']) mx += 1;
        if (G.keys[kb.altUp]) my += 1;
        if (G.keys[kb.altDown]) my -= 1;

        if (mx !== 0 || mz !== 0 || my !== 0) {
          const fuelCost = dt * 2.2;
          if (consumeDroneFuel(dr, fuelCost)) {
            const len = Math.hypot(mx, mz) || 1;
            const nx = mx / len, nz = mz / len;
            // Move relative to camera yaw
            const sin = Math.sin(G.camYaw), cos = Math.cos(G.camYaw);
            const wx = nx * cos + nz * sin;
            const wz = -nx * sin + nz * cos;
            const spd = 21;
            dr.x += wx * spd * dt;
            dr.z += wz * spd * dt;
            dr.y = Math.max(1.2, Math.min(8.5, dr.y + my * 7 * dt));

            const lim = window.WORLD.ARENA_RADIUS - 3;
            const r = Math.hypot(dr.x, dr.z);
            if (r > lim) { dr.x *= lim / r; dr.z *= lim / r; }

            if (wx !== 0 || wz !== 0) dr.mesh.rotation.y = Math.atan2(wx, wz);
          }
        }
      } else {
        // Autonomous companion drone AI
        let tx = Math.cos(idx * 2.1) * 8;
        let tz = Math.sin(idx * 2.1) * 8;
        let wantsAction = null;

        if (dr.aiMode === 'hauler') {
          const allowExp = dr.haulExplosives !== false;
          const allowTrap = !!dr.haulImplosion;
          const isAllowedPickup = pk => (pk.type === 'implosion_cell' ? allowTrap : allowExp);

          if (dr.cargo.length === 0) {
            const validPickup = pState.pickups.find(isAllowedPickup);
            if (validPickup) {
              tx = validPickup.x; tz = validPickup.z;
              if (Math.hypot(tx - dr.x, tz - dr.z) < 3.2) pickupNearbyExplosive(dr, isAllowedPickup);
            }
          } else if (dr.cargo.length > 0) {
            const carriedType = dr.cargo[0];
            const isTrap = carriedType === 'implosion_cell';

            if (isTrap) {
              // Implosion Traps ONLY drop at dedicated magenta Trap Drop Zones!
              const tZones = pState.trapZones || [];
              if (tZones.length > 0) {
                let bestZone = tZones[0];
                let bestScore = Infinity;
                tZones.forEach(z => {
                  const nearbyCount = pState.explosives.filter(ex => Math.hypot(ex.x - z.x, ex.z - z.z) < 4.5).length;
                  const dist = Math.hypot(z.x - dr.x, z.z - dr.z);
                  const score = nearbyCount * 1000 + dist;
                  if (score < bestScore) { bestScore = score; bestZone = z; }
                });
                tx = bestZone.x; tz = bestZone.z;
                const stocked = pState.explosives.filter(ex => Math.hypot(ex.x - bestZone.x, ex.z - bestZone.z) < 4.5).length;
                if (Math.hypot(tx - dr.x, tz - dr.z) < 2.6 && stocked < 4) {
                  const ox = (Math.random() - 0.5) * 1.4;
                  const oz = (Math.random() - 0.5) * 1.4;
                  deployExplosive(dr, 0, bestZone.x + ox, bestZone.z + oz);
                }
              }
            } else {
              // Standard explosives use orange Explosive Drop Zones (or perimeter fallback)
              const zones = pState.dropZones || [];
              if (zones.length > 0) {
                let bestZone = zones[0];
                let bestScore = Infinity;
                zones.forEach(z => {
                  const nearbyCount = pState.explosives.filter(ex => Math.hypot(ex.x - z.x, ex.z - z.z) < 4.5).length;
                  const dist = Math.hypot(z.x - dr.x, z.z - dr.z);
                  const score = nearbyCount * 1000 + dist;
                  if (score < bestScore) { bestScore = score; bestZone = z; }
                });
                tx = bestZone.x; tz = bestZone.z;
                const stocked = pState.explosives.filter(ex => Math.hypot(ex.x - bestZone.x, ex.z - bestZone.z) < 4.5).length;
                if (Math.hypot(tx - dr.x, tz - dr.z) < 2.6 && stocked < 4) {
                  const ox = (Math.random() - 0.5) * 1.4;
                  const oz = (Math.random() - 0.5) * 1.4;
                  deployExplosive(dr, 0, bestZone.x + ox, bestZone.z + oz);
                }
              } else {
                if (G.enemies.length > 0) {
                  const en = G.enemies[0];
                  tx = en.x * 0.75; tz = en.z * 0.75;
                } else {
                  const ang = (idx * 1.7) + (performance.now() * 0.0001);
                  tx = Math.cos(ang) * 20; tz = Math.sin(ang) * 20;
                }
                if (Math.hypot(tx - dr.x, tz - dr.z) < 3.0) deployExplosive(dr, 0);
              }
            }
          }
        } else if (dr.aiMode === 'combat' && G.enemies.length > 0) {
          const en = G.enemies[0];
          const d = Math.hypot(en.x - dr.x, en.z - dr.z);
          tx = en.x; tz = en.z;
          if (d < 14 && dr.fireCd <= 0) {
            dr.fireCd = 0.65;
            shootProjectile(dr.x, dr.y, dr.z, en.x, 0.9, en.z, 13, 0x38bdf8, true, 'drone');
          }
          if (d < 10) { tx = dr.x; tz = dr.z; }
        } else if (dr.aiMode === 'miner') {
          const undisc = pState.undergroundPatches.find(p => !p.discovered);
          if (undisc) {
            tx = undisc.x; tz = undisc.z;
            if (Math.hypot(tx - dr.x, tz - dr.z) < 12) {
              undisc.discovered = true;
              if (undisc.mesh) undisc.mesh.visible = undisc.amount > 0;
              window.MP?.sendAction('node_discover', { planetId: G.currentPlanetId, patchIds: [undisc.id] });
            }
          }
        }

        const dx = tx - dr.x, dz = tz - dr.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.2 && consumeDroneFuel(dr, dt * 1.1)) {
          const spd = 10.5;
          dr.x += (dx / dist) * spd * dt;
          dr.z += (dz / dist) * spd * dt;
          dr.mesh.rotation.y = Math.atan2(dx, dz);
        }
        void wantsAction;
      }

      dr.mesh.position.set(dr.x, dr.y + Math.sin(performance.now() * 0.004 + idx) * 0.14, dr.z);
    });
  }

  function shootProjectile(sx, sy, sz, tx, ty, tz, damage, color, fromPlayer, source = 'other', extra = {}) {
    const rad = extra.radius || 0.2;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 6, 6),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(sx, sy, sz);
    G.scene.add(mesh);
    const dx = tx - sx, dy = ty - sy, dz = tz - sz;
    const len = Math.hypot(dx, dy, dz) || 1;
    const spd = extra.speed || (fromPlayer ? 36 : 20);
    G.projectiles.push({
      mesh, fromPlayer, source, damage, life: extra.life || 1.5,
      splashRadius: extra.splashRadius || 0,
      armorPierce: extra.armorPierce || 0,
      vx: (dx / len) * spd, vy: (dy / len) * spd, vz: (dz / len) * spd,
    });
  }

  function firePositronRailgun(b, target, def) {
    const dx = target.x - b.x;
    const dz = target.z - b.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const beamLen = def.range;

    // Massive glowing electro-magnetic positron beam (outer cyan plasma + inner hot magenta-white core)
    const beamGroup = new THREE.Group();
    const outerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, beamLen, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    const coreBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, beamLen, 8),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.96 })
    );
    outerBeam.rotation.x = Math.PI / 2;
    coreBeam.rotation.x = Math.PI / 2;
    beamGroup.add(outerBeam);
    beamGroup.add(coreBeam);

    const midX = b.x + dirX * (beamLen * 0.5);
    const midZ = b.z + dirZ * (beamLen * 0.5);
    beamGroup.position.set(midX, 1.75, midZ);
    beamGroup.rotation.y = Math.atan2(dirX, dirZ);
    G.scene.add(beamGroup);
    G.railBeams.push({ mesh: beamGroup, outer: outerBeam, core: coreBeam, life: 0, maxLife: 0.55 });

    window.SFX.railgun();
    G.screenShake = Math.max(G.screenShake, 0.35);

    // Pierce every enemy along the positron beam line!
    for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
      const en = G.enemies[ei];
      const ex = en.x - b.x;
      const ez = en.z - b.z;
      const proj = ex * dirX + ez * dirZ;
      if (proj < 0 || proj > beamLen) continue;
      const perp = Math.abs(ex * (-dirZ) + ez * dirX);
      if (perp <= 2.35) {
        const eDef = D.ENEMIES[en.kind];
        let dmg = def.damage;
        if (eDef?.turretArmor) {
          dmg *= (eDef.turretArmor >= 0.99) ? (1 - eDef.turretArmor) : (1 - eDef.turretArmor * 0.55);
        }
        damageEnemy(ei, dmg);
      }
    }
  }

  function updateBuildings(dt) {
    const pState = currentPlanet();
    const samePlanetClient = isClientOnSamePlanetAsHost();
    G.healBeams.forEach(l => G.scene.remove(l));
    G.healBeams = [];

    pState.buildings.forEach(b => {
      const def = D.BUILDINGS[b.type];
      if (b.mesh?.userData?.spinner) b.mesh.userData.spinner.rotation.y += dt * 3.5;

      // All 4 Turret Types (Basic, Swarm Flak, Heavy Piercer, Positron Railgun) — require Ammo!
      if (def.isTurret) {
        b.fireCd = Math.max(0, b.fireCd - dt);
        const ammoKey = def.ammoType || 'standard';
        const ammoNeed = def.ammoPerShot || 1;
        const hasAmmo = G.sandboxMode || (G.ammo[ammoKey] || 0) >= ammoNeed;
        b.outOfAmmo = !hasAmmo;

        let target = null, bestD = def.range;
        G.enemies.forEach(en => {
          const d = Math.hypot(en.x - b.x, en.z - b.z);
          if (d < bestD) { bestD = d; target = en; }
        });
        if (target) {
          if (b.mesh?.userData?.turretHead) {
            b.mesh.userData.turretHead.rotation.y = Math.atan2(target.x - b.x, target.z - b.z);
          }
          if (b.fireCd <= 0 && hasAmmo) {
            b.fireCd = def.fireRate;
            if (!G.sandboxMode && !samePlanetClient) {
              G.ammo[ammoKey] -= ammoNeed;
              syncPoolDelta({ ammo: { [ammoKey]: -ammoNeed } });
            }
            if (def.isRailgun) {
              firePositronRailgun(b, target, def);
            } else if (b.type === 'flak_turret') {
              window.SFX.turret();
              shootProjectile(b.x, 1.3, b.z, target.x, 0.8, target.z, def.damage, 0xf59e0b, true, 'turret', {
                splashRadius: def.splashRadius, radius: 0.28, speed: 30,
              });
            } else if (b.type === 'sniper_turret') {
              window.SFX.laser();
              shootProjectile(b.x, 1.7, b.z, target.x, 0.8, target.z, def.damage, 0x4ade80, true, 'turret', {
                armorPierce: def.armorPierce, radius: 0.22, speed: 58,
              });
            } else {
              window.SFX.turret();
              shootProjectile(b.x, 1.2, b.z, target.x, 0.8, target.z, def.damage, 0x38bdf8, true, 'turret');
            }
          }
        }
      }

      // Forcefield Generator
      if (b.type === 'forcefield') {
        b.shieldCooldown = Math.max(0, b.shieldCooldown - dt);
        if (b.shieldCooldown <= 0 && b.shieldHp < b.shieldMax) {
          b.shieldHp = Math.min(b.shieldMax, b.shieldHp + 18 * dt);
        }
        const active = b.shieldHp > 0;
        if (b.mesh?.userData?.dome) {
          b.mesh.userData.dome.visible = active;
          b.mesh.userData.shell.visible = active;
          b.mesh.userData.emitter.rotation.y += dt * 2.5;
          b.mesh.userData.shell.material.opacity = 0.05 + 0.08 * (b.shieldHp / b.shieldMax);
        }
      }

      // Drone Healing Machine
      if (b.type === 'healer') {
        G.drones.forEach(dr => {
          if (dr.hp < dr.maxHp && Math.hypot(dr.x - b.x, dr.z - b.z) <= def.healRadius) {
            dr.hp = Math.min(dr.maxHp, dr.hp + def.healRate * dt);
            const geo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(b.x, 1.6, b.z),
              new THREE.Vector3(dr.x, dr.y, dr.z),
            ]);
            const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x4ade80 }));
            G.scene.add(line);
            G.healBeams.push(line);
          }
        });
      }

      // Building Repair Machine (heals nearby buildings, walls, and Command Core!)
      if (b.type === 'building_healer') {
        pState.buildings.forEach(other => {
          if (other === b) return;
          if (other.hp < other.maxHp && Math.hypot(other.x - b.x, other.z - b.z) <= def.healRadius) {
            other.hp = Math.min(other.maxHp, other.hp + def.healRate * dt);
            const geo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(b.x, 1.95, b.z),
              new THREE.Vector3(other.x, 1.1, other.z),
            ]);
            const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfacc15 }));
            G.scene.add(line);
            G.healBeams.push(line);
          }
        });
        if (G.coreHp < G.coreMaxHp && Math.hypot(b.x, b.z) <= def.healRadius + 4) {
          G.coreHp = Math.min(G.coreMaxHp, G.coreHp + def.healRate * dt);
          const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(b.x, 1.95, b.z),
            new THREE.Vector3(0, 2.2, 0),
          ]);
          const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfacc15 }));
          G.scene.add(line);
          G.healBeams.push(line);
        }
      }

      // Drills
      if ((b.type === 'surface_drill' || b.type === 'underground_drill') && b.linkedNode && b.linkedNode.amount > 0) {
        if (!samePlanetClient) {
          b.mineAcc += def.mineRate * dt;
          if (b.mineAcc >= 1) {
            const amt = Math.floor(b.mineAcc);
            b.mineAcc -= amt;
            const got = Math.min(amt, b.linkedNode.amount);
            b.linkedNode.amount -= got;
            if (b.linkedNode.amount <= 0 && b.linkedNode.mesh) b.linkedNode.mesh.visible = false;
            G.resources[b.linkedNode.type] = (G.resources[b.linkedNode.type] || 0) + got;
            syncPoolDelta({ resources: { [b.linkedNode.type]: got } });
            if (window.MP?.isConnected() && !window.MP.isHost()) {
              window.MP.sendAction('node_mine', {
                planetId: G.currentPlanetId,
                kind: b.type === 'underground_drill' ? 'underground' : 'surface',
                nodeId: b.linkedNode.id,
                amount: got,
              });
            }
          }
        }
      }

      // Explosive Factory continuous production queue (per-factory or global recipe!)
      if (b.type === 'factory') {
        const autoRec = b.autoRecipe !== undefined ? b.autoRecipe : G.factoryAutoRecipe;
        if (!samePlanetClient && b.queue.length === 0 && autoRec && pState.pickups.length < 16) {
          const autoDef = D.EXPLOSIVES[autoRec];
          if (autoDef && canAffordResources(autoDef.cost)) {
            spendResources(autoDef.cost);
            b.queue.push({ id: autoRec, remaining: autoDef.craftTime });
          }
        }
        if (b.queue.length > 0) {
          b.queue[0].remaining -= dt;
          if (b.queue[0].remaining <= 0) {
            const done = b.queue.shift();
            if (done.isAmmo) {
              const amDef = D.AMMO[done.id];
              if (!samePlanetClient) {
                G.ammo[done.id] = (G.ammo[done.id] || 0) + amDef.batch;
                syncPoolDelta({ ammo: { [done.id]: amDef.batch } });
              }
              addWorldPopup(b.x, 2.5, b.z, `+${amDef.batch} ${amDef.icon}`, 'ore', 0.9);
              if (G._activeModal === 'factory') window.UI.openFactory(G);
            } else {
              const exDef = D.EXPLOSIVES[done.id];
              const mesh = window.ENTITIES.createPickupMesh(exDef);
              const ox = b.x + (Math.random() - 0.5) * 1.6;
              const oz = b.z + 2.2 + (Math.random() - 0.5) * 0.8;
              mesh.position.set(ox, 0, oz);
              G.planetGroup.add(mesh);
              pState.pickups.push({ type: done.id, x: ox, z: oz, mesh });
              window.SFX.pickup();
              if (G._activeModal === 'factory') window.UI.openFactory(G);
            }
          }
        }
      }

      // Dedicated Ammo Factory (per-factory or global Produce Forever + configurable Ammo Ceiling!)
      if (b.type === 'ammo_factory') {
        const autoRec = b.autoRecipe !== undefined ? b.autoRecipe : G.ammoAutoRecipe;
        if (!samePlanetClient && b.queue.length === 0 && autoRec) {
          const autoAm = D.AMMO[autoRec];
          if (autoAm && (!autoAm.requiresUnlock || isUnlocked(autoAm.requiresUnlock))) {
            const cap = G.ammoCeiling?.[autoRec] || 0;
            const inFlight = pState.buildings
              .filter(af => af.type === 'ammo_factory')
              .reduce((sum, af) => sum + af.queue.filter(q => q.id === autoRec).length * autoAm.batch, 0);
            const belowCap = cap <= 0 || ((G.ammo[autoRec] || 0) + inFlight) < cap;
            if (belowCap && canAffordResources(autoAm.cost)) {
              spendResources(autoAm.cost);
              b.queue.push({ id: autoRec, isAmmo: true, remaining: autoAm.craftTime });
            }
          }
        }
        if (b.queue.length > 0) {
          b.queue[0].remaining -= dt;
          if (b.queue[0].remaining <= 0) {
            const done = b.queue.shift();
            const amDef = D.AMMO[done.id];
            if (amDef) {
              if (!samePlanetClient) {
                G.ammo[done.id] = (G.ammo[done.id] || 0) + amDef.batch;
                syncPoolDelta({ ammo: { [done.id]: amDef.batch } });
              }
              G.ammoCraftedTotal = (G.ammoCraftedTotal || 0) + amDef.batch;
              if (G.ammoCraftedTotal >= 250) unlockAchievement('ammo_baron');
              addWorldPopup(b.x, 2.6, b.z, `+${amDef.batch} ${amDef.icon}`, 'ore', 0.9);
              window.UI.toast(`Ammo Factory crafted +${amDef.batch} ${amDef.name}!`, 'success', 'crafting');
              if (G._activeModal === 'ammo_factory') window.UI.openAmmoFactory(G);
            }
          }
        }
      }

      // Research Lab chemical experiments
      if (b.type === 'lab' && b.queue.length > 0) {
        b.queue[0].remaining -= dt;
        if (b.queue[0].remaining <= 0) {
          const done = b.queue.shift();
          if (!samePlanetClient) {
            G.research[done.outputType] = (G.research[done.outputType] || 0) + done.outputAmount;
            syncPoolDelta({ research: { [done.outputType]: done.outputAmount } });
          }
          G.milestones.lab = true;
          unlockAchievement('mad_scientist');
          window.SFX.buy();
          addWorldPopup(b.x, 2.7, b.z, `+${done.outputAmount} 🧪`, 'ore', 1.1);
          window.UI.toast(`Experiment complete: +${done.outputAmount} ${D.RESEARCH_TYPES[done.outputType].name}!`, 'success', 'research');
          if (G._activeModal === 'lab') window.UI.openLab(G);
        }
      }

      // Fuel Refinery (supports both single queue & continuous forever production)
      if (b.type === 'refinery') {
        if (!samePlanetClient && b.queue.length === 0 && G.refineryAutoRecipe) {
          const autoFuel = D.FUELS[G.refineryAutoRecipe];
          if (autoFuel && canAffordResources(autoFuel.cost)) {
            spendResources(autoFuel.cost);
            b.queue.push({ id: G.refineryAutoRecipe, remaining: autoFuel.craftTime, auto: true });
          }
        }
        if (b.queue.length > 0) {
          b.queue[0].remaining -= dt;
          if (b.queue[0].remaining <= 0) {
            const done = b.queue.shift();
            if (!samePlanetClient) {
              G.fuelInventory[done.id] = (G.fuelInventory[done.id] || 0) + 1;
              syncPoolDelta({ fuelInventory: { [done.id]: 1 } });
            }
            addWorldPopup(b.x, 2.6, b.z, `+1 ⛽`, 'ore', 0.9);
            if (!done.auto) window.SFX.pickup();
            window.UI.toast(`Refined 1x ${D.FUELS[done.id].name}!`, 'success', 'crafting');
            if (G._activeModal === 'refinery') window.UI.openRefinery(G);
          }
        }
      }
    });
  }

  function updateExplosives(dt) {
    const pState = currentPlanet();
    for (let i = pState.explosives.length - 1; i >= 0; i--) {
      const ex = pState.explosives[i];
      const def = D.EXPLOSIVES[ex.type];

      if (ex.state === 'armed') {
        const triggered = G.enemies.some(en => Math.hypot(en.x - ex.x, en.z - ex.z) <= def.triggerRadius);
        if (triggered) {
          ex.state = 'counting';
          ex.timer = def.fuseSeconds;
          window.SFX.beep(true);
        }
      } else if (ex.state === 'counting') {
        ex.timer -= dt;
        ex.beepAcc += dt;
        const interval = ex.timer < 1.5 ? 0.22 : 0.65;
        if (ex.beepAcc >= interval) {
          ex.beepAcc = 0;
          window.SFX.beep(ex.timer < 1.5);
        }

        // Implosion net visual snap inward!
        if (def.isImplosionTrap && ex.mesh?.userData?.net) {
          const frac = Math.max(0.08, ex.timer / def.fuseSeconds);
          ex.mesh.userData.net.scale.set(frac, frac, 1);
          // Pull nearby enemies inward as net implodes
          G.enemies.forEach(en => {
            const d = Math.hypot(en.x - ex.x, en.z - ex.z);
            if (d < def.triggerRadius * 1.4 && d > 0.3) {
              en.x += ((ex.x - en.x) / d) * 8 * dt;
              en.z += ((ex.z - en.z) / d) * 8 * dt;
            }
          });
        }

        if (ex.timer <= 0) {
          pState.explosives.splice(i, 1);
          detonateExplosive(pState, ex);
        }
      }
    }
  }

  function updateEnemies(dt) {
    const pState = currentPlanet();
    if (G.flowFieldDirty || !G.flowField) rebuildFlowField(pState);

    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const en = G.enemies[i];
      en.fireCd = Math.max(0, en.fireCd - dt);

      // Check for nearby non-wall buildings or core within direct engagement range
      let tx = 0, tz = 0, targetBuilding = null, targetDist = Math.hypot(en.x, en.z);
      pState.buildings.forEach((b, bIdx) => {
        if (b.type === 'wall') return; // Walls are navigated around via Flow Field unless directly blocking!
        const d = Math.hypot(b.x - en.x, b.z - en.z);
        if (d < 10 && d < targetDist - 2) {
          targetDist = d; tx = b.x; tz = b.z; targetBuilding = { b, bIdx };
        }
      });

      // Use Flow-Field pathfinding toward Core when not directly engaging a close building
      let moveDx, moveDz;
      const useFlow = !targetBuilding && targetDist > Math.max(en.range, 5.5);
      if (useFlow) {
        const flow = getFlowDirection(en.x, en.z);
        if (flow) {
          moveDx = flow.x;
          moveDz = flow.z;
        } else {
          const dCore = Math.hypot(en.x, en.z) || 1;
          moveDx = -en.x / dCore;
          moveDz = -en.z / dCore;
        }
      } else {
        const dx = tx - en.x, dz = tz - en.z;
        const dist = Math.hypot(dx, dz) || 1;
        moveDx = dx / dist;
        moveDz = dz / dist;
      }

      let nx = en.x + moveDx * en.speed * dt;
      let nz = en.z + moveDz * en.speed * dt;

      // Forcefield barrier collision!
      let blockedByShield = null;
      pState.buildings.forEach(b => {
        if (b.type === 'forcefield' && b.shieldHp > 0) {
          const sr = D.BUILDINGS.forcefield.shieldRadius;
          const dShield = Math.hypot(nx - b.x, nz - b.z);
          if (dShield < sr && Math.hypot(en.x - b.x, en.z - b.z) >= sr - 0.8) {
            blockedByShield = b;
          }
        }
      });

      // Wall collision (if sealed off or directly against a wall, attack the wall!)
      let blockingWall = null;
      for (let bIdx = 0; bIdx < pState.buildings.length; bIdx++) {
        const b = pState.buildings[bIdx];
        if (b.type !== 'wall') continue;
        if (Math.abs(nx - b.x) < 2.25 && Math.abs(nz - b.z) < 2.25) {
          blockingWall = { b, bIdx };
          break;
        }
      }

      // Terrain rock collision safety slide
      for (const tb of pState.terrainBlocks) {
        if (Math.hypot(nx - tb.x, nz - tb.z) < tb.radius + 0.65) {
          nx = en.x + (-moveDz) * en.speed * dt;
          nz = en.z + (moveDx) * en.speed * dt;
          break;
        }
      }

      if (blockedByShield) {
        blockedByShield.shieldHp = Math.max(0, blockedByShield.shieldHp - en.damage * dt);
        blockedByShield.shieldCooldown = 4.0;
      } else if (blockingWall) {
        if (en.fireCd <= 0) {
          en.fireCd = 1.05;
          damageBuilding(pState, blockingWall.bIdx, en.damage);
        }
      } else if (targetDist > en.range) {
        en.x = nx; en.z = nz;
      } else {
        if (en.fireCd <= 0) {
          en.fireCd = 1.05;
          if (en.ranged) {
            shootProjectile(en.x, 1.0, en.z, tx, 0.8, tz, en.damage, 0x84cc16, false);
          } else if (targetBuilding) {
            damageBuilding(pState, targetBuilding.bIdx, en.damage);
          } else {
            G.coreHp = Math.max(0, G.coreHp - en.damage);
          }
        }
      }

      en.mesh.position.set(en.x, 0, en.z);
      en.mesh.rotation.y = Math.atan2(moveDx, moveDz);
    }
  }

  function updateProjectiles(dt) {
    const pState = currentPlanet();
    for (let i = G.projectiles.length - 1; i >= 0; i--) {
      const p = G.projectiles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      let hit = p.life <= 0;
      if (p.fromPlayer) {
        for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
          const en = G.enemies[ei];
          const hitRad = D.ENEMIES[en.kind]?.isBoss ? 2.6 : 1.3;
          if (Math.hypot(en.x - p.mesh.position.x, en.z - p.mesh.position.z) < hitRad) {
            if (p.splashRadius > 0) {
              // Swarm Flak burst splash!
              const hx = p.mesh.position.x, hz = p.mesh.position.z;
              const puff = new THREE.Mesh(
                new THREE.SphereGeometry(0.8, 10, 8),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.6 })
              );
              puff.position.set(hx, 0.9, hz);
              G.scene.add(puff);
              G.particles.push({ mesh: puff, kind: 'shockwave', life: 0, maxLife: 0.25, maxScale: p.splashRadius });
              for (let si = G.enemies.length - 1; si >= 0; si--) {
                const sEn = G.enemies[si];
                if (Math.hypot(sEn.x - hx, sEn.z - hz) <= p.splashRadius) {
                  let sdmg = p.damage;
                  const sDef = D.ENEMIES[sEn.kind];
                  if (p.source === 'turret' && sDef?.turretArmor) {
                    sdmg *= (1 - sDef.turretArmor);
                  }
                  damageEnemy(si, sdmg);
                }
              }
            } else {
              let dmg = p.damage;
              const eDef = D.ENEMIES[en.kind];
              if (!(p.source === 'drone' && eDef?.droneBulletImmune)) {
                if (p.source === 'turret' && eDef?.turretArmor) {
                  const effArmor = eDef.turretArmor >= 0.99
                    ? eDef.turretArmor
                    : eDef.turretArmor * (1 - (p.armorPierce || 0));
                  dmg *= (1 - effArmor);
                }
                damageEnemy(ei, dmg);
              }
            }
            hit = true;
            break;
          }
        }
      } else {
        // Enemy plasma bolt hits forcefield, building, drone, or core
        for (const b of pState.buildings) {
          if (b.type === 'forcefield' && b.shieldHp > 0 && Math.hypot(b.x - p.mesh.position.x, b.z - p.mesh.position.z) < D.BUILDINGS.forcefield.shieldRadius) {
            b.shieldHp = Math.max(0, b.shieldHp - p.damage);
            b.shieldCooldown = 4.0;
            hit = true; break;
          }
        }
        if (!hit && Math.hypot(p.mesh.position.x, p.mesh.position.z) < 4.5) {
          G.coreHp = Math.max(0, G.coreHp - p.damage);
          hit = true;
        }
        if (!hit) {
          for (const dr of G.drones) {
            if (Math.hypot(dr.x - p.mesh.position.x, dr.z - p.mesh.position.z) < 1.3) {
              dr.hp = Math.max(5, dr.hp - p.damage);
              hit = true;
              break;
            }
          }
        }
      }

      if (hit) {
        G.scene.remove(p.mesh);
        G.projectiles.splice(i, 1);
      }
    }
  }

  function updateParticlesAndWorldLabels(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const pt = G.particles[i];
      pt.life += dt;
      const t = pt.life / pt.maxLife;
      if (t >= 1) {
        G.scene.remove(pt.mesh);
        G.particles.splice(i, 1);
        continue;
      }
      if (pt.kind === 'shockwave') {
        const s = 0.5 + t * pt.maxScale;
        pt.mesh.scale.set(s, s, s);
        pt.mesh.material.opacity = (1 - t) * 0.72;
      } else {
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 18 * dt;
      }
    }

    for (let i = G.scanPulses.length - 1; i >= 0; i--) {
      const sp = G.scanPulses[i];
      sp.r += 34 * dt;
      sp.mesh.scale.set(sp.r, sp.r, 1);
      sp.mesh.material.opacity = Math.max(0, 0.85 * (1 - sp.r / sp.maxR));
      if (sp.r >= sp.maxR) {
        G.scene.remove(sp.mesh);
        G.scanPulses.splice(i, 1);
      }
    }

    for (let i = G.railBeams.length - 1; i >= 0; i--) {
      const rb = G.railBeams[i];
      rb.life += dt;
      const t = rb.life / rb.maxLife;
      if (t >= 1) {
        G.scene.remove(rb.mesh);
        G.railBeams.splice(i, 1);
      } else {
        rb.outer.material.opacity = (1 - t) * 0.72;
        rb.core.material.opacity = (1 - t) * 0.96;
        rb.outer.scale.set(1 + t * 0.5, 1, 1 + t * 0.5);
      }
    }

    for (let i = G.floatingPopups.length - 1; i >= 0; i--) {
      G.floatingPopups[i].life -= dt;
      G.floatingPopups[i].y += dt * 1.8;
      if (G.floatingPopups[i].life <= 0) G.floatingPopups.splice(i, 1);
    }

    // Render 3D-projected world labels (fuse timers, discovered underground patches, money popups)
    const layer = document.getElementById('world-labels');
    layer.innerHTML = '';
    const project = (wx, wy, wz) => {
      const v = new THREE.Vector3(wx, wy, wz).project(G.camera);
      if (v.z > 1) return null;
      return {
        x: (v.x * 0.5 + 0.5) * window.innerWidth,
        y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      };
    };

    const pState = currentPlanet();
    pState.explosives.forEach(ex => {
      const def = D.EXPLOSIVES[ex.type];
      const pos = project(ex.x, 1.8, ex.z);
      if (!pos) return;
      const el = document.createElement('div');
      if (ex.state === 'counting') {
        el.className = 'world-label fuse';
        el.textContent = `⏱ ${Math.max(0, ex.timer).toFixed(1)}s`;
      } else if (def.isImplosionTrap) {
        el.className = 'world-label trap';
        el.textContent = '🕸️ IMPLOSION TRAP (HAZARD)';
      } else {
        return;
      }
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      layer.appendChild(el);
    });

    const activeDr = G.drones[G.activeDroneIdx];
    const focusX = activeDr ? activeDr.x : 0;
    const focusZ = activeDr ? activeDr.z : 0;

    pState.surfaceNodes.forEach(sn => {
      if (sn.amount <= 0) return;
      if (Math.hypot(sn.x - focusX, sn.z - focusZ) > 95) return;
      const pos = project(sn.x, 1.9, sn.z);
      if (!pos || pos.x < -60 || pos.x > window.innerWidth + 60 || pos.y < -30 || pos.y > window.innerHeight + 30) return;
      const rdef = D.RESOURCES[sn.type];
      const el = document.createElement('div');
      el.className = 'world-label surface-ore';
      el.style.color = rdef.color;
      el.style.borderColor = rdef.color;
      el.textContent = `◆ ${rdef.name} (${sn.amount})`;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      layer.appendChild(el);
    });

    pState.undergroundPatches.forEach(up => {
      if (!up.discovered || up.amount <= 0) return;
      const pos = project(up.x, 2.5, up.z);
      if (!pos) return;
      const el = document.createElement('div');
      el.className = 'world-label ore';
      el.textContent = `⬇ ${D.RESOURCES[up.type].name} (${up.amount})`;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      layer.appendChild(el);
    });

    (pState.dropZones || []).forEach((dz, idx) => {
      const pos = project(dz.x, 2.0, dz.z);
      if (!pos || pos.x < -40 || pos.x > window.innerWidth + 40 || pos.y < -20 || pos.y > window.innerHeight + 20) return;
      const el = document.createElement('div');
      el.className = 'world-label dropzone';
      el.textContent = `🎯 Explosive Zone #${idx + 1}`;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      layer.appendChild(el);
    });

    (pState.trapZones || []).forEach((tz, idx) => {
      const pos = project(tz.x, 2.1, tz.z);
      if (!pos || pos.x < -40 || pos.x > window.innerWidth + 40 || pos.y < -20 || pos.y > window.innerHeight + 20) return;
      const el = document.createElement('div');
      el.className = 'world-label trap';
      el.textContent = `🕸️ Trap Zone #${idx + 1}`;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      layer.appendChild(el);
    });

    // Out-of-ammo turret labels
    pState.buildings.forEach(b => {
      if (!b.outOfAmmo) return;
      const pos = project(b.x, 2.3, b.z);
      if (!pos) return;
      const el = document.createElement('div');
      el.className = 'world-label no-ammo';
      el.textContent = D.BUILDINGS[b.type]?.ammoType === 'positron' ? '⚠ No Positron Cells' : '⚠ No Ammo';
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      layer.appendChild(el);
    });

    // LAN Co-op remote pilot labels (only show peers on the same planet!)
    if (window.MP?.isConnected()) {
      window.MP.getPeerList().forEach(peer => {
        if (peer.planetId && peer.planetId !== G.currentPlanetId) return;
        const pos = project(peer.x, peer.y + 1.2, peer.z);
        if (!pos) return;
        const el = document.createElement('div');
        el.className = 'world-label peer';
        el.textContent = `👤 ${peer.name}`;
        el.style.left = `${pos.x}px`;
        el.style.top = `${pos.y}px`;
        layer.appendChild(el);
      });
    }

    G.floatingPopups.forEach(fp => {
      const pos = project(fp.x, fp.y, fp.z);
      if (!pos) return;
      const el = document.createElement('div');
      el.className = `world-label ${fp.cls}`;
      el.textContent = fp.text;
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      el.style.opacity = Math.min(1, fp.life / fp.maxLife);
      layer.appendChild(el);
    });
  }

  function isPaused() {
    if (window.MP?.isConnected()) return G.manualPaused;
    return G.manualPaused || Boolean(G._activeModal);
  }

  function togglePause(forceState = null, fromRemote = false, remoteName = null) {
    if (G.gameOver || G.transitActive) return;
    const next = forceState !== null ? Boolean(forceState) : !G.manualPaused;
    if (fromRemote && next === G.manualPaused) return;
    G.manualPaused = next;
    if (G.manualPaused) G.keys = {};
    if (fromRemote) {
      window.UI.toast(
        G.manualPaused ? `⏸ ${remoteName || 'Teammate'} paused the game for everyone!` : `▶ ${remoteName || 'Teammate'} resumed the game!`,
        'warn'
      );
    } else if (window.MP?.isConnected()) {
      window.MP.sendPauseState(G.manualPaused);
    }
    window.UI.updateHUD(G);
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, G.clock.getDelta());
    if (G.gameOver || G.transitActive || isPaused()) {
      G.renderer.render(G.scene, G.camera);
      return;
    }

    // Rotate mothership warp ring & rifts
    if (G.mothershipMesh?.userData?.warpRing) {
      G.mothershipMesh.userData.warpRing.rotation.z += dt * 0.9;
    }
    currentPlanet().rifts.forEach(r => { if (r.orb) r.orb.rotation.y += dt * 1.4; });
    (currentPlanet().dropZones || []).forEach(dz => { if (dz.mesh?.userData?.beacon) dz.mesh.userData.beacon.rotation.y += dt * 2.2; });
    (currentPlanet().trapZones || []).forEach(tz => { if (tz.mesh?.userData?.beacon) tz.mesh.userData.beacon.rotation.y += dt * 2.6; });

    // Wave director
    if (!G.waveActive) {
      G.waveTimer -= dt;
      if (G.waveTimer <= 0) startWave();
    } else {
      if (G.waveSpawnRemaining > 0) {
        G.waveSpawnTimer -= dt;
        if (G.waveSpawnTimer <= 0) {
          spawnEnemy();
          G.waveSpawnRemaining--;
          G.waveSpawnTimer = Math.max(0.45, 1.35 - G.wave * 0.06);
        }
      } else if (G.enemies.length === 0) {
        const clearedWave = G.wave;
        G.waveActive = false;
        G.wave++;
        G.waveTimer = 24;
        G.milestones.wave = true;
        const waveBonus = 40 + G.wave * 10;
        if (!isClientOnSamePlanetAsHost()) {
          G.money += waveBonus;
          syncPoolDelta({ money: waveBonus });
        }
        if (G.money >= 5000) unlockAchievement('millionaire');
        window.UI.toast(`Wave cleared! Bonus +$${waveBonus}`, 'success', 'waves');
        if (clearedWave >= 5) unlockAchievement('wave_5');
        if (clearedWave >= 10) unlockAchievement('wave_10');
        if (clearedWave >= 20) unlockAchievement('wave_20');
        announceBossWarning(G.wave);
        triggerAutosave();
      }
    }

    updateDrones(dt);
    updateBuildings(dt);
    updateExplosives(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updateParticlesAndWorldLabels(dt);
    if (window.MP) window.MP.tick(dt, G);

    // Manual mining hold [C] & mining laser beam decay
    if (G.mineBeamTimer > 0) {
      G.mineBeamTimer -= dt;
      if (G.mineBeamTimer <= 0 && G.mineBeam) {
        G.scene.remove(G.mineBeam);
        G.mineBeam = null;
      }
    }
    if (G.keys[G.keybinds.mine] || G.touchMining) {
      G.mineHoldTimer -= dt;
      if (G.mineHoldTimer <= 0) {
        manualMineIronOrCopper(null, 2, true);
        G.mineHoldTimer = 0.28;
      }
    }

    // Update ghost placement / drop zone / trap zone / dismantle target preview
    if (G.trapZoneMode && G.trapZonePreview) {
      const hit = getGroundHit();
      if (hit) {
        G.trapZonePreview.position.set(snapCoord(hit.x), 0, snapCoord(hit.z));
        G.trapZonePreview.visible = true;
      } else {
        G.trapZonePreview.visible = false;
      }
    } else if (G.dropZoneMode && G.dropZonePreview) {
      const hit = getGroundHit();
      if (hit) {
        G.dropZonePreview.position.set(snapCoord(hit.x), 0, snapCoord(hit.z));
        G.dropZonePreview.visible = true;
      } else {
        G.dropZonePreview.visible = false;
      }
    } else if (G.dismantleMode && G.dismantleRing) {
      const hit = getGroundHit();
      const found = hit ? findBuildingAt(hit.x, hit.z, 4.2) : null;
      if (found) {
        G.dismantleRing.position.set(found.b.x, 0.14, found.b.z);
        G.dismantleRing.visible = true;
      } else {
        G.dismantleRing.visible = false;
      }
    } else if (G.buildMode && G.ghostMesh) {
      const hit = getGroundHit();
      if (hit) {
        const def = D.BUILDINGS[G.buildMode];
        const gx = def?.mustBeNearNode ? hit.x : snapCoord(hit.x);
        const gz = def?.mustBeNearNode ? hit.z : snapCoord(hit.z);
        G.ghostMesh.position.set(gx, 0, gz);
      }
    }

    // Camera follow active drone
    const dr = G.drones[G.activeDroneIdx];
    if (dr) {
      const cx = dr.x + Math.sin(G.camYaw) * Math.cos(G.camPitch) * G.camDist;
      const cy = dr.y + Math.sin(G.camPitch) * G.camDist;
      const cz = dr.z + Math.cos(G.camYaw) * Math.cos(G.camPitch) * G.camDist;
      const shake = G.screenShake > 0 ? (Math.random() - 0.5) * G.screenShake * 1.5 : 0;
      G.screenShake = Math.max(0, G.screenShake - dt * 1.5);
      G.camera.position.set(cx + shake, cy + shake, cz);
      G.camera.lookAt(dr.x, dr.y, dr.z);
    }

    // Sync Core HP & Wave to current planet & check if Core fell
    const curPState = currentPlanet();
    if (curPState) {
      curPState.coreHp = G.coreHp;
      curPState.wave = G.wave;
      curPState.waveTimer = G.waveTimer;
    }
    if (G.coreHp <= 0) {
      const fallenName = currentPlanetDef().name;
      if (curPState) {
        curPState.coreHp = 0;
        curPState.coreDestroyed = true;
      }
      // Check if player still has an active Command Core on another planet!
      const survivingCore = Object.values(G.planets).find(
        p => p.planetId !== G.currentPlanetId && p.visited && !p.coreDestroyed && (p.coreHp ?? 1000) > 0
      );
      if (survivingCore) {
        evacuateToPlanet(survivingCore.planetId, fallenName);
      } else {
        G.gameOver = true;
        document.getElementById('gameover-desc').textContent = `Your last Command Core fell on Wave ${G.wave} on ${fallenName}.`;
        document.getElementById('gameover-overlay').classList.remove('hidden');
      }
    }

    G.hudTimer += dt;
    if (G.hudTimer >= 0.14) {
      G.hudTimer = 0;
      window.UI.updateHUD(G);
    }

    G.autosaveTimer -= dt;
    if (G.autosaveTimer <= 0) {
      G.autosaveTimer = 45;
      triggerAutosave();
    }

    G.renderer.render(G.scene, G.camera);
  }

  function evacuateToPlanet(targetId, fallenName) {
    const tgtP = D.PLANETS.find(p => p.id === targetId);
    if (!tgtP) return;
    window.UI.closeModal();
    G.transitActive = true;
    G.keys = {};
    G.touchMove = { x: 0, z: 0 };
    G.touchAlt = 0;
    G.touchMining = false;
    window.SFX.explode(true);

    const ov = document.getElementById('transit-overlay');
    const bar = document.getElementById('transit-bar');
    document.getElementById('transit-mode-label').textContent = '⚠️ CORE LOST — EMERGENCY EVACUATION';
    document.getElementById('transit-dest-label').textContent = `Retreating to ${tgtP.name}...`;
    document.getElementById('transit-sub-label').textContent =
      `Your Command Core on ${fallenName} fell, but your surviving Core on ${tgtP.name} keeps the campaign alive!`;
    ov.classList.remove('hidden');

    const dur = 2100;
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      bar.style.width = `${t * 100}%`;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        loadPlanet(targetId);
        G.transitActive = false;
        ov.classList.add('hidden');
        window.UI.toast(`Evacuated to ${tgtP.name}! Defend your surviving Command Core!`, 'warn');
        window.UI.updateHUD(G);
        triggerAutosave();
      }
    };
    requestAnimationFrame(step);
  }

  function setTouchControls(enabled) {
    G.touchEnabled = !!enabled;
    const el = document.getElementById('touch-controls');
    if (el) el.classList.toggle('hidden', !G.touchEnabled);
    if (!G.touchEnabled) {
      G.touchMove = { x: 0, z: 0 };
      G.touchAlt = 0;
      G.touchMining = false;
    }
    window.UI.updateHUD(G);
  }

  function spawnRemoteLaser(sx, sy, sz, tx, tz, planetId = null) {
    if (planetId && planetId !== G.currentPlanetId) return;
    window.SFX.laser();
    shootProjectile(sx, sy, sz, tx, 0.8, tz, 14, 0x22d3ee, true, 'drone');
  }

  function spawnRemoteExplosive(expType, x, z, planetId = null) {
    const def = D.EXPLOSIVES[expType];
    if (!def) return;
    const pState = (planetId && G.planets[planetId]) ? G.planets[planetId] : currentPlanet();
    const onThisPlanet = pState === currentPlanet();
    let mesh = null;
    if (onThisPlanet) {
      mesh = window.ENTITIES.createExplosiveMesh(def);
      mesh.position.set(x, 0, z);
      G.planetGroup.add(mesh);
      window.SFX.build();
    }
    pState.explosives.push({
      id: `ex_mp_${Date.now()}_${Math.random()}`,
      type: expType, x, z,
      state: def.autoArmOnDrop ? 'counting' : 'armed',
      timer: def.fuseSeconds, beepAcc: 0, mesh,
    });
  }

  function placeRemoteBuilding(bType, x, z, planetId = null) {
    const pState = (planetId && G.planets[planetId]) ? G.planets[planetId] : currentPlanet();
    placeBuildingInternal(pState, bType, x, z, true);
  }

  function dismantleRemoteBuilding(x, z, planetId = null) {
    const pState = (planetId && G.planets[planetId]) ? G.planets[planetId] : currentPlanet();
    let best = null, bestIdx = -1, bestD = 3.5;
    pState.buildings.forEach((b, idx) => {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bestD) { bestD = d; best = b; bestIdx = idx; }
    });
    if (!best) return;
    if (best.mesh && pState === currentPlanet()) G.planetGroup.remove(best.mesh);
    pState.buildings.splice(bestIdx, 1);
    if (pState === currentPlanet()) G.flowFieldDirty = true;
  }

  function applyRemoteNodeMine(msg) {
    const pState = (msg.planetId && G.planets[msg.planetId]) ? G.planets[msg.planetId] : currentPlanet();
    if (!pState || !msg.nodeId) return;
    const pool = msg.kind === 'underground' ? pState.undergroundPatches : pState.surfaceNodes;
    const node = (pool || []).find(n => n.id === msg.nodeId);
    if (!node) return;
    const delta = Math.max(0, Number(msg.amount) || 0);
    node.amount = Math.max(0, node.amount - delta);
    if (node.mesh) {
      node.mesh.visible = msg.kind === 'underground'
        ? Boolean(node.discovered && node.amount > 0)
        : node.amount > 0;
    }
  }

  function applyRemoteNodeDiscover(msg) {
    const pState = (msg.planetId && G.planets[msg.planetId]) ? G.planets[msg.planetId] : currentPlanet();
    if (!pState || !Array.isArray(msg.patchIds)) return;
    const idSet = new Set(msg.patchIds);
    (pState.undergroundPatches || []).forEach(u => {
      if (idSet.has(u.id)) {
        u.discovered = true;
        if (u.mesh) u.mesh.visible = u.amount > 0;
      }
    });
  }

  function getFullSyncPayload() {
    const snap = window.SAVES.serializeGame(G, 'lan-sync');
    snap.manualPaused = !!G.manualPaused;
    return snap;
  }

  function applyFullSyncPayload(snap, forceSwitchPlanet = false) {
    if (!snap || !snap.planets) return;
    // Preserve client's own local active drone position/fuel/cargo (and planet if they intentionally traveled elsewhere!)
    const prevPlanetId = G.currentPlanetId;
    const myDr = G.drones[G.activeDroneIdx];
    const keepDr = myDr ? { x: myDr.x, y: myDr.y, z: myDr.z, fuel: myDr.fuel, maxFuel: myDr.maxFuel, fuelType: myDr.fuelType, cargo: [...myDr.cargo], hp: myDr.hp } : null;

    const targetSnap = (!forceSwitchPlanet && prevPlanetId && snap.planets[prevPlanetId])
      ? { ...snap, currentPlanetId: prevPlanetId }
      : snap;
    const stayingOnSamePlanet = (targetSnap.currentPlanetId === prevPlanetId);

    applySaveData(targetSnap);
    G.manualPaused = !!snap.manualPaused;

    // If staying on a different planet than the Host, don't import the Host's planet enemies onto our planet!
    if (targetSnap.currentPlanetId !== snap.currentPlanetId) {
      G.enemies.forEach(e => e.mesh && G.scene.remove(e.mesh));
      G.enemies = [];
    }

    if (stayingOnSamePlanet && keepDr && G.drones[G.activeDroneIdx]) {
      const dr = G.drones[G.activeDroneIdx];
      dr.x = keepDr.x; dr.y = keepDr.y; dr.z = keepDr.z;
      dr.fuel = keepDr.fuel; dr.maxFuel = keepDr.maxFuel; dr.fuelType = keepDr.fuelType;
      dr.cargo = keepDr.cargo; dr.hp = keepDr.hp;
      if (dr.mesh) dr.mesh.position.set(dr.x, dr.y, dr.z);
    }
    if (forceSwitchPlanet) {
      window.UI.toast('🔄 Synchronized full world state with LAN Host!', 'success', 'multiplayer');
    }
    window.UI.updateHUD(G);
  }

  let _autoSyncCd = 0;
  function applyLightSync(msg) {
    // Shared global resource / economy / unlock pool (always synced across all planets!)
    if (msg.resources) Object.assign(G.resources, msg.resources);
    if (msg.research) Object.assign(G.research, msg.research);
    if (msg.ammo && G.ammo) Object.assign(G.ammo, msg.ammo);
    if (msg.ammoCeiling && G.ammoCeiling) Object.assign(G.ammoCeiling, msg.ammoCeiling);
    if (msg.fuelInventory && G.fuelInventory) Object.assign(G.fuelInventory, msg.fuelInventory);
    if (typeof msg.warpDriveCells === 'number') G.warpDriveCells = msg.warpDriveCells;
    if (msg.unlocks) Object.assign(G.unlocks, msg.unlocks);
    if (typeof msg.money === 'number') G.money = msg.money;
    if (typeof msg.manualPaused === 'boolean' && msg.manualPaused !== G.manualPaused) {
      G.manualPaused = msg.manualPaused;
    }

    // Planet-specific combat/wave/building sync ONLY applies when on the SAME planet as the Host!
    if (msg.currentPlanetId && msg.currentPlanetId !== G.currentPlanetId) {
      return;
    }

    if (typeof msg.coreHp === 'number') G.coreHp = msg.coreHp;
    if (typeof msg.wave === 'number') G.wave = msg.wave;
    if (typeof msg.waveTimer === 'number') G.waveTimer = msg.waveTimer;
    if (typeof msg.waveActive === 'boolean') G.waveActive = msg.waveActive;

    // Auto-detect building count mismatch on the same planet -> trigger non-disruptive full sync
    const now = performance.now();
    const localBuildings = currentPlanet()?.buildings?.length || 0;
    const mismatch = (typeof msg.buildingCount === 'number' && msg.buildingCount !== localBuildings);
    if (mismatch && now > _autoSyncCd) {
      _autoSyncCd = now + 2500;
      window.MP?.requestFullSync(G, false);
    }

    // Sync surface & underground ore node amounts + discovery from Host (so all clients agree when spots run out!)
    const curP = currentPlanet();
    if (curP && Array.isArray(msg.surfaceNodes)) {
      const sMap = new Map(msg.surfaceNodes.map(n => [n.id, n.amount]));
      curP.surfaceNodes.forEach(sn => {
        if (sMap.has(sn.id)) {
          sn.amount = sMap.get(sn.id);
          if (sn.mesh) sn.mesh.visible = sn.amount > 0;
        }
      });
    }
    if (curP && Array.isArray(msg.undergroundPatches)) {
      const uMap = new Map(msg.undergroundPatches.map(u => [u.id, u]));
      curP.undergroundPatches.forEach(up => {
        const rem = uMap.get(up.id);
        if (rem) {
          up.amount = rem.amount;
          up.discovered = !!rem.discovered;
          if (up.mesh) up.mesh.visible = Boolean(up.discovered && up.amount > 0);
        }
      });
    }

    // Sync live enemies smoothly from Host (only on matching planet)
    if (Array.isArray(msg.enemies)) {
      const hostMap = new Map(msg.enemies.map(e => [e.id, e]));
      for (let i = G.enemies.length - 1; i >= 0; i--) {
        const localE = G.enemies[i];
        const remoteE = hostMap.get(localE.id);
        if (!remoteE) {
          if (localE.mesh) G.scene.remove(localE.mesh);
          G.enemies.splice(i, 1);
        } else {
          localE.x = remoteE.x;
          localE.z = remoteE.z;
          localE.hp = remoteE.hp;
          localE.maxHp = remoteE.maxHp;
          if (localE.mesh) localE.mesh.position.set(localE.x, 0, localE.z);
          hostMap.delete(localE.id);
        }
      }
      hostMap.forEach(remoteE => {
        const def = D.ENEMIES[remoteE.kind] || D.ENEMIES.swarmer;
        const mesh = window.ENTITIES.createEnemyMesh(def);
        mesh.position.set(remoteE.x, 0, remoteE.z);
        G.scene.add(mesh);
        G.enemies.push({ ...remoteE, fireCd: 0, mesh });
      });
    }
  }

  function handlePrimaryActionAt(clientX, clientY) {
    if (isPaused()) return;
    G.mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    G.mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    const hit = getGroundHit();
    if (!hit) return;
    if (G.trapZoneMode) {
      toggleTrapZoneAt(hit.x, hit.z);
    } else if (G.dropZoneMode) {
      toggleDropZoneAt(hit.x, hit.z);
    } else if (G.dismantleMode) {
      if (dismantleBuildingAt(hit.x, hit.z)) {
        if (!G.keys['ShiftLeft']) setDismantleMode(false);
      }
    } else if (G.buildMode) {
      const bType = G.buildMode;
      if (placeBuildingInternal(currentPlanet(), bType, hit.x, hit.z, false)) {
        const lastB = currentPlanet().buildings[currentPlanet().buildings.length - 1];
        if (lastB) window.MP?.sendAction('place_building', { bType, x: lastB.x, z: lastB.z, planetId: G.currentPlanetId });
        if (!G.keys['ShiftLeft']) setBuildMode(null);
      }
    } else {
      const clickedNode = currentPlanet().surfaceNodes.find(
        n => n.amount > 0 && (n.type === 'iron' || n.type === 'copper') && Math.hypot(n.x - hit.x, n.z - hit.z) < 3.4
      );
      if (clickedNode) {
        manualMineIronOrCopper(clickedNode, 4, false);
      } else {
        const dr = G.drones[G.activeDroneIdx];
        if (dr && dr.fireCd <= 0) {
          dr.fireCd = 0.28;
          window.SFX.laser();
          shootProjectile(dr.x, dr.y, dr.z, hit.x, 0.8, hit.z, 14, 0x38bdf8, true, 'drone');
          window.MP?.sendAction('laser', { sx: dr.x, sy: dr.y, sz: dr.z, tx: hit.x, tz: hit.z, planetId: G.currentPlanetId });
        }
      }
    }
  }

  function bindEvents() {
    const dom = G.renderer.domElement;

    window.addEventListener('keydown', e => {
      if (G._rebindingAction) {
        e.preventDefault();
        if (e.code === 'Escape') {
          G._rebindingAction = null;
          window.UI.openControls(G);
          return;
        }
        rebindKey(G._rebindingAction, e.code);
        G._rebindingAction = null;
        window.UI.openControls(G);
        return;
      }

      if (e.code === 'Escape') {
        if (window.UI?.isInGameChatOpen?.()) { window.UI.closeInGameChat(); return; }
        if (G._activeModal) window.UI.closeModal();
        else if (G.manualPaused) togglePause(false);
        else if (G.trapZoneMode) setTrapZoneMode(false);
        else if (G.dropZoneMode) setDropZoneMode(false);
        else if (G.dismantleMode) setDismantleMode(false);
        else if (G.buildMode) setBuildMode(null);
        return;
      }

      // Ignore gameplay hotkeys while typing in any input/textarea/select (including in-game chat!)
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (G._activeModal) return;

      // Press Enter in-game to open the floating chat input bar without pausing or leaving the game!
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) {
        e.preventDefault();
        G.keys = {};
        window.UI?.openInGameChat?.();
        return;
      }

      const kb = G.keybinds;
      if (e.code === kb.pause) {
        togglePause();
        return;
      }
      if (G.manualPaused) return;

      G.keys[e.code] = true;
      if (e.code === kb.scan) triggerScan();
      if (e.code === kb.mine && !e.repeat) {
        manualMineIronOrCopper(null, 3, false);
        G.mineHoldTimer = 0.30;
      }
      if (e.code === kb.dropZone && !e.repeat) setDropZoneMode(!G.dropZoneMode);
      if (e.code === kb.trapZone && !e.repeat) setTrapZoneMode(!G.trapZoneMode);
      if (e.code === kb.toggleGrid && !e.repeat) toggleSnapToGrid();
      if (e.code === kb.dismantle && !e.repeat) setDismantleMode(!G.dismantleMode);
      if (e.code === kb.pickup) pickupNearbyExplosive(G.drones[G.activeDroneIdx]);
      if (e.code === kb.drop) deployExplosive(G.drones[G.activeDroneIdx], 0);
      if (e.code === kb.store) window.UI.openStore(G);
      if (e.code === kb.factory) window.UI.openFactory(G);
      if (e.code === kb.ammoFactory) window.UI.openAmmoFactory(G);
      if (e.code === kb.lab) window.UI.openLab(G);
      if (e.code === kb.refinery) window.UI.openRefinery(G);
      if (e.code === kb.starmap) window.UI.openStarMap(G);
      if (e.code === kb.saves) window.UI.openSaves(G);
      if (e.code === kb.nextWave) startWave();
      if (e.code === kb.switchDrone) { e.preventDefault(); switchDrone((G.activeDroneIdx + 1) % G.drones.length); }

      const hotbarKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
      const slotIdx = hotbarKeys.indexOf(e.key);
      if (slotIdx >= 0) {
        const order = ['turret', 'flak_turret', 'sniper_turret', 'railgun_turret', 'wall', 'surface_drill', 'underground_drill', 'forcefield', 'healer', 'building_healer', 'factory', 'lab'];
        const bk = order[slotIdx];
        const b = D.BUILDINGS[bk];
        if (b.requiresUnlock && !isUnlocked(b.requiresUnlock)) {
          window.UI.toast(`Unlock ${b.name} in the Store [B] first!`, 'warn');
        } else {
          setBuildMode(G.buildMode === bk ? null : bk);
        }
      }
    });

    window.addEventListener('keyup', e => { G.keys[e.code] = false; });

    dom.addEventListener('contextmenu', e => e.preventDefault());
    dom.addEventListener('mousedown', e => {
      if (e.button === 2) {
        G.draggingCam = true;
        G.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.button === 0) {
        handlePrimaryActionAt(e.clientX, e.clientY);
      }
    });

    // Touchscreen canvas gestures (1-finger drag = orbit, 1-finger tap = click/build/fire, 2-finger pinch = zoom)
    let touchState = null;
    dom.addEventListener('touchstart', e => {
      e.preventDefault();
      if (!G.touchEnabled) setTouchControls(true);
      if (e.touches.length === 1) {
        const t = e.touches[0];
        touchState = { mode: 'single', startX: t.clientX, startY: t.clientY, lastX: t.clientX, lastY: t.clientY, moved: false };
      } else if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        touchState = { mode: 'pinch', lastDist: d };
      }
    }, { passive: false });

    dom.addEventListener('touchmove', e => {
      e.preventDefault();
      if (!touchState) return;
      if (e.touches.length === 1 && touchState.mode === 'single') {
        const t = e.touches[0];
        const dx = t.clientX - touchState.lastX;
        const dy = t.clientY - touchState.lastY;
        if (Math.hypot(t.clientX - touchState.startX, t.clientY - touchState.startY) > 12) touchState.moved = true;
        touchState.lastX = t.clientX;
        touchState.lastY = t.clientY;
        G.camYaw -= dx * 0.0065;
        G.camPitch = Math.max(0.28, Math.min(1.35, G.camPitch + dy * 0.0055));
        G.mouseNDC.x = (t.clientX / window.innerWidth) * 2 - 1;
        G.mouseNDC.y = -(t.clientY / window.innerHeight) * 2 + 1;
      } else if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (touchState.mode === 'pinch') {
          G.camDist = Math.max(14, Math.min(95, G.camDist - (d - touchState.lastDist) * 0.14));
        }
        touchState = { mode: 'pinch', lastDist: d };
      }
    }, { passive: false });

    dom.addEventListener('touchend', e => {
      if (touchState && touchState.mode === 'single' && !touchState.moved && e.touches.length === 0) {
        handlePrimaryActionAt(touchState.startX, touchState.startY);
      }
      if (e.touches.length === 0) touchState = null;
    });
    dom.addEventListener('touchcancel', () => { touchState = null; });

    // On-screen Virtual Joystick
    const joyBase = document.getElementById('touch-joystick-base');
    const joyKnob = document.getElementById('touch-joystick-knob');
    if (joyBase && joyKnob) {
      let joyTouchId = null;
      const maxR = 40;
      const updateJoy = (clientX, clientY) => {
        const rect = joyBase.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        G.touchMove.x = dx / maxR;
        G.touchMove.z = dy / maxR;
      };
      const resetJoy = () => {
        joyTouchId = null;
        joyKnob.style.transform = 'translate(0px, 0px)';
        G.touchMove.x = 0;
        G.touchMove.z = 0;
      };
      joyBase.addEventListener('touchstart', e => {
        e.preventDefault();
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateJoy(t.clientX, t.clientY);
      }, { passive: false });
      joyBase.addEventListener('touchmove', e => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
        }
      }, { passive: false });
      joyBase.addEventListener('touchend', e => {
        for (const t of e.changedTouches) if (t.identifier === joyTouchId) resetJoy();
      });
      joyBase.addEventListener('touchcancel', resetJoy);
    }

    // Touch action pad buttons
    const bindHold = (id, onStart, onEnd) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', e => { e.preventDefault(); onStart(); }, { passive: false });
      el.addEventListener('touchend', e => { e.preventDefault(); onEnd(); }, { passive: false });
      el.addEventListener('touchcancel', onEnd);
      el.addEventListener('mousedown', onStart);
      el.addEventListener('mouseup', onEnd);
      el.addEventListener('mouseleave', onEnd);
    };
    bindHold('touch-alt-up', () => { G.touchAlt = 1; }, () => { if (G.touchAlt > 0) G.touchAlt = 0; });
    bindHold('touch-alt-down', () => { G.touchAlt = -1; }, () => { if (G.touchAlt < 0) G.touchAlt = 0; });
    bindHold('touch-mine', () => { G.touchMining = true; manualMineIronOrCopper(null, 3, false); G.mineHoldTimer = 0.28; }, () => { G.touchMining = false; });

    const bindTap = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', e => { e.preventDefault(); fn(); }, { passive: false });
      el.addEventListener('click', fn);
    };
    bindTap('touch-drop', () => deployExplosive(G.drones[G.activeDroneIdx], 0));
    bindTap('touch-pickup', () => pickupNearbyExplosive(G.drones[G.activeDroneIdx]));
    bindTap('touch-scan', triggerScan);

    window.addEventListener('mousemove', e => {
      G.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      G.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
      if (G.draggingCam) {
        const dx = e.clientX - G.lastMouse.x;
        const dy = e.clientY - G.lastMouse.y;
        G.lastMouse = { x: e.clientX, y: e.clientY };
        G.camYaw -= dx * 0.006;
        G.camPitch = Math.max(0.28, Math.min(1.35, G.camPitch + dy * 0.005));
      }
    });

    window.addEventListener('mouseup', () => { G.draggingCam = false; });
    dom.addEventListener('wheel', e => {
      G.camDist = Math.max(14, Math.min(95, G.camDist + e.deltaY * 0.035));
    }, { passive: true });

    // UI Buttons
    document.getElementById('btn-open-store').onclick = () => window.UI.openStore(G);
    document.getElementById('btn-open-factory').onclick = () => window.UI.openFactory(G);
    document.getElementById('btn-open-ammo-factory').onclick = () => window.UI.openAmmoFactory(G);
    document.getElementById('btn-open-lab').onclick = () => window.UI.openLab(G);
    document.getElementById('btn-open-refinery').onclick = () => window.UI.openRefinery(G);
    document.getElementById('btn-open-starmap').onclick = () => window.UI.openStarMap(G);
    document.getElementById('btn-open-starmap-2').onclick = () => window.UI.openStarMap(G);
    document.getElementById('btn-open-lan').onclick = () => window.UI.openLAN(G);
    document.getElementById('btn-open-saves').onclick = () => window.UI.openSaves(G);
    document.getElementById('btn-close-modal').onclick = () => window.UI.closeModal();
    document.getElementById('btn-pause').onclick = () => togglePause();
    document.getElementById('btn-sync').onclick = () => window.MP.requestFullSync(G, true);
    document.getElementById('btn-sandbox').onclick = () => toggleSandboxMode();
    document.getElementById('btn-achievements').onclick = () => window.UI.openAchievements(G);
    document.getElementById('btn-controls').onclick = () => window.UI.openControls(G);
    document.getElementById('btn-touch-toggle').onclick = () => setTouchControls(!G.touchEnabled);
    document.getElementById('btn-pause-controls').onclick = () => window.UI.openControls(G);
    document.getElementById('btn-resume-game').onclick = () => togglePause(false);
    document.getElementById('btn-help').onclick = () => window.UI.openHelp();
    document.getElementById('btn-next-wave').onclick = startWave;
    document.getElementById('btn-scan').onclick = triggerScan;
    document.getElementById('btn-drop-exp').onclick = () => deployExplosive(G.drones[G.activeDroneIdx], 0);
    document.getElementById('btn-pickup-exp').onclick = () => pickupNearbyExplosive(G.drones[G.activeDroneIdx]);
    document.getElementById('btn-switch-drone').onclick = () => switchDrone((G.activeDroneIdx + 1) % G.drones.length);
    document.getElementById('btn-manual-mine').onclick = () => manualMineIronOrCopper(null, 4, false);
    document.getElementById('btn-dismantle').onclick = () => setDismantleMode(!G.dismantleMode);
    document.getElementById('btn-drop-zone').onclick = () => setDropZoneMode(!G.dropZoneMode);
    document.getElementById('btn-trap-zone').onclick = () => setTrapZoneMode(!G.trapZoneMode);
    document.getElementById('btn-toggle-grid').onclick = () => toggleSnapToGrid();
    document.getElementById('btn-clear-dropzones').onclick = () => {
      if (G.trapZoneMode) clearAllTrapZones();
      else clearAllDropZones();
    };
    document.getElementById('btn-refuel-now').onclick = refuelDroneManually;
    document.getElementById('btn-cancel-build').onclick = () => { setBuildMode(null); setDismantleMode(false); setDropZoneMode(false); setTrapZoneMode(false); };
    document.getElementById('btn-restart-game').onclick = startNewCampaign;

    window.addEventListener('beforeunload', () => triggerAutosave());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') triggerAutosave();
    });

    // Start background music on first user gesture
    const startAudioOnce = () => {
      window.SFX.startMusic();
      window.removeEventListener('pointerdown', startAudioOnce);
      window.removeEventListener('keydown', startAudioOnce);
    };
    window.addEventListener('pointerdown', startAudioOnce);
    window.addEventListener('keydown', startAudioOnce);

    document.getElementById('btn-notifs').onclick = () => {
      window.UI.toggleNotifications();
    };
    window.UI.syncNotifButton();

    document.getElementById('btn-music').onclick = e => {
      const on = window.SFX.toggleMusic();
      e.target.classList.toggle('accent', on);
      e.target.style.opacity = on ? '1' : '0.5';
    };

    document.getElementById('btn-mute').onclick = e => {
      const m = window.SFX.toggleMute();
      e.target.textContent = m ? '🔇' : '🔊';
    };

    document.getElementById('btn-emergency-tow').onclick = () => {
      const d = G.drones[G.activeDroneIdx];
      d.x = 4; d.z = 4;
      window.UI.toast('Emergency tow returned drone to Mothership. Refine/load Fuel to move!', 'warn');
    };
  }

  function rebindKey(action, code) {
    if (!(action in DEFAULT_KEYBINDS)) return;
    G.keybinds[action] = code;
    saveKeybinds(G.keybinds);
    window.SFX.pickup();
    window.UI.toast(`Rebound control to ${code.replace(/^Key/, '')}`, 'success');
  }

  function resetKeybinds() {
    G.keybinds = { ...DEFAULT_KEYBINDS };
    G._rebindingAction = null;
    saveKeybinds(G.keybinds);
    window.SFX.pickup();
    window.UI.toast('Controls reset to defaults!', 'info');
  }

  function switchDrone(idx) {
    if (idx >= 0 && idx < G.drones.length) {
      G.activeDroneIdx = idx;
      window.SFX.pickup();
      window.UI.updateHUD(G);
    }
  }

  function start() {
    initThree();
    // Generate procedural planets (seed based on current date so same session = same planets)
    G.galaxySeed = Math.floor(Date.now() / 86400000); // changes daily
    D.generateProceduralPlanets(G.galaxySeed);
    D.PLANETS.forEach((p, idx) => {
      G.planets[p.id] = window.WORLD.createPlanetState(p, idx);
    });
    spawnDrone('player', 5, 5);
    loadPlanet('terra');
    bindEvents();
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) setTouchControls(true);

    const auto = window.SAVES.loadAutosave();
    if (auto) {
      applySaveData(auto);
      window.UI.toast(`💾 Restored Autosave (${auto.planetName || auto.currentPlanetId} — Wave ${auto.wave}). Press [K] for Saves / New Campaign.`, 'info');
    } else {
      window.UI.updateHUD(G);
      const procCount = D.PLANETS.filter(p => p.procedural).length;
      window.UI.toast(`Welcome Commander! ${D.PLANETS.length} planets discovered (${procCount} uncharted). Press [V] to scan ore & [F] to craft explosives!`, 'success');
    }
    animate();
  }

  return Object.assign(G, {
    start,
    isPaused,
    togglePause,
    isUnlocked,
    toggleSandboxMode,
    unlockAchievement,
    currentPlanet,
    getBuildingsOfType,
    canAffordResources,
    setBuildMode,
    setDismantleMode,
    setDropZoneMode,
    setTrapZoneMode,
    setTouchControls,
    toggleSnapToGrid,
    clearAllDropZones,
    clearAllTrapZones,
    manualMineIronOrCopper,
    rebindKey,
    resetKeybinds,
    switchDrone,
    dropExplosiveAtIndex: idx => deployExplosive(G.drones[G.activeDroneIdx], idx),
    buyStoreItem,
    setFactoryAutoRecipe,
    craftSingleExplosive,
    craftAmmo,
    setAmmoAutoRecipe,
    setAmmoCeiling,
    setRefineryAutoRecipe,
    queueExplosive,
    startWave,
    spawnRemoteLaser,
    spawnRemoteExplosive,
    placeRemoteBuilding,
    dismantleRemoteBuilding,
    applyRemotePoolDelta,
    applyRemoteNodeMine,
    applyRemoteNodeDiscover,
    getFullSyncPayload,
    applyFullSyncPayload,
    applyLightSync,
    queueExperiment,
    queueFuel,
    loadWarpCell,
    travelToPlanet,
    applySaveData,
    triggerAutosave,
    startNewCampaign,
  });
})();

window.addEventListener('DOMContentLoaded', () => window.GAME.start());
