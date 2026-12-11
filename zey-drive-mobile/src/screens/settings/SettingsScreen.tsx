import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { Bell, Bug, CalendarClock, Download, Languages, Megaphone, RefreshCw } from "lucide-react-native";
import { Header, ListItem, Screen, SegmentedControl } from "@/components/ui";
import { LanguageSheet } from "@/components/language";
import { SettingSection, ToggleRow } from "@/components/settings";
import { useThemeStore } from "@/store/app/themeStore";
import { useNotificationStore } from "@/store/app/notificationStore";
import { useLanguageStore } from "@/store/language";
import { useSubscription } from "@/hooks/useSubscription";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { resolveAuthCase } from "@/services/subscriptionService";
import { DeviceRevokedError, fetchLease, useOfflineStore } from "@/offline";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import type { ThemeMode } from "@/config/theme";
import type { AppNavigation } from "@/navigation/types";

/**
 * Notification toggles were switched off by the product owner (no push
 * delivery yet). Flip this once notifications are actually sent.
 */
const SHOW_NOTIFICATION_TOGGLES = false;

export function SettingsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();

  const themeMode = useThemeStore((s) => s.themeMode);
  const setThemeMode = useThemeStore((s) => s.setThemeMode);
  const language = useLanguageStore((s) => s.language);
  const [languageOpen, setLanguageOpen] = useState(false);

  const {
    pushEnabled,
    remindersEnabled,
    marketingEnabled,
    isLoaded: notificationsLoaded,
    loadPreferences,
    setPushEnabled,
    setRemindersEnabled,
    setMarketingEnabled,
  } = useNotificationStore();

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const { refresh } = useSubscription();
  const [isRestoring, setIsRestoring] = useState(false);

  const handleRestorePurchases = useCallback(async () => {
    const authCase = await resolveAuthCase();

    if (authCase === "signedOutWithMetadata") {
      Alert.alert(t("subscriptions.signInRequiredTitle"), t("subscriptions.signInRequiredMessage"), [
        { text: t("subscriptions.cancel"), style: "cancel" },
        { text: t("subscriptions.signInToContinue"), onPress: () => navigation.navigate("SignInScreen") },
      ]);
      return;
    }

    if (authCase === "noSession") {
      Alert.alert(t("subscriptions.signInRequiredTitle"), t("subscriptions.signInRequiredMessage"));
      return;
    }

    setIsRestoring(true);
    // Premium is granted by the signed lease (CONTRACT §6): refresh it with the subscription.
    const [, lease] = await Promise.allSettled([refresh(), fetchLease()]);
    setIsRestoring(false);

    if (lease.status === "rejected" && lease.reason instanceof DeviceRevokedError) {
      Alert.alert(t("homeOffline.revokedTitle"), t("homeOffline.revokedMessage"));
      return;
    }
    const { lease: current } = useOfflineStore.getState();
    const premium = current.status === "ok" && !!current.claims?.premium;
    Alert.alert(premium ? t("subscriptions.premiumActive") : t("profile.subscription.refreshed"));
  }, [refresh, navigation, t]);

  return (
    <Screen
      scroll
      edges={["top", "bottom"]}
      header={<Header title={t("settings.title")} onBack={() => navigation.goBack()} />}
    >
      <View className="w-full max-w-[680px] self-center">
        <SettingSection title={t("settings.appearance.title")} padding="md">
          <SegmentedControl<ThemeMode>
            options={[
              { value: "light", label: t("theme.light") },
              { value: "dark", label: t("theme.dark") },
              { value: "system", label: t("theme.system") },
            ]}
            value={themeMode}
            onChange={(mode) => setThemeMode(mode)}
          />
        </SettingSection>

        <SettingSection title={t("language.title")} description={t("language.subtitle")}>
          <ListItem
            icon={Languages}
            title={t("language.title")}
            value={SUPPORTED_LANGUAGES[language].nativeName}
            onPress={() => setLanguageOpen(true)}
          />
        </SettingSection>

        {SHOW_NOTIFICATION_TOGGLES ? (
          <SettingSection title={t("settings.notifications.title")} description={t("settings.notifications.description")}>
            <ToggleRow
              icon={Bell}
              label={t("settings.notifications.push")}
              value={notificationsLoaded ? pushEnabled : true}
              onValueChange={setPushEnabled}
            />
            <ToggleRow
              icon={CalendarClock}
              label={t("settings.notifications.reminders")}
              value={notificationsLoaded ? remindersEnabled : true}
              onValueChange={setRemindersEnabled}
            />
            <ToggleRow
              icon={Megaphone}
              label={t("settings.notifications.marketing")}
              value={notificationsLoaded ? marketingEnabled : false}
              onValueChange={setMarketingEnabled}
              isLast
            />
          </SettingSection>
        ) : null}

        <SettingSection title={t("downloads.title")}>
          <ListItem
            icon={Download}
            title={t("downloads.title")}
            subtitle={t("downloads.homeDesc")}
            onPress={() => navigation.navigate("Downloads")}
          />
        </SettingSection>

        <SettingSection title={t("subscriptions.restoreTitle")}>
          <ListItem
            icon={RefreshCw}
            title={t("subscriptions.restore")}
            onPress={isRestoring ? undefined : handleRestorePurchases}
            trailing={isRestoring ? <ActivityIndicator size="small" color={colors.primary} /> : undefined}
          />
        </SettingSection>

        {__DEV__ ? (
          <SettingSection title={t("diagnostics.title")}>
            <ListItem
              icon={Bug}
              title={t("diagnostics.title")}
              subtitle={t("diagnostics.devOnly")}
              onPress={() => navigation.navigate("OfflineDiagnostics")}
            />
          </SettingSection>
        ) : null}
      </View>

      <LanguageSheet visible={languageOpen} onClose={() => setLanguageOpen(false)} />
    </Screen>
  );
}
