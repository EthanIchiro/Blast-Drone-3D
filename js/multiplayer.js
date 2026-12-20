window.MP = (() => {
  const PEER_COLORS = [0x22d3ee, 0xf59e0b, 0x34d399, 0xf472b6, 0xa78bfa, 0xfb7185];
  const myId = 'p_' + Math.random().toString(36).slice(2, 9);

  const state = {
    role: null, // 'host' | 'client' | null
    transport: null, // 'ws' | 'local'
    playerName: 'Commander',
    serverName: 'Blast Drone LAN Room',
    wsUrl: `ws://${location.hostname || 'localhost'}:8766`,
    ws: null,
    bc: null,
    discBc: null,
    connected: false,
    hostPlanetId: null,
    initialSynced: false,
    peers: {}, // id -> { id, name, planetId, color, x, y, z, rotY, mesh, lastSeen }
    discoveredServers: [], // [{ serverName, hostName, transport, wsUrl, planet, wave, players, ip }]
    localRooms: {}, // id -> local BroadcastChannel hosted room
    chatLog: [],
    syncAcc: 0,
    poseAcc: 0,
    beaconAcc: 0,
  };

  function addLog(text) {
    state.chatLog.push({ time: new Date().toLocaleTimeString(), text });
    if (state.chatLog.length > 35) state.chatLog.shift();
  }

  // Always listen on the local discovery BroadcastChannel so Same-PC hosted rooms appear in the LAN Server List!
  function ensureDiscoveryChannel() {
    if (state.discBc || typeof BroadcastChannel === 'undefined') return;
    state.discBc = new BroadcastChannel('blast_drone_lan_discovery_v2');
    state.discBc.onmessage = e => {
      const msg = e.data;
      if (!msg || msg.from === myId) return;
      if (msg.type === 'room_beacon') {
        state.localRooms[msg.from] = {
          id: msg.from,
          serverName: msg.serverName || 'Local LAN Room',
          hostName: msg.hostName || 'Host',
          transport: 'local',
          wsUrl: 'local-tab',
          ip: 'Same-PC Tab',
          planet: msg.planet || 'Terra Nova',
          wave: msg.wave || 1,
          players: msg.players || 1,
          lastSeen: performance.now(),
        };
      } else if (msg.type === 'room_closed') {
        delete state.localRooms[msg.from];
      } else if (msg.type === 'discover_ping' && state.connected && state.role === 'host' && state.transport === 'local') {
        emitLocalBeacon(window.GAME);
      }
    };
  }

  function emitLocalBeacon(G) {
    ensureDiscoveryChannel();
    if (!state.discBc || !state.connected || state.role !== 'host') return;
    const D = window.GAME_DATA;
    const pName = D?.PLANETS.find(p => p.id === G?.currentPlanetId)?.name || 'Terra Nova';
    state.discBc.postMessage({
      type: 'room_beacon',
      from: myId,
      serverName: state.serverName,
      hostName: state.playerName,
      planet: pName,
      wave: G?.wave || 1,
      players: getPlayerCount(),
    });
  }

  function registerWsRoom(G) {
    if (state.transport !== 'ws' || !state.ws || state.ws.readyState !== 1 || state.role !== 'host') return;
    const D = window.GAME_DATA;
    const pName = D?.PLANETS.find(p => p.id === G?.currentPlanetId)?.name || 'Terra Nova';
    state.ws.send(JSON.stringify({
      type: 'register_room',
      from: myId,
      serverName: state.serverName,
      hostName: state.playerName,
      planet: pName,
      wave: G?.wave || 1,
    }));
  }

  async function discoverServers() {
    ensureDiscoveryChannel();
    if (state.discBc) state.discBc.postMessage({ type: 'discover_ping', from: myId });

    const list = [];
    // 1. Fetch auto-discovered LAN servers from lan-server.py if available over HTTP
    if (location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/lan-servers', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          (data.servers || []).forEach(s => {
            list.push({
              serverName: s.serverName || 'LAN Server',
              hostName: s.hostName || 'Host',
              transport: 'ws',
              wsUrl: s.wsUrl,
              ip: s.ip || '',
              planet: s.planet || 'Terra Nova',
              wave: s.wave || 1,
              players: s.players || 1,
            });
          });
        }
      } catch {}
    }

    // 2. Include live Same-PC Tab hosted rooms
    const now = performance.now();
    for (const [k, r] of Object.entries(state.localRooms)) {
      if (now - r.lastSeen > 8000) { delete state.localRooms[k]; continue; }
      list.push(r);
    }

    state.discoveredServers = list;
    return list;
  }

  function sendRaw(obj) {
    obj.from = myId;
    obj.name = state.playerName;
    const str = JSON.stringify(obj);
    if (state.transport === 'ws' && state.ws && state.ws.readyState === 1) {
      state.ws.send(str);
    } else if (state.transport === 'local' && state.bc) {
      state.bc.postMessage(obj);
    }
  }

  function ensurePeer(G, id, name, planetId = null) {
    if (!id || id === myId) return null;
    if (!state.peers[id]) {
      const idx = Object.keys(state.peers).length;
      const color = PEER_COLORS[idx % PEER_COLORS.length];
      const mesh = window.ENTITIES.createRemoteDroneMesh(color);
      mesh.position.set(6, 2.2, 6);
      const pId = planetId || G.currentPlanetId;
      mesh.visible = (pId === G.currentPlanetId);
      G.scene.add(mesh);
      state.peers[id] = { id, name: name || 'Co-op Pilot', planetId: pId, color, x: 6, y: 2.2, z: 6, rotY: 0, mesh, lastSeen: performance.now() };
      addLog(`🛸 ${state.peers[id].name} joined "${state.serverName}"!`);
      window.UI.toast(`🌐 ${state.peers[id].name} joined LAN co-op!`, 'success', 'multiplayer');
      window.UI.pushChatMessage?.('SYSTEM', `${state.peers[id].name} joined LAN co-op!`, true);
      G.unlockAchievement?.('lan_coop');
    }
    const p = state.peers[id];
    if (name) p.name = name;
    if (planetId) p.planetId = planetId;
    if (p.mesh) p.mesh.visible = (p.planetId === G.currentPlanetId);
    p.lastSeen = performance.now();
    return p;
  }

  function removePeer(G, id) {
    const p = state.peers[id];
    if (!p) return;
    if (p.mesh && G.scene) G.scene.remove(p.mesh);
    addLog(`👋 ${p.name} left the LAN session.`);
    window.UI.pushChatMessage?.('SYSTEM', `${p.name} left the LAN session.`, true);
    delete state.peers[id];
  }

  function sendFullSync(G, targetId = null, forcePlanet = false) {
    if (!state.connected || state.role !== 'host') return;
    const payload = G.getFullSyncPayload?.();
    if (!payload) return;
    sendRaw({ type: 'full_sync', target: targetId, forcePlanet: !!forcePlanet, payload });
  }

  function requestFullSync(G, showToast = false) {
    if (!state.connected) {
      if (showToast) window.UI.toast('Connect to a LAN Multiplayer session first to synchronize!', 'warn');
      return;
    }
    if (state.role === 'host') {
      sendFullSync(G, null, !!showToast);
      if (showToast) window.UI.toast('🔄 Pushed full world sync to all connected LAN players!', 'success', 'multiplayer');
    } else {
      sendRaw({ type: 'request_full_sync', forcePlanet: !!showToast });
      if (showToast) window.UI.toast('🔄 Requested full world sync from Host...', 'info', 'multiplayer');
    }
  }

  function sendPauseState(paused) {
    if (!state.connected) return;
    sendRaw({ type: 'pause_sync', paused: !!paused });
  }

  function handleMessage(G, msg) {
    if (!msg || msg.from === myId) return;
    if (msg.target && msg.target !== myId) return;

    if (msg.type === 'hello') {
      ensurePeer(G, msg.from, msg.name, msg.planetId);
      sendRaw({ type: 'welcome', role: state.role, serverName: state.serverName, planetId: G.currentPlanetId });
      if (state.role === 'host') {
        // Immediately push FULL world state (all buildings, walls, drop/trap zones, terrain, enemies, unlocks, wave, pause) so joining/rejoining clients NEVER miss buildings!
        sendFullSync(G, msg.from, true);
      }
    } else if (msg.type === 'welcome') {
      ensurePeer(G, msg.from, msg.name, msg.planetId);
      if (msg.role === 'host' && msg.planetId) state.hostPlanetId = msg.planetId;
      if (msg.serverName) state.serverName = msg.serverName;
      if (state.role === 'client') sendRaw({ type: 'request_full_sync', forcePlanet: !state.initialSynced });
    } else if (msg.type === 'request_full_sync') {
      if (state.role === 'host') sendFullSync(G, msg.from, !!msg.forcePlanet);
    } else if (msg.type === 'full_sync') {
      if (state.role === 'client' && msg.payload) {
        const forcePlanet = !!msg.forcePlanet || !state.initialSynced;
        state.initialSynced = true;
        if (msg.payload.currentPlanetId) state.hostPlanetId = msg.payload.currentPlanetId;
        G.applyFullSyncPayload?.(msg.payload, forcePlanet);
      }
    } else if (msg.type === 'pause_sync') {
      ensurePeer(G, msg.from, msg.name);
      G.togglePause?.(!!msg.paused, true, msg.name);
    } else if (msg.type === 'pose') {
      const peer = ensurePeer(G, msg.from, msg.name, msg.planetId);
      if (peer) {
        peer.x = msg.x;
        peer.y = msg.y;
        peer.z = msg.z;
        peer.rotY = msg.rotY || 0;
        if (msg.planetId) peer.planetId = msg.planetId;
        if (peer.mesh) {
          peer.mesh.position.set(peer.x, peer.y, peer.z);
          peer.mesh.rotation.y = peer.rotY;
          peer.mesh.visible = (peer.planetId === G.currentPlanetId);
        }
      }
    } else if (msg.type === 'chat') {
      ensurePeer(G, msg.from, msg.name);
      addLog(`${msg.name}: ${msg.text}`);
      window.UI.pushChatMessage?.(msg.name, msg.text, false);
      if (G._activeModal === 'lan') window.UI.openLAN(G, true);
    } else if (msg.type === 'action') {
      ensurePeer(G, msg.from, msg.name, msg.planetId);
      if (msg.action === 'laser') {
        G.spawnRemoteLaser?.(msg.sx, msg.sy, msg.sz, msg.tx, msg.tz, msg.planetId);
      } else if (msg.action === 'drop_explosive') {
        G.spawnRemoteExplosive?.(msg.expType, msg.x, msg.z, msg.planetId);
      } else if (msg.action === 'place_building') {
        G.placeRemoteBuilding?.(msg.bType, msg.x, msg.z, msg.planetId);
        if (state.role === 'host') sendFullSync(G, null, false);
      } else if (msg.action === 'dismantle_building') {
        G.dismantleRemoteBuilding?.(msg.x, msg.z, msg.planetId);
        if (state.role === 'host') sendFullSync(G, null, false);
      } else if (msg.action === 'pool_delta') {
        if (state.role === 'host') {
          G.applyRemotePoolDelta?.(msg);
          broadcastState(G);
        }
      } else if (msg.action === 'node_mine') {
        G.applyRemoteNodeMine?.(msg);
        if (state.role === 'host') broadcastState(G);
      } else if (msg.action === 'node_discover') {
        G.applyRemoteNodeDiscover?.(msg);
        if (state.role === 'host') broadcastState(G);
      } else if (msg.action === 'wave_start' && state.role === 'host') {
        if (!msg.planetId || msg.planetId === G.currentPlanetId) G.startWave?.();
      } else if (msg.action === 'zone_change' && state.role === 'host') {
        sendFullSync(G, null, false);
      }
    } else if (msg.type === 'state_sync' && state.role === 'client') {
      if (msg.currentPlanetId) state.hostPlanetId = msg.currentPlanetId;
      G.applyLightSync?.(msg);
    } else if (msg.type === 'bye') {
      removePeer(G, msg.from);
    }
  }

  function disconnect(G, silent = false) {
    if (state.connected) {
      sendRaw({ type: 'bye' });
      if (state.role === 'host') {
        if (state.transport === 'ws' && state.ws && state.ws.readyState === 1) {
          try { state.ws.send(JSON.stringify({ type: 'unregister_room', from: myId })); } catch {}
        }
        if (state.discBc) state.discBc.postMessage({ type: 'room_closed', from: myId });
      }
    }
    if (state.ws) { try { state.ws.close(); } catch {} state.ws = null; }
    if (state.bc) { try { state.bc.close(); } catch {} state.bc = null; }
    Object.keys(state.peers).forEach(id => removePeer(G, id));
    state.role = null;
    state.transport = null;
    state.connected = false;
    state.hostPlanetId = null;
    state.initialSynced = false;
    if (!silent) {
      addLog('Disconnected from LAN session.');
      window.UI.toast('Disconnected from LAN Multiplayer.', 'info', 'multiplayer');
    }
    window.UI?.updateHUD(G);
  }

  function connect(G, role, name, transport, wsUrl, serverName = null) {
    disconnect(G, true);
    ensureDiscoveryChannel();
    state.role = role;
    state.playerName = (name || 'Commander').trim().slice(0, 18);
    if (serverName) state.serverName = serverName.trim().slice(0, 36) || 'Blast Drone LAN Room';
    state.transport = transport;
    if (wsUrl && wsUrl !== 'local-tab') state.wsUrl = wsUrl.trim();

    if (transport === 'local') {
      if (typeof BroadcastChannel === 'undefined') {
        window.UI.toast('BroadcastChannel not supported in this browser; use LAN Server mode!', 'danger');
        return;
      }
      state.bc = new BroadcastChannel('blast_drone_lan_v2');
      state.bc.onmessage = e => handleMessage(G, e.data);
      state.connected = true;
      addLog(`Started Same-PC LAN "${state.serverName}" (${role.toUpperCase()}) as ${state.playerName}.`);
      if (role === 'host') emitLocalBeacon(G);
      sendRaw({ type: 'hello', role, planetId: G.currentPlanetId });
      if (role === 'client') sendRaw({ type: 'request_full_sync', forcePlanet: true });
      window.UI.toast(`🌐 Connected to "${state.serverName}" (${role.toUpperCase()})!`, 'success', 'multiplayer');
      window.UI.updateHUD(G);
    } else {
      try {
        const ws = new WebSocket(state.wsUrl);
        state.ws = ws;
        ws.onopen = () => {
          state.connected = true;
          addLog(`Connected to "${state.serverName}" (${state.wsUrl}) as ${state.playerName} [${role.toUpperCase()}].`);
          if (role === 'host') registerWsRoom(G);
          sendRaw({ type: 'hello', role });
          if (role === 'client') sendRaw({ type: 'request_full_sync' });
          window.UI.toast(`🌐 Connected to "${state.serverName}" (${role.toUpperCase()})!`, 'success', 'multiplayer');
          window.UI.updateHUD(G);
          if (G._activeModal === 'lan') window.UI.openLAN(G);
        };
        ws.onmessage = e => {
          try { handleMessage(G, JSON.parse(e.data)); } catch {}
        };
        ws.onerror = () => {
          addLog('Could not connect to LAN Server. Make sure play-lan.bat / lan-server.py is running!');
          window.UI.toast('LAN Server unreachable! Run play-lan.bat or pick a discovered server.', 'danger');
        };
        ws.onclose = () => {
          if (state.connected) {
            state.connected = false;
            addLog('LAN Server connection closed.');
            window.UI.updateHUD(G);
          }
        };
      } catch (err) {
        window.UI.toast(`LAN WebSocket error: ${err.message}`, 'danger');
      }
    }
  }

  function broadcastState(G) {
    if (!state.connected || state.role !== 'host') return;
    state.hostPlanetId = G.currentPlanetId;
    const pState = G.currentPlanet?.();
    sendRaw({
      type: 'state_sync',
      currentPlanetId: G.currentPlanetId,
      money: G.money,
      coreHp: G.coreHp,
      wave: G.wave,
      waveActive: G.waveActive,
      waveTimer: G.waveTimer,
      manualPaused: G.manualPaused,
      resources: G.resources,
      research: G.research,
      ammo: G.ammo,
      ammoCeiling: G.ammoCeiling,
      fuelInventory: G.fuelInventory,
      warpDriveCells: G.warpDriveCells,
      unlocks: G.unlocks,
      buildingCount: pState?.buildings?.length || 0,
      surfaceNodes: (pState?.surfaceNodes || []).map(n => ({ id: n.id, amount: n.amount })),
      undergroundPatches: (pState?.undergroundPatches || []).map(u => ({ id: u.id, amount: u.amount, discovered: !!u.discovered })),
      enemies: G.enemies.map(e => ({
        id: e.id, kind: e.kind, x: e.x, z: e.z, hp: e.hp, maxHp: e.maxHp,
        speed: e.speed, damage: e.damage, reward: e.reward, ranged: e.ranged, range: e.range,
      })),
    });
  }

  function tick(dt, G) {
    ensureDiscoveryChannel();
    if (!state.connected) return;
    const dr = G.drones[G.activeDroneIdx];
    state.poseAcc += dt;
    if (dr && state.poseAcc >= 0.08) {
      state.poseAcc = 0;
      sendRaw({
        type: 'pose',
        planetId: G.currentPlanetId,
        x: dr.x,
        y: dr.y,
        z: dr.z,
        rotY: dr.mesh ? dr.mesh.rotation.y : 0,
      });
    }
    if (state.role === 'host') {
      state.syncAcc += dt;
      if (state.syncAcc >= 0.35) {
        state.syncAcc = 0;
        broadcastState(G);
      }
      state.beaconAcc += dt;
      if (state.beaconAcc >= 2.5) {
        state.beaconAcc = 0;
        if (state.transport === 'ws') registerWsRoom(G);
        else emitLocalBeacon(G);
      }
    }
    // Spin remote peer rotors, enforce per-planet visibility, & prune stale peers
    const now = performance.now();
    for (const [id, p] of Object.entries(state.peers)) {
      if (p.mesh) {
        p.mesh.visible = (p.planetId === G.currentPlanetId);
        if (p.mesh.visible && p.mesh.userData?.rotors) {
          p.mesh.userData.rotors.forEach(r => r.rotation.y += dt * 20);
        }
      }
      if (now - p.lastSeen > 12000) removePeer(G, id);
    }
  }

  function sendAction(action, payload = {}) {
    if (!state.connected) return;
    sendRaw({ type: 'action', action, ...payload });
  }

  function sendChat(text) {
    const clean = (text || '').trim().slice(0, 140);
    if (!clean) return;
    if (!state.connected) {
      window.UI.pushChatMessage?.(state.playerName || 'Commander', clean, false, true);
      return;
    }
    addLog(`${state.playerName} (you): ${clean}`);
    window.UI.pushChatMessage?.(state.playerName, clean, false, true);
    sendRaw({ type: 'chat', text: clean });
  }

  function getPlayerCount() {
    return state.connected ? Object.keys(state.peers).length + 1 : 1;
  }

  return {
    state,
    connect,
    disconnect,
    discoverServers,
    sendFullSync,
    requestFullSync,
    sendPauseState,
    tick,
    sendAction,
    sendChat,
    isConnected: () => state.connected,
    isHost: () => state.role === 'host',
    getPeerList: () => Object.values(state.peers),
    getPlayerCount,
  };
})();
