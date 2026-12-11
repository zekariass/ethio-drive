import { memo } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Tag, WifiOff } from "lucide-react-native";
import { Badge, Card, Icon, Text, cn } from "@/components/ui";
import {
  badgeLabel,
  formatPrice,
  formatShortDate,
  getPricing,
  periodLabel,
  type PaywallPackage,
} from "./paywallUtils";

export interface PackageCardProps {
  pkg: PaywallPackage;
  selected: boolean;
  onSelect: (pkg: PaywallPackage) => void;
}

/** Selectable plan card: name, period, ETB price, badge, sale and offline-days info. */
export const PackageCard = memo(function PackageCard({ pkg, selected, onSelect }: PackageCardProps) {
  const { t, i18n } = useTranslation();
  const pricing = getPricing(pkg);
  const badge = badgeLabel(pkg, t);
  const period = periodLabel(pkg, t);
  const price = formatPrice(pricing.payMinor, pkg.currency, t);
  const offlineDays = typeof pkg.offlineLeaseDays === "number" && pkg.offlineLeaseDays > 0 ? pkg.offlineLeaseDays : null;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={`${pkg.name}, ${period}, ${price}${badge ? `, ${badge}` : ""}`}
      onPress={() => onSelect(pkg)}
      className={cn(
        "rounded-card border-2 p-4 active:opacity-90",
        selected
          ? "border-primary bg-primary-tint dark:border-primary-dark dark:bg-primary-tint-dark"
          : badge
            ? "border-primary-soft bg-surface dark:border-primary-soft-dark dark:bg-surface-dark"
            : "border-line bg-surface dark:border-line-dark dark:bg-surface-dark",
      )}
    >
      {badge || pricing.originalMinor != null ? (
        <View className="mb-2 flex-row flex-wrap gap-2">
          {badge ? <Badge label={badge} tone="primary" solid /> : null}
          {pricing.originalMinor != null ? <Badge label={t("paywall.sale")} tone="accent" icon={Tag} /> : null}
        </View>
      ) : null}

      <View className="flex-row items-start gap-3">
        <View
          className={cn(
            "mt-0.5 h-6 w-6 items-center justify-center rounded-full border-2",
            selected ? "border-primary dark:border-primary-dark" : "border-subtle dark:border-subtle-dark",
          )}
        >
          {selected ? <View className="h-3 w-3 rounded-full bg-primary dark:bg-primary-dark" /> : null}
        </View>

        <View className="flex-1">
          <Text variant="bodyStrong" numberOfLines={2}>
            {pkg.name}
          </Text>
          <Text variant="caption" tone="muted">
            {period}
          </Text>
        </View>

        <View className="items-end">
          <Text variant="h3" tone={selected ? "primary" : "default"} weight="bold">
            {price}
          </Text>
          {pricing.originalMinor != null ? (
            <Text variant="caption" tone="subtle" className="line-through">
              {formatPrice(pricing.originalMinor, pkg.currency, t)}
            </Text>
          ) : null}
        </View>
      </View>

      {pkg.description ? (
        <Text variant="callout" tone="muted" className="mt-2 ps-9" numberOfLines={3}>
          {pkg.description}
        </Text>
      ) : null}

      {offlineDays != null ? (
        <View className="mt-2 flex-row items-center gap-1.5 ps-9">
          <Icon icon={WifiOff} size={14} tone="muted" />
          <Text variant="caption" tone="muted">
            {t("paywall.offlineDays", { days: offlineDays })}
          </Text>
        </View>
      ) : null}

      {pricing.saleEndsAt ? (
        <Text variant="captionStrong" tone="accent" className="mt-2 ps-9">
          {t("paywall.saleEnds", { date: formatShortDate(pricing.saleEndsAt, i18n.language) })}
        </Text>
      ) : null}
    </Pressable>
  );
});

export interface PackageSummaryProps {
  pkg: PaywallPackage;
  className?: string;
}

/** Compact "what you're paying for" strip used on the manual-transfer steps. */
export function PackageSummary({ pkg, className }: PackageSummaryProps) {
  const { t } = useTranslation();
  const pricing = getPricing(pkg);
  return (
    <Card variant="tonal" padding="md" className={cn("flex-row items-center justify-between", className)}>
      <View className="flex-1 pe-3">
        <Text variant="label" numberOfLines={1}>
          {pkg.name}
        </Text>
        <Text variant="caption" tone="muted">
          {periodLabel(pkg, t)}
        </Text>
      </View>
      <Text variant="bodyStrong" tone="primary">
        {formatPrice(pricing.payMinor, pkg.currency, t)}
      </Text>
    </Card>
  );
}
