import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Text, cn } from "@/components/ui";
import type { RootStackParamList } from "@/navigation/types";

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Consent line with tappable links to the in-app Terms & Conditions and
 * Privacy Policy screens.
 */
export function LegalAgreementText({ className }: { className?: string }) {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();

  return (
    <Text variant="caption" tone="muted" align="center" className={cn("mt-6 px-2", className)}>
      {t("auth.legal.prefix")}{" "}
      <Text
        variant="captionStrong"
        tone="primary"
        accessibilityRole="link"
        onPress={() => navigation.navigate("TermsAndConditions")}
        className="underline"
      >
        {t("auth.legal.terms")}
      </Text>{" "}
      {t("auth.legal.and")} {t("auth.legal.acknowledge")}{" "}
      <Text
        variant="captionStrong"
        tone="primary"
        accessibilityRole="link"
        onPress={() => navigation.navigate("PrivacyPolicy")}
        className="underline"
      >
        {t("auth.legal.privacy")}
      </Text>
      .
    </Text>
  );
}
