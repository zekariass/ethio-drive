import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, CircleCheck, CircleX } from "lucide-react-native";
import { Badge, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { MockSession } from "@/offline";
import { formatDateTime, formatDuration } from "./mockUtils";

/** One completed mock test. Tests synced from another device have no questions → not tappable. */
export function MockHistoryCard({ session, onPress }: { session: MockSession; onPress?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const passed = !!session.passed;
  const reviewable = session.questionIds.length > 0 && !!onPress;
  const Glyph = passed ? CircleCheck : CircleX;
  const body = (
    <View className="flex-row items-center gap-3 rounded-card border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark">
      <View
        className={cn(
          "h-12 w-12 items-center justify-center rounded-full",
          passed ? "bg-success-tint dark:bg-success-tint-dark" : "bg-danger-tint dark:bg-danger-tint-dark",
        )}
      >
        <Glyph size={24} color={passed ? colors.success : colors.danger} strokeWidth={2.2} />
      </View>
      <View className="flex-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="h3" style={{ fontVariant: ["tabular-nums"] }}>
            {session.score ?? 0}/{session.total}
          </Text>
          <Badge label={passed ? t("mockOffline.result.passed") : t("mockOffline.result.failed")} tone={passed ? "success" : "danger"} />
        </View>
        <Text variant="caption" tone="muted" className="mt-0.5">
          {formatDateTime(session.completedAt)}
          {session.usedSec ? ` · ${formatDuration(session.usedSec, t)}` : ""}
          {!reviewable && session.questionIds.length === 0 ? ` · ${t("mockOffline.history.otherDevice")}` : ""}
        </Text>
      </View>
      {reviewable ? <ChevronRight size={20} color={colors.textTertiary} /> : null}
    </View>
  );
  if (!reviewable) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${session.score ?? 0}/${session.total}, ${passed ? t("mockOffline.result.passed") : t("mockOffline.result.failed")}`}
      className="active:opacity-80"
    >
      {body}
    </Pressable>
  );
}
