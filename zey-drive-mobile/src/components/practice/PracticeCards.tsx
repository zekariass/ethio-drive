import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Play, Sparkles, Target } from "lucide-react-native";
import { Button, Card, IconTile, ProgressBar, ProgressRing, Text } from "@/components/ui";
import type { PracticeSession } from "@/offline";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { TopicProgress } from "./queries";

/** Overall practice progress: coverage ring plus answered / accuracy figures. */
export function OverallProgressCard({ totals }: { totals: TopicProgress }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  return (
    <Card variant="elevated" padding="lg" className="flex-row items-center gap-5">
      <ProgressRing
        value={totals.questionCount > 0 ? totals.progress : null}
        size={92}
        strokeWidth={9}
        label={t("practiceOffline.home.overall")}
      />
      <View className="flex-1 gap-1">
        <Text variant="h3">{t("practiceOffline.home.overall")}</Text>
        <Text variant="callout" tone="muted">
          {t("practiceOffline.home.answeredOf", { answered: totals.answered, total: totals.questionCount })}
        </Text>
        <View className="mt-1 flex-row items-center gap-2">
          <Target size={16} color={colors.primary} strokeWidth={2.2} />
          <Text variant="label" tone={totals.accuracy == null ? "subtle" : "primary"}>
            {t("practiceOffline.home.accuracy")}: {totals.accuracy == null ? "–" : `${Math.round(totals.accuracy * 100)}%`}
          </Text>
        </View>
      </View>
    </Card>
  );
}

/** Resume the open practice session. */
export function ContinuePracticeCard({
  session,
  fallbackTitle,
  onContinue,
}: {
  session: PracticeSession;
  fallbackTitle: string;
  onContinue: () => void;
}) {
  const { t } = useTranslation();
  const total = session.questionIds.length;
  return (
    <Card variant="tonal" padding="md" onPress={onContinue} accessibilityLabel={t("practiceOffline.home.continueTitle")}>
      <View className="flex-row items-center gap-3">
        <IconTile icon={Play} tone="primary" size={44} />
        <View className="flex-1 gap-1">
          <Text variant="caption" tone="muted">
            {t("practiceOffline.home.continueTitle")}
          </Text>
          <Text variant="bodyStrong" numberOfLines={1}>
            {session.title || fallbackTitle}
          </Text>
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <ProgressBar value={total > 0 ? session.answeredCount / total : 0} height={6} />
            </View>
            <Text variant="caption" tone="muted">
              {t("practiceOffline.home.continueSubtitle", { answered: session.answeredCount, total })}
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

/** Free-tier banner with the single Unlock CTA (CONTRACT §9). */
export function FreeTierBanner({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useTranslation();
  return (
    <Card variant="outlined" padding="md" className="gap-3">
      <View className="flex-row items-center gap-3">
        <IconTile icon={Sparkles} tone="accent" size={40} />
        <View className="flex-1">
          <Text variant="label">{t("practiceOffline.home.freeBannerTitle")}</Text>
          <Text variant="caption" tone="muted">
            {t("practiceOffline.home.freeBannerMessage")}
          </Text>
        </View>
      </View>
      <Button title={t("practiceOffline.home.unlock")} variant="accent" icon={Sparkles} onPress={onUnlock} fullWidth />
    </Card>
  );
}
