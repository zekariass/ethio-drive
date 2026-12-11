import { useAuthStore } from '@/lib/store/auth-store';

/**
 * Premium access as reported by /users/me (user.subscription).
 * Billing is independent of language: an active plan unlocks every enabled language.
 */
function isInFuture(iso: string): boolean {
  return new Date(iso).getTime() > Date.now();
}

export function usePremium() {
  const subscription = useAuthStore((s) => s.user?.subscription);
  const expiresAt = subscription?.expiresAt ?? null;
  const notExpired = !expiresAt || isInFuture(expiresAt);
  return {
    isPremium: subscription?.isActive === true && notExpired,
    expiresAt,
    planType: subscription?.type ?? null,
  };
}
