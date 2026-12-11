import { useTranslation } from "react-i18next";
import { RotateCcw, UserX } from "lucide-react-native";
import { Button, Dialog, IconTile, Text } from "@/components/ui";

interface DeleteAccountModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  isDeleting?: boolean;
  /** Guests "refresh" their data instead of deleting an account. */
  isGuest?: boolean;
}

/** Destructive confirmation for account deletion / guest data refresh. */
export function DeleteAccountModal({ visible, onCancel, onConfirm, isDeleting, isGuest }: DeleteAccountModalProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      visible={visible}
      onClose={onCancel}
      icon={<IconTile icon={isGuest ? RotateCcw : UserX} tone="danger" size={52} />}
      title={isGuest ? t("profile.deleteAccount.confirmTitleGuest") : t("profile.deleteAccount.confirmTitle")}
      message={isGuest ? t("profile.deleteAccount.confirmBodyGuest") : t("profile.deleteAccount.confirmBody")}
      actions={
        <>
          <Button
            variant="danger"
            loading={isDeleting}
            title={isGuest ? t("profile.deleteAccount.deleteGuest") : t("profile.deleteAccount.delete")}
            onPress={onConfirm}
          />
          <Button variant="ghost" title={t("profile.deleteAccount.cancel")} onPress={onCancel} disabled={isDeleting} />
        </>
      }
    >
      <Text variant="callout" tone="muted" align="center" className="mt-2">
        {isGuest ? t("profile.deleteAccount.confirmBody2Guest") : t("profile.deleteAccount.confirmBody2")}
      </Text>
    </Dialog>
  );
}
