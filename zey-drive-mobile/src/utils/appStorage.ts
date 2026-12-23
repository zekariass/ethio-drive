/**
 * AsyncStorage wrapper for non-sensitive app preferences.
 * Use this for: theme, onboarding state, UI preferences.
 * For sensitive data (tokens), use storage.ts (expo-secure-store).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const APP_STORAGE_KEYS = {
  THEME: "app_theme",
  ONBOARDING_COMPLETE: "onboarding_complete",
  CACHED_LANGUAGES: "cached_languages",
  SELECTED_LANGUAGE_ID: "selected_language_id",
  SELECTED_LANGUAGE_CODE: "selected_language_code",
  SELECTED_LANGUAGE_DIRECTION: "selected_language_direction",
  SESSION_METADATA: "session_metadata",
  NOTIFICATIONS_PUSH_ENABLED: "notifications.pushEnabled",
  NOTIFICATIONS_REMINDERS_ENABLED: "notifications.remindersEnabled",
  NOTIFICATIONS_MARKETING_ENABLED: "notifications.marketingEnabled",
  SELECTED_LICENCE_CATEGORY_ID: "selected_licence_category_id",
  SELECTED_LICENCE_CATEGORY_CODE: "selected_licence_category_code",
  PENDING_MIGRATION_OLD_USER_ID: "pending_migration_old_user_id",
  /** Payment references whose "could not confirm" banner on Home was dismissed (JSON array). */
  DISMISSED_PAYMENT_BANNERS: "home.dismissedPaymentBanners",
} as const;

type AppStorageKey = (typeof APP_STORAGE_KEYS)[keyof typeof APP_STORAGE_KEYS];

async function getItem(key: AppStorageKey): Promise<string | null> {
  return AsyncStorage.getItem(key);
}

async function setItem(key: AppStorageKey, value: string): Promise<void> {
  return AsyncStorage.setItem(key, value);
}

async function removeItem(key: AppStorageKey): Promise<void> {
  return AsyncStorage.removeItem(key);
}

export const appStorage = {
  KEYS: APP_STORAGE_KEYS,
  getItem,
  setItem,
  removeItem,
} as const;
