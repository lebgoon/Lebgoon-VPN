import { createServer } from "node:http";
import { createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { FIREFOX, authFor, loadAccounts, peekFirefox, saveAccounts, withFirefox, withOwn, without } from "./accounts.mjs";
import { FirefoxAuth, PROFILE_API, SessionAuth, StaticAuth, fxaPost } from "./auth.mjs";
import { blockerOf, refreshBlocker, useBlocker } from "./blocker.mjs";
import { askBridge, bridgeWorker, newBridgeKey, parseBridge } from "./bridge.mjs";
import { caTrusted } from "./catrust.mjs";
import { CONNECT_LIMIT_MS, Connection, RELAY_CODE, timeUp, unlessStopped } from "./connection.mjs";
import { deviceLogin } from "./devicelogin.mjs";
import { signInWindow } from "./fxalogin.mjs";
import { GlobalSession, adminPriv, dialHost, ensureTun2socks, isPrivileged, otherVpn, sudoPriv, sudoUsesTouchId, touchIdSudo, validateSudo } from "./global.mjs";
import { activateGuardian, fetchEntitlement, mozillaFetch, useRelay } from "./guardian.mjs";
import { helperFor, helperReady } from "./helper.mjs";
import { loadRelay, relayEnabled } from "./httprelay.mjs";
import { keyOf as hubKeyOf, parseHub as parseHubEnvelope } from "./hub.mjs";
import { lanIp, publicExit, publicIp } from "./netinfo.mjs";
import { findAccount, userHome } from "./profile.mjs";
import { VpnCheckError, checkVpn, onProxyWarning, startProxy } from "./proxy.mjs";
import { relayCheck } from "./relaymode.mjs";
import { FASTEST_CODE, ServerCheck } from "./servercheck.mjs";
import { HUB_CODE, fetchServerList, hubAlone, hubNeeds, useBridge } from "./serverlist.mjs";
import { bridgesOf, bridgesPatch, loadSettings, loginFor, proxyHost, saveSettings, validPort } from "./settings.mjs";
import { splitSummary, useSplit, withCountry } from "./split.mjs";
import { forgetToken, loadSavedToken, saveToken, tokenProblem, validToken } from "./tokenserver.mjs";
import { NO_ACCOUNT, loadLastCountry, saveLastCountry } from "./tui.mjs";
import { countryName, gb, openUrl } from "./ui.mjs";
import { VERSION, canUpdate, checkUpdate, downloadUpdate, restartDetached, runUpdate, updateError, updateState } from "./update.mjs";
import { downloadWays } from "./ways.mjs";
import { useYoutube } from "./youtube.mjs";
import { renderGuiHtml } from "./gui-html.mjs";
import { hasSeaAsset, isSea, readAssetBuffer, readAssetText } from "./sea-assets.mjs";

const exec = promisify(execFile);
const WIN = process.platform === "win32";

function findAppBrowser() {
  if (WIN) {
    const pf = process.env.ProgramFiles || "C:\\Program Files";
    const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    const local = process.env.LocalAppData || join(userHome(), "AppData", "Local");
    const candidates = [
      join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
      join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
      join(local, "Microsoft", "Edge", "Application", "msedge.exe"),
      join(pf, "Google", "Chrome", "Application", "chrome.exe"),
      join(pf86, "Google", "Chrome", "Application", "chrome.exe"),
      join(local, "Google", "Chrome", "Application", "chrome.exe"),
      join(pf, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
      join(local, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    ];
    return candidates.find((p) => existsSync(p)) || null;
  }
  if (process.platform === "darwin") {
    const candidates = [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
    return candidates.find((p) => existsSync(p)) || null;
  }
  const bins = ["google-chrome", "microsoft-edge", "chromium", "chromium-browser", "brave-browser"];
  for (const dir of (process.env.PATH || "").split(":")) {
    for (const bin of bins) {
      const full = join(dir, bin);
      if (existsSync(full)) return full;
    }
  }
  return null;
}

export async function createDesktopShortcut() {
  if (!WIN) return { ok: false, message: "Desktop shortcut helper is for Windows." };
  const dir = join(userHome(), ".config", "lebgoon-vpn");
  mkdirSync(dir, { recursive: true });
  const vbs = join(dir, "lebgoon-gui.vbs");
  const script = [
    'Set WshShell = CreateObject("WScript.Shell")',
    'WshShell.Run "cmd.exe /c lebgoon gui", 0, False',
  ].join("\r\n");
  writeFileSync(vbs, script, "utf8");

  const psCmd = [
    `$ws = New-Object -ComObject WScript.Shell;`,
    `$desk = [Environment]::GetFolderPath('Desktop');`,
    `$lnk = $ws.CreateShortcut((Join-Path $desk 'LEBGOON VPN.lnk'));`,
    `$lnk.TargetPath = 'wscript.exe';`,
    `$lnk.Arguments = '"${vbs.replace(/'/g, "''")}"';`,
    `$lnk.WorkingDirectory = '${userHome().replace(/'/g, "''")}';`,
    `$lnk.Description = 'LEBGOON VPN';`,
    `$lnk.IconLocation = 'msedge.exe,0';`,
    `$lnk.Save();`,
  ].join(" ");
  await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", psCmd], { windowsHide: true });
  return { ok: true, message: "LEBGOON VPN shortcut created on Desktop" };
}

export class GuiController {
  #token = randomBytes(24).toString("hex");
  #launchKey = randomBytes(16).toString("hex");
  #settings = loadSettings();
  #accounts = loadAccounts();
  #auth = null;
  #conn = null;
  #list = [];
  #servers;
  #proxy = null;
  #global = null;
  #status = "disconnected";
  #detail = "";
  #error = "";
  #selectedCode = loadLastCountry() || FASTEST_CODE;
  #resolvedCode = null;
  #resolvedName = null;
  #latencyMs = null;
  #connectedSince = null;
  #exitIp = "—";
  #probing = false;
  #connectStop = null;
  #clients = new Set();
  #tun2socksPath = null;
  #browserProc = null;
  #httpServer = null;
  #quitResolve = null;
  #updateCheckBusy = false;
  #updateMsg = "";
  #pendingUpdateFile = null;

  constructor() {
    useRelay(loadRelay(this.#settings));
    useBridge(bridgesOf(this.#settings));
    useSplit(() => this.#settings.split);
    this.#applyShield();
    this.#auth = this.#resolveAuth();
    this.#conn = new Connection(this.#auth);
    this.#conn.onSignInEnded(() => {
      this.#error = "Mozilla sign-in expired — sign in again in Account tab.";
      this.#emit();
    });
    this.#servers = new ServerCheck(() => this.#emit());
    onProxyWarning((msg) => {
      this.#detail = msg;
      this.#emit();
    });
  }

  get token() {
    return this.#token;
  }

  #applyShield() {
    useBlocker(() => blockerOf(this.#settings.blocker));
    void refreshBlocker();
    void caTrusted().then(
      (ok) => useYoutube(() => !!blockerOf(this.#settings.blocker).youtube, () => ok),
      () => {},
    );
  }

  #resolveAuth() {
    const envTok = process.env.LEBGOON_ACCESS_TOKEN || process.env.BARMAN_ACCESS_TOKEN || process.env.FOXHOLE_ACCESS_TOKEN;
    if (envTok) return new StaticAuth(envTok);
    const a = this.#accounts;
    if (a.current && a.current !== FIREFOX) {
      const own = authFor(a, a.current);
      if (own) return own;
    }
    if (a.current === FIREFOX || (!a.current && findAccount()?.signedIn)) {
      const ff = findAccount();
      if (ff?.signedIn) {
        if (!a.current) {
          this.#accounts = withFirefox(a);
          saveAccounts(this.#accounts);
        }
        return new FirefoxAuth(ff);
      }
    }
    const saved = loadSavedToken();
    if (saved) return new StaticAuth(saved);
    return NO_ACCOUNT;
  }

  #updateWays() {
    return downloadWays({
      vpn: this.#proxy ? { host: dialHost(proxyHost(this.#settings)), port: this.#proxy.port } : undefined,
      conn: this.#conn,
      bridge: bridgesOf(this.#settings)[0],
      relay: { relay: loadRelay(this.#settings) },
    });
  }

  async #activateProactively() {
    if (this.#auth === NO_ACCOUNT) return;
    try {
      const tok = await this.#auth.getAccessToken(AbortSignal.timeout(12_000));
      await activateGuardian(tok, AbortSignal.timeout(8_000)).catch(() => false);
      await this.#conn.refreshUsage(AbortSignal.timeout(10_000));
      this.#emit();
    } catch {}
  }

  async init() {
    void checkUpdate(this.#updateWays()).then(() => this.#emit(), () => {});
    try {
      this.#list = await fetchServerList();
    } catch {
      this.#list = [];
    }
    if (this.#list.length) {
      this.#probing = true;
      this.#emit();
      void this.#servers.look(this.#list).finally(() => {
        this.#probing = false;
        this.#emit();
      });
    }
    if (this.#auth !== NO_ACCOUNT) {
      void this.#activateProactively();
    }
  }

  #emit() {
    if (!this.#clients.size) return;
    const payload = `data: ${JSON.stringify(this.snapshot())}\n\n`;
    for (const res of this.#clients) {
      try {
        res.write(payload);
      } catch {
        this.#clients.delete(res);
      }
    }
  }

  #accountInfo() {
    const a = this.#accounts;
    let email = "Guest (no Mozilla account)";
    let source = "Sign in or use Hub + Bridge";
    let signedIn = false;
    const savedTok = loadSavedToken();
    if (process.env.LEBGOON_ACCESS_TOKEN || process.env.FOXHOLE_ACCESS_TOKEN) {
      email = "Environment Token";
      source = "LEBGOON_ACCESS_TOKEN";
      signedIn = true;
    } else if (a.current === FIREFOX) {
      const ff = findAccount();
      email = ff?.email || "Firefox Account";
      source = ff?.signedIn ? "Firefox Profile" : "Firefox not signed in";
      signedIn = !!ff?.signedIn;
    } else if (a.current) {
      const own = a.own.find((x) => x.uid === a.current);
      if (own) {
        email = own.email;
        source = "LEBGOON Session";
        signedIn = true;
      }
    } else if (savedTok) {
      email = "Saved VPN Token";
      source = "LEBGOON Token";
      signedIn = true;
    }
    const u = this.#conn.usage;
    let quotaText = signedIn ? "Connect to check remaining data" : "Sign in for Mozilla VPN quota";
    let quotaPct = 0;
    if (u?.unlimited) {
      quotaText = "Unlimited data";
      quotaPct = 100;
    } else if (u && u.max > 0n) {
      quotaText = `${gb(u.remaining)} of ${gb(u.max)} left`;
      quotaPct = Math.max(0, Math.min(100, Number((u.remaining * 100n) / u.max)));
    }
    return { email, source, signedIn, quotaText, quotaPct };
  }

  snapshot() {
    const s = this.#settings;
    const split = s.split || { default: "vpn", rules: [] };
    const splitMode = split.smart === true ? (split.probe ? "ir-save" : "ir") : split.smart === "ru" ? "ru" : "off";
    const blk = blockerOf(s.blocker);

    const countries = [];
    const fastestH = this.#servers.best(this.#list);
    const fastestStats = fastestH ? this.#servers.of(fastestH) : null;
    countries.push({
      code: FASTEST_CODE,
      name: "Fastest here",
      status: fastestStats?.s || (this.#probing ? "checking" : null),
      ms: fastestStats?.ms ?? null,
      locked: false,
      available: true,
    });
    if (relayEnabled(s) && loadRelay(s)) {
      countries.push({
        code: RELAY_CODE,
        name: "Google Relay",
        status: "ok",
        ms: null,
        locked: false,
        available: true,
      });
    }
    for (const c of this.#list) {
      if (c.code === HUB_CODE) continue;
      const st = this.#servers.of(c);
      countries.push({
        code: c.code,
        name: countryName(c.code, c.name),
        status: st?.s || null,
        ms: st?.ms ?? null,
        locked: !!c.locked,
        available: !!c.available,
      });
    }

    const selCountry = countries.find((c) => c.code === this.#selectedCode) || countries[0];
    return {
      status: this.#status,
      detail: this.#detail,
      error: this.#error,
      selectedCode: selCountry?.code || FASTEST_CODE,
      selectedName: selCountry?.name || "Fastest here",
      resolvedCode: this.#resolvedCode,
      resolvedName: this.#resolvedName,
      latencyMs: this.#latencyMs,
      connectedSince: this.#connectedSince,
      exitIp: this.#exitIp,
      globalOn: !!this.#global || !s.proxyOnly,
      globalActive: !!this.#global,
      proxyHost: proxyHost(s),
      proxyPort: s.port,
      share: !!s.share,
      lanIp: lanIp(),
      splitMode,
      splitSummary: splitSummary(split) || "All traffic via VPN",
      blocker: {
        malware: blk.lists.includes("malware"),
        ads: blk.lists.includes("ads"),
      },
      bridge: bridgesOf(s)[0] || "",
      relayOn: relayEnabled(s),
      relayConfigured: !!s.relay,
      account: this.#accountInfo(),
      update: (() => {
        const st = updateState();
        const fallbackText = this.#updateCheckBusy
          ? "Checking GitHub…"
          : st.latest
            ? `Update ${st.latest} available`
            : st.upToDate
              ? "Up to date"
              : st.error
                ? `Check failed (${st.error})`
                : "Up to date";
        return {
          version: VERSION,
          latest: st.latest,
          upToDate: st.upToDate,
          checkError: st.error,
          canUpdate: canUpdate(),
          busy: this.#updateCheckBusy,
          statusText: this.#updateMsg || fallbackText,
        };
      })(),
      canShortcut: WIN,
      probing: this.#probing,
      lang: s.lang === "fa" ? "fa" : "en",
      theme: ["sakura-night", "sakura-blush", "velvet-rose", "berry-glass", "dark", "light"].includes(s.theme) ? s.theme : "sakura-night",
      countries,
    };
  }

  addSseClient(res) {
    this.#clients.add(res);
  }

  removeSseClient(res) {
    this.#clients.delete(res);
  }

  probeNow() {
    this.#probing = true;
    this.#emit();
    void this.#servers.again(this.#list).finally(() => {
      this.#probing = false;
      this.#emit();
    });
    return this.snapshot();
  }

  async signIn(body = {}) {
    const ff = findAccount();
    if (ff?.signedIn) {
      this.#accounts = withFirefox(this.#accounts);
      saveAccounts(this.#accounts);
      this.#auth = this.#resolveAuth();
      this.#conn.setAuth(this.#auth);
      forgetToken();
      await this.#activateProactively();
      this.#emit();
      return this.snapshot();
    }
    const saved = loadSavedToken();
    if (saved) {
      this.#auth = this.#resolveAuth();
      this.#conn.setAuth(this.#auth);
      await this.#activateProactively();
      this.#emit();
      return this.snapshot();
    }
    if (body.silentOnly) {
      return { needMethod: true, ...this.snapshot() };
    }
    const s = await signInWindow(AbortSignal.timeout(300_000));
    if (!s) throw new Error("Sign-in cancelled");
    this.#accounts = withOwn(without(this.#accounts, FIREFOX), { uid: s.uid, email: s.email, sessionToken: s.sessionToken });
    saveAccounts(this.#accounts);
    this.#auth = this.#resolveAuth();
    this.#conn.setAuth(this.#auth);
    await this.#activateProactively();
    this.#emit();
    return this.snapshot();
  }

  async applyToken(rawToken) {
    const raw = String(rawToken || "").trim();
    if (!raw) throw new Error("Paste a Mozilla sessionToken or VPN access token");
    if (/^[0-9a-f]{64}$/i.test(raw)) {
      const sessionHex = raw.toLowerCase();
      const sa = new SessionAuth(() => sessionHex);
      const accessTok = await sa.getAccessToken(AbortSignal.timeout(15_000));
      let email = "Mozilla Account";
      let uid = createHash("sha256").update(sessionHex).digest("hex").slice(0, 32);
      try {
        const pRes = await mozillaFetch(`${PROFILE_API}/profile`, { headers: { authorization: `Bearer ${accessTok}` } }, AbortSignal.timeout(8_000));
        if (pRes.ok) {
          const p = await pRes.json();
          if (typeof p.email === "string" && p.email) email = p.email;
          if (typeof p.uid === "string" && p.uid) uid = p.uid;
        }
      } catch {}
      await activateGuardian(accessTok, AbortSignal.timeout(10_000)).catch(() => false);
      this.#accounts = withOwn(without(this.#accounts, FIREFOX), { uid, email, sessionToken: sessionHex });
      saveAccounts(this.#accounts);
      forgetToken();
      this.#auth = this.#resolveAuth();
      this.#conn.setAuth(this.#auth);
      await this.#conn.refreshUsage(AbortSignal.timeout(10_000)).catch(() => {});
      this.#emit();
      return this.snapshot();
    }
    if (validToken(raw)) {
      const problem = await tokenProblem(raw);
      if (problem) throw new Error(`Token ${problem}`);
      await activateGuardian(raw, AbortSignal.timeout(10_000)).catch(() => false);
      saveToken(raw);
      this.#accounts = without(this.#accounts, FIREFOX);
      saveAccounts(this.#accounts);
      this.#auth = new StaticAuth(raw);
      this.#conn.setAuth(this.#auth);
      await this.#conn.refreshUsage(AbortSignal.timeout(10_000)).catch(() => {});
      this.#emit();
      return this.snapshot();
    }
    throw new Error("Invalid token: expected 64-hex FxA sessionToken or Mozilla VPN JWT");
  }

  async signInFirefox() {
    const ff = peekFirefox();
    const f = findAccount();
    if (!f?.signedIn && !ff) throw new Error("Firefox is not signed in on this computer");
    this.#accounts = withFirefox(this.#accounts);
    saveAccounts(this.#accounts);
    this.#auth = this.#resolveAuth();
    this.#conn.setAuth(this.#auth);
    forgetToken();
    await this.#activateProactively();
    this.#emit();
    return this.snapshot();
  }

  async signInWindow() {
    const s = await signInWindow(AbortSignal.timeout(300_000));
    if (!s) throw new Error("Sign-in window cancelled");
    this.#accounts = withOwn(without(this.#accounts, FIREFOX), { uid: s.uid, email: s.email, sessionToken: s.sessionToken });
    saveAccounts(this.#accounts);
    this.#auth = this.#resolveAuth();
    this.#conn.setAuth(this.#auth);
    await this.#activateProactively();
    this.#emit();
    return this.snapshot();
  }

  async pairDevice() {
    const stop = new AbortController();
    let codeOut = "";
    void deviceLogin({
      signal: stop.signal,
      say: (txt) => {
        const m = String(txt).replace(/\x1b\[[0-9;]*m/g, "").match(/\b([A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9])\b/);
        if (m) codeOut = m[1].replace(/\s+/g, "");
      },
    }).then(async (email) => {
      if (email) {
        this.#accounts = loadAccounts();
        this.#auth = this.#resolveAuth();
        this.#conn.setAuth(this.#auth);
        await this.#activateProactively();
        this.#emit();
      }
    }).catch(() => {});
    for (let i = 0; i < 15 && !codeOut; i++) {
      await new Promise((r) => setTimeout(r, 120));
    }
    setTimeout(() => stop.abort(), 180_000).unref();
    return { code: codeOut || "check terminal", host: lanIp() || "same Wi-Fi" };
  }

  signOut() {
    if (this.#accounts.current) {
      this.#accounts = without(this.#accounts, this.#accounts.current);
      saveAccounts(this.#accounts);
    }
    forgetToken();
    this.#auth = this.#resolveAuth();
    this.#conn.setAuth(this.#auth);
    this.#emit();
    return this.snapshot();
  }

  async checkForUpdates() {
    this.#updateCheckBusy = true;
    this.#updateMsg = "Checking GitHub…";
    this.#emit();
    try {
      await checkUpdate(this.#updateWays(), { force: true });
      const st = updateState();
      this.#updateMsg = st.latest
        ? `Update ${st.latest} available`
        : st.upToDate
          ? `Up to date (${VERSION})`
          : `Couldn't reach GitHub${st.error ? ` (${st.error})` : ""}`;
    } finally {
      this.#updateCheckBusy = false;
      this.#emit();
    }
    return this.snapshot();
  }

  generateBridgeCode() {
    const key = newBridgeKey();
    return { key, code: bridgeWorker(key) };
  }

  async connect(requestedCode) {
    if (this.#connectStop) {
      this.#connectStop.abort(new Error("cancelled"));
      await new Promise((r) => setTimeout(r, 150));
    }
    const code = requestedCode || this.#selectedCode || FASTEST_CODE;
    this.#selectedCode = code;
    this.#resolvedCode = null;
    this.#resolvedName = null;
    this.#latencyMs = null;
    this.#exitIp = "—";
    this.#error = "";
    this.#status = "connecting";
    this.#detail = "initializing…";
    this.#emit();

    const stop = new AbortController();
    this.#connectStop = stop;
    const limit = setTimeout(() => stop.abort(timeUp()), CONNECT_LIMIT_MS);

    try {
      if (!this.#list.length) {
        this.#list = await fetchServerList();
      }

      let target = null;
      let fastest = false;
      if (code === RELAY_CODE) {
        const r = loadRelay(this.#settings);
        if (!r) throw new Error("Google Relay is not configured");
        this.#detail = "checking relay…";
        this.#emit();
        await unlessStopped(stop.signal, relayCheck({ relay: r, server: null }));
        await unlessStopped(stop.signal, this.#conn.selectRelay(r, async (srv) => {
          await this.#global?.addServer(srv);
        }));
        this.#resolvedCode = RELAY_CODE;
        this.#resolvedName = "Google Relay";
      } else {
        if (code === FASTEST_CODE) {
          fastest = true;
          this.#detail = "finding fastest location…";
          this.#emit();
          target = await unlessStopped(stop.signal, this.#servers.quickest(this.#list, [], stop.signal));
          if (!target) throw new Error("No VPN servers reachable on this network");
        } else if (code === HUB_CODE && this.#auth === NO_ACCOUNT) {
          if (hubNeeds()) throw new Error("Hub without account needs a Cloudflare Bridge in Settings");
          target = hubAlone();
        } else {
          target = this.#list.find((c) => c.code === code);
          if (!target) throw new Error(`Location ${code} not found`);
        }

        if (this.#auth === NO_ACCOUNT && code !== HUB_CODE) {
          this.#auth = this.#resolveAuth();
          this.#conn.setAuth(this.#auth);
        }
        if (this.#auth === NO_ACCOUNT && code !== HUB_CODE) {
          throw new Error("Sign in (Account tab) or pick LEBGOON Hub with a Bridge");
        }

        this.#detail = `connecting to ${countryName(target.code, target.name)}…`;
        this.#emit();

        const hasVpn = target.servers.some((srv) => !srv.hub);
        const pass = hasVpn ? this.#conn.currentPass(stop.signal) : null;
        if (hasVpn) await unlessStopped(stop.signal, pass);

        await unlessStopped(stop.signal, this.#servers.sure(target, stop.signal));
        await unlessStopped(stop.signal, this.#conn.selectServer(target, async (srv) => {
          if (!srv.hub && pass) await unlessStopped(stop.signal, pass);
          await this.#global?.addServer(srv);
          await checkVpn(this.#conn, srv).then(
            () => this.#servers.heard(srv, true),
            (err) => {
              if (err instanceof VpnCheckError) this.#servers.heard(srv, err.answered);
              throw err;
            },
          );
        }, (srv) => this.#servers.answers(srv)));

        this.#resolvedCode = String(target.code || "").toUpperCase();
        this.#resolvedName = target.code === HUB_CODE ? "LEBGOON Hub" : countryName(target.code, target.name);
        this.#latencyMs = this.#servers.of(target)?.ms ?? null;
      }

      const host = proxyHost(this.#settings);
      const port = this.#settings.port;
      if (!this.#proxy) {
        this.#proxy = await startProxy(this.#conn, host, port, (addr) => loginFor(this.#settings, addr));
      } else {
        this.#proxy.reset();
      }

      saveLastCountry(fastest ? FASTEST_CODE : code);
      this.#status = "connected";
      this.#connectedSince = Date.now();
      this.#detail = "";
      this.#emit();

      // Fetch exit IP & usage asynchronously
      const pHost = dialHost(host);
      const pPort = this.#proxy.port;
      void (this.#resolvedCode === HUB_CODE
        ? publicExit({ host: pHost, port: pPort }, 2).then((x) => {
            if (this.#status !== "connected") return;
            if (x?.ip) this.#exitIp = x.ip;
            const exitCode = String(x?.country || "").trim().toUpperCase();
            if (/^[A-Z]{2}$/.test(exitCode) && exitCode !== "XX" && exitCode !== "T1") {
              this.#resolvedCode = exitCode;
              this.#resolvedName = `Hub · ${countryName(exitCode, exitCode)}`;
            }
            this.#emit();
          })
        : publicIp({ host: pHost, port: pPort }, 2).then((ip) => {
            if (this.#status !== "connected") return;
            if (ip) this.#exitIp = ip;
            this.#emit();
          }));

      if (this.#auth !== NO_ACCOUNT) {
        void this.#conn.refreshUsage().then(() => this.#emit(), () => {});
      }

      // Engage Global TUN if preferred
      if (!this.#settings.proxyOnly && !this.#global) {
        await this.setGlobal(true).catch((err) => {
          this.#error = `Global TUN skipped (Proxy active): ${err.message}`;
          this.#emit();
        });
      }
    } catch (err) {
      if (stop.signal.aborted && err?.message === "cancelled") {
        this.#status = this.#proxy ? "connected" : "disconnected";
        this.#detail = "";
      } else {
        this.#error = err?.message || "Connection failed";
        if (!this.#proxy) {
          this.#status = "disconnected";
          this.#resolvedCode = null;
          this.#resolvedName = null;
          this.#latencyMs = null;
          this.#connectedSince = null;
          this.#exitIp = "—";
        }
        this.#detail = "";
      }
      this.#emit();
    } finally {
      clearTimeout(limit);
      if (this.#connectStop === stop) this.#connectStop = null;
    }
    return this.snapshot();
  }

  async disconnect() {
    if (this.#connectStop) {
      this.#connectStop.abort(new Error("cancelled"));
      this.#connectStop = null;
    }
    if (this.#global) {
      await this.#global.stop().catch(() => {});
      this.#global = null;
    }
    if (this.#proxy) {
      await this.#proxy.close().catch(() => {});
      this.#proxy = null;
    }
    this.#status = "disconnected";
    this.#detail = "";
    this.#error = "";
    this.#resolvedCode = null;
    this.#resolvedName = null;
    this.#latencyMs = null;
    this.#connectedSince = null;
    this.#exitIp = "—";
    this.#emit();
    return this.snapshot();
  }

  async setGlobal(on, password) {
    this.#settings = { ...this.#settings, ...(on ? { proxyOnly: undefined } : { proxyOnly: true }) };
    if (!on) delete this.#settings.proxyOnly;
    saveSettings(this.#settings);

    if (!on) {
      if (this.#global) {
        await this.#global.stop().catch(() => {});
        this.#global = null;
      }
      this.#emit();
      return this.snapshot();
    }

    if (!this.#proxy || !this.#conn.server) {
      this.#emit();
      return this.snapshot();
    }
    if (this.#global) return this.snapshot();

    const other = await otherVpn();
    if (other) throw other;

    let priv = null;
    let t2sPath = this.#tun2socksPath;
    const dlT2s = async () => {
      if (!t2sPath) {
        const via = this.#proxy ? { host: dialHost(proxyHost(this.#settings)), port: this.#proxy.port } : undefined;
        t2sPath = this.#tun2socksPath = await ensureTun2socks({ proxy: via });
      }
      return t2sPath;
    };

    if (WIN || (await isPrivileged())) {
      const helper = await helperFor(null, dlT2s);
      priv = helper?.priv ?? (await adminPriv(true));
      t2sPath = helper?.tun2socksPath ?? (await dlT2s());
    } else if (await helperReady()) {
      const helper = await helperFor("", dlT2s);
      priv = helper.priv;
      t2sPath = helper.tun2socksPath;
    } else if (sudoUsesTouchId() && (await touchIdSudo())) {
      const helper = await helperFor("", dlT2s);
      priv = helper?.priv ?? sudoPriv("");
      t2sPath = helper?.tun2socksPath ?? (await dlT2s());
    } else if (typeof password === "string" && password) {
      const ok = await validateSudo(password);
      if (!ok) throw new Error("Incorrect sudo password");
      const helper = await helperFor(password, dlT2s);
      priv = helper?.priv ?? sudoPriv(password);
      t2sPath = helper?.tun2socksPath ?? (await dlT2s());
    } else {
      throw new Error("sudo password required");
    }

    const session = new GlobalSession({
      priv,
      server: this.#conn.server,
      proxyHost: proxyHost(this.#settings),
      proxyPort: this.#settings.port,
      tun2socksPath: t2sPath,
      force: false,
    });
    session.onExit(() => {
      if (this.#global === session) {
        this.#global = null;
        void session.stop().catch(() => {});
        this.#emit();
      }
    });
    await session.start();
    this.#global = session;
    const ip = await session.verifyExitIp(!!this.#conn.relay).catch(() => null);
    if (ip) this.#exitIp = ip;
    this.#emit();
    return this.snapshot();
  }

  async updateSettings(body) {
    let next = { ...this.#settings };
    let restartProxy = false;

    if (typeof body.share === "boolean" && body.share !== next.share) {
      next.share = body.share;
      restartProxy = true;
    }
    if (body.port !== undefined) {
      const p = Number(body.port);
      if (!validPort(p)) throw new Error("Port must be 1-65535");
      if (p !== next.port) {
        next.port = p;
        restartProxy = true;
      }
    }
    if (body.splitMode) {
      if (body.splitMode === "off") {
        next.split = withCountry({ ...next.split, probe: undefined }, null);
        delete next.split.probe;
      } else if (body.splitMode === "ir") {
        next.split = withCountry({ ...next.split, probe: undefined }, "ir");
        delete next.split.probe;
      } else if (body.splitMode === "ir-save") {
        next.split = { ...withCountry(next.split, "ir"), probe: true };
      } else if (body.splitMode === "ru") {
        next.split = withCountry({ ...next.split, probe: undefined }, "ru");
        delete next.split.probe;
      }
    }
    if (typeof body.malware === "boolean" || typeof body.ads === "boolean") {
      const blk = blockerOf(next.blocker);
      const set = new Set(blk.lists);
      if (typeof body.malware === "boolean") body.malware ? set.add("malware") : set.delete("malware");
      if (typeof body.ads === "boolean") body.ads ? set.add("ads") : set.delete("ads");
      next.blocker = { ...blk, lists: [...set] };
    }
    if (typeof body.bridge === "string") {
      const trimmed = body.bridge.trim();
      if (!trimmed) {
        next = { ...next, ...bridgesPatch([]) };
        delete next.bridge;
        delete next.moreBridges;
      } else {
        const link = parseBridge(trimmed);
        if (!link) throw new Error("Invalid bridge link (expected https://<worker>/<key>)");
        const res = await askBridge(link);
        if (!res.ok) throw new Error(res.why || "Bridge unreachable");
        next = { ...next, ...bridgesPatch([link]) };
      }
      useBridge(bridgesOf(next));
      try { this.#list = await fetchServerList(); } catch {}
    }
    if (body.relayDeploymentId !== undefined && body.relayAuthKey !== undefined) {
      const dep = String(body.relayDeploymentId || "").trim();
      const key = String(body.relayAuthKey || "").trim();
      if (!dep || !key) {
        delete next.relay;
        delete next.moreRelays;
        next.relayOn = false;
      } else {
        next.relay = { deploymentId: dep, authKey: key };
        next.relayOn = true;
      }
      useRelay(loadRelay(next));
    }
    if (typeof body.relayOn === "boolean") {
      next.relayOn = body.relayOn;
      useRelay(loadRelay(next));
    }
    if (body.lang === "en" || body.lang === "fa") {
      next.lang = body.lang;
    }
    if (["sakura-night", "sakura-blush", "velvet-rose", "berry-glass", "dark", "light"].includes(body.theme)) {
      next.theme = body.theme;
    }

    this.#settings = next;
    saveSettings(next);
    this.#applyShield();

    if (restartProxy && this.#proxy) {
      await this.#proxy.close().catch(() => {});
      this.#proxy = await startProxy(this.#conn, proxyHost(next), next.port, (addr) => loginFor(next, addr));
    }
    this.#emit();
    return this.snapshot();
  }

  async quit() {
    await this.disconnect();
    try { this.#browserProc?.kill(); } catch {}
    this.#quitResolve?.();
  }

  startServer() {
    const html = renderGuiHtml({ token: this.#token, preview: false, version: VERSION });
    const repoRoot = isSea() || typeof import.meta?.url !== "string" ? null : fileURLToPath(new URL("../..", import.meta.url));
    const distDir = repoRoot ? join(repoRoot, "dist") : null;
    const distIndex = distDir ? join(distDir, "index.html") : null;
    const hasDiskDist = Boolean(distIndex && existsSync(distIndex));
    const hasSeaDist = hasSeaAsset("dist/index.html");
    const hasDist = hasDiskDist || hasSeaDist;
    const readRepoOrSea = (seaKey, relPath) => {
      try {
        if (hasSeaAsset(seaKey)) return readAssetText(seaKey);
      } catch {}
      try {
        if (repoRoot) {
          const p = join(repoRoot, relPath);
          if (existsSync(p)) return readFileSync(p, "utf8");
        }
      } catch {}
      return null;
    };
    const mimeMap = {
      ".html": "text/html; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".svg": "image/svg+xml",
      ".ico": "image/x-icon",
      ".json": "application/json; charset=utf-8",
      ".woff2": "font/woff2",
    };

    const server = createServer(async (req, res) => {
      this.#httpServer = server;
      const u = new URL(req.url || "/", "http://127.0.0.1");
      const cookieHdr = String(req.headers.cookie || "");
      const hasCookie = cookieHdr.split(";").some((c) => c.trim() === `lebgoon_gui=${this.#launchKey}`);
      const hasQuery = u.searchParams.get("k") === this.#launchKey;

      if (req.method === "GET" && u.pathname === "/") {
        if (!hasCookie && !hasQuery) {
          res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
          return res.end("Forbidden");
        }
        const pageHtml = hasSeaDist
          ? readAssetText("dist/index.html")
          : hasDiskDist
            ? readFileSync(distIndex, "utf8")
            : html;
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store, no-cache, must-revalidate",
          pragma: "no-cache",
          "x-content-type-options": "nosniff",
          "x-frame-options": "DENY",
          "referrer-policy": "no-referrer",
          ...(hasQuery ? { "set-cookie": `lebgoon_gui=${this.#launchKey}; HttpOnly; SameSite=Strict; Path=/` } : {}),
        });
        return res.end(pageHtml);
      }

      if (req.method === "GET" && u.pathname === "/favicon.ico") {
        try {
          const ico = readAssetBuffer("lebgoon.ico", () => new URL("./assets/lebgoon.ico", import.meta.url));
          res.writeHead(200, { "content-type": "image/x-icon", "cache-control": "public, max-age=86400" });
          return res.end(ico);
        } catch {
          res.writeHead(204);
          return res.end();
        }
      }

      if (req.method === "GET" && hasDist && !u.pathname.startsWith("/api/")) {
        const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
        const ext = extname(rel).toLowerCase();
        const seaKey = `dist/${rel}`;
        if (hasSeaDist && hasSeaAsset(seaKey)) {
          res.writeHead(200, {
            "content-type": mimeMap[ext] || "application/octet-stream",
            "x-content-type-options": "nosniff",
          });
          return res.end(readAssetBuffer(seaKey));
        }
        if (hasDiskDist) {
          const candidate = resolve(distDir, rel);
          if (candidate.startsWith(distDir + sep) && existsSync(candidate) && statSync(candidate).isFile()) {
            res.writeHead(200, {
              "content-type": mimeMap[ext] || "application/octet-stream",
              "x-content-type-options": "nosniff",
            });
            return res.end(readFileSync(candidate));
          }
        }
      }

      const hdrToken = req.headers["x-lebgoon-token"] || u.searchParams.get("t");
      if (hdrToken !== this.#token && !hasCookie) {
        res.writeHead(403, { "content-type": "application/json" });
        return res.end(JSON.stringify({ error: "Forbidden" }));
      }

      if (req.method === "GET" && u.pathname === "/api/events") {
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
        this.#clients.add(res);
        res.write(`data: ${JSON.stringify(this.snapshot())}\n\n`);
        req.on("close", () => this.#clients.delete(res));
        return;
      }

      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 65536) break;
        }
        try { body = raw ? JSON.parse(raw) : {}; } catch {}
      }

      const send = (code, data) => {
        res.writeHead(code, { "content-type": "application/json" });
        res.end(JSON.stringify(data));
      };

      try {
        if (u.pathname === "/api/state") return send(200, this.snapshot());
        if (u.pathname === "/api/connect") return send(200, await this.connect(body.code));
        if (u.pathname === "/api/disconnect") return send(200, await this.disconnect());
        if (u.pathname === "/api/global") return send(200, await this.setGlobal(!!body.on, body.password));
        if (u.pathname === "/api/probe") {
          this.#probing = true;
          this.#emit();
          void this.#servers.again(this.#list).finally(() => {
            this.#probing = false;
            this.#emit();
          });
          return send(200, this.snapshot());
        }
        if (u.pathname === "/api/settings") return send(200, await this.updateSettings(body));
        if (u.pathname === "/api/bridge-code") {
          const key = newBridgeKey();
          return send(200, { key, code: bridgeWorker(key) });
        }
        if (u.pathname === "/api/shortcut") {
          return send(200, await createDesktopShortcut());
        }
        if (u.pathname === "/api/info") {
          const hotRaw = readRepoOrSea("repo/hot.json", "hot.json");
          const hubRaw = readRepoOrSea("repo/hub.json", "hub.json");
          let hotInfo = null;
          let hubInfo = null;
          try {
            if (hotRaw) {
              const p = JSON.parse(hotRaw);
              const d = typeof p.data === "string" ? JSON.parse(p.data) : null;
              hotInfo = { validFormat: Boolean(p.data && p.sig), issued: d?.issued, rules: d ?? undefined };
            }
          } catch {}
          try {
            if (hubRaw) {
              const p = JSON.parse(hubRaw);
              hubInfo = { validEnvelope: Boolean(p.v === 1 && p.k && p.iv && p.sealed), version: p.v, keyId: p.k };
            }
          } catch {}
          return send(200, {
            package: { name: "lebgoon-vpn", version: VERSION, description: "LEBGOON VPN — Anime tsundere desktop, web, and terminal VPN client" },
            brand: { appName: "LEBGOON VPN", cmdName: "lebgoon", tagline: "Anime Tsundere VPN & Proxy Client", mascot: "Natsuki (DDLC)", logoSymbol: "🎀", asciiLogo: ["LEBGOON VPN"], accentColor: "#f43f7e" },
            banner: `🎀 LEBGOON VPN v${VERSION}`,
            hot: hotInfo,
            hub: hubInfo,
          });
        }
        if (u.pathname === "/api/relay/script") {
          const code = readAssetText("relay/Code.gs", () => new URL("./assets/relay/Code.gs", import.meta.url));
          return send(200, { code });
        }
        if (u.pathname === "/api/bridge/generate") {
          if (typeof body.testLink === "string" && body.testLink.trim()) {
            const link = parseBridge(body.testLink.trim());
            if (!link) return send(200, { parsed: null });
            const hostPart = link.url.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
            return send(200, { parsed: { url: link.url, host: hostPart, key: link.key } });
          }
          const key = typeof body.existingKey === "string" && body.existingKey.trim() ? body.existingKey.trim() : newBridgeKey();
          return send(200, { key, code: bridgeWorker(key) });
        }
        if (u.pathname === "/api/auth/hawk") {
          const token = typeof body.sessionToken === "string" && body.sessionToken.trim() ? body.sessionToken.trim() : randomBytes(32).toString("hex");
          if (!/^[0-9a-f]{64}$/i.test(token)) throw new Error("sessionToken must be 64 hex characters (32 bytes)");
          const rawKey = Buffer.from(hkdfSync("sha256", Buffer.from(token, "hex"), Buffer.alloc(0), Buffer.from("identity.mozilla.com/picl/v1/sessionToken"), 64));
          const tokenId = rawKey.subarray(0, 32).toString("hex");
          const hmacKey = rawKey.subarray(32, 64);
          const ts = Math.floor(Date.now() / 1000);
          const nonce = randomBytes(6).toString("hex");
          const norm = `hawk.1.header\n${ts}\n${nonce}\nPOST\n/v1/oauth/token\napi.accounts.firefox.com\n443\n\n\n`;
          const mac = createHmac("sha256", hmacKey).update(norm).digest("base64");
          const authorization = `Hawk id="${tokenId}", ts="${ts}", nonce="${nonce}", mac="${mac}"`;
          return send(200, {
            ok: true,
            generatedSample: !body.sessionToken?.trim(),
            sessionTokenLengthBytes: 32,
            tokenId,
            hmacKeyPreview: `${hmacKey.toString("hex").slice(0, 12)}...`,
            hawk: { authorization, ts, nonce, mac },
          });
        }
        if (u.pathname === "/api/hub/inspect") {
          if (body.generateKey) return send(200, { generatedKey: randomBytes(32).toString("base64") });
          const hubRaw = readRepoOrSea("repo/hub.json", "hub.json");
          if (!hubRaw) throw new Error("hub.json not found");
          const envJson = JSON.parse(hubRaw);
          const envelope = { validEnvelope: Boolean(envJson.v === 1 && envJson.k && envJson.iv && envJson.sealed), version: envJson.v, keyId: envJson.k };
          const keyInput = typeof body.keyBase64 === "string" ? body.keyBase64.trim() : "";
          if (!keyInput) return send(200, { ok: true, unlocked: false, envelope });
          const key = hubKeyOf(keyInput);
          if (!key) return send(400, { ok: false, error: "Key must be 32 bytes in base64 (44 chars ending with =)", envelope });
          const parsed = parseHubEnvelope(hubRaw, undefined, key);
          if (!parsed) return send(200, { ok: true, unlocked: false, error: "Key did not decrypt hub.json (wrong key or expired)", envelope });
          return send(200, {
            ok: true,
            unlocked: true,
            envelope,
            issued: parsed.issued,
            expires: null,
            proxyCount: parsed.proxies.length,
            proxies: parsed.proxies.map((p) => ({ host: p.host, port: p.port, place: p.place ?? "Unknown" })),
          });
        }
        if (u.pathname === "/api/installers" || u.pathname.startsWith("/api/installers/")) {
          const defs = [
            { id: "install.sh", sea: "repo/install.sh", rel: "install.sh", label: "macOS & Linux Installer", platform: "Linux / macOS", mime: "text/x-shellscript", summary: "Standalone curl | sh installer with animated sakura progress bar and global lebgoon CLI setup." },
            { id: "install.ps1", sea: "repo/install.ps1", rel: "install.ps1", label: "Windows PowerShell Installer", platform: "Windows 10/11 (x64 & ARM64)", mime: "text/plain", summary: "One-line PowerShell installer fetching LEBGOON-VPN-Setup.exe with zero Node.js dependency." },
            { id: "install.cmd", sea: "repo/install.cmd", rel: "install.cmd", label: "Windows CMD Bootstrapper", platform: "Windows CMD", mime: "text/plain", summary: "Batch installer for npm global lebgoon CLI and desktop shortcut registration." },
            { id: "installer.iss", sea: "repo/scripts/installer.iss", rel: "scripts/installer.iss", label: "Inno Setup Wizard Script", platform: "Windows Setup (.exe)", mime: "text/plain", summary: "Chrome-style silent Windows installer creating Desktop & Start Menu shortcuts with lebgoon.ico." },
            { id: "build-win-exe.mjs", sea: "repo/scripts/build-win-exe.mjs", rel: "scripts/build-win-exe.mjs", label: "Cross-Platform Node 22 SEA Packager", platform: "Win / macOS / Linux", mime: "text/javascript", summary: "Bundles, XOR-seals, and packages standalone .exe, .dmg, .deb, and .tar.gz installers." },
          ];
          if (u.pathname === "/api/installers") {
            const items = defs.map((d) => ({
              id: d.id,
              label: d.label,
              platform: d.platform,
              summary: d.summary,
              content: readRepoOrSea(d.sea, d.rel) ?? "",
            }));
            return send(200, { items });
          }
          const m = /^\/api\/installers\/([^/]+)\/download$/.exec(u.pathname);
          if (m) {
            const id = decodeURIComponent(m[1]);
            const def = defs.find((d) => d.id === id);
            const content = def ? readRepoOrSea(def.sea, def.rel) : null;
            if (!def || !content) return send(404, { error: "Installer file not found" });
            res.writeHead(200, {
              "content-type": def.mime,
              "content-disposition": `attachment; filename="${id}"`,
            });
            return res.end(content);
          }
        }
        if (u.pathname === "/api/releases") {
          return send(200, {
            building: false,
            buildError: null,
            items: [
              {
                id: "win-exe",
                filename: "LEBGOON-VPN.exe",
                label: "Windows Standalone App (.exe)",
                platform: "Windows 10 / 11",
                arch: "x64",
                kind: "exe",
                description: "Self-contained Natsuki GUI + VPN engine + CLI executable.",
                available: false,
                sizeBytes: 0,
                sha256: null,
                downloadUrl: "https://github.com/lebgoon/lebgoon-vpn/releases/latest",
                primary: true,
              },
            ],
          });
        }
        if (u.pathname === "/api/account/signin") {
          const ff = findAccount();
          if (ff?.signedIn) {
            this.#accounts = withFirefox(this.#accounts);
            saveAccounts(this.#accounts);
            this.#auth = this.#resolveAuth();
            this.#conn.setAuth(this.#auth);
            forgetToken();
            await this.#activateProactively();
            this.#emit();
            return send(200, this.snapshot());
          }
          const saved = loadSavedToken();
          if (saved) {
            this.#auth = this.#resolveAuth();
            this.#conn.setAuth(this.#auth);
            await this.#activateProactively();
            this.#emit();
            return send(200, this.snapshot());
          }
          if (body.silentOnly) {
            return send(200, { needMethod: true, ...this.snapshot() });
          }
          const s = await signInWindow(AbortSignal.timeout(300_000));
          if (!s) throw new Error("Sign-in cancelled");
          this.#accounts = withOwn(without(this.#accounts, FIREFOX), { uid: s.uid, email: s.email, sessionToken: s.sessionToken });
          saveAccounts(this.#accounts);
          this.#auth = this.#resolveAuth();
          this.#conn.setAuth(this.#auth);
          await this.#activateProactively();
          this.#emit();
          return send(200, this.snapshot());
        }
        if (u.pathname === "/api/account/token") {
          const raw = String(body.token || "").trim();
          if (!raw) throw new Error("Paste a Mozilla sessionToken or VPN access token");
          if (/^[0-9a-f]{64}$/i.test(raw)) {
            const sessionHex = raw.toLowerCase();
            const sa = new SessionAuth(() => sessionHex);
            const accessTok = await sa.getAccessToken(AbortSignal.timeout(15_000));
            let email = "Mozilla Account";
            let uid = createHash("sha256").update(sessionHex).digest("hex").slice(0, 32);
            try {
              const pRes = await mozillaFetch(`${PROFILE_API}/profile`, { headers: { authorization: `Bearer ${accessTok}` } }, AbortSignal.timeout(8_000));
              if (pRes.ok) {
                const p = await pRes.json();
                if (typeof p.email === "string" && p.email) email = p.email;
                if (typeof p.uid === "string" && p.uid) uid = p.uid;
              }
            } catch {}
            await activateGuardian(accessTok, AbortSignal.timeout(10_000)).catch(() => false);
            this.#accounts = withOwn(without(this.#accounts, FIREFOX), { uid, email, sessionToken: sessionHex });
            saveAccounts(this.#accounts);
            forgetToken();
            this.#auth = this.#resolveAuth();
            this.#conn.setAuth(this.#auth);
            await this.#conn.refreshUsage(AbortSignal.timeout(10_000)).catch(() => {});
            this.#emit();
            return send(200, this.snapshot());
          }
          if (validToken(raw)) {
            const problem = await tokenProblem(raw);
            if (problem) throw new Error(`Token ${problem}`);
            await activateGuardian(raw, AbortSignal.timeout(10_000)).catch(() => false);
            saveToken(raw);
            this.#accounts = without(this.#accounts, FIREFOX);
            saveAccounts(this.#accounts);
            this.#auth = new StaticAuth(raw);
            this.#conn.setAuth(this.#auth);
            await this.#conn.refreshUsage(AbortSignal.timeout(10_000)).catch(() => {});
            this.#emit();
            return send(200, this.snapshot());
          }
          throw new Error("Invalid token: expected 64-hex FxA sessionToken or Mozilla VPN JWT");
        }
        if (u.pathname === "/api/account/firefox") {
          const ff = peekFirefox();
          const f = findAccount();
          if (!f?.signedIn && !ff) throw new Error("Firefox is not signed in on this computer");
          this.#accounts = withFirefox(this.#accounts);
          saveAccounts(this.#accounts);
          this.#auth = this.#resolveAuth();
          this.#conn.setAuth(this.#auth);
          forgetToken();
          await this.#activateProactively();
          this.#emit();
          return send(200, this.snapshot());
        }
        if (u.pathname === "/api/account/window") {
          const s = await signInWindow(AbortSignal.timeout(300_000));
          if (!s) throw new Error("Sign-in window cancelled");
          this.#accounts = withOwn(without(this.#accounts, FIREFOX), { uid: s.uid, email: s.email, sessionToken: s.sessionToken });
          saveAccounts(this.#accounts);
          this.#auth = this.#resolveAuth();
          this.#conn.setAuth(this.#auth);
          await this.#activateProactively();
          this.#emit();
          return send(200, this.snapshot());
        }
        if (u.pathname === "/api/account/pair") {
          const stop = new AbortController();
          let codeOut = "";
          void deviceLogin({
            signal: stop.signal,
            say: (txt) => {
              const m = String(txt).replace(/\x1b\[[0-9;]*m/g, "").match(/\b([A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9]\s+[A-Z0-9])\b/);
              if (m) codeOut = m[1].replace(/\s+/g, "");
            },
          }).then(async (email) => {
            if (email) {
              this.#accounts = loadAccounts();
              this.#auth = this.#resolveAuth();
              this.#conn.setAuth(this.#auth);
              await this.#activateProactively();
              this.#emit();
            }
          }).catch(() => {});
          for (let i = 0; i < 15 && !codeOut; i++) {
            await new Promise((r) => setTimeout(r, 120));
          }
          setTimeout(() => stop.abort(), 180_000).unref();
          return send(200, { code: codeOut || "check terminal", host: lanIp() || "same Wi-Fi" });
        }
        if (u.pathname === "/api/account/signout") {
          if (this.#accounts.current) {
            this.#accounts = without(this.#accounts, this.#accounts.current);
            saveAccounts(this.#accounts);
          }
          forgetToken();
          this.#auth = this.#resolveAuth();
          this.#conn.setAuth(this.#auth);
          this.#emit();
          return send(200, this.snapshot());
        }
        if (u.pathname === "/api/update/check") {
          this.#updateCheckBusy = true;
          this.#updateMsg = "Checking GitHub…";
          this.#emit();
          try {
            await checkUpdate(this.#updateWays(), { force: true });
            const st = updateState();
            this.#updateMsg = st.latest
              ? `Update ${st.latest} available`
              : st.upToDate
                ? `Up to date (${VERSION})`
                : `Couldn't reach GitHub${st.error ? ` (${st.error})` : ""}`;
          } finally {
            this.#updateCheckBusy = false;
            this.#emit();
          }
          return send(200, this.snapshot());
        }
        if (u.pathname === "/api/update/apply") {
          if (!canUpdate()) throw new Error("In-app update isn't available when run via npx");
          const ways = this.#updateWays();
          try {
            let file = this.#pendingUpdateFile;
            if (!file || !existsSync(file)) {
              this.#updateMsg = "Downloading from GitHub…";
              this.#emit();
              file = await downloadUpdate(ways, {
                progress: (pct) => {
                  this.#updateMsg = `Downloading… ${pct}%`;
                  this.#emit();
                },
              });
              this.#pendingUpdateFile = file;
            }
            this.#updateMsg = "Installing update…";
            this.#emit();
            await this.disconnect();
            const rc = runUpdate(file, { sudoPassword: body.password, capture: true });
            if (rc !== 0) {
              const reason = updateError() || `Update failed (exit ${rc})`;
              if (/sudo password required/i.test(reason)) throw new Error("sudo password required");
              this.#pendingUpdateFile = null;
              throw new Error(reason);
            }
            this.#pendingUpdateFile = null;
            this.#updateMsg = "Updated! Restarting…";
            this.#emit();
            send(200, { message: "Updated! Restarting…" });
            setTimeout(() => {
              for (const res of this.#clients) {
                try { res.end(); } catch {}
              }
              this.#clients.clear();
              try { this.#httpServer?.close(); } catch {}
              restartDetached();
            }, 300);
            return;
          } catch (err) {
            const msg = err?.message || "Update failed";
            this.#updateMsg = /sudo password required/i.test(msg) ? "Administrator password required" : `Update failed: ${msg}`;
            this.#emit();
            throw err;
          }
        }
        if (u.pathname === "/api/quit") {
          send(200, { ok: true });
          setTimeout(() => void this.quit(), 50);
          return;
        }
        send(404, { error: "Not found" });
      } catch (err) {
        send(400, { error: err?.message || "Request failed" });
      }
    });

    return new Promise((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        resolve({ server, port: typeof addr === "object" && addr ? addr.port : 0 });
      });
    });
  }

  async run({ noOpen = false } = {}) {
    await this.init();
    const { server, port } = await this.startServer();
    const url = `http://127.0.0.1:${port}/?k=${this.#launchKey}`;
    const browser = findAppBrowser();

    const closed = new Promise((resolve) => {
      this.#quitResolve = resolve;
    });

    const cleanup = () => void this.quit();
    process.once("SIGINT", cleanup);
    process.once("SIGTERM", cleanup);

    if (!noOpen) {
      if (browser) {
        const profile = join(userHome(), ".cache", "lebgoon-vpn", "gui-profile");
        mkdirSync(profile, { recursive: true });
        this.#browserProc = spawn(browser, [
          `--app=${url}`,
          "--window-size=1080,740",
          `--user-data-dir=${profile}`,
          "--no-first-run",
          "--disable-extensions",
        ], { stdio: "ignore" });
        this.#browserProc.on("exit", () => {
          // Give a brief grace window in case browser delegated to an existing instance
          setTimeout(() => {
            if (!this.#clients.size) void this.quit();
          }, 1200);
        });
      } else {
        openUrl(url);
        console.log(`LEBGOON VPN GUI running at ${url}`);
      }
    } else {
      console.log(`LEBGOON VPN GUI listening on ${url}`);
    }

    await closed;
    server.close();
  }
}

export async function cmdGui() {
  if (process.argv.includes("--shortcut")) {
    const res = await createDesktopShortcut();
    console.log(res.message);
    return;
  }
  const ctrl = new GuiController();
  await ctrl.run({ noOpen: process.argv.includes("--no-open") });
}
