import { Pressable } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { cn } from "./cn";

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  disabled?: boolean;
  className?: string;
}

/**
 * Selectable pill (filters, licence categories, languages). 40dp tall + hitSlop.
 *
 * @example <Chip label="B" selected={id===1} onPress={() => select(1)} />
 */
export function Chip({ label, selected = false, onPress, icon: Glyph, disabled, className }: ChipProps) {
  const { colors, isDark } = useResolvedTheme();
  const fg = selected ? (isDark ? "#0F172A" : "#FFFFFF") : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled || !onPress}
      hitSlop={4}
      className={cn(
        "min-h-[40px] flex-row items-center gap-1.5 rounded-full border px-4",
        selected
          ? "border-primary bg-primary dark:border-primary-dark dark:bg-primary-dark"
          : "border-line bg-surface dark:border-line-dark dark:bg-surface-dark active:bg-surface-muted dark:active:bg-surface-muted-dark",
        disabled && "opacity-50",
        className,
      )}
    >
      {Glyph ? <Glyph size={16} color={fg} strokeWidth={2.2} /> : null}
      <Text
        variant="label"
        className={selected ? "text-white dark:text-ink" : "text-ink dark:text-ink-dark"}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}
