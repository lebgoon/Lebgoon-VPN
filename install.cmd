@echo off
setlocal EnableExtensions
title LEBGOON VPN Installer (Natsuki Edition)

set "REPO=lebgoon/lebgoon-vpn"
set "RAW_PS1=https://raw.githubusercontent.com/%REPO%/main/install.ps1"
set "TGZ_URL=https://codeload.github.com/%REPO%/tar.gz/main"
set "WORK_DIR=%TEMP%\lebgoon-vpn-%RANDOM%%RANDOM%"
set "PS1_FILE=%WORK_DIR%\install.ps1"
set "PS_CMD=powershell"

where powershell >nul 2>&1
if errorlevel 1 (
  if exist "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" (
    set "PS_CMD=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
  ) else (
    set "PS_CMD="
  )
)

echo.
echo   LEBGOON VPN - Windows Setup (Natsuki Edition)
echo   ==============================================
echo.

if exist "%~dp0install.ps1" if defined PS_CMD (
  echo   [*] Running local Windows installer...
  "%PS_CMD%" -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
  set "RC=%ERRORLEVEL%"
  goto :done
)

if defined PS_CMD (
  mkdir "%WORK_DIR%" >nul 2>&1
  echo   [*] Downloading Windows installer script...
  "%PS_CMD%" -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; (New-Object Net.WebClient).DownloadFile($env:RAW_PS1, $env:PS1_FILE)" >nul 2>&1
  if exist "%PS1_FILE%" (
    "%PS_CMD%" -NoProfile -ExecutionPolicy Bypass -File "%PS1_FILE%"
    set "RC=%ERRORLEVEL%"
    rmdir /s /q "%WORK_DIR%" >nul 2>&1
    goto :done
  )
  rmdir /s /q "%WORK_DIR%" >nul 2>&1
)

echo   [*] Falling back to npm CLI installation...
where node >nul 2>&1
if errorlevel 1 goto :need_node
where npm >nul 2>&1
if errorlevel 1 goto :need_node

set "TGZ=%TEMP%\lebgoon-vpn-%RANDOM%.tar.gz"
node -e "const fs=require('node:fs');fetch(process.argv[1],{redirect:'follow'}).then(async r=>{if(!r.ok)throw new Error('HTTP '+r.status);const b=Buffer.from(await r.arrayBuffer());fs.writeFileSync(process.argv[2],b);}).catch(e=>{console.error('Download failed:',e.message);process.exit(1);});" "%TGZ_URL%" "%TGZ%"
if errorlevel 1 (
  del /q "%TGZ%" >nul 2>&1
  set "RC=1"
  goto :done
)

call npm install -g --force --no-audit --no-fund --loglevel=error "%TGZ%"
set "RC=%ERRORLEVEL%"
del /q "%TGZ%" >nul 2>&1
goto :done

:need_node
echo.
echo   Error: PowerShell installer could not reach GitHub and Node.js is not installed.
echo   Download LEBGOON-VPN.exe directly from:
echo     https://github.com/%REPO%/releases/latest
echo.
set "RC=1"

:done
if not "%RC%"=="0" (
  echo.
  echo   Setup failed ^(exit code %RC%^).
  if "%~1"=="" pause
  exit /b %RC%
)

echo.
echo   Installation complete!
if "%~1"=="" pause
endlocal
exit /b 0
