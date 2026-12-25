import { useCallback, useState } from "react";
import { LayoutAnimation, Linking, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import {
  Car,
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  Heart,
  Mail,
  ShieldCheck,
  UserX,
} from "lucide-react-native";
import { Card, Divider, Header, ListItem, Screen, SectionHeader, Text } from "@/components/ui";
import { SourcesCard } from "@/components/common/SourcesCard";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { APP_VERSION, SUPPORT_EMAIL, WEBSITE_URL } from "@/constants";
import type { AppNavigation } from "@/navigation/types";

const FAQ = [1, 2, 3, 4, 5] as const;

/** About Zey Drive: what it is, FAQ, contact and legal links. */
export function InfoScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();
  const reduceMotion = useReduceMotion();
  const [open, setOpen] = useState<number | null>(null);

  const toggle = useCallback(
    (i: number) => {
      if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setOpen((prev) => (prev === i ? null : i));
    },
    [reduceMotion],
  );

  return (
    <Screen scroll edges={["top", "bottom"]} header={<Header title={t("info.title")} onBack={navigation.goBack} />}>
      {/* Brand */}
      <View className="items-center pb-2 pt-4">
        <View className="h-16 w-16 items-center justify-center rounded-card bg-primary dark:bg-primary-dark">
          <Car size={32} color={colors.onPrimary} strokeWidth={2.2} />
        </View>
        <Text variant="h2" className="mt-3">
          {t("common.appName")}
        </Text>
        <Text variant="callout" tone="muted">
          {t("info.companyTagline")}
        </Text>
      </View>
      <Card className="mt-4">
        <Text variant="body" tone="muted">
          {t("info.about")}
        </Text>
      </Card>

      <SourcesCard />

      {/* FAQ */}
      <SectionHeader title={t("info.faqTitle")} />
      <Card padding="none">
        {FAQ.map((n, i) => {
          const expanded = open === i;
          return (
            <View key={n}>
              {i > 0 ? <Divider className="mx-4" /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => toggle(i)}
                className="min-h-[56px] flex-row items-center gap-3 px-4 py-3 active:bg-surface-muted dark:active:bg-surface-muted-dark"
              >
                <Text variant="bodyStrong" className="flex-1">
                  {t(`info.faq.q${n}`)}
                </Text>
                {expanded ? (
                  <ChevronUp size={20} color={colors.textTertiary} />
                ) : (
                  <ChevronDown size={20} color={colors.textTertiary} />
                )}
              </Pressable>
              {expanded ? (
                <Text variant="callout" tone="muted" className="px-4 pb-4">
                  {t(`info.faq.a${n}`)}
                </Text>
              ) : null}
            </View>
          );
        })}
      </Card>

      {/* Contact */}
      <SectionHeader title={t("info.contact")} />
      <Card padding="none">
        <ListItem
          icon={Mail}
          title={t("info.contactEmail")}
          subtitle={SUPPORT_EMAIL}
          onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          divider
        />
        <ListItem
          icon={Globe}
          title={t("info.website")}
          subtitle={WEBSITE_URL.replace("https://", "")}
          onPress={() => Linking.openURL(WEBSITE_URL)}
        />
      </Card>

      {/* Legal */}
      <SectionHeader title={t("info.legal")} />
      <Card padding="none">
        <ListItem icon={FileText} title={t("info.termsAndConditions")} onPress={() => navigation.navigate("TermsAndConditions")} divider />
        <ListItem icon={ShieldCheck} title={t("info.privacyPolicy")} onPress={() => navigation.navigate("PrivacyPolicy")} divider />
        <ListItem icon={Heart} title={t("info.acknowledgements")} onPress={() => navigation.navigate("Acknowledgements")} divider />
        <ListItem icon={UserX} title={t("info.accountDeletion")} onPress={() => navigation.navigate("AccountDeletion")} />
      </Card>

      <View className="mt-8 items-center gap-1">
        <Text variant="caption" tone="subtle">
          {t("common.version", { version: APP_VERSION })}
        </Text>
        <Text variant="caption" tone="subtle">
          {t("info.madeIn")}
        </Text>
      </View>
    </Screen>
  );
}
