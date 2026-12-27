'use client';

import * as React from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { formatPhone } from '@/lib/admin/ops'
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { formatBirr } from '@/lib/billing/money';
import type { PaymentAdmin, RefundResult } from '@/lib/admin/types';
import { AInput, ATextarea, Field, Spinner, StatusPill, fmtDate } from '@/components/backoffice/kit';
import { CopyButton } from '@/components/backoffice/pickers';
import { useStaffRole } from '@/lib/admin/staff';
import { KV } from './table';

/** Why an automatic check flagged a payment (verification_failure_code), in plain words. */
const FLAG_REASONS: Record<string, string> = {
  amount_mismatch: 'The amount paid is different from the price.',
  duplicate_receipt_consumed: 'This receipt was already used for another payment that succeeded.',
  duplicate_receipt_prior_payment: 'This receipt was already submitted for another payment.',
  duplicate_receipt_confirmed_before: 'The verification service has confirmed this receipt before (possible reuse).',
  receipt_already_processing: 'This receipt is being checked for another payment.',
  settlement_needs_review: 'The receiver matched only by name, not by account number.',
  queued_timeout: 'The verification service did not answer in time.',
  receiver_masked_name_unconfirmed: 'The visible digits of the receiving number match, but the receiver name on the receipt is different from ours.',
  receiver_name_only: 'The receipt shows no receiving account; only the name matches.',
  receiver_not_on_receipt: 'The receipt does not show who received the money.',
  wrong_receiver_account: 'The receipt shows a receiving account that is not ours.',
  receipt_not_found: 'The verification service did not find this receipt.',
  receipt_not_verified: 'The verification service could not confirm this receipt.',
  invalid_reference: 'The verification service refused the receipt number.',
  transaction_not_completed: 'The transaction was not completed.',
  transfer_too_old: 'The transfer is older than the time limit.',
  missing_provider_transaction_timestamp: 'The receipt shows no payment time.',
  payment_under_review: 'The payment gateway reported a result while the payment was under review.',
};

/** Labels of the other fields the learner filled in. */
const SUBMITTED_FIELDS: Record<string, string> = {
  account_suffix: 'Last digits of the payer account',
  phone_number: 'Phone paid from',
};

/** Birr text → santim, or null when it is not a positive amount with at most 2 decimals. */
function toMinor(text: string): number | null {
  const t = text.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const v = Math.round(Number(t) * 100);
  return v > 0 ? v : null;
}

/** What the refund did to the learner's access, in plain words. */
function accessText(r: RefundResult): string {
  switch (r.accessAction) {
    case 'ended': return r.restoredEntitlementId
      ? `Access from this payment ended; the earlier subscription it replaced is back until ${fmtDate(r.restoredUntil)}.`
      : 'Access from this payment ended.';
    case 'shortened': return `This payment's time was taken off; the learner keeps access until ${fmtDate(r.accessUntil)} from their other payments.`;
    case 'unchanged': return "The learner's access did not change (this payment added none of its own).";
    case 'already_ended': return 'The access had already ended.';
    default: return 'This payment gave no access.';
  }
}

function commissionText(r: RefundResult): string | null {
  switch (r.commissionAction) {
    case 'cancelled': return `The commission of ${formatBirr(r.commissionMinor ?? 0, 'en')} owed to ${r.partnerCode} was cancelled.`;
    case 'already_paid': return `The commission of ${formatBirr(r.commissionMinor ?? 0, 'en')} was already paid to ${r.partnerCode}.`;
    case 'already_cancelled': return 'Its referral commission was already cancelled.';
    default: return null;
  }
}

/**
 * Payment detail with approve / reject for payments that need review or were flagged by an automatic check,
 * and refund for a succeeded one (the money goes back by hand; this keeps access and commission right).
 */
export function PaymentDetailDialog({ payment, onOpenChange, onChanged }: { payment: PaymentAdmin | null; onOpenChange: (v: boolean) => void; onChanged: (p: PaymentAdmin) => void }) {
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState<'approve' | 'reject' | 'refund' | null>(null);
  const p = payment;
  // A co-owner approves or rejects only: no other amount, no refund, no account pages.
  const { isAdmin } = useStaffRole();
  const reviewable = p?.status === 'verification_pending' || p?.status === 'review_required';
  // The refund form and its result belong to one payment.
  const [refund, setRefund] = React.useState<{ id: number; reason: string; reference: string } | null>(null);
  const [refunded, setRefunded] = React.useState<{ id: number; result: RefundResult } | null>(null);
  const refundForm = p && refund?.id === p.id ? refund : null;
  const refundResult = p && refunded?.id === p.id ? refunded.result : null;
  const canRefund = isAdmin && p?.status === 'succeeded';

  const doRefund = async () => {
    if (!p || !refundForm) return;
    if (!refundForm.reason.trim()) {
      toast.error('Add the reason', 'Say why the money was given back.');
      return;
    }
    setBusy('refund');
    try {
      const r = await adminApi.refundPayment(p.id, refundForm.reason.trim(), refundForm.reference.trim() || undefined);
      toast.success('Refund recorded', p.paymentReference);
      setRefunded({ id: p.id, result: r });
      setRefund(null);
      onChanged({ ...p, ...r.payment });
    } catch (e) {
      toast.error('Could not record the refund', errorText(e));
    } finally {
      setBusy(null);
    }
  };
  // Prefill what was received: the amount the gateway or receipt reported for a mismatch, else the price.
  const reported = p?.verificationFailureDetails?.['reportedMinor'] ?? p?.receiptAmountMinor;
  const initialReceived = p ? (typeof reported === 'number' ? reported : p.amountMinor) : 0;
  // The admin's edit belongs to one payment; another payment starts from its own prefill.
  const [edited, setEdited] = React.useState<{ id: number; text: string } | null>(null);
  const received = p && edited?.id === p.id ? edited.text : String(initialReceived / 100);
  const setReceived = (text: string) => p && setEdited({ id: p.id, text });
  const receivedMinor = toMinor(received);
  const differs = isAdmin && !!p && receivedMinor != null && receivedMinor !== p.amountMinor;

  const act = async (kind: 'approve' | 'reject') => {
    if (!p) return;
    if (kind === 'reject' && !note.trim()) {
      toast.error('Add a note', 'Tell the learner why the payment was rejected.');
      return;
    }
    if (kind === 'approve' && isAdmin && receivedMinor == null) {
      toast.error('Check the amount received', 'Enter the amount in birr, for example 150 or 149.50.');
      return;
    }
    if (kind === 'approve' && differs && !note.trim()) {
      toast.error('Add a note', 'Explain why you accept a different amount.');
      return;
    }
    setBusy(kind);
    try {
      const saved = kind === 'approve'
        ? await adminApi.approvePayment(p.id, note.trim() || undefined, differs ? receivedMinor ?? undefined : undefined)
        : await adminApi.rejectPayment(p.id, note.trim());
      toast.success(kind === 'approve' ? 'Payment approved, access granted' : 'Payment rejected', p.paymentReference);
      onChanged({ ...p, ...saved });
      setNote('');
      onOpenChange(false);
    } catch (e) {
      toast.error(`Could not ${kind}`, errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={!!p} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        {p && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-base">{p.paymentReference}</span>
                <StatusPill status={p.status} />
              </DialogTitle>
              <DialogDescription>
                {formatBirr(p.amountMinor, 'en')} · {p.subscriptionPackageCode ?? p.subscriptionPeriodSnapshot ?? 'package'} · created {fmtDate(p.createdAt)}
              </DialogDescription>
            </DialogHeader>

            <div className="flex justify-end -mt-2"><CopyButton text={p.paymentReference} label="Copy reference" /></div>

            <KV
              items={[
                ['User', isAdmin
                  ? <Link key="u" href={`/backoffice/users/${p.userId}`} className="text-primary hover:underline">{formatPhone(p.userPhone) || p.userEmail || p.userId}</Link>
                  : <span key="u">{formatPhone(p.userPhone) || p.userEmail || p.userId}</span>],
                ['Amount', `${formatBirr(p.amountMinor, 'en')} (${p.currency})`],
                ...(p.receivedAmountMinor != null ? [['Received', formatBirr(p.receivedAmountMinor, 'en')] as [string, React.ReactNode]] : []),
                ...(p.referralCode ? [['Referral code', `${p.referralCode}${p.referralDiscountMinor ? ` · ${formatBirr(p.referralDiscountMinor, 'en')} off ${formatBirr(p.listAmountMinor ?? p.amountMinor + p.referralDiscountMinor, 'en')}` : ''}`] as [string, React.ReactNode]] : []),
                ...(p.verificationFailureCode ? [['Flagged because', FLAG_REASONS[p.verificationFailureCode] ?? p.verificationFailureCode] as [string, React.ReactNode]] : []),
                ['Package', `${p.subscriptionPackageCode ?? '—'}${p.durationDaysSnapshot ? ` · ${p.durationDaysSnapshot} day${p.durationDaysSnapshot === 1 ? '' : 's'}` : p.durationMonthsSnapshot ? ` · ${p.durationMonthsSnapshot} months` : p.subscriptionPeriodSnapshot === 'LIFETIME' ? ' · lifetime' : ''}`],
                ['Channel', p.paymentChannel],
                ['Method', p.paymentMethodDisplayName || p.paymentMethodCode],
                ...(p.submittedReference ? [['Receipt number typed', <span key="s" className="break-all font-mono text-xs">{p.submittedReference}</span>] as [string, React.ReactNode]] : []),
                ...Object.entries(p.submittedFields ?? {}).filter(([, v]) => v != null && v !== '').map(([k, v]) =>
                  [SUBMITTED_FIELDS[k] ?? k, <span key={k} className="font-mono text-xs">{String(v)}</span>] as [string, React.ReactNode]),
                ['Provider transaction', p.providerTransactionId ? <span className="font-mono text-xs">{p.providerTransactionId}</span> : '—'],
                ['Gateway reference', p.gatewayReference ? <span className="font-mono text-xs">{p.gatewayReference}</span> : '—'],
                ['Verification', p.verificationMode],
                ['Paid at', fmtDate(p.paidAt)],
                ['Expires', fmtDate(p.paymentExpiresAt)],
                ['Reviewed', p.reviewedAt ? `${fmtDate(p.reviewedAt)}${p.reviewedBy ? ` by ${p.reviewedBy.slice(0, 8)}` : ''}` : '—'],
                ['Review note', p.reviewNote],
                ...(p.refundedAt ? [
                  ['Refunded', `${fmtDate(p.refundedAt)}${p.refundedBy ? ` by ${p.refundedBy.slice(0, 8)}` : ''}`] as [string, React.ReactNode],
                  ['Refund reason', p.refundReason] as [string, React.ReactNode],
                  ['Refund reference', p.refundReference ? <span className="font-mono text-xs">{p.refundReference}</span> : '—'] as [string, React.ReactNode],
                ] : []),
                ['Updated', fmtDate(p.updatedAt)],
              ]}
            />

            {reviewable ? (
              <div className="space-y-3 rounded-xl border border-highlight/30 bg-highlight-soft/40 p-3">
                <p className="text-sm font-semibold">
                  {p.reviewRequestedAt ? 'The learner asked us to check this payment' : p.status === 'review_required' ? 'Flagged by an automatic check' : 'Waiting for a manual check'}
                </p>
                {p.reviewRequestedAt && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{fmtDate(p.reviewRequestedAt)}: </span>
                    {p.reviewRequestNote ? <span className="whitespace-pre-wrap break-words">“{p.reviewRequestNote}”</span> : 'no note.'}
                  </p>
                )}
                {(p.receiptPayerName || p.receiptReceiverName || p.receiptAmountMinor != null) && (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                    <dt className="text-muted-foreground">Sender on the receipt</dt><dd className="font-semibold">{p.receiptPayerName ?? '—'}</dd>
                    <dt className="text-muted-foreground">Receiver on the receipt</dt><dd className="font-semibold">{p.receiptReceiverName ?? '—'}</dd>
                    <dt className="text-muted-foreground">Amount on the receipt</dt><dd className="font-semibold">{p.receiptAmountMinor != null ? formatBirr(p.receiptAmountMinor, 'en') : '—'}</dd>
                    <dt className="text-muted-foreground">Paid on</dt><dd className="font-semibold">{fmtDate(p.receiptPaidAt)}</dd>
                  </dl>
                )}
                <p className="text-xs text-muted-foreground">
                  {p.status === 'review_required' && p.verificationFailureCode ? `${FLAG_REASONS[p.verificationFailureCode] ?? p.verificationFailureCode} ` : ''}
                  Check the money in the {p.paymentChannel === 'ONLINE_PAYMENT' ? 'ArifPay dashboard' : 'bank or wallet statement'}. Approving grants the package immediately and counts the amount received as revenue.
                </p>
                {isAdmin ? (
                  <Field label="Amount received (Br)" hint={differs ? `Different from the price (${formatBirr(p.amountMinor, 'en')}): add a note.` : 'Change it only if a different amount reached you.'}>
                    <AInput inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} className="w-40" aria-invalid={receivedMinor == null} />
                  </Field>
                ) : (
                  <p className="text-xs text-muted-foreground">Approve only if the full price of {formatBirr(p.amountMinor, 'en')} arrived. Otherwise reject it, or ask an admin.</p>
                )}
                <Field label="Review note" hint={isAdmin ? "Required to reject, or to accept a different amount; shown in the learner's payment history." : "Required to reject; shown in the learner's payment history."}>
                  <ATextarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Transfer found, CBE ref FT2534…" />
                </Field>
              </div>
            ) : null}

            {refundResult && (
              <div className="space-y-1.5 rounded-xl border border-border bg-muted/40 p-3 text-sm" role="status">
                <p className="font-semibold">Refund recorded</p>
                <p>{accessText(refundResult)}</p>
                {commissionText(refundResult) && <p>{commissionText(refundResult)}</p>}
                {refundResult.notes.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                    {refundResult.notes.map((n) => <li key={n}>{n}</li>)}
                  </ul>
                )}
              </div>
            )}

            {canRefund && refundForm && (
              <div className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-sm font-semibold">Record a refund</p>
                <p className="text-xs text-muted-foreground">
                  Send the money back first ({p.paymentChannel === 'ONLINE_PAYMENT' ? 'in the ArifPay dashboard' : 'by Telebirr or bank'}).
                  Recording it marks the payment refunded, takes back the access it paid for (only its own time if other payments
                  extended the same access) and cancels the partner&apos;s commission if it is still owed. It cannot be undone.
                </p>
                <Field label="Reason" hint="Kept on the payment for the records.">
                  <ATextarea rows={2} value={refundForm.reason} onChange={(e) => setRefund({ ...refundForm, reason: e.target.value })} placeholder="e.g. Paid twice by mistake" />
                </Field>
                <Field label="Refund transfer reference" hint="The transaction number of the money you sent back (optional).">
                  <AInput value={refundForm.reference} onChange={(e) => setRefund({ ...refundForm, reference: e.target.value })} className="max-w-xs" />
                </Field>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={!!busy}>Close</Button>
              {canRefund && !refundForm && (
                <Button variant="outline" onClick={() => setRefund({ id: p.id, reason: '', reference: '' })} disabled={!!busy}><RotateCcw /> Refund…</Button>
              )}
              {canRefund && refundForm && (
                <>
                  <Button variant="outline" onClick={() => setRefund(null)} disabled={!!busy}>Keep payment</Button>
                  <Button variant="destructive" onClick={doRefund} disabled={!!busy}>{busy === 'refund' ? <Spinner /> : <RotateCcw />} Record refund</Button>
                </>
              )}
              {reviewable && (
                <>
                  <Button variant="destructive" onClick={() => act('reject')} disabled={!!busy}>{busy === 'reject' ? <Spinner /> : <X />} Reject</Button>
                  <Button onClick={() => act('approve')} disabled={!!busy}>{busy === 'approve' ? <Spinner /> : <Check />} Approve</Button>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
