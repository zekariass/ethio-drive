import { View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BookOpen, ImageOff, Lock, ZoomIn } from "lucide-react-native";
import { Badge, Button, Card, ErrorState, Header, LockOverlay, Screen, ScreenFooter, Skeleton, Text } from "@/components/ui";
import { MediaImage } from "@/components/media/MediaImage";
import { SectionPager } from "@/components/learn/ReaderParts";
import { loadSignDetail } from "@/components/learn/queries";
import { isSignLocked, useEntitlement, useLocalQuery } from "@/offline";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

/** One traffic sign: big zoomable picture, meaning, link into the handbook, prev/next in its category. */
export function SignDetailScreen() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const navigation = useNavigation<AppNavigation>();
  const { signId } = useRoute<RouteProp<RootStackParamList, "SignDetail">>().params;
  const { data, loading } = useLocalQuery(() => loadSignDetail(signId), [signId], ["content"]);
  const sign = data?.sign ?? null;
  const ent = useEntitlement();
  const locked = sign ? isSignLocked(ent, sign) : false;

  const header = (
    <Header
      title={data?.category?.name ?? t("signsOffline.title")}
      subtitle={data && data.total > 0 ? t("signsOffline.position", { index: data.index + 1, total: data.total }) : undefined}
      onBack={navigation.goBack}
    />
  );

  if (loading && !data) {
    return (
      <Screen header={header} contentClassName="gap-4 pt-2">
        <Skeleton width="100%" height={260} radius={20} />
        <Skeleton width="60%" height={28} />
        <Skeleton width="100%" height={80} />
      </Screen>
    );
  }

  if (!sign) {
    return (
      <Screen header={header}>
        <ErrorState icon={ImageOff} title={t("signsOffline.missingTitle")} message={t("signsOffline.missing")} fill />
      </Screen>
    );
  }

  const go = (id: number) => navigation.replace("SignDetail", { signId: id });

  return (
    <Screen
      scroll
      header={header}
      contentClassName="gap-4 pt-2 pb-8"
      footer={
        data && (data.prev || data.next) ? (
          <ScreenFooter>
            <SectionPager
              prev={data.prev ? { title: data.prev.name } : null}
              next={data.next ? { title: data.next.name } : null}
              onPrev={() => data.prev && go(data.prev.id)}
              onNext={() => data.next && go(data.next.id)}
            />
          </ScreenFooter>
        ) : undefined
      }
    >
      {locked ? null : (
        <Card variant="outlined" padding="lg" className="items-center">
          <MediaImage mediaKey={sign.mediaKey} alt={sign.name} size={220} zoomable />
          <View className="mt-3 flex-row items-center gap-1.5">
            <ZoomIn size={14} color={colors.textTertiary} />
            <Text variant="caption" tone="subtle">
              {t("signsOffline.tapToZoom")}
            </Text>
          </View>
        </Card>
      )}

      <View className="gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          {sign.code ? <Badge label={sign.code} tone="neutral" /> : null}
          {locked ? (
            <Badge label={t("learnOffline.premium")} tone="accent" icon={Lock} />
          ) : (
            <Badge label={t("common.free")} tone="success" />
          )}
        </View>
        <Text variant="h1">{sign.name}</Text>
      </View>

      {locked ? (
        <LockOverlay
          title={t("signsOffline.lockedTitle")}
          message={t("signsOffline.lockedMessage")}
          onUnlock={() => navigation.navigate("PaywallScreen")}
        />
      ) : null}

      {!locked && sign.description ? (
        <View className="gap-1.5">
          <Text variant="captionStrong" tone="muted">
            {t("signsOffline.meaning")}
          </Text>
          <Text variant="body">{sign.description}</Text>
        </View>
      ) : null}

      {!locked && sign.sectionId ? (
        <Button
          title={sign.section ? t("signsOffline.readInBook", { chapter: sign.section.bookNumber, lesson: sign.section.lesson }) : t("signsOffline.readInBookPlain")}
          variant="secondary"
          icon={BookOpen}
          onPress={() => navigation.navigate("SectionReader", { sectionId: sign.sectionId! })}
        />
      ) : null}
    </Screen>
  );
}
