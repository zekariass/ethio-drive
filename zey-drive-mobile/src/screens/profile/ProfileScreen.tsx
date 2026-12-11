import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, Share, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import {
  Download,
  FileText,
  Heart,
  Info,
  KeyRound,
  Languages,
  LifeBuoy,
  LogOut,
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  UserX,
} from "lucide-react-native";
import { Card, Header, ListItem, Screen, SectionHeader, Skeleton, Text } from "@/components/ui";
import { IdentityCard, SubscriptionCard, LogoutModal, DeleteAccountModal, GuestUpgradeCard } from "@/components/profile";
import { LanguageSheet } from "@/components/language";
import { useAuthStore } from "@/store/auth";
import { DeviceRevokedError, fetchLease, useEntitlement } from "@/offline";
import { useLanguageStore } from "@/store/language";
import { useThemeStore } from "@/store/app/themeStore";
import { tokenService } from "@/services/auth/tokenService";
import { sessionStorage } from "@/services/auth/sessionStorage";
import { useProfileData } from "@/hooks/useProfileData";
import { useLogout } from "@/hooks/useLogout";
import { useSubscription } from "@/hooks/useSubscription";
import { resolveAuthCase } from "@/services/subscriptionService";
import { deleteAccount } from "@/api/profile";
import { appStorage } from "@/utils/appStorage";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import { ANDROID_STORE_URL, APP_NAME, APP_VERSION, IOS_STORE_URL } from "@/constants";
import { goToTab } from "@/navigation/helpers";
import type { AppNavigation } from "@/navigation/types";

/** Auth providers that include an email/password credential. */
const PASSWORD_PROVIDERS = new Set(["email", "email_google", "email_apple"]);

/**
 * Profile tab: identity, plan, preferences, help/legal and account actions.
 * Settings, Help and Share moved here from the old bottom tabs.
 */
export function ProfileScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const authProvider = useAuthStore((s) => s.authProvider);
  const userType = useAuthStore((s) => s.userType);
  // Premium comes from the signed offline lease (CONTRACT §6).
  const { premium: isPremium } = useEntitlement();
  const language = useLanguageStore((s) => s.language);
  const themeMode = useThemeStore((s) => s.themeMode);

  const { logout } = useLogout();
  const { user, isLoading: profileLoading } = useProfileData();
  const { refresh } = useSubscription();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showLanguage, setShowLanguage] = useState(false);

  // Auth guard: a signed-out registered user is sent to sign-in.
  useEffect(() => {
    if (!isAuthenticated) {
      goToTab(navigation, "Home");
      navigation.navigate(userType === "guest" ? "SignUpScreen" : "SignInScreen");
    }
  }, [isAuthenticated, navigation, userType]);

  const canChangePassword =
    !isGuest && authProvider !== null && PASSWORD_PROVIDERS.has(authProvider.toLowerCase());

  const handleLogout = useCallback(async () => {
    setShowLogout(false);
    await logout();
  }, [logout]);

  const handleRefresh = useCallback(async () => {
    const authCase = await resolveAuthCase();
    if (authCase === "signedOutWithMetadata" || authCase === "noSession") {
      Alert.alert(t("subscriptions.signInRequiredTitle"), t("subscriptions.signInRequiredMessage"));
      return;
    }
    setIsRefreshing(true);
    // Server subscription + a fresh lease, so premium and offline days update right away.
    const [, lease] = await Promise.allSettled([refresh(), fetchLease()]);
    setIsRefreshing(false);
    if (lease.status === "rejected" && lease.reason instanceof DeviceRevokedError) {
      Alert.alert(t("homeOffline.revokedTitle"), t("homeOffline.revokedMessage"));
      return;
    }
    Alert.alert(t("profile.subscription.refreshed"));
  }, [refresh, t]);

  const handleShare = useCallback(() => {
    const url = Platform.OS === "ios" ? IOS_STORE_URL : ANDROID_STORE_URL;
    const message = t("share.message", { appName: t("common.appName") });
    Share.share(Platform.OS === "ios" ? { message, url } : { message: `${message}\n\n${url}` }, {
      dialogTitle: t("share.dialogTitle", { appName: APP_NAME }),
    }).catch(() => {});
  }, [t]);

  const handleDeleteAccount = useCallback(async () => {
    setIsDeleting(true);
    try {
      await deleteAccount();
      setShowDelete(false);
      if (isGuest) {
        // Keep the old guest id so its history can be migrated to the new guest.
        const { userId } = useAuthStore.getState();
        if (userId) await appStorage.setItem(appStorage.KEYS.PENDING_MIGRATION_OLD_USER_ID, userId);
        // useJurisdictionFlow re-creates a guest automatically.
        await useAuthStore.getState().markNeedsGuestRecreate();
        goToTab(navigation, "Home");
        Alert.alert(t("profile.deleteAccount.successTitleGuest"), t("profile.deleteAccount.successMessageGuest"));
      } else {
        await tokenService.clearTokens();
        await sessionStorage.clearSessionMetadata();
        goToTab(navigation, "Home");
        navigation.navigate("SignInScreen");
        Alert.alert(t("profile.deleteAccount.successTitle"), t("profile.deleteAccount.successMessage"));
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("profile.deleteAccount.error");
      Alert.alert(t("profile.common.error"), message);
    } finally {
      setIsDeleting(false);
    }
  }, [isGuest, navigation, t]);

  if (!isAuthenticated) return null;

  const themeLabel =
    themeMode === "light"
      ? t("settings.appearance.light")
      : themeMode === "dark"
        ? t("settings.appearance.dark")
        : t("settings.appearance.system");

  return (
    <Screen scroll header={<Header size="large" title={t("profile.title")} />}>
      {profileLoading && !user ? (
        <Skeleton height={96} radius={16} />
      ) : (
        <IdentityCard
          fullName={user?.fullName ?? null}
          contact={user?.email || null}
          emailVerified={user?.emailVerified}
          createdAt={user?.createdAt}
          isGuest={isGuest}
          isPremium={isPremium}
        />
      )}

      {isGuest ? (
        <View className="mt-3">
          <GuestUpgradeCard onUpgrade={() => navigation.navigate("AccountUpgradeScreen")} />
        </View>
      ) : null}

      <View className="mt-3">
        <SubscriptionCard
          onViewPricing={() => navigation.navigate("PaywallScreen")}
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing}
        />
      </View>

      <SectionHeader title={t("profile.sectionPreferences")} />
      <Card padding="none">
        <ListItem
          icon={Languages}
          title={t("profile.language")}
          value={SUPPORTED_LANGUAGES[language].nativeName}
          onPress={() => setShowLanguage(true)}
          divider
        />
        <ListItem
          icon={Palette}
          title={t("profile.appearance")}
          value={themeLabel}
          onPress={() => navigation.navigate("Settings")}
          divider
        />
        <ListItem
          icon={Download}
          title={t("downloads.title")}
          subtitle={t("downloads.homeDesc")}
          onPress={() => navigation.navigate("Downloads")}
        />
      </Card>

      <SectionHeader title={t("profile.sectionSupport")} />
      <Card padding="none">
        <ListItem icon={LifeBuoy} title={t("profile.help")} onPress={() => navigation.navigate("HelpScreen")} divider />
        <ListItem icon={Share2} title={t("profile.share")} onPress={handleShare} divider />
        <ListItem icon={Info} title={t("profile.about")} onPress={() => navigation.navigate("InfoScreen")} />
      </Card>

      <SectionHeader title={t("profile.sectionLegal")} />
      <Card padding="none">
        <ListItem icon={ShieldCheck} title={t("info.privacyPolicy")} onPress={() => navigation.navigate("PrivacyPolicy")} divider />
        <ListItem icon={FileText} title={t("info.termsAndConditions")} onPress={() => navigation.navigate("TermsAndConditions")} divider />
        <ListItem icon={Heart} title={t("info.acknowledgements")} onPress={() => navigation.navigate("Acknowledgements")} />
      </Card>

      <SectionHeader title={t("profile.sectionAccount")} />
      <Card padding="none">
        {canChangePassword ? (
          <ListItem
            icon={KeyRound}
            title={t("profile.changePassword.title")}
            onPress={() => navigation.navigate("ChangePassword")}
            divider
          />
        ) : null}
        {!isGuest ? (
          <ListItem icon={LogOut} title={t("profile.logout.title")} onPress={() => setShowLogout(true)} destructive divider />
        ) : null}
        <ListItem
          icon={isGuest ? RotateCcw : UserX}
          title={isGuest ? t("profile.deleteAccount.buttonGuest") : t("profile.deleteAccount.button")}
          onPress={() => setShowDelete(true)}
          destructive
          disabled={isDeleting}
        />
      </Card>

      <Text variant="caption" tone="subtle" align="center" className="mt-8">
        {t("common.appName")} · {t("common.version", { version: APP_VERSION })}
      </Text>

      <LanguageSheet visible={showLanguage} onClose={() => setShowLanguage(false)} />
      <LogoutModal visible={showLogout} onCancel={() => setShowLogout(false)} onConfirm={handleLogout} />
      <DeleteAccountModal
        visible={showDelete}
        onCancel={() => setShowDelete(false)}
        onConfirm={handleDeleteAccount}
        isDeleting={isDeleting}
        isGuest={isGuest}
      />
    </Screen>
  );
}
