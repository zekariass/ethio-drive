'use client';

import * as React from 'react';
import { RotateCcw, Save, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { computeQuotas } from '@/lib/admin/ops';
import { useTopics } from '@/lib/admin/ref-data';
import type { LicenceCategory, MockTestConfigAdmin, TopicAdmin } from '@/lib/admin/types';
import { AInput, Field, Kbd, Spinner, Toggle, am, useSaveShortcut } from '@/components/backoffice/kit';
import { cn } from '@/lib/utils';

interface Draft {
  totalQuestions: number;
  durationMinutes: number;
  passMark: number;
  avoidRecentSessions: number;
  active: boolean;
  weights: Record<string, number>;
}

const fromConfig = (c?: MockTestConfigAdmin | null): Draft => ({
  totalQuestions: c?.totalQuestions ?? 50,
  durationMinutes: c?.durationMinutes ?? 60,
  passMark: c?.passMark ?? 37,
  avoidRecentSessions: c?.avoidRecentSessions ?? 2,
  active: c?.active ?? true,
  weights: { ...(c?.topicWeights ?? {}) },
});

/** Questions in a level-1 topic, including its children (all statuses; an approximation of the eligible bank). */
const available = (t: TopicAdmin) => (t.questionCount ?? 0) + (t.children ?? []).reduce((a, c) => a + (c.questionCount ?? 0), 0);

/**
 * Create or edit a mock test config: totals, pass mark, recent-session avoidance and the topic weights editor with a
 * live quota preview (CONTRACT §5). Mount it with a `key` per config so the draft resets.
 */
export function MockConfigEditor({
  open,
  onOpenChange,
  licence,
  config,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  licence: LicenceCategory | null;
  config: MockTestConfigAdmin | null;
  onSaved: (c: MockTestConfigAdmin) => void;
}) {
  const { topics, loading: topicsLoading } = useTopics();
  const [d, setD] = React.useState<Draft>(() => fromConfig(config));
  const [saving, setSaving] = React.useState(false);
  const level1 = React.useMemo(() => topics.filter((t) => t.active !== false).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id), [topics]);
  const quotaTopics = level1.map((t) => ({ id: t.id, sort: t.sort ?? 0, available: available(t) }));
  const preview = computeQuotas(d.totalQuestions || 0, quotaTopics, d.weights);
  const weightSum = Object.values(d.weights).reduce((a, b) => a + (b > 0 ? b : 0), 0);
  const automatic = Object.keys(d.weights).length === 0;

  const errors: Partial<Record<keyof Draft, string>> = {};
  if (!Number.isInteger(d.totalQuestions) || d.totalQuestions < 1 || d.totalQuestions > 200) errors.totalQuestions = '1 to 200';
  if (!Number.isInteger(d.durationMinutes) || d.durationMinutes < 1 || d.durationMinutes > 300) errors.durationMinutes = '1 to 300 minutes';
  if (!Number.isInteger(d.passMark) || d.passMark < 1 || d.passMark > d.totalQuestions) errors.passMark = `1 to ${d.totalQuestions || 1}`;
  if (!Number.isInteger(d.avoidRecentSessions) || d.avoidRecentSessions < 0 || d.avoidRecentSessions > 20) errors.avoidRecentSessions = '0 to 20';
  const valid = Object.keys(errors).length === 0;

  const setWeight = (id: number, v: number) => {
    const n = Math.max(0, Math.min(100, Math.round(Number.isFinite(v) ? v : 0)));
    setD((x) => {
      const w = { ...x.weights };
      // Starting from "automatic": materialise every topic at 0 so the map is explicit.
      if (Object.keys(w).length === 0) level1.forEach((t) => (w[String(t.id)] = 0));
      w[String(id)] = n;
      return { ...x, weights: w };
    });
  };

  const fillFromBank = () => {
    const w: Record<string, number> = {};
    const max = Math.max(1, ...quotaTopics.map((t) => t.available));
    quotaTopics.forEach((t) => (w[String(t.id)] = Math.round((t.available / max) * 100)));
    setD((x) => ({ ...x, weights: w }));
  };

  const save = async () => {
    if (!valid || saving || !licence) return;
    setSaving(true);
    const body: Partial<MockTestConfigAdmin> = {
      licenceCategoryId: licence.id,
      totalQuestions: d.totalQuestions,
      durationMinutes: d.durationMinutes,
      passMark: d.passMark,
      avoidRecentSessions: d.avoidRecentSessions,
      active: d.active,
      topicWeights: d.weights,
    };
    try {
      const saved = config ? await adminApi.updateMockConfig(config.id, body) : await adminApi.createMockConfig({ ...body, jurisdictionId: 1 });
      toast.success('Mock test config saved', licence.code);
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      toast.error('Could not save config', errorText(e));
    } finally {
      setSaving(false);
    }
  };

  useSaveShortcut(save, open);

  const numberInput = (k: 'totalQuestions' | 'durationMinutes' | 'passMark' | 'avoidRecentSessions') => (
    <AInput
      type="number"
      inputMode="numeric"
      value={Number.isFinite(d[k]) ? d[k] : ''}
      aria-invalid={!!errors[k]}
      onChange={(e) => setD((x) => ({ ...x, [k]: e.target.value === '' ? NaN : Math.trunc(Number(e.target.value)) }))}
    />
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {config ? 'Edit' : 'Create'} mock test config · {licence?.code}
          </DialogTitle>
          <DialogDescription>{licence?.name}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Questions" error={errors.totalQuestions} required>
            {numberInput('totalQuestions')}
          </Field>
          <Field label="Duration (min)" error={errors.durationMinutes} required>
            {numberInput('durationMinutes')}
          </Field>
          <Field
            label="Pass mark"
            error={errors.passMark}
            hint={d.totalQuestions > 0 && Number.isFinite(d.passMark) ? `${Math.round((d.passMark / d.totalQuestions) * 100)} % of ${d.totalQuestions}` : undefined}
            required
          >
            {numberInput('passMark')}
          </Field>
          <Field label="Avoid recent tests" error={errors.avoidRecentSessions} hint="questions from the last N tests come last">
            {numberInput('avoidRecentSessions')}
          </Field>
        </div>

        <Toggle checked={d.active} onChange={(v) => setD((x) => ({ ...x, active: v }))} label="Active" hint="Inactive configs fall back to the default licence category's config." />

        <div className="rounded-xl border border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
            <div>
              <p className="text-sm font-bold">Topic weights</p>
              <p className="text-xs text-muted-foreground">
                {automatic
                  ? 'Automatic: the server weights each topic by its number of eligible questions.'
                  : `Quota = floor(total × weight / ${weightSum || 'Σ'}), remainder by largest fraction; topics at 0 only fill shortfalls.`}
              </p>
            </div>
            <div className="flex gap-1.5">
              <Button type="button" size="sm" variant="ghost" onClick={fillFromBank} title="Set weights proportional to the questions in each topic">
                <Sparkles /> From bank
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setD((x) => ({ ...x, weights: {} }))} disabled={automatic}>
                <RotateCcw /> Reset to automatic
              </Button>
            </div>
          </div>
          {topicsLoading ? (
            <div className="p-3 text-sm text-muted-foreground">Loading topics…</div>
          ) : level1.length === 0 ? (
            <div className="p-3 text-sm text-muted-foreground">No topics yet. Import content first.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Topic</th>
                  <th className="px-3 py-2 text-left font-semibold">Weight</th>
                  <th className="px-3 py-2 text-right font-semibold" title="Questions in the topic and its children (all statuses)">Bank</th>
                  <th className="px-3 py-2 text-right font-semibold">Quota</th>
                </tr>
              </thead>
              <tbody>
                {level1.map((t) => {
                  const row = preview.rows.find((r) => r.id === t.id);
                  const w = automatic ? 0 : d.weights[String(t.id)] ?? 0;
                  return (
                    <tr key={t.id} className="border-t border-border">
                      <td className="max-w-[16rem] px-3 py-1.5">
                        <span className="block truncate font-medium">{am(t.name) || t.code}</span>
                        <span className="block text-[11px] text-subtle-foreground">{t.code}</span>
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={w}
                            onChange={(e) => setWeight(t.id, Number(e.target.value))}
                            className="h-1.5 w-full min-w-[8rem] cursor-pointer accent-[hsl(var(--primary))]"
                            aria-label={`Weight for ${t.code}`}
                          />
                          <AInput type="number" min={0} max={100} value={w} onChange={(e) => setWeight(t.id, Number(e.target.value))} className="h-8 w-16 px-2 text-right" aria-label={`Weight for ${t.code} (number)`} />
                        </div>
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">{available(t)}</td>
                      <td className={cn('px-3 py-1.5 text-right font-semibold tabular-nums', row?.capped && 'text-warning')} title={row?.capped ? 'Capped at the questions available' : undefined}>
                        {row?.quota ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted/40 text-xs">
                  <td className="px-3 py-2 font-semibold">Total</td>
                  <td className="px-3 py-2 text-muted-foreground">{automatic ? 'automatic' : `Σ weights ${weightSum}`}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{quotaTopics.reduce((a, t) => a + t.available, 0)}</td>
                  <td className={cn('px-3 py-2 text-right font-bold tabular-nums', preview.drawn < d.totalQuestions && 'text-warning')}>
                    {preview.drawn} / {d.totalQuestions || 0}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
          {!automatic && weightSum === 0 && <p className="border-t border-border px-3 py-2 text-xs text-destructive">All weights are 0: no topic would get questions. Set weights or reset to automatic.</p>}
          {preview.drawn < (d.totalQuestions || 0) && weightSum + (automatic ? 1 : 0) > 0 && (
            <p className="border-t border-border px-3 py-2 text-xs text-warning">
              The bank is smaller than the test: a shorter test is drawn and the pass mark scales to ⌈pass mark × drawn / total⌉.
            </p>
          )}
        </div>

        <DialogFooter className="items-center">
          <span className="me-auto hidden text-xs text-muted-foreground sm:inline">
            <Kbd>Ctrl</Kbd> + <Kbd>S</Kbd> saves
          </span>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!valid || saving || (!automatic && weightSum === 0)}>
            {saving ? <Spinner /> : <Save />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
