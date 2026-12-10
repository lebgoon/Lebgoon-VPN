export interface MarkdownSpan {
  text: string;
  href?: string;
  bold?: boolean;
  code?: boolean;
}

export interface MarkdownBlock {
  kind: "p" | "img" | "video";
  src?: string;
  alt?: string;
  spans: MarkdownSpan[];
}

export function httpsUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" && Boolean(u.hostname);
  } catch {
    return false;
  }
}

function parseSpans(line: string): MarkdownSpan[] {
  const spans: MarkdownSpan[] = [];
  const tokenRe = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
  let last = 0;
  for (const match of line.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    if (idx > last) spans.push({ text: line.slice(last, idx) });
    if (match[1] && match[2]) {
      spans.push({ text: match[1], href: httpsUrl(match[2]) ? match[2] : undefined });
    } else if (match[3]) {
      spans.push({ text: match[3], bold: true });
    } else if (match[4]) {
      spans.push({ text: match[4], code: true });
    }
    last = idx + match[0].length;
  }
  if (last < line.length) spans.push({ text: line.slice(last) });
  return spans.length ? spans : [{ text: line }];
}

export function markdownBlocks(md: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const chunks = md.split(/\r?\n\r?\n+/);
  for (const rawChunk of chunks) {
    const chunk = rawChunk.trim();
    if (!chunk) continue;
    const imgMatch = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(chunk);
    if (imgMatch) {
      blocks.push({ kind: "img", alt: imgMatch[1], src: imgMatch[2], spans: [] });
      continue;
    }
    const videoMatch = /^@\[video\]\(([^)\s]+)\)$/.exec(chunk);
    if (videoMatch) {
      blocks.push({ kind: "video", src: videoMatch[1], spans: [] });
      continue;
    }
    blocks.push({
      kind: "p",
      spans: parseSpans(chunk.replace(/\r?\n/g, " ")),
    });
  }
  return blocks;
}
