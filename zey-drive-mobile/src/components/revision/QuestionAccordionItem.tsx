import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Check, ChevronDown, ChevronUp, CircleHelp, X } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export type AnswerStatus = "correct" | "wrong" | "unknown";

interface QuestionAccordionItemProps {
  /** Small label above the text, e.g. "Question 3" or the topic name. */
  overline?: string;
  text: string;
  status: AnswerStatus;
  /** Screen-reader text for the status icon. */
  statusLabel?: string;
  expanded: boolean;
  onToggle: () => void;
  /** Expanded body. */
  children?: ReactNode;
}

const statusBg: Record<AnswerStatus, string> = {
  correct: "bg-success-tint dark:bg-success-tint-dark",
  wrong: "bg-danger-tint dark:bg-danger-tint-dark",
  unknown: "bg-surface-muted dark:bg-surface-muted-dark",
};

/** Collapsible question card used by practice history and flagged questions. */
export function QuestionAccordionItem({
  overline,
  text,
  status,
  statusLabel,
  expanded,
  onToggle,
  children,
}: QuestionAccordionItemProps) {
  const { colors } = useResolvedTheme();
  const StatusIcon = status === "correct" ? Check : status === "wrong" ? X : CircleHelp;
  const statusColor = status === "correct" ? colors.success : status === "wrong" ? colors.danger : colors.textTertiary;
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View
      className={cn(
        "overflow-hidden rounded-card border bg-surface dark:bg-surface-dark",
        expanded ? "border-primary/40 dark:border-primary-dark/40" : "border-line dark:border-line-dark",
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={[statusLabel, overline, text].filter(Boolean).join(". ")}
        onPress={onToggle}
        className="min-h-[56px] flex-row items-center gap-3 px-4 py-3 active:bg-surface-muted dark:active:bg-surface-muted-dark"
      >
        <View className={cn("h-9 w-9 items-center justify-center rounded-full", statusBg[status])}>
          <StatusIcon size={18} color={statusColor} strokeWidth={2.6} />
        </View>
        <View className="flex-1">
          {overline ? (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {overline}
            </Text>
          ) : null}
          <Text variant="label" numberOfLines={expanded ? undefined : 2}>
            {text}
          </Text>
        </View>
        <Chevron size={20} color={expanded ? colors.primary : colors.textTertiary} />
      </Pressable>
      {expanded && children ? (
        <View className="border-t border-line px-4 pb-4 pt-3 dark:border-line-dark">{children}</View>
      ) : null}
    </View>
  );
}
