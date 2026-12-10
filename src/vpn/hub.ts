import { createCipheriv, createDecipheriv, createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { HOT_PUBLIC_KEY_B64 } from "./hot.ts";
import { HUB_KEY } from "./hubkey.ts";

export const SIGNED_AS = "foxhole-hub-v1\n";

export interface HubProxy {
  host: string;
  port: number;
  username: string;
  password: string;
  place?: string;
}

export interface HubEnvelope {
  v: number;
  k: string;
  iv: string;
  sealed: string;
}

export interface HubPayload {
  issued: string;
  expires?: string;
  proxies: unknown[];
}

export function keyOf(raw: string): Buffer | null {
  const trimmed = raw.trim();
  if (!/^[A-Za-z0-9+/]{43}=$/.test(trimmed)) return null;
  const buf = Buffer.from(trimmed, "base64");
  return buf.length === 32 ? buf : null;
}

function keyTag(key: Buffer): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 16);
}

export function sealHub(plaintext: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload: HubEnvelope = {
    v: 1,
    k: keyTag(key),
    iv: iv.toString("base64"),
    sealed: Buffer.concat([encrypted, tag]).toString("base64"),
  };
  return JSON.stringify(payload, null, 2) + "\n";
}

export function openHub(raw: string, key?: Buffer | null): string | null {
  const effectiveKey = key ?? keyOf(HUB_KEY);
  if (!effectiveKey) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<HubEnvelope>;
    if (parsed.v !== 1 || typeof parsed.iv !== "string" || typeof parsed.sealed !== "string") {
      return null;
    }
    const iv = Buffer.from(parsed.iv, "base64");
    const combined = Buffer.from(parsed.sealed, "base64");
    if (iv.length !== 12 || combined.length < 16) return null;
    const ciphertext = combined.subarray(0, combined.length - 16);
    const tag = combined.subarray(combined.length - 16);
    const decipher = createDecipheriv("aes-256-gcm", effectiveKey, iv);
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return out.toString("utf8");
  } catch {
    return null;
  }
}

export function proxiesOf(entry: unknown): HubProxy[] {
  if (!entry || typeof entry !== "object") return [];
  const e = entry as Record<string, unknown>;
  if (String(e.protocol ?? "").toLowerCase() !== "https") return [];
  const port = Number(e.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return [];
  const username = typeof e.username === "string" ? e.username : "";
  const password = typeof e.password === "string" ? e.password : "";
  if (!username && !password) return [];
  const addresses = Array.isArray(e.addresses)
    ? e.addresses.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
    : [];
  const place = typeof e.regionDescription === "string" && e.regionDescription.trim()
    ? e.regionDescription.trim()
    : typeof e.regionName === "string" && e.regionName.trim()
      ? e.regionName.trim()
      : undefined;

  return addresses.map((host) => ({
    host: host.trim(),
    port,
    username,
    password,
    ...(place ? { place } : {}),
  }));
}

export function parseHub(
  raw: string,
  now: number = Date.now(),
  key?: Buffer | null,
  publicKeyB64: string = HOT_PUBLIC_KEY_B64,
): { issued: string; expires?: string; proxies: HubProxy[] } | null {
  const opened = openHub(raw, key);
  if (!opened) return null;
  try {
    const parsed = JSON.parse(opened) as { data?: HubPayload; sig?: string };
    if (!parsed?.data || typeof parsed.sig !== "string") return null;
    if (publicKeyB64.trim()) {
      const pub = createPublicKey({
        key: Buffer.from(publicKeyB64.trim(), "base64"),
        format: "der",
        type: "spki",
      });
      const ok = verify(
        null,
        Buffer.from(SIGNED_AS + JSON.stringify(parsed.data)),
        pub,
        Buffer.from(parsed.sig, "base64"),
      );
      if (!ok) return null;
    }
    const issuedMs = Date.parse(parsed.data.issued ?? "");
    if (!Number.isFinite(issuedMs)) return null;
    if (parsed.data.expires && Date.parse(parsed.data.expires) <= now) return null;
    const rawProxies = Array.isArray(parsed.data.proxies) ? parsed.data.proxies : [];
    const proxies = rawProxies.flatMap((entry) => proxiesOf(entry));
    return {
      issued: parsed.data.issued,
      ...(parsed.data.expires ? { expires: parsed.data.expires } : {}),
      proxies,
    };
  } catch {
    return null;
  }
}

export function inspectHubEnvelope(raw: string): {
  validEnvelope: boolean;
  version?: number;
  keyId?: string;
  ivBytes?: number;
  sealedBytes?: number;
} {
  try {
    const parsed = JSON.parse(raw) as Partial<HubEnvelope>;
    const valid =
      parsed.v === 1 &&
      typeof parsed.k === "string" &&
      typeof parsed.iv === "string" &&
      typeof parsed.sealed === "string";
    if (!valid) return { validEnvelope: false };
    return {
      validEnvelope: true,
      version: parsed.v,
      keyId: parsed.k,
      ivBytes: Buffer.from(parsed.iv!, "base64").length,
      sealedBytes: Buffer.from(parsed.sealed!, "base64").length,
    };
  } catch {
    return { validEnvelope: false };
  }
}
