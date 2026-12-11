import { create } from "zustand";
import { appStorage } from "@/utils/appStorage";

interface NotificationState {
  pushEnabled: boolean;
  remindersEnabled: boolean;
  marketingEnabled: boolean;
  isLoaded: boolean;
  loadPreferences: () => Promise<void>;
  setPushEnabled: (enabled: boolean) => Promise<void>;
  setRemindersEnabled: (enabled: boolean) => Promise<void>;
  setMarketingEnabled: (enabled: boolean) => Promise<void>;
}

export const useNotificationStore = create<NotificationState>()((set) => ({
  pushEnabled: true,
  remindersEnabled: true,
  marketingEnabled: false,
  isLoaded: false,

  loadPreferences: async () => {
    try {
      const [push, reminders, marketing] = await Promise.all([
        appStorage.getItem(appStorage.KEYS.NOTIFICATIONS_PUSH_ENABLED),
        appStorage.getItem(appStorage.KEYS.NOTIFICATIONS_REMINDERS_ENABLED),
        appStorage.getItem(appStorage.KEYS.NOTIFICATIONS_MARKETING_ENABLED),
      ]);

      set({
        pushEnabled: push !== null ? push === "true" : true,
        remindersEnabled: reminders !== null ? reminders === "true" : true,
        marketingEnabled: marketing !== null ? marketing === "true" : false,
        isLoaded: true,
      });
    } catch {
      set({ isLoaded: true });
    }
  },

  setPushEnabled: async (enabled) => {
    await appStorage.setItem(
      appStorage.KEYS.NOTIFICATIONS_PUSH_ENABLED,
      String(enabled),
    );
    set({ pushEnabled: enabled });
  },

  setRemindersEnabled: async (enabled) => {
    await appStorage.setItem(
      appStorage.KEYS.NOTIFICATIONS_REMINDERS_ENABLED,
      String(enabled),
    );
    set({ remindersEnabled: enabled });
  },

  setMarketingEnabled: async (enabled) => {
    await appStorage.setItem(
      appStorage.KEYS.NOTIFICATIONS_MARKETING_ENABLED,
      String(enabled),
    );
    set({ marketingEnabled: enabled });
  },
}));
