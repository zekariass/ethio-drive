'use client';

import * as React from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { fromLocalInput, toLocalInput } from '@/lib/admin/ops';
import { formatBirr } from '@/lib/billing/money';
import type { PackageAdmin, PackageWrite } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import { AInput, ASelect, ATextarea, Field, Kbd, Spinner, Toggle, useSaveShortcut } from '@/components/backoffice/kit';
import { LangTabs, LicenceCodePicker } from '@/components/backoffice/pickers';

const PERIODS: { value: string; label: string; months: number | null }[] = [
  { value: '1_DAY', label: '1 day', months: null },
  { value: '7_DAY', label: '7 days (a week)', months: null },
  { value: '1_MONTH', label: '1 month', months: 1 },
  { value: '3_MONTH', label: '3 months', months: 3 },
  { value: '6_MONTH', label: '6 months', months: 6 },
  { value: '1_YEAR', label: '1 year', months: 12 },
  { value: 'LIFETIME', label: 'Lifetime (one-time)', months: null },
];

type Text = { name: string; description: string; featuresMd: string };

interface Draft {
  code: string;
  period: string;
  customPeriod: string;
  durationMonths: string;
  price: string;
  isActive: boolean;
  badge: string;
  customBadge: string;
  salePrice: string;
  saleExpireAt: string;
  availableFrom: string;
  availableUntil: string;
  maxDevices: string;
  offlineLeaseDays: string;
  scope: string[];
  text: Record<string, Text>;
}

const birr = (minor: number | null | undefined) => (minor == null ? '' : String(minor / 100));

function fromPackage(p: PackageAdmin | null): Draft {
  const text: Record<string, Text> = {};
  for (const l of CONTENT_LANGS) {
    const t = p?.translations?.[l.code];
    text[l.code] = { name: t?.name ?? '', description: t?.description ?? '', featuresMd: t?.featuresMd ?? '' };
  }
  if (p && !text.am.name) text.am = { name: p.name ?? '', description: p.description ?? '', featuresMd: p.featuresMd ?? '' };
  const known = PERIODS.some((x) => x.value === p?.period);
  const badge = p?.badge ?? '';
  return {
    code: p?.code ?? '',
    period: !p ? '1_MONTH' : known ? p.period : 'custom',
    customPeriod: known ? '' : p?.period ?? '',
    durationMonths: p?.durationMonths != null ? String(p.durationMonths) : p ? '' : '1',
    price: birr(p?.amountMinor),
    isActive: p?.isActive ?? true,
    badge: !badge ? '' : ['popular', 'best_value'].includes(badge) ? badge : 'custom',
    customBadge: ['popular', 'best_value'].includes(badge) ? '' : badge,
    salePrice: birr(p?.configuredSalePriceMinor ?? null),
    saleExpireAt: toLocalInput(p?.saleExpireAt),
    availableFrom: toLocalInput(p?.availableFrom),
    availableUntil: toLocalInput(p?.availableUntil),
    maxDevices: p?.maxDevices != null ? String(p.maxDevices) : '',
    offlineLeaseDays: p?.offlineLeaseDays != null ? String(p.offlineLeaseDays) : '',
    scope: p?.licenceCategoryScope ?? [],
    text,
  };
}

const toMinor = (s: string) => (s.trim() === '' ? null : Math.round(Number(s) * 100));
const toInt = (s: string) => (s.trim() === '' ? null : Number(s));

/** Create or edit a subscription package (BE-3 admin fields). Mount with a `key` per package. */
export function PackageEditor({
  open,
  onOpenChange,
  pkg,
  nextSort,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  pkg: PackageAdmin | null;
  nextSort: number;
  onSaved: (p: PackageAdmin) => void;
}) {
  const [d, setD] = React.useState<Draft>(() => fromPackage(pkg));
  const [lang, setLang] = React.useState('am');
  const [saving, setSaving] = React.useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setText = (k: keyof Text, v: string) => setD((x) => ({ ...x, text: { ...x.text, [lang]: { ...x.text[lang], [k]: v } } }));

  const period = d.period === 'custom' ? d.customPeriod.trim().toUpperCase() : d.period;
  const lifetime = period === 'LIFETIME';
  // N_DAY packages (1–999 days): the length is the period's number, and they have no months.
  const isDays = /_DAY$/.test(period);
  const dayMatch = /^([1-9]\d{0,2})_DAY$/.exec(period);
  const days = dayMatch ? Number(dayMatch[1]) : null;
  const priceMinor = toMinor(d.price);
  const saleMinor = toMinor(d.salePrice);

  const errors: Record<string, string> = {};
  if (!pkg && !/^[A-Z0-9_-]+$/.test(d.code)) errors.code = 'Uppercase letters, digits, _ and - only';
  if (!d.text.am.name.trim()) errors.name = 'Amharic name is required';
  if (priceMinor == null || !Number.isFinite(priceMinor) || priceMinor < 0) errors.price = 'Enter a price in birr';
  if (!period) errors.period = 'Choose a period';
  if (isDays && days == null) errors.period = 'Use N_DAY with N from 1 to 999 (e.g. 7_DAY)';
  if (!lifetime && !isDays) {
    const m = toInt(d.durationMonths);
    if (m == null || !Number.isInteger(m) || m < 1) errors.durationMonths = 'Whole months ≥ 1 (LIFETIME has none)';
  }
  if (saleMinor != null && (!Number.isFinite(saleMinor) || saleMinor < 0 || (priceMinor != null && saleMinor >= priceMinor))) errors.salePrice = 'Must be below the list price';
  if (d.availableFrom && d.availableUntil && new Date(d.availableFrom) >= new Date(d.availableUntil)) errors.availableUntil = 'Must be after "available from"';
  for (const k of ['maxDevices', 'offlineLeaseDays'] as const) {
    const n = toInt(d[k]);
    if (n != null && (!Number.isInteger(n) || n < 1)) errors[k] = 'Whole number ≥ 1, or empty for the default';
  }
  const valid = Object.keys(errors).length === 0;

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    const translations: Record<string, Record<string, string>> = {};
    for (const l of CONTENT_LANGS) {
      const t = d.text[l.code];
      if (l.code === 'am' || t.name || t.description || t.featuresMd || pkg?.translations?.[l.code]) translations[l.code] = { name: t.name, description: t.description, featuresMd: t.featuresMd };
    }
    const badge = d.badge === 'custom' ? d.customBadge.trim() : d.badge;
    const body: PackageWrite = {
      amountMinor: priceMinor ?? 0,
      isActive: d.isActive,
      badge: pkg ? badge : badge || null,
      licenceCategoryScope: d.scope,
      translations,
    };
    if (!lifetime && !isDays) body.durationMonths = toInt(d.durationMonths);
    if (toInt(d.maxDevices) != null) body.maxDevices = toInt(d.maxDevices);
    if (toInt(d.offlineLeaseDays) != null) body.offlineLeaseDays = toInt(d.offlineLeaseDays);
    if (saleMinor != null) {
      body.salePriceMinor = saleMinor;
      body.saleExpireAt = fromLocalInput(d.saleExpireAt);
    } else if (pkg) body.clearSale = true;
    // The server ignores null bounds and applies clearAvailability after setting them, so removing one bound
    // while keeping the other takes two requests: clear both, then set the one that remains.
    const clearedABound = !!pkg && ((!!pkg.availableFrom && !d.availableFrom) || (!!pkg.availableUntil && !d.availableUntil));
    if (d.availableFrom) body.availableFrom = fromLocalInput(d.availableFrom);
    if (d.availableUntil) body.availableUntil = fromLocalInput(d.availableUntil);
    if (pkg && !d.availableFrom && !d.availableUntil) body.clearAvailability = true;
    try {
      let saved: PackageAdmin;
      if (pkg) {
        if (clearedABound && (d.availableFrom || d.availableUntil)) await adminApi.updatePackage(pkg.id, { clearAvailability: true });
        saved = await adminApi.updatePackage(pkg.id, body);
      } else {
        saved = await adminApi.createPackage({
          ...body,
          jurisdictionId: 1,
          code: d.code,
          currency: 'ETB',
          period,
          durationMonths: lifetime || isDays ? null : toInt(d.durationMonths),
          durationDays: isDays ? days : null,
          sortOrder: nextSort,
        });
      }
      toast.success(pkg ? 'Package saved' : 'Package created', saved.code);
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      toast.error('Could not save package', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  useSaveShortcut(save, open);
  const t = d.text[lang];

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pkg ? `Edit ${pkg.code}` : 'New package'}</DialogTitle>
          <DialogDescription>Prices are in birr. Learners are charged the sale price while a sale is active.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Code" error={errors.code} hint={pkg ? 'Fixed after creation' : 'e.g. 3_MONTH'} required>
            <AInput value={d.code} disabled={!!pkg} onChange={(e) => set('code', e.target.value.toUpperCase())} aria-invalid={!!errors.code} />
          </Field>
          <Field label="Period" error={errors.period} hint={pkg ? 'Fixed after creation' : undefined} required>
            <ASelect
              value={d.period}
              disabled={!!pkg}
              onChange={(e) => {
                const p = PERIODS.find((x) => x.value === e.target.value);
                setD((x) => ({ ...x, period: e.target.value, durationMonths: p ? (p.months == null ? '' : String(p.months)) : x.durationMonths }));
              }}
            >
              {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              <option value="custom">Custom…</option>
            </ASelect>
            {d.period === 'custom' && <AInput className="mt-1.5" placeholder="e.g. 2_MONTH or 14_DAY" value={d.customPeriod} disabled={!!pkg} onChange={(e) => set('customPeriod', e.target.value.toUpperCase())} />}
          </Field>
          {isDays ? (
            <Field label="Duration (days)" hint="Set by the period">
              <AInput type="number" value={days ?? ''} disabled />
            </Field>
          ) : (
            <Field label="Duration (months)" error={errors.durationMonths} hint={lifetime ? 'Lifetime: no expiry' : undefined}>
              <AInput type="number" min={1} value={lifetime ? '' : d.durationMonths} disabled={lifetime} onChange={(e) => set('durationMonths', e.target.value)} aria-invalid={!!errors.durationMonths} />
            </Field>
          )}
        </div>

        <div className="space-y-2 rounded-xl border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold">Name and description</p>
            <LangTabs value={lang} onChange={setLang} filled={(l) => !!d.text[l]?.name.trim()} />
          </div>
          <Field label={`Name (${lang})`} error={lang === 'am' ? errors.name : undefined} required={lang === 'am'}>
            <AInput value={t.name} onChange={(e) => setText('name', e.target.value)} placeholder={lang !== 'am' ? d.text.am.name : undefined} />
          </Field>
          <Field label={`Description (${lang})`}>
            <ATextarea rows={2} value={t.description} onChange={(e) => setText('description', e.target.value)} placeholder={lang !== 'am' ? d.text.am.description : undefined} />
          </Field>
          <Field label={`Features (${lang}, Markdown list)`} hint="Optional, e.g. - ሁሉም ምዕራፎች">
            <ATextarea rows={3} className="font-mono text-[13px]" value={t.featuresMd} onChange={(e) => setText('featuresMd', e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Price (Br)" error={errors.price} required hint={priceMinor != null && Number.isFinite(priceMinor) ? formatBirr(priceMinor, 'en') : undefined}>
            <AInput type="number" min={0} step="0.01" value={d.price} onChange={(e) => set('price', e.target.value)} aria-invalid={!!errors.price} />
          </Field>
          <Field label="Sale price (Br)" error={errors.salePrice} hint="Empty = no sale">
            <AInput type="number" min={0} step="0.01" value={d.salePrice} onChange={(e) => set('salePrice', e.target.value)} aria-invalid={!!errors.salePrice} />
          </Field>
          <Field label="Sale ends" hint="Empty = until removed">
            <AInput type="datetime-local" value={d.saleExpireAt} disabled={!d.salePrice} onChange={(e) => set('saleExpireAt', e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Badge">
            <ASelect value={d.badge} onChange={(e) => set('badge', e.target.value)}>
              <option value="">None</option>
              <option value="popular">Popular</option>
              <option value="best_value">Best value</option>
              <option value="custom">Custom…</option>
            </ASelect>
            {d.badge === 'custom' && <AInput className="mt-1.5" value={d.customBadge} onChange={(e) => set('customBadge', e.target.value)} placeholder="badge key" />}
          </Field>
          <Field label="Available from" hint="Empty = always">
            <AInput type="datetime-local" value={d.availableFrom} onChange={(e) => set('availableFrom', e.target.value)} />
          </Field>
          <Field label="Available until" error={errors.availableUntil}>
            <AInput type="datetime-local" value={d.availableUntil} onChange={(e) => set('availableUntil', e.target.value)} aria-invalid={!!errors.availableUntil} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Max devices" error={errors.maxDevices} hint={pkg?.maxDevices != null ? 'Once set it cannot be reset to the default (server)' : 'Empty = server default (2)'}>
            <AInput type="number" min={1} value={d.maxDevices} onChange={(e) => set('maxDevices', e.target.value)} aria-invalid={!!errors.maxDevices} />
          </Field>
          <Field label="Offline lease (days)" error={errors.offlineLeaseDays} hint={pkg?.offlineLeaseDays != null ? 'Once set it cannot be reset to the default (server)' : `Empty = server default (${lifetime ? 60 : 14})`}>
            <AInput type="number" min={1} value={d.offlineLeaseDays} onChange={(e) => set('offlineLeaseDays', e.target.value)} aria-invalid={!!errors.offlineLeaseDays} />
          </Field>
        </div>

        <Field label="Licence categories" hint="Which licences this package unlocks. All = every category.">
          <LicenceCodePicker value={d.scope} onChange={(v) => set('scope', v)} />
        </Field>

        <Toggle checked={d.isActive} onChange={(v) => set('isActive', v)} label="Active" hint="Inactive packages are hidden from the pricing page." />

        <DialogFooter className="items-center">
          <span className="me-auto hidden text-xs text-muted-foreground sm:inline">
            <Kbd>Ctrl</Kbd> + <Kbd>S</Kbd> saves
          </span>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={!valid || saving}>{saving ? <Spinner /> : <Save />} Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
