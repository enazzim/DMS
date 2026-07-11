@echo off
echo =========================================
echo Killing existing process on port 8080...
FOR /F "tokens=5" %%a IN ('netstat -aon ^| findstr :8080 ^| find "LISTENING"') DO (
    taskkill /F /PID %%a >nul 2>&1
)
echo =========================================
echo Starting DMS Backend (Spring Boot)...
echo =========================================
cd dms-backend
call gradlew bootRun
pause
