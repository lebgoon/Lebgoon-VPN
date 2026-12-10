import { createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const FXA_CLIENT_ID = "5882386c6d801776";
export const VPN_SCOPES = "profile https://identity.mozilla.com/apps/vpn";
export const FXA_TOKEN_ENDPOINT = "https://api.accounts.firefox.com/v1/oauth/token";

export interface SessionCredentials {
  tokenId: string;
  hmacKeyHex: string;
}

export interface CachedAccessToken {
  accessToken: string;
  expiresAtMs: number;
  sessionHash: string;
}

/**
 * Derives HAWK id + HMAC key from a 32-byte hex FxA sessionToken per AUTH.md:
 * HKDF-SHA256(sessionToken, salt=empty, info="identity.mozilla.com/picl/v1/sessionToken", 64 bytes)
 */
export function sessionCredentials(sessionTokenHex: string): SessionCredentials {
  const clean = sessionTokenHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    throw new Error("sessionToken must be 32 bytes (64 hex characters)");
  }
  const ikm = Buffer.from(clean, "hex");
  const derived = Buffer.from(
    hkdfSync("sha256", ikm, Buffer.alloc(0), Buffer.from("identity.mozilla.com/picl/v1/sessionToken", "utf8"), 64),
  );
  return {
    tokenId: derived.subarray(0, 32).toString("hex"),
    hmacKeyHex: derived.subarray(32, 64).toString("hex"),
  };
}

export function buildHawkHeader(options: {
  sessionTokenHex: string;
  method?: string;
  url?: string;
  payload?: string;
  contentType?: string;
  ts?: number;
  nonce?: string;
}): {
  authorization: string;
  tokenId: string;
  payloadHash: string;
  ts: number;
  nonce: string;
  body: string;
} {
  const { tokenId, hmacKeyHex } = sessionCredentials(options.sessionTokenHex);
  const method = (options.method ?? "POST").toUpperCase();
  const parsed = new URL(options.url ?? FXA_TOKEN_ENDPOINT);
  const port = parsed.port || (parsed.protocol === "https:" ? "443" : "80");
  const ts = options.ts ?? Math.floor(Date.now() / 1000);
  const nonce = options.nonce ?? randomBytes(6).toString("base64url").slice(0, 8);
  const contentType = options.contentType ?? "application/json";
  const body =
    options.payload ??
    JSON.stringify({
      client_id: FXA_CLIENT_ID,
      grant_type: "fxa-credentials",
      scope: VPN_SCOPES,
      ttl: 86400,
    });

  const payloadNormalized = `hawk.1.payload\n${contentType}\n${body}\n`;
  const payloadHash = createHash("sha256").update(payloadNormalized, "utf8").digest("base64");

  const normalized = [
    "hawk.1.header",
    String(ts),
    nonce,
    method,
    parsed.pathname + parsed.search,
    parsed.hostname,
    port,
    payloadHash,
    "",
    "",
  ].join("\n");

  const mac = createHmac("sha256", Buffer.from(hmacKeyHex, "hex"))
    .update(normalized, "utf8")
    .digest("base64");

  const authorization = `Hawk id="${tokenId}", ts="${ts}", nonce="${nonce}", hash="${payloadHash}", mac="${mac}"`;
  return { authorization, tokenId, payloadHash, ts, nonce, body };
}

function tokenCachePath(): string {
  const cfg = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(cfg, "lebgoon-vpn", "tokens.json");
}

function hashSession(sessionTokenHex: string): string {
  return createHash("sha256").update(sessionTokenHex.trim().toLowerCase()).digest("hex").slice(0, 24);
}

function loadCachedToken(sessionHash: string): CachedAccessToken | null {
  const file = tokenCachePath();
  if (!existsSync(file)) return null;
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, CachedAccessToken>;
    const entry = raw[sessionHash];
    if (!entry || typeof entry.accessToken !== "string") return null;
    if (entry.expiresAtMs - Date.now() < 5 * 60_000) return null;
    return entry;
  } catch {
    return null;
  }
}

function saveCachedToken(entry: CachedAccessToken): void {
  const file = tokenCachePath();
  try {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    let existing: Record<string, CachedAccessToken> = {};
    if (existsSync(file)) {
      try {
        existing = JSON.parse(readFileSync(file, "utf8")) as Record<string, CachedAccessToken>;
      } catch {
        existing = {};
      }
    }
    existing[entry.sessionHash] = entry;
    writeFileSync(file, JSON.stringify(existing, null, 2), { mode: 0o600 });
  } catch {
    // ignore cache write issues
  }
}

export async function mintAccessToken(sessionTokenHex: string): Promise<{
  accessToken: string;
  expiresAtMs: number;
  source: "cache" | "fxa";
}> {
  const sHash = hashSession(sessionTokenHex);
  const cached = loadCachedToken(sHash);
  if (cached) {
    return { accessToken: cached.accessToken, expiresAtMs: cached.expiresAtMs, source: "cache" };
  }

  let tsOverride: number | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const hawk = buildHawkHeader({ sessionTokenHex, ts: tsOverride });
    const res = await fetch(FXA_TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: hawk.authorization,
      },
      body: hawk.body,
    });
    const text = await res.text();
    let json: { access_token?: string; expires_in?: number; errno?: number; serverTime?: number; message?: string } = {};
    try {
      json = JSON.parse(text) as typeof json;
    } catch {
      throw new Error(`FxA returned HTTP ${res.status} (non-JSON)`);
    }

    if (res.ok && json.access_token) {
      const ttlMs = (Number(json.expires_in) || 86400) * 1000;
      const entry: CachedAccessToken = {
        accessToken: json.access_token,
        expiresAtMs: Date.now() + ttlMs,
        sessionHash: sHash,
      };
      saveCachedToken(entry);
      return { accessToken: entry.accessToken, expiresAtMs: entry.expiresAtMs, source: "fxa" };
    }

    // AUTH.md: errno 111 = clock skew, retry once with serverTime
    if (json.errno === 111 && typeof json.serverTime === "number" && attempt === 0) {
      tsOverride = Math.floor(json.serverTime);
      continue;
    }
    if (json.errno === 110) {
      throw new Error("Firefox login session expired or signed out (errno 110). Sign in to Firefox again.");
    }
    throw new Error(`FxA error HTTP ${res.status}${json.errno ? ` (errno ${json.errno})` : ""}: ${json.message ?? text.slice(0, 120)}`);
  }

  throw new Error("Failed to obtain FxA access token");
}
