"use client"

import { useRef } from 'react'
import { useTranslations } from 'next-intl'
import { BookOpen, ChevronLeft, ChevronRight, Crown, Lock } from 'lucide-react'
import { Link } from '@/i18n/routing'
import type { Sign } from '@/lib/api/learn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { signTitle } from './sign-utils'

const SWIPE_DISTANCE = 50

interface SignDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sign: Sign | null
  index: number
  total: number
  onPrevious: () => void
  onNext: () => void
}

/** Sign name, meaning and image, with previous/next (buttons, arrow keys, swipe). */
export function SignDetailDialog({ open, onOpenChange, sign, index, total, onPrevious, onNext }: SignDetailDialogProps) {
  const t = useTranslations('trafficSignsCategoryPage')
  const tl = useTranslations('learn')
  const tc = useTranslations('common')
  const touchStartX = useRef<number | null>(null)

  if (!sign) return null

  const title = signTitle(sign, t('signNumber', { number: index + 1 }))
  const canPrevious = index > 0
  const canNext = index < total - 1

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' && canNext) { e.preventDefault(); onNext() }
    if (e.key === 'ArrowLeft' && canPrevious) { e.preventDefault(); onPrevious() }
  }
  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartX.current
    touchStartX.current = null
    if (start === null) return
    const distance = start - e.changedTouches[0].clientX
    if (distance > SWIPE_DISTANCE && canNext) onNext()
    if (distance < -SWIPE_DISTANCE && canPrevious) onPrevious()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl gap-5 p-5 sm:p-6"
        onKeyDown={handleKeyDown}
        onTouchStart={(e) => { touchStartX.current = e.targetTouches[0].clientX }}
        onTouchEnd={handleTouchEnd}
      >
        <DialogHeader>
          <Badge variant="outline" className="w-fit">{t('signPosition', { current: index + 1, total })}</Badge>
          <DialogTitle className="leading-snug">{title}</DialogTitle>
          <DialogDescription>{t('swipeHint')}</DialogDescription>
        </DialogHeader>

        <div key={sign.id} className="space-y-5 animate-fade-in">
          {sign.locked ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-tip-border bg-highlight-soft p-6 text-center text-highlight-soft-foreground">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-highlight text-highlight-foreground"><Crown className="size-6" /></span>
              <p className="text-lg font-bold">{t('lockedTitle')}</p>
              <p className="max-w-md text-sm opacity-90">{t('lockedBody')}</p>
              <Button variant="highlight" size="lg" asChild>
                <Link href="/pricing?reason=subscription_required"><Lock />{tc('unlock')}</Link>
              </Button>
            </div>
          ) : (<>
          <div className="flex justify-center rounded-3xl bg-white p-6 ring-1 ring-border">
            {sign.mediaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sign.mediaUrl} alt={title} className="size-44 object-contain sm:size-56" />
            ) : null}
          </div>

          <section className="rounded-2xl border border-explanation-border bg-explanation p-4 text-explanation-foreground sm:p-5">
            <h3 className="mb-2 text-sm font-bold">{t('meaning')}</h3>
            {sign.description ? (
              <p className="whitespace-pre-line text-[15px] leading-relaxed">{sign.description}</p>
            ) : (
              <p className="text-sm opacity-80">{t('noMeaning')}</p>
            )}
            {sign.section && (
              <Link
                href={`/practice/book/section/${sign.section.id}`}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
              >
                <BookOpen className="size-4" /> {tl('readInBook')} {tl('lessonRef', { chapter: sign.section.bookNumber, lesson: sign.section.lesson })}
              </Link>
            )}
          </section>
          </>)}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button variant="outline" onClick={onPrevious} disabled={!canPrevious} aria-label={t('previousSign')}>
            <ChevronLeft /><span className="hidden sm:inline">{tc('previous')}</span>
          </Button>
          <Button onClick={onNext} disabled={!canNext} aria-label={t('nextSign')}>
            <span className="hidden sm:inline">{tc('next')}</span><ChevronRight />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
