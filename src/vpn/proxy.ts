import net from "node:net";
import tls from "node:tls";
import type { VpnEndpoint } from "./serverlist.ts";

export interface ProxyServerOptions {
  host?: string;
  port?: number;
  endpoint: VpnEndpoint;
  getToken: () => Promise<string>;
  onLog?: (msg: string) => void;
}

function openUpstreamConnect(
  endpoint: VpnEndpoint,
  targetHost: string,
  targetPort: number,
  token: string,
): Promise<{ socket: tls.TLSSocket; leftover: Buffer }> {
  return new Promise((resolve, reject) => {
    const upstream = tls.connect({
      host: endpoint.hostname,
      port: endpoint.port,
      ...(!net.isIP(endpoint.hostname) && { servername: endpoint.hostname }),
      ALPNProtocols: ["http/1.1"],
    });

    const cleanup = (err: Error) => {
      upstream.destroy();
      reject(err);
    };

    const timer = setTimeout(() => cleanup(new Error("Upstream connect timeout")), 15_000);
    upstream.once("error", (err) => {
      clearTimeout(timer);
      cleanup(err);
    });

    upstream.once("secureConnect", () => {
      const authority = `${targetHost}:${targetPort}`;
      const req = [
        `CONNECT ${authority} HTTP/1.1`,
        `Host: ${authority}`,
        `Proxy-Authorization: Bearer ${token}`,
        `User-Agent: lebgoon-vpn/2.1`,
        "",
        "",
      ].join("\r\n");
      upstream.write(req);
    });

    let buf = Buffer.alloc(0);
    const onData = (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      const headerEnd = buf.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      upstream.off("data", onData);
      clearTimeout(timer);
      const statusLine = buf.subarray(0, buf.indexOf("\r\n")).toString("latin1");
      if (!/^HTTP\/1\.[01]\s+200\b/.test(statusLine)) {
        upstream.destroy();
        reject(new Error(`Upstream refused tunnel: ${statusLine.trim()}`));
        return;
      }
      const leftover = buf.subarray(headerEnd + 4);
      resolve({ socket: upstream, leftover });
    };
    upstream.on("data", onData);
  });
}

function parseSocks5Target(buf: Buffer): { host: string; port: number } | null {
  if (buf.length < 7 || buf[0] !== 0x05 || buf[1] !== 0x01) return null;
  const atyp = buf[3];
  if (atyp === 0x01) {
    if (buf.length < 10) return null;
    const host = `${buf[4]}.${buf[5]}.${buf[6]}.${buf[7]}`;
    const port = buf.readUInt16BE(8);
    return { host, port };
  }
  if (atyp === 0x03) {
    const len = buf[4];
    if (buf.length < 7 + len) return null;
    const host = buf.subarray(5, 5 + len).toString("utf8");
    const port = buf.readUInt16BE(5 + len);
    return { host, port };
  }
  if (atyp === 0x04) {
    if (buf.length < 22) return null;
    const parts: string[] = [];
    for (let i = 4; i < 20; i += 2) parts.push(buf.readUInt16BE(i).toString(16));
    const port = buf.readUInt16BE(20);
    return { host: parts.join(":"), port };
  }
  return null;
}

export function startDualProxyServer(options: ProxyServerOptions): Promise<{
  server: net.Server;
  host: string;
  port: number;
}> {
  const bindHost = options.host ?? "127.0.0.1";
  const bindPort = options.port ?? 1080;

  const server = net.createServer((client) => {
    client.once("data", (firstChunk: Buffer) => {
      if (firstChunk.length === 0) {
        client.destroy();
        return;
      }
      if (firstChunk[0] === 0x05) {
        handleSocks5(client, firstChunk);
      } else {
        handleHttpProxy(client, firstChunk);
      }
    });
    client.on("error", () => client.destroy());
  });

  function handleSocks5(client: net.Socket, greeting: Buffer): void {
    const nMethods = greeting[1] ?? 0;
    const methods = greeting.subarray(2, 2 + nMethods);
    if (!methods.includes(0x00)) {
      client.end(Buffer.from([0x05, 0xff]));
      return;
    }
    client.write(Buffer.from([0x05, 0x00]));
    client.once("data", async (reqBuf: Buffer) => {
      const target = parseSocks5Target(reqBuf);
      if (!target) {
        client.end(Buffer.from([0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
        return;
      }
      try {
        const token = await options.getToken();
        const { socket: upstream, leftover } = await openUpstreamConnect(
          options.endpoint,
          target.host,
          target.port,
          token,
        );
        client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
        if (leftover.length) client.write(leftover);
        client.pipe(upstream);
        upstream.pipe(client);
        upstream.on("error", () => client.destroy());
        client.on("error", () => upstream.destroy());
      } catch (err) {
        options.onLog?.(`SOCKS5 ${target.host}:${target.port} failed: ${err instanceof Error ? err.message : String(err)}`);
        client.end(Buffer.from([0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
      }
    });
  }

  async function handleHttpProxy(client: net.Socket, firstChunk: Buffer): Promise<void> {
    let headBuf = firstChunk;
    const waitHead = async (): Promise<Buffer> => {
      if (headBuf.includes("\r\n\r\n")) return headBuf;
      return new Promise((resolve, reject) => {
        const onData = (d: Buffer) => {
          headBuf = Buffer.concat([headBuf, d]);
          if (headBuf.includes("\r\n\r\n")) {
            client.off("data", onData);
            resolve(headBuf);
          } else if (headBuf.length > 32_768) {
            client.off("data", onData);
            reject(new Error("Header too large"));
          }
        };
        client.on("data", onData);
      });
    };

    try {
      const full = await waitHead();
      const idx = full.indexOf("\r\n\r\n");
      const headerText = full.subarray(0, idx).toString("latin1");
      const rest = full.subarray(idx + 4);
      const lines = headerText.split("\r\n");
      const [method, rawTarget] = (lines[0] ?? "").split(" ");

      if (method?.toUpperCase() === "CONNECT" && rawTarget) {
        const lastColon = rawTarget.lastIndexOf(":");
        const targetHost = lastColon > 0 ? rawTarget.slice(0, lastColon).replace(/^\[|\]$/g, "") : rawTarget;
        const targetPort = lastColon > 0 ? Number(rawTarget.slice(lastColon + 1)) || 443 : 443;
        const token = await options.getToken();
        const { socket: upstream, leftover } = await openUpstreamConnect(
          options.endpoint,
          targetHost,
          targetPort,
          token,
        );
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (leftover.length) client.write(leftover);
        if (rest.length) upstream.write(rest);
        client.pipe(upstream);
        upstream.pipe(client);
        upstream.on("error", () => client.destroy());
        client.on("error", () => upstream.destroy());
        return;
      }

      if (rawTarget && /^https?:\/\//i.test(rawTarget)) {
        const u = new URL(rawTarget);
        const targetPort = Number(u.port) || (u.protocol === "https:" ? 443 : 80);
        const token = await options.getToken();
        const { socket: upstream, leftover } = await openUpstreamConnect(
          options.endpoint,
          u.hostname,
          targetPort,
          token,
        );
        const pathAndQuery = `${u.pathname}${u.search}`;
        const rebuiltLines = [
          `${method} ${pathAndQuery} HTTP/1.1`,
          ...lines.slice(1).filter((l) => !/^proxy-connection:/i.test(l)),
        ];
        upstream.write(`${rebuiltLines.join("\r\n")}\r\n\r\n`);
        if (rest.length) upstream.write(rest);
        if (leftover.length) client.write(leftover);
        client.pipe(upstream);
        upstream.pipe(client);
        upstream.on("error", () => client.destroy());
        client.on("error", () => upstream.destroy());
        return;
      }

      client.end("HTTP/1.1 400 Bad Request\r\n\r\n");
    } catch (err) {
      options.onLog?.(`HTTP proxy error: ${err instanceof Error ? err.message : String(err)}`);
      client.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    }
  }

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(bindPort, bindHost, () => {
      resolve({ server, host: bindHost, port: bindPort });
    });
  });
}
