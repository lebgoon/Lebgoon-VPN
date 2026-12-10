import { useState } from "react";
import { Check, Copy, KeyRound, Lock, Radio, ShieldAlert } from "lucide-react";
import type { LangCode, RepoInfoPayload, VpnSnapshot } from "../types/vpn";

interface ToolsViewProps {
  snap: VpnSnapshot | null;
  info: RepoInfoPayload | null;
  lang: LangCode;
  onSaveBridge: (link: string) => Promise<void>;
  onSaveRelay: (deploymentId: string, authKey: string, enabled: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ToolsView({ snap, info, lang, onSaveBridge, onSaveRelay, onNotify }: ToolsViewProps) {
  const [subTab, setSubTab] = useState<"bridge" | "relay" | "hub" | "hawk">("bridge");

  // Bridge state
  const [bridgeInput, setBridgeInput] = useState(snap?.bridge ?? "");
  const [generatedWorker, setGeneratedWorker] = useState<{ key: string; code: string } | null>(null);
  const [bridgeBusy, setBridgeBusy] = useState(false);

  // Relay state
  const [relayDepId, setRelayDepId] = useState("");
  const [relayAuthKey, setRelayAuthKey] = useState("");
  const [relayCode, setRelayCode] = useState<string | null>(null);

  // Hub inspect state
  const [hubKeyInput, setHubKeyInput] = useState("");
  const [hubResult, setHubResult] = useState<{
    unlocked: boolean;
    error?: string;
    proxyCount?: number;
    issued?: string;
    proxies?: Array<{ host: string; port: number; place: string }>;
  } | null>(null);

  // HAWK Lab state
  const [hawkTokenInput, setHawkTokenInput] = useState("");
  const [hawkResult, setHawkResult] = useState<{
    tokenId: string;
    hmacKeyPreview: string;
    hawk: { authorization: string; ts: number; nonce: string };
  } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyVal = async (id: string, text: string) => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    onNotify(lang === "fa" ? "کپی شد" : "Copied to clipboard");
    setTimeout(() => setCopiedId(null), 1500);
  };

  const generateBridge = async () => {
    setBridgeBusy(true);
    try {
      const res = await fetch("/api/bridge/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await res.json();
      setGeneratedWorker({ key: data.key, code: data.code });
    } catch {
      onNotify("Failed to generate bridge script");
    } finally {
      setBridgeBusy(false);
    }
  };

  const fetchRelayCode = async () => {
    try {
      const res = await fetch("/api/relay/script");
      const data = await res.json();
      setRelayCode(data.code || "");
    } catch {
      onNotify("Failed to load relay script");
    }
  };

  const inspectHub = async () => {
    try {
      const res = await fetch("/api/hub/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyBase64: hubKeyInput.trim() }),
      });
      const data = await res.json();
      setHubResult(data);
    } catch {
      onNotify("Failed to inspect hub.json");
    }
  };

  const deriveHawk = async () => {
    try {
      const res = await fetch("/api/auth/hawk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: hawkTokenInput.trim() }),
      });
      const data = await res.json();
      if (!data.ok) {
        onNotify(data.error || "Invalid token");
        return;
      }
      setHawkResult(data);
    } catch {
      onNotify("Failed to derive HAWK header");
    }
  };

  return (
    <section className="pink-glass-strong rounded-3xl p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            {lang === "fa" ? "ابزارهای دور زدن محدودیت و رمزنگاری" : "Censorship Bypass & Crypto Toolkit"}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Cloudflare Worker Bridge · Google Apps Script Relay · Hub AES-256-GCM · FxA HAWK
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)]">
          {(
            [
              ["bridge", "Bridge"],
              ["relay", "Relay"],
              ["hub", "Hub & Hot"],
              ["hawk", "HAWK Auth"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                subTab === id ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === "bridge" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-[var(--text-primary)]">
              Active Cloudflare Bridge URL
            </label>
            <p className="text-xs text-[var(--text-muted)]">
              Format: <span className="font-mono-num">https://your-worker.workers.dev/&lt;key&gt;</span>. Used automatically if direct Mozilla or Fastly edges are blocked.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 mt-1">
              <input
                type="text"
                value={bridgeInput}
                onChange={(e) => setBridgeInput(e.target.value)}
                placeholder="https://lebgoon-bridge.example.workers.dev/..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none focus:border-[var(--glass-border-strong)]"
              />
              <button
                type="button"
                onClick={() => onSaveBridge(bridgeInput)}
                className="px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Save Bridge
              </button>
              {snap?.bridge && (
                <button
                  type="button"
                  onClick={() => {
                    setBridgeInput("");
                    void onSaveBridge("");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--glass-border)] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Generate Cloudflare Worker Script</h3>
                <p className="text-xs text-[var(--text-muted)]">Creates a fresh key and ready-to-deploy Worker script.</p>
              </div>
              <button
                type="button"
                disabled={bridgeBusy}
                onClick={generateBridge}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--glass-border-strong)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{bridgeBusy ? "Generating..." : "New Worker Code"}</span>
              </button>
            </div>

            {generatedWorker && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num text-[var(--text-secondary)] truncate">
                    Secret Key: {generatedWorker.key}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyVal("worker-code", generatedWorker.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs cursor-pointer"
                  >
                    {copiedId === "worker-code" ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy worker.js</span>
                  </button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-2xl p-4 bg-black/30 border border-[var(--glass-border)] text-xs font-mono-num text-[var(--text-secondary)]">
                  {generatedWorker.code}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "relay" && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Apps Script Deployment ID</label>
              <input
                type="text"
                value={relayDepId}
                onChange={(e) => setRelayDepId(e.target.value)}
                placeholder="AKfycb..."
                className="px-3.5 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Relay Auth Key</label>
              <input
                type="password"
                value={relayAuthKey}
                onChange={(e) => setRelayAuthKey(e.target.value)}
                placeholder="Shared secret key"
                className="px-3.5 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSaveRelay(relayDepId, relayAuthKey, true)}
              className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              Save & Enable Relay
            </button>
            <button
              type="button"
              onClick={fetchRelayCode}
              className="px-4 py-2 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              View Code.gs
            </button>
            {snap?.relayConfigured && (
              <button
                type="button"
                onClick={() => onSaveRelay("", "", false)}
                className="px-4 py-2 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-muted)] cursor-pointer"
              >
                Disable Relay
              </button>
            )}
          </div>

          {relayCode && (
            <div className="flex flex-col gap-2">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => copyVal("relay-gs", relayCode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs cursor-pointer"
                >
                  {copiedId === "relay-gs" ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Code.gs</span>
                </button>
              </div>
              <pre className="max-h-56 overflow-auto rounded-2xl p-4 bg-black/30 border border-[var(--glass-border)] text-xs font-mono-num text-[var(--text-secondary)]">
                {relayCode}
              </pre>
            </div>
          )}
        </div>
      )}

      {subTab === "hub" && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[var(--glass-border)]">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-[var(--text-muted)]">Sealed Hub Envelope (hub.json)</span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {info?.hub?.validEnvelope ? `Valid v${info.hub.version} · Key ID ${info.hub.keyId}` : "Unavailable"}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-[var(--text-muted)]">Hot Rules Signature (hot.json)</span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {info?.hot?.validFormat
                  ? `${info.hot.validSignature ? "Ed25519 Verified" : "Format OK"} · Issued ${info.hot.issued ?? "—"}`
                  : "Unavailable"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Decrypt hub.json with 32-byte Base64 Hub Key
            </label>
            <div className="flex gap-2.5">
              <input
                type="password"
                value={hubKeyInput}
                onChange={(e) => setHubKeyInput(e.target.value)}
                placeholder="44-char base64 key ending in ="
                className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={inspectHub}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Decrypt</span>
              </button>
            </div>

            {hubResult && (
              <div className="mt-2 rounded-2xl p-4 bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs">
                {hubResult.unlocked ? (
                  <div className="flex flex-col gap-2">
                    <div className="font-semibold text-[var(--ok)]">
                      Decrypted {hubResult.proxyCount} hub proxies (issued {hubResult.issued})
                    </div>
                    <div className="max-h-40 overflow-auto divide-y divide-[var(--glass-border)]">
                      {(hubResult.proxies ?? []).slice(0, 15).map((p, idx) => (
                        <div key={idx} className="py-1.5 flex justify-between font-mono-num text-[var(--text-secondary)]">
                          <span>{p.host}:{p.port}</span>
                          <span>{p.place}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[var(--err)]">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{hubResult.error || "Locked"}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "hawk" && (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-[var(--text-muted)]">
            Derives Firefox Accounts HKDF-SHA256 (<span className="font-mono-num">identity.mozilla.com/picl/v1/sessionToken</span>) credentials and signs an <span className="font-mono-num">Authorization: Hawk</span> header locally. Leave empty to test with an ephemeral 32-byte sample token.
          </p>
          <div className="flex gap-2.5">
            <input
              type="password"
              value={hawkTokenInput}
              onChange={(e) => setHawkTokenInput(e.target.value)}
              placeholder="Optional 64-hex FxA sessionToken"
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={deriveHawk}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Derive HAWK</span>
            </button>
          </div>

          {hawkResult && (
            <div className="rounded-2xl p-4 bg-black/30 border border-[var(--glass-border)] flex flex-col gap-2 text-xs font-mono-num text-[var(--text-secondary)]">
              <div>tokenId: {hawkResult.tokenId}</div>
              <div>hmacKey: {hawkResult.hmacKeyPreview}</div>
              <div className="break-all text-[var(--text-primary)]">Authorization: {hawkResult.hawk.authorization}</div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
