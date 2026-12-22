import { useState, useCallback, useEffect, useRef } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MailCheck, MessageSquareText, RefreshCw } from "lucide-react-native";
import { Button, Header, Screen, Text } from "@/components/ui";
import { AuthBrandHeader, AuthNotice, OtpInput, authErrorText, type OtpInputHandle } from "@/components/auth";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { usePhoneOtp } from "@/hooks/usePhoneOtp";
import { useEmailCode } from "@/hooks/useEmailCode";

type Nav = NativeStackNavigationProp<RootStackParamList>;
type OtpRoute = RouteProp<RootStackParamList, "OtpVerificationScreen">;

const OTP_LENGTH = 6;
const emptyDigits = () => Array<string>(OTP_LENGTH).fill("");

/** The 6-digit code screen for both channels: SMS code (phone) and emailed code. */
export function OtpVerificationScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const route = useRoute<OtpRoute>();
  const params = route.params;
  const isEmail = params.channel === "email";
  // Phone number or email address the code was sent to.
  const target = params.channel === "email" ? params.email : params.phoneNumber;

  const phoneOtp = usePhoneOtp();
  const emailCode = useEmailCode(params.channel === "email" ? params.resendCooldownSeconds : 0);
  const { isLoading, verifyError, resendCountdown, mustResend, clearVerifyError } = isEmail ? emailCode : phoneOtp;
  const verifyOtp = isEmail ? emailCode.verifyCode : phoneOtp.verifyOtp;
  const resendOtp = isEmail ? emailCode.resendCode : phoneOtp.resendOtp;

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

    const success = await verifyOtp(target, otp);
    if (success) {
      // RootNavigator's useJurisdictionFlow redirects to jurisdiction
      // selection / onboarding when activeJurisdictionId is null.
      resetToHome();
    }
  }, [otp, verifyOtp, target, resetToHome]);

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
    await resendOtp(target);
    otpRef.current?.focusFirst();
  }, [resendCountdown, isLoading, resendOtp, target]);

  // ── Masked phone for display (the email is shown in full) ─────────

  const maskedPhone = isEmail
    ? ""
    : target.replace(
        /(\+?251|0)(9|7)(\d{2})(\d{3})(\d{3})/,
        (_match: string, prefix: string, second: string, a: string, _b: string, c: string) =>
          `${prefix} ${second}${a} ••• ${c}`,
      );

  // Email: a failed resend (e.g. "please wait") is shown here too.
  const errorText = authErrorText(t, verifyError || (isEmail ? emailCode.requestError : null));

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={<Header onBack={() => navigation.goBack()} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <AuthBrandHeader
        icon={isEmail ? MailCheck : MessageSquareText}
        showWordmark={false}
        title={t("auth.phoneOtp.otpScreen.title")}
        subtitle={
          isEmail
            ? t("auth.emailCode.codeScreen.subtitle", { email: target })
            : t("auth.phoneOtp.otpScreen.subtitle", { phone: maskedPhone })
        }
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

      {isEmail ? (
        <Text variant="callout" tone="muted" className="mt-2 text-center">
          {t("auth.emailCode.codeScreen.checkSpam")}
        </Text>
      ) : null}

      {/* Change number / email */}
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.goBack()}
        hitSlop={8}
        className="mt-1 min-h-[44px] items-center justify-center self-center px-2"
      >
        <Text variant="label" tone="primary" className="underline">
          {isEmail ? t("auth.emailCode.codeScreen.changeEmail") : t("auth.phoneOtp.otpScreen.changeNumber")}
        </Text>
      </Pressable>
    </Screen>
  );
}
