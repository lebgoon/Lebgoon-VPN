import { useMemo, useState } from "react";
import { Check, RefreshCw, Search } from "lucide-react";
import type { LangCode, VpnSnapshot } from "../types/vpn";
import { CountryFlag } from "./CountryFlag";

interface LocationsViewProps {
  snap: VpnSnapshot | null;
  lang: LangCode;
  onSelectNode: (code: string) => void;
  onProbe: () => void;
}

export function LocationsView({ snap, lang, onSelectNode, onProbe }: LocationsViewProps) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"speed" | "name">("speed");

  const nodes = useMemo(() => {
    const raw = snap?.countries ?? [];
    const fixed = raw.filter((c) => ["FASTEST", "RELAY"].includes(c.code));
    const rest = raw.filter((c) => !["FASTEST", "RELAY"].includes(c.code));

    rest.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      const as = a.status === "ok" ? (a.ms ?? 9999) : a.status === "blocked" ? 99999 : 50000;
      const bs = b.status === "ok" ? (b.ms ?? 9999) : b.status === "blocked" ? 99999 : 50000;
      if (as !== bs) return as - bs;
      return a.name.localeCompare(b.name);
    });

    const q = query.trim().toLowerCase();
    return [...fixed, ...rest].filter((c) => {
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
    });
  }, [snap?.countries, query, sortBy]);

  const reachableCount = (snap?.countries ?? []).filter(
    (c) => c.status === "ok" && c.code !== "FASTEST" && c.code !== "RELAY",
  ).length;

  return (
    <section className="pink-glass-strong rounded-3xl p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            {lang === "fa" ? "فهرست سرورهای خروج" : "Exit Locations"}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {snap?.probing
              ? lang === "fa"
                ? "در حال تست تاخیر TLS..."
                : "Running live TLS handshakes..."
              : `${reachableCount} ${lang === "fa" ? "موقعیت در دسترس" : "locations reachable"} · Mozilla Remote Settings`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--glass-soft)] border border-[var(--glass-border)]">
            <button
              type="button"
              onClick={() => setSortBy("speed")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                sortBy === "speed" ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {lang === "fa" ? "سریع‌ترین" : "Fastest"}
            </button>
            <button
              type="button"
              onClick={() => setSortBy("name")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                sortBy === "name" ? "bg-[var(--accent)] text-white" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {lang === "fa" ? "حروف الفبا" : "A–Z"}
            </button>
          </div>
          <button
            type="button"
            onClick={onProbe}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--glass-soft)] hover:bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${snap?.probing ? "animate-spin" : ""}`} />
            <span>{lang === "fa" ? "بررسی پینگ" : "Probe"}</span>
          </button>
        </div>
      </div>

      {/* Live Search Filter */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === "fa" ? "جستجوی کشور یا کد..." : "Filter by country or ISO code (e.g. JP, DE, US)..."}
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--glass-soft)] border border-[var(--glass-border)] focus:border-[var(--glass-border-strong)] focus:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
        />
      </div>

      {/* Clean High-Density Server List */}
      <div className="max-h-[480px] overflow-y-auto pr-1 divide-y divide-[var(--glass-border)]">
        {nodes.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--text-muted)]">
            {lang === "fa" ? "سروری با این فیلتر پیدا نشد" : "No matching locations found"}
          </div>
        ) : (
          nodes.map((node) => {
            const isSelected = snap?.selectedCode === node.code;
            const statusText =
              node.status === "ok"
                ? node.ms
                  ? `${node.ms} ms`
                  : "Reachable"
                : node.status === "blocked"
                  ? "Blocked"
                  : node.status === "checking"
                    ? "Probing..."
                    : node.locked
                      ? "Account"
                      : "Pending";

            return (
              <button
                key={node.code}
                type="button"
                onClick={() => onSelectNode(node.code)}
                className={`w-full flex items-center justify-between gap-4 px-3.5 py-3 text-left transition-colors cursor-pointer rounded-xl ${
                  isSelected ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--glass-soft)]"
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <CountryFlag code={node.code} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">{node.name}</div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-num">
                      {node.code} · {node.locked ? "Mozilla Account" : "Direct / Bridge"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono-num text-xs font-medium ${
                      node.status === "ok"
                        ? "text-[var(--ok)]"
                        : node.status === "blocked"
                          ? "text-[var(--err)]"
                          : "text-[var(--text-muted)]"
                    }`}
                  >
                    {statusText}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-[var(--accent)]" />}
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
