import { View, type ViewProps } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { GradientBackground } from "@/components/ui/GradientBackground";

interface AppScreenProps extends ViewProps {
  children: React.ReactNode;
  /** Use safe area insets (default: true) */
  safe?: boolean;
  /** Horizontal padding of 20 (default: none) */
  padded?: boolean;
  /** Which edges to apply safe-area insets to (default: all) */
  edges?: Edge[];
}

/**
 * Legacy root wrapper (themed canvas + safe area). New screens should use
 * `Screen` from `@/components/ui`.
 */
export function AppScreen({ children, safe = true, padded = false, edges, className, ...props }: AppScreenProps) {
  const baseClass = `flex-1 bg-canvas dark:bg-canvas-dark${padded ? " px-screen" : ""}`;
  const combinedClass = className ? `${baseClass} ${className}` : baseClass;

  if (safe) {
    return (
      <SafeAreaView className={combinedClass} edges={edges} {...props}>
        <GradientBackground />
        {children}
      </SafeAreaView>
    );
  }
  return (
    <View className={combinedClass} {...props}>
      <GradientBackground />
      {children}
    </View>
  );
}
