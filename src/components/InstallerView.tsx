import { useEffect, useState } from "react";
import { Check, Copy, Download, Terminal } from "lucide-react";
import type { InstallerArtifact, LangCode } from "../types/vpn";

interface InstallerViewProps {
  lang: LangCode;
  onNotify: (msg: string) => void;
}

const CLI_COMMANDS = [
  { cmd: "lebgoon", desc: "Launch interactive Natsuki terminal TUI dashboard" },
  { cmd: "lebgoon gui", desc: "Open desktop app window with pink glassmorphism UI" },
  { cmd: "lebgoon login", desc: "Sign in via Firefox profile, isolated window, or device pairing" },
  { cmd: "lebgoon proxy", desc: "Start local SOCKS5 + HTTP proxy on 127.0.0.1:1080" },
  { cmd: "lebgoon global", desc: "Engage system-wide lebgoon0 TUN tunnel with DoH & kill-switch" },
  { cmd: "lebgoon doctor", desc: "Verify FxA token, Guardian status, quota, and Fastly reachability" },
];

export function InstallerView({ lang, onNotify }: InstallerViewProps) {
  const [items, setItems] = useState<InstallerArtifact[]>([]);
  const [activeId, setActiveId] = useState<string>("install.ps1");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/installers")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setItems(d.items);
      })
      .catch(() => {});
  }, []);

  const current = items.find((x) => x.id === activeId) ?? items[0];

  const copyText = async (key: string, val: string) => {
    await navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    onNotify(lang === "fa" ? "کپی شد" : "Copied to clipboard");
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Rebranded Standalone Installers */}
      <section className="pink-glass-strong rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              {lang === "fa" ? "نصب‌کننده اختصاصی LEBGOON VPN" : "LEBGOON VPN Standalone Installers"}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Windows Inno Setup (.exe) · macOS Apple Silicon & Intel (.dmg) · Linux (.deb & .tar.gz) · Zero Node.js Required
            </p>
          </div>
          {current && (
            <a
              href={`/api/installers/${encodeURIComponent(current.id)}/download`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {current.id}</span>
            </a>
          )}
        </div>

        {/* One-line Quick Installers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              key: "ps1",
              label: "Windows PowerShell (x64 & ARM64)",
              cmd: "irm https://raw.githubusercontent.com/LEBGOON-VPN/LEBGOON-VPN/main/install.ps1 | iex",
            },
            {
              key: "sh",
              label: "macOS / Linux Terminal",
              cmd: "curl -fsSL https://raw.githubusercontent.com/LEBGOON-VPN/LEBGOON-VPN/main/install.sh | sh",
            },
          ].map((item) => (
            <div
              key={item.key}
              className="rounded-2xl p-4 bg-[var(--glass-soft)] border border-[var(--glass-border)] flex flex-col gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-secondary)]">{item.label}</span>
                <button
                  type="button"
                  onClick={() => copyText(item.key, item.cmd)}
                  className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {copiedKey === item.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy</span>
                </button>
              </div>
              <code className="text-xs font-mono-num text-[var(--text-primary)] break-all">{item.cmd}</code>
            </div>
          ))}
        </div>

        {/* Script Tabs & Inspector */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)]">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeId === item.id ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {item.id}
            </button>
          ))}
        </div>

        {current && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                {current.label} · {current.platform} — {current.summary}
              </span>
              <button
                type="button"
                onClick={() => copyText("script", current.content)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--glass-soft)] border border-[var(--glass-border)] text-[var(--text-primary)] cursor-pointer"
              >
                {copiedKey === "script" ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy source</span>
              </button>
            </div>
            <pre className="max-h-64 overflow-auto rounded-2xl p-4 bg-black/35 border border-[var(--glass-border)] text-xs font-mono-num text-[var(--text-secondary)]">
              {current.content}
            </pre>
          </div>
        )}
      </section>

      {/* CLI Reference & Fork Attribution */}
      <section className="pink-glass rounded-3xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Terminal className="w-4 h-4 text-[var(--accent)]" />
          <span>CLI Commands & Upstream Attribution</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {CLI_COMMANDS.map((c) => (
            <div key={c.cmd} className="flex items-baseline justify-between gap-3 py-2 border-b border-[var(--glass-border)] text-xs">
              <code className="font-mono-num font-semibold text-[var(--accent)] shrink-0">{c.cmd}</code>
              <span className="text-[var(--text-muted)] text-right">{c.desc}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed pt-1">
          LEBGOON VPN is an MIT-licensed fork of <strong className="text-[var(--text-secondary)]">BARMAN1362/BARMAN-VPN</strong>, built upon upstream <strong className="text-[var(--text-secondary)]">DierCohen/foxhole-vpn</strong> (Firefox IP Protection architecture).
        </p>
      </section>
    </div>
  );
}
