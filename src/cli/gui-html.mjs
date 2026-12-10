import { readAssetBuffer } from "./sea-assets.mjs";

let cachedFontFace = null;
function getVazirmatnCss() {
  if (cachedFontFace !== null) return cachedFontFace;
  try {
    const b64 = readAssetBuffer("fonts/vazirmatn.woff2", () => new URL("./assets/fonts/vazirmatn.woff2", import.meta.url)).toString("base64");
    cachedFontFace = `@font-face { font-family: "Vazirmatn"; src: url("data:font/woff2;base64,${b64}") format("woff2"); font-weight: 400 700; font-style: normal; font-display: swap; }`;
  } catch {
    cachedFontFace = "";
  }
  return cachedFontFace;
}

const FAVICON_SVG = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop stop-color="#2d0f27"/><stop offset="1" stop-color="#561642"/></linearGradient><linearGradient id="bt" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse"><stop stop-color="#fb7185"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bg)" stroke="#f472b6" stroke-opacity="0.45" stroke-width="2"/><path d="M32 32L18 22v20l14-10zm0 0l14-10v20L32 32z" fill="url(#bt)"/></svg>'
);

export function renderGuiHtml({ token = "", preview = false, version = "2.2.0" } = {}) {
  const safeToken = JSON.stringify(token);
  const safeVersion = JSON.stringify(version);
  const isPreview = Boolean(preview);
  const fontCss = getVazirmatnCss();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="description" content="LEBGOON VPN control console — manage secure connections, locations, split tunneling, and updates." />
<meta property="og:title" content="LEBGOON VPN" />
<meta property="og:description" content="LEBGOON VPN control console — manage secure connections, locations, split tunneling, and updates." />
<title>LEBGOON VPN</title>
<link rel="icon" type="image/svg+xml" href="${FAVICON_SVG}" />
<link rel="icon" type="image/x-icon" href="/favicon.ico" />
<link rel="shortcut icon" href="/favicon.ico" />
<style>
  ${fontCss}
  :root {
    --bg: #120911;
    --preview-bg: radial-gradient(circle at 50% 25%, #2b1026 0%, #120911 72%);
    --card: rgba(34,17,32,0.78);
    --card-2: rgba(46,23,43,0.86);
    --border: rgba(255,174,212,0.18);
    --border-strong: rgba(255,138,194,0.36);
    --text: #fdf2f8;
    --text-strong: #ffffff;
    --text-soft: #f5cfe2;
    --text-body: #fce7f3;
    --muted: #b88ca4;
    --accent: #f43f7e;
    --accent-soft: rgba(244,63,126,0.16);
    --accent-border: rgba(244,63,126,0.42);
    --btn-primary-bg: #f43f7e;
    --btn-primary-border: #fb7185;
    --btn-primary-hover: #e11d48;
    --power-on-bg: linear-gradient(135deg, #f43f7e 0%, #ec4899 52%, #fb7185 100%);
    --power-on-border: rgba(251,182,206,0.5);
    --power-on-shadow: 0 0 24px rgba(244,63,126,0.45);
    --power-busy-bg: linear-gradient(135deg, #5b1846, #7c1f50);
    --power-busy-border: rgba(244,114,182,0.45);
    --power-busy-shadow: 0 0 20px rgba(244,114,182,0.28);
    --power-busy-knob: #fbcfe8;
    --status-busy: #f9a8d4;
    --quota-grad: linear-gradient(90deg, #f43f7e, #ec4899);
    --green: #34d399;
    --amber: #fbbf24;
    --red: #fb7185;
    --surface: rgba(255,192,222,0.06);
    --surface-hover: rgba(244,63,126,0.14);
    --inp-bg: #0a0c10;
    --tabs-bg: rgba(0,0,0,0.22);
    --topbar-bg: rgba(255,255,255,0.012);
    --switch-off-bg: #171b24;
    --switch-off-border: #262c3b;
    --switch-knob: #64748b;
    --mini-off-bg: #1b202b;
    --mini-knob: #cbd5e1;
    --popover-bg: #151923;
    --popover-shadow: 0 14px 34px rgba(0,0,0,0.44);
    --toast-bg: #1e293b;
    --toast-border: #334155;
    --toast-text: #f8fafc;
    --tab-text: #d6dce8;
    --flag-bg: #171b24;
    --flag-border: rgba(255,255,255,0.16);
    --mono: ui-monospace, "Cascadia Mono", "JetBrains Mono", Consolas, monospace;
    --sans: "Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif;
  }
  [data-theme="light"] {
    --bg: #dbe4f0;
    --preview-bg: radial-gradient(circle at 50% 25%, #f8fafc 0%, #cbd5e1 80%);
    --card: #ffffff;
    --card-2: #f8fafc;
    --border: #e2e8f0;
    --border-strong: #94a3b8;
    --text: #0f172a;
    --text-strong: #020617;
    --text-soft: #334155;
    --text-body: #1e293b;
    --muted: #64748b;
    --accent: #2563eb;
    --accent-soft: rgba(37,99,235,0.1);
    --accent-border: rgba(37,99,235,0.35);
    --btn-primary-bg: #2563eb;
    --btn-primary-border: #3b82f6;
    --btn-primary-hover: #1d4ed8;
    --power-on-bg: linear-gradient(135deg, #4f46e5 0%, #2563eb 55%, #0284c7 100%);
    --power-on-border: rgba(37,99,235,0.45);
    --power-on-shadow: 0 0 22px rgba(37,99,235,0.28);
    --power-busy-bg: linear-gradient(135deg, #93c5fd, #38bdf8);
    --power-busy-border: rgba(37,99,235,0.4);
    --power-busy-shadow: 0 0 18px rgba(37,99,235,0.22);
    --power-busy-knob: #ffffff;
    --status-busy: #0284c7;
    --quota-grad: linear-gradient(90deg, #2563eb, #0ea5e9);
    --surface: #f1f5f9;
    --surface-hover: #e2e8f0;
    --inp-bg: #f8fafc;
    --tabs-bg: #f8fafc;
    --topbar-bg: rgba(15,23,42,0.025);
    --switch-off-bg: #e2e8f0;
    --switch-off-border: #cbd5e1;
    --switch-knob: #64748b;
    --mini-off-bg: #cbd5e1;
    --mini-knob: #ffffff;
    --popover-bg: #ffffff;
    --popover-shadow: 0 12px 28px rgba(15,23,42,0.16);
    --toast-bg: #0f172a;
    --toast-border: #1e293b;
    --toast-text: #f8fafc;
    --tab-text: #475569;
    --flag-bg: #f1f5f9;
    --flag-border: rgba(15,23,42,0.14);
  }
  [data-theme="ocean"] {
    --bg: #040d16;
    --preview-bg: radial-gradient(circle at 50% 25%, #0c233a 0%, #040b14 75%);
    --card: #081523;
    --card-2: #0d1d2e;
    --border: #152b42;
    --border-strong: #23476b;
    --surface: #0f2236;
    --surface-hover: #16304b;
    --inp-bg: #06101b;
    --tabs-bg: rgba(0,8,20,0.32);
    --topbar-bg: rgba(56,189,248,0.025);
    --switch-off-bg: #0d1d2e;
    --switch-off-border: #1c3650;
    --mini-off-bg: #12293f;
    --popover-bg: #0c1c2c;
    --toast-bg: #0f2438;
    --toast-border: #1e4263;
    --flag-bg: #0d1e2f;
    --tab-text: #bdd5ea;
    --accent: #06b6d4;
    --accent-soft: rgba(6,182,212,0.14);
    --accent-border: rgba(6,182,212,0.42);
    --btn-primary-bg: #0891b2;
    --btn-primary-border: #06b6d4;
    --btn-primary-hover: #0e7490;
    --power-on-bg: linear-gradient(135deg, #0284c7 0%, #06b6d4 52%, #22d3ee 100%);
    --power-on-border: rgba(34,211,238,0.45);
    --power-on-shadow: 0 0 24px rgba(6,182,212,0.36);
    --power-busy-bg: linear-gradient(135deg, #0c354f, #0e5a73);
    --power-busy-border: rgba(34,211,238,0.45);
    --power-busy-shadow: 0 0 20px rgba(6,182,212,0.24);
    --power-busy-knob: #cffafe;
    --status-busy: #22d3ee;
    --quota-grad: linear-gradient(90deg, #0284c7, #22d3ee);
  }
  [data-theme="emerald"] {
    --bg: #04100b;
    --preview-bg: radial-gradient(circle at 50% 25%, #0b2b1e 0%, #040c08 75%);
    --card: #081711;
    --card-2: #0d2119;
    --border: #163327;
    --border-strong: #23523e;
    --surface: #10281e;
    --surface-hover: #17372a;
    --inp-bg: #06120d;
    --tabs-bg: rgba(0,15,8,0.32);
    --topbar-bg: rgba(16,185,129,0.025);
    --switch-off-bg: #0d2119;
    --switch-off-border: #1b3d2f;
    --mini-off-bg: #122d22;
    --popover-bg: #0b1e16;
    --toast-bg: #0f291e;
    --toast-border: #1f4d3a;
    --flag-bg: #0c2118;
    --tab-text: #bddfd0;
    --accent: #10b981;
    --accent-soft: rgba(16,185,129,0.14);
    --accent-border: rgba(16,185,129,0.42);
    --btn-primary-bg: #059669;
    --btn-primary-border: #10b981;
    --btn-primary-hover: #047857;
    --power-on-bg: linear-gradient(135deg, #059669 0%, #10b981 55%, #14b8a6 100%);
    --power-on-border: rgba(52,211,153,0.45);
    --power-on-shadow: 0 0 24px rgba(16,185,129,0.36);
    --power-busy-bg: linear-gradient(135deg, #0d3d2c, #115e4b);
    --power-busy-border: rgba(52,211,153,0.45);
    --power-busy-shadow: 0 0 20px rgba(16,185,129,0.24);
    --power-busy-knob: #d1fae5;
    --status-busy: #34d399;
    --quota-grad: linear-gradient(90deg, #059669, #2dd4bf);
  }
  [data-theme="amethyst"] {
    --bg: #0c0714;
    --preview-bg: radial-gradient(circle at 50% 25%, #22133c 0%, #090510 75%);
    --card: #120c1d;
    --card-2: #191228;
    --border: #281e3d;
    --border-strong: #433166;
    --surface: #1f1631;
    --surface-hover: #2b2042;
    --inp-bg: #0e0917;
    --tabs-bg: rgba(8,4,16,0.34);
    --topbar-bg: rgba(168,85,247,0.03);
    --switch-off-bg: #191228;
    --switch-off-border: #30244a;
    --mini-off-bg: #231938;
    --popover-bg: #171026;
    --toast-bg: #221738;
    --toast-border: #3e2c63;
    --flag-bg: #1a1229;
    --tab-text: #d6c8eb;
    --accent: #a855f7;
    --accent-soft: rgba(168,85,247,0.15);
    --accent-border: rgba(168,85,247,0.42);
    --btn-primary-bg: #9333ea;
    --btn-primary-border: #a855f7;
    --btn-primary-hover: #7e22ce;
    --power-on-bg: linear-gradient(135deg, #6366f1 0%, #9333ea 52%, #ec4899 100%);
    --power-on-border: rgba(192,132,252,0.45);
    --power-on-shadow: 0 0 24px rgba(168,85,247,0.38);
    --power-busy-bg: linear-gradient(135deg, #3b1f63, #581c87);
    --power-busy-border: rgba(192,132,252,0.45);
    --power-busy-shadow: 0 0 20px rgba(168,85,247,0.24);
    --power-busy-knob: #f3e8ff;
    --status-busy: #d8b4fe;
    --quota-grad: linear-gradient(90deg, #7c3aed, #ec4899);
  }
  [data-theme="sunset"] {
    --bg: #120a08;
    --preview-bg: radial-gradient(circle at 50% 25%, #331912 0%, #0f0806 75%);
    --card: #190f0c;
    --card-2: #221511;
    --border: #33201a;
    --border-strong: #57372d;
    --surface: #281915;
    --surface-hover: #35211c;
    --inp-bg: #130b09;
    --tabs-bg: rgba(14,6,4,0.34);
    --topbar-bg: rgba(249,115,22,0.03);
    --switch-off-bg: #221511;
    --switch-off-border: #3d261f;
    --mini-off-bg: #2f1d18;
    --popover-bg: #201410;
    --toast-bg: #2e1c16;
    --toast-border: #523328;
    --flag-bg: #241612;
    --tab-text: #ebd1c8;
    --accent: #f97316;
    --accent-soft: rgba(249,115,22,0.15);
    --accent-border: rgba(249,115,22,0.42);
    --btn-primary-bg: #ea580c;
    --btn-primary-border: #f97316;
    --btn-primary-hover: #c2410c;
    --power-on-bg: linear-gradient(135deg, #ef4444 0%, #f97316 52%, #f59e0b 100%);
    --power-on-border: rgba(251,146,60,0.45);
    --power-on-shadow: 0 0 24px rgba(249,115,22,0.38);
    --power-busy-bg: linear-gradient(135deg, #5c2214, #7c2d12);
    --power-busy-border: rgba(251,146,60,0.45);
    --power-busy-shadow: 0 0 20px rgba(249,115,22,0.24);
    --power-busy-knob: #ffedd5;
    --status-busy: #fdba74;
    --quota-grad: linear-gradient(90deg, #ef4444, #f59e0b);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, .shell, .shell * {
    -webkit-user-select: none;
    -moz-user-select: none;
    -ms-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    -webkit-user-drag: none;
  }
  input, textarea {
    -webkit-user-select: text;
    -moz-user-select: text;
    user-select: text;
  }
  svg, img {
    pointer-events: none;
    -webkit-user-drag: none;
  }
  html, body {
    width: 100%;
    height: 100%;
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    font-size: 13px;
    line-height: 1.4;
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
  }
  body.preview-mode {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--preview-bg);
    padding: 16px;
  }
  body.preview-mode.is-expanded {
    padding: 0;
  }
  .shell {
    position: relative;
    width: 100%;
    height: 100%;
    background: var(--card);
    color: var(--text);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .shell[dir="rtl"] {
    font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
  }
  body.preview-mode .shell {
    width: 440px;
    height: 390px;
    max-width: 100%;
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: 0 24px 64px rgba(0,0,0,0.45);
    transition: width 0.22s ease, height 0.22s ease, border-radius 0.22s ease;
  }
  body.is-expanded .shell,
  :fullscreen .shell {
    width: 100%;
    height: 100%;
    max-width: none;
    border: none;
    border-radius: 0;
    box-shadow: none;
  }

  /* Header Bar */
  .topbar {
    height: 44px;
    padding: 0 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
    background: var(--topbar-bg);
  }
  body:not(.preview-mode):not(.is-expanded) .topbar { display: none; }
  body:not(.preview-mode):not(.is-expanded) .hero-view { padding: 22px 24px 18px; }
  body:not(.preview-mode):not(.is-expanded) .sub-view { padding: 16px 20px 14px; gap: 12px; }
  body:not(.preview-mode):not(.is-expanded) .sub-head { min-height: 30px; height: auto; }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    cursor: pointer;
    background: transparent;
    border: none;
    padding: 3px 6px;
    margin-inline-start: -6px;
    border-radius: 7px;
    font-family: inherit;
    transition: background 0.15s ease;
  }
  .brand:hover { background: var(--surface); }
  .brand-mark {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    display: block;
  }
  .brand-title {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    line-height: 1;
  }
  .brand-name {
    font-weight: 700;
    font-size: 13px;
    letter-spacing: 0.03em;
    color: var(--text-strong);
  }
  .brand-tag {
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--muted);
    padding-top: 1px;
  }
  .top-right {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .top-home {
    height: 24px;
    padding: 0 9px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    line-height: 1;
    display: none;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .top-home.show { display: inline-flex; }
  .top-home:hover { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  .shell[dir="rtl"] .top-home svg { transform: scaleX(-1); }
  .top-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--muted);
    display: none;
    flex-shrink: 0;
    transition: background 0.2s ease, box-shadow 0.2s ease;
  }
  .top-status-dot.is-on {
    display: block;
    background: var(--green);
    box-shadow: 0 0 8px rgba(16,185,129,0.7);
  }
  .top-status-dot.is-busy {
    display: block;
    background: var(--amber);
    box-shadow: 0 0 8px rgba(245,158,11,0.65);
  }
  button:focus-visible {
    outline: 1.5px solid var(--accent);
    outline-offset: -1px;
  }
  button svg {
    display: block;
    flex-shrink: 0;
  }
  .flag-wrap svg, .loc-item-flag svg {
    width: 100%;
    height: 100%;
    display: block;
    flex-shrink: 0;
  }

  /* Fixed Main Pane */
  .main {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  /* Hero View */
  .hero-view {
    position: relative;
    flex: 1;
    min-height: 0;
    padding: 20px 22px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 14px;
    overflow: hidden;
    background: radial-gradient(circle at 86% 24%, var(--hero-glow, transparent) 0%, transparent 64%);
    transition: background 0.3s ease;
  }
  .hero-view.is-on { --hero-glow: var(--accent-soft); }
  .hero-view.is-busy { --hero-glow: rgba(245,158,11,0.08); }
  .hero-view > * { position: relative; z-index: 1; }
  .hero-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .loc-col {
    min-width: 0;
    flex: 1;
  }
  .flag-wrap {
    width: 40px;
    height: 28px;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid var(--flag-border);
    box-shadow: 0 2px 10px rgba(0,0,0,0.22);
    margin-bottom: 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--flag-bg);
  }
  .loc-trigger {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: transparent;
    border: none;
    color: var(--text-strong);
    font-family: inherit;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.25;
    cursor: pointer;
    padding: 3px 8px;
    margin-inline-start: -8px;
    border-radius: 8px;
    max-width: calc(100% + 8px);
    text-align: left;
    transition: background 0.15s ease;
  }
  .shell[dir="rtl"] .loc-trigger { text-align: right; letter-spacing: 0; font-size: 18.5px; }
  .loc-trigger:hover { background: var(--surface); }
  .loc-trigger span.loc-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .loc-chevron {
    color: var(--muted);
    flex-shrink: 0;
    margin-top: 2px;
    transition: transform 0.15s ease, color 0.15s ease;
  }
  .loc-trigger:hover .loc-chevron { color: var(--text-strong); transform: translateY(1px); }
  .status-line {
    margin-top: 8px;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-height: 22px;
  }
  .st-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--muted);
    opacity: 0.55;
    flex-shrink: 0;
    transition: background 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
  }
  .status-line.is-on .st-dot {
    background: var(--green);
    opacity: 1;
    box-shadow: 0 0 8px rgba(16,185,129,0.75);
  }
  .status-line.is-busy .st-dot {
    background: var(--status-busy);
    opacity: 1;
    animation: pulseDot 1.1s ease-in-out infinite;
  }
  .status-line.is-err .st-dot {
    background: #ef4444;
    opacity: 1;
  }
  @keyframes pulseDot {
    0%, 100% { transform: scale(0.85); opacity: 0.55; }
    50% { transform: scale(1.15); opacity: 1; }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  .status-line .st-state { color: var(--text-soft); font-weight: 500; }
  .status-line.is-on .st-state { color: var(--text-strong); font-weight: 600; }
  .status-line.is-busy .st-state { color: var(--status-busy); }
  .status-line.is-err .st-state { color: #ef4444; }
  .status-line .st-ms { color: var(--amber); font-weight: 600; font-family: var(--mono); font-size: 12px; direction: ltr; }
  .status-line .st-time { color: var(--text-soft); font-family: var(--mono); font-size: 12px; direction: ltr; }
  .status-line .st-sep { color: var(--muted); opacity: 0.65; }

  /* Large Power Pill Switch */
  .power-switch {
    position: relative;
    width: 92px;
    height: 50px;
    border-radius: 999px;
    border: 1px solid var(--switch-off-border);
    background: var(--switch-off-bg);
    box-shadow: inset 0 1px 2px rgba(0,0,0,0.22);
    cursor: pointer;
    flex-shrink: 0;
    overflow: hidden;
    padding: 0;
    direction: ltr;
    transition: background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.12s ease;
  }
  .power-switch:hover { border-color: var(--border-strong); }
  .power-switch:active { transform: scale(0.97); }
  .power-switch.is-connecting {
    background: var(--power-busy-bg);
    border-color: var(--power-busy-border);
    box-shadow: var(--power-busy-shadow);
  }
  .power-switch.is-on {
    background: var(--power-on-bg);
    border-color: var(--power-on-border);
    box-shadow: var(--power-on-shadow);
  }
  .power-sparks {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 0.25s ease;
    pointer-events: none;
  }
  .power-switch.is-on .power-sparks,
  .power-switch.is-connecting .power-sparks {
    opacity: 1;
  }
  .spark {
    position: absolute;
    height: 1.5px;
    border-radius: 2px;
    background: linear-gradient(90deg, rgba(255,255,255,0), rgba(224,242,254,0.9));
    animation: streak 1.55s linear infinite;
  }
  .spark:nth-child(1) { top: 11px; left: -14px; animation-delay: 0s; width: 15px; }
  .spark:nth-child(2) { top: 21px; left: -18px; animation-delay: 0.42s; width: 20px; }
  .spark:nth-child(3) { top: 31px; left: -12px; animation-delay: 0.85s; width: 13px; }
  .spark:nth-child(4) { top: 39px; left: -16px; animation-delay: 1.18s; width: 16px; }
  @keyframes streak {
    0% { transform: translateX(0); opacity: 0; }
    20% { opacity: 0.95; }
    80% { opacity: 0.75; }
    100% { transform: translateX(66px); opacity: 0; }
  }
  .power-knob {
    position: absolute;
    top: 4px;
    left: 4px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--switch-knob);
    box-shadow: 0 2px 8px rgba(0,0,0,0.34), inset 0 1px 1px rgba(255,255,255,0.22);
    transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), background 0.22s ease, box-shadow 0.22s ease;
  }
  .power-switch.is-connecting .power-knob {
    transform: translateX(21px);
    background: var(--power-busy-knob);
  }
  .power-switch.is-on .power-knob {
    transform: translateX(42px);
    background: #ffffff;
    box-shadow: 0 2px 14px rgba(255,255,255,0.52);
  }

  /* Bottom Meta Row */
  .meta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
    flex-shrink: 0;
  }
  .ip-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
  }
  .ip-btn {
    height: 30px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 8px;
    color: var(--text-soft);
    font-family: var(--mono);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    padding: 0 11px;
    direction: ltr;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .ip-btn:hover { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  .info-toggle {
    height: 30px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-soft);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    padding: 0 10px;
    border-radius: 8px;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .info-toggle svg { transition: transform 0.16s ease; }
  .info-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
  .info-toggle:hover, .info-toggle[aria-expanded="true"] { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  .mode-tag {
    height: 30px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 0 10px;
    border-radius: 8px;
    background: var(--card-2);
    border: 1px solid var(--border);
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .shell[dir="rtl"] .mode-tag,
  .shell[dir="rtl"] .brand-tag { letter-spacing: 0; }
  .mode-tag.is-tun { color: var(--accent); border-color: var(--accent-border); background: var(--accent-soft); }
  .mini-switch {
    position: relative;
    width: 38px;
    height: 22px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--mini-off-bg);
    cursor: pointer;
    padding: 0;
    flex-shrink: 0;
    direction: ltr;
    transition: background 0.2s ease, border-color 0.2s ease;
  }
  .mini-switch.active {
    background: #10b981;
    border-color: #34d399;
    box-shadow: 0 0 12px rgba(16,185,129,0.32);
  }
  .mini-knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--mini-knob);
    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background 0.2s ease;
  }
  .mini-switch.active .mini-knob {
    transform: translateX(16px);
    background: #ffffff;
  }

  /* Floating Info Popover (zero shift on hero elements) */
  .info-popover {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 54px;
    background: var(--popover-bg);
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    padding: 14px 16px;
    box-shadow: 0 12px 30px rgba(0,0,0,0.35);
    display: none;
    grid-template-columns: 1fr 1fr;
    gap: 12px 18px;
    z-index: 20;
  }
  .info-popover.open { display: grid; }
  .info-kv {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .info-k { color: var(--muted); font-size: 10.5px; line-height: 1.3; }
  .info-v { color: var(--text-body); font-family: var(--mono); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .banner-msg {
    font-size: 11.5px;
    padding: 8px 12px;
    border-radius: 8px;
    background: rgba(239,68,68,0.12);
    border: 1px solid rgba(239,68,68,0.3);
    color: #ef4444;
    display: none;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
  }
  .banner-msg.show { display: flex; }

  /* Sub-panels inside compact / expanded containers */
  .sub-view {
    display: none;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    padding: 14px 20px 14px;
    gap: 12px;
    overflow: hidden;
  }
  .sub-view.active { display: flex; }
  .hero-view.hidden { display: none; }

  .sub-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
    min-height: 30px;
  }
  .sub-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-strong);
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }
  .sub-meta {
    font-size: 11.5px;
    color: var(--muted);
    font-weight: 400;
  }
  .icon-btn {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }
  .icon-btn:hover { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  .icon-btn.is-busy svg { animation: spin 0.9s linear infinite; color: var(--accent); }
  .sub-home {
    height: 30px;
    padding: 0 11px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1;
    display: none;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  body:not(.preview-mode) .sub-home { display: inline-flex; }
  .sub-home:hover { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  .shell[dir="rtl"] .sub-home svg { transform: scaleX(-1); }

  .btn-sm {
    height: 32px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-body);
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    padding: 0 13px;
    border-radius: 8px;
    cursor: pointer;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-shrink: 0;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .btn-sm:hover { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  .btn-sm.primary { background: var(--btn-primary-bg); border-color: var(--btn-primary-border); color: #fff; }
  .btn-sm.primary:hover { background: var(--btn-primary-hover); color: #fff; }
  .btn-sm.danger { background: rgba(239,68,68,0.14); border-color: rgba(239,68,68,0.3); color: #ef4444; }
  .btn-sm.danger:hover { background: rgba(239,68,68,0.22); }
  .btn-sm:disabled { opacity: 0.45; cursor: not-allowed; }

  /* Theme Selector Dropdown */
  .theme-btn {
    height: 32px;
    min-width: 130px;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 11px;
    background: var(--inp-bg);
    border: 1px solid var(--border-strong);
    border-radius: 8px;
    color: var(--text-strong);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .theme-btn:hover, .theme-btn[aria-expanded="true"] { background: var(--surface); border-color: var(--accent-border); }
  .theme-btn svg { transition: transform 0.16s ease; color: var(--muted); }
  .theme-btn[aria-expanded="true"] svg { transform: rotate(180deg); color: var(--accent); }
  .theme-btn-left { display: inline-flex; align-items: center; gap: 7px; min-width: 0; }
  .theme-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
    border: 1px solid var(--border-strong);
  }
  .theme-menu {
    position: absolute;
    bottom: 58px;
    right: 20px;
    width: 268px;
    max-width: calc(100% - 32px);
    background: var(--popover-bg);
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    padding: 8px;
    box-shadow: var(--popover-shadow);
    display: none;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    z-index: 30;
  }
  .shell[dir="rtl"] .theme-menu { right: auto; left: 20px; }
  .theme-menu.open { display: grid; }
  .theme-opt {
    height: 34px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-body);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    text-align: start;
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  .theme-opt:hover { background: var(--surface); color: var(--text-strong); }
  .theme-opt.active { background: var(--accent-soft); border-color: var(--accent-border); color: var(--text-strong); font-weight: 600; }
  .theme-check { margin-inline-start: auto; color: var(--accent); opacity: 0; }
  .theme-opt.active .theme-check { opacity: 1; }

  .inp {
    width: 100%;
    height: 34px;
    background: var(--inp-bg);
    border: 1px solid var(--border);
    color: var(--text-strong);
    font-family: inherit;
    font-size: 12.5px;
    padding: 0 11px;
    border-radius: 8px;
    outline: none;
    transition: border-color 0.15s ease;
  }
  .inp:focus { border-color: var(--accent); }

  .seg {
    display: inline-flex;
    align-items: stretch;
    gap: 3px;
    background: var(--inp-bg);
    padding: 3px;
    height: 32px;
    border-radius: 8px;
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }
  .seg button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    background: transparent;
    border: none;
    color: var(--muted);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1;
    padding: 0 12px;
    border-radius: 5px;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .seg button:hover { color: var(--text-strong); }
  .seg button.active { background: var(--btn-primary-bg); color: #ffffff; font-weight: 600; }

  * {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  *::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }

  .scroll-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-bottom: 4px;
  }

  .loc-item {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 12px;
    border-radius: 10px;
    background: transparent;
    border: 1px solid transparent;
    color: var(--text);
    font-family: inherit;
    font-size: 12.5px;
    cursor: pointer;
    text-align: left;
    flex-shrink: 0;
    transition: background 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
  }
  .shell[dir="rtl"] .loc-item { text-align: right; }
  .loc-item:hover { background: var(--surface); border-color: var(--border); }
  .loc-item.selected {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    box-shadow: inset 2.5px 0 0 var(--accent);
  }
  .shell[dir="rtl"] .loc-item.selected {
    box-shadow: inset -2.5px 0 0 var(--accent);
  }
  .loc-item-end {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    flex-shrink: 0;
  }
  .loc-check { color: var(--accent); flex-shrink: 0; }
  .loc-item-left {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
  }
  .loc-item-flag {
    width: 26px;
    height: 18px;
    border-radius: 4px;
    overflow: hidden;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--flag-bg);
    border: 1px solid var(--flag-border);
  }
  .loc-item-name {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .loc-item-right {
    font-family: var(--mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
    color: var(--muted);
    direction: ltr;
  }
  .loc-item-right.ok { color: #10b981; }
  .loc-item-right.blocked { color: #ef4444; }
  .loc-item-right.paid { color: var(--muted); }

  /* Clean uniform rows for Settings & Account */
  .rows-stack {
    display: flex;
    flex-direction: column;
    flex: 1;
    justify-content: flex-start;
    min-height: 0;
    overflow-y: auto;
    background: var(--card-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 4px 14px;
  }
  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 11px 2px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }
  .setting-row:last-child { border-bottom: none; }
  #view-account { gap: 14px; overflow-y: auto; }
  .field-group {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px;
    background: var(--card-2);
    border: 1px solid var(--border);
    border-radius: 12px;
  }
  .field-label {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-strong);
    line-height: 1.4;
  }
  .field-hint {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.45;
  }
  .row-between {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
  }
  .acct-row { align-items: center; }
  #acctActionBtn { flex-shrink: 0; }
  .row-gap {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .minw0 {
    min-width: 0;
    flex: 1 1 160px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .trunc { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .port-inp {
    width: 70px;
    height: 30px;
    background: var(--inp-bg);
    border: 1px solid var(--border);
    color: var(--text-strong);
    font-family: var(--mono);
    font-size: 12px;
    text-align: center;
    border-radius: 6px;
    outline: none;
  }
  .port-inp:focus { border-color: var(--accent); }

  .quota-bar {
    width: 100%;
    height: 6px;
    border-radius: 99px;
    background: var(--surface);
    overflow: hidden;
  }
  .quota-fill {
    height: 100%;
    background: var(--quota-grad);
    border-radius: 99px;
    transition: width 0.25s ease;
  }

  /* Bottom 3-Tab Navigation Bar */
  .bottom-tabs {
    height: 50px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    border-top: 1px solid var(--border);
    flex-shrink: 0;
    background: var(--tabs-bg);
  }
  .tab-btn {
    position: relative;
    border: none;
    border-right: 1px solid var(--border);
    background: transparent;
    color: var(--tab-text);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .tab-btn:last-child { border-right: none; }
  .shell[dir="rtl"] .tab-btn { border-right: none; border-left: 1px solid var(--border); }
  .shell[dir="rtl"] .tab-btn:last-child { border-left: none; }
  .tab-btn:hover { background: var(--surface); color: var(--text-strong); }
  .tab-btn.active {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .tab-btn.active::before {
    content: "";
    position: absolute;
    top: 0;
    left: 20%;
    right: 20%;
    height: 2.5px;
    border-radius: 0 0 3px 3px;
    background: var(--accent);
  }

  /* Toast */
  .toast {
    position: fixed;
    left: 50%;
    bottom: 54px;
    transform: translateX(-50%) translateY(6px);
    background: var(--toast-bg);
    border: 1px solid var(--toast-border);
    color: var(--toast-text);
    font-size: 11px;
    padding: 4px 10px;
    border-radius: 6px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.18s ease, transform 0.18s ease;
    z-index: 50;
    white-space: nowrap;
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

  /* Password & Auth Modals */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(5,7,11,0.82);
    backdrop-filter: blur(4px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 40;
  }
  .modal-backdrop.open { display: flex; }
  .modal-card {
    width: 100%;
    max-width: 360px;
    background: var(--card-2);
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    box-shadow: 0 20px 50px rgba(0,0,0,0.45);
  }
  .auth-modal-card {
    max-width: 400px;
    max-height: calc(100vh - 24px);
    overflow-y: auto;
  }
  .auth-divider {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--muted);
    font-size: 11px;
    margin: 2px 0;
  }
  .auth-divider::before, .auth-divider::after {
    content: "";
    flex: 1;
    height: 1px;
    background: var(--border);
  }
  .auth-pair-box {
    padding: 12px 14px;
    border-radius: 10px;
    background: var(--inp-bg);
    border: 1px solid var(--accent-border);
    display: none;
    flex-direction: column;
    gap: 6px;
    text-align: center;
  }
  .auth-pair-box.show { display: flex; }
  .auth-pair-code {
    font-family: var(--mono);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: var(--accent);
    direction: ltr;
  }
  .auth-btn-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  /* Compact vs Fullscreen helpers */
  .top-status-chip {
    display: none;
    align-items: center;
    gap: 8px;
    padding: 5px 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    font-size: 12px;
    font-weight: 500;
    color: var(--text-soft);
  }
  .top-status-chip .chip-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--muted);
  }
  .top-status-chip.is-on { border-color: rgba(16,185,129,0.35); color: var(--text-strong); }
  .top-status-chip.is-on .chip-dot { background: var(--green); box-shadow: 0 0 8px rgba(16,185,129,0.7); }
  .top-status-chip.is-busy .chip-dot { background: var(--amber); }

  .hero-tel-grid {
    display: none;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: auto;
  }
  .tel-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    text-align: start;
    font-family: inherit;
  }
  button.tel-card {
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  button.tel-card:hover {
    background: var(--surface);
    border-color: var(--border-strong);
  }
  .tel-k {
    font-size: 11px;
    color: var(--muted);
    font-weight: 500;
  }
  .tel-v {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-strong);
    font-family: var(--mono);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tel-v.sans { font-family: inherit; }

  .loc-search-wrap {
    display: none;
    position: relative;
    flex-shrink: 0;
  }
  .loc-search-wrap svg {
    position: absolute;
    top: 50%;
    inset-inline-start: 12px;
    transform: translateY(-50%);
    color: var(--muted);
  }
  .loc-search-inp {
    padding-inline-start: 34px;
    height: 36px;
    border-radius: 10px;
  }

  .compact-expand-btn {
    height: 30px;
    width: 30px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .compact-expand-btn:hover { background: var(--surface-hover); border-color: var(--border-strong); color: var(--text-strong); }
  body.preview-mode .compact-expand-btn { display: none; }

  /* Fullscreen / Expanded Bento Dashboard Layout */
  body.is-expanded .topbar {
    height: 56px;
    padding: 0 28px;
    background: var(--card-2);
  }
  body.is-expanded .brand-name { font-size: 15px; }
  body.is-expanded .brand-mark { width: 24px; height: 24px; }
  body.is-expanded .top-home,
  body.is-expanded .top-status-dot,
  body.is-expanded .sub-home,
  body.is-expanded .bottom-tabs,
  body.is-expanded .compact-expand-btn,
  body.is-expanded .meta-row,
  body.is-expanded .info-popover {
    display: none !important;
  }
  body.is-expanded .top-status-chip { display: inline-flex; }
  body.is-expanded .main {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto auto;
    gap: 20px;
    padding: 22px 28px 26px;
    overflow-y: auto;
    max-width: 1440px;
    width: 100%;
    margin: 0 auto;
    background: radial-gradient(circle at 18% 12%, var(--accent-soft), transparent 46%);
  }
  @media (min-width: 720px) and (max-width: 1079px) {
    body.is-expanded #view-locations { max-height: 440px; }
  }
  @media (max-width: 719px) {
    body.is-expanded .main {
      grid-template-columns: 1fr;
      grid-template-rows: auto;
      gap: 16px;
      padding: 16px;
      overflow-y: auto;
    }
    body.is-expanded #view-locations { max-height: 400px; }
  }
  @media (min-width: 1080px) {
    body.is-expanded .main {
      grid-template-columns: minmax(320px, 1.12fr) minmax(300px, 1fr) minmax(320px, 1.04fr);
      grid-template-rows: auto minmax(0, 1fr);
      overflow: hidden;
    }
    body.is-expanded #view-hero {
      grid-column: 1 / 2;
      grid-row: 1 / 3;
    }
    body.is-expanded #view-locations {
      grid-column: 2 / 3;
      grid-row: 1 / 3;
    }
    body.is-expanded #view-settings {
      grid-column: 3 / 4;
      grid-row: 1 / 2;
    }
    body.is-expanded #view-account {
      grid-column: 3 / 4;
      grid-row: 2 / 3;
    }
  }
  @media (min-width: 1080px) and (max-height: 760px) {
    body.is-expanded .main {
      overflow-y: auto;
    }
  }
  body.is-expanded .hero-view,
  body.is-expanded .sub-view {
    display: flex !important;
    background: var(--card-2);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 22px 24px;
    gap: 14px;
    box-shadow: 0 12px 32px rgba(0,0,0,0.16);
    min-height: 0;
  }
  body.is-expanded .hero-view {
    justify-content: space-between;
    padding: 26px;
    gap: 20px;
    background: linear-gradient(160deg, var(--card-2) 0%, var(--card) 100%);
  }
  body.is-expanded .hero-view.is-on {
    border-color: var(--accent-border);
    box-shadow: 0 16px 40px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04);
  }
  body.is-expanded .hero-top {
    flex: 0 0 auto;
    align-items: center;
    gap: 20px;
    padding-top: 6px;
  }
  body.is-expanded .flag-wrap {
    width: 56px;
    height: 38px;
    border-radius: 8px;
    margin-bottom: 16px;
  }
  body.is-expanded .loc-trigger {
    font-size: 25px;
    cursor: default;
    padding: 0;
    margin: 0;
  }
  body.is-expanded .shell[dir="rtl"] .loc-trigger { font-size: 23px; }
  body.is-expanded .loc-trigger:hover { background: transparent; }
  body.is-expanded .loc-chevron { display: none; }
  body.is-expanded .status-line { font-size: 13.5px; margin-top: 10px; gap: 8px; }
  body.is-expanded .power-switch {
    width: 108px;
    height: 58px;
  }
  body.is-expanded .power-knob {
    top: 5px;
    left: 5px;
    width: 46px;
    height: 46px;
  }
  body.is-expanded .power-switch.is-connecting .power-knob { transform: translateX(25px); }
  body.is-expanded .power-switch.is-on .power-knob { transform: translateX(50px); }
  body.is-expanded .hero-tel-grid { display: grid; }
  body.is-expanded .sub-head {
    height: auto;
    padding-bottom: 12px;
    margin-bottom: 4px;
    border-bottom: 1px solid var(--border);
  }
  body.is-expanded .sub-title { font-size: 15.5px; }
  body.is-expanded .loc-search-wrap { display: block; margin-bottom: 8px; }
  body.is-expanded .scroll-list { gap: 6px; }
  body.is-expanded .loc-item { padding: 10px 13px; font-size: 13px; gap: 14px; }
  body.is-expanded .rows-stack {
    background: transparent;
    border: none;
    padding: 0;
    gap: 2px;
    justify-content: flex-start;
  }
  body.is-expanded .setting-row {
    padding: 13px 2px;
    gap: 16px;
  }
  body.is-expanded .field-hint.trunc {
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
  }
  body.is-expanded #view-account {
    gap: 14px;
    overflow-y: auto;
  }
  body.is-expanded #view-account .field-group {
    background: var(--card);
    padding: 16px 18px;
    gap: 14px;
  }
  body.is-expanded .toast { bottom: 24px; }
</style>
</head>
<body class="${isPreview ? "preview-mode" : ""}">
  <div class="shell" id="app">
    <header class="topbar">
      <button class="brand" id="brandHome" type="button" title="Home">
        <svg class="brand-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="22" height="22" rx="6" fill="#0d111a" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.2"/>
          <path d="M13.5 4.5L7 13h4.6l-1.1 6.5L17 11h-4.6l1.1-6.5z" fill="url(#boltGrad)"/>
          <defs>
            <linearGradient id="boltGrad" x1="7" y1="4.5" x2="17" y2="19.5" gradientUnits="userSpaceOnUse">
              <stop stop-color="#38bdf8"/>
              <stop offset="1" stop-color="#6366f1"/>
            </linearGradient>
          </defs>
        </svg>
        <span class="brand-title">
          <span class="brand-name">LEBGOON</span>
          <span class="brand-tag">VPN</span>
        </span>
      </button>
      <div class="top-right">
        <div class="top-status-chip" id="topStatusChip">
          <span class="chip-dot"></span>
          <span id="topStatusChipText">Disconnected</span>
        </div>
        <span class="top-status-dot" id="topStatusDot" aria-hidden="true"></span>
        <button class="top-home" id="topHomeBtn" type="button" aria-label="Back to home">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span data-i18n="backHome">Home</span>
        </button>
        <button class="icon-btn" id="expandBtn" type="button" title="Toggle Fullscreen Dashboard" aria-label="Toggle Fullscreen Dashboard">
          <svg id="expandIcon" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    </header>

    <main class="main">
      <!-- HERO VIEW -->
      <section class="hero-view" id="view-hero">
        <div class="hero-top">
          <div class="loc-col">
            <div class="flag-wrap" id="heroFlag"></div>
            <div>
              <button class="loc-trigger" id="heroLocBtn" title="Choose location">
                <span class="loc-label" id="heroLocName">Fastest here</span>
                <svg class="loc-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
            </div>
            <div class="status-line" id="heroStatus">
              <span class="st-dot" aria-hidden="true"></span>
              <span class="st-state">disconnected</span>
            </div>
          </div>

          <button class="power-switch" id="powerBtn" role="switch" aria-checked="false" aria-label="Toggle VPN connection">
            <span class="power-sparks" aria-hidden="true">
              <span class="spark"></span><span class="spark"></span><span class="spark"></span><span class="spark"></span>
            </span>
            <span class="power-knob"></span>
          </button>
        </div>

        <div class="banner-msg" id="heroAlert">
          <span id="heroAlertText" class="trunc"></span>
          <button class="btn-sm" id="heroAlertAct" style="display:none">Account</button>
        </div>

        <div class="hero-tel-grid" id="heroTelGrid">
          <button type="button" class="tel-card" id="telCopyIpBtn" title="Copy IP address">
            <span class="tel-k" data-i18n="exitIpLabel">Exit IP</span>
            <span class="tel-v" id="telIp" style="direction:ltr;text-align:start">—</span>
          </button>
          <button type="button" class="tel-card" id="telCopyProxyBtn" title="Copy proxy address">
            <span class="tel-k" data-i18n="localProxy">Local Proxy</span>
            <span class="tel-v" id="telProxy" style="direction:ltr;text-align:start">127.0.0.1:1080</span>
          </button>
          <div class="tel-card">
            <span class="tel-k" data-i18n="routingMode">Routing Mode</span>
            <span class="tel-v sans" id="telMode">Local Proxy</span>
          </div>
          <div class="tel-card">
            <span class="tel-k" data-i18n="splitTunnel">Split Tunnel</span>
            <span class="tel-v sans" id="telSplit">All traffic via VPN</span>
          </div>
        </div>

        <div class="meta-row">
          <div class="ip-group">
            <button class="ip-btn" id="copyIpBtn" title="Copy IP address">
              <span>IP <span id="heroIp">—</span></span>
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="5" y="5" width="8" height="9" rx="1.5" stroke="currentColor" stroke-width="1.4"/>
                <path d="M3 10.5V3.5A1.5 1.5 0 0 1 4.5 2H10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
              </svg>
            </button>
            <button class="info-toggle" id="infoBtn" aria-expanded="false">
              <span>info</span>
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
                <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
          <div class="row-gap">
            <span class="mode-tag" id="heroModeBadge">Local Proxy</span>
            <button class="compact-expand-btn" id="heroExpandBtn" type="button" title="Fullscreen Dashboard" aria-label="Fullscreen Dashboard">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
        </div>

        <div class="info-popover" id="infoDrawer">
          <div class="info-kv"><span class="info-k" data-i18n="localProxy">Local Proxy</span><span class="info-v" id="infoProxy" style="direction:ltr;text-align:start">127.0.0.1:1080</span></div>
          <div class="info-kv"><span class="info-k" data-i18n="routingMode">Routing Mode</span><span class="info-v" id="infoMode">Local Proxy</span></div>
          <div class="info-kv"><span class="info-k" data-i18n="splitTunnel">Split Tunnel</span><span class="info-v" id="infoSplit">All traffic via VPN</span></div>
          <div class="info-kv"><span class="info-k" data-i18n="account">Account</span><span class="info-v" id="infoAccount">—</span></div>
        </div>
      </section>

      <!-- LOCATIONS VIEW -->
      <section class="sub-view" id="view-locations">
        <div class="sub-head">
          <span class="sub-title"><span data-i18n="locationsTitle">Locations</span> <span class="sub-meta" id="locSummary"></span></span>
          <div class="row-gap">
            <button class="icon-btn" id="probeBtn" type="button" title="Test server latency" aria-label="Probe servers">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button class="sub-home" data-home type="button" aria-label="Back to home">
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span data-i18n="backHome">Home</span>
            </button>
          </div>
        </div>
        <div class="loc-search-wrap">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="4.8" stroke="currentColor" stroke-width="1.5"/>
            <path d="M10.8 10.8L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
          <input class="inp loc-search-inp" id="locSearch" type="search" placeholder="Filter locations..." autocomplete="off" />
        </div>
        <div class="scroll-list" id="locList"></div>
      </section>

      <!-- SETTINGS VIEW -->
      <section class="sub-view" id="view-settings">
        <div class="sub-head">
          <span class="sub-title" data-i18n="settingsTitle">Settings</span>
          <button class="sub-home" data-home type="button" aria-label="Back to home">
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span data-i18n="backHome">Home</span>
          </button>
        </div>

        <div class="rows-stack">
          <div class="setting-row">
            <div class="minw0">
              <div class="field-label" data-i18n="setTunTitle">System-wide VPN (TUN)</div>
              <div class="field-hint trunc" data-i18n="setTunHint">Route all apps through VPN</div>
            </div>
            <button class="mini-switch" id="setGlobalSwitch" role="switch"><span class="mini-knob"></span></button>
          </div>

          <div class="setting-row">
            <div class="minw0">
              <div class="field-label" data-i18n="setSplitTitle">Bypass Local Sites</div>
              <div class="field-hint trunc" data-i18n="setSplitHint">Direct access to local domains</div>
            </div>
            <button class="mini-switch" id="setSplitSwitch" role="switch"><span class="mini-knob"></span></button>
          </div>

          <div class="setting-row">
            <div class="minw0">
              <div class="field-label" data-i18n="setShieldTitle">Ad & Malware Shield</div>
              <div class="field-hint trunc" data-i18n="setShieldHint">Block ads, trackers & malware</div>
            </div>
            <button class="mini-switch" id="setShieldSwitch" role="switch"><span class="mini-knob"></span></button>
          </div>

          <div class="setting-row">
            <div class="minw0">
              <div class="field-label" data-i18n="setLangTitle">Language</div>
            </div>
            <div class="seg" id="langSeg">
              <button data-lang="en" class="active">English</button>
              <button data-lang="fa">فارسی</button>
            </div>
          </div>

          <div class="setting-row">
            <div class="minw0">
              <div class="field-label" data-i18n="setThemeTitle">Theme</div>
            </div>
            <button class="theme-btn" id="themePickerBtn" type="button" aria-expanded="false">
              <span class="theme-btn-left">
                <span class="theme-dot" id="themeBtnDot"></span>
                <span id="themeBtnLabel">Midnight</span>
              </span>
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      </section>

      <!-- ACCOUNT VIEW -->
      <section class="sub-view" id="view-account">
        <div class="sub-head">
          <span class="sub-title" data-i18n="accountTitle">Account</span>
          <button class="sub-home" data-home type="button" aria-label="Back to home">
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span data-i18n="backHome">Home</span>
          </button>
        </div>

        <div class="field-group">
          <div class="row-between acct-row">
            <div class="minw0">
              <div class="field-label trunc" id="acctEmail">Guest</div>
              <div class="field-hint trunc" id="acctSource">Sign in to Mozilla for full quota</div>
            </div>
            <button class="btn-sm primary" id="acctActionBtn">Sign in</button>
          </div>
          <div class="quota-bar"><div class="quota-fill" id="acctQuotaBar" style="width:0%"></div></div>
          <div class="field-hint" id="acctQuotaText">Quota unavailable</div>
        </div>

        <div class="field-group">
          <div class="row-between">
            <div class="minw0">
              <div class="field-label"><span data-i18n="appVerTitle">Version</span> <span id="verLabel" style="color:var(--muted);font-weight:500;">v2.1.3</span></div>
              <div class="field-hint trunc" id="updStatus">Up to date</div>
            </div>
            <div class="row-gap">
              <button class="btn-sm" id="checkUpdBtn" data-i18n="checkBtn">Check</button>
              <button class="btn-sm primary" id="doUpdBtn" style="display:none" data-i18n="updateBtn">Update</button>
            </div>
          </div>
        </div>
      </section>
    </main>

    <nav class="bottom-tabs" aria-label="Primary sections">
      <button class="tab-btn" type="button" data-tab="locations">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" stroke="currentColor" stroke-width="1.65"/>
          <path d="M3.8 9.2h16.4M3.8 14.8h16.4M12 3.2a13 13 0 0 0 0 17.6M12 3.2a13 13 0 0 1 0 17.6" stroke="currentColor" stroke-width="1.5"/>
        </svg>
        <span data-i18n="tabLocations">locations</span>
      </button>
      <button class="tab-btn" type="button" data-tab="settings">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 7.5H5.8M13.2 7.5H20M4 16.5H10.8M18.2 16.5H20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="9.5" cy="7.5" r="2.2" stroke="currentColor" stroke-width="1.75"/>
          <circle cx="14.5" cy="16.5" r="2.2" stroke="currentColor" stroke-width="1.75"/>
        </svg>
        <span data-i18n="tabSettings">settings</span>
      </button>
      <button class="tab-btn" type="button" data-tab="account">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" stroke-width="1.75"/>
          <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
        </svg>
        <span data-i18n="tabAccount">account</span>
      </button>
    </nav>
    <div class="theme-menu" id="themeMenu" role="listbox" aria-label="Theme"></div>
  </div>

  <div class="toast" id="toast"></div>

  <div class="modal-backdrop" id="pwModal">
    <div class="modal-card">
      <div class="field-label" id="pwTitle">Administrator Password</div>
      <div class="field-hint" id="pwHint">Global TUN needs elevated privileges once to set up routing.</div>
      <input class="inp" id="pwInput" type="password" placeholder="Password" />
      <div class="row-between">
        <button class="btn-sm" id="pwCancel">Cancel</button>
        <button class="btn-sm primary" id="pwSubmit">Continue</button>
      </div>
    </div>
  </div>

  <div class="modal-backdrop" id="authModal">
    <div class="modal-card auth-modal-card">
      <div class="row-between">
        <div class="field-label" data-i18n="authModalTitle">Connect without Firefox</div>
        <button class="btn-sm" id="authCloseBtn" data-i18n="cancel">Cancel</button>
      </div>
      <div class="field-hint" data-i18n="authModalHint">Paste your Mozilla sessionToken or VPN access JWT directly, or pair another device.</div>
      <div class="row-gap">
        <input class="inp" id="authTokenInput" type="password" placeholder="64-hex sessionToken or eyJ..." style="direction:ltr;text-align:start" />
        <button class="btn-sm primary" id="authTokenBtn" data-i18n="activateBtn">Activate</button>
      </div>
      <div class="auth-pair-box" id="authPairBox">
        <div class="field-hint" data-i18n="pairPrompt">Enter this code in LEBGOON VPN on your other device:</div>
        <div class="auth-pair-code" id="authPairCode">—</div>
        <div class="field-hint" id="authPairHost"></div>
      </div>
      <div class="auth-divider"><span data-i18n="otherWays">or</span></div>
      <div class="auth-btn-grid">
        <button class="btn-sm" id="authPairBtn" data-i18n="pairDeviceBtn">Pair Device</button>
        <button class="btn-sm" id="authFirefoxBtn" data-i18n="detectFfBtn">Read Firefox Profile</button>
      </div>
      <button class="btn-sm" id="authWindowBtn" data-i18n="openWindowBtn">Open Sign-in Window</button>
    </div>
  </div>

<script>
(() => {
  const TOKEN = ${safeToken};
  const PREVIEW = ${isPreview ? "true" : "false"};
  const APP_VERSION = ${safeVersion};

  const THEMES = [
    { id: "dark", en: "Sakura Night", fa: "شب ساکورا", dot: "#f43f7e" },
    { id: "light", en: "Sakura Blush", fa: "شکوفه روشن", dot: "#fff5f9" },
    { id: "ocean", en: "Ocean", fa: "اقیانوس", dot: "#06b6d4" },
    { id: "emerald", en: "Forest", fa: "جنگلی", dot: "#10b981" },
    { id: "amethyst", en: "Velvet Rose", fa: "رز مخملی", dot: "#e11d48" },
    { id: "sunset", en: "Strawberry", fa: "توت‌فرنگی", dot: "#fb7185" },
  ];
  const VALID_THEMES = new Set(THEMES.map((t) => t.id));

  const savedLang = (() => { try { return localStorage.getItem("lebgoon_lang"); } catch { return null; } })();
  const savedTheme = (() => { try { return localStorage.getItem("lebgoon_theme"); } catch { return null; } })();

  const state = {
    tab: "hero",
    infoOpen: false,
    themeOpen: false,
    expanded: false,
    locFilter: "",
    pwMode: "global",
    menuLang: null,
    lockAppearanceUntil: 0,
    lang: savedLang === "fa" ? "fa" : "en",
    theme: VALID_THEMES.has(savedTheme) ? savedTheme : "dark",
    data: null,
  };

  const I18N = {
    en: {
      tabLocations: "locations",
      tabSettings: "settings",
      tabAccount: "account",
      backHome: "Home",
      infoBtn: "info",
      exitIpLabel: "Exit IP",
      localProxy: "Local Proxy",
      routingMode: "Routing Mode",
      splitTunnel: "Split Tunnel",
      account: "Account",
      modeGlobal: "Global TUN",
      modeProxy: "Local Proxy",
      allViaVpn: "All traffic via VPN",
      irDirect: "Iranian sites direct",
      locationsTitle: "Locations",
      filterLocPlaceholder: "Filter locations...",
      settingsTitle: "Settings",
      accountTitle: "Account",
      setTunTitle: "System-wide VPN (TUN)",
      setTunHint: "Route all apps through VPN",
      setSplitTitle: "Bypass Local Sites",
      setSplitHint: "Direct access to local domains",
      setShieldTitle: "Ad & Malware Shield",
      setShieldHint: "Block ads, trackers & malware",
      setLangTitle: "Language",
      setThemeTitle: "Theme",
      signIn: "Sign in",
      signOut: "Sign out",
      signingIn: "Signing in…",
      checkBtn: "Check",
      checkingBtn: "Checking…",
      updateBtn: "Update",
      appVerTitle: "Version",
      upToDate: "Up to date",
      guest: "Guest",
      guestHint: "Sign in to Mozilla for full quota",
      quotaUnavail: "Usage loads after connecting",
      connected: "connected",
      connecting: "connecting",
      disconnected: "disconnected",
      failed: "failed",
      handshaking: "handshaking…",
      fastest: "Fastest here",
      probing: "(probing…)",
      reachable: "reachable",
      noMatch: "No matching locations",
      blocked: "blocked",
      pro: "pro",
      ok: "ok",
      notConnectedYet: "Not connected yet",
      copied: "Copied ",
      saved: "Saved",
      signedIn: "Signed in",
      signedOut: "Signed out",
      probed: "Probed locations",
      pwTitle: "Administrator Password",
      pwHint: "Global TUN needs elevated privileges once to set up routing.",
      pwUpdTitle: "Update Password",
      pwUpdHint: "System-wide update needs your sudo password once to install the new version.",
      pwPlaceholder: "Password",
      cancel: "Cancel",
      cont: "Continue",
      previewClosed: "Closed (Preview)",
      downloadingUpd: "Downloading update from GitHub…",
      updatedRestart: "Updated! Restarting…",
      authModalTitle: "Connect without Firefox",
      authModalHint: "Paste a 64-char Mozilla sessionToken or VPN access token directly, or pair another device.",
      activateBtn: "Activate",
      pairPrompt: "Enter this code in LEBGOON VPN on your other device:",
      otherWays: "or",
      pairDeviceBtn: "Pair Device",
      detectFfBtn: "Read Firefox Profile",
      openWindowBtn: "Open Sign-in Window",
      fsEnter: "Fullscreen Dashboard",
      fsExit: "Compact Mode",
    },
    fa: {
      tabLocations: "موقعیت‌ها",
      tabSettings: "تنظیمات",
      tabAccount: "حساب",
      backHome: "خانه",
      infoBtn: "اطلاعات",
      exitIpLabel: "آی‌پی خروجی",
      localProxy: "پروکسی محلی",
      routingMode: "حالت مسیریابی",
      splitTunnel: "تونل تفکیکی",
      account: "حساب کاربری",
      modeGlobal: "تونل سراسری",
      modeProxy: "پروکسی محلی",
      allViaVpn: "همه ترافیک از VPN",
      irDirect: "سایت‌های ایرانی مستقیم",
      locationsTitle: "موقعیت‌ها",
      filterLocPlaceholder: "جستجوی کشور...",
      settingsTitle: "تنظیمات",
      accountTitle: "حساب کاربری",
      setTunTitle: "VPN سراسری (TUN)",
      setTunHint: "عبور کل ترافیک سیستم از VPN",
      setSplitTitle: "دور زدن سایت‌های داخلی",
      setSplitHint: "دسترسی مستقیم به دامنه‌های داخلی",
      setShieldTitle: "سپر تبلیغ و بدافزار",
      setShieldHint: "مسدودسازی تبلیغات و ردیاب‌ها",
      setLangTitle: "زبان برنامه",
      setThemeTitle: "تم ظاهری",
      signIn: "ورود",
      signOut: "خروج",
      signingIn: "در حال ورود…",
      checkBtn: "بررسی",
      checkingBtn: "در حال بررسی…",
      updateBtn: "به‌روزرسانی",
      appVerTitle: "نسخه برنامه",
      upToDate: "به‌روز است",
      guest: "کاربر مهمان",
      guestHint: "برای حجم کامل وارد حساب Mozilla شوید",
      quotaUnavail: "حجم مصرفی پس از اتصال نمایش داده می‌شود",
      connected: "متصل",
      connecting: "در حال اتصال",
      disconnected: "قطع شده",
      failed: "ناموفق",
      handshaking: "در حال برقراری ارتباط…",
      fastest: "سریع‌ترین سرور",
      probing: "(در حال بررسی…)",
      reachable: "در دسترس",
      noMatch: "موردی یافت نشد",
      blocked: "مسدود",
      pro: "حرفه‌ای",
      ok: "آماده",
      notConnectedYet: "هنوز متصل نشده‌اید",
      copied: "کپی شد: ",
      saved: "ذخیره شد",
      signedIn: "وارد شدید",
      signedOut: "خارج شدید",
      probed: "سرورها بررسی شدند",
      pwTitle: "رمز مدیر سیستم",
      pwHint: "حالت سراسری TUN برای تنظیم مسیرها یک‌بار دسترسی مدیر نیاز دارد.",
      pwUpdTitle: "رمز مدیر برای به‌روزرسانی",
      pwUpdHint: "نصب نسخه جدید برای جایگزینی فایل‌های سیستم نیاز به رمز sudo دارد.",
      pwPlaceholder: "رمز عبور",
      cancel: "انصراف",
      cont: "ادامه",
      previewClosed: "بسته شد (پیش‌نمایش)",
      downloadingUpd: "در حال دریافت نسخه جدید از GitHub…",
      updatedRestart: "به‌روزرسانی شد! در حال راه‌اندازی مجدد…",
      authModalTitle: "اتصال بدون باز کردن فایرفاکس",
      authModalHint: "توکن ۶۴ کاراکتری sessionToken یا توکن دسترسی VPN را مستقیماً وارد کنید یا با دستگاه دیگر متصل شوید.",
      activateBtn: "فعالسازی",
      pairPrompt: "این کد را در برنامه LEBGOON VPN در دستگاه دیگر وارد کنید:",
      otherWays: "یا",
      pairDeviceBtn: "اتصال از دستگاه دیگر",
      detectFfBtn: "خواندن پروفایل فایرفاکس",
      openWindowBtn: "باز کردن پنجره ورود",
      fsEnter: "نمای تمام‌صفحه",
      fsExit: "نمای فشرده",
    },
  };

  const FA_COUNTRIES = {
    FASTEST: "سریع‌ترین سرور",
    HUB: "هاب بارمان",
    RELAY: "رله گوگل",
    NL: "هلند",
    NO: "نروژ",
    DE: "آلمان",
    GB: "بریتانیا",
    UK: "بریتانیا",
    US: "آمریکا",
    SE: "سوئد",
    CH: "سوئیس",
    FR: "فرانسه",
    CA: "کانادا",
    JP: "ژاپن",
    AU: "استرالیا",
    NZ: "نیوزیلند",
    BR: "برزیل",
    ES: "اسپانیا",
    IT: "ایتالیا",
    AT: "اتریش",
    BE: "بلژیک",
    FI: "فنلاند",
    DK: "دانمارک",
    PL: "لهستان",
    SG: "سنگاپور",
    IE: "ایرلند",
    RO: "رومانی",
    HU: "مجارستان",
    BG: "بلغارستان",
    PT: "پرتغال",
    CZ: "جمهوری چک",
    MX: "مکزیک",
    AR: "آرژانتین",
    ZA: "آفریقای جنوبی",
    HK: "هنگ‌کنگ",
    CL: "شیلی",
    CO: "کلمبیا",
    PE: "پرو",
    GH: "غنا",
    KR: "کره جنوبی",
    MY: "مالزی",
    PH: "فیلیپین",
    TH: "تایلند",
    TW: "تایوان",
    TR: "ترکیه",
    AE: "امارات",
    IN: "هند",
    UA: "اوکراین",
    GR: "یونان",
    RU: "روسیه",
    EE: "استونی",
    LV: "لتونی",
    LT: "لیتوانی",
    LU: "لوکزامبورگ",
    IS: "ایسلند",
    SK: "اسلواکی",
    SI: "اسلوونی",
    HR: "کرواسی",
    RS: "صربستان",
    ID: "اندونزی",
    VN: "ویتنام",
    IL: "اسرائیل",
    SA: "عربستان",
    QA: "قطر",
    GE: "گرجستان",
    AM: "ارمنستان",
    AZ: "آذربایجان",
    CN: "چین",
    EG: "مصر",
    NG: "نیجریه",
    KE: "کنیا",
    MA: "مراکش",
    PK: "پاکستان",
    KZ: "قزاقستان",
    CY: "قبرس",
    MT: "مالت",
    MC: "موناکو",
  };

  function tr(key) {
    return (I18N[state.lang] || I18N.en)[key] || I18N.en[key] || key;
  }

  function locLabel(code, fallback) {
    const raw = String(code || "").trim().toUpperCase();
    const k = raw === "UK" ? "GB" : (raw === "NEAREST" || raw === "REC" ? "HUB" : raw);
    if (state.lang === "fa" && FA_COUNTRIES[k]) {
      return FA_COUNTRIES[k];
    }
    return k === "FASTEST" ? tr("fastest") : fallback;
  }

  function isExpandedView() {
    if (document.fullscreenElement) return true;
    if (state.expanded) return true;
    if (!PREVIEW && window.innerWidth >= 720 && window.innerHeight >= 480) return true;
    return false;
  }

  function positionThemeMenu() {
    const menu = $("themeMenu");
    const btn = $("themePickerBtn");
    const shell = $("app");
    if (!menu || !btn || !shell || !menu.classList.contains("open")) return;
    const sr = shell.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const mw = menu.offsetWidth || 268;
    const mh = menu.offsetHeight || 132;
    const gap = 8;
    let left = state.lang === "fa" ? (br.left - sr.left) : (br.right - sr.left - mw);
    left = Math.max(12, Math.min(left, sr.width - mw - 12));
    let top = br.bottom - sr.top + gap;
    if (top + mh > sr.height - 12) {
      top = Math.max(12, br.top - sr.top - mh - gap);
    }
    menu.style.left = Math.round(left) + "px";
    menu.style.right = "auto";
    menu.style.top = Math.round(top) + "px";
    menu.style.bottom = "auto";
  }

  function syncViewportMode() {
    const exp = isExpandedView();
    document.body.classList.toggle("is-expanded", exp);
    const btn = $("expandBtn");
    const ico = $("expandIcon");
    if (btn) btn.title = tr(exp ? "fsExit" : "fsEnter");
    if (ico) {
      ico.innerHTML = exp
        ? '<path d="M5 2v3H2M11 2v3h3M5 14v-3H2M11 14v-3h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    const menu = $("themeMenu");
    if (menu) {
      const open = Boolean(state.themeOpen && (exp || state.tab === "settings"));
      menu.classList.toggle("open", open);
      if (open) positionThemeMenu();
    }
  }

  function applyAppearance() {
    const isFa = state.lang === "fa";
    const themeId = VALID_THEMES.has(state.theme) ? state.theme : "dark";
    const themeObj = THEMES.find((t) => t.id === themeId) || THEMES[0];

    document.documentElement.lang = isFa ? "fa" : "en";
    document.documentElement.setAttribute("data-theme", themeId);
    document.body.setAttribute("data-theme", themeId);
    $("app").setAttribute("dir", isFa ? "rtl" : "ltr");

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = tr(el.dataset.i18n);
    });
    const infoSpan = $("infoBtn")?.querySelector("span");
    if (infoSpan) infoSpan.textContent = tr("infoBtn");
    if ($("locSearch")) $("locSearch").placeholder = tr("filterLocPlaceholder");
    $("pwTitle").textContent = tr(state.pwMode === "update" ? "pwUpdTitle" : "pwTitle");
    $("pwHint").textContent = tr(state.pwMode === "update" ? "pwUpdHint" : "pwHint");
    $("pwInput").placeholder = tr("pwPlaceholder");
    $("pwCancel").textContent = tr("cancel");
    $("pwSubmit").textContent = tr("cont");

    document.querySelectorAll("#langSeg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === state.lang);
    });

    $("themeBtnDot").style.background = themeObj.dot;
    $("themeBtnLabel").textContent = isFa ? themeObj.fa : themeObj.en;
    $("themePickerBtn").setAttribute("aria-expanded", String(state.themeOpen));
    const menu = $("themeMenu");
    if (state.menuLang !== state.lang) {
      state.menuLang = state.lang;
      menu.innerHTML = THEMES.map((t) =>
        '<button type="button" class="theme-opt' + (t.id === themeId ? " active" : "") + '" data-theme="' + t.id + '">' +
          '<span class="theme-dot" style="background:' + t.dot + '"></span>' +
          '<span>' + esc(isFa ? t.fa : t.en) + '</span>' +
          '<svg class="theme-check" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>'
      ).join("");
    } else {
      menu.querySelectorAll(".theme-opt").forEach((el) => {
        el.classList.toggle("active", el.dataset.theme === themeId);
      });
    }
    syncViewportMode();
  }

  const $ = (id) => document.getElementById(id);
  let toastTimer = null;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function flagSvg(code) {
    let c = String(code || "").trim().toUpperCase();
    if (c === "UK") c = "GB";
    if (c === "NEAREST" || c === "REC") c = "HUB";
    const wrap = (inner) => '<svg viewBox="0 0 28 20" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">' + inner + '</svg>';
    if (c === "FASTEST") {
      return wrap('<rect width="28" height="20" fill="#0ea5e9"/><polygon points="10,0 28,0 28,20 2,20" fill="#10b981"/><path d="M8.5 5.5L13 10l-4.5 4.5M14.5 5.5L19 10l-4.5 4.5" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');
    }
    if (c === "HUB") {
      return wrap('<rect width="28" height="20" fill="#0f172a"/><circle cx="14" cy="10" r="6.8" fill="#1d4ed8" stroke="#38bdf8" stroke-width="1.2"/><ellipse cx="14" cy="10" rx="3.1" ry="6.6" fill="none" stroke="#bae6fd" stroke-width="1"/><path d="M7.5 10h13M8.5 6.8h11M8.5 13.2h11" stroke="#bae6fd" stroke-width="0.95" fill="none"/>');
    }
    if (c === "RELAY") {
      return wrap('<rect width="28" height="20" fill="#2e1065"/><circle cx="14" cy="10" r="5" fill="#a855f7"/>');
    }
    const H = {
      NL: ["#ae1c28","#ffffff","#21468b"],
      DE: ["#000000","#dd0000","#ffce00"],
      BG: ["#ffffff","#00966e","#d62612"],
      HU: ["#cd2a3e","#ffffff","#436f4d"],
      AT: ["#ed2939","#ffffff","#ed2939"],
      ES: ["#aa151b","#f1bf00","#aa151b"],
      RU: ["#ffffff","#0039a6","#d52b1e"],
      EE: ["#0072ce","#000000","#ffffff"],
      LT: ["#fdb913","#006a44","#c1272d"],
      LU: ["#ea141d","#ffffff","#51adcf"],
      AM: ["#d90012","#0033a0","#f2a800"],
      EG: ["#ce1126","#ffffff","#000000"],
      SK: ["#ffffff","#0b4ea2","#ee1c25"],
      SI: ["#ffffff","#005da4","#ed1c24"],
      HR: ["#ff0000","#ffffff","#171796"],
      RS: ["#c6363c","#0c4076","#ffffff"],
    };
    if (H[c]) {
      const [a,b,d] = H[c];
      return wrap('<rect width="28" height="6.8" fill="'+a+'"/><rect y="6.6" width="28" height="6.8" fill="'+b+'"/><rect y="13.2" width="28" height="6.8" fill="'+d+'"/>');
    }
    const V = {
      FR: ["#002395","#ffffff","#ed2939"],
      IT: ["#009246","#ffffff","#ce2b37"],
      BE: ["#000000","#fae042","#ed2939"],
      IE: ["#169b62","#ffffff","#ff883e"],
      RO: ["#002b7f","#fcd116","#ce1126"],
      PE: ["#d91023","#ffffff","#d91023"],
      NG: ["#008751","#ffffff","#008751"],
    };
    if (V[c]) {
      const [a,b,d] = V[c];
      return wrap('<rect width="9.5" height="20" fill="'+a+'"/><rect x="9.25" width="9.5" height="20" fill="'+b+'"/><rect x="18.5" width="9.5" height="20" fill="'+d+'"/>');
    }
    const B = {
      PL: ["#ffffff","#dc143c"],
      MC: ["#ce1126","#ffffff"],
      ID: ["#ce1126","#ffffff"],
      UA: ["#0057b7","#ffd700"],
    };
    if (B[c]) {
      const [a,b] = B[c];
      return wrap('<rect width="28" height="10" fill="'+a+'"/><rect y="10" width="28" height="10" fill="'+b+'"/>');
    }
    if (c === "SG") return wrap('<rect width="28" height="10" fill="#ef3340"/><rect y="10" width="28" height="10" fill="#ffffff"/><circle cx="7" cy="5" r="3" fill="#fff"/><circle cx="8.2" cy="5" r="2.5" fill="#ef3340"/><circle cx="9.6" cy="3.8" r="0.6" fill="#fff"/><circle cx="10.8" cy="5" r="0.6" fill="#fff"/><circle cx="9.6" cy="6.2" r="0.6" fill="#fff"/>');
    if (c === "LV") return wrap('<rect width="28" height="20" fill="#9e3039"/><rect y="8" width="28" height="4" fill="#fff"/>');
    if (c === "US") return wrap('<rect width="28" height="20" fill="#fff"/><g fill="#b22234"><rect y="0" width="28" height="2.8"/><rect y="5.6" width="28" height="2.8"/><rect y="11.2" width="28" height="2.8"/><rect y="16.8" width="28" height="3.2"/></g><rect width="12.5" height="11" fill="#3c3b6e"/><circle cx="3" cy="3" r="0.8" fill="#fff"/><circle cx="6.2" cy="3" r="0.8" fill="#fff"/><circle cx="9.4" cy="3" r="0.8" fill="#fff"/><circle cx="4.6" cy="5.5" r="0.8" fill="#fff"/><circle cx="7.8" cy="5.5" r="0.8" fill="#fff"/><circle cx="3" cy="8" r="0.8" fill="#fff"/><circle cx="6.2" cy="8" r="0.8" fill="#fff"/><circle cx="9.4" cy="8" r="0.8" fill="#fff"/>');
    if (c === "GB") return wrap('<rect width="28" height="20" fill="#012169"/><path d="M0 0l28 20M28 0L0 20" stroke="#fff" stroke-width="3.4"/><path d="M0 0l28 20M28 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M14 0v20M0 10h28" stroke="#fff" stroke-width="5.2"/><path d="M14 0v20M0 10h28" stroke="#c8102e" stroke-width="3"/>');
    if (c === "NO") return wrap('<rect width="28" height="20" fill="#ba0c2f"/><path d="M10 0v20M0 10h28" stroke="#fff" stroke-width="4.5"/><path d="M10 0v20M0 10h28" stroke="#00205b" stroke-width="2.3"/>');
    if (c === "SE") return wrap('<rect width="28" height="20" fill="#006aa7"/><path d="M10 0v20M0 10h28" stroke="#fecc00" stroke-width="3.6"/>');
    if (c === "FI") return wrap('<rect width="28" height="20" fill="#fff"/><path d="M10 0v20M0 10h28" stroke="#003580" stroke-width="4"/>');
    if (c === "DK") return wrap('<rect width="28" height="20" fill="#c60c30"/><path d="M10 0v20M0 10h28" stroke="#fff" stroke-width="3.2"/>');
    if (c === "IS") return wrap('<rect width="28" height="20" fill="#02529c"/><path d="M10 0v20M0 10h28" stroke="#fff" stroke-width="4.4"/><path d="M10 0v20M0 10h28" stroke="#dc1e35" stroke-width="2.2"/>');
    if (c === "CH") return wrap('<rect width="28" height="20" fill="#d52b1e"/><path d="M14 4v12M8 10h12" stroke="#fff" stroke-width="3.5"/>');
    if (c === "JP") return wrap('<rect width="28" height="20" fill="#fff"/><circle cx="14" cy="10" r="5.5" fill="#bc002d"/>');
    if (c === "CA") return wrap('<rect width="28" height="20" fill="#fff"/><rect width="7" height="20" fill="#ff0000"/><rect x="21" width="7" height="20" fill="#ff0000"/><polygon points="14,4.5 15.2,8 18,7.3 16.5,10 18.2,11.8 15,12 14.5,15.5 13.5,15.5 13,12 9.8,11.8 11.5,10 10,7.3 12.8,8" fill="#ff0000"/>');
    if (c === "AU") return wrap('<rect width="28" height="20" fill="#00008b"/><rect width="13" height="9" fill="#012169"/><path d="M0 0l13 9M13 0L0 9" stroke="#fff" stroke-width="1.6"/><path d="M6.5 0v9M0 4.5h13" stroke="#fff" stroke-width="2.4"/><path d="M6.5 0v9M0 4.5h13" stroke="#c8102e" stroke-width="1.2"/><circle cx="6.5" cy="14.2" r="2.2" fill="#fff"/><circle cx="20.5" cy="4.2" r="1" fill="#fff"/><circle cx="17.8" cy="8.5" r="1" fill="#fff"/><circle cx="23.5" cy="7.8" r="1" fill="#fff"/><circle cx="20.5" cy="15.5" r="1.1" fill="#fff"/><circle cx="22.8" cy="11.6" r="0.7" fill="#fff"/>');
    if (c === "NZ") return wrap('<rect width="28" height="20" fill="#00247d"/><rect width="13" height="9" fill="#012169"/><path d="M0 0l13 9M13 0L0 9" stroke="#fff" stroke-width="1.6"/><path d="M6.5 0v9M0 4.5h13" stroke="#fff" stroke-width="2.4"/><path d="M6.5 0v9M0 4.5h13" stroke="#c8102e" stroke-width="1.2"/><circle cx="21" cy="4.2" r="1.5" fill="#cc142b" stroke="#fff" stroke-width="0.65"/><circle cx="17.6" cy="8.8" r="1.4" fill="#cc142b" stroke="#fff" stroke-width="0.6"/><circle cx="24.2" cy="8.2" r="1.35" fill="#cc142b" stroke="#fff" stroke-width="0.6"/><circle cx="21" cy="15.2" r="1.6" fill="#cc142b" stroke="#fff" stroke-width="0.65"/>');
    if (c === "HK") return wrap('<rect width="28" height="20" fill="#de2910"/><g transform="translate(14 10)" fill="#fff"><ellipse cx="0" cy="-4.2" rx="1.7" ry="3.2" transform="rotate(0)"/><ellipse cx="0" cy="-4.2" rx="1.7" ry="3.2" transform="rotate(72)"/><ellipse cx="0" cy="-4.2" rx="1.7" ry="3.2" transform="rotate(144)"/><ellipse cx="0" cy="-4.2" rx="1.7" ry="3.2" transform="rotate(216)"/><ellipse cx="0" cy="-4.2" rx="1.7" ry="3.2" transform="rotate(288)"/><circle r="1.2" fill="#de2910"/></g>');
    if (c === "BR") return wrap('<rect width="28" height="20" fill="#009c3b"/><polygon points="14,2 25,10 14,18 3,10" fill="#ffdf00"/><circle cx="14" cy="10" r="4" fill="#002776"/>');
    if (c === "AR") return wrap('<rect width="28" height="6.8" fill="#74acdf"/><rect y="6.6" width="28" height="6.8" fill="#fff"/><rect y="13.2" width="28" height="6.8" fill="#74acdf"/><circle cx="14" cy="10" r="2.2" fill="#f6b40e"/>');
    if (c === "CL") return wrap('<rect width="28" height="10" fill="#fff"/><rect y="10" width="28" height="10" fill="#d52b1e"/><rect width="10" height="10" fill="#0039a6"/><polygon points="5,2.3 5.8,4.5 8.1,4.5 6.2,5.8 6.9,8 5,6.6 3.1,8 3.8,5.8 1.9,4.5 4.2,4.5" fill="#fff"/>');
    if (c === "CO") return wrap('<rect width="28" height="10" fill="#fcd116"/><rect y="10" width="28" height="5" fill="#003893"/><rect y="15" width="28" height="5" fill="#ce1126"/>');
    if (c === "GH") return wrap('<rect width="28" height="6.8" fill="#ce1126"/><rect y="6.6" width="28" height="6.8" fill="#fcd116"/><rect y="13.2" width="28" height="6.8" fill="#006b3f"/><polygon points="14,7.1 14.8,9.2 17,9.2 15.2,10.5 15.9,12.7 14,11.4 12.1,12.7 12.8,10.5 11,9.2 13.2,9.2" fill="#000"/>');
    if (c === "KR") return wrap('<rect width="28" height="20" fill="#fff"/><path d="M14 5.5a4.5 4.5 0 0 1 0 9a2.25 2.25 0 0 1 0-4.5a2.25 2.25 0 0 0 0-4.5z" fill="#cd2e3a"/><path d="M14 14.5a4.5 4.5 0 0 1 0-9a2.25 2.25 0 0 1 0 4.5a2.25 2.25 0 0 0 0 4.5z" fill="#0047a0"/><g stroke="#000" stroke-width="1.3"><path d="M5 4l3-2M6 5.5l3-2M20 2l3 2M19 3.5l3 2M5 16l3 2M6 14.5l3 2M20 18l3-2M19 16.5l3-2"/></g>');
    if (c === "MX") return wrap('<rect width="9.5" height="20" fill="#006847"/><rect x="9.25" width="9.5" height="20" fill="#fff"/><rect x="18.5" width="9.5" height="20" fill="#ce1126"/><circle cx="14" cy="10" r="2.2" fill="#8b5a2b"/><circle cx="14" cy="10.7" r="1.2" fill="#166534"/>');
    if (c === "MY") return wrap('<rect width="28" height="20" fill="#fff"/><g fill="#cc0001"><rect y="0" width="28" height="2.6"/><rect y="5.2" width="28" height="2.6"/><rect y="10.4" width="28" height="2.6"/><rect y="15.6" width="28" height="2.6"/></g><rect width="13.5" height="10.8" fill="#010066"/><circle cx="6" cy="5.4" r="2.9" fill="#fc0"/><circle cx="7" cy="5.4" r="2.4" fill="#010066"/><circle cx="8.8" cy="5.4" r="1.4" fill="#fc0"/>');
    if (c === "PH") return wrap('<rect width="28" height="10" fill="#0038a8"/><rect y="10" width="28" height="10" fill="#ce1126"/><polygon points="0,0 13,10 0,20" fill="#fff"/><circle cx="4.8" cy="10" r="2.1" fill="#fcd116"/><circle cx="2" cy="3.8" r="0.8" fill="#fcd116"/><circle cx="2" cy="16.2" r="0.8" fill="#fcd116"/><circle cx="9.6" cy="10" r="0.8" fill="#fcd116"/>');
    if (c === "PT") return wrap('<rect width="11" height="20" fill="#006600"/><rect x="11" width="17" height="20" fill="#ff0000"/><circle cx="11" cy="10" r="3.4" fill="#ff0"/><circle cx="11" cy="10" r="2" fill="#d52b1e"/>');
    if (c === "TH") return wrap('<rect width="28" height="20" fill="#a51931"/><rect y="3.3" width="28" height="13.4" fill="#fff"/><rect y="6.6" width="28" height="6.8" fill="#2d2a4a"/>');
    if (c === "ZA") return wrap('<rect width="28" height="10" fill="#e03c31"/><rect y="10" width="28" height="10" fill="#001489"/><path d="M0 0l13 10L0 20" fill="#007749" stroke="#fff" stroke-width="2.2"/><rect x="11" y="7.8" width="17" height="4.4" fill="#007749"/><path d="M12 7.4h16M12 12.6h16" stroke="#fff" stroke-width="1"/><polygon points="0,2.6 9,10 0,17.4" fill="#000" stroke="#ffb81c" stroke-width="1.2"/>');
    if (c === "CZ") return wrap('<rect width="28" height="10" fill="#fff"/><rect y="10" width="28" height="10" fill="#d7141a"/><polygon points="0,0 13,10 0,20" fill="#11457e"/>');
    if (c === "TR") return wrap('<rect width="28" height="20" fill="#e30a17"/><circle cx="11.5" cy="10" r="4.5" fill="#fff"/><circle cx="12.8" cy="10" r="3.6" fill="#e30a17"/><circle cx="17.4" cy="10" r="1.4" fill="#fff"/>');
    if (c === "AE") return wrap('<rect x="7" width="21" height="6.8" fill="#00732f"/><rect x="7" y="6.6" width="21" height="6.8" fill="#fff"/><rect x="7" y="13.2" width="21" height="6.8" fill="#000"/><rect width="7.5" height="20" fill="#ff0000"/>');
    if (c === "IN") return wrap('<rect width="28" height="6.8" fill="#ff9933"/><rect y="6.6" width="28" height="6.8" fill="#fff"/><rect y="13.2" width="28" height="6.8" fill="#138808"/><circle cx="14" cy="10" r="2.3" fill="none" stroke="#000080" stroke-width="1"/>');
    if (c === "GR") return wrap('<rect width="28" height="20" fill="#0d5eaf"/><g fill="#fff"><rect y="2.2" width="28" height="2.2"/><rect y="6.6" width="28" height="2.2"/><rect y="11" width="28" height="2.2"/><rect y="15.4" width="28" height="2.2"/></g><rect width="11" height="11" fill="#0d5eaf"/><rect x="4.4" width="2.2" height="11" fill="#fff"/><rect y="4.4" width="11" height="2.2" fill="#fff"/>');
    if (c === "TW") return wrap('<rect width="28" height="20" fill="#fe0000"/><rect width="13" height="10" fill="#000095"/><circle cx="6.5" cy="5" r="2.6" fill="#fff"/>');
    if (c === "CN") return wrap('<rect width="28" height="20" fill="#de2910"/><polygon points="5.5,3 6.2,5.1 8.4,5.1 6.6,6.4 7.3,8.5 5.5,7.2 3.7,8.5 4.4,6.4 2.6,5.1 4.8,5.1" fill="#ffde00"/><circle cx="10.2" cy="2.8" r="0.7" fill="#ffde00"/><circle cx="11.5" cy="4.6" r="0.7" fill="#ffde00"/><circle cx="11.5" cy="6.8" r="0.7" fill="#ffde00"/><circle cx="10.2" cy="8.5" r="0.7" fill="#ffde00"/>');
    if (c === "VN") return wrap('<rect width="28" height="20" fill="#da251d"/><polygon points="14,4.5 15.3,8.5 19.5,8.5 16.1,11 17.4,15 14,12.5 10.6,15 11.9,11 8.5,8.5 12.7,8.5" fill="#ffff00"/>');
    if (c === "IL") return wrap('<rect width="28" height="20" fill="#fff"/><rect y="2.2" width="28" height="2.5" fill="#0038b8"/><rect y="15.3" width="28" height="2.5" fill="#0038b8"/><polygon points="14,6 17.4,12 10.6,12" fill="none" stroke="#0038b8" stroke-width="1"/><polygon points="14,14 17.4,8 10.6,8" fill="none" stroke="#0038b8" stroke-width="1"/>');
    if (c === "SA") return wrap('<rect width="28" height="20" fill="#006c35"/><path d="M8 9h12M9 12.8h10" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>');
    if (c === "QA") return wrap('<rect width="28" height="20" fill="#8d1b3d"/><polygon points="0,0 8.5,0 10.5,2 8.5,4 10.5,6 8.5,8 10.5,10 8.5,12 10.5,14 8.5,16 10.5,18 8.5,20 0,20" fill="#fff"/>');
    if (c === "PK") return wrap('<rect width="28" height="20" fill="#01411c"/><rect width="7" height="20" fill="#fff"/><circle cx="17.5" cy="10" r="4.5" fill="#fff"/><circle cx="19" cy="8.8" r="3.8" fill="#01411c"/><polygon points="20,7 20.6,8.5 22.2,8.5 20.9,9.4 21.4,10.9 20,10 18.6,10.9 19.1,9.4 17.8,8.5 19.4,8.5" fill="#fff"/>');
    if (c === "AZ") return wrap('<rect width="28" height="6.8" fill="#00b5e2"/><rect y="6.6" width="28" height="6.8" fill="#ef3340"/><rect y="13.2" width="28" height="6.8" fill="#509e2f"/><circle cx="13.5" cy="10" r="2.2" fill="#fff"/><circle cx="14.2" cy="10" r="1.7" fill="#ef3340"/><circle cx="16.2" cy="10" r="0.8" fill="#fff"/>');
    if (c === "GE") return wrap('<rect width="28" height="20" fill="#fff"/><path d="M14 0v20M0 10h28" stroke="#ff0000" stroke-width="3.6"/><path d="M6 3.5v3M4.5 5h3M22 3.5v3M20.5 5h3M6 13.5v3M4.5 15h3M22 13.5v3M20.5 15h3" stroke="#ff0000" stroke-width="1.2"/>');
    if (c === "KZ") return wrap('<rect width="28" height="20" fill="#00afca"/><circle cx="14" cy="9.5" r="3.4" fill="#fec50c"/><path d="M9.5 14.5c3 1.4 6 1.4 9 0" stroke="#fec50c" stroke-width="1.3" fill="none"/>');
    if (c === "CY") return wrap('<rect width="28" height="20" fill="#fff"/><ellipse cx="14" cy="9.5" rx="4.5" ry="2.6" fill="#d57800"/><path d="M9.5 14c3 1.5 6 1.5 9 0" stroke="#4e5b31" stroke-width="1.2" fill="none"/>');
    if (c === "MT") return wrap('<rect width="14" height="20" fill="#fff"/><rect x="14" width="14" height="20" fill="#cf142b"/><path d="M4.5 3v3M3 4.5h3" stroke="#94a3b8" stroke-width="1.3"/>');
    if (c === "MA") return wrap('<rect width="28" height="20" fill="#c1272d"/><polygon points="14,5.8 15.2,9.3 18.8,9.3 15.9,11.4 17,14.9 14,12.8 11,14.9 12.1,11.4 9.2,9.3 12.8,9.3" fill="none" stroke="#006233" stroke-width="1.3"/>');
    if (c === "KE") return wrap('<rect width="28" height="6" fill="#000"/><rect y="6" width="28" height="1" fill="#fff"/><rect y="7" width="28" height="6" fill="#bb0000"/><rect y="13" width="28" height="1" fill="#fff"/><rect y="14" width="28" height="6" fill="#006600"/><ellipse cx="14" cy="10" rx="2.4" ry="4.2" fill="#bb0000" stroke="#fff" stroke-width="0.9"/>');
    return wrap('<rect width="28" height="20" fill="#0f172a"/><circle cx="14" cy="10" r="6.8" fill="#1e3a8a" stroke="#38bdf8" stroke-width="1.1"/><ellipse cx="14" cy="10" rx="3" ry="6.6" fill="none" stroke="#93c5fd" stroke-width="0.9"/><path d="M7.5 10h13" stroke="#93c5fd" stroke-width="0.9"/>');
  }

  function setTab(tab) {
    if (state.tab === tab && tab !== "hero") tab = "hero";
    if (tab !== "hero") state.infoOpen = false;
    state.themeOpen = false;
    state.tab = tab;
    $("view-hero").classList.toggle("hidden", tab !== "hero");
    for (const id of ["locations", "settings", "account"]) {
      $("view-" + id).classList.toggle("active", tab === id);
    }
    $("topHomeBtn")?.classList.toggle("show", tab !== "hero");
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    render();
  }

  async function api(path, method = "GET", body) {
    if (PREVIEW) return previewApi(path, method, body);
    const headers = { "X-Lebgoon-Token": TOKEN };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(path, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || ("HTTP " + res.status));
    return json;
  }

  const previewState = {
    status: "disconnected",
    selectedCode: "FASTEST",
    selectedName: "Fastest here",
    resolvedCode: null,
    resolvedName: "Netherlands",
    latencyMs: 126,
    connectedSince: null,
    exitIp: "—",
    globalOn: false,
    proxyHost: "127.0.0.1",
    proxyPort: 1080,
    splitSummary: "Iranian sites direct",
    splitMode: "ir",
    share: false,
    blocker: { malware: true, ads: true },
    lang: state.lang,
    theme: state.theme,
    account: { email: "natsuki@lebgoon.moe", source: "Firefox Account", signedIn: true, quotaText: "44.1 of 50 GB left", quotaPct: 88 },
    update: { version: APP_VERSION, latest: null, statusText: "Up to date" },
    canShortcut: false,
    countries: [
      { code: "FASTEST", name: "Fastest here", status: "ok", ms: 126, locked: false, available: true },
      { code: "NL", name: "Netherlands", status: "ok", ms: 126, locked: false, available: true },
      { code: "NO", name: "Norway", status: "ok", ms: 141, locked: false, available: true },
      { code: "DE", name: "Germany", status: "ok", ms: 149, locked: false, available: true },
      { code: "GB", name: "United Kingdom", status: "ok", ms: 158, locked: false, available: true },
      { code: "US", name: "United States", status: "ok", ms: 192, locked: false, available: true },
      { code: "SE", name: "Sweden", status: "ok", ms: 162, locked: false, available: true },
      { code: "CH", name: "Switzerland", status: "ok", ms: 168, locked: false, available: true },
      { code: "FR", name: "France", status: "ok", ms: 171, locked: false, available: true },
      { code: "HK", name: "Hong Kong", status: "ok", ms: 185, locked: true, available: true },
      { code: "AU", name: "Australia", status: "ok", ms: 215, locked: true, available: true },
      { code: "NZ", name: "New Zealand", status: "ok", ms: 229, locked: true, available: true },
      { code: "KR", name: "Korea", status: "ok", ms: 198, locked: true, available: true },
    ],
  };

  async function previewApi(path, method, body) {
    if (path === "/api/state") return previewState;
    if (path === "/api/connect") {
      const code = body?.code || previewState.selectedCode;
      const c = previewState.countries.find((x) => x.code === code) || previewState.countries[0];
      if (c) {
        previewState.selectedCode = c.code;
        previewState.selectedName = c.name;
        previewState.resolvedCode = c.code === "FASTEST" ? "NL" : c.code;
        previewState.resolvedName = c.code === "FASTEST" ? "Netherlands" : c.name;
        previewState.latencyMs = c.ms || 140;
      }
      previewState.status = "connected";
      previewState.connectedSince = Date.now();
      previewState.exitIp = "68.235.56.59";
      return previewState;
    }
    if (path === "/api/disconnect") {
      previewState.status = "disconnected";
      previewState.connectedSince = null;
      previewState.resolvedCode = null;
      previewState.exitIp = "—";
      return previewState;
    }
    if (path === "/api/global") {
      previewState.globalOn = Boolean(body?.on);
      return previewState;
    }
    if (path === "/api/probe") {
      toast(tr("probed"));
      return previewState;
    }
    if (path === "/api/account/signin") {
      if (body?.silentOnly) {
        return { needMethod: true, ...previewState };
      }
      previewState.account = { email: "natsuki@lebgoon.moe", source: "Firefox Account", signedIn: true, quotaText: "44.1 of 50 GB left", quotaPct: 88 };
      toast(tr("signedIn"));
      return previewState;
    }
    if (path === "/api/account/token") {
      const tok = String(body?.token || "").trim();
      if (!tok) throw new Error("Paste a Mozilla sessionToken or VPN access token");
      previewState.account = { email: "token@mozilla.org", source: "LEBGOON Token (No Firefox)", signedIn: true, quotaText: "48.0 of 50 GB left", quotaPct: 96 };
      toast(tr("signedIn"));
      return previewState;
    }
    if (path === "/api/account/pair") {
      return { code: "7K4M9P", host: "127.0.0.1" };
    }
    if (path === "/api/account/firefox" || path === "/api/account/window") {
      previewState.account = { email: "natsuki@lebgoon.moe", source: "Firefox Account", signedIn: true, quotaText: "44.1 of 50 GB left", quotaPct: 88 };
      toast(tr("signedIn"));
      return previewState;
    }
    if (path === "/api/account/signout") {
      previewState.account = { email: "Guest", source: "Not signed in", signedIn: false, quotaText: "Sign in to view monthly quota", quotaPct: 0 };
      toast(tr("signedOut"));
      return previewState;
    }
    if (path === "/api/update/check") {
      previewState.update.upToDate = true;
      previewState.update.statusText = tr("upToDate") + " (v" + APP_VERSION + ")";
      toast(tr("upToDate"));
      return previewState;
    }
    if (path === "/api/settings") {
      if (typeof body?.share === "boolean") previewState.share = body.share;
      if (body?.port) previewState.proxyPort = Number(body.port);
      if (body?.splitMode) {
        previewState.splitMode = body.splitMode;
        previewState.splitSummary = body.splitMode === "off" ? "All via VPN" : "Iranian sites direct";
      }
      if (typeof body?.malware === "boolean") previewState.blocker.malware = body.malware;
      if (typeof body?.ads === "boolean") previewState.blocker.ads = body.ads;
      if (body?.lang === "en" || body?.lang === "fa") {
        previewState.lang = body.lang;
        state.lang = body.lang;
        try { localStorage.setItem("lebgoon_lang", body.lang); } catch {}
      }
      if (VALID_THEMES.has(body?.theme)) {
        previewState.theme = body.theme;
        state.theme = body.theme;
        try { localStorage.setItem("lebgoon_theme", body.theme); } catch {}
      }
      toast(tr("saved"));
      return previewState;
    }
    toast("Available in desktop app (lebgoon gui)");
    return previewState;
  }

  function fmtElapsed(since) {
    if (!since) return "";
    const sec = Math.max(0, Math.floor((Date.now() - since) / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? pad(h)+":"+pad(m)+":"+pad(s) : pad(m)+":"+pad(s);
  }

  function render() {
    const d = state.data;
    if (d && !PREVIEW && Date.now() >= state.lockAppearanceUntil) {
      if (d.lang === "en" || d.lang === "fa") {
        state.lang = d.lang;
        try { localStorage.setItem("lebgoon_lang", d.lang); } catch {}
      }
      if (VALID_THEMES.has(d.theme)) {
        state.theme = d.theme;
        try { localStorage.setItem("lebgoon_theme", d.theme); } catch {}
      }
    }
    applyAppearance();
    if (!d) return;

    const isConn = d.status === "connected";
    const isBusy = d.status === "connecting";
    const showCode = isConn && d.resolvedCode ? d.resolvedCode : d.selectedCode;
    const rawName = isConn && d.resolvedName ? d.resolvedName : (d.selectedName || "Fastest here");
    $("heroFlag").innerHTML = flagSvg(showCode);
    $("heroLocName").textContent = locLabel(showCode, rawName);

    const heroEl = $("view-hero");
    heroEl.classList.toggle("is-on", isConn);
    heroEl.classList.toggle("is-busy", isBusy);

    const stEl = $("heroStatus");
    stEl.className = "status-line " + (isConn ? "is-on" : isBusy ? "is-busy" : d.error ? "is-err" : "");
    const dotHtml = '<span class="st-dot" aria-hidden="true"></span>';
    if (isConn) {
      const parts = [dotHtml, '<span class="st-state">' + esc(tr("connected")) + '</span>'];
      if (d.latencyMs) {
        parts.push('<span class="st-sep">·</span><span class="st-ms">' + d.latencyMs + ' ms</span>');
      }
      if (d.connectedSince) {
        parts.push('<span class="st-sep">·</span><span class="st-time" id="elapsedTimer">' + fmtElapsed(d.connectedSince) + '</span>');
      }
      stEl.innerHTML = parts.join("");
    } else if (isBusy) {
      stEl.innerHTML = dotHtml + '<span class="st-state">' + esc(tr("connecting")) + '</span><span class="st-sep">·</span><span>' + esc(d.detail || tr("handshaking")) + '</span>';
    } else {
      stEl.innerHTML = dotHtml + '<span class="st-state">' + esc(d.error ? tr("failed") : tr("disconnected")) + '</span>' + (d.detail ? '<span class="st-sep">·</span><span>' + esc(d.detail) + '</span>' : "");
    }

    const topDot = $("topStatusDot");
    if (topDot) {
      topDot.className = "top-status-dot " + (isConn ? "is-on" : isBusy ? "is-busy" : "");
    }
    const chip = $("topStatusChip");
    if (chip) {
      chip.className = "top-status-chip " + (isConn ? "is-on" : isBusy ? "is-busy" : "");
      $("topStatusChipText").textContent = isConn
        ? tr("connected") + " · " + locLabel(showCode, rawName)
        : isBusy
          ? tr("connecting")
          : tr("disconnected");
    }
    const pwr = $("powerBtn");
    pwr.classList.toggle("is-on", isConn);
    pwr.classList.toggle("is-connecting", isBusy);
    pwr.setAttribute("aria-checked", isConn ? "true" : "false");

    const alertEl = $("heroAlert");
    if (d.error) {
      alertEl.className = "banner-msg show";
      $("heroAlertText").textContent = d.error;
      $("heroAlertAct").textContent = tr("accountTitle");
      $("heroAlertAct").style.display = /sign in/i.test(d.error) ? "inline-flex" : "none";
    } else {
      alertEl.className = "banner-msg";
    }

    $("heroIp").textContent = d.exitIp || "—";
    if ($("telIp")) $("telIp").textContent = d.exitIp || "—";

    $("infoDrawer").classList.toggle("open", state.infoOpen);
    $("infoBtn").setAttribute("aria-expanded", String(state.infoOpen));
    const proxyStr = (d.proxyHost || "127.0.0.1") + ":" + (d.proxyPort || 1080);
    $("infoProxy").textContent = proxyStr;
    if ($("telProxy")) $("telProxy").textContent = proxyStr;
    const activeTun = isConn ? Boolean(d.globalActive) : Boolean(d.globalOn);
    const modeStr = activeTun ? tr("modeGlobal") : tr("modeProxy");
    $("infoMode").textContent = modeStr;
    if ($("telMode")) $("telMode").textContent = modeStr;
    const badge = $("heroModeBadge");
    if (badge) {
      badge.textContent = modeStr;
      badge.className = "mode-tag" + (activeTun ? " is-tun" : "");
    }
    const splitStr = state.lang === "fa"
      ? (d.splitMode && d.splitMode !== "off" ? tr("irDirect") : tr("allViaVpn"))
      : (d.splitSummary || tr("allViaVpn"));
    $("infoSplit").textContent = splitStr;
    if ($("telSplit")) $("telSplit").textContent = splitStr;
    $("infoAccount").textContent = d.account?.signedIn ? (d.account?.email || tr("account")) : tr("guest");

    $("probeBtn")?.classList.toggle("is-busy", Boolean(d.probing));
    const exp = isExpandedView();
    if (exp || state.tab === "locations") renderLocations(d);
    if (exp || state.tab === "settings") renderSettings(d);
    if (exp || state.tab === "account") renderAccount(d);
  }

  function renderLocations(d) {
    const list = [...(d.countries || [])];
    const fixed = list.filter((c) => ["FASTEST", "RELAY"].includes(c.code));
    const rest = list.filter((c) => !["FASTEST", "RELAY"].includes(c.code));

    rest.sort((a, b) => {
      const as = a.status === "ok" ? (a.ms ?? 9999) : a.status === "blocked" ? 99999 : 50000;
      const bs = b.status === "ok" ? (b.ms ?? 9999) : b.status === "blocked" ? 99999 : 50000;
      if (as !== bs) return as - bs;
      return locLabel(a.code, a.name).localeCompare(locLabel(b.code, b.name));
    });

    const q = (state.locFilter || "").trim().toLowerCase();
    const ordered = [...fixed, ...rest].filter((c) => {
      if (!q) return true;
      const lbl = locLabel(c.code, c.name).toLowerCase();
      return lbl.includes(q) || String(c.name || "").toLowerCase().includes(q) || String(c.code || "").toLowerCase().includes(q);
    });
    const okCount = (d.countries || []).filter((c) => c.status === "ok" && !["FASTEST","RELAY"].includes(c.code)).length;
    $("locSummary").textContent = d.probing ? tr("probing") : okCount ? "(" + okCount + " " + tr("reachable") + ")" : "";

    const html = ordered.map((c) => {
      const sel = c.code === d.selectedCode ? " selected" : "";
      const displayName = locLabel(c.code, c.name);
      let badge = "—";
      let cls = "";
      if (c.status === "ok") { badge = c.ms ? c.ms + " ms" : tr("ok"); cls = "ok"; }
      else if (c.status === "blocked") { badge = tr("blocked"); cls = "blocked"; }
      else if (c.status === "checking") { badge = "…"; }
      else if (c.locked) { badge = tr("pro"); cls = "paid"; }
      const chk = c.code === d.selectedCode
        ? '<svg class="loc-check" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : "";
      return '<button type="button" class="loc-item'+sel+'" data-code="'+esc(c.code)+'">' +
        '<span class="loc-item-left"><span class="loc-item-flag">'+flagSvg(c.code)+'</span><span class="loc-item-name">'+esc(displayName)+'</span></span>' +
        '<span class="loc-item-end"><span class="loc-item-right '+cls+'">'+badge+'</span>'+chk+'</span>' +
      '</button>';
    }).join("");
    $("locList").innerHTML = html || '<div class="field-hint" style="padding:12px;text-align:center;">'+esc(tr("noMatch"))+'</div>';
  }

  function renderSettings(d) {
    $("setGlobalSwitch").classList.toggle("active", Boolean(d.globalOn));
    const splitOn = d.splitMode && d.splitMode !== "off";
    $("setSplitSwitch").classList.toggle("active", Boolean(splitOn));
    const shieldOn = Boolean(d.blocker?.malware || d.blocker?.ads);
    $("setShieldSwitch").classList.toggle("active", shieldOn);
  }

  function renderAccount(d) {
    const a = d.account || {};
    $("acctEmail").textContent = a.signedIn ? (a.email || tr("account")) : tr("guest");
    $("acctSource").textContent = a.signedIn ? (a.source || "") : tr("guestHint");
    const actBtn = $("acctActionBtn");
    if (a.signedIn) {
      actBtn.textContent = tr("signOut");
      actBtn.className = "btn-sm danger";
    } else {
      actBtn.textContent = tr("signIn");
      actBtn.className = "btn-sm primary";
    }
    $("acctQuotaText").textContent = a.quotaText || tr("quotaUnavail");
    $("acctQuotaBar").style.width = (a.quotaPct ?? 0) + "%";
    $("verLabel").textContent = "v" + (d.update?.version || APP_VERSION);
    const chkBtn = $("checkUpdBtn");
    if (chkBtn) {
      chkBtn.disabled = Boolean(d.update?.busy);
      chkBtn.textContent = d.update?.busy ? tr("checkingBtn") : tr("checkBtn");
    }
    if (d.update?.latest) {
      $("updStatus").textContent = (state.lang === "fa" ? "نسخه جدید " : "New version ") + d.update.latest + (state.lang === "fa" ? " آماده است" : " available");
      $("updStatus").style.color = "var(--green)";
      $("doUpdBtn").style.display = d.update?.canUpdate === false ? "none" : "inline-flex";
    } else {
      const txt = state.lang === "fa" && (!d.update?.statusText || d.update?.statusText === "Up to date")
        ? tr("upToDate")
        : (d.update?.statusText || tr("upToDate"));
      $("updStatus").textContent = txt;
      $("updStatus").style.color = /failed|unreachable|error/i.test(txt) ? "var(--red)" : "var(--muted)";
      $("doUpdBtn").style.display = "none";
    }
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
  }

  async function refresh() {
    applyAppearance();
    try {
      state.data = await api("/api/state");
      render();
    } catch {}
  }

  // Anti-copy / anti-selection / anti-inspect guards
  const isEditable = (el) => Boolean(el && el.closest && el.closest("input, textarea"));
  if (!PREVIEW && window.location.search) {
    try { history.replaceState(null, "", window.location.pathname); } catch {}
  }
  try { window.print = () => {}; } catch {}
  window.addEventListener("beforeprint", (e) => e.preventDefault());
  document.addEventListener("contextmenu", (e) => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => e.preventDefault());
  document.addEventListener("selectstart", (e) => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener("selectionchange", () => {
    const active = document.activeElement;
    if (!isEditable(active)) {
      try { window.getSelection()?.removeAllRanges(); } catch {}
    }
  });
  document.addEventListener("copy", (e) => { if (!isEditable(e.target)) e.preventDefault(); });
  document.addEventListener("cut", (e) => { if (!isEditable(e.target)) e.preventDefault(); });
  window.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = String(e.key || "").toLowerCase();
    if (e.key === "F12" || e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { e.preventDefault(); return; }
    if (mod && e.shiftKey && ["i", "j", "c", "k"].includes(key)) { e.preventDefault(); return; }
    if (mod && ["u", "s", "p"].includes(key)) { e.preventDefault(); return; }
    if (mod && !isEditable(e.target) && ["c", "x", "a"].includes(key)) { e.preventDefault(); return; }
  });

  // Event Bindings
  async function toggleExpand() {
    if (document.fullscreenElement) {
      state.expanded = false;
      await document.exitFullscreen().catch(() => {});
    } else if (!state.expanded) {
      state.expanded = true;
      await document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      state.expanded = false;
    }
    syncViewportMode();
    render();
  }
  if ($("expandBtn")) $("expandBtn").onclick = toggleExpand;
  if ($("heroExpandBtn")) $("heroExpandBtn").onclick = toggleExpand;
  document.addEventListener("fullscreenchange", () => {
    state.expanded = Boolean(document.fullscreenElement);
    syncViewportMode();
    render();
  });
  window.addEventListener("resize", () => {
    syncViewportMode();
    render();
  });

  if ($("brandHome")) $("brandHome").onclick = () => { if (!isExpandedView()) setTab("hero"); };
  if ($("topHomeBtn")) $("topHomeBtn").onclick = () => setTab("hero");
  document.querySelectorAll("[data-home]").forEach((b) => b.onclick = () => setTab("hero"));
  $("heroLocBtn").onclick = () => { if (!isExpandedView()) setTab("locations"); };
  $("heroAlertAct").onclick = () => {
    if (isExpandedView()) {
      $("authModal").classList.add("open");
    } else {
      setTab("account");
    }
  };
  document.querySelectorAll(".tab-btn").forEach((b) => b.onclick = () => setTab(b.dataset.tab));

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("authModal").classList.contains("open")) {
        $("authModal").classList.remove("open");
      } else if ($("pwModal").classList.contains("open")) {
        $("pwModal").classList.remove("open");
      } else if (state.themeOpen) {
        state.themeOpen = false;
        applyAppearance();
      } else if (state.infoOpen) {
        state.infoOpen = false;
        render();
      } else if (!isExpandedView() && state.tab !== "hero") {
        setTab("hero");
      }
    }
  });

  $("infoBtn").onclick = (e) => {
    e.stopPropagation();
    state.infoOpen = !state.infoOpen;
    render();
  };
  document.addEventListener("click", (e) => {
    if (state.infoOpen && !$("infoDrawer").contains(e.target) && e.target !== $("infoBtn")) {
      state.infoOpen = false;
      render();
    }
    if (state.themeOpen && !$("themeMenu").contains(e.target) && !$("themePickerBtn").contains(e.target)) {
      state.themeOpen = false;
      applyAppearance();
    }
  });

  const copyIp = async () => {
    const ip = state.data?.exitIp;
    if (!ip || ip === "—") return toast(tr("notConnectedYet"));
    await navigator.clipboard?.writeText(ip).catch(() => {});
    toast(tr("copied") + ip);
  };
  $("copyIpBtn").onclick = copyIp;
  if ($("telCopyIpBtn")) $("telCopyIpBtn").onclick = copyIp;
  if ($("telCopyProxyBtn")) $("telCopyProxyBtn").onclick = async () => {
    const p = (state.data?.proxyHost || "127.0.0.1") + ":" + (state.data?.proxyPort || 1080);
    await navigator.clipboard?.writeText(p).catch(() => {});
    toast(tr("copied") + p);
  };

  $("powerBtn").onclick = async () => {
    const d = state.data;
    if (!d) return;
    try {
      if (d.status === "connected" || d.status === "connecting") {
        state.data = await api("/api/disconnect", "POST");
      } else {
        state.data = await api("/api/connect", "POST", { code: d.selectedCode });
      }
      render();
    } catch (e) { toast(e.message); }
  };

  const toggleTun = async () => {
    if (!state.data) return;
    const next = !state.data.globalOn;
    try {
      state.data = await api("/api/global", "POST", { on: next });
      render();
    } catch (e) {
      if (/sudo|password/i.test(e.message)) {
        state.pwMode = "global";
        applyAppearance();
        $("pwModal").classList.add("open");
        $("pwInput").focus();
      } else {
        toast(e.message);
      }
    }
  };
  $("setGlobalSwitch").onclick = toggleTun;

  $("pwCancel").onclick = () => $("pwModal").classList.remove("open");
  $("pwInput").onkeydown = (e) => { if (e.key === "Enter") $("pwSubmit").click(); };
  $("pwSubmit").onclick = async () => {
    const password = $("pwInput").value;
    $("pwInput").value = "";
    $("pwModal").classList.remove("open");
    try {
      if (state.pwMode === "update") {
        toast(tr("downloadingUpd"));
        const r = await api("/api/update/apply", "POST", { password });
        toast(r.message || tr("updatedRestart"));
      } else {
        state.data = await api("/api/global", "POST", { on: true, password });
        render();
      }
    } catch (e) { toast(e.message); }
  };

  if ($("locSearch")) {
    $("locSearch").oninput = (e) => {
      state.locFilter = e.target.value || "";
      if (state.data) renderLocations(state.data);
    };
  }
  $("locList").onclick = async (e) => {
    const btn = e.target.closest(".loc-item");
    if (!btn) return;
    const code = btn.dataset.code;
    if (!isExpandedView()) setTab("hero");
    try {
      state.data = await api("/api/connect", "POST", { code });
      render();
    } catch (err) { toast(err.message); }
  };
  $("probeBtn").onclick = async () => {
    try {
      state.data = await api("/api/probe", "POST");
      render();
    } catch (e) { toast(e.message); }
  };

  // Clean Settings Handlers
  $("setSplitSwitch").onclick = async () => {
    const isOff = !state.data?.splitMode || state.data.splitMode === "off";
    try { state.data = await api("/api/settings", "POST", { splitMode: isOff ? "ir" : "off" }); render(); } catch (e) { toast(e.message); }
  };
  $("setShieldSwitch").onclick = async () => {
    const next = !(state.data?.blocker?.malware || state.data?.blocker?.ads);
    try { state.data = await api("/api/settings", "POST", { malware: next, ads: next }); render(); } catch (e) { toast(e.message); }
  };
  document.querySelectorAll("#langSeg button").forEach((b) => {
    b.onclick = async () => {
      const nextLang = b.dataset.lang === "fa" ? "fa" : "en";
      state.lang = nextLang;
      state.lockAppearanceUntil = Date.now() + 1800;
      try { localStorage.setItem("lebgoon_lang", nextLang); } catch {}
      applyAppearance();
      try { state.data = await api("/api/settings", "POST", { lang: nextLang }); render(); } catch (e) { toast(e.message); }
    };
  });
  $("themePickerBtn").onclick = (e) => {
    e.stopPropagation();
    state.themeOpen = !state.themeOpen;
    applyAppearance();
  };
  $("themeMenu").onclick = async (e) => {
    const opt = e.target.closest("[data-theme]");
    if (!opt) return;
    const nextTheme = VALID_THEMES.has(opt.dataset.theme) ? opt.dataset.theme : "dark";
    state.theme = nextTheme;
    state.themeOpen = false;
    state.lockAppearanceUntil = Date.now() + 1800;
    try { localStorage.setItem("lebgoon_theme", nextTheme); } catch {}
    applyAppearance();
    try { state.data = await api("/api/settings", "POST", { theme: nextTheme }); render(); } catch (e) { toast(e.message); }
  };

  $("acctActionBtn").onclick = async () => {
    const signedIn = Boolean(state.data?.account?.signedIn);
    if (signedIn) {
      try {
        state.data = await api("/api/account/signout", "POST");
        toast(tr("signedOut"));
        render();
      } catch (e) { toast(e.message); }
      return;
    }
    const btn = $("acctActionBtn");
    btn.disabled = true;
    btn.textContent = tr("signingIn");
    try {
      const res = await api("/api/account/signin", "POST", { silentOnly: true });
      if (res?.needMethod) {
        $("authPairBox").classList.remove("show");
        $("authModal").classList.add("open");
        $("authTokenInput").focus();
      } else {
        state.data = res;
        toast(tr("signedIn"));
      }
      render();
    } catch (e) {
      toast(e.message);
    } finally {
      btn.disabled = false;
      render();
    }
  };

  $("authCloseBtn").onclick = () => $("authModal").classList.remove("open");
  $("authTokenInput").onkeydown = (e) => { if (e.key === "Enter") $("authTokenBtn").click(); };
  $("authTokenBtn").onclick = async () => {
    const token = $("authTokenInput").value.trim();
    if (!token) return;
    const btn = $("authTokenBtn");
    btn.disabled = true;
    try {
      state.data = await api("/api/account/token", "POST", { token });
      $("authTokenInput").value = "";
      $("authModal").classList.remove("open");
      toast(tr("signedIn"));
      render();
    } catch (e) { toast(e.message); } finally { btn.disabled = false; }
  };
  $("authPairBtn").onclick = async () => {
    try {
      const r = await api("/api/account/pair", "POST");
      $("authPairCode").textContent = r.code || "—";
      $("authPairHost").textContent = r.host ? "Host: " + r.host : "";
      $("authPairBox").classList.add("show");
    } catch (e) { toast(e.message); }
  };
  $("authFirefoxBtn").onclick = async () => {
    try {
      state.data = await api("/api/account/firefox", "POST");
      $("authModal").classList.remove("open");
      toast(tr("signedIn"));
      render();
    } catch (e) { toast(e.message); }
  };
  $("authWindowBtn").onclick = async () => {
    const btn = $("authWindowBtn");
    btn.disabled = true;
    try {
      state.data = await api("/api/account/window", "POST");
      $("authModal").classList.remove("open");
      toast(tr("signedIn"));
      render();
    } catch (e) { toast(e.message); } finally { btn.disabled = false; }
  };

  $("checkUpdBtn").onclick = async () => {
    const btn = $("checkUpdBtn");
    btn.disabled = true;
    btn.textContent = tr("checkingBtn");
    try {
      state.data = await api("/api/update/check", "POST");
      render();
    } catch (e) {
      toast(e.message);
    } finally {
      btn.disabled = false;
      render();
    }
  };
  $("doUpdBtn").onclick = async () => {
    toast(tr("downloadingUpd"));
    try {
      const r = await api("/api/update/apply", "POST");
      toast(r.message || tr("updatedRestart"));
    } catch (e) {
      if (/sudo|password/i.test(e.message)) {
        state.pwMode = "update";
        applyAppearance();
        $("pwModal").classList.add("open");
        $("pwInput").focus();
      } else {
        toast(e.message);
      }
    }
  };

  if (!PREVIEW) {
    window.addEventListener("beforeunload", () => {
      try { navigator.sendBeacon("/api/quit?t=" + encodeURIComponent(TOKEN), ""); } catch {}
    });
    const es = new EventSource("/api/events?t=" + encodeURIComponent(TOKEN));
    es.onmessage = (ev) => {
      try { state.data = JSON.parse(ev.data); render(); } catch {}
    };
  }

  setInterval(() => {
    const t = $("elapsedTimer");
    if (t && state.data?.connectedSince) t.textContent = fmtElapsed(state.data.connectedSince);
  }, 1000);

  refresh();
})();
</script>
</body>
</html>`;
}
