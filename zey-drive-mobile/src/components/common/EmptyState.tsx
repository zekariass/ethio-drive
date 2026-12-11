import { EmptyState as UIEmptyState } from "@/components/ui";

interface EmptyStateProps {
  /** @deprecated emoji icons are no longer rendered; the kit uses lucide icons. */
  icon?: string;
  title?: string;
  message: string;
}

/** Legacy adapter over `ui/EmptyState`. Prefer importing from `@/components/ui`. */
export function EmptyState({ title, message }: EmptyStateProps) {
  return <UIEmptyState title={title} message={message} />;
}
