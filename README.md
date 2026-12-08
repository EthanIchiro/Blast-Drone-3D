# 🚀 BLAST DRONE: Explosive Defense 3D (v2.0.1)

![BLAST DRONE Cover](cover-630x500.png)

> *An explosive-defense 3D sci-fi strategy game where turrets aren't enough—your bombs are your best weapon.*

Pilot a fuel-powered 3D drone across a galaxy of alien worlds, mine surface and underground ores, synthesize chemical research data, build walled kill-boxes, play **LAN Co-op Multiplayer**, battle **Boss Waves**, and defend your Command Cores from relentless alien swarms using factory-built proximity explosives and **Implosion Net Trap Cells**.

---

## ✨ Features

- **☠️ Boss Waves (Every 20th Wave):** Face massive bosses (**Omega Dreadnought**, **Void Leviathan**, and **Singularity Overlord**) with escalating warnings (10, 5, 3, 2, and 1 waves away) and a dedicated Boss Health Bar. Bosses are **immune to standard explosives** and **require Implosion Net Trap Cells to kill**.
- **🌐 LAN Multiplayer Co-op & In-Game Chat (`Enter`):** Host named LAN servers with automatic **UDP LAN Server Discovery**, shared resource pool across all players, per-planet player isolation (pilots on different planets won't ghost onto each other's planets), press **`Enter`** anytime to chat in-game without pausing, side-positioned notifications, and top-right **🔄 Sync** button!
- **🔫 4 Turret Types, Dedicated Ammo Factory (`O`) & Ammo Ceiling:**
  - **Basic Auto-Turret** — Starting light defense turret (Standard Shells).
  - **💥 Swarm Flak Turret** — Rapid splash-damage flak bursts against swarms (Standard Shells).
  - **🎯 Heavy Piercer Turret** — Long-range single-target armor-piercing cannon (Standard Shells).
  - **⚡ Positron Railgun** — Fires a massive piercing electro-magnetic beam of positrons through entire lines of enemies (Positron Cells).
  - Craft ammo in dedicated **Ammo Factories** with **Craft 1x** or **Produce Forever** (per individual factory or all factories) plus a configurable **Max Ammo Ceiling** so auto-crafting pauses before draining your sulfur/ore!
- **🟣 Void Behemoth Immunities & Anti-Camping Spawn Rifts:** Purple **Void Behemoths** are **immune to drone bullets** and have **99.99999999999998% resistance to ALL 4 turret types** (requiring explosives!). Enemy Spawn Rifts enforce a **26m red No-Build Zone** to prevent spawn-camping.
- **💣 Explosive Defense Gameplay & Per-Factory Production (`F`):** Build **Explosive Factories** to **Craft 1x** or **Produce Forever** (per individual factory or all factories) across **1s, 5s, and 10s proximity charges**, **Terrain Blasters**, and **Implosion Net Trap Cells**.
- **🕸️ Separate Implosion Trap Tier & Drone Hauler Settings:** Place orange **🎯 Explosive Drop Zones (`U`)** for safe bombs and separate magenta **🕸️ Trap Drop Zones (`Y`)** exclusively for Implosion Traps. Configure each Hauler drone with **`💣 Explosives`** *(ON by default)* and **`🕸️ Traps`** *(OFF by default)* toggles.
- **🧱 Reinforced Walls, Snap-to-Grid (`T`) & Flow-Field Pathfinding:** Snap buildings and walls to a 4m grid to build choke points and mazes — enemies use a 2D flow-field pathfinder to route around walls and rocks (or break through if sealed off).
- **🛸 Autonomous Drone Fleet & 6 Fuel Tiers:** Unlock **Hauler**, **Striker**, and **Prospector** drones, assign AI roles, or press `Tab` to pilot any drone. Refine 6 tiers of drone fuel with **Refine 1x** or **Produce Forever**.
- **🛠️ Forcefields, Drone Healers & Building Repair Machines:** Shield your base with energy domes, heal drones with green beams, and automatically repair damaged walls, buildings, and Command Cores with golden Building Repair Machines.
- **⛏️ Scan, Drill, Manual Mine & Dismantle:** Scan for underground ore veins (`V`), place **Surface & Underground Drills**, manually mine Iron and Copper (`C`), dismantle buildings for a 75% refund (`X`), and blast 3D terrain rocks open.
- **🧪 Chemical Research & Live Stockpile Bars:** Run 4 types of chemical experiments in your **Research Lab** — with live **Money, Raw Resources, and Research Data** visible inside every machine menu.
- **🪐 5 Charted Planets + 10–20 Procedural Worlds & Per-Planet Waves/Cores:** Travel via **Rocket Fuel + Liquid Oxygen** or **Warp Drive**. Each planet tracks its own independent **Wave counter** and **Command Core** — if one Core falls, your fleet automatically evacuates to a surviving Core!
- **🎵 Synthesized Sci-Fi Music & Audio:** Ambient space-defense soundtrack built with the Web Audio API, with separate **🎵 Music** and **🔊 Mute** toggles.
- **💾 Multi-File Saves, Autosave, Sandbox Mode & 🏆 24 Achievements:** Export/import `.json` save files, rely on automatic saves, experiment in **Sandbox Mode**, or earn **24 persistent Achievements** in normal campaigns.
- **⌨️ Custom Keybinds & 📱 Touchscreen Support:** Rebindable keyboard controls plus full mobile/tablet touch support (virtual joystick, action pad, tap/orbit/pinch gestures).

---

## 📸 Screenshots

| Terra Nova Base Defense | Pyros IV — Implosion Trap vs. Void Behemoth |
| :---: | :---: |
| ![Terra Nova Gameplay](gameplay-1-terra-nova.jpg) | ![Pyros IV Gameplay](gameplay-2-pyros-iv.jpg) |

---

## 🎮 How to Play

No installation or build tools required — runs directly in any modern browser!

- **Single Player:**
  1. Go to the **Releases** page and download **`blast-drone-v2.0.1.zip`**.
  2. Unzip the folder.
  3. Double-click **`index.html`** to play in your browser!
- **LAN Multiplayer Co-op:**
  1. Double-click **`play-lan.bat`** on Windows (or run `python3 lan-server.py` on Mac/Linux).
  2. Open the printed URL, click **🌐 LAN Multiplayer**, pick a **Server Name**, and click **Host LAN Server**.
  3. Friends on the same network click **🔄 Refresh List** and click **Join**!

---

## 🕹️ Controls

| Action | Default Key / Input |
| :--- | :--- |
| Fly / Altitude *(uses Fuel)* | `W A S D` / `Q` & `Z` |
| Orbit Camera / Zoom | `Right-Drag` / `Scroll Wheel` |
| Fire Laser / Build / Manual Mine Fe & Cu | `Left-Click` |
| Scan Underground Ore | `V` |
| Manual Mine Iron & Copper (Hold) | `C` |
| Pick Up / Drop Explosive | `E` / `G` |
| Explosive Drop Zones / Implosion Trap Zones | `U` / `Y` |
| Toggle 4m Snap-to-Grid / Dismantle (75% Refund) | `T` / `X` |
| Switch Active Drone | `Tab` |
| Store / Explosive Factory / Ammo Factory / Lab / Refinery / Star Map / Saves | `B` / `F` / `O` / `L` / `R` / `M` / `K` |
| Send Wave Early / Pause (Shared in MP) | `N` / `P` |
| **Touchscreen** | Virtual Joystick, Action Pad, 1-Finger Tap/Drag, 2-Finger Pinch |

*(All keyboard controls can be rebound in-game via the **⌨️ Controls** menu.)*

---

## 🛠️ Tech Stack

- **HTML5 / CSS3 / Vanilla JavaScript**
- **[Three.js](https://threejs.org/)** (3D WebGL rendering)
- **Web Audio API** (synthesized ambient soundtrack & sound effects)
- **Python 3 Standard Library** (`lan-server.py` zero-dependency HTTP + WebSocket + UDP LAN discovery server)
