import { useState, useCallback } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { CircleAlert, CircleCheck, KeyRound, Lock, LockKeyhole, ShieldCheck } from "lucide-react-native";
import { Button, Card, Header, Icon, IconTile, Screen, Text } from "@/components/ui";
import { AuthFormInput } from "@/components/auth";
import { changePassword } from "@/services/auth/authService";
import { validatePassword, extractAuthError } from "@/utils/validation";
import type { AppNavigation } from "@/navigation/types";

export function ChangePasswordScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [currentPasswordError, setCurrentPasswordError] = useState<string | null>(null);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const clearFieldErrors = useCallback(() => {
    setCurrentPasswordError(null);
    setNewPasswordError(null);
    setConfirmPasswordError(null);
    setApiError(null);
  }, []);

  const validate = useCallback((): boolean => {
    clearFieldErrors();
    let isValid = true;

    // Current password required
    if (!currentPassword.trim()) {
      setCurrentPasswordError(t("profile.changePassword.currentPasswordRequired"));
      isValid = false;
    }

    // New password required
    if (!newPassword.trim()) {
      setNewPasswordError(t("profile.changePassword.newPasswordRequired"));
      isValid = false;
    } else {
      // Validate password complexity
      const validation = validatePassword(newPassword);
      if (!validation.valid) {
        if (validation.tooShort || validation.tooLong) {
          setNewPasswordError(t("auth.validation.passwordTooShort"));
        } else if (validation.missingUppercase) {
          setNewPasswordError(t("auth.validation.passwordMissingUpper"));
        } else if (validation.missingLowercase) {
          setNewPasswordError(t("auth.validation.passwordMissingLower"));
        } else if (validation.missingDigit) {
          setNewPasswordError(t("auth.validation.passwordMissingDigit"));
        } else if (validation.missingSpecial) {
          setNewPasswordError(t("auth.validation.passwordMissingSpecial"));
        }
        isValid = false;
      } else if (newPassword === currentPassword) {
        setNewPasswordError(t("profile.changePassword.sameAsCurrentPassword"));
        isValid = false;
      }
    }

    // Confirm password required & must match
    if (!confirmPassword.trim()) {
      setConfirmPasswordError(t("profile.changePassword.confirmPasswordRequired"));
      isValid = false;
    } else if (newPassword !== confirmPassword) {
      setConfirmPasswordError(t("profile.changePassword.passwordsMismatch"));
      isValid = false;
    }

    return isValid;
  }, [currentPassword, newPassword, confirmPassword, clearFieldErrors, t]);

  const handleSubmit = useCallback(async () => {
    if (!validate()) return;

    setIsLoading(true);
    setApiError(null);

    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setApiError(extractAuthError(err, t("profile.changePassword.error")));
    } finally {
      setIsLoading(false);
    }
  }, [validate, currentPassword, newPassword, t]);

  const goBack = () => navigation.goBack();

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={<Header title={t("profile.changePassword.title")} onBack={goBack} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <View className="w-full max-w-[520px] self-center">
        <View className="items-center pb-6 pt-2">
          <IconTile icon={KeyRound} size={56} />
          <Text tone="muted" align="center" className="mt-4">
            {t("profile.changePassword.description")}
          </Text>
        </View>

        {success ? (
          <Card variant="tonal" padding="lg" className="items-center">
            <Icon icon={CircleCheck} size={48} tone="success" />
            <Text variant="h3" align="center" className="mt-3">
              {t("profile.changePassword.successTitle")}
            </Text>
            <Text tone="muted" align="center" className="mt-2">
              {t("profile.changePassword.successMessage")}
            </Text>
            <Button
              title={t("profile.changePassword.backToProfile")}
              onPress={goBack}
              fullWidth
              className="mt-6"
            />
          </Card>
        ) : (
          <>
            {apiError ? (
              <View
                className="mb-4 flex-row items-center rounded-control bg-danger-tint px-4 py-3 dark:bg-danger-tint-dark"
                accessibilityLiveRegion="polite"
              >
                <Icon icon={CircleAlert} size={18} tone="danger" />
                <Text variant="callout" tone="danger" className="ms-2 flex-1">
                  {apiError}
                </Text>
              </View>
            ) : null}

            <AuthFormInput
              label={t("profile.changePassword.currentPassword")}
              icon={Lock}
              placeholder={t("profile.changePassword.currentPasswordPlaceholder")}
              isPassword
              textContentType="password"
              autoComplete="current-password"
              value={currentPassword}
              onChangeText={(text) => {
                setCurrentPassword(text);
                setCurrentPasswordError(null);
                setApiError(null);
              }}
              error={currentPasswordError}
              editable={!isLoading}
            />

            <AuthFormInput
              label={t("profile.changePassword.newPassword")}
              icon={LockKeyhole}
              placeholder={t("profile.changePassword.newPasswordPlaceholder")}
              isPassword
              textContentType="newPassword"
              autoComplete="new-password"
              value={newPassword}
              onChangeText={(text) => {
                setNewPassword(text);
                setNewPasswordError(null);
                setApiError(null);
              }}
              error={newPasswordError}
              editable={!isLoading}
            />

            <AuthFormInput
              label={t("profile.changePassword.confirmNewPassword")}
              icon={ShieldCheck}
              placeholder={t("profile.changePassword.confirmNewPasswordPlaceholder")}
              isPassword
              textContentType="newPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                setConfirmPasswordError(null);
                setApiError(null);
              }}
              error={confirmPasswordError}
              editable={!isLoading}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />

            <Button
              title={
                isLoading
                  ? t("profile.changePassword.submitting")
                  : t("profile.changePassword.submit")
              }
              onPress={handleSubmit}
              loading={isLoading}
              disabled={isLoading}
              fullWidth
              size="lg"
              className="mt-2"
            />
          </>
        )}
      </View>
    </Screen>
  );
}
