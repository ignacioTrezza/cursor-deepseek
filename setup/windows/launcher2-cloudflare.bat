@echo off
title cursor-deepseek LAUNCHER2 (Cloudflare - EXPERIMENTAL)
echo ========================================
echo   cursor-deepseek LAUNCHER2 (Cloudflare)
echo   EXPERIMENTAL - no reemplaza a launcher.bat
echo ========================================
echo.

cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher2-cloudflare.ps1"
set EXITCODE=%ERRORLEVEL%

echo.
if %EXITCODE% NEQ 0 (
    echo El script termino con error (codigo: %EXITCODE%).
) else (
    echo El launcher termino inesperadamente.
)
echo.
pause
