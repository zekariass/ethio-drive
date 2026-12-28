"use client"

import * as React from 'react'
import { useParams } from 'next/navigation'
import { ArrowLeft, MessageSquarePlus, Pencil } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { adminApi, errorText } from '@/lib/admin/api'
import { formatPhone } from '@/lib/admin/ops'
import type { IssueCategory, IssueChange, IssueDetail, IssueSeverity, IssueStatus } from '@/lib/admin/types'
import { notifyIssuesChanged, roleLabel, useStaffRole } from '@/lib/admin/staff'
import { PicturesPanel } from '@/components/backoffice/issues/pictures'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { ASelect, ATextarea, ErrorBox, Field, LoadingBlock, PageHeader, Panel, Spinner, fmtDate, useLoad } from '@/components/backoffice/kit'
import { KV } from '@/components/backoffice/ops/table'
import {
  CATEGORIES, CATEGORY_LABEL, IssueDialog, IssueStatusPill, Options, SEVERITIES, SEVERITY_LABEL, SOURCE_LABEL,
  STATUSES, STATUS_LABEL, SeverityPill, personName,
} from '@/components/backoffice/issues/shared'

export default function IssuePage() {
  const id = Number(useParams<{ id: string }>().id)
  const issue = useLoad(() => adminApi.issue(id), [id])
  const back = (
    <Link href="/backoffice/issues" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" /> All issues
    </Link>
  )
  if (issue.error) return <div>{back}<ErrorBox error={issue.error} onRetry={issue.reload} /></div>
  if (!issue.data) return <LoadingBlock rows={8} />
  return <Detail data={issue.data} back={back} onSaved={(d) => issue.setData(() => d)} />
}

function Detail({ data, back, onSaved }: { data: IssueDetail; back: React.ReactNode; onSaved: (d: IssueDetail) => void }) {
  const { issue } = data
  const { isAdmin } = useStaffRole()
  const staff = useLoad(() => adminApi.issueStaff(), [])
  const [note, setNote] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [editing, setEditing] = React.useState(false)

  const run = async (action: () => Promise<IssueDetail>, done: string) => {
    setBusy(true)
    try {
      onSaved(await action())
      toast.success(done)
      notifyIssuesChanged()
      return true
    } catch (e) {
      toast.error('Could not save', errorText(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  const change = (c: IssueChange) => void run(() => adminApi.updateIssue(issue.id, c), 'Saved')

  const reporter = issue.reporter
  const context = [data.page, data.platform, data.appVersion && `app ${data.appVersion}`, data.language].filter(Boolean).join(' · ')

  return (
    <div>
      <PageHeader
        back={back}
        title={<span className="break-words">#{issue.id} {issue.title}</span>}
        description={<span className="flex flex-wrap items-center gap-2"><IssueStatusPill status={issue.status} /><SeverityPill severity={issue.severity} /><span>{CATEGORY_LABEL[issue.category]}</span></span>}
        actions={data.canEdit && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button>}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-4">
          <Panel title="Description">
            {data.description
              ? <p className="whitespace-pre-wrap break-words text-sm">{data.description}</p>
              : <p className="text-sm text-muted-foreground">No description.</p>}
            {data.questionId && (
              <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3 text-sm">
                <p className="text-xs font-semibold text-muted-foreground">About question #{data.questionId}</p>
                {data.questionText && <p className="mt-1 break-words">{data.questionText}</p>}
                <Link href={`/backoffice/content/questions/${data.questionId}`} className="mt-1 inline-block font-semibold text-primary hover:underline">Open the question</Link>
              </div>
            )}
          </Panel>

          <PicturesPanel
            data={data}
            busy={busy}
            onAdd={async (files) => { await run(() => adminApi.addIssuePictures(issue.id, files), 'Picture added') }}
            onRemove={(pictureId) => void run(() => adminApi.removeIssuePicture(issue.id, pictureId), 'Picture removed')}
          />

          <Panel title="Notes and history">
            {data.notes.length === 0 && <p className="mb-3 text-sm text-muted-foreground">Nothing yet.</p>}
            <ol className="mb-4 space-y-3">
              {data.notes.map((n) => (
                <li key={n.id} className={cn('rounded-xl text-sm', n.change ? 'text-muted-foreground' : 'bg-muted p-3')}>
                  <p className="whitespace-pre-wrap break-words">{n.body}</p>
                  <p className="mt-0.5 text-[11px] text-subtle-foreground">{n.author} · {fmtDate(n.createdAt)}</p>
                </li>
              ))}
            </ol>
            <ATextarea value={note} maxLength={4000} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the team…" aria-label="Note" />
            <div className="mt-2 flex justify-end">
              <Button size="sm" disabled={busy || !note.trim()} onClick={async () => { if (await run(() => adminApi.addIssueNote(issue.id, note.trim()), 'Note added')) setNote('') }}>
                {busy ? <Spinner /> : <MessageSquarePlus />} Add note
              </Button>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Triage">
            <div className="space-y-3">
              <Field label="Status" htmlFor="status">
                <ASelect id="status" value={issue.status} disabled={busy || !data.canChangeStatus} onChange={(e) => change({ status: e.target.value as IssueStatus })}>
                  <Options values={STATUSES} labels={STATUS_LABEL} />
                </ASelect>
              </Field>
              <Field label="Severity" htmlFor="severity">
                <ASelect id="severity" value={issue.severity} disabled={busy || !data.canEdit} onChange={(e) => change({ severity: e.target.value as IssueSeverity })}>
                  <Options values={SEVERITIES} labels={SEVERITY_LABEL} />
                </ASelect>
              </Field>
              <Field label="Category" htmlFor="category">
                <ASelect id="category" value={issue.category} disabled={busy || !data.canEdit} onChange={(e) => change({ category: e.target.value as IssueCategory })}>
                  <Options values={CATEGORIES} labels={CATEGORY_LABEL} />
                </ASelect>
              </Field>
              <Field label="Assigned to" htmlFor="assignee">
                <ASelect id="assignee" value={issue.assignee?.id ?? ''} disabled={busy || !data.canTriage} onChange={(e) => change({ assigneeId: e.target.value })}>
                  <option value="">Nobody</option>
                  {issue.assignee && !staff.data?.some((p) => p.id === issue.assignee?.id) && <option value={issue.assignee.id}>{issue.assignee.name}</option>}
                  {staff.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </ASelect>
              </Field>
            </div>
          </Panel>

          <Panel title="Details">
            <KV items={[
              ['Source', SOURCE_LABEL[issue.source]],
              ['Logged by', reporter && isAdmin
                ? <Link href={`/backoffice/users/${reporter.id}`} className="font-semibold text-primary hover:underline">{personName(reporter)}</Link>
                : `${personName(reporter)}${reporter?.role && reporter.role !== 'student' ? ` (${roleLabel(reporter.role)})` : ''}`],
              ...(reporter?.phone ? [['Phone', formatPhone(reporter.phone)] as [string, string]] : []),
              ...(reporter?.email ? [['Email', reporter.email] as [string, string]] : []),
              ...(data.contact ? [['Contact given', data.contact] as [string, string]] : []),
              ['Logged', fmtDate(issue.createdAt)],
              ['Updated', fmtDate(issue.updatedAt)],
              ...(data.resolvedAt ? [['Resolved', `${fmtDate(data.resolvedAt)} by ${data.resolvedBy}`] as [string, string]] : []),
              ...(context ? [['Seen on', context] as [string, string]] : []),
            ]} />
          </Panel>
        </div>
      </div>

      <IssueDialog
        open={editing}
        onOpenChange={setEditing}
        initial={{ title: issue.title, description: data.description, category: issue.category, severity: issue.severity }}
        onSave={async (d) => {
          onSaved(await adminApi.updateIssue(issue.id, { title: d.title, description: d.description, category: d.category, severity: d.severity }))
          toast.success('Saved')
        }}
      />
    </div>
  )
}
