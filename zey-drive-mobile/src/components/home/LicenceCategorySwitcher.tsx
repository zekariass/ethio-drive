import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  Bike,
  Bus,
  BusFront,
  Car,
  CarTaxiFront,
  Check,
  ChevronDown,
  Droplet,
  Droplets,
  Layers,
  Truck,
  type LucideIcon,
} from "lucide-react-native";
import { Card, Sheet, Skeleton, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useActiveLicenceCategory, type LicenceCategoryRow } from "@/offline";
import { haptics } from "@/utils/haptics";

/** Icon per licence category code (see zey-drive-content/licence-categories.yaml). */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  ALL: Layers,
  MOTO: Bike,
  AUTO: Car,
  TAXI1: CarTaxiFront,
  TAXI2: CarTaxiFront,
  PUBLIC1: Bus,
  PUBLIC2: BusFront,
  DRY1: Truck,
  DRY2: Truck,
  LIQUID1: Droplet,
  LIQUID2: Droplets,
};

/** Icon for a category; unknown codes fall back to the car icon. */
function iconOf(cat: LicenceCategoryRow): LucideIcon {
  return CATEGORY_ICONS[cat.code] ?? Car;
}

/**
 * Full-width card with the selected licence category in large text; opens a sheet to switch.
 * Everything the learner sees depends on this choice, so it stands out in the brand colour.
 * Categories come from the offline content pack (no network); the default
 * category is selected on first launch by useActiveLicenceCategory.
 */
export function LicenceCategorySwitcher() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const [open, setOpen] = useState(false);
  const { category: current, categories, select, loading } = useActiveLicenceCategory();

  if (loading && !current) return <Skeleton height={72} radius={16} />;
  if (!categories.length) return null;
  const CurrentIcon = current ? iconOf(current) : Layers;

  return (
    <>
      <Card
        variant="primary"
        // The brand green in dark mode too: the dark "primary" surface is muted.
        style={{ backgroundColor: "#047857" }}
        onPress={() => setOpen(true)}
        accessibilityLabel={current ? `${t("home.licenceCategory")}: ${current.name}` : t("home.licenceCategory")}
      >
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-control bg-white/15">
            <CurrentIcon size={28} color="#FFFFFF" strokeWidth={2.2} />
          </View>
          <View className="flex-1">
            <Text variant="caption" className="text-white/80">
              {t("home.licenceCategory")}
            </Text>
            <Text variant="h2" className="text-white" numberOfLines={2}>
              {current ? current.name : "–"}
            </Text>
          </View>
          <ChevronDown size={26} color="#FFFFFF" strokeWidth={2.4} />
        </View>
      </Card>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t("home.licenceCategorySheetTitle")}
        subtitle={t("home.licenceCategorySheetSubtitle")}
      >
        <View className="gap-2">
          {categories.map((cat) => {
            const selected = cat.id === current?.id;
            const Icon = iconOf(cat);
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
                  <Icon size={22} color={colors.primary} strokeWidth={2.2} />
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
