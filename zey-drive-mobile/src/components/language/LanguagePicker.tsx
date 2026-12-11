import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check, Languages } from "lucide-react-native";
import { Sheet, Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useLanguageStore } from "@/store/language";
import { LANGUAGE_CODES, SUPPORTED_LANGUAGES, type SupportedLanguage } from "@/i18n";
import { haptics } from "@/utils/haptics";

/** The four languages as large tappable rows, each in its own script (no flags). */
export function LanguageOptions({ onSelected }: { onSelected?: (code: SupportedLanguage) => void }) {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const { colors } = useResolvedTheme();

  return (
    <View className="gap-2">
      {LANGUAGE_CODES.map((code) => {
        const selected = code === language;
        return (
          <Pressable
            key={code}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={SUPPORTED_LANGUAGES[code].nativeName}
            onPress={() => {
              haptics.selection();
              setLanguage(code);
              onSelected?.(code);
            }}
            className={cn(
              "min-h-[56px] flex-row items-center rounded-card border-2 px-4",
              selected
                ? "border-primary bg-primary-tint dark:border-primary-dark dark:bg-primary-tint-dark"
                : "border-line bg-surface dark:border-line-dark dark:bg-surface-dark active:bg-surface-muted dark:active:bg-surface-muted-dark",
            )}
          >
            <View className="flex-1">
              <Text variant="bodyStrong">{SUPPORTED_LANGUAGES[code].nativeName}</Text>
              {code !== "en" ? (
                <Text variant="caption" tone="muted">
                  {SUPPORTED_LANGUAGES[code].label}
                </Text>
              ) : null}
            </View>
            {selected ? <Check size={22} color={colors.primary} strokeWidth={2.6} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Bottom sheet with the language list. */
export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={t("language.title")} subtitle={t("language.subtitle")}>
      <LanguageOptions onSelected={onClose} />
    </Sheet>
  );
}

/**
 * Compact header button showing the current language; opens the sheet.
 *
 * @example <Header size="large" title="…" right={<LanguageButton />} />
 */
export function LanguageButton({ className }: { className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const language = useLanguageStore((s) => s.language);
  const { colors } = useResolvedTheme();

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("language.title")}
        onPress={() => setOpen(true)}
        hitSlop={6}
        className={cn(
          "min-h-[40px] flex-row items-center gap-1.5 rounded-full border border-line bg-surface px-3 dark:border-line-dark dark:bg-surface-dark active:opacity-80",
          className,
        )}
      >
        <Languages size={16} color={colors.primary} strokeWidth={2.2} />
        <Text variant="captionStrong">{SUPPORTED_LANGUAGES[language].nativeName}</Text>
      </Pressable>
      <LanguageSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
