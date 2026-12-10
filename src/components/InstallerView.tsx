import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, FileArchive, FileCheck2, HardDriveDownload, RefreshCw, Terminal } from "lucide-react";
import type { InstallerArtifact, LangCode, ReleaseBinaryArtifact } from "../types/vpn";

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

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function InstallerView({ lang, onNotify }: InstallerViewProps) {
  const [items, setItems] = useState<InstallerArtifact[]>([]);
  const [releases, setReleases] = useState<ReleaseBinaryArtifact[]>([]);
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>("install.ps1");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadReleases = useCallback(async () => {
    try {
      const res = await fetch("/api/releases");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.items)) setReleases(data.items);
      setBuilding(Boolean(data.building));
      setBuildError(typeof data.buildError === "string" ? data.buildError : null);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetch("/api/installers")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setItems(d.items);
      })
      .catch(() => {});
    void loadReleases();
  }, [loadReleases]);

  useEffect(() => {
    if (!building) return;
    const timer = setInterval(() => {
      void loadReleases();
    }, 2500);
    return () => clearInterval(timer);
  }, [building, loadReleases]);

  const rebuildWindowsExe = async () => {
    setBuilding(true);
    setBuildError(null);
    onNotify(lang === "fa" ? "در حال ساخت فایل ویندوز..." : "Building LEBGOON-VPN.exe...");
    try {
      const res = await fetch("/api/releases/build", { method: "POST" });
      if (!res.ok) throw new Error("Failed to trigger .exe build");
      await loadReleases();
    } catch (err) {
      setBuilding(false);
      setBuildError(err instanceof Error ? err.message : "Build request failed");
    }
  };

  const current = items.find((x) => x.id === activeId) ?? items[0];
  const primaryExe = releases.find((r) => r.id === "win-exe") ?? releases[0];
  const otherReleases = releases.filter((r) => r.id !== primaryExe?.id && r.available);

  const copyText = async (key: string, val: string) => {
    await navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    onNotify(lang === "fa" ? "کپی شد" : "Copied to clipboard");
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Direct Executable & Binary Releases */}
      <section className="pink-glass-strong rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              {lang === "fa" ? "دانلود مستقیم نسخه اجرایی (.exe)" : "Download Working LEBGOON VPN Executables"}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Self-contained Node 22 SEA packages with embedded Natsuki UI & VPN engine — ready to run or upload to GitHub Releases.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void rebuildWindowsExe()}
              disabled={building}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] hover:border-[var(--accent)]/60 text-xs font-medium text-[var(--text-primary)] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${building ? "animate-spin text-[var(--accent)]" : ""}`} />
              <span>{building ? "Building .exe..." : "Rebuild .exe"}</span>
            </button>
            <a
              href="https://github.com/lebgoon/lebgoon-vpn/releases"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] hover:border-[var(--accent)]/60 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>GitHub Releases</span>
            </a>
          </div>
        </div>

        {buildError && (
          <div className="rounded-xl px-4 py-2.5 bg-[var(--danger)]/15 border border-[var(--danger)]/40 text-xs text-[var(--danger)]">
            {buildError}
          </div>
        )}

        {/* Featured Windows .exe Card */}
        {primaryExe && (
          <div className="rounded-2xl p-5 bg-[var(--accent)]/12 border border-[var(--accent)]/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[var(--accent)]/20 border border-[var(--accent)]/40 flex items-center justify-center shrink-0 text-[var(--accent)]">
                <HardDriveDownload className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-bold text-[var(--text-primary)]">
                    {primaryExe.filename}
                  </span>
                  <span className="text-xs font-mono-num text-[var(--accent)] font-semibold">
                    {primaryExe.available ? formatBytes(primaryExe.sizeBytes) : "Not built yet"}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    · {primaryExe.platform} ({primaryExe.arch})
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {primaryExe.description}
                </p>
                {primaryExe.sha256 && (
                  <div className="flex items-center gap-2 pt-0.5 text-[11px] font-mono-num text-[var(--text-muted)]">
                    <span className="truncate">SHA-256: {primaryExe.sha256}</span>
                    <button
                      type="button"
                      onClick={() => void copyText("exe-sha", primaryExe.sha256!)}
                      className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline shrink-0 cursor-pointer"
                    >
                      {copiedKey === "exe-sha" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>Copy</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {primaryExe.available ? (
              <a
                href={primaryExe.downloadUrl}
                download={primaryExe.filename}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold shadow-lg shadow-[var(--accent)]/25 shrink-0 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Download {primaryExe.filename}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void rebuildWindowsExe()}
                disabled={building}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${building ? "animate-spin" : ""}`} />
                <span>{building ? "Building LEBGOON-VPN.exe..." : "Build LEBGOON-VPN.exe"}</span>
              </button>
            )}
          </div>
        )}

        {/* Portable Zip, Linux .deb, .tar.gz, and SHA256SUMS */}
        {otherReleases.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {otherReleases.map((rel) => (
              <div
                key={rel.id}
                className="rounded-2xl p-4 bg-[var(--glass-soft)] border border-[var(--glass-border)] flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {rel.kind === "checksum" ? (
                        <FileCheck2 className="w-4 h-4 text-[var(--ok)] shrink-0" />
                      ) : (
                        <FileArchive className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      )}
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate" title={rel.filename}>
                        {rel.filename}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)] shrink-0">
                      {formatBytes(rel.sizeBytes)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {rel.platform} · {rel.arch}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{rel.description}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {rel.sha256 ? (
                    <button
                      type="button"
                      onClick={() => void copyText(`sha-${rel.id}`, rel.sha256!)}
                      className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                      title={rel.sha256}
                    >
                      {copiedKey === `sha-${rel.id}` ? <Check className="w-3 h-3 text-[var(--ok)]" /> : <Copy className="w-3 h-3" />}
                      <span>SHA256</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <a
                    href={rel.downloadUrl}
                    download={rel.filename}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)]/18 hover:bg-[var(--accent)] text-[var(--text-primary)] hover:text-white border border-[var(--accent)]/35 text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Rebranded Standalone Script Installers */}
      <section className="pink-glass rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {lang === "fa" ? "اسکریپت‌های نصب سریع" : "One-Line Installers & Build Scripts"}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Connected to github.com/lebgoon/lebgoon-vpn · Inno Setup (.iss), PowerShell, Shell & SEA packager sources
            </p>
          </div>
          {current && (
            <a
              href={`/api/installers/${encodeURIComponent(current.id)}/download`}
              download={current.id}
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
              cmd: "irm https://raw.githubusercontent.com/lebgoon/lebgoon-vpn/main/install.ps1 | iex",
            },
            {
              key: "sh",
              label: "macOS / Linux Terminal",
              cmd: "curl -fsSL https://raw.githubusercontent.com/lebgoon/lebgoon-vpn/main/install.sh | sh",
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
                  onClick={() => void copyText(item.key, item.cmd)}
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
                onClick={() => void copyText("script", current.content)}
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
