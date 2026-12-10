import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface FirefoxProfileSession {
  profileDir: string;
  profileName: string;
  email?: string;
  uid?: string;
  sessionToken: string;
}

function candidateRoots(): string[] {
  const home = homedir();
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || join(home, "AppData", "Roaming");
    return [join(appData, "Mozilla", "Firefox", "Profiles"), join(appData, "Mozilla", "Firefox")];
  }
  if (process.platform === "darwin") {
    return [join(home, "Library", "Application Support", "Firefox", "Profiles")];
  }
  return [
    join(home, ".mozilla", "firefox"),
    join(home, "snap", "firefox", "common", ".mozilla", "firefox"),
    join(home, ".var", "app", "org.mozilla.firefox", ".mozilla", "firefox"),
  ];
}

function readSignedInUser(profileDir: string, profileName: string): FirefoxProfileSession | null {
  const file = join(profileDir, "signedInUser.json");
  if (!existsSync(file)) return null;
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as {
      accountData?: {
        sessionToken?: string;
        email?: string;
        uid?: string;
      };
    };
    const token = raw?.accountData?.sessionToken?.trim();
    if (!token || !/^[0-9a-f]{64}$/i.test(token)) return null;
    return {
      profileDir,
      profileName,
      email: raw.accountData?.email,
      uid: raw.accountData?.uid,
      sessionToken: token.toLowerCase(),
    };
  } catch {
    return null;
  }
}

export function findFirefoxSession(explicitProfilePath?: string): FirefoxProfileSession | null {
  if (explicitProfilePath) {
    const direct = readSignedInUser(explicitProfilePath, explicitProfilePath);
    if (direct) return direct;
  }

  const found: FirefoxProfileSession[] = [];
  for (const root of candidateRoots()) {
    if (!existsSync(root)) continue;
    const direct = readSignedInUser(root, root);
    if (direct) found.push(direct);
    try {
      for (const entry of readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const session = readSignedInUser(join(root, entry.name), entry.name);
        if (session) found.push(session);
      }
    } catch {
      // ignore unreadable dirs
    }
  }

  // Prefer default-release profile if multiple profiles exist
  const preferred = found.find((p) => /default-release/i.test(p.profileName));
  return preferred ?? found[0] ?? null;
}
