@echo off
REM Batch file to start Spirit Stock Application (Backend and Frontend)
REM This script starts both the Django backend and React frontend

echo ========================================
echo Starting Spirit Stock Application
echo ========================================
echo.

REM Get the directory where this batch file is located
set "SCRIPT_DIR=%~dp0"
set "BACKEND_DIR=%SCRIPT_DIR%Spirit-Stock-Backend"
set "FRONTEND_DIR=%SCRIPT_DIR%Spirit-Stock-Frontend"

REM Check if directories exist
if not exist "%BACKEND_DIR%" (
    echo ERROR: Backend directory not found: %BACKEND_DIR%
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%" (
    echo ERROR: Frontend directory not found: %FRONTEND_DIR%
    pause
    exit /b 1
)

echo Starting Backend Server...
echo.

REM Check for virtual environment in common locations
set "VENV_FOUND=0"
if exist "%BACKEND_DIR%\venv\Scripts\activate.bat" (
    set "VENV_PATH=%BACKEND_DIR%\venv\Scripts\activate.bat"
    set "VENV_FOUND=1"
) else if exist "%SCRIPT_DIR%venv\Scripts\activate.bat" (
    set "VENV_PATH=%SCRIPT_DIR%venv\Scripts\activate.bat"
    set "VENV_FOUND=1"
)

REM Start Backend in a new window
if %VENV_FOUND%==1 (
    echo Using virtual environment: %VENV_PATH%
    start "Spirit Stock - Backend Server" cmd /k "cd /d %BACKEND_DIR% && call %VENV_PATH% && python manage.py runserver && pause"
) else (
    echo No virtual environment found. Using system Python.
    echo WARNING: Make sure Python and Django are installed!
    start "Spirit Stock - Backend Server" cmd /k "cd /d %BACKEND_DIR% && python manage.py runserver && pause"
)

REM Wait a moment for backend to start
timeout /t 2 /nobreak >nul

echo.
echo Starting Frontend Server...
echo.

REM Check if node_modules exists, if not, prompt to install
if not exist "%FRONTEND_DIR%\node_modules" (
    echo WARNING: node_modules not found!
    echo Installing dependencies first...
    start "Spirit Stock - Installing Frontend Dependencies" cmd /k "cd /d %FRONTEND_DIR% && npm install && pause"
    timeout /t 5 /nobreak >nul
)

REM Start Frontend in a new window
start "Spirit Stock - Frontend Server" cmd /k "cd /d %FRONTEND_DIR% && npm run dev && pause"

REM Wait a moment for frontend to start, then open browser
echo Waiting for frontend server to start...
timeout /t 5 /nobreak >nul
start http://localhost:5173/

echo.
echo ========================================
echo Both servers are starting!
echo ========================================
echo.
echo Backend: http://localhost:8000 (or check the backend window)
echo Frontend: http://localhost:5173 (or check the frontend window)
echo.
echo Browser should open automatically at http://localhost:5173/
echo Two new windows have opened - one for backend and one for frontend.
echo Close those windows to stop the servers.
echo.
pause
