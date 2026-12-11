import { useCallback, useEffect, useRef, useState } from "react";
import { PanResponder, ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { Camera, Images, Signpost } from "lucide-react-native";
import {
  Button,
  EmptyState,
  ErrorState,
  Header,
  ProgressBar,
  Screen,
  SegmentedControl,
  Skeleton,
} from "@/components/ui";
import { LanguageButton } from "@/components/language";
import { SignAssetSection, SignCard, SignLightboxModal, SignNavFooter } from "@/components/traffic-signs";
import { useTrafficSignsStore } from "@/store/traffic-signs";
import { useLanguageStore } from "@/store/language";
import { fetchTrafficSignsByCategory } from "@/api/traffic-signs";
import { getCategoryName } from "@/utils/traffic-sign-utils";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";
import type { TrafficSignAsset, TrafficSignViewMode } from "@/types/traffic-signs";

type DetailRouteProp = RouteProp<RootStackParamList, "TrafficSignDetailScreen">;

const PAGE_SIZE = 10;
const MIN_SWIPE_DISTANCE = 50;

export function TrafficSignDetailScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { categoryId } = useRoute<DetailRouteProp>().params;
  const language = useLanguageStore((s) => s.language);

  const category = useTrafficSignsStore((s) => s.categories.find((c) => c.id === categoryId));
  const signs = useTrafficSignsStore((s) => s.signs);
  const currentSignIndex = useTrafficSignsStore((s) => s.currentSignIndex);
  const currentPage = useTrafficSignsStore((s) => s.currentPage);
  const totalPages = useTrafficSignsStore((s) => s.totalPages);
  const isLoading = useTrafficSignsStore((s) => s.isLoading);
  const error = useTrafficSignsStore((s) => s.error);
  const setSigns = useTrafficSignsStore((s) => s.setSigns);
  const appendSigns = useTrafficSignsStore((s) => s.appendSigns);
  const setCurrentCategoryId = useTrafficSignsStore((s) => s.setCurrentCategoryId);
  const nextSign = useTrafficSignsStore((s) => s.nextSign);
  const previousSign = useTrafficSignsStore((s) => s.previousSign);
  const setIsLoading = useTrafficSignsStore((s) => s.setIsLoading);
  const setError = useTrafficSignsStore((s) => s.setError);
  const reset = useTrafficSignsStore((s) => s.reset);

  const [lightboxAsset, setLightboxAsset] = useState<TrafficSignAsset | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [viewMode, setViewMode] = useState<TrafficSignViewMode>("card");
  const scrollRef = useRef<ScrollView>(null);

  const currentSign = signs[currentSignIndex] ?? null;
  const canGoNext = currentSignIndex < signs.length - 1 || currentPage < totalPages - 1;
  const canGoPrevious = currentSignIndex > 0;

  // First page (initial load and retry). `isCancelled` guards against unmount.
  const loadFirstPage = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchTrafficSignsByCategory(categoryId, 0, PAGE_SIZE);
        if (!isCancelled()) setSigns(data.content, data.page.number, data.page.totalPages);
      } catch (err: unknown) {
        if (!isCancelled()) setError(err instanceof Error ? err.message : t("trafficSigns.detail.failedToLoad"));
      } finally {
        if (!isCancelled()) setIsLoading(false);
      }
    },
    [categoryId, setError, setIsLoading, setSigns, t],
  );

  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    setCurrentCategoryId(categoryId);
    loadFirstPage(() => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  // Clear signs when leaving the screen.
  useEffect(() => () => reset(), [reset]);

  // Back to the top of the card whenever the sign changes.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentSignIndex]);

  const fetchNextPage = useCallback(async () => {
    if (isLoadingMore || currentPage >= totalPages - 1) return;
    setIsLoadingMore(true);
    try {
      const data = await fetchTrafficSignsByCategory(categoryId, currentPage + 1, PAGE_SIZE);
      appendSigns(data.content, data.page.number, data.page.totalPages);
    } catch {
      // Keep the current sign visible.
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, currentPage, totalPages, categoryId, appendSigns]);

  const handleNext = useCallback(async () => {
    if (currentSignIndex < signs.length - 1) {
      nextSign();
    } else if (currentPage < totalPages - 1) {
      await fetchNextPage();
      nextSign();
    }
  }, [currentSignIndex, signs.length, currentPage, totalPages, nextSign, fetchNextPage]);

  const handlePrevious = useCallback(() => {
    if (canGoPrevious) previousSign();
  }, [canGoPrevious, previousSign]);

  // Horizontal swipe → next / previous. Refs avoid stale closures in PanResponder.
  const handleNextRef = useRef(handleNext);
  const handlePreviousRef = useRef(handlePrevious);
  handleNextRef.current = handleNext;
  handlePreviousRef.current = handlePrevious;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10,
      onPanResponderRelease: (_, { dx }) => {
        if (Math.abs(dx) < MIN_SWIPE_DISTANCE) return;
        if (dx < 0) handleNextRef.current();
        else handlePreviousRef.current();
      },
    }),
  ).current;

  const goBack = useCallback(() => navigation.goBack(), [navigation]);

  const header = (
    <Header
      title={category ? getCategoryName(category, language) : t("trafficSigns.categories.title")}
      subtitle={signs.length > 0 ? `${currentSignIndex + 1} / ${signs.length}` : undefined}
      onBack={goBack}
      right={<LanguageButton />}
    />
  );

  if (isLoading) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <View className="gap-4 pt-4">
          <Skeleton height={56} radius={12} />
          <Skeleton height={260} radius={16} />
          <Skeleton height={20} width="60%" />
          <Skeleton height={16} />
          <Skeleton height={16} width="80%" />
        </View>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <ErrorState title={t("trafficSigns.detail.failedToLoad")} message={error} onRetry={() => loadFirstPage()} />
        <View className="pb-6">
          <Button title={t("trafficSigns.detail.backToCategories")} variant="ghost" onPress={goBack} />
        </View>
      </Screen>
    );
  }

  if (!currentSign) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <EmptyState
          icon={Signpost}
          title={t("trafficSigns.detail.noSignsTitle")}
          message={t("trafficSigns.detail.noSignsDescription")}
          actionLabel={t("trafficSigns.detail.backToCategories")}
          onAction={goBack}
        />
      </Screen>
    );
  }

  return (
    <Screen
      edges={["top", "bottom"]}
      padded={false}
      header={header}
      footer={
        <SignNavFooter
          current={currentSignIndex}
          total={signs.length}
          canGoPrevious={canGoPrevious}
          canGoNext={canGoNext}
          loadingMore={isLoadingMore}
          onPrevious={handlePrevious}
          onNext={handleNext}
        />
      }
    >
      <View className="gap-3 px-screen pb-3">
        <SegmentedControl
          options={[
            { value: "card", label: t("trafficSigns.detail.cardMode") },
            { value: "immersive", label: t("trafficSigns.detail.immersiveMode") },
          ]}
          value={viewMode}
          onChange={setViewMode}
        />
        <ProgressBar value={signs.length > 0 ? (currentSignIndex + 1) / signs.length : 0} height={4} />
      </View>

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="items-center px-screen pb-8 pt-1"
        showsVerticalScrollIndicator={false}
        {...panResponder.panHandlers}
      >
        <View className="w-full max-w-[680px]">
          <SignCard
            sign={currentSign}
            index={currentSignIndex}
            language={language}
            mode={viewMode}
            onImagePress={setLightboxAsset}
          />
          <SignAssetSection
            title={t("trafficSigns.detail.realLife")}
            icon={Camera}
            tone="primary"
            assets={currentSign.realLifeAssets ?? []}
            videoLabel={t("trafficSigns.detail.video")}
            onImagePress={setLightboxAsset}
          />
          <SignAssetSection
            title={t("trafficSigns.detail.additional")}
            icon={Images}
            tone="accent"
            assets={currentSign.additionalAssets ?? []}
            videoLabel={t("trafficSigns.detail.video")}
            onImagePress={setLightboxAsset}
          />
        </View>
      </ScrollView>

      <SignLightboxModal asset={lightboxAsset} onClose={() => setLightboxAsset(null)} />
    </Screen>
  );
}
