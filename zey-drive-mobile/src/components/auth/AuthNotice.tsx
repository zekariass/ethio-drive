import { View } from "react-native";
import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export type AuthNoticeTone = "danger" | "warning" | "success";

export interface AuthNoticeProps {
  message: string;
  tone?: AuthNoticeTone;
  className?: string;
}

const containerByTone: Record<AuthNoticeTone, string> = {
  danger: "bg-danger-tint dark:bg-danger-tint-dark",
  warning: "bg-accent-tint dark:bg-accent-tint-dark",
  success: "bg-success-tint dark:bg-success-tint-dark",
};

const textToneByTone = { danger: "danger", warning: "accent", success: "success" } as const;

const iconByTone: Record<AuthNoticeTone, LucideIcon> = {
  danger: CircleAlert,
  warning: Info,
  success: CircleCheck,
};

/** Inline banner for form-level errors and notices. */
export function AuthNotice({ message, tone = "danger", className }: AuthNoticeProps) {
  const { colors } = useResolvedTheme();
  const Glyph = iconByTone[tone];
  const color = tone === "danger" ? colors.danger : tone === "warning" ? colors.accentText : colors.success;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={cn("mb-4 flex-row items-start gap-2.5 rounded-control px-4 py-3", containerByTone[tone], className)}
    >
      <View className="mt-0.5">
        <Glyph size={18} color={color} strokeWidth={2.2} />
      </View>
      <Text variant="callout" tone={textToneByTone[tone]} className="flex-1">
        {message}
      </Text>
    </View>
  );
}
