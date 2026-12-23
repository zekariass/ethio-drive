import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui";
import type { ReceivingAccount } from "@/types/billing";
import { CopyButton } from "./CopyButton";
import { copyableNumber } from "./copyValues";

/**
 * One account to pay into, with only the fields the admin chose to show
 * (e.g. CBE: account number + name; Telebirr: phone + name). Account and phone numbers get a Copy button
 * (and stay selectable), so they can be pasted into Telebirr or a banking app.
 */
export function ReceivingAccountDetails({ account }: { account: ReceivingAccount }) {
  const { t } = useTranslation();
  const rows: Array<[string, string, boolean]> = [];
  if (account.bankName) rows.push([t("subscriptions.receivingAccount.bank"), account.bankName, false]);
  if (account.accountNumber) rows.push([t("subscriptions.receivingAccount.account"), account.accountNumber, true]);
  if (account.phoneNumber) rows.push([t("subscriptions.receivingAccount.phone"), account.phoneNumber, true]);
  if (account.accountHolderName) rows.push([t("subscriptions.receivingAccount.name"), account.accountHolderName, false]);
  if (rows.length === 0 && !account.note) return null;

  return (
    <View className="rounded-control bg-surface-muted p-3 dark:bg-surface-muted-dark">
      {account.label ? (
        <Text variant="label" tone="muted" className="mb-1.5">
          {account.label}
        </Text>
      ) : null}
      {rows.map(([label, value, copyable]) =>
        copyable ? (
          <View key={label} className="mb-2">
            <Text variant="caption" tone="muted">
              {label}
            </Text>
            <View className="flex-row items-center justify-between gap-3">
              <Text
                variant="bodyStrong"
                selectable
                className="flex-shrink text-lg"
                accessibilityLabel={`${label}: ${value}`}
              >
                {value}
              </Text>
              <CopyButton value={copyableNumber(value)} what={label} />
            </View>
          </View>
        ) : (
          <View key={label} className="mb-1 flex-row items-baseline justify-between gap-3">
            <Text variant="caption" tone="muted">
              {label}
            </Text>
            <Text variant="body" selectable className="flex-shrink text-right" accessibilityLabel={`${label}: ${value}`}>
              {value}
            </Text>
          </View>
        ),
      )}
      {account.note ? (
        <Text variant="caption" tone="muted" className="mt-1">
          {account.note}
        </Text>
      ) : null}
    </View>
  );
}
