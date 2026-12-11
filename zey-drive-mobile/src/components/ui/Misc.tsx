import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { toneColor, type IconTone } from "./Icon";
import { cn } from "./cn";

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  /** Right-aligned text action, e.g. "See all". */
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/** Section title row with optional "See all" action. No all-caps (Ge'ez). */
export function SectionHeader({ title, subtitle, actionLabel, onAction, className }: SectionHeaderProps) {
  return (
    <View className={cn("mb-3 mt-6 flex-row items-end justify-between", className)}>
      <View className="flex-1 pe-3">
        <Text variant="h3" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12}>
          <Text variant="label" tone="primary">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface StatTileProps {
  label: string;
  /** Display value; pass "–" when unknown. */
  value: string;
  icon?: LucideIcon;
  tone?: IconTone;
  hint?: string;
  onPress?: () => void;
  className?: string;
}

/** Compact metric tile (streak, accuracy, tests taken). Place 2–3 in a row with flex-1. */
export function StatTile({ label, value, icon: Glyph, tone = "primary", hint, onPress, className }: StatTileProps) {
  const { colors } = useResolvedTheme();
  const body = (
    <View
      className={cn(
        "flex-1 rounded-card border border-line bg-surface p-3.5 dark:border-line-dark dark:bg-surface-dark",
        className,
      )}
    >
      {Glyph ? (
        <View className="mb-2">
          <Glyph size={20} color={toneColor(tone, colors)} strokeWidth={2.2} />
        </View>
      ) : null}
      <Text variant="h2" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={2}>
        {label}
      </Text>
      {hint ? (
        <Text variant="caption" tone="subtle" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="flex-1 active:opacity-80">
      {body}
    </Pressable>
  );
}

/** Hairline divider. */
export function Divider({ className }: { className?: string }) {
  return <View className={cn("h-px bg-line dark:bg-line-dark", className)} />;
}

/** Initials avatar. */
export function Avatar({ name, size = 48, children }: { name?: string | null; size?: number; children?: ReactNode }) {
  const initials =
    (name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";
  return (
    <View
      className="items-center justify-center rounded-full bg-primary-tint dark:bg-primary-tint-dark"
      style={{ width: size, height: size }}
    >
      {children ?? (
        <Text variant={size >= 56 ? "h2" : "bodyStrong"} tone="primary">
          {initials}
        </Text>
      )}
    </View>
  );
}

/** Tinted rounded-square icon holder used in quick actions and list rows. */
export function IconTile({
  icon: Glyph,
  tone = "primary",
  size = 44,
  className,
}: {
  icon: LucideIcon;
  tone?: "primary" | "accent" | "danger" | "success" | "info";
  size?: number;
  className?: string;
}) {
  const { colors } = useResolvedTheme();
  const bg = {
    primary: "bg-primary-tint dark:bg-primary-tint-dark",
    accent: "bg-accent-tint dark:bg-accent-tint-dark",
    danger: "bg-danger-tint dark:bg-danger-tint-dark",
    success: "bg-success-tint dark:bg-success-tint-dark",
    info: "bg-info-tint dark:bg-info-tint-dark",
  }[tone];
  const color = tone === "info" ? colors.primary : toneColor(tone === "accent" ? "accent" : tone, colors);
  return (
    <View className={cn("items-center justify-center rounded-control", bg, className)} style={{ width: size, height: size }}>
      <Glyph size={Math.round(size * 0.5)} color={tone === "accent" ? colors.accentText : color} strokeWidth={2.2} />
    </View>
  );
}
