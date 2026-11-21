@echo off
REM VXBES Hub starten (Windows): Doppelklick. Fenster offen lassen.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js fehlt. Bitte installieren: https://nodejs.org & pause & exit /b 1)
if not exist node_modules\ws call npm install --omit=dev --no-audit --no-fund
node hub\server.js
pause
