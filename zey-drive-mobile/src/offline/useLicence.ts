import { useEffect, useMemo } from "react";
import { useLicenceCategoryStore } from "@/store/licenceCategory/licenceCategoryStore";
import { listLicenceCategories, type LicenceCategoryRow } from "./repos/contentRepo";
import { useLocalQuery } from "./useLocalQuery";

export interface ActiveLicence {
  /** pack id of the selected licence category (null until the pack is ready) */
  lcId: number | null;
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

  const category = useMemo(() => {
    if (!categories.length) return null;
    return (
      (storedCode ? categories.find((c) => c.code === storedCode) : undefined) ??
      (storedId != null ? categories.find((c) => c.id === storedId) : undefined) ??
      categories.find((c) => c.isDefault) ??
      categories[0]
    );
  }, [categories, storedCode, storedId]);

  // Persist the resolved choice so other parts of the app agree on it.
  useEffect(() => {
    if (category && (category.id !== storedId || category.code !== storedCode)) {
      selectInStore(category.id, category.code).catch(() => {});
    }
  }, [category, storedId, storedCode, selectInStore]);

  return {
    lcId: category?.id ?? null,
    category,
    categories,
    select: (c) => selectInStore(c.id, c.code),
    loading,
  };
}
