"use client"

import * as React from 'react'
import { Trash2 } from 'lucide-react'
import { adminApi } from '@/lib/admin/api'
import type { IssueDetail, IssuePicture } from '@/lib/admin/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PictureButton, type PickerTexts } from '@/components/report/picture-picker'
import { Panel, fmtDate } from '@/components/backoffice/kit'

export const MAX_ISSUE_PICTURES = 5

export const PICKER_TEXTS: PickerTexts = {
  add: 'Add picture',
  remove: 'Remove picture',
  rejected: 'This file cannot be used. Choose a PNG or JPEG picture.',
}

/** Pictures are not public, so each is fetched with the staff member's sign-in and shown from memory. */
function usePicture(issueId: number, pictureId: number) {
  const [url, setUrl] = React.useState<string>()
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => {
    let current: string | undefined
    let gone = false
    adminApi.issuePicture(issueId, pictureId).then((blob) => {
      if (gone) return
      current = URL.createObjectURL(blob)
      setUrl(current)
    }).catch(() => { if (!gone) setFailed(true) })
    return () => { gone = true; if (current) URL.revokeObjectURL(current) }
  }, [issueId, pictureId])
  return { url, failed }
}

function Thumbnail({ issueId, picture, index, onOpen }: { issueId: number; picture: IssuePicture; index: number; onOpen: (url: string) => void }) {
  const { url, failed } = usePicture(issueId, picture.id)
  if (failed) return <span className="flex size-full items-center justify-center p-2 text-center text-xs text-muted-foreground">Could not load</span>
  if (!url) return <span className="block size-full animate-pulse bg-muted" />
  return (
    <button type="button" className="block size-full" onClick={() => onOpen(url)} aria-label={`Open picture ${index + 1}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- held in memory, nothing to optimise */}
      <img src={url} alt={`Picture ${index + 1}`} className="size-full object-cover" />
    </button>
  )
}

export function PicturesPanel({ data, busy, onAdd, onRemove }: {
  data: IssueDetail
  busy: boolean
  onAdd: (files: File[]) => Promise<void>
  onRemove: (pictureId: number) => void
}) {
  const [open, setOpen] = React.useState<string | null>(null)
  const room = MAX_ISSUE_PICTURES - data.images.length - data.hiddenImages
  return (
    <Panel title="Pictures">
      {data.images.length === 0 && data.hiddenImages === 0 && <p className="mb-3 text-sm text-muted-foreground">No pictures. You can paste a screenshot here.</p>}
      {data.hiddenImages > 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          {data.hiddenImages === 1 ? '1 picture from the learner is' : `${data.hiddenImages} pictures from the learner are`} shown to admins and co-owners only, because this is about a payment or an account.
        </p>
      )}
      {data.images.length > 0 && (
        <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {data.images.map((p, i) => (
            <li key={p.id} className="min-w-0">
              <div className="aspect-square overflow-hidden rounded-xl border border-border">
                <Thumbnail issueId={data.issue.id} picture={p} index={i} onOpen={setOpen} />
              </div>
              <div className="mt-1 flex items-start justify-between gap-1">
                <p className="min-w-0 break-words text-[11px] text-subtle-foreground">{p.uploadedBy} · {fmtDate(p.createdAt)}</p>
                {p.canDelete && (
                  <Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" disabled={busy} aria-label={`Remove picture ${i + 1}`}
                    onClick={() => { if (window.confirm('Remove this picture for good?')) onRemove(p.id) }}>
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <PictureButton max={room} onPick={onAdd} disabled={busy} texts={PICKER_TEXTS} />
      {room <= 0 && <p className="mt-1 text-xs text-muted-foreground">An issue can have {MAX_ISSUE_PICTURES} pictures.</p>}

      <Dialog open={open !== null} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Picture</DialogTitle></DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element -- held in memory, nothing to optimise */}
          {open && <img src={open} alt="" className="max-h-[75vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>
    </Panel>
  )
}
