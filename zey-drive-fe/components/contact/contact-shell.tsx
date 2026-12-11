"use client"

import { useAuthStore } from '@/lib/store'
import { useMounted } from '@/lib/hooks/use-mounted'
import { AuthHydrationProvider } from '@/components/providers/auth-hydration-provider'
import { DashboardShell } from '@/components/layout/dashboard-shell'
import { PublicShell } from '@/components/layout/public-shell'

/**
 * Contact pages are public routes (app-layout renders them without chrome).
 * Signed-out visitors get the public header/footer; signed-in learners keep the app shell.
 */
export function ContactShell({ children }: { children: React.ReactNode }) {
  const mounted = useMounted()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  if (mounted && isAuthenticated) {
    return (
      <AuthHydrationProvider>
        <DashboardShell>{children}</DashboardShell>
      </AuthHydrationProvider>
    )
  }

  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-6 sm:py-12">{children}</div>
    </PublicShell>
  )
}
