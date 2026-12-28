"use client"

/** Labels, pills and the form shared by the issue list and the issue page. */
import * as React from 'react'
import { PicturePicker } from '@/components/report/picture-picker'
import { MAX_ISSUE_PICTURES, PICKER_TEXTS } from '@/components/backoffice/issues/pictures'
import type { IssueCategory, IssueDraft, IssuePerson, IssueSeverity, IssueSource, IssueStatus } from '@/lib/admin/types'
import { errorText } from '@/lib/admin/api'
import { formatPhone } from '@/lib/admin/ops'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/components/ui/toaster'
import { AInput, ASelect, ATextarea, Field, Spinner, StatusPill } from '@/components/backoffice/kit'

export const STATUS_LABEL: Record<IssueStatus, string> = { NEW: 'New', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', CLOSED: 'Closed' }
export const SEVERITY_LABEL: Record<IssueSeverity, string> = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' }
export const SOURCE_LABEL: Record<IssueSource, string> = { BACKOFFICE: 'Back office', WEB: 'Website', APP: 'App' }
export const CATEGORY_LABEL: Record<IssueCategory, string> = {
  TECHNICAL_ERROR: 'App or website problem',
  INCORRECT_ANSWER: 'Wrong answer',
  UNCLEAR_QUESTION: 'Unclear question',
  TRANSLATION_ERROR: 'Translation',
  CONTENT_ERROR: 'Book or sign content',
  PAYMENT: 'Payment',
  ACCOUNT: 'Account',
  SUGGESTION: 'Suggestion',
  OTHER: 'Other',
}

export const STATUSES = Object.keys(STATUS_LABEL) as IssueStatus[]
export const SEVERITIES = Object.keys(SEVERITY_LABEL) as IssueSeverity[]
export const SOURCES = Object.keys(SOURCE_LABEL) as IssueSource[]
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as IssueCategory[]

const STATUS_TONE: Record<IssueStatus, string> = { NEW: 'pending', IN_PROGRESS: 'machine', RESOLVED: 'succeeded', CLOSED: 'inactive' }
const SEVERITY_TONE: Record<IssueSeverity, string> = { CRITICAL: 'red', HIGH: 'amber', MEDIUM: 'draft', LOW: 'inactive' }

export const IssueStatusPill = ({ status }: { status: IssueStatus }) => <StatusPill status={STATUS_TONE[status]} label={STATUS_LABEL[status]} />
export const SeverityPill = ({ severity }: { severity: IssueSeverity }) => <StatusPill status={SEVERITY_TONE[severity]} label={SEVERITY_LABEL[severity]} />

export function personName(p: IssuePerson | null): string {
  if (!p) return 'Visitor'
  // a learner without a name is listed by phone number
  return p.phone && p.name.startsWith('Phone …') ? formatPhone(p.phone) || p.name : p.name
}

export function Options<T extends string>({ values, labels }: { values: T[]; labels: Record<T, string> }) {
  return <>{values.map((v) => <option key={v} value={v}>{labels[v]}</option>)}</>
}

const EMPTY: IssueDraft = { title: '', description: '', category: 'TECHNICAL_ERROR', severity: 'MEDIUM' }

/**
 * Log a new issue, or edit one. `staff` given: the form also offers an assignee.
 * `initial` given: an edit, so the question number is not asked.
 */
export function IssueDialog({ open, onOpenChange, initial, staff, onSave }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  initial?: IssueDraft
  staff?: IssuePerson[]
  onSave: (d: IssueDraft, pictures: File[]) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        {/* mounted with the dialog, so every opening starts from a fresh form */}
        <IssueForm initial={initial} staff={staff} onSave={onSave} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function IssueForm({ initial, staff, onSave, onClose }: {
  initial?: IssueDraft
  staff?: IssuePerson[]
  onSave: (d: IssueDraft, pictures: File[]) => Promise<void>
  onClose: () => void
}) {
  const [pictures, setPictures] = React.useState<File[]>([])
  const [draft, setDraft] = React.useState<IssueDraft>(initial ?? EMPTY)
  const [question, setQuestion] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const set = <K extends keyof IssueDraft>(key: K, value: IssueDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const badQuestion = question.trim() !== '' && !/^\d{1,15}$/.test(question.trim())

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.title.trim() || badQuestion) return
    setBusy(true)
    try {
      await onSave({ ...draft, questionId: question.trim() ? Number(question.trim()) : undefined }, pictures)
      onClose()
    } catch (err) {
      toast.error('Could not save', errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{initial ? 'Edit issue' : 'New issue'}</DialogTitle>
        <DialogDescription>Say what is wrong, where, and how to see it.</DialogDescription>
      </DialogHeader>
      <Field label="Title" htmlFor="issue-title" required>
        <AInput id="issue-title" value={draft.title} maxLength={200} autoFocus onChange={(e) => set('title', e.target.value)} />
      </Field>
      <Field label="Description" htmlFor="issue-description">
        <ATextarea id="issue-description" value={draft.description} maxLength={4000} rows={5} onChange={(e) => set('description', e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="issue-category">
          <ASelect id="issue-category" value={draft.category} onChange={(e) => set('category', e.target.value as IssueCategory)}>
            <Options values={CATEGORIES} labels={CATEGORY_LABEL} />
          </ASelect>
        </Field>
        <Field label="Severity" htmlFor="issue-severity">
          <ASelect id="issue-severity" value={draft.severity} onChange={(e) => set('severity', e.target.value as IssueSeverity)}>
            <Options values={SEVERITIES} labels={SEVERITY_LABEL} />
          </ASelect>
        </Field>
        {!initial && (
          <Field label="Question number" htmlFor="issue-question" hint="Optional" error={badQuestion ? 'Digits only' : undefined}>
            <AInput id="issue-question" value={question} inputMode="numeric" aria-invalid={badQuestion} onChange={(e) => setQuestion(e.target.value)} />
          </Field>
        )}
        {staff && (
          <Field label="Assign to" htmlFor="issue-assignee">
            <ASelect id="issue-assignee" value={draft.assigneeId ?? ''} onChange={(e) => set('assigneeId', e.target.value || null)}>
              <option value="">Nobody yet</option>
              {staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </ASelect>
          </Field>
        )}
      </div>
      {!initial && <PicturePicker files={pictures} onChange={setPictures} max={MAX_ISSUE_PICTURES} texts={PICKER_TEXTS} />}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy || !draft.title.trim() || badQuestion}>{busy && <Spinner />} {initial ? 'Save' : 'Log issue'}</Button>
      </DialogFooter>
    </form>
  )
}
