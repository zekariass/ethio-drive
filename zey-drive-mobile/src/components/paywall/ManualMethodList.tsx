import { useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { CheckCircle2 } from "lucide-react-native";
import { Button, Card, Text } from "@/components/ui";
import type { PaymentMethod } from "@/types/billing";
import { PackageSummary } from "./PackageCard";
import { PaymentInstructions } from "./PaymentInstructions";
import { ReceivingAccountDetails } from "./ReceivingAccountDetails";
import { formatPrice, getPricing, type PaywallPackage } from "./paywallUtils";

export interface ManualMethodListProps {
  methods: PaymentMethod[];
  selectedPackage: PaywallPackage | null;
  /** "Verify" on a method: go to the receipt form for it. */
  onSelect: (method: PaymentMethod) => void;
}

/**
 * "Pay and verify", step 1: where to send the money. One card per method (CBE, Telebirr…)
 * with its accounts and a Verify button that opens the receipt form for that method.
 */
export function ManualMethodList({ methods, selectedPackage, onSelect }: ManualMethodListProps) {
  const { t } = useTranslation();
  const sorted = useMemo(
    () => methods.slice().sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [methods],
  );
  const amount = selectedPackage
    ? formatPrice(getPricing(selectedPackage).payMinor, selectedPackage.currency, t)
    : null;

  return (
    <View className="pt-2">
      {selectedPackage ? <PackageSummary pkg={selectedPackage} className="mb-4" /> : null}
      <Text variant="callout" tone="muted" className="mb-4">
        {amount ? t("paywall.verify.intro", { amount }) : t("paywall.verify.introNoAmount")}
      </Text>

      {sorted.length === 0 ? (
        <Text variant="callout" tone="muted">
          {t("paywall.verify.none")}
        </Text>
      ) : (
        <View className="gap-3">
          {sorted.map((method) => (
            <Card key={method.id} variant="outlined" padding="md">
              <Text variant="h3" className="mb-2">
                {method.displayName}
              </Text>
              {method.paymentInstructions ? (
                <PaymentInstructions html={method.paymentInstructions} horizontalInset={96} />
              ) : null}
              <View className="gap-2">
                {(method.receivingAccounts ?? []).map((a) => (
                  <ReceivingAccountDetails key={a.id} account={a} />
                ))}
              </View>
              <Button
                title={t("paywall.verify.button")}
                icon={CheckCircle2}
                variant="secondary"
                className="mt-3"
                onPress={() => onSelect(method)}
                accessibilityLabel={`${t("paywall.verify.button")} ${method.displayName}`}
              />
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}
