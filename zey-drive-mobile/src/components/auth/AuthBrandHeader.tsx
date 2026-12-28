import { View } from "react-native";
import { type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface AuthBrandHeaderProps {
  title: string;
  subtitle?: string;
  /** Icon in the emerald tile. Left out: the Zey Drive logo. */
  icon?: LucideIcon;
  /** Show the "ዜይ ድራይቭ / Zey Drive" wordmark under the tile (default true). */
  showWordmark?: boolean;
  className?: string;
}

/**
 * Hero block for auth screens: the logo or an emerald icon tile + wordmark, then an h1
 * title and a muted subtitle. Sub-steps (phone, OTP, reset) pass their own
 * icon and hide the wordmark.
 */
export function AuthBrandHeader({
  title,
  subtitle,
  icon: Glyph,
  showWordmark = true,
  className,
}: AuthBrandHeaderProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  return (
    <View className={cn("mb-8 mt-4 items-center", className)}>
      {Glyph ? (
        <View className="h-16 w-16 items-center justify-center rounded-card bg-primary dark:bg-primary-dark">
          <Glyph size={32} color={colors.onPrimary} strokeWidth={2.2} />
        </View>
      ) : (
        <BrandLogo size={80} />
      )}
      {showWordmark ? (
        <Text variant="bodyStrong" tone="primary" className="mt-3" accessibilityRole="text">
          {t("common.appName")}
        </Text>
      ) : null}
      <Text variant="h1" align="center" accessibilityRole="header" className={showWordmark ? "mt-4" : "mt-5"}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="body" tone="muted" align="center" className="mt-2 px-2">
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}
