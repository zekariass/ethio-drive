import type { ReactNode } from "react";
import { View } from "react-native";
import { Card, SectionHeader } from "@/components/ui";

interface SettingSectionProps {
  title: string;
  description?: string;
  /** Inner padding of the grouped card: "none" for ListItem/ToggleRow groups (default), "md" for controls. */
  padding?: "none" | "md";
  children: ReactNode;
}

/** Titled group of settings rows inside one card. */
export function SettingSection({ title, description, padding = "none", children }: SettingSectionProps) {
  return (
    <View>
      <SectionHeader title={title} subtitle={description} />
      <Card padding={padding} className="overflow-hidden">
        {children}
      </Card>
    </View>
  );
}
