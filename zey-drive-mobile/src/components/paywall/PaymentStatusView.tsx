import { useState, type ReactNode } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check, Clock, Hourglass, RefreshCw, SearchCheck, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { Button, ProgressRing, Text, TextInput, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { formatPrice, type PayOption } from "./paywallUtils";
import type { ReviewSummary } from "./usePaywallFlow";

export type PaymentStatusKind =
  | "processing"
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
  /** review: what was sent (amount, account, transaction number, time). */
  reviewSummary?: ReviewSummary | null;
  /** failed: title + friendly message, optional server detail. */
  errorTitle?: string;
  errorMessage?: string;
  errorDetail?: string | null;
  /** success / delayed / review: primary action. */
  onContinue?: () => void;
  /** review: open Help (contact). */
  onHelp?: () => void;
  /** failed: retry. */
  onRetry?: () => void;
  /** review / failed: back to the plan list. */
  onBack?: () => void;
  /** delayed: poll again (only when a payment id is known). */
  onCheckAgain?: () => void;
  /** failed: ask an admin to look for the money, with an optional note (refused transfers only). */
  onRequestReview?: (note: string) => void;
  requestingReview?: boolean;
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
    <ScrollView
      className="flex-1"
      contentContainerClassName="flex-grow items-center justify-center px-8 py-10"
      showsVerticalScrollIndicator={false}
    >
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
    </ScrollView>
  );
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** "23/12/2026 10:24" in the phone's time zone; Hermes has no Amharic date names, so digits only. */
function formatWhen(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function SummaryCard({ summary }: { summary: ReviewSummary }) {
  const { t } = useTranslation();
  const rows: Array<[string, string]> = [];
  if (summary.amountMinor != null) rows.push([t("paywall.review.amount"), formatPrice(summary.amountMinor, summary.currency, t)]);
  const sentTo = [summary.methodName, summary.account].filter(Boolean).join(" · ");
  if (sentTo) rows.push([t("paywall.review.sentTo"), sentTo]);
  if (summary.transactionNumber) rows.push([t("paywall.review.transaction"), summary.transactionNumber]);
  const when = formatWhen(summary.submittedAt);
  if (when) rows.push([t("paywall.review.submitted"), when]);
  if (rows.length === 0) return null;
  return (
    <View className="gap-2.5 rounded-card border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark">
      {rows.map(([label, value]) => (
        <View key={label}>
          <Text variant="caption" tone="muted">
            {label}
          </Text>
          <Text variant="bodyStrong" selectable>
            {value}
          </Text>
        </View>
      ))}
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

/** "Ask us to check": one button, then an optional note before sending. */
function AskReview({ onSend, sending }: { onSend: (note: string) => void; sending: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  if (!open) {
    return (
      <View className="gap-2">
        <Text variant="callout" tone="muted" align="center">
          {t("paywall.askReview.hint")}
        </Text>
        <Button title={t("paywall.askReview.button")} icon={SearchCheck} variant="secondary" onPress={() => setOpen(true)} />
      </View>
    );
  }
  return (
    <View className="gap-2 rounded-card border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark">
      <Text variant="label">{t("paywall.askReview.noteLabel")}</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={t("paywall.askReview.notePlaceholder")}
        accessibilityLabel={t("paywall.askReview.noteLabel")}
        multiline
        maxLength={500}
        textAlignVertical="top"
        editable={!sending}
        className="min-h-[88px] rounded-control border border-line bg-surface px-4 py-3 dark:border-line-dark dark:bg-surface-dark"
      />
      <Button title={t("paywall.askReview.send")} loading={sending} disabled={sending} onPress={() => onSend(note)} />
    </View>
  );
}

/** Every non-form state of the payment flow: in progress, delayed, success, review and failure. */
export function PaymentStatusView({
  status,
  channel,
  isGuest,
  reviewSummary,
  errorTitle,
  errorMessage,
  errorDetail,
  onContinue,
  onHelp,
  onRetry,
  onBack,
  onCheckAgain,
  onRequestReview,
  requestingReview = false,
}: PaymentStatusViewProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  switch (status) {
    case "processing":
      return channel === "online" ? (
        <Shell illustration={<Spinner />} title={t("paywall.status.checkoutTitle")} message={t("paywall.status.checkoutMessage")} />
      ) : (
        <Shell illustration={<Spinner />} title={t("subscriptions.submittingVerification")} />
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
          title={t("paywall.review.title")}
          message={t("paywall.review.message")}
        >
          {reviewSummary ? <SummaryCard summary={reviewSummary} /> : null}
          {onContinue ? <Button title={t("paywall.review.continue")} onPress={onContinue} /> : null}
          {!onContinue && onBack ? (
            <Button title={t("subscriptions.backToHome")} variant="secondary" onPress={onBack} />
          ) : null}
          {onHelp ? <Button title={t("paywall.review.help")} variant="ghost" onPress={onHelp} /> : null}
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
          {onRequestReview ? <AskReview onSend={onRequestReview} sending={requestingReview} /> : null}
          {onRetry ? <Button title={t("common.retry")} icon={RefreshCw} onPress={onRetry} /> : null}
          {onBack ? <Button title={t("paywall.backToPlans")} variant="ghost" onPress={onBack} /> : null}
        </Shell>
      );
  }
}
