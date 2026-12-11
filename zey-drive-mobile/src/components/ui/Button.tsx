import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Leading icon. */
  icon?: LucideIcon;
  /** Trailing icon (e.g. arrow). */
  iconRight?: LucideIcon;
  /** Stretch to the container width (default true). */
  fullWidth?: boolean;
  className?: string;
}

const containerByVariant: Record<ButtonVariant, string> = {
  primary: "bg-primary dark:bg-primary-dark active:bg-primary-pressed",
  secondary:
    "bg-surface dark:bg-surface-dark border border-line dark:border-line-dark active:bg-surface-muted dark:active:bg-surface-muted-dark",
  ghost: "bg-transparent active:bg-primary-tint dark:active:bg-primary-tint-dark",
  danger: "bg-danger active:opacity-90",
  accent: "bg-accent active:opacity-90",
};

const textByVariant: Record<ButtonVariant, string> = {
  primary: "text-white dark:text-ink",
  secondary: "text-ink dark:text-ink-dark",
  ghost: "text-primary dark:text-primary-dark",
  danger: "text-white",
  accent: "text-ink",
};

const containerBySize: Record<ButtonSize, string> = {
  sm: "min-h-[40px] px-4 rounded-control",
  md: "min-h-[48px] px-5 rounded-control",
  lg: "min-h-[56px] px-6 rounded-card",
};

const textBySize: Record<ButtonSize, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg",
};

const iconBySize: Record<ButtonSize, number> = { sm: 16, md: 18, lg: 20 };

/**
 * Primary action button. Minimum 48dp touch target at md/lg.
 *
 * @example <Button title={t("home.startPractice")} icon={Play} onPress={start} />
 */
export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  icon: LeadIcon,
  iconRight: TrailIcon,
  fullWidth = true,
  className,
  ...rest
}: ButtonProps) {
  const { colors, isDark } = useResolvedTheme();
  const isDisabled = disabled || loading;
  const fg =
    variant === "primary"
      ? isDark
        ? "#0F172A"
        : "#FFFFFF"
      : variant === "danger"
        ? "#FFFFFF"
        : variant === "accent"
          ? "#0F172A"
          : variant === "ghost"
            ? colors.primary
            : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={size === "sm" ? 4 : 0}
      className={cn(
        "flex-row items-center justify-center",
        containerByVariant[variant],
        containerBySize[size],
        fullWidth ? "self-stretch" : "self-start",
        isDisabled && "opacity-50",
        className,
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View className="flex-row items-center justify-center gap-2">
          {LeadIcon ? <LeadIcon size={iconBySize[size]} color={fg} strokeWidth={2.2} /> : null}
          <Text
            className={cn("font-semibold text-center", textBySize[size], textByVariant[variant])}
            numberOfLines={1}
          >
            {title}
          </Text>
          {TrailIcon ? <TrailIcon size={iconBySize[size]} color={fg} strokeWidth={2.2} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export interface IconButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: LucideIcon;
  /** Required for screen readers. */
  accessibilityLabel: string;
  variant?: "plain" | "tonal" | "primary";
  size?: number;
  color?: string;
  className?: string;
}

/** Round 44dp icon-only button (with hitSlop it reaches 48dp). */
export function IconButton({
  icon: Glyph,
  variant = "plain",
  size = 22,
  color,
  className,
  ...rest
}: IconButtonProps) {
  const { colors, isDark } = useResolvedTheme();
  const fg =
    color ?? (variant === "primary" ? (isDark ? "#0F172A" : "#FFFFFF") : variant === "tonal" ? colors.primary : colors.text);
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      className={cn(
        "h-11 w-11 items-center justify-center rounded-full",
        variant === "plain" && "active:bg-surface-muted dark:active:bg-surface-muted-dark",
        variant === "tonal" && "bg-primary-tint dark:bg-primary-tint-dark active:opacity-80",
        variant === "primary" && "bg-primary dark:bg-primary-dark active:opacity-90",
        className,
      )}
      {...rest}
    >
      <Glyph size={size} color={fg} strokeWidth={2} />
    </Pressable>
  );
}
