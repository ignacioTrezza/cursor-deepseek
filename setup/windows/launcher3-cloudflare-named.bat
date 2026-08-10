@echo off
title cursor-deepseek LAUNCHER3 (Named Tunnel)
echo ========================================
echo   cursor-deepseek LAUNCHER3 (Named Tunnel)
echo   Cloudflare Tunnel con cuenta + dominio propio
echo ========================================
echo.

cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher3-cloudflare-named.ps1"
set EXITCODE=%ERRORLEVEL%

echo.
if %EXITCODE% NEQ 0 (
    echo El script termino con error (codigo: %EXITCODE%).
) else (
    echo El launcher termino inesperadamente.
)
echo.
pause
