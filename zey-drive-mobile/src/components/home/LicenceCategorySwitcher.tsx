import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Car, Check, ChevronDown } from "lucide-react-native";
import { Sheet, Skeleton, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useActiveLicenceCategory, type LicenceCategoryRow } from "@/offline";
import { haptics } from "@/utils/haptics";

/** The Amharic category letter, e.g. "አውቶሞቢል (አ)" → "አ"; falls back to the code. */
function letterOf(cat: LicenceCategoryRow): string {
  const m = /\(([^)]+)\)\s*$/.exec(cat.name);
  return m ? m[1] : cat.code;
}

/**
 * Pill showing the selected licence category; opens a sheet to switch.
 * Categories come from the offline content pack (no network); the default
 * category is selected on first launch by useActiveLicenceCategory.
 */
export function LicenceCategorySwitcher() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const [open, setOpen] = useState(false);
  const { category: current, categories, select, loading } = useActiveLicenceCategory();

  if (loading && !current) return <Skeleton width={160} height={40} radius={20} />;
  if (!categories.length) return null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("home.licenceCategory")}
        onPress={() => setOpen(true)}
        hitSlop={4}
        className="min-h-[40px] flex-row items-center gap-2 self-start rounded-full border border-line bg-surface px-3 dark:border-line-dark dark:bg-surface-dark active:opacity-80"
      >
        <Car size={16} color={colors.primary} strokeWidth={2.2} />
        <Text variant="captionStrong" numberOfLines={1} className="max-w-[200px]">
          {current ? current.name : t("home.licenceCategory")}
        </Text>
        <ChevronDown size={16} color={colors.textTertiary} />
      </Pressable>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t("home.licenceCategorySheetTitle")}
        subtitle={t("home.licenceCategorySheetSubtitle")}
      >
        <View className="gap-2">
          {categories.map((cat) => {
            const selected = cat.id === current?.id;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  haptics.selection();
                  select(cat).catch(() => {});
                  setOpen(false);
                }}
                className={cn(
                  "min-h-[64px] flex-row items-center gap-3 rounded-card border-2 px-4 py-3",
                  selected
                    ? "border-primary bg-primary-tint dark:border-primary-dark dark:bg-primary-tint-dark"
                    : "border-line bg-surface dark:border-line-dark dark:bg-surface-dark",
                )}
              >
                <View className="h-10 w-10 items-center justify-center rounded-control bg-surface-muted dark:bg-surface-muted-dark">
                  <Text variant="label">{letterOf(cat)}</Text>
                </View>
                <View className="flex-1">
                  <Text variant="bodyStrong">{cat.name}</Text>
                  {cat.description ? (
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                      {cat.description}
                    </Text>
                  ) : null}
                </View>
                {selected ? <Check size={22} color={colors.primary} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}
