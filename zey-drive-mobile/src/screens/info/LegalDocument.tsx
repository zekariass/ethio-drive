import type { ReactNode } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { Card, Header, Screen, Text } from "@/components/ui";
import { BulletItem, Paragraph, SectionHeading } from "@/components/common/LegalText";

export type LegalDocKey = "privacy" | "terms" | "acknowledgements" | "deletion";

interface LegalSection {
  title: string;
  body?: string;
  bullets?: string[];
  after?: string;
}

/**
 * Renders a long-form legal page from i18n (`legal.<doc>.{title,intro,sections[]}`),
 * so every page exists in am / om / ti / en.
 */
export function LegalDocument({ doc, footer }: { doc: LegalDocKey; footer?: ReactNode }) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const raw = t(`legal.${doc}.sections`, { returnObjects: true });
  const sections: LegalSection[] = Array.isArray(raw) ? (raw as LegalSection[]) : [];

  return (
    <Screen scroll edges={["top", "bottom"]} header={<Header title={t(`legal.${doc}.title`)} onBack={navigation.goBack} />}>
      <Card variant="tonal" className="mt-2">
        <Text variant="body">{t(`legal.${doc}.intro`)}</Text>
        <Text variant="caption" tone="muted" className="mt-2">
          {t("legal.updated")}
        </Text>
      </Card>
      {sections.map((s, i) => (
        <View key={i}>
          <SectionHeading>{s.title}</SectionHeading>
          {s.body ? <Paragraph>{s.body}</Paragraph> : null}
          {s.bullets?.map((b, j) => <BulletItem key={j}>{b}</BulletItem>)}
          {s.after ? <View className="mt-2"><Paragraph>{s.after}</Paragraph></View> : null}
        </View>
      ))}
      {footer}
    </Screen>
  );
}
