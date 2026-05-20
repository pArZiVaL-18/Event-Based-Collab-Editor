@echo off
title CollabCode - Real-Time Collaborative Editor
cls

echo ======================================================================
echo                COLLABCODE REAL-TIME EDITOR LAUNCHER                   
echo ======================================================================
echo.

:: Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js was not found on this system.
    echo Please install Node.js v18 or higher to run this project.
    echo Website: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo [1/3] Validating Node.js environment...
node --version
echo.

:: Check and install dependencies if node_modules are missing
set INSTALL_NEEDED=0

if not exist node_modules (
    set INSTALL_NEEDED=1
)
if not exist server\node_modules (
    set INSTALL_NEEDED=1
)
if not exist client\node_modules (
    set INSTALL_NEEDED=1
)

if %INSTALL_NEEDED%==1 (
    echo [2/3] Missing dependencies detected. Installing node_modules...
    echo This may take a few moments...
    
    echo - Installing root developer tools...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Root npm install failed.
        pause
        exit /b 1
    )
    
    echo - Installing server and client application dependencies...
    call npm run install:all
    if %errorlevel% neq 0 (
        echo [ERROR] Sub-project npm installation failed.
        pause
        exit /b 1
    )
    echo.
    echo [SUCCESS] All dependencies successfully installed!
    echo.
) else (
    echo [2/3] All node_modules verified - skipping installation.
    echo.
)

echo [3/3] Starting Client (Vite) and Server (Socket.IO)...
echo ----------------------------------------------------------------------
echo  - Collaborative server will run on: http://localhost:3001
echo  - Interactive editor UI will run on: http://localhost:5173
echo  - Share the generated Room ID or URL with peers to collaborate!
echo ----------------------------------------------------------------------
echo Press Ctrl+C at any time in this window to stop the servers.
echo.

:: Start concurrent execution
call npm run dev

pause
