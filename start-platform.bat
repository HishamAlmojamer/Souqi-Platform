@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install the current LTS version from https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js with npm included, then try again.
  pause
  exit /b 1
)

if not exist "node_modules\expo\package.json" (
  echo Installing project dependencies...
  call npm ci
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)

echo Starting PostgreSQL database...
call npm run db:up
if errorlevel 1 (
  echo Could not start the database. Check Docker Desktop, then try again.
  pause
  exit /b 1
)

echo Starting Safeer API and web interface...
call npm run dev
if errorlevel 1 (
  echo The platform stopped with an error.
  pause
  exit /b 1
)
