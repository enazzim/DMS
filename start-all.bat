@echo off
echo =========================================
echo Starting Design Management System (DMS)
echo =========================================

echo 1. Launching Backend Server...
start "DMS Backend Server" cmd /c "run-backend.bat"

echo 2. Launching Frontend Server...
start "DMS Frontend Server" cmd /c "run-frontend.bat"

echo.
echo Both servers have been launched in separate windows!
echo Please wait a moment for them to initialize.
echo Frontend will be available at http://localhost:5173
pause
