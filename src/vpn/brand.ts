export interface BrandConfig {
  appName: string;
  cmdName: string;
  tagline: string;
  mascot: string;
  logoSymbol: string;
  asciiLogo: string[];
  accentColor: string;
}

export const DEFAULT_BRAND: BrandConfig = {
  appName: "LEBGOON VPN",
  cmdName: "lebgoon",
  tagline: "Anime Tsundere VPN & Proxy Client · Powered by Firefox IP Protection",
  mascot: "Natsuki (Doki Doki Literature Club)",
  logoSymbol: "🎀",
  asciiLogo: [
    "  _     _____ ____   ____  ___   ___  _   _  __     ______  _   _ ",
    " | |   | ____| __ ) / ___|/ _ \\ / _ \\| \\ | | \\ \\   / /  _ \\| \\ | |",
    " | |   |  _| |  _ \\| |  _| | | | | | |  \\| |  \\ \\ / /| |_) |  \\| |",
    " | |___| |___| |_) | |_| | |_| | |_| | |\\  |   \\ V / |  __/| |\\  |",
    " |_____|_____|____/ \\____|\\___/ \\___/|_| \\_|    \\_/  |_|   |_| \\_|",
  ],
  accentColor: "#f43f7e",
};

export interface LocationInfo {
  code: string;
  name: string;
  region: string;
  kind: "auto" | "hub" | "relay" | "server";
  note: string;
}

export const LOCATIONS: LocationInfo[] = [
  { code: "FASTEST", name: "Fastest here", region: "Auto", kind: "auto", note: "Connects to whichever exit node responds quickest on your network" },
  { code: "HUB", name: "LEBGOON Knocks Hub", region: "Nearest / Multi-address", kind: "hub", note: "Tries Firefox VPN entry addresses, then Cloudflare Bridge or Hub HTTPS proxies" },
  { code: "RELAY", name: "Relay", region: "Google Apps Script", kind: "relay", note: "Carries web browsing through your own Google Apps Script relay" },
  { code: "US", name: "United States", region: "North America", kind: "server", note: "Firefox IP Protection Fastly exit" },
  { code: "DE", name: "Germany", region: "Europe", kind: "server", note: "Firefox IP Protection Fastly exit" },
  { code: "JP", name: "Japan", region: "Asia Pacific", kind: "server", note: "Firefox IP Protection Fastly exit" },
  { code: "AU", name: "Australia", region: "Oceania", kind: "server", note: "Firefox IP Protection Fastly exit" },
  { code: "AR", name: "Argentina", region: "South America", kind: "server", note: "Firefox IP Protection Fastly exit" },
  { code: "ZA", name: "South Africa", region: "Africa", kind: "server", note: "Firefox IP Protection Fastly exit" },
  { code: "HK", name: "Hong Kong", region: "Asia Pacific", kind: "server", note: "Extra Firefox VPN door address" },
];

export function renderCmdBanner(brand: BrandConfig = DEFAULT_BRAND, useAnsi: boolean = false): string {
  if (!useAnsi) {
    return [
      ...brand.asciiLogo,
      `  ${brand.logoSymbol}  ${brand.appName} (${brand.cmdName}) — ${brand.tagline}`,
    ].join("\n");
  }
  const pink = "\x1b[38;5;212m";
  const rose = "\x1b[38;5;205m";
  const bold = "\x1b[1m";
  const reset = "\x1b[0m";
  return [
    ...brand.asciiLogo.map((line) => `${pink}${line}${reset}`),
    `  ${rose}${brand.logoSymbol}${reset}  ${bold}${pink}${brand.appName}${reset} (${brand.cmdName}) — ${brand.tagline}`,
  ].join("\n");
}
