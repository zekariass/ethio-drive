"use client"

import * as React from 'react'
import { Link } from '@/i18n/routing'
import { Pencil, Plus, Timer } from 'lucide-react'
import { adminApi } from '@/lib/admin/api'
import { fmtDuration, formatPhone } from '@/lib/admin/ops'
import { useLicences, useTopics } from '@/lib/admin/ref-data'
import type { LicenceCategory, MockTestConfigAdmin } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ASelect, Empty, ErrorBox, LoadingBlock, PageHeader, Pager, StatusPill, am, fmtDate, useLoad } from '@/components/backoffice/kit'
import { DHead, DTable, Td, Th, Tr } from '@/components/backoffice/ops/table'
import { MockConfigEditor } from '@/components/backoffice/ops/mock-config-editor'

export default function MockTestsPage() {
  return (
    <div>
      <PageHeader
        title="Mock tests"
        description="Exam settings per licence category, and the tests learners have taken. Changes apply to new tests; the mobile apps receive them with the next content release."
      />
      <Tabs defaultValue="configs">
        <TabsList>
          <TabsTrigger value="configs">Configs</TabsTrigger>
          <TabsTrigger value="attempts">Attempts</TabsTrigger>
        </TabsList>
        <TabsContent value="configs"><ConfigsTab /></TabsContent>
        <TabsContent value="attempts"><AttemptsTab /></TabsContent>
      </Tabs>
    </div>
  )
}

function ConfigsTab() {
  const { licences, loading: licLoading } = useLicences()
  const { topics } = useTopics()
  const configs = useLoad(() => adminApi.mockConfigs(), [])
  const [editing, setEditing] = React.useState<{ licence: LicenceCategory; config: MockTestConfigAdmin | null } | null>(null)

  const topicName = (id: string) => {
    const t = topics.find((x) => String(x.id) === id)
    return t ? am(t.name) || t.code : `#${id}`
  }

  if (configs.error) return <ErrorBox error={configs.error} onRetry={configs.reload} />
  if (!configs.data || licLoading) return <LoadingBlock rows={6} />

  const byLicence = new Map(configs.data.map((c) => [c.licenceCategoryId, c]))
  const defaultLic = licences.find((l) => l.isDefault)

  return (
    <>
      <DTable>
        <DHead>
          <Th>Licence</Th>
          <Th align="right">Questions</Th>
          <Th align="right">Duration</Th>
          <Th align="right">Pass mark</Th>
          <Th>Topic weights</Th>
          <Th align="right">Avoid recent</Th>
          <Th>Status</Th>
          <Th />
        </DHead>
        <tbody>
          {licences.map((l) => {
            const c = byLicence.get(l.id) ?? null
            const weights = Object.entries(c?.topicWeights ?? {}).filter(([, w]) => w > 0)
            return (
              <Tr key={l.id} onClick={() => setEditing({ licence: l, config: c })}>
                <Td>
                  <span className="font-semibold">{l.code}</span>
                  {l.isDefault && <span className="ms-2 rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary-soft-foreground">default</span>}
                  <span className="block max-w-[14rem] truncate text-xs text-muted-foreground">{l.name}</span>
                </Td>
                {c ? (
                  <>
                    <Td align="right">{c.totalQuestions}</Td>
                    <Td align="right">{c.durationMinutes} min</Td>
                    <Td align="right">
                      {c.passMark} <span className="text-xs text-muted-foreground">({Math.round((c.passMark / c.totalQuestions) * 100)} %)</span>
                    </Td>
                    <Td className="max-w-[22rem]">
                      {weights.length === 0 ? (
                        <span className="text-xs text-muted-foreground">automatic (by question count)</span>
                      ) : (
                        <span className="line-clamp-2 text-xs">{weights.map(([id, w]) => `${topicName(id)} ${w}`).join(' · ')}</span>
                      )}
                    </Td>
                    <Td align="right">{c.avoidRecentSessions ?? 0}</Td>
                    <Td><StatusPill status={c.active ? 'active' : 'inactive'} /></Td>
                    <Td align="right">
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${l.code}`} onClick={(e) => { e.stopPropagation(); setEditing({ licence: l, config: c }) }}>
                        <Pencil />
                      </Button>
                    </Td>
                  </>
                ) : (
                  <>
                    <Td colSpan={6} className="text-xs text-muted-foreground">
                      No own config: uses {defaultLic ? `${defaultLic.code}'s` : 'the default'} config.
                    </Td>
                    <Td align="right">
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setEditing({ licence: l, config: null }) }}>
                        <Plus /> Create
                      </Button>
                    </Td>
                  </>
                )}
              </Tr>
            )
          })}
        </tbody>
      </DTable>
      <p className="mt-2 text-xs text-muted-foreground">Click a row to edit. Weights are per level-1 topic; quotas are previewed with the same algorithm the apps and server use.</p>

      {editing && (
        <MockConfigEditor
          key={`${editing.config?.id ?? 'new'}-${editing.licence.id}`}
          open
          onOpenChange={(v) => !v && setEditing(null)}
          licence={editing.licence}
          config={editing.config}
          onSaved={(saved) =>
            configs.setData((list) => {
              const rest = (list ?? []).filter((c) => c.id !== saved.id)
              return [...rest, saved]
            })
          }
        />
      )}
    </>
  )
}

function AttemptsTab() {
  const { licences } = useLicences()
  const [status, setStatus] = React.useState('')
  const [licenceCategoryId, setLicence] = React.useState<number | undefined>()
  const [page, setPage] = React.useState(0)
  const list = useLoad(() => adminApi.mockTests({ status: status || undefined, licenceCategoryId, page, size: 25 }), [status, licenceCategoryId, page])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ASelect value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }} className="w-44" aria-label="Status">
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="in_progress">In progress</option>
          <option value="abandoned">Abandoned</option>
        </ASelect>
        <ASelect value={licenceCategoryId ?? ''} onChange={(e) => { setLicence(e.target.value ? Number(e.target.value) : undefined); setPage(0) }} className="w-52" aria-label="Licence category">
          <option value="">All licence categories</option>
          {licences.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.name}</option>)}
        </ASelect>
      </div>
      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock rows={8} />
      ) : list.data.items.length === 0 ? (
        <Empty icon={Timer} title="No mock tests yet" description="Tests started on the web appear here; tests taken offline in the app arrive with sync." />
      ) : (
        <>
          <DTable className={list.loading ? 'opacity-60' : undefined}>
            <DHead>
              <Th>User</Th>
              <Th>Licence</Th>
              <Th>Status</Th>
              <Th align="right">Score</Th>
              <Th>Result</Th>
              <Th align="right">Time</Th>
              <Th>Started</Th>
            </DHead>
            <tbody>
              {list.data.items.map((m) => (
                <Tr key={m.id}>
                  <Td>
                    <Link href={`/backoffice/users/${m.userId}`} className="font-medium hover:text-primary hover:underline">{formatPhone(m.userPhone) || m.userEmail || m.userId.slice(0, 8)}</Link>
                    {m.userName && <span className="block text-xs text-muted-foreground">{m.userName}</span>}
                  </Td>
                  <Td>{m.licenceCategory?.code ?? '—'}</Td>
                  <Td><StatusPill status={m.status} /></Td>
                  <Td align="right">{m.correctAnswers ?? m.totalScore ?? '—'} / {m.totalQuestions}</Td>
                  <Td>{m.passed == null ? '—' : <StatusPill status={m.passed ? 'succeeded' : 'failed'} label={m.passed ? 'passed' : 'failed'} />}</Td>
                  <Td align="right">{fmtDuration(m.totalTimeSeconds)}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(m.startedAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </DTable>
          <Pager page={list.data.page} totalPages={list.data.totalPages} total={list.data.totalElements} onPage={setPage} />
        </>
      )}
    </div>
  )
}
