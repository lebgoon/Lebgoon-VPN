import { createPublicKey, verify } from "node:crypto";

export interface HotData {
  issued: string;
  expires?: string;
  notice?: string;
  fallback?: Record<string, string[]>;
  doors?: Record<string, string[]>;
  fronted?: string[];
  youtube?: {
    keys?: string[];
    hide?: string[];
  };
}

export interface HotEnvelope {
  data: HotData;
  sig: string;
}

// Placeholder SPKI Ed25519 public key base64; replace with release key if signing hot.json locally
export const HOT_PUBLIC_KEY_B64 = "";

export function parseHot(raw: string, publicKeyB64: string = HOT_PUBLIC_KEY_B64): {
  validFormat: boolean;
  signatureChecked: boolean;
  signatureValid: boolean;
  expired: boolean;
  data: HotData | null;
  sig: string | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw) as Partial<HotEnvelope>;
    if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.sig !== "string") {
      return {
        validFormat: false,
        signatureChecked: false,
        signatureValid: false,
        expired: false,
        data: null,
        sig: null,
        error: "Expected JSON with { data, sig }",
      };
    }

    const issuedMs = Date.parse(parsed.data.issued ?? "");
    if (!Number.isFinite(issuedMs)) {
      return {
        validFormat: false,
        signatureChecked: false,
        signatureValid: false,
        expired: false,
        data: null,
        sig: parsed.sig,
        error: "Missing or invalid data.issued timestamp",
      };
    }

    const expired = Boolean(parsed.data.expires && Date.parse(parsed.data.expires) <= Date.now());
    let signatureChecked = false;
    let signatureValid = false;

    if (publicKeyB64.trim()) {
      signatureChecked = true;
      const key = createPublicKey({
        key: Buffer.from(publicKeyB64.trim(), "base64"),
        format: "der",
        type: "spki",
      });
      signatureValid = verify(
        null,
        Buffer.from(JSON.stringify(parsed.data)),
        key,
        Buffer.from(parsed.sig, "base64"),
      );
    }

    return {
      validFormat: true,
      signatureChecked,
      signatureValid,
      expired,
      data: parsed.data,
      sig: parsed.sig,
    };
  } catch (err) {
    return {
      validFormat: false,
      signatureChecked: false,
      signatureValid: false,
      expired: false,
      data: null,
      sig: null,
      error: err instanceof Error ? err.message : "Invalid JSON",
    };
  }
}
