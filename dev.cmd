@echo off
rem Starts the Django API and the Next.js site, each in its own window.
start "Lightfoot API (Django)" cmd /k "cd /d %~dp0backend && .venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000"
start "Lightfoot site (Next.js)" cmd /k "cd /d %~dp0frontend && npm run dev"
echo.
echo   Website:       http://localhost:3000
echo   Curator admin: http://127.0.0.1:8000/admin/
echo.
