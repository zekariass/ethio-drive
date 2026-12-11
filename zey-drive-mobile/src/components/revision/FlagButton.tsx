import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { Flag } from "lucide-react-native";
import { cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { haptics } from "@/utils/haptics";
import { flagQuestion, unflagQuestion } from "@/api/revision";

interface FlagButtonProps {
  questionId: number;
  isFlagged: boolean;
  /** Called after the server accepted the change. */
  onFlagToggled: (isFlagged: boolean) => void;
}

/** Round flag toggle (filled amber when flagged). Calls the flag/unflag API. */
export function FlagButton({ questionId, isFlagged, onFlagToggled }: FlagButtonProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const [busy, setBusy] = useState(false);

  const toggle = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = !isFlagged;
      const ok = next ? await flagQuestion(questionId) : await unflagQuestion(questionId);
      if (ok) {
        haptics.light();
        onFlagToggled(next);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, isFlagged, questionId, onFlagToggled]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isFlagged, busy }}
      accessibilityLabel={isFlagged ? t("question.flagged") : t("question.flag")}
      onPress={toggle}
      disabled={busy}
      hitSlop={4}
      className={cn(
        "h-11 w-11 items-center justify-center rounded-full",
        isFlagged
          ? "bg-accent-tint dark:bg-accent-tint-dark"
          : "active:bg-surface-muted dark:active:bg-surface-muted-dark",
      )}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <Flag
          size={22}
          color={isFlagged ? colors.accentText : colors.textSecondary}
          fill={isFlagged ? colors.accent : "none"}
          strokeWidth={2}
        />
      )}
    </Pressable>
  );
}
