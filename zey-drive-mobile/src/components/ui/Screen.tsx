import { useContext, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  View,
  type ScrollViewProps,
} from "react-native";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { cn } from "./cn";
import { GradientBackground } from "./GradientBackground";

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (default false). */
  scroll?: boolean;
  /** Horizontal padding of 20 (default true). */
  padded?: boolean;
  /**
   * Safe-area edges. Leave it out and the screen picks them: ["top"] above the tab bar (the tab bar
   * already clears the system navigation bar) and ["top","bottom"] everywhere else, so content never
   * sits behind the Android navigation bar or the iOS home indicator. Pass edges only to opt out.
   */
  edges?: Edge[];
  /** Fixed element above the scroll area (e.g. <Header/>). */
  header?: ReactNode;
  /** Fixed element below the scroll area (e.g. a CTA bar). */
  footer?: ReactNode;
  /** Pull to refresh (scroll only). */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Avoid the keyboard (forms). */
  keyboard?: boolean;
  /** Background: canvas (default) or surface. */
  background?: "canvas" | "surface";
  contentClassName?: string;
  className?: string;
  scrollProps?: Omit<ScrollViewProps, "children">;
}

/**
 * Screen scaffold: safe area + themed background + optional scroll, header and footer.
 *
 * @example
 * <Screen scroll header={<Header title={t("x")} onBack={goBack} />}>…</Screen>
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges,
  header,
  footer,
  refreshing,
  onRefresh,
  keyboard = false,
  background = "canvas",
  contentClassName,
  className,
  scrollProps,
}: ScreenProps) {
  const { colors } = useResolvedTheme();
  const insideTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const safeEdges: Edge[] = edges ?? (insideTabs ? ["top"] : ["top", "bottom"]);
  const isCanvas = background === "canvas";
  const bg = isCanvas ? "bg-canvas dark:bg-canvas-dark" : "bg-surface dark:bg-surface-dark";
  const pad = padded ? "px-screen" : "";

  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerClassName={cn(pad, "pb-8", contentClassName)}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        ) : undefined
      }
      {...scrollProps}
    >
      {children}
    </ScrollView>
  ) : (
    <View className={cn("flex-1", pad, contentClassName)}>{children}</View>
  );

  const inner = (
    <>
      {header}
      {body}
      {footer}
    </>
  );

  return (
    <SafeAreaView edges={safeEdges} className={cn("flex-1", bg, className)}>
      {isCanvas ? <GradientBackground /> : null}
      {keyboard ? (
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

/** Sticky bottom bar for primary CTAs, with a hairline on top. */
export function ScreenFooter({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <View
      className={cn(
        "border-t border-line dark:border-line-dark bg-surface dark:bg-surface-dark px-screen pt-3 pb-4",
        className,
      )}
    >
      {children}
    </View>
  );
}
