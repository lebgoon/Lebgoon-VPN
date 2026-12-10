// How much of each of the user's own ways' day this device has used: a bridge's Worker (Cloudflare's free plan gives an
// account 100,000 requests a day, from midnight UTC) and a Google relay's script (about 20,000 fetches a day for its
// account). Only this device's own requests are counted: another device on the same Worker or script isn't seen here.
// A way found spent (Cloudflare's 1027, Google's "invoked too many times") is left out till it's back, and its work goes
// to the user's next one (bridge.ts bridgeFor, httprelay.ts withSpares). Kept in usage.json, so a restart keeps both.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { userHome } from "./profile.mjs";
/** A way's requests a day: Cloudflare's free plan's for a Worker's account, Google's for a consumer account's script. */
export const dayOf = (key) => (key.startsWith("gs:") ? 20_000 : 100_000);
/** The part of a way's day past which it's said to be running out. */
export const NEAR = 0.8;
const file = () => join(userHome(), ".config", "lebgoon-vpn", "usage.json");
/** The UTC day `now` is in, as Cloudflare's count goes by: "2026-12-01". Pure. */
export const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
/** The midnight UTC after `now`, when a Worker's account has its 100,000 again (03:30 in Tehran). Pure. */
export function nextUtcMidnight(now = Date.now()) {
    const d = new Date(now);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}
const numbers = (v) => Object.fromEntries(Object.entries(v && typeof v === "object" ? v : {}).filter(([k, n]) => k.length <= 300 && Number.isFinite(n) && n >= 0));
let kept = null;
let dirty = false;
let timer = null;
const listeners = [];
/** The counts as they are now: today's (a new day's start from none), the spent marks that are past dropped. */
function now() {
    const day = utcDay();
    if (!kept) {
        try {
            const o = JSON.parse(readFileSync(file(), "utf8"));
            kept = { day: typeof o.day === "string" ? o.day : day, n: numbers(o.n), spent: numbers(o.spent) };
        }
        catch {
            kept = { day, n: {}, spent: {} };
        }
    }
    if (kept.day !== day)
        (kept = { day, n: {}, spent: kept.spent }), (dirty = true);
    const t = Date.now();
    for (const [k, until] of Object.entries(kept.spent))
        if (until <= t)
            delete kept.spent[k], (dirty = true);
    return kept;
}
/** Writes the counts now, if they've changed; quietly, as a count that isn't kept is no harm. */
export function saveUsage() {
    if (timer)
        clearTimeout(timer);
    timer = null;
    if (!dirty || !kept)
        return;
    dirty = false;
    try {
        mkdirSync(dirname(file()), { recursive: true, mode: 0o700 });
        writeFileSync(file(), JSON.stringify(kept) + "\n", { mode: 0o600 });
    }
    catch {
        /* a read-only home: counted for this run alone */
    }
}
/** Kept a few seconds after a change, so a burst of requests is one write; and as the process ends. */
function later() {
    dirty = true;
    if (timer)
        return;
    timer = setTimeout(saveUsage, 5_000);
    timer.unref();
}
process.once("exit", saveUsage);
const tell = (e) => listeners.forEach((fn) => fn(e));
/** Calls `fn` as a way's counted, runs low (once a day) or is found spent. */
export function onUsage(fn) {
    listeners.push(fn);
}
/** `n` more requests through `key` today; said when that takes it past NEAR of its day. */
export function count(key, n = 1) {
    const k = now();
    const was = k.n[key] ?? 0;
    k.n[key] = was + n;
    later();
    const near = Math.ceil(dayOf(key) * NEAR);
    tell({ key, kind: was < near && was + n >= near ? "near" : "count" });
}
/** The requests through `key` today, from this device. */
export const used = (key) => now().n[key] ?? 0;
/** Till when `key` is left out, found spent; null if it isn't. */
export const spentUntil = (key) => now().spent[key] ?? null;
/** Whether `key` is left out now, found spent. */
export const isSpent = (key) => spentUntil(key) !== null;
/** `key` found spent: left out till `until` (ms), said once each time it's found so. */
export function markSpent(key, until) {
    const k = now();
    const was = k.spent[key];
    k.spent[key] = until;
    later();
    if (!was)
        tell({ key, kind: "spent" });
}
/** Today's counts and the spent marks, by way. */
export function usage() {
    const k = now();
    return { day: k.day, n: { ...k.n }, spent: { ...k.spent } };
}
/** For tests: forgets what's in memory, so the next look reads the file again. */
export function forgetUsage() {
    if (timer)
        clearTimeout(timer);
    timer = null;
    kept = null;
    dirty = false;
}
