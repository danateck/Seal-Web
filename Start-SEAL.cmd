@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1 || (
  echo Install Node.js 22.12+ or 24 and start MongoDB Community first.
  pause
  exit /b 1
)
if not exist "dist\server.cjs" (
  echo Extract the whole ZIP to a writable local folder before running SEAL.
  pause
  exit /b 1
)
echo SEAL local service - leave this window open. Press Ctrl+C to stop.
echo http://127.0.0.1:4317
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start http://127.0.0.1:4317"
node dist\server.cjs
if errorlevel 1 pause
