@echo off
title Blast Drone: Explosive Defense 3D
echo Launching Blast Drone 3D on http://localhost:8765 ...
start "" "http://localhost:8765/index.html"
cd /d "%~dp0"
python -m http.server 8765
