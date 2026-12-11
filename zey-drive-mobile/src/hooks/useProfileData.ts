import { useState, useEffect, useCallback } from "react";
import { fetchUserProfile } from "@/api/profile";
import { useAuthStore } from "@/store/auth";
import { useSubscriptionStore } from "@/store/subscription";
import type { UserLanguageInfo } from "@/types/profile";

interface UserProfileData {
  userId: string;
  email: string;
  fullName: string | null;
  guest: boolean;
  emailVerified: boolean;
  activeJurisdictionId: number | null;
  userLanguages: UserLanguageInfo[];
  createdAt?: string;
}

interface UseProfileDataReturn {
  user: UserProfileData | null;
  isLoading: boolean;
  error: string | null;
  refreshUser: () => Promise<void>;
}

/**
 * Hook to load and refresh the user profile.
 * Provides user data including languages and active jurisdiction.
 */
export function useProfileData(): UseProfileDataReturn {
  const [user, setUser] = useState<UserProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const resolveJurisdictionId = (profile: {
    activeJurisdictionId?: number | null;
    activeJurisdiction?: { id: number } | null;
  }): number | null => {
    return profile.activeJurisdictionId ?? profile.activeJurisdiction?.id ?? null;
  };

  const setBackendSubscription = useSubscriptionStore(
    (s) => s.setBackendSubscription,
  );

  const refreshUser = useCallback(async () => {
    try {
      const profile = await fetchUserProfile();
      if (!profile) {
        setError("Failed to load profile");
        return;
      }
      setUser({
        userId: profile.userId,
        email: profile.email,
        fullName: profile.fullName,
        guest: profile.guest,
        emailVerified: profile.emailVerified,
        activeJurisdictionId: resolveJurisdictionId(profile),
        userLanguages: profile.userLanguages ?? [],
        createdAt: profile.createdAt,
      });
      setError(null);
      setBackendSubscription(profile.subscription ?? null);
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to load profile";
      setError(message);
    }
  }, [setBackendSubscription]);

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const userId = useAuthStore((s) => s.userId);

  useEffect(() => {
    if (!isAuthenticated) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    let mounted = true;

    async function load() {
      setIsLoading(true);
      try {
        const profile = await fetchUserProfile();
        if (mounted && profile) {
          setUser({
            userId: profile.userId,
            email: profile.email,
            fullName: profile.fullName,
            guest: profile.guest,
            emailVerified: profile.emailVerified,
            activeJurisdictionId: resolveJurisdictionId(profile),
            userLanguages: profile.userLanguages ?? [],
            createdAt: profile.createdAt,
          });
          setBackendSubscription(profile.subscription ?? null);
        }
      } catch (e: unknown) {
        if (mounted) {
          const message =
            e instanceof Error ? e.message : "Failed to load profile";
          setError(message);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, isGuest, userId]);

  return { user, isLoading, error, refreshUser };
}
