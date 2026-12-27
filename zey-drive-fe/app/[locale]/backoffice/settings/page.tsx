"use client"

import * as React from 'react'
import { Save } from 'lucide-react'
import { adminApi, errorText } from '@/lib/admin/api'
import { invalidateRef } from '@/lib/admin/ref-data'
import type { ContentSettings, LanguageAdmin, SystemConfigItem } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'
import { AInput, ErrorBox, LoadingBlock, PageHeader, Panel, Spinner, Toggle, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, Td, Th, Tr } from '@/components/backoffice/ops/table'

/** Lease and device keys (BE-3). Missing keys fall back to these server defaults. */
const LEASE_KEYS: { key: string; label: string; hint: string; def: number }[] = [
  { key: 'lease.default_days', label: 'Offline lease (days)', hint: 'How long a premium app works offline between syncs, unless the package sets its own.', def: 14 },
  { key: 'lease.lifetime_days', label: 'Lifetime lease (days)', hint: 'Offline lease length for LIFETIME packages.', def: 60 },
  { key: 'lease.free_days', label: 'Free-tier lease (days)', hint: 'Lease length for users without premium.', def: 30 },
  { key: 'device.default_max', label: 'Devices per account', hint: 'Premium devices allowed at once, unless the package sets its own.', def: 2 },
  { key: 'device.reclaims_per_30_days', label: 'Device switches per 30 days', hint: 'How often an account may take its seat back from another phone in any 30 days.', def: 3 },
]
/** Payment keys. Missing keys fall back to the server environment (BILLING_MAX_TRANSFER_AGE_HOURS). */
const PAYMENT_KEYS: { key: string; label: string; hint: string; def: number }[] = [
  {
    key: 'payment.max_transfer_age_hours',
    label: 'Transfer valid for (hours)',
    hint: 'A bank or Telebirr receipt is accepted only if the transfer was made at most this many hours ago. It is also how long a started payment stays open. 1 to 720.',
    def: 48,
  },
]
/** The "how to pay and verify" video (V18). Empty: no video. The server checks the link. */
const HELP_VIDEO_KEY = 'payment.help_video_url'
const CONTENT_KEYS = ['question.max_options', 'free.mock_tests']

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="System-wide rules for content, payments, offline access and languages. The apps receive content settings with the next release and lease settings at their next sync." />
      <ContentPanel />
      <PaymentPanel />
      <LeasePanel />
      <LanguagesPanel />
    </div>
  )
}

// ------------------------------------------------------------------ content

function ContentPanel() {
  const s = useLoad(() => adminApi.contentSettings(), [])
  const [draft, setDraft] = React.useState<{ maxOptions: string; freeMockTests: string } | null>(null)
  const [saving, setSaving] = React.useState(false)
  const cur = draft ?? (s.data ? { maxOptions: String(s.data.maxOptions), freeMockTests: String(s.data.freeMockTests) } : null)

  const maxOptions = Number(cur?.maxOptions)
  const free = Number(cur?.freeMockTests)
  const errMax = !Number.isInteger(maxOptions) || maxOptions < 2 || maxOptions > 5 ? '2 to 5' : undefined
  const errFree = !Number.isInteger(free) || free < 0 ? 'Whole number ≥ 0' : undefined
  const dirty = !!draft && !!s.data && (maxOptions !== s.data.maxOptions || free !== s.data.freeMockTests)

  const save = async () => {
    if (errMax || errFree || !dirty) return
    setSaving(true)
    try {
      const saved: ContentSettings = await adminApi.updateContentSettings({ maxOptions, freeMockTests: free })
      s.setData(() => saved)
      setDraft(null)
      void invalidateRef('settings')
      toast.success('Content settings saved')
    } catch (e) {
      toast.error('Could not save', errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="Content" description="Applies to the question editor, the importer and the mobile apps.">
      {s.error ? (
        <ErrorBox error={s.error} onRetry={s.reload} />
      ) : !cur ? (
        <LoadingBlock rows={2} />
      ) : (
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <SettingField
            label="Answer options per question (max)"
            hint="SINGLE_CHOICE questions may have 2 up to this many options (hard cap 5). Lowering it does not change existing questions, but they fail validation on their next save."
            value={cur.maxOptions}
            error={errMax}
            onChange={(v) => setDraft({ ...cur, maxOptions: v })}
          />
          <SettingField
            label="Free mock tests"
            hint="Mock tests a user without premium may start. Counted when started."
            value={cur.freeMockTests}
            error={errFree}
            onChange={(v) => setDraft({ ...cur, freeMockTests: v })}
          />
          <Button onClick={save} disabled={!dirty || !!errMax || !!errFree || saving}>{saving ? <Spinner /> : <Save />} Save</Button>
        </div>
      )}
    </Panel>
  )
}

function SettingField({ label, hint, value, error, onChange }: { label: string; hint: string; value: string; error?: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-muted-foreground">{label}</label>
      <AInput type="number" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className="w-32" />
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : <p className="text-xs text-subtle-foreground">{hint}</p>}
    </div>
  )
}

// ------------------------------------------------------------------ lease, devices, other keys

function LeasePanel() {
  const cfg = useLoad(() => adminApi.systemConfig(), [])
  const byName = new Map((cfg.data ?? []).map((c) => [c.name, c]))
  const others = (cfg.data ?? []).filter(
    (c) => !CONTENT_KEYS.includes(c.name) && !LEASE_KEYS.some((k) => k.key === c.name) && !PAYMENT_KEYS.some((k) => k.key === c.name) && c.name !== HELP_VIDEO_KEY,
  )

  const update = (saved: SystemConfigItem) => cfg.setData((xs) => (xs ?? []).map((x) => (x.name === saved.name ? saved : x)))

  return (
    <Panel title="Offline access and devices" description="Read by the lease service (CONTRACT §6). Packages can override devices and lease days.">
      {cfg.error ? (
        <ErrorBox error={cfg.error} onRetry={cfg.reload} />
      ) : !cfg.data ? (
        <LoadingBlock rows={4} />
      ) : (
        <div className="space-y-6">
          <div className="divide-y divide-border">
            {LEASE_KEYS.map((k) => {
              const item = byName.get(k.key)
              return (
                <ConfigRow
                  key={k.key}
                  name={k.key}
                  label={k.label}
                  hint={k.hint}
                  item={item}
                  fallback={k.def}
                  validate={(v) => (/^\d+$/.test(v) && Number(v) >= 1 ? undefined : 'Whole number ≥ 1')}
                  onSaved={update}
                />
              )
            })}
          </div>
          {others.length > 0 && (
            <details className="rounded-xl border border-border">
              <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Advanced: other system_config keys ({others.length})</summary>
              <div className="divide-y divide-border border-t border-border px-3">
                {others.map((c) => (
                  <ConfigRow key={c.id} name={c.name} label={c.name} item={c} validate={(v) => (v.trim() ? undefined : 'Required')} onSaved={update} mono />
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </Panel>
  )
}

// ------------------------------------------------------------------ payments

function PaymentPanel() {
  const cfg = useLoad(() => adminApi.systemConfig(), [])
  const byName = new Map((cfg.data ?? []).map((c) => [c.name, c]))
  const update = (saved: SystemConfigItem) => cfg.setData((xs) => (xs ?? []).map((x) => (x.name === saved.name ? saved : x)))

  return (
    <Panel title="Payments" description="Pay by transfer. A new rule applies to the next receipt that is checked.">
      {cfg.error ? (
        <ErrorBox error={cfg.error} onRetry={cfg.reload} />
      ) : !cfg.data ? (
        <LoadingBlock rows={1} />
      ) : (
        <div className="divide-y divide-border">
          {PAYMENT_KEYS.map((k) => (
            <ConfigRow
              key={k.key}
              name={k.key}
              label={k.label}
              hint={k.hint}
              item={byName.get(k.key)}
              fallback={k.def}
              validate={(v) => (/^\d+$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 720 ? undefined : 'Whole number of hours, 1 to 720')}
              onSaved={update}
            />
          ))}
          <ConfigRow
            name={HELP_VIDEO_KEY}
            label="How-to-pay video (YouTube link)"
            hint="Shown above the payment steps in the app and on the website. Learners see a change the next time they open that screen. Leave it empty for no video. The video must be public or unlisted, and allow embedding."
            item={byName.get(HELP_VIDEO_KEY)}
            fallback="no video"
            validate={() => undefined}
            onSaved={update}
            placeholder="https://youtu.be/…"
            inputClassName="w-72 max-w-full"
          />
        </div>
      )}
    </Panel>
  )
}

function ConfigRow({
  name,
  label,
  hint,
  item,
  fallback,
  validate,
  onSaved,
  mono,
  placeholder,
  inputClassName,
}: {
  name: string
  label: string
  hint?: string
  item?: SystemConfigItem
  fallback?: number | string
  validate: (v: string) => string | undefined
  onSaved: (c: SystemConfigItem) => void
  mono?: boolean
  placeholder?: string
  inputClassName?: string
}) {
  const [value, setValue] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const current = value ?? item?.value ?? ''
  const error = item ? validate(current) : undefined
  const dirty = value !== null && value !== item?.value

  const save = async () => {
    if (!item || error || !dirty) return
    setSaving(true)
    try {
      const saved = await adminApi.updateSystemConfig(name, current.trim())
      onSaved(saved)
      setValue(null)
      toast.success('Saved', `${name} = ${saved.value || '(empty)'}`)
    } catch (e) {
      toast.error(`Could not save ${name}`, errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-[14rem] flex-1">
        <p className={mono ? 'font-mono text-sm' : 'text-sm font-semibold'}>{label}</p>
        {!mono && <p className="font-mono text-[11px] text-subtle-foreground">{name}</p>}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {item ? (
        <form
          className="flex items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <div>
            <AInput value={current} onChange={(e) => setValue(e.target.value)} aria-invalid={!!error} className={inputClassName ?? (mono ? 'w-56' : 'w-28')} placeholder={placeholder} aria-label={name} />
            {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
          </div>
          <Button type="submit" size="sm" variant={dirty ? 'default' : 'outline'} className="h-9" disabled={!dirty || !!error || saving}>
            {saving ? <Spinner /> : <Save />} Save
          </Button>
        </form>
      ) : (
        <p className="max-w-xs text-right text-xs text-muted-foreground">
          Server default <span className="font-semibold text-foreground">{fallback}</span>. The key is not in system_config, so it cannot be changed here.
        </p>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ languages

function LanguagesPanel() {
  const langs = useLoad(() => adminApi.languages().then((xs) => [...xs].filter((l) => !l.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder)), [])
  const [busy, setBusy] = React.useState<string | null>(null)

  const toggle = async (l: LanguageAdmin, field: 'isUiEnabled' | 'isContentEnabled', v: boolean) => {
    setBusy(`${l.id}-${field}`)
    try {
      const saved = await adminApi.updateLanguage(l.id, { [field]: v })
      langs.setData((xs) => (xs ?? []).map((x) => (x.id === l.id ? { ...x, ...saved } : x)))
      toast.success(`${l.nativeName}: ${field === 'isUiEnabled' ? 'app language' : 'content'} ${v ? 'enabled' : 'disabled'}`)
    } catch (e) {
      toast.error('Could not update language', errorText(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Panel
      title="Languages"
      description="Content enabled: `?lang=` serves the language's published translations (Amharic fills the gaps) and the next release builds a pack for it. Enable content only when the translation is substantially done."
      bodyClassName="p-0"
    >
      {langs.error ? (
        <div className="p-4"><ErrorBox error={langs.error} onRetry={langs.reload} /></div>
      ) : !langs.data ? (
        <div className="p-4"><LoadingBlock rows={4} /></div>
      ) : (
        <DTable className="rounded-none border-0">
          <DHead>
            <Th>Language</Th>
            <Th>Code</Th>
            <Th>App language (UI)</Th>
            <Th>Content</Th>
          </DHead>
          <tbody>
            {langs.data.map((l) => (
              <Tr key={l.id}>
                <Td>
                  <span className="font-semibold">{l.nativeName}</span>
                  <span className="ms-2 text-xs text-muted-foreground">{l.name}</span>
                  {l.isSource && <span className="ms-2 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary-soft-foreground">source</span>}
                </Td>
                <Td className="font-mono text-xs">{l.code}</Td>
                <Td>
                  <Toggle checked={l.isUiEnabled} disabled={busy === `${l.id}-isUiEnabled` || (l.isSource && l.isUiEnabled)} onChange={(v) => void toggle(l, 'isUiEnabled', v)} label={l.isUiEnabled ? 'Enabled' : 'Disabled'} />
                </Td>
                <Td>
                  <Toggle
                    checked={l.isContentEnabled}
                    disabled={busy === `${l.id}-isContentEnabled` || l.isSource}
                    onChange={(v) => void toggle(l, 'isContentEnabled', v)}
                    label={l.isContentEnabled ? 'Enabled' : 'Disabled'}
                    hint={l.isSource ? 'Source language, always on' : undefined}
                  />
                </Td>
              </Tr>
            ))}
          </tbody>
        </DTable>
      )}
    </Panel>
  )
}
