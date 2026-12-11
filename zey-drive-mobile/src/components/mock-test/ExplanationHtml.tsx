import { useMemo, type ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import {
  RenderHTMLConfigProvider,
  RenderHTMLSource,
  TRenderEngineProvider,
  defaultSystemFonts,
} from "react-native-render-html";
import { fontSize, fonts, lineHeightFor } from "@/config/theme";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

const SYSTEM_FONTS = [...defaultSystemFonts, fonts.regular, fonts.medium, fonts.semibold, fonts.bold];

/**
 * One shared HTML engine for a whole list of explanations (much cheaper than a
 * <RenderHTML/> per item on low-end Android). Wrap the list with this once.
 */
export function ExplanationHtmlProvider({ children }: { children: ReactNode }) {
  const { colors } = useResolvedTheme();
  const baseStyle = useMemo(
    () => ({
      color: colors.textSecondary,
      fontFamily: fonts.regular,
      fontSize: fontSize.sm,
      lineHeight: lineHeightFor(fontSize.sm),
    }),
    [colors.textSecondary],
  );
  const tagsStyles = useMemo(
    () => ({
      p: { marginTop: 2, marginBottom: 2 },
      b: { fontFamily: fonts.bold, fontWeight: "normal" as const },
      strong: { fontFamily: fonts.bold, fontWeight: "normal" as const },
      a: { color: colors.primary },
    }),
    [colors.primary],
  );

  return (
    <TRenderEngineProvider baseStyle={baseStyle} tagsStyles={tagsStyles} systemFonts={SYSTEM_FONTS}>
      <RenderHTMLConfigProvider>{children}</RenderHTMLConfigProvider>
    </TRenderEngineProvider>
  );
}

/** Renders one explanation's HTML. Must sit inside <ExplanationHtmlProvider>. */
export function ExplanationHtml({ html, horizontalInset = 96 }: { html: string; horizontalInset?: number }) {
  const { width } = useWindowDimensions();
  const source = useMemo(() => ({ html }), [html]);
  return <RenderHTMLSource contentWidth={Math.max(120, width - horizontalInset)} source={source} />;
}
