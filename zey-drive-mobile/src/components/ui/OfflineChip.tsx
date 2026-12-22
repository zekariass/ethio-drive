import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { CloudOff, RefreshCw, Wifi } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { cn } from "./cn";

export interface OfflineChipProps {
  /** null = unknown (renders nothing). */
  isOnline: boolean | null;
  /** Last successful sync. M-2: wire to the sync outbox. */
  lastSyncedAt?: Date | number | null;
  /** True while a sync is running. */
  syncing?: boolean;
  /** Hide the chip when online and synced (default false: always visible). */
  hideWhenOnline?: boolean;
  /** Short form while online ("Online"); the sync time still shows when offline. */
  compact?: boolean;
  onPress?: () => void;
  className?: string;
}

function relative(t: (k: string, o?: Record<string, unknown>) => string, at: Date | number): string {
  const ms = Date.now() - (typeof at === "number" ? at : at.getTime());
  const min = Math.floor(ms / 60000);
  if (min < 1) return t("sync.justNow");
  if (min < 60) return t("sync.minutesAgo", { count: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t("sync.hoursAgo", { count: h });
  return t("sync.daysAgo", { count: Math.floor(h / 24) });
}

/**
 * Connection + sync status pill: "Offline · synced 3 days ago" / "Online".
 *
 * @example <OfflineChip isOnline={isOnline} lastSyncedAt={null} />
 */
export function OfflineChip({ isOnline, lastSyncedAt, syncing, hideWhenOnline, compact, onPress, className }: OfflineChipProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  if (isOnline == null) return null;
  if (isOnline && hideWhenOnline && !syncing) return null;

  const Glyph = syncing ? RefreshCw : isOnline ? Wifi : CloudOff;
  const label = syncing ? t("sync.syncing") : isOnline ? t("sync.online") : t("sync.offline");
  const synced = lastSyncedAt && !(compact && isOnline && !syncing) ? relative(t, lastSyncedAt) : null;

  const body = (
    <View
      className={cn(
        "flex-row items-center gap-1.5 self-start rounded-full px-3 py-1",
        isOnline ? "bg-primary-tint dark:bg-primary-tint-dark" : "bg-accent-tint dark:bg-accent-tint-dark",
        className,
      )}
    >
      <Glyph size={14} color={isOnline ? colors.primary : colors.accentText} strokeWidth={2.2} />
      <Text
        variant="captionStrong"
        className={isOnline ? "text-primary dark:text-primary-dark" : "text-accent-strong dark:text-accent-dark"}
        numberOfLines={1}
      >
        {synced ? `${label} · ${synced}` : label}
      </Text>
    </View>
  );

  if (!onPress) return <View accessibilityRole="text">{body}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}>
      {body}
    </Pressable>
  );
}
