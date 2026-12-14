// A small, safe Markdown subset for /docs sections. It parses to a plain tree that React renders, so no HTML from
// the editor ever reaches the page as markup. Supported: ## and ### headings, paragraphs, - and 1. lists, > notes,
// | tables |, ``` code fences, ```mermaid diagrams (flowchart subset, see diagram.ts) and "::: live <block>" lines that
// embed a live data block from the registry.

export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; v: Inline[] }
  | { t: "em"; v: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; v: Inline[] };

export type Block =
  | { t: "h"; level: 3 | 4; v: Inline[]; id: string }
  | { t: "p"; v: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "note"; v: Inline[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "code"; lang: string; v: string }
  | { t: "diagram"; src: string }
  | { t: "live"; name: string; arg: string };

export function slug(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "section";
}

export function safeHref(href: string): string | null {
  const h = href.trim();
  if (/^https?:\/\/[^\s]+$/i.test(h) || /^mailto:[^\s@]+@[^\s@]+$/i.test(h) || /^\/(?!\/)[^\s]*$/.test(h) || /^#[\w-]+$/.test(h)) return h;
  return null;
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const flush = () => { if (buf) { out.push({ t: "text", v: buf }); buf = ""; } };
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^`([^`]+)`/.exec(rest))) { flush(); out.push({ t: "code", v: m[1] }); i += m[0].length; continue; }
    if ((m = /^\*\*(.+?)\*\*/.exec(rest))) { flush(); out.push({ t: "strong", v: parseInline(m[1]) }); i += m[0].length; continue; }
    if ((m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest))) {
      const href = safeHref(m[2]);
      flush();
      out.push(href ? { t: "link", href, v: parseInline(m[1]) } : { t: "text", v: m[1] });
      i += m[0].length; continue;
    }
    if ((m = /^\*([^*\s][^*]*?)\*/.exec(rest))) { flush(); out.push({ t: "em", v: parseInline(m[1]) }); i += m[0].length; continue; }
    buf += src[i]; i += 1;
  }
  flush();
  return out;
}

export function inlineText(v: Inline[]): string {
  return v.map((x) => (x.t === "text" || x.t === "code" ? x.v : inlineText(x.v))).join("");
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function parseMarkdown(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = /^```\s*([\w-]*)\s*$/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      out.push(fence[1] === "mermaid" ? { t: "diagram", src: body.join("\n") } : { t: "code", lang: fence[1], v: body.join("\n") });
      continue;
    }
    const live = /^:::\s*live\s+([a-z][\w-]*)\s*(.*)$/.exec(line.trim());
    if (live) { out.push({ t: "live", name: live[1], arg: live[2].trim() }); i++; continue; }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) { const v = parseInline(h[2].trim()); out.push({ t: "h", level: h[1].length === 2 ? 3 : 4, v, id: slug(inlineText(v)) }); i++; continue; }
    if (/^\s*\|/.test(line)) {
      const rows: string[] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const sep = rows.length > 1 && /^\s*\|?\s*:?-{2,}/.test(rows[1]);
      const head = cells(rows[0]).map(parseInline);
      const body = rows.slice(sep ? 2 : 1).map((r) => cells(r).map(parseInline));
      out.push({ t: "table", head, rows: body });
      continue;
    }
    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const re = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*]\s+(.*)$/;
      const items: Inline[][] = [];
      while (i < lines.length && re.test(lines[i])) items.push(parseInline(re.exec(lines[i++])![1]));
      out.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      out.push({ t: "note", v: parseInline(buf.join(" ")) });
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{2,3}\s|\s*\||\s*[-*]\s|\s*\d+[.)]\s|>|:::)/.test(lines[i])) buf.push(lines[i++].trim());
    if (!buf.length) { buf.push(line.trim()); i++; }
    out.push({ t: "p", v: parseInline(buf.join(" ")) });
  }
  return out;
}

/** Plain text of a section body, for search. */
export function plainText(md: string): string {
  return parseMarkdown(md).map((b) => {
    switch (b.t) {
      case "h": case "p": case "note": return inlineText(b.v);
      case "ul": case "ol": return b.items.map(inlineText).join(" ");
      case "table": return [...b.head, ...b.rows.flat()].map(inlineText).join(" ");
      case "code": return b.v;
      case "diagram": return b.src.replace(/[[\]{}()|>-]+/g, " ");
      case "live": return "";
    }
  }).join(" ");
}
