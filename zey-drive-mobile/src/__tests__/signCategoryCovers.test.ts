import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { listSignCategories } from "@/offline/repos/contentRepo";
import { contentTablesSql } from "@/offline/db/schema";

const mockDb: { current: DatabaseSync | null } = { current: null };
jest.mock("@/offline/db", () => ({
  getContentDb: async () => ({
    getAllAsync: async (sql: string, ...args: any[]) => mockDb.current!.prepare(sql).all(...args),
  }),
}));

const CONTENT = path.join(__dirname, "../../assets/content");
const pack = JSON.parse(fs.readFileSync(path.join(CONTENT, "pack-am.zdpack"), "utf8"));

/** Loads the real signs of the bundled pack; `cover` decides each category's own picture. */
function load(cover: (c: any) => string | null) {
  const db = new DatabaseSync(":memory:");
  db.exec(contentTablesSql());
  const cat = db.prepare("INSERT INTO sign_categories (id, code, name, sort, media_key) VALUES (?,?,?,?,?)");
  for (const c of pack.trafficSignCategories) cat.run(c.id, c.code, c.name, c.sort, cover(c));
  const sign = db.prepare("INSERT INTO signs (id, category_id, code, name, media_key, section_id, sort) VALUES (?,?,?,?,?,?,?)");
  for (const s of pack.trafficSigns) sign.run(s.id, s.categoryId, s.code, s.name, s.mediaKey ?? null, s.sectionId ?? null, s.sort);
  mockDb.current = db;
}

afterEach(() => mockDb.current?.close());

it("shows a bundled picture for every category, also when none has a cover", async () => {
  load(() => null);
  const rows = await listSignCategories();
  expect(rows).toHaveLength(5);
  for (const r of rows) {
    const first = pack.trafficSigns.filter((s: any) => s.categoryId === r.id).sort((a: any, b: any) => a.sort - b.sort || a.id - b.id)[0];
    expect(r.mediaKey).toBe(first.mediaKey);
    expect(fs.existsSync(path.join(CONTENT, "media", r.mediaKey!))).toBe(true);
  }
});

it("keeps the cover chosen in the back office", async () => {
  load((c) => `covers/${c.code}.png`);
  expect((await listSignCategories()).map((r) => r.mediaKey)).toEqual(
    pack.trafficSignCategories.map((c: any) => `covers/${c.code}.png`),
  );
});
