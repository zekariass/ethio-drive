import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy } from "lucide-react-native";
import { Button } from "@/components/ui";
import { canCopy, copyText } from "@/utils/clipboard";
import { haptics } from "@/utils/haptics";

export interface CopyButtonProps {
  /** Exactly what goes on the clipboard (digits only for numbers). */
  value: string;
  /** What is copied, for screen readers: "Account number". */
  what: string;
}

/**
 * Small "Copy" button next to an account number, phone number or amount, so learners can paste it into
 * Telebirr or their banking app instead of retyping it. Shows "Copied" for two seconds. Renders nothing
 * on a build without the clipboard module.
 */
export function CopyButton({ value, what }: CopyButtonProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  if (!canCopy() || !value) return null;

  const onPress = async () => {
    if (await copyText(value)) {
      haptics.success();
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } else {
      haptics.error();
    }
  };

  return (
    <Button
      title={copied ? t("paywall.copy.done") : t("paywall.copy.action")}
      icon={copied ? Check : Copy}
      variant="secondary"
      size="sm"
      fullWidth={false}
      onPress={onPress}
      accessibilityLabel={copied ? t("paywall.copy.done") : t("paywall.copy.label", { what })}
      accessibilityLiveRegion="polite"
    />
  );
}
