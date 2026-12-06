# 🚀 BLAST DRONE: Explosive Defense 3D

![BLAST DRONE Cover](cover-630x500.png)

> *An explosive-defense 3D sci-fi strategy game where turrets aren't enough—your bombs are your best weapon.*

Pilot a fuel-powered 3D drone across a galaxy of alien worlds, mine surface and underground ores, synthesize chemical research data, build walled kill-boxes, and defend your Command Cores from relentless alien swarms using factory-built proximity explosives.

---

## ✨ Features

- **💣 Explosive Defense Gameplay:** Auto-turrets are intentionally weak (and barely scratch purple **Void Behemoths**). Build **Explosive Factories** to **Craft 1x** or **Produce Forever** across **1s, 5s, and 10s proximity charges**, **Terrain Blasters**, and more—then haul and deploy them in the path of incoming waves. Standard explosives never damage your own base.
- **🕸️ High-Risk Implosion Net Trap Cells:** Unlock devastating trap cells that pull enemies in and implode for massive damage—destroying the cell and threatening nearby friendly structures.
- **🧱 Reinforced Walls, Snap-to-Grid & Flow-Field Pathfinding:** Snap buildings and walls to a 4m grid (`T`) to build choke points and mazes. Enemies use a 2D flow-field pathfinder to route around walls and rocks (or break through if sealed off).
- **🎯 Hauler Explosive Drop Zones (`U`):** Place custom Drop Zone beacons so autonomous Hauler drones stock your kill-boxes with bombs automatically.
- **🛸 Autonomous Drone Fleet & 6 Fuel Tiers:** Unlock and deploy **Hauler**, **Striker**, and **Prospector** drones, assign AI roles, or press `Tab` to pilot any drone yourself. Keep drones fueled across 6 fuel tiers (from Fuel Cells up to Nuclear Fuel Canisters), with both **Refine 1x** and **Produce Forever** modes in the Fuel Refinery.
- **🛠️ Forcefields, Drone Healers & Building Repair Machines:** Protect your base with energy shield domes, heal drones with green nanite beams, and repair damaged walls, buildings, and your Command Core with golden Building Repair Machines.
- **⛏️ Scan, Drill, Manual Mine & Dismantle:** Scan for hidden underground ore veins (`V`), place **Surface & Underground Drills**, manually mine Iron and Copper (`C`), dismantle buildings for a 75% refund (`X`), and blast 3D terrain rocks with Terrain Blasters.
- **🧪 Chemical Research & Live Stockpile Bars:** Run 4 types of chemical experiments in your **Research Lab** to generate Combustion, Electro-Shield, Bio-Cryo, and Quantum Isotope Data—and see your live **Raw Resources, Money, and Research Data** right inside every machine menu (Store, Factory, Lab, and Refinery).
- **🪐 5 Charted Planets + 10–20 Procedural Worlds:** Travel via **Rocket Fuel Cells + Liquid Oxygen**, or unlock the **Warp Drive** and craft **Warp Fuel Cells** for instant jumps. Losing your Core on one planet triggers an emergency evacuation if you have a surviving Core elsewhere!
- **🎵 Synthesized Sci-Fi Music & Audio:** Ambient space-defense soundtrack built with the Web Audio API, with separate **🎵 Music** and **🔊 Mute** toggles in the top HUD.
- **💾 Multi-File Saves, Autosave, Sandbox Mode & 14 Achievements:** Export/import multiple `.json` save files, rely on automatic background saves, experiment freely in **Sandbox Mode**, or earn **14 persistent Achievements** in normal campaigns.
- **⌨️ Custom Keybinds & 📱 Touchscreen Support:** Rebindable keyboard controls plus full mobile/tablet touch support (virtual joystick, action pad, tap/orbit/pinch gestures).

---

## 📸 Screenshots

| Terra Nova Base Defense | Pyros IV — Implosion Trap vs. Void Behemoth |
| :---: | :---: |
| ![Terra Nova Gameplay](gameplay-1-terra-nova.jpg) | ![Pyros IV Gameplay](gameplay-2-pyros-iv.jpg) |

---

## 🎮 How to Play

No installation, build tools, or server required — runs directly in any modern browser!

1. Go to the **Releases** page and download the version you want.
2. Unzip the folder.
3. Double-click **`index.html`** to launch the game in your browser!

*(Optional: If you prefer running via a local server, you can also run `play.bat` on Windows or `python3 -m http.server 8765` on Mac/Linux.)*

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
| Place Hauler Drop Zones | `U` |
| Toggle 4m Snap-to-Grid | `T` |
| Dismantle Building (75% Refund) | `X` |
| Build Hotbar (Turret, Wall, Drills, Healers, etc.) | `1`–`9`, `0` |
| Switch Active Drone | `Tab` |
| Store / Factory / Lab / Refinery / Star Map / Saves | `B` / `F` / `L` / `R` / `M` / `K` |
| Send Wave Early / Pause | `N` / `P` |
| **Touchscreen** | Virtual Joystick, Action Pad, 1-Finger Tap/Drag, 2-Finger Pinch |

*(All keyboard controls can be rebound in-game via the **⌨️ Controls** menu.)*

---

## 🗂️ Project Structure

```text
├── index.html          # Main game page & HUD layout
├── style.css           # UI, modals, HUD, and touch control styles
├── play.bat            # Windows quick launcher (Python HTTP server)
├── vendor/
│   └── three.min.js    # Three.js r147 (vendored locally)
└── js/
    ├── data.js         # Resources, fuels, buildings, store, planets & procedural generator, achievements
    ├── world.js        # Planet state generation & 3D environment builder
    ├── entities.js     # 3D mesh builders (mothership, drones, buildings, explosives, enemies)
    ├── game.js         # Core game loop, flow-field pathfinding, AI, combat, touch & keyboard input
    ├── ui.js           # HUD rendering, modals, stockpile bars, star map, controls menu, achievements
    ├── saves.js        # Local slots, .json export/import, and autosave system
    └── audio.js        # Web Audio API background music & synthesized sound effects
```

---

## 🛠️ Tech Stack

- **HTML5 / CSS3 / Vanilla JavaScript**
- **[Three.js](https://threejs.org/)** (3D WebGL rendering)
- **Web Audio API** (synthesized ambient soundtrack & sound effects)
