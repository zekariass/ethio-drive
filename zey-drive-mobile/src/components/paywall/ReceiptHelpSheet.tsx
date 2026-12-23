import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { MessageSquareText, ReceiptText, type LucideIcon } from "lucide-react-native";
import { Button, Sheet, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface ReceiptHelpSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Amount as it appears on a receipt, e.g. "150.00". */
  amountText?: string;
}

/**
 * "Where is the transaction number?": one Telebirr SMS and one bank receipt, with the
 * number to type marked. The samples are illustrations (made-up numbers, shortened wording);
 * real messages differ by bank, which the note says.
 */
export function ReceiptHelpSheet({ visible, onClose, amountText = "150.00" }: ReceiptHelpSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("paywall.receiptHelp.title")}
      subtitle={t("paywall.receiptHelp.intro")}
      footer={<Button title={t("paywall.receiptHelp.ok")} onPress={onClose} fullWidth />}
    >
      <View className="gap-3 px-5 pb-2">
        <Sample
          icon={MessageSquareText}
          title={t("paywall.receiptHelp.telebirr")}
          before={`… you have transferred ETB ${amountText} to ZEY DRIVE on 23/12/2026. Your transaction number is`}
          number="DLN4XK2Q7P"
        />
        <Sample
          icon={ReceiptText}
          title={t("paywall.receiptHelp.bank")}
          before={`Amount: ${amountText} ETB · Transaction Reference:`}
          number="FT25357ABC12"
        />
        <Text variant="caption" tone="muted">
          {t("paywall.receiptHelp.note")}
        </Text>
      </View>
    </Sheet>
  );
}

function Sample({ icon: Glyph, title, before, number }: { icon: LucideIcon; title: string; before: string; number: string }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  return (
    <View className="gap-2 rounded-card bg-surface-muted p-3 dark:bg-surface-muted-dark">
      <View className="flex-row items-center gap-1.5">
        <Glyph size={16} color={colors.textSecondary} strokeWidth={2} />
        <Text variant="captionStrong" tone="muted" className="flex-1">
          {`${title} · ${t("paywall.receiptHelp.example")}`}
        </Text>
      </View>
      <Text variant="callout">{before}</Text>
      <View
        className="self-start rounded-md border-2 border-accent bg-accent-tint px-2 py-0.5 dark:bg-accent-tint-dark"
        accessibilityLabel={t("paywall.receiptHelp.marked", { number })}
      >
        <Text variant="bodyStrong">{number}</Text>
      </View>
    </View>
  );
}
