import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { CircleCheck, CircleX, Clock, Target } from "lucide-react-native";
import { Badge, Card, ProgressRing, StatTile, Text } from "@/components/ui";
import { formatClock, safeRatio } from "./mockTestUtils";

export interface ResultHeroProps {
  passed: boolean;
  correct: number;
  total: number;
  /** Server-reported wrong answers; falls back to total − correct. */
  incorrect?: number;
  timeTakenSeconds?: number;
  /** Pass mark as reported by the server. */
  passingScore?: number | null;
}

/** Score ring + pass/fail badge + "You scored X / Y" + four stat tiles. */
export function ResultHero({ passed, correct, total, incorrect, timeTakenSeconds, passingScore }: ResultHeroProps) {
  const { t } = useTranslation();
  const ratio = safeRatio(correct, total);
  const wrong = incorrect ?? Math.max(0, total - correct);

  return (
    <View>
      <Card padding="lg" className="items-center">
        <ProgressRing
          value={ratio}
          size={148}
          strokeWidth={12}
          tone={passed ? "success" : "danger"}
          label={t("mockTest.result.score")}
        />
        <Badge
          className="mt-4 self-center"
          label={passed ? t("mockTest.result.passed") : t("mockTest.result.failed")}
          tone={passed ? "success" : "danger"}
          icon={passed ? CircleCheck : CircleX}
        />
        <Text variant="body" tone="muted" align="center" className="mt-2">
          {t("mockTest.result.scoreLabel", { correct, total })}
        </Text>
      </Card>

      <View className="mt-3 flex-row gap-3">
        <StatTile icon={CircleCheck} tone="success" label={t("mockTest.common.correct")} value={String(correct)} />
        <StatTile icon={CircleX} tone="danger" label={t("mockTest.common.incorrect")} value={String(wrong)} />
      </View>
      <View className="mt-3 flex-row gap-3">
        <StatTile
          icon={Clock}
          label={t("mockTest.result.timeTaken")}
          value={timeTakenSeconds != null ? formatClock(timeTakenSeconds) : "–"}
        />
        <StatTile
          icon={Target}
          tone="accent"
          label={t("mockTest.result.passMark")}
          value={passingScore != null ? String(passingScore) : "–"}
        />
      </View>
    </View>
  );
}
