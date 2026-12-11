import { View } from "react-native";
import { Info } from "lucide-react-native";
import { Divider, Icon, Text, type TextProps } from "@/components/ui";
import { useTabletScale } from "@/hooks";
import type { ContentBlock } from "@/types/reading-material";
import { ImagePlaceholder } from "./ImagePlaceholder";
import { ReaderTable } from "./ReaderTable";
import { READER_DEFAULT_FONT_STEP, READER_FONT_STEPS, readerFontSizes } from "./readerTypography";

interface ContentBlockRendererProps {
  block: ContentBlock;
  /** Reader font-size multiplier from the A−/A+ control (default 1). */
  fontScale?: number;
}

const BOLD_PATTERN = /\*\*(.+?)\*\*/g;
/** Notes authored as `IMAGE: ch01_sec03_img01.webp` are image slots, not callouts. */
const IMAGE_NOTE = /^IMAGE:\s*(\S+?)(\.\w+)?\s*$/i;
/** Markdown-style quote (`> **ማስታወሻ:** …`) inside a paragraph → callout. */
const QUOTE_PREFIX = /^>\s?/;

/** Text that understands `**bold**` spans. */
function RichText({ text, fontSize, ...rest }: { text: string; fontSize: number } & TextProps) {
  const parts = text.split(BOLD_PATTERN);
  return (
    <Text style={{ fontSize }} {...rest}>
      {parts.length === 1
        ? text
        : parts.map((part, i) =>
            i % 2 === 1 ? (
              <Text key={i} weight="bold" style={{ fontSize }}>
                {part}
              </Text>
            ) : (
              part
            ),
          )}
    </Text>
  );
}

function Callout({ text, fontSize }: { text: string; fontSize: number }) {
  return (
    <View className="mb-5 flex-row gap-3 rounded-card border border-accent/30 bg-accent-tint p-4 dark:border-accent-dark/30 dark:bg-accent-tint-dark">
      <View className="pt-0.5">
        <Icon icon={Info} size={20} tone="accent" />
      </View>
      <RichText text={text} fontSize={fontSize} className="flex-1" />
    </View>
  );
}

function ListBlock({ items, ordered, fontSize }: { items: string[]; ordered: boolean; fontSize: number }) {
  return (
    <View className="mb-5 gap-2.5">
      {items.map((item, i) => (
        <View key={i} className="flex-row">
          <Text tone="primary" weight="bold" className="w-7" style={{ fontSize }}>
            {ordered ? `${i + 1}.` : "•"}
          </Text>
          <RichText text={item} fontSize={fontSize} className="flex-1" />
        </View>
      ))}
    </View>
  );
}

/**
 * Renders a single ebook content block (paragraph, list, table, image, note, …).
 *
 * All block rendering lives here so new block types are a one-file change and
 * the reader screen stays focused on navigation and progress.
 */
export function ContentBlockRenderer({
  block,
  fontScale = READER_FONT_STEPS[READER_DEFAULT_FONT_STEP],
}: ContentBlockRendererProps) {
  const { fontScale: tabletScale } = useTabletScale();
  const size = readerFontSizes(tabletScale, fontScale);

  switch (block.type) {
    case "paragraph":
      if (QUOTE_PREFIX.test(block.text)) {
        return <Callout text={block.text.replace(QUOTE_PREFIX, "")} fontSize={size.note} />;
      }
      return <RichText text={block.text} fontSize={size.body} className="mb-5" />;

    case "heading":
      return (
        <Text accessibilityRole="header" weight="bold" className="mb-3 mt-4" style={{ fontSize: size.heading }}>
          {block.text}
        </Text>
      );

    case "subheading":
      return (
        <Text accessibilityRole="header" weight="bold" className="mb-2 mt-3" style={{ fontSize: size.subheading }}>
          {block.text}
        </Text>
      );

    case "bullets":
      return <ListBlock items={block.items} ordered={false} fontSize={size.body} />;

    case "numbered":
      return <ListBlock items={block.items} ordered fontSize={size.body} />;

    case "note": {
      const image = IMAGE_NOTE.exec(block.text.trim());
      if (image) return <ImagePlaceholder pattern={image[1]} captionSize={size.caption} />;
      return <Callout text={block.text.replace(QUOTE_PREFIX, "")} fontSize={size.note} />;
    }

    case "divider":
      return <Divider className="my-5" />;

    case "image":
      return <ImagePlaceholder pattern={block.pattern} caption={block.caption} captionSize={size.caption} />;

    case "table":
      return <ReaderTable headers={block.headers} rows={block.rows} fontSize={size.table} />;

    default:
      return null;
  }
}
