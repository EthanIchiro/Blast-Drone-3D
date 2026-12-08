@echo off
title BLAST DRONE 3D - LAN Multiplayer Server
echo Starting BLAST DRONE 3D LAN Server...
start "" http://localhost:8765
python "%~dp0lan-server.py"
pause
