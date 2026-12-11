import type { ReactNode } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/ui";

/** Building blocks for long-form legal/info pages. */
export function SectionHeading({ children }: { children: string }) {
  return (
    <Text variant="h3" accessibilityRole="header" className="mb-2 mt-6">
      {children}
    </Text>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return (
    <Text variant="body" tone="muted" className="mb-3">
      {children}
    </Text>
  );
}

export function BulletItem({ children }: { children: ReactNode }) {
  return (
    <View className="mb-1.5 flex-row ps-1">
      <Text variant="body" tone="primary" className="me-2">
        •
      </Text>
      <Text variant="body" tone="muted" className="flex-1">
        {children}
      </Text>
    </View>
  );
}

export function SubHeading({ children }: { children: string }) {
  return (
    <Text variant="bodyStrong" className="mb-1 mt-4">
      {children}
    </Text>
  );
}

export function LinkText({ href, children }: { href: string; children: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(href)} hitSlop={8}>
      <Text variant="body" tone="primary" className="underline">
        {children}
      </Text>
    </Pressable>
  );
}
