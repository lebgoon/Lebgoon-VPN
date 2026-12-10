#!/usr/bin/env node
// Cross-platform standalone LEBGOON VPN builder (Node 22 SEA, zero Node.js required on target OS).
// Supports:
//   --target=win-x64        -> LEBGOON-VPN.exe + LEBGOON-VPN-Setup.exe + LEBGOON-VPN-Windows-x64-Portable.zip
//   --target=win-arm64      -> LEBGOON-VPN-ARM64.exe + LEBGOON-VPN-Windows-ARM64-Setup.exe
//   --target=darwin-arm64   -> LEBGOON-VPN-macOS-AppleSilicon.dmg (LEBGOON VPN.app)
//   --target=darwin-x64     -> LEBGOON-VPN-macOS-Intel.dmg (LEBGOON VPN.app)
//   --target=linux-x64      -> LEBGOON-VPN-Linux-x64.deb + LEBGOON-VPN-Linux-x64.tar.gz
//   --target=linux-arm64    -> LEBGOON-VPN-Linux-arm64.deb + LEBGOON-VPN-Linux-arm64.tar.gz
//   --targets=a,b or --all  -> Build multiple targets in one run using a shared SEA blob.

import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, posix, resolve } from "node:path";
import { deflateRawSync } from "node:zlib";
import * as esbuild from "esbuild";
import { writeLebgoonIco, writeLebgoonPng } from "./make-ico.mjs";

const ROOT = resolve(".");
const BUILD_DIR = join(ROOT, "build-sea");
const OUT_DIR = join(ROOT, "dist-exe");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

const ALL_TARGETS = ["win-x64", "win-arm64", "darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64"];

function parseTargets() {
  const argv = process.argv.slice(2);
  if (argv.includes("--all")) return ALL_TARGETS;
  const multi = argv.find((a) => a.startsWith("--targets="));
  if (multi) {
    const list = multi.slice("--targets=".length).split(",").map((s) => s.trim()).filter(Boolean);
    for (const t of list) {
      if (!ALL_TARGETS.includes(t)) throw new Error(`Unsupported target: ${t}`);
    }
    return list;
  }
  const single = argv.find((a) => a.startsWith("--target="));
  if (single) {
    const t = single.slice("--target=".length).trim();
    if (!ALL_TARGETS.includes(t)) throw new Error(`Unsupported target: ${t}`);
    return [t];
  }
  if (argv.includes("--download-win") || argv.includes("--win")) return ["win-x64"];
  const host = `${process.platform === "win32" ? "win" : process.platform}-${process.arch}`;
  return [ALL_TARGETS.includes(host) ? host : "win-x64"];
}

const argvSet = new Set(process.argv.slice(2));
const BUNDLE_ONLY = argvSet.has("--bundle-only");
const BUILD_INSTALLER = argvSet.has("--installer");
const SKIP_WEB = argvSet.has("--skip-web");

function collectAssetFiles(dirPath, keyPrefix, outMap) {
  if (!existsSync(dirPath)) return;
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    const full = join(dirPath, entry.name);
    const key = posix.join(keyPrefix, entry.name);
    if (entry.isDirectory()) {
      collectAssetFiles(full, key, outMap);
    } else if (entry.isFile()) {
      outMap[key] = full;
    }
  }
}

function hasCommand(cmd) {
  try {
    execFileSync("which", [cmd], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function writeChecksums(dir) {
  const files = readdirSync(dir)
    .filter((f) => !f.endsWith(".txt") && statSync(join(dir, f)).isFile())
    .sort();
  if (!files.length) return;
  const lines = files.map((file) => {
    const digest = createHash("sha256").update(readFileSync(join(dir, file))).digest("hex");
    return `${digest}  ${file}`;
  });
  writeFileSync(join(dir, "SHA256SUMS.txt"), `${lines.join("\n")}\n`, "utf8");
  console.log(`Created ${join(dir, "SHA256SUMS.txt")}`);
}

function hostTarget() {
  const os = process.platform === "win32" ? "win" : process.platform;
  return `${os}-${process.arch}`;
}

function patchPeSubsystemGui(filePath) {
  const buf = readFileSync(filePath);
  if (buf.length < 0x100 || buf[0] !== 0x4d || buf[1] !== 0x5a) {
    throw new Error("Target binary is not a valid Windows PE executable");
  }
  const peOffset = buf.readUInt32LE(0x3c);
  if (buf.toString("ascii", peOffset, peOffset + 4) !== "PE\0\0") {
    throw new Error("Missing PE header signature");
  }
  const optOffset = peOffset + 24;
  const magic = buf.readUInt16LE(optOffset);
  if (magic !== 0x020b && magic !== 0x010b) {
    throw new Error(`Unsupported PE optional header magic: 0x${magic.toString(16)}`);
  }
  // Subsystem sits at +68 bytes inside both PE32 and PE32+ Optional Headers; 2 = IMAGE_SUBSYSTEM_WINDOWS_GUI
  buf.writeUInt16LE(2, optOffset + 68);
  buf.writeUInt32LE(0, optOffset + 64);
  // Clear invalidated Authenticode certificate directory entry (equivalent to signtool remove /s)
  const secDirOff = optOffset + (magic === 0x020b ? 144 : 128);
  if (secDirOff + 8 <= buf.length) {
    buf.writeUInt32LE(0, secDirOff);
    buf.writeUInt32LE(0, secDirOff + 4);
  }
  writeFileSync(filePath, buf);
}

async function downloadFile(url, dest) {
  console.log(`Downloading ${url}...`);
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`Failed downloading ${url}: HTTP ${res.status}`);
  const arr = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, arr);
}

async function prepareBaseNodeBinary(target, dest, forceOfficial = false) {
  if (target === hostTarget() && !forceOfficial) {
    copyFileSync(process.execPath, dest);
    if (process.platform !== "win32") chmodSync(dest, 0o755);
    return;
  }

  const ver = process.env.LEBGOON_NODE_VERSION || process.version;
  if (target.startsWith("win-")) {
    const arch = target.split("-")[1];
    await downloadFile(`https://nodejs.org/dist/${ver}/win-${arch}/node.exe`, dest);
    return;
  }

  const tarName = `node-${ver}-${target}`;
  const tgzPath = join(BUILD_DIR, `${tarName}.tar.gz`);
  if (!existsSync(tgzPath)) {
    await downloadFile(`https://nodejs.org/dist/${ver}/${tarName}.tar.gz`, tgzPath);
  }

  const extractDir = join(BUILD_DIR, `extract-${target}`);
  mkdirSync(extractDir, { recursive: true });
  execFileSync("tar", ["-xzf", tgzPath, "-C", extractDir, `${tarName}/bin/node`], { stdio: "inherit" });
  copyFileSync(join(extractDir, tarName, "bin", "node"), dest);
  chmodSync(dest, 0o755);
}

function findInnoCompiler() {
  const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
  const pf = process.env.ProgramFiles || "C:\\Program Files";
  const local = process.env.LocalAppData || "";
  const candidates = [
    join(pf86, "Inno Setup 6", "ISCC.exe"),
    join(pf, "Inno Setup 6", "ISCC.exe"),
    ...(local ? [join(local, "Programs", "Inno Setup 6", "ISCC.exe")] : []),
  ];
  return candidates.find((p) => existsSync(p)) || null;
}

function injectSeaBlob(target, binPath, blobFile) {
  const isWinTarget = target.startsWith("win-");
  const isMacTarget = target.startsWith("darwin-");

  if (isWinTarget && process.platform === "win32") {
    try {
      execFileSync("signtool", ["remove", "/s", binPath], { stdio: "ignore" });
    } catch {
      // Unsigned or signtool absent
    }
  }
  if (isMacTarget && process.platform === "darwin") {
    try {
      execFileSync("codesign", ["--remove-signature", binPath], { stdio: "ignore" });
    } catch {
      // Ignore if unsigned
    }
  }

  const postjectCli = join(ROOT, "node_modules", "postject", "dist", "cli.js");
  const pjArgs = [
    postjectCli,
    binPath,
    "NODE_SEA_BLOB",
    blobFile,
    "--sentinel-fuse",
    `NODE_SEA_FUSE_${"fce680ab2cc467b6e072b8b5df1996b2"}`,
  ];
  if (isMacTarget) {
    pjArgs.push("--macho-segment-name", "NODE_SEA");
  }
  execFileSync(process.execPath, pjArgs, { stdio: "inherit" });

  if (isWinTarget) {
    patchPeSubsystemGui(binPath);
  } else if (isMacTarget && process.platform === "darwin") {
    execFileSync("codesign", ["--force", "--sign", "-", binPath], { stdio: "inherit" });
  }
}

function packageWindows(target, binPath) {
  const arch = target.split("-")[1];
  const icoPath = join(ROOT, "src", "cli", "assets", "lebgoon.ico");
  writeLebgoonIco(icoPath);

  const cmdDir = join(BUILD_DIR, `win-cmd-${arch}`);
  mkdirSync(cmdDir, { recursive: true });
  writeFileSync(join(OUT_DIR, "lebgoon.cmd"), '@echo off\r\n"%~dp0LEBGOON-VPN.exe" %*\r\n', "ascii");
  writeFileSync(join(OUT_DIR, "lebgoon-vpn.cmd"), '@echo off\r\n"%~dp0LEBGOON-VPN.exe" %*\r\n', "ascii");

  if (BUILD_INSTALLER && process.platform === "win32") {
    const iscc = findInnoCompiler();
    if (!iscc) throw new Error("Inno Setup 6 (ISCC.exe) not found");

    const outName = arch === "arm64" ? "LEBGOON-VPN-Windows-ARM64-Setup" : "LEBGOON-VPN-Setup";
    console.log(`Building Windows installer (${outName}.exe)...`);
    execFileSync(
      iscc,
      [
        `/DAppVersion=${pkg.version}`,
        `/DTargetArch=${arch}`,
        `/DOutputName=${outName}`,
        `/DInputExe=${binPath}`,
        join(ROOT, "scripts", "installer.iss"),
      ],
      { stdio: "inherit" },
    );
  }

  if (BUILD_INSTALLER && arch === "x64") {
    const zipStage = join(BUILD_DIR, "win-portable");
    rmSync(zipStage, { recursive: true, force: true });
    mkdirSync(zipStage, { recursive: true });
    copyFileSync(binPath, join(zipStage, "LEBGOON-VPN.exe"));
    copyFileSync(join(OUT_DIR, "lebgoon.cmd"), join(zipStage, "lebgoon.cmd"));
    copyFileSync(join(OUT_DIR, "lebgoon-vpn.cmd"), join(zipStage, "lebgoon-vpn.cmd"));
    copyFileSync(icoPath, join(zipStage, "lebgoon.ico"));
    const zipOut = join(OUT_DIR, "LEBGOON-VPN-Windows-x64-Portable.zip");
    rmSync(zipOut, { force: true });
    if (process.platform === "win32") {
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `Compress-Archive -Path '${zipStage.replace(/'/g, "''")}\\*' -DestinationPath '${zipOut.replace(/'/g, "''")}' -Force`,
        ],
        { stdio: "inherit" },
      );
    } else if (hasCommand("zip")) {
      execFileSync("zip", ["-r", "-q", zipOut, "."], { cwd: zipStage, stdio: "inherit" });
    } else if (hasCommand("python3")) {
      execFileSync(
        "python3",
        [
          "-c",
          `import os, zipfile; z=zipfile.ZipFile(${JSON.stringify(zipOut)}, 'w', zipfile.ZIP_DEFLATED)\nfor f in os.listdir(${JSON.stringify(zipStage)}): z.write(os.path.join(${JSON.stringify(zipStage)}, f), f)\nz.close()`,
        ],
        { stdio: "inherit" },
      );
    }
    if (existsSync(zipOut)) console.log(`Created ${zipOut}`);
  }
}

function buildMacIcns(pngPath, icnsPath) {
  const iconset = join(BUILD_DIR, "lebgoon.iconset");
  rmSync(iconset, { recursive: true, force: true });
  mkdirSync(iconset, { recursive: true });
  const sizes = [
    [16, "icon_16x16.png"],
    [32, "icon_16x16@2x.png"],
    [32, "icon_32x32.png"],
    [64, "icon_32x32@2x.png"],
    [128, "icon_128x128.png"],
    [256, "icon_128x128@2x.png"],
    [256, "icon_256x256.png"],
    [512, "icon_256x256@2x.png"],
    [512, "icon_512x512.png"],
  ];
  for (const [s, name] of sizes) {
    execFileSync("sips", ["-z", String(s), String(s), pngPath, "--out", join(iconset, name)], { stdio: "ignore" });
  }
  execFileSync("iconutil", ["-c", "icns", iconset, "-o", icnsPath], { stdio: "inherit" });
}

async function packageMacos(target, binPath) {
  const arch = target.split("-")[1];
  const label = arch === "arm64" ? "AppleSilicon" : "Intel";
  const stage = join(BUILD_DIR, `mac-${arch}`);
  const appDir = join(stage, "LEBGOON VPN.app");
  const contents = join(appDir, "Contents");
  const macosDir = join(contents, "MacOS");
  const resDir = join(contents, "Resources");

  rmSync(stage, { recursive: true, force: true });
  mkdirSync(macosDir, { recursive: true });
  mkdirSync(resDir, { recursive: true });

  const appExec = join(macosDir, "lebgoon-vpn");
  copyFileSync(binPath, appExec);
  chmodSync(appExec, 0o755);

  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>LEBGOON VPN</string>
  <key>CFBundleExecutable</key>
  <string>lebgoon-vpn</string>
  <key>CFBundleIconFile</key>
  <string>lebgoon</string>
  <key>CFBundleIdentifier</key>
  <string>io.github.lebgoon.lebgoon-vpn</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>LEBGOON VPN</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>${pkg.version}</string>
  <key>CFBundleVersion</key>
  <string>${pkg.version}</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
`;
  writeFileSync(join(contents, "Info.plist"), infoPlist, "utf8");

  if (process.platform === "darwin") {
    const png512 = join(BUILD_DIR, "lebgoon-512.png");
    writeLebgoonPng(png512, 512);
    buildMacIcns(png512, join(resDir, "lebgoon.icns"));
    try { execFileSync("xattr", ["-cr", appDir], { stdio: "ignore" }); } catch {}
    execFileSync("codesign", ["--force", "--deep", "--sign", "-", appDir], { stdio: "inherit" });

    if (BUILD_INSTALLER) {
      symlinkSync("/Applications", join(stage, "Applications"));
      const dmgOut = join(OUT_DIR, `LEBGOON-VPN-macOS-${label}.dmg`);
      console.log(`Building macOS disk image (${dmgOut})...`);
      for (let attempt = 1; attempt <= 4; attempt++) {
        rmSync(dmgOut, { force: true });
        try { execFileSync("hdiutil", ["detach", "/Volumes/LEBGOON VPN", "-force"], { stdio: "ignore" }); } catch {}
        try {
          execFileSync(
            "hdiutil",
            ["create", "-volname", "LEBGOON VPN", "-srcfolder", stage, "-ov", "-format", "UDZO", dmgOut],
            { stdio: "inherit" },
          );
          break;
        } catch (err) {
          if (attempt === 4) throw err;
          console.warn(`hdiutil create failed (attempt ${attempt}/4), retrying after brief pause...`);
          await new Promise((r) => setTimeout(r, 2500 * attempt));
        }
      }
    }
  }
}

function packageLinux(target, binPath) {
  const arch = target.split("-")[1];
  const debArch = arch === "x64" ? "amd64" : "arm64";
  const png256 = join(BUILD_DIR, "lebgoon-256.png");
  writeLebgoonPng(png256, 256);

  const desktopEntry = `[Desktop Entry]
Name=LEBGOON VPN
Comment=VPN client powered by Firefox IP Protection
Exec=/usr/bin/lebgoon-vpn gui
Icon=lebgoon-vpn
Terminal=false
Type=Application
Categories=Network;Utility;
StartupWMClass=LEBGOON VPN
`;

  if (BUILD_INSTALLER) {
    // 1. Portable .tar.gz for all Linux distros (Ubuntu, Fedora, Arch, Alpine, etc.)
    const tarStage = join(BUILD_DIR, `linux-tar-${arch}`);
    const tarInner = join(tarStage, `lebgoon-vpn-linux-${arch}`);
    rmSync(tarStage, { recursive: true, force: true });
    mkdirSync(tarInner, { recursive: true });
    copyFileSync(binPath, join(tarInner, "lebgoon-vpn"));
    chmodSync(join(tarInner, "lebgoon-vpn"), 0o755);
    copyFileSync(png256, join(tarInner, "lebgoon-vpn.png"));
    writeFileSync(join(tarInner, "lebgoon-vpn.desktop"), desktopEntry, "utf8");
    writeFileSync(
      join(tarInner, "install-local.sh"),
      [
        "#!/usr/bin/env sh",
        "set -eu",
        'DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"',
        'mkdir -p "$HOME/.local/bin" "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/256x256/apps"',
        'install -m 755 "$DIR/lebgoon-vpn" "$HOME/.local/bin/lebgoon-vpn"',
        'ln -sf "$HOME/.local/bin/lebgoon-vpn" "$HOME/.local/bin/lebgoon"',
        'install -m 644 "$DIR/lebgoon-vpn.png" "$HOME/.local/share/icons/hicolor/256x256/apps/lebgoon-vpn.png"',
        'sed "s|/usr/bin/lebgoon-vpn|$HOME/.local/bin/lebgoon-vpn|g" "$DIR/lebgoon-vpn.desktop" > "$HOME/.local/share/applications/lebgoon-vpn.desktop"',
        'echo "Installed LEBGOON VPN to $HOME/.local/bin/lebgoon-vpn"',
        "",
      ].join("\n"),
      "utf8",
    );
    chmodSync(join(tarInner, "install-local.sh"), 0o755);

    const tgzOut = join(OUT_DIR, `LEBGOON-VPN-Linux-${arch}.tar.gz`);
    rmSync(tgzOut, { force: true });
    execFileSync("tar", ["-czf", tgzOut, "-C", tarStage, `lebgoon-vpn-linux-${arch}`], { stdio: "inherit" });
    console.log(`Created ${tgzOut}`);

    // 2. Debian / Ubuntu .deb package via dpkg-deb
    if (process.platform === "linux" && hasCommand("dpkg-deb")) {
      const debStage = join(BUILD_DIR, `linux-deb-${arch}`);
      rmSync(debStage, { recursive: true, force: true });
      const debianDir = join(debStage, "DEBIAN");
      const binDir = join(debStage, "usr", "bin");
      const appDir = join(debStage, "usr", "share", "applications");
      const iconDir = join(debStage, "usr", "share", "icons", "hicolor", "256x256", "apps");

      for (const d of [debStage, debianDir, join(debStage, "usr"), binDir, join(debStage, "usr", "share"), appDir, join(debStage, "usr", "share", "icons"), join(debStage, "usr", "share", "icons", "hicolor"), join(debStage, "usr", "share", "icons", "hicolor", "256x256"), iconDir]) {
        mkdirSync(d, { recursive: true, mode: 0o755 });
        chmodSync(d, 0o755);
      }

      const installedBin = join(binDir, "lebgoon-vpn");
      copyFileSync(binPath, installedBin);
      chmodSync(installedBin, 0o755);
      symlinkSync("lebgoon-vpn", join(binDir, "lebgoon"));

      copyFileSync(png256, join(iconDir, "lebgoon-vpn.png"));
      chmodSync(join(iconDir, "lebgoon-vpn.png"), 0o644);
      writeFileSync(join(appDir, "lebgoon-vpn.desktop"), desktopEntry, "utf8");
      chmodSync(join(appDir, "lebgoon-vpn.desktop"), 0o644);

      const installedKb = Math.ceil(statSync(installedBin).size / 1024);
      const control = [
        "Package: lebgoon-vpn",
        `Version: ${pkg.version}`,
        "Section: net",
        "Priority: optional",
        `Architecture: ${debArch}`,
        `Installed-Size: ${installedKb}`,
        "Depends: libc6",
        "Maintainer: LEBGOON <https://github.com/lebgoon/lebgoon-vpn>",
        "Homepage: https://github.com/lebgoon/lebgoon-vpn",
        "Description: LEBGOON VPN desktop widget and CLI client powered by Firefox IP Protection",
        "",
      ].join("\n");
      writeFileSync(join(debianDir, "control"), control, "utf8");
      chmodSync(join(debianDir, "control"), 0o644);

      const debOut = join(OUT_DIR, `LEBGOON-VPN-Linux-${arch}.deb`);
      rmSync(debOut, { force: true });
      execFileSync("dpkg-deb", ["--root-owner-group", "--build", debStage, debOut], { stdio: "inherit" });
      console.log(`Created ${debOut}`);
    }
  }
}

async function main() {
  const targets = parseTargets();
  rmSync(BUILD_DIR, { recursive: true, force: true });
  mkdirSync(BUILD_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });

  if (!SKIP_WEB || !existsSync(join(ROOT, "dist", "index.html"))) {
    console.log("0/4 Building Natsuki React web frontend (vite build)...");
    const viteBin = join(ROOT, "node_modules", "vite", "bin", "vite.js");
    execFileSync(process.execPath, [viteBin, "build"], { cwd: ROOT, stdio: "inherit" });
  }

  const bundleFile = join(BUILD_DIR, "lebgoon.cjs");
  console.log("1/4 Bundling, minifying & sealing application...");
  await esbuild.build({
    entryPoints: [join(ROOT, "src/cli/cli.mjs")],
    outfile: bundleFile,
    bundle: true,
    minify: true,
    legalComments: "none",
    drop: ["debugger"],
    platform: "node",
    target: "node22",
    format: "cjs",
    logLevel: "warning",
    define: {
      "globalThis.__LEBGOON_VERSION__": JSON.stringify(pkg.version),
    },
  });

  // Compress & XOR-mask the minified bundle so plaintext code/UI strings aren't exposed in binaries
  const rawCode = readFileSync(bundleFile, "utf8").replace(/^#![^\r\n]*\r?\n/, "");
  const packed = deflateRawSync(Buffer.from(rawCode, "utf8"), { level: 9 });
  const maskKey = randomBytes(32);
  for (let i = 0; i < packed.length; i++) {
    packed[i] ^= maskKey[i % maskKey.length];
  }
  const sealedLoader =
    `const _z=require("node:zlib"),_k=Buffer.from("${maskKey.toString("hex")}","hex"),` +
    `_d=Buffer.from("${packed.toString("base64")}","base64");` +
    `for(let _i=0;_i<_d.length;_i++)_d[_i]^=_k[_i%_k.length];` +
    `return new Function("require","module","exports","__filename","__dirname",_z.inflateRawSync(_d).toString("utf8"))(require,module,exports,__filename,__dirname);`;
  writeFileSync(bundleFile, sealedLoader, "utf8");

  if (BUNDLE_ONLY) {
    console.log(`Bundle ready: ${bundleFile}`);
    return;
  }

  console.log("2/4 Building Node 22 SEA resource blob (CLI + Natsuki UI)...");
  const icoPath = join(ROOT, "src", "cli", "assets", "lebgoon.ico");
  writeLebgoonIco(icoPath);

  const seaAssets = {
    "package.json": join(ROOT, "package.json"),
    "lists/iran-domains.txt.gz": join(ROOT, "src/cli/assets/lists/iran-domains.txt.gz"),
    "lists/iran-ips.txt": join(ROOT, "src/cli/assets/lists/iran-ips.txt"),
    "lists/russia-domains.txt.gz": join(ROOT, "src/cli/assets/lists/russia-domains.txt.gz"),
    "lists/russia-ips.txt.gz": join(ROOT, "src/cli/assets/lists/russia-ips.txt.gz"),
    "bridge/worker.js": join(ROOT, "src/cli/assets/bridge/worker.js"),
    "bridge/worker.txt": join(ROOT, "src/cli/assets/bridge/worker.txt"),
    "relay/Code.gs": join(ROOT, "src/cli/assets/relay/Code.gs"),
    "fonts/vazirmatn.woff2": join(ROOT, "src/cli/assets/fonts/vazirmatn.woff2"),
    "lebgoon.ico": icoPath,
  };
  collectAssetFiles(join(ROOT, "dist"), "dist", seaAssets);
  for (const rel of ["hot.json", "hub.json", "install.sh", "install.ps1", "install.cmd", "scripts/installer.iss", "scripts/build-win-exe.mjs"]) {
    const abs = join(ROOT, rel);
    if (existsSync(abs)) seaAssets[`repo/${rel}`] = abs;
  }

  const blobFile = join(BUILD_DIR, "sea-prep.blob");
  const seaConfig = {
    main: bundleFile,
    output: blobFile,
    disableExperimentalSEAWarning: true,
    useCodeCache: false,
    assets: seaAssets,
  };
  const seaConfigPath = join(BUILD_DIR, "sea-config.json");
  writeFileSync(seaConfigPath, JSON.stringify(seaConfig, null, 2));
  execFileSync(process.execPath, ["--experimental-sea-config", seaConfigPath], { stdio: "inherit" });

  for (const target of targets) {
    const binName =
      target === "win-x64"
        ? "LEBGOON-VPN.exe"
        : target === "win-arm64"
          ? "LEBGOON-VPN-ARM64.exe"
          : `lebgoon-vpn-${target}`;
    const outBinary = join(OUT_DIR, binName);
    console.log(`3/4 Preparing target executable (${target} -> ${outBinary})...`);
    await prepareBaseNodeBinary(target, outBinary);

    console.log(`4/4 Injecting SEA blob into ${binName}...`);
    try {
      injectSeaBlob(target, outBinary, blobFile);
    } catch (err) {
      if (target === hostTarget()) {
        console.warn(`Host Node binary rejected SEA injection (${err instanceof Error ? err.message : String(err)}); retrying with official stripped Node.js tarball...`);
        await prepareBaseNodeBinary(target, outBinary, true);
        injectSeaBlob(target, outBinary, blobFile);
      } else {
        throw err;
      }
    }

    if (target.startsWith("win-")) {
      packageWindows(target, outBinary);
    } else if (target.startsWith("darwin-")) {
      await packageMacos(target, outBinary);
    } else if (target.startsWith("linux-")) {
      packageLinux(target, outBinary);
    }
  }

  writeChecksums(OUT_DIR);
  rmSync(BUILD_DIR, { recursive: true, force: true });
  console.log(`Done! Output directory: ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
