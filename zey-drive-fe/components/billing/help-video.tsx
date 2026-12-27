"use client"

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ExternalLink, Play } from 'lucide-react'

/**
 * "Watch how to pay and verify": a thumbnail that turns into the YouTube player on click, so
 * nothing but one picture is loaded for buyers who don't watch. The server sends the video id
 * (Back office → Settings → Payments).
 */
export function HelpVideo({ videoId }: { videoId: string }) {
  const t = useTranslations('checkout')
  const locale = useLocale()
  const [playing, setPlaying] = useState(false)

  return (
    <section className="rounded-2xl border border-border p-4" aria-label={t('helpVideo.title')}>
      <h3 className="mb-3 font-bold">{t('helpVideo.title')}</h3>
      <div className="relative h-[200px] w-full overflow-hidden sm:aspect-video sm:h-auto rounded-xl bg-black">
        {playing ? (
          <iframe
            className="absolute inset-0 size-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&hl=${locale}`}
            title={t('helpVideo.title')}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            aria-label={t('helpVideo.play')}
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own small thumbnail, no need to proxy it */}
            <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" className="absolute inset-0 size-full object-cover" />
            <span className="relative flex size-16 items-center justify-center rounded-full bg-black/70 text-white transition-transform group-hover:scale-105">
              <Play className="size-7 fill-current" />
            </span>
          </button>
        )}
      </div>
      <a
        href={`https://www.youtube.com/watch?v=${videoId}`}
        target="_blank"
        rel="noopener"
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ExternalLink className="size-4" />{t('helpVideo.openYoutube')}
      </a>
    </section>
  )
}
