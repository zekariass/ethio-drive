import { useState, useCallback, useEffect, useRef } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MessageSquareText, RefreshCw } from "lucide-react-native";
import { Button, Header, Screen, Text } from "@/components/ui";
import { AuthBrandHeader, AuthNotice, OtpInput, authErrorText, type OtpInputHandle } from "@/components/auth";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { usePhoneOtp } from "@/hooks/usePhoneOtp";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type OtpRoute = RouteProp<RootStackParamList, "OtpVerificationScreen">;

const OTP_LENGTH = 6;
const emptyDigits = () => Array<string>(OTP_LENGTH).fill("");

export function OtpVerificationScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const route = useRoute<OtpRoute>();
  const { phoneNumber } = route.params;

  const { isLoading, verifyError, resendCountdown, mustResend, verifyOtp, resendOtp, clearVerifyError } =
    usePhoneOtp();

  const [digits, setDigits] = useState<string[]>(emptyDigits);
  const otpRef = useRef<OtpInputHandle>(null);

  const otp = digits.join("");
  const isOtpComplete = otp.length === OTP_LENGTH;

  // ── Submit ────────────────────────────────────────────────────────

  const resetToHome = useCallback(() => {
    navigation.dispatch(resetToHomeAction());
  }, [navigation]);

  const handleSubmit = useCallback(async () => {
    if (otp.length !== OTP_LENGTH) return;

    const success = await verifyOtp(phoneNumber, otp);
    if (success) {
      // RootNavigator's useJurisdictionFlow redirects to jurisdiction
      // selection / onboarding when activeJurisdictionId is null.
      resetToHome();
    }
  }, [otp, verifyOtp, phoneNumber, resetToHome]);

  // Auto-submit when all 6 digits are entered
  useEffect(() => {
    if (isOtpComplete && !isLoading) {
      handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOtpComplete]);

  // ── Resend ────────────────────────────────────────────────────────

  const handleResend = useCallback(async () => {
    if (resendCountdown > 0 || isLoading) return;
    setDigits(emptyDigits());
    await resendOtp(phoneNumber);
    otpRef.current?.focusFirst();
  }, [resendCountdown, isLoading, resendOtp, phoneNumber]);

  // ── Masked phone for display ──────────────────────────────────────

  const maskedPhone = phoneNumber.replace(
    /(\+?251|0)(9|7)(\d{2})(\d{3})(\d{3})/,
    (_match: string, prefix: string, second: string, a: string, _b: string, c: string) =>
      `${prefix} ${second}${a} ••• ${c}`,
  );

  const errorText = authErrorText(t, verifyError);

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={<Header onBack={() => navigation.goBack()} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <AuthBrandHeader
        icon={MessageSquareText}
        showWordmark={false}
        title={t("auth.phoneOtp.otpScreen.title")}
        subtitle={t("auth.phoneOtp.otpScreen.subtitle", { phone: maskedPhone })}
      />

      {errorText ? <AuthNotice message={errorText} /> : null}
      {mustResend ? <AuthNotice tone="warning" message={t("auth.phoneOtp.otpScreen.mustResend")} /> : null}

      <OtpInput
        ref={otpRef}
        digits={digits}
        onChange={setDigits}
        onEdit={clearVerifyError}
        editable={!isLoading}
        hasError={!!errorText}
        autoFocus
        className="mb-8"
      />

      <Button
        title={t("auth.phoneOtp.otpScreen.verifyButton")}
        size="lg"
        onPress={handleSubmit}
        loading={isLoading}
        disabled={!isOtpComplete}
      />

      {/* Resend */}
      <View className="mt-6 min-h-[48px] items-center justify-center">
        {resendCountdown > 0 ? (
          <Text variant="callout" tone="muted" accessibilityLiveRegion="polite">
            {t("auth.phoneOtp.otpScreen.resendIn", { seconds: resendCountdown })}
          </Text>
        ) : (
          <Button
            title={t("auth.phoneOtp.otpScreen.resendButton")}
            variant="ghost"
            icon={RefreshCw}
            fullWidth={false}
            className="self-center"
            onPress={handleResend}
            disabled={isLoading}
          />
        )}
      </View>

      {/* Change number */}
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.goBack()}
        hitSlop={8}
        className="mt-1 min-h-[44px] items-center justify-center self-center px-2"
      >
        <Text variant="label" tone="primary" className="underline">
          {t("auth.phoneOtp.otpScreen.changeNumber")}
        </Text>
      </Pressable>
    </Screen>
  );
}
