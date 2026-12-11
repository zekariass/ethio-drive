import { forwardRef, useState } from "react";
import { Pressable, View, type TextInput as RNTextInput } from "react-native";
import { Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, TextInput, cn, type TextInputProps } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface AuthFormInputProps extends Omit<TextInputProps, "style" | "className"> {
  label: string;
  /** Validation message; turns the field red. */
  error?: string | null;
  /** Optional helper text under the field (hidden while an error shows). */
  hint?: string;
  /** Leading lucide icon. */
  icon?: LucideIcon;
  /** Masks input and shows an eye toggle. */
  isPassword?: boolean;
  className?: string;
}

/**
 * Labelled 52dp form field for auth flows: focus ring in primary, danger state
 * for errors, optional leading icon and password visibility toggle.
 */
export const AuthFormInput = forwardRef<RNTextInput, AuthFormInputProps>(function AuthFormInput(
  { label, error, hint, icon, isPassword, className, onFocus, onBlur, editable, ...rest },
  ref,
) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const [secure, setSecure] = useState(isPassword ?? false);
  const [focused, setFocused] = useState(false);

  const LeadIcon = icon;
  const iconColor = error ? colors.danger : focused ? colors.primary : colors.textTertiary;

  return (
    <View className={cn("mb-4", className)}>
      <Text variant="label" className="mb-1.5">
        {label}
      </Text>

      <View
        className={cn(
          "h-[52px] flex-row items-center rounded-control border bg-surface px-3.5 dark:bg-surface-dark",
          error
            ? "border-danger dark:border-danger-dark"
            : focused
              ? "border-primary dark:border-primary-dark"
              : "border-line dark:border-line-dark",
          editable === false && "opacity-60",
        )}
      >
        {LeadIcon ? (
          <View className="me-2.5">
            <LeadIcon size={20} color={iconColor} strokeWidth={2} />
          </View>
        ) : null}

        <TextInput
          ref={ref}
          className="h-full flex-1 py-0"
          placeholderTextColor={colors.textTertiary}
          secureTextEntry={secure}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          editable={editable}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />

        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={secure ? t("auth.fields.showPassword") : t("auth.fields.hidePassword")}
            onPress={() => setSecure((p) => !p)}
            hitSlop={12}
            className="ms-2 h-10 w-10 items-center justify-center rounded-full active:bg-surface-muted dark:active:bg-surface-muted-dark"
          >
            {secure ? (
              <EyeOff size={20} color={colors.textTertiary} strokeWidth={2} />
            ) : (
              <Eye size={20} color={colors.textSecondary} strokeWidth={2} />
            )}
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text variant="caption" tone="danger" className="mt-1.5" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted" className="mt-1.5">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
