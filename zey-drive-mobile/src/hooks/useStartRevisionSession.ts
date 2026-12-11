import { useRef, useCallback, useState } from "react";
import { useRevisionStore } from "@/store/revision";
import type { RevisionSessionGetRequest, RevisionSessionGetResponse } from "@/types/revision";

/**
 * Hook for initializing a revision session via the revision store.
 * Prevents duplicate rapid taps via an internal guard.
 * Returns allQuestionsAttempted for navigation decisions.
 */
export function useStartRevisionSession() {
  const isStartingRef = useRef(false);
  const initializeSession = useRevisionStore((s) => s.initializeSession);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const startSession = useCallback(
    async (
      request: RevisionSessionGetRequest,
    ): Promise<RevisionSessionGetResponse | null> => {
      if (isStartingRef.current || isPending) return null;
      isStartingRef.current = true;
      setIsPending(true);
      setError(null);

      try {
        const data = await initializeSession(request);
        return data;
      } catch (e: unknown) {
        const err = e instanceof Error ? e : new Error("Session init failed");
        setError(err);
        return null;
      } finally {
        isStartingRef.current = false;
        setIsPending(false);
      }
    },
    [initializeSession, isPending],
  );

  const reset = useCallback(() => {
    setError(null);
  }, []);

  return {
    startSession,
    isPending,
    isError: error !== null,
    error,
    reset,
  };
}
