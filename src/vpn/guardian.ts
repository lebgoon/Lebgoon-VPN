export const GUARDIAN_ORIGIN = "https://vpn.mozilla.org";

export interface ProxyPassResult {
  token: string;
  expiresAtMs: number;
  quotaLimitBytes?: number;
  quotaRemainingBytes?: number;
  quotaResetIso?: string;
}

function parseQuotaNumber(headerVal: string | null): number | undefined {
  if (!headerVal) return undefined;
  const n = Number(headerVal);
  return Number.isFinite(n) ? n : undefined;
}

export async function getGuardianStatus(fxaAccessToken: string): Promise<{
  ok: boolean;
  status: number;
  enrolled: boolean;
  raw: unknown;
}> {
  const res = await fetch(`${GUARDIAN_ORIGIN}/api/v1/fpn/status`, {
    headers: {
      Authorization: `Bearer ${fxaAccessToken}`,
      Accept: "application/json",
    },
  });
  let raw: unknown = null;
  try {
    raw = await res.json();
  } catch {
    raw = null;
  }
  const enrolled = res.ok && Boolean(raw && typeof raw === "object");
  return { ok: res.ok, status: res.status, enrolled, raw };
}

export async function activateGuardian(fxaAccessToken: string): Promise<void> {
  const res = await fetch(`${GUARDIAN_ORIGIN}/api/v1/fpn/auth`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${fxaAccessToken}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  if (!res.ok && res.status !== 204 && res.status !== 409) {
    const text = await res.text().catch(() => "");
    throw new Error(`Guardian activation failed (HTTP ${res.status}): ${text.slice(0, 120)}`);
  }
}

export async function fetchProxyPass(fxaAccessToken: string): Promise<ProxyPassResult> {
  let res = await fetch(`${GUARDIAN_ORIGIN}/api/v1/fpn/token`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${fxaAccessToken}`,
      Accept: "application/json",
    },
  });

  if (res.status === 401 || res.status === 403 || res.status === 404) {
    // Try activating IP Protection entitlement on the account, then retry token
    await activateGuardian(fxaAccessToken).catch(() => undefined);
    res = await fetch(`${GUARDIAN_ORIGIN}/api/v1/fpn/token`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${fxaAccessToken}`,
        Accept: "application/json",
      },
    });
  }

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Guardian token request failed (HTTP ${res.status}): ${text.slice(0, 160)}`);
  }

  let data: { token?: string; expires_in?: number } = {};
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new Error("Guardian returned non-JSON proxy pass response");
  }
  if (!data.token) {
    throw new Error("Guardian response did not include a proxy token");
  }

  const expiresAtMs = Date.now() + ((Number(data.expires_in) || 900) * 1000);
  const resetHeader = res.headers.get("x-quota-reset");
  const quotaResetIso = resetHeader && Number.isFinite(Number(resetHeader))
    ? new Date(Number(resetHeader) * 1000).toISOString()
    : resetHeader ?? undefined;

  return {
    token: data.token,
    expiresAtMs,
    quotaLimitBytes: parseQuotaNumber(res.headers.get("x-quota-limit")),
    quotaRemainingBytes: parseQuotaNumber(res.headers.get("x-quota-remaining")),
    quotaResetIso,
  };
}
