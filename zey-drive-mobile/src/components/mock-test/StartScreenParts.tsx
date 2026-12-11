import { View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  ClipboardCheck,
  Clock,
  FileText,
  ListOrdered,
  Send,
  Target,
  Timer,
  type LucideIcon,
} from "lucide-react-native";
import { Button, Card, IconTile, ProgressBar, Skeleton, StatTile, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { MockTestConfigResponse } from "@/types/mock-test";
import { formatClock } from "./mockTestUtils";

export interface TestFactsCardProps {
  config: MockTestConfigResponse;
  /** Free attempts left; shown only when the user has no subscription. */
  freeTestsLeft?: number | null;
}

/** Hero card: title, subtitle and the test facts (questions · minutes · pass mark). */
export function TestFactsCard({ config, freeTestsLeft }: TestFactsCardProps) {
  const { t } = useTranslation();
  return (
    <Card padding="lg">
      <View className="flex-row items-center gap-3">
        <IconTile icon={ClipboardCheck} size={48} />
        <View className="flex-1">
          <Text variant="h3">{t("mockTest.start.badge")}</Text>
          {freeTestsLeft != null ? (
            <Text variant="caption" tone="accent">
              {t("mockTest.start.freeTestsLeft", { count: freeTestsLeft })}
            </Text>
          ) : null}
        </View>
      </View>
      <Text variant="callout" tone="muted" className="mt-3">
        {t("mockTest.start.subtitle")}
      </Text>
      <View className="mt-4 flex-row gap-2">
        <StatTile icon={FileText} label={t("mockTest.start.totalQuestions")} value={String(config.totalQuestions)} />
        <StatTile icon={Clock} label={t("mockTest.start.minutes")} value={String(config.durationMinutes)} />
        <StatTile
          icon={Target}
          tone="accent"
          label={t("mockTest.start.passMark")}
          value={`${config.passMark}/${config.totalQuestions}`}
          hint={`${config.passPercentage}%`}
        />
      </View>
    </Card>
  );
}

function Rule({ icon: Glyph, text }: { icon: LucideIcon; text: string }) {
  const { colors } = useResolvedTheme();
  return (
    <View className="flex-row items-start gap-3 py-2">
      <View className="mt-0.5 h-8 w-8 items-center justify-center rounded-full bg-primary-tint dark:bg-primary-tint-dark">
        <Glyph size={16} color={colors.primary} strokeWidth={2.2} />
      </View>
      <Text variant="callout" className="flex-1">
        {text}
      </Text>
    </View>
  );
}

/** "Before you begin" list. */
export function BeforeYouBegin({ config }: { config: MockTestConfigResponse }) {
  const { t } = useTranslation();
  return (
    <View>
      <Text variant="h3" accessibilityRole="header" className="mb-2 mt-6">
        {t("mockTest.start.instructionsTitle")}
      </Text>
      <Card>
        <Rule icon={ClipboardCheck} text={t("mockTest.start.instruction1")} />
        <Rule icon={Timer} text={t("mockTest.start.instruction2", { minutes: config.durationMinutes })} />
        <Rule
          icon={Target}
          text={t("mockTest.start.instruction3", {
            passMark: config.passMark,
            passPercentage: config.passPercentage,
          })}
        />
        <Rule icon={ListOrdered} text={t("mockTest.start.instruction4")} />
        <Rule icon={Send} text={t("mockTest.start.instruction5")} />
      </Card>
    </View>
  );
}

export interface ResumeCardProps {
  answered: number;
  total: number;
  /** Seconds left on the persisted timer. */
  secondsLeft: number;
  /** Optional inline button (the screen may put "Resume" in its footer instead). */
  onResume?: () => void;
}

/** Shown when a persisted test is still running. */
export function ResumeCard({ answered, total, secondsLeft, onResume }: ResumeCardProps) {
  const { t } = useTranslation();
  return (
    <Card variant="outlined" padding="lg" className="border-primary dark:border-primary-dark">
      <View className="flex-row items-center gap-3">
        <IconTile icon={Timer} tone="accent" size={44} />
        <View className="flex-1">
          <Text variant="h3">{t("mockTest.start.resumeTitle")}</Text>
          <Text variant="caption" tone="muted">
            {t("mockTest.start.resumeMessage", { answered, total, time: formatClock(secondsLeft) })}
          </Text>
        </View>
      </View>
      <ProgressBar value={total ? answered / total : 0} height={6} className="mt-4" />
      {onResume ? <Button title={t("mockTest.start.resumeButton")} onPress={onResume} className="mt-4" /> : null}
    </Card>
  );
}

/** Loading placeholder matching the start screen layout. */
export function StartSkeleton() {
  return (
    <View className="gap-3 pt-2">
      <Skeleton height={220} radius={16} />
      <Skeleton width={160} height={20} className="mt-4" />
      <Skeleton height={240} radius={16} />
    </View>
  );
}
