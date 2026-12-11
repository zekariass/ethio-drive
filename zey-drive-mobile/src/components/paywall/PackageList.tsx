import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { EmptyState, SectionHeader } from "@/components/ui";
import { PackageCard } from "./PackageCard";
import type { PaywallPackage } from "./paywallUtils";

export interface PackageListProps {
  packages: PaywallPackage[];
  selectedId: number | null;
  onSelect: (pkg: PaywallPackage) => void;
  /** Section title; defaults to "Choose your plan". */
  title?: string;
}

/** Radio group of plan cards. */
export function PackageList({ packages, selectedId, onSelect, title }: PackageListProps) {
  const { t } = useTranslation();

  return (
    <View>
      <SectionHeader title={title ?? t("paywall.plansTitle")} />
      {packages.length === 0 ? (
        <EmptyState title={t("subscriptions.noOfferings")} fill={false} />
      ) : (
        <View accessibilityRole="radiogroup" className="gap-3">
          {packages.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} selected={pkg.id === selectedId} onSelect={onSelect} />
          ))}
        </View>
      )}
    </View>
  );
}
