import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Lightbulb } from "lucide-react-native";
import { Text } from "@/components/ui";
import { normalizeExplanationText, sortAssets } from "@/utils/content-utils";
import { sanitizeHtml } from "@/utils/html-utils";
import { AssetRenderer } from "./ImageViewer";
import { ContentPanel } from "./ContentPanel";
import type { Explanation } from "@/types/revision";

interface ExplanationPanelProps {
  /** Undefined while loading (pass `loading`) or when there is none. */
  explanation?: Explanation | null;
  /** Content language code. */
  contentLanguage: string;
  /** Show a skeleton while the explanation is being fetched. */
  loading?: boolean;
}

/** Primary-tinted explanation card (text, then assets). */
export function ExplanationPanel({ explanation, contentLanguage, loading }: ExplanationPanelProps) {
  const { t } = useTranslation();

  if (!explanation) {
    return loading ? <ContentPanel title={t("question.explanation")} icon={Lightbulb} tone="primary" loading /> : null;
  }

  const text = normalizeExplanationText(explanation, contentLanguage);
  const assets = sortAssets(explanation.assets);
  if (!text && assets.length === 0) return null;

  return (
    <ContentPanel title={t("question.explanation")} icon={Lightbulb} tone="primary">
      {text ? <Text variant="body">{sanitizeHtml(text)}</Text> : null}
      {assets.length > 0 ? (
        <View className="mt-3">
          <AssetRenderer assets={assets} />
        </View>
      ) : null}
    </ContentPanel>
  );
}
