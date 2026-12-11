import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ArrowRight, Smartphone } from "lucide-react-native";
import { Button, Header, Screen } from "@/components/ui";
import { AuthBrandHeader, AuthNotice, ET_DIAL_CODE, PhoneNumberField, authErrorText } from "@/components/auth";
import { usePhoneOtp } from "@/hooks/usePhoneOtp";
import type { RootStackParamList } from "@/navigation/types";

type Nav = NativeStackNavigationProp<RootStackParamList>;

// ── Client-side phone validation (loose — backend is source of truth) ──
// Kept in sync with src/__tests__/phoneOtp.validation.test.ts.

const ETHIOPIAN_PHONE_RE =
  /^(\+251|251|0)?(9|7)\d{8}$|^(\+251\s?|251\s?)(9|7)[\d\s]{8,11}$/;

function isLikelyEthiopianPhone(raw: string): boolean {
  const stripped = raw.replace(/[\s\-()]/g, "");
  return ETHIOPIAN_PHONE_RE.test(stripped);
}

/**
 * The field shows a fixed +251 prefix, so the user types the local part.
 * Accept "912345678", "0912345678" and pasted "+251912345678" / "251912345678"
 * and return the full international number, or the raw input when it
 * cannot be normalised (validation then reports it).
 */
function toInternational(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("251") && digits.length > 9) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits ? `${ET_DIAL_CODE}${digits}` : "";
}

export function PhoneInputScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();

  const { isLoading, requestError, requestOtp, clearRequestError } = usePhoneOtp();

  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const handleChangePhone = useCallback(
    (text: string) => {
      setPhone(text);
      setPhoneError(null);
      clearRequestError();
    },
    [clearRequestError],
  );

  const validate = useCallback((): string | null => {
    if (!phone.trim()) {
      setPhoneError(t("auth.phoneOtp.validation.phoneRequired"));
      return null;
    }
    const full = toInternational(phone);
    if (!isLikelyEthiopianPhone(full)) {
      setPhoneError(t("auth.phoneOtp.validation.phoneInvalid"));
      return null;
    }
    return full;
  }, [phone, t]);

  const handleSubmit = useCallback(async () => {
    const full = validate();
    if (!full) return;
    const success = await requestOtp(full);
    if (success) {
      navigation.navigate("OtpVerificationScreen", { phoneNumber: full });
    }
  }, [validate, requestOtp, navigation]);

  const serverError = authErrorText(t, requestError);

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={<Header onBack={() => navigation.goBack()} />}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <AuthBrandHeader
        icon={Smartphone}
        showWordmark={false}
        title={t("auth.phoneOtp.phoneScreen.title")}
        subtitle={t("auth.phoneOtp.phoneScreen.subtitle")}
      />

      {serverError ? <AuthNotice message={serverError} /> : null}

      <PhoneNumberField
        label={t("auth.phoneOtp.phoneScreen.label")}
        value={phone}
        onChangeText={handleChangePhone}
        onSubmitEditing={handleSubmit}
        error={phoneError}
        hint={t("auth.phoneOtp.phoneScreen.hintLocal")}
        editable={!isLoading}
        autoFocus
      />

      <Button
        title={t("auth.phoneOtp.phoneScreen.sendOtpButton")}
        iconRight={ArrowRight}
        size="lg"
        className="mt-6"
        onPress={handleSubmit}
        loading={isLoading}
      />
    </Screen>
  );
}
