import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Inbox, RefreshCw, TriangleAlert, WifiOff, type LucideIcon } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { Text } from "./Text";
import { Button } from "./Button";
import { toneColor, type IconTone } from "./Icon";
import { cn } from "./cn";

interface StateBaseProps {
  icon?: LucideIcon;
  title?: string;
  message?: string;
  /** Fill available space and centre (default true). Use false inside cards/lists. */
  fill?: boolean;
  className?: string;
}

function StateShell({
  icon: Glyph,
  iconTone,
  title,
  message,
  fill = true,
  className,
  children,
}: StateBaseProps & { iconTone: IconTone; children?: React.ReactNode }) {
  const { colors } = useResolvedTheme();
  return (
    <View className={cn("items-center justify-center px-8 py-10", fill && "flex-1", className)}>
      {Glyph ? (
        <View
          className={cn(
            "mb-4 h-16 w-16 items-center justify-center rounded-full",
            iconTone === "danger" ? "bg-danger-tint dark:bg-danger-tint-dark" : "bg-primary-tint dark:bg-primary-tint-dark",
          )}
        >
          <Glyph size={30} color={toneColor(iconTone, colors)} strokeWidth={1.8} />
        </View>
      ) : null}
      {title ? (
        <Text variant="h3" align="center">
          {title}
        </Text>
      ) : null}
      {message ? (
        <Text variant="callout" tone="muted" align="center" className="mt-1.5">
          {message}
        </Text>
      ) : null}
      {children ? <View className="mt-5 w-full max-w-[280px]">{children}</View> : null}
    </View>
  );
}

export interface EmptyStateProps extends StateBaseProps {
  actionLabel?: string;
  onAction?: () => void;
}

/** "Nothing here yet" with an optional single action. */
export function EmptyState({ icon = Inbox, actionLabel, onAction, ...rest }: EmptyStateProps) {
  return (
    <StateShell icon={icon} iconTone="primary" {...rest}>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} variant="secondary" /> : null}
    </StateShell>
  );
}

export interface ErrorStateProps extends StateBaseProps {
  onRetry?: () => void;
  retryLabel?: string;
}

/** Error with retry. Title/message default to generic copy. */
export function ErrorState({ icon = TriangleAlert, title, message, onRetry, retryLabel, ...rest }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <StateShell
      icon={icon}
      iconTone="danger"
      title={title ?? t("common.errorTitle")}
      message={message ?? t("common.errorMessage")}
      {...rest}
    >
      {onRetry ? <Button title={retryLabel ?? t("common.retry")} icon={RefreshCw} onPress={onRetry} /> : null}
    </StateShell>
  );
}

/** Offline variant of ErrorState. */
export function OfflineState({ onRetry, ...rest }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <ErrorState
      icon={WifiOff}
      title={t("common.noInternet")}
      message={t("common.noInternetMessage")}
      onRetry={onRetry}
      {...rest}
    />
  );
}

export interface LoadingStateProps {
  message?: string;
  fill?: boolean;
  size?: "small" | "large";
}

/** Centered spinner with optional message. Prefer Skeleton for lists. */
export function LoadingState({ message, fill = true, size = "large" }: LoadingStateProps) {
  const { colors } = useResolvedTheme();
  return (
    <View className={cn("items-center justify-center p-6", fill && "flex-1")}>
      <ActivityIndicator size={size} color={colors.primary} />
      {message ? (
        <Text variant="callout" tone="muted" align="center" className="mt-3">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
