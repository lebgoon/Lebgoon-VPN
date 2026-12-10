import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { Request, Response } from "express";
import { createServer as createViteServer } from "vite";
import { buildHawkHeader, sessionCredentials } from "./src/vpn/auth.ts";
import { DEFAULT_BRAND, LOCATIONS, renderCmdBanner } from "./src/vpn/brand.ts";
import { generateBridgeWorker, getRelayAppsScript, parseBridgeLink } from "./src/vpn/bridge.ts";
import { parseHot } from "./src/vpn/hot.ts";
import { inspectHubEnvelope, keyOf, parseHub } from "./src/vpn/hub.ts";
import { GuiController } from "./src/cli/gui.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = __dirname;
const distDir = join(rootDir, "dist");

function readTextFile(relPath: string): string | null {
  const full = join(rootDir, relPath);
  return existsSync(full) ? readFileSync(full, "utf8") : null;
}

function readPackageMeta(): { name: string; version: string; description: string } {
  try {
    const raw = readTextFile("package.json");
    if (raw) {
      const parsed = JSON.parse(raw) as { name?: string; version?: string; description?: string };
      return {
        name: parsed.name ?? "lebgoon-vpn",
        version: parsed.version && parsed.version !== "0.0.0" ? parsed.version : "2.2.0",
        description: parsed.description ?? DEFAULT_BRAND.tagline,
      };
    }
  } catch {
    // ignore
  }
  return { name: "lebgoon-vpn", version: "2.2.0", description: DEFAULT_BRAND.tagline };
}

const INSTALLER_FILES: Record<string, { path: string; label: string; platform: string; mime: string; summary: string }> = {
  "install.sh": {
    path: "install.sh",
    label: "macOS & Linux Installer",
    platform: "Linux / macOS",
    mime: "text/x-shellscript",
    summary: "Standalone curl | sh installer with animated sakura progress bar and global lebgoon CLI setup.",
  },
  "install.ps1": {
    path: "install.ps1",
    label: "Windows PowerShell Installer",
    platform: "Windows 10/11 (x64 & ARM64)",
    mime: "text/plain",
    summary: "One-line PowerShell installer fetching LEBGOON-VPN-Setup.exe with zero Node.js dependency.",
  },
  "install.cmd": {
    path: "install.cmd",
    label: "Windows CMD Bootstrapper",
    platform: "Windows CMD",
    mime: "text/plain",
    summary: "Batch installer for npm global lebgoon CLI and desktop shortcut registration.",
  },
  "installer.iss": {
    path: "scripts/installer.iss",
    label: "Inno Setup Wizard Script",
    platform: "Windows Setup (.exe)",
    mime: "text/plain",
    summary: "Chrome-style silent Windows installer creating Desktop & Start Menu shortcuts with lebgoon.ico.",
  },
  "build-win-exe.mjs": {
    path: "scripts/build-win-exe.mjs",
    label: "Cross-Platform Node 22 SEA Packager",
    platform: "Win / macOS / Linux",
    mime: "text/javascript",
    summary: "Bundles, XOR-seals, and packages standalone .exe, .dmg, .deb, and .tar.gz installers.",
  },
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  const vpnController = new GuiController();
  void vpnController.init().catch((err) => {
    console.error("[lebgoon-vpn] init error:", err instanceof Error ? err.message : String(err));
  });

  app.get("/favicon.ico", (_req: Request, res: Response) => {
    const icoPath = join(rootDir, "src", "cli", "assets", "lebgoon.ico");
    if (existsSync(icoPath)) {
      res.type("image/x-icon").sendFile(icoPath);
      return;
    }
    res.status(204).end();
  });

  // Live VPN Controller Endpoints
  app.get("/api/state", (_req: Request, res: Response) => {
    res.json(vpnController.snapshot());
  });

  app.get("/api/events", (req: Request, res: Response) => {
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
    });
    vpnController.addSseClient(res);
    res.write(`data: ${JSON.stringify(vpnController.snapshot())}\n\n`);
    req.on("close", () => vpnController.removeSseClient(res));
  });

  app.post("/api/connect", async (req: Request, res: Response) => {
    try {
      const code = typeof req.body?.code === "string" ? req.body.code : undefined;
      const snap = await vpnController.connect(code);
      res.json(snap);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Connection failed" });
    }
  });

  app.post("/api/disconnect", async (_req: Request, res: Response) => {
    try {
      const snap = await vpnController.disconnect();
      res.json(snap);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Disconnect failed" });
    }
  });

  app.post("/api/global", async (req: Request, res: Response) => {
    try {
      const snap = await vpnController.setGlobal(Boolean(req.body?.on), typeof req.body?.password === "string" ? req.body.password : undefined);
      res.json(snap);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Global TUN failed" });
    }
  });

  app.post("/api/probe", (_req: Request, res: Response) => {
    try {
      res.json(vpnController.probeNow());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Probe failed" });
    }
  });

  app.post("/api/settings", async (req: Request, res: Response) => {
    try {
      const snap = await vpnController.updateSettings(req.body ?? {});
      res.json(snap);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Failed to save settings" });
    }
  });

  app.post("/api/bridge-code", (_req: Request, res: Response) => {
    res.json(vpnController.generateBridgeCode());
  });

  app.post("/api/account/signin", async (req: Request, res: Response) => {
    try {
      res.json(await vpnController.signIn(req.body ?? {}));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Sign-in failed" });
    }
  });

  app.post("/api/account/token", async (req: Request, res: Response) => {
    try {
      res.json(await vpnController.applyToken(req.body?.token));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid token" });
    }
  });

  app.post("/api/account/firefox", async (_req: Request, res: Response) => {
    try {
      res.json(await vpnController.signInFirefox());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Firefox profile not found" });
    }
  });

  app.post("/api/account/window", async (_req: Request, res: Response) => {
    try {
      res.json(await vpnController.signInWindow());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Sign-in window unavailable" });
    }
  });

  app.post("/api/account/pair", async (_req: Request, res: Response) => {
    try {
      res.json(await vpnController.pairDevice());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Pairing failed" });
    }
  });

  app.post("/api/account/signout", (_req: Request, res: Response) => {
    res.json(vpnController.signOut());
  });

  app.post("/api/update/check", async (_req: Request, res: Response) => {
    try {
      res.json(await vpnController.checkForUpdates());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Update check failed" });
    }
  });

  // Brand, Crypto & Censorship-Resilience Tooling Endpoints
  app.get("/api/info", (_req: Request, res: Response) => {
    const pkg = readPackageMeta();
    const hotRaw = readTextFile("hot.json");
    const hubRaw = readTextFile("hub.json");
    const hot = hotRaw ? parseHot(hotRaw) : null;
    const hub = hubRaw ? inspectHubEnvelope(hubRaw) : null;
    res.json({
      package: pkg,
      brand: DEFAULT_BRAND,
      banner: renderCmdBanner(DEFAULT_BRAND),
      locations: LOCATIONS,
      hot,
      hub,
    });
  });

  app.post("/api/auth/hawk", (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { sessionToken?: string };
      const token =
        typeof body.sessionToken === "string" && body.sessionToken.trim()
          ? body.sessionToken.trim()
          : randomBytes(32).toString("hex");
      const creds = sessionCredentials(token);
      const header = buildHawkHeader({ sessionTokenHex: token });
      res.json({
        ok: true,
        generatedSample: !body.sessionToken?.trim(),
        sessionTokenLengthBytes: 32,
        tokenId: creds.tokenId,
        hmacKeyPreview: `${creds.hmacKeyHex.slice(0, 12)}...`,
        hawk: header,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Invalid session token",
      });
    }
  });

  app.post("/api/hub/inspect", (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { keyBase64?: string; generateKey?: boolean };
    if (body.generateKey) {
      res.json({ generatedKey: randomBytes(32).toString("base64") });
      return;
    }
    const hubRaw = readTextFile("hub.json");
    if (!hubRaw) {
      res.status(404).json({ ok: false, error: "hub.json not found" });
      return;
    }
    const envelope = inspectHubEnvelope(hubRaw);
    const keyInput = typeof body.keyBase64 === "string" ? body.keyBase64.trim() : "";
    if (!keyInput) {
      res.json({ ok: true, unlocked: false, envelope });
      return;
    }
    const key = keyOf(keyInput);
    if (!key) {
      res.status(400).json({
        ok: false,
        error: "Key must be 32 bytes in base64 (44 chars ending with =)",
        envelope,
      });
      return;
    }
    const parsed = parseHub(hubRaw, Date.now(), key);
    if (!parsed) {
      res.json({
        ok: true,
        unlocked: false,
        error: "Key did not decrypt hub.json (wrong key or expired)",
        envelope,
      });
      return;
    }
    res.json({
      ok: true,
      unlocked: true,
      envelope,
      issued: parsed.issued,
      expires: parsed.expires ?? null,
      proxyCount: parsed.proxies.length,
      proxies: parsed.proxies.map((p) => ({
        host: p.host,
        port: p.port,
        place: p.place ?? "Unknown",
      })),
    });
  });

  app.post("/api/bridge/generate", (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { existingKey?: string; testLink?: string };
    if (typeof body.testLink === "string" && body.testLink.trim()) {
      const parsed = parseBridgeLink(body.testLink);
      res.json({ parsed });
      return;
    }
    res.json(generateBridgeWorker(body.existingKey));
  });

  app.get("/api/relay/script", (_req: Request, res: Response) => {
    res.json({ code: getRelayAppsScript() });
  });

  app.get("/api/installers", (_req: Request, res: Response) => {
    const items = Object.entries(INSTALLER_FILES).map(([id, meta]) => ({
      id,
      label: meta.label,
      platform: meta.platform,
      summary: meta.summary,
      content: readTextFile(meta.path) ?? "",
    }));
    res.json({ items });
  });

  app.get("/api/installers/:id/download", (req: Request, res: Response) => {
    const id = String(req.params.id ?? "");
    const meta = INSTALLER_FILES[id];
    if (!meta) {
      res.status(404).json({ error: "Installer file not found" });
      return;
    }
    const content = readTextFile(meta.path);
    if (!content) {
      res.status(404).json({ error: "Installer file missing on disk" });
      return;
    }
    res.setHeader("Content-Disposition", `attachment; filename="${id}"`);
    res.type(meta.mime).send(content);
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(join(distDir, "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`${DEFAULT_BRAND.logoSymbol} ${DEFAULT_BRAND.appName} listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start LEBGOON VPN server:", err);
  process.exit(1);
});
