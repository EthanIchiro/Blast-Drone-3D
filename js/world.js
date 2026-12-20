window.WORLD = (() => {
  const ARENA_RADIUS = 160;
  const RIFT_NO_BUILD_RADIUS = 26;

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function pickResource(richness, rng, allowUranium) {
    const pool = [
      ['iron', richness.iron * 1.65],
      ['copper', richness.copper * 1.0],
      ['sulfur', richness.sulfur * 1.1],
      ['cryo', richness.cryo * 0.9],
    ];
    if (allowUranium) pool.push(['uranium', richness.uranium * 1.45]);
    const total = pool.reduce((a, b) => a + b[1], 0);
    let r = rng() * total;
    for (const [k, w] of pool) {
      r -= w;
      if (r <= 0) return k;
    }
    return 'iron';
  }

  function createPlanetState(planetDef, index) {
    const rng = seededRand(1337 + index * 7919);

    const rifts = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      rifts.push({
        x: Math.cos(ang) * (ARENA_RADIUS - 6),
        z: Math.sin(ang) * (ARENA_RADIUS - 6),
      });
    }

    const surfaceNodes = [];
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      // Guarantee several Iron outcrops close to base, spread the rest across the large planet
      const isStarterIron = i < 6;
      let dist = isStarterIron ? (18 + rng() * 14) : (24 + rng() * 118);
      let nx = Math.cos(ang) * dist;
      let nz = Math.sin(ang) * dist;
      if (rifts.some(r => Math.hypot(r.x - nx, r.z - nz) < RIFT_NO_BUILD_RADIUS + 3)) {
        dist = Math.min(dist, ARENA_RADIUS - RIFT_NO_BUILD_RADIUS - 12);
        nx = Math.cos(ang) * dist;
        nz = Math.sin(ang) * dist;
      }
      const type = isStarterIron ? 'iron' : pickResource(planetDef.richness, rng, false);
      surfaceNodes.push({
        id: `sn_${planetDef.id}_${i}`,
        type,
        x: nx,
        z: nz,
        amount: Math.floor(650 + rng() * 450),
      });
    }

    const undergroundPatches = [];
    for (let i = 0; i < 32; i++) {
      const ang = rng() * Math.PI * 2;
      let dist = 18 + rng() * 124;
      let ux = Math.cos(ang) * dist;
      let uz = Math.sin(ang) * dist;
      if (rifts.some(r => Math.hypot(r.x - ux, r.z - uz) < RIFT_NO_BUILD_RADIUS + 3)) {
        dist = Math.min(dist, ARENA_RADIUS - RIFT_NO_BUILD_RADIUS - 12);
        ux = Math.cos(ang) * dist;
        uz = Math.sin(ang) * dist;
      }
      // Richer uranium/copper/iron underground
      const rich = {
        ...planetDef.richness,
        iron: planetDef.richness.iron * 1.4,
        uranium: planetDef.richness.uranium * 2.1,
        copper: planetDef.richness.copper * 1.3,
      };
      const type = pickResource(rich, rng, true);
      undergroundPatches.push({
        id: `ug_${planetDef.id}_${i}`,
        type,
        x: ux,
        z: uz,
        amount: Math.floor(1000 + rng() * 650),
        discovered: false,
      });
    }

    // Destructible 3D terrain rock clusters (can be blasted by Terrain Blaster or Implosion Cell!)
    const terrainBlocks = [];
    for (let i = 0; i < 64; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 16 + rng() * 122;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      // Keep clear of surface nodes
      if (surfaceNodes.some(n => Math.hypot(n.x - x, n.z - z) < 5.0)) continue;
      terrainBlocks.push({
        id: `tb_${planetDef.id}_${i}`,
        x,
        z,
        radius: 2.0 + rng() * 1.8,
        height: 2.4 + rng() * 2.8,
        hp: 100,
      });
    }

    return {
      planetId: planetDef.id,
      surfaceNodes,
      undergroundPatches,
      terrainBlocks,
      rifts,
      buildings: [],
      explosives: [],
      pickups: [],
      dropZones: [],
      trapZones: [],
      wave: 1,
      waveTimer: 28,
      coreHp: 1000,
      coreMaxHp: 1000,
      coreDestroyed: false,
      visited: false,
      starterPlaced: false,
    };
  }

  function buildPlanetEnvironment(scene, planetDef, state) {
    const group = new THREE.Group();

    // Vast planetary surface extending to the horizon (playable zone inside the glowing ring)
    const groundGeo = new THREE.CylinderGeometry(520, 520, 1.5, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      color: planetDef.groundColor,
      roughness: 0.92,
      metalness: 0.06,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.75;
    ground.receiveShadow = true;
    ground.name = 'ground';
    group.add(ground);

    // Distant planetary horizon ridges outside playable perimeter
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const d = ARENA_RADIUS + 35 + (i % 3) * 45;
      const ridge = new THREE.Mesh(
        new THREE.ConeGeometry(14 + (i % 4) * 5, 16 + (i % 5) * 6, 6),
        new THREE.MeshStandardMaterial({ color: planetDef.rockColor, roughness: 0.95, flatShading: true })
      );
      ridge.position.set(Math.cos(a) * d, 6, Math.sin(a) * d);
      group.add(ridge);
    }

    // Tactical grid overlay (aligned to 4-unit Snap-to-Grid cells)
    const grid = new THREE.GridHelper(ARENA_RADIUS * 2, ARENA_RADIUS / 2, 0x38bdf8, 0x1e293b);
    grid.position.y = 0.02;
    grid.material.opacity = 0.18;
    grid.material.transparent = true;
    group.add(grid);

    // Outer perimeter ring
    const ringGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.8, ARENA_RADIUS, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(planetDef.accentColor),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);

    // Starfield
    const starsGeo = new THREE.BufferGeometry();
    const starPositions = [];
    for (let i = 0; i < 900; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const r = 220 + Math.random() * 120;
      starPositions.push(r * Math.sin(ph) * Math.cos(th), Math.abs(r * Math.cos(ph)) + 10, r * Math.sin(ph) * Math.sin(th));
    }
    starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.85, transparent: true, opacity: 0.85 });
    group.add(new THREE.Points(starsGeo, starsMat));

    // Surface resource nodes
    state.surfaceNodes.forEach(node => {
      const resDef = window.GAME_DATA.RESOURCES[node.type];
      const nGroup = new THREE.Group();
      nGroup.position.set(node.x, 0, node.z);
      const col = new THREE.Color(resDef.color);
      for (let k = 0; k < 3; k++) {
        const crystal = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.9 - k * 0.15, 0),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25, roughness: 0.4 })
        );
        crystal.position.set((k - 1) * 0.65, 0.55 + k * 0.15, (k % 2 === 0 ? 0.3 : -0.3));
        crystal.castShadow = true;
        nGroup.add(crystal);
      }
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.75, 24),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.04;
      nGroup.add(pad);
      nGroup.visible = node.amount > 0;
      node.mesh = nGroup;
      group.add(nGroup);
    });

    // Underground patches (only visible once discovered and non-depleted!)
    state.undergroundPatches.forEach(patch => {
      const resDef = window.GAME_DATA.RESOURCES[patch.type];
      const col = new THREE.Color(resDef.color);
      const uGroup = new THREE.Group();
      uGroup.position.set(patch.x, 0.06, patch.z);
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.0, 24),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      outer.rotation.x = -Math.PI / 2;
      uGroup.add(outer);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 2.4, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
      );
      pillar.position.y = 1.2;
      uGroup.add(pillar);
      uGroup.visible = Boolean(patch.discovered && patch.amount > 0);
      patch.mesh = uGroup;
      group.add(uGroup);
    });

    // Destructible 3D Terrain Blocks
    state.terrainBlocks.forEach(tb => {
      const mesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(tb.radius, 0),
        new THREE.MeshStandardMaterial({
          color: planetDef.rockColor,
          roughness: 0.92,
          flatShading: true,
        })
      );
      mesh.scale.set(1, tb.height / tb.radius, 1);
      mesh.position.set(tb.x, tb.height * 0.45, tb.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tb.mesh = mesh;
      group.add(mesh);
    });

    // Enemy Spawn Rifts (with Anti-Camping No-Build Exclusion Ring!)
    state.rifts.forEach(rift => {
      const rGroup = new THREE.Group();
      rGroup.position.set(rift.x, 0.1, rift.z);
      const disc = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.8, 28),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
      );
      disc.rotation.x = -Math.PI / 2;
      rGroup.add(disc);
      // Anti-camping minimum build distance perimeter
      const noBuildRing = new THREE.Mesh(
        new THREE.RingGeometry(RIFT_NO_BUILD_RADIUS - 0.55, RIFT_NO_BUILD_RADIUS, 48),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
      );
      noBuildRing.rotation.x = -Math.PI / 2;
      noBuildRing.position.y = -0.04;
      rGroup.add(noBuildRing);
      const noBuildFill = new THREE.Mesh(
        new THREE.CircleGeometry(RIFT_NO_BUILD_RADIUS, 48),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.05 })
      );
      noBuildFill.rotation.x = -Math.PI / 2;
      noBuildFill.position.y = -0.05;
      rGroup.add(noBuildFill);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.1, 0),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.9 })
      );
      orb.position.y = 1.8;
      rGroup.add(orb);
      rift.mesh = rGroup;
      rift.orb = orb;
      group.add(rGroup);
    });

    scene.background = new THREE.Color(planetDef.skyColor);
    scene.fog = new THREE.FogExp2(planetDef.skyColor, 0.0024);
    scene.add(group);
    return group;
  }

  return { ARENA_RADIUS, RIFT_NO_BUILD_RADIUS, createPlanetState, buildPlanetEnvironment };
})();
