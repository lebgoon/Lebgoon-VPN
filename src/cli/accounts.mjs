// Foxhole's Mozilla accounts (accounts.json, readable only by the user): the ones it signed in to itself, their
// sessions kept here, and Firefox's own sign-in, read from Firefox's profile as each token is made (as before there
// was a list). One is in use, and stays so for the next start: the VPN's token comes from it.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FirefoxAuth, RefreshAuth, SessionAuth, destroyToken, fxaPost } from "./auth.mjs";
import { findAccount, userHome } from "./profile.mjs";
/** Firefox's sign-in, in the list. */
export const FIREFOX = "firefox";
/** Less data left than this (bytes): the window and the TUI offer another account. */
export const LOW_DATA = 500n * 1024n * 1024n;
const PHONE = process.platform === "android"; // no Firefox there: own accounts only
const configDir = () => join(userHome(), ".config", "lebgoon-vpn");
const accountsFile = () => join(configDir(), "accounts.json");
const isOwn = (a) => {
    const o = a;
    const hex = (t) => typeof t === "string" && /^[0-9a-f]{64}$/.test(t);
    return typeof o?.uid === "string" && !!o.uid && typeof o.email === "string" && (hex(o.sessionToken) || hex(o.refreshToken));
};
/** An account as it's kept: its uid, email, and its session or refresh token. */
const keep = ({ uid, email, sessionToken, refreshToken }) => (sessionToken ? { uid, email, sessionToken } : { uid, email, refreshToken });
/** A file's accounts, the well-formed ones; null if it isn't one. Pure. */
export function parseAccounts(json) {
    let o;
    try {
        o = JSON.parse(json);
    }
    catch {
        return null;
    }
    if (!o || typeof o !== "object")
        return null;
    const own = Array.isArray(o.own) ? o.own.filter(isOwn).map(keep) : [];
    const firefox = o.firefox === true && !PHONE;
    const ids = [...(firefox ? [FIREFOX] : []), ...own.map((a) => a.uid)];
    const current = typeof o.current === "string" && ids.includes(o.current) ? o.current : (ids[0] ?? null);
    const lowSeen = {};
    for (const [k, v] of Object.entries(o.lowSeen && typeof o.lowSeen === "object" ? o.lowSeen : {}))
        if (typeof v === "string")
            lowSeen[k] = v;
    return { current, firefox, own, lowSeen };
}
/**
 * Before accounts.json, from an earlier version. A computer's used Firefox's sign-in (or a token got from it): it
 * carries on with it, without asking. A phone's kept its own sign-in where Firefox keeps one: it's the first account.
 * Otherwise, a first start: none yet.
 */
function migrate() {
    const none = { current: null, firefox: false, own: [], lowSeen: {} };
    if (PHONE) {
        try {
            const { accountData: a } = JSON.parse(readFileSync(join(userHome(), ".mozilla", "firefox", "foxhole.default", "signedInUser.json"), "utf8"));
            if (isOwn(a))
                return { ...none, current: a.uid, own: [keep(a)] };
        }
        catch { }
        return none;
    }
    const used = ["settings.json", "token", "country"].some((f) => existsSync(join(configDir(), f)));
    return used ? { ...none, current: FIREFOX, firefox: true } : none;
}
export function loadAccounts() {
    if (existsSync(accountsFile())) {
        try {
            const a = parseAccounts(readFileSync(accountsFile(), "utf8"));
            if (a)
                return a;
        }
        catch { }
    }
    const a = migrate();
    if (a.current)
        saveAccounts(a); // once: from now on the file says
    return a;
}
/** Private (0600): it holds the sessions. Throws if it can't be written. */
export function saveAccounts(a) {
    mkdirSync(configDir(), { recursive: true, mode: 0o700 });
    const tmp = `${accountsFile()}.tmp`;
    writeFileSync(tmp, JSON.stringify(a, null, 2) + "\n", { mode: 0o600 });
    renameSync(tmp, accountsFile());
}
/** Adds (or renews) one Foxhole signed in to itself, and uses it. Pure. */
export function withOwn(a, acct) {
    const own = [...a.own.filter((x) => x.uid !== acct.uid), acct];
    return { ...a, own, current: acct.uid };
}
/** Takes one off the list (Firefox's: Foxhole stops reading it; Firefox stays signed in). Pure. */
export function without(a, id) {
    const own = a.own.filter((x) => x.uid !== id);
    const firefox = a.firefox && id !== FIREFOX;
    const ids = [...(firefox ? [FIREFOX] : []), ...own.map((x) => x.uid)];
    return { ...a, own, firefox, current: a.current !== id ? a.current : (ids[0] ?? null) };
}
/** Puts Firefox's sign-in on the list, and uses it. Pure. */
export const withFirefox = (a) => ({ ...a, firefox: !PHONE, current: PHONE ? a.current : FIREFOX });
/** The VPN token's source for an account; null for one not on the list (or Firefox's, signed out or unreadable). */
export function authFor(a, id) {
    if (id === FIREFOX) {
        const f = a.firefox ? findAccount() : null;
        return f?.signedIn ? new FirefoxAuth(f) : null;
    }
    const own = a.own.find((x) => x.uid === id);
    return !own ? null : own.sessionToken ? new SessionAuth(() => own.sessionToken) : new RefreshAuth(own.refreshToken);
}
/** takeSent's: the account's on the list already (`id`: its own, or FIREFOX), its sign-in still good. Said to the sender as it is. */
export class AlreadySignedIn extends Error {
    id;
    email;
    constructor(id, email) {
        super(`the other device is already signed in with ${email}`);
        this.id = id;
        this.email = email;
    }
}
/**
 * A sign-in another device sent this one (tvpair.ts), for the list `a`: checked with Mozilla first, whose refusal is
 * thrown (the sender's told, and ends the sign-in it made); one sent with its first VPN token, by that alone (it was
 * made a moment ago), which is kept to connect with (auth.ts RefreshAuth): where Mozilla's account server can't be
 * reached (Iran), nothing else would. The account's on the list already, its sign-in still good: it stays as it is,
 * a full sign-in not given up for a VPN-only one, and AlreadySignedIn is thrown. One that has ended (or can't be
 * checked), the new one takes its place. withSent puts what's taken on the list as it is by then; the one it replaces
 * is signed out once the list's saved (it leaves the account's devices list).
 */
export async function takeSent(a, sent) {
    const acct = { uid: sent.uid, email: sent.email, refreshToken: sent.refreshToken };
    // as the file keeps one, and nothing a terminal would take for more than letters
    if (!isOwn(acct) || /[\x00-\x1f\x7f-\x9f]/.test(acct.uid + acct.email))
        throw new Error("that isn't a sign-in Foxhole can keep");
    const same = (x) => x.uid === acct.uid || (!!x.email && x.email.toLowerCase() === acct.email.toLowerCase());
    const twin = a.own.find(same);
    // asked of Mozilla: a sent sign-in's kept token isn't proof (it outlives a sign-out at Mozilla by a day at most)
    const good = (auth) => (auth instanceof RefreshAuth ? auth.stillGood(AbortSignal.timeout(15_000)) : auth ? auth.getAccessToken(AbortSignal.timeout(15_000)).then(() => true, () => false) : false);
    // the two asked at once: the sender waits half a minute for its answer
    const auth = new RefreshAuth(acct.refreshToken, sent.access);
    const [, kept] = await Promise.all([auth.getAccessToken(AbortSignal.timeout(15_000)), twin ? good(authFor(a, twin.uid)) : false]);
    const firefox = !twin && a.firefox ? findAccount() : null; // on the list: reading it was allowed
    const already = twin && kept ? new AlreadySignedIn(twin.uid, twin.email) : firefox?.signedIn && same(firefox) ? new AlreadySignedIn(FIREFOX, firefox.email ?? acct.email) : null;
    if (already)
        auth.forget(); // not taken: its first token isn't kept either
    if (already)
        throw already;
    return { account: acct, replaced: twin ?? null };
}
/** What takeSent took, on the list as it is when it's saved (it may have changed while Mozilla was asked): in the place of the one it replaces, and in use. Pure. */
export const withSent = (a, { account, replaced }) => withOwn(replaced ? without(a, replaced.uid) : a, account);
/**
 * Firefox's account, where it can be read without asking: not on macOS, whose privacy protection would ask the user
 * first (or want Full Disk Access). Null: not known.
 */
export function peekFirefox() {
    if (process.platform === "darwin" || PHONE)
        return null;
    const f = findAccount();
    return f?.signedIn && !f.blocked ? f.email : null;
}
/** Signs an account out at Mozilla (it leaves the account's devices list); quietly, as the account goes from here anyway. */
export async function signOut(a) {
    if (a.refreshToken)
        return destroyToken(a.refreshToken);
    if (!a.sessionToken)
        return;
    new SessionAuth(() => a.sessionToken).forget(); // its kept token goes too
    await fxaPost("/session/destroy", {}, a.sessionToken, AbortSignal.timeout(10_000)).catch(() => { });
}
