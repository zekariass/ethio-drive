"use client"

import * as React from 'react'
import { ArrowLeft, Inbox, Lock, LockOpen, Mail, Send, Smartphone } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { adminApi, errorText } from '@/lib/admin/api'
import { formatPhone } from '@/lib/admin/ops'
import type { SupportStatus, SupportThread } from '@/lib/admin/types'
import { useStaffRole } from '@/lib/admin/staff'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { ATextarea, Empty, ErrorBox, LoadingBlock, PageHeader, Pager, Spinner, StatusPill, fmtDate, useLoad } from '@/components/backoffice/kit'
import { FilterChips } from '@/components/backoffice/ops/table'

const PAGE_SIZE = 20
const MAX_REPLY = 5000

type Filter = SupportStatus | 'ALL'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'NEW', label: 'New' },
  { value: 'READ', label: 'Read, not answered' },
  { value: 'REPLIED', label: 'Answered' },
  { value: 'CLOSED', label: 'Closed' },
]

const STATUS: Record<SupportStatus, { tone: string; label: string }> = {
  NEW: { tone: 'pending', label: 'new' },
  READ: { tone: 'draft', label: 'read' },
  REPLIED: { tone: 'succeeded', label: 'answered' },
  CLOSED: { tone: 'inactive', label: 'closed' },
}

const senderName = (t: SupportThread) => t.userName || t.guestName || formatPhone(t.userPhone) || t.userEmail || t.guestEmail || 'Unknown'

/** Messages from learners (app and website) and visitors. Replies reach the learner in the app, and by email when there is one. */
export default function SupportPage() {
  const [filter, setFilter] = React.useState<Filter>('ALL')
  const [page, setPage] = React.useState(0)
  const [selectedId, setSelectedId] = React.useState<number | null>(null)
  const list = useLoad(() => adminApi.supportThreads({ status: filter === 'ALL' ? undefined : filter, page, size: PAGE_SIZE }), [filter, page])

  const selected = list.data?.items.find((t) => t.id === selectedId) ?? null
  const replace = (saved: SupportThread) =>
    list.setData((d) => (d ? { ...d, items: d.items.map((t) => (t.id === saved.id ? saved : t)) } : d))

  const open = async (t: SupportThread) => {
    setSelectedId(t.id)
    if (t.status !== 'NEW') return
    try {
      replace(await adminApi.setSupportStatus(t.id, 'READ'))
    } catch {
      // Only the "read" mark failed; the conversation is still usable.
    }
  }

  return (
    <div>
      <PageHeader title="Support" description="Messages from learners and visitors. Learners read your reply in the app under Help; it is also emailed when we have their address." />

      <div className="mb-3">
        <FilterChips value={filter} onChange={(v) => { setFilter(v); setPage(0); setSelectedId(null) }} options={FILTERS} />
      </div>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={8} />
      ) : list.data.items.length === 0 ? (
        <Empty icon={Inbox} title="No messages" description={filter === 'ALL' ? 'Messages sent from the app or the website appear here.' : 'Nothing with this status.'} />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(18rem,24rem)_1fr]">
          <div className={cn(selected && 'hidden lg:block')}>
            <ul className={cn('divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card', list.loading && 'opacity-60')}>
              {list.data.items.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => void open(t)}
                    aria-current={t.id === selectedId}
                    className={cn('block w-full p-3 text-start hover:bg-accent', t.id === selectedId && 'bg-primary-soft')}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn('truncate text-sm', t.status === 'NEW' ? 'font-bold' : 'font-medium')}>{senderName(t)}</span>
                      <StatusPill status={STATUS[t.status].tone} label={STATUS[t.status].label} />
                    </span>
                    <span className="mt-0.5 block truncate text-sm">{t.subject}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{t.messages.at(-1)?.message}</span>
                    <span className="mt-1 block text-[11px] text-subtle-foreground">{fmtDate(t.createdAt)} · {t.reference}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Pager page={list.data.page} totalPages={list.data.totalPages} total={list.data.totalElements} onPage={(p) => { setPage(p); setSelectedId(null) }} />
          </div>

          {selected ? (
            <Conversation key={selected.id} thread={selected} onChanged={replace} onBack={() => setSelectedId(null)} />
          ) : (
            <div className="hidden lg:block"><Empty icon={Inbox} title="Choose a message" /></div>
          )}
        </div>
      )}
    </div>
  )
}

function Conversation({ thread, onChanged, onBack }: { thread: SupportThread; onChanged: (t: SupportThread) => void; onBack: () => void }) {
  const [reply, setReply] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const { isAdmin } = useStaffRole()
  const closed = thread.status === 'CLOSED'
  const email = thread.userEmail || thread.guestEmail

  const run = async (action: () => Promise<SupportThread>, done: string) => {
    setBusy(true)
    try {
      onChanged(await action())
      toast.success(done)
      return true
    } catch (e) {
      toast.error('Could not save', errorText(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  const send = async () => {
    if (await run(() => adminApi.replySupport(thread.id, reply.trim()), 'Reply sent')) setReply('')
  }

  return (
    <section className="rounded-2xl border border-border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
        <div className="min-w-0">
          <button type="button" onClick={onBack} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground lg:hidden"><ArrowLeft className="size-4" /> All messages</button>
          <h2 className="break-words font-bold">{thread.subject}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {thread.userId && isAdmin
              ? <Link href={`/backoffice/users/${thread.userId}`} className="font-semibold text-primary hover:underline">{senderName(thread)}</Link>
              : <span className="font-semibold">{senderName(thread)}{thread.userId ? '' : ' (not signed in)'}</span>}
            {thread.userPhone && formatPhone(thread.userPhone) !== senderName(thread) && <span>{formatPhone(thread.userPhone)}</span>}
            {email && email !== senderName(thread) && <span>{email}</span>}
            <span>Ref {thread.reference}</span>
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => adminApi.setSupportStatus(thread.id, closed ? 'READ' : 'CLOSED'), closed ? 'Reopened' : 'Closed')}>
          {closed ? <><LockOpen /> Reopen</> : <><Lock /> Close</>}
        </Button>
      </header>

      <ol className="space-y-3 p-4">
        {thread.messages.map((m) => {
          const staff = m.senderType === 'ADMIN'
          return (
            <li key={m.id} className={cn('flex', staff && 'justify-end')}>
              <div className={cn('max-w-[85%] rounded-2xl px-3 py-2 text-sm', staff ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-muted')}>
                <p className="whitespace-pre-wrap break-words">{m.message}</p>
                <p className="mt-1 text-[11px] opacity-70">{staff ? 'Support' : senderName(thread)} · {fmtDate(m.createdAt)}</p>
              </div>
            </li>
          )
        })}
      </ol>

      <footer className="border-t border-border p-4">
        {closed ? (
          <p className="text-sm text-muted-foreground">This conversation is closed. Reopen it to reply.</p>
        ) : (
          <>
            <ATextarea value={reply} maxLength={MAX_REPLY} rows={4} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" aria-label="Reply" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {thread.userId && <><Smartphone className="size-3.5" /> shown in the app</>}
                {thread.userId && '·'}
                {email ? <><Mail className="size-3.5" /> emailed to {email}</> : 'no email address'}
              </span>
              <Button size="sm" disabled={busy || !reply.trim()} onClick={() => void send()}>{busy ? <Spinner /> : <Send />} Send reply</Button>
            </div>
          </>
        )}
      </footer>
    </section>
  )
}
