import { useCallback } from "react";
import { Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CircleCheck, CircleUserRound, Mail, Smartphone } from "lucide-react-native";
import { Button, Card, Header, Icon, Screen, Text } from "@/components/ui";
import {
  AuthBrandHeader,
  AuthDivider,
  AuthNotice,
  LegalAgreementText,
  SocialAuthButton,
  authErrorText,
} from "@/components/auth";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { useGuestUpgrade } from "@/hooks/useGuestUpgrade";
import { useAuthMethodsStore } from "@/store/authMethods";

type Nav = NativeStackNavigationProp<RootStackParamList>;

const BENEFITS = ["syncData"] as const;

export function AccountUpgradeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { isLoading, error, upgradeWithGoogle, upgradeWithApple, clearError } = useGuestUpgrade();

  /** Reset to the tabs after a successful auth transition. */
  const resetToHome = useCallback(() => {
    navigation.dispatch(resetToHomeAction());
  }, [navigation]);

  const handleEmailUpgrade = useCallback(() => {
    clearError();
    navigation.navigate("EmailUpgradeScreen");
  }, [navigation, clearError]);

  const handleGoogle = useCallback(async () => {
    const success = await upgradeWithGoogle();
    if (success) resetToHome();
  }, [upgradeWithGoogle, resetToHome]);

  const handleApple = useCallback(async () => {
    const success = await upgradeWithApple();
    if (success) resetToHome();
  }, [upgradeWithApple, resetToHome]);

  const handleSignIn = useCallback(() => {
    clearError();
    navigation.navigate("SignInScreen");
  }, [navigation, clearError]);

  const errorText = authErrorText(t, error);
  const methods = useAuthMethodsStore((s) => s.methods);
  const showApple = methods.apple && Platform.OS === "ios";
  const hasSocial = methods.google || showApple;

  // Phone sign-in upgrades this guest on the server (progress kept).
  const handlePhone = useCallback(() => {
    clearError();
    navigation.navigate("PhoneInputScreen");
  }, [navigation, clearError]);

  return (
    <Screen scroll edges={["top", "bottom"]} header={<Header onClose={() => navigation.goBack()} />}>
      <AuthBrandHeader
        icon={CircleUserRound}
        title={t("auth.upgrade.cardTitle")}
        subtitle={t("auth.upgrade.cardSubtitle")}
      />

      {/* Benefits */}
      <Card variant="tonal" className="mb-6 gap-3">
        {BENEFITS.map((key) => (
          <View key={key} className="flex-row items-start gap-3">
            <View className="mt-0.5">
              <Icon icon={CircleCheck} tone="success" size={20} />
            </View>
            <Text variant="callout" className="flex-1">
              {t(`auth.upgrade.benefit_${key}`)}
            </Text>
          </View>
        ))}
      </Card>

      {errorText ? <AuthNotice message={errorText} /> : null}

      {methods.phone ? (
        <Button
          title={t("auth.phoneOtp.continueWithPhone")}
          icon={Smartphone}
          size="lg"
          onPress={handlePhone}
          disabled={isLoading}
        />
      ) : null}
      {methods.email ? (
        <Button
          title={t("auth.upgrade.withEmail")}
          icon={Mail}
          size={methods.phone ? "md" : "lg"}
          variant={methods.phone ? "ghost" : "primary"}
          className={methods.phone ? "mt-2" : undefined}
          onPress={handleEmailUpgrade}
          disabled={isLoading}
        />
      ) : null}

      {hasSocial && (methods.phone || methods.email) ? <AuthDivider label={t("auth.common.or")} /> : null}

      <View className="gap-3">
        {methods.google ? (
          <SocialAuthButton
            provider="google"
            label={t("auth.social.google")}
            onPress={handleGoogle}
            isLoading={isLoading}
          />
        ) : null}
        {showApple ? (
          <SocialAuthButton
            provider="apple"
            label={t("auth.social.apple")}
            onPress={handleApple}
            isLoading={isLoading}
          />
        ) : null}
      </View>

      <LegalAgreementText />

      {/* Already have an account? */}
      <View className="mt-8 items-center">
        <Text variant="callout" tone="muted" className="mb-3">
          {t("auth.upgrade.hasAccount")}
        </Text>
        <Button title={t("auth.upgrade.signInLink")} variant="secondary" onPress={handleSignIn} />
      </View>

      <Button title={t("auth.upgrade.maybeLater")} variant="ghost" className="mt-2" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
