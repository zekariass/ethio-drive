import { memo, useMemo } from "react";
import { useWindowDimensions } from "react-native";
import RenderHTML, { type MixedStyleRecord } from "react-native-render-html";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { fonts } from "@/config/theme";

export interface PaymentInstructionsProps {
  /** Admin-authored HTML (bank account, steps). */
  html: string;
  /** Horizontal space taken around the HTML (screen + card padding). */
  horizontalInset?: number;
}

const SYSTEM_FONTS = [fonts.regular, fonts.bold];

/** Renders the manual-transfer instructions in the app font and theme colours. */
export const PaymentInstructions = memo(function PaymentInstructions({
  html,
  horizontalInset = 80,
}: PaymentInstructionsProps) {
  const { width } = useWindowDimensions();
  const { colors } = useResolvedTheme();

  const tagsStyles = useMemo<MixedStyleRecord>(
    () => ({
      h2: { fontFamily: fonts.bold, fontSize: 18, marginTop: 0, marginBottom: 12, color: colors.text },
      h3: { fontFamily: fonts.bold, fontSize: 16, marginTop: 14, marginBottom: 8, color: colors.text },
      p: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, marginTop: 0, marginBottom: 4, color: colors.text },
      div: { marginBottom: 14, color: colors.text },
      li: { fontSize: 15, lineHeight: 24, color: colors.text },
      a: { color: colors.primary },
      strong: { fontFamily: fonts.bold, color: colors.text },
      b: { fontFamily: fonts.bold, color: colors.text },
    }),
    [colors],
  );

  const baseStyle = useMemo(
    () => ({ fontFamily: fonts.regular, fontSize: 15, lineHeight: 24, color: colors.text }),
    [colors],
  );
  const source = useMemo(() => ({ html }), [html]);

  return (
    <RenderHTML
      contentWidth={width - horizontalInset}
      source={source}
      tagsStyles={tagsStyles}
      baseStyle={baseStyle}
      systemFonts={SYSTEM_FONTS}
    />
  );
});
