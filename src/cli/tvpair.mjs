// Signing a TV in from a computer or phone that has Foxhole (Android TV, mobile/); a phone or a computer too, where
// that's picked over Mozilla's own sign-in ("the TV" below is whichever waits). The TV waits on the local network,
// its screen showing a QR code (its address, its key and a secret) and a 6-character code. The other device, signed
// in, finds it (from the QR code, or by looking for it on its own network with the code) and sends it a sign-in of
// its own: a VPN-only refresh token (auth.ts), encrypted to the TV's key (X25519, AES-GCM) with the secret, or with
// the code stretched by scrypt, so what's sent can't be read on the network, nor the code guessed from it offline.
// Its bridge (bridge.ts) and VPN relay (httprelay.ts) can come with it, with Relay's switch as it's there: a TV needs
// them where Mozilla is blocked or refuses the country, or Firefox VPN's locations are; and a TV or phone can wait the
// same way for them alone, later (made on a computer: a phone or TV can't make one). An older Foxhole takes the relay
// alone: one that takes a bridge too says so as it's asked (`ways`), and in its answer.
import { createCipheriv, createDecipheriv, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes, randomInt, scrypt } from "node:crypto";
import http from "node:http";
import { networkInterfaces } from "node:os";
import { parseBridge } from "./bridge.mjs";
/** The port a TV waits on. */
export const TV_PORT = 47533;
const PATH = "/foxhole-tv";
const INFO = "foxhole tv sign-in v1";
/** The code's letters and digits: none that look alike (0 O, 1 I L). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** Wrong codes a TV takes before it shows a new one. */
const TRIES = 5;
// what a waiting device answers a sender it turns away; the sender says them itself, by the status (an older one's "the TV" may be a phone)
const BUSY = "the other device is taking a sign-in already";
const OLD_QR = "that QR code isn't the one on the other screen anymore";
const WRONG_CODE = "that isn't the code on the other screen";
/** The relay in a message, if it's one: a Deployment ID as the setup takes them, and a key. Pure. */
function relayIn(v) {
    const r = v;
    const id = typeof r?.deploymentId === "string" ? r.deploymentId : "";
    const key = typeof r?.authKey === "string" ? r.authKey : "";
    return /^[\w-]{20,200}$/.test(id) && key.length > 0 && key.length <= 200 && key === key.trim() ? { deploymentId: id, authKey: key } : null;
}
/**
 * The first VPN token in a message, if it's one: sent with the seconds it has left (`ttl`), not when it expires, as the
 * two devices' clocks needn't agree; here, when it expires by this one's. Pure but for the clock.
 */
function accessIn(v) {
    const a = v;
    const ok = typeof a?.token === "string" && /^[\x21-\x7e]{1,4096}$/.test(a.token) && typeof a.ttl === "number" && a.ttl > 0 && a.ttl <= 30 * 86400;
    return ok ? { token: a.token, expires: Date.now() + a.ttl * 1000 } : null;
}
const b64 = (b) => b.toString("base64url");
const unb64 = (s) => Buffer.from(s, "base64url");
const rawPub = (k) => unb64(k.export({ format: "jwk" }).x);
const importPub = (raw) => createPublicKey({ key: { kty: "OKP", crv: "X25519", x: b64(raw) }, format: "jwk" });
/** The code as typed: capitals, without spaces or dashes; null if it can't be one. Pure. */
export function normalizeCode(text) {
    const c = text.toUpperCase().replace(/[\s-]/g, "");
    return c.length === 6 && [...c].every((ch) => ALPHABET.includes(ch)) ? c : null;
}
/** The code, stretched (scrypt, salted with the TV's key): each guess costs about 100 ms and 32 MB. */
const stretch = (code, tvPub) => new Promise((resolve, reject) => scrypt(code, Buffer.concat([Buffer.from(INFO), tvPub]), 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));
/** The message's key: both keys' shared secret, and the QR code's secret or the stretched code. */
const messageKey = (shared, proof, tvPub, pub) => Buffer.from(hkdfSync("sha256", Buffer.concat([shared, proof]), Buffer.concat([tvPub, pub]), INFO, 32));
/**
 * Waits for a sign-in from another device (`want`: or a bridge and relay alone), on `port` of every interface. `accept`
 * takes what was sent (a sign-in, a bridge, a relay with Relay's switch, or some of those; and the sender's name), and
 * resolves once it's in use (rejects: the sender is told why). `changed`: a new code.
 */
export async function waitForSignIn(opts) {
    const port = opts.port ?? TV_PORT;
    const want = opts.want ?? "signin";
    const fresh = async () => {
        const { privateKey, publicKey } = generateKeyPairSync("x25519");
        const pub = rawPub(publicKey);
        const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
        return { privateKey, pub, code, secret: randomBytes(16), codeKey: await stretch(code, pub), failures: 0 };
    };
    let keys = await fresh();
    let busy = false; // one sign-in at a time
    let stopped = false;
    const answer = (res, status, body) => res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
    const server = http.createServer((req, res) => {
        const path = (req.url ?? "/").split("?")[0];
        if (stopped)
            return answer(res, 404, { error: "not here" }); // on a connection that outlived the wait
        // ways: it takes a bridge too, and Relay's switch (an older one says nothing of it, and takes the relay alone)
        if (req.method === "GET" && path === PATH)
            return answer(res, 200, { foxhole: 1, name: opts.name, pub: b64(keys.pub), want, ways: 1 });
        if (req.method === "GET")
            return void res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page(opts.name, want));
        if (req.method !== "POST" || path !== PATH)
            return answer(res, 404, { error: "not here" });
        let body = "";
        req.setEncoding("utf8");
        req.on("data", (c) => ((body += c), body.length > 16_384 && req.destroy()));
        req.on("end", async () => {
            if (busy)
                return answer(res, 409, { error: BUSY });
            busy = true;
            try {
                const m = JSON.parse(body);
                const pub = unb64(String(m.pub ?? ""));
                const proof = m.via === "qr" ? keys.secret : keys.codeKey;
                let message;
                try {
                    const key = messageKey(diffieHellman({ privateKey: keys.privateKey, publicKey: importPub(pub) }), proof, keys.pub, pub);
                    const all = unb64(String(m.ct ?? ""));
                    const d = createDecipheriv("aes-256-gcm", key, unb64(String(m.iv ?? "")));
                    d.setAAD(Buffer.from(INFO));
                    d.setAuthTag(all.subarray(all.length - 16));
                    message = JSON.parse(Buffer.concat([d.update(all.subarray(0, all.length - 16)), d.final()]).toString("utf8"));
                }
                catch {
                    // a wrong code (or a damaged message): after a few, a new code, so they can't be tried one by one
                    if (++keys.failures >= TRIES)
                        (keys = await fresh()), opts.changed();
                    return answer(res, 403, { error: m.via === "qr" ? OLD_QR : WRONG_CODE });
                }
                const { uid, email, refreshToken, from } = message;
                const access = accessIn(message.access); // an older Foxhole sends none
                // a relay alone is waited for: a sign-in sent along isn't taken
                const account = want === "signin" && [uid, email, refreshToken].every((v) => typeof v === "string" && v) ? { uid, email, refreshToken, ...(access && { access }) } : null;
                const relay = relayIn(message.relay);
                const relayOn = relay && typeof message.relayOn === "boolean" ? message.relayOn : null; // an older Foxhole's: none
                const bridge = parseBridge(message.bridge);
                const list = (v) => (Array.isArray(v) ? v.slice(0, 20) : []);
                const moreRelays = relay ? list(message.moreRelays).map(relayIn).filter((r) => !!r && r.deploymentId !== relay.deploymentId) : [];
                const moreBridges = bridge ? list(message.moreBridges).map(parseBridge).filter((l) => !!l && l !== bridge) : [];
                // an older Foxhole sends a sign-in only
                if (want === "relay" && !relay && !bridge)
                    return answer(res, 400, { error: "it's waiting for a bridge or a VPN relay, and none came: update Foxhole on this device, or set them up first" });
                if (!account && !relay && !bridge)
                    return answer(res, 400, { error: "no account in it" });
                // the sender's name goes on this device's screen, a terminal's too: no control characters in it
                await opts.accept({ account, relay, relayOn, bridge, moreRelays, moreBridges }, typeof from === "string" ? from.replace(/[\x00-\x1f\x7f-\x9f]/g, "").slice(0, 80) : "");
                answer(res, 200, { ok: true, name: opts.name, account: !!account, relay: !!relay, bridge: !!bridge });
            }
            catch (err) {
                answer(res, 400, { error: err.message });
            }
            finally {
                busy = false;
            }
        });
    });
    await new Promise((resolve, reject) => server.once("error", reject).listen(port, "0.0.0.0", () => resolve()));
    return {
        waiting: () => {
            const host = opts.host();
            return { code: keys.code, host, link: host ? `http://${host}:${port}/#${b64(keys.secret)}.${b64(keys.pub)}` : null };
        },
        stop: () => {
            // for good, at once: before Node 19 a closed server keeps the connections it has, and a sender that asked a
            // moment ago would go on reaching this wait (its old code and key) instead of none, or of the next one
            stopped = true;
            server.close();
            server.closeIdleConnections();
        },
    };
}
/** The page a phone's camera app opens from the QR code: open it in Foxhole (Android), or how to. */
function page(name, want) {
    const tv = name.replace(/[<>&"']/g, "");
    const relay = want === "relay";
    const title = relay ? `Send your bridge and relay to ${tv}` : `Sign in ${tv}`;
    const it = /\btv\b/i.test(tv) ? "the TV" : "it";
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>body{font:17px/1.5 system-ui,sans-serif;background:#07060c;color:#f6f3fb;margin:0;padding:32px 24px;text-align:center}
a{display:inline-block;margin:18px 0;padding:14px 26px;border-radius:14px;background:${relay ? "#9b4dff" : "#ff7a1a"};color:#fff;font-weight:700;text-decoration:none}p{color:#cfc8dc}</style></head>
<body><h2>${title}</h2><p>${relay ? "Open this in <b>Foxhole</b>, with your bridge or VPN relay set up, to send them." : `Open this in <b>Foxhole</b>, signed in, to send ${it} a sign-in.`}</p>
<a id="open" href="#">Open in Foxhole</a>
<p>No button? Open Foxhole on this phone or a computer on the same Wi-Fi: <b>${relay ? "Settings → Bridge or Relay → Send to a TV or phone" : "Settings → Sign in a TV or phone"}</b>, and scan the code there or type the code shown on the other screen.</p>
<script>document.getElementById("open").href="intent://tv?l="+encodeURIComponent(location.href)+"#Intent;scheme=foxhole;package=io.github.diercohen.foxhole;end";</script>
</body></html>`;
}
/** The TV in a QR code's link (or one the app was opened with); null if it isn't one. Pure. */
export function parseTvLink(text) {
    let url;
    try {
        url = new URL(text.trim());
    }
    catch {
        return null;
    }
    const [secret, pub] = url.hash.slice(1).split(".");
    if (url.protocol !== "http:" || !secret || !pub || unb64(pub).length !== 32 || unb64(secret).length !== 16)
        return null;
    return { host: url.hostname, port: Number(url.port) || 80, name: "", pub, want: "signin", secret };
}
/** This device's local networks: its address on each, and the /24 around it. */
function lanAddresses() {
    const out = [];
    for (const [name, addrs] of Object.entries(networkInterfaces())) {
        if (/^(lo|docker|br-|veth|virbr|tun|tap|wg|utun|ppp|tailscale|zt|foxhole|vEthernet|Loopback)/i.test(name))
            continue;
        for (const a of addrs ?? [])
            if (a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."))
                out.push(a.address);
    }
    return out;
}
/** Asks one address whether a TV waits there; its details, or null. */
async function ask(host, port, ms) {
    try {
        const res = await fetch(`http://${host}:${port}${PATH}`, { signal: AbortSignal.timeout(ms) });
        const d = (await res.json());
        // an older TV says nothing of what it wants (a sign-in), nor whether it takes a bridge (it doesn't)
        return d.foxhole === 1 && typeof d.pub === "string" ? { host, port, name: String(d.name ?? "TV"), pub: d.pub, want: d.want === "relay" ? "relay" : "signin", ways: d.ways === 1 } : null;
    }
    catch {
        return null;
    }
}
/**
 * The TVs waiting on this device's networks: every address of the /24 around each of its own is asked at once.
 * ponytail: a /24 only; a bigger network's TV elsewhere in it is found from its QR code.
 */
export async function findTvs(ms = 2500) {
    const hosts = new Set();
    for (const a of lanAddresses()) {
        const base = a.split(".").slice(0, 3).join(".");
        for (let i = 1; i < 255; i++)
            if (`${base}.${i}` !== a)
                hosts.add(`${base}.${i}`);
    }
    const found = await Promise.all([...hosts].map((h) => ask(h, TV_PORT, ms)));
    return distinctTvs(found.filter((t) => !!t));
}
/**
 * Those found, each device once: one with two addresses on the network (a computer on a cable and Wi-Fi) answers at
 * both, with the one key, and would be sent to twice (a mistyped code counted twice, its answer lost under the
 * second's). Pure.
 */
export const distinctTvs = (found) => found.filter((t, i) => found.findIndex((x) => x.pub === t.pub) === i);
/** The TV's details again, from its QR code's address (its name, and that it's still waiting). */
export const askTv = (tv, ms = 4000) => ask(tv.host, tv.port, ms);
/**
 * Those found a while ago, each asked again: its key as it is now. A device's key changes with its code (a new one
 * after 5 wrong ones, or its screen opened again), and the code it shows now, sent with the key from before, is
 * turned away as a wrong one. Those no longer waiting are left out.
 */
export async function askAgain(found, ms = 4000) {
    const now = await Promise.all(found.map((tv) => ask(tv.host, tv.port, ms)));
    return distinctTvs(now.filter((t) => !!t));
}
/**
 * Sends `account`, and/or the bridge and relay (with Relay's switch), to `tv`, with its QR code's secret or the code
 * typed. Resolves, once the TV is signed in or has them, with what it took (one waiting for a bridge and relay alone
 * leaves a sign-in; an older one, the bridge); rejects with the TV's answer (a wrong code: "that isn't the code on the TV").
 */
export async function sendToTv(tv, proofOf, what, from) {
    const tvPub = unb64(tv.pub);
    const { privateKey, publicKey } = generateKeyPairSync("x25519");
    const pub = rawPub(publicKey);
    const code = proofOf.code ? normalizeCode(proofOf.code) : null;
    if (!tv.secret && !code)
        throw new Error("the code is 6 letters and digits, as on the other screen");
    const proof = tv.secret ? unb64(tv.secret) : await stretch(code, tvPub);
    const key = messageKey(diffieHellman({ privateKey, publicKey: importPub(tvPub) }), proof, tvPub, pub);
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", key, iv);
    c.setAAD(Buffer.from(INFO));
    // the account's fields at the top, as a TV of Foxhole 1.1 reads them (it leaves the relay, and the first token)
    const { access, ...account } = what.account ?? {};
    const first = access && { access: { token: access.token, ttl: Math.floor((access.expires - Date.now()) / 1000) } };
    const ways = {
        ...(what.relay && { relay: what.relay, ...(what.moreRelays?.length && { moreRelays: what.moreRelays }), ...(typeof what.relayOn === "boolean" && { relayOn: what.relayOn }) }),
        ...(what.bridge && { bridge: what.bridge, ...(what.moreBridges?.length && { moreBridges: what.moreBridges }) }),
    };
    const ct = Buffer.concat([c.update(JSON.stringify({ ...account, ...first, ...ways, from }), "utf8"), c.final(), c.getAuthTag()]);
    const res = await fetch(`http://${tv.host}:${tv.port}${PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pub: b64(pub), via: tv.secret ? "qr" : "code", iv: b64(iv), ct: b64(ct) }),
        signal: AbortSignal.timeout(30_000), // the TV checks the sign-in with Mozilla first
    });
    const d = (await res.json().catch(() => ({})));
    if (res.status === 403)
        throw new Error(tv.secret ? OLD_QR : WRONG_CODE);
    if (res.status === 409)
        throw new Error(BUSY);
    if (!res.ok || !d.ok)
        throw new Error(d.error ?? `the other device answered ${res.status}`);
    // a TV of Foxhole 1.1 says nothing of it: it takes the sign-in, and leaves the relay; an older one leaves the bridge
    return { account: d.account ?? !!what.account, relay: d.relay ?? false, bridge: d.bridge ?? false };
}
