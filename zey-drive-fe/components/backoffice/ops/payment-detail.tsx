'use client';

import * as React from 'react';
import { Check, X } from 'lucide-react';
import { formatPhone } from '@/lib/admin/ops'
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { formatBirr } from '@/lib/billing/money';
import type { PaymentAdmin } from '@/lib/admin/types';
import { AInput, ATextarea, Field, Spinner, StatusPill, fmtDate } from '@/components/backoffice/kit';
import { CopyButton } from '@/components/backoffice/pickers';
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
  payment_under_review: 'The payment gateway reported a result while the payment was under review.',
};

/** Birr text → santim, or null when it is not a positive amount with at most 2 decimals. */
function toMinor(text: string): number | null {
  const t = text.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const v = Math.round(Number(t) * 100);
  return v > 0 ? v : null;
}

/** Payment detail with approve / reject for payments that need review or were flagged by an automatic check. */
export function PaymentDetailDialog({ payment, onOpenChange, onChanged }: { payment: PaymentAdmin | null; onOpenChange: (v: boolean) => void; onChanged: (p: PaymentAdmin) => void }) {
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState<'approve' | 'reject' | null>(null);
  const p = payment;
  const reviewable = p?.status === 'verification_pending' || p?.status === 'review_required';
  // Prefill what was received: the amount the gateway or receipt reported for a mismatch, else the price.
  const reported = p?.verificationFailureDetails?.['reportedMinor'];
  const initialReceived = p ? (typeof reported === 'number' ? reported : p.amountMinor) : 0;
  // The admin's edit belongs to one payment; another payment starts from its own prefill.
  const [edited, setEdited] = React.useState<{ id: number; text: string } | null>(null);
  const received = p && edited?.id === p.id ? edited.text : String(initialReceived / 100);
  const setReceived = (text: string) => p && setEdited({ id: p.id, text });
  const receivedMinor = toMinor(received);
  const differs = !!p && receivedMinor != null && receivedMinor !== p.amountMinor;

  const act = async (kind: 'approve' | 'reject') => {
    if (!p) return;
    if (kind === 'reject' && !note.trim()) {
      toast.error('Add a note', 'Tell the learner why the payment was rejected.');
      return;
    }
    if (kind === 'approve' && receivedMinor == null) {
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
                ['User', <Link key="u" href={`/backoffice/users/${p.userId}`} className="text-primary hover:underline">{formatPhone(p.userPhone) || p.userEmail || p.userId}</Link>],
                ['Amount', `${formatBirr(p.amountMinor, 'en')} (${p.currency})`],
                ...(p.receivedAmountMinor != null ? [['Received', formatBirr(p.receivedAmountMinor, 'en')] as [string, React.ReactNode]] : []),
                ...(p.verificationFailureCode ? [['Flagged because', FLAG_REASONS[p.verificationFailureCode] ?? p.verificationFailureCode] as [string, React.ReactNode]] : []),
                ['Package', `${p.subscriptionPackageCode ?? '—'}${p.durationDaysSnapshot ? ` · ${p.durationDaysSnapshot} day${p.durationDaysSnapshot === 1 ? '' : 's'}` : p.durationMonthsSnapshot ? ` · ${p.durationMonthsSnapshot} months` : p.subscriptionPeriodSnapshot === 'LIFETIME' ? ' · lifetime' : ''}`],
                ['Channel', p.paymentChannel],
                ['Method', p.paymentMethodDisplayName || p.paymentMethodCode],
                ['Provider transaction', p.providerTransactionId ? <span className="font-mono text-xs">{p.providerTransactionId}</span> : '—'],
                ['Gateway reference', p.gatewayReference ? <span className="font-mono text-xs">{p.gatewayReference}</span> : '—'],
                ['Verification', p.verificationMode],
                ['Paid at', fmtDate(p.paidAt)],
                ['Expires', fmtDate(p.paymentExpiresAt)],
                ['Reviewed', p.reviewedAt ? `${fmtDate(p.reviewedAt)}${p.reviewedBy ? ` by ${p.reviewedBy.slice(0, 8)}` : ''}` : '—'],
                ['Review note', p.reviewNote],
                ['Updated', fmtDate(p.updatedAt)],
              ]}
            />

            {reviewable ? (
              <div className="space-y-3 rounded-xl border border-highlight/30 bg-highlight-soft/40 p-3">
                <p className="text-sm font-semibold">
                  {p.status === 'review_required' ? 'Flagged by an automatic check' : 'Waiting for a manual check'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.status === 'review_required' && p.verificationFailureCode ? `${FLAG_REASONS[p.verificationFailureCode] ?? p.verificationFailureCode} ` : ''}
                  Check the money in the {p.paymentChannel === 'ONLINE_PAYMENT' ? 'ArifPay dashboard' : 'bank or wallet statement'}. Approving grants the package immediately and counts the amount received as revenue.
                </p>
                <Field label="Amount received (Br)" hint={differs ? `Different from the price (${formatBirr(p.amountMinor, 'en')}): add a note.` : 'Change it only if a different amount reached you.'}>
                  <AInput inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} className="w-40" aria-invalid={receivedMinor == null} />
                </Field>
                <Field label="Review note" hint="Required to reject, or to accept a different amount; shown in the learner's payment history.">
                  <ATextarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Transfer found, CBE ref FT2534…" />
                </Field>
              </div>
            ) : null}

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={!!busy}>Close</Button>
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
