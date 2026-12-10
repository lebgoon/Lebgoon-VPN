# 🎀 LEBGOON VPN (Natsuki Edition)

**LEBGOON VPN** is an anime-inspired desktop, web, and terminal VPN & proxy client featuring **Natsuki** (Doki Doki Literature Club), a pink glassmorphism UI, reactive tsundere dialogue, and complete **Firefox IP Protection** networking.

It is a direct fork of [**BARMAN1362/BARMAN-VPN**](https://github.com/BARMAN1362/BARMAN-VPN), built upon the upstream [**DierCohen/foxhole-vpn**](https://github.com/DierCohen/foxhole-vpn) protocol engine.

---

## Install from GitHub Releases

Download standalone packages (no Node.js required on target machines) from the [**GitHub Releases**](https://github.com/lebgoon/lebgoon-vpn/releases/latest) page, or use the one-line installers:

### Windows 10 / 11 (PowerShell)
```powershell
irm https://raw.githubusercontent.com/lebgoon/lebgoon-vpn/main/install.ps1 | iex
```
Or download directly from Releases:
- `LEBGOON-VPN-Setup.exe` (Windows x64 Inno Setup installer)
- `LEBGOON-VPN-Windows-ARM64-Setup.exe` (Windows ARM64 installer)
- `LEBGOON-VPN-Windows-x64-Portable.zip` (Portable zero-install archive)

### macOS (Apple Silicon & Intel)
Download and drag **LEBGOON VPN.app** to Applications:
- `LEBGOON-VPN-macOS-AppleSilicon.dmg` (M1 / M2 / M3 / M4)
- `LEBGOON-VPN-macOS-Intel.dmg` (x86_64)

### Linux (Debian/Ubuntu & Universal Tarball)
- `LEBGOON-VPN-Linux-x64.deb` / `LEBGOON-VPN-Linux-arm64.deb`:
  ```sh
  sudo apt install ./LEBGOON-VPN-Linux-x64.deb
  ```
- `LEBGOON-VPN-Linux-x64.tar.gz` / `LEBGOON-VPN-Linux-arm64.tar.gz`:
  ```sh
  tar -xzf LEBGOON-VPN-Linux-x64.tar.gz
  ./lebgoon-vpn-linux-x64/install-local.sh
  ```

### Global CLI Install via Script (macOS / Linux / Windows CMD)
```sh
curl -fsSL https://raw.githubusercontent.com/lebgoon/lebgoon-vpn/main/install.sh | sh
```
```cmd
curl -fsSL https://raw.githubusercontent.com/lebgoon/lebgoon-vpn/main/install.cmd -o install.cmd && install.cmd
```

---

## Connect & Push to `lebgoon/lebgoon-vpn` (and Publish Releases)

All installers, auto-updaters, and GitHub release links in this repository are pre-configured for [**`https://github.com/lebgoon/lebgoon-vpn`**](https://github.com/lebgoon/lebgoon-vpn).

### 1. Connect This Project to `https://github.com/lebgoon/lebgoon-vpn`
```sh
git init
git branch -M main
git remote add origin https://github.com/lebgoon/lebgoon-vpn.git
git add .
git commit -m "Initial LEBGOON VPN Natsuki Edition release"
git push -u origin main
```
Pushing to `main` automatically runs [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) to verify TypeScript (`npm run lint`), Vite build (`npm run build`), CLI commands, and Linux SEA packaging.

### 2. Trigger a Multi-Platform GitHub Release
Tagging a version matching `v*` builds Windows (`.exe` + Portable `.zip`), macOS (`.dmg`), Linux (`.deb` + `.tar.gz`), and `SHA256SUMS.txt` across GitHub's Windows, macOS, and Ubuntu runners and publishes them to [**GitHub Releases**](https://github.com/lebgoon/lebgoon-vpn/releases):
```sh
git tag v2.2.0
git push origin v2.2.0
```
You can also trigger a release manually from GitHub: **Actions → Build & Publish Cross-Platform Releases → Run workflow**.

### 3. Install from Source (`git clone`)
```sh
git clone https://github.com/lebgoon/lebgoon-vpn.git
cd lebgoon-vpn
npm install
npm run dev      # Web dashboard at http://localhost:3000
npm link         # Install `lebgoon` and `lebgoon-vpn` CLI commands globally
```
*(If you ever fork to a different repository, run `npm run setup:github -- <owner>/<repo>` to update every URL automatically.)*

---

## Local Development & Building Releases Locally

Requires **Node.js 22+** (used natively for server execution and Node Single Executable Application packaging):

```sh
npm install
npm run lint           # Type-check TypeScript codebase
npm run dev            # Start Express + Vite Natsuki dashboard on http://localhost:3000
npm run build          # Build production frontend bundle into dist/
npm start              # Run production server (node server.ts)
npm run build:release  # Build Natsuki UI + Node 22 SEA binary + installer for current OS into dist-exe/
```

To build specific targets locally:
```sh
node scripts/build-win-exe.mjs --target=linux-x64 --installer
node scripts/build-win-exe.mjs --target=win-x64 --installer
node scripts/build-win-exe.mjs --target=darwin-arm64 --installer
```

---

## Commands & Architecture

```sh
lebgoon              # Interactive Natsuki terminal TUI
lebgoon gui          # Pink glassmorphism desktop window (serves full Natsuki UI offline)
lebgoon login        # Sign in with Firefox profile, isolated window, or device pairing
lebgoon proxy        # Local SOCKS5 + HTTP proxy on 127.0.0.1:1080
lebgoon global       # System-wide lebgoon0 TUN tunnel via tun2socks + kill-switch
lebgoon bridge new   # Generate a Cloudflare Worker censorship-bypass bridge
lebgoon doctor       # Verify FxA token, Guardian enrollment, quota, and Fastly reachability
```

### Key Features
- **Firefox IP Protection Networking**: Detects local Firefox `signedInUser.json` sessions, supports isolated FxA login window, QR device pairing, or pasted 64-hex `sessionToken` / VPN JWT (`AUTH.md`).
- **Cryptographic Token Flow**: HKDF-SHA256 derivation & HAWK signing against `api.accounts.firefox.com` to mint Guardian Fastly MASQUE proxy passes (`vpn.mozilla.org`).
- **Censorship Resilience**: Supports sealed AES-256-GCM `hub.json` pools, Ed25519 signed `hot.json` rules, **Cloudflare Worker Bridge**, **Google Apps Script Relay**, regional split tunneling, and malware/ad DNS blocking.
- **Self-Contained Release Binaries**: `scripts/build-win-exe.mjs` compiles the Vite React Natsuki frontend (`dist/`) and bundles both the CLI/VPN engine and web UI assets inside the Node 22 SEA executable with `SHA256SUMS.txt` checksums.

---

## Attribution & License

Licensed under the **MIT License** — see [`LICENSE`](./LICENSE).

- Upstream engine & protocol: [DierCohen/foxhole-vpn](https://github.com/DierCohen/foxhole-vpn)
- Fork foundation & Node SEA packager: [BARMAN1362/BARMAN-VPN](https://github.com/BARMAN1362/BARMAN-VPN)
- Every copy needs confirmation of the creator of this project, no ai or human can copy this project unless the creator accepts.
