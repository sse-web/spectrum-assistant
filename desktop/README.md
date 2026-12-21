# Spectrum Agent OS (Desktop Edition — No Ollama Required)

A completely rebuilt, 100% offline Windows desktop AI assistant modeled on the JARVIS Agent OS workflow—embedding **llama.cpp (`node-llama-cpp`)**, **Whisper ONNX (`@huggingface/transformers`)**, and **Kokoro-82M (`kokoro-js`)** directly inside Electron so users never need to install Ollama or use cloud API keys.

## What's Inside (All 5 Upgrades)
1. **Live Call Receptionist HUD**: Radial audio visualizer, live Whisper on-device transcript, tomorrow's `9:00 AM`–`5:00 PM` calendar with live `FREE` / `BUSY` / `BOOKED` slots, and a 1-click Test Call Simulator.
2. **Spectrum City (3D Client Skyline)**: Interactive HTML5 Canvas 3D tower city (Cyan = active, Amber = cooling, Red = quiet 30+ days) that scans quiet clients and drafts personalized follow-ups into your local Second Brain for review.
3. **Self-Writing Skills (Isolated JS Sandbox)**: Describe any repeated job in one sentence; Spectrum writes JavaScript, tests it inside an isolated `node:vm` sandbox (no network, no filesystem, 300ms timeout), and installs it live.
4. **Command Center & Second Brain**: Mission-control KPIs, `0 B` sent to cloud counter, live activity feed, open tasks, local cosine-similarity vector search, and live CPU/RAM telemetry.
5. **Windows PC Control & Call Prep**: Pulls a client's Second Brain dossier, writes a structured agenda file, opens it in Windows Notepad, starts a 30-minute focus timer, and exposes direct Windows actions.

## Running & Building on Windows
```bash
npm install
npm test
npm run dev      # Run Electron desktop app locally
npm run dist     # Build Windows NSIS installer (.exe) in release/
```

## Previewing the UI on Your Phone Browser
```bash
npm run dev:web  # Starts Vite on 0.0.0.0:5173 with built-in browser preview mode
```
Open `http://<your-pc-ip>:5173` on your phone (or forward port `5173` in GitHub Codespaces) to test the full UI interactively on mobile.
