import { useCallback, useEffect, useRef, useState } from "react";

export interface Loaded<T> {
  /** The latest result, or null before the first one. */
  data: T | null;
  loading: boolean;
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
  const latest = useRef(0);

  const reload = useCallback(() => {
    if (!load) return;
    const request = ++latest.current;
    setLoading(true);
    void load()
      .then((result) => {
        if (request === latest.current) setData(result);
      })
      .finally(() => {
        if (request === latest.current) setLoading(false);
      });
  }, [load]);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return { data, loading, reload };
}
