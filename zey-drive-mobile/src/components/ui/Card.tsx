import { Pressable, View, type PressableProps, type ViewProps } from "react-native";
import { shadows } from "@/config/theme";
import { cn } from "./cn";

export type CardVariant = "elevated" | "outlined" | "tonal" | "primary";

export interface CardProps extends ViewProps {
  variant?: CardVariant;
  /** Inner padding: none 0, sm 12, md 16 (default), lg 20. */
  padding?: "none" | "sm" | "md" | "lg";
  /** Makes the whole card pressable. */
  onPress?: PressableProps["onPress"];
  accessibilityLabel?: string;
  className?: string;
}

const variantClass: Record<CardVariant, string> = {
  elevated: "bg-surface dark:bg-surface-dark border border-line/60 dark:border-line-dark",
  outlined: "bg-surface dark:bg-surface-dark border border-line dark:border-line-dark",
  tonal: "bg-surface-muted dark:bg-surface-muted-dark",
  primary: "bg-primary dark:bg-primary-soft-dark",
};

const paddingClass = { none: "", sm: "p-3", md: "p-4", lg: "p-5" } as const;

/**
 * Surface container, radius 16. `elevated` adds the soft contract shadow.
 *
 * @example <Card onPress={open}><Text variant="h3">…</Text></Card>
 */
export function Card({
  variant = "elevated",
  padding = "md",
  onPress,
  className,
  style,
  children,
  accessibilityLabel,
  ...rest
}: CardProps) {
  const classes = cn("rounded-card", variantClass[variant], paddingClass[padding], className);
  const shadow = variant === "elevated" ? shadows.md : undefined;

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        className={cn(classes, "active:opacity-90")}
        style={[shadow, style as object]}
        {...(rest as object)}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View className={classes} style={[shadow, style]} accessibilityLabel={accessibilityLabel} {...rest}>
      {children}
    </View>
  );
}
