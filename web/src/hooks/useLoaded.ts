import { useCallback, useEffect, useRef, useState } from "react";

export interface Loaded<T> {
  /** The latest result, or null before the first one. */
  data: T | null;
  loading: boolean;
  /** Why the last load failed. `data` keeps the result before it. */
  error: string | null;
  reload: () => void;
}

/**
 * Loads data when the page opens and whenever `load` changes. Pass a stable
 * function, or null while something it needs is still missing. When loads
 * overlap, only the last one counts.
 */
export function useLoaded<T>(load: (() => Promise<T>) | null): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const reload = useCallback(() => {
    if (!load) return;
    const request = ++latest.current;
    const settle = (apply: () => void) => {
      if (request !== latest.current) return;
      apply();
      setLoading(false);
    };
    setLoading(true);
    setError(null);
    load().then(
      (result) => settle(() => setData(result)),
      (reason) => settle(() => setError(reason instanceof Error ? reason.message : "Could not load this."))
    );
  }, [load]);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return { data, loading, error, reload };
}
