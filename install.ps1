$ErrorActionPreference = 'Stop'

$Repo = 'LEBGOON-VPN/LEBGOON-VPN'
$Arch = try { [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString() } catch { 'X64' }
$SetupFile = if ($Arch -eq 'Arm64') { 'LEBGOON-VPN-Windows-ARM64-Setup.exe' } else { 'LEBGOON-VPN-Setup.exe' }
$SetupUrl = "https://github.com/$Repo/releases/latest/download/$SetupFile"
$Tmp = Join-Path $env:TEMP ("lebgoon-vpn-" + [guid]::NewGuid().ToString('N'))

function Show-Bar([int]$Pct, [string]$Text) {
  $Pct = [Math]::Max(0, [Math]::Min(100, $Pct))
  $filled = [Math]::Floor($Pct / 5)
  $bar = ('#' * $filled) + ('-' * (20 - $filled))
  $color = if ($Pct -ge 100) { 'Green' } else { 'Magenta' }
  Write-Host ("`r  [$bar] {0,3}%  $Text" -f $Pct).PadRight(76) -NoNewline -ForegroundColor $color
}

function Download-WithProgress([string]$Url, [string]$OutFile, [int]$StartPct, [int]$SpanPct, [double]$FallbackTotal) {
  Add-Type -AssemblyName System.Net.Http
  $handler = New-Object System.Net.Http.HttpClientHandler
  $handler.AllowAutoRedirect = $true
  $client = New-Object System.Net.Http.HttpClient($handler)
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
        Show-Bar $overall "Downloading $SetupFile ($totStr)"
      }
    } finally {
      $outStream.Dispose()
      $inStream.Dispose()
    }
    return 200
  } finally {
    $client.Dispose()
  }
}

Write-Host ""
Write-Host "  LEBGOON VPN Windows Installer ($Arch) - Natsuki Edition" -ForegroundColor Magenta
Write-Host ""

New-Item -ItemType Directory -Force -Path $Tmp | Out-Null
$TmpSetup = Join-Path $Tmp $SetupFile

try {
  Show-Bar 8 "Downloading $SetupFile..."
  $status = Download-WithProgress $SetupUrl $TmpSetup 10 75 25000000.0
  if ($status -ne 200 -or -not (Test-Path $TmpSetup)) {
    Write-Host ""
    Write-Host "  Could not download $SetupFile (HTTP $status)." -ForegroundColor Red
    Write-Host "  Download directly from: https://github.com/$Repo/releases/latest" -ForegroundColor Yellow
    exit 1
  }

  $hdr = [System.IO.File]::ReadAllBytes($TmpSetup)[0..1]
  if ($hdr.Length -ne 2 -or $hdr[0] -ne 0x4D -or $hdr[1] -ne 0x5A) {
    Write-Host ""
    Write-Host "  Downloaded file is not a valid Windows executable." -ForegroundColor Red
    exit 1
  }

  Show-Bar 90 "Installing LEBGOON VPN (no Node.js needed)..."
  $proc = Start-Process -FilePath $TmpSetup -ArgumentList '/SILENT /NORESTART' -Wait -PassThru
  if ($proc.ExitCode -ne 0) {
    Write-Host ""
    Write-Host "  Installer exited with code $($proc.ExitCode)." -ForegroundColor Red
    exit $proc.ExitCode
  }

  Show-Bar 100 "LEBGOON VPN installed!"
  Write-Host ""
} finally {
  Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
}

Write-Host ""
Write-Host "Installed LEBGOON VPN (Desktop & Start Menu shortcuts ready)." -ForegroundColor Green
Write-Host ""
