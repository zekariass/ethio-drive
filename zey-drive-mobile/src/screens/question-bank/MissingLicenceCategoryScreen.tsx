import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ClipboardList } from "lucide-react-native";
import { EmptyState, Header, Screen } from "@/components/ui";
import { goToTab } from "@/navigation/helpers";
import type { AppNavigation } from "@/navigation/types";

/** Shown when practice is opened without a licence category; points back to Home to pick one. */
export function MissingLicenceCategoryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<Header onBack={navigation.canGoBack() ? navigation.goBack : undefined} />}
    >
      <EmptyState
        icon={ClipboardList}
        title={t("categories.missingLicenceCategoryTitle")}
        message={t("categories.missingLicenceCategoryMessage")}
        actionLabel={t("tabs.home")}
        onAction={() => goToTab(navigation, "Home")}
      />
    </Screen>
  );
}
