import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { LegalPage, type LegalSection } from '@/components/legal/legal-page'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'cookiesPage' })
  return { title: t('title'), description: t('metaDescription') }
}

export default async function CookiesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('cookiesPage')

  return (
    <LegalPage
      doc="cookies"
      title={t('title')}
      intro={t.raw('intro') as string}
      sections={t.raw('sections') as LegalSection[]}
    />
  )
}
