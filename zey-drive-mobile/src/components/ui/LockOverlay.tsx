import type { ReactNode } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Lock, Sparkles } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { Button } from "./Button";
import { cn } from "./cn";

export interface LockOverlayProps {
  /** Content shown dimmed behind the lock (e.g. the teaser paragraph). */
  children?: ReactNode;
  title?: string;
  message?: string;
  /** Opens the paywall. */
  onUnlock: () => void;
  unlockLabel?: string;
  /** "inline" sits below a teaser; "cover" overlays the children. */
  mode?: "inline" | "cover";
  className?: string;
}

/**
 * Soft lock for premium content with a single "Unlock" CTA (CONTRACT §9 states).
 *
 * @example
 * <LockOverlay onUnlock={() => navigation.navigate("PaywallScreen")}>
 *   <Text numberOfLines={4}>{teaser}</Text>
 * </LockOverlay>
 */
export function LockOverlay({
  children,
  title,
  message,
  onUnlock,
  unlockLabel,
  mode = "inline",
  className,
}: LockOverlayProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  const panel = (
    <View className="items-center rounded-card bg-surface dark:bg-surface-dark border border-line dark:border-line-dark px-5 py-5">
      <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-accent-tint dark:bg-accent-tint-dark">
        <Lock size={22} color={colors.accentText} strokeWidth={2.2} />
      </View>
      <Text variant="h3" align="center">
        {title ?? t("lock.title")}
      </Text>
      <Text variant="callout" tone="muted" align="center" className="mt-1 mb-4">
        {message ?? t("lock.message")}
      </Text>
      <Button title={unlockLabel ?? t("lock.unlock")} icon={Sparkles} onPress={onUnlock} />
    </View>
  );

  if (mode === "cover") {
    return (
      <View className={cn("relative overflow-hidden rounded-card", className)}>
        <View style={{ opacity: 0.25 }} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          {children}
        </View>
        <View className="absolute inset-0 justify-center p-4">{panel}</View>
      </View>
    );
  }

  return (
    <View className={className}>
      {children ? (
        <View style={{ opacity: 0.55 }} pointerEvents="none">
          {children}
        </View>
      ) : null}
      <View className={children ? "mt-3" : undefined}>{panel}</View>
    </View>
  );
}
