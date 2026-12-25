import { computeSectionOrder } from "@/offline/pack/importPack";
import type { PackBook, PackSection } from "@/offline/pack/types";

jest.mock("@/offline/db", () => ({}));

const row = (id: number, bookId: number, parentId: number | null, number: string, sort: number) =>
  ({ id, bookId, parentId, number, sort }) as PackSection;

/** Same count as contentRepo's lessonSql: sections of the same book up to this one in reading order. */
function lessons(books: number[], sections: PackSection[]): Record<number, number> {
  const order = computeSectionOrder({ books: books.map((id) => ({ id, sort: id }) as PackBook), sections });
  const ord = (s: PackSection) => order.get(s.id) as number;
  return Object.fromEntries(
    sections.map((s) => [s.id, sections.filter((x) => x.bookId === s.bookId && ord(x) <= ord(s)).length]),
  );
}

// The same outline and expected numbers as the server's LessonNumbersTest.
it("numbers lessons by reading order inside each chapter", () => {
  const sections = [
    row(1, 1, null, "1.2", 20),
    row(2, 1, null, "1.1", 10),
    row(3, 1, 2, "1.1.10", 10),
    row(4, 1, 2, "1.1.9", 10),
    row(5, 1, 4, "1.1.9.1", 10),
    row(6, 1, 99, "1.0.1", 5), // its parent is not in the pack
    row(7, 2, null, "2.0", 10),
    row(8, 2, null, "2.1", 20),
  ];
  expect(lessons([1, 2], sections)).toEqual({ 2: 1, 4: 2, 5: 3, 3: 4, 1: 5, 6: 6, 7: 1, 8: 2 });
});
