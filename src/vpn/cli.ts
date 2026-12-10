#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { buildHawkHeader, mintAccessToken } from "./auth.ts";
import { DEFAULT_BRAND, LOCATIONS, renderCmdBanner } from "./brand.ts";
import { generateBridgeWorker } from "./bridge.ts";
import { fetchProxyPass, getGuardianStatus } from "./guardian.ts";
import { parseHot } from "./hot.ts";
import { inspectHubEnvelope } from "./hub.ts";
import { findFirefoxSession } from "./profile.ts";
import { startDualProxyServer } from "./proxy.ts";
import { fetchServerList, probeAllEndpoints } from "./serverlist.ts";
import type { VpnEndpoint } from "./serverlist.ts";
import { enableSystemProxy, restoreSystemProxy } from "./sysproxy.ts";
import type { SavedProxyState } from "./sysproxy.ts";

function resolveRootFile(name: string): string {
  const oneUp = fileURLToPath(new URL(`../${name}`, import.meta.url));
  if (existsSync(oneUp)) return oneUp;
  return fileURLToPath(new URL(`../../${name}`, import.meta.url));
}

function readPkgVersion(): string {
  try {
    const pkgPath = resolveRootFile("package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: string };
    return pkg.version ?? "2.1.0";
  } catch {
    return "2.1.0";
  }
}

function formatGiB(bytes?: number): string {
  if (bytes === undefined) return "unknown";
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function printHelp(): void {
  console.log(renderCmdBanner(DEFAULT_BRAND, Boolean(process.stdout.isTTY)));
  console.log("");
  console.log(`Usage: ${DEFAULT_BRAND.cmdName} [command] [options]`);
  console.log("");
  console.log("Commands:");
  console.log("  (no args)          Interactive terminal selector & VPN proxy launcher");
  console.log("  proxy              Start local SOCKS5 + HTTP proxy on 127.0.0.1:1080");
  console.log("    --country <CODE> US, DE, JP, AU, AR, ZA, or FASTEST (default)");
  console.log("    --port <PORT>    Local proxy port (default: 1080)");
  console.log("    --host <HOST>    Local bind address (default: 127.0.0.1)");
  console.log("    --system-proxy   Route Windows apps/browsers automatically (restored on exit)");
  console.log("    --profile <DIR>  Explicit Firefox profile directory");
  console.log("  global             Connect with Windows System Proxy enabled");
  console.log("  restore            Turn off Windows System Proxy if left enabled");
  console.log("  countries          List & latency-check available VPN locations");
  console.log("  usage              Check Firefox login & monthly data quota");
  console.log("  doctor             Verify Firefox profile, FxA token, Guardian, and servers");
  console.log("  bridge new         Generate a Cloudflare Worker bridge script");
  console.log("  hot                Inspect hot.json rules");
  console.log("  auth <64-hex>      Derive FxA HAWK header from a 32-byte hex session token");
  console.log("  --version          Print version");
  console.log("  help               Show this help");
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  return undefined;
}

async function resolveAuthAndQuota(profileArg?: string): Promise<{
  email?: string;
  profileDir: string;
  getToken: () => Promise<string>;
  quotaLine: string;
}> {
  const session = findFirefoxSession(profileArg);
  if (!session) {
    throw new Error(
      "No signed-in Firefox profile found (signedInUser.json). Open Firefox, sign in to your Mozilla account, and retry (or pass --profile <dir>).",
    );
  }

  let cachedPass: { token: string; expiresAtMs: number } | null = null;
  let lastQuota = "unknown";

  const refreshPass = async (): Promise<string> => {
    if (cachedPass && cachedPass.expiresAtMs - Date.now() > 60_000) {
      return cachedPass.token;
    }
    const { accessToken } = await mintAccessToken(session.sessionToken);
    const pass = await fetchProxyPass(accessToken);
    cachedPass = { token: pass.token, expiresAtMs: pass.expiresAtMs };
    if (pass.quotaRemainingBytes !== undefined || pass.quotaLimitBytes !== undefined) {
      lastQuota = `${formatGiB(pass.quotaRemainingBytes)} of ${formatGiB(pass.quotaLimitBytes)} remaining`;
    }
    return pass.token;
  };

  await refreshPass();
  return {
    email: session.email,
    profileDir: session.profileDir,
    getToken: refreshPass,
    quotaLine: lastQuota,
  };
}

async function pickEndpoint(countryArg: string): Promise<VpnEndpoint> {
  const code = countryArg.trim().toUpperCase();
  const { endpoints } = await fetchServerList();
  const filtered = code === "FASTEST" || code === "AUTO"
    ? endpoints
    : endpoints.filter((e) => e.country === code);
  const candidates = filtered.length ? filtered : endpoints;
  const probed = await probeAllEndpoints(candidates);
  const working = probed.find((p) => p.ok) ?? probed[0];
  if (!working) {
    throw new Error(`No VPN endpoints available for ${code}`);
  }
  return working;
}

async function runProxyCommand(args: string[], forceSystemProxy: boolean = false): Promise<void> {
  const country = getFlag(args, "--country") ?? "FASTEST";
  const port = Number(getFlag(args, "--port") ?? "1080") || 1080;
  const host = getFlag(args, "--host") ?? "127.0.0.1";
  const profile = getFlag(args, "--profile");
  const useSysProxy = forceSystemProxy || args.includes("--system-proxy");

  console.log(renderCmdBanner(DEFAULT_BRAND, Boolean(process.stdout.isTTY)));
  console.log("");
  console.log("  [1/3] Reading Firefox account session...");
  const auth = await resolveAuthAndQuota(profile);
  console.log(`        Signed in as: ${auth.email ?? auth.profileDir}`);
  console.log(`        Quota       : ${auth.quotaLine}`);

  console.log(`  [2/3] Probing servers (${country.toUpperCase()})...`);
  const endpoint = await pickEndpoint(country);
  console.log(`        Selected    : ${endpoint.country} (${endpoint.countryName}) -> ${endpoint.hostname}:${endpoint.port}`);

  console.log(`  [3/3] Starting SOCKS5 + HTTP proxy...`);
  const bound = await startDualProxyServer({
    host,
    port,
    endpoint,
    getToken: auth.getToken,
    onLog: (m) => console.error(`  [proxy] ${m}`),
  });

  let savedSysProxy: SavedProxyState | null = null;
  if (useSysProxy && process.platform === "win32") {
    savedSysProxy = enableSystemProxy(bound.host, bound.port);
  }

  console.log("");
  console.log(`  ${DEFAULT_BRAND.logoSymbol} Connected via ${DEFAULT_BRAND.appName}!`);
  console.log(`  Local Proxy : ${bound.host}:${bound.port} (SOCKS5 + HTTP)`);
  if (useSysProxy && process.platform === "win32") {
    console.log("  System Mode : Windows System Proxy ENABLED (auto-restores on Ctrl+C)");
  } else {
    console.log(`  Env vars    : ALL_PROXY=socks5://${bound.host}:${bound.port}  HTTPS_PROXY=http://${bound.host}:${bound.port}`);
  }
  console.log("  Press Ctrl+C to disconnect.");

  await new Promise<void>((resolve) => {
    const stop = () => {
      if (savedSysProxy !== null || useSysProxy) {
        restoreSystemProxy(savedSysProxy);
      }
      bound.server.close(() => resolve());
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
}

async function runInteractive(): Promise<void> {
  console.log(renderCmdBanner(DEFAULT_BRAND, Boolean(process.stdout.isTTY)));
  console.log("");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log("Checking available Firefox VPN servers...");
    const { endpoints } = await fetchServerList();
    const probed = await probeAllEndpoints(endpoints);

    const byCountry = new Map<string, typeof probed[number]>();
    for (const ep of probed) {
      if (!byCountry.has(ep.country)) byCountry.set(ep.country, ep);
    }
    const choices = Array.from(byCountry.values());

    console.log("");
    console.log("  0. FASTEST  — Fastest here (auto)");
    choices.forEach((ep, idx) => {
      const status = ep.ok ? `${ep.latencyMs} ms` : `unreachable (${ep.error ?? "blocked"})`;
      console.log(`  ${idx + 1}. ${ep.country.padEnd(8)} — ${ep.countryName.padEnd(18)} [${status}]`);
    });
    console.log("");

    const answer = (await rl.question("Pick a location number to connect (or q to quit): ")).trim();
    if (!answer || answer.toLowerCase() === "q") {
      rl.close();
      return;
    }

    let sysProxy = false;
    if (process.platform === "win32") {
      const sysAns = (await rl.question("Enable Windows System Proxy for all browsers/apps? [Y/n]: ")).trim().toLowerCase();
      sysProxy = sysAns === "" || sysAns === "y" || sysAns === "yes";
    }
    rl.close();

    const num = Number(answer);
    const chosenCode = num === 0 || Number.isNaN(num)
      ? "FASTEST"
      : choices[num - 1]?.country ?? "FASTEST";
    await runProxyCommand(["--country", chosenCode], sysProxy);
  } catch (err) {
    rl.close();
    throw err;
  }
}

async function runDoctor(profileArg?: string): Promise<void> {
  const hotPath = resolveRootFile("hot.json");
  const hubPath = resolveRootFile("hub.json");
  const hotOk = existsSync(hotPath) ? parseHot(readFileSync(hotPath, "utf8")).validFormat : false;
  const hubInfo = existsSync(hubPath) ? inspectHubEnvelope(readFileSync(hubPath, "utf8")) : { validEnvelope: false };

  console.log(`${DEFAULT_BRAND.logoSymbol} ${DEFAULT_BRAND.appName} doctor (v${readPkgVersion()})`);
  console.log(`  Runtime      : Node ${process.version} (${process.platform}/${process.arch})`);
  console.log(`  hot.json     : ${hotOk ? "valid JSON envelope" : "missing or invalid"}`);
  console.log(`  hub.json     : ${hubInfo.validEnvelope ? `sealed v${hubInfo.version} (key ${hubInfo.keyId})` : "missing or invalid"}`);

  const session = findFirefoxSession(profileArg);
  if (!session) {
    console.log("  Firefox login: not found (sign in to Firefox browser first)");
    return;
  }
  console.log(`  Firefox login: ${session.email ?? session.profileName}`);

  try {
    const fxa = await mintAccessToken(session.sessionToken);
    console.log(`  FxA token    : OK (${fxa.source})`);
    const st = await getGuardianStatus(fxa.accessToken);
    console.log(`  Guardian API : HTTP ${st.status} (enrolled: ${st.enrolled})`);
    const pass = await fetchProxyPass(fxa.accessToken);
    console.log(`  Proxy quota  : ${formatGiB(pass.quotaRemainingBytes)} of ${formatGiB(pass.quotaLimitBytes)}`);
  } catch (err) {
    console.log(`  Auth/Guardian: ${err instanceof Error ? err.message : String(err)}`);
  }

  const { source, endpoints } = await fetchServerList();
  const probed = await probeAllEndpoints(endpoints);
  const reachable = probed.filter((p) => p.ok).length;
  console.log(`  Server list  : ${reachable}/${probed.length} reachable (source: ${source})`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (!cmd) {
    if (process.stdin.isTTY) {
      await runInteractive();
    } else {
      printHelp();
    }
    return;
  }

  if (cmd === "--version" || cmd === "-v") {
    console.log(`${DEFAULT_BRAND.cmdName} v${readPkgVersion()}`);
    return;
  }

  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    printHelp();
    return;
  }

  if (cmd === "restore") {
    restoreSystemProxy({ enabled: false, server: null });
    console.log(`${DEFAULT_BRAND.logoSymbol} System proxy restored (disabled).`);
    return;
  }

  if (cmd === "countries") {
    console.log(`${DEFAULT_BRAND.logoSymbol} ${DEFAULT_BRAND.appName} — Locations\n`);
    const { source, endpoints } = await fetchServerList();
    const probed = await probeAllEndpoints(endpoints);
    console.log(`Static catalog (${LOCATIONS.length} modes) + live probe (${source}):\n`);
    for (const ep of probed) {
      const state = ep.ok ? `${ep.latencyMs} ms` : `FAIL (${ep.error ?? "unreachable"})`;
      console.log(`  ${ep.country.padEnd(6)} ${ep.countryName.padEnd(18)} ${ep.hostname.padEnd(32)} ${state}`);
    }
    return;
  }

  if (cmd === "proxy") {
    await runProxyCommand(args.slice(1), false);
    return;
  }

  if (cmd === "global") {
    await runProxyCommand(args.slice(1), true);
    return;
  }

  if (cmd === "usage") {
    const auth = await resolveAuthAndQuota(getFlag(args.slice(1), "--profile"));
    console.log(`${DEFAULT_BRAND.logoSymbol} ${DEFAULT_BRAND.appName} Usage`);
    console.log(`  Account : ${auth.email ?? auth.profileDir}`);
    console.log(`  Quota   : ${auth.quotaLine}`);
    return;
  }

  if (cmd === "bridge" && args[1] === "new") {
    const { key, code } = generateBridgeWorker();
    console.log(`// Key: ${key}`);
    console.log(code);
    return;
  }

  if (cmd === "hot") {
    const hotPath = resolveRootFile("hot.json");
    if (!existsSync(hotPath)) {
      console.error("hot.json not found");
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(parseHot(readFileSync(hotPath, "utf8")), null, 2));
    return;
  }

  if (cmd === "auth") {
    const token = args[1] ?? "";
    if (!token) {
      console.error(`Usage: ${DEFAULT_BRAND.cmdName} auth <64-hex-session-token>`);
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(buildHawkHeader({ sessionTokenHex: token }), null, 2));
    return;
  }

  if (cmd === "doctor") {
    await runDoctor(getFlag(args.slice(1), "--profile"));
    return;
  }

  printHelp();
}

main().catch((err) => {
  console.error(`${DEFAULT_BRAND.logoSymbol} Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
