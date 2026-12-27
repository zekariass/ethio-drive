import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, Lightbulb } from "lucide-react-native";
import { Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { RECEIPT_EXAMPLES as EX } from "./receiptReference";

/** Amber box for the instructions a learner must not miss. */
export function Callout({ title, children }: { title?: string; children: ReactNode }) {
  const { colors } = useResolvedTheme();
  return (
    <View className="gap-2 rounded-control border-2 border-accent bg-accent-tint p-3 dark:border-accent-dark dark:bg-accent-tint-dark">
      {title ? (
        <View className="flex-row items-center gap-2">
          <Lightbulb size={20} color={colors.accentText} strokeWidth={2.2} />
          <Text variant="bodyStrong" className="flex-1">
            {title}
          </Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** The part to type, marked like a highlighter pen (same yellow in light and dark mode). */
function Mark({ children }: { children: string }) {
  return (
    <Text variant="bodyStrong" style={{ backgroundColor: "#FDE047", color: "#1F2937" }}>
      {children}
    </Text>
  );
}

function Line({ text, children }: { text: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      <Text variant="callout">{text}</Text>
      <Text variant="body">{children}</Text>
    </View>
  );
}

function Fold({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const { colors } = useResolvedTheme();
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View className="rounded-control border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        className="min-h-[48px] flex-row items-center gap-2 px-3 py-2"
      >
        <Text variant="label" className="flex-1">
          {title}
        </Text>
        <Chevron size={20} color={colors.textSecondary} />
      </Pressable>
      {open ? <View className="gap-3 px-3 pb-3">{children}</View> : null}
    </View>
  );
}

/**
 * "What to enter": which number to copy from the receipt, with the part to type highlighted.
 * CBE has two receipt formats, one fold each; the newer one starts open.
 */
export function ReceiptGuide({ rail }: { rail?: string | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<"new" | "old" | null>("new");
  const toggle = (key: "new" | "old") => setOpen((o) => (o === key ? null : key));

  if (rail === "CBE") {
    return (
      <Callout title={t("paywall.receiptGuide.cbeTitle")}>
        <Fold title={t("paywall.receiptGuide.newTitle")} open={open === "new"} onToggle={() => toggle("new")}>
          <Line text={t("paywall.receiptGuide.newLink")}>
            <Mark>{EX.cbeLink}</Mark>
          </Line>
          <Line text={t("paywall.receiptGuide.newCode")}>
            <Mark>{EX.cbeCode}</Mark>
          </Line>
        </Fold>
        <Fold title={t("paywall.receiptGuide.oldTitle")} open={open === "old"} onToggle={() => toggle("old")}>
          <Line text={`1. ${t("paywall.receiptGuide.oldFt")}`}>
            <Mark>{EX.cbeFt}</Mark>
          </Line>
          <Line text={`2. ${t("paywall.receiptGuide.oldDigits")}`}>
            {EX.account.slice(0, -8)}
            <Mark>{EX.account.slice(-8)}</Mark>
          </Line>
          <Text variant="caption" tone="muted">
            {t("paywall.receiptGuide.oldNote")}
          </Text>
        </Fold>
      </Callout>
    );
  }
  if (rail === "TELEBIRR") {
    return (
      <Callout title={t("paywall.receiptGuide.title")}>
        <Line text={t("paywall.receiptGuide.telebirr")}>
          <Mark>{EX.telebirr}</Mark>
        </Line>
      </Callout>
    );
  }
  return (
    <Callout title={t("paywall.receiptGuide.title")}>
      <Text variant="callout">{t("paywall.verify.formHint")}</Text>
    </Callout>
  );
}
