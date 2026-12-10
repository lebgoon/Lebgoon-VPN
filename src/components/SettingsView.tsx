import { useState } from "react";
import { Globe, Palette, Shield, Split } from "lucide-react";
import type { LangCode, ThemeId, VpnSnapshot } from "../types/vpn";

interface SettingsViewProps {
  snap: VpnSnapshot | null;
  lang: LangCode;
  theme: ThemeId;
  onUpdateSettings: (patch: Record<string, unknown>) => Promise<void>;
  onToggleGlobal: () => void;
}

const THEMES: Array<{ id: ThemeId; name: string; swatch: string }> = [
  { id: "sakura-night", name: "Sakura Night", swatch: "#f43f7e" },
  { id: "velvet-rose", name: "Velvet Rose", swatch: "#fb7185" },
  { id: "sakura-blush", name: "Sakura Blush", swatch: "#db2777" },
  { id: "strawberry-cream", name: "Strawberry Cream", swatch: "#e11d48" },
];

export function SettingsView({ snap, lang, theme, onUpdateSettings, onToggleGlobal }: SettingsViewProps) {
  const [portInput, setPortInput] = useState(String(snap?.proxyPort ?? 1080));
  const shieldOn = Boolean(snap?.blocker?.malware || snap?.blocker?.ads);

  return (
    <section className="pink-glass-strong rounded-3xl p-6 flex flex-col gap-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
          {lang === "fa" ? "تنظیمات شبکه و ظاهر" : "Network & Appearance Settings"}
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          {lang === "fa" ? "ذخیره خودکار در ~/.config/lebgoon-vpn/settings.json" : "Persisted live to ~/.config/lebgoon-vpn/settings.json"}
        </p>
      </div>

      <div className="divide-y divide-[var(--glass-border)]">
        {/* Global TUN */}
        <div className="py-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Globe className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === "fa" ? "تونل سراسری سیستم (lebgoon0)" : "System-wide TUN (lebgoon0)"}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {lang === "fa" ? "عبور تمام برنامه‌ها از تونل DoH و Kill-Switch" : "Routes all OS traffic via tun2socks with DoH DNS & leak guard"}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(snap?.globalOn)}
            onClick={onToggleGlobal}
            className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
              snap?.globalOn ? "bg-[var(--accent)]" : "bg-[var(--glass-soft)] border border-[var(--glass-border-strong)]"
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                snap?.globalOn ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Ad & Malware Shield */}
        <div className="py-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Shield className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === "fa" ? "سپر تبلیغات و بدافزار" : "Ad, Tracker & Malware Shield"}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {lang === "fa" ? "مسدودسازی دامنه‌های تبلیغاتی و مخرب در سطح پروکسی" : "Blocks tracking, ad networks, and malware domains at proxy dial"}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={shieldOn}
            onClick={() => onUpdateSettings({ malware: !shieldOn, ads: !shieldOn })}
            className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
              shieldOn ? "bg-[var(--accent)]" : "bg-[var(--glass-soft)] border border-[var(--glass-border-strong)]"
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                shieldOn ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Split Tunneling */}
        <div className="py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Split className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === "fa" ? "تفکیک ترافیک (Split Tunnel)" : "Split Tunneling Policy"}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {lang === "fa" ? "عبور مستقیم دامنه‌ها و آی‌پی‌های داخلی" : "Bypass domestic domains & CIDRs directly without VPN overhead"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)]">
            {(
              [
                ["off", "All VPN"],
                ["ir", "Iran Direct"],
                ["ru", "Russia Direct"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ splitMode: mode })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  (snap?.splitMode || "off") === mode
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Proxy Port & LAN Share */}
        <div className="py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              {lang === "fa" ? "پورت پروکسی و اشتراک در شبکه" : "Proxy Port & LAN Sharing"}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {snap?.lanIp ? `LAN address: ${snap.lanIp}:${snap.proxyPort}` : "Bind 127.0.0.1 or 0.0.0.0 for local Wi-Fi devices"}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="number"
              min={1}
              max={65535}
              value={portInput}
              onChange={(e) => setPortInput(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onUpdateSettings({ port: Number(portInput) })}
              className="px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--glass-border-strong)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ share: !snap?.share })}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                snap?.share
                  ? "bg-[var(--accent)] text-white border-transparent"
                  : "bg-[var(--glass-soft)] border-[var(--glass-border)] text-[var(--text-secondary)]"
              }`}
            >
              {snap?.share ? "LAN: On" : "LAN: Off"}
            </button>
          </div>
        </div>

        {/* Language */}
        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              {lang === "fa" ? "زبان رابط کاربری" : "Interface Language"}
            </div>
            <div className="text-xs text-[var(--text-muted)]">English & Persian (RTL) dialogue & labels</div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)]">
            <button
              type="button"
              onClick={() => onUpdateSettings({ lang: "en" })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                lang === "en" ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ lang: "fa" })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                lang === "fa" ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              فارسی
            </button>
          </div>
        </div>

        {/* Pink Glass Theme */}
        <div className="pt-4 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Palette className="w-4 h-4 text-[var(--accent)]" />
            <span>{lang === "fa" ? "پالت شیشه‌ای صورتی" : "Pink Glassmorphism Theme"}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: t.id })}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                  theme === t.id
                    ? "bg-[var(--accent-soft)] border-[var(--glass-border-strong)] text-[var(--text-primary)]"
                    : "bg-[var(--glass-soft)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30" style={{ backgroundColor: t.swatch }} />
                <span className="truncate">{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
