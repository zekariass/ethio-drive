import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { cn } from "./cn";
import { haptics } from "@/utils/haptics";

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string | number> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * 2–4 mutually exclusive options in a pill track (e.g. All / Incorrect, Light / Dark / System).
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      className={cn("flex-row rounded-control bg-surface-muted dark:bg-surface-muted-dark p-1", className)}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) {
                haptics.selection();
                onChange(opt.value);
              }
            }}
            className={cn(
              "min-h-[40px] flex-1 items-center justify-center rounded-[10px] px-2",
              selected && "bg-surface dark:bg-surface-dark",
            )}
            style={
              selected
                ? { shadowColor: "#0F172A", shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }
                : undefined
            }
          >
            <Text
              variant="label"
              tone={selected ? "default" : "muted"}
              numberOfLines={1}
              align="center"
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
