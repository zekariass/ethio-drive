import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { MailPlus } from "lucide-react-native";
import { Button, Header, Screen } from "@/components/ui";
import {
  AuthBrandHeader,
  AuthNotice,
  EmailAccountFields,
  LegalAgreementText,
  authErrorText,
  passwordErrorText,
  type EmailAccountField,
} from "@/components/auth";
import { resetToHomeAction } from "@/navigation/helpers";
import { useGuestUpgrade } from "@/hooks/useGuestUpgrade";
import { isValidEmail } from "@/utils/validation";

export function EmailUpgradeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { isLoading, error, upgradeWithEmail, clearError } = useGuestUpgrade();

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

  /** Reset to the tabs after a successful auth transition. */
  const resetToHome = useCallback(() => {
    navigation.dispatch(resetToHomeAction());
  }, [navigation]);

  const handleUpgrade = useCallback(async () => {
    if (!validate()) return;
    const success = await upgradeWithEmail(email, password, fullName || undefined);
    if (success) resetToHome();
  }, [validate, upgradeWithEmail, email, password, fullName, resetToHome]);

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
        icon={MailPlus}
        showWordmark={false}
        title={t("auth.upgrade.emailHeading")}
        subtitle={t("auth.upgrade.emailDescription")}
      />

      {errorText ? <AuthNotice message={errorText} /> : null}

      <EmailAccountFields
        values={{ fullName, email, password, confirmPassword }}
        errors={{ email: emailError, password: passwordError, confirmPassword: confirmError }}
        onChange={handleChange}
        onSubmit={handleUpgrade}
        editable={!isLoading}
      />

      <Button
        title={t("auth.upgrade.createAccountButton")}
        size="lg"
        className="mt-2"
        onPress={handleUpgrade}
        loading={isLoading}
      />

      <LegalAgreementText />
    </Screen>
  );
}
