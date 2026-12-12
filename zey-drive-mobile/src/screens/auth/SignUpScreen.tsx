import { useCallback } from "react";
import { Platform, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Mail, Smartphone } from "lucide-react-native";
import { Button, Header, Screen, Text } from "@/components/ui";
import {
  AuthBrandHeader,
  AuthDivider,
  AuthNotice,
  LegalAgreementText,
  SocialAuthButton,
  authErrorText,
  goToSignIn,
} from "@/components/auth";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { useSocialSignIn } from "@/hooks/useSocialSignIn";
import { useAuthStore } from "@/store/auth";
import { useAuthMethodsStore } from "@/store/authMethods";
import { captureGuestForMigration } from "@/services/auth/guestMigrationService";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function SignUpScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const {
    isLoading: socialLoading,
    error: socialError,
    signInWithGoogle,
    signInWithApple,
    clearError: clearSocialError,
  } = useSocialSignIn();

  const displayError = authErrorText(t, socialError);
  const methods = useAuthMethodsStore((s) => s.methods);
  const showApple = methods.apple && Platform.OS === "ios";
  const hasSocial = methods.google || showApple;

  const handleEmailSignUp = useCallback(() => {
    clearSocialError();
    navigation.navigate("EmailSignUpScreen");
  }, [navigation, clearSocialError]);

  const handlePhoneSignUp = useCallback(() => {
    clearSocialError();
    navigation.navigate("PhoneInputScreen");
  }, [navigation, clearSocialError]);

  const resetToHome = useCallback(() => {
    navigation.dispatch(resetToHomeAction());
  }, [navigation]);

  const handleGoogleSignUp = useCallback(async () => {
    clearSocialError();
    const success = await signInWithGoogle();
    if (success) resetToHome();
  }, [signInWithGoogle, clearSocialError, resetToHome]);

  const handleAppleSignUp = useCallback(async () => {
    clearSocialError();
    const success = await signInWithApple();
    if (success) resetToHome();
  }, [signInWithApple, clearSocialError, resetToHome]);

  const handleContinueAsGuest = useCallback(async () => {
    const { isGuest, userId } = useAuthStore.getState();
    await captureGuestForMigration(isGuest, userId);
    await useAuthStore.getState().markNeedsGuestRecreate();
    resetToHome();
  }, [resetToHome]);

  return (
    <Screen scroll edges={["top", "bottom"]} header={<Header onClose={() => navigation.goBack()} />}>
      <AuthBrandHeader title={t("auth.signUp.title")} subtitle={t("auth.signUp.subtitle")} />

      {displayError ? <AuthNotice message={displayError} /> : null}

      {/* Primary: phone number + SMS code */}
      {methods.phone ? (
        <>
          <Button
            title={t("auth.phoneOtp.continueWithPhone")}
            icon={Smartphone}
            size="lg"
            onPress={handlePhoneSignUp}
            disabled={socialLoading}
          />
          {hasSocial ? <AuthDivider label={t("auth.common.or")} /> : null}
        </>
      ) : null}

      {/* Social */}
      <View className="gap-3">
        {methods.google ? (
          <SocialAuthButton
            provider="google"
            label={t("auth.social.google")}
            onPress={handleGoogleSignUp}
            isLoading={socialLoading}
          />
        ) : null}
        {showApple ? (
          <SocialAuthButton
            provider="apple"
            label={t("auth.social.apple")}
            onPress={handleAppleSignUp}
            isLoading={socialLoading}
          />
        ) : null}
      </View>

      {/* Email (only when the server allows learner email sign-up) */}
      {methods.email ? (
        <Button
          title={t("auth.phoneOtp.useEmailInstead")}
          variant="ghost"
          icon={Mail}
          className="mt-3"
          onPress={handleEmailSignUp}
          disabled={socialLoading}
        />
      ) : null}

      {/* Sign-in link */}
      <View className="mt-8 flex-row flex-wrap items-center justify-center gap-x-1">
        <Text variant="callout" tone="muted">
          {t("auth.signUp.hasAccount")}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => goToSignIn(navigation)}
          hitSlop={8}
          className="min-h-[44px] justify-center px-1"
        >
          <Text variant="label" tone="primary">
            {t("auth.signUp.signInLink")}
          </Text>
        </Pressable>
      </View>

      {/* Continue as guest (only while guest access is on) */}
      {methods.guest ? (
        <Button
          title={t("auth.signIn.continueAsGuest")}
          variant="secondary"
          className="mt-2"
          onPress={handleContinueAsGuest}
          disabled={socialLoading}
        />
      ) : null}

      <LegalAgreementText />
    </Screen>
  );
}
