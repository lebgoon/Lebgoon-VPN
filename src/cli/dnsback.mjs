// A whole-system session that never stopped (the computer went off with it on, Foxhole killed or crashed) can leave the
// system's DNS pointing at its forwarder, gone with it: then nothing opens, Foxhole included ("You're offline"). Windows
// keeps the NRPT rule that sends every lookup to 127.0.0.1 (global-win32.ts), across a restart too, and macOS a network
// service's DNS server set to it (global-darwin.ts). Both are put back as Foxhole starts (the desktop app's, the CLI's):
// without asking where nothing has to be asked for (Administrator or root already, or the network helper: helper.ts).
// Linux's DNS goes with the session's tun, and Android's with its VPN: nothing's left there.
import { lookup } from "node:dns/promises";
import { DOH_HOST } from "./dns.mjs";
import { directPriv, isPrivileged } from "./global.mjs";
import { RELAY_DNS, dnsBefore, forgetDnsBack, macDnsServers, planMacDnsBack } from "./global-darwin.mjs";
import { nrptRuleLeft, planStaleCleanup, taskExists, taskPriv, windowsSid } from "./global-win32.mjs";
import { helperPriv, helperReady, taskName } from "./helper.mjs";
import { answers } from "./restore.mjs";
/** Whether a lookup gets an answer within a moment. */
const resolves = () => Promise.race([
    lookup(DOH_HOST, { family: 4 }).then(() => true, () => false),
    new Promise((r) => setTimeout(r, 2000, false).unref()),
]);
/** What a session that never stopped left pointing at its DNS forwarder, gone since; null when nothing is. */
export async function strandedDns() {
    if (process.platform === "win32") {
        // a lookup that's answered says no rule's in the way: spares a PowerShell, slow to start, on every start
        if ((await resolves()) || (await answers(53)))
            return null; // answers: a session's forwarder, the rule its own
        const n = await nrptRuleLeft().catch(() => 0);
        return n ? { win: n } : null;
    }
    if (process.platform !== "darwin")
        return null;
    // only what a session of Foxhole's set: a 127.0.0.1 of the user's own (dnscrypt-proxy's, say) is theirs
    const before = dnsBefore();
    if (!Object.keys(before).length)
        return null;
    const dns = await macDnsServers();
    forgetDnsBack(dns); // back already: the relay put them back as Foxhole went
    const left = Object.fromEntries(Object.entries(dns).filter(([service, now]) => service in before && now.trim() === RELAY_DNS));
    // a relay answers: a session's on (the CLI's, say)
    return !Object.keys(left).length || (await answers(53)) ? null : { mac: left, before };
}
/** What puts it back without asking: Administrator or root already, else the network helper. Null: it has to ask. */
export async function quietPriv() {
    if (await isPrivileged())
        return directPriv(true);
    if (process.platform === "win32") {
        // its commands for this are the same in each version of it (helper.ts winScripts): an older one's do as well
        const task = taskName(await windowsSid());
        return (await taskExists(task)) ? taskPriv(task).catch(() => null) : null;
    }
    return process.platform === "darwin" && (await helperReady()) ? helperPriv() : null;
}
/** Puts it back through `priv`, done with it after; true once nothing's left. Looks again first: a wait for a prompt can be long. */
export async function putDnsBack(priv) {
    try {
        const left = await strandedDns();
        if (!left)
            return true; // back meanwhile: Windows' restore task as it started, a relay as its Foxhole went
        if ("win" in left) {
            for (const argv of planStaleCleanup())
                await priv.run(argv, true);
            return (await nrptRuleLeft().catch(() => 1)) === 0;
        }
        for (const argv of planMacDnsBack(left.mac, left.before))
            await priv.run(argv, true);
        const dns = await macDnsServers();
        forgetDnsBack(dns);
        return Object.keys(left.mac).every((service) => dns[service]?.trim() !== RELAY_DNS);
    }
    finally {
        priv.close?.();
    }
}
