import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { shadows } from "@/config/theme";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { ALL_LICENCES_CODE, type LicenceCategoryRow } from "@/offline";
import { licenceColor, licenceIcon } from "./licenceIcons";

export interface LicenceGridProps {
  categories: LicenceCategoryRow[];
  /** The current choice, highlighted. */
  selectedId: number | null;
  onSelect: (category: LicenceCategoryRow) => void;
}

/** Licence categories as tiles: "All" across the full width, the others in two columns. */
export function LicenceGrid({ categories, selectedId, onSelect }: LicenceGridProps) {
  const { colors } = useResolvedTheme();

  return (
    <View className="flex-row flex-wrap justify-between gap-y-3" accessibilityRole="radiogroup">
      {categories.map((cat) => {
        const selected = cat.id === selectedId;
        const Icon = licenceIcon(cat.code);
        const color = licenceColor(cat.code);
        return (
          <Pressable
            key={cat.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={cat.description ? `${cat.name}. ${cat.description}` : cat.name}
            onPress={() => onSelect(cat)}
            className={cn(
              "min-h-[72px] rounded-card border-[3px] p-3 active:opacity-80",
              cat.code === ALL_LICENCES_CODE ? "w-full" : "w-[48.5%]",
              selected ? "border-ink dark:border-white" : "border-transparent",
            )}
            style={[shadows.md, { backgroundColor: color }]}
          >
            <View className="flex-row items-center gap-2">
              <Icon size={26} color="#FFFFFF" strokeWidth={2.2} />
              <Text variant="bodyStrong" tone="inverse" className="flex-1" numberOfLines={2}>
                {cat.name}
              </Text>
            </View>
            {cat.description ? (
              <Text variant="caption" tone="inverse" className="mt-1" numberOfLines={2}>
                {cat.description}
              </Text>
            ) : null}
            {selected ? (
              // On the corner, so the name keeps the same width whether selected or not.
              <View className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full bg-ink dark:bg-white">
                <Check size={18} color={colors.surface} strokeWidth={3} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
