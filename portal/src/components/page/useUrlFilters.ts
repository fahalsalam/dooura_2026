import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/** Filters kept in the address, so a view can be shared, reloaded and returned to. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const setFilters = useCallback(
    (changes: Record<string, string | null>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );
  return [params, setFilters] as const;
}
