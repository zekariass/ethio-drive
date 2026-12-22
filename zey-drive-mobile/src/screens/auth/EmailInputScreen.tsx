import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ArrowRight, Lock, LogIn, Mail } from "lucide-react-native";
import { Button, Header, Screen } from "@/components/ui";
import { AuthBrandHeader, AuthFormInput, AuthNotice, authErrorText } from "@/components/auth";
import { useEmailCode } from "@/hooks/useEmailCode";
import { useSignIn } from "@/hooks/useSignIn";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { isValidEmail } from "@/utils/validation";

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Email sign-in, step 1: type the email and get a 6-digit code by email.
 * Store-review accounts (server answers method "password") get no code: a password
 * field appears here and the normal email + password login is used.
 */
export function EmailInputScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();

  const { isLoading: codeLoading, requestError, requestCode, clearRequestError } = useEmailCode();
  const { isLoading: signInLoading, error: signInError, signIn, clearError: clearSignInError } = useSignIn();
  const isLoading = codeLoading || signInLoading;

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  /** The server said this email signs in with its password. */
  const [needsPassword, setNeedsPassword] = useState(false);

  const handleChangeEmail = useCallback(
    (text: string) => {
      setEmail(text);
      setEmailError(null);
      clearRequestError();
      clearSignInError();
      // The method belongs to the email that was checked: ask again for a new one.
      setNeedsPassword(false);
      setPassword("");
      setPasswordError(null);
    },
    [clearRequestError, clearSignInError],
  );

  const handleChangePassword = useCallback(
    (text: string) => {
      setPassword(text);
      setPasswordError(null);
      clearSignInError();
    },
    [clearSignInError],
  );

  const validateEmail = useCallback((): string | null => {
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError(t("auth.validation.emailRequired"));
      return null;
    }
    if (!isValidEmail(trimmed)) {
      setEmailError(t("auth.validation.emailInvalid"));
      return null;
    }
    return trimmed;
  }, [email, t]);

  const handleContinue = useCallback(async () => {
    const trimmed = validateEmail();
    if (!trimmed) return;
    const result = await requestCode(trimmed);
    if (!result) return;
    if (result.method === "password") {
      setNeedsPassword(true);
      return;
    }
    navigation.navigate("OtpVerificationScreen", {
      channel: "email",
      email: trimmed,
      resendCooldownSeconds: result.resendCooldownSeconds,
    });
  }, [validateEmail, requestCode, navigation]);

  const handleSignIn = useCallback(async () => {
    const trimmed = validateEmail();
    if (!trimmed) return;
    if (!password) {
      setPasswordError(t("auth.validation.passwordRequired"));
      return;
    }
    const success = await signIn(trimmed, password);
    if (success) {
      // Same finish as the phone flow: RootNavigator's useJurisdictionFlow handles onboarding.
      navigation.dispatch(resetToHomeAction());
    }
  }, [validateEmail, password, signIn, navigation, t]);

  const serverError = authErrorText(t, requestError || signInError);

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={<Header onBack={() => navigation.goBack()} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <AuthBrandHeader
        icon={Mail}
        showWordmark={false}
        title={t("auth.emailCode.emailScreen.title")}
        subtitle={t("auth.emailCode.emailScreen.subtitle")}
      />

      {serverError ? <AuthNotice message={serverError} /> : null}

      <AuthFormInput
        label={t("auth.fields.email")}
        icon={Mail}
        placeholder={t("auth.fields.emailPlaceholder")}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoFocus
        value={email}
        onChangeText={handleChangeEmail}
        error={emailError}
        editable={!isLoading}
        returnKeyType={needsPassword ? "next" : "go"}
        onSubmitEditing={needsPassword ? undefined : handleContinue}
      />

      {needsPassword ? (
        <>
          <AuthFormInput
            label={t("auth.fields.password")}
            icon={Lock}
            placeholder={t("auth.fields.passwordPlaceholder")}
            isPassword
            textContentType="password"
            autoComplete="password"
            autoFocus
            value={password}
            onChangeText={handleChangePassword}
            error={passwordError}
            editable={!isLoading}
            returnKeyType="go"
            onSubmitEditing={handleSignIn}
            hint={t("auth.emailCode.emailScreen.passwordHint")}
          />

          <Button
            title={t("auth.signIn.signInButton")}
            icon={LogIn}
            size="lg"
            className="mt-2"
            onPress={handleSignIn}
            loading={signInLoading}
            disabled={codeLoading}
          />
        </>
      ) : (
        <Button
          title={t("common.continue")}
          iconRight={ArrowRight}
          size="lg"
          className="mt-2"
          onPress={handleContinue}
          loading={codeLoading}
        />
      )}
    </Screen>
  );
}
