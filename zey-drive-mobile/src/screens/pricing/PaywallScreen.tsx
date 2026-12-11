import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useTranslation } from "react-i18next";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { ArrowRight, Send } from "lucide-react-native";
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
  ManualMethodList,
  ManualTransferForm,
  PackageList,
  PaymentMethodPicker,
  PaymentStatusView,
  PaywallHero,
  PaywallLegalLinks,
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
  approve: "approve",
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
 * Full-screen modal paywall: plans from `GET /v1/subscription-packages`, Telebirr push,
 * ArifPay checkout or bank transfer + verification, and every payment state
 * (CONTRACT §8). Logic lives in `usePaywallFlow`.
 */
export function PaywallScreen() {
  const { t } = useTranslation();
  const route = useRoute<PaywallRoute>();
  const flow = usePaywallFlow({
    verifyOnly: route.params?.verifyOnly ?? false,
    fromCategories: !!route.params?.fromCategories,
    paymentRef: route.params?.ref,
  });
  const {
    flowState,
    verifyOnly,
    selectedPackage,
    selectedChannel,
    selectedMethod,
  } = flow;

  const headerTitle =
    flowState === "manualVerification" && selectedMethod
      ? selectedMethod.displayName
      : flowState === "manualMethods"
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
    const ctaTitle = verifyOnly
      ? t("common.continue")
      : (selectedChannel === "telebirr" || selectedChannel === "checkout") &&
          selectedPackage
        ? t("paywall.cta.pay", { amount: price })
        : t("paywall.cta.continueToPayment");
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
          title={t("subscriptions.submitVerification")}
          size="lg"
          icon={Send}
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
        reviewMessage={flow.reviewMessage}
        errorTitle={flow.errorView.title}
        errorMessage={flow.errorView.message}
        errorDetail={flow.errorView.detail}
        onContinue={flowState === "delayed" ? flow.close : flow.finish}
        onRetry={flow.loadInitialData}
        onBack={
          flowState === "error" && flow.packages.length === 0
            ? undefined
            : flow.backToPlans
        }
        onCheckAgain={flow.canCheckAgain ? flow.checkAgain : undefined}
        onCancel={flowState === "approve" ? flow.cancelApproval : undefined}
      />
    );
  } else if (flowState === "packages") {
    body = (
      // Keyboard-aware: the Telebirr phone field sits near the bottom of the list.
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
              phone={flow.phone}
              onPhoneChange={flow.changePhone}
              phoneError={flow.phoneError}
            />
          ) : null}
          <PaywallLegalLinks
            onTerms={flow.openTerms}
            onPrivacy={flow.openPrivacy}
          />
        </View>
      </KeyboardAwareScrollView>
    );
  } else if (flowState === "manualMethods" && flow.manualOptions) {
    body = (
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-screen pb-8"
        showsVerticalScrollIndicator={false}
      >
        <ManualMethodList
          methods={flow.manualOptions.paymentMethods}
          selectedPackage={selectedPackage}
          onSelect={flow.selectMethod}
        />
      </ScrollView>
    );
  } else if (flowState === "manualVerification" && selectedMethod) {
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
          <ManualTransferForm
            method={selectedMethod}
            selectedPackage={selectedPackage}
            values={flow.verificationData}
            errors={flow.fieldErrors}
            onChange={flow.setVerificationValue}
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
      <GuestSaveDialog
        visible={flow.showGuestDialog}
        onCreateAccount={flow.guestCreateAccount}
        onContinueAsGuest={flow.guestContinue}
        onCancel={flow.guestCancel}
      />
    </Screen>
  );
}
