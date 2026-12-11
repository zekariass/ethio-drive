import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { Card, Header, Screen, SectionHeader, Text, Button } from "@/components/ui";
import {
  META,
  checkForUpdate,
  fetchLease,
  getDeviceId,
  getMetaNumber,
  runSync,
  useOfflineStore,
} from "@/offline";
import { isFtsAvailable } from "@/offline/db";
import { peekBatch, type OutboxEvent } from "@/offline/outbox";
import { clearLease } from "@/offline/lease";
import { useLanguageStore } from "@/store/language";
import type { AppNavigation } from "@/navigation/types";

const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

function iso(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "–";
  return new Date(ms).toISOString();
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View className="flex-row items-start justify-between gap-3 py-1.5">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="caption" weight="semibold" className="flex-shrink text-right" selectable>
        {value}
      </Text>
    </View>
  );
}

function Mono({ children }: { children: string }) {
  return (
    <Text variant="caption" selectable style={{ fontFamily: MONO }} className="mt-2">
      {children}
    </Text>
  );
}

/**
 * Developer-only view of the offline core (registered in __DEV__ only): pack, FTS,
 * device, lease claims, clock guard, outbox and sync state, plus manual triggers.
 */
export function OfflineDiagnosticsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const contentLang = useLanguageStore((s) => s.language) ?? "am";

  const s = useOfflineStore();
  const [deviceId, setDeviceId] = useState<string>("…");
  const [maxSeen, setMaxSeen] = useState<number | null>(null);
  const [failures, setFailures] = useState<number | null>(null);
  const [events, setEvents] = useState<OutboxEvent[]>([]);
  const [fts, setFts] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [id, seen, fails, batch] = await Promise.all([
      getDeviceId(),
      getMetaNumber(META.maxSeenTime),
      getMetaNumber(META.syncFailures),
      peekBatch(20),
    ]);
    setDeviceId(id);
    setMaxSeen(seen);
    setFailures(fails);
    setEvents(batch);
    try {
      setFts(isFtsAvailable());
    } catch {
      setFts(null);
    }
  }, []);

  useEffect(() => {
    reload().catch((e) => setLastAction(String(e)));
  }, [reload, s.outboxCount, s.lastSyncedAt, s.lease]);

  const run = useCallback(
    async (name: string, fn: () => Promise<unknown>) => {
      setBusy(name);
      try {
        const result = await fn();
        setLastAction(`${name}: ${JSON.stringify(result ?? "ok")}`.slice(0, 600));
      } catch (e) {
        setLastAction(`${name}: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
      } finally {
        setBusy(null);
        reload().catch(() => {});
      }
    },
    [reload],
  );

  const confirmClearLease = useCallback(() => {
    Alert.alert(t("diagnostics.clearLease"), t("diagnostics.clearLeaseConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("diagnostics.clearLease"), style: "destructive", onPress: () => run("clearLease", clearLease) },
    ]);
  }, [run, t]);

  const { lease, update } = s;

  return (
    <Screen
      scroll
      edges={["top", "bottom"]}
      header={<Header title={t("diagnostics.title")} onBack={() => navigation.goBack()} />}
    >
      <SectionHeader title={t("diagnostics.content")} />
      <Card>
        <Row label="contentReady" value={String(s.contentReady)} />
        <Row label="packVersion" value={s.packVersion != null ? String(s.packVersion) : "–"} />
        <Row label="packLang" value={s.packLang ?? "–"} />
        <Row label="FTS5" value={fts == null ? "?" : String(fts)} />
        <Mono>{JSON.stringify(update, null, 1)}</Mono>
      </Card>

      <SectionHeader title={t("diagnostics.lease")} />
      <Card>
        <Row label="deviceId" value={deviceId} />
        <Row label="status" value={lease.status} />
        <Row label="deviceRevoked" value={String(lease.deviceRevoked)} />
        <Row label="leaseUntil" value={iso(lease.leaseUntil)} />
        <Row label="clock.maxSeen" value={iso(maxSeen)} />
        <Row label="now" value={iso(Date.now())} />
        <Mono>{lease.claims ? JSON.stringify(lease.claims, null, 1) : "claims: null"}</Mono>
      </Card>

      <SectionHeader title={t("diagnostics.sync")} />
      <Card>
        <Row label="syncing" value={String(s.syncing)} />
        <Row label="lastSyncedAt" value={iso(s.lastSyncedAt)} />
        <Row label="syncError" value={s.syncError ?? "–"} />
        <Row label="sync.failures" value={failures != null ? String(failures) : "0"} />
        <Row label="outboxCount" value={String(s.outboxCount)} />
        <Mono>
          {events.length === 0
            ? t("diagnostics.outboxEmpty")
            : events
                .map((e) => `${e.occurredAt}  ${e.type}  ${e.id.slice(0, 8)}  ${JSON.stringify(e.payload)}`)
                .join("\n")}
        </Mono>
      </Card>

      <SectionHeader title={t("diagnostics.actions")} />
      <View className="gap-2">
        <Button
          title={t("diagnostics.syncNow")}
          loading={busy === "sync"}
          disabled={busy != null}
          onPress={() => run("sync", () => runSync("manual"))}
        />
        <Button
          variant="secondary"
          title={t("diagnostics.fetchLease")}
          loading={busy === "lease"}
          disabled={busy != null}
          onPress={() => run("lease", async () => (await fetchLease())?.status ?? null)}
        />
        <Button
          variant="secondary"
          title={t("diagnostics.checkUpdate")}
          loading={busy === "update"}
          disabled={busy != null}
          onPress={() =>
            run("update", async () => {
              const m = await checkForUpdate(contentLang, { force: true });
              return m ? { version: m.version, lang: m.lang, size: m.size } : "up to date";
            })
          }
        />
        <Button variant="danger" title={t("diagnostics.clearLease")} disabled={busy != null} onPress={confirmClearLease} />
      </View>

      {lastAction ? (
        <Card className="mt-3">
          <Text variant="captionStrong">{t("diagnostics.lastResult")}</Text>
          <Mono>{lastAction}</Mono>
        </Card>
      ) : null}
    </Screen>
  );
}
