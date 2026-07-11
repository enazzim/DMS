@echo off
echo =========================================
echo Killing existing process on port 5173...
FOR /F "tokens=5" %%a IN ('netstat -aon ^| findstr :5173 ^| find "LISTENING"') DO (
    taskkill /F /PID %%a >nul 2>&1
)
echo =========================================
echo Starting DMS Frontend (Vite + React)...
echo =========================================
cd dms-frontend
call npm run dev
pause
