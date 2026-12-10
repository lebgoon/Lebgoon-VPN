// Runtime asset loader that works both in normal Node ESM and inside a Node 22 Single Executable App (.exe).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function getSea() {
  try {
    if (typeof require === "function") return require("node:sea");
  } catch {
    // Not in CJS / Node SEA
  }
  return null;
}

let _seaKeys = null;
function seaKeySet() {
  if (_seaKeys !== null) return _seaKeys;
  const sea = getSea();
  try {
    if (sea?.isSea?.() && typeof sea.getAssetKeys === "function") {
      _seaKeys = new Set(sea.getAssetKeys());
      return _seaKeys;
    }
  } catch {}
  _seaKeys = new Set();
  return _seaKeys;
}

export function isSea() {
  try {
    return Boolean(getSea()?.isSea?.());
  } catch {
    return false;
  }
}

export function hasSeaAsset(key) {
  return isSea() && seaKeySet().has(key);
}

export function readAssetBuffer(key, fallbackUrl) {
  const sea = getSea();
  if (sea?.isSea?.()) {
    return Buffer.from(sea.getRawAsset(key));
  }
  const target = typeof fallbackUrl === "function" ? fallbackUrl() : fallbackUrl;
  return readFileSync(target instanceof URL || typeof target === "string" ? fileURLToPath(target) : target);
}

export function readAssetText(key, fallbackUrl) {
  return readAssetBuffer(key, fallbackUrl).toString("utf8");
}

export function getPkgVersion(fallbackUrl) {
  if (typeof globalThis.__LEBGOON_VERSION__ === "string" && globalThis.__LEBGOON_VERSION__) {
    return globalThis.__LEBGOON_VERSION__;
  }
  try {
    return JSON.parse(readAssetText("package.json", fallbackUrl)).version || "2.1.0";
  } catch {
    return "2.1.0";
  }
}
