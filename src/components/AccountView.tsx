import { useState } from "react";
import { Key, LogOut, RefreshCw, Smartphone, UserCheck } from "lucide-react";
import type { LangCode, VpnSnapshot } from "../types/vpn";

interface AccountViewProps {
  snap: VpnSnapshot | null;
  lang: LangCode;
  onApplyToken: (token: string) => Promise<void>;
  onSignInFirefox: () => Promise<void>;
  onSignInWindow: () => Promise<void>;
  onPairDevice: () => Promise<{ code: string; host: string }>;
  onSignOut: () => Promise<void>;
  onCheckUpdate: () => Promise<void>;
}

export function AccountView({
  snap,
  lang,
  onApplyToken,
  onSignInFirefox,
  onSignInWindow,
  onPairDevice,
  onSignOut,
  onCheckUpdate,
}: AccountViewProps) {
  const [tokenInput, setTokenInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pairInfo, setPairInfo] = useState<{ code: string; host: string } | null>(null);

  const acct = snap?.account;
  const upd = snap?.update;

  const submitToken = async () => {
    if (!tokenInput.trim()) return;
    setBusy(true);
    try {
      await onApplyToken(tokenInput.trim());
      setTokenInput("");
    } finally {
      setBusy(false);
    }
  };

  const startPair = async () => {
    setBusy(true);
    try {
      const res = await onPairDevice();
      setPairInfo(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Mozilla Account & Quota */}
      <section className="pink-glass-strong rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] border border-[var(--glass-border-strong)] flex items-center justify-center text-[var(--accent)]">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                {acct?.signedIn ? acct.email : lang === "fa" ? "کاربر مهمان" : "Guest Session"}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {acct?.signedIn ? acct.source : lang === "fa" ? "برای دسترسی کامل وارد حساب Mozilla شوید" : "Sign in to Firefox IP Protection or paste a sessionToken"}
              </p>
            </div>
          </div>

          {acct?.signedIn && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs font-semibold text-[var(--err)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === "fa" ? "خروج" : "Sign out"}</span>
            </button>
          )}
        </div>

        {/* Quota Bar */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">{lang === "fa" ? "حجم ماهانه Firefox IP Protection" : "Monthly Data Quota"}</span>
            <span className="font-mono-num text-[var(--text-secondary)]">{acct?.quotaText || "—"}</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[var(--glass-soft)] border border-[var(--glass-border)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-pink-500 via-rose-400 to-fuchsia-400 transition-all duration-300"
              style={{ width: `${acct?.quotaPct ?? 0}%` }}
            />
          </div>
        </div>

        {/* Auth Methods */}
        <div className="pt-4 border-t border-[var(--glass-border)] flex flex-col gap-3">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            {lang === "fa" ? "ورود مستقیم با sessionToken (۶۴ کاراکتر هگز) یا VPN JWT" : "Activate with 64-hex FxA sessionToken or Mozilla VPN JWT"}
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="64-hex sessionToken or eyJ..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)] text-sm font-mono-num text-[var(--text-primary)] focus:outline-none focus:border-[var(--glass-border-strong)]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={submitToken}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Key className="w-3.5 h-3.5" />
              <span>{busy ? "Activating..." : "Activate Token"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onSignInFirefox}
              className="px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Read Local Firefox Profile
            </button>
            <button
              type="button"
              onClick={onSignInWindow}
              className="px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Open Isolated Sign-In
            </button>
            <button
              type="button"
              onClick={startPair}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Pair Another Device</span>
            </button>
          </div>

          {pairInfo && (
            <div className="mt-1 rounded-2xl p-4 bg-[var(--accent-soft)] border border-[var(--glass-border-strong)] flex items-center justify-between">
              <div className="text-xs text-[var(--text-secondary)]">
                Enter pairing code in LEBGOON VPN on your signed-in device ({pairInfo.host}):
              </div>
              <div className="font-mono-num text-lg font-bold tracking-widest text-[var(--text-primary)]">
                {pairInfo.code}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Version & Updater */}
      <section className="pink-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            LEBGOON VPN v{upd?.version || "2.2.0"}
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-0.5">
            {upd?.statusText || "Up to date"}
          </div>
        </div>
        <button
          type="button"
          disabled={upd?.busy}
          onClick={onCheckUpdate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${upd?.busy ? "animate-spin" : ""}`} />
          <span>{upd?.busy ? "Checking..." : "Check for Updates"}</span>
        </button>
      </section>
    </div>
  );
}
