import { useCallback, useEffect, useRef, useState } from "react";
import { subscribe, type DataTopic } from "./events";
import { useOfflineStore } from "./store";

export interface LocalQueryResult<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * Runs an async local-DB query and re-runs it when its deps change or when one
 * of `topics` is notified (see `events.ts`). Waits until the content pack is ready.
 *
 * ```ts
 * const { data } = useLocalQuery(() => contentRepo.listBooks(lc), [lc], ["content", "reading"]);
 * ```
 */
export function useLocalQuery<T>(
  fn: () => Promise<T>,
  deps: ReadonlyArray<unknown>,
  topics: DataTopic[] = [],
  options: { enabled?: boolean } = {},
): LocalQueryResult<T> {
  const contentReady = useOfflineStore((s) => s.contentReady);
  const enabled = (options.enabled ?? true) && contentReady;
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const topicsKey = topics.join(",");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setLoading((prev) => prev || data === undefined);
    fnRef
      .current()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (__DEV__) console.warn("[offline] query failed", e);
        setError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, tick, ...deps]);

  useEffect(() => {
    if (!topicsKey) return;
    const wanted = new Set(topicsKey.split(","));
    return subscribe((topic) => {
      if (wanted.has(topic)) setTick((t) => t + 1);
    });
  }, [topicsKey]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  const isLoading = !contentReady ? true : options.enabled === false ? false : loading;
  return { data, loading: isLoading, error, refetch };
}
