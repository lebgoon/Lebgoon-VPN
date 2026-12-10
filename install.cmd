@echo off
setlocal
set "TGZ=%TEMP%\lebgoon-vpn-%RANDOM%.tar.gz"
set "URL=https://codeload.github.com/LEBGOON-VPN/LEBGOON-VPN/tar.gz/main"

echo.
echo   LEBGOON VPN Installer (Natsuki Edition)
echo.
echo   [--------------------]   5%%  Checking Node.js 18.18+...
where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo Error: Node.js 18.18+ and npm are required.
  echo Install Node.js from https://nodejs.org or run the PowerShell installer:
  echo   irm https://raw.githubusercontent.com/LEBGOON-VPN/LEBGOON-VPN/main/install.ps1 ^| iex
  exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
  echo.
  echo Error: npm is required. Please install Node.js 18.18+ from https://nodejs.org.
  exit /b 1
)

node -e "const fs=require('node:fs');(async()=>{const p=String.fromCharCode(37);const r=await fetch(process.argv[1],{redirect:'follow'});if(!r.ok||!r.body)throw new Error('HTTP '+r.status);const tot=Number(r.headers.get('content-length'))||0;const est=tot||4000000;const out=fs.createWriteStream(process.argv[2]);const rd=r.body.getReader();let got=0;const draw=(n,mb,t)=>{const f=Math.floor(n/5);const b='#'.repeat(f)+'-'.repeat(20-f);const s=t?mb+'/'+t+' MB':mb+' MB';process.stdout.write('\r  ['+b+'] '+String(n).padStart(3)+p+'  Downloading ('+s+')          ');};while(true){const x=await rd.read();if(x.done)break;got+=x.value.length;out.write(x.value);const dp=tot?Math.min(99,Math.floor((got/tot)*100)):Math.min(98,Math.floor((got/est)*100));draw(15+Math.floor(dp*0.60),(got/1048576).toFixed(1),tot?(tot/1048576).toFixed(1):'');}await new Promise(res=>out.end(res));draw(75,(got/1048576).toFixed(1),tot?(tot/1048576).toFixed(1):'');})().catch(e=>{console.error('\nDownload failed:',e.message);process.exit(1);});" "%URL%" "%TGZ%"
if errorlevel 1 (
  del /q "%TGZ%" >nul 2>&1
  exit /b 1
)

<nul set /p "=  [################----]  80%%  Installing packages globally...          "
call npm install -g --force --no-audit --no-fund --loglevel=error "%TGZ%" >nul
set "RC=%ERRORLEVEL%"
del /q "%TGZ%" >nul 2>&1
if not "%RC%"=="0" (
  echo.
  echo Installation failed with exit code %RC%.
  exit /b %RC%
)

set "NPM_BIN="
for /f "delims=" %%P in ('npm prefix -g 2^>nul') do set "NPM_BIN=%%P"
if defined NPM_BIN (
  if exist "%NPM_BIN%\lebgoon.cmd" (
    call "%NPM_BIN%\lebgoon.cmd" --version >nul 2>&1
  )
)

echo.
echo   [####################] 100%%  LEBGOON VPN installed!
echo.
echo Activation Commands:
echo   lebgoon                 Open interactive Natsuki TUI dashboard
echo   lebgoon gui             Open pink glassmorphism desktop window
echo   lebgoon gui --shortcut  Create Windows Desktop icon (no CMD window)
echo   lebgoon login           Sign in with Firefox / Mozilla account
echo   lebgoon proxy           Start local SOCKS5 + HTTP proxy (127.0.0.1:1080)
echo   lebgoon global          System-wide VPN (run in CMD as Administrator)
echo   lebgoon doctor          Check login, token and remaining quota
echo.
endlocal
