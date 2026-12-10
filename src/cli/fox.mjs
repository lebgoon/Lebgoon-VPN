import { useColor } from "./ui.mjs";

// 31x26 pixel mascot badge: Natsuki's twin-ribbon silhouette inside a sakura shield ring
// W: bright pearl-blush rim, w: glowing sakura-white ribbon highlight, c: vivid strawberry-pink ribbon,
// l: sakura-pink upper arc, b: rose-pink mid tone, d: deep berry lower arc, n: plum shadow
const ART = [
  "...............................",
  "..........WW.......WW..........",
  ".........WccW.....WccW.........",
  "........WccccW...WccccW........",
  "........WcccwwW.WwwcccW........",
  ".........WccwwwwwwwccW.........",
  "..........WllwwwwwllW..........",
  "........llll.ccccc.llll........",
  ".......llll..wwwww..llll.......",
  "......llll..ccccccc..llll......",
  "......lll..ccccccccc..lll......",
  ".....llll..ccwwwwwcc..llll.....",
  ".....bbb...cwwwwwwwc...bbb.....",
  ".....bbb...ccccccccc...bbb.....",
  ".....bbb....ccccccc....bbb.....",
  "......bbb....ccccc....bbb......",
  "......bbbb....ccc....bbbb......",
  "......bbbb...........bbbb......",
  ".......ddd...........ddd.......",
  "........ddd.........ddd........",
  ".........dddd.....dddd.........",
  "..........ddddddddddd..........",
  "............ddddddd............",
  "...............................",
  "...............................",
  "...............................",
];

const M = 6;
export const FOX_W = ART[0].length + 2 * M;
export const FOX_H = ART.length / 2;

// 256-color sakura & berry palettes when active, muted rose-slate when disconnected
const PINK = { W: 225, w: 231, c: 205, l: 218, b: 211, d: 162, n: 89 };
const ASH = { W: 252, w: 254, c: 249, l: 247, b: 244, d: 241, n: 238 };
const LIGHTER = { 225: 231, 205: 219, 218: 225, 211: 218, 162: 205, 89: 162, 250: 255, 247: 252 };

const DOT = [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [1, 3], [2, 3]];
const ZZZ = [[36, 4, "z"], [38, 2, "z"], [40, 0, "Z"]];
const SPARKS = [[8, 4], [34, 4], [4, 12], [38, 12], [7, 22], [35, 22]];
const TWINKLE = [[[0, 0]], [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]], [[0, 0]], [], [], [], []];

/**
 * LEBGOON VPN sakura ribbon emblem in a mood at time t (ms): FOX_H lines, each FOX_W columns wide.
 */
export function fox(mood, t, plain = false, relay = false) {
  plain ||= !useColor;
  const pal = mood === "off" ? ASH : PINK;
  const px = ART.map((row) => Array.from({ length: FOX_W }, (_, x) => pal[row[x - M]] ?? null));

  if (mood === "waiting") {
    const at = (t / 25) % 85;
    for (const [y, row] of px.entries()) {
      for (const [x, c] of row.entries()) {
        if (c !== null && LIGHTER[c] && Math.abs(x + y - at) < 2.5)
          row[x] = LIGHTER[c];
      }
    }
  } else if (mood === "proxy" || mood === "global") {
    const at = (t / 35) % 45;
    for (let y = 1; y < 25; y++) {
      for (let x = M + 8; x <= M + 23; x++) {
        const cur = px[y][x];
        if (cur !== null && LIGHTER[cur] && Math.abs((24 - y) - at * 0.6) < 2)
          px[y][x] = LIGHTER[cur];
      }
    }
  }

  const dot = {
    off: null,
    waiting: t % 800 < 400 ? 218 : null,
    proxy: relay ? [141, 135, 99, 135] : [205, 212, 218, 212],
    global: relay ? [177, 171, 135, 171] : [198, 205, 212, 205],
  }[mood];

  const dotColor = Array.isArray(dot) ? dot[Math.floor(t / 400) % 4] : dot;
  if (dotColor !== null) {
    for (const [x, y] of DOT) px[20 + y][M + 24 + x] = dotColor;
  }

  if (mood === "global") {
    for (const [i, [x, y]] of SPARKS.entries()) {
      for (const [dx, dy] of TWINKLE[(Math.floor(t / 180) + i * 3) % TWINKLE.length]) {
        if (px[y + dy] && x + dx >= 0 && x + dx < FOX_W) {
          px[y + dy][x + dx] = i % 2 ? 231 : relay ? 183 : 219;
        }
      }
    }
  }

  const text = new Map();
  if (mood === "off") {
    for (const [x, y, z] of ZZZ.slice(0, Math.floor(t / 700) % 4)) {
      text.set(`${x},${y}`, [z === "Z" ? 218 : 211, z]);
    }
  }
  return cells(px, text, plain ? pal.n : null);
}

function cells(px, text, dark) {
  const lines = [];
  for (let y = 0; y < px.length; y += 2) {
    let line = "";
    let style = "";
    for (let x = 0; x < FOX_W; x++) {
      let [top, bottom] = [px[y][x], px[y + 1][x]];
      if (dark !== null)
        [top, bottom] = [top, bottom].map((c) => (c === null || c === dark ? null : 0));
      const tx = text.get(`${x},${y / 2}`);
      const [fg, bg, ch] = tx
        ? [tx[0], null, tx[1]]
        : top === null
          ? [bottom, null, bottom === null ? " " : "▄"]
          : [top, bottom === top ? null : bottom, bottom === top ? "█" : "▀"];
      const next = dark === null ? [fg === null ? "" : `38;5;${fg}`, bg === null ? "" : `48;5;${bg}`].filter(Boolean).join(";") : "";
      if (next !== style)
        line += `\x1b[0${next && ";"}${next}m`;
      style = next;
      line += ch;
    }
    lines.push(style ? line + "\x1b[0m" : line);
  }
  return lines;
}
