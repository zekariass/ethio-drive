import { Image, Pressable, View, type ImageSourcePropType } from "react-native";
import { Check, X } from "lucide-react-native";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { haptics } from "@/utils/haptics";
import { Text } from "./Text";
import { cn } from "./cn";

/** Ge'ez answer letters (CONTRACT §9). Index 0 → ሀ. */
export const OPTION_LETTERS = ["ሀ", "ለ", "ሐ", "መ", "ሠ", "ረ"] as const;
export const OPTION_LETTERS_LATIN = ["A", "B", "C", "D", "E", "F"] as const;

export type OptionState = "idle" | "selected" | "correct" | "wrong" | "dimmed";

export interface OptionCardProps {
  /** 0-based position; picks the letter badge. */
  index: number;
  text: string;
  state?: OptionState;
  onPress?: () => void;
  disabled?: boolean;
  /** Optional option image (uri). */
  imageUri?: string | null;
  /**
   * Optional option image as any image source: a bundled asset (number from
   * require) or { uri }. Takes precedence over imageUri. Use resolveMedia().
   */
  imageSource?: ImageSourcePropType | null;
  /** Use A B C … instead of ሀ ለ ሐ … (e.g. English UI). Default false. */
  latinLetters?: boolean;
  /** Haptic tick on press (default true). */
  haptic?: boolean;
  className?: string;
}

const container: Record<OptionState, string> = {
  idle: "border-line bg-surface dark:border-line-dark dark:bg-surface-dark",
  selected: "border-primary bg-primary-tint dark:border-primary-dark dark:bg-primary-tint-dark",
  correct: "border-success bg-success-tint dark:border-success-dark dark:bg-success-tint-dark",
  wrong: "border-danger bg-danger-tint dark:border-danger-dark dark:bg-danger-tint-dark",
  dimmed: "border-line bg-surface dark:border-line-dark dark:bg-surface-dark opacity-60",
};

const badge: Record<OptionState, string> = {
  idle: "border border-line bg-surface-muted dark:border-line-dark dark:bg-surface-muted-dark",
  selected: "bg-primary dark:bg-primary-dark",
  correct: "bg-success dark:bg-success-dark",
  wrong: "bg-danger dark:bg-danger-dark",
  dimmed: "border border-line bg-surface-muted dark:border-line-dark dark:bg-surface-muted-dark",
};

/**
 * Full-width answer card with a circled letter badge (ሀ ለ ሐ መ ሠ).
 * States: idle → selected (mock test) or correct / wrong / dimmed (practice feedback).
 *
 * @example
 * <OptionCard index={0} text={o.text} state={stateFor(o)} onPress={() => choose(o.id)} />
 */
export function OptionCard({
  index,
  text,
  state = "idle",
  onPress,
  disabled,
  imageUri,
  imageSource,
  latinLetters = false,
  haptic = true,
  className,
}: OptionCardProps) {
  const { isDark } = useResolvedTheme();
  const letter = (latinLetters ? OPTION_LETTERS_LATIN : OPTION_LETTERS)[index] ?? String(index + 1);
  const filledBadge = state === "selected" || state === "correct" || state === "wrong";

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: state === "selected" || state === "correct", disabled: !!disabled }}
      accessibilityLabel={`${letter}. ${text}`}
      disabled={disabled || !onPress}
      onPress={() => {
        if (haptic) haptics.selection();
        onPress?.();
      }}
      className={cn(
        "min-h-[56px] flex-row items-center gap-3 rounded-card border-2 px-4 py-3",
        container[state],
        !disabled && onPress && state === "idle" && "active:bg-surface-muted dark:active:bg-surface-muted-dark",
        className,
      )}
    >
      <View className={cn("h-9 w-9 items-center justify-center rounded-full", badge[state])}>
        {state === "correct" ? (
          <Check size={18} color={isDark ? "#0F172A" : "#FFFFFF"} strokeWidth={3} />
        ) : state === "wrong" ? (
          <X size={18} color={isDark ? "#0F172A" : "#FFFFFF"} strokeWidth={3} />
        ) : (
          <Text
            variant="bodyStrong"
            className={filledBadge ? "text-white dark:text-ink" : "text-muted dark:text-muted-dark"}
          >
            {letter}
          </Text>
        )}
      </View>
      <View className="flex-1">
        {imageSource || imageUri ? (
          <Image
            source={imageSource ?? { uri: imageUri as string }}
            resizeMode="contain"
            className="mb-2 h-28 w-full rounded-control"
          />
        ) : null}
        <Text variant="body" className={state === "idle" || state === "dimmed" ? "text-ink dark:text-ink-dark" : "text-ink dark:text-ink-dark font-medium"}>
          {text}
        </Text>
      </View>
    </Pressable>
  );
}
