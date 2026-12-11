import { firstParagraph, mediaRefs, parseInline, parseMarkdown } from "@/components/markdown/parse";

describe("parseInline", () => {
  it("handles bold, italic and plain text", () => {
    expect(parseInline("ሀ **ለ** *ሐ* መ")).toEqual([
      { type: "text", text: "ሀ " },
      { type: "text", text: "ለ", bold: true },
      { type: "text", text: " " },
      { type: "text", text: "ሐ", italic: true },
      { type: "text", text: " መ" },
    ]);
  });

  it("keeps unmatched markers literal", () => {
    expect(parseInline("2 * 3")).toEqual([{ type: "text", text: "2 * 3" }]);
  });

  it("parses <br> and media images", () => {
    expect(parseInline("ሀ<br>![ጠባብ](media:signs/1.png)")).toEqual([
      { type: "text", text: "ሀ" },
      { type: "br" },
      { type: "image", alt: "ጠባብ", src: "media:signs/1.png" },
    ]);
  });
});

describe("parseMarkdown", () => {
  const src = [
    "የመጀመሪያ አንቀጽ።",
    "ቀጣይ መስመር።",
    "",
    "## ርዕስ",
    "",
    "- አንድ",
    "- ሁለት",
    "",
    "1. ሀ",
    "2. ለ",
    "",
    "| ቁ | ምልክት | ትርጉም |",
    "| :---: | :---: | :--- |",
    "| 1 | ![a](media:x.webp) | ጠባብ<br>ድልድይ |",
    "",
    "---",
    "",
    "> **ማስታወሻ:** ተጠንቀቅ።",
    "",
    "> ተራ ማስታወሻ",
    "",
    "![b](media:y.webp)",
  ].join("\n");
  const blocks = parseMarkdown(src);

  it("produces the expected block sequence", () => {
    expect(blocks.map((b) => b.type)).toEqual([
      "paragraph",
      "heading",
      "list",
      "list",
      "table",
      "divider",
      "note",
      "note",
      "image",
    ]);
  });

  it("joins paragraph lines with a space", () => {
    const p = blocks[0];
    expect(p.type === "paragraph" && p.inlines).toEqual([{ type: "text", text: "የመጀመሪያ አንቀጽ። ቀጣይ መስመር።" }]);
  });

  it("parses ordered lists and table alignment", () => {
    const ol = blocks[3];
    expect(ol.type === "list" && ol.ordered).toBe(true);
    const t = blocks[4];
    expect(t.type === "table" && t.align).toEqual(["center", "center", "left"]);
    expect(t.type === "table" && t.rows[0][2]).toEqual([
      { type: "text", text: "ጠባብ" },
      { type: "br" },
      { type: "text", text: "ድልድይ" },
    ]);
  });

  it("recognises a callout label", () => {
    const callout = blocks[6];
    expect(callout.type === "note" && callout.label).toBe("ማስታወሻ");
    const plain = blocks[7];
    expect(plain.type === "note" && plain.label).toBe(null);
  });

  it("drops a leading --- instead of rendering a divider", () => {
    expect(parseMarkdown("---\nሀ").map((b) => b.type)).toEqual(["paragraph"]);
  });

  it("collects media refs and the teaser paragraph", () => {
    expect(mediaRefs(blocks)).toEqual(["media:x.webp", "media:y.webp"]);
    expect(firstParagraph("## h\n\nአንቀጽ አንድ\n\nአንቀጽ ሁለት")).toEqual([
      { type: "paragraph", inlines: [{ type: "text", text: "አንቀጽ አንድ" }] },
    ]);
  });
});
