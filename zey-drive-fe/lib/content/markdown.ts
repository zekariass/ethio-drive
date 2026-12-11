// Ported verbatim from zey-drive-mobile/src/components/markdown/parse.ts (M-2) so the web and the app render the dialect identically.
/**
 * Parser for the restricted Markdown dialect (CONTRACT §2.1), used for section
 * bodies and explanations. Pure (no React) so it is unit-testable.
 *
 * Supported: ## / ### / #### headings, paragraphs, **bold**, *italic*,
 * "- " / "* " / "1. " lists, GFM pipe tables (with <br> in cells),
 * images `![alt](media:key)`, notes `> …` (a leading **Label:** makes a callout),
 * and `---` dividers. Anything else renders as plain text.
 */

export type Inline =
  | { type: "text"; text: string; bold?: boolean; italic?: boolean }
  | { type: "br" }
  | { type: "image"; src: string; alt: string };

export type Align = "left" | "center" | "right";

export type Block =
  | { type: "heading"; level: 2 | 3 | 4; inlines: Inline[]; text: string }
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: Inline[][] }
  | { type: "table"; header: Inline[][]; align: Align[]; rows: Inline[][][] }
  | { type: "image"; src: string; alt: string }
  | { type: "note"; label: string | null; blocks: Block[] }
  | { type: "divider" };

const IMAGE_RE = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

/** Inline parser: images, <br>, **bold**, *italic* (nesting bold+italic supported). */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const pushText = (text: string, bold = false, italic = false) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.type === "text" && !!last.bold === bold && !!last.italic === italic) {
      last.text += text;
    } else {
      out.push({ type: "text", text, ...(bold ? { bold } : {}), ...(italic ? { italic } : {}) });
    }
  };

  const emphasis = (text: string) => {
    // Tokenise on ** and * markers; unmatched markers stay literal.
    const re = /(\*\*|\*)/g;
    const tokens: { t: string; marker: boolean }[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m.index > last) tokens.push({ t: text.slice(last, m.index), marker: false });
      tokens.push({ t: m[1], marker: true });
      last = m.index + m[1].length;
    }
    if (last < text.length) tokens.push({ t: text.slice(last), marker: false });

    // A marker is only active if a matching closer exists later.
    const active = tokens.map((tok, i) => tok.marker && tokens.slice(i + 1).some((x) => x.marker && x.t === tok.t));
    let bold = false;
    let italic = false;
    const open: string[] = [];
    tokens.forEach((tok, i) => {
      if (!tok.marker) return pushText(tok.t, bold, italic);
      const isOpen = open.includes(tok.t);
      if (isOpen) {
        open.splice(open.lastIndexOf(tok.t), 1);
        if (tok.t === "**") bold = false;
        else italic = false;
      } else if (active[i]) {
        open.push(tok.t);
        if (tok.t === "**") bold = true;
        else italic = true;
      } else {
        pushText(tok.t, bold, italic);
      }
    });
  };

  const segments = src.split(/<br\s*\/?>/i);
  segments.forEach((seg, si) => {
    if (si > 0) out.push({ type: "br" });
    let last = 0;
    IMAGE_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = IMAGE_RE.exec(seg))) {
      emphasis(seg.slice(last, m.index));
      out.push({ type: "image", alt: m[1], src: m[2] });
      last = m.index + m[0].length;
    }
    emphasis(seg.slice(last));
  });
  return out;
}

/** Plain text of inlines (for accessibility labels, search snippets). */
export function inlineText(inlines: Inline[]): string {
  return inlines
    .map((i) => (i.type === "text" ? i.text : i.type === "br" ? "\n" : i.alt))
    .join("")
    .trim();
}

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((c) => c.trim());
}

const isTableSep = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
const isListItem = (line: string) => /^\s*([-*]|\d+[.)])\s+/.test(line);
const isBlockStart = (line: string) =>
  /^#{2,4}\s/.test(line) || /^>\s?/.test(line) || /^\s*---+\s*$/.test(line) || isListItem(line) || /^\s*\|/.test(line);

export function parseMarkdown(source: string): Block[] {
  const lines = (source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading (# is reserved for the section title itself; treat it as ##)
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = Math.min(4, Math.max(2, h[1].length)) as 2 | 3 | 4;
      const inlines = parseInline(h[2].trim());
      blocks.push({ type: "heading", level, inlines, text: inlineText(inlines) });
      i++;
      continue;
    }

    // Divider (a leading --- is not allowed by the dialect; it is dropped)
    if (/^\s*---+\s*$/.test(line)) {
      if (blocks.length > 0) blocks.push({ type: "divider" });
      i++;
      continue;
    }

    // Note / callout
    if (/^>\s?/.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        inner.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      let text = inner.join("\n");
      let label: string | null = null;
      const lm = /^\s*\*\*([^*]+?)\s*[:፡]\s*\*\*\s*/.exec(text) ?? /^\s*\*\*([^*]+?)\*\*\s*[:፡]\s*/.exec(text);
      if (lm) {
        label = lm[1].trim();
        text = text.slice(lm[0].length);
      }
      blocks.push({ type: "note", label, blocks: parseMarkdown(text) });
      continue;
    }

    // Table: header row followed by a separator row
    if (/^\s*\|/.test(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const header = splitRow(line);
      const align: Align[] = splitRow(lines[i + 1]).map((c) =>
        c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : "left",
      );
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const cells = splitRow(lines[i]);
        while (cells.length < header.length) cells.push("");
        rows.push(cells.slice(0, header.length).map(parseInline));
        i++;
      }
      blocks.push({ type: "table", header: header.map(parseInline), align, rows });
      continue;
    }

    // List
    if (isListItem(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const start = ordered ? parseInt(/^\s*(\d+)/.exec(line)![1], 10) : 1;
      const items: Inline[][] = [];
      while (i < lines.length && isListItem(lines[i]) && /^\s*\d+[.)]\s+/.test(lines[i]) === ordered) {
        let text = lines[i].replace(/^\s*([-*]|\d+[.)])\s+/, "");
        i++;
        // continuation lines (indented, not a new block)
        while (i < lines.length && lines[i].trim() && /^\s{2,}/.test(lines[i]) && !isListItem(lines[i])) {
          text += " " + lines[i].trim();
          i++;
        }
        items.push(parseInline(text));
      }
      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    // Standalone image
    const img = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(line);
    if (img) {
      blocks.push({ type: "image", alt: img[1], src: img[2] });
      i++;
      continue;
    }

    // Paragraph: until a blank line or another block
    const para: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: "paragraph", inlines: parseInline(para.join(" ")) });
  }
  return blocks;
}

/**
 * The teaser shown for locked sections: the first paragraph only
 * (CONTRACT §3 seed: "every section's first paragraph is shown as a teaser").
 */
export function firstParagraph(source: string): Block[] {
  const p = parseMarkdown(source).find((b) => b.type === "paragraph");
  return p ? [p] : [];
}

/** Collect every media reference (for prefetch / diagnostics). */
export function mediaRefs(blocks: Block[]): string[] {
  const out: string[] = [];
  const visitInlines = (xs: Inline[]) => xs.forEach((x) => x.type === "image" && out.push(x.src));
  for (const b of blocks) {
    if (b.type === "image") out.push(b.src);
    else if (b.type === "paragraph" || b.type === "heading") visitInlines(b.inlines);
    else if (b.type === "list") b.items.forEach(visitInlines);
    else if (b.type === "table") {
      b.header.forEach(visitInlines);
      b.rows.forEach((r) => r.forEach(visitInlines));
    } else if (b.type === "note") out.push(...mediaRefs(b.blocks));
  }
  return out;
}
