import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { useTranslation } from "react-i18next";
import NetInfo from "@react-native-community/netinfo";
import { installUpdate, syncContentLanguage, useOfflineStore } from "@/offline";
import { useLanguageStore } from "@/store/language";
import { formatBytes } from "@/utils/formatBytes";

/**
 * Keeps the offline content pack in the learner's language.
 *
 * Choosing a language changes the UI at once, but the book, questions and signs
 * come from a pack that holds one language. This hook downloads the matching
 * pack when the language changes. On mobile data with "Wi-Fi only" on, it asks
 * first; if the learner is offline or declines, it tries again when the network
 * changes. Mounted once, in OfflineGate.
 */
export function useContentLanguageSync(): void {
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const isLoaded = useLanguageStore((s) => s.isLoaded);
  const ready = useOfflineStore((s) => s.importPhase === "ready");
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !isLoaded) return;
    // The first value is the stored language: the app-start update covers it.
    const changed = previous.current !== null && previous.current !== language;
    previous.current = language;
    if (!changed) return;

    syncContentLanguage(language).then((result) => {
      if (result.status !== "wifiOnly" || useLanguageStore.getState().language !== language) return;
      const size = formatBytes(result.manifest.size);
      Alert.alert(
        t("downloads.cellularTitle"),
        size ? t("downloads.cellularMessageSize", { size }) : t("downloads.cellularMessage"),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("downloads.downloadAnyway"),
            onPress: () => {
              installUpdate(result.manifest, { allowCellular: true }).catch(() => {});
            },
          },
        ],
      );
    });
  }, [language, isLoaded, ready, t]);

  useEffect(() => {
    if (!ready || !isLoaded) return;
    return NetInfo.addEventListener((s) => {
      if (s.isConnected === false || s.isInternetReachable === false) return;
      const wanted = useLanguageStore.getState().language;
      const { packLang, update } = useOfflineStore.getState();
      if (packLang !== wanted && !update.checking && !update.downloading) syncContentLanguage(wanted);
    });
  }, [isLoaded, ready]);
}
