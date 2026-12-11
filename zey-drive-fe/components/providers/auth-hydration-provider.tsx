"use client"

import { useSyncExternalStore } from 'react';
import { useAuthStore } from '@/lib/store';

const subscribe = (onChange: () => void) => useAuthStore.persist.onFinishHydration(onChange);
const getSnapshot = () => useAuthStore.persist.hasHydrated();
const getServerSnapshot = () => false;

/** Renders children only after the persisted auth store has rehydrated from localStorage. */
export function AuthHydrationProvider({ children }: { children: React.ReactNode }) {
  const isHydrated = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (!isHydrated) return null;
  return <>{children}</>;
}
