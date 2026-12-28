import fs from "fs";
import path from "path";
import { groupToc, groupToOpen } from "@/components/learn/tocGroups";
import { computeSectionOrder } from "@/offline/pack/importPack";

jest.mock("@/offline/db", () => ({}));

const s = (id: number, parentId: number | null) => ({ id, parentId, title: `T${id}` });
const outline = (list: ReturnType<typeof s>[]) =>
  groupToc(list).map((g) => [g.id, g.lessons.map((l) => [l.section.id, l.level])]);

it("puts the main topic's own text first, then its sub-topics with their level", () => {
  expect(outline([s(1, null), s(2, 1), s(3, 2), s(4, 1), s(5, null)])).toEqual([
    [1, [[1, 0], [2, 0], [3, 1], [4, 0]]],
    [5, [[5, 0]]],
  ]);
});

it("makes a section whose parent is hidden a main topic", () => {
  expect(outline([s(1, null), s(7, 99), s(8, 7)])).toEqual([
    [1, [[1, 0]]],
    [7, [[7, 0], [8, 0]]],
  ]);
});

it("opens the main topic read last, else the first one with sub-topics", () => {
  const groups = groupToc([s(1, null), s(2, null), s(3, 2), s(4, null), s(5, 4)]);
  expect(groupToOpen(groups, new Map())).toBe(2);
  expect(groupToOpen(groups, new Map([[3, { updatedAt: 10 }], [5, { updatedAt: 20 }], [77, { updatedAt: 99 }]]))).toBe(4);
  expect(groupToOpen(groupToc([s(1, null)]), new Map())).toBeNull();
});

it("keeps every lesson of the bundled handbook, in reading order", () => {
  const pack = JSON.parse(fs.readFileSync(path.join(__dirname, "../../assets/content/pack-am.zdpack"), "utf8"));
  const order = computeSectionOrder(pack);
  for (const book of pack.books) {
    const sections = pack.sections
      .filter((x: any) => x.bookId === book.id)
      .sort((a: any, b: any) => (order.get(a.id) as number) - (order.get(b.id) as number));
    expect(groupToc(sections as any[]).flatMap((g) => g.lessons.map((l) => l.section.id))).toEqual(sections.map((x: any) => x.id));
  }
});
