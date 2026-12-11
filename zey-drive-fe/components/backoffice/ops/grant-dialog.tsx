'use client';

import * as React from 'react';
import { Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { fromLocalInput, toLocalInput } from '@/lib/admin/ops';
import type { EntitlementAdmin } from '@/lib/admin/types';
import { AInput, ATextarea, Field, Spinner } from '@/components/backoffice/kit';
import { Chip } from '@/components/backoffice/pickers';

const addMonths = (m: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + m);
  return toLocalInput(d.toISOString());
};

/** Manually grant premium access (subscription with an end date, or lifetime). */
export function GrantDialog({ userId, open, onOpenChange, onGranted }: { userId: string; open: boolean; onOpenChange: (v: boolean) => void; onGranted: (e: EntitlementAdmin) => void }) {
  const [type, setType] = React.useState<'subscription' | 'lifetime'>('subscription');
  const [startsAt, setStartsAt] = React.useState(() => toLocalInput(new Date().toISOString()));
  const [expiresAt, setExpiresAt] = React.useState(() => addMonths(1));
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const invalidRange = type === 'subscription' && (!expiresAt || new Date(expiresAt) <= new Date(startsAt));
  const valid = !!startsAt && !invalidRange && reason.trim().length > 0;

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    try {
      const e = await adminApi.grantEntitlement({
        userId,
        type,
        startsAt: fromLocalInput(startsAt)!,
        expiresAt: type === 'lifetime' ? null : fromLocalInput(expiresAt),
        reason: reason.trim(),
      });
      toast.success('Access granted', type === 'lifetime' ? 'Lifetime' : `until ${new Date(expiresAt).toLocaleDateString('en-GB')}`);
      onGranted(e);
      onOpenChange(false);
    } catch (err) {
      toast.error('Could not grant access', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Grant premium access</DialogTitle>
          <DialogDescription>For refunds handled outside the app, partners or support cases. Apps pick it up on their next lease refresh.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-1.5">
          <Chip active={type === 'subscription'} onClick={() => setType('subscription')}>Time-limited</Chip>
          <Chip active={type === 'lifetime'} onClick={() => setType('lifetime')}>Lifetime</Chip>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Starts" required>
            <AInput type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </Field>
          {type === 'subscription' && (
            <Field label="Expires" required error={invalidRange ? 'Must be after the start' : undefined}>
              <AInput type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} aria-invalid={invalidRange} />
            </Field>
          )}
        </div>
        {type === 'subscription' && (
          <div className="flex flex-wrap gap-1.5">
            {[1, 3, 6, 12].map((m) => (
              <Chip key={m} onClick={() => setExpiresAt(addMonths(m))}>+{m} mo</Chip>
            ))}
          </div>
        )}
        <Field label="Reason" required hint="Kept in the server log.">
          <ATextarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Paid by bank transfer, ref FT…" />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={!valid || busy}>{busy ? <Spinner /> : <Gift />} Grant</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
