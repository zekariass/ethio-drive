import { ErrorState as UIErrorState } from "@/components/ui";

interface ErrorStateProps {
  /** @deprecated emoji icons are no longer rendered. */
  icon?: string;
  title?: string;
  message?: string;
  onRetry?: () => void;
}

/** Legacy adapter over `ui/ErrorState`. Prefer importing from `@/components/ui`. */
export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return <UIErrorState title={title} message={message} onRetry={onRetry} />;
}
