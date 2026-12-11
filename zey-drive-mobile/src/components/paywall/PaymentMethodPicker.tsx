import { memo } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react-native";
import { Icon, IconTile, SectionHeader, Text, TextInput, cn } from "@/components/ui";
import { payOptionDescription, payOptionIcon, payOptionTitle, type PayOption } from "./paywallUtils";

export interface PaymentMethodPickerProps {
  /** From `buildPayOptions`: Telebirr, ArifPay checkout, then bank transfer. */
  options: PayOption[];
  selected: PayOption | null;
  onSelect: (option: PayOption) => void;
  /** Telebirr payer phone (shown under the Telebirr option when it is selected). */
  phone: string;
  onPhoneChange: (phone: string) => void;
  phoneError?: string | null;
}

/**
 * Radio list of payment options (CONTRACT §8): Telebirr USSD push first, then the
 * ArifPay hosted checkout, with bank transfer + verification as the fallback.
 */
export const PaymentMethodPicker = memo(function PaymentMethodPicker({
  options,
  selected,
  onSelect,
  phone,
  onPhoneChange,
  phoneError,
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
            <View key={option}>
              <Pressable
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
                <IconTile icon={payOptionIcon(option)} size={40} tone={option === "manual" ? "info" : "primary"} />
                <View className="flex-1">
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {title}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={2}>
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

              {isSelected && option === "telebirr" ? (
                <View className="mt-3 px-1">
                  <Text variant="label" className="mb-1.5">
                    {t("paywallOffline.phoneLabel")}
                  </Text>
                  <TextInput
                    value={phone}
                    onChangeText={onPhoneChange}
                    placeholder="09XXXXXXXX"
                    accessibilityLabel={t("paywallOffline.phoneLabel")}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    maxLength={16}
                    className={cn(
                      "min-h-[48px] rounded-control border bg-surface px-4 py-3 dark:bg-surface-dark",
                      phoneError ? "border-danger dark:border-danger-dark" : "border-line dark:border-line-dark",
                    )}
                  />
                  <Text variant="caption" tone={phoneError ? "danger" : "subtle"} className="mt-1">
                    {phoneError ?? t("paywallOffline.phoneHint")}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <View className="mt-3 flex-row items-center gap-1.5">
        <Icon icon={ShieldCheck} size={14} tone="muted" />
        <Text variant="caption" tone="muted" className="flex-1">
          {t("paywall.secureNote")}
        </Text>
      </View>
    </View>
  );
});
