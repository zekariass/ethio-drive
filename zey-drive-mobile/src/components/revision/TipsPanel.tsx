import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { normalizeTipText, sortAssets } from "@/utils/content-utils";
import { sanitizeHtml } from "@/utils/html-utils";
import { AssetRenderer } from "./ImageViewer";
import { ContentPanel } from "./ContentPanel";
import type { Tip } from "@/types/revision";

interface TipsPanelProps {
  /** Undefined while loading. */
  tips?: Tip[];
  contentLanguage: string;
  /** Show a skeleton while tips are being fetched. */
  loading?: boolean;
  /** Text shown when the list is empty; when omitted the panel is hidden. */
  emptyText?: string;
}

/** Accent-tinted tips card; numbered when there is more than one tip. */
export function TipsPanel({ tips, contentLanguage, loading, emptyText }: TipsPanelProps) {
  const { t } = useTranslation();

  if (!tips) {
    return loading ? <ContentPanel title={t("question.tips")} icon={Sparkles} tone="accent" loading /> : null;
  }
  if (tips.length === 0) {
    return emptyText ? (
      <ContentPanel title={t("question.tips")} icon={Sparkles} tone="accent">
        <Text variant="callout" tone="muted">
          {emptyText}
        </Text>
      </ContentPanel>
    ) : null;
  }

  return (
    <ContentPanel title={t("question.tips")} icon={Sparkles} tone="accent">
      {tips.map((tip, idx) => {
        const tipText = normalizeTipText(tip, contentLanguage);
        const tipAssets = sortAssets(tip.assets);
        return (
          <View
            key={tip.id ?? idx}
            className={cn(idx > 0 && "mt-3 border-t border-accent/30 pt-3 dark:border-accent-dark/30")}
          >
            {tips.length > 1 ? (
              <Text variant="captionStrong" tone="accent" className="mb-1">
                {t("question.tipNumber", { number: idx + 1 })}
              </Text>
            ) : null}
            {tipText ? <Text variant="body">{sanitizeHtml(tipText)}</Text> : null}
            {tipAssets.length > 0 ? (
              <View className="mt-2">
                <AssetRenderer assets={tipAssets} />
              </View>
            ) : null}
          </View>
        );
      })}
    </ContentPanel>
  );
}
