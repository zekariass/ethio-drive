import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { LAW_SOURCES } from "@/constants/lawSources";

const root = join(__dirname, "../../..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const LANGS = ["en", "am", "om", "ti"];
const FILES = LANGS.flatMap((l) => [`zey-drive-mobile/src/i18n/locales/${l}.json`, `zey-drive-fe/messages/${l}.json`]);

function values(o: unknown): string[] {
  if (typeof o === "string") return [o];
  return o && typeof o === "object" ? Object.values(o).flatMap(values) : [];
}

/** Google Play "Misleading Claims": see store-assets/play/listing.md. */
describe("sources and disclaimer", () => {
  it("links only to government pages", () => {
    expect(LAW_SOURCES.length).toBeGreaterThan(0);
    for (const s of LAW_SOURCES) expect(new URL(s.url).hostname).toMatch(/\.gov\.et$/);
  });

  it("has the same links on the website and in both store descriptions", () => {
    const web = read("zey-drive-fe/lib/config/law-sources.ts");
    const listing = read("store-assets/play/listing.md");
    for (const s of LAW_SOURCES) {
      expect(web).toContain(s.url);
      expect(listing.split(s.url).length - 1).toBe(2);
    }
  });

  it.each(FILES)("%s has every text and never calls our material official", (file) => {
    expect(existsSync(join(root, file))).toBe(true);
    const json = JSON.parse(read(file));
    for (const k of ["title", "disclaimer", "intro", "publisher", ...LAW_SOURCES.map((s) => s.key)]) {
      expect(json.sources[k]).toBeTruthy();
    }
    expect(values(json).filter((v) => /official|ይፋዊ|ኦፊሴላዊ|ወግዓዊ|ofiisiy/i.test(v))).toEqual([]);
  });

  it("keeps the store descriptions within Google's limits", () => {
    const blocks = [...read("store-assets/play/listing.md").replace(/\r\n/g, "\n").matchAll(/```\n([\s\S]*?)\n```/g)].map((m) => m[1]);
    expect(blocks).toHaveLength(4);
    for (const i of [0, 2]) expect(blocks[i].length).toBeLessThanOrEqual(80);
    for (const i of [1, 3]) expect(blocks[i].length).toBeLessThanOrEqual(4000);
    for (const b of blocks) expect(b).not.toMatch(/official|ይፋዊ/i);
  });
});
