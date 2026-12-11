import { LoadingState as UILoadingState } from "@/components/ui";

interface LoadingStateProps {
  message?: string;
  size?: "small" | "large";
}

/** Legacy adapter over `ui/LoadingState`. */
export function LoadingState({ message, size = "large" }: LoadingStateProps) {
  return <UILoadingState message={message} size={size} />;
}

/** @deprecated Use LoadingState instead */
export const LoadingIndicator = LoadingState;
