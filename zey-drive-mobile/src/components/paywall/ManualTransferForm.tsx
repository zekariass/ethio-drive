import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Info } from "lucide-react-native";
import { Card, Icon, Text, TextInput, cn } from "@/components/ui";
import type { PaymentMethod, VerificationParam } from "@/types/billing";
import { PackageSummary } from "./PackageCard";
import { ReceivingAccountDetails } from "./ReceivingAccountDetails";
import { lengthHint, type PaywallPackage } from "./paywallUtils";

export interface ManualTransferFormProps {
  method: PaymentMethod;
  selectedPackage: PaywallPackage | null;
  values: Record<string, string>;
  /** Field-name → message, shown under each input. */
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
}

function keyboardTypeFor(param: VerificationParam) {
  if (param.type === "number") return "numeric" as const;
  if (param.type === "phone") return "phone-pad" as const;
  return "default" as const;
}

/**
 * "Pay and verify", step 2 (after Verify on a method): a reminder of where the money went and
 * the receipt fields Veritas needs for that method. The Verify button lives in the screen footer.
 */
export function ManualTransferForm({ method, selectedPackage, values, errors, onChange }: ManualTransferFormProps) {
  const { t } = useTranslation();
  const params = method.verificationParams ?? [];

  return (
    <View className="pt-2">
      {selectedPackage ? <PackageSummary pkg={selectedPackage} className="mb-4" /> : null}

      <Card variant="outlined" padding="md" className="mb-4">
        <Text variant="caption" tone="muted">
          {t("paywall.verify.paidTo")}
        </Text>
        <Text variant="h3" className="mb-2">
          {method.displayName}
        </Text>
        <View className="gap-2">
          {(method.receivingAccounts ?? []).map((a) => (
            <ReceivingAccountDetails key={a.id} account={a} />
          ))}
        </View>
      </Card>

      <View className="mb-5 flex-row gap-2.5 rounded-card bg-info-tint p-4 dark:bg-info-tint-dark">
        <View className="pt-0.5">
          <Icon icon={Info} size={18} tone="primary" />
        </View>
        <Text variant="callout" className="flex-1 text-info dark:text-info-dark">
          {t("paywall.verify.formHint")}
        </Text>
      </View>

      <Text variant="h3" className="mb-3">
        {t("subscriptions.verificationDetails")}
      </Text>

      {params.length === 0 ? (
        <Text variant="callout" tone="muted">
          {t("subscriptions.noVerificationParams")}
        </Text>
      ) : (
        <View className="gap-4">
          {params.map((param) => {
            const error = errors[param.name];
            const hint = lengthHint(param, t);
            return (
              <View key={param.name}>
                <Text variant="label" className="mb-1.5">
                  {param.label}
                  {param.required ? <Text variant="label" tone="danger">{" *"}</Text> : null}
                </Text>
                <TextInput
                  value={values[param.name] ?? ""}
                  onChangeText={(text) => onChange(param.name, text)}
                  placeholder={param.example ?? ""}
                  accessibilityLabel={param.label}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType={keyboardTypeFor(param)}
                  maxLength={param.maxLength}
                  className={cn(
                    "min-h-[48px] rounded-control border bg-surface px-4 py-3 dark:bg-surface-dark",
                    error ? "border-danger dark:border-danger-dark" : "border-line dark:border-line-dark",
                  )}
                />
                {error ? (
                  <Text variant="caption" tone="danger" className="mt-1">
                    {error}
                  </Text>
                ) : hint ? (
                  <Text variant="caption" tone="subtle" className="mt-1">
                    {hint}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
