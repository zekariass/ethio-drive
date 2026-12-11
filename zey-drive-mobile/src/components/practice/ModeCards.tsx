import { ActivityIndicator, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { CircleX, Flag, Shuffle, type LucideIcon } from "lucide-react-native";
import { IconTile, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { PracticeMode } from "@/offline";

interface ModeDef {
  mode: Extract<PracticeMode, "mistakes" | "flagged" | "random">;
  icon: LucideIcon;
  tone: "danger" | "accent" | "primary";
  count?: number;
}

export interface ModeCardsProps {
  mistakes: number;
  flagged: number;
  busyKey: string | null;
  onStart: (mode: ModeDef["mode"]) => void;
}

/** Quick practice modes: my mistakes · flagged · random. */
export function ModeCards({ mistakes, flagged, busyKey, onStart }: ModeCardsProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const modes: ModeDef[] = [
    { mode: "mistakes", icon: CircleX, tone: "danger", count: mistakes },
    { mode: "flagged", icon: Flag, tone: "accent", count: flagged },
    { mode: "random", icon: Shuffle, tone: "primary" },
  ];

  return (
    <View className="flex-row gap-3">
      {modes.map((m) => {
        const busy = busyKey === `${m.mode}:`;
        return (
          <Pressable
            key={m.mode}
            onPress={() => onStart(m.mode)}
            disabled={!!busyKey}
            accessibilityRole="button"
            accessibilityLabel={`${t(`practiceOffline.modes.${m.mode}`)}${m.count != null ? `, ${m.count}` : ""}`}
            className="min-h-[112px] flex-1 justify-between rounded-card border border-line bg-surface p-3 dark:border-line-dark dark:bg-surface-dark active:opacity-80"
          >
            <View className="flex-row items-start justify-between">
              <IconTile icon={m.icon} tone={m.tone} size={40} />
              {busy ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : m.count != null ? (
                <Text variant="h3" tone={m.count > 0 ? "default" : "subtle"}>
                  {m.count}
                </Text>
              ) : null}
            </View>
            <View className="mt-2">
              <Text variant="label" numberOfLines={2}>
                {t(`practiceOffline.modes.${m.mode}`)}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={2}>
                {t(`practiceOffline.modes.${m.mode}Hint`)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
