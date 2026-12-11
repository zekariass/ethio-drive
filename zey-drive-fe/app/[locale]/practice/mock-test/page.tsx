import { redirect } from '@/i18n/routing';

export default async function MockTestIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: '/practice/mock-test/start', locale });
}
