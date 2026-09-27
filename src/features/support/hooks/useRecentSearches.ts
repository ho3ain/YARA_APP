/**
 * §24/A — `useRecentSearches`: the device-scoped recent-search list as a hook.
 *
 * Loads once from AsyncStorage (best-effort, corrupt = empty), keeps the live
 * truth in memory, and persists on every mutation. Pure array logic lives in
 * `lib/storage/recentSearches.ts` and is unit-tested there; this hook is only
 * the React binding.
 */
import { useCallback, useEffect, useState } from "react";

import {
  loadRecentSearches,
  pushRecentSearch,
  saveRecentSearches,
} from "@/src/lib/storage/recentSearches";

export function useRecentSearches() {
  const [recent, setRecent] = useState<readonly string[]>([]);

  useEffect(() => {
    let alive = true;
    void loadRecentSearches().then((list) => {
      if (alive) setRecent(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const record = useCallback((term: string) => {
    setRecent((current) => {
      const next = pushRecentSearch(current, term);
      // Same content → skip the write (and the re-render).
      if (
        next.length === current.length &&
        next.every((item, index) => item === current[index])
      ) {
        return current;
      }
      void saveRecentSearches(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setRecent([]);
    void saveRecentSearches([]);
  }, []);

  return { recent, record, clear };
}
