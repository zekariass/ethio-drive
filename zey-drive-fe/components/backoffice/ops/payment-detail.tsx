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
import { ATextarea, Field, Spinner, StatusPill, fmtDate } from '@/components/backoffice/kit';
import { CopyButton } from '@/components/backoffice/pickers';
import { KV } from './table';

/** Payment detail with approve / reject for manual transfers awaiting verification. */
export function PaymentDetailDialog({ payment, onOpenChange, onChanged }: { payment: PaymentAdmin | null; onOpenChange: (v: boolean) => void; onChanged: (p: PaymentAdmin) => void }) {
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState<'approve' | 'reject' | null>(null);
  const p = payment;
  const reviewable = p?.status === 'verification_pending';

  const act = async (kind: 'approve' | 'reject') => {
    if (!p) return;
    if (kind === 'reject' && !note.trim()) {
      toast.error('Add a note', 'Tell the learner why the transfer was rejected.');
      return;
    }
    setBusy(kind);
    try {
      const saved = kind === 'approve' ? await adminApi.approvePayment(p.id, note.trim() || undefined) : await adminApi.rejectPayment(p.id, note.trim());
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
                ['Package', `${p.subscriptionPackageCode ?? '—'}${p.durationMonthsSnapshot ? ` · ${p.durationMonthsSnapshot} months` : p.subscriptionPeriodSnapshot === 'LIFETIME' ? ' · lifetime' : ''}`],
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
                <p className="text-sm font-semibold">Manual transfer awaiting verification</p>
                <p className="text-xs text-muted-foreground">Check the transfer in the bank or wallet statement. Approving grants the package immediately.</p>
                <Field label="Review note" hint="Required to reject; shown in the learner's payment history.">
                  <ATextarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Transfer found, CBE ref FT2534…" />
                </Field>
              </div>
            ) : p.status === 'review_required' ? (
              <p className="rounded-xl border border-highlight/30 bg-highlight-soft/40 p-3 text-sm">
                An online payment that needs a human check (for example the paid amount did not match). Confirm it in the ArifPay dashboard; if it was paid, grant access from the user page.
              </p>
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
