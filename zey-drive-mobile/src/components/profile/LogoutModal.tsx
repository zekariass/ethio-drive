import { useTranslation } from "react-i18next";
import { LogOut } from "lucide-react-native";
import { Button, Dialog, IconTile } from "@/components/ui";

interface LogoutModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Sign-out confirmation. */
export function LogoutModal({ visible, onCancel, onConfirm }: LogoutModalProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      visible={visible}
      onClose={onCancel}
      icon={<IconTile icon={LogOut} tone="danger" size={52} />}
      title={t("profile.logout.confirmTitle")}
      message={t("profile.logout.confirmBody")}
      actions={
        <>
          <Button variant="danger" title={t("profile.logout.signOut")} onPress={onConfirm} />
          <Button variant="ghost" title={t("profile.logout.cancel")} onPress={onCancel} />
        </>
      }
    />
  );
}
