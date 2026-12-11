import { memo, useMemo } from "react";
import { Image, Pressable, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import RenderHtml from "react-native-render-html";
import { Maximize2, Signpost } from "lucide-react-native";
import { Card, Divider, Icon, IconTile, Text } from "@/components/ui";
import { fonts, lineHeightFor } from "@/config/theme";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useTabletScale } from "@/hooks";
import { getAssetUrl } from "@/utils/asset-url";
import { getSignDescription } from "@/utils/traffic-sign-utils";
import type { TrafficSign, TrafficSignAsset, TrafficSignViewMode } from "@/types/traffic-signs";

interface SignCardProps {
  sign: TrafficSign;
  /** 0-based position within the category (for the fallback name). */
  index: number;
  /** Content language code (am/om/ti/en). */
  language: string;
  mode: TrafficSignViewMode;
  onImagePress: (asset: TrafficSignAsset) => void;
}

const SYSTEM_FONTS = [fonts.regular, fonts.bold];

/** The sign image on a muted panel, its name and the HTML explanation. */
export const SignCard = memo(function SignCard({ sign, index, language, mode, onImagePress }: SignCardProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const { width } = useWindowDimensions();
  const { scaledFontSize } = useTabletScale();

  const imageUrl = getAssetUrl(sign.signAsset?.url);
  const name = sign.translations?.[language]?.name || t("trafficSigns.detail.signNumber", { number: index + 1 });
  const descriptionHtml = getSignDescription(sign, language);
  const contentWidth = Math.min(width, 680) - 40 - 32;
  const imageSize = Math.min(mode === "immersive" ? 300 : 200, contentWidth);

  const bodySize = scaledFontSize(17);
  const baseStyle = useMemo(
    () => ({ color: colors.text, fontFamily: fonts.regular, fontSize: bodySize, lineHeight: lineHeightFor(bodySize) }),
    [colors.text, bodySize],
  );
  const tagsStyles = useMemo(
    () => ({
      p: { marginTop: 0, marginBottom: 8 },
      b: { fontFamily: fonts.bold },
      strong: { fontFamily: fonts.bold },
    }),
    [],
  );

  return (
    <Card padding="none" className="overflow-hidden">
      <View className="items-center bg-surface-muted px-4 py-6 dark:bg-surface-muted-dark">
        {imageUrl ? (
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={t("trafficSigns.detail.enlarge")}
            onPress={() => onImagePress(sign.signAsset)}
            className="active:opacity-80"
          >
            <Image source={{ uri: imageUrl }} style={{ width: imageSize, height: imageSize }} resizeMode="contain" />
            <View className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full bg-surface dark:bg-surface-dark">
              <Icon icon={Maximize2} size={16} tone="muted" />
            </View>
          </Pressable>
        ) : (
          <View className="items-center justify-center" style={{ width: imageSize, height: imageSize }}>
            <IconTile icon={Signpost} tone="accent" size={72} />
          </View>
        )}
      </View>

      <View className="p-5">
        <Text variant="h2" accessibilityRole="header">
          {name}
        </Text>
        {descriptionHtml ? (
          <>
            <Divider className="my-4" />
            <Text variant="label" tone="muted" className="mb-2">
              {t("trafficSigns.detail.explanation")}
            </Text>
            <RenderHtml
              contentWidth={contentWidth}
              source={{ html: descriptionHtml }}
              baseStyle={baseStyle}
              tagsStyles={tagsStyles}
              systemFonts={SYSTEM_FONTS}
            />
          </>
        ) : null}
      </View>
    </Card>
  );
});
