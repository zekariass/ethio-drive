import type { ReactNode } from "react";
import { Modal as RNModal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { IconButton } from "./Button";

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Sticky footer (actions). */
  footer?: ReactNode;
  /** Wrap children in a ScrollView (default true). */
  scroll?: boolean;
}

/**
 * Bottom sheet (radius 24) on top of RN Modal. Tap the scrim or X to close.
 *
 * @example <Sheet visible={open} onClose={close} title={t("profile.language")}>…</Sheet>
 */
export function Sheet({ visible, onClose, title, subtitle, children, footer, scroll = true }: SheetProps) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const { colors } = useResolvedTheme();
  const { t } = useTranslation();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType={reduce ? "none" : "slide"}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 justify-end">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          onPress={onClose}
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
        />
        <View
          className="max-h-[88%] rounded-t-sheet bg-surface dark:bg-surface-dark"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="items-center pt-2">
            <View className="h-1 w-10 rounded-full bg-line dark:bg-line-dark" />
          </View>
          {title ? (
            <View className="flex-row items-start px-5 pt-3 pb-2">
              <View className="flex-1 pe-2">
                <Text variant="h2">{title}</Text>
                {subtitle ? (
                  <Text variant="callout" tone="muted" className="mt-0.5">
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <IconButton icon={X} accessibilityLabel={t("common.close")} onPress={onClose} />
            </View>
          ) : null}
          {scroll ? (
            <ScrollView className="px-5" contentContainerClassName="pb-4" keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View className="px-5 pb-4">{children}</View>
          )}
          {footer ? <View className="px-5 pt-2">{footer}</View> : null}
        </View>
      </View>
    </RNModal>
  );
}

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  children?: ReactNode;
  /** Action buttons, stacked vertically. */
  actions?: ReactNode;
  /** Optional illustration/icon above the title. */
  icon?: ReactNode;
}

/**
 * Centred confirm dialog (radius 24).
 *
 * @example
 * <Dialog visible title={t("profile.logout.confirmTitle")} actions={<><Button …/><Button variant="ghost" …/></>} />
 */
export function Dialog({ visible, onClose, title, message, children, actions, icon }: DialogProps) {
  const reduce = useReduceMotion();
  const { colors } = useResolvedTheme();
  return (
    <RNModal visible={visible} transparent animationType={reduce ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 items-center justify-center px-6">
        <Pressable onPress={onClose} className="absolute inset-0" style={{ backgroundColor: colors.overlay }} />
        <View className="w-full max-w-[400px] rounded-sheet bg-surface dark:bg-surface-dark p-6">
          {icon ? <View className="mb-3 items-center">{icon}</View> : null}
          <Text variant="h2" align="center">
            {title}
          </Text>
          {message ? (
            <Text variant="body" tone="muted" align="center" className="mt-2">
              {message}
            </Text>
          ) : null}
          {children}
          {actions ? <View className="mt-5 gap-2">{actions}</View> : null}
        </View>
      </View>
    </RNModal>
  );
}

/** @deprecated use Sheet or Dialog. Kept for older imports. */
export function Modal(props: { visible: boolean; onRequestClose?: () => void; children: ReactNode; transparent?: boolean; animationType?: "none" | "slide" | "fade" }) {
  return (
    <RNModal {...props}>
      <View className="flex-1">{props.children}</View>
    </RNModal>
  );
}

export { X as CloseIcon };
