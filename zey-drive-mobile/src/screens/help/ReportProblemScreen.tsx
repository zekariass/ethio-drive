import { useState } from "react";
import { Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import Constants from "expo-constants";
import { CircleCheck, Send } from "lucide-react-native";
import { Button, Card, Chip, Header, Icon, Screen, Text } from "@/components/ui";
import { ContactField } from "./HelpScreen";
import { PictureAttachments } from "@/components/report/PictureAttachments";
import { existingPictures } from "@/components/report/pictureFiles";
import { ISSUE_CATEGORIES, reportIssue, type IssueCategory } from "@/api/issues";
import { useAuthStore } from "@/store/auth";
import { isLocalUserId } from "@/services/auth/offlineAuth";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

const MAX_DESCRIPTION = 4000;

export function ReportProblemScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const params = useRoute<RouteProp<RootStackParamList, "ReportProblem">>().params;

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.userId);
  const email = useAuthStore((s) => s.email);
  const hasServerSession = isAuthenticated && !!userId && !isLocalUserId(userId);
  // without an email on the account there is no sure way to answer, so offer a field for it
  const askContact = !hasServerSession || !email;

  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState("");
  const [pictures, setPictures] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);

  const header = <Header title={t("report.title")} onBack={() => navigation.goBack()} />;

  const submit = async () => {
    setTried(true);
    if (!category || !description.trim() || sending) return;
    setSending(true);
    setFailure(null);
    // a phone that is short of storage empties app caches, where the picture copies are
    const kept = await existingPictures(pictures);
    if (kept.length < pictures.length) {
      setPictures(kept);
      setFailure(t("report.picturesRefused"));
      setSending(false);
      return;
    }
    try {
      const id = await reportIssue(
        {
          category,
          description: description.trim(),
          questionId: params?.questionId,
          contact: askContact && contact.trim() ? contact.trim() : undefined,
          page: params?.page ?? "Help",
          language: i18n.language?.slice(0, 2),
          appVersion: Constants.expoConfig?.version,
          platform: Platform.OS,
        },
        hasServerSession,
        pictures,
      );
      setSent(id);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      // no response at all: the phone is offline. The text stays in the form for another try.
      if (status === 429) setFailure(t("report.tooMany"));
      else if (status === 400 && pictures.length) setFailure(t("report.picturesRefused"));
      else setFailure(status ? t("report.failed") : t("common.noInternet"));
    } finally {
      setSending(false);
    }
  };

  if (sent !== null) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <View className="flex-1 items-center justify-center pb-10">
          <View className="mb-5 h-20 w-20 items-center justify-center rounded-full bg-success-tint dark:bg-success-tint-dark">
            <Icon icon={CircleCheck} size={40} tone="success" />
          </View>
          <Text variant="h2" align="center">
            {t("report.successTitle")}
          </Text>
          <Text tone="muted" align="center" className="mt-2">
            {t("report.successBody", { id: String(sent) })}
          </Text>
          <View className="mt-8 w-full max-w-[400px]">
            <Button title={t("report.done")} onPress={() => navigation.goBack()} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll keyboard edges={["top", "bottom"]} header={header} scrollProps={{ keyboardDismissMode: "interactive" }}>
      <View className="w-full max-w-[680px] self-center">
        <Text tone="muted" className="pt-2">
          {t("report.subtitle")}
        </Text>

        <Card padding="lg" className="mt-4 gap-4">
          {params?.questionId ? (
            <Text variant="bodyStrong">{t("report.aboutQuestion", { id: String(params.questionId) })}</Text>
          ) : null}

          <View>
            <Text variant="label" className="mb-1.5">
              {t("report.categoryLabel")}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {ISSUE_CATEGORIES.map((c) => (
                <Chip key={c} label={t(`report.categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>
            {tried && !category ? (
              <Text variant="caption" tone="danger" className="mt-1">
                {t("report.categoryRequired")}
              </Text>
            ) : null}
          </View>

          <ContactField
            label={t("report.descriptionLabel")}
            placeholder={t("report.descriptionPlaceholder")}
            value={description}
            onChangeText={setDescription}
            error={tried && !description.trim() ? t("report.descriptionRequired") : undefined}
            maxLength={MAX_DESCRIPTION}
            multiline
            textAlignVertical="top"
          />

          <PictureAttachments uris={pictures} onChange={setPictures} />

          {askContact ? (
            <View>
              <ContactField
                label={t("report.contactLabel")}
                value={contact}
                onChangeText={setContact}
                maxLength={255}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text variant="caption" tone="subtle" className="mt-1">
                {t("report.contactHint")}
              </Text>
            </View>
          ) : null}

          {failure ? (
            <Text variant="callout" tone="danger">
              {failure}
            </Text>
          ) : null}

          <Button title={sending ? t("report.sending") : t("report.submit")} icon={Send} loading={sending} onPress={submit} />
        </Card>
      </View>
    </Screen>
  );
}
