import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { BookOpen, ClipboardCheck, ListChecks, Play, type LucideIcon } from "lucide-react-native";
import { Card, IconTile, ProgressBar, Skeleton, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { ReadingResume } from "@/hooks/useLearningStats";
import { useLocalQuery, userRepo } from "@/offline";
import { goToTab } from "@/navigation/helpers";
import type { AppNavigation } from "@/navigation/types";

interface ResumeTarget {
  icon: LucideIcon;
  tone: "primary" | "accent";
  title: string;
  meta: string;
  progress: number | null;
  onPress: () => void;
}

async function loadActive() {
  const [mock, practice] = await Promise.all([userRepo.getActiveMockSession(), userRepo.getActivePracticeSession()]);
  return { mock, practice };
}

/**
 * "Continue where you left off", from user.db: an unfinished mock test first,
 * then an open practice session, then the last reading position, else the book.
 */
export function ContinueCard({ readingResume }: { readingResume: ReadingResume | null }) {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();
  const { data, loading } = useLocalQuery(loadActive, [], ["mock", "practice"]);

  if (loading && !data) return <Skeleton height={112} radius={16} />;

  const mock = data?.mock;
  const practice = data?.practice;
  let target: ResumeTarget;
  if (mock && mock.questionIds.length > 0) {
    const answered = Object.keys(mock.answers).length;
    const total = mock.questionIds.length;
    target = {
      icon: ClipboardCheck,
      tone: "accent",
      title: t("home.continueMock"),
      meta: t("home.continueMockMeta", { answered, total }),
      progress: answered / total,
      onPress: () => navigation.navigate("MockTest", { sessionId: mock.id }),
    };
  } else if (practice && practice.questionIds.length > 0) {
    const total = practice.questionIds.length;
    const current = Math.min(practice.currentIndex + 1, total);
    target = {
      icon: ListChecks,
      tone: "primary",
      title: t("home.continuePractice", { name: practice.title ?? "" }),
      meta: t("home.continuePracticeMeta", { current, total }),
      progress: practice.answeredCount / total,
      onPress: () => navigation.navigate("PracticeSession", { sessionId: practice.id }),
    };
  } else if (readingResume) {
    target = {
      icon: BookOpen,
      tone: "primary",
      title: `${readingResume.number} ${readingResume.title}`,
      meta: `${readingResume.bookTitle} · ${Math.round(readingResume.progress * 100)}%`,
      progress: readingResume.progress,
      onPress: () => navigation.navigate("SectionReader", { sectionId: readingResume.sectionId }),
    };
  } else {
    target = {
      icon: BookOpen,
      tone: "primary",
      title: t("home.continueReading"),
      meta: t("home.continueReadingMeta"),
      progress: null,
      onPress: () => goToTab(navigation, "Learn"),
    };
  }

  return (
    <Card onPress={target.onPress} accessibilityLabel={`${t("home.continueTitle")}: ${target.title}`}>
      <Text variant="caption" tone="muted" className="mb-2">
        {t("home.continueTitle")}
      </Text>
      <View className="flex-row items-center gap-3">
        <IconTile icon={target.icon} tone={target.tone} size={48} />
        <View className="flex-1">
          <Text variant="bodyStrong" numberOfLines={2}>
            {target.title}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {target.meta}
          </Text>
        </View>
        <View className="h-11 w-11 items-center justify-center rounded-full bg-primary dark:bg-primary-dark">
          <Play size={18} color={colors.onPrimary} fill={colors.onPrimary} strokeWidth={2} />
        </View>
      </View>
      {target.progress != null ? (
        <ProgressBar value={target.progress} tone={target.tone} height={6} className="mt-3" />
      ) : null}
    </Card>
  );
}
