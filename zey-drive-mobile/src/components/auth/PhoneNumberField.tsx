import { forwardRef, useState } from "react";
import { View, type TextInput as RNTextInput } from "react-native";
import { Text, TextInput, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

/** Ethiopian country code shown as a fixed prefix. */
export const ET_DIAL_CODE = "+251";

/** Example local number (digits are the same in every UI language). */
const LOCAL_PLACEHOLDER = "912 345 678";

export interface PhoneNumberFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onSubmitEditing?: () => void;
  error?: string | null;
  hint?: string;
  editable?: boolean;
  autoFocus?: boolean;
  className?: string;
}

/**
 * Large phone input with a fixed "ET +251" segment. The user types the local
 * part (a leading 0 or a pasted +251 are accepted; the screen normalises).
 */
export const PhoneNumberField = forwardRef<RNTextInput, PhoneNumberFieldProps>(function PhoneNumberField(
  { label, value, onChangeText, onSubmitEditing, error, hint, editable = true, autoFocus, className },
  ref,
) {
  const { colors } = useResolvedTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View className={cn("mb-2", className)}>
      <Text variant="label" className="mb-1.5">
        {label}
      </Text>
      <View
        className={cn(
          "h-14 flex-row items-center overflow-hidden rounded-control border-2 bg-surface dark:bg-surface-dark",
          error
            ? "border-danger dark:border-danger-dark"
            : focused
              ? "border-primary dark:border-primary-dark"
              : "border-line dark:border-line-dark",
          !editable && "opacity-60",
        )}
      >
        <View
          className="h-full flex-row items-center gap-1.5 border-e border-line bg-surface-muted px-3.5 dark:border-line-dark dark:bg-surface-muted-dark"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text variant="captionStrong" tone="muted">
            ET
          </Text>
          <Text variant="bodyStrong" className="text-lg">
            {ET_DIAL_CODE}
          </Text>
        </View>
        <TextInput
          ref={ref}
          accessibilityLabel={`${label} ${ET_DIAL_CODE}`}
          className="h-full flex-1 px-3.5 py-0 text-xl font-semibold"
          placeholder={LOCAL_PLACEHOLDER}
          placeholderTextColor={colors.textTertiary}
          keyboardType="phone-pad"
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          autoFocus={autoFocus}
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={16}
          textContentType="telephoneNumber"
          autoComplete="tel"
        />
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
