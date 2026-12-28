"use client"

import { useEffect, useState } from 'react';
import { DashboardShell } from './dashboard-shell';
import { usePathname, useRouter } from '@/i18n/routing';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store';
import { useMounted } from '@/lib/hooks/use-mounted';
import { AuthHydrationProvider } from '@/components/providers/auth-hydration-provider';
import { LogoMark } from '@/components/brand/logo';
import { PublicShell } from './public-shell';

/** Pages anyone can open, rendered without the app shell. */
const publicRoutes = [
  '/', '/login', '/register', '/password/forgot-password', '/password/reset-password',
  '/privacy', '/terms', '/cookies', '/contact', '/contact/track', '/report', '/account-deletion',
];
/** Pages anyone can open; signed-in users see them inside the app shell. */
/** Public pages without their own chrome: wrapped in the public header and footer here. */
const shellRoutes = ['/login', '/register', '/password/forgot-password', '/password/reset-password', '/account-deletion'];
const hybridRoutes = ['/pricing', '/payment/return', '/partner'];
/** Share links (/r/CODE): anyone can open them. */
const hybridPrefixes = ['/r/'];
/** Pages with their own layout (back office). */
const standaloneRoutes = ['/backoffice'];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // next-intl's usePathname returns the path without the locale prefix
  const pathname = usePathname() || '/';
  const { refreshUser, isAuthenticated } = useAuthStore();
  const isMounted = useMounted();
  const [isSessionReady, setIsSessionReady] = useState(false);

  const isPublicRoute = publicRoutes.includes(pathname);
  const isHybridRoute = hybridRoutes.includes(pathname) || hybridPrefixes.some((p) => pathname.startsWith(p));
  const isStandaloneRoute = standaloneRoutes.some((route) => pathname.startsWith(route));

  useEffect(() => {
    if (!isMounted || isPublicRoute || isHybridRoute) {
      return;
    }

    let cancelled = false;

    apiClient.ensureSession().then((hasValidSession) => {
      if (cancelled) return;
      if (!hasValidSession) {
        router.replace('/login');
        return;
      }
      setIsSessionReady(true);
      // Refresh user data in the background; don't block the UI
      refreshUser().catch((error) => console.error('Background user refresh failed:', error));
    });

    return () => {
      cancelled = true;
    };
  }, [isMounted, isPublicRoute, isHybridRoute, router, refreshUser]);

  if (shellRoutes.includes(pathname)) {
    return <PublicShell>{children}</PublicShell>;
  }

  if (isPublicRoute || isStandaloneRoute) {
    return <>{children}</>;
  }

  if (isHybridRoute) {
    if (!isMounted || !isAuthenticated) return (
        <PublicShell>
          <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-6">{children}</div>
        </PublicShell>
      );
    return (
      <AuthHydrationProvider>
        <DashboardShell>{children}</DashboardShell>
      </AuthHydrationProvider>
    );
  }

  if (!isMounted || !isSessionReady) {
    return <SplashScreen />;
  }

  return (
    <AuthHydrationProvider>
      <DashboardShell>{children}</DashboardShell>
    </AuthHydrationProvider>
  );
}

function SplashScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <LogoMark className="size-12 animate-pulse" />
    </div>
  );
}
