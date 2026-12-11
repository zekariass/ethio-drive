"use client"

import { X } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface ImageLightboxProps {
  src: string | null
  title: string
  closeLabel: string
  onClose: () => void
}

/** Full-size image viewer for question and explanation images. */
export function ImageLightbox({ src, title, closeLabel, onClose }: ImageLightboxProps) {
  return (
    <Dialog open={Boolean(src)} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-w-[min(92vw,56rem)] border-none bg-transparent p-0 shadow-none"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="mx-auto max-h-[85dvh] w-auto max-w-full rounded-2xl bg-white object-contain p-2" />
        )}
        <DialogClose asChild>
          <Button variant="secondary" size="icon" className="absolute right-2 top-2 rounded-full shadow-raised" aria-label={closeLabel}>
            <X />
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}
