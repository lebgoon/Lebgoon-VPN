#!/usr/bin/env node
// Updates the GitHub owner/repo slug across installers, updater, packaging scripts, UI, and README.md.
// Usage:
//   npm run setup:github -- <owner>/<repo>
//   npm run setup:github                  (auto-detects from `git remote get-url origin`)

import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const DEFAULT_SLUG = "lebgoon/lebgoon-vpn";
const TARGET_FILES = [
  "package.json",
  "README.md",
  "install.sh",
  "install.ps1",
  "install.cmd",
  "src/cli/ui.mjs",
  "src/cli/update.mjs",
  "src/cli/hot.mjs",
  "src/cli/share.mjs",
  "scripts/installer.iss",
  "scripts/build-win-exe.mjs",
  "src/components/InstallerView.tsx",
];

function detectSlugFromGit() {
  try {
    const remote = execSync("git remote get-url origin", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const m = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?$/i.exec(remote);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function normalizeSlug(input) {
  const clean = String(input || "").trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/^git@github\.com:/i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(clean)) {
    throw new Error(`Invalid GitHub repository slug "${input}". Expected format: owner/repo`);
  }
  return clean;
}

const rawArg = process.argv[2] || detectSlugFromGit();
if (!rawArg) {
  console.error("Usage: npm run setup:github -- <owner>/<repo>");
  console.error("Or add a GitHub git remote first: git remote add origin https://github.com/<owner>/<repo>.git");
  process.exit(1);
}

const newSlug = normalizeSlug(rawArg);
const oldSlugPattern = /([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/;

let currentSlug = DEFAULT_SLUG;
const installShPath = resolve("install.sh");
if (existsSync(installShPath)) {
  const m = /^REPO="([^"]+)"/m.exec(readFileSync(installShPath, "utf8"));
  if (m && oldSlugPattern.test(m[1])) currentSlug = m[1];
}

if (currentSlug === newSlug) {
  console.log(`Already configured for GitHub repository: ${newSlug}`);
  process.exit(0);
}

let changed = 0;
for (const rel of TARGET_FILES) {
  const full = resolve(rel);
  if (!existsSync(full)) continue;
  const orig = readFileSync(full, "utf8");
  if (!orig.includes(currentSlug)) continue;
  writeFileSync(full, orig.split(currentSlug).join(newSlug), "utf8");
  console.log(`Updated ${rel}: ${currentSlug} -> ${newSlug}`);
  changed++;
}

console.log(`Done! Configured ${changed} file(s) for https://github.com/${newSlug}`);
