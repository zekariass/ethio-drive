import { AlertCircle } from 'lucide-react'
import { Label } from '@/components/ui/label'

/** Id of the error message for a field, for aria-describedby. */
export const fieldErrorId = (id: string) => `${id}-error`

/** Props that link an input to its error message. */
export function fieldA11y(id: string, error?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? fieldErrorId(id) : undefined,
  } as const
}

interface FormFieldProps {
  id: string
  label: string
  error?: string
  /** Shown on the right of the label, e.g. a "Forgot password?" link. */
  action?: React.ReactNode
  children: React.ReactNode
}

/** Label, control and inline error message. */
export function FormField({ id, label, error, action, children }: FormFieldProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {action}
      </div>
      {children}
      {error && (
        <p id={fieldErrorId(id)} className="flex items-center gap-1.5 text-sm font-medium text-destructive">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}
