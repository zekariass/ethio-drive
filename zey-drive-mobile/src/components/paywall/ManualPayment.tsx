import { useMemo, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { CircleHelp } from "lucide-react-native";
import { Card, Chip, Text, TextInput, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { PaymentMethod, VerificationParam } from "@/types/billing";
import { PackageSummary } from "./PackageCard";
import { PaymentInstructions } from "./PaymentInstructions";
import { ReceivingAccountDetails } from "./ReceivingAccountDetails";
import { CopyButton } from "./CopyButton";
import { plainAmount } from "./copyValues";
import { HelpVideo } from "./HelpVideo";
import { Callout, ReceiptGuide } from "./ReceiptGuide";
import { ReferralField } from "./ReferralField";
import { ACCOUNT_DIGITS_FIELD, receiptInputLimit } from "./receiptReference";
import type { ReferralQuote, ReferralReason } from "@/api/referrals";
import { formatPrice, getPricing, lengthHint, sortMethods, visibleParams, type PaywallPackage } from "./paywallUtils";

export interface ManualPaymentProps {
  methods: PaymentMethod[];
  selectedPackage: PaywallPackage | null;
  selectedMethod: PaymentMethod | null;
  onSelectMethod: (method: PaymentMethod) => void;
  values: Record<string, string>;
  /** Field-name → message, shown under each input. */
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
  /** "Where is the transaction number?" */
  onReceiptHelp: () => void;
  /** YouTube id of the "how to pay and verify" video, when the back office has set one. */
  helpVideoId?: string | null;
  /** A referral code the server accepted for this package: its price is the amount to send. */
  referral?: ReferralQuote | null;
  referralChecking?: boolean;
  referralError?: ReferralReason | "ERROR" | null;
  onApplyReferral?: (code: string) => void;
  onRemoveReferral?: () => void;
}

function keyboardTypeFor(param: VerificationParam) {
  if (param.type === "number") return "numeric" as const;
  if (param.type === "phone") return "phone-pad" as const;
  return "default" as const;
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Card variant="outlined" padding="md" className="gap-3">
      <View className="flex-row items-center gap-2.5">
        <View className="h-7 w-7 items-center justify-center rounded-full bg-primary dark:bg-primary-dark">
          <Text variant="label" tone="inverse" className="dark:text-ink">
            {String(n)}
          </Text>
        </View>
        <Text variant="h3" accessibilityRole="header" className="flex-1">
          {title}
        </Text>
      </View>
      {children}
    </Card>
  );
}

/**
 * "Pay and verify" on one screen (design option A): 1. the amount to send, 2. the account
 * (one tab per method when there are several), 3. the details from the receipt. The Verify
 * button lives in the screen footer.
 */
export function ManualPayment({
  methods,
  selectedPackage,
  selectedMethod,
  onSelectMethod,
  values,
  errors,
  onChange,
  onReceiptHelp,
  helpVideoId,
  referral = null,
  referralChecking = false,
  referralError = null,
  onApplyReferral,
  onRemoveReferral,
}: ManualPaymentProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const sorted = useMemo(() => sortMethods(methods), [methods]);
  const payMinor = selectedPackage ? (referral?.valid ? referral.payableMinor : getPricing(selectedPackage).payMinor) : null;
  const amount = selectedPackage && payMinor != null ? formatPrice(payMinor, selectedPackage.currency, t) : null;
  const params = visibleParams(selectedMethod, values);
  const isCbe = selectedMethod?.verificationRail === "CBE";

  if (sorted.length === 0) {
    return (
      <View className="pt-2">
        {selectedPackage ? <PackageSummary pkg={selectedPackage} className="mb-4" /> : null}
        <Text variant="callout" tone="muted">
          {t("paywall.verify.none")}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-4 pt-2">
      {selectedPackage ? <PackageSummary pkg={selectedPackage} /> : null}
      {selectedPackage && onApplyReferral && onRemoveReferral ? (
        <ReferralField
          referral={referral}
          checking={referralChecking}
          error={referralError}
          currency={selectedPackage.currency}
          onApply={onApplyReferral}
          onRemove={onRemoveReferral}
        />
      ) : null}
      <HelpVideo videoId={helpVideoId} />

      <Step n={1} title={t("paywall.manual.step1")}>
        {amount && payMinor != null ? (
          <View className="flex-row items-center justify-between gap-3 rounded-control border border-primary/30 bg-primary-tint px-4 py-3 dark:bg-primary-tint-dark">
            <Text variant="h1" selectable className="flex-shrink" accessibilityLabel={`${t("paywall.verify.amountLabel")}: ${amount}`}>
              {amount}
            </Text>
            <CopyButton value={plainAmount(payMinor)} what={t("paywall.verify.amountLabel")} />
          </View>
        ) : (
          <Text variant="callout" tone="muted">
            {t("paywall.verify.introNoAmount")}
          </Text>
        )}
      </Step>

      <Step n={2} title={t("paywall.manual.step2")}>
        {sorted.length > 1 ? (
          <View className="flex-row flex-wrap gap-2" accessibilityRole="tablist" accessibilityLabel={t("paywall.manual.methodLabel")}>
            {sorted.map((m) => (
              <Chip
                key={m.id}
                label={m.displayName}
                selected={selectedMethod?.id === m.id}
                onPress={() => onSelectMethod(m)}
              />
            ))}
          </View>
        ) : (
          <Text variant="bodyStrong">{sorted[0].displayName}</Text>
        )}
        {selectedMethod?.paymentInstructions ? (
          <Callout>
            <PaymentInstructions html={selectedMethod.paymentInstructions} horizontalInset={124} />
          </Callout>
        ) : null}
        <View className="gap-2">
          {(selectedMethod?.receivingAccounts ?? []).map((a) => (
            <ReceivingAccountDetails key={a.id} account={a} />
          ))}
        </View>
      </Step>

      <Step n={3} title={t("paywall.manual.step3")}>
        <ReceiptGuide key={selectedMethod?.id} rail={selectedMethod?.verificationRail} />
        {params.length === 0 ? (
          <Text variant="callout" tone="muted">
            {t("subscriptions.noVerificationParams")}
          </Text>
        ) : (
          params.map((param) => {
            const error = errors[param.name];
            const hint = !isCbe
              ? lengthHint(param, t)
              : param.name === ACCOUNT_DIGITS_FIELD
                ? t("paywall.receiptCheck.digitsHint")
                : null;
            return (
              <View key={`${selectedMethod?.id}-${param.name}`}>
                <Text variant="label" className="mb-1.5">
                  {param.label}
                  {param.required ? <Text variant="label" tone="danger">{" *"}</Text> : null}
                </Text>
                <TextInput
                  value={values[param.name] ?? ""}
                  onChangeText={(text) => onChange(param.name, text)}
                  placeholder={param.example ? t("paywall.manual.examplePlaceholder", { example: param.example }) : ""}
                  accessibilityLabel={param.label}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType={keyboardTypeFor(param)}
                  maxLength={param === params[0] ? receiptInputLimit(selectedMethod?.verificationRail, param.maxLength) : param.maxLength}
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
          })
        )}
        <Pressable
          accessibilityRole="button"
          onPress={onReceiptHelp}
          hitSlop={8}
          className="min-h-[40px] flex-row items-center gap-1.5 self-start"
        >
          <CircleHelp size={18} color={colors.primary} strokeWidth={2.2} />
          <Text variant="label" tone="primary">
            {t("paywall.receiptHelp.link")}
          </Text>
        </Pressable>
      </Step>
    </View>
  );
}
