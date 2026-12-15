import { useEffect } from "react";
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { BookOpenCheck, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Button, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useContentLanguageSync } from "@/hooks/useContentLanguageSync";
import { bootstrapOffline, useOfflineStore } from "@/offline";

const TRACK_WIDTH = 200;

/**
 * Shows a branded "preparing your offline library" state while the bundled
 * content pack is imported into content.db on first launch (one transaction),
 * then renders the app. Later launches pass straight through.
 */
export function OfflineGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const contentReady = useOfflineStore((s) => s.contentReady);
  const phase = useOfflineStore((s) => s.importPhase);
  const progress = useOfflineStore((s) => s.importProgress);
  const error = useOfflineStore((s) => s.importError);

  useEffect(() => {
    bootstrapOffline();
  }, []);
  useContentLanguageSync();

  if (contentReady) return <>{children}</>;

  const failed = phase === "error";
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);

  return (
    <View className="flex-1 items-center justify-center bg-primary px-screen dark:bg-canvas-dark">
      <StatusBar style="light" />
      <View className="h-20 w-20 items-center justify-center rounded-sheet bg-white">
        {failed ? (
          <TriangleAlert size={40} color={colors.danger} strokeWidth={2} />
        ) : (
          <BookOpenCheck size={40} color={colors.primary} strokeWidth={2} />
        )}
      </View>

      <Text variant="h2" align="center" className="mt-6 text-white">
        {failed ? t("offline.gate.errorTitle") : t("offline.gate.title")}
      </Text>
      <Text variant="body" align="center" className="mt-2 text-white/80">
        {failed ? t("offline.gate.errorMessage") : t("offline.gate.message")}
      </Text>

      {failed ? (
        <View className="mt-8 w-full max-w-xs">
          <Button title={t("common.retry")} variant="secondary" onPress={() => bootstrapOffline()} fullWidth />
          {__DEV__ && error ? (
            <Text variant="caption" align="center" className="mt-3 text-white/60">
              {error}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="mt-8 items-center">
          <View
            className="h-1.5 overflow-hidden rounded-full bg-white/25"
            style={{ width: TRACK_WIDTH }}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: pct }}
          >
            <View className="h-full rounded-full bg-white" style={{ width: (TRACK_WIDTH * pct) / 100 }} />
          </View>
          <Text variant="caption" className="mt-3 text-white/70">
            {phase === "importing" ? `${pct}%` : t("offline.gate.opening")}
          </Text>
        </View>
      )}
    </View>
  );
}
