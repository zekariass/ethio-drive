import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Flag, RotateCcw, type LucideIcon } from "lucide-react-native";
import { Card, IconTile, Text } from "@/components/ui";

interface QuickLinkProps {
  icon: LucideIcon;
  tone: "primary" | "accent" | "danger";
  title: string;
  caption?: string;
  onPress?: () => void;
  disabled?: boolean;
}

function QuickLink({ icon, tone, title, caption, onPress, disabled }: QuickLinkProps) {
  return (
    <Card
      variant="outlined"
      padding="sm"
      onPress={disabled ? undefined : onPress}
      accessibilityLabel={caption ? `${title}. ${caption}` : title}
      accessibilityState={{ disabled: !!disabled }}
      className={disabled ? "flex-1 opacity-60" : "flex-1"}
    >
      <View className="min-h-[48px] flex-row items-center gap-3">
        <IconTile icon={icon} tone={tone} size={40} />
        <View className="flex-1">
          <Text variant="label" numberOfLines={2}>
            {title}
          </Text>
          {caption ? (
            <Text variant="caption" tone="subtle" numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

interface PracticeQuickLinksProps {
  onFlaggedPress: () => void;
}

/** Shortcut row at the top of the Practice tab. */
export function PracticeQuickLinks({ onFlaggedPress }: PracticeQuickLinksProps) {
  const { t } = useTranslation();
  return (
    <View className="flex-row gap-3">
      <QuickLink icon={Flag} tone="accent" title={t("home.flaggedQuestions")} onPress={onFlaggedPress} />
      {/* M-2: practise wrong-before questions from local DB */}
      <QuickLink icon={RotateCcw} tone="danger" title={t("practice.myMistakes")} caption={t("common.comingSoon")} disabled />
    </View>
  );
}
