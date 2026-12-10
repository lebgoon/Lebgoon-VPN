// The badges on the main screen's cards (Shield's New, Split tunneling's Updated), in the desktop and phone apps. Each
// shows on a device till its card's been clicked BADGE_CLICKS times there, or BADGE_DAYS have gone by since the app
// there first showed it (badgesSeen), whichever comes first; then it's gone, by itself. And BADGE_CUTOFF_DAYS after its
// round's day, it's gone everywhere: a device that never showed it (a new install, a phone the app was put on again, a
// version from before it got a year later) doesn't show what was new or updated long ago.
//
// - To show one again, on every device (those that showed it before too), for its clicks and days again: give it a
//   new `round`, the day it's given (YYYY-MM-DD, UTC). One a device has shown before isn't shown there again.
// - To show a badge on another card: add it here, and draw it there (app.js renderBadges, Home.kt Cards).
// - To hide one before its time: take it out of BADGES.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { userHome } from "./profile.mjs";
export const BADGES = [
    { card: "shield", word: "new", round: "2026-11-20" },
    { card: "split", word: "updated", round: "2026-11-24" },
    // which locations work here, the quickest first, and "Fastest here": on the Location card, and a wide window's Locations
    { card: "locations", word: "updated", round: "2026-11-25" },
    { card: "killswitch", word: "new", round: "2026-12-09" }, // a computer's (a phone has none)
];
export const BADGE_DAYS = 14;
export const BADGE_CLICKS = 5;
export const BADGE_CUTOFF_DAYS = 60;
const DAY = 86_400_000;
/** When a round's badge is shown nowhere any more (ms since 1970): BADGE_CUTOFF_DAYS after its day; NaN for one that isn't a day. Pure. */
export const cutoffOf = (b) => (/^\d{4}-\d{2}-\d{2}$/.test(b.round) ? Date.parse(`${b.round}T00:00:00Z`) + BADGE_CUTOFF_DAYS * DAY : NaN);
const roundOf = (b) => `${b.card}@${b.round}`;
/** A badge's round as shown here, if it was: one first shown later than `now` (a clock set back since) starts again. Pure. */
const shownAt = (seen, b, now) => {
    const s = seen[roundOf(b)];
    return s && s.at <= now ? s : undefined;
};
/**
 * The badges shown at `now`, by card: before their round's cutoff, those not shown here yet, or shown less than
 * BADGE_DAYS ago and clicked less than BADGE_CLICKS times. Pure.
 */
export function shownBadges(badges, seen, now) {
    const out = {};
    for (const b of badges) {
        if (!(now < cutoffOf(b)))
            continue; // past it, or no day to go by
        const s = shownAt(seen, b, now);
        if (!s || (now - s.at < BADGE_DAYS * DAY && s.clicks < BADGE_CLICKS))
            out[b.card] = b.word;
    }
    return out;
}
/** `seen` with `cards`' badges shown at `now`: those shown before keep their first time and clicks. Other rounds stay, so an old one never comes back. Pure. */
export function withSeen(badges, seen, cards, now) {
    const out = { ...seen };
    for (const b of badges)
        if (cards.includes(b.card) && !shownAt(seen, b, now))
            out[roundOf(b)] = { at: now, clicks: 0 };
    return out;
}
/** `seen` with `card` clicked at `now`, if it has a badge: shown then, if it wasn't before. Pure. */
export function withClick(badges, seen, card, now) {
    const b = badges.find((x) => x.card === card);
    if (!b)
        return seen;
    const s = shownAt(seen, b, now) ?? { at: now, clicks: 0 };
    return { ...seen, [roundOf(b)]: { at: s.at, clicks: Math.min(s.clicks + 1, BADGE_CLICKS) } };
}
/** What a file holds of the rounds shown: each with its time and clicks, the rest dropped. Pure. */
export function parseSeen(text) {
    try {
        const o = JSON.parse(text ?? "");
        if (!o || typeof o !== "object" || Array.isArray(o))
            return {};
        const ok = (v) => {
            const s = v;
            return !!s && typeof s === "object" && Number.isFinite(s.at) && Number.isInteger(s.clicks) && s.clicks >= 0;
        };
        return Object.fromEntries(Object.entries(o).filter(([k, v]) => k.length <= 100 && ok(v)).map(([k, v]) => [k, { at: v.at, clicks: v.clicks }]));
    }
    catch {
        return {};
    }
}
const file = () => join(userHome(), ".config", "lebgoon-vpn", "badges.json");
let seen;
const kept = () => {
    if (seen === undefined) {
        try {
            seen = parseSeen(readFileSync(file(), "utf8"));
        }
        catch {
            seen = {}; // none yet
        }
    }
    return seen;
};
/** `next` kept, here and in the file, if it's changed. One that can't be written is only kept for this run. */
function keep(next) {
    if (JSON.stringify(next) === JSON.stringify(kept()))
        return;
    seen = next;
    try {
        mkdirSync(dirname(file()), { recursive: true, mode: 0o700 });
        writeFileSync(file(), JSON.stringify(next, null, 2) + "\n");
    }
    catch {
        /* kept for this run */
    }
}
/** The badges to show now, by card (Controller.state's `badges`). */
export const badges = (now = Date.now()) => shownBadges(BADGES, kept(), now);
/** The app has shown these cards' badges (on screen, the main screen's): their days start, if they hadn't. */
export function badgesSeen(cards, now = Date.now()) {
    keep(withSeen(BADGES, kept(), Array.isArray(cards) ? cards.filter((c) => typeof c === "string") : [], now));
}
/** A card's been clicked: one click less for its badge, if it has one. */
export function badgeClicked(card, now = Date.now()) {
    if (typeof card === "string")
        keep(withClick(BADGES, kept(), card, now));
}
