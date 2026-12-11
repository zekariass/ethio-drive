import { Fragment, memo, useMemo } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { Info, StickyNote } from "lucide-react-native";
import { Text } from "@/components/ui";
import { fonts, lineHeightFor } from "@/config/theme";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { MediaImage } from "@/components/media/MediaImage";
import { parseMarkdown, type Align, type Block, type Inline } from "./parse";

export interface MarkdownViewProps {
  /** Markdown in the restricted dialect (CONTRACT §2.1). */
  source?: string;
  /** Pre-parsed blocks (e.g. the locked-section teaser). */
  blocks?: Block[];
  /** Reader font-size multiplier (1 = 16 px body). */
  fontScale?: number;
  /** Tighter spacing and 15 px body, for explanations inside cards. */
  compact?: boolean;
  /** Text colour role for body text. */
  tone?: "default" | "muted";
}

interface Ctx {
  base: number;
  color: string;
  muted: string;
  primary: string;
  compact: boolean;
}

function spanStyle(ctx: Ctx, size: number, i: Extract<Inline, { type: "text" }> | null, weightFont?: string) {
  const bold = !!i?.bold;
  return {
    fontSize: size,
    lineHeight: lineHeightFor(size),
    fontFamily: weightFont ?? (bold ? fonts.bold : fonts.regular),
    fontStyle: i?.italic ? ("italic" as const) : ("normal" as const),
  };
}

/** Inline runs inside one Text. Images inside paragraphs render as small inline thumbnails. */
function Inlines({ items, ctx, size, font }: { items: Inline[]; ctx: Ctx; size: number; font?: string }) {
  return (
    <>
      {items.map((it, k) => {
        if (it.type === "br") return <Text key={k}>{"\n"}</Text>;
        if (it.type === "image") return null; // rendered by the caller as a block
        return (
          <Text key={k} tone="inherit" style={spanStyle(ctx, size, it, font)}>
            {it.text}
          </Text>
        );
      })}
    </>
  );
}

function hasImage(items: Inline[]) {
  return items.some((i) => i.type === "image");
}

function InlineImages({ items, size }: { items: Inline[]; size?: number }) {
  const imgs = items.filter((i): i is Extract<Inline, { type: "image" }> => i.type === "image");
  if (!imgs.length) return null;
  return (
    <View className="flex-row flex-wrap gap-2">
      {imgs.map((im, k) => (
        <MediaImage key={k} mediaKey={im.src} alt={im.alt} size={size ?? 72} />
      ))}
    </View>
  );
}

function Cell({ items, ctx, align, header }: { items: Inline[]; ctx: Ctx; align: Align; header?: boolean }) {
  const size = Math.round(ctx.base * 0.9);
  const textOnly = items.filter((i) => i.type !== "image");
  const justify = align === "center" ? "items-center" : align === "right" ? "items-end" : "items-start";
  return (
    <View className={`gap-1.5 ${justify}`}>
      {hasImage(items) ? <InlineImages items={items} size={72} /> : null}
      {textOnly.length ? (
        <Text
          style={{ color: header ? ctx.color : ctx.color, textAlign: align }}
          className="text-base"
          tone="inherit"
        >
          <Inlines items={textOnly} ctx={ctx} size={size} font={header ? fonts.semibold : undefined} />
        </Text>
      ) : null}
    </View>
  );
}

function TableBlock({ block, ctx }: { block: Extract<Block, { type: "table" }>; ctx: Ctx }) {
  const { colors } = useResolvedTheme();
  const cols = block.header.length;
  // Image columns get room for the picture (72 px + the cell's 24 px padding). A narrow column is only for
  // short numeric text (row numbers) and must hold at least one digit, so image-only columns never match it.
  // Text columns share what is left of the screen width, so a typical 3-column table fits without sideways
  // scrolling; below 150 px a column stops shrinking and the table scrolls horizontally instead.
  const { width: screenWidth } = useWindowDimensions();
  const available = Math.min(screenWidth - 40, 640);
  const cellText = (cell: Inline[]) => cell.map((i) => (i.type === "text" ? i.text : "")).join("");
  const kind = (c: number): "image" | "number" | "text" => {
    if (block.rows.some((r) => hasImage(r[c]))) return "image";
    const headerText = cellText(block.header[c]);
    const isNumber = block.rows.length > 0 && block.rows.every((r) => /^\s*\d[\d.]*\s*$/.test(cellText(r[c])));
    return isNumber && headerText.length <= 6 ? "number" : "text";
  };
  const kinds = block.header.map((_, c) => kind(c));
  const fixedWidth = (k: "image" | "number" | "text") => (k === "image" ? 104 : k === "number" ? 64 : 0);
  const fixedTotal = kinds.reduce((sum, k) => sum + fixedWidth(k), 0);
  const textCols = kinds.filter((k) => k === "text").length;
  const textWidth = textCols > 0 ? Math.max(150, Math.floor((available - fixedTotal) / textCols) - 2) : 0;
  const widthFor = (c: number) => (kinds[c] === "text" ? textWidth : fixedWidth(kinds[c]));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator bounces={false} className="-mx-1" contentContainerStyle={{ paddingHorizontal: 4 }}>
      <View className="overflow-hidden rounded-control border border-line dark:border-line-dark">
        <View className="flex-row bg-surface-muted dark:bg-surface-muted-dark">
          {block.header.map((h, c) => (
            <View
              key={c}
              style={{ width: widthFor(c), borderRightWidth: c < cols - 1 ? 1 : 0, borderColor: colors.border }}
              className="px-3 py-2.5"
            >
              <Cell items={h} ctx={ctx} align={block.align[c] ?? "left"} header />
            </View>
          ))}
        </View>
        {block.rows.map((row, r) => (
          <View
            key={r}
            className={r % 2 ? "flex-row bg-canvas dark:bg-canvas-dark" : "flex-row bg-surface dark:bg-surface-dark"}
            style={{ borderTopWidth: 1, borderColor: colors.border }}
          >
            {row.map((cell, c) => (
              <View
                key={c}
                style={{ width: widthFor(c), borderRightWidth: c < cols - 1 ? 1 : 0, borderColor: colors.border }}
                className="justify-center px-3 py-2.5"
              >
                <Cell items={cell} ctx={ctx} align={block.align[c] ?? "left"} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function BlockView({ block, ctx }: { block: Block; ctx: Ctx }) {
  const { colors } = useResolvedTheme();
  switch (block.type) {
    case "heading": {
      const size = Math.round(ctx.base * (block.level === 2 ? 1.375 : block.level === 3 ? 1.125 : 1));
      return (
        <Text accessibilityRole="header" tone="inherit" style={{ color: ctx.color }} className={ctx.compact ? "mt-1" : "mt-3"}>
          <Inlines items={block.inlines} ctx={ctx} size={size} font={block.level === 2 ? fonts.bold : fonts.semibold} />
        </Text>
      );
    }
    case "paragraph":
      return (
        <View className="gap-2">
          <Text tone="inherit" style={{ color: ctx.color }}>
            <Inlines items={block.inlines} ctx={ctx} size={ctx.base} />
          </Text>
          {hasImage(block.inlines) ? <InlineImages items={block.inlines} size={96} /> : null}
        </View>
      );
    case "list":
      return (
        <View className="gap-1.5">
          {block.items.map((item, k) => (
            <View key={k} className="flex-row">
              <Text tone="inherit" style={{ ...spanStyle(ctx, ctx.base, null, fonts.semibold), color: ctx.primary, minWidth: 22 }}>
                {block.ordered ? `${block.start + k}.` : "•"}
              </Text>
              <View className="flex-1 gap-1.5">
                <Text tone="inherit" style={{ color: ctx.color }}>
                  <Inlines items={item} ctx={ctx} size={ctx.base} />
                </Text>
                {hasImage(item) ? <InlineImages items={item} /> : null}
              </View>
            </View>
          ))}
        </View>
      );
    case "table":
      return <TableBlock block={block} ctx={ctx} />;
    case "image":
      return (
        <View className="items-center">
          <View style={{ width: "100%", maxWidth: 420 }}>
            <MediaImage mediaKey={block.src} alt={block.alt} />
          </View>
          {block.alt ? (
            <Text variant="caption" tone="muted" align="center" className="mt-1.5">
              {block.alt}
            </Text>
          ) : null}
        </View>
      );
    case "note": {
      const callout = !!block.label;
      const Glyph = callout ? Info : StickyNote;
      return (
        <View
          className={
            callout
              ? "flex-row gap-3 rounded-card border border-primary/20 bg-primary-tint p-4 dark:border-primary-dark/30 dark:bg-primary-tint-dark"
              : "flex-row gap-3 rounded-card border-l-4 border-line bg-surface-muted p-4 dark:border-line-dark dark:bg-surface-muted-dark"
          }
        >
          <Glyph size={20} color={callout ? colors.primary : colors.textSecondary} strokeWidth={2.2} />
          <View className="flex-1 gap-2">
            {block.label ? (
              <Text variant="label" tone={callout ? "primary" : "muted"}>
                {block.label}
              </Text>
            ) : null}
            {block.blocks.map((b, k) => (
              <BlockView key={k} block={b} ctx={{ ...ctx, base: Math.round(ctx.base * 0.95) }} />
            ))}
          </View>
        </View>
      );
    }
    case "divider":
      return <View className="my-1 h-px bg-line dark:bg-line-dark" />;
    default:
      return null;
  }
}

/**
 * Renders the restricted Markdown dialect on the M-1 Text kit, with Ge'ez
 * line height (1.6×), horizontally scrolling tables, offline media with
 * full-screen zoom, and callouts.
 */
export const MarkdownView = memo(function MarkdownView({
  source,
  blocks,
  fontScale = 1,
  compact = false,
  tone = "default",
}: MarkdownViewProps) {
  const { colors } = useResolvedTheme();
  const parsed = useMemo(() => blocks ?? parseMarkdown(source ?? ""), [blocks, source]);
  const ctx: Ctx = {
    base: Math.round((compact ? 15 : 16) * fontScale),
    color: tone === "muted" ? colors.textSecondary : colors.text,
    muted: colors.textSecondary,
    primary: colors.primary,
    compact,
  };
  return (
    <View className={compact ? "gap-2.5" : "gap-4"}>
      {parsed.map((b, k) => (
        <Fragment key={k}>
          <BlockView block={b} ctx={ctx} />
        </Fragment>
      ))}
    </View>
  );
});

export { parseMarkdown, firstParagraph } from "./parse";
export type { Block, Inline } from "./parse";
