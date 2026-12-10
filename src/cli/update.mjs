// The installed version, whether npm has a newer one, and updating to it: the TUI downloads its package by ways.ts's ways
// (through Firefox VPN while it's on; else directly, then Firefox VPN opened for it, then the relay), checks it against
// npm's checksum, then npm installs that file, needing no network itself.
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { cyan, dim, green, under, yellow, REPO_URL } from "./ui.mjs";
import { download, get, httpError, throughWays } from "./ways.mjs";
import { getPkgVersion, isSea } from "./sea-assets.mjs";
export const VERSION = getPkgVersion(() => new URL("../../package.json", import.meta.url));
const LATEST = "https://raw.githubusercontent.com/LEBGOON-VPN/LEBGOON-VPN/main/package.json";
const TARBALL = "https://codeload.github.com/LEBGOON-VPN/LEBGOON-VPN/tar.gz/main";
const WIN_EXE_X64_URL = "https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases/latest/download/LEBGOON-VPN-Setup.exe";
const WIN_EXE_ARM64_URL = "https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases/latest/download/LEBGOON-VPN-Windows-ARM64-Setup.exe";
const MAC_DMG_ARM64_URL = "https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases/latest/download/LEBGOON-VPN-macOS-AppleSilicon.dmg";
const MAC_DMG_X64_URL = "https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases/latest/download/LEBGOON-VPN-macOS-Intel.dmg";
const LINUX_TGZ_X64_URL = "https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases/latest/download/LEBGOON-VPN-Linux-x64.tar.gz";
const LINUX_TGZ_ARM64_URL = "https://github.com/LEBGOON-VPN/LEBGOON-VPN/releases/latest/download/LEBGOON-VPN-Linux-arm64.tar.gz";

function seaReleaseAsset() {
    if (process.platform === "win32") {
        return process.arch === "arm64"
            ? { name: "LEBGOON-VPN-Windows-ARM64-Setup.exe", url: WIN_EXE_ARM64_URL, kind: "pe" }
            : { name: "LEBGOON-VPN-Setup.exe", url: WIN_EXE_X64_URL, kind: "pe" };
    }
    if (process.platform === "darwin") {
        return process.arch === "arm64"
            ? { name: "LEBGOON-VPN-macOS-AppleSilicon.dmg", url: MAC_DMG_ARM64_URL, kind: "dmg" }
            : { name: "LEBGOON-VPN-macOS-Intel.dmg", url: MAC_DMG_X64_URL, kind: "dmg" };
    }
    if (process.platform === "linux") {
        return process.arch === "arm64"
            ? { name: "LEBGOON-VPN-Linux-arm64.tar.gz", url: LINUX_TGZ_ARM64_URL, kind: "tgz" }
            : { name: "LEBGOON-VPN-Linux-x64.tar.gz", url: LINUX_TGZ_X64_URL, kind: "tgz" };
    }
    return null;
}

let latest = null; // newer version on GitHub, once known
let upToDate = false; // GitHub answered, and has nothing newer
let lastCheckError = null;
let lastRunError = "";
let check;
let wayCheck;
// numeric x.y.z compare; parseInt drops a prerelease suffix ("0-beta" → 0)
export function newer(a, b) {
    const x = a.split(".").map((n) => parseInt(n));
    const y = b.split(".").map((n) => parseInt(n));
    for (let i = 0; i < 3; i++)
        if (x[i] !== y[i])
            return x[i] > y[i];
    return false;
}
const ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => e[0] === "#" ? String.fromCodePoint(parseInt(e.slice(e[1] === "x" ? 2 : 1), e[1] === "x" ? 16 : 10)) : ENTITY[e.toLowerCase()]);
/** GitHub's release notes (Markdown, as GitHub's HTML) as blocks: up to their Downloads, the update gets the file itself. */
export function noteBlocks(html) {
    const out = [];
    const lists = [];
    const on = { b: 0, i: 0, code: 0, s: 0 };
    let href;
    let cur = null;
    const start = (kind, mark) => {
        const b = { kind, depth: lists.length, ...(mark && { mark }), spans: [] };
        out.push(b);
        return b;
    };
    for (const [tok, close, name = "", attrs] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>|[^<]+/gi)) {
        const t = name.toLowerCase();
        if (!t) {
            const pre = cur?.kind === "pre";
            let text = unescape(tok);
            if (!pre)
                text = text.replace(/\s+/g, " ");
            if (!cur && !text.trim())
                continue;
            const c = (cur ??= start("p"));
            if (!c.spans.length && !pre)
                text = text.trimStart();
            if (text)
                c.spans.push({ text, ...(on.b && { b: true }), ...(on.i && { i: true }), ...(on.code && { code: true }), ...(on.s && { s: true }), ...(href && { href }) });
            continue;
        }
        const n = close ? -1 : 1;
        if (t === "strong" || t === "b")
            on.b += n;
        else if (t === "em" || t === "i")
            on.i += n;
        else if (t === "code")
            on.code += n;
        else if (t === "del" || t === "s" || t === "strike")
            on.s += n;
        else if (t === "a")
            href = close ? undefined : unescape(/href="([^"]*)"/.exec(attrs)?.[1] ?? "");
        else if (t === "ul" || t === "ol") {
            if (close)
                lists.pop();
            else
                lists.push({ ol: t === "ol", n: Number(/start="(\d+)"/.exec(attrs)?.[1] ?? 1) });
            cur = null;
        }
        else if (t === "li") {
            const l = lists.at(-1);
            if (close)
                cur = null;
            else
                cur = start("li", l?.ol ? `${l.n++}.` : "•");
        }
        else if (close && /^(h\d|p|pre|blockquote)$/.test(t))
            cur = null;
        else if (/^h\d$/.test(t))
            cur = start("h");
        else if (t === "pre")
            cur = start("pre");
        else if (t === "br" || (t === "p" && !(cur?.kind === "li" && !cur.spans.length)))
            cur = start("p"); // a loose list's <li><p> is the item
    }
    const text = (b) => b.spans.map((x) => x.text).join("").trim();
    const keep = [];
    for (const b of out) {
        const last = b.spans.at(-1);
        if (last && b.kind !== "pre")
            last.text = last.text.trimEnd();
        if (b.kind === "pre" && last)
            last.text = last.text.replace(/\n$/, "");
        for (const x of b.spans)
            if (x.href && !x.href.startsWith(`${REPO_URL}/`))
                delete x.href; // only this repo's pages open
        const t = text(b);
        if (b.kind === "h" && t === "Downloads")
            break;
        if (t && !(b.kind === "h" && /^What['’]s (new|changed)$/i.test(t)) && !t.startsWith("Full Changelog"))
            keep.push(b);
    }
    return keep;
}
/** What's new in each release after `from`, up to `to`, newest first, from GitHub's releases feed. */
export function releaseNotes(atom, from, to) {
    const out = [];
    for (const [, entry] of atom.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
        const version = /\/releases\/tag\/v?(\d+\.\d+\.\d+)"/.exec(entry)?.[1];
        if (!version || !newer(version, from) || (to && newer(version, to)))
            continue;
        out.push({ version, blocks: noteBlocks(unescape(/<content type="html">([\s\S]*?)<\/content>/.exec(entry)?.[1] ?? "")) });
    }
    return out.sort((a, b) => (newer(a.version, b.version) ? -1 : 1));
}
/** The notes of the versions after this one, from GitHub (the TUI's: through `fetch`); null when GitHub can't be reached. */
export function fetchNotes(to) {
    return fetch(`${REPO_URL}/releases.atom`, { signal: AbortSignal.timeout(8000) })
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((atom) => releaseNotes(atom, VERSION, to), () => null);
}
/** Takes GitHub package.json's answer: a newer version, or up to date. */
function take(pkg) {
    const version = pkg?.version;
    if (typeof version !== "string" || !version)
        return;
    lastCheckError = null;
    if (!newer(version, VERSION)) {
        latest = null;
        upToDate = true;
        return;
    }
    upToDate = false;
    latest = version;
}
/** GitHub's package.json by `way`. */
async function manifest(way) {
    const res = await get(LATEST, way, { accept: "application/json" });
    if (res.statusCode !== 200) {
        res.resume();
        throw httpError(res.statusCode ?? 0);
    }
    let text = "";
    res.setEncoding("utf8");
    for await (const c of res)
        text += c;
    return JSON.parse(text);
}
/**
 * Asks GitHub directly within 6 s; when that got no answer and `ways` are given, GitHub is asked by them in turn.
 * Retries automatically if an earlier check failed (or when `force` is true).
 */
export function checkUpdate(ways, { force = false } = {}) {
    if (force || (check && !latest && !upToDate && ways)) {
        check = null;
        wayCheck = null;
        lastCheckError = null;
        if (force)
            upToDate = false;
    }
    check ??= fetch(LATEST, { signal: AbortSignal.timeout(6000) })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`GitHub HTTP ${r.status}`))))
        .then(take)
        .catch((err) => {
            lastCheckError = err?.message || "GitHub unreachable";
        });
    if (!ways)
        return check;
    return (wayCheck ??= check.then(async () => {
        if (latest || upToDate)
            return;
        try {
            take(await throughWays(ways, manifest));
        }
        catch (err) {
            lastCheckError = err?.message || "GitHub unreachable";
        }
    }));
}
/** Current update check state. */
export const updateState = () => ({ version: VERSION, latest, upToDate, error: lastCheckError });
/** Last runUpdate error message, if any. */
export const updateError = () => lastRunError;
/**
 * Downloads the latest GitHub tarball or native SEA installer by `ways` in turn to a temp folder, verifies it, and
 * returns the file path for runUpdate.
 */
export async function downloadUpdate(ways, { onWay = () => { }, progress = () => { }, signal } = {}) {
    const dir = mkdtempSync(join(tmpdir(), "lebgoon-update-"));
    const asset = isSea() ? seaReleaseAsset() : null;
    const file = join(dir, asset ? asset.name : `lebgoon-vpn-${latest ?? "latest"}.tar.gz`);
    const url = asset ? asset.url : TARBALL;
    try {
        await throughWays(ways, (way, last) => (onWay(way), download(url, file, way, progress, { last, signal })), signal);
        const buf = readFileSync(file);
        const head = buf.subarray(0, 2);
        const kind = asset?.kind ?? "tgz";
        let valid = false;
        if (kind === "pe") {
            valid = head.length >= 2 && head[0] === 0x4d && head[1] === 0x5a;
        }
        else if (kind === "dmg") {
            valid = buf.length > 1024 * 1024 && !buf.subarray(0, 16).toString("utf8").trimStart().startsWith("<");
        }
        else if (head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b) {
            try {
                gunzipSync(buf);
                valid = true;
            }
            catch {
                valid = false;
            }
        }
        if (!valid)
            throw new Error("downloaded update archive is invalid or incomplete");
        return file;
    }
    catch (err) {
        rmSync(dir, { recursive: true, force: true });
        throw err;
    }
}
/** The latest GitHub release/tarball can always be downloaded directly in-app. */
export const canDownload = () => true;
/** What the TUI's update does, under its buttons. */
export const updateHint = () => {
    const asset = isSea() ? seaReleaseAsset() : null;
    if (asset)
        return `downloads latest ${asset.name} from GitHub Releases`;
    return `downloads latest from GitHub, then runs ${sudo ? "sudo " : ""}npm install -g`;
};
// run through npx: nothing is installed to update, the next npx fetches it
export const viaNpx = () => process.env.npm_command === "exec";
// npm replaces the folder this package sits in; a root-owned global folder (system Node) needs sudo for that
const sudo = (() => {
    if (process.platform === "win32" || isSea() || typeof import.meta?.url !== "string")
        return false; // npm's global folder is per-user on Windows; standalone exe updates directly
    try {
        accessSync(new URL("../../..", import.meta.url), constants.W_OK);
        return false;
    }
    catch {
        return true;
    }
})();
const INSTALL = `npm install -g --force --no-audit --no-fund "git+${REPO_URL}.git"`;
export const UPDATE_COMMAND = (sudo ? "sudo " : "") + INSTALL;
// npm is Node too: through a slow tunnel its downloads time out like fetch would without these
// (Node 18, Ubuntu's own, has no autoselection to turn off and refuses that flag)
const NODE_FIX = `${Number(process.versions.node.split(".")[0]) >= 19 ? "--no-network-family-autoselection " : ""}--dns-result-order=ipv4first`;
/** The newer version on GitHub, once known. */
export const latestVersion = () => latest;
/** In-app update is always available when installed globally (under npx there's nothing installed to update). */
export const canUpdate = () => !viaNpx();
function findNpmCmd() {
    const binDir = dirname(process.execPath);
    const localNpm = join(binDir, process.platform === "win32" ? "npm.cmd" : "npm");
    return existsSync(localNpm) ? localNpm : "npm";
}
function applyTarballInPlace(file) {
    if (isSea() || typeof import.meta?.url !== "string")
        return false;
    const pkgRoot = fileURLToPath(new URL("../..", import.meta.url));
    if (!existsSync(join(pkgRoot, "package.json")))
        return false;
    try {
        accessSync(pkgRoot, constants.W_OK);
    }
    catch {
        return false;
    }
    const stage = mkdtempSync(join(tmpdir(), "lebgoon-stage-"));
    try {
        const untar = spawnSync("tar", ["-xzf", file, "-C", stage], { encoding: "utf8" });
        if (untar.status !== 0)
            return false;
        const entries = readdirSync(stage, { withFileTypes: true }).filter((d) => d.isDirectory());
        if (!entries.length)
            return false;
        const unpacked = join(stage, entries[0].name);
        if (!existsSync(join(unpacked, "package.json")) || !existsSync(join(unpacked, "src")))
            return false;
        // Preserve existing node_modules if dependencies match or are already present
        const keepItems = ["src", "package.json", "AUTH.md", "README.md", "LICENSE", "hot.json", "hub.json", "hub-key.mjs", "install.sh", "install.ps1", "install.cmd", "docs", "scripts", "public"];
        for (const item of keepItems) {
            const src = join(unpacked, item);
            if (existsSync(src)) {
                cpSync(src, join(pkgRoot, item), { recursive: true, force: true });
            }
        }
        try {
            if (existsSync(join(pkgRoot, "hub-key.mjs")))
                spawnSync(process.execPath, [join(pkgRoot, "hub-key.mjs")], { cwd: pkgRoot, stdio: "ignore" });
        }
        catch { }
        if (process.platform !== "win32") {
            spawnSync("chmod", ["+x", join(pkgRoot, "src", "bin.mjs")], { stdio: "ignore" });
        }
        return true;
    }
    catch {
        return false;
    }
    finally {
        rmSync(stage, { recursive: true, force: true });
    }
}
/**
 * Runs the update (sudo asks for password in CLI, or receives `sudoPassword` in GUI mode).
 * Returns exit status (0 = updated). Sets `updateError()` on failure.
 */
export function runUpdate(file, { sudoPassword, capture = false } = {}) {
    lastRunError = "";
    if (isSea() && process.platform === "win32" && file) {
        const q = (s) => `'${s.replaceAll("'", "''")}'`;
        const script = [
            `Start-Sleep -Milliseconds 600`,
            `Start-Process -FilePath ${q(file)} -ArgumentList '/SILENT /NORESTART' -Wait`,
            `Remove-Item -Recurse -Force ${q(dirname(file))} -ErrorAction SilentlyContinue`,
        ].join("; ");
        spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script], {
            detached: true,
            stdio: "ignore",
            windowsHide: true,
        }).unref();
        return 0;
    }
    if (isSea() && process.platform === "darwin" && file) {
        spawn("open", [file], { detached: true, stdio: "ignore" }).unref();
        return 0;
    }
    if (isSea() && process.platform === "linux" && file) {
        const extractDir = dirname(file);
        const res = spawnSync("tar", ["-xzf", file, "-C", extractDir], {
            stdio: capture ? "pipe" : "inherit",
            encoding: capture ? "utf8" : undefined,
        });
        let rc = res.status ?? 1;
        if (rc === 0) {
            const sub = process.arch === "arm64" ? "lebgoon-vpn-linux-arm64" : "lebgoon-vpn-linux-x64";
            const newBin = join(extractDir, sub, "lebgoon-vpn");
            const script = join(extractDir, sub, "install-local.sh");
            try {
                accessSync(dirname(process.execPath), constants.W_OK);
                rc = spawnSync("install", ["-m", "755", newBin, process.execPath], { stdio: capture ? "pipe" : "inherit" }).status ?? 1;
            }
            catch {
                rc = spawnSync("sh", [script], { stdio: capture ? "pipe" : "inherit" }).status ?? 1;
            }
        }
        if (rc !== 0 && capture) {
            lastRunError = (res.stderr || res.stdout || `tar/install failed (${rc})`).trim().slice(0, 240);
        }
        rmSync(extractDir, { recursive: true, force: true });
        return rc;
    }
    // In-place fast update when updating from a downloaded tarball on a writable global/local install without git
    // First try npm install -g (with --prefer-offline so cached dependencies don't block on registry.npmjs.org),
    // and fall back to safe tarball overlay if registry.npmjs.org is blocked/unreachable.
    const npmBin = findNpmCmd();
    const npmCmdQuoted = npmBin.includes(" ") ? `"${npmBin}"` : npmBin;
    const quotable = file && !(process.platform === "win32" ? /["%!]/ : /["$`\\]/).test(file);
    const install = quotable
        ? `${npmCmdQuoted} install -g --prefer-offline --force --no-audit --no-fund "${file}"`
        : INSTALL.replace(/^npm\b/, npmCmdQuoted);
    if (!capture)
        console.log(cyan((sudo ? "sudo " : "") + install));
    const NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} ${NODE_FIX}`.trim();
    const env = { ...process.env, NODE_OPTIONS };

    let result;
    if (sudo) {
        if (typeof sudoPassword === "string" && sudoPassword.length > 0) {
            result = spawnSync("sudo", ["-S", "-p", "", "env", `NODE_OPTIONS=${NODE_FIX}`, "sh", "-c", install], {
                input: `${sudoPassword}\n`,
                stdio: ["pipe", "pipe", "pipe"],
                encoding: "utf8",
                env,
            });
        }
        else if (capture || !process.stdin.isTTY) {
            result = spawnSync("sudo", ["-n", "env", `NODE_OPTIONS=${NODE_FIX}`, "sh", "-c", install], {
                stdio: ["ignore", "pipe", "pipe"],
                encoding: "utf8",
                env,
            });
            const errTxt = `${result.stderr ?? ""} ${result.stdout ?? ""}`;
            if ((result.status ?? 1) !== 0 && /password is required|a terminal is required|no askpass/i.test(errTxt)) {
                lastRunError = "sudo password required";
                return result.status ?? 1;
            }
        }
        else {
            result = spawnSync(`sudo env NODE_OPTIONS="${NODE_FIX}" ${install}`, {
                shell: true,
                stdio: "inherit",
                env,
            });
        }
    }
    else {
        result = spawnSync(install, {
            shell: true,
            stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
            encoding: capture ? "utf8" : undefined,
            env,
        });
    }

    let status = result.status ?? 1;
    if (status !== 0 && file && applyTarballInPlace(file)) {
        status = 0;
    }
    if (status !== 0 && capture) {
        const msg = `${result.stderr ?? ""}\n${result.stdout ?? ""}`.trim();
        lastRunError = msg.split(/\r?\n/).filter(Boolean).slice(-2).join(" · ").slice(0, 240) || `npm install exited with ${status}`;
    }
    if (file)
        rmSync(dirname(file), { recursive: true, force: true });
    return status;
}
/**
 * Starts the app again, now the updated one, in this terminal (Node can't replace a running
 * process), and exits with its status once it's done.
 */
export function restart() {
    if (isSea()) {
        process.exit(0);
    }
    console.log(green("\nUpdated. Starting the new version…"));
    // It handles signals itself; this one ignores them and only waits, so the shell gets the terminal back after it.
    for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"])
        process.on(sig, () => { });
    const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: "inherit" });
    process.exit(r.status ?? 1);
}
/** Restarts the GUI in a detached background process so the old server & port can close cleanly. */
export function restartDetached() {
    if (isSea()) {
        process.exit(0);
    }
    try {
        spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
            detached: true,
            stdio: "ignore",
            windowsHide: true,
        }).unref();
    }
    catch { }
    process.exit(0);
}
/** "update available: …" and how to get it, once checkUpdate() found a newer version; onKey: a TUI screen that updates on 'u'. */
export function updateNotice(onKey = false) {
    if (!latest)
        return null;
    return [
        `update available: ${VERSION} → ${latest}`,
        viaNpx()
            ? "quit, then run: npx lebgoon-vpn@latest"
            : onKey
                ? `press ${under("u")} to download & update`
                : `run: ${UPDATE_COMMAND}, then restart`,
    ];
}
/** Version line(s): the update notice in yellow, or nothing in TUI when up to date (CLI shows version). */
export const versionLines = (onKey = false) =>
    updateNotice(onKey)?.map(yellow) ?? (onKey ? [] : [dim(`LEBGOON VPN ${VERSION}`)]);
