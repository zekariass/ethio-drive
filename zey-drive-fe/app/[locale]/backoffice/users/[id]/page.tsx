"use client"

import * as React from 'react'
import { useParams } from 'next/navigation'
import { Link } from '@/i18n/routing'
import { ArrowLeft, Ban, Gift, MonitorSmartphone, RotateCcw, ShieldCheck, UserCheck, UserX } from 'lucide-react'
import { adminApi, errorText } from '@/lib/admin/api'
import { fmtDuration, formatPhone, paymentsAllStatuses } from '@/lib/admin/ops'
import { useAuthStore } from '@/lib/store'
import { formatBirr } from '@/lib/billing/money'
import type { DeviceAdmin, EntitlementAdmin, UserDetail } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { ASelect, ConfirmDialog, Empty, ErrorBox, LoadingBlock, PageHeader, Panel, Stat, StatusPill, fmtDate, useLoad } from '@/components/backoffice/kit'
import { CopyButton } from '@/components/backoffice/pickers'
import { DHead, DTable, KV, Td, Th, Tr } from '@/components/backoffice/ops/table'
import { GrantDialog } from '@/components/backoffice/ops/grant-dialog'
import { PaymentDetailDialog } from '@/components/backoffice/ops/payment-detail'
import type { PaymentAdmin } from '@/lib/admin/types'

/** Extra activity fields returned by BE-3 (`/admin/users/{id}/activity`). */
interface ActivityExtra {
  freeMockTests?: { used: number; allowed: number }
  lastOccurredAt?: string | null
}

const ROLE_OPTIONS = [
  { value: 'student', label: 'Learner', effect: 'The user loses back office access.' },
  { value: 'data_entry', label: 'Data entry', effect: 'Writes questions (an admin approves them before learners see them), edits the wording and pictures of book sections and signs, and uploads new pictures. No access to payments, users, settings, free access or releases.' },
  { value: 'co_owner', label: 'Co-owner', effect: 'Everything Data entry can do, plus: revenue totals, approve or reject waiting payments, see payment methods, answer support messages and manage referrals. No refunds, free access, users, prices or settings.' },
  { value: 'admin', label: 'Admin', effect: 'Can do everything: approves content, publishes releases and manages free access, packages, payments, users and settings.' },
]

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const user = useLoad(() => adminApi.user(id), [id])
  const activity = useLoad(() => adminApi.activity(id), [id])
  const devices = useLoad(() => adminApi.devices(id), [id])
  const entitlements = useLoad(() => adminApi.entitlements().then((xs) => xs.filter((e) => e.userId === id).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))), [id])
  const payments = useLoad(() => paymentsAllStatuses({ userId: id, size: 50 }), [id])
  const mocks = useLoad(() => adminApi.mockTests({ userId: id, size: 10 }), [id])

  const [grantOpen, setGrantOpen] = React.useState(false)
  const me = useAuthStore((s) => s.user)
  const [statusOpen, setStatusOpen] = React.useState(false)
  const [roleTarget, setRoleTarget] = React.useState<string | null>(null)
  const [deviceAction, setDeviceAction] = React.useState<{ device: DeviceAdmin; action: 'revoke' | 'restore' } | null>(null)
  const [payment, setPayment] = React.useState<PaymentAdmin | null>(null)

  const u = user.data
  const a = activity.data as (typeof activity.data & ActivityExtra) | undefined

  if (user.error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorBox error={user.error} onRetry={user.reload} title="Could not load user" />
      </div>
    )
  }
  if (!u) return <LoadingBlock rows={10} />

  const roleNow = (u.role ?? '').toLowerCase()
  const isSelf = me?.id === u.id
  const displayName = u.fullName || formatPhone(u.phoneNumber) || u.email || (u.isGuest ? 'Guest' : 'User')
  const activeEnt = entitlements.data?.find((e) => e.status === 'active' && (!e.expiresAt || new Date(e.expiresAt) > new Date()))

  const setEntStatus = async (e: EntitlementAdmin, status: string) => {
    try {
      const saved = await adminApi.setEntitlementStatus(e.id, status)
      entitlements.setData((xs) => (xs ?? []).map((x) => (x.id === e.id ? { ...x, ...saved } : x)))
      toast.success('Entitlement updated', status)
      activity.reload()
    } catch (err) {
      toast.error('Could not update entitlement', errorText(err))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back={<BackLink />}
        title={displayName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {[formatPhone(u.phoneNumber), u.email].filter((x) => x && x !== displayName).map((x) => <span key={x}>{x}</span>)}
            <StatusPill status={u.active === false ? 'inactive' : 'active'} />
            {(activeEnt || a?.premium) && <StatusPill status="active" label="premium" />}
          </span>
        }
        actions={<Button size="sm" onClick={() => setGrantOpen(true)}><Gift /> Grant access</Button>}
      />

      {/* Activity KPIs */}
      {activity.error ? (
        <ErrorBox error={activity.error} onRetry={activity.reload} title="Could not load activity" />
      ) : !a ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-[92px] animate-pulse rounded-2xl bg-muted" />)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Last seen" value={<span className="text-base">{fmtDate(a.lastSeen ?? a.lastEventAt)}</span>} />
          <Stat label="Practice answers" value={(a.practiceAttempts ?? 0).toLocaleString()} />
          <Stat label="Mock tests passed" value={`${a.mockTests?.passed ?? 0} / ${a.mockTests?.completed ?? 0}`} hint={a.mockTests?.lastCompletedAt ? `last ${fmtDate(a.mockTests.lastCompletedAt, false)}` : undefined} tone="success" />
          <Stat label="Sections read" value={`${a.readingSections?.completed ?? 0} / ${a.readingSections?.touched ?? 0}`} hint="completed / opened" />
          <Stat label="Free mock tests" value={a.freeMockTests ? `${a.freeMockTests.used} / ${a.freeMockTests.allowed}` : '—'} hint="used / allowed" />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <Panel title="Profile" actions={<CopyButton text={u.id} label="Copy id" />}>
          <KV
            items={[
              ['User id', <span key="i" className="font-mono text-xs">{u.id}</span>],
              ['Phone', formatPhone(u.phoneNumber)],
              ['Email', !u.email ? null : <span key="e">{u.email} {u.emailVerified ? <span className="text-xs text-success">verified</span> : <span className="text-xs text-muted-foreground">unverified</span>}</span>],
              ['Signs in with', u.authProvider],
              ['Joined', fmtDate(u.createdAt)],
              ...(u.deactivatedAt ? [['Deactivated', fmtDate(u.deactivatedAt)] as [string, string]] : []),
            ]}
          />
          <div className="mt-4 space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-sm text-muted-foreground">Role</span>
              <ASelect value={ROLE_OPTIONS.some((r) => r.value === roleNow) ? roleNow : ''} onChange={(e) => e.target.value && e.target.value !== roleNow && setRoleTarget(e.target.value)} className="w-44" aria-label="Role" disabled={isSelf || u.isGuest}>
                {!ROLE_OPTIONS.some((r) => r.value === roleNow) && <option value="">{u.role}</option>}
                {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </ASelect>
            </div>
            <p className="text-xs text-subtle-foreground">
              {isSelf
                ? 'This is your own account, so you cannot change its role or deactivate it.'
                : u.isGuest
                  ? 'Guests cannot be staff. The person has to sign in first.'
                  : 'Data entry staff see only the Content pages (co-owners also Payments, Payment methods, Referrals, Revenue and Support); an admin approves their questions and checks their edits.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-sm text-muted-foreground">Account</span>
              {u.active === false ? (
                <Button size="sm" variant="outline" onClick={() => setStatusOpen(true)}><UserCheck /> Reactivate</Button>
              ) : (
                <Button size="sm" variant="outline" className="text-destructive" disabled={isSelf} onClick={() => setStatusOpen(true)}><UserX /> Deactivate</Button>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Premium access" description="Entitlements from payments and manual grants" actions={<Button size="sm" variant="outline" onClick={() => setGrantOpen(true)}><Gift /> Grant</Button>} bodyClassName="p-0">
          {entitlements.error ? (
            <div className="p-4"><ErrorBox error={entitlements.error} onRetry={entitlements.reload} /></div>
          ) : !entitlements.data ? (
            <div className="p-4"><LoadingBlock rows={3} /></div>
          ) : entitlements.data.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No entitlements. This user is on the free tier.</p>
          ) : (
            <DTable className="rounded-none border-0">
              <DHead><Th>Type</Th><Th>Status</Th><Th>Starts</Th><Th>Expires</Th><Th>Source</Th><Th /></DHead>
              <tbody>
                {entitlements.data.map((e) => (
                  <Tr key={e.id}>
                    <Td>{e.type === 'lifetime' || e.entitlementType === 'lifetime' ? 'Lifetime' : e.type ?? e.entitlementType}</Td>
                    <Td><StatusPill status={e.status} /></Td>
                    <Td className="whitespace-nowrap">{fmtDate(e.startsAt, false)}</Td>
                    <Td className="whitespace-nowrap">{e.expiresAt ? fmtDate(e.expiresAt, false) : 'never'}</Td>
                    <Td className="text-xs text-muted-foreground">{!e.type || e.type === 'manual' || e.type === 'lifetime' ? 'manual grant' : e.provider}</Td>
                    <Td align="right">
                      <ASelect value={e.status} onChange={(ev) => void setEntStatus(e, ev.target.value)} className="h-8 w-28 text-xs" aria-label="Entitlement status">
                        <option value="active">active</option>
                        <option value="canceled">canceled</option>
                        <option value="expired">expired</option>
                        {!['active', 'canceled', 'expired'].includes(e.status) && <option value={e.status}>{e.status}</option>}
                      </ASelect>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </DTable>
          )}
        </Panel>
      </div>

      <Panel title="Devices" description="Phones holding an offline lease. Revoked devices drop to the free tier on their next sync." bodyClassName="p-0">
        {devices.error ? (
          <div className="p-4"><ErrorBox error={devices.error} onRetry={devices.reload} /></div>
        ) : !devices.data ? (
          <div className="p-4"><LoadingBlock rows={2} /></div>
        ) : devices.data.length === 0 ? (
          <div className="p-4"><Empty icon={MonitorSmartphone} title="No devices" description="The user has not used the mobile app while signed in." /></div>
        ) : (
          <DTable className="rounded-none border-0">
            <DHead><Th>Device</Th><Th>App</Th><Th>First seen</Th><Th>Last seen</Th><Th>Status</Th><Th /></DHead>
            <tbody>
              {devices.data.map((d) => (
                <Tr key={d.id}>
                  <Td>
                    <span className="font-medium">{d.model || d.platform || 'Unknown'}</span>
                    <span className="block font-mono text-[11px] text-subtle-foreground">{d.platform} · {d.deviceId.slice(0, 13)}…</span>
                  </Td>
                  <Td className="text-xs">{d.appVersion ?? '—'}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(d.firstSeen)}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(d.lastSeen)}</Td>
                  <Td>
                    {d.active ? (
                      <StatusPill status="active" />
                    ) : (
                      <span className="flex flex-col gap-0.5">
                        <StatusPill status="revoked" label={d.revokedReason === 'ADMIN' ? 'revoked by admin' : d.revokedReason === 'DEVICE_LIMIT' ? 'revoked: device limit' : 'revoked'} />
                        <span className="text-[11px] text-subtle-foreground">{fmtDate(d.revokedAt)}</span>
                      </span>
                    )}
                  </Td>
                  <Td align="right">
                    {d.active ? (
                      <Button size="sm" variant="outline" className="text-destructive" onClick={() => setDeviceAction({ device: d, action: 'revoke' })}><Ban /> Revoke</Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setDeviceAction({ device: d, action: 'restore' })}><RotateCcw /> Restore</Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </DTable>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Payments" bodyClassName="p-0">
          {payments.error ? (
            <div className="p-4"><ErrorBox error={payments.error} onRetry={payments.reload} /></div>
          ) : !payments.data ? (
            <div className="p-4"><LoadingBlock rows={3} /></div>
          ) : payments.data.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No payments.</p>
          ) : (
            <DTable className="rounded-none border-0">
              <DHead><Th>Reference</Th><Th>Package</Th><Th align="right">Amount</Th><Th>Status</Th><Th>Created</Th></DHead>
              <tbody>
                {payments.data.map((p) => (
                  <Tr key={p.id} onClick={() => setPayment(p)}>
                    <Td className="font-mono text-xs">{p.paymentReference}</Td>
                    <Td>{p.subscriptionPackageCode ?? '—'}</Td>
                    <Td align="right">{formatBirr(p.amountMinor, 'en')}</Td>
                    <Td><StatusPill status={p.status} /></Td>
                    <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(p.createdAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </DTable>
          )}
        </Panel>

        <Panel title="Recent mock tests" bodyClassName="p-0">
          {mocks.error ? (
            <div className="p-4"><ErrorBox error={mocks.error} onRetry={mocks.reload} /></div>
          ) : !mocks.data ? (
            <div className="p-4"><LoadingBlock rows={3} /></div>
          ) : mocks.data.items.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No mock tests.</p>
          ) : (
            <DTable className="rounded-none border-0">
              <DHead><Th>Licence</Th><Th>Status</Th><Th align="right">Score</Th><Th>Result</Th><Th align="right">Time</Th><Th>Started</Th></DHead>
              <tbody>
                {mocks.data.items.map((m) => (
                  <Tr key={m.id}>
                    <Td>{m.licenceCategory?.code ?? '—'}</Td>
                    <Td><StatusPill status={m.status} /></Td>
                    <Td align="right">{m.correctAnswers ?? m.totalScore ?? '—'} / {m.totalQuestions}</Td>
                    <Td>{m.passed == null ? '—' : m.passed ? <span className="text-success">passed</span> : <span className="text-destructive">failed</span>}</Td>
                    <Td align="right">{fmtDuration(m.totalTimeSeconds)}</Td>
                    <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(m.startedAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </DTable>
          )}
        </Panel>
      </div>

      {a?.eventsByType && Object.keys(a.eventsByType).length > 0 && (
        <Panel title="Sync events" description="Offline events received from the app">
          <div className="flex flex-wrap gap-2">
            {Object.entries(a.eventsByType).map(([type, n]) => (
              <span key={type} className="rounded-xl border border-border px-3 py-1.5 text-xs">
                <span className="font-semibold">{type}</span> · {n.accepted} accepted{n.rejected ? <span className="text-destructive"> · {n.rejected} rejected</span> : null}
              </span>
            ))}
          </div>
        </Panel>
      )}

      <GrantDialog
        userId={u.id}
        open={grantOpen}
        onOpenChange={setGrantOpen}
        onGranted={(e) => {
          entitlements.setData((xs) => [e, ...(xs ?? [])])
          activity.reload()
        }}
      />

      <ConfirmDialog
        open={!!roleTarget}
        onOpenChange={(v) => !v && setRoleTarget(null)}
        title={`Change role to ${ROLE_OPTIONS.find((r) => r.value === roleTarget)?.label}?`}
        description={ROLE_OPTIONS.find((r) => r.value === roleTarget)?.effect}
        confirmLabel="Change role"
        destructive={roleTarget === 'admin'}
        onConfirm={async () => {
          if (!roleTarget) return
          try {
            const saved: UserDetail = await adminApi.setUserRole(u.id, roleTarget)
            user.setData(() => saved)
            toast.success('Role changed', saved.role)
          } catch (e) {
            toast.error('Could not change role', errorText(e))
          }
        }}
      />

      <ConfirmDialog
        open={statusOpen}
        onOpenChange={setStatusOpen}
        title={u.active === false ? 'Reactivate this account?' : 'Deactivate this account?'}
        description={
          u.active === false
            ? 'The person can sign in again. Their progress and purchases were kept.'
            : 'The person is signed out and cannot sign in again until you reactivate the account. Progress and purchases are kept. Content already unlocked for offline use stays open until that phone’s offline period ends.'
        }
        confirmLabel={u.active === false ? 'Reactivate' : 'Deactivate'}
        destructive={u.active !== false}
        onConfirm={async () => {
          try {
            const saved = await adminApi.setUserActive(u.id, u.active === false)
            user.setData(() => saved)
            toast.success(saved.active === false ? 'Account deactivated' : 'Account reactivated')
          } catch (e) {
            toast.error('Could not change the account', errorText(e))
          }
        }}
      />

      <ConfirmDialog
        open={!!deviceAction}
        onOpenChange={(v) => !v && setDeviceAction(null)}
        title={deviceAction?.action === 'revoke' ? 'Revoke this device?' : 'Restore this device?'}
        description={
          deviceAction?.action === 'revoke'
            ? 'The app on this device drops to the free tier at its next sync and cannot reclaim the seat itself.'
            : 'The device can get a premium lease again (it counts towards the device limit).'
        }
        confirmLabel={deviceAction?.action === 'revoke' ? 'Revoke' : 'Restore'}
        destructive={deviceAction?.action === 'revoke'}
        onConfirm={async () => {
          if (!deviceAction) return
          const { device, action } = deviceAction
          try {
            const saved = action === 'revoke' ? await adminApi.revokeDevice(device.id) : await adminApi.restoreDevice(device.id)
            devices.setData((xs) => (xs ?? []).map((x) => (x.id === device.id ? { ...x, ...saved } : x)))
            toast.success(action === 'revoke' ? 'Device revoked' : 'Device restored')
          } catch (e) {
            toast.error(`Could not ${action} device`, errorText(e))
          }
        }}
      />

      <PaymentDetailDialog
        payment={payment}
        onOpenChange={(v) => !v && setPayment(null)}
        onChanged={(saved) => {
          payments.setData((xs) => (xs ?? []).map((x) => (x.id === saved.id ? saved : x)))
          entitlements.reload()
        }}
      />

      <p className="flex items-center gap-1.5 text-xs text-subtle-foreground"><ShieldCheck className="size-3.5" /> Changes here take effect on the user&apos;s next lease refresh in the app.</p>
    </div>
  )
}

function BackLink() {
  return (
    <Link href="/backoffice/users" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" /> Users
    </Link>
  )
}
