import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Inbox, Lock, Send } from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Icon,
  Screen,
  SkeletonList,
  Text,
  TextInput,
  cn,
  type BadgeTone,
} from "@/components/ui";
import { fetchMyContactThreads, replyToContactThread } from "@/api/contact";
import { formatDateTime } from "@/components/mock/mockUtils";
import type { AppNavigation } from "@/navigation/types";
import type { ContactThread, ThreadStatus } from "@/types/contact";

const MAX_MESSAGE = 5000;

const STATUS_TONE: Record<ThreadStatus, BadgeTone> = {
  NEW: "info",
  READ: "info",
  REPLIED: "success",
  CLOSED: "neutral",
};

/**
 * The signed-in user's support conversations. This is the only place a learner without an email
 * address (phone sign-in) can read our replies.
 */
export function SupportMessagesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const [threads, setThreads] = useState<ContactThread[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setThreads(await fetchMyContactThreads());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen
      scroll
      keyboard
      header={<Header title={t("help.messages.title")} onBack={navigation.goBack} />}
      contentClassName="pt-2"
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {failed && !threads ? (
        <ErrorState title={t("help.messages.loadFailed")} onRetry={load} />
      ) : !threads ? (
        <SkeletonList rows={3} rowHeight={120} />
      ) : threads.length === 0 ? (
        <EmptyState icon={Inbox} title={t("help.messages.empty")} />
      ) : (
        <View className="gap-4">
          {threads.map((thread) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              onChanged={(saved) => setThreads((all) => all?.map((x) => (x.id === saved.id ? saved : x)) ?? null)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function ThreadCard({ thread, onChanged }: { thread: ContactThread; onChanged: (t: ContactThread) => void }) {
  const { t } = useTranslation();
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const send = async () => {
    const message = reply.trim();
    if (!message || sending) return;
    setSending(true);
    setFailed(false);
    try {
      onChanged(await replyToContactThread(thread.id, message));
      setReply("");
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <Text variant="bodyStrong">{thread.subject}</Text>
          <Text variant="caption" tone="subtle">
            {formatDateTime(Date.parse(thread.createdAt))} · {thread.reference}
          </Text>
        </View>
        <Badge label={t(`help.messages.status.${thread.status}`)} tone={STATUS_TONE[thread.status]} />
      </View>

      {thread.messages.map((m) => {
        const support = m.senderType === "ADMIN";
        return (
          <View
            key={m.id}
            className={cn(
              "max-w-[90%] rounded-card px-3 py-2",
              support
                ? "self-start bg-primary-tint dark:bg-primary-tint-dark"
                : "self-end bg-surface-muted dark:bg-surface-muted-dark",
            )}
          >
            <Text variant="caption" tone="muted">
              {support ? t("help.messages.support") : t("help.messages.you")} · {formatDateTime(Date.parse(m.createdAt))}
            </Text>
            <Text className="mt-0.5">{m.message}</Text>
          </View>
        );
      })}

      {thread.status === "CLOSED" ? (
        <View className="flex-row items-center gap-2">
          <Icon icon={Lock} size={16} tone="muted" />
          <Text variant="caption" tone="muted" className="flex-1">
            {t("help.messages.closed")}
          </Text>
        </View>
      ) : (
        <View className="gap-2">
          <TextInput
            value={reply}
            onChangeText={setReply}
            placeholder={t("help.messages.replyPlaceholder")}
            accessibilityLabel={t("help.messages.replyPlaceholder")}
            maxLength={MAX_MESSAGE}
            multiline
            textAlignVertical="top"
            className="min-h-[52px] rounded-control border border-line bg-surface px-4 py-3 focus:border-primary dark:border-line-dark dark:bg-surface-dark dark:focus:border-primary-dark"
          />
          {failed ? (
            <Text variant="caption" tone="danger">
              {t("help.messages.replyFailed")}
            </Text>
          ) : null}
          {reply.trim() ? (
            <Button title={t("help.messages.sendReply")} icon={Send} loading={sending} onPress={send} />
          ) : null}
        </View>
      )}
    </Card>
  );
}
