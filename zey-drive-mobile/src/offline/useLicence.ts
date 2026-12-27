import { useEffect, useMemo } from "react";
import { useLicenceCategoryStore } from "@/store/licenceCategory/licenceCategoryStore";
import { listLicenceCategories, type LicenceCategoryRow } from "./repos/contentRepo";
import { useLocalQuery } from "./useLocalQuery";

/** Code of the virtual "All" category: selecting it turns the licence filter off. */
export const ALL_LICENCES_CODE = "ALL";

/** Merged categories: code of a switched-off category -> code of the one that replaced it. */
const RETIRED_LICENCES: Record<string, string> = {
  TAXI2: "PUBLIC2",
  PUBLIC1: "PUBLIC2",
  DRY1: "DRY2",
  LIQUID1: "LIQUID2",
};

/** The saved choice in this pack: same code, else the category it was merged into, else same id, else the default. */
export function resolveLicence(
  categories: LicenceCategoryRow[],
  storedCode: string | null,
  storedId: number | null,
): LicenceCategoryRow | null {
  const byCode = (code: string | null | undefined) => (code ? categories.find((c) => c.code === code) : undefined);
  return (
    byCode(storedCode) ??
    byCode(storedCode ? RETIRED_LICENCES[storedCode] : null) ??
    (storedId != null ? categories.find((c) => c.id === storedId) : undefined) ??
    categories.find((c) => c.isDefault) ??
    categories[0] ??
    null
  );
}

export interface ActiveLicence {
  /**
   * Licence filter for content queries: the pack id of the selected category,
   * or null when no filter applies (the "All" category, or the pack is not ready).
   */
  lcId: number | null;
  /** pack id of the selected category itself ("All" included); use it to record things. */
  categoryId: number | null;
  /** true when the "All" category is selected */
  isAll: boolean;
  category: LicenceCategoryRow | null;
  categories: LicenceCategoryRow[];
  select: (c: LicenceCategoryRow) => Promise<void>;
  loading: boolean;
}

/**
 * The learner's licence category, resolved against the content pack.
 * The stored choice is matched by **code** (ids can differ between the
 * bundled sample pack and a server pack); first launch selects the pack default.
 */
export function useActiveLicenceCategory(): ActiveLicence {
  const storedId = useLicenceCategoryStore((s) => s.selectedLicenceCategoryId);
  const storedCode = useLicenceCategoryStore((s) => s.selectedLicenceCategoryCode);
  const selectInStore = useLicenceCategoryStore((s) => s.selectLicenceCategory);
  const load = useLicenceCategoryStore((s) => s.loadSelectedLicenceCategory);
  const { data: categories = [], loading } = useLocalQuery(listLicenceCategories, [], ["content"]);

  useEffect(() => {
    load();
  }, [load]);

  const category = useMemo(() => resolveLicence(categories, storedCode, storedId), [categories, storedCode, storedId]);

  // Persist the resolved choice so other parts of the app agree on it.
  useEffect(() => {
    if (category && (category.id !== storedId || category.code !== storedCode)) {
      selectInStore(category.id, category.code).catch(() => {});
    }
  }, [category, storedId, storedCode, selectInStore]);

  const isAll = category?.code === ALL_LICENCES_CODE;
  return {
    lcId: isAll ? null : (category?.id ?? null),
    categoryId: category?.id ?? null,
    isAll,
    category,
    categories,
    select: (c) => selectInStore(c.id, c.code),
    loading,
  };
}
