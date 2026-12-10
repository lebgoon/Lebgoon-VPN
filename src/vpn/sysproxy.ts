import { execFileSync } from "node:child_process";

const WIN_REG_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";

export interface SavedProxyState {
  enabled: boolean;
  server: string | null;
}

function readRegDword(name: string): number | null {
  try {
    const out = execFileSync("reg", ["query", WIN_REG_KEY, "/v", name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const match = /REG_DWORD\s+0x([0-9a-fA-F]+)/.exec(out);
    return match ? Number.parseInt(match[1], 16) : null;
  } catch {
    return null;
  }
}

function readRegSz(name: string): string | null {
  try {
    const out = execFileSync("reg", ["query", WIN_REG_KEY, "/v", name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const match = /REG_SZ\s+([^\r\n]+)/.exec(out);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

export function enableSystemProxy(host: string, port: number): SavedProxyState | null {
  if (process.platform !== "win32") return null;
  const prev: SavedProxyState = {
    enabled: readRegDword("ProxyEnable") === 1,
    server: readRegSz("ProxyServer"),
  };
  const addr = `${host}:${port}`;
  execFileSync("reg", ["add", WIN_REG_KEY, "/v", "ProxyEnable", "/t", "REG_DWORD", "/d", "1", "/f"], { stdio: "ignore" });
  execFileSync("reg", ["add", WIN_REG_KEY, "/v", "ProxyServer", "/t", "REG_SZ", "/d", addr, "/f"], { stdio: "ignore" });
  return prev;
}

export function restoreSystemProxy(prev?: SavedProxyState | null): void {
  if (process.platform !== "win32") return;
  try {
    const enableVal = prev?.enabled ? "1" : "0";
    execFileSync("reg", ["add", WIN_REG_KEY, "/v", "ProxyEnable", "/t", "REG_DWORD", "/d", enableVal, "/f"], { stdio: "ignore" });
    if (prev?.server) {
      execFileSync("reg", ["add", WIN_REG_KEY, "/v", "ProxyServer", "/t", "REG_SZ", "/d", prev.server, "/f"], { stdio: "ignore" });
    }
  } catch {
    // ignore cleanup errors
  }
}
