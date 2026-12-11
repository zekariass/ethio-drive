import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check, Clock, Hourglass, RefreshCw, Smartphone, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { Button, ProgressRing, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { PayOption } from "./paywallUtils";

export type PaymentStatusKind =
  | "processing"
  /** Telebirr USSD push sent: the user approves on their phone while we poll. */
  | "approve"
  | "polling"
  | "delayed"
  | "success"
  | "review"
  | "failed";

export interface PaymentStatusViewProps {
  status: PaymentStatusKind;
  /** Which payment option is in flight (changes the processing copy). */
  channel?: PayOption | null;
  /** Guests see a "create an account to keep it" note on success. */
  isGuest?: boolean;
  /** Server note for review_required. */
  reviewMessage?: string | null;
  /** failed: title + friendly message, optional server detail. */
  errorTitle?: string;
  errorMessage?: string;
  errorDetail?: string | null;
  /** success / delayed: primary action. */
  onContinue?: () => void;
  /** failed: retry. */
  onRetry?: () => void;
  /** review / failed: back to the plan list. */
  onBack?: () => void;
  /** delayed: poll again (only when a payment id is known). */
  onCheckAgain?: () => void;
  /** approve: give up waiting and pick another method. */
  onCancel?: () => void;
}

function Shell({
  illustration,
  title,
  message,
  children,
}: {
  illustration: ReactNode;
  title: string;
  message?: string | null;
  children?: ReactNode;
}) {
  return (
    <View className="flex-1 items-center justify-center px-8 py-10">
      <View className="mb-6">{illustration}</View>
      <Text variant="h2" align="center" accessibilityRole="header">
        {title}
      </Text>
      {message ? (
        <Text variant="body" tone="muted" align="center" className="mt-2">
          {message}
        </Text>
      ) : null}
      {children ? <View className="mt-8 w-full max-w-[320px] gap-3">{children}</View> : null}
    </View>
  );
}

function StatusIcon({ icon: Glyph, tone }: { icon: LucideIcon; tone: "accent" | "danger" | "primary" }) {
  const { colors } = useResolvedTheme();
  const color = tone === "accent" ? colors.accentText : tone === "danger" ? colors.danger : colors.primary;
  return (
    <View
      className={cn(
        "h-24 w-24 items-center justify-center rounded-full",
        tone === "accent" && "bg-accent-tint dark:bg-accent-tint-dark",
        tone === "danger" && "bg-danger-tint dark:bg-danger-tint-dark",
        tone === "primary" && "bg-primary-tint dark:bg-primary-tint-dark",
      )}
    >
      <Glyph size={44} color={color} strokeWidth={1.8} />
    </View>
  );
}

function Spinner() {
  const { colors } = useResolvedTheme();
  return (
    <View className="h-24 w-24 items-center justify-center rounded-full bg-primary-tint dark:bg-primary-tint-dark">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

/** Every non-form state of the payment flow: in progress, delayed, success, review and failure. */
export function PaymentStatusView({
  status,
  channel,
  isGuest,
  reviewMessage,
  errorTitle,
  errorMessage,
  errorDetail,
  onContinue,
  onRetry,
  onBack,
  onCheckAgain,
  onCancel,
}: PaymentStatusViewProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  switch (status) {
    case "processing":
      return channel === "telebirr" ? (
        <Shell illustration={<Spinner />} title={t("paywallOffline.status.sendingTitle")} />
      ) : channel === "checkout" ? (
        <Shell illustration={<Spinner />} title={t("paywall.status.checkoutTitle")} message={t("paywall.status.checkoutMessage")} />
      ) : (
        <Shell illustration={<Spinner />} title={t("subscriptions.submittingVerification")} />
      );

    case "approve":
      return (
        <Shell
          illustration={<StatusIcon icon={Smartphone} tone="primary" />}
          title={t("paywallOffline.status.approveTitle")}
          message={t("paywallOffline.status.approveMessage")}
        >
          <View className="flex-row items-center justify-center gap-2">
            <ActivityIndicator size="small" color={colors.primary} />
            <Text variant="caption" tone="muted">
              {t("paywallOffline.status.waiting")}
            </Text>
          </View>
          {onCancel ? <Button title={t("paywallOffline.status.otherMethod")} variant="ghost" onPress={onCancel} /> : null}
        </Shell>
      );

    case "polling":
      return (
        <Shell
          illustration={<Spinner />}
          title={t("paywall.status.confirmingTitle")}
          message={t("paywall.status.confirmingMessage")}
        />
      );

    case "delayed":
      return (
        <Shell
          illustration={<StatusIcon icon={Hourglass} tone="accent" />}
          title={t("paywall.status.delayedTitle")}
          message={t("paywall.status.delayedMessage")}
        >
          {onCheckAgain ? (
            <Button title={t("paywall.status.checkAgain")} icon={RefreshCw} onPress={onCheckAgain} />
          ) : null}
          {onContinue ? (
            <Button
              title={t("common.done")}
              variant={onCheckAgain ? "secondary" : "primary"}
              onPress={onContinue}
            />
          ) : null}
        </Shell>
      );

    case "success":
      return (
        <Shell
          illustration={
            <ProgressRing value={1} size={112} strokeWidth={8} tone="success" accessibilityLabel={t("subscriptions.premiumActive")}>
              <Check size={52} color={colors.success} strokeWidth={2.6} />
            </ProgressRing>
          }
          title={t("subscriptions.premiumActive")}
          message={t("paywall.success.message")}
        >
          {isGuest ? (
            <Text variant="callout" tone="accent" align="center">
              {t("subscriptions.guestPurchaseSuccess")}
            </Text>
          ) : null}
          {onContinue ? <Button title={t("subscriptions.continueToDashboard")} onPress={onContinue} /> : null}
        </Shell>
      );

    case "review":
      return (
        <Shell
          illustration={<StatusIcon icon={Clock} tone="accent" />}
          title={t("subscriptions.reviewRequiredTitle")}
          message={t("subscriptions.reviewRequiredMessage")}
        >
          {reviewMessage ? (
            <Text variant="callout" tone="accent" align="center">
              {reviewMessage}
            </Text>
          ) : null}
          {onBack ? <Button title={t("subscriptions.backToHome")} variant="secondary" onPress={onBack} /> : null}
        </Shell>
      );

    case "failed":
    default:
      return (
        <Shell
          illustration={<StatusIcon icon={TriangleAlert} tone="danger" />}
          title={errorTitle ?? t("subscriptions.error")}
          message={errorMessage}
        >
          {errorDetail ? (
            <Text variant="caption" tone="subtle" align="center">
              {errorDetail}
            </Text>
          ) : null}
          {onRetry ? <Button title={t("common.retry")} icon={RefreshCw} onPress={onRetry} /> : null}
          {onBack ? <Button title={t("paywall.backToPlans")} variant="ghost" onPress={onBack} /> : null}
        </Shell>
      );
  }
}
