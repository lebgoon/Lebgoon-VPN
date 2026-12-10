import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Globe, Power, RefreshCw, Shield, Split } from "lucide-react";
import { motion } from "motion/react";
import type { CountryNode, LangCode, TabId, VpnSnapshot } from "../types/vpn";
import { CountryFlag } from "./CountryFlag";

interface DashboardViewProps {
  snap: VpnSnapshot | null;
  lang: LangCode;
  busyAction: boolean;
  onToggleConnect: () => void;
  onQuickSelectNode: (code: string) => void;
  onToggleGlobal: () => void;
  onProbe: () => void;
  onNavigate: (tab: TabId) => void;
  onNotify: (msg: string) => void;
}

function formatElapsed(since: number | null, now: number): string {
  if (!since) return "00:00:00";
  const sec = Math.max(0, Math.floor((now - since) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function DashboardView({
  snap,
  lang,
  busyAction,
  onToggleConnect,
  onQuickSelectNode,
  onToggleGlobal,
  onProbe,
  onNavigate,
  onNotify,
}: DashboardViewProps) {
  const [now, setNow] = useState(() => Date.now());
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (snap?.status !== "connected" || !snap.connectedSince) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [snap?.status, snap?.connectedSince]);

  const copyText = async (label: string, val: string) => {
    if (!val || val === "—") {
      onNotify(lang === "fa" ? "ابتدا به VPN متصل شوید" : "Connect first to copy active address");
      return;
    }
    await navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedField(label);
    onNotify(`${lang === "fa" ? "کپی شد: " : "Copied "} ${val}`);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const isConnected = snap?.status === "connected";
  const isConnecting = snap?.status === "connecting";
  const activeCode = snap?.resolvedCode || snap?.selectedCode || "FASTEST";
  const activeName = snap?.resolvedName || snap?.selectedName || "Fastest here";
  const proxyAddr = `${snap?.proxyHost || "127.0.0.1"}:${snap?.proxyPort || 1080}`;

  const topNodes: CountryNode[] = (snap?.countries ?? [])
    .filter((c) => c.code !== "RELAY")
    .sort((a, b) => {
      if (a.code === "FASTEST") return -1;
      if (b.code === "FASTEST") return 1;
      const am = a.status === "ok" && a.ms !== null ? a.ms : 9999;
      const bm = b.status === "ok" && b.ms !== null ? b.ms : 9999;
      return am - bm;
    })
    .slice(0, 6);

  const reachableCount = (snap?.countries ?? []).filter((c) => c.status === "ok" && c.code !== "FASTEST" && c.code !== "RELAY").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Primary Connection Hero Panel */}
      <section className="pink-glass-strong rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <CountryFlag code={activeCode} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
                <span>{lang === "fa" ? "گره انتخاب‌شده" : "Active Route"}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {snap?.latencyMs ? `${snap.latencyMs} ms` : snap?.probing ? (lang === "fa" ? "در حال بررسی..." : "Probing nodes...") : "Fastly MASQUE"}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] truncate">
                  {activeName}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate("locations")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--text-secondary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{lang === "fa" ? "تغییر سرور" : "Change node"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-2.5 flex items-center gap-2.5 text-sm">
                {(isConnected || isConnecting) && (
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      isConnected ? "bg-[var(--ok)]" : "bg-[var(--warn)] animate-pulse"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-medium ${
                    isConnected
                      ? "text-[var(--ok)]"
                      : isConnecting
                        ? "text-[var(--warn)]"
                        : "text-[var(--text-secondary)]"
                  }`}
                >
                  {isConnected
                    ? lang === "fa"
                      ? "متصل و رمزنگاری‌شده"
                      : "Connected & Encrypted"
                    : isConnecting
                      ? snap?.detail || (lang === "fa" ? "در حال برقراری ارتباط..." : "Negotiating tunnel...")
                      : lang === "fa"
                        ? "قطع شده"
                        : "Disconnected"}
                </span>
                {isConnected && (
                  <>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">
                      {formatElapsed(snap?.connectedSince ?? null, now)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Primary Sakura Power Switch */}
          <div className="flex items-center gap-4 shrink-0">
            <motion.button
              type="button"
              disabled={busyAction}
              onClick={onToggleConnect}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className={`relative flex items-center gap-3 px-6 py-4 rounded-2xl font-display font-semibold text-sm transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                isConnected
                  ? "bg-gradient-to-r from-pink-500 via-rose-500 to-fuchsia-500 text-white shadow-[0_12px_32px_-8px_rgba(244,63,126,0.65)] border border-pink-300/40"
                  : isConnecting
                    ? "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                    : "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-[0_10px_28px_-10px_var(--accent-glow)] border border-pink-300/25"
              }`}
              aria-label={isConnected || isConnecting ? "Disconnect VPN" : "Connect VPN"}
            >
              <Power className="w-5 h-5" />
              <span>
                {isConnected
                  ? lang === "fa"
                    ? "قطع اتصال"
                    : "Disconnect"
                  : isConnecting
                    ? lang === "fa"
                      ? "لغو اتصال"
                      : "Cancel"
                    : lang === "fa"
                      ? "اتصال به VPN"
                      : "Connect VPN"}
              </span>
            </motion.button>
          </div>
        </div>

        {/* Actionable Error Banner (only shown when real error occurs) */}
        {snap?.error && (
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-sm text-[var(--text-primary)]">
            <span className="leading-snug">{snap.error}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate("account")}
                className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                {lang === "fa" ? "تنظیم حساب" : "Sign In / Token"}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("tools")}
                className="px-3 py-1.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                {lang === "fa" ? "ساخت Bridge" : "Bridge Setup"}
              </button>
            </div>
          </div>
        )}

        {/* Clean 4-Column Telemetry Strip (No nested cards, hairline dividers) */}
        <div className="mt-6 pt-6 border-t border-[var(--glass-border)] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)]">{lang === "fa" ? "آی‌پی خروجی" : "Exit IP"}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                {snap?.exitIp || "—"}
              </span>
              <button
                type="button"
                onClick={() => copyText("ip", snap?.exitIp || "")}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-soft)] transition-colors cursor-pointer"
                title="Copy exit IP"
                aria-label="Copy exit IP"
              >
                {copiedField === "ip" ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)]">{lang === "fa" ? "پروکسی SOCKS5 + HTTP" : "Local SOCKS5 / HTTP"}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">{proxyAddr}</span>
              <button
                type="button"
                onClick={() => copyText("proxy", proxyAddr)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-soft)] transition-colors cursor-pointer"
                title="Copy proxy address"
                aria-label="Copy proxy address"
              >
                {copiedField === "proxy" ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)]">{lang === "fa" ? "حالت مسیریابی" : "Routing Mode"}</span>
            <button
              type="button"
              onClick={onToggleGlobal}
              className="inline-flex items-center gap-2 text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>
                {snap?.globalActive
                  ? "Global TUN (lebgoon0)"
                  : snap?.globalOn
                    ? "TUN Preferred · Proxy Ready"
                    : "Local Dual Proxy"}
              </span>
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)]">{lang === "fa" ? "سپر و تفکیک" : "Shield & Split Tunnel"}</span>
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
              <Shield className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span className="truncate">
                {snap?.blocker?.ads || snap?.blocker?.malware ? "Shield On" : "Shield Off"} · {snap?.splitSummary || "All via VPN"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Exit Node Matrix */}
      <section className="pink-glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {lang === "fa" ? "نودهای سریع و در دسترس" : "Fastest Probed Exit Nodes"}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {snap?.probing
                ? lang === "fa"
                  ? "در حال اندازه‌گیری تاخیر TLS..."
                  : "Measuring live TLS handshake latency across Mozilla Fastly edges..."
                : `${reachableCount} ${lang === "fa" ? "کشور قابل دسترس از فهرست زنده" : "reachable countries from live Remote Settings"}`}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onProbe}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${snap?.probing ? "animate-spin" : ""}`} />
              <span>{lang === "fa" ? "اسکن مجدد" : "Re-probe"}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("locations")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--accent-soft)] border border-[var(--glass-border-strong)] text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{lang === "fa" ? "همه ۳۵+ کشور" : "All Locations"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {topNodes.map((node) => {
            const selected = snap?.selectedCode === node.code;
            return (
              <button
                key={node.code}
                type="button"
                onClick={() => onQuickSelectNode(node.code)}
                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  selected
                    ? "bg-[var(--accent-soft)] border-[var(--glass-border-strong)]"
                    : "bg-[var(--glass-soft)] border-[var(--glass-border)] hover:border-[var(--glass-border-strong)]"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <CountryFlag code={node.code} size="sm" />
                  <span className="truncate text-sm font-medium text-[var(--text-primary)]">{node.name}</span>
                </span>
                <span
                  className={`font-mono-num text-xs shrink-0 ${
                    node.status === "ok"
                      ? "text-[var(--ok)]"
                      : node.status === "blocked"
                        ? "text-[var(--err)]"
                        : "text-[var(--text-muted)]"
                  }`}
                >
                  {node.status === "ok" && node.ms ? `${node.ms} ms` : node.status === "checking" ? "…" : node.status || "—"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Account & Quota Summary Footer inside Dashboard */}
        <div className="mt-5 pt-4 border-t border-[var(--glass-border)] flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2.5">
            <Split className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>
              {snap?.account?.signedIn
                ? `${snap.account.email} · ${snap.account.source} · ${snap.account.quotaText}`
                : lang === "fa"
                  ? "حالت مهمان · برای اتصال مستقیم Fastly وارد حساب Mozilla شوید"
                  : "Guest session · Sign in with Mozilla or configure LEBGOON Hub + Bridge"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("account")}
            className="text-[var(--accent)] hover:underline font-medium cursor-pointer whitespace-nowrap"
          >
            {snap?.account?.signedIn
              ? lang === "fa"
                ? "مدیریت حساب"
                : "Manage account"
              : lang === "fa"
                ? "ورود به حساب"
                : "Sign in now"}
          </button>
        </div>
      </section>
    </div>
  );
}
