import { resolveLicence } from "@/offline/useLicence";
import type { LicenceCategoryRow } from "@/offline/repos/contentRepo";

jest.mock("@/offline/repos/contentRepo", () => ({}));
jest.mock("@/offline/useLocalQuery", () => ({}));
jest.mock("@/store/licenceCategory/licenceCategoryStore", () => ({}));

const cat = (id: number, code: string, isDefault = false) => ({ id, code, name: code, isDefault }) as LicenceCategoryRow;
const merged = [cat(11, "ALL", true), cat(1, "MOTO"), cat(2, "AUTO"), cat(3, "TAXI1"), cat(6, "PUBLIC2"), cat(8, "DRY2"), cat(10, "LIQUID2")];

it.each([
  ["TAXI2", 4, "PUBLIC2"],
  ["PUBLIC1", 5, "PUBLIC2"],
  ["PUBLIC2", 6, "PUBLIC2"],
  ["DRY1", 7, "DRY2"],
  ["LIQUID1", 9, "LIQUID2"],
  ["TAXI1", 3, "TAXI1"],
])("a learner with %s gets the right category after the merge", (code, id, expected) => {
  expect(resolveLicence(merged, code, id)?.code).toBe(expected);
});

it("keeps the old choice while the phone still has the old list", () => {
  expect(resolveLicence([...merged, cat(4, "TAXI2")], "TAXI2", 4)?.code).toBe("TAXI2");
});

it("starts with the default, and with nothing while the list is empty", () => {
  expect(resolveLicence(merged, null, null)?.code).toBe("ALL");
  expect(resolveLicence([], "TAXI2", 4)).toBeNull();
});
