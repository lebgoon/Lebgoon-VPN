// User settings, edited in the TUI's Settings popup and kept between runs.
// Command-line flags (--host, --port) still win for the run they're given on.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { userHome } from "./profile.mjs";
import { NO_SPLIT, appOf, parseApp, parseSite } from "./split.mjs";
import { parseBlocker } from "./blocker.mjs";
import { parseMotion } from "./motion.mjs";
import { parseBridge } from "./bridge.mjs";
/** A network that can have a rule: one Foxhole can tell apart (not offline, nor a Wi-Fi whose name it can't see). Pure. */
export const ruleable = (n) => !!n && !/^(Wi-Fi|Wi-Fi · name hidden|Online)$/.test(n);
/** `rules` with `net`'s rule set to `rule` (null: none), or undefined when none are left (the file stays clean). Pure. */
export function withNetRule(rules, net, rule) {
    const { [net]: _, ...rest } = rules ?? {};
    const next = rule === "connect" || rule === "pause" ? { ...rest, [net]: rule } : rest;
    return Object.keys(next).length ? next : undefined;
}
/**
 * What joining network `n` does by `rules`, given the connection (`paused`: by a network's rule): pause there, resume
 * on leaving the network that paused it, connect, or nothing. Pure.
 */
export function onJoin(rules, n, s) {
    if (!ruleable(n))
        return null; // nothing to go by: it may be the same network
    const rule = rules?.[n];
    if (rule === "pause")
        return s.active ? "pause" : null;
    if (s.active)
        return null;
    return s.paused ? "resume" : rule === "connect" ? "connect" : null;
}
/** `list` with `site` hidden or shown again, or undefined when none are left (the file stays clean). Pure. */
export function withHidden(list, site, hide) {
    const next = (list ?? []).filter((x) => x !== site);
    if (hide)
        next.push(site);
    return next.length ? next : undefined;
}
export const DEFAULTS = { share: false, port: 1080, username: "", password: "", split: NO_SPLIT };
const settingsFile = () => join(userHome(), ".config", "lebgoon-vpn", "settings.json");
export const validPort = (n) => Number.isInteger(n) && n >= 1 && n <= 65535;
const isVia = (v) => v === "vpn" || v === "direct";
/** The split rules a file holds, each checked like a typed one; anything else dropped. Pure. */
function parseSplit(v) {
    const o = (v && typeof v === "object" ? v : {});
    const rules = [];
    for (const r of Array.isArray(o.rules) ? o.rules : []) {
        const match = typeof r?.match === "string" ? (appOf(r.match) !== null ? parseApp(r.match) : parseSite(r.match)) : null;
        if (match && isVia(r.via) && !rules.some((x) => x.match === match))
            rules.push({ match, via: r.via });
    }
    // smart (true: Iran's sites, "ru": Russia's), probe and push only when on, to keep the file clean
    return {
        default: isVia(o.default) ? o.default : NO_SPLIT.default,
        rules,
        ...(o.smart === true && { smart: true }),
        ...(o.smart === "ru" && { smart: "ru" }),
        ...(o.probe === true && { probe: true }),
        ...(o.push === true && { push: true }),
    };
}
/** The relay a file holds, if both parts are non-empty strings; else undefined. Pure. */
function parseRelay(v) {
    const o = (v && typeof v === "object" ? v : {});
    return typeof o.deploymentId === "string" && o.deploymentId && typeof o.authKey === "string" && o.authKey
        ? { deploymentId: o.deploymentId, authKey: o.authKey }
        : undefined;
}
/** The user's bridges, in their order: the first, then the others. Pure. */
export const bridgesOf = (s) => (s.bridge ? [s.bridge, ...(s.moreBridges ?? [])] : []);
/** The user's relays, in their order: the first, then the others. Pure. */
export const relaysOf = (s) => (s.relay ? [s.relay, ...(s.moreRelays ?? [])] : []);
/** The settings' fields for `list` as the user's bridges: the first, the others after it; none, neither. Pure. */
export const bridgesPatch = (list) => ({ bridge: list[0], moreBridges: list.length > 1 ? list.slice(1) : undefined });
/** The settings' fields for `list` as the user's relays: the first, the others after it; none, neither. Pure. */
export const relaysPatch = (list) => ({ relay: list[0], moreRelays: list.length > 1 ? list.slice(1) : undefined });
/** The bridges a file holds, each a bridge's link and once, the first (`bridge`) first. Pure. */
function parseBridges(first, more) {
    const all = [first, ...(Array.isArray(more) ? more : [])].map(parseBridge).filter((l) => !!l);
    return [...new Set(all)];
}
/** The relays a file holds, each whole and once (by its Deployment ID), the first (`relay`) first. Pure. */
function parseRelays(first, more) {
    const all = [first, ...(Array.isArray(more) ? more : [])].map(parseRelay).filter((r) => !!r);
    return all.filter((r, i) => all.findIndex((x) => x.deploymentId === r.deploymentId) === i);
}
/** Keeps only well-formed values, falling back to the defaults. Pure. */
export function parseSettings(json) {
    let o = {};
    try {
        const v = JSON.parse(json);
        if (v && typeof v === "object")
            o = v;
    }
    catch {
        /* corrupt file: defaults */
    }
    return {
        share: typeof o.share === "boolean" ? o.share : DEFAULTS.share,
        port: validPort(o.port) ? o.port : DEFAULTS.port,
        username: typeof o.username === "string" ? o.username : DEFAULTS.username,
        password: typeof o.password === "string" ? o.password : DEFAULTS.password,
        split: parseSplit(o.split),
        // kept so a hand-added relay survives the next save; no key at all when unset, to keep the file clean
        ...withoutNone(relaysPatch(parseRelays(o.relay, o.moreRelays))),
        ...(typeof o.relayOn === "boolean" ? { relayOn: o.relayOn } : {}),
        ...withoutNone(bridgesPatch(parseBridges(o.bridge, o.moreBridges))),
        ...(o.proxyOnly === true ? { proxyOnly: true } : {}),
        ...(o.killSwitch === true ? { killSwitch: true } : {}),
        ...(o.smartDns === true ? { smartDns: true } : {}),
        ...(parseNetworks(o.networks) && { networks: parseNetworks(o.networks) }),
        ...(o.lang === "en" || o.lang === "fa" || o.lang === "ru" ? { lang: o.lang } : {}),
        ...(["dark", "light", "ocean", "emerald", "amethyst", "sunset"].includes(o.theme) ? { theme: o.theme } : {}),
        ...(parseHidden(o.hiddenSites) && { hiddenSites: parseHidden(o.hiddenSites) }),
        ...(o.countSites === false && { countSites: false }),
        ...(parseBlocker(o.blocker) && { blocker: parseBlocker(o.blocker) }),
        ...(o.sort === "free" || o.sort === "name" ? { sort: o.sort } : {}),
        ...(parseMotion(o.motion) && { motion: parseMotion(o.motion) }),
    };
}
/** `o` without its fields that are undefined: none at all where it has none, to keep the file and the object clean. Pure. */
const withoutNone = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
/** The hidden sites a file holds, or undefined for none. Pure. */
function parseHidden(v) {
    const ok = [...new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string" && !!x && x.length <= 253) : [])];
    return ok.length ? ok : undefined;
}
/** The network rules a file holds, or undefined for none. Pure. */
function parseNetworks(v) {
    const ok = Object.entries(v && typeof v === "object" ? v : {}).filter(([n, r]) => ruleable(n) && n.length <= 100 && (r === "connect" || r === "pause"));
    return ok.length ? Object.fromEntries(ok) : undefined;
}
/**
 * The login a proxy client at `address` must give, or null for none. Only other devices are
 * asked: apps on this computer, and foxhole's own tun2socks and DNS relay, connect freely. Pure.
 */
export function loginFor(s, address) {
    if (!s.username && !s.password)
        return null;
    const local = !address || address.startsWith("127.") || address === "::1" || address.startsWith("::ffff:127.");
    return local ? null : { username: s.username, password: s.password };
}
export function loadSettings() {
    try {
        return parseSettings(readFileSync(settingsFile(), "utf8"));
    }
    catch {
        return { ...DEFAULTS };
    }
}
/** Throws if the file can't be written; the TUI shows why. Private (0600): it may hold the proxy password. */
export function saveSettings(s) {
    mkdirSync(dirname(settingsFile()), { recursive: true, mode: 0o700 });
    writeFileSync(settingsFile(), JSON.stringify(s, null, 2) + "\n", { mode: 0o600 });
    chmodSync(settingsFile(), 0o600); // mode above only applies when the file is new
}
/**
 * Telegram's link that sets a SOCKS5 proxy: t.me's, for a phone's camera (Telegram takes it even where t.me itself is
 * blocked), or with `app` its own tg:// one, which Telegram on this device opens. Pure.
 */
export function telegramLink(host, port, login, app = false) {
    // %20, not URLSearchParams' "+", for a space: Telegram may not read a "+" as one
    const q = { server: host, port: String(port), ...(login && (login.username || login.password) && { user: login.username, pass: login.password }) };
    return `${app ? "tg://" : "https://t.me/"}socks?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}
/** The address the proxy listens on. */
export const proxyHost = (s) => (s.share ? "0.0.0.0" : "127.0.0.1");
