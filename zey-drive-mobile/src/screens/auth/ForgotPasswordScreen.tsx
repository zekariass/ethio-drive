import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { KeyRound, Mail, MailCheck } from "lucide-react-native";
import { Button, Card, Header, IconTile, Screen, Text } from "@/components/ui";
import { AuthBrandHeader, AuthFormInput, AuthNotice, authErrorText } from "@/components/auth";
import { forgotPassword } from "@/services/auth/authService";
import { isValidEmail, extractAuthError } from "@/utils/validation";

export function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const validate = useCallback((): boolean => {
    setEmailError(null);
    setApiError(null);

    if (!email.trim()) {
      setEmailError(t("auth.validation.emailRequired"));
      return false;
    }
    if (!isValidEmail(email)) {
      setEmailError(t("auth.validation.emailInvalid"));
      return false;
    }
    return true;
  }, [email, t]);

  const handleSubmit = useCallback(async () => {
    if (!validate()) return;

    setIsLoading(true);
    setApiError(null);

    try {
      await forgotPassword({ email: email.trim() });
      setSuccess(true);
    } catch (err) {
      setApiError(extractAuthError(err, t("auth.forgotPassword.error")));
    } finally {
      setIsLoading(false);
    }
  }, [validate, email, t]);

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={<Header onBack={() => navigation.goBack()} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <AuthBrandHeader
        icon={KeyRound}
        showWordmark={false}
        title={t("auth.forgotPassword.heading")}
        subtitle={t("auth.forgotPassword.description")}
      />

      {success ? (
        <Card variant="outlined" padding="lg" className="items-center">
          <IconTile icon={MailCheck} tone="success" size={56} />
          <Text variant="h3" align="center" className="mt-4">
            {t("auth.forgotPassword.successTitle")}
          </Text>
          <Text variant="callout" tone="muted" align="center" className="mt-2">
            {t("auth.forgotPassword.successMessage")}
          </Text>
          <Button
            title={t("auth.forgotPassword.backToSignIn")}
            className="mt-6"
            onPress={() => navigation.goBack()}
          />
        </Card>
      ) : (
        <>
          {apiError ? <AuthNotice message={authErrorText(t, apiError) ?? apiError} /> : null}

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
              setApiError(null);
            }}
            error={emailError}
            editable={!isLoading}
            returnKeyType="send"
            onSubmitEditing={handleSubmit}
          />

          <Button
            title={t("auth.forgotPassword.sendLink")}
            size="lg"
            className="mt-2"
            onPress={handleSubmit}
            loading={isLoading}
          />
        </>
      )}
    </Screen>
  );
}
