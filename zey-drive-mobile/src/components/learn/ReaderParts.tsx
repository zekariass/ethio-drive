import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, ListChecks, Lock, Minus, Plus } from "lucide-react-native";
import { Badge, Card, IconTile, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { FONT_SCALES } from "./queries";

/** A− / A+ reader font-size control. */
export function FontSizeControl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const idx = FONT_SCALES.findIndex((s) => Math.abs(s - value) < 0.01);
  const i = idx === -1 ? 1 : idx;
  const btn = (dir: -1 | 1) => {
    const disabled = dir < 0 ? i <= 0 : i >= FONT_SCALES.length - 1;
    const Glyph = dir < 0 ? Minus : Plus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? t("learnOffline.fontSmaller") : t("learnOffline.fontLarger")}
        disabled={disabled}
        onPress={() => onChange(FONT_SCALES[i + dir])}
        hitSlop={6}
        className={cn(
          "h-11 w-14 flex-row items-center justify-center gap-0.5 rounded-control active:bg-surface-muted dark:active:bg-surface-muted-dark",
          disabled && "opacity-40",
        )}
      >
        <Text style={{ fontSize: dir < 0 ? 14 : 20, lineHeight: 26 }} weight="semibold">
          {t("learnOffline.fontGlyph")}
        </Text>
        <Glyph size={12} color={colors.text} strokeWidth={2.6} />
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center justify-between rounded-card border border-line bg-surface px-2 py-1 dark:border-line-dark dark:bg-surface-dark">
      {btn(-1)}
      <View className="flex-row items-center gap-1.5">
        {FONT_SCALES.map((s, k) => (
          <View
            key={s}
            className={k === i ? "h-2 w-2 rounded-full bg-primary dark:bg-primary-dark" : "h-1.5 w-1.5 rounded-full bg-line dark:bg-line-dark"}
          />
        ))}
      </View>
      {btn(1)}
    </View>
  );
}

/** "Practice this section" call to action under a section. */
export function PracticeSectionCard({
  count,
  locked,
  busy,
  onPress,
}: {
  count: number;
  locked: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card variant="tonal" onPress={busy ? undefined : onPress} accessibilityLabel={t("learnOffline.practiceSection")}>
      <View className="flex-row items-center gap-3">
        <IconTile icon={ListChecks} tone="primary" size={44} />
        <View className="flex-1">
          <Text variant="bodyStrong">{t("learnOffline.practiceSection")}</Text>
          <Text variant="caption" tone="muted">
            {t("learnOffline.practiceSectionCount", { count })}
          </Text>
        </View>
        {locked ? <Badge label={t("learnOffline.premium")} tone="accent" icon={Lock} /> : null}
      </View>
    </Card>
  );
}

/** Anything the pager can show: a section (with its lesson number) or a sign. */
export interface PagerItem {
  lesson?: number;
  title: string;
}

/** Previous / next bar (sections in the reader, signs in sign detail). */
export function SectionPager({
  prev,
  next,
  onPrev,
  onNext,
}: {
  prev: PagerItem | null;
  next: PagerItem | null;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const label = (s: PagerItem) => (s.lesson ? `${s.lesson}. ${s.title}` : s.title);
  const cell = (s: PagerItem | null, dir: "prev" | "next") => {
    const Glyph = dir === "prev" ? ChevronLeft : ChevronRight;
    return (
      <Pressable
        disabled={!s}
        onPress={dir === "prev" ? onPrev : onNext}
        accessibilityRole="button"
        accessibilityLabel={s ? `${dir === "prev" ? t("learnOffline.previous") : t("learnOffline.next")}: ${label(s)}` : undefined}
        className={cn(
          "min-h-touch flex-1 flex-row items-center gap-2 rounded-control px-3 py-2 active:bg-surface-muted dark:active:bg-surface-muted-dark",
          dir === "next" && "justify-end",
          !s && "opacity-0",
        )}
      >
        {dir === "prev" ? <Glyph size={20} color={colors.primary} /> : null}
        <View className={cn("flex-1", dir === "next" && "items-end")}>
          <Text variant="caption" tone="muted">
            {dir === "prev" ? t("learnOffline.previous") : t("learnOffline.next")}
          </Text>
          <Text variant="label" numberOfLines={1} align={dir === "next" ? "right" : "left"}>
            {s ? label(s) : ""}
          </Text>
        </View>
        {dir === "next" ? <Glyph size={20} color={colors.primary} /> : null}
      </Pressable>
    );
  };
  return (
    <View className="flex-row gap-2">
      {cell(prev, "prev")}
      {cell(next, "next")}
    </View>
  );
}
