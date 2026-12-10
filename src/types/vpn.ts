export type ThemeId = "sakura-night" | "velvet-rose" | "sakura-blush" | "strawberry-cream";
export type LangCode = "en" | "fa";
export type TabId = "dashboard" | "locations" | "tools" | "settings" | "account" | "installer";

export interface CountryNode {
  code: string;
  name: string;
  status: "ok" | "blocked" | "checking" | null;
  ms: number | null;
  locked: boolean;
  available: boolean;
}

export interface VpnAccountInfo {
  email: string;
  source: string;
  signedIn: boolean;
  quotaText: string;
  quotaPct: number;
}

export interface VpnUpdateInfo {
  version: string;
  latest: string | null;
  upToDate: boolean;
  checkError: string | null;
  canUpdate: boolean;
  busy: boolean;
  statusText: string;
}

export interface VpnSnapshot {
  status: "disconnected" | "connecting" | "connected";
  detail: string;
  error: string;
  selectedCode: string;
  selectedName: string;
  resolvedCode: string | null;
  resolvedName: string | null;
  latencyMs: number | null;
  connectedSince: number | null;
  exitIp: string;
  globalOn: boolean;
  globalActive: boolean;
  proxyHost: string;
  proxyPort: number;
  share: boolean;
  lanIp: string | null;
  splitMode: "off" | "ir" | "ir-save" | "ru";
  splitSummary: string;
  blocker: {
    malware: boolean;
    ads: boolean;
  };
  bridge: string;
  relayOn: boolean;
  relayConfigured: boolean;
  account: VpnAccountInfo;
  update: VpnUpdateInfo;
  canShortcut: boolean;
  probing: boolean;
  lang: LangCode;
  theme: string;
  countries: CountryNode[];
}

export interface RepoInfoPayload {
  package: {
    name: string;
    version: string;
    description: string;
  };
  brand: {
    appName: string;
    cmdName: string;
    tagline: string;
    mascot: string;
    logoSymbol: string;
    asciiLogo: string[];
    accentColor: string;
  };
  banner: string;
  hot: {
    validFormat: boolean;
    validSignature?: boolean;
    issued?: string;
    rules?: Record<string, unknown>;
  } | null;
  hub: {
    validEnvelope: boolean;
    version?: number;
    keyId?: string;
  } | null;
}

export interface InstallerArtifact {
  id: string;
  label: string;
  platform: string;
  summary: string;
  content: string;
}

export interface ReleaseBinaryArtifact {
  id: string;
  filename: string;
  label: string;
  platform: string;
  arch: string;
  kind: "exe" | "zip" | "deb" | "tar" | "bin" | "checksum";
  description: string;
  available: boolean;
  sizeBytes: number;
  sha256: string | null;
  downloadUrl: string;
  primary?: boolean;
}
