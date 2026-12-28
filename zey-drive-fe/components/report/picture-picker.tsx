"use client"

import * as React from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

const MAX_EDGE = 2000

/**
 * A smaller JPEG of the picture, turned the right way up: uploads stay quick on a slow connection and the
 * camera's notes (its location among them) never leave the device. Throws when the file is not a picture.
 */
export async function shrinkPicture(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff' // see-through parts of a PNG would turn black in a JPEG
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  if (!blob) throw new Error('Could not read the picture')
  return new File([blob], 'picture.jpg', { type: 'image/jpeg' })
}

export interface PickerTexts {
  add: string
  remove: string
  rejected: string
}

/** Chooses up to {@code max} pictures, from the device or pasted from the clipboard, and hands them on shrunk. */
export function PictureButton({ max, onPick, texts, disabled }: {
  max: number
  onPick: (files: File[]) => void | Promise<void>
  texts: PickerTexts
  disabled?: boolean
}) {
  const input = React.useRef<HTMLInputElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [rejected, setRejected] = React.useState(false)
  const off = disabled || busy || max <= 0

  const take = React.useCallback(async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    setRejected(false)
    try {
      const results = await Promise.allSettled(files.slice(0, max).map(shrinkPicture))
      const good = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
      if (good.length < results.length) setRejected(true)
      if (good.length) await onPick(good)
    } finally {
      setBusy(false)
    }
  }, [max, onPick])

  // a screenshot on the clipboard can be pasted anywhere on the form; pasting text is left alone
  React.useEffect(() => {
    if (off) return
    const paste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      if (!files.length) return
      e.preventDefault()
      void take(files)
    }
    document.addEventListener('paste', paste)
    return () => document.removeEventListener('paste', paste)
  }, [off, take])

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => { void take(Array.from(e.target.files ?? [])); e.target.value = '' }}
      />
      <Button type="button" variant="outline" size="sm" disabled={off} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />} {texts.add}
      </Button>
      {rejected && <p className="mt-1 text-sm font-medium text-destructive" role="alert">{texts.rejected}</p>}
    </div>
  )
}

function Preview({ file, label, onRemove }: { file: File; label: string; onRemove: () => void }) {
  const image = React.useRef<HTMLImageElement>(null)
  React.useEffect(() => {
    const url = URL.createObjectURL(file)
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return (
    <li className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, nothing to optimise */}
      <img ref={image} alt="" className="size-20 rounded-xl border border-border object-cover" />
      <button type="button" onClick={onRemove} aria-label={label} className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border border-border bg-card shadow-sm hover:bg-muted">
        <X className="size-3.5" />
      </button>
    </li>
  )
}

/** The pictures chosen for something not sent yet. */
export function PicturePicker({ files, onChange, max, texts }: {
  files: File[]
  onChange: (files: File[]) => void
  max: number
  texts: PickerTexts
}) {
  const add = React.useCallback((more: File[]) => onChange([...files, ...more].slice(0, max)), [files, max, onChange])
  return (
    <div className="space-y-3">
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {files.map((f, i) => <Preview key={`${i}-${f.size}`} file={f} label={texts.remove} onRemove={() => onChange(files.filter((_, at) => at !== i))} />)}
        </ul>
      )}
      <PictureButton max={max - files.length} onPick={add} texts={texts} />
    </div>
  )
}
