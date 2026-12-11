import { useCallback, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { SearchX } from "lucide-react-native";
import { Button, Dialog, IconTile } from "@/components/ui";
import { startPractice, useActiveLicenceCategory, useEntitlement, type PracticeMode } from "@/offline";
import type { AppNavigation } from "@/navigation/types";

export interface StartRequest {
  mode: PracticeMode;
  topicId?: number | null;
  sectionId?: number | null;
  title?: string | null;
  /** key for the busy indicator (defaults to mode + topic) */
  key?: string;
  /** replace the current screen instead of pushing (e.g. from the summary) */
  replace?: boolean;
}

/**
 * Starts a local practice session and opens it. Applies the free-tier topic
 * filter for non-premium learners and shows a friendly dialog when nothing
 * matches (no mistakes yet, nothing flagged…).
 */
export function usePracticeStarter() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const ent = useEntitlement();
  const { lcId } = useActiveLicenceCategory();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [empty, setEmpty] = useState<{ mode: PracticeMode; failed?: boolean } | null>(null);

  const start = useCallback(
    async (req: StartRequest) => {
      const key = req.key ?? `${req.mode}:${req.topicId ?? req.sectionId ?? ""}`;
      if (busyKey) return;
      setBusyKey(key);
      try {
        const session = await startPractice({
          mode: req.mode,
          lcId,
          topicId: req.topicId ?? null,
          sectionId: req.sectionId ?? null,
          title: req.title ?? null,
          allowedTopicIds: ent.premium ? undefined : ent.freeTopicIds,
        });
        if (!session) {
          setEmpty({ mode: req.mode });
          return;
        }
        if (req.replace) navigation.replace("PracticeSession", { sessionId: session.id });
        else navigation.navigate("PracticeSession", { sessionId: session.id });
      } catch (e) {
        if (__DEV__) console.warn("[practice] start failed", e);
        setEmpty({ mode: req.mode, failed: true });
      } finally {
        setBusyKey(null);
      }
    },
    [busyKey, lcId, ent.premium, ent.freeTopicIds, navigation],
  );

  const message = empty
    ? empty.failed
      ? t("practiceOffline.errors.startFailed")
      : t(`practiceOffline.empty.${empty.mode === "section" ? "topic" : empty.mode}`)
    : undefined;

  const dialog = (
    <Dialog
      visible={!!empty}
      onClose={() => setEmpty(null)}
      title={empty?.failed ? t("common.errorTitle") : t("practiceOffline.empty.title")}
      message={message}
      icon={<IconTile icon={SearchX} tone={empty?.failed ? "danger" : "primary"} size={56} />}
      actions={<Button title={t("practiceOffline.empty.ok")} onPress={() => setEmpty(null)} fullWidth />}
    />
  );

  return { start, busyKey, dialog };
}
