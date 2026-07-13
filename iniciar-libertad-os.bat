@echo off
setlocal
title Libertad OS - Servidor local

cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo No se encontro Node.js instalado.
  echo Instalalo desde https://nodejs.org/ y volve a ejecutar este archivo.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo.
  echo No se encontro npm. Reinstala Node.js y volve a intentar.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Instalando dependencias por primera vez...
  call npm install
  if errorlevel 1 (
    echo.
    echo No se pudieron instalar las dependencias.
    pause
    exit /b 1
  )
)

echo.
echo Iniciando Libertad OS en http://localhost:3000
echo Esta ventana debe quedar abierta mientras uses la app.
echo Para detener el servidor, presiona Ctrl+C o cerra la ventana.
echo.

start "" /b powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 4; Start-Process 'http://localhost:3000'"
call npm run dev

echo.
echo El servidor se detuvo.
pause
