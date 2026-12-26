import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, ClipboardCheck, ListChecks, Signpost, type LucideIcon } from "lucide-react-native";
import { Text } from "@/components/ui";
import { shadows } from "@/config/theme";

export type QuickActionKey = "read" | "practice" | "mock" | "signs";

/** Solid tile colours, dark enough for white text in both themes. */
const ACTIONS: { key: QuickActionKey; icon: LucideIcon; color: string; label: string }[] = [
  { key: "read", icon: BookOpen, color: "#047857", label: "home.actionRead" },
  { key: "practice", icon: ListChecks, color: "#1D4ED8", label: "home.actionPractice" },
  { key: "mock", icon: ClipboardCheck, color: "#C2410C", label: "home.actionMock" },
  { key: "signs", icon: Signpost, color: "#6D28D9", label: "home.actionSigns" },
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
          className="min-h-[76px] w-[48.5%] flex-row items-center gap-3 rounded-card p-3 active:opacity-80"
          style={[shadows.md, { backgroundColor: a.color }]}
        >
          <View className="h-11 w-11 items-center justify-center rounded-control bg-white/20">
            <a.icon size={24} color="#FFFFFF" strokeWidth={2.2} />
          </View>
          <Text variant="label" tone="inverse" className="flex-1" numberOfLines={3}>
            {t(a.label)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
