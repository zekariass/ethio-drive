import type { TFunction } from "i18next";
import { validatePassword } from "@/utils/validation";

/** Hooks return either an i18n key ("auth.…") or a server message; resolve both. */
export function authErrorText(t: TFunction, error: string | null | undefined): string | null {
  if (!error) return null;
  return error.startsWith("auth.") ? t(error) : error;
}

/** First failing password rule as a translated message, or null when valid. */
export function passwordErrorText(t: TFunction, password: string): string | null {
  const r = validatePassword(password);
  if (r.valid) return null;
  if (r.tooShort) return t("auth.validation.passwordTooShort");
  if (r.tooLong) return t("auth.validation.passwordTooLong");
  if (r.missingUppercase) return t("auth.validation.passwordMissingUpper");
  if (r.missingLowercase) return t("auth.validation.passwordMissingLower");
  if (r.missingDigit) return t("auth.validation.passwordMissingDigit");
  if (r.missingSpecial) return t("auth.validation.passwordMissingSpecial");
  return null;
}
