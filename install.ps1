$ErrorActionPreference = 'Stop'

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 -bor 12288
} catch {
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
}

$Repo = 'lebgoon/lebgoon-vpn'
$Arch = try { [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString() } catch { 'X64' }
$SetupFile = if ($Arch -eq 'Arm64') { 'LEBGOON-VPN-Windows-ARM64-Setup.exe' } else { 'LEBGOON-VPN-Setup.exe' }
$StandaloneFile = if ($Arch -eq 'Arm64') { 'LEBGOON-VPN-ARM64.exe' } else { 'LEBGOON-VPN.exe' }
$SetupUrl = "https://github.com/$Repo/releases/latest/download/$SetupFile"
$StandaloneUrl = "https://github.com/$Repo/releases/latest/download/$StandaloneFile"
$TarballUrl = "https://codeload.github.com/$Repo/tar.gz/main"
$Tmp = Join-Path $env:TEMP ("lebgoon-vpn-" + [guid]::NewGuid().ToString('N'))

function Show-Bar([int]$Pct, [string]$Text) {
  $Pct = [Math]::Max(0, [Math]::Min(100, $Pct))
  $filled = [Math]::Floor($Pct / 5)
  $bar = ('#' * $filled) + ('-' * (20 - $filled))
  $color = if ($Pct -ge 100) { 'Green' } else { 'Magenta' }
  Write-Host ("`r  [{0}] {1,3}%  {2}" -f $bar, $Pct, $Text).PadRight(76) -NoNewline -ForegroundColor $color
}

function Test-PeHeader([string]$Path) {
  if (-not (Test-Path $Path)) { return $false }
  $fs = [System.IO.File]::OpenRead($Path)
  try {
    if ($fs.Length -lt 1024) { return $false }
    $b0 = $fs.ReadByte()
    $b1 = $fs.ReadByte()
    return ($b0 -eq 0x4D -and $b1 -eq 0x5A)
  } finally {
    $fs.Dispose()
  }
}

function Download-WithProgress([string]$Url, [string]$OutFile, [string]$Label, [int]$StartPct, [int]$SpanPct, [double]$FallbackTotal) {
  Add-Type -AssemblyName System.Net.Http
  $handler = New-Object System.Net.Http.HttpClientHandler
  $handler.AllowAutoRedirect = $true
  $client = New-Object System.Net.Http.HttpClient($handler)
  $client.Timeout = [TimeSpan]::FromMinutes(10)
  $client.DefaultRequestHeaders.UserAgent.ParseAdd('LEBGOON-VPN-Installer')
  try {
    $resp = $client.GetAsync($Url, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
    if (-not $resp.IsSuccessStatusCode) {
      return [int]$resp.StatusCode
    }
    $total = $resp.Content.Headers.ContentLength
    $est = if ($total -and $total -gt 0) { [double]$total } else { $FallbackTotal }
    $inStream = $resp.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
    $outStream = [System.IO.File]::Create($OutFile)
    try {
      $buf = New-Object byte[] 65536
      $got = 0L
      while (($read = $inStream.Read($buf, 0, $buf.Length)) -gt 0) {
        $outStream.Write($buf, 0, $read)
        $got += $read
        $dlPct = [Math]::Min(99, [Math]::Floor(($got / $est) * 100))
        $overall = $StartPct + [Math]::Floor(($dlPct / 100.0) * $SpanPct)
        $mb = "{0:N1}" -f ($got / 1MB)
        $totStr = if ($total -and $total -gt 0) { "$mb/{0:N1} MB" -f ($total / 1MB) } else { "$mb MB" }
        Show-Bar $overall "Downloading $Label ($totStr)"
      }
    } finally {
      $outStream.Dispose()
      $inStream.Dispose()
    }
    return 200
  } catch {
    return 0
  } finally {
    $client.Dispose()
  }
}

function Install-StandaloneExe([string]$ExePath) {
  $installDir = Join-Path $env:LOCALAPPDATA 'LEBGOON VPN'
  New-Item -ItemType Directory -Force -Path $installDir | Out-Null
  $destExe = Join-Path $installDir 'LEBGOON-VPN.exe'
  Copy-Item -Path $ExePath -Destination $destExe -Force

  $shim = "@echo off`r`n""%~dp0LEBGOON-VPN.exe"" %*`r`n"
  [System.IO.File]::WriteAllText((Join-Path $installDir 'lebgoon.cmd'), $shim, [System.Text.Encoding]::ASCII)
  [System.IO.File]::WriteAllText((Join-Path $installDir 'lebgoon-vpn.cmd'), $shim, [System.Text.Encoding]::ASCII)

  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  if ([string]::IsNullOrEmpty($userPath)) { $userPath = '' }
  $parts = $userPath -split ';' | Where-Object { $_ -and $_.Trim() -ne '' }
  if (-not ($parts | Where-Object { $_.TrimEnd('\').ToLowerInvariant() -eq $installDir.ToLowerInvariant() })) {
    $newPath = if ($userPath) { ($userPath.TrimEnd(';') + ';' + $installDir) } else { $installDir }
    [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
    $env:Path = $env:Path.TrimEnd(';') + ';' + $installDir
  }

  try {
    $shell = New-Object -ComObject WScript.Shell
    $desktop = [Environment]::GetFolderPath('Desktop')
    $programs = [Environment]::GetFolderPath('Programs')
    foreach ($dir in @($desktop, $programs)) {
      if ($dir -and (Test-Path $dir)) {
        $lnk = $shell.CreateShortcut((Join-Path $dir 'LEBGOON VPN.lnk'))
        $lnk.TargetPath = $destExe
        $lnk.WorkingDirectory = $installDir
        $lnk.IconLocation = "$destExe,0"
        $lnk.Description = 'LEBGOON VPN (Natsuki Edition)'
        $lnk.Save()
      }
    }
  } catch {}
}

Write-Host ""
Write-Host "  LEBGOON VPN Windows Installer ($Arch) - Natsuki Edition" -ForegroundColor Magenta
Write-Host ""

New-Item -ItemType Directory -Force -Path $Tmp | Out-Null
$TmpSetup = Join-Path $Tmp $SetupFile
$TmpStandalone = Join-Path $Tmp $StandaloneFile

try {
  $localExe = $null
  if ($PSScriptRoot) {
    $cand = Join-Path $PSScriptRoot 'dist-exe\LEBGOON-VPN.exe'
    if (Test-PeHeader $cand) { $localExe = $cand }
  }

  Show-Bar 8 "Checking $SetupFile..."
  $status = Download-WithProgress $SetupUrl $TmpSetup $SetupFile 10 75 28000000.0
  if ($status -eq 200 -and (Test-PeHeader $TmpSetup)) {
    Show-Bar 90 "Installing LEBGOON VPN..."
    $proc = Start-Process -FilePath $TmpSetup -ArgumentList '/SILENT /NORESTART' -Wait -PassThru
    if ($proc.ExitCode -ne 0) {
      Write-Host ""
      Write-Host "  Installer exited with code $($proc.ExitCode)." -ForegroundColor Red
      exit $proc.ExitCode
    }
    Show-Bar 100 "LEBGOON VPN installed!"
    Write-Host ""
  } else {
    Show-Bar 15 "Fetching standalone $StandaloneFile..."
    $exeStatus = Download-WithProgress $StandaloneUrl $TmpStandalone $StandaloneFile 15 72 88000000.0
    if ($exeStatus -eq 200 -and (Test-PeHeader $TmpStandalone)) {
      Show-Bar 92 "Installing standalone executable & shortcuts..."
      Install-StandaloneExe $TmpStandalone
      Show-Bar 100 "LEBGOON VPN installed!"
      Write-Host ""
    } elseif ($localExe) {
      Show-Bar 92 "Installing local LEBGOON-VPN.exe..."
      Install-StandaloneExe $localExe
      Show-Bar 100 "LEBGOON VPN installed!"
      Write-Host ""
    } elseif ((Get-Command npm -ErrorAction SilentlyContinue) -and (Get-Command node -ErrorAction SilentlyContinue)) {
      Show-Bar 60 "Installing CLI globally via npm..."
      $npmProc = Start-Process -FilePath 'npm.cmd' -ArgumentList @('install', '-g', '--force', '--no-audit', '--no-fund', $TarballUrl) -Wait -PassThru -NoNewWindow
      if ($npmProc.ExitCode -ne 0) {
        Write-Host ""
        Write-Host "  npm installation failed (exit code $($npmProc.ExitCode))." -ForegroundColor Red
        exit $npmProc.ExitCode
      }
      Show-Bar 100 "LEBGOON VPN CLI installed!"
      Write-Host ""
    } else {
      Write-Host ""
      Write-Host "  Could not download $SetupFile (HTTP $status) or $StandaloneFile (HTTP $exeStatus)." -ForegroundColor Red
      Write-Host "  Upload LEBGOON-VPN.exe to: https://github.com/$Repo/releases" -ForegroundColor Yellow
      exit 1
    }
  }
} finally {
  Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
}

Write-Host ""
Write-Host "Installed LEBGOON VPN! Launch from Desktop shortcut or run: lebgoon gui" -ForegroundColor Green
Write-Host ""
