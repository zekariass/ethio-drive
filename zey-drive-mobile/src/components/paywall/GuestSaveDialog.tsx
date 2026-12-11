import { useTranslation } from "react-i18next";
import { ShieldCheck, UserPlus } from "lucide-react-native";
import { Button, Dialog, IconTile } from "@/components/ui";

export interface GuestSaveDialogProps {
  visible: boolean;
  /** Go to account creation / sign-in. */
  onCreateAccount: () => void;
  /** Pay now as a guest. */
  onContinueAsGuest: () => void;
  onCancel: () => void;
}

/** "Save your subscription" prompt shown to guests before they pay. */
export function GuestSaveDialog({ visible, onCreateAccount, onContinueAsGuest, onCancel }: GuestSaveDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      visible={visible}
      onClose={onCancel}
      icon={<IconTile icon={ShieldCheck} size={56} />}
      title={t("subscriptions.saveYourSubscriptionTitle")}
      message={t("subscriptions.saveYourSubscriptionMessage")}
      actions={
        <>
          <Button title={t("subscriptions.createAccountOrLogin")} icon={UserPlus} onPress={onCreateAccount} />
          <Button title={t("subscriptions.continueAsGuest")} variant="secondary" onPress={onContinueAsGuest} />
          <Button title={t("subscriptions.cancel")} variant="ghost" onPress={onCancel} />
        </>
      }
    />
  );
}
