import { ErrorState, Screen } from "@/components/ui";

interface GenericErrorScreenProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

/**
 * Full-screen generic error view for unrecoverable / top-level errors.
 * Title and message default to the kit's generic copy.
 */
export function GenericErrorScreen({ title, message, onRetry }: GenericErrorScreenProps) {
  return (
    <Screen edges={["top", "bottom"]}>
      <ErrorState title={title} message={message} onRetry={onRetry} />
    </Screen>
  );
}
