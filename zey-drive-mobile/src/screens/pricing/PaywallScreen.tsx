import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useTranslation } from "react-i18next";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { ArrowRight, CheckCircle2 } from "lucide-react-native";
import {
  Button,
  Header,
  Screen,
  ScreenFooter,
  Skeleton,
  SkeletonList,
} from "@/components/ui";
import {
  GuestSaveDialog,
  ManualPayment,
  PackageList,
  PaymentMethodPicker,
  PaymentStatusView,
  PaywallHero,
  PaywallLegalLinks,
  ReceiptHelpSheet,
  formatPrice,
  getPricing,
  usePaywallFlow,
  type FlowState,
  type PaymentStatusKind,
} from "@/components/paywall";
import type { RootStackParamList } from "@/navigation/types";

type PaywallRoute = RouteProp<RootStackParamList, "PaywallScreen">;

const STATUS_BY_FLOW: Partial<Record<FlowState, PaymentStatusKind>> = {
  processing: "processing",
  polling: "polling",
  delayed: "delayed",
  success: "success",
  reviewRequired: "review",
  error: "failed",
};

function PaywallSkeleton() {
  return (
    <View className="px-screen pt-4">
      <Skeleton width="70%" height={30} />
      <Skeleton width="90%" height={16} className="mt-3" />
      <View className="mb-8 mt-6 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <View key={i} className="flex-row items-center gap-3">
            <Skeleton width={40} height={40} radius={12} />
            <Skeleton width="60%" height={16} />
          </View>
        ))}
      </View>
      <SkeletonList rows={3} rowHeight={88} />
    </View>
  );
}

/**
 * Full-screen modal paywall: plans from `GET /v1/subscription-packages`, then
 * "Pay online" (ArifPay checkout) or "Pay and verify" (direct transfer + receipt check), and every payment state
 * (CONTRACT §8). Logic lives in `usePaywallFlow`.
 */
export function PaywallScreen() {
  const { t } = useTranslation();
  const route = useRoute<PaywallRoute>();
  const flow = usePaywallFlow({
    verifyOnly: route.params?.verifyOnly ?? false,
    fromCategories: !!route.params?.fromCategories,
    paymentRef: route.params?.ref,
    manualRef: route.params?.manual ?? false,
  });
  const [receiptHelp, setReceiptHelp] = useState(false);
  const {
    flowState,
    verifyOnly,
    selectedPackage,
    selectedChannel,
    selectedMethod,
  } = flow;

  const headerTitle =
    flowState === "manualVerification"
      ? t("paywall.manual.headerTitle")
      : flowState === "packages" && verifyOnly
          ? t("subscriptions.verifyPaymentTitle")
          : undefined;

  const header = (
    <Header
      title={headerTitle}
      onBack={flow.canStepBack ? flow.stepBack : undefined}
      onClose={flow.canStepBack ? undefined : flow.close}
    />
  );

  // ── Sticky CTA ──────────────────────────────────────────────────────
  let footer: ReactNode = null;
  if (flowState === "packages" && flow.packages.length > 0) {
    const price = selectedPackage
      ? formatPrice(
          getPricing(selectedPackage).payMinor,
          selectedPackage.currency,
          t,
        )
      : "";
    // Online: "Pay N ETB" opens the ArifPay checkout. Pay and verify: "Continue" shows where to pay.
    const ctaTitle =
      !verifyOnly && selectedChannel === "online" && selectedPackage
        ? t("paywall.cta.pay", { amount: price })
        : t("common.continue");
    footer = (
      <ScreenFooter>
        <Button
          title={ctaTitle}
          size="lg"
          iconRight={ArrowRight}
          disabled={!selectedPackage || (!verifyOnly && !selectedChannel)}
          onPress={flow.continueToPayment}
        />
      </ScreenFooter>
    );
  } else if (flowState === "manualVerification" && selectedMethod) {
    footer = (
      <ScreenFooter>
        <Button
          title={t("paywall.verify.submit")}
          size="lg"
          icon={CheckCircle2}
          onPress={flow.submitManual}
        />
      </ScreenFooter>
    );
  }

  // ── Body ────────────────────────────────────────────────────────────
  let body: ReactNode = null;
  const statusKind = STATUS_BY_FLOW[flowState];

  if (flowState === "loading") {
    body = <PaywallSkeleton />;
  } else if (statusKind) {
    body = (
      <PaymentStatusView
        status={statusKind}
        channel={selectedChannel}
        isGuest={flow.isGuest}
        reviewSummary={flow.reviewSummary}
        errorTitle={flow.errorView.title}
        errorMessage={flow.errorView.message}
        errorDetail={flow.errorView.detail}
        onContinue={flowState === "delayed" ? flow.close : flow.finish}
        onHelp={flow.openHelp}
        onRetry={flow.loadInitialData}
        onBack={
          flowState === "error" && flow.packages.length === 0
            ? undefined
            : flow.backToPlans
        }
        onCheckAgain={flow.canCheckAgain ? flow.checkAgain : undefined}
        onRequestReview={flow.canRequestReview ? flow.requestReview : undefined}
        requestingReview={flow.requestingReview}
      />
    );
  } else if (flowState === "packages") {
    body = (
      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        enableAutomaticScroll
        extraScrollHeight={20}
      >
        <View className="px-screen pb-8">
          <PaywallHero verifyOnly={verifyOnly} />
          <PackageList
            packages={flow.packages}
            selectedId={selectedPackage?.id ?? null}
            onSelect={flow.selectPackage}
          />
          {!verifyOnly && flow.payOptions.length > 0 ? (
            <PaymentMethodPicker
              options={flow.payOptions}
              selected={selectedChannel}
              onSelect={flow.selectChannel}
            />
          ) : null}
          <PaywallLegalLinks
            onTerms={flow.openTerms}
            onPrivacy={flow.openPrivacy}
          />
        </View>
      </KeyboardAwareScrollView>
    );
  } else if (flowState === "manualVerification") {
    body = (
      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        enableAutomaticScroll
        extraScrollHeight={20}
      >
        <View className="px-screen pb-8">
          <ManualPayment
            methods={flow.manualOptions?.paymentMethods ?? []}
            selectedPackage={selectedPackage}
            selectedMethod={selectedMethod}
            onSelectMethod={flow.selectMethod}
            values={flow.verificationData}
            errors={flow.fieldErrors}
            onChange={flow.setVerificationValue}
            onReceiptHelp={() => setReceiptHelp(true)}
            helpVideoId={flow.manualOptions?.helpVideoId}
            referral={flow.referral}
            referralChecking={flow.referralChecking}
            referralError={flow.referralError}
            onApplyReferral={flow.applyReferral}
            onRemoveReferral={flow.removeReferral}
          />
        </View>
      </KeyboardAwareScrollView>
    );
  }

  return (
    <Screen
      padded={false}
      edges={["top", "bottom"]}
      header={header}
      footer={footer}
    >
      {body}
      <ReceiptHelpSheet
        visible={receiptHelp}
        onClose={() => setReceiptHelp(false)}
        amountText={selectedPackage ? (getPricing(selectedPackage).payMinor / 100).toFixed(2) : undefined}
      />
      <GuestSaveDialog
        visible={flow.showGuestDialog}
        onCreateAccount={flow.guestCreateAccount}
        onContinueAsGuest={flow.guestContinue}
        onCancel={flow.guestCancel}
      />
    </Screen>
  );
}
