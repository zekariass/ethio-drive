import { useTranslation } from "react-i18next";
import { UserX } from "lucide-react-native";
import { Button, Dialog, IconTile, Text } from "@/components/ui";

interface DeleteAccountModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  isDeleting?: boolean;
}

/** Destructive confirmation for account deletion. */
export function DeleteAccountModal({ visible, onCancel, onConfirm, isDeleting }: DeleteAccountModalProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      visible={visible}
      onClose={onCancel}
      icon={<IconTile icon={UserX} tone="danger" size={52} />}
      title={t("profile.deleteAccount.confirmTitle")}
      message={t("profile.deleteAccount.confirmBody")}
      actions={
        <>
          <Button variant="danger" loading={isDeleting} title={t("profile.deleteAccount.delete")} onPress={onConfirm} />
          <Button variant="ghost" title={t("profile.deleteAccount.cancel")} onPress={onCancel} disabled={isDeleting} />
        </>
      }
    >
      <Text variant="callout" tone="muted" align="center" className="mt-2">
        {t("profile.deleteAccount.confirmBody2")}
      </Text>
    </Dialog>
  );
}
