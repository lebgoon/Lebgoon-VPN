import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Power, Sparkles } from "lucide-react";
import { AccountView } from "./components/AccountView";
import { DashboardView } from "./components/DashboardView";
import { InstallerView } from "./components/InstallerView";
import { LocationsView } from "./components/LocationsView";
import { NatsukiMascot } from "./components/NatsukiMascot";
import { SettingsView } from "./components/SettingsView";
import { ToolsView } from "./components/ToolsView";
import { getNatsukiPokeReaction, getNatsukiReaction, type NatsukiReaction } from "./data/natsuki";
import type { LangCode, RepoInfoPayload, TabId, ThemeId, VpnSnapshot } from "./types/vpn";

const NAV_ITEMS: Array<{ id: TabId; en: string; fa: string }> = [
  { id: "dashboard", en: "Dashboard", fa: "داشبورد" },
  { id: "locations", en: "Locations", fa: "سرورها" },
  { id: "tools", en: "Tools", fa: "ابزارها" },
  { id: "settings", en: "Settings", fa: "تنظیمات" },
  { id: "account", en: "Account", fa: "حساب" },
  { id: "installer", en: "Installer", fa: "نصب" },
];

const PETALS = [
  { left: "6%", delay: "0s", duration: "16s", size: 12 },
  { left: "18%", delay: "3s", duration: "19s", size: 10 },
  { left: "34%", delay: "7s", duration: "17s", size: 14 },
  { left: "58%", delay: "2s", duration: "21s", size: 11 },
  { left: "74%", delay: "5s", duration: "15s", size: 13 },
  { left: "90%", delay: "9s", duration: "18s", size: 10 },
];

async function apiJson<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  }
  return data as T;
}

export default function App() {
  const [snap, setSnap] = useState<VpnSnapshot | null>(null);
  const [info, setInfo] = useState<RepoInfoPayload | null>(null);
  const [tab, setTab] = useState<TabId>("dashboard");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pokeIndex, setPokeIndex] = useState(0);
  const [pokeOverride, setPokeOverride] = useState<NatsukiReaction | null>(null);
  const [pwPromptOpen, setPwPromptOpen] = useState(false);
  const [pwValue, setPwValue] = useState("");
  const [localTheme, setLocalTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem("lebgoon_theme");
      if (saved === "sakura-night" || saved === "velvet-rose" || saved === "sakura-blush" || saved === "strawberry-cream") {
        return saved;
      }
    } catch {}
    return "sakura-night";
  });
  const [localLang, setLocalLang] = useState<LangCode>(() => {
    try {
      return localStorage.getItem("lebgoon_lang") === "fa" ? "fa" : "en";
    } catch {
      return "en";
    }
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync theme & RTL attributes onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", localTheme);
    if (localTheme === "sakura-night" || localTheme === "velvet-rose") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.dir = localLang === "fa" ? "rtl" : "ltr";
    root.lang = localLang;
  }, [localTheme, localLang]);

  // Initial load + real SSE live updates from GuiController
  useEffect(() => {
    let active = true;
    apiJson<VpnSnapshot>("/api/state")
      .then((s) => {
        if (!active) return;
        setSnap(s);
        if (s.lang === "en" || s.lang === "fa") setLocalLang(s.lang);
      })
      .catch(() => {});

    apiJson<RepoInfoPayload>("/api/info")
      .then((d) => {
        if (active) setInfo(d);
      })
      .catch(() => {});

    const es = new EventSource("/api/events");
    es.onmessage = (ev) => {
      try {
        const next = JSON.parse(ev.data) as VpnSnapshot;
        if (active) setSnap(next);
      } catch {}
    };

    return () => {
      active = false;
      es.close();
    };
  }, []);

  const handleToggleConnect = async () => {
    setBusy(true);
    setPokeOverride(null);
    try {
      if (snap?.status === "connected" || snap?.status === "connecting") {
        const next = await apiJson<VpnSnapshot>("/api/disconnect", "POST");
        setSnap(next);
      } else {
        const next = await apiJson<VpnSnapshot>("/api/connect", "POST", { code: snap?.selectedCode });
        setSnap(next);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const handleSelectNode = async (code: string) => {
    setBusy(true);
    setPokeOverride(null);
    setTab("dashboard");
    try {
      const next = await apiJson<VpnSnapshot>("/api/connect", "POST", { code });
      setSnap(next);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGlobal = async (password?: string) => {
    const nextOn = !snap?.globalOn;
    try {
      const next = await apiJson<VpnSnapshot>("/api/global", "POST", { on: nextOn, password });
      setSnap(next);
      notify(nextOn ? "Global TUN enabled" : "Switched to Local Proxy mode");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Global TUN error";
      if (/sudo|password/i.test(msg)) {
        setPwPromptOpen(true);
      } else {
        notify(msg);
      }
    }
  };

  const handleUpdateSettings = async (patch: Record<string, unknown>) => {
    if (patch.theme && typeof patch.theme === "string") {
      setLocalTheme(patch.theme as ThemeId);
      try { localStorage.setItem("lebgoon_theme", patch.theme); } catch {}
    }
    if (patch.lang === "en" || patch.lang === "fa") {
      setLocalLang(patch.lang);
      try { localStorage.setItem("lebgoon_lang", patch.lang); } catch {}
    }
    try {
      const next = await apiJson<VpnSnapshot>("/api/settings", "POST", patch);
      setSnap(next);
      notify(localLang === "fa" ? "ذخیره شد" : "Settings saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save settings");
    }
  };

  const handlePokeNatsuki = () => {
    const nextIdx = pokeIndex + 1;
    setPokeIndex(nextIdx);
    setPokeOverride(getNatsukiPokeReaction(nextIdx, localLang));
  };

  const reaction = useMemo(
    () => getNatsukiReaction(snap, tab, localLang, pokeOverride),
    [snap, tab, localLang, pokeOverride],
  );

  const isConnected = snap?.status === "connected";
  const isConnecting = snap?.status === "connecting";

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Ambient Sakura Mesh Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `
            radial-gradient(circle at 12% 14%, var(--ambient-1) 0%, transparent 46%),
            radial-gradient(circle at 86% 18%, var(--ambient-2) 0%, transparent 44%),
            radial-gradient(circle at 55% 88%, var(--ambient-3) 0%, transparent 50%),
            linear-gradient(160deg, var(--canvas) 0%, var(--canvas-2) 100%)
          `,
        }}
      />

      {/* Subtle Floating Sakura Petals */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        {PETALS.map((p, i) => (
          <span
            key={i}
            className="sakura-petal absolute -top-6 rounded-tl-full rounded-br-full bg-pink-300/35 blur-[0.5px]"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size * 0.72}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[var(--glass-border)] bg-[var(--glass)] backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Mark */}
          <button
            type="button"
            onClick={() => setTab("dashboard")}
            className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0" aria-hidden="true">
              <defs>
                <linearGradient id="lgbPink" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#fb7185" />
                  <stop offset="1" stopColor="#db2777" />
                </linearGradient>
              </defs>
              <rect width="28" height="28" rx="8" fill="url(#lgbPink)" />
              <path d="M14 14L8 9.5v9L14 14zm0 0l6-4.5v9L14 14z" fill="#fff" />
            </svg>
            <span>LEBGOON VPN</span>
          </button>

          {/* Zone 2: Clean Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPokeOverride(null);
                    setTab(item.id);
                  }}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? "text-[var(--text-primary)] font-semibold" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{localLang === "fa" ? item.fa : item.en}</span>
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-[var(--accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleConnect}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isConnected
                  ? "bg-emerald-500/20 text-[var(--ok)] border border-emerald-400/35"
                  : isConnecting
                    ? "bg-amber-500/20 text-[var(--warn)] border border-amber-400/35"
                    : "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {isConnected
                  ? localLang === "fa"
                    ? "متصل"
                    : "Connected"
                  : isConnecting
                    ? localLang === "fa"
                      ? "در حال اتصال"
                      : "Connecting"
                    : localLang === "fa"
                      ? "اتصال"
                      : "Connect"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Nav Row */}
        <div className="md:hidden flex items-center gap-4 overflow-x-auto px-4 pb-2.5 text-xs font-medium">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-1 ${
                tab === item.id ? "text-[var(--accent)] font-semibold border-b-2 border-[var(--accent)]" : "text-[var(--text-muted)]"
              }`}
            >
              {localLang === "fa" ? item.fa : item.en}
            </button>
          ))}
        </div>
      </header>

      {/* Main 2-Column Desktop Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
          {/* Left Mascot Column */}
          <aside className="lg:sticky lg:top-24">
            <NatsukiMascot
              reaction={reaction}
              status={snap?.status ?? "disconnected"}
              onPoke={handlePokeNatsuki}
            />
          </aside>

          {/* Right Functional Viewport */}
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {tab === "dashboard" && (
                  <DashboardView
                    snap={snap}
                    lang={localLang}
                    busyAction={busy}
                    onToggleConnect={handleToggleConnect}
                    onQuickSelectNode={handleSelectNode}
                    onToggleGlobal={() => void handleToggleGlobal()}
                    onProbe={() => void apiJson<VpnSnapshot>("/api/probe", "POST").then(setSnap).catch((e) => notify(e.message))}
                    onNavigate={setTab}
                    onNotify={notify}
                  />
                )}
                {tab === "locations" && (
                  <LocationsView
                    snap={snap}
                    lang={localLang}
                    onSelectNode={handleSelectNode}
                    onProbe={() => void apiJson<VpnSnapshot>("/api/probe", "POST").then(setSnap).catch((e) => notify(e.message))}
                  />
                )}
                {tab === "tools" && (
                  <ToolsView
                    snap={snap}
                    info={info}
                    lang={localLang}
                    onSaveBridge={async (link) => {
                      await handleUpdateSettings({ bridge: link });
                    }}
                    onSaveRelay={async (dep, key, on) => {
                      await handleUpdateSettings({ relayDeploymentId: dep, relayAuthKey: key, relayOn: on });
                    }}
                    onNotify={notify}
                  />
                )}
                {tab === "settings" && (
                  <SettingsView
                    snap={snap}
                    lang={localLang}
                    theme={localTheme}
                    onUpdateSettings={handleUpdateSettings}
                    onToggleGlobal={() => void handleToggleGlobal()}
                  />
                )}
                {tab === "account" && (
                  <AccountView
                    snap={snap}
                    lang={localLang}
                    onApplyToken={async (token) => {
                      try {
                        const next = await apiJson<VpnSnapshot>("/api/account/token", "POST", { token });
                        setSnap(next);
                        notify("Account activated");
                      } catch (e) {
                        notify(e instanceof Error ? e.message : "Invalid token");
                      }
                    }}
                    onSignInFirefox={async () => {
                      try {
                        const next = await apiJson<VpnSnapshot>("/api/account/firefox", "POST");
                        setSnap(next);
                        notify("Signed in via local Firefox profile");
                      } catch (e) {
                        notify(e instanceof Error ? e.message : "Firefox profile not found");
                      }
                    }}
                    onSignInWindow={async () => {
                      try {
                        const next = await apiJson<VpnSnapshot>("/api/account/window", "POST");
                        setSnap(next);
                        notify("Signed in");
                      } catch (e) {
                        notify(e instanceof Error ? e.message : "Window sign-in unavailable here");
                      }
                    }}
                    onPairDevice={() => apiJson<{ code: string; host: string }>("/api/account/pair", "POST")}
                    onSignOut={async () => {
                      const next = await apiJson<VpnSnapshot>("/api/account/signout", "POST");
                      setSnap(next);
                      notify("Signed out");
                    }}
                    onCheckUpdate={async () => {
                      const next = await apiJson<VpnSnapshot>("/api/update/check", "POST");
                      setSnap(next);
                    }}
                  />
                )}
                {tab === "installer" && <InstallerView lang={localLang} onNotify={notify} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Sudo Password Modal for Global TUN */}
      {pwPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="pink-glass-strong rounded-3xl p-6 max-w-md w-full flex flex-col gap-4">
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">Administrator Password</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Global TUN (lebgoon0) requires elevated privileges once to configure system routing and DNS.
            </p>
            <input
              type="password"
              value={pwValue}
              onChange={(e) => setPwValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const pw = pwValue;
                  setPwValue("");
                  setPwPromptOpen(false);
                  void handleToggleGlobal(pw);
                }
              }}
              placeholder="System sudo password"
              className="px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm text-[var(--text-primary)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPwValue("");
                  setPwPromptOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const pw = pwValue;
                  setPwValue("");
                  setPwPromptOpen(false);
                  void handleToggleGlobal(pw);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl pink-glass-strong text-xs font-medium text-[var(--text-primary)]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
