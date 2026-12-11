'use client';

import * as React from 'react';
import { ExternalLink, Rocket, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText } from '@/lib/admin/api';
import { manifestUrl, releasePreviewCounts, type ReleasePreviewCounts } from '@/lib/admin/content-tools';
import type { ReleaseAdmin } from '@/lib/admin/types';
import { CONTENT_LANGS } from '@/lib/admin/types';
import { useAuthStore } from '@/lib/store';
import {
  ATextarea, ConfirmDialog, Empty, ErrorBox, Field, LoadingBlock, PageHeader, Panel, Spinner, Stat, fmtBytes, fmtDate, useLoad,
} from '@/components/backoffice/kit';
import { CopyButton } from '@/components/backoffice/pickers';

const native = (code: string) => CONTENT_LANGS.find((l) => l.code === code)?.native ?? code;

export default function ReleasesPage() {
  const isAdmin = useAuthStore((s) => s.user?.role?.toLowerCase() === 'admin');
  const releases = useLoad(() => adminApi.releases(), []);
  const [open, setOpen] = React.useState(false);
  const [notes, setNotes] = React.useState('');
  const [preview, setPreview] = React.useState<ReleasePreviewCounts | null>(null);
  const [previewError, setPreviewError] = React.useState<string | null>(null);

  const groups = React.useMemo(() => {
    const m = new Map<number, ReleaseAdmin[]>();
    for (const r of releases.data ?? []) m.set(r.version, [...(m.get(r.version) ?? []), r]);
    return [...m.entries()].sort((a, b) => b[0] - a[0]);
  }, [releases.data]);
  const latest = groups[0];

  const openPublish = () => {
    setNotes('');
    setPreview(null);
    setPreviewError(null);
    setOpen(true);
    releasePreviewCounts('am')
      .then(setPreview)
      .catch((e) => setPreviewError(errorText(e)));
  };

  const publish = async () => {
    try {
      const out = await adminApi.publishRelease(notes.trim() || undefined);
      toast.success(`Release v${out[0]?.version ?? ''} published`, out.map((r) => r.lang).join(', '));
      releases.reload();
    } catch (e) {
      toast.error('Publishing failed', errorText(e));
    }
  };

  return (
    <div>
      <PageHeader
        title="Content releases"
        description="A release builds one gzip pack per content language (Amharic always, plus every language enabled for content) with a new version. The apps download it through the manifest."
        actions={
          isAdmin ? (
            <Button size="sm" onClick={openPublish}>
              <Rocket /> Publish new release
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Only admins can publish.</span>
          )
        }
      />

      {releases.error ? (
        <ErrorBox error={releases.error} onRetry={releases.reload} />
      ) : releases.loading && !releases.data ? (
        <LoadingBlock rows={5} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Current version" value={latest ? `v${latest[0]}` : '—'} tone="primary" />
            <Stat label="Published" value={latest ? fmtDate(latest[1][0]?.publishedAt) : 'Never'} />
            <Stat label="Languages" value={latest ? latest[1].map((r) => r.lang).join(' · ') : '—'} />
            <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
              <p className="text-xs font-semibold text-muted-foreground">Manifest (am)</p>
              <a href={manifestUrl('am')} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                Open <ExternalLink className="size-3.5" />
              </a>
              <p className="mt-0.5 truncate font-mono text-[10px] text-subtle-foreground">{manifestUrl('am')}</p>
            </div>
          </div>

          {groups.length === 0 ? (
            <Empty icon={Package} title="No releases yet" description="The apps fall back to their bundled pack until the first release. Import or edit content, then publish." />
          ) : (
            <Panel bodyClassName="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Version</th>
                      <th className="px-2 py-2 font-semibold">Language</th>
                      <th className="px-2 py-2 font-semibold">Size</th>
                      <th className="px-2 py-2 font-semibold">Media</th>
                      <th className="px-2 py-2 font-semibold">Published</th>
                      <th className="px-2 py-2 font-semibold">By</th>
                      <th className="px-2 py-2 font-semibold">Notes</th>
                      <th className="px-4 py-2 font-semibold">SHA-256</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map(([version, rows], gi) =>
                      rows.map((r, i) => (
                        <tr key={r.id} className={i === 0 ? 'border-t border-border' : ''}>
                          {i === 0 && (
                            <td className="px-4 py-2 align-top" rowSpan={rows.length}>
                              <span className="font-bold tabular-nums">v{version}</span>
                              {gi === 0 && <span className="ms-2 rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success-soft-foreground">live</span>}
                            </td>
                          )}
                          <td className="px-2 py-2">{native(r.lang)}</td>
                          <td className="px-2 py-2 tabular-nums">{fmtBytes(r.size)}</td>
                          <td className="px-2 py-2 tabular-nums">{r.mediaCount ?? '—'}</td>
                          <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">{fmtDate(r.publishedAt)}</td>
                          <td className="px-2 py-2 text-muted-foreground">
                            {/* publishedBy is the admin's user id */}
                            {r.publishedBy ? (
                              <span className="font-mono text-xs" title={r.publishedBy}>
                                {/^[0-9a-f-]{36}$/i.test(r.publishedBy) ? `${r.publishedBy.slice(0, 8)}…` : r.publishedBy}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="max-w-[260px] px-2 py-2 text-muted-foreground">
                            <span className="line-clamp-2">{r.notes || '—'}</span>
                          </td>
                          <td className="px-4 py-2">
                            {r.sha256 ? (
                              <span className="flex items-center gap-1">
                                <span className="font-mono text-xs" title={r.sha256}>{r.sha256.slice(0, 12)}…</span>
                                <CopyButton text={r.sha256} label="" />
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Publish release v${(latest?.[0] ?? 0) + 1}?`}
        description="Every app downloads it on its next content check. Only published, active content goes in; drafts stay out."
        confirmLabel="Publish"
        onConfirm={publish}
      >
        <div className="space-y-3">
          <div className="rounded-xl bg-muted/50 p-3 text-sm">
            {previewError ? (
              <p className="text-destructive">Could not build a preview: {previewError}</p>
            ) : !preview ? (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Spinner /> Counting what goes in…
              </p>
            ) : (
              <dl className="grid grid-cols-3 gap-x-3 gap-y-1">
                {(
                  [
                    ['Topics', preview.topics],
                    ['Chapters', preview.books],
                    ['Sections', preview.sections],
                    ['Questions', preview.questions],
                    ['Signs', preview.trafficSigns],
                    ['Mock configs', preview.mockTestConfigs],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] text-muted-foreground">{k}</dt>
                    <dd className="font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <Field label="Release notes (optional)">
            <ATextarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="e.g. Chapter 3 sections 3.1–3.4 and 40 questions" />
          </Field>
        </div>
      </ConfirmDialog>
    </div>
  );
}
