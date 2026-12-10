import { randomBytes } from "node:crypto";

export function generateBridgeWorker(existingKey?: string): { key: string; code: string } {
  const key = existingKey?.trim() || randomBytes(24).toString("base64url");
  const code = `// LEBGOON VPN Cloudflare Worker Bridge
// Deploy on Cloudflare Workers -> Paste this code -> Deploy
// Keep the Worker link private: https://<name>.<subdomain>.workers.dev/${key}
import { connect } from "cloudflare:sockets";

const KEY = ${JSON.stringify(key)};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] !== KEY) {
      return new Response("Not Found", { status: 404 });
    }
    if (parts[1] === "version") {
      return Response.json({ ok: true, bridge: "lebgoon-vpn", v: 2 });
    }
    if (parts[1] === "fetch" && request.method === "POST") {
      const target = request.headers.get("x-target-url");
      if (!target) return new Response("Missing target", { status: 400 });
      return fetch(target, {
        method: request.headers.get("x-target-method") || "GET",
        body: request.body,
      });
    }
    const targetHost = request.headers.get("x-bridge-host");
    const targetPort = Number(request.headers.get("x-bridge-port") || "443");
    if (request.headers.get("Upgrade") !== "websocket" || !targetHost) {
      return new Response("LEBGOON VPN bridge ready", { status: 200 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const socket = connect({ hostname: targetHost, port: targetPort });
    const writer = socket.writable.getWriter();
    server.addEventListener("message", async (ev) => {
      const data = typeof ev.data === "string" ? new TextEncoder().encode(ev.data) : new Uint8Array(ev.data);
      await writer.write(data);
    });
    (async () => {
      const reader = socket.readable.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          server.send(value);
        }
      } finally {
        server.close();
      }
    })();
    return new Response(null, { status: 101, webSocket: client });
  },
};
`;
  return { key, code };
}

export function parseBridgeLink(link: string): { origin: string; key: string } | null {
  try {
    const u = new URL(link.trim());
    const key = u.pathname.replace(/^\/+|\/+$/g, "");
    if (u.protocol !== "https:" || !key) return null;
    return { origin: u.origin, key };
  } catch {
    return null;
  }
}

export function getRelayAppsScript(): string {
  return `// LEBGOON VPN Google Apps Script Relay (Code.gs)
// Deploy as Web App: Execute as "Me", Who has access "Anyone"
function doGet(e) {
  return handleRequest_(e, "GET");
}

function doPost(e) {
  return handleRequest_(e, "POST");
}

function handleRequest_(e, method) {
  var target = (e && e.parameter && e.parameter.url) || "";
  if (!target || !/^https:\\/\\//i.test(target)) {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, relay: "lebgoon-vpn" }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var options = {
    method: method.toLowerCase(),
    muteHttpExceptions: true,
    followRedirects: true
  };
  if (method === "POST" && e && e.postData && e.postData.contents) {
    options.payload = e.postData.contents;
    options.contentType = e.postData.type || "application/json";
  }
  var res = UrlFetchApp.fetch(target, options);
  return ContentService.createTextOutput(res.getContentText())
    .setMimeType(ContentService.MimeType.JSON);
}
`;
}
