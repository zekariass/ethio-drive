import { useCallback, useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import NetInfo from "@react-native-community/netinfo";
import { CheckCircle2, CloudDownload, Package, RefreshCw, TriangleAlert, Wifi } from "lucide-react-native";
import { Button, Card, Header, IconTile, ProgressBar, Screen, Text } from "@/components/ui";
import { SettingSection, ToggleRow } from "@/components/settings";
import {
  META,
  UpdateBlockedError,
  checkForUpdate,
  getMetaNumber,
  getWifiOnly,
  installUpdate,
  setWifiOnly,
  useOfflineStore,
} from "@/offline";
import { getMetaJson } from "@/offline/meta";
import type { ContentManifest } from "@/offline/pack/types";
import { useLanguageStore } from "@/store/language";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import type { AppNavigation } from "@/navigation/types";

type DownloadError = "wifiOnly" | "appTooOld" | "offline" | "checkFailed" | "installFailed";

/** "12.3 MB" / "850 KB". */
function formatBytes(bytes: number | null | undefined): string | null {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDateTime(ms: number | null, language: string): string | null {
  if (!ms) return null;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return d.toLocaleString(language === "en" ? "en-GB" : language, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}

function InfoRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View
      className={
        last
          ? "flex-row items-center justify-between py-2.5"
          : "flex-row items-center justify-between border-b border-line py-2.5 dark:border-line-dark"
      }
    >
      <Text variant="callout" tone="muted">
        {label}
      </Text>
      <Text variant="bodyStrong" className="ms-3 flex-shrink text-right">
        {value}
      </Text>
    </View>
  );
}

/**
 * Offline content (CONTRACT §4): installed pack, manual update check, download with
 * progress, Wi-Fi-only preference and every blocked/failed state.
 */
export function DownloadsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { colors } = useResolvedTheme();
  const contentLang = useLanguageStore((s) => s.language) ?? "am";

  const packVersion = useOfflineStore((s) => s.packVersion);
  const packLang = useOfflineStore((s) => s.packLang);
  const update = useOfflineStore((s) => s.update);

  const [manifest, setManifest] = useState<ContentManifest | null>(null);
  const [lastCheck, setLastCheck] = useState<number | null>(null);
  const [wifiOnly, setWifiOnlyState] = useState(true);
  const [error, setError] = useState<DownloadError | null>(null);
  const [justUpdated, setJustUpdated] = useState<number | null>(null);
  const [checkedNow, setCheckedNow] = useState(false);

  const loadMeta = useCallback(async () => {
    const [m, last, wifi] = await Promise.all([
      getMetaJson<ContentManifest | null>(META.manifestJson, null),
      getMetaNumber(META.lastUpdateCheck),
      getWifiOnly(),
    ]);
    setManifest(m);
    setLastCheck(last);
    setWifiOnlyState(wifi);
  }, []);

  useEffect(() => {
    loadMeta().catch(() => {});
  }, [loadMeta]);

  const busy = update.checking || update.downloading;
  const updateAvailable = update.availableVersion != null;

  // Installed size is known only when the cached manifest describes the installed pack.
  const installedSize =
    manifest && manifest.version === packVersion && manifest.lang === packLang ? formatBytes(manifest.size) : null;
  const langName =
    packLang && packLang in SUPPORTED_LANGUAGES
      ? SUPPORTED_LANGUAGES[packLang as keyof typeof SUPPORTED_LANGUAGES].nativeName
      : (packLang ?? "–");
  const availableSize = formatBytes(update.availableSize);

  const handleCheck = useCallback(async () => {
    setError(null);
    setJustUpdated(null);
    try {
      await checkForUpdate(contentLang, { force: true });
      setCheckedNow(true);
    } catch (e) {
      setError(e instanceof UpdateBlockedError ? e.code : "checkFailed");
    } finally {
      loadMeta().catch(() => {});
    }
  }, [contentLang, loadMeta]);

  const runInstall = useCallback(
    async (allowCellular: boolean) => {
      setError(null);
      setJustUpdated(null);
      const m = await getMetaJson<ContentManifest | null>(META.manifestJson, null);
      if (!m) {
        setError("checkFailed");
        return;
      }
      try {
        const version = await installUpdate(m, { allowCellular });
        setJustUpdated(version);
      } catch (e) {
        setError(e instanceof UpdateBlockedError ? e.code : "installFailed");
      } finally {
        loadMeta().catch(() => {});
      }
    },
    [loadMeta],
  );

  /** On mobile data, ask before downloading (the user chose explicitly, so Wi-Fi-only is bypassed). */
  const handleUpdate = useCallback(async () => {
    const net = await NetInfo.fetch();
    if (net.isConnected === false || net.isInternetReachable === false) {
      setError("offline");
      return;
    }
    if (net.type === "wifi" || net.type === "ethernet") {
      await runInstall(false);
      return;
    }
    Alert.alert(
      t("downloads.cellularTitle"),
      availableSize ? t("downloads.cellularMessageSize", { size: availableSize }) : t("downloads.cellularMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("downloads.downloadAnyway"), onPress: () => runInstall(true) },
      ],
    );
  }, [availableSize, runInstall, t]);

  const toggleWifiOnly = useCallback((value: boolean) => {
    setWifiOnlyState(value);
    setWifiOnly(value).catch(() => setWifiOnlyState(!value));
  }, []);

  const errorText: Record<DownloadError, string> = {
    wifiOnly: t("downloads.errors.wifiOnly"),
    appTooOld: t("downloads.errors.appTooOld"),
    offline: t("downloads.errors.offline"),
    checkFailed: t("downloads.errors.checkFailed"),
    installFailed: t("downloads.errors.installFailed"),
  };

  const percent = Math.round((update.progress ?? 0) * 100);

  return (
    <Screen
      scroll
      edges={["top", "bottom"]}
      header={<Header title={t("downloads.title")} onBack={() => navigation.goBack()} />}
    >
      <View className="w-full max-w-[680px] self-center">
        <Text variant="callout" tone="muted" className="mb-4">
          {t("downloads.intro")}
        </Text>

        {/* Installed pack */}
        <Card>
          <View className="mb-2 flex-row items-center gap-3">
            <IconTile icon={Package} tone="primary" />
            <Text variant="h3" className="flex-1">
              {t("downloads.installed")}
            </Text>
          </View>
          <InfoRow
            label={t("downloads.version")}
            value={packVersion != null ? String(packVersion) : "–"}
          />
          <InfoRow label={t("downloads.language")} value={langName} />
          <InfoRow label={t("downloads.size")} value={installedSize ?? t("downloads.bundled")} />
          <InfoRow
            label={t("downloads.lastChecked")}
            value={formatDateTime(lastCheck, i18n.language) ?? t("downloads.never")}
            last
          />
        </Card>

        {/* Update */}
        <Card className="mt-3">
          {update.downloading ? (
            <View>
              <View className="mb-3 flex-row items-center gap-3">
                <IconTile icon={CloudDownload} tone="primary" />
                <View className="flex-1">
                  <Text variant="bodyStrong">{t("downloads.downloading")}</Text>
                  <Text variant="caption" tone="muted">
                    {t("downloads.keepOpen")}
                  </Text>
                </View>
                <Text variant="bodyStrong" tone="primary">
                  {percent}%
                </Text>
              </View>
              <ProgressBar value={update.progress ?? 0} accessibilityLabel={t("downloads.downloading")} />
            </View>
          ) : justUpdated != null ? (
            <View className="flex-row items-center gap-3">
              <IconTile icon={CheckCircle2} tone="success" />
              <Text variant="bodyStrong" className="flex-1">
                {t("downloads.updated", { version: justUpdated })}
              </Text>
            </View>
          ) : updateAvailable ? (
            <View>
              <View className="flex-row items-center gap-3">
                <IconTile icon={CloudDownload} tone="accent" />
                <View className="flex-1">
                  <Text variant="bodyStrong">{t("downloads.available", { version: update.availableVersion })}</Text>
                  {availableSize ? (
                    <Text variant="caption" tone="muted">
                      {t("downloads.availableSize", { size: availableSize })}
                    </Text>
                  ) : null}
                </View>
              </View>
              <Button className="mt-4" title={t("downloads.updateNow")} icon={CloudDownload} onPress={handleUpdate} />
            </View>
          ) : (
            <View className="flex-row items-center gap-3">
              <IconTile icon={CheckCircle2} tone="success" />
              <Text variant="bodyStrong" className="flex-1">
                {checkedNow || lastCheck ? t("downloads.upToDate") : t("downloads.notChecked")}
              </Text>
            </View>
          )}

          {error ? (
            <View className="mt-4 flex-row items-start gap-2 rounded-control bg-danger-tint p-3 dark:bg-danger-tint-dark">
              <TriangleAlert size={18} color={colors.danger} />
              <Text variant="callout" tone="danger" className="flex-1">
                {errorText[error]}
              </Text>
            </View>
          ) : null}
          {error === "wifiOnly" && updateAvailable ? (
            <Button
              className="mt-3"
              variant="secondary"
              title={t("downloads.downloadAnyway")}
              onPress={() => runInstall(true)}
            />
          ) : null}

          {!update.downloading ? (
            <Button
              className="mt-3"
              variant={updateAvailable ? "ghost" : "secondary"}
              title={t("downloads.checkNow")}
              icon={RefreshCw}
              loading={update.checking}
              disabled={busy}
              onPress={handleCheck}
            />
          ) : null}
        </Card>

        <View className="mt-6">
          <SettingSection title={t("downloads.preferences")}>
            <ToggleRow
              icon={Wifi}
              label={t("downloads.wifiOnly")}
              description={t("downloads.wifiOnlyDesc")}
              value={wifiOnly}
              onValueChange={toggleWifiOnly}
              isLast
            />
          </SettingSection>
        </View>
      </View>
    </Screen>
  );
}
