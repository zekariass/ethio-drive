import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, ClipboardCheck, ListChecks, Signpost, type LucideIcon } from "lucide-react-native";
import { IconTile, Text } from "@/components/ui";
import { shadows } from "@/config/theme";

export type QuickActionKey = "read" | "practice" | "mock" | "signs";

const ACTIONS: { key: QuickActionKey; icon: LucideIcon; tone: "primary" | "accent" | "info" | "success"; label: string }[] = [
  { key: "read", icon: BookOpen, tone: "primary", label: "home.actionRead" },
  { key: "practice", icon: ListChecks, tone: "success", label: "home.actionPractice" },
  { key: "mock", icon: ClipboardCheck, tone: "accent", label: "home.actionMock" },
  { key: "signs", icon: Signpost, tone: "info", label: "home.actionSigns" },
];

/** 2×2 grid of entry tiles (icon beside the label): read, practise, mock test, traffic signs. */
export function QuickActions({ onPress }: { onPress: (key: QuickActionKey) => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {ACTIONS.map((a) => (
        <Pressable
          key={a.key}
          accessibilityRole="button"
          accessibilityLabel={t(a.label)}
          onPress={() => onPress(a.key)}
          className="min-h-[76px] w-[48.5%] flex-row items-center gap-3 rounded-card border border-line/60 bg-surface p-3 dark:border-line-dark dark:bg-surface-dark active:opacity-80"
          style={shadows.sm}
        >
          <IconTile icon={a.icon} tone={a.tone} size={44} />
          <Text variant="label" className="flex-1" numberOfLines={3}>
            {t(a.label)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
