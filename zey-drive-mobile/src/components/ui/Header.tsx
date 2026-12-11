import type { ReactNode } from "react";
import { View } from "react-native";
import { ChevronLeft, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text } from "./Text";
import { IconButton } from "./Button";
import { cn } from "./cn";

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  /** Shows a back chevron. */
  onBack?: () => void;
  /** Shows a close (X) instead of back — for modal flows. */
  onClose?: () => void;
  /** Right-side actions (IconButtons, Chips…). */
  right?: ReactNode;
  /** "large" = left-aligned big title for tab roots; "compact" = centred stack header. */
  size?: "compact" | "large";
  className?: string;
}

/**
 * Screen header. Use `size="large"` on tab roots and `compact` (default) on pushed screens.
 *
 * @example <Header title={t("mockTest.history.title")} onBack={navigation.goBack} />
 */
export function Header({ title, subtitle, onBack, onClose, right, size = "compact", className }: HeaderProps) {
  const { t } = useTranslation();

  if (size === "large") {
    return (
      <View className={cn("flex-row items-end justify-between px-screen pb-3 pt-2", className)}>
        <View className="flex-1 pe-3">
          {title ? (
            <Text variant="h1" accessibilityRole="header" numberOfLines={2}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text variant="callout" tone="muted" className="mt-0.5">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View className="flex-row items-center gap-1">{right}</View> : null}
      </View>
    );
  }

  return (
    <View className={cn("min-h-[56px] flex-row items-center px-2", className)}>
      <View className="w-12 items-start">
        {onBack ? (
          <IconButton icon={ChevronLeft} accessibilityLabel={t("common.back")} onPress={onBack} size={26} />
        ) : onClose ? (
          <IconButton icon={X} accessibilityLabel={t("common.close")} onPress={onClose} />
        ) : null}
      </View>
      <View className="flex-1 items-center px-1">
        {title ? (
          <Text variant="h3" accessibilityRole="header" numberOfLines={1} align="center">
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="caption" tone="muted" numberOfLines={1} align="center">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="min-w-[48px] flex-row items-center justify-end">{right}</View>
    </View>
  );
}
