window.ENTITIES = (() => {
  function createMothershipMesh() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 5.2, 1.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 })
    );
    base.position.y = 0.6;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const reactor = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1 })
    );
    reactor.position.y = 2.6;
    g.add(reactor);

    // Warp Drive Halo Ring
    const warpRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.18, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 0.9 })
    );
    warpRing.position.y = 2.6;
    warpRing.rotation.x = Math.PI / 3;
    g.add(warpRing);

    // Rocket Engine Thruster Pods
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.65, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 })
      );
      pod.position.set(Math.cos(a) * 3.8, 1.2, Math.sin(a) * 3.8);
      g.add(pod);
    }

    g.userData.warpRing = warpRing;
    g.userData.reactor = reactor;
    return g;
  }

  function createDroneMesh(role = 'player') {
    const g = new THREE.Group();
    const bodyCol = role === 'player' ? 0x38bdf8 : role === 'hauler' ? 0xf59e0b : role === 'miner' ? 0x34d399 : 0xf43f5e;

    const chassis = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 })
    );
    chassis.scale.set(1.25, 0.55, 1.25);
    chassis.castShadow = true;
    g.add(chassis);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 12),
      new THREE.MeshStandardMaterial({ color: bodyCol, emissive: bodyCol, emissiveIntensity: 1.0 })
    );
    core.position.y = 0.25;
    g.add(core);

    const rotors = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.08, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x64748b })
      );
      arm.position.set(Math.cos(a) * 0.65, 0.1, Math.sin(a) * 0.65);
      arm.rotation.y = -a;
      g.add(arm);

      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.03, 0.1),
        new THREE.MeshStandardMaterial({ color: bodyCol, emissive: bodyCol, emissiveIntensity: 0.4 })
      );
      blade.position.set(Math.cos(a) * 0.98, 0.22, Math.sin(a) * 0.98);
      g.add(blade);
      rotors.push(blade);
    }

    // Active selection ring
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.32, 24),
      new THREE.MeshBasicMaterial({ color: bodyCol, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = -1.6;
    g.add(selRing);

    // Carried bomb indicator beneath drone
    const cargoCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.48, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.8 })
    );
    cargoCube.position.y = -0.58;
    cargoCube.visible = false;
    g.add(cargoCube);

    g.userData.rotors = rotors;
    g.userData.cargoCube = cargoCube;
    g.userData.selRing = selRing;
    return g;
  }

  function createBuildingMesh(type) {
    const g = new THREE.Group();

    if (type === 'turret') {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 1.0, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 })
      );
      ped.position.y = 0.45;
      ped.castShadow = true;
      g.add(ped);

      const head = new THREE.Group();
      head.position.y = 1.1;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.55, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x64748b })
      );
      head.add(box);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 1.15, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 0.7;
      head.add(barrel);
      g.add(head);
      g.userData.turretHead = head;
    } else if (type === 'flak_turret') {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.25, 0.95, 8),
        new THREE.MeshStandardMaterial({ color: 0x451a03, metalness: 0.5 })
      );
      ped.position.y = 0.48;
      ped.castShadow = true;
      g.add(ped);
      const head = new THREE.Group();
      head.position.y = 1.25;
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.7, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.5 })
      );
      head.add(housing);
      [-0.32, 0.32].forEach(ox => {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.17, 1.3, 8),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55 })
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(ox, 0.05, 0.8);
        head.add(barrel);
      });
      g.add(head);
      g.userData.turretHead = head;
    } else if (type === 'sniper_turret') {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 1.1, 1.35, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65 })
      );
      ped.position.y = 0.68;
      ped.castShadow = true;
      g.add(ped);
      const head = new THREE.Group();
      head.position.y = 1.65;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.65, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 })
      );
      head.add(body);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.13, 2.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x16a34a, emissiveIntensity: 0.7 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 1.45;
      head.add(barrel);
      g.add(head);
      g.userData.turretHead = head;
    } else if (type === 'railgun_turret') {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.65, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75 })
      );
      ped.position.y = 0.6;
      ped.castShadow = true;
      g.add(ped);
      const head = new THREE.Group();
      head.position.y = 1.65;
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.95, 1.9),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.7 })
      );
      head.add(core);
      // Twin parallel electromagnetic accelerator rails
      [-0.36, 0.36].forEach(ox => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.34, 3.2),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.95 })
        );
        rail.position.set(ox, 0.1, 1.75);
        head.add(rail);
      });
      // Glowing positron containment chamber between rails
      const chamber = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 2.7, 10),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 1.2 })
      );
      chamber.rotation.x = Math.PI / 2;
      chamber.position.set(0, 0.1, 1.55);
      head.add(chamber);
      g.add(head);
      g.userData.turretHead = head;
    } else if (type === 'forcefield') {
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 1.1, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7 })
      );
      core.position.y = 0.9;
      g.add(core);
      const emitter = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.1 })
      );
      emitter.position.y = 2.2;
      g.add(emitter);

      const radius = window.GAME_DATA.BUILDINGS.forcefield.shieldRadius;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.16,
          wireframe: true,
        })
      );
      dome.position.y = 0;
      g.add(dome);
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshBasicMaterial({
          color: 0x06b6d4,
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      g.add(shell);
      g.userData.dome = dome;
      g.userData.shell = shell;
      g.userData.emitter = emitter;
    } else if (type === 'healer') {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.7, 0.35, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 })
      );
      pad.position.y = 0.18;
      g.add(pad);
      const cross = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.0 })
      );
      cross.position.y = 1.6;
      g.add(cross);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(11.6, 12.0, 36),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      g.add(ring);
      g.userData.spinner = cross;
    } else if (type === 'building_healer') {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 1.7, 0.45, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
      );
      pad.position.y = 0.22;
      g.add(pad);
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.55, 1.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 })
      );
      pylon.position.y = 0.9;
      g.add(pylon);
      const emitter = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.0 })
      );
      emitter.position.y = 1.95;
      g.add(emitter);
      const r = window.GAME_DATA.BUILDINGS.building_healer.healRadius;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.35, r, 40),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.32 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      g.add(ring);
      g.userData.spinner = emitter;
    } else if (type === 'surface_drill' || type === 'underground_drill') {
      const isDeep = type === 'underground_drill';
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.2, 1.7),
        new THREE.MeshStandardMaterial({ color: isDeep ? 0x4c1d95 : 0x475569, wireframe: true })
      );
      frame.position.y = 1.1;
      g.add(frame);
      const bit = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: isDeep ? 0xc084fc : 0xfbbf24, metalness: 0.7 })
      );
      bit.rotation.x = Math.PI;
      bit.position.y = 0.9;
      g.add(bit);
      g.userData.spinner = bit;
    } else if (type === 'factory') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 2.0, 2.6),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 })
      );
      body.position.y = 1.0;
      body.castShadow = true;
      g.add(body);
      const stack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.45, 1.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      stack.position.set(-0.9, 2.6, -0.5);
      g.add(stack);
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.2, 1.6),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45 })
      );
      pad.position.set(0, 0.1, 2.1);
      g.add(pad);
    } else if (type === 'ammo_factory') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 1.7, 2.6),
        new THREE.MeshStandardMaterial({ color: 0x365314, metalness: 0.45, roughness: 0.55 })
      );
      body.position.y = 0.85;
      body.castShadow = true;
      g.add(body);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.35, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 })
      );
      roof.position.y = 1.85;
      g.add(roof);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(3.08, 0.22, 2.68),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.7 })
      );
      stripe.position.y = 1.3;
      g.add(stripe);
      const hopper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.6, 1.0, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 })
      );
      hopper.position.set(0.6, 2.45, -0.3);
      g.add(hopper);
      g.userData.spinner = hopper;
    } else if (type === 'lab') {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.9, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.4 })
      );
      base.position.y = 0.6;
      g.add(base);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, emissive: 0x0ea5e9, emissiveIntensity: 0.4 })
      );
      dome.position.y = 1.2;
      g.add(dome);
    } else if (type === 'refinery') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.8, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      base.position.y = 0.4;
      g.add(base);
      [-0.65, 0.65].forEach((ox, idx) => {
        const tank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 2.1, 12),
          new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xf59e0b : 0x38bdf8, emissive: idx === 0 ? 0x78350f : 0x075985, emissiveIntensity: 0.5 })
        );
        tank.position.set(ox, 1.5, 0);
        g.add(tank);
      });
    } else if (type === 'wall') {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(3.92, 2.0, 3.92),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.45 })
      );
      block.position.y = 1.0;
      block.castShadow = true;
      block.receiveShadow = true;
      g.add(block);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.35, 3.4),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 })
      );
      cap.position.y = 2.15;
      g.add(cap);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(3.98, 0.16, 3.98),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85 })
      );
      trim.position.y = 1.45;
      g.add(trim);
    }
    return g;
  }

  function createDropZoneMesh() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.0, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 0.08;
    g.add(outer);

    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.09;
    g.add(inner);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.0, transparent: true, opacity: 0.85 })
    );
    beacon.position.y = 1.25;
    g.add(beacon);

    g.userData.beacon = beacon;
    return g;
  }

  function createTrapZoneMesh() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.2, 28),
      new THREE.MeshBasicMaterial({ color: 0xd946ef, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 0.08;
    g.add(outer);

    const web = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 10),
      new THREE.MeshBasicMaterial({ color: 0xe879f9, wireframe: true, transparent: true, opacity: 0.55 })
    );
    web.rotation.x = -Math.PI / 2;
    web.position.y = 0.09;
    g.add(web);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({ color: 0xd946ef, emissive: 0xa21caf, emissiveIntensity: 1.1, transparent: true, opacity: 0.9 })
    );
    beacon.position.y = 1.35;
    g.add(beacon);

    g.userData.beacon = beacon;
    return g;
  }

  function createExplosiveMesh(def) {
    const g = new THREE.Group();

    if (def.isImplosionTrap) {
      // Cell pedestal + stretched energy/carbon trap net!
      const cell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.7, 1.25, 8),
        new THREE.MeshStandardMaterial({ color: 0x4c1d95, emissive: 0xd946ef, emissiveIntensity: 0.85 })
      );
      cell.position.y = 0.62;
      g.add(cell);

      const net = new THREE.Mesh(
        new THREE.CircleGeometry(def.triggerRadius, 12),
        new THREE.MeshBasicMaterial({
          color: 0xe879f9,
          wireframe: true,
          transparent: true,
          opacity: 0.85,
        })
      );
      net.rotation.x = -Math.PI / 2;
      net.position.y = 0.09;
      g.add(net);
      g.userData.net = net;
      g.userData.cell = cell;
    } else {
      const body = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.6, 0),
        new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.75 })
      );
      body.position.y = 0.55;
      g.add(body);

      if (def.triggerRadius > 0) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(def.triggerRadius - 0.18, def.triggerRadius, 28),
          new THREE.MeshBasicMaterial({ color: def.color, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(ring);
        g.userData.ring = ring;
      }
      g.userData.body = body;
    }
    return g;
  }

  function createPickupMesh(def) {
    const g = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.6 })
    );
    crate.position.y = 0.55;
    g.add(crate);
    return g;
  }

  function createEnemyMesh(def) {
    const g = new THREE.Group();
    const s = def.scale || 1;
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.65 * s, 1.4 * s, 6),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.35, roughness: 0.4 })
    );
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.8 * s;
    body.castShadow = true;
    g.add(body);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * s, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    eye.position.set(0, 0.9 * s, 0.55 * s);
    g.add(eye);

    if (def.isBoss) {
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(1.1 * s, 1.38 * s, 32),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.12;
      g.add(aura);
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.65 * s, 0.12 * s, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.0 })
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.65 * s;
      g.add(crown);
    }
    return g;
  }

  function createRemoteDroneMesh(colorHex = 0x22d3ee) {
    const g = createDroneMesh('player');
    g.traverse(obj => {
      if (obj.material && obj.material.emissive) {
        obj.material = obj.material.clone();
        obj.material.color.setHex(colorHex);
        obj.material.emissive.setHex(colorHex);
      }
    });
    return g;
  }

  return {
    createMothershipMesh,
    createDroneMesh,
    createBuildingMesh,
    createDropZoneMesh,
    createTrapZoneMesh,
    createExplosiveMesh,
    createPickupMesh,
    createEnemyMesh,
    createRemoteDroneMesh,
  };
})();
