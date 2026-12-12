'use client';

import * as React from 'react';
import { Eye, EyeOff, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import type { PaymentMethodAdmin, ReceivingAccountAdmin, ReceivingAccountWrite } from '@/lib/admin/types';
import { AInput, ASelect, ATextarea, Field, Spinner, Toggle, useSaveShortcut } from '@/components/backoffice/kit';
import { cn } from '@/lib/utils';

export const RAIL_LABELS: Record<string, string> = {
  TELEBIRR: 'Telebirr',
  CBE: 'CBE bank transfer',
  CBE_BIRR: 'CBE Birr',
  MPESA: 'M-Pesa',
  DASHEN: 'Dashen Bank',
  ABYSSINIA: 'Bank of Abyssinia',
};

// ------------------------------------------------------------------ receiving account

type AccountDraft = {
  label: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  phoneNumber: string;
  note: string;
  showBankName: boolean;
  showAccountHolderName: boolean;
  showAccountNumber: boolean;
  showPhoneNumber: boolean;
  showNote: boolean;
  isActive: boolean;
};

const toDraft = (a: ReceivingAccountAdmin | null): AccountDraft => ({
  label: a?.label ?? '',
  bankName: a?.bankName ?? '',
  accountHolderName: a?.accountHolderName ?? '',
  accountNumber: a?.accountNumber ?? '',
  phoneNumber: a?.phoneNumber ?? '',
  note: a?.note ?? '',
  showBankName: a?.showBankName ?? true,
  showAccountHolderName: a?.showAccountHolderName ?? true,
  showAccountNumber: a?.showAccountNumber ?? true,
  showPhoneNumber: a?.showPhoneNumber ?? true,
  showNote: a?.showNote ?? true,
  isActive: a?.isActive ?? true,
});

/** One field with its "show to learners" switch. */
function VisibleField({
  label,
  hint,
  shown,
  onShown,
  children,
}: {
  label: string;
  hint?: string;
  shown: boolean;
  onShown: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
      <Field label={label} hint={hint}>{children}</Field>
      <button
        type="button"
        onClick={() => onShown(!shown)}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors',
          shown ? 'border-primary/40 bg-primary-soft text-primary-soft-foreground' : 'border-border bg-muted text-muted-foreground',
        )}
        aria-pressed={shown}
        title={shown ? 'Learners see this field' : 'Hidden from learners (still used to check payments)'}
      >
        {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        {shown ? 'Shown' : 'Hidden'}
      </button>
    </div>
  );
}

export function ReceivingAccountEditor({
  open,
  onOpenChange,
  method,
  account,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  method: PaymentMethodAdmin;
  account: ReceivingAccountAdmin | null;
  onSaved: (a: ReceivingAccountAdmin) => void;
}) {
  const [d, setD] = React.useState<AccountDraft>(() => toDraft(account));
  const [saving, setSaving] = React.useState(false);
  const set = <K extends keyof AccountDraft>(k: K, v: AccountDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  const missingTarget = !d.accountNumber.trim() && !d.phoneNumber.trim();

  const save = async () => {
    if (missingTarget) {
      toast.error('Enter an account number or a phone number');
      return;
    }
    setSaving(true);
    const body: ReceivingAccountWrite = { ...d };
    try {
      const saved = account
        ? await adminApi.updateReceivingAccount(account.id, body)
        : await adminApi.addReceivingAccount(method.id, body);
      toast.success(account ? 'Account saved' : 'Account added', method.displayName);
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      toast.error('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save(), open && !saving);

  const preview: Array<[string, string]> = [];
  if (d.showBankName && d.bankName.trim()) preview.push(['Bank', d.bankName.trim()]);
  if (d.showAccountHolderName && d.accountHolderName.trim()) preview.push(['Name', d.accountHolderName.trim()]);
  if (d.showAccountNumber && d.accountNumber.trim()) preview.push(['Account', d.accountNumber.trim()]);
  if (d.showPhoneNumber && d.phoneNumber.trim()) preview.push(['Phone', d.phoneNumber.trim()]);
  if (d.showNote && d.note.trim()) preview.push(['Note', d.note.trim()]);

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{account ? 'Edit receiving account' : 'Add receiving account'} · {method.displayName}</DialogTitle>
          <DialogDescription>
            Where learners send the money. Use <b>Shown / Hidden</b> to choose what the app displays. Hidden details are still
            used to check that a verified payment reached this account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Field label="Label" hint="Optional heading in the app, e.g. “Main CBE account”">
            <AInput value={d.label} onChange={(e) => set('label', e.target.value)} />
          </Field>
          <VisibleField label="Bank name" shown={d.showBankName} onShown={(v) => set('showBankName', v)}>
            <AInput value={d.bankName} onChange={(e) => set('bankName', e.target.value)} placeholder="Commercial Bank of Ethiopia" />
          </VisibleField>
          <VisibleField label="Account holder name" hint="As it appears on receipts" shown={d.showAccountHolderName} onShown={(v) => set('showAccountHolderName', v)}>
            <AInput value={d.accountHolderName} onChange={(e) => set('accountHolderName', e.target.value)} />
          </VisibleField>
          <VisibleField label="Account number" hint="Bank account (CBE…)" shown={d.showAccountNumber} onShown={(v) => set('showAccountNumber', v)}>
            <AInput inputMode="numeric" value={d.accountNumber} onChange={(e) => set('accountNumber', e.target.value)} placeholder="1000xxxxxxxxx" />
          </VisibleField>
          <VisibleField label="Phone number" hint="Telebirr / CBE Birr / M-Pesa number" shown={d.showPhoneNumber} onShown={(v) => set('showPhoneNumber', v)}>
            <AInput inputMode="tel" value={d.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="09xxxxxxxx" />
          </VisibleField>
          <VisibleField label="Note" shown={d.showNote} onShown={(v) => set('showNote', v)}>
            <ATextarea rows={2} value={d.note} onChange={(e) => set('note', e.target.value)} placeholder="Optional extra instruction" />
          </VisibleField>
          <Toggle checked={d.isActive} onChange={(v) => set('isActive', v)} label="Active" hint="Inactive accounts are not shown and are not accepted as the receiver." />
          {missingTarget && <p className="text-xs font-medium text-destructive">Enter an account number or a phone number.</p>}

          <div className="rounded-xl border border-dashed border-border p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">What learners see</p>
            {d.label.trim() && <p className="mb-1 text-sm font-bold">{d.label.trim()}</p>}
            {preview.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing is shown. Learners only see the method’s instructions.</p>
            ) : (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {preview.map(([k, v]) => (
                  <React.Fragment key={k}>
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={() => void save()} disabled={saving}>{saving ? <Spinner /> : <Save />} Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ method

export function PaymentMethodEditor({
  open,
  onOpenChange,
  method,
  rails,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  method: PaymentMethodAdmin;
  rails: string[];
  onSaved: (m: PaymentMethodAdmin) => void;
}) {
  const manual = method.paymentChannel === 'MANUAL_TRANSFER';
  const [displayName, setDisplayName] = React.useState(method.displayName);
  const [displayOrder, setDisplayOrder] = React.useState(String(method.displayOrder ?? 0));
  const [rail, setRail] = React.useState(method.verificationRail ?? '');
  const [instructions, setInstructions] = React.useState(method.paymentInstructions ?? '');
  const [saving, setSaving] = React.useState(false);

  const save = async () => {
    if (!displayName.trim()) {
      toast.error('Enter a name');
      return;
    }
    setSaving(true);
    try {
      const saved = await adminApi.updatePaymentMethod(method.id, {
        displayName: displayName.trim(),
        displayOrder: Number.parseInt(displayOrder, 10) || 0,
        ...(manual ? { verificationRail: rail, paymentInstructions: instructions } : {}),
      });
      toast.success('Method saved', saved.displayName);
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      toast.error('Could not save', errorText(e));
    } finally {
      setSaving(false);
    }
  };
  useSaveShortcut(() => void save(), open && !saving);

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit {method.code}</DialogTitle>
          <DialogDescription>
            {manual
              ? 'Learners pay directly, then enter the receipt number. Veritas checks the receipt.'
              : 'Online checkout through the payment gateway.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <Field label="Name shown to learners" required>
              <AInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </Field>
            <Field label="Order">
              <AInput type="number" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} />
            </Field>
          </div>
          {manual && (
            <>
              <Field label="Veritas check" hint="Which receipt Veritas verifies for this method. Empty = always admin review.">
                <ASelect value={rail} onChange={(e) => setRail(e.target.value)}>
                  <option value="">— none (admin review) —</option>
                  {rails.map((r) => <option key={r} value={r}>{RAIL_LABELS[r] ?? r}</option>)}
                </ASelect>
              </Field>
              <Field label="Instructions (HTML)" hint="Shown above the account details, e.g. “Send the exact package price, then enter the transaction number.”">
                <ATextarea rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
              </Field>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={() => void save()} disabled={saving}>{saving ? <Spinner /> : <Save />} Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
