"use client"

import * as React from 'react'
import { AlertTriangle, Eye, EyeOff, Globe, Landmark, Pencil, Plus, ShieldCheck, ShieldAlert, Trash2 } from 'lucide-react'
import { adminApi, errorText } from '@/lib/admin/api'
import type { PaymentChannel, PaymentMethodAdmin, PaymentSettingsAdmin, ReceivingAccountAdmin } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { ConfirmDialog, ErrorBox, LoadingBlock, PageHeader, Panel, Toggle, useLoad } from '@/components/backoffice/kit'
import { PaymentMethodEditor, RAIL_LABELS, ReceivingAccountEditor } from '@/components/backoffice/ops/payment-method-editors'
import { useStaffRole } from '@/lib/admin/staff'
import { cn } from '@/lib/utils'

const CHANNEL_TEXT: Record<PaymentChannel, { title: string; description: string }> = {
  ONLINE_PAYMENT: {
    title: 'Online payment (ArifPay)',
    description: 'Learners pay in an online checkout; access is granted automatically.',
  },
  MANUAL_TRANSFER: {
    title: 'Pay directly and verify',
    description: 'Learners send money to our account (Telebirr, CBE…), then enter the receipt number. Veritas checks it.',
  },
}

function Pill({ tone, children }: { tone: 'ok' | 'off' | 'warn'; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        tone === 'ok' && 'bg-success-soft text-success-soft-foreground',
        tone === 'off' && 'bg-muted text-muted-foreground',
        tone === 'warn' && 'bg-highlight-soft text-highlight-soft-foreground',
      )}
    >
      {children}
    </span>
  )
}

function AccountRow({ a, readOnly, onEdit, onDelete }: { a: ReceivingAccountAdmin; readOnly: boolean; onEdit: () => void; onDelete: () => void }) {
  const items: Array<[string, string | null, boolean]> = [
    ['Bank', a.bankName, a.showBankName],
    ['Name', a.accountHolderName, a.showAccountHolderName],
    ['Account', a.accountNumber, a.showAccountNumber],
    ['Phone', a.phoneNumber, a.showPhoneNumber],
    ['Note', a.note, a.showNote],
  ]
  const accountDigits = (a.accountNumber ?? '').replace(/\D/g, '')
  const phoneDigits = (a.phoneNumber ?? '').replace(/\D/g, '')
  const placeholder =
    /PLACEHOLDER/i.test(a.accountHolderName ?? '') || (accountDigits !== '' && /^10*$/.test(accountDigits)) || /^0[79]0{8}$/.test(phoneDigits)
  return (
    <li className={cn('flex flex-wrap items-start gap-3 rounded-xl border border-border p-3', !a.isActive && 'bg-muted/40')}>
      <div className="min-w-[14rem] flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{a.label || 'Account'}</span>
          {!a.isActive && <Pill tone="off">inactive</Pill>}
          {placeholder && <Pill tone="warn"><AlertTriangle className="size-3" /> placeholder</Pill>}
        </div>
        <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 text-xs">
          {items.filter(([, v]) => v).map(([k, v, shown]) => (
            <React.Fragment key={k}>
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
              <dd title={shown ? 'Shown to learners' : 'Hidden from learners'} className={shown ? 'text-primary' : 'text-subtle-foreground'}>
                {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              </dd>
            </React.Fragment>
          ))}
        </dl>
      </div>
      {!readOnly && (
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" onClick={onEdit} aria-label="Edit account"><Pencil /></Button>
          <Button size="icon-sm" variant="ghost" className="text-destructive" onClick={onDelete} aria-label="Delete account"><Trash2 /></Button>
        </div>
      )}
    </li>
  )
}

export default function PaymentMethodsPage() {
  const load = useLoad(() => adminApi.paymentSettings(), [])
  const readOnly = !useStaffRole().isAdmin
  const [busy, setBusy] = React.useState<string | null>(null)
  const [editingMethod, setEditingMethod] = React.useState<PaymentMethodAdmin | null>(null)
  const [editingAccount, setEditingAccount] = React.useState<{ method: PaymentMethodAdmin; account: ReceivingAccountAdmin | null } | null>(null)
  const [deleting, setDeleting] = React.useState<ReceivingAccountAdmin | null>(null)

  const s = load.data

  const replaceMethod = (m: PaymentMethodAdmin) =>
    load.setData((x) => (x ? { ...x, methods: x.methods.map((y) => (y.id === m.id ? m : y)) } : x))

  // Channel counts depend on active methods: refetch after method/account changes.
  const refresh = async () => {
    try {
      const fresh = await adminApi.paymentSettings()
      load.setData(() => fresh)
    } catch { /* keep the optimistic copy */ }
  }

  const setChannel = async (channel: PaymentChannel, enabled: boolean) => {
    setBusy(channel)
    try {
      const saved = await adminApi.setPaymentChannel(channel, enabled)
      load.setData(() => saved)
      toast.success(`${CHANNEL_TEXT[channel].title} ${enabled ? 'enabled' : 'disabled'}`)
    } catch (e) {
      toast.error('Could not change', errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const setMethodActive = async (m: PaymentMethodAdmin, active: boolean) => {
    setBusy(`m${m.id}`)
    try {
      replaceMethod(await adminApi.updatePaymentMethod(m.id, { isActive: active }))
      toast.success(active ? 'Method activated' : 'Method deactivated', m.displayName)
      void refresh()
    } catch (e) {
      toast.error('Could not change', errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const renderChannel = (settings: PaymentSettingsAdmin, channel: PaymentChannel) => {
    const ch = settings.channels.find((c) => c.channel === channel)
    const methods = settings.methods.filter((m) => m.paymentChannel === channel)
    if (!ch) return null
    const manual = channel === 'MANUAL_TRANSFER'
    return (
      <Panel
        key={channel}
        title={<span className="inline-flex items-center gap-2">{manual ? <Landmark className="size-4" /> : <Globe className="size-4" />}{CHANNEL_TEXT[channel].title}</span>}
        description={CHANNEL_TEXT[channel].description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {ch.effective ? <Pill tone="ok">offered to learners</Pill> : <Pill tone="off">not offered</Pill>}
            <Toggle checked={ch.enabled} disabled={readOnly || busy === channel} onChange={(v) => void setChannel(channel, v)} label={<span className="sr-only">Enabled</span>} />
          </div>
        }
      >
        {!ch.configEnabled && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-highlight-soft p-2 text-xs text-highlight-soft-foreground">
            <AlertTriangle className="size-4 shrink-0" />
            Switched off in the backend config ({manual ? 'BILLING_MANUAL_ENABLED' : 'BILLING_ONLINE_ENABLED'}=false). It stays off whatever this switch says.
          </p>
        )}
        {!ch.gatewayReady && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-highlight-soft p-2 text-xs text-highlight-soft-foreground">
            <AlertTriangle className="size-4 shrink-0" />
            The active gateway has no API key on the server (ARIFPAY_API_KEY), so learners don’t see “Pay online”.
          </p>
        )}
        {!ch.accountReady && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-highlight-soft p-2 text-xs text-highlight-soft-foreground">
            <AlertTriangle className="size-4 shrink-0" />
            No active method has a real account to pay into, so learners don’t see “Pay and verify”.
          </p>
        )}
        {ch.enabled && ch.configEnabled && ch.activeMethods === 0 && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-highlight-soft p-2 text-xs text-highlight-soft-foreground">
            <AlertTriangle className="size-4 shrink-0" />
            Enabled, but no method below is active, so learners don’t see it.
          </p>
        )}
        {manual && (
          <p className={cn('mb-3 flex items-center gap-2 rounded-lg p-2 text-xs', settings.verifier.configured ? 'bg-success-soft text-success-soft-foreground' : 'bg-highlight-soft text-highlight-soft-foreground')}>
            {settings.verifier.configured ? <ShieldCheck className="size-4 shrink-0" /> : <ShieldAlert className="size-4 shrink-0" />}
            {settings.verifier.provider === 'VERITAS'
              ? settings.verifier.configured
                ? 'Receipts are checked automatically by Veritas (amount, our account, date, not used before).'
                : 'Veritas has no API key yet (VERITAS_API_KEY). Until then, submitted receipts wait in Payments → Needs review.'
              : `Verifier: ${settings.verifier.provider}${settings.verifier.configured ? '' : ' (not configured)'}.`}
          </p>
        )}

        <ul className="space-y-3">
          {methods.map((m) => (
            <li key={m.id} className={cn('rounded-2xl border border-border p-3', !m.isActive && 'bg-muted/30')}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[12rem] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{m.displayName}</span>
                    <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{m.code}</span>
                    {manual && (m.verificationRail
                      ? <Pill tone="ok">Veritas: {RAIL_LABELS[m.verificationRail] ?? m.verificationRail}</Pill>
                      : <Pill tone="warn">admin review only</Pill>)}
                    {!m.isActive && <Pill tone="off">inactive</Pill>}
                    {m.isActive && !m.hasAccount && <Pill tone="warn">hidden from learners: no account</Pill>}
                    {m.hasPlaceholders && <Pill tone="warn"><AlertTriangle className="size-3" /> placeholder details</Pill>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Toggle checked={m.isActive} disabled={readOnly || busy === `m${m.id}`} onChange={(v) => void setMethodActive(m, v)} label={<span className="sr-only">Active</span>} />
                  {!readOnly && <Button size="icon-sm" variant="ghost" onClick={() => setEditingMethod(m)} aria-label={`Edit ${m.code}`}><Pencil /></Button>}
                </div>
              </div>

              {manual && (
                <div className="mt-3 space-y-2">
                  {m.receivingAccounts.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No receiving account yet. Add one before activating this method.</p>
                  ) : (
                    <ul className="space-y-2">
                      {m.receivingAccounts.map((a) => (
                        <AccountRow key={a.id} a={a} readOnly={readOnly} onEdit={() => setEditingAccount({ method: m, account: a })} onDelete={() => setDeleting(a)} />
                      ))}
                    </ul>
                  )}
                  {!readOnly && <Button size="sm" variant="outline" onClick={() => setEditingAccount({ method: m, account: null })}><Plus /> Add account</Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    )
  }

  return (
    <div>
      <PageHeader
        title="Payment methods"
        description={readOnly
          ? "The ways learners can pay and the accounts they pay into. Only an admin can change them."
          : "Turn each way of paying on or off, and set the accounts learners pay into. A mode is offered only when it is on here, on in the backend config, and has an active method."}
      />

      {load.error ? (
        <ErrorBox error={load.error} onRetry={load.reload} />
      ) : !s ? (
        <LoadingBlock rows={6} />
      ) : (
        <div className="space-y-5">
          {renderChannel(s, 'ONLINE_PAYMENT')}
          {renderChannel(s, 'MANUAL_TRANSFER')}
        </div>
      )}

      {editingMethod && s && (
        <PaymentMethodEditor
          key={editingMethod.id}
          open
          onOpenChange={(v) => !v && setEditingMethod(null)}
          method={editingMethod}
          rails={s.verificationRails}
          onSaved={(m) => { replaceMethod(m); void refresh() }}
        />
      )}

      {editingAccount && (
        <ReceivingAccountEditor
          key={editingAccount.account?.id ?? `new-${editingAccount.method.id}`}
          open
          onOpenChange={(v) => !v && setEditingAccount(null)}
          method={editingAccount.method}
          account={editingAccount.account}
          onSaved={() => void refresh()}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title="Delete this account?"
        description="Learners will no longer see it, and payments to it will no longer be accepted automatically."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          try {
            await adminApi.deleteReceivingAccount(deleting.id)
            toast.success('Account deleted')
            await refresh()
          } catch (e) {
            toast.error('Could not delete', errorText(e))
          }
        }}
      />
    </div>
  )
}
