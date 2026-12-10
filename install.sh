#!/usr/bin/env sh
set -eu

REPO="LEBGOON-VPN/LEBGOON-VPN"
URL="https://codeload.github.com/$REPO/tar.gz/main"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lebgoon-vpn.XXXXXX")
TGZ="$TMP/lebgoon-vpn.tar.gz"
trap 'rm -rf "$TMP"' EXIT INT TERM

printf '\n  \033[95m🎀 LEBGOON VPN Installer (Natsuki Edition)\033[0m\n\n'
printf '  \033[95m[█░░░░░░░░░░░░░░░░░░░]\033[0m   5%%  Checking Node.js 18.18+...\033[K'

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  printf '\n\nError: Node.js 18.18+ and npm are required.\n' >&2
  printf 'Install Node.js from https://nodejs.org or download a standalone release package:\n' >&2
  printf '  https://github.com/%s/releases/latest\n\n' "$REPO" >&2
  exit 1
fi

NODE_VER=$(node -p 'process.versions.node')
NODE_MAJ=$(printf '%s' "$NODE_VER" | cut -d. -f1)
NODE_MIN=$(printf '%s' "$NODE_VER" | cut -d. -f2)
if [ "$NODE_MAJ" -lt 18 ] || { [ "$NODE_MAJ" -eq 18 ] && [ "$NODE_MIN" -lt 18 ]; }; then
  printf '\n\nError: Node.js 18.18+ is required (found %s).\n' "$NODE_VER" >&2
  exit 1
fi

printf '\r  \033[95m[███░░░░░░░░░░░░░░░░░]\033[0m  15%%  Downloading LEBGOON VPN...\033[K'

node -e '
const fs = require("node:fs");
(async () => {
  const url = process.argv[1];
  const dest = process.argv[2];
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error("HTTP " + res.status);
  const total = Number(res.headers.get("content-length")) || 0;
  const est = total || 4_000_000;
  const out = fs.createWriteStream(dest);
  const reader = res.body.getReader();
  let got = 0;
  const draw = (pct, mb, totMb) => {
    const filled = Math.floor(pct / 5);
    const bar = "█".repeat(filled) + "░".repeat(20 - filled);
    const sizeStr = totMb ? `${mb}/${totMb} MB` : `${mb} MB`;
    process.stdout.write(`\r  \x1b[95m[${bar}]\x1b[0m ${String(pct).padStart(3)}%  Downloading (${sizeStr})\x1b[K`);
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    out.write(value);
    const dlPct = total ? Math.min(99, Math.floor((got / total) * 100)) : Math.min(98, Math.floor((got / est) * 100));
    const overall = 15 + Math.floor(dlPct * 0.60);
    draw(overall, (got / 1048576).toFixed(1), total ? (total / 1048576).toFixed(1) : "");
  }
  await new Promise((r) => out.end(r));
  draw(75, (got / 1048576).toFixed(1), total ? (total / 1048576).toFixed(1) : "");
})().catch((e) => { console.error("\nDownload failed:", e.message); process.exit(1); });
' "$URL" "$TGZ"

PREFIX=$(npm prefix -g 2>/dev/null || npm config get prefix 2>/dev/null || true)
SUDO=""
if [ -n "$PREFIX" ] && [ ! -w "$PREFIX" ] && [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
fi

printf '\r  \033[95m[████████████████░░░░]\033[0m  80%%  Installing packages globally...\033[K'
$SUDO npm install -g --force --no-audit --no-fund --loglevel=error "$TGZ" >/dev/null

printf '\r  \033[92m[████████████████████]\033[0m 100%%  LEBGOON VPN installed!\033[K\n\n'

if ! command -v lebgoon >/dev/null 2>&1 && [ -n "$PREFIX" ]; then
  printf 'Note: Add npm global bin to your PATH if "lebgoon" is not found:\n'
  printf '  export PATH="%s/bin:$PATH"\n\n' "$PREFIX"
fi

printf 'Activate & Quick Start:\n'
printf '  lebgoon              Open interactive Natsuki TUI dashboard\n'
printf '  lebgoon gui          Open pink glassmorphism desktop console\n'
printf '  lebgoon login        Sign in with your Firefox / Mozilla account\n'
printf '  lebgoon proxy        Start local SOCKS5 + HTTP proxy (127.0.0.1:1080)\n'
printf '  lebgoon global       Activate system-wide VPN (lebgoon0 TUN mode)\n'
printf '  lebgoon doctor       Check login, token & data quota\n\n'
