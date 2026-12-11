import { useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Landmark } from "lucide-react-native";
import { Card, ListItem, Text } from "@/components/ui";
import type { PaymentMethod } from "@/types/billing";
import { PackageSummary } from "./PackageCard";
import type { PaywallPackage } from "./paywallUtils";

export interface ManualMethodListProps {
  methods: PaymentMethod[];
  selectedPackage: PaywallPackage | null;
  onSelect: (method: PaymentMethod) => void;
}

/** Step 1 of the bank-transfer fallback: pick the account the money was sent to. */
export function ManualMethodList({ methods, selectedPackage, onSelect }: ManualMethodListProps) {
  const { t } = useTranslation();
  const sorted = useMemo(
    () => methods.slice().sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [methods],
  );

  return (
    <View className="pt-2">
      {selectedPackage ? <PackageSummary pkg={selectedPackage} className="mb-5" /> : null}
      <Text variant="h3">{t("subscriptions.selectMethod")}</Text>
      <Text variant="callout" tone="muted" className="mb-4 mt-1">
        {t("paywall.manual.subtitle")}
      </Text>
      <Card padding="none" variant="outlined" className="overflow-hidden">
        {sorted.map((method, i) => (
          <ListItem
            key={method.id}
            icon={Landmark}
            title={method.displayName}
            onPress={() => onSelect(method)}
            divider={i < sorted.length - 1}
          />
        ))}
      </Card>
    </View>
  );
}
