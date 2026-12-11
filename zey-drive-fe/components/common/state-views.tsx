import { AlertCircle, Inbox, RefreshCw, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface StateViewProps {
  title: string
  description?: string
  icon?: LucideIcon
  action?: React.ReactNode
  className?: string
}

/** Empty list state. */
export function EmptyState({ title, description, icon: Icon = Inbox, action, className }: StateViewProps) {
  return (
    <div className={cn('flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-12 text-center', className)}>
      <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </span>
      <p className="mt-4 font-bold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Error state with an optional retry. */
export function ErrorState({ title, description, onRetry, retryLabel, className }: StateViewProps & { onRetry?: () => void; retryLabel?: string }) {
  return (
    <div className={cn('flex items-start gap-3 rounded-2xl bg-destructive-soft p-4 text-destructive-soft-foreground', className)} role="alert">
      <AlertCircle className="mt-0.5 size-5 shrink-0" />
      <div className="flex-1">
        <p className="font-bold">{title}</p>
        {description && <p className="mt-0.5 text-sm opacity-90">{description}</p>}
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="shrink-0">
          <RefreshCw />{retryLabel}
        </Button>
      )}
    </div>
  )
}
