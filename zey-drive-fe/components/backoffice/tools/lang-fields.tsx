'use client';

import * as React from 'react';
import { icons, Circle } from 'lucide-react';
import type { LangMap } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import { iconKey } from '@/lib/admin/content-tools';
import { AInput, ATextarea, Field } from '@/components/backoffice/kit';
import { LangTabs } from '@/components/backoffice/pickers';

export interface LangFieldDef {
  key: string;
  label: string;
  multiline?: boolean;
  required?: boolean;
  placeholder?: string;
}

/**
 * Edits several language-map fields (e.g. name + description) with one language switcher.
 * Non-Amharic tabs show the Amharic source under each field.
 */
export function LangMapFields({
  fields,
  values,
  onChange,
  errors,
  readOnly,
}: {
  fields: LangFieldDef[];
  values: Record<string, LangMap>;
  onChange: (field: string, lang: string, value: string) => void;
  errors?: Record<string, string | undefined>;
  /** Show the values without letting them change (the language tabs still work). */
  readOnly?: boolean;
}) {
  const [lang, setLang] = React.useState('am');
  const filled = (l: string) => fields.some((f) => !!values[f.key]?.[l]?.trim());
  const nativeOf = CONTENT_LANGS.find((l) => l.code === lang)?.native ?? lang;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <LangTabs value={lang} onChange={setLang} filled={filled} />
        {lang !== 'am' && !readOnly && <span className="text-[11px] text-muted-foreground">Saved as a {nativeOf} translation (published)</span>}
      </div>
      {fields.map((f) => {
        const v = values[f.key]?.[lang] ?? '';
        const src = values[f.key]?.am ?? '';
        const id = `lf-${f.key}-${lang}`;
        return (
          <Field key={f.key} htmlFor={id} label={`${f.label} · ${nativeOf}`} required={f.required && lang === 'am'} error={lang === 'am' ? errors?.[f.key] : undefined}>
            {f.multiline ? (
              <ATextarea id={id} value={v} lang={lang} readOnly={readOnly} onChange={(e) => onChange(f.key, lang, e.target.value)} placeholder={f.placeholder} rows={3} />
            ) : (
              <AInput id={id} value={v} lang={lang} readOnly={readOnly} onChange={(e) => onChange(f.key, lang, e.target.value)} placeholder={f.placeholder} />
            )}
            {lang !== 'am' && src && <p className="rounded-md bg-muted/60 px-2 py-1 text-xs text-muted-foreground" lang="am">አማ: {src}</p>}
          </Field>
        );
      })}
    </div>
  );
}

/**
 * Clean a language map for the API: drops null/undefined but keeps blanks, because a blank non-am
 * value tells the server to delete that translation (and blank values are ignored on create).
 */
export function compactMap(m: LangMap | undefined): LangMap {
  const out: LangMap = {};
  for (const [k, v] of Object.entries(m ?? {})) if (v != null) out[k] = v;
  return out;
}

/** Renders a lucide icon by kebab-case name, or a neutral dot when unknown. */
export function LucideByName({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (icons as Record<string, React.ComponentType<{ className?: string }>>)[iconKey(name)];
  return Icon ? <Icon className={className} /> : <Circle className={className} strokeDasharray="2 3" />;
}
