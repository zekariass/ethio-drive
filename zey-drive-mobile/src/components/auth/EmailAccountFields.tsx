import { useRef } from "react";
import { View, type TextInput as RNTextInput } from "react-native";
import { useTranslation } from "react-i18next";
import { Lock, LockKeyhole, Mail, UserRound } from "lucide-react-native";
import { AuthFormInput } from "./AuthFormInput";

export type EmailAccountField = "fullName" | "email" | "password" | "confirmPassword";

export interface EmailAccountFieldsProps {
  values: Record<EmailAccountField, string>;
  errors: Partial<Record<EmailAccountField, string | null>>;
  onChange: (field: EmailAccountField, value: string) => void;
  /** Called from the keyboard "done" key on the last field. */
  onSubmit?: () => void;
  editable?: boolean;
}

/**
 * Full name (optional), email, password and confirm-password fields used by
 * email sign-up and guest → email upgrade. Validation stays in the screen.
 */
export function EmailAccountFields({ values, errors, onChange, onSubmit, editable = true }: EmailAccountFieldsProps) {
  const { t } = useTranslation();
  const emailRef = useRef<RNTextInput>(null);
  const passwordRef = useRef<RNTextInput>(null);
  const confirmRef = useRef<RNTextInput>(null);

  return (
    <View>
      <AuthFormInput
        label={t("auth.fields.fullName")}
        icon={UserRound}
        placeholder={t("auth.fields.fullNamePlaceholder")}
        value={values.fullName}
        onChangeText={(v) => onChange("fullName", v)}
        autoCapitalize="words"
        textContentType="name"
        autoComplete="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        editable={editable}
      />

      <AuthFormInput
        ref={emailRef}
        label={t("auth.fields.email")}
        icon={Mail}
        placeholder={t("auth.fields.emailPlaceholder")}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        value={values.email}
        onChangeText={(v) => onChange("email", v)}
        error={errors.email}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={editable}
      />

      <AuthFormInput
        ref={passwordRef}
        label={t("auth.fields.password")}
        icon={Lock}
        placeholder={t("auth.fields.passwordPlaceholder")}
        isPassword
        textContentType="newPassword"
        autoComplete="new-password"
        value={values.password}
        onChangeText={(v) => onChange("password", v)}
        error={errors.password}
        hint={t("auth.fields.passwordHint")}
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        editable={editable}
      />

      <AuthFormInput
        ref={confirmRef}
        label={t("auth.fields.confirmPassword")}
        icon={LockKeyhole}
        placeholder={t("auth.fields.confirmPasswordPlaceholder")}
        isPassword
        textContentType="newPassword"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChangeText={(v) => onChange("confirmPassword", v)}
        error={errors.confirmPassword}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        editable={editable}
      />
    </View>
  );
}
