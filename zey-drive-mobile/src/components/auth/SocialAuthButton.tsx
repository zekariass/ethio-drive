import { ActivityIndicator, Pressable, View } from "react-native";
import { Apple } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface SocialAuthButtonProps {
  provider: "google" | "apple";
  label: string;
  onPress: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Provider mark. Lucide has no brand logos, so Google gets a simple "G" badge. */
function ProviderMark({ provider }: { provider: SocialAuthButtonProps["provider"] }) {
  const { colors } = useResolvedTheme();
  if (provider === "apple") {
    return <Apple size={20} color={colors.text} strokeWidth={2} />;
  }
  return (
    <View className="h-6 w-6 items-center justify-center rounded-full border border-line dark:border-line-dark">
      <Text variant="captionStrong" className="text-ink dark:text-ink-dark">
        G
      </Text>
    </View>
  );
}

/** Secondary-style "Continue with Google / Apple" button (48dp+). */
export function SocialAuthButton({ provider, label, onPress, isLoading, disabled, className }: SocialAuthButtonProps) {
  const { colors } = useResolvedTheme();
  const isDisabled = !!(isLoading || disabled);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: !!isLoading }}
      onPress={onPress}
      disabled={isDisabled}
      className={cn(
        "min-h-[52px] flex-row items-center justify-center rounded-control border border-line bg-surface px-5",
        "active:bg-surface-muted dark:border-line-dark dark:bg-surface-dark dark:active:bg-surface-muted-dark",
        isDisabled && "opacity-50",
        className,
      )}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.textSecondary} />
      ) : (
        <View className="flex-row items-center gap-3">
          <ProviderMark provider={provider} />
          <Text variant="bodyStrong" numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
