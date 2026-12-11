import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { LifeBuoy, Mail } from "lucide-react-native";
import { Card, ListItem } from "@/components/ui";
import type { AppNavigation } from "@/navigation/types";
import { SUPPORT_EMAIL } from "@/constants";
import { Linking } from "react-native";
import { LegalDocument } from "./LegalDocument";

export function AccountDeletionScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  return (
    <LegalDocument
      doc="deletion"
      footer={
        <View className="mt-6">
          <Card padding="none">
            <ListItem icon={Mail} title={t("info.contactEmail")} subtitle={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} divider />
            <ListItem icon={LifeBuoy} title={t("profile.help")} onPress={() => navigation.navigate("HelpScreen")} />
          </Card>
        </View>
      }
    />
  );
}
