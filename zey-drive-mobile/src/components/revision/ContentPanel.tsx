import type { ReactNode } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { Skeleton, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

interface ContentPanelProps {
  title: string;
  icon: LucideIcon;
  /** primary = explanation, accent = tips. */
  tone: "primary" | "accent";
  /** Shows skeleton lines instead of children. */
  loading?: boolean;
  children?: ReactNode;
  className?: string;
}

const toneClass = {
  primary: "bg-primary-tint dark:bg-primary-tint-dark border-primary/20 dark:border-primary-dark/30",
  accent: "bg-accent-tint dark:bg-accent-tint-dark border-accent/30 dark:border-accent-dark/30",
} as const;

/** Tinted card used for the explanation and tips under a question. */
export function ContentPanel({ title, icon: Glyph, tone, loading, children, className }: ContentPanelProps) {
  const { colors } = useResolvedTheme();
  return (
    <View className={cn("mt-4 rounded-card border p-4", toneClass[tone], className)}>
      <View className="mb-2 flex-row items-center gap-2">
        <Glyph size={18} color={tone === "primary" ? colors.primary : colors.accentText} strokeWidth={2.2} />
        <Text variant="label" tone={tone === "primary" ? "primary" : "accent"}>
          {title}
        </Text>
      </View>
      {loading ? (
        <View className="gap-2 pt-1">
          <Skeleton height={14} />
          <Skeleton height={14} width="85%" />
          <Skeleton height={14} width="60%" />
        </View>
      ) : (
        children
      )}
    </View>
  );
}
