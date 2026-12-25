import { Linking, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { ExternalLink, Scale } from "lucide-react-native";
import { Card, ListItem, SectionHeader, Text, cn } from "@/components/ui";
import { LAW_SOURCES } from "@/constants/lawSources";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { AppNavigation } from "@/navigation/types";

/** "Not a government app" plus tappable links to the published laws. */
export function SourcesCard() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  return (
    <View>
      <SectionHeader title={t("sources.title")} />
      <Card variant="tonal">
        <Text variant="bodyStrong">{t("sources.disclaimer")}</Text>
        <Text variant="callout" tone="muted" className="mt-2">
          {t("sources.intro")}
        </Text>
      </Card>
      <Card padding="none" className="mt-3">
        {LAW_SOURCES.map((s, i) => (
          <ListItem
            key={s.key}
            icon={Scale}
            title={t(`sources.${s.key}`)}
            subtitle={t("sources.publisher")}
            trailing={<ExternalLink size={18} color={colors.textTertiary} />}
            onPress={() => Linking.openURL(s.url).catch(() => {})}
            divider={i < LAW_SOURCES.length - 1}
          />
        ))}
      </Card>
    </View>
  );
}

/** Short form for other screens: the disclaimer and a link to the full card in About. */
export function SourcesNote({ className }: { className?: string }) {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  return (
    <Text variant="caption" tone="muted" align="center" className={cn("px-2", className)}>
      {t("sources.disclaimer")}{" "}
      <Text
        variant="captionStrong"
        tone="primary"
        accessibilityRole="link"
        onPress={() => navigation.navigate("InfoScreen")}
        className="underline"
      >
        {t("sources.title")}
      </Text>
    </Text>
  );
}
