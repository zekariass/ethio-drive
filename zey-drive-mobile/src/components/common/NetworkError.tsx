import { OfflineState } from "@/components/ui";

interface NetworkErrorStateProps {
  onRetry?: () => void;
}

/** Legacy adapter over `ui/OfflineState`. */
export function NetworkErrorState({ onRetry }: NetworkErrorStateProps) {
  return <OfflineState onRetry={onRetry} />;
}

/** @deprecated Use NetworkErrorState instead */
export const NetworkError = NetworkErrorState;
