import { Switch, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { ListItem } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

interface ToggleRowProps {
  label: string;
  description?: string;
  icon?: LucideIcon;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Last row in its group (no divider). */
  isLast?: boolean;
}

/** Settings row with a switch, built on the kit ListItem. */
export function ToggleRow({ label, description, icon, value, onValueChange, isLast = false }: ToggleRowProps) {
  const { colors } = useResolvedTheme();
  return (
    <ListItem
      title={label}
      subtitle={description}
      icon={icon}
      divider={!isLast}
      trailing={
        <View>
          <Switch
            accessibilityLabel={label}
            value={value}
            onValueChange={onValueChange}
            trackColor={{ false: colors.track, true: colors.primary }}
            thumbColor="white"
            ios_backgroundColor={colors.track}
          />
        </View>
      }
    />
  );
}
