'use client';

import * as React from 'react';
import { CheckCircle2, FileArchive, FlaskConical, PackageOpen, Rocket, Search, Upload, XCircle, AlertTriangle } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { invalidateRef } from '@/lib/admin/ref-data';
import type { BackofficeEdit, BackofficeEditsChoice, ImportIssue, ImportReport } from '@/lib/admin/types';
import { useAuthStore } from '@/lib/store';
import { AInput, ConfirmDialog, Empty, PageHeader, Panel, Spinner, Stat, fmtBytes } from '@/components/backoffice/kit';
import { Chip } from '@/components/backoffice/pickers';

const fileId = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

export default function ImportPage() {
  const role = useAuthStore((s) => s.user?.role?.toLowerCase());
  const [file, setFile] = React.useState<File | null>(null);
  const [drag, setDrag] = React.useState(false);
  const [busy, setBusy] = React.useState<'dry' | 'import' | null>(null);
  const [dry, setDry] = React.useState<{ id: string; report: ImportReport } | null>(null);
  const [result, setResult] = React.useState<ImportReport | null>(null);
  const [requestError, setRequestError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const [choice, setChoice] = React.useState<BackofficeEditsChoice | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/\.zip$/i.test(f.name)) {
      toast.error('Choose a .zip file', 'Zip the zey-drive-content folder first.');
      return;
    }
    setFile(f);
    setDry(null);
    setResult(null);
    setRequestError(null);
    setChoice(null);
  };

  const runDry = async () => {
    if (!file) return;
    setBusy('dry');
    setRequestError(null);
    setResult(null);
    setChoice(null);
    try {
      const report = await adminApi.importZip(file, true);
      setDry({ id: fileId(file), report });
      const edited = report.backofficeEdits?.length ?? 0;
      if (report.ok && edited > 0) toast.info('Dry run passed', `${edited} item(s) were changed in the backoffice. Choose keep or replace before importing.`);
      else if (report.ok) toast.success('Dry run passed', `${report.warnings.length} warning(s). You can import now.`);
      else toast.error('Dry run found errors', `${report.errors.length} error(s); nothing was written.`);
    } catch (e) {
      setRequestError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const runImport = async () => {
    if (!file) return;
    setBusy('import');
    setRequestError(null);
    try {
      const report = await adminApi.importZip(file, false, edits.length > 0 && choice ? choice : undefined);
      setResult(report);
      if (report.ok) {
        toast.success('Imported', 'Publish a release so the apps receive it.');
        await Promise.all([invalidateRef('topics'), invalidateRef('books')]);
      } else {
        toast.error('Import failed', `${report.errors.length} error(s); nothing was written.`);
      }
    } catch (e) {
      setRequestError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  if (role && role !== 'admin') {
    return <Empty title="Admins only" description="Ask an admin to run imports." />;
  }

  const dryOfFile = !!file && !!dry && dry.id === fileId(file);
  const edits: BackofficeEdit[] = dryOfFile ? dry.report.backofficeEdits ?? [] : [];
  const canImport = dryOfFile && dry.report.ok && (edits.length === 0 || !!choice) && !busy;
  const shown = result ?? dry?.report ?? null;

  return (
    <div>
      <PageHeader
        title="Import content"
        description="Upload a zip of the zey-drive-content folder. Check it with a dry run first: the importer validates everything and writes nothing when anything is wrong. Imports upsert by code/number and never delete."
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              'flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors',
              drag ? 'border-primary bg-primary-soft/40' : 'border-border bg-card',
            )}
          >
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <FileArchive className="size-6" />
            </span>
            {file ? (
              <div>
                <p className="font-semibold">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {fmtBytes(file.size)} · {new Date(file.lastModified).toLocaleString('en-GB')}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Drop the content .zip here</p>
            )}
            <input ref={inputRef} type="file" accept=".zip,application/zip" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" variant="outline" onClick={() => inputRef.current?.click()} disabled={!!busy}>
                <Upload /> {file ? 'Choose another' : 'Choose zip'}
              </Button>
              <Button size="sm" onClick={() => void runDry()} disabled={!file || !!busy}>
                {busy === 'dry' ? <Spinner /> : <FlaskConical />} 1 · Dry run
              </Button>
              <Button size="sm" variant={canImport ? 'default' : 'outline'} onClick={() => setConfirm(true)} disabled={!canImport}>
                {busy === 'import' ? <Spinner /> : <PackageOpen />} 2 · Import
              </Button>
            </div>
            {file && !canImport && !busy && (
              <p className="text-xs text-subtle-foreground">
                {dryOfFile && !dry.report.ok
                  ? 'Fix the errors below, re-zip and run the dry run again.'
                  : dryOfFile && edits.length > 0 && !choice
                    ? 'Choose below what to do with the items changed in the backoffice.'
                    : 'Import unlocks after a successful dry run of this file.'}
              </p>
            )}
          </div>

          {requestError && (
            <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive-soft p-4 text-destructive-soft-foreground">
              <XCircle className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-bold">The server could not process the zip</p>
                <p className="text-sm">{requestError}</p>
              </div>
            </div>
          )}

          {edits.length > 0 && !result?.ok && <BackofficeEditsPanel edits={edits} choice={choice} onChoose={setChoice} disabled={!!busy} />}

          {shown && <ReportView report={shown} />}

          {result?.ok && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-success/30 bg-success-soft p-4 text-success-soft-foreground">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="size-5" />
                <p className="text-sm font-semibold">Imported. The apps get the change after the next content release.</p>
              </div>
              <Button asChild size="sm">
                <Link href="/backoffice/content/releases">
                  <Rocket /> Go to releases
                </Link>
              </Button>
            </div>
          )}
        </div>

        <Panel title="How to make the zip">
          <ol className="list-decimal space-y-2 ps-5 text-sm text-muted-foreground">
            <li>
              Zip the <span className="font-mono text-foreground">zey-drive-content</span> folder. Both layouts work: the files at the zip root
              (<span className="font-mono">topics.yaml</span>, <span className="font-mono">book/</span>, <span className="font-mono">questions/</span> …), or the whole folder one level down
              (<span className="font-mono">zey-drive-content/topics.yaml</span>).
            </li>
            <li>
              The server finds the root by looking for <span className="font-mono">topics.yaml</span>, <span className="font-mono">settings.yaml</span>, a <span className="font-mono">book/</span> or a
              <span className="font-mono"> questions/</span> folder at the top level or in a top-level folder. Deeper nesting is not detected.
            </li>
            <li>
              Include <span className="font-mono">media/</span>: every image a question, sign or <span className="font-mono">media:</span> link uses must be in the zip or already uploaded.
            </li>
            <li>
              Leave out <span className="font-mono">dist/</span> (generated) to keep the upload small. Windows: right-click the folder → Send to → Compressed (zipped) folder.
            </li>
            <li>Run the dry run, fix any errors (file · code · reason), zip again, then import and publish a release.</li>
          </ol>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Import this content?"
        description={`${file?.name ?? ''}: rows are created or updated by code/number in one transaction. Nothing is deleted. ${
          edits.length === 0
            ? ''
            : choice === 'keep'
              ? `The ${edits.length} item(s) changed in the backoffice keep their backoffice version (skipped). `
              : `The ${edits.length} item(s) changed in the backoffice are replaced with the file version; those backoffice changes are lost. `
        }Learners see the change after the next release.`}
        confirmLabel="Import"
        onConfirm={runImport}
      />
    </div>
  );
}

const CHANGE_TYPE: Record<string, string> = {
  question: 'Question',
  section: 'Book section',
  topic: 'Topic',
  book: 'Book',
  sign: 'Sign',
  sign_category: 'Sign category',
  media: 'Picture',
};

function BackofficeEditsPanel({
  edits,
  choice,
  onChoose,
  disabled,
}: {
  edits: BackofficeEdit[];
  choice: BackofficeEditsChoice | null;
  onChoose: (c: BackofficeEditsChoice) => void;
  disabled: boolean;
}) {
  const options: { value: BackofficeEditsChoice; title: string; text: string }[] = [
    {
      value: 'keep',
      title: 'Keep the backoffice version',
      text: 'These items are skipped; everything else is imported. Copy the backoffice changes into the content files later, so the files catch up.',
    },
    {
      value: 'replace',
      title: 'Replace with the file version',
      text: 'The files win. The backoffice changes to these items are lost (the change log still shows what they were).',
    },
  ];
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-warning" />
          {edits.length} item(s) were changed in the backoffice
        </span>
      }
      description="Their current version was made in the backoffice, not by the content files. Importing the files would overwrite those changes, so choose what to do."
    >
      <div className="mb-4 max-h-[320px] overflow-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-semibold">Item</th>
              <th className="px-3 py-2 font-semibold">File</th>
              <th className="px-3 py-2 font-semibold">Backoffice change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {edits.map((e) => (
              <tr key={`${e.type}:${e.code}`} className="align-top">
                <td className="px-3 py-1.5">
                  <span className="text-xs text-muted-foreground">{CHANGE_TYPE[e.type] ?? e.type}</span>{' '}
                  <span className="font-mono text-xs">{e.code}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{e.file}</td>
                <td className="px-3 py-1.5 text-xs">
                  {e.action}
                  {e.changedBy ? ` by ${e.changedBy}` : ''}
                  {e.changedByRole ? ` (${e.changedByRole.replace('_', ' ')})` : ''} · {new Date(e.changedAt).toLocaleString('en-GB')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div role="radiogroup" aria-label="What to do with the backoffice changes" className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={choice === o.value}
            disabled={disabled}
            onClick={() => onChoose(o.value)}
            className={cn(
              'rounded-xl border-2 p-3 text-left transition-colors disabled:opacity-60',
              choice === o.value ? 'border-primary bg-primary-soft/40' : 'border-border hover:border-primary/50',
            )}
          >
            <p className="text-sm font-semibold">{o.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{o.text}</p>
          </button>
        ))}
      </div>
    </Panel>
  );
}

function ReportView({ report }: { report: ImportReport }) {
  const [kind, setKind] = React.useState<'errors' | 'warnings'>(report.errors.length ? 'errors' : 'warnings');
  const [q, setQ] = React.useState('');
  const rows: ImportIssue[] = kind === 'errors' ? report.errors : report.warnings;
  const filtered = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    return rows.filter((r) => !n || `${r.file} ${r.code} ${r.reason}`.toLowerCase().includes(n));
  }, [rows, q]);
  const types = Object.keys(report.counts ?? {});

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          {report.ok ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-destructive" />}
          {report.dryRun ? 'Dry run' : 'Import'} {report.ok ? 'passed' : 'failed'}
        </span>
      }
      description={report.ok ? (report.dryRun ? 'Nothing was written.' : 'Changes were saved.') : 'Nothing was written.'}
    >
      {!report.dryRun && report.ok && (sum(report.kept) > 0 || sum(report.replaced) > 0) && (
        <p className="mb-4 rounded-xl bg-muted/50 p-3 text-sm">
          {sum(report.kept) > 0 && `${sum(report.kept)} item(s) changed in the backoffice were kept (skipped). `}
          {sum(report.replaced) > 0 && `${sum(report.replaced)} backoffice change(s) were replaced with the file version.`}
        </p>
      )}
      {types.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {types.map((t) => (
            <Stat
              key={t}
              label={t.replace(/([A-Z])/g, ' $1').toLowerCase()}
              value={report.counts[t]}
              hint={!report.dryRun && report.ok ? `${report.created?.[t] ?? 0} new · ${(report.counts[t] ?? 0) - (report.created?.[t] ?? 0)} updated` : 'found'}
            />
          ))}
        </div>
      )}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Chip active={kind === 'errors'} onClick={() => setKind('errors')}>
          <XCircle className="size-3" /> Errors · {report.errors.length}
        </Chip>
        <Chip active={kind === 'warnings'} onClick={() => setKind('warnings')}>
          <AlertTriangle className="size-3" /> Warnings · {report.warnings.length}
        </Chip>
        <div className="relative ms-auto w-64">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
          <AInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by file, code or reason" className="ps-8" />
        </div>
      </div>
      {filtered.length === 0 ? (
        <p className="rounded-xl bg-muted/50 p-4 text-center text-sm text-muted-foreground">{rows.length ? 'Nothing matches the filter.' : kind === 'errors' ? 'No errors.' : 'No warnings.'}</p>
      ) : (
        <div className="max-h-[480px] overflow-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">File</th>
                <th className="px-3 py-2 font-semibold">Code</th>
                <th className="px-3 py-2 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((r, i) => (
                <tr key={i} className={cn('align-top', kind === 'errors' && 'bg-destructive-soft/30')}>
                  <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{r.file}</td>
                  <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs">{r.code}</td>
                  <td className="px-3 py-1.5" lang="am">{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function sum(m?: Record<string, number>) {
  return Object.values(m ?? {}).reduce((a, b) => a + b, 0);
}
