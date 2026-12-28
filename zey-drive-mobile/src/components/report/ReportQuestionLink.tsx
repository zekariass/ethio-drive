import { Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { MessageSquareWarning } from "lucide-react-native";
import { Icon, Text } from "@/components/ui";
import type { AppNavigation } from "@/navigation/types";

/** Under a question: opens the report form for it. The screen underneath keeps its place. */
export function ReportQuestionLink({ questionId, page }: { questionId: number; page: string }) {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => navigation.navigate("ReportProblem", { questionId, page })}
      hitSlop={6}
      className="min-h-[44px] flex-row items-center gap-2 self-start rounded-control px-1"
    >
      <Icon icon={MessageSquareWarning} size={18} tone="muted" />
      <Text variant="callout" tone="muted">
        {t("report.link")}
      </Text>
    </Pressable>
  );
}
