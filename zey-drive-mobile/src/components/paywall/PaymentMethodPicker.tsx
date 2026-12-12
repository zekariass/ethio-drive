import { memo } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react-native";
import { Icon, IconTile, SectionHeader, Text, cn } from "@/components/ui";
import { payOptionDescription, payOptionIcon, payOptionTitle, type PayOption } from "./paywallUtils";

export interface PaymentMethodPickerProps {
  /** From `buildPayOptions`: "online" (ArifPay checkout) and/or "verify" (pay directly, then verify). */
  options: PayOption[];
  selected: PayOption | null;
  onSelect: (option: PayOption) => void;
}

/** "Pay with": Pay online (ArifPay) or Pay and verify (direct transfer checked by Veritas). */
export const PaymentMethodPicker = memo(function PaymentMethodPicker({
  options,
  selected,
  onSelect,
}: PaymentMethodPickerProps) {
  const { t } = useTranslation();

  return (
    <View>
      <SectionHeader title={t("paywall.payWith")} />
      <View accessibilityRole="radiogroup" className="gap-3">
        {options.map((option) => {
          const isSelected = option === selected;
          const title = payOptionTitle(option, t);
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, checked: isSelected }}
              accessibilityLabel={title}
              onPress={() => onSelect(option)}
              className={cn(
                "min-h-[64px] flex-row items-center gap-3 rounded-card border-2 p-3.5 active:opacity-90",
                isSelected
                  ? "border-primary bg-primary-tint dark:border-primary-dark dark:bg-primary-tint-dark"
                  : "border-line bg-surface dark:border-line-dark dark:bg-surface-dark",
              )}
            >
              <IconTile icon={payOptionIcon(option)} size={40} tone={option === "verify" ? "info" : "primary"} />
              <View className="flex-1">
                <Text variant="bodyStrong" numberOfLines={1}>
                  {title}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={3}>
                  {payOptionDescription(option, t)}
                </Text>
              </View>
              <View
                className={cn(
                  "h-6 w-6 items-center justify-center rounded-full border-2",
                  isSelected ? "border-primary dark:border-primary-dark" : "border-subtle dark:border-subtle-dark",
                )}
              >
                {isSelected ? <View className="h-3 w-3 rounded-full bg-primary dark:bg-primary-dark" /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {options.includes("online") ? (
        <View className="mt-3 flex-row items-center gap-1.5">
          <Icon icon={ShieldCheck} size={14} tone="muted" />
          <Text variant="caption" tone="muted" className="flex-1">
            {t("paywall.onlineSecureNote")}
          </Text>
        </View>
      ) : null}
    </View>
  );
});
