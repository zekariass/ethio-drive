import { useState, useCallback, useContext, useEffect } from "react";
import { Platform, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { NavigationRouteContext, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Lock, LogIn, Mail, Smartphone } from "lucide-react-native";
import { Button, Header, Screen, Text } from "@/components/ui";
import {
  AuthBrandHeader,
  AuthDivider,
  AuthFormInput,
  AuthNotice,
  LegalAgreementText,
  SocialAuthButton,
  authErrorText,
} from "@/components/auth";
import { SourcesNote } from "@/components/common/SourcesCard";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { useSignIn } from "@/hooks/useSignIn";
import { useSocialSignIn } from "@/hooks/useSocialSignIn";
import { useAuthStore } from "@/store/auth";
import { useAuthMethodsStore } from "@/store/authMethods";
import { captureGuestForMigration } from "@/services/auth/guestMigrationService";
import { isValidEmail } from "@/utils/validation";

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface SignInScreenProps {
  /** Standalone mode: rendered outside NavigationContainer (e.g. session expired). */
  standalone?: boolean;
  /** Called when sign-in succeeds in standalone mode. */
  onSuccess?: () => void;
  /** Title override for standalone mode. */
  title?: string;
  /** Subtitle override. */
  subtitle?: string;
}

export function SignInScreen({
  standalone,
  onSuccess,
  title: titleOverride,
  subtitle: subtitleOverride,
}: SignInScreenProps) {
  const { t } = useTranslation();
  const { isLoading, error, signIn, clearError } = useSignIn();
  const {
    isLoading: socialLoading,
    error: socialError,
    signInWithGoogle,
    signInWithApple,
    clearError: clearSocialError,
  } = useSocialSignIn();

  const anyLoading = isLoading || socialLoading;
  const displayError = authErrorText(t, error || socialError);

  const nav = useNavigation<Nav>();
  const navigation = standalone ? null : nav;
  // Guest access off and not signed in: this screen is the way in (no close, no guest option).
  const route = useContext(NavigationRouteContext);
  const required = !!(route?.params as { required?: boolean } | undefined)?.required;
  const methods = useAuthMethodsStore((s) => s.methods);
  useEffect(() => {
    useAuthMethodsStore.getState().refresh();
  }, []);
  const showApple = methods.apple && Platform.OS === "ios";
  const hasSocial = methods.google || showApple;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [showEmailForm, setShowEmailForm] = useState(false);

  const validate = useCallback((): boolean => {
    clearError();
    setEmailError(null);
    setPasswordError(null);

    if (!email.trim()) {
      setEmailError(t("auth.validation.emailRequired"));
      return false;
    }
    if (!isValidEmail(email)) {
      setEmailError(t("auth.validation.emailInvalid"));
      return false;
    }
    if (!password) {
      setPasswordError(t("auth.validation.passwordRequired"));
      return false;
    }
    return true;
  }, [email, password, clearError, t]);

  /** Reset to the tabs after a successful auth transition. */
  const resetToHome = useCallback(() => {
    navigation?.dispatch(resetToHomeAction());
  }, [navigation]);

  const finishAuth = useCallback(() => {
    if (standalone && onSuccess) onSuccess();
    else resetToHome();
  }, [standalone, onSuccess, resetToHome]);

  const handleSignIn = useCallback(async () => {
    if (!validate()) return;
    const success = await signIn(email, password);
    if (success) finishAuth();
  }, [validate, signIn, email, password, finishAuth]);

  const handleGoogle = useCallback(async () => {
    clearError();
    clearSocialError();
    const success = await signInWithGoogle();
    if (success) finishAuth();
  }, [clearError, clearSocialError, signInWithGoogle, finishAuth]);

  const handleApple = useCallback(async () => {
    clearError();
    clearSocialError();
    const success = await signInWithApple();
    if (success) finishAuth();
  }, [clearError, clearSocialError, signInWithApple, finishAuth]);

  const handleContinueAsGuest = useCallback(async () => {
    const { isGuest, userId } = useAuthStore.getState();
    await captureGuestForMigration(isGuest, userId);
    await useAuthStore.getState().markNeedsGuestRecreate();
    resetToHome();
  }, [resetToHome]);

  const screenTitle = titleOverride ?? t("auth.signIn.title");
  const screenSubtitle = subtitleOverride ?? t("auth.signIn.subtitle");

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={standalone || required ? undefined : <Header onClose={() => navigation?.goBack()} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <AuthBrandHeader title={screenTitle} subtitle={screenSubtitle} />

      {displayError ? <AuthNotice message={displayError} /> : null}

      {/* Primary: phone number + SMS code, then email + emailed code */}
      {navigation && (methods.phone || methods.emailCode) ? (
        <>
          {methods.phone ? (
            <Button
              title={t("auth.phoneOtp.continueWithPhone")}
              icon={Smartphone}
              size="lg"
              onPress={() => navigation.navigate("PhoneInputScreen")}
              disabled={anyLoading}
            />
          ) : null}
          {methods.emailCode ? (
            <Button
              title={t("auth.emailCode.continueWithEmail")}
              variant="secondary"
              icon={Mail}
              size="lg"
              className={methods.phone ? "mt-3" : undefined}
              onPress={() => navigation.navigate("EmailInputScreen")}
              disabled={anyLoading}
            />
          ) : null}
          {hasSocial ? <AuthDivider label={t("auth.common.or")} /> : null}
        </>
      ) : null}

      {/* Social */}
      <View className="gap-3">
        {methods.google ? (
          <SocialAuthButton
            provider="google"
            label={t("auth.social.google")}
            onPress={handleGoogle}
            isLoading={socialLoading}
            disabled={isLoading}
          />
        ) : null}
        {showApple ? (
          <SocialAuthButton
            provider="apple"
            label={t("auth.social.apple")}
            onPress={handleApple}
            isLoading={socialLoading}
            disabled={isLoading}
          />
        ) : null}
      </View>

      {/* Email (collapsible; only when the server allows learner email sign-in) */}
      {!methods.email ? null : !showEmailForm ? (
        <Button
          title={t("auth.phoneOtp.useEmailInstead")}
          variant="ghost"
          icon={Mail}
          className="mt-3"
          onPress={() => setShowEmailForm(true)}
          disabled={anyLoading}
        />
      ) : (
        <View className="mt-6">
          <AuthFormInput
            label={t("auth.fields.email")}
            icon={Mail}
            placeholder={t("auth.fields.emailPlaceholder")}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            autoFocus
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setEmailError(null);
              clearError();
            }}
            error={emailError}
            editable={!isLoading}
          />

          <AuthFormInput
            label={t("auth.fields.password")}
            icon={Lock}
            placeholder={t("auth.fields.passwordPlaceholder")}
            isPassword
            textContentType="password"
            autoComplete="password"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setPasswordError(null);
              clearError();
            }}
            error={passwordError}
            editable={!isLoading}
            returnKeyType="go"
            onSubmitEditing={handleSignIn}
            className="mb-1"
          />

          {navigation ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("ForgotPasswordScreen")}
              hitSlop={8}
              className="mb-5 min-h-[44px] justify-center self-end"
            >
              <Text variant="label" tone="primary">
                {t("auth.signIn.forgotPassword")}
              </Text>
            </Pressable>
          ) : (
            <View className="mb-5" />
          )}

          <Button
            title={t("auth.signIn.signInButton")}
            icon={LogIn}
            onPress={handleSignIn}
            loading={isLoading}
            disabled={socialLoading}
          />
        </View>
      )}

      {navigation ? (
        <>
          {/* Sign-up link: only email needs a separate sign-up (phone and Google/Apple create the account). */}
          {methods.email ? (
          <View className="mt-8 flex-row flex-wrap items-center justify-center gap-x-1">
            <Text variant="callout" tone="muted">
              {t("auth.signIn.noAccount")}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("SignUpScreen")}
              hitSlop={8}
              className="min-h-[44px] justify-center px-1"
            >
              <Text variant="label" tone="primary">
                {t("auth.signIn.signUpLink")}
              </Text>
            </Pressable>
          </View>
          ) : null}

          {/* Continue as guest (only while guest access is on) */}
          {methods.guest && !required ? (
            <Button
              title={t("auth.signIn.continueAsGuest")}
              variant="secondary"
              className="mt-6"
              onPress={handleContinueAsGuest}
              disabled={anyLoading}
            />
          ) : null}
        </>
      ) : null}

      <LegalAgreementText />
      {navigation ? <SourcesNote className="mt-3" /> : null}
    </Screen>
  );
}
