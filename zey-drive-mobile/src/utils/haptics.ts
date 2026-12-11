import * as Haptics from "expo-haptics";

/**
 * Fire-and-forget haptics. Never throws (some low-end Android devices have no
 * vibrator, and web has no haptics at all).
 */
export const haptics = {
  selection() {
    Haptics.selectionAsync().catch(() => {});
  },
  success() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  error() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
  light() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
};
