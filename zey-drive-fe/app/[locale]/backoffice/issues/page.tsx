"use client"

import * as React from 'react'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Bug, Plus, Search, X } from 'lucide-react'
import { Link, useRouter } from '@/i18n/routing'
import { adminApi, errorText } from '@/lib/admin/api'
import type { IssueCategory, IssuePerson, IssueSeverity, IssueSource, IssueStats, IssueStatus } from '@/lib/admin/types'
import { notifyIssuesChanged, roleLabel, useStaffRole } from '@/lib/admin/staff'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { AInput, ASelect, Empty, ErrorBox, LoadingBlock, PageHeader, Pager, Panel, Stat, fmtDate, useDebounced, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, FilterChips, Td, Th, Tr } from '@/components/backoffice/ops/table'
import {
  CATEGORIES, CATEGORY_LABEL, IssueDialog, IssueStatusPill, Options, SEVERITIES, SEVERITY_LABEL, SOURCES, SOURCE_LABEL,
  STATUSES, STATUS_LABEL, SeverityPill, personName,
} from '@/components/backoffice/issues/shared'

const PAGE_SIZE = 25
const OPEN = 'NEW,IN_PROGRESS'

const STATUS_FILTERS = [
  { value: OPEN, label: 'Open' },
  ...STATUSES.map((s) => ({ value: s as string, label: STATUS_LABEL[s] })),
  { value: 'all', label: 'All' },
]

const PERIODS = [
  { value: '', label: 'All time' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
]

const sinceDays = (days: string) => (days ? new Date(Date.now() - Number(days) * 86_400_000).toISOString() : undefined)

type Params = Record<string, string>

/** The filters live in the address, so a filtered list survives the back button and can be linked to. */
function hrefFor(params: Params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()
  return `/backoffice/issues${query ? `?${query}` : ''}`
}

export default function IssuesPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={8} />}>
      <Issues />
    </Suspense>
  )
}

function Issues() {
  const router = useRouter()
  const search = useSearchParams()
  const params: Params = Object.fromEntries(search.entries())
  const summary = params.view === 'summary'
  const { isAdmin, isCoOwner } = useStaffRole()
  const staff = useLoad(() => adminApi.issueStaff(), [])
  const [creating, setCreating] = React.useState(false)
  const [version, setVersion] = React.useState(0)

  /** Changes filters; anything but a page change goes back to the first page. */
  const go = (change: Params) => router.replace(hrefFor({ ...params, page: '', ...change }), { scroll: false })

  return (
    <div>
      <PageHeader
        title="Issues"
        description="Problems logged by staff here, and reported by learners from the website and the app."
        actions={<Button size="sm" onClick={() => setCreating(true)}><Plus /> New issue</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterChips value={summary ? 'summary' : 'list'} onChange={(v) => go({ view: v === 'summary' ? 'summary' : '' })} options={[{ value: 'list', label: 'List' }, { value: 'summary', label: 'Summary' }]} />
        <ASelect className="w-40" aria-label="Logged in" value={params.days ?? ''} onChange={(e) => go({ days: e.target.value })}>
          {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </ASelect>
      </div>

      {summary
        ? <Summary days={params.days ?? ''} version={version} />
        : <List params={params} go={go} staff={staff.data ?? []} version={version} onNew={() => setCreating(true)} />}

      <IssueDialog
        open={creating}
        onOpenChange={setCreating}
        staff={isAdmin || isCoOwner ? staff.data : undefined}
        onSave={async (d, pictures) => {
          const saved = await adminApi.createIssue(d)
          toast.success(`Issue #${saved.issue.id} logged`)
          if (pictures.length) {
            // the issue exists now: a failed upload must not make the form log it again
            await adminApi.addIssuePictures(saved.issue.id, pictures)
              .catch((e) => toast.error(`Pictures were not added to #${saved.issue.id}`, errorText(e)))
          }
          notifyIssuesChanged()
          setVersion((v) => v + 1)
        }}
      />
    </div>
  )
}

function List({ params, go, staff, version, onNew }: {
  params: Params
  go: (change: Params) => void
  staff: IssuePerson[]
  version: number
  onNew: () => void
}) {
  const router = useRouter()
  const status = params.status || OPEN
  const page = Number(params.page || 0)
  const [text, setText] = React.useState(params.q ?? '')
  const q = useDebounced(text)
  React.useEffect(() => {
    if (q !== (params.q ?? '')) go({ q })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing should push the address
  }, [q])

  const list = useLoad(
    () => adminApi.issues({
      status: status === 'all' ? undefined : status, severity: params.severity, category: params.category, source: params.source,
      reporterId: params.reporter, assigneeId: params.assignee, q: params.q, from: sinceDays(params.days ?? ''), page, size: PAGE_SIZE,
    }),
    [status, params.severity, params.category, params.source, params.reporter, params.assignee, params.q, params.days, page, version],
  )
  const filtered = ['severity', 'category', 'source', 'reporter', 'assignee', 'q', 'days'].some((k) => params[k])

  return (
    <>
      <div className="mb-3 space-y-2">
        <FilterChips value={status} onChange={(v) => go({ status: v === OPEN ? '' : v })} options={STATUS_FILTERS} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
            <AInput className="ps-8" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search text or #number" aria-label="Search" />
          </div>
          <ASelect aria-label="Severity" value={params.severity ?? ''} onChange={(e) => go({ severity: e.target.value })}>
            <option value="">Any severity</option>
            <Options values={SEVERITIES} labels={SEVERITY_LABEL} />
          </ASelect>
          <ASelect aria-label="Category" value={params.category ?? ''} onChange={(e) => go({ category: e.target.value })}>
            <option value="">Any category</option>
            <Options values={CATEGORIES} labels={CATEGORY_LABEL} />
          </ASelect>
          <ASelect aria-label="Source" value={params.source ?? ''} onChange={(e) => go({ source: e.target.value })}>
            <option value="">Any source</option>
            <Options values={SOURCES} labels={SOURCE_LABEL} />
          </ASelect>
          <ASelect aria-label="Logged by" value={params.reporter ?? ''} onChange={(e) => go({ reporter: e.target.value })}>
            <option value="">Logged by anyone</option>
            {staff.map((p) => <option key={p.id} value={p.id}>Logged by {p.name}</option>)}
          </ASelect>
          <ASelect aria-label="Assigned to" value={params.assignee ?? ''} onChange={(e) => go({ assignee: e.target.value })}>
            <option value="">Assigned to anyone</option>
            {staff.map((p) => <option key={p.id} value={p.id}>Assigned to {p.name}</option>)}
          </ASelect>
        </div>
        {filtered && (
          <Button size="sm" variant="ghost" onClick={() => { setText(''); go({ severity: '', category: '', source: '', reporter: '', assignee: '', q: '', days: '' }) }}>
            <X /> Clear filters
          </Button>
        )}
      </div>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={8} />
      ) : list.data.items.length === 0 ? (
        <Empty
          icon={Bug}
          title={status === OPEN && !filtered ? 'No open issues' : 'Nothing matches'}
          description={status === OPEN && !filtered ? 'Issues logged here or reported by learners appear in this list.' : 'Try another status or clear the filters.'}
          action={<Button size="sm" variant="outline" onClick={onNew}><Plus /> New issue</Button>}
        />
      ) : (
        <>
          <DTable className={cn('bg-card', list.loading && 'opacity-60')}>
            <DHead>
              <Th>#</Th>
              <Th>Issue</Th>
              <Th>Severity</Th>
              <Th>Status</Th>
              <Th>Category</Th>
              <Th>Assigned to</Th>
              <Th>Logged</Th>
            </DHead>
            <tbody>
              {list.data.items.map((i) => (
                <Tr key={i.id} onClick={() => router.push(`/backoffice/issues/${i.id}`)}>
                  <Td className="tabular-nums text-muted-foreground">{i.id}</Td>
                  <Td className="w-full min-w-[14rem] max-w-0">
                    <span className="block truncate font-medium">{i.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{SOURCE_LABEL[i.source]} · {personName(i.reporter)}</span>
                  </Td>
                  <Td><SeverityPill severity={i.severity} /></Td>
                  <Td><IssueStatusPill status={i.status} /></Td>
                  <Td className="min-w-[8rem]">{CATEGORY_LABEL[i.category]}</Td>
                  <Td className="whitespace-nowrap">{i.assignee ? i.assignee.name : <span className="text-subtle-foreground">—</span>}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(i.createdAt, false)}</Td>
                </Tr>
              ))}
            </tbody>
          </DTable>
          <Pager page={list.data.page} totalPages={list.data.totalPages} total={list.data.totalElements} onPage={(p) => go({ page: p ? String(p) : '' })} />
        </>
      )}
    </>
  )
}

/** A count that opens the list filtered to what it counts. */
function Count({ value, to }: { value: number | undefined; to: Params }) {
  if (!value) return <span className="text-subtle-foreground">0</span>
  return <Link href={hrefFor(to)} className="font-semibold text-primary hover:underline">{value}</Link>
}

function Summary({ days, version }: { days: string; version: number }) {
  const stats = useLoad(() => adminApi.issueStats(sinceDays(days)), [days, version])
  if (stats.error) return <ErrorBox error={stats.error} onRetry={stats.reload} />
  if (!stats.data) return <LoadingBlock rows={8} />
  const s: IssueStats = stats.data
  const open = (c: Partial<Record<IssueStatus, number>> | undefined) => (c?.NEW ?? 0) + (c?.IN_PROGRESS ?? 0)

  return (
    <div className={cn('space-y-4', stats.loading && 'opacity-60')}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Open" value={open(s.byStatus)} hint={`of ${s.total} logged`} tone="primary" />
        <Stat label="New, not picked up" value={s.byStatus.NEW ?? 0} tone="warning" />
        <Stat label="Critical or high, open" value={open(s.bySeverity.CRITICAL) + open(s.bySeverity.HIGH)} tone="danger" />
        <Stat label="Resolved or closed" value={(s.byStatus.RESOLVED ?? 0) + (s.byStatus.CLOSED ?? 0)} tone="success" />
      </div>

      <Panel title="By staff member" description="Logged: what each person logged. Resolved: issues they resolved or closed." bodyClassName="p-0">
        <DTable className="rounded-none border-0">
          <DHead>
            <Th>Staff</Th>
            <Th align="right">Logged</Th>
            <Th align="right">Still open</Th>
            <Th align="right">Assigned, open</Th>
            <Th align="right">Resolved</Th>
          </DHead>
          <tbody>
            {s.staff.map((p) => (
              <Tr key={p.id}>
                <Td>
                  <span className="font-medium">{p.name}</span>
                  {p.role && <span className="ms-2 text-xs text-muted-foreground">{roleLabel(p.role)}</span>}
                </Td>
                <Td align="right"><Count value={p.logged} to={{ reporter: p.id, status: 'all', days }} /></Td>
                <Td align="right"><Count value={p.loggedOpen} to={{ reporter: p.id, days }} /></Td>
                <Td align="right"><Count value={p.assignedOpen} to={{ assignee: p.id, days }} /></Td>
                <Td align="right"><span className="tabular-nums">{p.resolved}</span></Td>
              </Tr>
            ))}
          </tbody>
        </DTable>
      </Panel>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Breakdown title="By severity" param="severity" keys={SEVERITIES} labels={SEVERITY_LABEL} counts={s.bySeverity} days={days} />
        <Breakdown title="By category" param="category" keys={CATEGORIES} labels={CATEGORY_LABEL} counts={s.byCategory} days={days} />
        <Breakdown title="By source" param="source" keys={SOURCES} labels={SOURCE_LABEL} counts={s.bySource} days={days} />
      </div>
    </div>
  )
}

/** One dimension against the four statuses. */
function Breakdown<K extends IssueSeverity | IssueCategory | IssueSource>({ title, param, keys, labels, counts, days }: {
  title: string
  param: string
  keys: K[]
  labels: Record<K, string>
  counts: Partial<Record<K, Partial<Record<IssueStatus, number>>>>
  days: string
}) {
  const sum = (c: Partial<Record<IssueStatus, number>> | undefined) => STATUSES.reduce((n, st) => n + (c?.[st] ?? 0), 0)
  return (
    <Panel title={title} bodyClassName="p-0">
      <DTable className="rounded-none border-0">
        <DHead>
          <Th />
          {STATUSES.map((st) => <Th key={st} align="right">{STATUS_LABEL[st]}</Th>)}
          <Th align="right">Total</Th>
        </DHead>
        <tbody>
          {keys.map((k) => (
            <Tr key={k}>
              <Td className="whitespace-nowrap font-medium">{labels[k]}</Td>
              {STATUSES.map((st) => <Td key={st} align="right"><Count value={counts[k]?.[st]} to={{ [param]: k, status: st, days }} /></Td>)}
              <Td align="right"><Count value={sum(counts[k])} to={{ [param]: k, status: 'all', days }} /></Td>
            </Tr>
          ))}
        </tbody>
      </DTable>
    </Panel>
  )
}
