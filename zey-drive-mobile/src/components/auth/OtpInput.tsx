import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from "react";
import { View, type TextInput as RNTextInput } from "react-native";
import { useTranslation } from "react-i18next";
import { TextInput, cn } from "@/components/ui";

export interface OtpInputHandle {
  /** Focus the first box (e.g. after a resend clears the code). */
  focusFirst: () => void;
}

export interface OtpInputProps {
  /** One string per box ("" when empty). Length defines the box count. */
  digits: string[];
  onChange: (next: string[]) => void;
  /** Called on every edit, before onChange (use to clear errors). */
  onEdit?: () => void;
  editable?: boolean;
  /** Red borders. */
  hasError?: boolean;
  autoFocus?: boolean;
  className?: string;
}

/**
 * Row of single-digit boxes (56dp tall, ~48dp wide) with auto-advance,
 * backspace-to-previous and multi-digit paste / SMS autofill.
 */
export const OtpInput = forwardRef<OtpInputHandle, OtpInputProps>(function OtpInput(
  { digits, onChange, onEdit, editable = true, hasError, autoFocus, className },
  ref,
) {
  const { t } = useTranslation();
  const length = digits.length;
  const inputRefs = useRef<(RNTextInput | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  useImperativeHandle(ref, () => ({ focusFirst: () => inputRefs.current[0]?.focus() }), []);

  const handleDigitChange = useCallback(
    (index: number, value: string) => {
      onEdit?.();

      // Only accept digits
      const sanitized = value.replace(/\D/g, "");

      if (sanitized.length === 0) {
        const next = [...digits];
        next[index] = "";
        onChange(next);
        return;
      }

      // Paste / autofill of several digits
      if (sanitized.length > 1) {
        const next = [...digits];
        const chars = sanitized.slice(0, length - index).split("");
        chars.forEach((c, i) => {
          next[index + i] = c;
        });
        onChange(next);
        // Focus the next empty box, or the last one
        const nextEmpty = next.findIndex((d) => !d);
        const focusIndex = nextEmpty === -1 ? length - 1 : nextEmpty;
        inputRefs.current[focusIndex]?.focus();
        return;
      }

      // Single digit
      const next = [...digits];
      next[index] = sanitized;
      onChange(next);

      // Auto-advance
      if (index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    },
    [digits, length, onChange, onEdit],
  );

  const handleKeyPress = useCallback(
    (index: number, key: string) => {
      if (key === "Backspace" && !digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    },
    [digits],
  );

  return (
    <View className={cn("flex-row justify-center gap-1.5", className)}>
      {digits.map((digit, i) => (
        <TextInput
          key={i}
          ref={(r) => {
            inputRefs.current[i] = r;
          }}
          accessibilityLabel={t("auth.phoneOtp.otpScreen.digitLabel", { index: i + 1, total: length })}
          className={cn(
            "h-14 max-w-[56px] flex-1 rounded-control border-2 bg-surface p-0 text-center text-2xl font-bold dark:bg-surface-dark",
            hasError
              ? "border-danger dark:border-danger-dark"
              : focusedIndex === i
                ? "border-primary dark:border-primary-dark"
                : digit
                  ? "border-primary/40 dark:border-primary-dark/50"
                  : "border-line dark:border-line-dark",
          )}
          keyboardType="number-pad"
          maxLength={i === 0 ? length : 1}
          value={digit}
          onChangeText={(v) => handleDigitChange(i, v)}
          onKeyPress={(e) => handleKeyPress(i, e.nativeEvent.key)}
          onFocus={() => setFocusedIndex(i)}
          onBlur={() => setFocusedIndex((cur) => (cur === i ? null : cur))}
          editable={editable}
          selectTextOnFocus
          autoFocus={autoFocus && i === 0}
          textContentType={i === 0 ? "oneTimeCode" : "none"}
          autoComplete={i === 0 ? "sms-otp" : "off"}
        />
      ))}
    </View>
  );
});
