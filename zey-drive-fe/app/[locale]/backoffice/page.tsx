"use client"

import { Link } from '@/i18n/routing'
import { ArrowRight, ClipboardCheck, FilePlus2, Gauge, PackageOpen, Rocket, Receipt, Users } from 'lucide-react'
import { adminApi } from '@/lib/admin/api'
import { useReviewSummary } from '@/lib/admin/staff'
import { formatBirr } from '@/lib/billing/money'
import { isoDay } from '@/lib/admin/ops'
import { Button } from '@/components/ui/button'
import { ErrorBox, LoadingBlock, PageHeader, Panel, Stat, StatusPill, useLoad } from '@/components/backoffice/kit'
import { RevenueChart } from '@/components/backoffice/ops/revenue-chart'
import { cn } from '@/lib/utils'

export default function BackofficeDashboard() {
  const summary = useLoad(() => adminApi.billingSummary(isoDay(29), isoDay(0)), [])
  const coverage = useLoad(() => adminApi.coverage(), [])
  // The dashboard is admin only (the layout sends content staff to Questions).
  const review = useReviewSummary(true)

  const s = summary.data
  const toReview = s ? (s.paymentsCreatedByStatus['verification_pending'] ?? 0) + (s.paymentsCreatedByStatus['review_required'] ?? 0) : 0
  const c = coverage.data
  const pct = (n: number) => (c && c.totals.sections > 0 ? (n / c.totals.sections) * 100 : 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Revenue and usage for the last 30 days (Addis Ababa time), and how far the question bank covers the book."
        actions={
          <>
            <Button asChild size="sm" variant="outline"><Link href="/backoffice/content/import"><PackageOpen /> Import</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/backoffice/content/releases"><Rocket /> Publish release</Link></Button>
            <Button asChild size="sm"><Link href="/backoffice/content/questions/new"><FilePlus2 /> New question</Link></Button>
          </>
        }
      />

      {/* Content waiting for an admin */}
      <Panel
        title="Waiting for review"
        description="Questions from content staff and new signs from co-owners wait for your approval; staff edits to book sections and signs are live and listed for you to check."
        actions={<Button asChild size="sm" variant={review && review.total > 0 ? 'highlight' : 'outline'}><Link href="/backoffice/content/review"><ClipboardCheck /> Open review</Link></Button>}
      >
        {!review ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[92px] animate-pulse rounded-2xl bg-muted" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Questions waiting for approval"
              value={review.questionsInReview.toLocaleString()}
              tone={review.questionsInReview > 0 ? 'warning' : undefined}
              hint={review.questionsInReview > 0 ? 'Learners do not see them until approved' : 'Nothing waiting'}
            />
            <Stat
              label="New signs waiting for approval"
              value={review.signsWaiting.toLocaleString()}
              tone={review.signsWaiting > 0 ? 'warning' : undefined}
              hint={review.signsWaiting > 0 ? 'Learners do not see them until approved' : 'Nothing waiting'}
            />
            <Stat
              label="Live edits to check"
              value={review.changesToCheck.toLocaleString()}
              tone={review.changesToCheck > 0 ? 'warning' : undefined}
              hint={review.changesToCheck > 0 ? 'Book sections and signs changed by staff' : 'All checked'}
            />
          </div>
        )}
      </Panel>

      {/* Billing KPIs */}
      {summary.error ? (
        <ErrorBox error={summary.error} onRetry={summary.reload} title="Could not load billing summary" />
      ) : !s ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[92px] animate-pulse rounded-2xl bg-muted" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <Stat label="Revenue (30 days)" value={formatBirr(s.totals.revenueMinor, 'en')} tone="primary" hint={`${s.totals.payments} paid payments`} />
          <Stat label="Paying users" value={s.totals.payers.toLocaleString()} hint="distinct payers" />
          <Stat label="Paid premium" value={s.activePaidUsers.toLocaleString()} tone="success" hint={`of ${s.activeEntitledUsers} with premium now`} />
          <Stat label="Given free" value={s.activeFreeUsers.toLocaleString()} hint="premium now, no payment" />
          <Stat label="Devices seen (7 d)" value={s.devicesSeen.last7Days.toLocaleString()} hint={`${s.devicesSeen.users7Days} users`} />
          <Stat label="Devices seen (30 d)" value={s.devicesSeen.last30Days.toLocaleString()} hint={`${s.devicesSeen.users30Days} users`} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Revenue per day"
          description={s ? `${s.from} → ${s.to}` : undefined}
          actions={<Button asChild size="sm" variant="ghost"><Link href="/backoffice/billing/revenue">Details <ArrowRight /></Link></Button>}
        >
          {summary.error ? (
            <p className="text-sm text-muted-foreground">Unavailable.</p>
          ) : !s ? (
            <div className="h-[220px] animate-pulse rounded-xl bg-muted" />
          ) : s.byDay.length === 0 ? (
            <div className="flex h-[220px] flex-col items-center justify-center text-center text-sm text-muted-foreground">
              <Receipt className="mb-2 size-6" />
              No paid payments in this period yet.
            </div>
          ) : (
            <RevenueChart summary={s} />
          )}
        </Panel>

        <Panel
          title="Payments created by status"
          actions={<Button asChild size="sm" variant="ghost"><Link href="/backoffice/billing/payments">Review <ArrowRight /></Link></Button>}
        >
          {summary.error ? (
            <p className="text-sm text-muted-foreground">Unavailable.</p>
          ) : !s ? (
            <LoadingBlock rows={4} />
          ) : Object.keys(s.paymentsCreatedByStatus).length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments were created in the last 30 days.</p>
          ) : (
            <ul className="divide-y divide-border">
              {Object.entries(s.paymentsCreatedByStatus)
                .sort((a, b) => b[1] - a[1])
                .map(([status, n]) => (
                  <li key={status} className="flex items-center justify-between py-2">
                    <StatusPill status={status} />
                    <span className="font-semibold tabular-nums">{n.toLocaleString()}</span>
                  </li>
                ))}
            </ul>
          )}
          {s && toReview > 0 && (
            <Button asChild size="sm" variant="highlight" className="mt-3 w-full">
              <Link href="/backoffice/billing/payments?status=verification_pending,review_required">
                {toReview} {toReview === 1 ? 'payment needs' : 'payments need'} review
              </Link>
            </Button>
          )}
        </Panel>
      </div>

      {/* Content coverage */}
      <Panel
        title="Content coverage"
        description="Published questions per book section against the target (green ≥ target, amber ≥ 50 %, red below)."
        actions={
          <>
            <Button asChild size="sm" variant="ghost"><Link href="/backoffice/content/questions">Questions</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/backoffice/content/coverage"><Gauge /> Coverage</Link></Button>
          </>
        }
      >
        {coverage.error ? (
          <ErrorBox error={coverage.error} onRetry={coverage.reload} title="Could not load coverage" />
        ) : !c ? (
          <LoadingBlock rows={3} />
        ) : c.totals.sections === 0 ? (
          <p className="text-sm text-muted-foreground">No book sections yet. Import content or write the first section in Book.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Stat label="Sections" value={c.totals.sections} />
              <Stat label="Green" value={c.totals.green} tone="success" />
              <Stat label="Amber" value={c.totals.amber} tone="warning" />
              <Stat label="Red" value={c.totals.red} tone="danger" />
              <Stat
                label="Published / target"
                value={`${c.totals.published.toLocaleString()} / ${c.totals.target.toLocaleString()}`}
                hint={c.totals.target > 0 ? `${Math.round((c.totals.published / c.totals.target) * 100)} % of target` : undefined}
              />
            </div>
            <div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`${c.totals.green} green, ${c.totals.amber} amber, ${c.totals.red} red sections`}>
                <div className="bg-success" style={{ width: `${pct(c.totals.green)}%` }} />
                <div className="bg-warning" style={{ width: `${pct(c.totals.amber)}%` }} />
                <div className="bg-destructive" style={{ width: `${pct(c.totals.red)}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                {[
                  ['bg-success', 'Green', c.totals.green],
                  ['bg-warning', 'Amber', c.totals.amber],
                  ['bg-destructive', 'Red', c.totals.red],
                ].map(([cls, label, n]) => (
                  <span key={label as string} className="inline-flex items-center gap-1.5">
                    <span className={cn('size-2.5 rounded-full', cls as string)} />
                    {label} {n}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: '/backoffice/content/questions/new', icon: FilePlus2, title: 'Write a question', desc: 'Add a question to a book section' },
          { href: '/backoffice/content/import', icon: PackageOpen, title: 'Import content', desc: 'Upload a zip of zey-drive-content/' },
          { href: '/backoffice/content/releases', icon: Rocket, title: 'Publish a release', desc: 'Ship content to the mobile apps' },
          { href: '/backoffice/users', icon: Users, title: 'Users', desc: 'Entitlements, devices and activity' },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-card transition-colors hover:border-primary/40 hover:bg-primary-soft/30">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><q.icon className="size-4" /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">{q.title}</span>
              <span className="block text-xs text-muted-foreground">{q.desc}</span>
            </span>
            <ArrowRight className="ms-auto size-4 text-subtle-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </div>
  )
}
