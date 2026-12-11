import { useState, useCallback } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Mail } from "lucide-react-native";
import { Button, Header, Screen, Text } from "@/components/ui";
import {
  AuthBrandHeader,
  AuthNotice,
  EmailAccountFields,
  LegalAgreementText,
  authErrorText,
  goToSignIn,
  passwordErrorText,
  type EmailAccountField,
} from "@/components/auth";
import { resetToHomeAction } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { useSignUp } from "@/hooks/useSignUp";
import { isValidEmail } from "@/utils/validation";

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function EmailSignUpScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { isLoading, error, signUp, clearError } = useSignUp();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const validate = useCallback((): boolean => {
    clearError();
    setEmailError(null);
    setPasswordError(null);
    setConfirmError(null);

    let valid = true;

    if (!email.trim()) {
      setEmailError(t("auth.validation.emailRequired"));
      valid = false;
    } else if (!isValidEmail(email)) {
      setEmailError(t("auth.validation.emailInvalid"));
      valid = false;
    }

    const pwError = passwordErrorText(t, password);
    if (pwError) {
      setPasswordError(pwError);
      valid = false;
    }

    if (password !== confirmPassword) {
      setConfirmError(t("auth.validation.passwordMismatch"));
      valid = false;
    }

    return valid;
  }, [email, password, confirmPassword, clearError, t]);

  const handleChange = useCallback(
    (field: EmailAccountField, value: string) => {
      switch (field) {
        case "fullName":
          setFullName(value);
          break;
        case "email":
          setEmail(value);
          setEmailError(null);
          clearError();
          break;
        case "password":
          setPassword(value);
          setPasswordError(null);
          clearError();
          break;
        case "confirmPassword":
          setConfirmPassword(value);
          setConfirmError(null);
          break;
      }
    },
    [clearError],
  );

  const resetToHome = useCallback(() => {
    navigation.dispatch(resetToHomeAction());
  }, [navigation]);

  const handleSignUp = useCallback(async () => {
    if (!validate()) return;
    const success = await signUp(email, password, fullName || undefined);
    if (success) resetToHome();
  }, [validate, signUp, email, password, fullName, resetToHome]);

  const errorText = authErrorText(t, error);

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
        title={t("auth.signUp.title")}
        subtitle={t("auth.signUp.subtitle")}
      />

      {errorText ? <AuthNotice message={errorText} /> : null}

      <EmailAccountFields
        values={{ fullName, email, password, confirmPassword }}
        errors={{ email: emailError, password: passwordError, confirmPassword: confirmError }}
        onChange={handleChange}
        onSubmit={handleSignUp}
        editable={!isLoading}
      />

      <Button
        title={t("auth.signUp.signUpButton")}
        size="lg"
        className="mt-2"
        onPress={handleSignUp}
        loading={isLoading}
      />

      {/* Sign-in link */}
      <View className="mt-6 flex-row flex-wrap items-center justify-center gap-x-1">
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

      <LegalAgreementText />
    </Screen>
  );
}
