import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen } from "lucide-react-native";
import { Icon, Sheet, Text, cn } from "@/components/ui";
import type { Book } from "@/types/reading-material";

interface TableOfContentsProps {
  book: Book;
  /** Index of the currently visible section. */
  currentIndex: number;
  visible: boolean;
  onClose: () => void;
  onSelect: (index: number) => void;
}

/**
 * Table of contents in a bottom sheet.
 *
 * Renders `tocGroups` (group labels + tappable sections) when present,
 * otherwise a flat list. The current section is highlighted.
 */
export function TableOfContents({ book, currentIndex, visible, onClose, onSelect }: TableOfContentsProps) {
  const { t } = useTranslation();
  const indexById = useMemo(() => new Map(book.sections.map((s, i) => [s.id, i])), [book]);

  const handleSelect = (index: number) => {
    onSelect(index);
    onClose();
  };

  const renderRow = (index: number) => {
    const section = book.sections[index];
    const current = index === currentIndex;
    return (
      <Pressable
        key={section.id}
        accessibilityRole="button"
        accessibilityState={{ selected: current }}
        accessibilityLabel={`${section.number} ${section.title}`}
        onPress={() => handleSelect(index)}
        className={cn(
          "min-h-[52px] flex-row items-center gap-3 rounded-control px-3 py-2.5",
          current
            ? "bg-primary-tint dark:bg-primary-tint-dark"
            : "active:bg-surface-muted dark:active:bg-surface-muted-dark",
        )}
      >
        <Text variant="label" tone={current ? "primary" : "muted"} className="min-w-[44px]">
          {section.number}
        </Text>
        <Text
          variant={current ? "bodyStrong" : "body"}
          tone={current ? "primary" : "default"}
          numberOfLines={2}
          className="flex-1"
        >
          {section.title}
        </Text>
        {current ? <Icon icon={BookOpen} size={18} tone="primary" /> : null}
      </Pressable>
    );
  };

  const groups = book.tocGroups ?? [];

  return (
    <Sheet visible={visible} onClose={onClose} title={t("readingMaterial.contents")} subtitle={book.title}>
      {groups.length > 0
        ? groups.map((group) => (
            <View key={group.label} className="mb-2">
              <Text variant="label" tone="muted" className="mb-1 mt-3 px-3">
                {group.label}
              </Text>
              {group.sectionIds
                .map((id) => indexById.get(id))
                .filter((i): i is number => typeof i === "number")
                .map(renderRow)}
            </View>
          ))
        : book.sections.map((_, index) => renderRow(index))}
    </Sheet>
  );
}
