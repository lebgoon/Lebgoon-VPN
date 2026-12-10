import tls from "node:tls";
import { isIP } from "node:net";

export interface VpnEndpoint {
  country: string;
  countryName: string;
  city?: string;
  hostname: string;
  port: number;
  quarantined?: boolean;
}

export interface ProbedEndpoint extends VpnEndpoint {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

const REMOTE_SETTINGS_URL =
  "https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/ipp-servers/records";

export const BUILTIN_ENDPOINTS: VpnEndpoint[] = [
  { country: "US", countryName: "United States", hostname: "us.prod.ipp.fastly-edge.com", port: 443 },
  { country: "DE", countryName: "Germany", hostname: "de.prod.ipp.fastly-edge.com", port: 443 },
  { country: "JP", countryName: "Japan", hostname: "jp.prod.ipp.fastly-edge.com", port: 443 },
  { country: "AU", countryName: "Australia", hostname: "au.prod.ipp.fastly-edge.com", port: 443 },
  { country: "AR", countryName: "Argentina", hostname: "ar.prod.ipp.fastly-edge.com", port: 443 },
  { country: "ZA", countryName: "South Africa", hostname: "za.prod.ipp.fastly-edge.com", port: 443 },
];

export async function fetchServerList(): Promise<{ source: "remote-settings" | "builtin"; endpoints: VpnEndpoint[] }> {
  try {
    const res = await fetch(REMOTE_SETTINGS_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { source: "builtin", endpoints: BUILTIN_ENDPOINTS };
    const json = (await res.json()) as {
      data?: Array<{
        country?: string;
        country_name?: string;
        cities?: Array<{
          name?: string;
          servers?: Array<{ hostname?: string; port?: number; quarantined?: boolean }>;
        }>;
      }>;
    };
    const out: VpnEndpoint[] = [];
    for (const rec of json.data ?? []) {
      const cc = (rec.country ?? "").toUpperCase();
      const cname = rec.country_name ?? cc;
      for (const city of rec.cities ?? []) {
        for (const srv of city.servers ?? []) {
          if (srv.hostname && !srv.quarantined) {
            out.push({
              country: cc || "HUB",
              countryName: cname || "Unknown",
              city: city.name,
              hostname: srv.hostname,
              port: Number(srv.port) || 443,
            });
          }
        }
      }
    }
    return out.length ? { source: "remote-settings", endpoints: out } : { source: "builtin", endpoints: BUILTIN_ENDPOINTS };
  } catch {
    return { source: "builtin", endpoints: BUILTIN_ENDPOINTS };
  }
}

export function probeEndpoint(ep: VpnEndpoint, timeoutMs: number = 4000): Promise<ProbedEndpoint> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = tls.connect({
      host: ep.hostname,
      port: ep.port,
      ...(!isIP(ep.hostname) && { servername: ep.hostname }),
      ALPNProtocols: ["http/1.1"],
    });
    const finish = (ok: boolean, error?: string) => {
      clearTimeout(timer);
      socket.destroy();
      resolve({ ...ep, ok, latencyMs: Date.now() - start, ...(error ? { error } : {}) });
    };
    const timer = setTimeout(() => finish(false, "timeout"), timeoutMs);
    socket.once("secureConnect", () => finish(true));
    socket.once("error", (err) => finish(false, err.message));
  });
}

export async function probeAllEndpoints(endpoints: VpnEndpoint[]): Promise<ProbedEndpoint[]> {
  const results = await Promise.all(endpoints.map((ep) => probeEndpoint(ep)));
  return results.sort((a, b) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    return a.latencyMs - b.latencyMs;
  });
}
