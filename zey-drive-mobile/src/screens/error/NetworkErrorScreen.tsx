import { OfflineState, Screen } from "@/components/ui";

interface NetworkErrorScreenProps {
  onRetry?: () => void;
}

/**
 * Full-screen offline / network error view.
 * Use when the entire screen depends on a failed network call.
 */
export function NetworkErrorScreen({ onRetry }: NetworkErrorScreenProps) {
  return (
    <Screen edges={["top", "bottom"]}>
      <OfflineState onRetry={onRetry} />
    </Screen>
  );
}
