import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Clock, LogOut, Send, TriangleAlert } from "lucide-react-native";
import { Button, Dialog, IconTile, ProgressBar, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface SubmitDialogProps {
  visible: boolean;
  answered: number;
  total: number;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** "Ready to submit?" with answered/total and an unanswered warning. */
export function SubmitDialog({ visible, answered, total, submitting, onCancel, onConfirm }: SubmitDialogProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const unanswered = Math.max(0, total - answered);

  return (
    <Dialog
      visible={visible}
      onClose={onCancel}
      icon={<IconTile icon={Send} size={52} />}
      title={t("mockTest.screen.submitConfirmTitle")}
      message={t("mockTest.screen.submitConfirmMessage", { answered, total })}
      actions={
        <>
          <Button title={t("mockTest.screen.submitNow")} icon={Send} onPress={onConfirm} loading={submitting} />
          <Button title={t("mockTest.screen.continueTest")} variant="ghost" onPress={onCancel} />
        </>
      }
    >
      <View className="mt-4">
        <ProgressBar value={total ? answered / total : 0} height={8} />
        <View className="mt-2 flex-row justify-between">
          <Text variant="caption" tone="success">
            {answered} {t("mockTest.screen.answered")}
          </Text>
          <Text variant="caption" tone="muted">
            {unanswered} {t("mockTest.screen.remaining")}
          </Text>
        </View>
      </View>
      {unanswered > 0 ? (
        <View className="mt-3 flex-row items-center gap-2 rounded-control bg-accent-tint px-3 py-2.5 dark:bg-accent-tint-dark">
          <TriangleAlert size={18} color={colors.accentText} strokeWidth={2.2} />
          <Text variant="callout" tone="accent" className="flex-1">
            {t("mockTest.screen.unansweredWarning", { count: unanswered })}
          </Text>
        </View>
      ) : null}
    </Dialog>
  );
}

export interface LeaveDialogProps {
  visible: boolean;
  onStay: () => void;
  onLeave: () => void;
}

/** Confirm leaving mid-test. Answers stay saved and the timer keeps running. */
export function LeaveDialog({ visible, onStay, onLeave }: LeaveDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      visible={visible}
      onClose={onStay}
      icon={<IconTile icon={LogOut} tone="accent" size={52} />}
      title={t("mockTest.screen.leaveTitle")}
      message={t("mockTest.screen.leaveMessage")}
      actions={
        <>
          <Button title={t("mockTest.screen.continueTest")} onPress={onStay} />
          <Button title={t("mockTest.screen.leave")} variant="ghost" onPress={onLeave} />
        </>
      }
    />
  );
}

/** Blocking "Time's up" notice shown while the auto-submit runs. */
export function TimeUpDialog({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  return (
    <Dialog
      visible={visible}
      onClose={() => {}}
      icon={<IconTile icon={Clock} tone="danger" size={52} />}
      title={t("mockTest.screen.timeUp")}
      message={t("mockTest.screen.timeUpMessage")}
    >
      <View className="mt-5 items-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    </Dialog>
  );
}
