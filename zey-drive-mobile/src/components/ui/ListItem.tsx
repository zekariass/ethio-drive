import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { toneColor, type IconTone } from "./Icon";
import { cn } from "./cn";

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Leading lucide icon, drawn in a tinted rounded square. */
  icon?: LucideIcon;
  iconTone?: IconTone;
  /** Custom leading element (wins over icon). */
  leading?: ReactNode;
  /** Trailing element; defaults to a chevron when onPress is set. */
  trailing?: ReactNode;
  /** Small value text before the chevron (e.g. current language). */
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  /** Draw a hairline under the row (for grouped lists). */
  divider?: boolean;
  className?: string;
}

/**
 * 56dp+ row for settings/profile/menus. Group rows inside a <Card padding="none">.
 *
 * @example <ListItem icon={Languages} title={t("profile.language")} value="አማርኛ" onPress={open} />
 */
export function ListItem({
  title,
  subtitle,
  icon: Glyph,
  iconTone = "primary",
  leading,
  trailing,
  value,
  onPress,
  destructive,
  disabled,
  divider,
  className,
}: ListItemProps) {
  const { colors } = useResolvedTheme();
  const tone: IconTone = destructive ? "danger" : iconTone;

  const content = (
    <View
      className={cn(
        "min-h-[56px] flex-row items-center gap-3 px-4 py-3",
        divider && "border-b border-line dark:border-line-dark",
      )}
    >
      {leading ??
        (Glyph ? (
          <View
            className={cn(
              "h-10 w-10 items-center justify-center rounded-control",
              destructive ? "bg-danger-tint dark:bg-danger-tint-dark" : "bg-primary-tint dark:bg-primary-tint-dark",
            )}
          >
            <Glyph size={20} color={toneColor(tone, colors)} strokeWidth={2} />
          </View>
        ) : null)}
      <View className="flex-1">
        <Text variant="bodyStrong" tone={destructive ? "danger" : "default"} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="callout" tone="muted" numberOfLines={1} className="max-w-[45%]">
          {value}
        </Text>
      ) : null}
      {trailing ?? (onPress ? <ChevronRight size={20} color={colors.textTertiary} /> : null)}
    </View>
  );

  if (!onPress) return <View className={className}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      disabled={disabled}
      onPress={onPress}
      className={cn("active:bg-surface-muted dark:active:bg-surface-muted-dark", disabled && "opacity-50", className)}
    >
      {content}
    </Pressable>
  );
}
